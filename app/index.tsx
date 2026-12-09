import React from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TacticalHud } from "@/features/map/TacticalHud";
import { TacticalMapCanvas } from "@/features/map/TacticalMapCanvas";
import { TelemetrySimulatorDrawer } from "@/features/telemetry/TelemetrySimulatorDrawer";

export default function TacticalCommandScreen() {
  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <View style={styles.viewport}>
        <TacticalMapCanvas />
        <TacticalHud />
        <TelemetrySimulatorDrawer />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#060913",
  },
  viewport: {
    flex: 1,
    position: "relative",
    backgroundColor: "#060913",
  },
});
