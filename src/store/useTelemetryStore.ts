import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  evaluateTelemetrySample,
  type TelemetrySample,
} from "@/features/telemetry/movementClassifier";
import type { MovementMode, StrategicResources } from "@/types/game";

interface TelemetryState {
  resources: StrategicResources;
  shieldIntegrity: number;
  currentMode: MovementMode;
  modeBadge: string;
  carFlowScore: number;
  totalStepsToday: number;
  totalElevationMeters: number;
  totalDistanceMeters: number;
  isAutoSimulatingLoop: boolean;

  ingestSample: (sample: TelemetrySample) => void;
  spendResources: (cost: Partial<StrategicResources>) => boolean;
  grantResources: (reward: Partial<StrategicResources>) => void;
  damageShield: (amount: number) => void;
  setAutoSimulatingLoop: (active: boolean) => void;
  resetTelemetryDemo: () => void;
}

const INITIAL_RESOURCES: StrategicResources = {
  biomass: 320,
  ore: 185,
  volt: 140,
  fuel: 110,
  precisionAmmo: 42,
};

export const useTelemetryStore = create<TelemetryState>()(
  persist(
    (set, get) => ({
      resources: INITIAL_RESOURCES,
      shieldIntegrity: 78,
      currentMode: "FOOT",
      modeBadge: "WALKING • 1.2x",
      carFlowScore: 94,
      totalStepsToday: 3420,
      totalElevationMeters: 28,
      totalDistanceMeters: 2650,
      isAutoSimulatingLoop: false,

      ingestSample: (sample) => {
        const result = evaluateTelemetrySample(sample);
        set((state) => ({
          currentMode: result.mode,
          modeBadge: result.badgeLabel,
          carFlowScore:
            result.mode === "CAR_FLOW" ? result.flowScore : state.carFlowScore,
          shieldIntegrity: Math.min(
            100,
            state.shieldIntegrity + result.shieldRechargeDelta
          ),
          totalStepsToday: state.totalStepsToday + sample.stepsDelta,
          totalElevationMeters:
            state.totalElevationMeters + sample.elevationGainMeters,
          totalDistanceMeters: state.totalDistanceMeters + sample.distanceMeters,
          resources: {
            biomass: state.resources.biomass + result.deltaResources.biomass,
            ore: state.resources.ore + result.deltaResources.ore,
            volt: state.resources.volt + result.deltaResources.volt,
            fuel: state.resources.fuel + result.deltaResources.fuel,
            precisionAmmo:
              state.resources.precisionAmmo + result.deltaResources.precisionAmmo,
          },
        }));
      },

      spendResources: (cost) => {
        const current = get().resources;
        const canAfford =
          current.biomass >= (cost.biomass ?? 0) &&
          current.ore >= (cost.ore ?? 0) &&
          current.volt >= (cost.volt ?? 0) &&
          current.fuel >= (cost.fuel ?? 0) &&
          current.precisionAmmo >= (cost.precisionAmmo ?? 0);

        if (!canAfford) return false;

        set({
          resources: {
            biomass: current.biomass - (cost.biomass ?? 0),
            ore: current.ore - (cost.ore ?? 0),
            volt: current.volt - (cost.volt ?? 0),
            fuel: current.fuel - (cost.fuel ?? 0),
            precisionAmmo: current.precisionAmmo - (cost.precisionAmmo ?? 0),
          },
        });
        return true;
      },

      grantResources: (reward) =>
        set((state) => ({
          resources: {
            biomass: state.resources.biomass + (reward.biomass ?? 0),
            ore: state.resources.ore + (reward.ore ?? 0),
            volt: state.resources.volt + (reward.volt ?? 0),
            fuel: state.resources.fuel + (reward.fuel ?? 0),
            precisionAmmo:
              state.resources.precisionAmmo + (reward.precisionAmmo ?? 0),
          },
        })),

      damageShield: (amount) =>
        set((state) => ({
          shieldIntegrity: Math.max(0, state.shieldIntegrity - amount),
        })),

      setAutoSimulatingLoop: (active) => set({ isAutoSimulatingLoop: active }),

      resetTelemetryDemo: () =>
        set({
          resources: INITIAL_RESOURCES,
          shieldIntegrity: 78,
          currentMode: "FOOT",
          modeBadge: "WALKING • 1.2x",
          carFlowScore: 94,
          totalStepsToday: 3420,
          totalElevationMeters: 28,
          totalDistanceMeters: 2650,
          isAutoSimulatingLoop: false,
        }),
    }),
    {
      name: "turfclash-telemetry-v1",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        resources: state.resources,
        shieldIntegrity: state.shieldIntegrity,
        totalStepsToday: state.totalStepsToday,
        totalElevationMeters: state.totalElevationMeters,
        totalDistanceMeters: state.totalDistanceMeters,
      }),
    }
  )
);
