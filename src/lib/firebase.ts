import type { TelemetryData } from "./thingsboard";

const FIREBASE_BASE =
  "https://bp26-20d96-default-rtdb.europe-west1.firebasedatabase.app";
const AUTH_KEY = "AIzaSyBzKKSF46GGpAUS8uMG_nIHjaP4VKZ6RW0";
const DATA_URL = `${FIREBASE_BASE}/sklen%C3%ADk/data.json?auth=${AUTH_KEY}`;
const HISTORIA_URL = `${FIREBASE_BASE}/sklen%C3%ADk/historia.json?auth=${AUTH_KEY}`;

export const FIREBASE_DB_URL = FIREBASE_BASE;

function mapSnapshot(d: Record<string, unknown>): TelemetryData {
  return {
    temperature: Number(d.temperature ?? 0),
    humidity: Number(d.humidity ?? 0),
    soilMoisture: Number(d.soil ?? 0),
    lightIntensity: Number(d.light ?? 0),
    pressure: Number(d.pressure ?? 0),
    fanStatus: Boolean(d.fan ?? false),
    pumpStatus: Boolean(d.pump ?? false),
  };
}

export async function fetchFromFirebase(): Promise<TelemetryData | null> {
  try {
    const res = await fetch(DATA_URL);
    if (!res.ok) {
      console.error("Firebase fetch failed:", res.status);
      return null;
    }
    const data = await res.json();
    if (!data || typeof data !== "object") return null;
    return mapSnapshot(data);
  } catch (error) {
    console.error("Error fetching data from Firebase:", error);
    return null;
  }
}

export interface FirebaseHistoryPoint {
  temperature: number;
  humidity: number;
  light: number;
  soil: number;
  ts: number;
}

export async function fetchFirebaseHistory(): Promise<FirebaseHistoryPoint[]> {
  try {
    const res = await fetch(HISTORIA_URL);
    if (!res.ok) return [];
    const data = await res.json();
    if (!data || typeof data !== "object") return [];
    return Object.values(data) as FirebaseHistoryPoint[];
  } catch (e) {
    console.error("Firebase history fetch error:", e);
    return [];
  }
}

export function subscribeToFirebase(
  onData: (data: TelemetryData) => void,
  onError: (error: Error) => void,
): () => void {
  let active = true;

  const poll = async () => {
    try {
      const data = await fetchFromFirebase();
      if (active && data) onData(data);
    } catch (e) {
      if (active) onError(e instanceof Error ? e : new Error(String(e)));
    }
  };

  poll();
  const interval = setInterval(poll, 5000);

  return () => {
    active = false;
    clearInterval(interval);
  };
}
