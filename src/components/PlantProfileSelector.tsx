import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { type PlantProfile, calculateCompliance } from "@/lib/plantProfiles";
import { cn } from "@/lib/utils";

interface Props {
  profiles: PlantProfile[];
  activeId: string;
  onChange: (id: string) => void;
  temperature?: number | null;
  soilMoisture?: number | null;
  lightIntensity?: number | null;
}

export function PlantProfileSelector({ profiles, activeId, onChange, temperature, soilMoisture, lightIntensity }: Props) {
  const active = profiles.find((p) => p.id === activeId);
  const compliance = active ? calculateCompliance(active, temperature ?? null, soilMoisture ?? null, lightIntensity ?? null) : 0;
  const hasData = temperature !== null && temperature !== undefined;

  const complianceColor = compliance >= 80 ? "text-success" : compliance >= 50 ? "text-warning" : "text-destructive";
  const borderColor = !hasData ? "" : compliance >= 80 ? "border-success/40" : compliance >= 50 ? "border-warning/40" : "border-destructive/40";

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
      <span className="text-sm font-medium text-muted-foreground">Aktívny profil:</span>
      <Select value={activeId} onValueChange={onChange}>
        <SelectTrigger className={cn("w-full sm:w-[240px] bg-card border-2", borderColor)}>
          <SelectValue>
            {active && (
              <span className="flex items-center gap-2">
                <span>{active.icon}</span>
                <span className="font-medium">{active.name}</span>
              </span>
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {profiles.map((p) => (
            <SelectItem key={p.id} value={p.id}>
              <span className="flex items-center gap-2">
                <span>{p.icon}</span>
                <span>{p.name}</span>
                <span className="text-xs text-muted-foreground ml-2">
                  {p.minTemp}-{p.maxTemp}°C
                </span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {active && (
        <div className="flex gap-3 text-xs text-muted-foreground flex-wrap items-center">
          <span>🌡️ {active.minTemp}-{active.maxTemp}°C</span>
          <span>💧 {active.minSoil}-{active.maxSoil}%</span>
          <span>☀️ &gt;{active.minLight} lux</span>
          {hasData && (
            <span className={cn("font-semibold", complianceColor)}>
              Podmienky: {compliance}% optimálne
            </span>
          )}
        </div>
      )}
    </div>
  );
}
