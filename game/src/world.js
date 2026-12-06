// world.js — "The Last Light of Marrow Bay"
// Pure game logic: scenes, hotspots, inventory, puzzles, quests, dialogue
// state, and the soft ship timer. No DOM, no network, no fetch, no eval.
// Deterministic: elapsed advances only through update(); randomness only
// through the seeded RNG stored on the world.
//
// Builders B (render) and C (input) read hotspot rects from SCENES and
// call the exported functions exactly as named here. Do not rename exports.

import {
  WIDTH,
  HEIGHT,
  WALK_SPEED,
  SHIP_TIME_SECONDS,
  TOAST_DURATION,
  ITEMS,
  QUEST_TEXTS,
  SCENE_NAMES,
  FLAG_DEFAULTS,
  ENTRY_POINTS,
  FLOOR_TOP,
  FLOOR_BOTTOM,
  WALK_MIN_X,
  WALK_MAX_X,
} from "./config.js";
import { getDialogue, wrenThought } from "./dialogue.js";
import { createRng, hashSeed, rngPick } from "./random.js";

// ---------------------------------------------------------------------------
// SCENES
// Hotspot shape: { id, x, y, w, h, kind, label, ... }
//   kind: "take" | "talk" | "look" | "use" | "exit"
//   take hotspots carry itemId; exit hotspots carry `to` (scene id);
//   talk hotspots carry npc; use hotspots are puzzle fixtures.
//   `requiresFlag` hides a hotspot from hotspotAt() until the flag is set
//   (the spare lens is hidden until Bram reveals it).
// Coordinates are 1280x720 canvas space; walkable floor is y ~480-660.
// ---------------------------------------------------------------------------
export const SCENES = {
  cottage: {
    id: "cottage",
    name: "Keeper's Cottage",
    blurb:
      "Warmth, woodsmoke, and forty years of keeper's habit. Oil, matches, a logbook, and an old man in a chair.",
    npcs: [{ id: "bram", x: 300, y: 430 }],
    hotspots: [
      { id: "oilCan", x: 180, y: 520, w: 90, h: 70, kind: "take", itemId: "oilCan", label: "Oil Can" },
      { id: "matches", x: 430, y: 500, w: 70, h: 50, kind: "take", itemId: "matches", label: "Matches" },
      { id: "logbook", x: 700, y: 470, w: 90, h: 60, kind: "take", itemId: "logbook", label: "Keeper's Logbook" },
      { id: "lantern", x: 950, y: 500, w: 80, h: 90, kind: "take", itemId: "lantern", label: "Storm Lantern" },
      { id: "blanket", x: 1080, y: 540, w: 110, h: 60, kind: "take", itemId: "blanket", label: "Wool Blanket" },
      { id: "pipe", x: 560, y: 430, w: 60, h: 40, kind: "take", itemId: "pipe", label: "Bram's Pipe" },
      { id: "spareLens", x: 760, y: 530, w: 70, h: 40, kind: "take", itemId: "spareLens", label: "Spare Lens", requiresFlag: "lensRevealed" },
      { id: "npc-bram", x: 250, y: 360, w: 110, h: 190, kind: "talk", npc: "bram", label: "Talk to Bram" },
      { id: "fireplace", x: 150, y: 320, w: 180, h: 150, kind: "look", label: "Fireplace" },
      { id: "portrait", x: 900, y: 280, w: 120, h: 140, kind: "look", label: "Portrait of the old keeper" },
      { id: "shelf", x: 500, y: 360, w: 180, h: 100, kind: "look", label: "Shelf above the logbook" },
      { id: "cottageWindow", x: 60, y: 220, w: 140, h: 120, kind: "look", label: "Cottage window" },
      { id: "doorLamp", x: 1180, y: 300, w: 80, h: 220, kind: "exit", to: "lampRoom", label: "Door to the Lamp Room" },
    ],
  },
  lampRoom: {
    id: "lampRoom",
    name: "Lamp Room",
    blurb:
      "The great lamp stands dark in its brass cradle, the lens assembly empty, the clockwork still. The storm beats on the glass.",
    hotspots: [
      { id: "lensAssembly", x: 560, y: 180, w: 160, h: 140, kind: "use", label: "Lens Assembly" },
      { id: "greatLamp", x: 560, y: 320, w: 160, h: 160, kind: "use", label: "Great Lamp" },
      { id: "clockwork", x: 900, y: 420, w: 140, h: 140, kind: "use", label: "Clockwork" },
      { id: "stormWindow", x: 180, y: 180, w: 220, h: 180, kind: "use", label: "Storm Window" },
      { id: "cog1", x: 1050, y: 600, w: 40, h: 40, kind: "take", itemId: "cog", cogId: "cog1", label: "Brass Cog" },
      { id: "plaque", x: 740, y: 240, w: 120, h: 60, kind: "look", label: "Brass plaque" },
      { id: "stairsDown", x: 80, y: 560, w: 120, h: 120, kind: "exit", to: "cottage", label: "Stairs down to the Cottage" },
      { id: "doorShore", x: 1180, y: 400, w: 80, h: 200, kind: "exit", to: "shore", label: "Door to the Cliff Path" },
    ],
  },
  shore: {
    id: "shore",
    name: "Cliff Path",
    blurb:
      "Wind, spray, and black rocks below. A rowboat, a shivering stranger, a flare, and the ship's lights out on the water.",
    npcs: [{ id: "edda", x: 900, y: 470 }],
    hotspots: [
      { id: "rowboat", x: 200, y: 520, w: 220, h: 110, kind: "look", label: "Rowboat" },
      { id: "flare", x: 420, y: 560, w: 60, h: 60, kind: "take", itemId: "flare", label: "Signal Flare" },
      { id: "tidePool", x: 640, y: 600, w: 140, h: 60, kind: "look", label: "Tide pool" },
      { id: "cog2", x: 150, y: 620, w: 40, h: 40, kind: "take", itemId: "cog", cogId: "cog2", label: "Brass Cog" },
      { id: "cog3", x: 1150, y: 300, w: 40, h: 40, kind: "take", itemId: "cog", cogId: "cog3", label: "Brass Cog" },
      { id: "cloth", x: 760, y: 540, w: 70, h: 50, kind: "take", itemId: "cloth", label: "Polishing Cloth" },
      { id: "signalPoint", x: 600, y: 380, w: 140, h: 140, kind: "use", label: "Signal Point" },
      { id: "ship", x: 480, y: 170, w: 320, h: 110, kind: "look", label: "The ship" },
      { id: "rocks", x: 1000, y: 580, w: 180, h: 80, kind: "look", label: "The rocks" },
      { id: "npc-edda", x: 850, y: 390, w: 110, h: 190, kind: "talk", npc: "edda", label: "Talk to Edda" },
      { id: "pathUp", x: 80, y: 400, w: 110, h: 220, kind: "exit", to: "lampRoom", label: "Path up to the Lamp Room" },
    ],
  },
};

// Entry text shown when Wren walks into a scene (first line of the room).
export const SCENE_ENTER_TEXT = {
  cottage:
    "The cottage is warm and close after the storm outside. Bram sits by the fire, and the shelves hold everything a keeper needs.",
  lampRoom:
    "The lamp room smells of cold brass and old oil. The great lamp stands dark, waiting.",
  shore:
    "The wind hits like a wall. Below the cliff, the rocks grin in the black water — and a ship's lights pitch out on the waves.",
};

// ---------------------------------------------------------------------------
// BAY_NOTES — short in-world notes kept in the back of the logbook: the
// tide table for the week, the gull count, and the list of wrecks the bay
// remembers. LOOK_TEXT quotes these in the tide-pool and rowboat responses
// (via the existing pickLine pattern), so the notes are read in the game,
// not just stored in it.
// ---------------------------------------------------------------------------
export const BAY_NOTES = {
  tideTable:
    "Tide table for the week — high water at midnight on the 1st of Stormtide, then an hour later each day, and low water six hours after high. The tide comes in fast here, and the rocks do not care how brave you are.",
  tideTableFull: [
    "1st of Stormtide — high water midnight, low water just after dawn. The tide comes in fast, and the lower steps of the cliff path go under.",
    "2nd of Stormtide — high water an hour past midnight, low water mid-morning. Good wading at the tide pools, if the wind drops.",
    "3rd of Stormtide — high water two hours past midnight. The outer teeth are covered by then, and the gap looks like open water.",
    "4th of Stormtide — high water three hours past midnight. The inner shelf is covered, and a ship that strays onto it will ground herself gently.",
    "5th of Stormtide — high water four hours past midnight. The fishermen say the fifth day's tide is the one to watch, because it runs the strongest.",
    "6th of Stormtide — high water five hours past midnight. The gulls leave the cliff at high water and come back at low, complaining all the way.",
    "7th of Stormtide — high water six hours past midnight, and the storm, Bram hopes, broken by then, with the gulls back and the sea calm.",
  ],
  gullCount:
    "Gull count, taken every year on the same day: forty-one gulls on the cliff this year, three fewer than last year and eleven fewer than the year before. The old fishermen say the count tells you what kind of winter is coming, but Bram has counted gulls for forty years and learned it tells you only how many gulls there are.",
  gullCountLog: [
    "Year of the grey gulls — forty-one gulls on the cliff. Three fewer than last year. The old fishermen shake their heads, and Bram counts again, and gets forty-one again.",
    "Year before — forty-four gulls. The fishermen said it meant a hard winter, and the winter was hard, and Bram wrote: the gulls did not cause the winter, and the winter did not cause the gulls.",
    "Two years before — fifty-two gulls, the most Bram ever counted. The cliff was white with them, and the fishermen said it meant a mild winter, and the winter was mild, and Bram wrote: count them anyway.",
    "The year of the white currants — thirty-eight gulls, the fewest ever. Bram counted twice, and then a third time, and wrote: forty-one would be better, but thirty-eight is what there is.",
  ],
  wreckList:
    "Wrecks the bay remembers: the timber carrier of '98, turned at the last minute and saved; the coal barge, turned by the beam and saved; the fishing boat out of the north, engine dead, guided in by the beam; and the three boats the Widowmaker took in one winter, whose widows still leave flowers on the cliff.",
  wrecks: [
    {
      name: "The Widowmaker's three",
      detail:
        "Three fishing boats, taken by the last tooth in a single winter. The widows still leave flowers on the cliff above it, and the fishermen still say its name quietly, the way you say the name of a dog that bites.",
    },
    {
      name: "The timber carrier of '98",
      detail:
        "A timber carrier, deep laden, that came in on the fifth night of the storm of '98 and turned so late her wake crossed the outer teeth. Saved by the beam, wound by hand, all night, by an old man with a crank and a prayer.",
    },
    {
      name: "The coal barge",
      detail:
        "A coal barge, low in the water, her captain too proud to turn back and too tired to turn right. The beam swept across her bridge and she turned, slow as a millstone, and made harbour.",
    },
    {
      name: "The fishing boat out of the north",
      detail:
        "A fishing boat with her engine dead, her crew bailing with buckets and shouting at the dark. The beam found her, and she followed it in like a child following a candle down a hall.",
    },
    {
      name: "The unnamed boat with no name on it",
      detail:
        "A boat with no name on it, that came with the wreckers one spring and never came back. Bram watched it from the window until it was out of sight, and he was glad to see it go, and he wrote it down so the next keeper would know its shape.",
    },
    {
      name: "Edda's rowboat",
      detail:
        "A rowboat, stove in on one side and full of seawater, that carried Edda through the storm and then gave up, like a horse that runs its last mile. It is not a wreck, Bram says. It is a boat that finished its work.",
    },
    {
      name: "The glassware lighter",
      detail:
        "A lighter full of glassware from the northern kilns, that struck the inner shelf on a falling tide and spilled its cargo across the rocks. The fishermen still find pieces of it in the tide pools, smooth as sea-glass, years later.",
    },
    {
      name: "The first keeper's boat",
      detail:
        "The first keeper's boat, lost before the light was even raised, on a night with no beam and no flare and no one to watch. The plaque on the tower says KEEP THE LIGHT, AND THE LIGHT KEEPS YOU, and Bram says the plaque was written for that boat, and for every boat after it.",
    },
  ],
  weatherNotes:
    "Weather notes, kept in the margin: the wind comes straight off the grey water, no land to slow it. The rain comes sideways in a storm, and straight down when the storm breaks. The gulls come back when the storm breaks, and so will you.",
  ledger:
    "The bay's ledger, kept in Bram's hand: forty-one gulls, high tide at midnight, one ship coming in, one lamp dark, one lens cracked, one clockwork still, one crank lost, one spare lens hidden, one blanket by the door, one flare on the shore path, one keeper of nineteen, and one night to save them all.",
};

