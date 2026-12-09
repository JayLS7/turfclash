import { create } from "zustand";
import { STRUCTURE_CATALOG } from "@/features/base-building/catalog";
import { canUnlockCapsule } from "@/features/capsules/capsuleEngine";
import { INITIAL_WORLD_BOSSES } from "@/features/combat/worldBosses";
import { FITNA_CARDS } from "@/features/fitna/fitnaCards";
import {
  createStarterHexPolygon,
  detectAndCloseTrailLoop,
  distanceMetersBetween,
  doesSegmentCutRivalTrail,
  isPointInsideTerritory,
  subtractStolenTurf,
} from "@/features/map/geometryEngine";
import { syncClaimedLoopToPostGIS } from "@/features/supabase/territorySync";
import { useTelemetryStore } from "@/store/useTelemetryStore";
import type {
  ActiveFitnaEffect,
  ActiveTrail,
  BaseStructure,
  CapsuleKind,
  ControlZonePOI,
  FitnaKind,
  GeoCapsule,
  LngLat,
  StructureKind,
  TerritoryShader,
  TerritoryZone,
  WorldBoss,
} from "@/types/game";

/** Default Tactical Sector: Stuttgart City Center (Schlossplatz / Königstraße) */
export const DEFAULT_SECTOR_CENTER: LngLat = [9.1799, 48.7784];

const SHADER_COLORS: Record<TerritoryShader, string> = {
  NEON_GRID: "#00F0FF",
  MAGMA_CORE: "#F43F5E",
  DIGITAL_CAMO: "#10B981",
  CYBER_VIOLET: "#8B5CF6",
};

