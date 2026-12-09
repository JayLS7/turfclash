import type { FitnaKind, StrategicResources } from "@/types/game";

export interface FitnaCardBlueprint {
  kind: FitnaKind;
  title: string;
  durationHours: number;
  description: string;
  antiGriefNote: string;
  cost: Partial<StrategicResources>;
}

export const FITNA_CARDS: FitnaCardBlueprint[] = [
  {
    kind: "RESOURCE_HEIST",
    title: "Stealth Drone Heist",
    durationHours: 2,
    description:
      "Schickt Tarn-Drohnen zur Basis eines Freundes und zweigt ungesammelte Biomass & Ore ab.",
    antiGriefNote: "Max. 15% ungesammelter Ertrag • Kein Gebäude-Level-Verlust",
    cost: { volt: 35, fuel: 30 },
  },
  {
    kind: "RADAR_SPOOF",
    title: "Phantom Raid Spoofer",
    durationHours: 3,
    description:
      "Platziert täuschend echte Boss- & Raid-Sirenen auf der Karte deines Freundes.",
    antiGriefNote: "Verschwindet automatisch nach 3 Stunden",
    cost: { volt: 45, fuel: 15 },
  },
  {
    kind: "TURRET_SCRAMBLE",
    title: "Turret Gyro-Scramble",
    durationHours: 2,
    description:
      "Verwirrt die Zielsensoren befreundeter Türme für 2 Stunden (lustiger Party-Sabotage-Effekt).",
    antiGriefNote: "2h Dauer • Zerstört niemals permanente Gebäude-Level",
    cost: { volt: 55, fuel: 25 },
  },
];
