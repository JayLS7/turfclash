-- ============================================================================
-- TURFCLASH: PostgreSQL + PostGIS Schema, Spatial Indexes, RLS & Realtime RPCs
-- ============================================================================

create extension if not exists "pgcrypto";
create extension if not exists "postgis";

-- 1. ENUMS
do $$ begin
  create type movement_mode as enum ('IDLE', 'FOOT', 'ELEVATION', 'TRANSIT', 'CAR_FLOW', 'SLEEP_SYNC');
exception when duplicate_object then null; end $$;

do $$ begin
  create type structure_kind as enum ('HQ', 'EXTRACTOR_BIOMASS', 'EXTRACTOR_ORE', 'WALL', 'LASER_TURRET', 'CANNON_TURRET', 'EMP_TRAP');
exception when duplicate_object then null; end $$;

do $$ begin
  create type fitna_kind as enum ('RESOURCE_HEIST', 'RADAR_SPOOF', 'TURRET_SCRAMBLE');
exception when duplicate_object then null; end $$;

do $$ begin
  create type capsule_kind as enum ('VOICE_NOTE', 'PHOTO_DROP', 'RESOURCE_GIFT', 'EMP_MINE');
exception when duplicate_object then null; end $$;

do $$ begin
  create type territory_shader as enum ('NEON_GRID', 'MAGMA_CORE', 'DIGITAL_CAMO', 'CYBER_VIOLET');
exception when duplicate_object then null; end $$;

-- 2. ALLIANCES
create table if not exists public.alliances (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  tag varchar(5) not null unique,
  banner_color text not null default '#00F0FF',
  banner_emblem text not null default 'shield-bolt',
  created_at timestamptz not null default now()
);

-- 3. PLAYER PROFILES & 5 STRATEGIC RESOURCES
create table if not exists public.player_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  callsign text not null unique,
  alliance_id uuid references public.alliances(id) on delete set null,
  -- 5 Core Telemetry Resources
  biomass integer not null default 250 check (biomass >= 0),
  ore integer not null default 140 check (ore >= 0),
  volt integer not null default 110 check (volt >= 0),
  fuel integer not null default 90 check (fuel >= 0),
  precision_ammo integer not null default 35 check (precision_ammo >= 0),
  -- Overnight Sleep-Recharged Shield (0..100)
  shield_integrity numeric(5,2) not null default 75.00 check (shield_integrity between 0 and 100),
  shield_active_until timestamptz,
  -- Army & Progression
  trained_troops integer not null default 15 check (trained_troops >= 0),
  xp integer not null default 0,
  equipped_shader territory_shader not null default 'NEON_GRID',
  trail_color text not null default '#00F0FF',
  hq_skin text not null default 'CITADEL_MK1',
  -- Last known position
  last_mode movement_mode not null default 'IDLE',
  last_location geography(Point, 4326),
  updated_at timestamptz not null default now()
);

create index if not exists idx_player_profiles_location
  on public.player_profiles using gist (last_location);

-- 4. TERRITORIES (Claimed Paper.io GeoJSON Polygons)
create table if not exists public.territories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.player_profiles(id) on delete cascade,
  alliance_id uuid references public.alliances(id) on delete set null,
  geom geometry(MultiPolygon, 4326) not null,
  area_sqm double precision generated always as (ST_Area(geom::geography)) stored,
  shader territory_shader not null default 'NEON_GRID',
  captured_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_territories_geom
  on public.territories using gist (geom);

-- 5. ACTIVE MOVEMENT TRAILS (Cuttable Paper.io Live Trails)
create table if not exists public.active_trails (
  player_id uuid primary key references public.player_profiles(id) on delete cascade,
  trail_geom geometry(LineString, 4326) not null,
  mode movement_mode not null default 'FOOT',
  is_shielded boolean not null default false,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_active_trails_geom
  on public.active_trails using gist (trail_geom);

-- 6. CONTROL ZONES (King-of-the-Hill Real-World POIs)
create table if not exists public.control_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  landmark_type text not null default 'TRANSIT_HUB',
  center geography(Point, 4326) not null,
  radius_m integer not null default 90,
  bonus_resource text not null default 'volt',
  hourly_yield integer not null default 45,
  controlling_player_id uuid references public.player_profiles(id) on delete set null,
  controlling_alliance_id uuid references public.alliances(id) on delete set null,
  captured_at timestamptz
);

