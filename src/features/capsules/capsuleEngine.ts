import { distanceMetersBetween } from "@/features/map/geometryEngine";
import type { GeoCapsule, LngLat } from "@/types/game";

export const CAPSULE_UNLOCK_RADIUS_METERS = 30;

export function getCapsuleDistanceMeters(
  playerCoord: LngLat,
  capsule: GeoCapsule
): number {
  return Math.round(distanceMetersBetween(playerCoord, capsule.coordinate));
}

export function canUnlockCapsule(
  playerCoord: LngLat,
  capsule: GeoCapsule
): boolean {
  if (capsule.isUnlocked) return false;
  return (
    distanceMetersBetween(playerCoord, capsule.coordinate) <=
    capsule.unlockRadiusMeters
  );
}
