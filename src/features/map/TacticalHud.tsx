import React, { useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  Crosshair,
  Flame,
  Hammer,
  Leaf,
  MapPin,
  Mountain,
  Shield,
  Skull,
  Sparkles,
  Swords,
  User,
  Zap,
} from "lucide-react-native";
import { STRUCTURE_CATALOG } from "@/features/base-building/catalog";
import { getCapsuleDistanceMeters } from "@/features/capsules/capsuleEngine";
import { FITNA_CARDS } from "@/features/fitna/fitnaCards";
import { useGameWorldStore } from "@/store/useGameWorldStore";
import { useTelemetryStore } from "@/store/useTelemetryStore";
import type { BottomDockTab, TerritoryShader } from "@/types/game";

const SHADERS: TerritoryShader[] = [
  "NEON_GRID",
  "MAGMA_CORE",
  "DIGITAL_CAMO",
  "CYBER_VIOLET",
];

export const TacticalHud: React.FC = () => {
  const [activeTab, setActiveTab] = useState<BottomDockTab>("MAP");

  const {
    resources,
    shieldIntegrity,
    modeBadge,
    totalStepsToday,
    totalElevationMeters,
    carFlowScore,
  } = useTelemetryStore();

  const {
    playerPosition,
    tacticalBanner,
    selectedBuildKind,
    trainedTroops,
    worldBosses,
    controlZones,
    capsules,
    equippedShader,
    setSelectedBuildKind,
    trainTroopPack,
    triggerFitnaCard,
    dropGeoCapsuleHere,
    tryUnlockCapsule,
    attackWorldBoss,
    setEquippedShader,
  } = useGameWorldStore();

  const toggleTab = (tab: BottomDockTab) => {
    setActiveTab((prev) => (prev === tab ? "MAP" : tab));
  };

  return (
    <>
      {/* TOP TACTICAL HUD: 5-Resource Bar + Shield + Movement Mode Badge */}
      <View style={styles.topHud} pointerEvents="box-none">
        <View style={styles.resourceBar}>
          <View style={styles.resChip}>
            <Leaf size={13} color="#10B981" />
            <Text style={[styles.resVal, { color: "#10B981" }]}>
              {resources.biomass}
            </Text>
            <Text style={styles.resLbl}>BIO</Text>
          </View>

          <View style={styles.resChip}>
            <Mountain size={13} color="#F59E0B" />
            <Text style={[styles.resVal, { color: "#F59E0B" }]}>
              {resources.ore}
            </Text>
            <Text style={styles.resLbl}>ORE</Text>
          </View>

          <View style={styles.resChip}>
            <Zap size={13} color="#00F0FF" />
            <Text style={[styles.resVal, { color: "#00F0FF" }]}>
              {resources.volt}
            </Text>
            <Text style={styles.resLbl}>VOLT</Text>
          </View>

          <View style={styles.resChip}>
            <Flame size={13} color="#FB7185" />
            <Text style={[styles.resVal, { color: "#FB7185" }]}>
              {resources.fuel}
            </Text>
            <Text style={styles.resLbl}>FUEL</Text>
          </View>

          <View style={styles.resChip}>
            <Crosshair size={13} color="#C084FC" />
            <Text style={[styles.resVal, { color: "#C084FC" }]}>
              {resources.precisionAmmo}
            </Text>
            <Text style={styles.resLbl}>AMMO</Text>
          </View>
        </View>

        {/* Sub-row: Movement Telemetry Mode Badge + Overnight Sleep Shield */}
        <View style={styles.subTopRow}>
          <View style={styles.modeBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.modeBadgeText}>{modeBadge}</Text>
          </View>

          <View style={styles.shieldPill}>
            <Shield size={12} color="#38BDF8" />
            <Text style={styles.shieldText}>{`SHIELD ${Math.round(shieldIntegrity)}%`}</Text>
          </View>
        </View>

        {/* Live Tactical Feed Banner */}
        <View style={styles.bannerBox}>
          <Text style={styles.bannerText} numberOfLines={2}>
            {tacticalBanner}
          </Text>
        </View>
      </View>

      {/* POPUP COMMAND PANEL FOR SELECTED DOCK TAB */}
      {activeTab !== "MAP" && (
        <View style={styles.modalPanel}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {activeTab === "BUILD" && "2.5D TACTICAL BASE BUILDING"}
              {activeTab === "ARMY_FITNA" && "ARMY LAB & 'FITNA' SABOTAGE"}
              {activeTab === "CAPSULE" && "GEO-CAPSULES (30m PROXIMITY LOCK)"}
              {activeTab === "ALLIANCE_BOSS" && "ALLIANCE [STGT] & CO-OP BOSSES"}
              {activeTab === "PROFILE" && "COMMANDER TELEMETRY & SHADERS"}
            </Text>
            <Pressable onPress={() => setActiveTab("MAP")}>
              <Text style={styles.closeTxt}>SCHLIESSEN ✕</Text>
            </Pressable>
          </View>

          <View
            style={[
              styles.modalBody,
              Platform.OS === "web" ? ({ overflowY: "auto" } as any) : null,
            ]}
          >
            {/* TAB 1: MAP-NATIVE 2.5D BASE BUILDING */}
            {activeTab === "BUILD" && (
              <View style={{ gap: 8 }}>
                {STRUCTURE_CATALOG.map((b) => {
                  const isSelected = selectedBuildKind === b.kind;
                  const costStr = Object.entries(b.cost)
                    .map(([k, v]) => `${v} ${k.toUpperCase()}`)
                    .join(" • ");
                  return (
                    <Pressable
                      key={b.kind}
                      style={[
                        styles.cardRow,
                        isSelected && { borderColor: "#00F0FF" },
                      ]}
                      onPress={() => {
                        setSelectedBuildKind(isSelected ? null : b.kind);
                        setActiveTab("MAP");
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.cardTitle, { color: b.accentColor }]}>
                          {`${b.name} (${b.maxHp} HP)`}
                        </Text>
                        <Text style={styles.cardDesc}>{b.description}</Text>
                        <Text style={styles.costText}>{`Kosten: ${costStr}`}</Text>
                      </View>
                      <View style={styles.actionPill}>
                        <Text style={styles.actionPillTxt}>
                          {isSelected ? "AKTIV" : "BAUEN"}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {/* TAB 2: ARMY TRAINING & FITNA SOCIAL SABOTAGE */}
            {activeTab === "ARMY_FITNA" && (
              <View style={{ gap: 8 }}>
                <View style={styles.cardRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: "#10B981" }]}>
                      {`Aktive Sturmtruppen: ${trainedTroops} Einheiten`}
                    </Text>
                    <Text style={styles.cardDesc}>
                      Wird aus deiner erlaufenen Biomass für Raids & Co-op Bosse rekrutiert.
                    </Text>
                  </View>
                  <Pressable
                    style={styles.actionPill}
                    onPress={() => trainTroopPack(5, 45)}
                  >
                    <Text style={styles.actionPillTxt}>+5 (45 BIO)</Text>
                  </Pressable>
                </View>

                <Text style={styles.subHeader}>
                  😈 FITNA MODE (FREUNDE-SABOTAGE • 2–4h ANTI-GRIEF CAP)
                </Text>
                {FITNA_CARDS.map((card) => {
                  const costStr = Object.entries(card.cost)
                    .map(([k, v]) => `${v} ${k.toUpperCase()}`)
                    .join(" + ");
                  return (
                    <View key={card.kind} style={styles.cardRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.cardTitle, { color: "#F43F5E" }]}>
                          {card.title}
                        </Text>
                        <Text style={styles.cardDesc}>{card.description}</Text>
                        <Text style={styles.costText}>
                          {`${costStr} • ${card.antiGriefNote}`}
                        </Text>
                      </View>
                      <Pressable
                        style={[styles.actionPill, { backgroundColor: "#F43F5E" }]}
                        onPress={() => {
                          triggerFitnaCard(card.kind, "LEON_STGT");
                          setActiveTab("MAP");
                        }}
                      >
                        <Text style={[styles.actionPillTxt, { color: "#FFF" }]}>
                          SENDEN
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}

            {/* TAB 3: GEO-CAPSULES (30m RADIUS DROPS) */}
            {activeTab === "CAPSULE" && (
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: "row", gap: 6 }}>
                  <Pressable
                    style={[styles.dropBtn, { borderColor: "#10B981" }]}
                    onPress={() => {
                      dropGeoCapsuleHere("RESOURCE_GIFT", "Freunde Loot-Paket");
                      setActiveTab("MAP");
                    }}
                  >
                    <Text style={[styles.dropBtnTxt, { color: "#10B981" }]}>
                      + Gift Drop
                    </Text>
                    <Text style={styles.dropSub}>50 BIO • 25 VOLT</Text>
                  </Pressable>

                  <Pressable
                    style={[styles.dropBtn, { borderColor: "#00F0FF" }]}
                    onPress={() => {
                      dropGeoCapsuleHere("VOICE_NOTE", "Sprachnotiz am Spot");
                      setActiveTab("MAP");
                    }}
                  >
                    <Text style={[styles.dropBtnTxt, { color: "#00F0FF" }]}>
                      + Voice Drop
                    </Text>
                    <Text style={styles.dropSub}>15 VOLT</Text>
                  </Pressable>

                  <Pressable
                    style={[styles.dropBtn, { borderColor: "#F43F5E" }]}
                    onPress={() => {
                      dropGeoCapsuleHere("EMP_MINE", "30m EMP Stolperfalle");
                      setActiveTab("MAP");
                    }}
                  >
                    <Text style={[styles.dropBtnTxt, { color: "#F43F5E" }]}>
                      + EMP Mine
                    </Text>
                    <Text style={styles.dropSub}>35 VOLT • 15 FUEL</Text>
                  </Pressable>
                </View>

                <Text style={styles.subHeader}>
                  RADAR-SIGNATUREN IM SEKTOR (30m UNLOCK)
                </Text>
                {capsules.map((cap) => {
                  const dist = getCapsuleDistanceMeters(playerPosition, cap);
                  const unlocked = cap.isUnlocked;
                  const canOpen = !unlocked && dist <= cap.unlockRadiusMeters;
                  return (
                    <View key={cap.id} style={styles.cardRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>
                          {`${cap.title} (${cap.creatorCallsign})`}
                        </Text>
                        <Text style={styles.cardDesc}>
                          {unlocked
                            ? cap.message
                            : `Distanz: ${dist}m (Erfordert <= ${cap.unlockRadiusMeters}m)`}
                        </Text>
                      </View>
                      {!unlocked && (
                        <Pressable
                          style={[
                            styles.actionPill,
                            !canOpen && { backgroundColor: "#1E293B" },
                          ]}
                          onPress={() => tryUnlockCapsule(cap.id)}
                        >
                          <Text
                            style={[
                              styles.actionPillTxt,
                              !canOpen && { color: "#94A3B8" },
                            ]}
                          >
                            {canOpen ? "UNLOCK" : `${dist}m`}
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  );
                })}
              </View>
            )}

            {/* TAB 4: ALLIANCE, CONTROL ZONES & CO-OP WORLD BOSSES */}
            {activeTab === "ALLIANCE_BOSS" && (
              <View style={{ gap: 8 }}>
                {worldBosses.map((boss) => (
                  <View key={boss.id} style={styles.cardRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, { color: "#F43F5E" }]}>
                        {`☠ ${boss.codename} (${boss.landmark})`}
                      </Text>
                      <Text style={styles.cardDesc}>
                        {`Co-op HP: ${boss.currentHp} / ${boss.maxHp} • Beute: +${boss.rewardOre} Ore`}
                      </Text>
                    </View>
                    <Pressable
                      style={[styles.actionPill, { backgroundColor: "#F43F5E" }]}
                      onPress={() => attackWorldBoss(boss.id)}
                    >
                      <Text style={[styles.actionPillTxt, { color: "#FFF" }]}>
                        RAID (-5 TRP)
                      </Text>
                    </Pressable>
                  </View>
                ))}

                <Text style={styles.subHeader}>
                  KING-OF-THE-HILL CONTROL ZONES
                </Text>
                {controlZones.map((cz) => (
                  <View key={cz.id} style={styles.cardRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{cz.name}</Text>
                      <Text style={styles.cardDesc}>
                        {`Status: ${cz.controlledBy} • +${cz.hourlyYield}/h ${cz.bonusResource.toUpperCase()}`}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}

            {/* TAB 5: PROFILE, TELEMETRY STATS & COSMETIC SHADERS */}
            {activeTab === "PROFILE" && (
              <View style={{ gap: 10 }}>
                <View style={styles.statsRow}>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{totalStepsToday}</Text>
                    <Text style={styles.statLbl}>Schritte heute</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{`${totalElevationMeters}m`}</Text>
                    <Text style={styles.statLbl}>Höhenmeter</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{`${carFlowScore}%`}</Text>
                    <Text style={styles.statLbl}>Smooth Car Flow</Text>
                  </View>
                </View>

                <Text style={styles.subHeader}>
                  TERRITORIUMS-SHADER (LIVE AUF KARTE WECHSELN)
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {SHADERS.map((sh) => {
                    const active = equippedShader === sh;
                    return (
                      <Pressable
                        key={sh}
                        style={[
                          styles.shaderChip,
                          active && {
                            borderColor: "#00F0FF",
                            backgroundColor: "#00F0FF22",
                          },
                        ]}
                        onPress={() => setEquippedShader(sh)}
                      >
                        <Sparkles
                          size={13}
                          color={active ? "#00F0FF" : "#94A3B8"}
                        />
                        <Text
                          style={{
                            color: active ? "#00F0FF" : "#CBD5E1",
                            fontSize: 11,
                            fontWeight: "800",
                          }}
                        >
                          {sh.replace("_", " ")}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}
          </View>
        </View>
      )}

      {/* BOTTOM TACTICAL COMMAND DOCK */}
      <View style={styles.bottomDock}>
        <Pressable
          style={[styles.dockItem, activeTab === "BUILD" && styles.dockActive]}
          onPress={() => toggleTab("BUILD")}
        >
          <Hammer
            size={18}
            color={activeTab === "BUILD" ? "#00F0FF" : "#94A3B8"}
          />
          <Text style={styles.dockLabel}>Build</Text>
        </Pressable>

        <Pressable
          style={[
            styles.dockItem,
            activeTab === "ARMY_FITNA" && styles.dockActive,
          ]}
          onPress={() => toggleTab("ARMY_FITNA")}
        >
          <Swords
            size={18}
            color={activeTab === "ARMY_FITNA" ? "#F43F5E" : "#94A3B8"}
          />
          <Text style={styles.dockLabel}>Army/Fitna</Text>
        </Pressable>

        <Pressable
          style={[
            styles.dockItem,
            activeTab === "CAPSULE" && styles.dockActive,
          ]}
          onPress={() => toggleTab("CAPSULE")}
        >
          <MapPin
            size={18}
            color={activeTab === "CAPSULE" ? "#10B981" : "#94A3B8"}
          />
          <Text style={styles.dockLabel}>Capsule</Text>
        </Pressable>

        <Pressable
          style={[
            styles.dockItem,
            activeTab === "ALLIANCE_BOSS" && styles.dockActive,
          ]}
          onPress={() => toggleTab("ALLIANCE_BOSS")}
        >
          <Skull
            size={18}
            color={activeTab === "ALLIANCE_BOSS" ? "#F59E0B" : "#94A3B8"}
          />
          <Text style={styles.dockLabel}>Bosses</Text>
        </Pressable>

        <Pressable
          style={[
            styles.dockItem,
            activeTab === "PROFILE" && styles.dockActive,
          ]}
          onPress={() => toggleTab("PROFILE")}
        >
          <User
            size={18}
            color={activeTab === "PROFILE" ? "#C084FC" : "#94A3B8"}
          />
          <Text style={styles.dockLabel}>Profile</Text>
        </Pressable>
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  topHud: {
    position: "absolute",
    top: 10,
    left: 10,
    right: 10,
    gap: 6,
  },
  resourceBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "rgba(9, 14, 28, 0.94)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#1C294A",
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  resChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  resVal: {
    fontSize: 12,
    fontWeight: "900",
  },
  resLbl: {
    color: "#64748B",
    fontSize: 9,
    fontWeight: "700",
  },
  subTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  modeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(13, 19, 38, 0.92)",
    borderWidth: 1,
    borderColor: "#00F0FF55",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
    backgroundColor: "#10B981",
  },
  modeBadgeText: {
    color: "#E2E8F0",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  shieldPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(13, 19, 38, 0.92)",
    borderWidth: 1,
    borderColor: "#38BDF855",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  shieldText: {
    color: "#38BDF8",
    fontSize: 10,
    fontWeight: "800",
  },
  bannerBox: {
    backgroundColor: "rgba(9, 14, 28, 0.88)",
    borderLeftWidth: 3,
    borderLeftColor: "#00F0FF",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  bannerText: {
    color: "#CBD5E1",
    fontSize: 11,
    fontWeight: "600",
  },
  modalPanel: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 84,
    backgroundColor: "rgba(9, 14, 28, 0.97)",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#1C294A",
    padding: 12,
    zIndex: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  modalBody: {
    maxHeight: 280,
  },
  modalTitle: {
    color: "#00F0FF",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  closeTxt: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "800",
  },
  subHeader: {
    color: "#94A3B8",
    fontSize: 10,
    fontWeight: "800",
    marginTop: 6,
    marginBottom: 2,
    letterSpacing: 0.5,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#1E293B",
    borderRadius: 12,
    padding: 10,
  },
  cardTitle: {
    color: "#F8FAFC",
    fontSize: 12,
    fontWeight: "800",
  },
  cardDesc: {
    color: "#94A3B8",
    fontSize: 10,
    marginTop: 2,
  },
  costText: {
    color: "#00F0FF",
    fontSize: 10,
    fontWeight: "700",
    marginTop: 4,
  },
  actionPill: {
    backgroundColor: "#00F0FF",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  actionPillTxt: {
    color: "#060913",
    fontSize: 10,
    fontWeight: "900",
  },
  dropBtn: {
    flex: 1,
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderRadius: 10,
    padding: 8,
    alignItems: "center",
  },
  dropBtnTxt: {
    fontSize: 11,
    fontWeight: "800",
  },
  dropSub: {
    color: "#94A3B8",
    fontSize: 9,
    marginTop: 2,
  },
  statsRow: {
    flexDirection: "row",
    gap: 8,
  },
  statBox: {
    flex: 1,
    backgroundColor: "#0F172A",
    borderRadius: 10,
    padding: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#1E293B",
  },
  statVal: {
    color: "#00F0FF",
    fontSize: 15,
    fontWeight: "900",
  },
  statLbl: {
    color: "#94A3B8",
    fontSize: 9,
    marginTop: 2,
  },
  shaderChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#1E293B",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  bottomDock: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 14,
    height: 62,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    backgroundColor: "rgba(9, 14, 28, 0.96)",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#1C294A",
  },
  dockItem: {
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  dockActive: {
    backgroundColor: "rgba(0, 240, 255, 0.12)",
  },
  dockLabel: {
    color: "#CBD5E1",
    fontSize: 10,
    fontWeight: "700",
  },
});