create index if not exists idx_control_zones_center
  on public.control_zones using gist (center);

-- 7. MAP-NATIVE 2.5D BASE STRUCTURES
create table if not exists public.base_structures (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.player_profiles(id) on delete cascade,
  territory_id uuid references public.territories(id) on delete set null,
  kind structure_kind not null,
  level integer not null default 1 check (level between 1 and 15),
  hp integer not null default 500 check (hp >= 0),
  max_hp integer not null default 500 check (max_hp > 0),
  uncollected_yield integer not null default 0 check (uncollected_yield >= 0),
  scrambled_until timestamptz, -- Set when hit by Fitna TURRET_SCRAMBLE
  location geography(Point, 4326) not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_base_structures_location
  on public.base_structures using gist (location);

-- 8. CO-OP WORLD BOSSES
create table if not exists public.world_bosses (
  id uuid primary key default gen_random_uuid(),
  codename text not null,
  tier integer not null default 1,
  current_hp integer not null,
  max_hp integer not null,
  reward_ore integer not null default 300,
  reward_precision_ammo integer not null default 50,
  location geography(Point, 4326) not null,
  spawns_at timestamptz not null default now(),
  despawns_at timestamptz not null default (now() + interval '6 hours')
);

create index if not exists idx_world_bosses_location
  on public.world_bosses using gist (location);

-- 9. "FITNA" MODE (Social Sabotage with Strict 2-4h Anti-Griefing Expiration)
create table if not exists public.fitna_events (
  id uuid primary key default gen_random_uuid(),
  attacker_id uuid not null references public.player_profiles(id) on delete cascade,
  target_id uuid not null references public.player_profiles(id) on delete cascade,
  kind fitna_kind not null,
  payload jsonb not null default '{}'::jsonb,
  fake_marker_location geography(Point, 4326),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '2 hours'),
  -- Anti-griefing rule: sabotage never lasts longer than 4 hours
  constraint chk_fitna_anti_grief_cap check (
    expires_at <= created_at + interval '4 hours'
  )
);

-- 10. GEO-CAPSULES (30m Proximity-Locked Real-World Drops)
create table if not exists public.geo_capsules (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.player_profiles(id) on delete cascade,
  kind capsule_kind not null,
  title text not null,
  media_url text,
  resource_payload jsonb not null default '{}'::jsonb,
  emp_damage integer not null default 0,
  unlock_radius_m integer not null default 30 check (unlock_radius_m between 10 and 100),
  is_claimed boolean not null default false,
  claimed_by uuid references public.player_profiles(id) on delete set null,
  location geography(Point, 4326) not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '48 hours')
);

create index if not exists idx_geo_capsules_location
  on public.geo_capsules using gist (location);

-- 11. TELEMETRY LOGS (Includes Smooth Driving Safety Audit)
create table if not exists public.telemetry_logs (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.player_profiles(id) on delete cascade,
  mode movement_mode not null,
  steps_delta integer not null default 0,
  elevation_gain_m numeric(7,2) not null default 0,
  distance_m numeric(9,2) not null default 0,
  smooth_flow_score numeric(5,2) check (smooth_flow_score between 0 and 100),
  sleep_hours numeric(4,2),
  resources_awarded jsonb not null default '{}'::jsonb,
  recorded_at timestamptz not null default now()
);

-- ============================================================================
-- POSTGIS RPC FUNCTIONS
-- ============================================================================