// ---------------------------------------------------------------------------
// Look text: what Wren sees (and thinks) when she examines a look hotspot.
// Arrays are picked from with the seeded RNG so flavour varies between
// playthroughs without ever breaking determinism for a fixed seed.
// ---------------------------------------------------------------------------
export const LOOK_TEXT = {
  fireplace: [
    "The fire is banked low, mostly embers now. It throws just enough heat to keep the cottage from feeling like the cliff outside.",
    "Peat and driftwood. Bram keeps the fire the way he kept the light — low, steady, and never quite out.",
    "The embers glow like a small, stubborn lighthouse of their own. If I had a match to spare, I could build this up — but the lamp needs the matches more.",
    "The fire is banked low because Bram banks it low every night, the way he kept the light — low, steady, and never quite out. Forty years of fires, and this one is the one that has to keep burning till dawn.",
    "If the lamp is lit, the fire will seem smaller somehow — a little hearth fire next to a great light. If the lamp stays dark, this fire will be the only light on the whole cliff, and it will not be enough.",
  ],
  portrait: [
    "A portrait of the old keeper — Bram, forty years younger, standing proud beside a newly painted lamp. He looks like he never doubted anything.",
    "The old keeper's portrait: oil paint, brass frame, and a man who clearly believed a lighthouse could hold back the whole sea.",
    "Bram in his prime, hand on the lamp room door like a captain on his bridge. I wonder if he ever imagined an apprentice would be the one to save his light.",
    "The portrait was painted the year the light was raised, and the painter caught something in Bram's face that I recognise now: the look of a man who has just understood the whole of the job, and decided to do it anyway.",
    "Tomas painted it, or so Bram says — the keeper before him, who could paint as well as he could keep a light. The brass frame is polished, the oil paint is faded at the edges, and the man in it is nineteen years younger than the man in the chair.",
  ],
  shelf: [
    "The shelf above the logbook: a pipe, a tin of tobacco, and a century of dust. Bram's pipe lives here, when it isn't in Bram's hand.",
    "A shelf of keeper's clutter — pipe, tobacco tin, a broken compass, a coil of twine. Everything has a place, and Bram knows every place.",
    "The shelf is where Bram keeps the things he reaches for without looking. His pipe, his tobacco, and — if he's telling the truth — a secret underneath.",
    "The shelf is above the logbook for a reason: Bram reads the logbook, and then he reaches up for his pipe, and then he thinks, and the thinking is the whole of the job. The pipe, the book, and the thinking, in that order.",
    "Under the shelf, the floorboard third from the wall looks no different from any other floorboard, and that is the point of it. If you could see the secret, so could the wreckers.",
  ],
  cottageWindow: [
    "Rain hammers the cottage window. Through the glass, the lighthouse tower is a black finger against a blacker sky — and no light at its tip.",
    "The window rattles in its frame with every gust. Outside, the storm is doing its best to get in. It will have to wait.",
    "Through the window: rain, dark, and the tower. The lamp up there is my whole job tonight, and it is dark.",
    "The window rattles, and through the glass I can see the tower with no light at its tip, and beyond it the sea, and beyond that the ship's lights, pitching with every wave. The whole night, framed in one window.",
    "When the lamp is lit, this window will glow gold from the tower, and the rain on the glass will catch the light, and the cottage will know the lamp is burning without anyone having to say so.",
  ],
  plaque: [
    "A brass plaque, green at the edges: MARROW BAY LIGHT — ERECTED 1887 — KEEP THE LIGHT, AND THE LIGHT KEEPS YOU.",
    "The plaque reads: MARROW BAY LIGHT, 1887. Someone has polished the words KEEP THE LIGHT until they shine brighter than the rest.",
    "KEEP THE LIGHT, AND THE LIGHT KEEPS YOU. The plaque has outlasted three keepers. Tonight it is my turn to keep the bargain.",
    "The plaque was put up the year the light was raised, and the words on it have been polished by three keepers' hands until they shine brighter than the rest. Someone has touched those words every day, for forty years, on the way past.",
    "If the lamp is lit tonight, the plaque will have outlasted a fourth keeper's worst night. If it stays dark, the plaque will still be there in the morning, and the words will still be true, and they will hurt to read.",
  ],
  rowboat: [
    "A rowboat, stove in on one side and full of seawater. Edda's boat — or what's left of it. The storm didn't so much wreck it as unfold it.",
    "The rowboat sits where the sea left it, half full of rain and weed. There's something brass wedged under the thwart — Edda found it first, whatever it is.",
    "Edda's rowboat: paint peeling, one oar gone, the other snapped clean. It carried her through the storm and then gave up, like a horse that runs its last mile.",
    "The rowboat is not a wreck, Bram would say. It is a boat that finished its work. It carried Edda through the storm and put her on this shore, and then it gave up, and that is a better ending than most boats get.",
    "Wedged under the thwart, where Edda found it, there is a hollow the exact shape of a brass crank — and the crank is gone now, because Edda gave it to me, and I am going to put it where it belongs.",
  ],
  tidePool: [
    "A tide pool, black and still between the rocks. A crab the size of my thumb is defending it like a fortress.",
    "The tide pool mirrors the storm clouds. A limpet clings to the rock like it's holding on for both of us.",
    "Salt water, weed, and one very determined crab. The pool is the only quiet thing on this whole cliff.",
    "The tide pool mirrors the storm clouds, and the little crab in it is holding on to its rock like it is holding on for both of us. " + BAY_NOTES.tideTable,
    "A starfish, an orange one, clings to the side of the pool, and a shell the colour of old paper sits beside it. " + BAY_NOTES.gullCount,
  ],
  ship: [
    "The ship's running lights pitch with every wave — red, green, white — heading straight for the gap between the headland and the rocks.",
    "Out there, past the rain: a coastal trader, three masts, deep laden, and a captain who can't see what's in front of him because my lamp is dark.",
    "The ship is closer than it was. If I squint I can almost see her bow cutting the swell. She doesn't know the rocks are there. I have to tell her — with light.",
    "Her running lights pitch with every wave — red, green, white — and her captain is holding his course, trusting his charts, waiting for a light that has not come. If the beam sweeps across his bridge, he will turn. He has turned forty times before.",
    "When the flare is fired, the ship will see it over the rocks, and her lights will swing away from the gap that isn't a gap, and the whole harbour will let out a breath it has been holding all night.",
  ],
  rocks: [
    "Black rocks, black water, white foam. They've eaten more ships than Greyhook harbour has ever launched, and they look hungry tonight.",
    "The rocks grin up out of the surf like broken teeth. At high tide they're covered; at low tide they wait. Tonight, with this sea running, they're waiting.",
    "Every keeper learns the rocks by heart: the outer teeth, the inner shelf, the gap that isn't a gap. The ship is heading for the gap that isn't a gap.",
    "The last tooth, the fishermen call the Widowmaker, because it took three boats in one winter, and the widows still leave flowers on the cliff above it. It is low, and black, and it looks like nothing from the sea — just a shadow in the foam.",
    "At high tide the rocks are covered, and at low tide they grin, and tonight, with this sea running, they are hungry. But the beam will mark them, black against the gold, and the flare will mark the way around them.",
  ],
  stormWindow: [
    "Through the storm window, the sea is a grey wall with white edges. The ship's lights are out there somewhere, getting closer.",
    "Rain lashes the storm glass. The window looks straight out over the rocks — the last thing a captain should see before he turns is this light, burning.",
    "The storm window frames the whole bay: headland, rocks, and the ship's lights beyond. When the beam sweeps, this is where it starts.",
    "Through the storm glass, the sea is a grey wall with white edges, and the rain lashes the panes, and the ship's lights are out there somewhere, getting closer, and waiting for a beam that is not there yet.",
    "When the lamp is lit, this window will glow gold from inside, and the tower will shine like a star, and the ship will see it from ten miles out, and the captain will know the light is manned.",
  ],
  signalPoint: [
    "The top of the path — the highest ground on the cliff. From here a flare would be seen for miles, high over the rocks.",
    "This is the signal point: bare rock, a clear sky above it, and nothing between here and the ship but rain. A flare fired here would be the brightest thing in her whole sky.",
    "Edda was right — fire from up here, not down by the water. Height is everything. The rocks eat light down low.",
    "The signal point is bare rock, a clear sky above it, and nothing between here and the ship but rain. A flare fired here would be the brightest thing in her whole sky, and the captain would see it for miles.",
    "When the flare is lit, this is where it has to be fired — high, red, and steady, held up till it burns out, so the ship sees it over the rocks and turns for the harbour mouth.",
  ],
  oilCan: [
    "The oil can, dented brass, half full, smelling of kerosene. It lives by the hearth, where Bram can see it, and the lamp's reservoir will drink it gladly.",
    "Lamp oil, and nothing else — it burns clean and steady, and a guttering flame in a lens assembly is a fire waiting for a reason. This can is the beginning of everything tonight.",
    "The can is heavy, and the oil inside sloshes when I lift it. Fill the reservoir to the brim, Bram says, every time, even on the calm nights, especially on the calm nights.",
    "If the lamp is already oiled, the can is lighter — or gone, poured into the reservoir where it belongs. A thirsty lamp is a dark lamp, and a dark lamp is a wreck waiting for a name.",
    "Sixty barrels of lamp oil are aboard the Meridian Star, bound for the harbour chandlers. This one can, by the hearth, is the only oil that matters tonight.",
  ],
  matches: [
    "The matches, waxed, dry, and fat-headed, kept in oilcloth on the cottage table. One of these is going to wake the great lamp.",
    "A match that has been in the damp is a match that will not strike, and a match that will not strike is a wish, not a tool. These are kept dry, and they will strike, even in this damp.",
    "Strike it steady, Bram says, hold it to the wick, and do not flinch when she catches. She has been waiting all night to burn.",
    "The box is nearly full — enough for the lamp, and for the flare, and for a few mistakes, if I am careful. Matches are for the lamp when it is ready, and for the flare. Nothing else tonight.",
    "If the lamp is lit, the matches have done their work, and the box is lighter by one. One match, struck steady, and a whole night of light behind it.",
  ],
  logbook: [
    "The Keeper's Logbook, Bram's hand, page after page — storms, ships, gulls, tides, and the creed, written twice, because some things are worth writing twice.",
    "The logbook says the spare lens is hidden where no thief would look, and the clockwork only turns if it is wound with its own crank. The lens hint and the clockwork hint, written in the same careful hand.",
    "The longest entry is the storm of '98, seven nights of wind, and the shortest is the day the lamp went out at noon, in flat calm, with no excuse. The logbook does not judge. It only remembers.",
    "The last page was written tonight, for the next keeper. It says: everything she needs is here, and everything she needs to know is in this book. If you are reading this, girl, then you are the keeper now.",
    "If I have read the logbook, the words are already in my head: oil, lens, polish, match. Wind the clock. Fire the flare. Keep the light, and the light keeps you.",
  ],
  lantern: [
    "The storm lantern, thick glass, steady flame — it will keep a light on the stairs when the wind tries to kill it.",
    "The lantern's reservoir is small, and it drinks lamp oil, and it burns for hours, long enough for a whole storm of stair-climbing. Fill it, light it, and carry it close.",
    "Forty-one steps up to the lamp room, and the wind gets in through the tower door, and it loves to kill a flame. The lantern is the only light that will not go out on those stairs.",
    "If the lantern is lit, it burns behind its thick glass, a small, stubborn flame that the wind cannot kill. Light for the stairs, and light for the way back down.",
    "Bram's lantern, or the cottage's lantern, or mine now — it does not matter whose it was. It matters that it is lit, and that it is in my hand, on the stairs, in the storm.",
  ],
  blanket: [
    "The wool blanket, heavy, grey, and still warm from the hearth. Someone on the shore needs this more than the chair does.",
    "A blanket is worth more than a boat, on the night you need it. Warmth is the first thing a person in the water needs, before talk, before the boat, before all of it.",
    "The blanket smells of woodsmoke, and it is the warmest thing in the cottage, after the fire. Edda is freezing on the shore, and this blanket is for her.",
    "If the blanket is gone, it is around Edda's shoulders, and she has stopped shivering, and she can feel her fingers again, and that is a miracle, actually.",
    "When Edda is warm and dry and safe and home, she will wash the blanket, and fold it, and bring it back to this cottage, and put it by the door, where it belongs, for the next sailor who washes up on these rocks.",
  ],
  pipe: [
    "Bram's pipe, cold briar, packed bowl, waiting. It lives on the shelf above the logbook, where it always lives, when it is not in Bram's hand.",
    "The pipe is the price of the secret. Bram will not talk properly until it is in his hand, and then he will tell me where the spare lens is hiding, and I will want to hear it.",
    "Tomas smoked a pipe like this one, Bram says. Same briar, same tobacco, same cloud of contentment. A keeper thinks clear or a keeper thinks not at all — and Bram thinks clearest with a pipe in his hand.",
    "If the pipe is already given, Bram is puffing away happily, and the secret is told, and the lens is found, and the pipe has done its work. A pipe first, then the lens, then the lamp, then the sea.",
    "The tobacco tin beside it is nearly empty, and the broken compass beside that has not pointed north in years, and the coil of twine is for mending whatever the storm breaks. Everything has a place, and Bram knows every place.",
  ],
  spareLens: [
    "The spare lens, wrapped in sailcloth under the loose floorboard, third from the wall. Flawless, heavy, and worth more than the whole cottage.",
    "The lens is hidden where no thief and no storm could find it, behind the logbook shelf, because the wreckers came through the bay one spring, asking after the light and the lens and the clockwork.",
    "A cracked lens scatters the beam, and a scattered beam saves no one. This spare is the lens that will throw the beam tonight, if I fit it gentle, square, and certain.",
    "If the lens is already fitted, it gleams in its cradle, polished bright enough to see my own worry in it. Fit, polished, and ready for the lamp to burn behind it.",
    "Carry it like it is made of dawn, Bram says. It is the only spare in the bay, and if I drop it, we will be lighting candles and praying.",
  ],
  doorLamp: [
    "The door to the lamp room, heavy wood, brass handle, with the wind trying to get in under it. Beyond it, the stairs, forty-one steps up, and the great lamp at the top.",
    "The door is where the cottage ends and the tower begins. On one side, warmth and woodsmoke and Bram. On the other, cold brass, old oil, and a lamp that is dark.",
    "The wind loves to slam this door, Bram says, and the last gale slammed it hard enough to crack the great lens. I will hold it when I go through, and I will shut it gentle behind me.",
    "If the lamp is lit, the light from the lamp room spills down the stairs and under this door, gold and warm, and the cottage knows the lamp is burning without anyone having to say so.",
    "One foot, then the other, then the door. The lamp is dark and the sea is sore. The verse was written for this door, I think, and for the stairs behind it.",
  ],
  lensAssembly: [
    "The lens assembly stands empty, its brass cradle open like a hungry mouth. The great lens is cracked — I need the spare lens, fitted here, before anything else will matter.",
    "The cradle is brass, and it is shaped like an egg cup for a lens the size of a cartwheel. The spare lens sits in it like an egg in a nest — gentle, square, and certain.",
    "If the lens is fitted but not polished, it sits in the assembly, dull with salt and storage, and it needs the polishing cloth before it can throw a beam worth having.",
    "If the lens is fitted and polished, it gleams in its cradle, bright enough to see my own worry in it, and the Fresnel rings catch the light, and the whole assembly looks like it is holding a piece of the dawn.",
    "The assembly turns with the clockwork, slow and steady, so the beam sweeps the sea. Without the winding, the beam would sit still and stare at one patch of water like a drunk.",
  ],
  greatLamp: [
    "The great lamp stands dark in its brass cradle, the lens assembly empty, the clockwork still. The storm beats on the glass, and the lamp waits.",
    "The lamp is dark because the reservoir is dry, and the lens is cracked, and the wick is waiting. Oil first, then the lens, then polish, then a match — in that order, and no skipping.",
    "If the lamp is oiled, the reservoir glistens at the brim, and the lamp has drunk her fill, and she is ready for the rest. A thirsty lamp is a dark lamp, and this lamp is thirsty no longer.",
    "If the lamp is lit, it burns — a steady, golden heart behind the polished lens, throwing the beam out across the storm like a sunrise that answers to me. The great lamp is lit. It is really lit.",
    "If the lamp is lit and the clockwork is wound, the beam sweeps the sea, out and back, out and back, like a slow heartbeat, and the ship can see it from ten miles out, and the captain knows the light is manned.",
  ],
  clockwork: [
    "The clockwork sits still and silent, its winding socket empty. It needs its crank — a brass crank, fitted here — before it will turn the lens at all.",
    "Anselm Voss built this clockwork to turn a lens the size of a cartwheel with nothing but weights and teeth and patience. He talked to the gears the way some men talk to horses — low and steady, like they might spook.",
    "If the crank is fitted but the clock is not wound, the crank waits in its socket, and the gears wait, and the beam waits. Use the clockwork again and put your back into it — she will resist, and then she will give.",
    "If the clockwork is wound, it turns steadily, ticking like a slow heartbeat, and the beam sweeps the bay, out and back, out and back, exactly as a lighthouse should.",
    "The gears have lost three teeth around the bay, brass cogs scattered where the storm threw them. Bram will want the set when the storm breaks, and the clockwork will want its teeth back.",
  ],
  cog1: [
    "A brass cog, half-buried in the lamp room floor, gleaming. One of the clockwork's lost teeth — small, sharp-toothed, and clearly one of the machine's own.",
    "The cog is warm from the lamp room, or cold from the stone, depending on when I pick it up. It fits in my palm like it was made to be held, and it was made to turn a lens.",
    "Anselm Voss cut these teeth by hand, Bram says, and each one is a little different, the way each wave is a little different. Three teeth, lost around the bay, and the clockwork will want them back.",
    "If I have already picked this cog up, it is in my pack with the others, and the lamp room floor is bare where it was, and the clockwork is one tooth closer to whole.",
    "The cog is not the crank, and it will not wind the clockwork, but it is a piece of the machine, and a keeper keeps the pieces, because a machine is only whole when all of its teeth are home.",
  ],
  cog2: [
    "A brass cog, half-buried in the sand by the rowboat, gleaming. One of the clockwork's lost teeth, washed down to the shore by the storm, or by the sea, or by both.",
    "The cog is wet, and cold, and it smells of salt, and it has been on this shore longer than I have, waiting for someone to notice it. The sea gives back what it takes, sooner or later, and usually in a rowboat.",
    "If I have already picked this cog up, it is in my pack, and the sand is smooth where it was, and the rowboat is the only thing left on this shore that the sea has not yet taken back.",
    "Two of the clockwork's three lost teeth, back in my pack, if I have found the other one. One more, somewhere, and the set is complete, and Bram will want to see them when the storm breaks.",
    "The cog is small, and sharp-toothed, and it fits in my palm, and it is a reminder that the clockwork is old, and that old machines lose teeth, and that keepers find them again.",
  ],
  cog3: [
    "A brass cog, wedged in the cliff path near the top, gleaming. One of the clockwork's lost teeth, dropped here by a keeper, or thrown here by a storm, years ago.",
    "The cog is dry, and dusty, and it has been on this path longer than the storm, waiting for a keeper to climb past and notice it. The cliff path is full of things the sea and the wind have left behind.",
    "If I have already picked this cog up, it is in my pack, and the path is bare where it was, and the set is complete — three lost teeth of the clockwork, found, and Bram will want to see them.",
    "The third brass cog. The whole set, if I have found the other two. The clockwork lost three teeth around the bay, and I have found them all, and the machine is whole again, in my pack, if not yet in its cabinet.",
    "The cog is the smallest thing on this cliff, and it is also the most patient. It waited years for someone to pick it up, and it did not complain, and it did not rust, because brass does not rust, and neither, Bram says, does a keeper.",
  ],
  stairsDown: [
    "The stairs down to the cottage, forty-one steps, winding down through the tower. The wind gets in through the tower door, and it loves to kill a flame.",
    "The stairs are steep, and slick in the rain, and the lantern helps, and the verses help more. One foot, then the other, then the door.",
    "Bram has climbed these stairs ten thousand times, and I have climbed them twice, and I am already learning to keep my feet wide and my lantern close.",
    "If the lamp is lit, the stairs are lit too, gold from the lamp room above, and the way down is easy, and the cottage is warm at the bottom, and Bram is waiting by the fire.",
    "The stairs are the keeper's road, Bram says. Up in the storm, down in the calm, and always with a lantern, because the tower is dark, and the stairs are steep, and a keeper who falls on the stairs is a keeper who cannot light the lamp.",
  ],
  doorShore: [
    "The door to the cliff path, heavy wood, salt-swollen, with the wind shoving at it from outside. Beyond it, the shore, the rocks, Edda, and the ship.",
    "The door is where the tower ends and the cliff begins. On one side, brass and glass and the great lamp. On the other, wind, spray, black rocks, and a sailor freezing by a rowboat.",
    "The cliff path winds down from this door, past the signal point, past the tide pools, past the rowboat, down to the rocks where the sea comes in. It is steep, and it is slick, and it is the only way down.",
    "If the flare is lit, this door is the way to the signal point, high and red, over the rocks. Fire it from the top of the path, not down by the water, because the rocks eat light down low.",
    "Hold the door when I go through, Bram would say, because the wind loves to slam it, and a slammed door in a storm is a door that will not open again until the storm breaks.",
  ],
  flare: [
    "The signal flare, red, dry in its tube, and loud with promise. One pull and the ship will see it for miles.",
    "A red flare over a sweeping beam is the oldest sentence in the sailor's language, and it only ever means one thing: turn. The beam says the light is manned. The flare says the bay is watching.",
    "The flare needs a match before it can be fired. Combine it with the matches, and then fire it from the signal point, high over the rocks, before it burns down.",
    "If the flare is lit, it hisses softly in its tube, red sparks and all, and it is ready, and it is waiting, and the ship is waiting, and the only thing left is to fire it, high and red.",
    "If the flare is fired, the ship has seen it, and she is turning, and the red star is fading over the rocks, and the beam is sweeping after her, and the bay has done its work.",
  ],
  cloth: [
    "The polishing cloth, soft chamois, worn thin at the edges. It has shined a thousand lenses, and it is about to shine one more.",
    "The cloth is on the shore, by the tide pools, where someone left it after polishing the lens, or where the storm left it, or where the sea left it. It does not matter. It is here, and the lens needs it.",
    "Polish in long, slow circles, Bram says, until the salt and the storage haze are gone and the glass is bright as a held breath. If I can see my own worry in it, the glass is clean enough.",
    "If the lens is already polished, the cloth has done its work, and it can be put away, and the lamp can be lit, and the beam can go out over the sea.",
    "The cloth is the smallest tool on this cliff, and it is also the most important, after the match. A lens with salt on it is a window with mud on it, and a window with mud on it saves no one.",
  ],
  "npc-bram": [
    "Bram, retired keeper, sitting by the fire in his chair, with his shawl and his cap and his forty years of keeper's habit. He will not talk business until he has his pipe.",
    "Bram's hands are too stiff to climb the shelf, and his knees are too stiff to climb the stairs, and his mind is as sharp as the day he took the chair. Talk to him, and listen, because everything he knows is in the logbook, and most of it is in his head.",
    "If Bram has his pipe, he is puffing away happily, and he has told me where the spare lens is, and he is waiting for me to go and find it, and then to light the lamp, and then to wind the clock, and then to fire the flare.",
    "If the lamp is lit, Bram can see the beam from the cottage window, over the hill, and he is proud, and he is tired, and he is ready to tell me the keeper's chair is mine when I am ready for it.",
    "Bram is the keeper who stayed, Bram says, and the job is not the lamp, the job is the staying. He stayed for forty years, and tonight I am staying too.",
  ],
  "npc-edda": [
    "Edda, washed ashore, freezing, on the cliff path. She is cold, and she is done with tonight, and she is waiting for warmth before anything else.",
    "Edda Marlowe, out of Greyhook, cargo runner, rock dodger, and — as of tonight — professional survivor. She knows these waters, and she still ended up on them, because the storm did not care what she knew.",
    "If Edda has the blanket, she is warm, and she is talking, and she has given me the brass crank from the rowboat, and she is watching the cliff for my beam, and she owes me answers, and I owe her a ship.",
    "If the lamp is lit, Edda can see the beam sweeping from the shore, slow and steady, turning across the water like a hand reaching out, and she knows the light is manned, and she knows I am somewhere safe.",
    "If the flare is fired, Edda is watching the ship turn, and she is warm, and she is alive, and she is going to write to her sister in Greyhook, and tell her the lighthouse keeper of Marrow Bay is nineteen and fearless.",
  ],
  pathUp: [
    "The path up to the lamp room, winding up the cliff, past the tide pools, past the rowboat, past the signal point, to the door of the tower. It is steep, and it is slick, and it is the only way up.",
    "The path is where the sea comes in, and where the wind comes in, and where the rain comes in, and where I go, again and again, until the lamp is lit and the ship is safe.",
    "Bram has climbed this path ten thousand times, and Edda climbed it once, in the water, and I have climbed it twice, and I am already learning to keep my feet wide and my lantern close.",
    "If the lamp is lit, the path is lit too, gold from the tower above, and the way up is easy, and the lamp room is warm at the top, and the beam is sweeping the sea.",
    "The path is the keeper's road, Bram says. Down in the calm, up in the storm, and always with a lantern, because the cliff is dark, and the path is steep, and a keeper who falls on the path is a keeper who cannot light the lamp.",
  ],
};

