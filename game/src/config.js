// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
// The turkey runs right through three stages — Farmyard, Barn, Kitchen — toward the forest
// 1000 metres away. The farmer chases from behind: stumble and he gains, grab corn and you pull away.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Metres to the forest edge. Reaching it means the turkey escaped Thanksgiving. */
export const ESCAPE_DISTANCE = 1000;

/** How far, in metres, the farmer starts behind the turkey. Zero means caught. */
export const FARMER_GAP_START = 26;
/** The gap never grows past this: the farmer never falls too far behind. */
export const FARMER_GAP_MAX = 45;

export const TURKEY = {
  width: 64,
  height: 58,
  /** Base run speed in px/s; the player steers between slow and fast around it. */
  baseSpeed: 300,
  slowSpeed: 170,
  fastSpeed: 430,
  /** Jump: pixels per second upward, and gravity pulling back down. */
  jumpSpeed: 900,
  /** A second jump in mid-air, for clearing the oven and late fences. */
  airJumpSpeed: 780,
  gravity: 2300,
  /** Seconds of flashing invulnerability after a hit. */
  invulnerable: 1.5,
  /** How long a hide in a haystack lasts, in seconds. */
  hideSeconds: 2.5,
};

export const FARMER = {
  /** Metres the farmer gains every second just by chasing. */
  chasePerSecond: 0.9,
  /** Metres he gains when the turkey stumbles into an obstacle. */
  gainOnStumble: 6,
  /** Metres he gains when a knife hits the turkey. */
  gainOnKnife: 4,
  /** Metres the turkey pulls away for each corn cob eaten. */
  pullOnCorn: 0.35,
  /** Metres the turkey pulls away for a slice of pumpkin pie. */
  pullOnPie: 0.8,
  /** Metres the turkey pulls away for a golden feather. */
  pullOnFeather: 1.5,
  /** Gap under which the farmer is close enough to shout SPOTTED. */
  spottedGap: 9,
};

/** Speed, in metres per second, the turkey covers at base run speed. */
export const METRES_PER_PIXEL = 0.02;

export const LIVES = 3;

/** The three stages: name, the distance where each starts, and how busy it is. */
export const STAGES = [
  { name: 'Farmyard', start: 0, obstacleGap: 300, knifeChance: 0.0 },
  { name: 'Barn', start: 300, obstacleGap: 260, knifeChance: 0.18 },
  { name: 'Kitchen', start: 650, obstacleGap: 230, knifeChance: 0.45 },
];

/** Obstacles the turkey meets on the ground: what they look like and how wide they are. */
export const OBSTACLES = {
  fence: { width: 46, height: 52, points: 0 },
  haybale: { width: 74, height: 56, points: 0 },
  pumpkin: { width: 52, height: 46, points: 0, rolls: true },
  crate: { width: 62, height: 58, points: 0 },
  pitchfork: { width: 40, height: 60, points: 0 },
  oven: { width: 100, height: 90, points: 0 },
  pot: { width: 56, height: 34, points: 0 },
};

/** Pickups: what they are worth and how often they appear. */
export const PICKUPS = {
  corn: { size: 26, points: 10, every: 170 },
  pie: { size: 30, points: 25, every: 520 },
  feather: { size: 30, points: 50, every: 900 },
};

/** A falling carving knife: telegraphed by a shadow, then dropped from above. */
export const KNIFE = {
  width: 26,
  height: 64,
  fallSpeed: 850,
  /** Seconds of warning shadow before the knife drops. */
  warnSeconds: 0.9,
};

/** How many moving things can exist at once; the pools are allocated once, at boot. */
export const POOL_SIZE = 48;

export const PALETTE = {
  backdrop: '#241608',
  skyTop: '#f7b733',
  skyMid: '#fc8a3c',
  skyBottom: '#e2603a',
  sun: '#ffe9a8',
  cloud: '#fff3d6',
  groundFarm: '#8a5a2b',
  groundFarmTop: '#b5773a',
  groundBarn: '#6b4a2f',
  groundKitchen: '#7a4a3d',
  barnWall: '#a34d2d',
  barnWood: '#7c3a20',
  kitchenWall: '#f2e3c6',
  kitchenTile: '#d9c49a',
  turkeyBody: '#8a5230',
  turkeyWing: '#6e3f22',
  tail: ['#a0522d', '#d2691e', '#e8a33c', '#c94f2e'],
  head: '#e8eef7',
  beak: '#f2a93b',
  wattle: '#e5534b',
  leg: '#f2a93b',
  farmerShirt: '#3e6b8e',
  farmerPants: '#4a3626',
  farmerHat: '#e8d9a0',
  farmerSkin: '#e8b98a',
  farmerApron: '#f2ead8',
  knife: '#dfe4ea',
  knifeHandle: '#5a3a22',
  corn: '#f2c94c',
  cornHusk: '#5da24a',
  pie: '#d98a3d',
  pieCrust: '#a8642a',
  feather: '#ffd94d',
  hay: '#e8c25a',
  hayDark: '#c9a13b',
  fence: '#7c4a22',
  pumpkin: '#e07b28',
  pumpkinStem: '#4a7a35',
  crate: '#a8763e',
  pitchfork: '#b9bec7',
  oven: '#3c3f46',
  ovenDoor: '#23252b',
  ovenFire: '#ff9a2a',
  pot: '#4a4d55',
  panel: '#2a1a0c',
  panelEdge: '#e8a33c',
  text: '#fff6e0',
  muted: '#e8cfa0',
  danger: '#ff5a3c',
  good: '#7ed957',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best';
