import type { Feature, MultiPolygon, Polygon } from "geojson";
import { isSupabaseConfigured, supabase } from "./client";
import type { LngLat, TerritoryShader } from "@/types/game";

/**
 * Syncs a newly closed @turf/turf loop polygon to Supabase PostGIS
 * (`claim_territory_loop` RPC). Gracefully no-ops in local simulator mode.
 */
export async function syncClaimedLoopToPostGIS(params: {
  ownerId: string;
  feature: Feature<Polygon | MultiPolygon>;
  shader: TerritoryShader;
}): Promise<{ synced: boolean; remoteId?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { synced: false };
  }

  const { data, error } = await supabase.rpc("claim_territory_loop", {
    p_owner_id: params.ownerId,
    p_polygon_geojson: JSON.stringify(params.feature.geometry),
    p_shader: params.shader,
  });

  if (error) {
    console.warn("[TurfClash Supabase] PostGIS sync skipped:", error.message);
    return { synced: false };
  }

  return { synced: true, remoteId: String(data) };
}

/**
 * Verifies 30m proximity via PostGIS `ST_Distance` on the backend when online.
 */
export async function unlockRemoteGeoCapsule(params: {
  capsuleId: string;
  playerId: string;
  playerCoord: LngLat;
}) {
  if (!isSupabaseConfigured || !supabase) {
    return null;
  }

  const [lng, lat] = params.playerCoord;
  const { data, error } = await supabase.rpc("unlock_nearby_capsule", {
    p_capsule_id: params.capsuleId,
    p_player_id: params.playerId,
    p_player_lng: lng,
    p_player_lat: lat,
  });

  if (error) {
    throw new Error(error.message);
  }
  return data;
}