// Generic in-character refusals, picked with the seeded RNG so wrong
// combinations never feel copy-pasted.
export const REFUSALS = [
  "That won't work. The lamp needs doing properly — oil, lens, polish, match — not whatever that was.",
  "No. That's not how any of this works, and the ship isn't waiting for me to work it out by accident.",
  "I could try that, but all it would do is waste time the ship doesn't have. Think, Wren.",
  "That doesn't fit, doesn't help, and doesn't light anything. Next idea.",
  "The sea is not impressed by guesswork. I need the right tool, on the right thing, in the right order.",
  "Bram would laugh at that, and then he would tell me to think clear, and then he would tell me to fetch his pipe. Think, Wren. Think clear.",
  "That is not the order. Oil, lens, polish, match — in that order, and no skipping. Not even once, not even when I am sure.",
  "The ship is coming in, and that idea is going nowhere. The lamp, Wren. The lens, the clockwork, the flare. Those are the things that matter.",
  "I tried that in my head just now, and it did not work there either. Next idea, and make it a better one.",
  "The rocks do not care how clever I am, and the sea does not care how brave I am. They care whether the lamp is lit. Focus.",
  "That would waste a match, or waste oil, or waste time, and I have none of those to waste tonight. The ship is waiting.",
  "No. The logbook says otherwise, and the logbook has outlasted three keepers. Trust the logbook, Wren.",
  "Edda would shake her head at that, and Bram would shake his head at that, and the gulls would shake their heads at that, if gulls could shake their heads.",
  "The clockwork takes one thing: its crank. Everything else is just something to lose in the gears.",
  "The flare is for the sky, fired from the shore — not for whatever that was. Use a match on the lamp, when it is ready, and save the flare for the ship.",
  "Pouring oil on that would just make a mess the storm would laugh at. Oil belongs in the lamp's reservoir — up in the lamp room.",
  "I am not striking a match on that. Matches are for the lamp — when it is ready — and for the flare. Nothing else tonight.",
  "That does not fit, and it does not help, and it does not light anything. The spare lens fits one thing, and that thing is the lens assembly.",
  "The blanket wraps around one freezing person — Edda, on the shore. It does not combine with anything, and it does not belong anywhere else tonight.",
  "Bram's pipe does not combine with anything. It just wants to be in Bram's hand, lit and puffing. Use it on him.",
  "The crank only fits one thing: the clockwork in the lamp room. Use it there, and then wind it. Everything else is a distraction.",
  "A brass cog is a spare tooth of the clockwork. It does not combine with anything. Keep it safe; Bram will want the set when the storm breaks.",
  "The tide is coming in, and the ship is coming in, and that idea is going out. Try the right tool, on the right thing, in the right order.",
  "Keep the light, and the light keeps you. That idea does not keep the light. Next.",
  "The storm is not impressed by that, and neither am I. Oil, lens, polish, match. Wind the clock. Fire the flare. That is the whole of the job.",
  "That is a job for the lamp, not for whatever I am holding. The lamp, Wren. Oil, lens, polish, match.",
  "Bram has a saying for that, and it is not a kind one. Think clear, girl. Think clear.",
  "The tide pool crab could have told me that would not work, and the crab is not even awake. Next idea.",
  "The gulls are laughing at that one, and the gulls are usually right. Try again, properly this time.",
  "That is not how a lighthouse works, and it is not how a keeper works either. One thing at a time, in the right order.",
  "The flare is red for a reason, and the reason is not whatever I just tried. High, red, and steady — or not at all.",
  "I could stand here trying that all night, and the ship would still be on the rocks. The lamp, Wren. The lamp.",
  "The logbook has a whole page about why that does not work, and I should have read it first. Next.",
  "The sea does not negotiate, and the rocks do not compromise. The right tool, on the right thing, in the right order — or nothing.",
  "That idea is a candle in a storm: a flash, and then dark again. Do it properly — oil, lens, polish, then match.",
  "The clockwork does not want that, and neither do I. It wants its crank, fitted gentle, wound slow.",
  "Bram is sitting by the fire, and he is not impressed by that idea, and neither is the lamp. Think clear.",
  "Edda is freezing, and the ship is coming, and that is not helping either of them. Warmth, light, flare — in that order.",
  "The logbook has a whole chapter about why that does not work, and the chapter is called: do it properly.",
  "That would make a mess, and the storm would laugh, and the ship would not wait for me to clean it up. Next.",
  "A keeper does not guess. A keeper knows, or a keeper asks, or a keeper reads the logbook. Try one of those.",
  "The tide is coming in fast, and that idea is going out with it. Oil, lens, polish, match.",
  "Bram's pipe is not a magic wand, and neither is that. The pipe goes in Bram's hand. Everything else goes where it belongs.",
  "The gulls have seen that idea before, and they were not impressed then either. Next.",
  "That is a job for the harbour-master, or the fishermen, or the glaziers — not for a keeper in a storm. The lamp, Wren.",
  "The storm is not a suggestion, Wren, and neither is the lamp. Oil, lens, polish, match — the order is written in the logbook for a reason.",
  "The ship is close, the tide is turning, and the lamp is waiting. Do the next thing properly, not the clever thing first.",
  "Bram says the lamp has waited a hundred years for a keeper who does the steps in order, and it can wait one more minute for you to do the same.",
];

