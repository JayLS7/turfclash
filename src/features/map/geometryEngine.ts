import * as turf from "@turf/turf";
import type { Feature, MultiPolygon, Polygon } from "geojson";
import type { LngLat } from "@/types/game";

/**
 * Builds a clean rectangular or radial starter territory polygon around a coordinate.
 */
export function createStarterHexPolygon(
  center: LngLat,
  radiusMeters = 85
): Feature<Polygon> {
  return turf.circle(center, radiusMeters / 1000, {
    steps: 6,
    units: "kilometers",
  });
}

/**
 * Calculates distance in meters between two WGS84 [lng, lat] points.
 */
export function distanceMetersBetween(a: LngLat, b: LngLat): number {
  return turf.distance(turf.point(a), turf.point(b), { units: "meters" });
}

/**
 * Checks if a coordinate lies inside a claimed territory polygon.
 */
export function isPointInsideTerritory(
  coord: LngLat,
  territory: Feature<Polygon | MultiPolygon>
): boolean {
  try {
    return turf.booleanPointInPolygon(turf.point(coord), territory);
  } catch {
    return false;
  }
}

export interface LoopDetectionResult {
  closed: boolean;
  polygon?: Feature<Polygon | MultiPolygon>;
  areaSqm?: number;
}

/**
 * Paper.io Loop Closing Engine powered by @turf/turf:
 * Closes a loop when:
 *  A) The trail has >= 4 vertices and the latest vertex comes within `snapMeters` (28m)
 *     of an earlier vertex (at least 3 steps back), OR
 *  B) The latest segment self-intersects an earlier non-adjacent trail segment, OR
 *  C) The player exited their home territory and just re-entered it!
 */
export function detectAndCloseTrailLoop(
  trail: LngLat[],
  existingPlayerTerritory?: Feature<Polygon | MultiPolygon> | null,
  snapMeters = 28
): LoopDetectionResult {
  if (trail.length < 4) {
    return { closed: false };
  }

  const latest = trail[trail.length - 1];
  let loopRing: LngLat[] | null = null;

  // Case A: Proximity snap to an earlier trail vertex
  for (let i = 0; i <= trail.length - 4; i++) {
    const dist = distanceMetersBetween(latest, trail[i]);
    if (dist <= snapMeters) {
      loopRing = [...trail.slice(i), trail[i]];
      break;
    }
  }

  // Case B: Segment self-intersection check
  if (!loopRing && trail.length >= 5) {
    const lastSeg = turf.lineString([trail[trail.length - 2], latest]);
    const earlyLine = turf.lineString(trail.slice(0, trail.length - 2));
    const hits = turf.lineIntersect(lastSeg, earlyLine);
    if (hits.features.length > 0) {
      const hitCoord = hits.features[0].geometry.coordinates as LngLat;
      loopRing = [hitCoord, ...trail.slice(1, trail.length - 1), hitCoord];
    }
  }

  // Case C: Exited home turf and re-entered home turf
  if (!loopRing && existingPlayerTerritory) {
    const startedInside = isPointInsideTerritory(trail[0], existingPlayerTerritory);
    const endedInside = isPointInsideTerritory(latest, existingPlayerTerritory);
    const wentOutside = trail
      .slice(1, -1)
      .some((pt) => !isPointInsideTerritory(pt, existingPlayerTerritory));

    if (startedInside && wentOutside && endedInside) {
      loopRing = [...trail, trail[0]];
    }
  }

  if (!loopRing || loopRing.length < 4) {
    return { closed: false };
  }

  try {
    const rawPoly = turf.polygon([loopRing]);
    const unkinked = turf.unkinkPolygon(rawPoly);
    if (unkinked.features.length === 0) {
      return { closed: false };
    }

    let merged: Feature<Polygon | MultiPolygon> = unkinked.features[0];
    for (let i = 1; i < unkinked.features.length; i++) {
      const u = turf.union(
        turf.featureCollection([merged, unkinked.features[i]])
      );
      if (u) merged = u;
    }

    // Merge with existing player territory if overlapping or adjacent
    if (existingPlayerTerritory) {
      const unioned = turf.union(
        turf.featureCollection([existingPlayerTerritory, merged])
      );
      if (unioned) {
        merged = unioned;
      }
    }

    const areaSqm = Math.round(turf.area(merged));
    if (areaSqm < 120) {
      return { closed: false };
    }

    return {
      closed: true,
      polygon: merged,
      areaSqm,
    };
  } catch {
    return { closed: false };
  }
}

/**
 * Checks whether a newly walked segment [prev, next] cuts an unshielded rival trail.
 */
export function doesSegmentCutRivalTrail(
  prev: LngLat,
  next: LngLat,
  rivalTrail: LngLat[]
): boolean {
  if (rivalTrail.length < 2) return false;
  try {
    const playerSeg = turf.lineString([prev, next]);
    const rivalLine = turf.lineString(rivalTrail);
    const intersections = turf.lineIntersect(playerSeg, rivalLine);
    if (intersections.features.length > 0) return true;

    // Also allow 14m close-quarters trail cut on GPS coordinates
    return rivalTrail.some((pt) => distanceMetersBetween(next, pt) <= 14);
  } catch {
    return false;
  }
}

/**
 * Subtracts newly captured player polygon from an unshielded rival polygon (Turf Steal!).
 */
export function subtractStolenTurf(
  rivalFeature: Feature<Polygon | MultiPolygon>,
  claimedFeature: Feature<Polygon | MultiPolygon>
): { remaining: Feature<Polygon | MultiPolygon> | null; stolenSqm: number } {
  try {
    if (!turf.booleanIntersects(rivalFeature, claimedFeature)) {
      return { remaining: rivalFeature, stolenSqm: 0 };
    }
    const beforeArea = turf.area(rivalFeature);
    const diff = turf.difference(
      turf.featureCollection([rivalFeature, claimedFeature])
    );
    if (!diff) {
      return { remaining: null, stolenSqm: Math.round(beforeArea) };
    }
    const afterArea = turf.area(diff);
    return {
      remaining: afterArea >= 40 ? diff : null,
      stolenSqm: Math.max(0, Math.round(beforeArea - afterArea)),
    };
  } catch {
    return { remaining: rivalFeature, stolenSqm: 0 };
  }
}
