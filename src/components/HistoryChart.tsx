import { useState, useEffect } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  ReferenceArea,
} from "recharts";
import { fetchHistory, type HistoryPoint, type Credentials } from "@/lib/thingsboard";
import { fetchFirebaseHistory } from "@/lib/firebase";
import type { DataSource } from "@/hooks/useGreenhouse";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

const timeRanges = [
  { label: "1h", ms: 60 * 60 * 1000 },
  { label: "6h", ms: 6 * 60 * 60 * 1000 },
  { label: "24h", ms: 24 * 60 * 60 * 1000 },
  { label: "7d", ms: 7 * 24 * 60 * 60 * 1000 },
];

const MAX_POINTS = 200;

const allKeys = [
  { key: "temperature", label: "Teplota", color: "hsl(0, 80%, 55%)", unit: "°C" },
  { key: "humidity", label: "Vlhkosť", color: "hsl(210, 80%, 55%)", unit: "%" },
  { key: "soilMoisture", label: "Vlhkosť pôdy", color: "hsl(30, 80%, 50%)", unit: "%" },
  { key: "lightIntensity", label: "Intenzita svetla", color: "hsl(50, 90%, 50%)", unit: "lux" },
];

interface ChartDef {
  title: string;
  keys: typeof allKeys;
}

const charts: ChartDef[] = [
  { title: "Teplota a Vlhkosť", keys: allKeys.filter((k) => k.key === "temperature" || k.key === "humidity") },
  { title: "Intenzita svetla", keys: allKeys.filter((k) => k.key === "lightIntensity") },
  { title: "Vlhkosť pôdy", keys: allKeys.filter((k) => k.key === "soilMoisture") },
];

function aggregateData(data: Record<string, unknown>[], maxPoints: number): Record<string, unknown>[] {
  if (data.length <= maxPoints) return data;
  const step = Math.ceil(data.length / maxPoints);
  const result: Record<string, unknown>[] = [];
  for (let i = 0; i < data.length; i += step) {
    const chunk = data.slice(i, i + step);
    const row: Record<string, unknown> = { time: chunk[0].time, _ts: chunk[0]._ts };
    allKeys.forEach(({ key }) => {
      const values = chunk.map((c) => c[key]).filter((v) => v !== undefined) as number[];
      if (values.length > 0) row[key] = values.reduce((a, b) => a + b, 0) / values.length;
    });
    result.push(row);
  }
  return result;
}