// ---------------------------------------------------------------------------
// lookLinesFor(world, hotspotId) — flag-aware look lines.
//
// LOOK_TEXT above is the static text: every hotspot has 3-5 lines, and the
// lines are written to cover the hotspot's states in words (the greatLamp
// lines, for instance, describe the lamp dark, oiled, lit, and lit-and-
// turning, so the text is true in every state). lookLinesFor() goes one
// step further: given the live world, it returns the base lines plus the
// state-specific lines that are true right now, so a caller that wants the
// description to vary with flags can pick from exactly the lines that fit
// the current state. It never removes a base line and never changes the
// puzzle logic: interact() still uses LOOK_TEXT through pickLine(), and
// this helper is an additional, exported view over the same text.
// ---------------------------------------------------------------------------
export function lookLinesFor(world, hotspotId) {
  const w = world || {};
  const f = w.flags || {};
  const base = LOOK_TEXT[hotspotId] ? LOOK_TEXT[hotspotId].slice() : [];
  const extra = [];
  const d = typeof w.shipDistance === "number" ? w.shipDistance : 100;
  switch (hotspotId) {
    case "greatLamp":
      if (f.lampLit && f.clockWound) {
        extra.push(
          "The great lamp burns, and the clockwork turns, and the beam sweeps the sea, out and back, out and back, like a slow heartbeat. Lit and turning — exactly as a lighthouse should.",
          "From the lamp room, the beam is a road of gold across the black water. The ship will see it, and she will turn, and the whole bay will know the lamp is lit."
        );
      } else if (f.lampLit) {
        extra.push(
          "The great lamp burns — a steady, golden heart behind the polished lens — but the beam is not turning yet. The clockwork needs its crank, and the crank needs winding.",
          "The lamp is lit, and the lens is polished, and the beam is a single bright road, sitting still. Wind the clock, and the road will sweep the whole sea."
        );
      } else if (f.lensPolished && f.lensFitted && f.lampOiled) {
        extra.push(
          "The lamp is oiled, the lens is fitted and polished, and all it needs now is a match. Strike it steady, hold it to the wick, and do not flinch when she catches.",
          "Everything is ready except the flame. The reservoir is full, the lens is bright, and the match is in my hand. One strike, and the dark ends."
        );
      } else if (f.lampOiled) {
        extra.push(
          "The reservoir is full, the oil glistening at the brim, but the lens is not fitted yet, or not polished. Oil without a lens is a fire with nowhere to go.",
          "The lamp has drunk her fill of oil, and she waits — patient, dark, and ready for the rest. Fit the lens, polish it, then light her."
        );
      } else {
        extra.push(
          "The great lamp is dark, and the reservoir is dry, and the lens assembly is empty. Oil first, then the lens, then polish, then a match.",
          "A dark lamp in a storm, with a ship coming in. The lamp does not care whether I am brave. It only cares whether I do the work."
        );
      }
      break;
    case "lensAssembly":
      if (f.lensPolished && f.lensFitted) {
        extra.push(
          "The spare lens gleams in its cradle, polished bright enough to see my own worry in it. Fit, polished, and ready for the lamp to burn behind it.",
          "The Fresnel rings catch what little light there is, and the whole assembly looks like it is holding a piece of the dawn. The lens is ready. The lamp is next."
        );
      } else if (f.lensFitted) {
        extra.push(
          "The spare lens sits in the assembly, fitted true — but dull with salt and storage. It needs the polishing cloth before it can throw a beam worth having.",
          "The lens is in, and the cradle holds it square, and now it needs the cloth, in long, slow circles, until the glass is bright as a held breath."
        );
      } else {
        extra.push(
          "The lens assembly stands empty, its brass cradle open like a hungry mouth. The great lens is cracked, and the spare is hidden, and nothing will matter until it is fitted here.",
          "An empty socket, and a jagged broken rim where the old lens used to sit. The spare lens is the only thing that fits this hole, and it is waiting to be found."
        );
      }
      break;
    case "clockwork":
      if (f.clockWound) {
        extra.push(
          "The clockwork turns steadily, ticking like a slow heartbeat, and the beam sweeps the bay, out and back, out and back. Anselm Voss built it to remember, and it remembered.",
          "The gears are turning, the pendulum is swinging, and the green lamp on the cabinet is lit. The clockwork is doing its work, and so am I."
        );
      } else if (f.crankFitted) {
        extra.push(
          "The crank is fitted in the clockwork socket, and the gears are waiting. Use the clockwork again and put my back into it — she will resist, and then she will give.",
          "The crank slides in the socket like it was made for it, because it was. One good turn, and the gears will remember what they are for."
        );
      } else {
        extra.push(
          "The clockwork sits still and silent, its winding socket empty, a dark hole with a brass ring around it. It needs its crank, and the crank is somewhere on this bay.",
          "The gears are still, the pendulum is still, and the red lamp on the cabinet is lit. The clockwork is waiting for its key, and the key is a brass crank."
        );
      }
      break;
    case "ship":
      if (d <= 25) {
        extra.push(
          "The ship is almost on the rocks. There is no more time to waste — only time to act. Her running lights are close now, and her bow is cutting the swell, and the rocks are waiting.",
          "She is near the rocks now, and I can hear her engines over the wind, and her captain is holding his course, trusting his charts, waiting for a light that has not come."
        );
      } else if (d <= 50) {
        extra.push(
          "The ship is near the rocks now, and her lights are bigger than they were, and her captain is still holding his course. Light the lamp, and she will turn.",
          "The ship is closing, and her running lights pitch with every wave, and the gap is ahead of her, and the rocks are ahead of her, and the beam is the only thing that will tell her which is which."
        );
      } else if (d <= 75) {
        extra.push(
          "The ship is closing, a prick of light beyond the headland, growing with every minute. She is making for the gap, and the gap is full of rocks, and the beam is the only map she has.",
          "Her lights are small and far away, and pitching with every wave, and there are people on that ship — a captain, a first mate, a cook, a bosun, a boy of seventeen — waiting for a light."
        );
      } else {
        extra.push(
          "The ship is still far out, a prick of light beyond the headland, and the storm is shoving her inshore, a little at a time, the way a tide shoves a boat.",
          "Far out, past the rain: a coastal trader, three masts, deep laden, and a captain who cannot see what is in front of him because my lamp is dark."
        );
      }
      break;
    case "rowboat":
      if (f.eddaBlanketGiven) {
        extra.push(
          "The rowboat sits where the sea left it, half full of rain and weed, and Edda is warm now, and the crank is mine, and the boat has finished its work. It carried her through the storm, and then it gave up, like a horse that runs its last mile.",
          "The hollow under the thwart is empty now, where the crank used to be wedged. The sea gave the crank back, and Edda gave it to me, and I am going to put it where it belongs. " + BAY_NOTES.wreckList
        );
      } else {
        extra.push(
          "The rowboat is stove in on one side and full of seawater, and Edda is shivering beside it, and there is something brass wedged under the thwart — but Edda found it first, whatever it is, and she will only part with it if she is warm.",
          "A rowboat, paint peeling, one oar gone, the other snapped clean. It carried Edda through the storm, and it is the only boat on this shore, and it is not going anywhere tonight."
        );
      }
      break;
    case "tidePool":
      extra.push(
        "The tide pool is still, and the crab is still defending it, and the starfish is still clinging to the side. " + BAY_NOTES.tideTable,
        "Salt water, weed, and a crab the size of my thumb. " + BAY_NOTES.gullCount
      );
      break;
    case "fireplace":
      if (f.lampLit) {
        extra.push(
          "The fire is banked low, and the lamp is lit, and the cottage is warm in two ways now — the hearth, and the tower. The fire seems smaller somehow, next to a great light.",
          "The embers glow, and the beam sweeps, and Bram is sitting by the fire with his pipe, and the night is nearly won."
        );
      } else {
        extra.push(
          "The fire is banked low, mostly embers now, and it is the only light on the whole cliff, and it is not enough. The lamp has to burn, or the fire is only a small, stubborn lighthouse of its own.",
          "Peat and driftwood, banked low. If I had a match to spare, I could build this up — but the lamp needs the matches more."
        );
      }
      break;
    case "cottageWindow":
      if (f.lampLit) {
        extra.push(
          "Through the window, the tower glows gold, and the rain on the glass catches the light, and the cottage knows the lamp is burning without anyone having to say so.",
          "The window frames the tower, lit at last, and the beam sweeping over the hill, and the ship turning away from the rocks. The whole night, framed in one window."
        );
      } else {
        extra.push(
          "Through the window: rain, dark, and the tower, with no light at its tip. The lamp up there is my whole job tonight, and it is dark.",
          "The window rattles in its frame with every gust, and the storm is doing its best to get in. It will have to wait — and so will the ship, until the lamp is lit."
        );
      }
      break;
    case "flare":
      if (f.flareFired) {
        extra.push(
          "The flare is fired, and the ship is turning, and the tube is empty, and the red star is fading over the rocks. There is nothing left to signal — just a ship to watch come home.",
          "The flare did its work. High, red, and steady, over the rocks, and the captain saw it, and he turned. That is what a flare is for."
        );
      } else if (f.flareLit) {
        extra.push(
          "The flare is lit, hissing softly in its tube, red sparks and all. Fire it from the signal point, high over the rocks, before it burns down.",
          "The flare is lit, and it is burning, and it is ready. Do not wait — a lit flare burns down, and a burned-down flare is only smoke."
        );
      } else {
        extra.push(
          "The signal flare, red, dry in its tube. It needs a match before it can be fired, and then it needs the signal point, high over the rocks.",
          "One pull and the ship will see it for miles — but only if it is lit, and only if it is fired high. A flare fired low is eaten by the rocks."
        );
      }
      break;
    case "spareLens":
      if (f.lensTaken) {
        extra.push(
          "The floorboard is lifted, and the sailcloth is empty, and the spare lens is mine now, carried like it is made of dawn. The hiding place did its work, and now it is only a floorboard again.",
          "Behind the logbook shelf, third board from the wall: empty now, because the lens is in my pack, or in the assembly, doing the work it was hidden for."
        );
      } else if (f.lensRevealed) {
        extra.push(
          "The spare lens is behind the logbook shelf, loose floorboard, third from the wall, wrapped in sailcloth. Bram told me, and the secret is mine to keep now.",
          "Under the floorboard, the lens waits, flawless and heavy, and worth more than the whole cottage. Lift the board, take it gentle, and carry it like dawn."
        );
      } else {
        extra.push(
          "There is no spare lens here to see. Just the logbook shelf, and a floorboard that looks no different from any other floorboard, and the smell of old wood.",
          "Bram says there is a spare, and Bram says it is hidden, and Bram says a secret is worth a pipe. Fetch the pipe, and the secret will be told."
        );
      }
      break;
    case "npc-bram":
      if (f.pipeGiven) {
        extra.push(
          "Bram has his pipe, and he is puffing away happily, and he has told me where the spare lens is, and he is waiting for me to go and find it, and then to light the lamp.",
          "Bram is sitting by the fire with his pipe lit, and his eyes are bright, and he is telling stories — about the storm of '98, and Tomas, and the wreckers, and the creed."
        );
      } else {
        extra.push(
          "Bram is sitting by the fire, and his pipe hand is empty, and he will not talk business until the pipe is in it. The pipe is on the shelf above the logbook, plain as my nose.",
          "Bram is an old man in a chair, with stiff hands and a sharp mind, and he is waiting for his pipe, and the ship is waiting for the lamp, and the pipe comes first."
        );
      }
      break;
    case "npc-edda":
      if (f.eddaBlanketGiven) {
        extra.push(
          "Edda is warm, and she is talking, and the blanket is draped over her shoulders, and she is watching the cliff for my beam, and she owes me answers, and I owe her a ship.",
          "Edda is wrapped in the blanket, warm as toast, and she has given me the crank, and she is telling me about Greyhook, and her crew, and the piano aboard the Meridian Star."
        );
      } else {
        extra.push(
          "Edda is freezing on the shore, shivering in the wind, and she needs warmth before anything else — before talk, before the boat, before all of it.",
          "Edda is cold, and she is getting colder, and she is trying very hard not to become a story the fishermen tell. The blanket is in the cottage, by the door."
        );
      }
      break;
    case "plaque":
      if (f.lampLit) {
        extra.push(
          "KEEP THE LIGHT, AND THE LIGHT KEEPS YOU. The plaque has outlasted three keepers, and tonight it is keeping its promise, because the lamp is lit and the beam is sweeping.",
          "The words on the plaque shine brighter than the rest, polished by three keepers' hands, and tonight they are true in a way you can see from the sea."
        );
      } else {
        extra.push(
          "KEEP THE LIGHT, AND THE LIGHT KEEPS YOU. The plaque has outlasted three keepers, and tonight it is my turn to keep the bargain — and the bargain is not kept yet.",
          "The plaque is green at the edges, and the words are polished bright, and the lamp is dark. The plaque is waiting, the same as the ship."
        );
      }
      break;
    case "portrait":
      if (f.pipeGiven) {
        extra.push(
          "Bram in his prime, hand on the lamp room door, and the man in the chair is the same man, forty years later, with a lit pipe and a girl of nineteen doing his work. He looks proud, even in paint.",
          "The portrait was painted the year the light was raised, and the man in it believed a lighthouse could hold back the whole sea. Tonight, his apprentice is proving him right."
        );
      } else {
        extra.push(
          "Bram in his prime, hand on the lamp room door like a captain on his bridge. The man in the chair is the same man, only older, and stiffer, and waiting for his pipe.",
          "The old keeper's portrait: oil paint, brass frame, and a man who clearly believed a lighthouse could hold back the whole sea. I wonder if he ever imagined an apprentice would be the one to save his light."
        );
      }
      break;
    case "shelf":
      if (f.lensTaken) {
        extra.push(
          "The shelf above the logbook: a pipe gone, a tin of tobacco, a broken compass, a coil of twine — and underneath, a floorboard that lifts clean, and a hiding place that is empty now, because the lens is mine.",
          "The shelf is where Bram keeps the things he reaches for without looking. His pipe is gone, and the secret underneath is told, and the shelf is just a shelf again."
        );
      } else if (f.lensRevealed) {
        extra.push(
          "The shelf above the logbook, and underneath it, the loose floorboard, third from the wall. The secret is told, and the lens is waiting, wrapped in sailcloth, under the board.",
          "Bram's pipe is gone from the shelf, and the tobacco tin is still there, and the secret underneath is waiting to be lifted. Loose floorboard, third from the wall."
        );
      } else {
        extra.push(
          "The shelf above the logbook: a pipe, a tin of tobacco, a broken compass, a coil of twine. Everything has a place, and Bram knows every place — and one of those places is a secret.",
          "The shelf is where Bram keeps the things he reaches for without looking. His pipe, his tobacco, and — if he is telling the truth — a secret underneath."
        );
      }
      break;
    case "stormWindow":
      if (f.flareFired) {
        extra.push(
          "Through the storm window, the ship is turning for harbour, her lights steady now, and the flare's red glow is fading over the rocks. The flare did its work.",
          "The storm window frames the whole bay: headland, rocks, and a ship turning away from them, and the beam sweeping after her. The window is the best seat in the house tonight."
        );
      } else if (f.lampLit) {
        extra.push(
          "Through the storm window, the sea is a grey wall with white edges, and the beam is sweeping across it, and the ship's lights are out there, getting closer, and waiting to see the beam.",
          "Rain lashes the storm glass, and the beam sweeps, and the window looks straight out over the rocks — the last thing a captain should see before he turns is this light, burning."
        );
      } else {
        extra.push(
          "Through the storm window, the sea is a grey wall with white edges, and the ship's lights are out there somewhere, getting closer, and the lamp is dark.",
          "The storm window frames the whole bay: headland, rocks, and the ship's lights beyond. When the beam sweeps, this is where it starts — but the beam is not sweeping yet."
        );
      }
      break;
    case "signalPoint":
      if (f.flareFired) {
        extra.push(
          "From the signal point, the ship is turning for harbour, and the flare's red glow is fading over the rocks, and the beam is sweeping after her. High, red, and steady — that is how you talk to a ship.",
          "The signal point is bare rock, and the sky above it is empty now, and the ship is turning. The flare did its work, and the point did its work, and the bay did its work."
        );
      } else if (f.flareLit) {
        extra.push(
          "The signal point — the highest ground on the cliff — and the flare in my hand is lit, hissing softly, red sparks and all. Fire it from here, high over the rocks, before it burns down.",
          "This is the signal point: bare rock, a clear sky above it, and nothing between here and the ship but rain. The flare is lit. Fire it here, and the ship will see it for miles."
        );
      } else {
        extra.push(
          "The top of the path — the highest ground on the cliff. From here a flare would be seen for miles, high over the rocks, if I had a lit flare to fire.",
          "Edda was right — fire from up here, not down by the water. Height is everything. The rocks eat light down low, and the flare is still cold in my pack."
        );
      }
      break;
    case "doorLamp":
      if (f.lampLit) {
        extra.push(
          "The door to the lamp room, and beyond it the stairs, and at the top the great lamp, burning. The light spills down the stairs and under this door, gold and warm.",
          "The door is open, or shut, it does not matter — the lamp is lit, and the tower is warm, and the cottage knows it without anyone having to say so."
        );
      } else {
        extra.push(
          "The door to the lamp room, heavy wood, brass handle, with the wind trying to get in under it. Beyond it, forty-one steps up, and a lamp that is dark.",
          "The door is where the cottage ends and the tower begins. On one side, warmth and Bram. On the other, cold brass, old oil, and a lamp that needs me."
        );
      }
      break;
    case "stairsDown":
      if (f.lampLit) {
        extra.push(
          "The stairs down to the cottage, forty-one steps, lit gold from the lamp room above. The way down is easy, and the cottage is warm at the bottom, and Bram is waiting by the fire.",
          "The stairs are steep, but the lamp is lit, and the light spills down them, and the wind cannot kill a flame that is burning in a tower."
        );
      } else {
        extra.push(
          "The stairs down to the cottage, forty-one steps, winding down through the tower, dark and slick in the rain. The lantern helps, and the verses help more.",
          "The stairs are the keeper's road. Up in the storm, down in the calm, and always with a lantern, because the tower is dark, and the stairs are steep."
        );
      }
      break;
    case "doorShore":
      if (f.flareFired) {
        extra.push(
          "The door to the cliff path, and beyond it the shore, and the rocks, and Edda, and a ship turning for harbour. The storm is breaking, and the door is just a door again.",
          "The door is salt-swollen, and the wind is shoving at it, but the flare is fired, and the ship is safe, and the door can stay shut for a while."
        );
      } else {
        extra.push(
          "The door to the cliff path, heavy wood, salt-swollen, with the wind shoving at it from outside. Beyond it, the shore, the rocks, Edda, and the ship.",
          "The door is where the tower ends and the cliff begins. On one side, brass and glass. On the other, wind, spray, black rocks, and a sailor freezing by a rowboat."
        );
      }
      break;
    case "pathUp":
      if (f.lampLit) {
        extra.push(
          "The path up to the lamp room, lit gold from the tower above, winding past the tide pools and the rowboat and the signal point. The way up is easy now, and the lamp is burning at the top.",
          "The path is the keeper's road, and it is lit, and the lamp room is warm at the top, and the beam is sweeping the sea."
        );
      } else {
        extra.push(
          "The path up to the lamp room, winding up the cliff, steep and slick in the rain, past the tide pools, past the rowboat, past the signal point, to the door of the tower.",
          "The path is where the sea comes in, and where the wind comes in, and where I go, again and again, until the lamp is lit and the ship is safe."
        );
      }
      break;
    case "lantern":
      if (f.lanternLit) {
        extra.push(
          "The storm lantern burns behind its thick glass, a small, stubborn flame that the wind cannot kill. Light for the stairs, and light for the way back down.",
          "The lantern is lit, and it swings in my hand, and the stairs are lit, and the tower is a little less dark than it was."
        );
      } else if (f.lanternFilled) {
        extra.push(
          "The storm lantern's reservoir is full, and it will burn for hours, long enough for a whole storm of stair-climbing. It only needs a match now.",
          "The lantern is filled, and it is waiting, and the matches are in my pack. One strike, and the stairs will have a light."
        );
      } else {
        extra.push(
          "The storm lantern, thick glass, empty reservoir, waiting. It wants oil, and then a match, in that order — the same as the great lamp, only smaller.",
          "The lantern is the only light that will not go out on the stairs, but only if it is filled, and only if it is lit. Oil first, then a match."
        );
      }
      break;
    case "logbook":
      if (f.logbookRead) {
        extra.push(
          "The Keeper's Logbook, read, and the words are already in my head: oil, lens, polish, match. Wind the clock. Fire the flare. Keep the light, and the light keeps you.",
          "The logbook is the best teacher on this cliff, after Bram. It has outlasted three keepers, and it will outlast me, too, if I write in it the way Bram did."
        );
      } else {
        extra.push(
          "The Keeper's Logbook, Bram's hand, page after page — storms, ships, gulls, tides, and the creed, written twice, because some things are worth writing twice.",
          "The logbook is on the shelf, and it has outlasted three keepers, and it will wait for me. Books are patient that way. Ships are not."
        );
      }
      break;
    case "matches":
      if (f.lampLit) {
        extra.push(
          "The matches, waxed and dry, one fewer than there were. One of them woke the great lamp, and the box is lighter by one, and the night is brighter by a whole beam.",
          "One match, struck steady, held to the wick, without flinching. She caught, and she is burning, and the matches have done their work."
        );
      } else {
        extra.push(
          "The matches, waxed, dry, and fat-headed, kept in oilcloth on the table. One of these is going to wake the great lamp — when the lamp is ready.",
          "The box is nearly full — enough for the lamp, and for the flare, and for a few mistakes, if I am careful. Matches are for the lamp when it is ready, and for the flare."
        );
      }
      break;
    case "oilCan":
      if (f.lampOiled) {
        extra.push(
          "The oil can, empty now, or lighter — poured into the reservoir, slow and steady, till the oil glistened at the brim. The lamp has drunk her fill.",
          "The can is light in my hand, because the oil is in the lamp, where it belongs. A thirsty lamp is a dark lamp, and this lamp is thirsty no longer."
        );
      } else {
        extra.push(
          "The oil can, dented brass, half full, smelling of kerosene. It lives by the hearth, where Bram can see it, and the lamp's reservoir will drink it gladly.",
          "Lamp oil, and nothing else. Fill the reservoir to the brim, Bram says, every time, even on the calm nights, especially on the calm nights."
        );
      }
      break;
    case "cloth":
      if (f.lensPolished) {
        extra.push(
          "The polishing cloth, soft chamois, worn thin at the edges. It has shined a thousand lenses, and it has just shined one more, and the glass is bright as a held breath.",
          "The cloth has done its work, and it can be put away, and the lamp can be lit, and the beam can go out over the sea. Fit, polished, and ready."
        );
      } else if (f.lensFitted) {
        extra.push(
          "The polishing cloth, soft chamois, in my hand, and the lens is fitted, and it is dull with salt and storage, and it needs this cloth, in long, slow circles.",
          "The cloth is the smallest tool on this cliff, and the most important, after the match. Polish until I can see my own worry in the glass."
        );
      } else {
        extra.push(
          "The polishing cloth, soft chamois, worn thin at the edges, on the shore by the tide pools. It has shined a thousand lenses, and it is about to shine one more — when the lens is fitted.",
          "The cloth is here, and the lens is not fitted yet. Fit the lens first, then polish. Fit, then polish — never the other way around."
        );
      }
      break;
    case "rocks":
      if (f.flareFired || f.shipTurned) {
        extra.push(
          "The rocks grin up out of the surf like broken teeth, but the ship is turning away from them, and the rocks went hungry tonight. The beam marked them, and the flare marked the way around them.",
          "Black rocks, black water, white foam — and a ship turning for harbour. The rocks are patient, but the light is more patient, and that is the whole of it."
        );
      } else if (f.lampLit) {
        extra.push(
          "The rocks grin up out of the surf, but the beam is sweeping across them now, black against the gold, and the captain can see them for what they are.",
          "At high tide they are covered, and at low tide they grin, and tonight the beam is showing them to the ship, once in every sweep, until she turns."
        );
      } else {
        extra.push(
          "Black rocks, black water, white foam. They have eaten more ships than Greyhook harbour has ever launched, and they look hungry tonight, and the lamp is dark.",
          "The rocks are waiting, and the ship is coming, and the beam is the only thing that will tell her where they are. Every keeper learns them by heart: the outer teeth, the inner shelf, the gap that is not a gap."
        );
      }
      break;
    case "blanket":
      if (f.eddaBlanketGiven) {
        extra.push(
          "The blanket is gone from the cottage — it is around Edda's shoulders, on the shore, and she has stopped shivering, and she can feel her fingers again.",
          "The blanket is warm, and grey, and heavy, and it smells of woodsmoke, and it is doing its work on the shore, the way a blanket does. Warmth first, before talk, before the boat, before all of it."
        );
      } else {
        extra.push(
          "The wool blanket, heavy, grey, and still warm from the hearth. Someone on the shore needs this more than the chair does, and her name is Edda.",
          "A blanket is worth more than a boat, on the night you need it. Take it, and use it on her, properly, or the wind will just take it."
        );
      }
      break;
    case "pipe":
      if (f.pipeGiven) {
        extra.push(
          "The pipe is gone from the shelf — it is in Bram's hand, lit and puffing, and the secret is told, and the lens is found. Pipe first, then the lens, then the lamp, then the sea.",
          "Bram's pipe, cold briar no longer. It is warm now, and it is doing its work, and Bram is thinking clear, the way a keeper thinks clear with a pipe in his hand."
        );
      } else {
        extra.push(
          "Bram's pipe, cold briar, packed bowl, waiting on the shelf above the logbook. It is the price of the secret, and the price of a clear head.",
          "The pipe is on the shelf, plain as my nose, and Bram's hands are too stiff to climb up after it. Take it, and put it in his hand, and he will tell me where the spare lens is hiding."
        );
      }
      break;
    case "cog1":
    case "cog2":
    case "cog3": {
      const n = (w.cogsFound || []).length;
      if (n >= 3) {
        extra.push(
          "The whole set — three lost teeth of the clockwork, found. Bram will want to see these when the storm breaks, and the clockwork will want its teeth back.",
          "Three brass cogs, in my pack, found around the bay. The clockwork lost them, and I found them, and that is the whole of it."
        );
      } else if (n === 2) {
        extra.push(
          "Two of the clockwork's three lost teeth, back in my pack. One more, somewhere, and the set is complete.",
          "A second brass cog. The set is nearly whole, and the clockwork is nearly whole, and the bay is full of small brass teeth, waiting to be found."
        );
      } else if (n === 1) {
        extra.push(
          "One of the clockwork's lost teeth, back in my pack. There are two more scattered around the bay, if the stories are true.",
          "A brass cog, half-buried and gleaming. The first of three, and the clockwork will want the other two as well."
        );
      } else {
        extra.push(
          "A brass cog, small and sharp-toothed, waiting to be found. The clockwork lost three teeth around the bay, and I have found none of them yet.",
          "The cog is here, and the clockwork is there, and the distance between them is the whole of the search. Pick it up, and keep it safe."
        );
      }
      break;
    }
    default:
      break;
  }
  return base.concat(extra);
}

