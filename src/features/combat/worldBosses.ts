import type { StrategicResources, WorldBoss } from "@/types/game";

export interface TroopBlueprint {
  id: string;
  name: string;
  attackPower: number;
  description: string;
  cost: Partial<StrategicResources>;
}

export const TROOP_CATALOG: TroopBlueprint[] = [
  {
    id: "STRIKER_SQUAD",
    name: "Pulse Striker Squad",
    attackPower: 85,
    description: "Schnelle Sturmtruppen aus deiner erlaufenen Biomass.",
    cost: { biomass: 45 },
  },
  {
    id: "SIEGE_WALKER",
    name: "railgun Siege Walker",
    attackPower: 240,
    description: "Schwerer Mech mit Precision Ammo aus ruhigen Autofahrten.",
    cost: { biomass: 80, fuel: 35, precisionAmmo: 12 },
  },
];

export const INITIAL_WORLD_BOSSES: WorldBoss[] = [
  {
    id: "boss-aegis-colossus",
    codename: "OBELISK COLOSSUS MK-IV",
    landmark: "Schlossplatz Core",
    tier: 3,
    currentHp: 6450,
    maxHp: 10000,
    coordinate: [9.1818, 48.7796],
    rewardOre: 320,
    rewardPrecisionAmmo: 45,
  },
];
