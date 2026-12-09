import React, { useEffect, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Car,
  ChevronDown,
  Footprints,
  Moon,
  Mountain,
  Play,
  RotateCcw,
  Square,
  TrainFront,
} from "lucide-react-native";
import { useGameWorldStore } from "@/store/useGameWorldStore";
import { useTelemetryStore } from "@/store/useTelemetryStore";
import type { LngLat } from "@/types/game";

/**
 * Precomputed tactical loop path out of HQ that slices across KOBRA_99's trail,
 * captures territory, and snaps back home to trigger @turf/turf loop closure!
 */
const DEMO_LOOP_OFFSETS_METERS: Array<[number, number]> = [
  [45, 25],
  [95, 35],
  [135, 10],
  [145, -35],
  [105, -65],
  [45, -55],
  [0, -25],
  [-45, 20],
  [-95, -5],
  [-70, 55],
];

export const TelemetrySimulatorDrawer: React.FC = () => {
  const [expanded, setExpanded] = useState(false);
  const loopTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stepIndexRef = useRef(0);
  const loopOriginRef = useRef<LngLat | null>(null);

  const {
    ingestSample,
    isAutoSimulatingLoop,
    setAutoSimulatingLoop,
  } = useTelemetryStore();

  const {
    playerPosition,
    movePlayerTo,
    nudgePlayerMeters,
    clearActiveTrail,
    resetWorldDemo,
  } = useGameWorldStore();

  useEffect(() => {
    return () => {
      if (loopTimerRef.current) clearInterval(loopTimerRef.current);
    };
  }, []);

  const toggleAutoLoopWalk = () => {
    if (isAutoSimulatingLoop) {
      if (loopTimerRef.current) clearInterval(loopTimerRef.current);
      loopTimerRef.current = null;
      setAutoSimulatingLoop(false);
      return;
    }

    const origin = playerPosition;
    loopOriginRef.current = origin;
    stepIndexRef.current = 0;
    setAutoSimulatingLoop(true);

    loopTimerRef.current = setInterval(() => {
      const idx = stepIndexRef.current;
      const base = loopOriginRef.current ?? origin;

      if (idx >= DEMO_LOOP_OFFSETS_METERS.length) {
        // Snap back to origin to close the @turf/turf polygon loop!
        movePlayerTo(base, true);
        if (loopTimerRef.current) clearInterval(loopTimerRef.current);
        loopTimerRef.current = null;
        setAutoSimulatingLoop(false);
        return;
      }

      const [dxM, dyM] = DEMO_LOOP_OFFSETS_METERS[idx];
      const dLat = dyM / 111320;
      const dLng = dxM / (111320 * Math.cos((base[1] * Math.PI) / 180));
      movePlayerTo([base[0] + dLng, base[1] + dLat], true);
      stepIndexRef.current += 1;
    }, 550);
  };

  if (!expanded) {
    return (
      <Pressable
        style={styles.fab}
        onPress={() => setExpanded(true)}
      >
        <Activity size={16} color="#060913" />
        <Text style={styles.fabText}>DEV SIMULATOR</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.drawer}>
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          <Activity size={16} color="#00F0FF" />
          <Text style={styles.headerTitle}>TELEMETRY & GPS SIMULATOR</Text>
        </View>
        <Pressable onPress={() => setExpanded(false)} style={styles.closeBtn}>
          <ChevronDown size={18} color="#94A3B8" />
        </Pressable>
      </View>

      <ScrollView
        style={{ maxHeight: 270 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Row 1: Auto Paper.io Loop + GPS D-Pad */}
        <View style={styles.topSimRow}>
          <View style={{ flex: 1, gap: 6 }}>
            <Pressable
              style={[
                styles.autoLoopBtn,
                isAutoSimulatingLoop && styles.autoLoopBtnStop,
              ]}
              onPress={toggleAutoLoopWalk}
            >
              {isAutoSimulatingLoop ? (
                <Square size={14} color="#FFF" />
              ) : (
                <Play size={14} color="#060913" />
              )}
              <Text
                style={[
                  styles.autoLoopText,
                  isAutoSimulatingLoop && { color: "#FFF" },
                ]}
              >
                {isAutoSimulatingLoop
                  ? "STOP AUTO-LOOP"
                  : "AUTO-WALK TURF LOOP"}
              </Text>
            </Pressable>

            <View style={{ flexDirection: "row", gap: 6 }}>
              <Pressable style={styles.smallGhostBtn} onPress={clearActiveTrail}>
                <Text style={styles.smallGhostText}>Trail Reset</Text>
              </Pressable>
              <Pressable style={styles.smallGhostBtn} onPress={resetWorldDemo}>
                <RotateCcw size={12} color="#94A3B8" />
                <Text style={styles.smallGhostText}>Full Reset</Text>
              </Pressable>
            </View>
          </View>

          {/* 4-Way Mock GPS Step Controller (+24m per tap) */}
          <View style={styles.dpad}>
            <Pressable
              style={styles.dpadBtn}
              onPress={() => nudgePlayerMeters(0, 24)}
            >
              <ArrowUp size={14} color="#00F0FF" />
            </Pressable>
            <View style={styles.dpadMidRow}>
              <Pressable
                style={styles.dpadBtn}
                onPress={() => nudgePlayerMeters(-24, 0)}
              >
                <ArrowLeft size={14} color="#00F0FF" />
              </Pressable>
              <View style={styles.dpadCenter}>
                <Text style={styles.dpadCenterLabel}>24m</Text>
              </View>
              <Pressable
                style={styles.dpadBtn}
                onPress={() => nudgePlayerMeters(24, 0)}
              >
                <ArrowRight size={14} color="#00F0FF" />
              </Pressable>
            </View>
            <Pressable
              style={styles.dpadBtn}
              onPress={() => nudgePlayerMeters(0, -24)}
            >
              <ArrowDown size={14} color="#00F0FF" />
            </Pressable>
          </View>
        </View>

        {/* Row 2: 5 Multi-Modal Resource Injectors */}
        <Text style={styles.sectionLabel}>
          INJECT MULTI-MODAL SENSOR TELEMETRY
        </Text>
        <View style={styles.injectGrid}>
          <Pressable
            style={[styles.injectBtn, { borderColor: "#10B981" }]}
            onPress={() =>
              ingestSample({
                speedKmh: 6.2,
                stepsDelta: 850,
                elevationGainMeters: 0,
                distanceMeters: 640,
                accelVarianceG: 0.04,
              })
            }
          >
            <Footprints size={14} color="#10B981" />
            <Text style={[styles.injectTitle, { color: "#10B981" }]}>
              +850 Steps
            </Text>
            <Text style={styles.injectSub}>Foot → Biomass</Text>
          </Pressable>

          <Pressable
            style={[styles.injectBtn, { borderColor: "#F59E0B" }]}
            onPress={() =>
              ingestSample({
                speedKmh: 4.1,
                stepsDelta: 180,
                elevationGainMeters: 18,
                distanceMeters: 95,
                accelVarianceG: 0.05,
              })
            }
          >
            <Mountain size={14} color="#F59E0B" />
            <Text style={[styles.injectTitle, { color: "#F59E0B" }]}>
              +6 Floors
            </Text>
            <Text style={styles.injectSub}>Barometer → Ore</Text>
          </Pressable>

          <Pressable
            style={[styles.injectBtn, { borderColor: "#00F0FF" }]}
            onPress={() =>
              ingestSample({
                speedKmh: 58,
                stepsDelta: 0,
                elevationGainMeters: 0,
                distanceMeters: 2800,
                accelVarianceG: 0.03,
                isTransitCorridor: true,
              })
            }
          >
            <TrainFront size={14} color="#00F0FF" />
            <Text style={[styles.injectTitle, { color: "#00F0FF" }]}>
              S-Bahn Ride
            </Text>
            <Text style={styles.injectSub}>Transit → Volt</Text>
          </Pressable>

          <Pressable
            style={[styles.injectBtn, { borderColor: "#A855F7" }]}
            onPress={() =>
              ingestSample({
                speedKmh: 72,
                stepsDelta: 0,
                elevationGainMeters: 4,
                distanceMeters: 4200,
                accelVarianceG: 0.025, // Silky smooth driving -> Flow Bonus!
              })
            }
          >
            <Car size={14} color="#A855F7" />
            <Text style={[styles.injectTitle, { color: "#C084FC" }]}>
              Smooth Car 95%
            </Text>
            <Text style={styles.injectSub}>Fuel + Prec. Ammo</Text>
          </Pressable>

          <Pressable
            style={[styles.injectBtn, { borderColor: "#F43F5E" }]}
            onPress={() =>
              ingestSample({
                speedKmh: 155, // High speed + harsh braking -> Safety Penalty!
                stepsDelta: 0,
                elevationGainMeters: 0,
                distanceMeters: 3000,
                accelVarianceG: 0.36,
              })
            }
          >
            <Car size={14} color="#F43F5E" />
            <Text style={[styles.injectTitle, { color: "#FB7185" }]}>
              Harsh Driving
            </Text>
            <Text style={styles.injectSub}>Safety Penalty (0 Ammo)</Text>
          </Pressable>

          <Pressable
            style={[styles.injectBtn, { borderColor: "#38BDF8" }]}
            onPress={() =>
              ingestSample({
                speedKmh: 0,
                stepsDelta: 0,
                elevationGainMeters: 0,
                distanceMeters: 0,
                accelVarianceG: 0,
                sleepHoursSynced: 7.8,
              })
            }
          >
            <Moon size={14} color="#38BDF8" />
            <Text style={[styles.injectTitle, { color: "#38BDF8" }]}>
              7.8h Sleep Sync
            </Text>
            <Text style={styles.injectSub}>Health → +Shield</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  fab: {
    position: "absolute",
    right: 14,
    bottom: 90,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#00F0FF",
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 999,
    elevation: 6,
  },
  fabText: {
    color: "#060913",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  drawer: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 86,
    backgroundColor: "rgba(9, 14, 28, 0.96)",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#1E3A5F",
    padding: 12,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  headerTitle: {
    color: "#00F0FF",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  closeBtn: {
    padding: 4,
  },
  topSimRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 10,
  },
  autoLoopBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#00F0FF",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  autoLoopBtnStop: {
    backgroundColor: "#F43F5E",
  },
  autoLoopText: {
    color: "#060913",
    fontWeight: "900",
    fontSize: 11,
    letterSpacing: 0.5,
  },
  smallGhostBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#111C38",
    borderWidth: 1,
    borderColor: "#1E293B",
  },
  smallGhostText: {
    color: "#CBD5E1",
    fontSize: 10,
    fontWeight: "700",
  },
  dpad: {
    alignItems: "center",
    gap: 3,
  },
  dpadMidRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  dpadBtn: {
    width: 30,
    height: 26,
    borderRadius: 6,
    backgroundColor: "#111C38",
    borderWidth: 1,
    borderColor: "#00F0FF55",
    alignItems: "center",
    justifyContent: "center",
  },
  dpadCenter: {
    width: 30,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  dpadCenterLabel: {
    color: "#64748B",
    fontSize: 9,
    fontWeight: "700",
  },
  sectionLabel: {
    color: "#64748B",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
    marginBottom: 6,
  },
  injectGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  injectBtn: {
    width: "31.5%",
    backgroundColor: "#0D152B",
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 8,
    gap: 2,
  },
  injectTitle: {
    fontSize: 11,
    fontWeight: "800",
  },
  injectSub: {
    color: "#94A3B8",
    fontSize: 9,
  },
});
