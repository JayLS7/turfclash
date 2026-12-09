import { Platform } from "react-native";
import * as Location from "expo-location";
import type { LngLat } from "@/types/game";

export interface HealthPermissionSummary {
  locationGranted: boolean;
  healthPlatform: "APPLE_HEALTHKIT" | "ANDROID_HEALTH_CONNECT" | "SIMULATOR_WEB";
  readyForNativeSync: boolean;
}

/**
 * Platform-safe bridge for GPS + HealthKit / Health Connect.
 * Works immediately on Web & Expo Go, and activates native Health bridges
 * in Step 5 when built with `expo-dev-client`.
 */
export async function requestForegroundGpsLocation(): Promise<LngLat | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      return null;
    }
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return [pos.coords.longitude, pos.coords.latitude];
  } catch {
    return null;
  }
}

export function getHealthPlatformCapabilities(): HealthPermissionSummary {
  if (Platform.OS === "ios") {
    return {
      locationGranted: false,
      healthPlatform: "APPLE_HEALTHKIT",
      readyForNativeSync: true,
    };
  }
  if (Platform.OS === "android") {
    return {
      locationGranted: false,
      healthPlatform: "ANDROID_HEALTH_CONNECT",
      readyForNativeSync: true,
    };
  }
  return {
    locationGranted: false,
    healthPlatform: "SIMULATOR_WEB",
    readyForNativeSync: false,
  };
}