-- RPC 1: Claim a closed loop polygon & subtract overlap from unshielded rivals
create or replace function public.claim_territory_loop(
  p_owner_id uuid,
  p_polygon_geojson text,
  p_shader territory_shader default 'NEON_GRID'
)
returns uuid
language plpgsql
security definer
as $$
declare
  v_new_geom geometry(MultiPolygon, 4326);
  v_territory_id uuid;
begin
  v_new_geom := ST_Multi(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(p_polygon_geojson), 4326)));

  -- Carve out overlapping turf from unshielded rival territories
  update public.territories t
  set geom = ST_Multi(ST_MakeValid(ST_Difference(t.geom, v_new_geom))),
      updated_at = now()
  from public.player_profiles pp
  where t.owner_id <> p_owner_id
    and pp.id = t.owner_id
    and (pp.shield_active_until is null or pp.shield_active_until < now())
    and ST_Intersects(t.geom, v_new_geom);

  -- Delete completely consumed rival territories
  delete from public.territories
  where ST_IsEmpty(geom) or ST_Area(geom::geography) < 25;

  -- Merge with existing player territory or create new row
  select id into v_territory_id
  from public.territories
  where owner_id = p_owner_id
  limit 1;

  if v_territory_id is not null then
    update public.territories
    set geom = ST_Multi(ST_MakeValid(ST_Union(geom, v_new_geom))),
        shader = p_shader,
        updated_at = now()
    where id = v_territory_id;
  else
    insert into public.territories (owner_id, geom, shader)
    values (p_owner_id, v_new_geom, p_shader)
    returning id into v_territory_id;
  end if;

  -- Clear active trail upon loop closure
  delete from public.active_trails where player_id = p_owner_id;

  return v_territory_id;
end;
$$;

-- RPC 2: Server-enforced 30m proximity unlock for Geo-Capsules
create or replace function public.unlock_nearby_capsule(
  p_capsule_id uuid,
  p_player_id uuid,
  p_player_lng double precision,
  p_player_lat double precision
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_capsule public.geo_capsules%rowtype;
  v_distance_m double precision;
begin
  select * into v_capsule
  from public.geo_capsules
  where id = p_capsule_id and not is_claimed
  for update;

  if not found then
    raise exception 'Capsule already claimed or expired';
  end if;

  v_distance_m := ST_Distance(
    v_capsule.location,
    ST_SetSRID(ST_MakePoint(p_player_lng, p_player_lat), 4326)::geography
  );

  if v_distance_m > v_capsule.unlock_radius_m then
    raise exception 'Too far away (% m). Move within % m to unlock.',
      round(v_distance_m::numeric, 1), v_capsule.unlock_radius_m;
  end if;

  update public.geo_capsules
  set is_claimed = true,
      claimed_by = p_player_id
  where id = p_capsule_id;

  return jsonb_build_object(
    'id', v_capsule.id,
    'kind', v_capsule.kind,
    'title', v_capsule.title,
    'media_url', v_capsule.media_url,
    'resource_payload', v_capsule.resource_payload,
    'emp_damage', v_capsule.emp_damage,
    'distance_m', round(v_distance_m::numeric, 1)
  );
end;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY & REALTIME
-- ============================================================================
alter table public.player_profiles enable row level security;
alter table public.territories enable row level security;
alter table public.active_trails enable row level security;
alter table public.control_zones enable row level security;
alter table public.base_structures enable row level security;
alter table public.world_bosses enable row level security;
alter table public.fitna_events enable row level security;
alter table public.geo_capsules enable row level security;

create policy "Public tactical map read" on public.territories for select using (true);
create policy "Public trails read" on public.active_trails for select using (true);
create policy "Public control zones read" on public.control_zones for select using (true);
create policy "Public structures read" on public.base_structures for select using (true);
create policy "Public world bosses read" on public.world_bosses for select using (true);
create policy "Public capsules radar read" on public.geo_capsules for select using (true);
create policy "Target or attacker fitna read" on public.fitna_events
  for select using (auth.uid() = attacker_id or auth.uid() = target_id);