function buildInitialWorld() {
  const playerCenter: LngLat = [9.1799, 48.7784];
  const rivalCenter: LngLat = [9.1823, 48.7777];

  const territories: TerritoryZone[] = [
    {
      id: "terr-player-home",
      ownerId: "local-commander",
      ownerCallsign: "JAYDEN // ALPHA",
      allianceTag: "STGT",
      isPlayerOwned: true,
      isShielded: false,
      shader: "NEON_GRID",
      color: SHADER_COLORS.NEON_GRID,
      areaSqm: 19200,
      feature: createStarterHexPolygon(playerCenter, 82),
      capturedAt: new Date().toISOString(),
    },
    {
      id: "terr-rival-kobra",
      ownerId: "rival-kobra",
      ownerCallsign: "KOBRA_99",
      allianceTag: "VOID",
      isPlayerOwned: false,
      isShielded: false,
      shader: "MAGMA_CORE",
      color: SHADER_COLORS.MAGMA_CORE,
      areaSqm: 16800,
      feature: createStarterHexPolygon(rivalCenter, 78),
      capturedAt: new Date().toISOString(),
    },
  ];

  const rivalTrails: ActiveTrail[] = [
    {
      playerId: "rival-kobra",
      callsign: "KOBRA_99",
      isPlayer: false,
      isShielded: false,
      color: "#F43F5E",
      coordinates: [
        [9.1818, 48.7777],
        [9.1812, 48.7782],
        [9.1808, 48.7788],
        [9.1814, 48.7792],
      ],
    },
  ];

  const controlZones: ControlZonePOI[] = [
    {
      id: "poi-schlossplatz",
      name: "Schlossplatz Relay",
      landmarkType: "CITY_CORE",
      center: [9.1799, 48.7786],
      radiusMeters: 55,
      bonusResource: "biomass",
      hourlyYield: 60,
      controlledBy: "PLAYER",
      controllerCallsign: "JAYDEN // ALPHA",
    },
    {
      id: "poi-hbf-transit",
      name: "Central Transit Grid",
      landmarkType: "TRANSIT_HUB",
      center: [9.1816, 48.7801],
      radiusMeters: 65,
      bonusResource: "volt",
      hourlyYield: 55,
      controlledBy: "NEUTRAL",
    },
    {
      id: "poi-campus-lab",
      name: "Stadtgarten Tech Node",
      landmarkType: "CAMPUS_NODE",
      center: [9.1774, 48.7793],
      radiusMeters: 60,
      bonusResource: "ore",
      hourlyYield: 45,
      controlledBy: "RIVAL",
      controllerCallsign: "KOBRA_99",
    },
  ];

  const structures: BaseStructure[] = [
    {
      id: "struct-hq-1",
      ownerId: "local-commander",
      isPlayerOwned: true,
      kind: "HQ",
      name: "Command Citadel HQ",
      level: 3,
      hp: 2500,
      maxHp: 2500,
      coordinate: [9.1799, 48.7784],
    },
    {
      id: "struct-turret-1",
      ownerId: "local-commander",
      isPlayerOwned: true,
      kind: "LASER_TURRET",
      name: "Prism Laser Turret",
      level: 2,
      hp: 950,
      maxHp: 950,
      coordinate: [9.1804, 48.7786],
    },
    {
      id: "struct-rival-hq",
      ownerId: "rival-kobra",
      isPlayerOwned: false,
      kind: "HQ",
      name: "KOBRA Outpost",
      level: 2,
      hp: 1650,
      maxHp: 2000,
      coordinate: [9.1823, 48.7777],
    },
  ];

  const capsules: GeoCapsule[] = [
    {
      id: "cap-gift-1",
      creatorCallsign: "LEON_STGT",
      kind: "RESOURCE_GIFT",
      title: "Bro-Supply Drop",
      message: "Hier liegen +90 Volt & +120 Biomass für deinen nächsten Raid!",
      coordinate: [9.1806, 48.7789],
      unlockRadiusMeters: 30,
      isUnlocked: false,
      rewardResources: { biomass: 120, volt: 90 },
    },
    {
      id: "cap-voice-1",
      creatorCallsign: "MAYA_OPS",
      kind: "VOICE_NOTE",
      title: "Geheimer Audio-Drop (14s)",
      message: "🎙️ 'Achtung am Ost-Sektor – Kobra baut dort gerade Artillerie auf!'",
      coordinate: [9.1789, 48.7789],
      unlockRadiusMeters: 30,
      isUnlocked: false,
      rewardResources: { ore: 55 },
    },
    {
      id: "cap-emp-1",
      creatorCallsign: "KOBRA_99",
      kind: "EMP_MINE",
      title: "Unbekanntes Signal",
      message: "⚡ EMP-Stolperfalle ausgelöst! -12% Schild, aber +25 Volt geborgen.",
      coordinate: [9.1815, 48.7783],
      unlockRadiusMeters: 30,
      isUnlocked: false,
      empDamage: 12,
      rewardResources: { volt: 25 },
    },
  ];

  return { territories, rivalTrails, controlZones, structures, capsules };
}

interface GameWorldState {
  playerPosition: LngLat;
  playerTrail: LngLat[];
  isRecordingTrail: boolean;
  equippedShader: TerritoryShader;
  territories: TerritoryZone[];
  rivalTrails: ActiveTrail[];
  controlZones: ControlZonePOI[];
  structures: BaseStructure[];
  worldBosses: WorldBoss[];
  capsules: GeoCapsule[];
  activeFitnaEffects: ActiveFitnaEffect[];
  trainedTroops: number;
  selectedBuildKind: StructureKind | null;
  tacticalBanner: string;

  movePlayerTo: (nextCoord: LngLat, recordTrail?: boolean) => void;
  nudgePlayerMeters: (dxMeters: number, dyMeters: number) => void;
  clearActiveTrail: () => void;
  setEquippedShader: (shader: TerritoryShader) => void;
  setSelectedBuildKind: (kind: StructureKind | null) => void;
  placeStructureAt: (coord: LngLat) => boolean;
  dropGeoCapsuleHere: (kind: CapsuleKind, title: string) => boolean;
  tryUnlockCapsule: (capsuleId: string) => string;
  triggerFitnaCard: (kind: FitnaKind, targetCallsign: string) => boolean;
  trainTroopPack: (troopsDelta: number, biomassCost: number) => boolean;
  attackWorldBoss: (bossId: string) => boolean;
  resetWorldDemo: () => void;
}

