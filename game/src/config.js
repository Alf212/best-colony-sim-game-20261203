// Hollowbrook — every tuning number, colour and building definition in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size. Nothing in this file changes at run time.
export const FIELD = { width: 1280, height: 720 };
export const TILE = 40;
export const MAP_COLS = 22;
export const MAP_ROWS = 16;
export const MAP_X = 0;
export const MAP_Y = 48;
export const PANEL_X = 880;
export const STEP = 1 / 60;
/** Fixed steps in one game day (30 seconds of play at 1x speed). */
export const DAY_STEPS = 1800;
/** Days in each season: a 28-day year, so Summer covers days 8 to 14. */
export const SEASON_DAYS = 7;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
/** Farm yield multiplier per season: winter farming is hard, summer is generous. */
export const SEASON_FARM = [1.0, 1.25, 0.8, 0.25];
/** The settlement's goal: reach this many colonists with this much food stored. */
export const GOAL_POP = 12;
export const GOAL_FOOD = 120;
/** The last day: the story ends at dawn of day 31 if the goal is unmet. */
export const LAST_DAY = 30;
/** Fixed seed: the same seed always grows the same valley, so a replay is identical. */
export const SEED = 20261203;
export const START_RESOURCES = { wood: 40, food: 30, stone: 20, power: 0, tools: 0 };
export const BASE_CAP = 200;
export const START_POP_CAP = 6;
/** A wanderer joins at dawn when there is room and food to share. */
export const JOIN_EVERY_DAYS = 3;
export const JOIN_FOOD_MIN = 15;
export const FOOD_PER_COLONIST_PER_DAY = 1;
export const HUNGER_PER_MISSED_MEAL = 30;
export const HUNGER_LEAVE_AT = 100;
/** Colonist walking speed, tiles per second (multiplied by energy and tools). */
export const WALK_SPEED = 2.4;
/** How much faster a colonist works while carrying a tool. */
export const TOOL_SPEED = 1.5;
/** Energy below this makes a colonist work and walk slower. */
export const TIRED_BELOW = 25;
/** Colonist names for the first arrivals and later wanderers, in joining order. */
export const NAMES = [
  'Mira', 'Bram', 'Sella', 'Odo', 'Wren', 'Tamsin',
  'Pip', 'Fen', 'Lark', 'Ash', 'Nia', 'Corin',
  'Juni', 'Rook', 'Sable', 'Tove',
];
export const TUNIC_COLORS = [
  '#c96f4a', '#4a7fc9', '#58a05c', '#a05c8a', '#c9a44a', '#5cb8a0',
  '#8a6fd0', '#d06f6f', '#6f9fd0', '#b08a4a', '#7fae4a', '#c95f8a',
  '#4aa88a', '#9a7a5a', '#7a8ac9', '#b45a4a',
];
/** Jobs a colonist can hold. */
export const JOB = {
  IDLE: 'idle',
  WOODCUTTER: 'woodcutter',
  FARMER: 'farmer',
  MINER: 'miner',
  BUILDER: 'builder',
  SMITH: 'smith',
};
/** Building definitions: cost, worker slots, footprint and what it does. */
export const BUILDINGS = {
  timber: {
    key: 'timber', name: 'Timber Camp', short: 'Timber',
    cost: { wood: 20, stone: 0, power: 0 },
    workers: 2, buildSteps: 600,
    blurb: 'Woodcutters fell nearby trees and haul logs home.',
    needs: 'Needs a forest close by.',
  },
  farm: {
    key: 'farm', name: 'Grain Farm', short: 'Farm',
    cost: { wood: 15, stone: 0, power: 0 },
    workers: 2, buildSteps: 600,
    blurb: 'Farmers sow and reap grain; harvest comes at dusk.',
    needs: 'Yields with the season: rich in Summer, poor in Winter.',
  },
  quarry: {
    key: 'quarry', name: 'Stone Quarry', short: 'Quarry',
    cost: { wood: 25, stone: 10, power: 0 },
    workers: 2, buildSteps: 720,
    blurb: 'Miners break boulders and carry stone back.',
    needs: 'Needs a boulder close by.',
  },
  windmill: {
    key: 'windmill', name: 'Windmill', short: 'Mill',
    cost: { wood: 25, stone: 15, power: 0 },
    workers: 0, buildSteps: 900,
    blurb: 'Its sails turn the valley wind into power.',
    needs: 'Power feeds the workshop; no worker needed.',
  },
  cottage: {
    key: 'cottage', name: 'Cottage', short: 'Cottage',
    cost: { wood: 20, stone: 10, power: 0 },
    workers: 0, buildSteps: 720,
    blurb: 'A warm home for four colonists; they sleep here at night.',
    needs: 'Raises the population cap by 4.',
  },
  workshop: {
    key: 'workshop', name: 'Workshop', short: 'Shop',
    cost: { wood: 20, stone: 15, power: 0 },
    workers: 1, buildSteps: 840,
    blurb: 'A smith turns 5 wood, 2 stone and 1 power into a tool.',
    needs: 'Tools make every worker half again as fast.',
  },
  storehouse: {
    key: 'storehouse', name: 'Storehouse', short: 'Store',
    cost: { wood: 15, stone: 0, power: 0 },
    workers: 0, buildSteps: 600,
    blurb: 'Dry shelves for the winter: +150 storage, every resource.',
    needs: 'Raises every storage cap by 150.',
  },
};
export const BUILD_ORDER = ['timber', 'farm', 'quarry', 'windmill', 'cottage', 'workshop', 'storehouse'];
export const COTTAGE_POP = 4;
export const STOREHOUSE_BONUS = 150;
export const WORKER_SLOTS = { timber: 2, farm: 2, quarry: 2, workshop: 1 };
/** Work cycle numbers: seconds of chopping, mining and smithing per haul. */
export const WORK = {
  chopSeconds: 2.5, chopYield: 5,
  mineSeconds: 5, mineYield: 3,
  smithSeconds: 6, smithWood: 5, smithStone: 2, smithPower: 1,
  farmYield: 6,
};
export const PALETTE = {
  backdrop: '#20261f',
  grassA: '#67984f',
  grassB: '#5d8f47',
  meadow: '#79ac5e',
  dirt: '#8a6f4d',
  forestFloor: '#4a7a3e',
  water: '#4a7fb8',
  waterDeep: '#3a6a9e',
  rock: '#8d8d94',
  path: '#a08a62',
  panel: '#2b332a',
  panelEdge: '#4a5a48',
  panelLight: '#36443a',
  text: '#f2ead8',
  muted: '#b8c4a8',
  gold: '#e8c85a',
  red: '#d95f4b',
  green: '#7fce6a',
  blue: '#6fb3e8',
  night: '#0e1a33',
  title: '#f2ead8',
  button: '#3d4f3a',
  buttonHot: '#5a7a4a',
};
export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
