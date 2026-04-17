import { WifiOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({ message = "Nepodarilo sa pripojiť k ThingsBoard", onRetry }: Props) {
  return (
    <div className="rounded-xl border-2 border-destructive/30 bg-destructive/5 p-8 flex flex-col items-center gap-4 text-center">
      <WifiOff className="h-12 w-12 text-destructive" />
      <div>
        <h3 className="font-semibold text-lg text-foreground">Chyba pripojenia</h3>
        <p className="text-muted-foreground mt-1">{message}</p>
      </div>
      {onRetry && (
        <Button variant="outline" onClick={onRetry} className="gap-2">
          <RefreshCw className="h-4 w-4" />
          Skúsiť znova
        </Button>
      )}
    </div>
  );
}
