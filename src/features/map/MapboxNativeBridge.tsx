import React from "react";
import { Platform } from "react-native";
import Constants from "expo-constants";

/**
 * Checks if @rnmapbox/maps native GL engine is active (custom expo-dev-client
 * on iOS/Android with a valid EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN).
 * In Expo Go, Web, or before tokens are added, TurfClash seamlessly renders
 * its built-in Cyber-Cartography Web-Mercator Tactical SVG + Dark Tile Engine
 * so the game runs out-of-the-box with zero configuration!
 */
export function isNativeMapboxReady(): boolean {
  const token = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ?? "";
  const hasRealToken =
    Boolean(token) &&
    token.startsWith("pk.") &&
    !token.includes("your_mapbox_public_token");

  const isExpoGo = Constants.appOwnership === "expo";
  return Platform.OS !== "web" && !isExpoGo && hasRealToken;
}

export const TACTICAL_MAPBOX_STYLE_URL = "mapbox://styles/mapbox/dark-v11";

export const MapboxStatusBadge: React.FC = () => null;
