import * as turf from "@turf/turf";
import type { Feature, MultiPolygon, Polygon } from "geojson";
import type { LngLat } from "@/types/game";

export function createStarterHexPolygon(
  center: LngLat,
  radiusMeters = 85
): Feature<Polygon> {
  return turf.circle(center, radiusMeters / 1000, {
    steps: 6,
    units: "kilometers",
  });
}

export function distanceMetersBetween(a: LngLat, b: LngLat): number {
  return turf.distance(turf.point(a), turf.point(b), { units: "meters" });
}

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

function buildCleanClosedRing(points: LngLat[]): LngLat[] | null {
  const deduped: LngLat[] = [];
  for (const pt of points) {
    if (
      deduped.length === 0 ||
      distanceMetersBetween(deduped[deduped.length - 1], pt) > 0.8
    ) {
      deduped.push(pt);
    }
  }
  if (deduped.length < 3) return null;

  const first = deduped[0];
  const last = deduped[deduped.length - 1];
  if (distanceMetersBetween(first, last) <= 0.8) {
    deduped[deduped.length - 1] = [first[0], first[1]];
  } else {
    deduped.push([first[0], first[1]]);
  }

  return deduped.length >= 4 ? deduped : null;
}

export interface LoopDetectionResult {
  closed: boolean;
  polygon?: Feature<Polygon | MultiPolygon>;
  areaSqm?: number;
}

export function detectAndCloseTrailLoop(
  trail: LngLat[],
  existingPlayerTerritory?: Feature<Polygon | MultiPolygon> | null,
  snapMeters = 30
): LoopDetectionResult {
  if (trail.length < 4) {
    return { closed: false };
  }

  const latest = trail[trail.length - 1];
  let candidatePoints: LngLat[] | null = null;

  // Case A: Proximity snap to an earlier trail vertex
  for (let i = 0; i <= trail.length - 4; i++) {
    const dist = distanceMetersBetween(latest, trail[i]);
    if (dist <= snapMeters) {
      candidatePoints = trail.slice(i, trail.length - 1);
      break;
    }
  }

  // Case B: Segment self-intersection
  if (!candidatePoints && trail.length >= 5) {
    const lastSeg = turf.lineString([trail[trail.length - 2], latest]);
    const earlyLine = turf.lineString(trail.slice(0, trail.length - 2));
    const hits = turf.lineIntersect(lastSeg, earlyLine);
    if (hits.features.length > 0) {
      const hitCoord = hits.features[0].geometry.coordinates as LngLat;
      candidatePoints = [hitCoord, ...trail.slice(1, trail.length - 1)];
    }
  }

  // Case C: Exited home turf and re-entered home turf
  if (!candidatePoints && existingPlayerTerritory) {
    const startedInside = isPointInsideTerritory(trail[0], existingPlayerTerritory);
    const endedInside = isPointInsideTerritory(latest, existingPlayerTerritory);
    const wentOutside = trail
      .slice(1, -1)
      .some((pt) => !isPointInsideTerritory(pt, existingPlayerTerritory));

    if (startedInside && wentOutside && endedInside) {
      candidatePoints = [...trail];
    }
  }

  if (!candidatePoints) {
    return { closed: false };
  }

  const closedRing = buildCleanClosedRing(candidatePoints);
  if (!closedRing) {
    return { closed: false };
  }

  try {
    const rawPoly = turf.polygon([closedRing]);
    let merged: Feature<Polygon | MultiPolygon> = rawPoly;

    // Safely resolve self-kinks if any exist
    const kinks = turf.kinks(rawPoly);
    if (kinks.features.length > 0) {
      const unkinked = turf.unkinkPolygon(rawPoly);
      if (unkinked.features.length > 0) {
        merged = unkinked.features[0];
        for (let i = 1; i < unkinked.features.length; i++) {
          const u = turf.union(
            turf.featureCollection([merged, unkinked.features[i]])
          );
          if (u) merged = u;
        }
      }
    }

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
    return rivalTrail.some((pt) => distanceMetersBetween(next, pt) <= 16);
  } catch {
    return false;
  }
}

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
