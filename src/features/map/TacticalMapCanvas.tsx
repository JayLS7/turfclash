import React, { useMemo, useState } from "react";
import {
  Image,
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon as SvgPolygon,
  Polyline,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";
import { Crosshair, LocateFixed, Minus, Plus } from "lucide-react-native";
import type { Feature, MultiPolygon, Polygon } from "geojson";
import { getCapsuleDistanceMeters } from "@/features/capsules/capsuleEngine";
import { requestForegroundGpsLocation } from "@/features/telemetry/healthSensorsBridge";
import { useGameWorldStore } from "@/store/useGameWorldStore";
import type { LngLat } from "@/types/game";

const TILE_SIZE = 256;

function lngLatToWorldPx(coord: LngLat, zoom: number): { x: number; y: number } {
  const [lng, lat] = coord;
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * scale;
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const y =
    (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldPxToLngLat(px: number, py: number, zoom: number): LngLat {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lng = (px / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * py) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return [lng, lat];
}

function metersPerPixelAtLat(lat: number, zoom: number): number {
  return (
    (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom)
  );
}

function extractPolygonRings(feature: Feature<Polygon | MultiPolygon>): LngLat[][] {
  if (feature.geometry.type === "Polygon") {
    return [feature.geometry.coordinates[0] as LngLat[]];
  }
  return feature.geometry.coordinates.map((poly) => poly[0] as LngLat[]);
}

export const TacticalMapCanvas: React.FC = () => {
  const [viewport, setViewport] = useState({ width: 420, height: 780 });
  const [zoom, setZoom] = useState(16);
  const [cameraOffsetPx, setCameraOffsetPx] = useState({ x: 0, y: 0 });

  const {
    playerPosition,
    playerTrail,
    territories,
    rivalTrails,
    controlZones,
    structures,
    worldBosses,
    capsules,
    activeFitnaEffects,
    selectedBuildKind,
    movePlayerTo,
    placeStructureAt,
    tryUnlockCapsule,
  } = useGameWorldStore();

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (
      width > 0 &&
      height > 0 &&
      (Math.abs(width - viewport.width) > 2 ||
        Math.abs(height - viewport.height) > 2)
    ) {
      setViewport({ width, height });
    }
  };

  const centerWorld = useMemo(() => {
    const base = lngLatToWorldPx(playerPosition, zoom);
    return {
      x: base.x + cameraOffsetPx.x,
      y: base.y + cameraOffsetPx.y,
    };
  }, [playerPosition, zoom, cameraOffsetPx]);

  const project = (coord: LngLat) => {
    const w = lngLatToWorldPx(coord, zoom);
    return {
      x: w.x - centerWorld.x + viewport.width / 2,
      y: w.y - centerWorld.y + viewport.height / 2,
    };
  };

  const unproject = (screenX: number, screenY: number): LngLat => {
    const wx = screenX - viewport.width / 2 + centerWorld.x;
    const wy = screenY - viewport.height / 2 + centerWorld.y;
    return worldPxToLngLat(wx, wy, zoom);
  };

  const mPerPx = metersPerPixelAtLat(playerPosition[1], zoom);

  // Watermark-free OpenStreetMap tiles inverted into Cyber-Cartography Dark Mode
  const visibleTiles = useMemo(() => {
    const minTileX = Math.floor((centerWorld.x - viewport.width / 2) / TILE_SIZE);
    const maxTileX = Math.floor((centerWorld.x + viewport.width / 2) / TILE_SIZE);
    const minTileY = Math.floor((centerWorld.y - viewport.height / 2) / TILE_SIZE);
    const maxTileY = Math.floor((centerWorld.y + viewport.height / 2) / TILE_SIZE);
    const maxIdx = Math.pow(2, zoom);

    const tiles: Array<{ key: string; url: string; left: number; top: number }> = [];
    for (let tx = minTileX; tx <= maxTileX; tx++) {
      for (let ty = minTileY; ty <= maxTileY; ty++) {
        if (ty < 0 || ty >= maxIdx) continue;
        const wrappedX = ((tx % maxIdx) + maxIdx) % maxIdx;
        tiles.push({
          key: `${zoom}-${wrappedX}-${ty}`,
          url: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`,
          left: tx * TILE_SIZE - centerWorld.x + viewport.width / 2,
          top: ty * TILE_SIZE - centerWorld.y + viewport.height / 2,
        });
      }
    }
    return tiles;
  }, [centerWorld, viewport, zoom]);

  const handleMapTap = (evt: any) => {
    const { locationX, locationY } = evt.nativeEvent;
    if (typeof locationX !== "number" || typeof locationY !== "number") return;

    const tappedCoord = unproject(locationX, locationY);

    if (selectedBuildKind) {
      placeStructureAt(tappedCoord);
      return;
    }

    for (const cap of capsules) {
      if (cap.isUnlocked) continue;
      const p = project(cap.coordinate);
      const distPx = Math.hypot(locationX - p.x, locationY - p.y);
      if (distPx <= 26) {
        tryUnlockCapsule(cap.id);
        return;
      }
    }

    movePlayerTo(tappedCoord, true);
  };

  const handleSyncRealGps = async () => {
    const liveCoord = await requestForegroundGpsLocation();
    if (liveCoord) {
      setCameraOffsetPx({ x: 0, y: 0 });
      movePlayerTo(liveCoord, false);
    }
  };

  const playerScreen = project(playerPosition);

  const webDarkFilterStyle =
    Platform.OS === "web"
      ? ({
          filter:
            "invert(1) hue-rotate(185deg) brightness(0.62) contrast(1.25) saturate(0.75)",
        } as any)
      : undefined;

  return (
    <View style={styles.container} onLayout={onLayout}>
      {/* Layer 1: Real-World Dark Cyber-Cartography Street Backdrop */}
      <View
        style={[StyleSheet.absoluteFill, webDarkFilterStyle]}
        pointerEvents="none"
      >
        {visibleTiles.map((tile) => (
          <Image
            key={tile.key}
            source={{ uri: tile.url }}
            style={{
              position: "absolute",
              left: tile.left,
              top: tile.top,
              width: TILE_SIZE,
              height: TILE_SIZE,
              opacity: Platform.OS === "web" ? 0.78 : 0.22,
            }}
          />
        ))}
      </View>

      {/* Dark Navy Tactical Atmosphere Tint */}
      <View style={styles.tintOverlay} pointerEvents="none" />

      {/* Layer 2: Tactical GeoJSON Polygons, 2.5D Structures, Trails & POIs */}
      <Pressable style={StyleSheet.absoluteFill} onPress={handleMapTap}>
        <Svg width={viewport.width} height={viewport.height}>
          <Defs>
            <LinearGradient id="rivalTurfGrad" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#F43F5E" stopOpacity="0.34" />
              <Stop offset="100%" stopColor="#9F1239" stopOpacity="0.15" />
            </LinearGradient>
          </Defs>

          {/* Subtle Cyber Radar Grid Lines */}
          {Array.from({ length: 12 }).map((_, idx) => {
            const x = (viewport.width / 11) * idx;
            const y = (viewport.height / 11) * idx;
            return (
              <G key={`grid-${idx}`}>
                <Line
                  x1={x}
                  y1={0}
                  x2={x}
                  y2={viewport.height}
                  stroke="#00F0FF"
                  strokeOpacity={0.055}
                  strokeWidth={1}
                />
                <Line
                  x1={0}
                  y1={y}
                  x2={viewport.width}
                  y2={y}
                  stroke="#00F0FF"
                  strokeOpacity={0.055}
                  strokeWidth={1}
                />
              </G>
            );
          })}

          {/* 1. Claimed GeoJSON Territory Polygons */}
          {territories.map((zone) => {
            const rings = extractPolygonRings(zone.feature);
            return rings.map((ring, rIdx) => {
              const pts = ring
                .map((c) => {
                  const p = project(c);
                  return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                })
                .join(" ");
              const labelAnchor = project(ring[Math.min(2, ring.length - 1)]);

              return (
                <G key={`${zone.id}-${rIdx}`}>
                  <SvgPolygon
                    points={pts}
                    fill={
                      zone.isPlayerOwned
                        ? zone.color + "36"
                        : "url(#rivalTurfGrad)"
                    }
                    stroke={zone.color}
                    strokeWidth={zone.isPlayerOwned ? 2.6 : 2}
                    strokeDasharray={
                      zone.shader === "DIGITAL_CAMO" ? "8,4" : undefined
                    }
                  />
                  {rIdx === 0 && (
                    <SvgText
                      x={labelAnchor.x}
                      y={labelAnchor.y + 16}
                      fill={zone.color}
                      fontSize="10"
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {`${zone.ownerCallsign} • ${(zone.areaSqm / 1000).toFixed(1)}k m²`}
                    </SvgText>
                  )}
                </G>
              );
            });
          })}

          {/* 2. King-of-the-Hill Control Zones (POIs) */}
          {controlZones.map((poi) => {
            const p = project(poi.center);
            const rPx = Math.max(20, poi.radiusMeters / mPerPx);
            const strokeColor =
              poi.controlledBy === "PLAYER"
                ? "#10B981"
                : poi.controlledBy === "RIVAL"
                  ? "#F43F5E"
                  : "#F59E0B";

            return (
              <G key={poi.id}>
                <Circle
                  cx={p.x}
                  cy={p.y}
                  r={rPx}
                  fill={strokeColor}
                  fillOpacity={0.1}
                  stroke={strokeColor}
                  strokeWidth={1.6}
                  strokeDasharray="6,4"
                />
                <Circle cx={p.x} cy={p.y} r={5} fill={strokeColor} />
                <SvgText
                  x={p.x}
                  y={p.y - rPx - 6}
                  fill={strokeColor}
                  fontSize="10"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {`⬡ ${poi.name} (+${poi.hourlyYield}/h ${poi.bonusResource.toUpperCase()})`}
                </SvgText>
              </G>
            );
          })}

          {/* 3. Geo-Capsules with 30m Proximity Radar Rings */}
          {capsules.map((cap) => {
            if (cap.isUnlocked) return null;
            const p = project(cap.coordinate);
            const radius30Px = Math.max(15, cap.unlockRadiusMeters / mPerPx);
            const distM = getCapsuleDistanceMeters(playerPosition, cap);
            const inRange = distM <= cap.unlockRadiusMeters;
            const ringColor =
              cap.kind === "EMP_MINE"
                ? "#F59E0B"
                : inRange
                  ? "#10B981"
                  : "#A855F7";

            return (
              <G key={cap.id}>
                <Circle
                  cx={p.x}
                  cy={p.y}
                  r={radius30Px}
                  fill={ringColor}
                  fillOpacity={inRange ? 0.25 : 0.12}
                  stroke={ringColor}
                  strokeWidth={inRange ? 2.2 : 1.4}
                  strokeDasharray={inRange ? undefined : "4,4"}
                />
                <Rect
                  x={p.x - 7}
                  y={p.y - 7}
                  width={14}
                  height={14}
                  rx={3}
                  fill="#0D1326"
                  stroke={ringColor}
                  strokeWidth={2}
                />
                <SvgText
                  x={p.x}
                  y={p.y + 3}
                  fill={ringColor}
                  fontSize="9"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {inRange ? "!" : "?"}
                </SvgText>
                <SvgText
                  x={p.x}
                  y={p.y + radius30Px + 12}
                  fill={ringColor}
                  fontSize="9"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {inRange ? `TAP UNLOCK (${distM}m)` : `CAPSULE • ${distM}m`}
                </SvgText>
              </G>
            );
          })}

          {/* 4. Unshielded Rival Active Trails (Cuttable!) */}
          {rivalTrails.map((rTrail) => {
            const pts = rTrail.coordinates
              .map((c) => {
                const p = project(c);
                return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
              })
              .join(" ");
            const head = project(
              rTrail.coordinates[rTrail.coordinates.length - 1]
            );
            return (
              <G key={rTrail.playerId}>
                <Polyline
                  points={pts}
                  fill="none"
                  stroke="#F43F5E"
                  strokeWidth={3.5}
                  strokeDasharray="7,5"
                />
                <Circle
                  cx={head.x}
                  cy={head.y}
                  r={6}
                  fill="#F43F5E"
                  stroke="#FFF"
                  strokeWidth={1.5}
                />
                <SvgText
                  x={head.x + 10}
                  y={head.y + 4}
                  fill="#FDA4AF"
                  fontSize="9"
                  fontWeight="bold"
                >
                  {`${rTrail.callsign} TRAIL (CUTTABLE!)`}
                </SvgText>
              </G>
            );
          })}

          {/* 5. Player Active Paper.io Trail + Loop Snap Anchor */}
          {playerTrail.length > 1 && (
            <G>
              <Polyline
                points={playerTrail
                  .map((c) => {
                    const p = project(c);
                    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                  })
                  .join(" ")}
                fill="none"
                stroke="#00F0FF"
                strokeWidth={4}
              />
              {(() => {
                const anchor = project(playerTrail[0]);
                const snapPx = Math.max(12, 30 / mPerPx);
                return (
                  <Circle
                    cx={anchor.x}
                    cy={anchor.y}
                    r={snapPx}
                    fill="#00F0FF"
                    fillOpacity={0.14}
                    stroke="#00F0FF"
                    strokeWidth={1.5}
                    strokeDasharray="3,3"
                  />
                );
              })()}
            </G>
          )}

          {/* 6. 2.5D Isometric Base Structures */}
          {structures.map((st) => {
            const p = project(st.coordinate);
            const color = st.isPlayerOwned ? "#00F0FF" : "#F43F5E";
            const size = st.kind === "HQ" ? 14 : 10;
            const isoTop = `${p.x},${p.y - size} ${p.x + size},${p.y - size * 0.35} ${p.x},${p.y + size * 0.3} ${p.x - size},${p.y - size * 0.35}`;
            const isoSide = `${p.x - size},${p.y - size * 0.35} ${p.x},${p.y + size * 0.3} ${p.x},${p.y + size} ${p.x - size},${p.y + size * 0.35}`;
            const isoRight = `${p.x + size},${p.y - size * 0.35} ${p.x},${p.y + size * 0.3} ${p.x},${p.y + size} ${p.x + size},${p.y + size * 0.35}`;

            return (
              <G key={st.id}>
                <SvgPolygon
                  points={isoSide}
                  fill="#0B132B"
                  stroke={color}
                  strokeWidth={1.2}
                />
                <SvgPolygon
                  points={isoRight}
                  fill="#162447"
                  stroke={color}
                  strokeWidth={1.2}
                />
                <SvgPolygon
                  points={isoTop}
                  fill={color}
                  fillOpacity={0.85}
                  stroke="#FFFFFF"
                  strokeWidth={1}
                />
                <SvgText
                  x={p.x}
                  y={p.y + size + 11}
                  fill="#E2E8F0"
                  fontSize="9"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {`${st.kind === "HQ" ? "HQ" : st.kind.split("_")[0]} Lv.${st.level}`}
                </SvgText>
              </G>
            );
          })}

          {/* 7. Co-op World Bosses */}
          {worldBosses.map((boss) => {
            const p = project(boss.coordinate);
            const hpPct = boss.currentHp / boss.maxHp;
            return (
              <G key={boss.id}>
                <Circle
                  cx={p.x}
                  cy={p.y}
                  r={22}
                  fill="#F43F5E"
                  fillOpacity={0.22}
                  stroke="#F43F5E"
                  strokeWidth={2}
                />
                <Path
                  d={`M ${p.x} ${p.y - 13} L ${p.x + 12} ${p.y + 8} L ${p.x - 12} ${p.y + 8} Z`}
                  fill="#F43F5E"
                  stroke="#FFF"
                  strokeWidth={1.2}
                />
                <Rect
                  x={p.x - 32}
                  y={p.y - 34}
                  width={64}
                  height={6}
                  rx={3}
                  fill="#1E293B"
                />
                <Rect
                  x={p.x - 32}
                  y={p.y - 34}
                  width={64 * hpPct}
                  height={6}
                  rx={3}
                  fill="#F43F5E"
                />
                <SvgText
                  x={p.x}
                  y={p.y - 38}
                  fill="#FDA4AF"
                  fontSize="9"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {`☠ BOSS: ${boss.codename} (${boss.currentHp} HP)`}
                </SvgText>
              </G>
            );
          })}

          {/* 8. Fitna Decoy Spoof Alerts */}
          {activeFitnaEffects
            .filter((f) => Boolean(f.fakeCoordinate))
            .map((spoof) => {
              const p = project(spoof.fakeCoordinate!);
              return (
                <G key={spoof.id}>
                  <Circle
                    cx={p.x}
                    cy={p.y}
                    r={19}
                    fill="#F59E0B"
                    fillOpacity={0.25}
                    stroke="#F43F5E"
                    strokeWidth={2}
                    strokeDasharray="4,3"
                  />
                  <SvgText
                    x={p.x}
                    y={p.y - 24}
                    fill="#F59E0B"
                    fontSize="9"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    {`😈 FITNA DECOY (${spoof.targetCallsign})`}
                  </SvgText>
                </G>
              );
            })}

          {/* 9. Player Tactical Avatar Beacon */}
          <G>
            <Circle
              cx={playerScreen.x}
              cy={playerScreen.y}
              r={18}
              fill="#00F0FF"
              fillOpacity={0.2}
            />
            <Circle
              cx={playerScreen.x}
              cy={playerScreen.y}
              r={7.5}
              fill="#00F0FF"
              stroke="#FFFFFF"
              strokeWidth={2.5}
            />
          </G>
        </Svg>
      </Pressable>

      {/* Right-side Map Zoom & GPS Controls */}
      <View style={styles.mapControls}>
        <Pressable
          style={styles.ctrlBtn}
          onPress={() => setZoom((z) => Math.min(18, z + 1))}
        >
          <Plus size={18} color="#00F0FF" />
        </Pressable>
        <Pressable
          style={styles.ctrlBtn}
          onPress={() => setZoom((z) => Math.max(13, z - 1))}
        >
          <Minus size={18} color="#00F0FF" />
        </Pressable>
        <Pressable
          style={styles.ctrlBtn}
          onPress={() => setCameraOffsetPx({ x: 0, y: 0 })}
        >
          <Crosshair size={18} color="#10B981" />
        </Pressable>
        <Pressable style={styles.ctrlBtn} onPress={handleSyncRealGps}>
          <LocateFixed size={18} color="#F59E0B" />
        </Pressable>
      </View>

      {selectedBuildKind && (
        <View style={styles.buildModePill}>
          <Text style={styles.buildModeText}>
            {`BAU-MODUS: Tippe in dein Cyan-Gebiet, um ${selectedBuildKind} zu platzieren`}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#060913",
  },
  tintOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(6, 10, 24, 0.35)",
  },
  mapControls: {
    position: "absolute",
    right: 14,
    top: 158,
    gap: 8,
  },
  ctrlBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(13, 19, 38, 0.92)",
    borderWidth: 1,
    borderColor: "#1C294A",
    alignItems: "center",
    justifyContent: "center",
  },
  buildModePill: {
    position: "absolute",
    top: 145,
    left: 14,
    right: 64,
    backgroundColor: "rgba(0, 240, 255, 0.16)",
    borderColor: "#00F0FF",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  buildModeText: {
    color: "#00F0FF",
    fontSize: 11,
    fontWeight: "700",
  },
});
