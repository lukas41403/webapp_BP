

# Add Firebase Realtime Database as Data Source

## Overview
Add Firebase RTDB as an alternative data source alongside ThingsBoard. Users can toggle between the two sources via a button in the UI.

## Technical Details

**Note:** The Firebase API key and database URL are public/publishable keys, so they can be stored directly in the codebase.

### 1. Install Firebase SDK
Add `firebase` npm package.

### 2. Create `src/lib/firebase.ts`
- Initialize Firebase app with the provided config (apiKey, databaseURL)
- Export `fetchFromFirebase()` that reads `/skleník/data` from RTDB
- Map Firebase data to the existing `TelemetryData` interface (temperature, humidity, soilMoisture, lightIntensity, pressure, fanStatus, pumpStatus)
- Handle errors gracefully, returning `null` on failure

### 3. Update `src/hooks/useGreenhouse.ts`
- Accept a new `dataSource: "thingsboard" | "firebase"` parameter
- When `dataSource === "firebase"`, call `fetchFromFirebase()` instead of `fetchTelemetry()`
- RPC commands (fan/pump) still go through ThingsBoard proxy regardless of source
- Keep existing polling interval (10s)

### 4. Update `src/pages/Index.tsx`
- Add `dataSource` state (`"thingsboard" | "firebase"`)
- Add a toggle button (e.g., segmented control or simple button) in the header area showing current source
- Pass `dataSource` to `useGreenhouse`
- Store preference in localStorage for persistence

### Files Changed
- **New:** `src/lib/firebase.ts`
- **Modified:** `src/hooks/useGreenhouse.ts`, `src/pages/Index.tsx`
- **Package:** add `firebase` dependency