function formatTimeLabel(ts: number, rangeMs: number): string {
  const d = new Date(ts);
  if (rangeMs <= 24 * 60 * 60 * 1000) {
    return d.toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString("sk-SK", { day: "numeric", month: "numeric" }) + " " +
    d.toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" });
}

interface SingleChartProps {
  title: string;
  keys: typeof allKeys;
  data: Record<string, unknown>[];
  loading: boolean;
}

function SingleChart({ title, keys, data, loading }: SingleChartProps) {
  const [refAreaLeft, setRefAreaLeft] = useState<string | null>(null);
  const [refAreaRight, setRefAreaRight] = useState<string | null>(null);
  const [zoomedData, setZoomedData] = useState<Record<string, unknown>[] | null>(null);

  // Reset zoom when data changes
  useEffect(() => { setZoomedData(null); }, [data]);

  const handleMouseDown = (e: any) => { if (e?.activeLabel) setRefAreaLeft(e.activeLabel); };
  const handleMouseMove = (e: any) => { if (refAreaLeft && e?.activeLabel) setRefAreaRight(e.activeLabel); };
  const handleMouseUp = () => {
    if (!refAreaLeft || !refAreaRight) { setRefAreaLeft(null); setRefAreaRight(null); return; }
    const source = zoomedData || data;
    const leftIdx = source.findIndex((d) => d.time === refAreaLeft);
    const rightIdx = source.findIndex((d) => d.time === refAreaRight);
    if (leftIdx >= 0 && rightIdx >= 0) {
      const [from, to] = leftIdx < rightIdx ? [leftIdx, rightIdx] : [rightIdx, leftIdx];
      if (to - from > 1) setZoomedData(source.slice(from, to + 1));
    }
    setRefAreaLeft(null);
    setRefAreaRight(null);
  };

  const displayData = zoomedData || data;
  const unit = keys.length === 1 ? ` (${keys[0].unit})` : "";

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-sm font-medium text-card-foreground">{title}{unit}</h4>
        {zoomedData && (
          <button onClick={() => setZoomedData(null)} className="text-xs text-primary hover:underline">
            Zrušiť zoom
          </button>
        )}
      </div>
      {loading ? (
        <Skeleton className="h-52 w-full rounded-lg" />
      ) : displayData.length === 0 ? (
        <div className="h-52 flex items-center justify-center text-muted-foreground text-sm">
          Žiadne dáta
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <LineChart
            data={displayData}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(145, 15%, 88%)" />
            <XAxis dataKey="time" tick={{ fontSize: 11 }} stroke="hsl(150, 10%, 45%)" interval="preserveStartEnd" />
            <YAxis tick={{ fontSize: 12 }} stroke="hsl(150, 10%, 45%)" />
            <Tooltip contentStyle={{ backgroundColor: "hsl(0, 0%, 100%)", border: "1px solid hsl(145, 15%, 88%)", borderRadius: "8px" }} />
            {keys.length > 1 && <Legend />}
            {keys.map(({ key, label, color }) => (
              <Line key={key} type="monotone" dataKey={key} name={label} stroke={color} strokeWidth={2} dot={false} />
            ))}
            {refAreaLeft && refAreaRight && (
              <ReferenceArea x1={refAreaLeft} x2={refAreaRight} strokeOpacity={0.3} fill="hsl(152, 55%, 28%)" fillOpacity={0.15} />
            )}
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

interface Props {
  credentials: Credentials | null;
  dataSource?: DataSource;
}

export function HistoryChart({ credentials, dataSource = "thingsboard" }: Props) {
  const [rangeIdx, setRangeIdx] = useState(2);
  const [data, setData] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);

    if (dataSource === "firebase") {
      fetchFirebaseHistory().then((points) => {
        if (!points || points.length === 0) { setData([]); setLoading(false); return; }

        // Sort by ts (seconds since midnight)
        const sorted = [...points].sort((a, b) => a.ts - b.ts);

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const dayStartMs = today.getTime();

        const merged = sorted.map((p) => {
          const tsMs = dayStartMs + p.ts * 1000;
          const rangeMs = timeRanges[rangeIdx].ms;
          return {
            time: formatTimeLabel(tsMs, rangeMs),
            _ts: tsMs,
            temperature: p.temperature,
            humidity: p.humidity,
            lightIntensity: p.light,
            soilMoisture: p.soil,
          };
        });

        // Filter by selected time range
        const rangeMs = timeRanges[rangeIdx].ms;
        const cutoff = Date.now() - rangeMs;
        const filtered = merged.filter((r) => (r._ts as number) >= cutoff);

        setData(aggregateData(filtered.length > 0 ? filtered : merged, MAX_POINTS));
        setLoading(false);
      });
      return;
    }

    // ThingsBoard path
    const endTs = Date.now();
    const rangeMs = timeRanges[rangeIdx].ms;
    const startTs = endTs - rangeMs;
    const keys = allKeys.map((k) => k.key).join(",");

    fetchHistory(credentials, keys, startTs, endTs).then((res) => {
      if (!res) { setData([]); setLoading(false); return; }

      const timestamps = new Set<number>();
      Object.values(res).forEach((points: HistoryPoint[]) => {
        points.forEach((p) => timestamps.add(p.ts));
      });

      const sorted = Array.from(timestamps).sort((a, b) => a - b);
      const merged = sorted.map((ts) => {
        const row: Record<string, unknown> = { time: formatTimeLabel(ts, rangeMs), _ts: ts };
        allKeys.forEach(({ key }) => {
          const point = res[key]?.find((p: HistoryPoint) => p.ts === ts);
          if (point) row[key] = parseFloat(point.value);
        });
        return row;
      });

      setData(aggregateData(merged, MAX_POINTS));
      setLoading(false);
    });
  }, [credentials, rangeIdx, dataSource]);

  const exportCSV = () => {
    if (data.length === 0) return;
    const headers = ["Čas", ...allKeys.map((k) => `${k.label} (${k.unit})`)];
    const rows = data.map((row) => [
      row.time as string,
      ...allKeys.map((k) => (row[k.key] !== undefined ? String(row[k.key]) : "")),
    ]);
    const csv = [headers.join(";"), ...rows.map((r) => r.join(";"))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `greencontrol_history_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-xl border bg-card p-4 md:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <h3 className="text-lg font-semibold text-card-foreground">História meraní</h3>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex gap-1 bg-muted rounded-lg p-1">
            {timeRanges.map((r, i) => (
              <button
                key={r.label}
                onClick={() => setRangeIdx(i)}
                className={cn(
                  "px-3 py-1.5 text-sm font-medium rounded-md transition-colors",
                  i === rangeIdx ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={exportCSV} disabled={data.length === 0} className="gap-1.5">
            <Download className="h-3.5 w-3.5" />
            CSV
          </Button>
        </div>
      </div>

      <div className="space-y-6">
        {charts.map((chart) => (
          <SingleChart key={chart.title} title={chart.title} keys={chart.keys} data={data} loading={loading} />
        ))}
      </div>
    </div>
  );
}
