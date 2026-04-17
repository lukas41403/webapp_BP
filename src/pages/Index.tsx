import { useState, useEffect } from "react";
import { Thermometer, Droplets, Sun, Gauge, Leaf } from "lucide-react";
import { SensorCard } from "@/components/SensorCard";
import { SensorDetailModal } from "@/components/SensorDetailModal";
import { DeviceControl } from "@/components/DeviceControl";
import { PlantProfileSelector } from "@/components/PlantProfileSelector";
import { AlertPanel, AlertsSection } from "@/components/AlertPanel";
import { HistoryChart } from "@/components/HistoryChart";
import { SettingsPanel } from "@/components/SettingsPanel";
import { ErrorState } from "@/components/ErrorState";
import { useGreenhouse, type DataSource } from "@/hooks/useGreenhouse";
import { defaultPlantProfiles, type PlantProfile } from "@/lib/plantProfiles";
import { getCredentials, saveCredentials, type Credentials } from "@/lib/thingsboard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Database, Flame } from "lucide-react";

const customProfileDefault: PlantProfile = {
  id: "custom",
  name: "Vlastný",
  icon: "⚙️",
  minSoil: 30,
  maxSoil: 70,
  minTemp: 15,
  maxTemp: 30,
  minLight: 3000,
};

export default function Dashboard() {
  const [credentials, setCredentials] = useState<Credentials | null>(() => getCredentials());
  const [activeProfileId, setActiveProfileId] = useState("tomatoes");
  const [customProfile, setCustomProfile] = useState(customProfileDefault);
  const [interval, setMeasurementInterval] = useState(10);
  const [detailSensor, setDetailSensor] = useState<{ key: string; label: string; unit: string; color: string } | null>(null);
  const [dataSource, setDataSource] = useState<DataSource>(() => (localStorage.getItem("gc-datasource") as DataSource) || "firebase");

  const sensorConfigs = [
    { key: "temperature", label: "Teplota", unit: "°C", color: "hsl(0, 80%, 55%)" },
    { key: "humidity", label: "Vlhkosť", unit: "%", color: "hsl(210, 80%, 55%)" },
    { key: "soilMoisture", label: "Vlhkosť pôdy", unit: "%", color: "hsl(30, 80%, 50%)" },
    { key: "lightIntensity", label: "Svetlo", unit: "lux", color: "hsl(50, 90%, 50%)" },
    { key: "pressure", label: "Tlak", unit: "hPa", color: "hsl(280, 60%, 55%)" },
  ];

  const allProfiles = [...defaultPlantProfiles, customProfile];
  const activeProfile = allProfiles.find((p) => p.id === activeProfileId) || defaultPlantProfiles[0];

  const {
    telemetry, loading, error, fromCache, lastUpdated, alerts,
    toggleFan, togglePump, getSensorStatus, clearAlerts,
    sensorHistory, previousTelemetry, todayMinMax,
  } = useGreenhouse(credentials, activeProfile, dataSource);

  const handleDataSourceToggle = (next?: DataSource) => {
    const ds = next ?? (dataSource === "thingsboard" ? "firebase" : "thingsboard");
    setDataSource(ds);
    localStorage.setItem("gc-datasource", ds);
  };

  const handleCredentialsChange = (creds: Credentials) => {
    saveCredentials(creds);
    setCredentials(creds);
  };

  const getLastUpdatedText = () => {
    if (!lastUpdated) return "";
    const diffMs = Date.now() - lastUpdated.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return "Aktualizované práve teraz";
    if (diffMin === 1) return "Aktualizované pred 1 minútou";
    return `Aktualizované pred ${diffMin} min`;
  };

  const isDemo = !credentials;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b bg-card/80 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-primary flex items-center justify-center">
              <Leaf className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">GreenControl</h1>
              <p className="text-xs text-muted-foreground">Monitorovanie skleníka</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleDataSourceToggle()}
              className="hidden sm:flex items-center gap-1.5 text-xs"
            >
              {dataSource === "firebase" ? <Flame className="h-3.5 w-3.5 text-orange-500" /> : <Database className="h-3.5 w-3.5" />}
              {dataSource === "firebase" ? "Firebase" : "ThingsBoard"}
            </Button>
            {isDemo && (
              <span className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground font-medium px-2 py-1 rounded-md bg-muted">
                Demo režim
              </span>
            )}
            {!isDemo && telemetry && !fromCache && (
              <span className="hidden sm:flex items-center gap-1.5 text-xs text-success font-medium">
                <span className="h-2 w-2 rounded-full bg-success status-pulse" />
                Online
              </span>
            )}
            {!isDemo && fromCache && (
              <span className="hidden sm:flex items-center gap-1.5 text-xs text-warning font-medium">
                <span className="h-2 w-2 rounded-full bg-warning" />
                Offline
              </span>
            )}
            <AlertPanel alerts={alerts} onClear={clearAlerts} />
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6 max-w-6xl">
        <PlantProfileSelector
          profiles={allProfiles}
          activeId={activeProfileId}
          onChange={setActiveProfileId}
          temperature={telemetry?.temperature}
          soilMoisture={telemetry?.soilMoisture}
          lightIntensity={telemetry?.lightIntensity}
        />

        <Tabs defaultValue="dashboard" className="w-full">
          <TabsList className="w-full sm:w-auto">
            <TabsTrigger value="dashboard">Prehľad</TabsTrigger>
            <TabsTrigger value="history">História</TabsTrigger>
            <TabsTrigger value="settings">Nastavenia</TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard" className="space-y-6 mt-4">
            {error && !loading ? (
              <ErrorState onRetry={() => setCredentials(credentials ? { ...credentials } : null)} />
            ) : (
              <>
                {isDemo && (
                  <div className="rounded-lg border border-muted bg-muted/50 px-4 py-2 text-sm text-muted-foreground">
                    Zobrazujú sa simulované dáta. Prejdite do <strong>Nastavenia</strong> a zadajte prihlasovacie údaje pre ThingsBoard.
                  </div>
                )}
                {fromCache && (
                  <div className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-2 flex items-center gap-2 text-sm text-warning">
                    <span className="h-2 w-2 rounded-full bg-warning" />
                    <span>Zobrazujú sa posledné známe hodnoty. {getLastUpdatedText()}</span>
                  </div>
                )}

                <AlertsSection alerts={alerts} onClear={clearAlerts} />

                <p className="text-xs text-muted-foreground">Kliknite na kartu pre detailný prehľad senzora</p>

                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 md:gap-4">
                  {sensorConfigs.map((sc) => {
                    const icons: Record<string, React.ReactNode> = {
                      temperature: <Thermometer className="h-5 w-5" />,
                      humidity: <Droplets className="h-5 w-5" />,
                      soilMoisture: <Droplets className="h-5 w-5" />,
                      lightIntensity: <Sun className="h-5 w-5" />,
                      pressure: <Gauge className="h-5 w-5" />,
                    };
                    const telKey = sc.key as keyof typeof telemetry & keyof typeof sensorHistory;
                    return (
                      <SensorCard
                        key={sc.key}
                        label={sc.label}
                        value={telemetry ? (telemetry as any)[sc.key] ?? null : null}
                        unit={sc.unit}
                        icon={icons[sc.key]}
                        status={getSensorStatus(sc.key)}
                        loading={loading}
                        history={(sensorHistory as any)[sc.key] || []}
                        previousValue={previousTelemetry ? (previousTelemetry as any)[sc.key] : null}
                        todayMin={(todayMinMax as any)[sc.key]?.min}
                        todayMax={(todayMinMax as any)[sc.key]?.max}
                        onClick={() => setDetailSensor(sc)}
                      />
                    );
                  })}
                </div>

                <SensorDetailModal
                  open={!!detailSensor}
                  onOpenChange={(open) => { if (!open) setDetailSensor(null); }}
                  sensorKey={detailSensor?.key || "temperature"}
                  label={detailSensor?.label || ""}
                  unit={detailSensor?.unit || ""}
                  color={detailSensor?.color || "hsl(0,0%,50%)"}
                  credentials={credentials}
                />

                <DeviceControl
                  fanStatus={telemetry?.fanStatus ?? false}
                  pumpStatus={telemetry?.pumpStatus ?? false}
                  onToggleFan={toggleFan}
                  onTogglePump={togglePump}
                  loading={loading}
                />
              </>
            )}
          </TabsContent>

          <TabsContent value="history" className="mt-4">
            <HistoryChart credentials={credentials} dataSource={dataSource} />
          </TabsContent>

          <TabsContent value="settings" className="mt-4">
            <SettingsPanel
              credentials={credentials}
              onCredentialsChange={handleCredentialsChange}
              interval={interval}
              onIntervalChange={setMeasurementInterval}
              profiles={allProfiles}
              activeProfileId={activeProfileId}
              onProfileChange={setActiveProfileId}
              customProfile={customProfile}
              onCustomProfileChange={setCustomProfile}
              isConnected={!!credentials && !fromCache}
              dataSource={dataSource}
              onDataSourceChange={handleDataSourceToggle}
            />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
