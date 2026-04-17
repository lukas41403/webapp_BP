import { useState, useEffect } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { fetchHistory, type HistoryPoint, type Credentials } from "@/lib/thingsboard";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";

interface SensorDetailModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sensorKey: string;
  label: string;
  unit: string;
  color: string;
  credentials: Credentials | null;
}

interface HourlyRow {
  hour: string;
  avg: number;
  min: number;
  max: number;
}

export function SensorDetailModal({
  open, onOpenChange, sensorKey, label, unit, color, credentials,
}: SensorDetailModalProps) {
  const [chartData, setChartData] = useState<{ time: string; value: number; _ts: number }[]>([]);
  const [hourlyData, setHourlyData] = useState<HourlyRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!open) return;
    setLoading(true);

    const endTs = Date.now();
    const startTs = endTs - 24 * 60 * 60 * 1000;

    fetchHistory(credentials, sensorKey, startTs, endTs).then((res) => {
      if (!res || !res[sensorKey]) {
        setChartData([]);
        setHourlyData([]);
        setLoading(false);
        return;
      }

      const points = res[sensorKey]
        .map((p: HistoryPoint) => ({ ts: p.ts, value: parseFloat(p.value) }))
        .sort((a, b) => a.ts - b.ts);

      // Aggregate for chart (max 200 points)
      const maxPts = 200;
      const step = Math.max(1, Math.ceil(points.length / maxPts));
      const chart: { time: string; value: number; _ts: number }[] = [];
      for (let i = 0; i < points.length; i += step) {
        const chunk = points.slice(i, i + step);
        const avg = chunk.reduce((s, p) => s + p.value, 0) / chunk.length;
        const ts = chunk[0].ts;
        chart.push({
          time: new Date(ts).toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" }),
          value: Math.round(avg * 10) / 10,
          _ts: ts,
        });
      }
      setChartData(chart);

      // Hourly aggregation for table
      const hourBuckets: Record<number, number[]> = {};
      points.forEach((p) => {
        const h = new Date(p.ts).getHours();
        if (!hourBuckets[h]) hourBuckets[h] = [];
        hourBuckets[h].push(p.value);
      });

      const nowHour = new Date().getHours();
      const rows: HourlyRow[] = [];
      for (let i = 0; i < 24; i++) {
        const h = (nowHour - 23 + i + 24) % 24;
        const vals = hourBuckets[h];
        if (vals && vals.length > 0) {
          rows.push({
            hour: `${h.toString().padStart(2, "0")}:00`,
            avg: Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 10) / 10,
            min: Math.round(Math.min(...vals) * 10) / 10,
            max: Math.round(Math.max(...vals) * 10) / 10,
          });
        }
      }
      setHourlyData(rows);
      setLoading(false);
    });
  }, [open, sensorKey, credentials]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{label} — posledných 24 hodín</DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-64 w-full rounded-lg" />
            <Skeleton className="h-40 w-full rounded-lg" />
          </div>
        ) : chartData.length === 0 ? (
          <div className="h-48 flex items-center justify-center text-muted-foreground">
            Žiadne dáta za posledných 24 hodín
          </div>
        ) : (
          <div className="space-y-6">
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(145, 15%, 88%)" />
                <XAxis dataKey="time" tick={{ fontSize: 11 }} stroke="hsl(150, 10%, 45%)" interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 12 }} stroke="hsl(150, 10%, 45%)" unit={` ${unit}`} />
                <Tooltip
                  formatter={(value: number) => [`${value} ${unit}`, label]}
                  contentStyle={{ backgroundColor: "hsl(0, 0%, 100%)", border: "1px solid hsl(145, 15%, 88%)", borderRadius: "8px" }}
                />
                <Line type="monotone" dataKey="value" name={label} stroke={color} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>

            {hourlyData.length > 0 && (
              <div className="rounded-lg border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Čas</TableHead>
                      <TableHead className="text-right">Hodnota ({unit})</TableHead>
                      <TableHead className="text-right">Min ({unit})</TableHead>
                      <TableHead className="text-right">Max ({unit})</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {hourlyData.map((row) => (
                      <TableRow key={row.hour}>
                        <TableCell className="font-medium">{row.hour}</TableCell>
                        <TableCell className="text-right">{row.avg}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{row.min}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{row.max}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
