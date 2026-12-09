---
name: turfclash-dev
description: Development, testing, PostGIS migration, and multi-laptop Git sync workflow for the TurfClash mobile game. Activate when running, extending, or syncing TurfClash.
---

# TurfClash Developer Workflow Skill

## 1. Running the Interactive Prototype
- **Web Instant Preview (fastest desk test):**
  `npx.cmd expo start --web`
- **Phone Testing (Expo Go / Dev Client):**
  `npx.cmd expo start` (scan QR code on phone in same Wi-Fi, or add `--tunnel`)
- **Typecheck before committing:**
  `npx.cmd tsc --noEmit`

## 2. Testing Core Loops with the Dev Telemetry Simulator
1. Click **`DEV SIMULATOR`** (bottom-right cyan pill on the map).
2. Press **`AUTO-WALK TURF LOOP`** to watch the player walk a GPS loop, cut `KOBRA_99`'s rival trail, steal overlapping rival turf via `@turf/turf`, and merge the enclosed polygon.
3. Use the **24m GPS D-Pad** to walk within **30m** of purple/amber **Geo-Capsules** and tap them to unlock.
4. Test all 5 telemetry injectors (`+850 Steps`, `+6 Floors`, `S-Bahn Ride`, `Smooth Car 95%`, `Harsh Driving`, `7.8h Sleep Sync`).

## 3. Applying Supabase PostGIS Schema
1. Open a Supabase project -> **SQL Editor**.
2. Paste and run `supabase/migrations/001_turfclash_postgis_schema.sql`.
3. Copy `.env.example` to `.env` and fill in `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

## 4. Safe Multi-Laptop Git Sync (Isolated from University Git)
- Always use `--local` git config and the `github-personal` SSH host alias (`scripts/connect-personal-github.ps1`).
- Before switching laptops: `git add -A; git commit -m "..."; git push`
- On the other laptop: `git pull; npm.cmd install`
