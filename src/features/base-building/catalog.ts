import type { StrategicResources, StructureKind } from "@/types/game";

export interface StructureBlueprint {
  kind: StructureKind;
  name: string;
  shortTag: string;
  description: string;
  maxHp: number;
  accentColor: string;
  cost: Partial<StrategicResources>;
}

export const STRUCTURE_CATALOG: StructureBlueprint[] = [
  {
    kind: "HQ",
    name: "Command Citadel HQ",
    shortTag: "HQ",
    description: "Zentraler 2.5D-Kommandokern mit Nacht-Schlafschild-Generator.",
    maxHp: 2500,
    accentColor: "#00F0FF",
    cost: { ore: 120, volt: 60 },
  },
  {
    kind: "EXTRACTOR_BIOMASS",
    name: "Bio-Harvester Rig",
    shortTag: "BIO",
    description: "Fördert passiv Biomass auf deinem eroberten Territorium.",
    maxHp: 750,
    accentColor: "#10B981",
    cost: { biomass: 60, ore: 45 },
  },
  {
    kind: "EXTRACTOR_ORE",
    name: "Deep-Core Ore Drill",
    shortTag: "ORE",
    description: "Extrahiert stündlich Ore für Mauern & Verteidigungstürme.",
    maxHp: 850,
    accentColor: "#F59E0B",
    cost: { biomass: 50, ore: 65 },
  },
  {
    kind: "WALL",
    name: "Aegis Nanite Wall",
    shortTag: "WALL",
    description: "Blockiert feindliche Raid-Trupps und schützt Ressourcenlager.",
    maxHp: 1400,
    accentColor: "#94A3B8",
    cost: { ore: 35 },
  },
  {
    kind: "LASER_TURRET",
    name: "Prism Laser Turret",
    shortTag: "LASER",
    description: "Schnellfeuer-Energieturm gegen feindliche Drohnen & Raids.",
    maxHp: 950,
    accentColor: "#00F0FF",
    cost: { ore: 75, volt: 40 },
  },
  {
    kind: "CANNON_TURRET",
    name: "Kinetic Siege Cannon",
    shortTag: "CANNON",
    description: "Schwere 2.5D-Artillerie gegen gepanzerte Angreifer.",
    maxHp: 1100,
    accentColor: "#F59E0B",
    cost: { ore: 90, precisionAmmo: 10 },
  },
  {
    kind: "EMP_TRAP",
    name: "Stealth EMP Minefield",
    shortTag: "EMP",
    description: "Versteckte Falle: Lähmt Angreifer & schneidet feindliche Trails.",
    maxHp: 400,
    accentColor: "#F43F5E",
    cost: { volt: 45, fuel: 20 },
  },
];
