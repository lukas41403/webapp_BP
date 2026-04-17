import { Fan, Droplets, Timer, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface DeviceControlProps {
  fanStatus: boolean;
  pumpStatus: boolean;
  onToggleFan: () => Promise<boolean>;
  onTogglePump: () => Promise<boolean>;
  loading?: boolean;
}

export function DeviceControl({ fanStatus, pumpStatus, onToggleFan, onTogglePump, loading }: DeviceControlProps) {
  const [fanLoading, setFanLoading] = useState(false);
  const [pumpLoading, setPumpLoading] = useState(false);
  const [pumpConfirmOpen, setPumpConfirmOpen] = useState(false);
  const [timerActive, setTimerActive] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(10);
  const [lastFanTime, setLastFanTime] = useState<string | null>(null);
  const [lastPumpTime, setLastPumpTime] = useState<string | null>(null);

  const handleFan = async () => {
    setFanLoading(true);
    const ok = await onToggleFan();
    if (ok) setLastFanTime(new Date().toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" }));
    setFanLoading(false);
  };

  const handlePumpConfirm = async () => {
    setPumpConfirmOpen(false);
    setPumpLoading(true);
    const ok = await onTogglePump();
    if (ok) setLastPumpTime(new Date().toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" }));
    setPumpLoading(false);
  };

  const handlePumpTimer = async () => {
    setTimerActive(true);
    setPumpLoading(true);
    const ok = await onTogglePump();
    if (ok) {
      setLastPumpTime(new Date().toLocaleTimeString("sk-SK", { hour: "2-digit", minute: "2-digit" }));
      setTimeout(async () => {
        await onTogglePump();
        setTimerActive(false);
        setPumpLoading(false);
      }, timerSeconds * 1000);
    } else {
      setTimerActive(false);
      setPumpLoading(false);
    }
  };

  return (
    <>
      <div className="rounded-xl border bg-card p-4 md:p-6">
        <h3 className="text-lg font-semibold mb-4 text-card-foreground">Manuálne ovládanie</h3>
        <div className="grid grid-cols-2 gap-4">
          <button
            onClick={handleFan}
            disabled={loading || fanLoading}
            className={cn(
              "flex flex-col items-center gap-3 p-6 rounded-xl border-2 transition-all duration-300",
              fanStatus
                ? "border-primary bg-primary/10 text-primary"
                : "border-border bg-muted/50 text-muted-foreground hover:border-primary/50"
            )}
          >
            <Fan className={cn("h-8 w-8", fanStatus && "animate-spin")} style={fanStatus ? { animationDuration: "2s" } : undefined} />
            <span className="font-semibold text-sm">Ventilátor</span>
            <span className={cn("text-xs font-bold px-3 py-1 rounded-full", fanStatus ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
              {fanStatus ? "ZAP" : "VYP"}
            </span>
            {lastFanTime && <span className="text-[10px] text-muted-foreground">Naposledy: {lastFanTime}</span>}
          </button>

          <div className="flex flex-col gap-2">
            <button
              onClick={() => setPumpConfirmOpen(true)}
              disabled={loading || pumpLoading || timerActive}
              className={cn(
                "flex flex-col items-center gap-3 p-6 rounded-xl border-2 transition-all duration-300 flex-1",
                pumpStatus
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-muted/50 text-muted-foreground hover:border-primary/50"
              )}
            >
              <Droplets className="h-8 w-8" />
              <span className="font-semibold text-sm">Čerpadlo</span>
              <span className={cn("text-xs font-bold px-3 py-1 rounded-full", pumpStatus ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                {timerActive ? `⏱ ${timerSeconds}s` : pumpStatus ? "ZAP" : "VYP"}
              </span>
              {lastPumpTime && <span className="text-[10px] text-muted-foreground">Naposledy: {lastPumpTime}</span>}
            </button>
            <button
              onClick={handlePumpTimer}
              disabled={loading || pumpLoading || timerActive || pumpStatus}
              className="flex items-center justify-center gap-1.5 text-xs font-medium text-primary hover:bg-primary/10 rounded-lg py-2 border border-primary/30 transition-colors disabled:opacity-40"
            >
              <Timer className="h-3.5 w-3.5" />
              Zapnúť na {timerSeconds}s
            </button>
          </div>
        </div>
      </div>

      <AlertDialog open={pumpConfirmOpen} onOpenChange={setPumpConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-warning" />
              {pumpStatus ? "Vypnúť čerpadlo?" : "Zapnúť čerpadlo?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pumpStatus
                ? "Čerpadlo bude vypnuté. Uistite sa, že rastliny majú dostatočnú vlhkosť."
                : "Čerpadlo bude zapnuté. Uistite sa, že je dostatočná hladina vody v nádrži."
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Zrušiť</AlertDialogCancel>
            <AlertDialogAction onClick={handlePumpConfirm}>
              {pumpStatus ? "Vypnúť" : "Zapnúť"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
