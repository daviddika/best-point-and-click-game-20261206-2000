// config.js — "The Last Light of Marrow Bay"
// Shared constants for the point-and-click adventure. Pure data, no DOM,
// no network, no side effects. Builders B (render) and C (input) consume
// exactly the exports named here, so do not rename them.

export const WIDTH = 1280;
export const HEIGHT = 720;

// Walkable floor band on every scene (y ~480-660). The player sprite's
// feet sit inside this band; hotspots above it are walls, shelves, windows.
export const FLOOR_TOP = 480;
export const FLOOR_BOTTOM = 660;
export const WALK_MIN_X = 30;
export const WALK_MAX_X = 1250;

// Player movement speed in pixels per second.
export const WALK_SPEED = 140;

// Soft timer: the ship closes from 100 to 0 over 600 seconds of play.
// It is never a hard fail — the game can always still be finished.
export const SHIP_TIME_SECONDS = 600;

// How long a toast message stays on screen (seconds of game time).
export const TOAST_DURATION = 4;

// Interaction reach: how close Wren must stand to a hotspot before the
// input layer lets an interaction through (main.js enforces this).
export const INTERACT_REACH = 220;

// ---------------------------------------------------------------------------
// Items. id -> { name, desc, color }. The display names here are the exact
// contract shared with Builders B and C; do not rename ids or names.
//   oilCan "Oil Can", matches "Matches", logbook "Keeper's Logbook",
//   lantern "Storm Lantern", blanket "Wool Blanket", pipe "Bram's Pipe",
//   spareLens "Spare Lens", crank "Brass Crank", flare "Signal Flare",
//   cloth "Polishing Cloth", cog "Brass Cog".
// ---------------------------------------------------------------------------
export const ITEMS = {
  oilCan: {
    name: "Oil Can",
    desc: "A dented brass oil can, still half full of lamp oil. It smells of kerosene and old storms.",
    color: "#b5892e",
  },
  matches: {
    name: "Matches",
    desc: "A waxed matchbox, kept dry in oilcloth. The heads are fat and blue-tipped. Strike anywhere, the keeper used to say.",
    color: "#c0392b",
  },
  logbook: {
    name: "Keeper's Logbook",
    desc: "The keeper's logbook, bound in salt-stained leather. Years of weather, wrecks, and warnings in a careful hand.",
    color: "#7a5c2e",
  },
  lantern: {
    name: "Storm Lantern",
    desc: "A storm lantern with a thick glass chimney. It has carried keepers through worse nights than this one.",
    color: "#d8a93c",
  },
  blanket: {
    name: "Wool Blanket",
    desc: "A heavy wool blanket, grey as gull feathers, still warm from the cottage hearth. It smells of woodsmoke.",
    color: "#8a7f8d",
  },
  pipe: {
    name: "Bram's Pipe",
    desc: "Bram's old briar pipe, gone cold on the shelf. The bowl is packed and waiting, like its owner.",
    color: "#6b4a2f",
  },
  spareLens: {
    name: "Spare Lens",
    desc: "A spare Fresnel lens, wrapped in sailcloth. Flawless, heavy, and worth more than the whole cottage.",
    color: "#9fd8e8",
  },
  crank: {
    name: "Brass Crank",
    desc: "A brass crank, salvaged from the rowboat. It fits the clockwork winding socket exactly — or so Edda swears.",
    color: "#c9a227",
  },
  flare: {
    name: "Signal Flare",
    desc: "A red signal flare, dry in its tube. One pull, one bright scream of light the ship cannot miss.",
    color: "#e74c3c",
  },
  cloth: {
    name: "Polishing Cloth",
    desc: "A soft chamois polishing cloth, worn thin at the edges. It has shined a thousand lenses before this one.",
    color: "#e8dcc0",
  },
  cog: {
    name: "Brass Cog",
    desc: "A small brass cog, teeth still sharp. One of the clockwork's lost teeth — there are three scattered around the bay.",
    color: "#d4af37",
  },
};

// Ordered list of item ids, for inventory rendering and debugging.
export const ITEM_IDS = [
  "oilCan",
  "matches",
  "logbook",
  "lantern",
  "blanket",
  "pipe",
  "spareLens",
  "crank",
  "flare",
  "cloth",
  "cog",
];

// ---------------------------------------------------------------------------
// Quest stages. questStatus() returns { stage, text } with text taken from
// this array. Stage 6 is the ending.
// ---------------------------------------------------------------------------
export const QUEST_TEXTS = [
  "Find oil and matches in the cottage.",
  "Help Bram — find his pipe — and learn where the spare lens is hidden.",
  "Help Edda on the shore — she needs warmth — and get the brass crank.",
  "Oil the lamp, fit the spare lens, polish it, and light it.",
  "Wind the clockwork with the crank.",
  "Fire the signal flare on the shore to turn the ship.",
  "The light is lit, the ship is turning. Marrow Bay endures.",
];

