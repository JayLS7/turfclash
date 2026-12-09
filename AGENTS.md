# TurfClash — Antigravity Agent Architecture & Rules

## Project Overview
**TurfClash** is a cross-platform (iOS, Android & Web Simulator) real-world tactical strategy, territory control (*Paper.io* loops), 2.5D map-native base building, co-op world bosses, location-locked Geo-Capsules (30m radius), and social sabotage (**Fitna Mode**) game powered by multi-modal movement and health telemetry.

## Tech Stack
- **App Framework:** Expo SDK 52 + Expo Router (`app/`) + TypeScript (`strict: true`), ready for `expo-dev-client`.
- **Styling & Icons:** NativeWind (Tailwind CSS) + StyleSheet tactical HUD + `lucide-react-native` + `react-native-svg`.
- **Geospatial & Map:** `@turf/turf` for loop detection, polygon union, rival trail cutting, turf subtraction, and 30m proximity locks. Dual map layer: instant Web-Mercator Dark Cyber-Cartography SVG/Tile engine (`TacticalMapCanvas.tsx`) + `@rnmapbox/maps` native bridge (`MapboxNativeBridge.tsx`).
- **State Management:** Zustand (`useTelemetryStore.ts` with AsyncStorage persistence, `useGameWorldStore.ts`).
- **Backend:** Supabase PostgreSQL + PostGIS (`supabase/migrations/001_turfclash_postgis_schema.sql`).

## Non-Negotiable Game & Safety Rules
1. **Driving Safety Rule:** In `src/features/telemetry/movementClassifier.ts`, car telemetry MUST only reward smooth acceleration, steady cruising, and gentle braking (`accelVarianceG` flow score) — **never** reward high top speeds (apply safety penalty above 120 km/h).
2. **Fitna Anti-Griefing Rule:** Social sabotage cards (`RESOURCE_HEIST`, `RADAR_SPOOF`, `TURRET_SCRAMBLE`) expire automatically within **2–4 hours** (enforced both in client catalog and PostgreSQL `chk_fitna_anti_grief_cap` constraint) and never destroy permanent structure levels.
3. **Geo-Capsule Physical Lock:** Geo-Capsules require physical proximity `<= 30m` verified via `@turf/turf` on client and PostGIS `ST_Distance` in `unlock_nearby_capsule` RPC.
4. **Git Account Isolation:** Always keep Git config `--local` in this repository. Never overwrite `--global` Git settings (reserved for university repositories).

## Roadmap Status
- [x] **Step 1 – Project Setup & Architecture:** Folder structure, Zustand stores, PostGIS SQL migration, core TypeScript types.
- [x] **Step 2 – Tactical Map & Territory Engine:** Dark Cyber-Cartography map, GeoJSON polygon shaders, `@turf/turf` loop-closing & rival turf stealing, collapsible Dev Telemetry Simulator.
- [x] **Step 3 (Prototype Ready) – Base Building & HUD:** 5-resource top HUD, 2.5D isometric structure placement inside claimed territory.
- [ ] **Step 4 (Next Expansion) – Realtime Multiplayer Raids & Live Supabase Channels:** Connect Supabase Auth + Realtime broadcast channels for live multiplayer trail cutting and push notifications on Fitna events.
- [ ] **Step 5 (Native Prebuild) – HealthKit, Health Connect & Background Location:** Run `npx expo prebuild` / EAS Dev Client to activate background `expo-location`, `react-native-health`, and `react-native-health-connect`.