// ---------------------------------------------------------------------------
// SIGNAL_CODE — what the lights and flares of the bay mean. Bram taught
// Wren the code on her first day, because a keeper who cannot read a signal
// is a keeper who cannot answer one.
// ---------------------------------------------------------------------------
export const SIGNAL_CODE = {
  beamSweeping: "The beam sweeping, out and back, out and back: the light is manned, and the gap is marked, and the harbour is open. Follow the beam, and you will find the gap.",
  beamStill: "The beam sitting still, staring at one patch of water: the clockwork is not wound, or the crank is lost, or the keeper is asleep. Do not trust a still beam.",
  redFlareHigh: "A red flare, fired high, over a sweeping beam: turn. The bay is watching you home, and the rocks are there, and the harbour is here.",
  redFlareLow: "A red flare, fired low, down by the water: the rocks have eaten the light, and the ship cannot see it. Climb higher, and fire again.",
  lanternOnStairs: "A lantern on the tower stairs, moving up and down: the keeper is awake, and the keeper is working, and the light will be lit soon. Wait for it.",
  noLight: "No light at all, on a storm night: the lamp is dark, and the gap is a rumour, and the rocks are waiting. Hold your course, and pray, and listen for the flare.",
  threeFlashes: "Three flashes from the lamp room window, quick and even: the keeper has seen you, and the keeper is answering, and the harbour is open. Come in slow.",
  gullsAtDawn: "The gulls back on the cliff at dawn, complaining about the weather: the storm is broken, and the night is over, and the light did its work.",
};

// ---------------------------------------------------------------------------
// COTTAGE_STORES — what the cottage holds, and what each thing is for.
// Bram keeps the stores the way he keeps the light: counted, and ready.
// ---------------------------------------------------------------------------
export const COTTAGE_STORES = [
  { item: "Oil can, half full", note: "Lamp oil, and nothing else. The reservoir takes the whole can, and a thirsty lamp is a dark lamp." },
  { item: "Matches, waxed, in oilcloth", note: "Dry, fat-headed, and enough for the lamp, and for the flare, and for a few mistakes, if I am careful." },
  { item: "Keeper's logbook", note: "Bram's hand, page after page. Everything he ever learned about this light is written in it, and most of it is written twice." },
  { item: "Storm lantern", note: "Thick glass, steady flame. Light for the stairs, when the wind tries to kill it." },
  { item: "Wool blanket, grey", note: "Heavy, and still warm from the hearth. For Edda, on the shore, before anything else." },
  { item: "Bram's pipe, and tobacco", note: "Cold briar, packed bowl. The price of the secret, and the price of a clear head." },
  { item: "Polishing cloth, chamois", note: "On the shore, by the tide pools. It has shined a thousand lenses, and it is about to shine one more." },
  { item: "Signal flare, red", note: "On the shore path, dry in its tube. One pull and the ship will see it for miles." },
  { item: "Brass crank", note: "Lost for years, found in a rowboat. The only key to the clockwork, and it fits one socket only." },
  { item: "Spare lens, in sailcloth", note: "Behind the logbook shelf, third board from the wall. The only spare in the bay, and worth more than the whole cottage." },
  { item: "Kettle, and two mugs", note: "One red, one blue. Tea costs nothing, and it tells you a great deal about a man, watching how he drinks it." },
  { item: "Rope coils, and twine", note: "For mending whatever the storm breaks. Everything has a place, and Bram knows every place." },
];

// ---------------------------------------------------------------------------
// WATCH_ROTA — the keeper's watch, night by night, as Bram keeps it. One
// keeper, one lamp, one night at a time, for forty years.
// ---------------------------------------------------------------------------
export const WATCH_ROTA = [
  { night: "First night of the storm", watch: "Oil the lamp before the storm, not during it. Fill the reservoir to the brim, and check the wick, and polish the lens, and wind the clock." },
  { night: "Second night", watch: "Count the gulls, count the tides, count the ships. Forty-one gulls, high tide at midnight, one ship coming in." },
  { night: "Third night", watch: "The beam went out on the third night of '98, and Bram wound it by hand, all night, until his shoulders gave out at dawn. Wind it before it stops, not after." },
  { night: "Fourth night", watch: "Check the oil, check the wick, check the lens for salt. A lens with salt on it is a window with mud on it, and a window with mud on it saves no one." },
  { night: "Fifth night", watch: "The timber carrier came in on the fifth night of '98, and turned so late her wake crossed the outer teeth. Watch the gap, and watch the rocks, and watch the ship." },
  { night: "Sixth night", watch: "The storm is breaking, slowly, and the wind has lost its edge. Keep the lamp lit until dawn, because the ship is still out there, and the rocks are still hungry." },
  { night: "Seventh night", watch: "The storm breaks like a fever, and the gulls come back, and the keeper sits in the chair and shakes for an hour, and then writes it all down in the logbook." },
];

// ---------------------------------------------------------------------------
// BOAT_REGISTER — the boats of the bay, kept in the back of the logbook.
// Every boat that comes to Marrow Bay is written down, because a keeper
// who knows the boats knows the bay.
// ---------------------------------------------------------------------------
export const BOAT_REGISTER = [
  { name: "The Meridian Star", kind: "Coastal trader, three masts", note: "Out of Greyhook, bound for the harbour, deep laden with timber, lamp oil, seed grain, glassware, and a piano. Her captain is Ilya Sorren, and she has made this run forty times." },
  { name: "Edda's rowboat", kind: "Rowboat, stove in", note: "Paint peeling, one oar gone, the other snapped clean. It carried Edda through the storm and then gave up, like a horse that runs its last mile." },
  { name: "The fishing boat out of the north", kind: "Fishing boat, engine dead", note: "Guided in by the beam on the night of the three ships, her crew bailing with buckets and shouting at the dark. She followed the light like a child following a candle." },
  { name: "The coal barge", kind: "Coal barge, low in the water", note: "Her captain too proud to turn back and too tired to turn right. The beam swept across her bridge and she turned, slow as a millstone." },
  { name: "The timber carrier of '98", kind: "Timber carrier, deep laden", note: "Came in on the fifth night of the storm of '98 and turned so late her wake crossed the outer teeth. Saved by a beam wound by hand, all night." },
  { name: "The unnamed boat", kind: "Boat with no name on it", note: "Came with the wreckers one spring and never came back. Bram watched it from the window until it was out of sight, and he was glad to see it go." },
  { name: "The glassware lighter", kind: "Lighter, full of glassware", note: "Struck the inner shelf on a falling tide and spilled its cargo across the rocks. The fishermen still find pieces of it in the tide pools, smooth as sea-glass." },
  { name: "The first keeper's boat", kind: "Lost before the light was raised", note: "Lost on a night with no beam and no flare and no one to watch. The plaque on the tower was written for that boat, and for every boat after it." },
  { name: "The harbour-master's cutter", kind: "Cutter, harbour service", note: "Comes up the cliff path once a month, or sends word, and asks after the lamp, and the lens, and the clockwork, and whether the keeper is well. An honest boat, with an honest man aboard." },
  { name: "The gulls' boat", kind: "No boat at all", note: "The gulls have no boat, and they need none. They ride the wind, and they come back when the storm breaks, and they complain about the weather, the way they always do. Bram counts them anyway." },
];

