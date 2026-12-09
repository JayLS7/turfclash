import type { MovementMode, StrategicResources } from "@/types/game";

export interface TelemetrySample {
  speedKmh: number;
  stepsDelta: number;
  elevationGainMeters: number;
  distanceMeters: number;
  /** Accelerometer jerk / variance in G (0.02 = silky smooth, 0.50 = harsh braking/accel) */
  accelVarianceG: number;
  isTransitCorridor?: boolean;
  sleepHoursSynced?: number;
}

export interface TelemetryEvaluation {
  mode: MovementMode;
  badgeLabel: string;
  flowScore: number;
  multiplier: number;
  deltaResources: StrategicResources;
  shieldRechargeDelta: number;
}

/**
 * Classifies real-world movement & health samples into the 5 TurfClash resources.
 * SAFETY RULE: Car telemetry rewards smooth flow & gentle braking ("Stealth/Flow Bonus")
 * and NEVER rewards excessive top speeds.
 */
export function evaluateTelemetrySample(
  sample: TelemetrySample
): TelemetryEvaluation {
  const delta: StrategicResources = {
    biomass: 0,
    ore: 0,
    volt: 0,
    fuel: 0,
    precisionAmmo: 0,
  };

  // 1. Overnight Sleep Recharge -> Base Shield Integrity
  if (sample.sleepHoursSynced && sample.sleepHoursSynced > 0) {
    const shieldGain = Math.min(100, Math.round(sample.sleepHoursSynced * 12.5));
    return {
      mode: "SLEEP_SYNC",
      badgeLabel: `SLEEP RECHARGE • +${shieldGain}% SHIELD`,
      flowScore: 100,
      multiplier: 1.0,
      deltaResources: delta,
      shieldRechargeDelta: shieldGain,
    };
  }

  // Always credit elevation gain -> Ore
  if (sample.elevationGainMeters > 0) {
    delta.ore += Math.max(1, Math.round(sample.elevationGainMeters * 2.4));
  }

  // 2. Pure Elevation / Stairs Focus
  if (sample.elevationGainMeters >= 3 && sample.speedKmh < 8) {
    const mult = 1.4;
    delta.biomass += Math.round(sample.stepsDelta * 0.08);
    return {
      mode: "ELEVATION",
      badgeLabel: `CLIMBING • +${sample.elevationGainMeters.toFixed(1)}m`,
      flowScore: 96,
      multiplier: mult,
      deltaResources: delta,
      shieldRechargeDelta: 0,
    };
  }

  // 3. Foot (Walking / Jogging / Running) -> Biomass
  if (sample.speedKmh <= 16 && (sample.stepsDelta > 0 || sample.distanceMeters > 0)) {
    const isRunning = sample.speedKmh >= 8.5;
    const mult = isRunning ? 1.5 : 1.2;
    const stepBiomass = sample.stepsDelta * 0.14;
    const distBiomass = (sample.distanceMeters / 12) * mult;
    delta.biomass += Math.max(2, Math.round(stepBiomass + distBiomass));

    return {
      mode: "FOOT",
      badgeLabel: `${isRunning ? "RUNNING" : "WALKING"} • ${mult.toFixed(1)}x`,
      flowScore: 95,
      multiplier: mult,
      deltaResources: delta,
      shieldRechargeDelta: 0,
    };
  }

  // 4. Transit / Train (Medium-high corridor speed with low step count) -> Volt
  if (
    sample.isTransitCorridor ||
    (sample.speedKmh > 16 && sample.speedKmh <= 110 && sample.stepsDelta <= 5 && sample.accelVarianceG < 0.09)
  ) {
    if (sample.isTransitCorridor) {
      const voltGain = Math.max(4, Math.round((sample.distanceMeters / 80) * 1.35));
      delta.volt += voltGain;
      return {
        mode: "TRANSIT",
        badgeLabel: "TRANSIT RAIL • 1.35x VOLT",
        flowScore: 92,
        multiplier: 1.35,
        deltaResources: delta,
        shieldRechargeDelta: 0,
      };
    }
  }

  // 5. Car Telemetry (Smooth Driving Score via Accelerometer) -> Fuel & Precision Ammo
  if (sample.speedKmh > 16) {
    // SAFETY RULE: Never reward high top speeds. Above 120 km/h Flow Bonus drops sharply.
    const rawSmoothness = Math.max(0, 100 - sample.accelVarianceG * 210);
    const speedSafetyPenalty =
      sample.speedKmh > 120 ? Math.min(60, (sample.speedKmh - 120) * 2.5) : 0;
    const flowScore = Math.max(10, Math.min(99, Math.round(rawSmoothness - speedSafetyPenalty)));

    const flowMultiplier = flowScore >= 85 ? 1.4 : flowScore >= 65 ? 1.0 : 0.5;
    delta.fuel += Math.max(2, Math.round((sample.distanceMeters / 120) * flowMultiplier));

    // Precision Ammo ONLY drops during smooth, calm driving ("Stealth/Flow Bonus")
    if (flowScore >= 82) {
      delta.precisionAmmo += Math.max(1, Math.round((flowScore - 75) / 6));
    }

    return {
      mode: "CAR_FLOW",
      badgeLabel: `CAR FLOW • ${flowScore}%`,
      flowScore,
      multiplier: flowMultiplier,
      deltaResources: delta,
      shieldRechargeDelta: 0,
    };
  }

  return {
    mode: "IDLE",
    badgeLabel: "TACTICAL STANDBY • GPS READY",
    flowScore: 100,
    multiplier: 1.0,
    deltaResources: delta,
    shieldRechargeDelta: 0,
  };
}
