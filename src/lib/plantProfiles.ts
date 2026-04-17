export interface PlantProfile {
  id: string;
  name: string;
  icon: string;
  minSoil: number;
  maxSoil: number;
  minTemp: number;
  maxTemp: number;
  minLight: number;
  isCustom?: boolean;
}

export const defaultPlantProfiles: PlantProfile[] = [
  {
    id: "tomatoes",
    name: "Paradajky",
    icon: "🍅",
    minSoil: 60,
    maxSoil: 80,
    minTemp: 20,
    maxTemp: 26,
    minLight: 5000,
  },
  {
    id: "lettuce",
    name: "Šalát",
    icon: "🥬",
    minSoil: 50,
    maxSoil: 70,
    minTemp: 15,
    maxTemp: 20,
    minLight: 3000,
  },
  {
    id: "basil",
    name: "Bazalka",
    icon: "🌿",
    minSoil: 40,
    maxSoil: 60,
    minTemp: 18,
    maxTemp: 25,
    minLight: 4000,
  },
  {
    id: "cactus",
    name: "Kaktus",
    icon: "🌵",
    minSoil: 10,
    maxSoil: 20,
    minTemp: 18,
    maxTemp: 30,
    minLight: 8000,
  },
  {
    id: "cucumbers",
    name: "Uhorky",
    icon: "🥒",
    minSoil: 60,
    maxSoil: 80,
    minTemp: 22,
    maxTemp: 28,
    minLight: 5000,
  },
  {
    id: "strawberries",
    name: "Jahody",
    icon: "🍓",
    minSoil: 50,
    maxSoil: 70,
    minTemp: 15,
    maxTemp: 22,
    minLight: 4000,
  },
  {
    id: "mint",
    name: "Mäta",
    icon: "🍃",
    minSoil: 60,
    maxSoil: 80,
    minTemp: 15,
    maxTemp: 25,
    minLight: 3000,
  },
];

export function calculateCompliance(
  profile: PlantProfile,
  temperature: number | null,
  soilMoisture: number | null,
  lightIntensity: number | null
): number {
  let scores: number[] = [];

  if (temperature !== null) {
    const mid = (profile.minTemp + profile.maxTemp) / 2;
    const range = (profile.maxTemp - profile.minTemp) / 2;
    const deviation = Math.abs(temperature - mid);
    scores.push(Math.max(0, 100 - (deviation / range) * 100));
  }

  if (soilMoisture !== null) {
    const mid = (profile.minSoil + profile.maxSoil) / 2;
    const range = (profile.maxSoil - profile.minSoil) / 2;
    const deviation = Math.abs(soilMoisture - mid);
    scores.push(Math.max(0, 100 - (deviation / range) * 100));
  }

  if (lightIntensity !== null) {
    if (lightIntensity >= profile.minLight) {
      scores.push(100);
    } else {
      scores.push(Math.max(0, (lightIntensity / profile.minLight) * 100));
    }
  }

  if (scores.length === 0) return 0;
  return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
}
