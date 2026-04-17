import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown, Minus, Maximize2 } from "lucide-react";

interface SensorCardProps {
  label: string;
  value: number | null;
  unit: string;
  icon: React.ReactNode;
  status?: "normal" | "warning" | "critical";
  loading?: boolean;
  history?: number[];
  previousValue?: number | null;
  todayMin?: number | null;
  todayMax?: number | null;
  onClick?: () => void;
}

const statusStyles = {
  normal: "border-success/30 bg-success/5",
  warning: "border-warning/40 bg-warning/5",
  critical: "border-destructive/40 bg-destructive/5",
};

const statusDot = {
  normal: "bg-success",
  warning: "bg-warning",
  critical: "bg-destructive",
};

function MiniSparkline({ data, color }: { data: number[]; color: string }) {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const w = 80;
  const h = 24;
  const points = data
    .map((v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / range) * h}`)
    .join(" ");
  return (
    <svg width={w} height={h} className="mt-1 opacity-60">
      <polyline fill="none" stroke={color} strokeWidth="1.5" points={points} />
    </svg>
  );
}

function TrendArrow({ current, previous }: { current: number | null; previous: number | null | undefined }) {
  if (current === null || previous === null || previous === undefined) return null;
  const diff = current - previous;
  const threshold = 0.3;
  if (Math.abs(diff) < threshold) return <Minus className="h-3 w-3 text-muted-foreground" />;
  if (diff > 0) return <TrendingUp className="h-3 w-3 text-destructive" />;
  return <TrendingDown className="h-3 w-3 text-success" />;
}

const sparklineColors: Record<string, string> = {
  normal: "hsl(142, 71%, 45%)",
  warning: "hsl(38, 92%, 50%)",
  critical: "hsl(0, 72%, 51%)",
};

export function SensorCard({
  label, value, unit, icon, status = "normal", loading,
  history = [], previousValue, todayMin, todayMax, onClick,
}: SensorCardProps) {
  if (loading) {
    return (
      <div className="rounded-xl border bg-card p-4 md:p-6 sensor-card-glow">
        <Skeleton className="h-4 w-20 mb-3" />
        <Skeleton className="h-10 w-28 mb-1" />
        <Skeleton className="h-3 w-16" />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-xl border-2 p-4 md:p-6 transition-all duration-300 sensor-card-glow",
        statusStyles[status],
        onClick && "cursor-pointer hover:shadow-md hover:scale-[1.02] active:scale-[0.98]"
      )}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === "Enter" || e.key === " ") onClick(); } : undefined}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        <div className="flex items-center gap-2">
          {onClick && <Maximize2 className="h-3 w-3 text-muted-foreground/50" />}
          <TrendArrow current={value} previous={previousValue} />
          <span className={cn("h-2 w-2 rounded-full status-pulse", statusDot[status])} />
          <span className="text-muted-foreground">{icon}</span>
        </div>
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-3xl md:text-4xl font-bold tracking-tight text-card-foreground">
          {value !== null ? value.toFixed(1) : "--"}
        </span>
        <span className="text-lg text-muted-foreground font-medium">{unit}</span>
      </div>
      {(todayMin !== null && todayMin !== undefined && todayMax !== null && todayMax !== undefined) && (
        <div className="flex gap-3 mt-1 text-xs text-muted-foreground">
          <span>↓ {todayMin.toFixed(1)}</span>
          <span>↑ {todayMax.toFixed(1)}</span>
        </div>
      )}
      {history.length >= 2 && (
        <MiniSparkline data={history} color={sparklineColors[status] || sparklineColors.normal} />
      )}
    </div>
  );
}
