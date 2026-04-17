import { Bell, X, ChevronDown, ChevronUp, AlertTriangle, AlertCircle } from "lucide-react";
import { useState } from "react";
import { type Alert } from "@/hooks/useGreenhouse";
import { cn } from "@/lib/utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface Props {
  alerts: Alert[];
  onClear: () => void;
}

function SeverityIcon({ severity }: { severity: string }) {
  if (severity === "critical") return <AlertCircle className="h-4 w-4 text-destructive shrink-0" />;
  return <AlertTriangle className="h-4 w-4 text-warning shrink-0" />;
}

export function AlertPanel({ alerts, onClear }: Props) {
  const [open, setOpen] = useState(false);
  const unresolved = alerts.filter((a) => !a.resolved).length;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="relative p-2 rounded-lg hover:bg-muted transition-colors"
      >
        <Bell className="h-5 w-5 text-foreground" />
        {unresolved > 0 && (
          <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-destructive text-destructive-foreground text-xs flex items-center justify-center font-bold">
            {unresolved > 9 ? "9+" : unresolved}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-12 w-80 md:w-96 bg-card border rounded-xl shadow-lg z-50 max-h-96 overflow-hidden">
          <div className="flex items-center justify-between p-4 border-b">
            <h3 className="font-semibold text-card-foreground">Upozornenia ({unresolved})</h3>
            <div className="flex gap-2">
              {alerts.length > 0 && (
                <button onClick={onClear} className="text-xs text-muted-foreground hover:text-foreground">
                  Vymazať všetko
                </button>
              )}
              <button onClick={() => setOpen(false)}>
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>
          </div>
          <div className="overflow-y-auto max-h-72">
            {alerts.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground text-center">Žiadne upozornenia</p>
            ) : (
              alerts.map((alert) => (
                <div
                  key={alert.id}
                  className={cn(
                    "p-3 border-b last:border-0 text-sm",
                    alert.severity === "critical" && !alert.resolved && "bg-destructive/5",
                    alert.severity === "warning" && !alert.resolved && "bg-warning/5"
                  )}
                >
                  <div className="flex items-start gap-2">
                    <SeverityIcon severity={alert.severity} />
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start">
                        <span className="font-medium text-card-foreground">{alert.type}</span>
                        <span className="text-xs text-muted-foreground ml-2 shrink-0">
                          {alert.timestamp.toLocaleTimeString("sk-SK")}
                        </span>
                      </div>
                      <p className="text-muted-foreground mt-0.5">
                        {alert.message}
                      </p>
                      <p className="text-xs text-muted-foreground">Profil: {alert.plantProfile}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function AlertsSection({ alerts, onClear }: Props) {
  const [expanded, setExpanded] = useState(true);
  const active = alerts.filter((a) => !a.resolved);
  if (active.length === 0) return null;

  return (
    <Collapsible open={expanded} onOpenChange={setExpanded}>
      <CollapsibleTrigger className="flex items-center justify-between w-full rounded-xl border bg-card px-4 py-3 hover:bg-muted/50 transition-colors">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-warning" />
          <span className="text-sm font-semibold text-card-foreground">
            Aktívne upozornenia ({active.length})
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => { e.stopPropagation(); onClear(); }}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Vymazať
          </button>
          {expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="border border-t-0 rounded-b-xl bg-card divide-y">
          {active.map((alert) => (
            <div key={alert.id} className={cn("flex items-start gap-3 px-4 py-3", alert.severity === "critical" ? "bg-destructive/5" : "bg-warning/5")}>
              <SeverityIcon severity={alert.severity} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-card-foreground">{alert.message}</p>
                <div className="flex gap-3 mt-0.5 text-xs text-muted-foreground">
                  <span>{alert.timestamp.toLocaleTimeString("sk-SK")}</span>
                  <span>Profil: {alert.plantProfile}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