// ---------------------------------------------------------------------------
// Small internal helpers (not exported — the public API is below).
// ---------------------------------------------------------------------------
function hasItem(world, itemId) {
  return world.inventory.indexOf(itemId) !== -1;
}

function addItem(world, itemId) {
  if (hasItem(world, itemId)) return false;
  world.inventory.push(itemId);
  return true;
}

function removeItem(world, itemId) {
  const i = world.inventory.indexOf(itemId);
  if (i === -1) return false;
  world.inventory.splice(i, 1);
  return true;
}

function setToast(world, message, duration) {
  world.toast = message;
  world.toastUntil = world.elapsed + (duration == null ? TOAST_DURATION : duration);
}

function addJournal(world, text) {
  world.journal.push(text);
}

function pickLine(world, lines) {
  if (!lines || lines.length === 0) return "";
  if (lines.length === 1) return lines[0];
  return rngPick(world.rng, lines);
}

function shipBandText(world) {
  const d = world.shipDistance;
  if (d > 75) return "The ship is still far out, a prick of light beyond the headland.";
  if (d > 50) return "The ship is closing. Its running lights pitch with every wave.";
  if (d > 25) return "The ship is near the rocks now. You can hear its engines over the wind.";
  return "The ship is almost on the rocks. There is no more time to waste — only time to act.";
}

function missingLampParts(world) {
  const f = world.flags;
  const missing = [];
  if (!f.lampOiled) missing.push("oil in the reservoir");
  if (!f.lensFitted) missing.push("the spare lens fitted");
  if (!f.lensPolished) missing.push("the lens polished");
  return missing;
}

// Derive the quest stage from flags + inventory. Stage gates, in order:
// oil+matches -> 1, pipeGiven -> 2, crankTaken -> 3, lampLit -> 4,
// clockWound -> 5, shipTurned -> 6. syncQuest() writes it to world.quest.
export function deriveStage(world) {
  const f = world.flags || {};
  if (f.shipTurned || f.flareFired) return 6;
  if (f.clockWound) return 5;
  if (f.lampLit) return 4;
  if (f.crankTaken) return 3;
  if (f.pipeGiven) return 2;
  if (hasItem(world, "oilCan") && hasItem(world, "matches")) return 1;
  return 0;
}

function syncQuest(world) {
  world.quest = deriveStage(world);
  return world.quest;
}

// Shared success path for useItemOn / combineItems: count the item use,
// toast, journal, and re-derive the quest stage.
function succeed(world, message, journalText) {
  world.itemsUsed += 1;
  setToast(world, message);
  if (journalText) addJournal(world, journalText);
  syncQuest(world);
  return { ok: true, message };
}

function fail(world, message) {
  // A failed combination must answer in character on screen, never silently:
  // the toast is the response channel main.js draws, and main.js does not
  // display useItemOn()'s return value anywhere else.
  setToast(world, message);
  return { ok: false, message };
}

// ---------------------------------------------------------------------------
// createWorld / sceneOf / walkTo / update / hotspotAt
// ---------------------------------------------------------------------------
export function createWorld() {
  const flags = {};
  const keys = Object.keys(FLAG_DEFAULTS);
  for (let i = 0; i < keys.length; i++) flags[keys[i]] = FLAG_DEFAULTS[keys[i]];
  const world = {
    scene: "cottage",
    player: { x: 640, y: 560 },
    target: null,
    walking: false,
    inventory: [],
    selectedItem: null,
    flags,
    quest: 0,
    cogsFound: [],
    elapsed: 0,
    shipDistance: 100,
    dialogue: null,
    toast: "",
    toastUntil: 0,
    journal: [
      "Arrived at Marrow Bay in the storm. The great lamp is dark and a ship is coming in. Light the lamp before she reaches the rocks.",
    ],
    ended: false,
    endStats: null,
    itemsUsed: 0,
    dialoguesFound: 0,
    scenes: SCENES,
    taken: {},
    rng: createRng(hashSeed("marrow-bay")),
  };
  return world;
}

export function sceneOf(world) {
  return SCENES[world.scene] || SCENES.cottage;
}

export function walkTo(world, x, y) {
  const cx = Math.max(WALK_MIN_X, Math.min(WALK_MAX_X, x));
  const cy = Math.max(FLOOR_TOP, Math.min(FLOOR_BOTTOM, y));
  const dx = cx - world.player.x;
  const dy = cy - world.player.y;
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1) {
    world.target = null;
    world.walking = false;
    return;
  }
  world.target = { x: cx, y: cy };
  world.walking = true;
}

export function update(world, dtSeconds) {
  let dt = Number(dtSeconds);
  if (!isFinite(dt) || dt < 0) dt = 0;

  // Movement toward the walk target at WALK_SPEED px/s.
  if (world.target && world.walking) {
    const dx = world.target.x - world.player.x;
    const dy = world.target.y - world.player.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const step = WALK_SPEED * dt;
    if (dist <= step || dist === 0) {
      world.player.x = world.target.x;
      world.player.y = world.target.y;
      world.target = null;
      world.walking = false;
    } else {
      world.player.x += (dx / dist) * step;
      world.player.y += (dy / dist) * step;
    }
  }

  // Soft ship timer: 100 -> 0 across SHIP_TIME_SECONDS. Never a hard fail.
  world.elapsed += dt;
  world.shipDistance = Math.max(0, 100 - world.elapsed / (SHIP_TIME_SECONDS / 100));

  // Expire the toast.
  if (world.toast && world.toastUntil > 0 && world.elapsed >= world.toastUntil) {
    world.toast = "";
    world.toastUntil = 0;
  }
}

export function hotspotAt(world, x, y) {
  const scene = sceneOf(world);
  const spots = scene.hotspots || [];
  for (let i = 0; i < spots.length; i++) {
    const h = spots[i];
    // Taken things are gone from the scene.
    if (world.taken[h.id]) continue;
    // Hidden things stay hidden until their flag is set.
    if (h.requiresFlag && !world.flags[h.requiresFlag]) continue;
    if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) return h;
  }
  return null;
}

// ---------------------------------------------------------------------------
// takeItem / takeCog / fireFlare
// ---------------------------------------------------------------------------

// Take an item into the inventory. Returns a message string (interact()
// passes it straight through). Taking also marks the scene hotspot taken,
// toasts, journals, and re-derives the quest stage.
export function takeItem(world, itemId) {
  if (!itemId || !ITEMS[itemId]) {
    return "There's no such thing here to take.";
  }
  // The spare lens is hidden until Bram reveals it.
  if (itemId === "spareLens" && !world.flags.lensRevealed) {
    return "I can't see any spare lens here. Just the logbook shelf, and a floorboard that looks no different from any other floorboard.";
  }
  // The crank is Edda's to give, not mine to take.
  if (itemId === "crank" && !world.flags.eddaBlanketGiven) {
    return "The crank isn't lying around to be taken. Edda has it — and she'll only part with it if she's warm.";
  }
  if (hasItem(world, itemId)) {
    return "I already have the " + ITEMS[itemId].name + ". One is quite enough.";
  }
  addItem(world, itemId);
  world.taken[itemId] = true;

  let message;
  switch (itemId) {
    case "oilCan":
      message = "Taken: the Oil Can. Half full, heavy, and smelling of kerosene. The lamp's reservoir will drink this gladly.";
      addJournal(world, "Took the oil can from the cottage. The lamp's reservoir needs it.");
      break;
    case "matches":
      message = "Taken: the Matches. Waxed, dry, and fat-headed. One of these is going to wake the great lamp.";
      addJournal(world, "Took the matches. Kept dry in oilcloth — they'll strike even in this damp.");
      break;
    case "logbook":
      world.flags.logbookRead = true;
      message =
        "The Keeper's Logbook. Bram's hand, page after page — and there, underlined twice: the spare lens is hidden where no thief would look, and the clockwork only turns if it's wound with its own crank. The lens hint and the clockwork hint, written in the same careful hand.";
      addJournal(world, "Read the logbook: the spare lens is hidden in the cottage, and the clockwork needs its own crank to turn.");
      addJournal(world, "Logbook clue: oil the lamp, fit the lens, polish it, then light it — in that order.");
      break;
    case "lantern":
      world.flags.lanternTaken = true;
      message = "Taken: the Storm Lantern. Thick glass, steady flame — it'll keep a light on the stairs when the wind tries to kill it.";
      addJournal(world, "Took the storm lantern. Light for the tower stairs.");
      break;
    case "blanket":
      message = "Taken: the Wool Blanket. Heavy, grey, and still warm from the hearth. Someone on the shore needs this more than the chair does.";
      addJournal(world, "Took the wool blanket. Edda on the shore is freezing — this is for her.");
      break;
    case "pipe":
      message = "Taken: Bram's Pipe. Cold briar, packed bowl, waiting. Bram will talk properly once this is in his hand.";
      addJournal(world, "Took Bram's pipe from the shelf. He'll tell me where the spare lens is once he has it.");
      break;
    case "spareLens":
      world.flags.lensTaken = true;
      message = "The Spare Lens! Wrapped in sailcloth under the loose floorboard, exactly where Bram said. Flawless, heavy, and worth more than the whole cottage. Carry it like it's made of dawn.";
      addJournal(world, "Found the spare lens behind the logbook shelf. Now: oil the lamp, fit the lens, polish it, light it.");
      break;
    case "crank":
      world.flags.crankTaken = true;
      message = "Taken: the Brass Crank. It fits the clockwork winding socket — or so Edda swears, and Edda knows salvage when she sees it.";
      addJournal(world, "Got the brass crank from Edda. It fits the clockwork in the lamp room.");
      break;
    case "flare":
      message = "Taken: the Signal Flare. Red, dry in its tube, and loud with promise. One pull and the ship will see it for miles.";
      addJournal(world, "Took the signal flare from the shore path. It needs a match before it can be fired.");
      break;
    case "cloth":
      message = "Taken: the Polishing Cloth. Soft chamois, worn thin at the edges. It has shined a thousand lenses, and it's about to shine one more.";
      addJournal(world, "Took the polishing cloth. The spare lens will need it once it's fitted.");
      break;
    case "cog":
      message = "Taken: a Brass Cog. Small, sharp-toothed, and clearly one of the clockwork's lost teeth.";
      addJournal(world, "Found a brass cog (" + world.cogsFound.length + " of 3). The clockwork lost three teeth around the bay.");
      break;
    default:
      message = "Taken: the " + ITEMS[itemId].name + ".";
      break;
  }
  setToast(world, message);
  syncQuest(world);
  return message;
}

// Taking one of the three scattered brass cogs. The hotspot id (cog1/2/3)
// is tracked separately from the shared "cog" inventory item.
function takeCog(world, cogId) {
  if (world.cogsFound.indexOf(cogId) !== -1) {
    return "I already picked that cog up. It's in my pack with the others.";
  }
  world.cogsFound.push(cogId);
  world.taken[cogId] = true;
  if (!hasItem(world, "cog")) addItem(world, "cog");
  const n = world.cogsFound.length;
  let message;
  if (n === 1) {
    message = "A brass cog, half-buried and gleaming. One of the clockwork's lost teeth — there are two more scattered around the bay, if the stories are true.";
  } else if (n === 2) {
    message = "A second brass cog! Two of the clockwork's three lost teeth, back in my pack. One more, somewhere, and the set is complete.";
  } else {
    message = "The third brass cog! The whole set — three lost teeth of the clockwork, found. Bram will want to see these when the storm breaks.";
  }
  addJournal(world, "Found brass cog " + n + " of 3 (" + cogId + ").");
  setToast(world, message);
  return message;
}

// Firing the lit flare: the ending trigger. Shared by useItemOn() and
// interact() so both paths (shore signal point, lamp room storm window)
// end the game the same way.
function fireFlare(world, fromWhere) {
  world.flags.flareFired = true;
  world.flags.shipTurned = true;
  world.itemsUsed += 1;
  const message =
    "The flare screams up into the storm — red, bright, impossible to miss " + fromWhere +
    ". And out on the water, the ship's lights swing. She's turning. She's turning away from the rocks, turning for the harbour mouth.";
  setToast(world, message, 8);
  addJournal(world, "Fired the signal flare. The ship saw it over the rocks and turned for harbour.");
  syncQuest(world);
  startEnding(world);
  return message;
}

// ---------------------------------------------------------------------------
// interact(world, hotspotId) -> message string
// Walking is handled by main.js calling walkTo() first; interact() acts
// immediately for logic purposes. Unknown ids get a Wren line, never silence.
// ---------------------------------------------------------------------------
export function interact(world, hotspotId) {
  if (!hotspotId) return "Wren looks around. Wind, rain, and work to do — in that order.";
  const scene = sceneOf(world);
  const spots = scene.hotspots || [];
  let hotspot = null;
  for (let i = 0; i < spots.length; i++) {
    if (spots[i].id === hotspotId) { hotspot = spots[i]; break; }
  }
  // Talking to an NPC who lives in another scene is not possible, but the
  // input layer may still send the id — answer in character, not with a crash.
  if (!hotspot) {
    if (hotspotId === "npc-bram") return "Bram is in the cottage, by the fire. I have to be there to talk to him.";
    if (hotspotId === "npc-edda") return "Edda is on the shore, by the rowboat. I have to be there to talk to her.";
    return "There's nothing like that here. The storm, maybe — but the storm isn't answering questions tonight.";
  }

  switch (hotspot.kind) {
    case "exit": {
      const to = hotspot.to;
      if (!to || !SCENES[to]) return "That way is shut against the storm. I'll have to go another way.";
      const entry = (ENTRY_POINTS[to] && ENTRY_POINTS[to][hotspotId]) ||
        (ENTRY_POINTS[to] && ENTRY_POINTS[to].default) || { x: 640, y: 560 };
      world.scene = to;
      world.player.x = entry.x;
      world.player.y = entry.y;
      world.target = null;
      world.walking = false;
      const text = SCENE_ENTER_TEXT[to] || SCENES[to].name;
      setToast(world, SCENES[to].name, 3);
      addJournal(world, "Went to the " + SCENES[to].name + ".");
      return text;
    }
    case "talk": {
      talkTo(world, hotspot.npc);
      const d = world.dialogue;
      if (d && d.lines && d.lines.length > 0) return d.lines[0].who + ": " + d.lines[0].text;
      return "They look at me, waiting.";
    }
    case "take": {
      if (world.taken[hotspotId]) return "There's nothing left to take there.";
      if (hotspot.cogId) return takeCog(world, hotspot.cogId);
      if (hotspot.requiresFlag && !world.flags[hotspot.requiresFlag]) {
        return "There's nothing there to take. Just floorboards, and dust, and the smell of old wood.";
      }
      return takeItem(world, hotspot.itemId || hotspotId);
    }
    case "look": {
      const text = pickLine(world, LOOK_TEXT[hotspotId]);
      if (text) { setToast(world, text); return text; }
      if (hotspotId === "ship") { const t = shipBandText(world); setToast(world, t); return t; }
      const dflt = "I look, and the storm looks back. Nothing new — just Marrow Bay, being Marrow Bay.";
      setToast(world, dflt);
      return dflt;
    }
    case "use": {
      // Toast the answer: main.js does not display interact()'s return
      // value, so look/use responses would otherwise be invisible.
      const msg = interactUse(world, hotspotId);
      setToast(world, msg);
      return msg;
    }
    default:
      return "Wren considers it, then thinks better of it. The ship is waiting.";
  }
}

