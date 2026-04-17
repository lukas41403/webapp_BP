import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Settings, Save, CheckCircle, Wifi, WifiOff, Flame, Database } from "lucide-react";
import { type PlantProfile } from "@/lib/plantProfiles";
import { type Credentials } from "@/lib/thingsboard";
import { type DataSource } from "@/hooks/useGreenhouse";

interface Props {
  credentials: Credentials | null;
  onCredentialsChange: (creds: Credentials) => void;
  interval: number;
  onIntervalChange: (interval: number) => void;
  profiles: PlantProfile[];
  activeProfileId: string;
  onProfileChange: (id: string) => void;
  customProfile: PlantProfile;
  onCustomProfileChange: (profile: PlantProfile) => void;
  isConnected?: boolean;
  dataSource: DataSource;
  onDataSourceChange: (ds: DataSource) => void;
}

export function SettingsPanel({
  credentials, onCredentialsChange, interval, onIntervalChange,
  profiles, activeProfileId, onProfileChange, customProfile, onCustomProfileChange,
  isConnected, dataSource, onDataSourceChange,
}: Props) {
  const [email, setEmail] = useState(credentials?.email || "");
  const [password, setPassword] = useState(credentials?.password || "");
  const [saved, setSaved] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const [notifyAlerts, setNotifyAlerts] = useState(true);
  const [notifySound, setNotifySound] = useState(false);

  const handleSave = () => {
    onCredentialsChange({ email, password });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const connected = isConnected ?? !!credentials;

  return (
    <div className="rounded-xl border bg-card p-4 md:p-6">
      <div className="flex items-center gap-2 mb-6">
        <Settings className="h-5 w-5 text-primary" />
        <h3 className="text-lg font-semibold text-card-foreground">Nastavenia</h3>
      </div>

      <div className="space-y-6">
        {/* Connection status */}
        {dataSource === "firebase" ? (
          <div className="flex items-center gap-3 p-3 rounded-lg bg-primary/5 border border-primary/20">
            <Flame className="h-5 w-5 text-orange-500" />
            <div className="flex-1">
              <p className="text-sm font-medium text-card-foreground">Pripojené k Firebase</p>
              <p className="text-xs text-muted-foreground break-all">bp26-20d96-default-rtdb.europe-west1.firebasedatabase.app</p>
            </div>
            <button
              onClick={() => onDataSourceChange("thingsboard")}
              className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
            >
              Prepnúť na ThingsBoard
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 border">
            {connected ? (
              <>
                <Wifi className="h-5 w-5 text-success" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-card-foreground">Pripojené k ThingsBoard</p>
                  <p className="text-xs text-muted-foreground">Dáta sa aktualizujú každých {interval} sekúnd</p>
                </div>
              </>
            ) : (
              <>
                <WifiOff className="h-5 w-5 text-muted-foreground" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-card-foreground">Demo režim</p>
                  <p className="text-xs text-muted-foreground">Zadajte prihlasovacie údaje pre zobrazenie reálnych dát</p>
                </div>
              </>
            )}
            <button
              onClick={() => onDataSourceChange("firebase")}
              className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
            >
              Prepnúť na Firebase
            </button>
          </div>
        )}

        {/* ThingsBoard credentials - only when ThingsBoard is active */}
        {dataSource === "thingsboard" && (
          <div className="space-y-3">
            <Label className="text-sm font-semibold">ThingsBoard prihlasovacie údaje</Label>
            <p className="text-xs text-muted-foreground">
              Zadajte váš e-mail a heslo pre thingsboard.cloud. Údaje sa ukladajú len lokálne v prehliadači.
            </p>
            <div>
              <Label className="text-xs">E-mail</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vas@email.com" className="mt-1" />
            </div>
            <div>
              <Label className="text-xs">Heslo</Label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="mt-1" />
            </div>
            <Button onClick={handleSave} disabled={!email || !password} className="gap-2">
              {saved ? <CheckCircle className="h-4 w-4" /> : <Save className="h-4 w-4" />}
              {saved ? "Uložené!" : "Uložiť a pripojiť"}
            </Button>
          </div>
        )}

        {/* Interval - only for ThingsBoard */}
        {dataSource === "thingsboard" && (
          <div>
            <Label className="text-sm font-medium">Interval merania (sekundy)</Label>
            <Input type="number" value={interval} onChange={(e) => onIntervalChange(Number(e.target.value))} min={5} max={300} className="mt-1.5 w-32" />
          </div>
        )}

        {/* Notifications */}
        <div className="space-y-3">
          <Label className="text-sm font-semibold">Upozornenia</Label>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-card-foreground">Zobraziť upozornenia</p>
              <p className="text-xs text-muted-foreground">Upozornenia pri prekročení limitov</p>
            </div>
            <Switch checked={notifyAlerts} onCheckedChange={setNotifyAlerts} />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-card-foreground">Zvukové upozornenia</p>
              <p className="text-xs text-muted-foreground">Pípnutie pri kritickom stave</p>
            </div>
            <Switch checked={notifySound} onCheckedChange={setNotifySound} />
          </div>
        </div>

        {/* Plant profiles */}
        <div>
          <Label className="text-sm font-medium">Aktívny profil rastliny</Label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
            {profiles.map((p) => (
              <button
                key={p.id}
                onClick={() => { onProfileChange(p.id); setShowCustom(p.id === "custom"); }}
                className={`p-3 rounded-lg border-2 text-sm transition-all ${
                  activeProfileId === p.id
                    ? "border-primary bg-primary/10 text-primary font-semibold"
                    : "border-border hover:border-primary/50 text-card-foreground"
                }`}
              >
                <span className="text-lg">{p.icon}</span>
                <div className="mt-1 truncate">{p.name}</div>
              </button>
            ))}
          </div>
        </div>

        {(showCustom || activeProfileId === "custom") && (
          <div className="bg-muted/50 rounded-lg p-4 space-y-3">
            <Label className="text-sm font-semibold">Vlastný profil</Label>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Min teplota (°C)</Label>
                <Input type="number" value={customProfile.minTemp} onChange={(e) => onCustomProfileChange({ ...customProfile, minTemp: Number(e.target.value) })} className="mt-1" />
              </div>
              <div>
                <Label className="text-xs">Max teplota (°C)</Label>
                <Input type="number" value={customProfile.maxTemp} onChange={(e) => onCustomProfileChange({ ...customProfile, maxTemp: Number(e.target.value) })} className="mt-1" />
              </div>
              <div>
                <Label className="text-xs">Min vlhkosť pôdy (%)</Label>
                <Input type="number" value={customProfile.minSoil} onChange={(e) => onCustomProfileChange({ ...customProfile, minSoil: Number(e.target.value) })} className="mt-1" />
              </div>
              <div>
                <Label className="text-xs">Max vlhkosť pôdy (%)</Label>
                <Input type="number" value={customProfile.maxSoil} onChange={(e) => onCustomProfileChange({ ...customProfile, maxSoil: Number(e.target.value) })} className="mt-1" />
              </div>
              <div className="col-span-2">
                <Label className="text-xs">Min svetlo (lux)</Label>
                <Input type="number" value={customProfile.minLight} onChange={(e) => onCustomProfileChange({ ...customProfile, minLight: Number(e.target.value) })} className="mt-1" />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