// Per-stage hint lines for Wren's thoughts (the Hint system reads these
// through dialogue.js; they are kept here so the wording stays in one place).
export const QUEST_HINTS = [
  "Oil and matches. The cottage keeps both close — the oil by the hearth, the matches on the table. Start there.",
  "Bram wants his pipe. He left it on the shelf, plain as day, and he will not say another useful word until he has it.",
  "Edda is freezing on the shore. The wool blanket by the cottage door is the warmest thing I own. Warm her, and she may part with that crank.",
  "The lamp needs four things in order: oil in the reservoir, the spare lens fitted, the lens polished bright, and then a match.",
  "The crank goes into the clockwork socket in the lamp room. Fit it, then wind until the gears catch.",
  "The flare needs a match first — strike it, then fire it high from the shore where the ship can see it over the rocks.",
  "It is done. The beam is out there, the ship is turning, and the bay is still standing.",
];

// Human-readable scene names, keyed by scene id.
export const SCENE_NAMES = {
  cottage: "Keeper's Cottage",
  lampRoom: "Lamp Room",
  shore: "Cliff Path",
};

// Where Wren appears when entering a scene through a given exit.
// Keyed by destination scene, then by the exit hotspot id she came through.
export const ENTRY_POINTS = {
  cottage: {
    stairsDown: { x: 1100, y: 580 },
    doorLamp: { x: 1100, y: 580 },
    default: { x: 640, y: 560 },
  },
  lampRoom: {
    doorLamp: { x: 150, y: 580 },
    pathUp: { x: 1100, y: 580 },
    default: { x: 640, y: 560 },
  },
  shore: {
    doorShore: { x: 150, y: 540 },
    pathUp: { x: 150, y: 540 },
    default: { x: 640, y: 560 },
  },
};

// NPC table: display name, home scene, standing position, talk hotspot rect.
export const NPCS = {
  bram: {
    name: "Bram",
    scene: "cottage",
    x: 300,
    y: 430,
    talkRect: { x: 250, y: 360, w: 110, h: 190 },
    blurb: "Old Bram, the retired keeper. He knows this light the way sailors know the tide.",
  },
  edda: {
    name: "Edda",
    scene: "shore",
    x: 900,
    y: 470,
    talkRect: { x: 850, y: 390, w: 110, h: 190 },
    blurb: "Edda, washed ashore in the storm. Cold, stubborn, and holding a brass crank like a lifeline.",
  },
};

// Player start position.
export const PLAYER_START = { x: 640, y: 560 };

// Ship pacing: shipDistance falls from 100 to 0 across SHIP_TIME_SECONDS.
// These bands drive the storm-window / shore flavour text.
export const SHIP_BANDS = [
  { above: 75, label: "far out", text: "The ship is still far out, a prick of light beyond the headland." },
  { above: 50, label: "closing", text: "The ship is closing. Its running lights pitch with every wave." },
  { above: 25, label: "near the rocks", text: "The ship is near the rocks now. You can hear its engines over the wind." },
  { above: 0, label: "almost on the rocks", text: "The ship is almost on the rocks. There is no more time to waste — only time to act." },
];

// The full flag table with defaults, so createWorld() and any reset logic
// always start from the same known state.
export const FLAG_DEFAULTS = {
  pipeGiven: false,
  lensRevealed: false,
  lensTaken: false,
  eddaBlanketGiven: false,
  crankTaken: false,
  lampOiled: false,
  lensFitted: false,
  lensPolished: false,
  lampLit: false,
  crankFitted: false,
  clockWound: false,
  flareFired: false,
  flareLit: false,
  shipTurned: false,
  bramMet: false,
  eddaMet: false,
  logbookRead: false,
  lanternTaken: false,
  lanternLit: false,
  lanternFilled: false,
  askedStorm: false,
  askedShip: false,
  askedLens: false,
  askedEddaStory: false,
  askedRocks: false,
  askedCrank: false,
};

// Convenience bundle: everything in one object for builders that want it.
export const GAME = {
  WIDTH,
  HEIGHT,
  FLOOR_TOP,
  FLOOR_BOTTOM,
  WALK_MIN_X,
  WALK_MAX_X,
  WALK_SPEED,
  SHIP_TIME_SECONDS,
  TOAST_DURATION,
  INTERACT_REACH,
  ITEMS,
  ITEM_IDS,
  QUEST_TEXTS,
  QUEST_HINTS,
  SCENE_NAMES,
  ENTRY_POINTS,
  NPCS,
  PLAYER_START,
  SHIP_BANDS,
  FLAG_DEFAULTS,
};

export default GAME;