// The "use" fixtures: lens assembly, great lamp, clockwork, storm window,
// signal point. Each one answers with its current state and, where the
// puzzle allows it, performs the action.
function interactUse(world, hotspotId) {
  const f = world.flags;
  switch (hotspotId) {
    case "lensAssembly": {
      if (!f.lensFitted) {
        return "The lens assembly stands empty, its brass cradle open like a hungry mouth. The great lens is cracked — I need the spare lens, fitted here, before anything else will matter.";
      }
      if (!f.lensPolished) {
        return "The spare lens sits in the assembly, fitted true — but dull with salt and storage. It needs the polishing cloth before it can throw a beam worth having.";
      }
      return "The lens gleams in its cradle, polished bright enough to see my own worry in it. Fit, polished, and ready for the lamp to burn behind it.";
    }
    case "greatLamp": {
      if (f.lampLit) {
        return "The great lamp burns — a steady, golden heart behind the polished lens. The beam sweeps the sea like a hand reaching out. It's lit. It's really lit.";
      }
      const missing = missingLampParts(world);
      if (missing.length > 0) {
        return "The great lamp is dark. Before it will burn, it still needs " + missing.join(" and ") +
          ". Use the oil can on it, fit the spare lens, polish it with the cloth — then a match.";
      }
      return "The lamp is oiled, the lens is fitted and polished. All it needs now is a match — use the matches on the great lamp and she'll catch.";
    }
    case "clockwork": {
      if (!f.crankFitted) {
        return "The clockwork sits still and silent, its winding socket empty. It needs its crank — a brass crank, fitted here — before it will turn the lens at all.";
      }
      if (!f.clockWound) {
        world.flags.clockWound = true;
        setToast(world, "The clockwork catches — gears, springs, and thirty years of patience — and the beam begins its slow sweep across the sea.");
        addJournal(world, "Wound the clockwork. The beam is sweeping the sea now.");
        syncQuest(world);
        return "I put my back into the crank and the clockwork resists — then gives, all at once, with a sound like a waking animal. Gears catch, springs sing, and the great lens begins its slow turn. The beam is sweeping the sea.";
      }
      return "The clockwork turns steadily, ticking like a slow heartbeat. The beam sweeps the bay, out and back, out and back — exactly as a lighthouse should.";
    }
    case "stormWindow": {
      if (f.flareLit && !f.flareFired) {
        return fireFlare(world, "from the lamp room window, high above the rocks");
      }
      if (f.flareFired) {
        return "Through the storm window, the ship is turning for harbour, her lights steady now. The flare did its work.";
      }
      return pickLine(world, LOOK_TEXT.stormWindow) + " " + shipBandText(world);
    }
    case "signalPoint": {
      if (f.flareLit && !f.flareFired) {
        return fireFlare(world, "from the signal point at the top of the path, high over the rocks");
      }
      if (f.flareFired) {
        return "From the signal point, the ship is turning for harbour. The flare's red glow is fading over the rocks, and the beam is sweeping after her.";
      }
      if (!f.flareLit && hasItem(world, "flare")) {
        return "The signal point — the highest ground on the cliff. The flare in my pack isn't lit yet, though. Combine it with the matches first, then fire it from here.";
      }
      return pickLine(world, LOOK_TEXT.signalPoint) + " " + shipBandText(world);
    }
    default:
      return "Nothing to do with that here. The lamp, the lens, the clockwork — those are the things that matter.";
  }
}

// ---------------------------------------------------------------------------
// useItemOn(world, itemId, targetId) -> { ok, message }
// Combining rules (at least these 8, all working):
//   1. pipe + npc-bram -> pipeGiven, lensRevealed, quest -> 2
//   2. oilCan + greatLamp -> lampOiled (lamp room)
//   3. spareLens + lensAssembly -> lensFitted (either order vs oiling)
//   4. cloth + lensAssembly (after fitted) -> lensPolished
//   5. matches + greatLamp -> lampLit, ONLY if oiled + fitted + polished
//   6. blanket + npc-edda -> eddaBlanketGiven, crank to inventory
//   7. crank + clockwork -> crankFitted; interact(clockwork) -> clockWound
//   8. flare + matches (combineItems) -> flareLit; flare on shipLights /
//      stormWindow / signalPoint while lit -> flareFired, shipTurned, ending
// Also: lantern + matches -> lanternLit (cosmetic); oilCan + lantern ->
// lanternFilled. Wrong combos return { ok:false, message } with an
// in-character Wren line — never silent.
// ---------------------------------------------------------------------------
export function useItemOn(world, itemId, targetId) {
  const f = world.flags;
  if (!itemId || !ITEMS[itemId]) {
    return fail(world, "I don't have anything like that to use.");
  }
  if (!targetId) {
    return fail(world, "Use the " + ITEMS[itemId].name + " on what? Point me at something, and I'll try it.");
  }
  if (!hasItem(world, itemId)) {
    return fail(world, "I don't have the " + ITEMS[itemId].name + ". I can't use what I don't carry.");
  }

  // Inventory + inventory targets route through combineItems, so
  // flare+matches, cloth+spareLens, oilCan+lantern and lantern+matches all
  // work whether the player drags one item onto the other or onto a fixture.
  if (ITEMS[targetId] && hasItem(world, targetId)) {
    return combineItems(world, itemId, targetId);
  }
  if (ITEMS[targetId] && !hasItem(world, targetId)) {
    return fail(world, "I don't have the " + ITEMS[targetId].name + " either. I need to be carrying both to put them together.");
  }

  switch (targetId) {
    case "npc-bram": {
      if (world.scene !== "cottage") {
        return fail(world, "Bram isn't here. He's in the cottage, by the fire, waiting for his pipe like the sea waits for the tide.");
      }
      if (itemId === "pipe") {
        if (f.pipeGiven) return fail(world, "Bram already has his pipe — he's puffing away happily. He told me where the spare lens is. Time to go and find it.");
        f.pipeGiven = true;
        f.lensRevealed = true;
        removeItem(world, "pipe");
        return succeed(
          world,
          "Bram takes the pipe like it's a long-lost friend, packs it, lights it, and breathes out a cloud of pure contentment. \"Behind the logbook shelf,\" he says. \"Loose floorboard, third from the wall. The spare lens is yours now, girl.\"",
          "Gave Bram his pipe. He revealed the spare lens: behind the logbook shelf, loose floorboard."
        );
      }
      if (itemId === "blanket") return fail(world, "Bram waves the blanket away. \"I'm warm enough, girl. That blanket belongs on someone who's freezing — and that someone is out on the shore.\"");
      if (itemId === "matches") return fail(world, "Bram eyes the matches, then his pipe. \"Light it yourself, girl — I can still strike a match. I just can't climb a shelf.\"");
      if (itemId === "oilCan") return fail(world, "\"Oil is for the lamp, not for old men,\" Bram says, without looking up. \"Save it. She'll need every drop.\"");
      if (itemId === "logbook") return fail(world, "Bram taps the logbook. \"That's my whole life in there, girl. Read it if you like — but don't go using it as a coaster.\"");
      return fail(world, "Bram looks at the " + ITEMS[itemId].name + ", then at me, then back at his empty pipe hand. \"That's not my pipe, girl.\"");
    }

    case "npc-edda": {
      if (world.scene !== "shore") {
        return fail(world, "Edda isn't here. She's on the shore, by the rowboat, shivering in the wind.");
      }
      if (itemId === "blanket") {
        if (f.eddaBlanketGiven) return fail(world, "Edda is already wrapped in the blanket, warm as toast. She doesn't need a second one — and I don't have a second one.");
        f.eddaBlanketGiven = true;
        removeItem(world, "blanket");
        addItem(world, "crank");
        f.crankTaken = true;
        return succeed(
          world,
          "I wrap the wool blanket around Edda's shoulders, and she stops shivering almost at once. \"Thank you,\" she breathes — and presses a brass crank into my hand. \"Found it in the rowboat. It's yours. Go wind your light, keeper.\"",
          "Gave Edda the blanket. She gave me the brass crank from the rowboat."
        );
      }
      if (itemId === "flare") return fail(world, "Edda shakes her head. \"Don't wave that at me — fire it at the sky, when it's lit, from the top of the path. That's who it's for.\"");
      if (itemId === "lantern") return fail(world, "\"Keep your lantern, keeper,\" Edda says through chattering teeth. \"What I need is something warm to wrap around me, not something bright to look at.\"");
      if (itemId === "pipe") return fail(world, "Edda looks at the pipe, then at me. \"I'm freezing, not bored. Save it for Bram — he'll want it back.\"");
      return fail(world, "Edda looks at the " + ITEMS[itemId].name + " and shakes her head. \"Warmth, keeper. That's the only currency I take tonight.\"");
    }

    case "greatLamp": {
      if (world.scene !== "lampRoom") {
        return fail(world, "The great lamp is up in the lamp room. I need to be standing in front of it to work on it.");
      }
      if (itemId === "oilCan") {
        if (f.lampOiled) return fail(world, "The reservoir is already full — the oil glistens right up to the brim. Any more and I'd be mopping it off the floor.");
        f.lampOiled = true;
        removeItem(world, "oilCan");
        return succeed(
          world,
          "I pour the oil into the reservoir, slow and steady, till it glistens at the brim. The lamp drinks it down and waits — patient, dark, and ready for the rest.",
          "Oiled the great lamp. The reservoir is full."
        );
      }
      if (itemId === "matches") {
        if (f.lampLit) return fail(world, "The lamp is already burning, bright and steady. It doesn't need another match — it needs me to finish the job.");
        const missing = [];
        if (!f.lampOiled) missing.push("oil in the reservoir");
        if (!f.lensFitted) missing.push("the spare lens fitted");
        if (!f.lensPolished) missing.push("the lens polished");
        if (missing.length > 0) {
          return fail(
            world,
            "I strike the match — and stop. The lamp isn't ready. It still needs " + missing.join(" and ") +
              ". Lighting it now would be like striking a match in an empty room: a flash, and then dark again. Do it properly — oil, lens, polish, then match."
          );
        }
        f.lampLit = true;
        return succeed(
          world,
          "I strike the match, hold it steady against the wind, and touch it to the wick. The lamp catches — first a flicker, then a roar of gold — and the polished lens throws the beam out across the storm like a sunrise that answers to me. The great lamp is LIT.",
          "Lit the great lamp! The beam is out over the sea."
        );
      }
      if (itemId === "spareLens") return fail(world, "The lens doesn't go in the lamp itself — it goes in the lens assembly above it. Fit it there, then polish it, then light the lamp.");
      if (itemId === "cloth") return fail(world, "Polishing the lamp's brass won't light it. The cloth belongs on the lens, in the assembly — and only after the lens is fitted.");
      if (itemId === "crank") return fail(world, "The crank doesn't fit the lamp. It fits the clockwork, over by the wall — that's what turns the lens.");
      if (itemId === "flare") return fail(world, "No. The flare is for the sky, fired from the shore — not for setting fire to the lamp room. Use a match on the lamp, when it's ready.");
      return fail(world, pickLine(world, REFUSALS));
    }

    case "lensAssembly": {
      if (world.scene !== "lampRoom") {
        return fail(world, "The lens assembly is up in the lamp room. I need to be standing under it to work on it.");
      }
      if (itemId === "spareLens") {
        if (f.lensFitted) return fail(world, "The spare lens is already fitted, snug in its cradle. It doesn't need fitting twice — it needs polishing, then a lit lamp behind it.");
        f.lensFitted = true;
        removeItem(world, "spareLens");
        const note = f.lampOiled
          ? " The reservoir is already oiled, so all that's left is polish and a match."
          : " The reservoir is still dry, mind — oil it before you light anything, or the lens will be shining for nothing.";
        return succeed(
          world,
          "I lift the spare lens into the assembly, gentle as an egg into a nest. It settles into the cradle with a soft, certain click — square, true, and flawless." + note,
          "Fitted the spare lens into the lens assembly."
        );
      }
      if (itemId === "cloth") {
        if (!f.lensFitted) return fail(world, "There's no lens in the assembly to polish yet — just an empty brass cradle. Fit the spare lens first, then polish it.");
        if (f.lensPolished) return fail(world, "The lens is already polished bright enough to see my own worry in it. Any more polishing and I'd be rubbing the glass away.");
        f.lensPolished = true;
        return succeed(
          world,
          "I polish the lens in long, slow circles until the salt and the storage haze are gone and the glass is bright as a held breath. It shines. It really shines.",
          "Polished the spare lens. It shines like held breath."
        );
      }
      if (itemId === "oilCan") return fail(world, "Oil goes in the lamp's reservoir, below — not in the lens assembly. Pour it in the wrong place and I'll be cleaning brass till dawn.");
      if (itemId === "matches") return fail(world, "Don't strike a match in the lens assembly. The lens focuses light — a flame in there would be blinding, and useless. Light the lamp, below, when it's ready.");
      return fail(world, pickLine(world, REFUSALS));
    }

    case "clockwork": {
      if (world.scene !== "lampRoom") {
        return fail(world, "The clockwork is in the lamp room, by the wall. I need to be there to wind it.");
      }
      if (itemId === "crank") {
        if (f.crankFitted) return fail(world, "The crank is already fitted in the clockwork socket. Now use the clockwork itself and wind it — put your back into it.");
        f.crankFitted = true;
        removeItem(world, "crank");
        return succeed(
          world,
          "The crank slides into the clockwork socket like it was made for it — because it was. Edda's salvage, Bram's clockwork, my hands. It fits.",
          "Fitted the brass crank into the clockwork."
        );
      }
      if (itemId === "oilCan") return fail(world, "The clockwork doesn't want oil poured on it — it wants winding. Fit the crank, then wind it by using the clockwork itself.");
      return fail(world, "That doesn't belong in the clockwork. The clockwork takes one thing: its crank. Everything else is just something to lose in the gears.");
    }

    case "shipLights":
    case "signalPoint":
    case "stormWindow": {
      if (itemId === "flare") {
        if (f.flareFired) return fail(world, "The flare is already fired, and the ship is already turning. There's nothing left to signal — just a ship to watch come home.");
        if (!f.flareLit) {
          return fail(
            world,
            "The flare is still cold and unlit in my hand. It needs a match first — combine the flare with the matches — and then I can fire it from here, high over the rocks."
          );
        }
        const where = targetId === "stormWindow"
          ? "from the lamp room window, high above the rocks"
          : "from the signal point at the top of the path, high over the rocks";
        return { ok: true, message: fireFlare(world, where) };
      }
      if (itemId === "lantern") return fail(world, "The storm lantern is a fine light, but the ship is miles out — she'll never see it. She needs the red flare, fired high.");
      return fail(world, "That won't signal a ship. Only a lit flare, fired high, talks to a ship in a storm.");
    }

    case "lantern": {
      if (itemId === "matches") {
        if (f.lanternLit) return fail(world, "The storm lantern is already lit, burning steady behind its thick glass. It doesn't need another match.");
        f.lanternLit = true;
        return succeed(
          world,
          "I strike a match and touch it to the storm lantern's wick. It catches at once — a small, stubborn flame that the wind can't kill. Light for the stairs.",
          "Lit the storm lantern."
        );
      }
      if (itemId === "oilCan") {
        if (f.lanternFilled) return fail(world, "The lantern's reservoir is already full. Any more oil and I'd be wearing it.");
        f.lanternFilled = true;
        return succeed(
          world,
          "I top up the storm lantern's little reservoir with lamp oil. It'll burn for hours now — long enough for a whole storm of stair-climbing.",
          "Filled the storm lantern with oil."
        );
      }
      return fail(world, "That doesn't do anything useful to a lantern. A lantern wants oil, and then a match — in that order.");
    }

    case "matches": {
      // Matches as a target (dragging something onto the matches).
      if (itemId === "lantern") {
        if (f.lanternLit) return fail(world, "The storm lantern is already lit. It doesn't need another match.");
        f.lanternLit = true;
        return succeed(
          world,
          "I strike a match and touch it to the storm lantern's wick. It catches at once — a small, stubborn flame that the wind can't kill. Light for the stairs.",
          "Lit the storm lantern."
        );
      }
      if (itemId === "flare") return combineItems(world, "flare", "matches");
      return fail(world, "Striking a match on the " + ITEMS[itemId].name + " would just waste a good match. Save them for the lamp — and the flare.");
    }

    case "oilCan": {
      if (itemId === "lantern") {
        if (f.lanternFilled) return fail(world, "The lantern's reservoir is already full. Any more oil and I'd be wearing it.");
        f.lanternFilled = true;
        return succeed(
          world,
          "I top up the storm lantern's little reservoir with lamp oil. It'll burn for hours now — long enough for a whole storm of stair-climbing.",
          "Filled the storm lantern with oil."
        );
      }
      return fail(world, "Pouring oil on the " + ITEMS[itemId].name + " would just make a mess the storm would laugh at. Oil belongs in the lamp — and in the lantern.");
    }

    case "rowboat":
    case "tidePool":
    case "rocks":
    case "ship": {
      if (itemId === "oilCan") return fail(world, "Pouring lamp oil on the " + targetId + " would just poison the bay. The oil belongs in the lamp's reservoir.");
      if (itemId === "matches") return fail(world, "I'm not setting fire to the " + targetId + ". The only fires tonight are the lamp and the flare, and both of them have a job to do.");
      return fail(world, "The " + ITEMS[itemId].name + " doesn't belong on the " + targetId + ". Put it where it can do some good.");
    }

    default: {
      // Oil can on anything else / matches on anything else: sensible refusals.
      if (itemId === "oilCan") {
        return fail(world, "Pouring oil on the " + targetId + " would just make a mess. The oil belongs in the great lamp's reservoir — up in the lamp room.");
      }
      if (itemId === "matches") {
        return fail(world, "I'm not striking a match on the " + targetId + ". Matches are for the lamp — when it's ready — and for the flare. Nothing else tonight.");
      }
      return fail(world, pickLine(world, REFUSALS));
    }
  }
}

