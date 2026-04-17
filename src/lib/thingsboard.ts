import { supabase } from "@/integrations/supabase/client";

export interface TelemetryData {
  temperature: number;
  humidity: number;
  soilMoisture: number;
  lightIntensity: number;
  pressure: number;
  fanStatus: boolean;
  pumpStatus: boolean;
}

export interface HistoryPoint {
  ts: number;
  value: string;
}

export interface Credentials {
  email: string;
  password: string;
}

const CACHE_KEY = "greencontrol_last_telemetry";
const CREDS_KEY = "greencontrol_credentials";
let proxyQueue: Promise<void> = Promise.resolve();

interface CachedTelemetry {
  data: TelemetryData;
  timestamp: number;
}

export function saveCredentials(creds: Credentials) {
  localStorage.setItem(CREDS_KEY, JSON.stringify(creds));
}

export function getCredentials(): Credentials | null {
  try {
    const raw = localStorage.getItem(CREDS_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function cacheData(data: TelemetryData) {
  localStorage.setItem(CACHE_KEY, JSON.stringify({ data, timestamp: Date.now() }));
}

export function getCachedData(): CachedTelemetry | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function isConflictError(error: unknown) {
  if (!error) return false;
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("409") || message.includes("RUNTIME_ERROR");
}

async function callProxy(body: Record<string, unknown>, retries = 2): Promise<any> {
  const runRequest = async () => {
    for (let attempt = 0; attempt <= retries; attempt++) {
      const { data, error } = await supabase.functions.invoke("thingsboard-proxy", { body });
      if (error) {
        if (attempt < retries && isConflictError(error)) {
          await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
          continue;
        }
        throw error;
      }
      return data;
    }

    throw new Error("Nepodarilo sa kontaktovať proxy po viacerých pokusoch.");
  };

  const queuedRequest = proxyQueue.catch(() => undefined).then(runRequest);
  proxyQueue = queuedRequest.then(() => undefined, () => undefined);

  return queuedRequest;
}

// Parse ThingsBoard timeseries format: { "temperature": [{ "ts": ..., "value": "..." }] }
function parseLatestTimeseries(data: Record<string, Array<{ ts: number; value: string }>>): TelemetryData | null {
  if (!data || typeof data !== "object" || Object.keys(data).length === 0) return null;

  const get = (key: string): string => {
    const arr = data[key];
    if (arr && arr.length > 0) return arr[0].value;
    return "0";
  };

  return {
    temperature: parseFloat(get("temperature")),
    humidity: parseFloat(get("humidity")),
    soilMoisture: parseFloat(get("soil")),
    lightIntensity: parseFloat(get("light")),
    pressure: parseFloat(get("pressure")),
    fanStatus: get("fan") === "true" || get("fan") === "1",
    pumpStatus: get("pump") === "true" || get("pump") === "1",
  };
}

// Demo data generators
function generateDemoTelemetry(): TelemetryData {
  const hour = new Date().getHours();
  const baseTemp = 22 + Math.sin((hour / 24) * Math.PI * 2) * 4;
  return {
    temperature: Math.round((baseTemp + (Math.random() - 0.5) * 2) * 10) / 10,
    humidity: Math.round((65 + Math.sin((hour / 24) * Math.PI) * 15 + (Math.random() - 0.5) * 5) * 10) / 10,
    soilMoisture: Math.round((55 + Math.sin((hour / 12) * Math.PI) * 20 + (Math.random() - 0.5) * 5) * 10) / 10,
    lightIntensity: Math.round(
      hour >= 6 && hour <= 20
        ? 3000 + Math.sin(((hour - 6) / 14) * Math.PI) * 7000 + Math.random() * 500
        : 100 + Math.random() * 200
    ),
    pressure: Math.round((1013 + (Math.random() - 0.5) * 10) * 10) / 10,
    fanStatus: baseTemp > 24,
    pumpStatus: 55 + Math.sin((hour / 12) * Math.PI) * 20 < 40,
  };
}

function generateDemoHistory(keys: string, startTs: number, endTs: number): Record<string, HistoryPoint[]> {
  const result: Record<string, HistoryPoint[]> = {};
  const interval = Math.max((endTs - startTs) / 100, 60000);
  keys.split(",").forEach((key) => {
    const points: HistoryPoint[] = [];
    for (let ts = startTs; ts <= endTs; ts += interval) {
      const hour = new Date(ts).getHours();
      let value: number;
      switch (key) {
        case "temperature": value = 22 + Math.sin((hour / 24) * Math.PI * 2) * 4 + (Math.random() - 0.5) * 2; break;
        case "humidity": value = 65 + Math.sin((hour / 24) * Math.PI) * 15 + (Math.random() - 0.5) * 5; break;
        case "soilMoisture": value = 55 + Math.sin((hour / 12) * Math.PI) * 20 + (Math.random() - 0.5) * 5; break;
        case "lightIntensity": value = hour >= 6 && hour <= 20 ? 3000 + Math.sin(((hour - 6) / 14) * Math.PI) * 7000 + Math.random() * 500 : 100 + Math.random() * 200; break;
        default: value = Math.random() * 100;
      }
      points.push({ ts, value: value.toFixed(1) });
    }
    result[key] = points;
  });
  return result;
}

export async function fetchTelemetry(creds: Credentials | null): Promise<{ data: TelemetryData | null; fromCache: boolean }> {
  if (!creds) return { data: generateDemoTelemetry(), fromCache: false };

  try {
    const raw = await callProxy({ action: "getLatest", email: creds.email, password: creds.password });
    const parsed = parseLatestTimeseries(raw);
    if (parsed) {
      cacheData(parsed);
      return { data: parsed, fromCache: false };
    }
    const cached = getCachedData();
    return cached ? { data: cached.data, fromCache: true } : { data: null, fromCache: false };
  } catch (err) {
    console.error("Telemetry fetch error:", err);
    const cached = getCachedData();
    return cached ? { data: cached.data, fromCache: true } : { data: null, fromCache: false };
  }
}

export async function fetchHistory(
  creds: Credentials | null,
  keys: string,
  startTs: number,
  endTs: number
): Promise<Record<string, HistoryPoint[]> | null> {
  if (!creds) return generateDemoHistory(keys, startTs, endTs);

  try {
    const raw = await callProxy({
      action: "getHistory",
      email: creds.email,
      password: creds.password,
      keys,
      startTs,
      endTs,
    });
    if (raw && typeof raw === "object" && Object.keys(raw).length > 0) {
      // Convert ThingsBoard format to our HistoryPoint format
      const result: Record<string, HistoryPoint[]> = {};
      for (const [key, values] of Object.entries(raw)) {
        if (Array.isArray(values)) {
          result[key] = (values as Array<{ ts: number; value: string }>).map((v) => ({
            ts: v.ts,
            value: v.value,
          }));
        }
      }
      return result;
    }
    return generateDemoHistory(keys, startTs, endTs);
  } catch {
    return generateDemoHistory(keys, startTs, endTs);
  }
}

export async function sendRpcCommand(
  creds: Credentials | null,
  method: string,
  params: unknown
): Promise<boolean> {
  if (!creds) return true;
  try {
    await callProxy({ action: "rpc", email: creds.email, password: creds.password, method, params });
    return true;
  } catch (err) {
    console.error("RPC command error:", err);
    return false;
  }
}