export const useGameWorldStore = create<GameWorldState>((set, get) => {
  const initial = buildInitialWorld();

  return {
    playerPosition: DEFAULT_SECTOR_CENTER,
    playerTrail: [DEFAULT_SECTOR_CENTER],
    isRecordingTrail: true,
    equippedShader: "NEON_GRID",
    territories: initial.territories,
    rivalTrails: initial.rivalTrails,
    controlZones: initial.controlZones,
    structures: initial.structures,
    worldBosses: INITIAL_WORLD_BOSSES,
    capsules: initial.capsules,
    activeFitnaEffects: [],
    trainedTroops: 18,
    selectedBuildKind: null,
    tacticalBanner:
      "Bereit! Ziehe einen Loop auf der Karte oder starte unten rechts den Telemetry Simulator.",

    movePlayerTo: (nextCoord, recordTrail = true) => {
      const state = get();
      const prevCoord = state.playerPosition;
      const stepDist = distanceMetersBetween(prevCoord, nextCoord);
      if (stepDist < 1.5) return;

      // Feed real movement distance into the Telemetry Resource Engine!
      useTelemetryStore.getState().ingestSample({
        speedKmh: 5.4,
        stepsDelta: Math.max(4, Math.round(stepDist * 1.32)),
        elevationGainMeters: 0,
        distanceMeters: stepDist,
        accelVarianceG: 0.04,
      });

      let updatedRivalTrails = state.rivalTrails;
      let bannerMsg = state.tacticalBanner;

      // 1. Check if player just CUT an unshielded rival's active trail!
      for (const rTrail of state.rivalTrails) {
        if (
          !rTrail.isShielded &&
          doesSegmentCutRivalTrail(prevCoord, nextCoord, rTrail.coordinates)
        ) {
          updatedRivalTrails = updatedRivalTrails.filter(
            (t) => t.playerId !== rTrail.playerId
          );
          useTelemetryStore
            .getState()
            .grantResources({ biomass: 95, volt: 45 });
          bannerMsg = `⚡ TRAIL CUT! Du hast ${rTrail.callsign}s ungeschützten Pfad durchtrennt (+95 Biomass, +45 Volt)!`;
        }
      }

      if (!recordTrail) {
        set({
          playerPosition: nextCoord,
          rivalTrails: updatedRivalTrails,
          tacticalBanner: bannerMsg,
        });
        return;
      }

      const nextTrail = [...state.playerTrail, nextCoord];
      const playerHome = state.territories.find((t) => t.isPlayerOwned);

      // 2. Check Paper.io Loop Closure via @turf/turf!
      const loopResult = detectAndCloseTrailLoop(
        nextTrail,
        playerHome?.feature ?? null
      );

      if (loopResult.closed && loopResult.polygon && loopResult.areaSqm) {
        const claimedFeature = loopResult.polygon;
        let totalStolenSqm = 0;

        // Carve out overlapping unshielded rival turf!
        const updatedTerritories: TerritoryZone[] = [];
        let updatedPlayerZone = false;

        for (const zone of state.territories) {
          if (zone.isPlayerOwned) {
            updatedTerritories.push({
              ...zone,
              feature: claimedFeature,
              areaSqm: loopResult.areaSqm,
              shader: state.equippedShader,
              color: SHADER_COLORS[state.equippedShader],
              capturedAt: new Date().toISOString(),
            });
            updatedPlayerZone = true;
          } else if (!zone.isShielded) {
            const { remaining, stolenSqm } = subtractStolenTurf(
              zone.feature,
              claimedFeature
            );
            totalStolenSqm += stolenSqm;
            if (remaining) {
              updatedTerritories.push({
                ...zone,
                feature: remaining,
                areaSqm: Math.max(50, zone.areaSqm - stolenSqm),
              });
            }
          } else {
            updatedTerritories.push(zone);
          }
        }

        if (!updatedPlayerZone) {
          updatedTerritories.unshift({
            id: `terr-player-${Date.now()}`,
            ownerId: "local-commander",
            ownerCallsign: "JAYDEN // ALPHA",
            allianceTag: "STGT",
            isPlayerOwned: true,
            isShielded: false,
            shader: state.equippedShader,
            color: SHADER_COLORS[state.equippedShader],
            areaSqm: loopResult.areaSqm,
            feature: claimedFeature,
            capturedAt: new Date().toISOString(),
          });
        }

        // 3. Flip any Control Zones inside the newly claimed territory!
        let newlyCapturedZones = 0;
        const updatedControlZones = state.controlZones.map((poi) => {
          if (
            poi.controlledBy !== "PLAYER" &&
            isPointInsideTerritory(poi.center, claimedFeature)
          ) {
            newlyCapturedZones++;
            return {
              ...poi,
              controlledBy: "PLAYER" as const,
              controllerCallsign: "JAYDEN // ALPHA",
            };
          }
          return poi;
        });

        // Award capture bonus + sync to Supabase PostGIS asynchronously
        const bonusOre = Math.max(25, Math.round(loopResult.areaSqm / 450));
        useTelemetryStore.getState().grantResources({
          ore: bonusOre,
          volt: newlyCapturedZones * 40,
        });

        void syncClaimedLoopToPostGIS({
          ownerId: "local-commander",
          feature: claimedFeature,
          shader: state.equippedShader,
        });

        const stealText =
          totalStolenSqm > 0
            ? ` • ${totalStolenSqm.toLocaleString()} m² Feind-Turf gestohlen!`
            : "";
        const poiText =
          newlyCapturedZones > 0
            ? ` • ${newlyCapturedZones} Control Zone erobert!`
            : "";

        set({
          playerPosition: nextCoord,
          playerTrail: [nextCoord],
          territories: updatedTerritories,
          rivalTrails: updatedRivalTrails,
          controlZones: updatedControlZones,
          tacticalBanner: `🏴 LOOP GESCHLOSSEN! ${loopResult.areaSqm.toLocaleString()} m² Sektor gesichert (+${bonusOre} Ore)${stealText}${poiText}`,
        });
        return;
      }

      set({
        playerPosition: nextCoord,
        playerTrail: nextTrail,
        rivalTrails: updatedRivalTrails,
        tacticalBanner: bannerMsg,
      });
    },

    nudgePlayerMeters: (dxMeters, dyMeters) => {
      const [lng, lat] = get().playerPosition;
      const dLat = dyMeters / 111320;
      const dLng = dxMeters / (111320 * Math.cos((lat * Math.PI) / 180));
      get().movePlayerTo([lng + dLng, lat + dLat], true);
    },

    clearActiveTrail: () =>
      set((s) => ({
        playerTrail: [s.playerPosition],
        tacticalBanner: "Aktiver Pfad zurückgesetzt.",
      })),

    setEquippedShader: (shader) =>
      set((state) => ({
        equippedShader: shader,
        territories: state.territories.map((t) =>
          t.isPlayerOwned
            ? { ...t, shader, color: SHADER_COLORS[shader] }
            : t
        ),
        tacticalBanner: `Territoriums-Shader aktiviert: ${shader.replace("_", " ")}`,
      })),

    setSelectedBuildKind: (kind) =>
      set({
        selectedBuildKind: kind,
        tacticalBanner: kind
          ? `Bau-Modus aktiv (${kind}): Tippe in dein Cyan-Territorium auf der Karte!`
          : "Bau-Modus beendet.",
      }),

    placeStructureAt: (coord) => {
      const state = get();
      if (!state.selectedBuildKind) return false;

      const blueprint = STRUCTURE_CATALOG.find(
        (b) => b.kind === state.selectedBuildKind
      );
      if (!blueprint) return false;

      const playerTerritory = state.territories.find((t) => t.isPlayerOwned);
      if (
        !playerTerritory ||
        !isPointInsideTerritory(coord, playerTerritory.feature)
      ) {
        set({
          tacticalBanner:
            "⚠️ Bau nur innerhalb deines eigenen eroberten Territoriums möglich!",
        });
        return false;
      }

      const paid = useTelemetryStore.getState().spendResources(blueprint.cost);
      if (!paid) {
        set({
          tacticalBanner: `⚠️ Nicht genug Ressourcen für ${blueprint.name}! Nutze den Telemetry Simulator.`,
        });
        return false;
      }

      const newStruct: BaseStructure = {
        id: `struct-${Date.now()}`,
        ownerId: "local-commander",
        isPlayerOwned: true,
        kind: blueprint.kind,
        name: blueprint.name,
        level: 1,
        hp: blueprint.maxHp,
        maxHp: blueprint.maxHp,
        coordinate: coord,
      };

      set({
        structures: [...state.structures, newStruct],
        selectedBuildKind: null,
        tacticalBanner: `🏗️ ${blueprint.name} (Lv.1) erfolgreich im Sektor errichtet!`,
      });
      return true;
    },

    dropGeoCapsuleHere: (kind, title) => {
      const cost =
        kind === "EMP_MINE"
          ? { volt: 35, fuel: 15 }
          : kind === "RESOURCE_GIFT"
            ? { biomass: 50, volt: 25 }
            : { volt: 15 };

      if (!useTelemetryStore.getState().spendResources(cost)) {
        set({
          tacticalBanner: "⚠️ Nicht genug Volt/Biomass für diesen Geo-Capsule Drop!",
        });
        return false;
      }

      const pos = get().playerPosition;
      const newCap: GeoCapsule = {
        id: `cap-user-${Date.now()}`,
        creatorCallsign: "JAYDEN // ALPHA",
        kind,
        title,
        message:
          kind === "EMP_MINE"
            ? "⚡ Versteckte 30m EMP-Falle scharfgeschaltet!"
            : `📍 Hinterlegt bei [${pos[1].toFixed(4)}, ${pos[0].toFixed(4)}] (30m Geo-Lock)`,
        coordinate: pos,
        unlockRadiusMeters: 30,
        isUnlocked: false,
        rewardResources:
          kind === "RESOURCE_GIFT" ? { biomass: 75, volt: 40 } : undefined,
        empDamage: kind === "EMP_MINE" ? 15 : undefined,
      };

      set((s) => ({
        capsules: [...s.capsules, newCap],
        tacticalBanner: `📦 Geo-Capsule '${title}' am exakten GPS-Punkt verankert (30m Radius)!`,
      }));
      return true;
    },

    tryUnlockCapsule: (capsuleId) => {
      const state = get();
      const cap = state.capsules.find((c) => c.id === capsuleId);
      if (!cap) return "Capsule nicht gefunden.";
      if (cap.isUnlocked) return "Bereits geöffnet.";

      if (!canUnlockCapsule(state.playerPosition, cap)) {
        const dist = Math.round(
          distanceMetersBetween(state.playerPosition, cap.coordinate)
        );
        const msg = `🔒 GEO-LOCKED: Du bist ${dist}m entfernt (max. ${cap.unlockRadiusMeters}m erlaubt). Lauf näher heran!`;
        set({ tacticalBanner: msg });
        return msg;
      }

      if (cap.rewardResources) {
        useTelemetryStore.getState().grantResources(cap.rewardResources);
      }
      if (cap.empDamage) {
        useTelemetryStore.getState().damageShield(cap.empDamage);
      }

      set({
        capsules: state.capsules.map((c) =>
          c.id === capsuleId ? { ...c, isUnlocked: true } : c
        ),
        tacticalBanner: `🔓 CAPSULE GEÖFFNET: ${cap.title} — ${cap.message}`,
      });
      return cap.message;
    },

    triggerFitnaCard: (kind, targetCallsign) => {
      const card = FITNA_CARDS.find((c) => c.kind === kind);
      if (!card) return false;

      if (!useTelemetryStore.getState().spendResources(card.cost)) {
        set({
          tacticalBanner: `⚠️ Nicht genug Volt/Fuel für Fitna-Aktion '${card.title}'!`,
        });
        return false;
      }

      const expires = new Date(
        Date.now() + card.durationHours * 3600 * 1000
      ).toISOString();

      if (kind === "RESOURCE_HEIST") {
        useTelemetryStore
          .getState()
          .grantResources({ biomass: 85, ore: 55 });
      }

      const effect: ActiveFitnaEffect = {
        id: `fitna-${Date.now()}`,
        kind,
        attackerCallsign: "JAYDEN // ALPHA",
        targetCallsign,
        description: `${card.title} gegen ${targetCallsign} aktiv (${card.durationHours}h Cap)`,
        fakeCoordinate:
          kind === "RADAR_SPOOF"
            ? [
                get().playerPosition[0] + 0.0014,
                get().playerPosition[1] + 0.0009,
              ]
            : undefined,
        expiresAt: expires,
      };

      set((s) => ({
        activeFitnaEffects: [effect, ...s.activeFitnaEffects],
        tacticalBanner: `😈 FITNA AKTIV: ${card.title} auf ${targetCallsign} gestartet! (${card.antiGriefNote})`,
      }));
      return true;
    },

    trainTroopPack: (troopsDelta, biomassCost) => {
      if (
        !useTelemetryStore
          .getState()
          .spendResources({ biomass: biomassCost })
      ) {
        set({
          tacticalBanner:
            "⚠️ Nicht genug Biomass! Geh laufen oder injiziere Schritte im Simulator.",
        });
        return false;
      }
      set((s) => ({
        trainedTroops: s.trainedTroops + troopsDelta,
        tacticalBanner: `⚔️ +${troopsDelta} Sturmtruppen aus Biomass ausgebildet!`,
      }));
      return true;
    },

    attackWorldBoss: (bossId) => {
      const state = get();
      if (state.trainedTroops < 5) {
        set({
          tacticalBanner: "⚠️ Mindestens 5 Truppen für einen Co-op Boss-Raid nötig!",
        });
        return false;
      }
      const hasAmmo = useTelemetryStore
        .getState()
        .spendResources({ precisionAmmo: 8 });
      const damage = hasAmmo ? 1150 : 620;

      set({
        trainedTroops: state.trainedTroops - 5,
        worldBosses: state.worldBosses.map((boss) => {
          if (boss.id !== bossId) return boss;
          const nextHp = Math.max(0, boss.currentHp - damage);
          if (nextHp === 0) {
            useTelemetryStore.getState().grantResources({
              ore: boss.rewardOre,
              precisionAmmo: boss.rewardPrecisionAmmo,
            });
          } else {
            useTelemetryStore.getState().grantResources({ ore: 65 });
          }
          return { ...boss, currentHp: nextHp };
        }),
        tacticalBanner: `💥 CO-OP BOSS RAID: -${damage} HP Schaden${hasAmmo ? " (Precision Ammo Krit!)" : ""}! +65 Ore Beute!`,
      });
      return true;
    },

    resetWorldDemo: () => {
      const fresh = buildInitialWorld();
      useTelemetryStore.getState().resetTelemetryDemo();
      set({
        playerPosition: DEFAULT_SECTOR_CENTER,
        playerTrail: [DEFAULT_SECTOR_CENTER],
        territories: fresh.territories,
        rivalTrails: fresh.rivalTrails,
        controlZones: fresh.controlZones,
        structures: fresh.structures,
        worldBosses: INITIAL_WORLD_BOSSES,
        capsules: fresh.capsules,
        activeFitnaEffects: [],
        trainedTroops: 18,
        selectedBuildKind: null,
        tacticalBanner: "Sektor & Telemetrie auf Startzustand zurückgesetzt.",
      });
    },
  };
});