// ---------------------------------------------------------------------------
// combineItems(world, a, b) -> { ok, message }
// Inventory + inventory combinations (order-independent):
//   cloth + spareLens -> lensPolished
//   flare + matches   -> flareLit
//   oilCan + lantern  -> lanternFilled
//   lantern + matches -> lanternLit
// ---------------------------------------------------------------------------
export function combineItems(world, a, b) {
  const f = world.flags;
  if (!a || !b) return fail(world, "Combine what with what? I need two things in my hands to put them together.");
  if (!ITEMS[a] || !ITEMS[b]) return fail(world, "I can't combine those — one of them isn't even a thing I carry.");
  if (a === b) return fail(world, "The " + ITEMS[a].name + " combined with itself is just... the " + ITEMS[a].name + ". Twice as much of it, and no closer to a lit lamp.");
  if (!hasItem(world, a) || !hasItem(world, b)) {
    const missing = !hasItem(world, a) ? a : b;
    return fail(world, "I don't have the " + ITEMS[missing].name + ". I can't combine what I don't carry.");
  }

  const pair = [a, b].sort().join("+");

  if (pair === "cloth+spareLens") {
    if (f.lensPolished) return fail(world, "The spare lens is already polished bright. The cloth has done its work — put it away and light the lamp.");
    f.lensPolished = true;
    return succeed(
      world,
      "I wrap the spare lens in the polishing cloth and work it in slow circles until the salt and the storage haze are gone. The glass comes up bright as a held breath — polished, and ready to throw a beam.",
      "Polished the spare lens with the cloth."
    );
  }

  if (pair === "flare+matches") {
    if (f.flareLit) return fail(world, "The flare is already lit, hissing softly in its tube. Don't waste another match — fire it from the shore, high over the rocks.");
    f.flareLit = true;
    return succeed(
      world,
      "I strike a match and touch it to the flare's fuse. It catches with a hiss and a spit of red sparks — lit, and burning, and ready. Fire it from the signal point on the shore, high over the rocks, before it burns down.",
      "Lit the signal flare with a match. Fire it from the shore signal point."
    );
  }

  if (pair === "lantern+oilCan") {
    if (f.lanternFilled) return fail(world, "The lantern's reservoir is already full. Any more oil and I'd be wearing it.");
    f.lanternFilled = true;
    return succeed(
      world,
      "I top up the storm lantern's little reservoir with lamp oil. It'll burn for hours now — long enough for a whole storm of stair-climbing.",
      "Filled the storm lantern with oil."
    );
  }

  if (pair === "lantern+matches") {
    if (f.lanternLit) return fail(world, "The storm lantern is already lit, burning steady behind its thick glass. It doesn't need another match.");
    f.lanternLit = true;
    return succeed(
      world,
      "I strike a match and touch it to the storm lantern's wick. It catches at once — a small, stubborn flame that the wind can't kill. Light for the stairs.",
      "Lit the storm lantern."
    );
  }

  // Sensible in-character refusals for everything else, with a nudge toward
  // the combinations that do work.
  if (a === "oilCan" || b === "oilCan") {
    return fail(world, "Oil and the " + ITEMS[a === "oilCan" ? b : a].name + " don't go together. Oil belongs in the great lamp's reservoir — use the oil can on the lamp, up in the lamp room.");
  }
  if (a === "matches" || b === "matches") {
    return fail(world, "Striking a match on the " + ITEMS[a === "matches" ? b : a].name + " would just waste a good match. Matches are for the lamp — when it's ready — and for the flare. Nothing else tonight.");
  }
  if (a === "pipe" || b === "pipe") {
    return fail(world, "Bram's pipe doesn't combine with anything — it just wants to be in Bram's hand, lit and puffing. Use it on him.");
  }
  if (a === "blanket" || b === "blanket") {
    return fail(world, "The blanket doesn't combine with the " + ITEMS[a === "blanket" ? b : a].name + ". It wraps around one freezing person — Edda, on the shore. Use it on her.");
  }
  if (a === "crank" || b === "crank") {
    return fail(world, "The crank only fits one thing: the clockwork in the lamp room. Use it there, and then wind it.");
  }
  if (a === "cog" || b === "cog") {
    return fail(world, "The brass cog is a spare tooth of the clockwork — it doesn't combine with the " + ITEMS[a === "cog" ? b : a].name + ". Keep it safe; Bram will want the set when the storm breaks.");
  }
  return fail(world, pickLine(world, REFUSALS));
}

// ---------------------------------------------------------------------------
// Dialogue state: talkTo / advanceDialogue / chooseDialogue
// ---------------------------------------------------------------------------

// Open a conversation. Sets world.dialogue = { npc, lines, index: 0 },
// counts the conversation, and marks the NPC met. Returns the dialogue
// object (or null for an unknown NPC).
export function talkTo(world, npcId) {
  if (npcId !== "bram" && npcId !== "edda") {
    return null;
  }
  const lines = getDialogue(npcId, world);
  world.dialogue = { npc: npcId, lines, index: 0 };
  world.dialoguesFound += 1;
  if (npcId === "bram") world.flags.bramMet = true;
  if (npcId === "edda") world.flags.eddaMet = true;
  return world.dialogue;
}

// Advance the open dialogue by one line. Returns true when the dialogue
// just closed (lines exhausted), false when another line remains. With no
// dialogue open, returns true.
export function advanceDialogue(world) {
  if (!world.dialogue) return true;
  world.dialogue.index += 1;
  if (world.dialogue.index >= world.dialogue.lines.length) {
    world.dialogue = null;
    return true;
  }
  return false;
}

// Apply the player's choice on the current dialogue line: set its flag if
// any, splice its reply lines in after the current line, and advance onto
// the first reply line. Returns false when there is no dialogue, no
// choices on the current line, or the index is out of range.
export function chooseDialogue(world, choiceIndex) {
  if (!world.dialogue) return false;
  const lines = world.dialogue.lines;
  const i = world.dialogue.index;
  if (i < 0 || i >= lines.length) return false;
  const line = lines[i];
  if (!line.choices || choiceIndex < 0 || choiceIndex >= line.choices.length) return false;
  const selected = line.choices[choiceIndex];
  if (!selected) return false;

  // Dialogue-only flag (askedStorm, askedShip, ...). Puzzle-critical flags
  // are never set here — only useItemOn() changes those.
  if (selected.flag) world.flags[selected.flag] = true;

  // Normalise the reply: a string becomes one line from the NPC, an array
  // of line objects is spliced in as-is.
  let replyLines = [];
  if (Array.isArray(selected.reply)) {
    replyLines = selected.reply.slice();
  } else if (typeof selected.reply === "string" && selected.reply.length > 0) {
    const who = world.dialogue.npc === "bram" ? "Bram" : world.dialogue.npc === "edda" ? "Edda" : "Wren";
    replyLines = [{ who, text: selected.reply }];
  } else if (Array.isArray(selected.lines)) {
    replyLines = selected.lines.slice();
  }
  lines.splice(i + 1, 0, ...replyLines);
  world.dialogue.index = i + 1;
  return true;
}

// The currently showing dialogue line, or null. Convenience for render.
export function currentDialogueLine(world) {
  if (!world.dialogue) return null;
  const lines = world.dialogue.lines;
  const i = world.dialogue.index;
  if (i < 0 || i >= lines.length) return null;
  return lines[i];
}

// ---------------------------------------------------------------------------
// questStatus / gameScore / startEnding
// ---------------------------------------------------------------------------

// { stage, text } for the current quest stage. Re-derives from flags +
// inventory so world.quest and the returned stage can never disagree.
export function questStatus(world) {
  const stage = deriveStage(world);
  world.quest = stage;
  return { stage, text: QUEST_TEXTS[stage] };
}

// End-of-game score snapshot: elapsed time, items used, dialogues found,
// cogs collected.
export function gameScore(world) {
  return {
    time: world.elapsed,
    itemsUsed: world.itemsUsed,
    dialoguesFound: world.dialoguesFound,
    cogs: world.cogsFound.length,
  };
}

// Close the game out: ended = true, endStats snapshot, journal entry.
// Safe to call twice — the second call is a no-op.
export function startEnding(world) {
  if (world.ended) return;
  world.ended = true;
  world.endStats = gameScore(world);
  addJournal(
    world,
    "The ship turned. The lamp is lit, the beam is sweeping, and Marrow Bay endures. The night is won."
  );
}

// Wren's current thought (the Hint system), re-exported here so builders
// that only import world.js can still reach it.
export function hint(world) {
  return wrenThought(world);
}

// What is still missing before the lamp can be lit, as plain words.
// Convenience for the render layer's objective panel.
export function lampChecklist(world) {
  const f = world.flags;
  return [
    { id: "lampOiled", label: "Oil the lamp", done: !!f.lampOiled },
    { id: "lensFitted", label: "Fit the spare lens", done: !!f.lensFitted },
    { id: "lensPolished", label: "Polish the lens", done: !!f.lensPolished },
    { id: "lampLit", label: "Light the lamp", done: !!f.lampLit },
    { id: "clockWound", label: "Wind the clockwork", done: !!f.clockWound },
    { id: "flareFired", label: "Fire the signal flare", done: !!f.flareFired },
  ];
}

// Re-export the shared constants and dialogue helpers that other builders
// most often need alongside the world, so a single import covers the game.
export { WIDTH, HEIGHT, WALK_SPEED, SHIP_TIME_SECONDS, ITEMS, QUEST_TEXTS, SCENE_NAMES };
export { getDialogue, wrenThought };

// ---------------------------------------------------------------------------
// STORM_LOG — the storm watch log, kept hour by hour on the night the
// Meridian Star comes in. Bram writes it in the lamp room, between
// windings, in a hand that gets shakier as the night goes on.
// ---------------------------------------------------------------------------
export const STORM_LOG = [
  { hour: "Dusk", note: "The storm came in off the grey water, and the lamp went out, and the girl arrived, nineteen years old, asking what to do first. The logbook says: oil, lens, polish, match." },
  { hour: "First hour", note: "The oil is by the hearth, the matches are on the table, the blanket is by the door, and Bram's pipe is on the shelf. The girl took the oil and the matches, and then she took the pipe." },
  { hour: "Second hour", note: "The pipe is given, and the secret is told, and the spare lens is behind the logbook shelf, third board from the wall. The girl found it, and she is carrying it like it is made of dawn." },
  { hour: "Third hour", note: "Edda is freezing on the shore, and the blanket is around her shoulders, and the crank is in the girl's hand. The sea gives back what it takes, sooner or later, and usually in a rowboat." },
  { hour: "Fourth hour", note: "The lamp is oiled, the lens is fitted, the cloth is on the shore, and the girl is polishing the glass until she can see her own worry in it. One match, and the dark ends." },
  { hour: "Fifth hour", note: "The lamp is lit, and the beam is out over the sea, and the clockwork is wound, and the beam is sweeping, out and back, out and back, like a slow heartbeat." },
  { hour: "Sixth hour", note: "The flare is lit, and the girl is climbing to the signal point, high and red, over the rocks. The captain will see it, and he will turn. He has turned forty times before." },
  { hour: "Dawn", note: "The ship turned. The lamp is lit, the beam is sweeping, and Marrow Bay endures. The gulls are back, and the storm is broken, and the keeper's chair is hers when she is ready for it." },
  { hour: "After dawn", note: "The harbour-master wrote the Meridian Star in his log, in ink, and the schoolmistress cleared her corner for the piano, and the farmers fetched their grain, and the girl wrote it all down in the logbook, before she slept." },
  { hour: "The morning after", note: "Edda washed the blanket, and folded it, and brought it back to the cottage, and put it by the door, where it belongs, for the next sailor who washes up on these rocks. The lamp is lit. The bay endures." },
  { hour: "The week after", note: "The harbour-master came up the hill with a bottle and a handshake, and he said: the bay owes you a debt. The girl told him the bay owes her nothing, because the light is not a debt, it is a promise." },
  { hour: "The month after", note: "The glaziers came from the harbour, and they measured the cracked lens, and they shook their heads, and they wrote down a number, and Bram wrote it down too, and then he polished the spare, and the light went on burning." },
  { hour: "The year after", note: "The girl is the keeper now, and the chair is hers, and the logbook is hers, and the light is hers to keep. She counts the gulls, she counts the tides, she counts the ships, and she writes it all down, so the next keeper will know." },
  { hour: "Forty years on", note: "The keeper is old now, and her hands are stiff, and a girl of nineteen has climbed the hill in the middle of a proper storm, asking what to do first. The keeper smiles, and reaches for her pipe, and says: pipe first. Then the lens, then the lamp, then the sea." },
];
