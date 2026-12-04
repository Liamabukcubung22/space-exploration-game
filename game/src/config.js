// Starlight Prospector — tuning constants, colours and fiction.
// One job: every number the game balances on lives here, so the
// rest of the code can read like the story instead of a spreadsheet.
export const CONFIG = {
  // World
  worldRadius: 3200,
  sunRadius: 130,
  stationOrbit: 420,
  // Ship
  shipRadius: 14,
  thrustAccel: 300,
  turnSpeed: 3.6,
  drag: 0.10,
  maxSpeed: 460,
  // Resources
  fuelCapacity: 100,
  fuelBurnPerSecond: 2.0,
  oreCapacity: 60,
  hullMax: 100,
  creditGoal: 1000,
  relicCount: 3,
  relicBonus: 150,
  orePrice: 12,
  refuelCostPerUnit: 1,
  repairCostPerHull: 2,
  rescueCost: 100,
  rescueFuel: 25,
  // Actions
  scanCooldownSeconds: 6,
  scanRadius: 750,
  scanRevealSeconds: 1.6,
  mineRatePerSecond: 6,
  mineRange: 100,
  dockRange: 130,
  // Time
  missionLimitSeconds: 30 * 60,
  // Hazards
  asteroidDamage: 9,
  asteroidCount: 46,
  // Camera
  cameraZoom: 1,
};

export const COLOURS = {
  hudPanel: 'rgba(8, 16, 32, 0.82)',
  hudBorder: 'rgba(120, 180, 255, 0.35)',
  hudText: '#dfeaff',
  hudDim: '#8fa8cc',
  accent: '#ffd166',
  accent2: '#6ee7ff',
  danger: '#ff5d5d',
  good: '#7dffa8',
};

export const STORY = {
  title: 'STARLIGHT PROSPECTOR',
  subtitle: 'A one-ship charter on the edge of the charted dark',
  brief:
    'Haven Station has staked you one ship, one tank of fuel and one ' +
    'charter: earn 1,000 credits before the 30-minute window closes. ' +
    'Mine ore from the worlds, sell it at the station, and bring home ' +
    'the three lost relics the old charts whisper about.',
};
