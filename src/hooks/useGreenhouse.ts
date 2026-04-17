import { useState, useEffect, useCallback, useRef } from "react";
import { fetchTelemetry, sendRpcCommand, getCachedData, type TelemetryData, type Credentials } from "@/lib/thingsboard";
import { fetchFromFirebase, subscribeToFirebase } from "@/lib/firebase";
import { type PlantProfile } from "@/lib/plantProfiles";

export type DataSource = "thingsboard" | "firebase";

export interface Alert {
  id: string;
  type: string;
  value: number;
  threshold: string;
  message: string;
  severity: "warning" | "critical";
  plantProfile: string;
  timestamp: Date;
  resolved: boolean;
}

function getAlertStatus(value: number, min: number, max: number): "normal" | "warning" | "critical" {
  if (value >= min && value <= max) return "normal";
  const range = max - min;
  const deviation = value < min ? min - value : value - max;
  if (deviation > range * 0.5) return "critical";
  return "warning";
}

const MAX_HISTORY = 10;

export function useGreenhouse(credentials: Credentials | null, activeProfile: PlantProfile | null, dataSource: DataSource = "thingsboard") {
  const [telemetry, setTelemetry] = useState<TelemetryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [fromCache, setFromCache] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);

  // History of readings for sparklines
  const historyRef = useRef<{
    temperature: number[];
    humidity: number[];
    soilMoisture: number[];
    lightIntensity: number[];
    pressure: number[];
  }>({ temperature: [], humidity: [], soilMoisture: [], lightIntensity: [], pressure: [] });

  const [sensorHistory, setSensorHistory] = useState(historyRef.current);
  const [previousTelemetry, setPreviousTelemetry] = useState<TelemetryData | null>(null);

  // Min/max tracking for today
  const [todayMinMax, setTodayMinMax] = useState<Record<string, { min: number; max: number }>>({});

  const updateMinMax = useCallback((data: TelemetryData) => {
    setTodayMinMax((prev) => {
      const update = (key: string, value: number) => {
        const existing = prev[key];
        if (!existing) return { min: value, max: value };
        return { min: Math.min(existing.min, value), max: Math.max(existing.max, value) };
      };
      return {
        ...prev,
        temperature: update("temperature", data.temperature),
        humidity: update("humidity", data.humidity),
        soilMoisture: update("soilMoisture", data.soilMoisture),
        lightIntensity: update("lightIntensity", data.lightIntensity),
        pressure: update("pressure", data.pressure),
      };
    });
  }, []);

  const addToHistory = useCallback((data: TelemetryData) => {
    const h = historyRef.current;
    const push = (arr: number[], val: number) => {
      const next = [...arr, val];
      return next.length > MAX_HISTORY ? next.slice(-MAX_HISTORY) : next;
    };
    h.temperature = push(h.temperature, data.temperature);
    h.humidity = push(h.humidity, data.humidity);
    h.soilMoisture = push(h.soilMoisture, data.soilMoisture);
    h.lightIntensity = push(h.lightIntensity, data.lightIntensity);
    h.pressure = push(h.pressure, data.pressure);
    setSensorHistory({ ...h });
  }, []);

  const checkAlerts = useCallback((data: TelemetryData) => {
    if (!activeProfile) return;
    const newAlerts: Alert[] = [];
    const now = new Date();

    const tempStatus = getAlertStatus(data.temperature, activeProfile.minTemp, activeProfile.maxTemp);
    if (tempStatus !== "normal") {
      const dir = data.temperature < activeProfile.minTemp ? "pod minimom" : "nad maximom";
      newAlerts.push({
        id: `temp-${now.getTime()}`, type: "Teplota", value: data.temperature,
        threshold: `${activeProfile.minTemp}-${activeProfile.maxTemp}°C`,
        message: `Teplota ${dir} pre ${activeProfile.name} (${data.temperature.toFixed(1)}°C)`,
        severity: tempStatus as "warning" | "critical",
        plantProfile: activeProfile.name, timestamp: now, resolved: false,
      });
    }

    const soilStatus = getAlertStatus(data.soilMoisture, activeProfile.minSoil, activeProfile.maxSoil);
    if (soilStatus !== "normal") {
      const dir = data.soilMoisture < activeProfile.minSoil ? "pod minimom" : "nad maximom";
      newAlerts.push({
        id: `soil-${now.getTime()}`, type: "Vlhkosť pôdy", value: data.soilMoisture,
        threshold: `${activeProfile.minSoil}-${activeProfile.maxSoil}%`,
        message: `Vlhkosť pôdy ${dir} pre ${activeProfile.name} (${data.soilMoisture.toFixed(1)}%)`,
        severity: soilStatus as "warning" | "critical",
        plantProfile: activeProfile.name, timestamp: now, resolved: false,
      });
    }

    if (data.lightIntensity < activeProfile.minLight) {
      newAlerts.push({
        id: `light-${now.getTime()}`, type: "Svetlo", value: data.lightIntensity,
        threshold: `>${activeProfile.minLight} lux`,
        message: `Svetlo pod minimom pre ${activeProfile.name} (${data.lightIntensity.toFixed(0)} lux)`,
        severity: "warning",
        plantProfile: activeProfile.name, timestamp: now, resolved: false,
      });
    }

    if (newAlerts.length > 0) {
      setAlerts((prev) => [...newAlerts, ...prev].slice(0, 50));
    }
  }, [activeProfile]);

  useEffect(() => {
    if (dataSource === "firebase") {
      const unsubscribe = subscribeToFirebase(
        (data) => {
          setPreviousTelemetry(telemetry);
          setTelemetry(data);
          setFromCache(false);
          setError(false);
          setLastUpdated(new Date());
          addToHistory(data);
          updateMinMax(data);
          checkAlerts(data);
          setLoading(false);
        },
        () => {
          setError(true);
          setLoading(false);
        },
      );
      return unsubscribe;
    }

    // ThingsBoard polling
    const load = async () => {
      const result = await fetchTelemetry(credentials);
      if (result.data) {
        setPreviousTelemetry(telemetry);
        setTelemetry(result.data);
        setFromCache(result.fromCache);
        setError(false);
        if (!result.fromCache) {
          setLastUpdated(new Date());
          addToHistory(result.data);
          updateMinMax(result.data);
        } else {
          const cached = getCachedData();
          if (cached) setLastUpdated(new Date(cached.timestamp));
        }
        checkAlerts(result.data);
      } else {
        setError(true);
      }
      setLoading(false);
    };

    load();
    const interval = setInterval(load, 10000);
    return () => clearInterval(interval);
  }, [credentials, dataSource, checkAlerts, addToHistory, updateMinMax]);

  const toggleFan = async () => {
    const newState = !telemetry?.fanStatus;
    // Optimistic update
    if (telemetry) setTelemetry({ ...telemetry, fanStatus: newState });
    const ok = await sendRpcCommand(credentials, "setFan", newState);
    if (!ok && telemetry) setTelemetry({ ...telemetry, fanStatus: !newState });
    return ok;
  };

  const togglePump = async () => {
    const newState = !telemetry?.pumpStatus;
    // Optimistic update
    if (telemetry) setTelemetry({ ...telemetry, pumpStatus: newState });
    const ok = await sendRpcCommand(credentials, "setPump", newState);
    if (!ok && telemetry) setTelemetry({ ...telemetry, pumpStatus: !newState });
    return ok;
  };

  const getSensorStatus = (key: string): "normal" | "warning" | "critical" => {
    if (!telemetry || !activeProfile) return "normal";
    switch (key) {
      case "temperature": return getAlertStatus(telemetry.temperature, activeProfile.minTemp, activeProfile.maxTemp);
      case "soilMoisture": return getAlertStatus(telemetry.soilMoisture, activeProfile.minSoil, activeProfile.maxSoil);
      case "lightIntensity": return telemetry.lightIntensity < activeProfile.minLight ? "warning" : "normal";
      default: return "normal";
    }
  };

  return {
    telemetry, loading, error, fromCache, lastUpdated, alerts,
    toggleFan, togglePump, getSensorStatus, clearAlerts: () => setAlerts([]),
    sensorHistory, previousTelemetry, todayMinMax,
  };
}
