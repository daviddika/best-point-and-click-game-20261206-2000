// dialogue.js — "The Last Light of Marrow Bay"
// All spoken dialogue for Bram and Edda, plus Wren's thoughts (the Hint
// system). Pure data + pure functions: no DOM, no network, no side effects.
//
// Line shape: { who: "Bram" | "Edda" | "Wren", text: string,
//               choices?: [{ label, reply, flag? }] }
//   - `who` is who speaks the line on screen.
//   - `choices` appear on the line that carries them; the player picks one
//     and chooseDialogue() (world.js) splices the choice's `reply` lines in
//     after the current line. `reply` may be a single string (one line from
//     the NPC) or an array of full line objects.
//   - `flag`, when present, is a dialogue-only flag stored in
//     world.flags (askedStorm, askedShip, askedLens, ...). Dialogue choices
//     never set puzzle-critical flags such as pipeGiven — those change only
//     through useItemOn(), so the puzzle state can never drift out of sync
//     with the inventory.
//
// getDialogue(npcId, world) returns a fresh array every call, so callers
// may mutate the returned lines freely.
//
// The story branches below quote the bay's written lore (lore.js): Bram
// reads from his own logbook, recites the keeper's creed and the storm
// verses, and tells the story of the Meridian Star; Edda tells her voyage,
// her crew, and what the flare means to sailors. Every branch is
// state-aware: Bram and Edda answer differently before and after the pipe
// is given, the lamp is lit, and the flare is fired.

import {
  KEEPER_LOG,
  KEEPER_LOG_ALL,
  SHIP_LORE,
  STORM_VERSES,
  STORM_VERSES_ALL,
  LIGHTKEEPER_CREED,
  BAY_SAYINGS,
  THE_GAP,
  HARBOUR_WAITING,
  CREED_NOTES,
} from "./lore.js";

function L(who, text, choices) {
  const line = { who, text };
  if (choices && choices.length > 0) line.choices = choices;
  return line;
}

function choice(label, reply, flag) {
  const c = { label, reply };
  if (flag) c.flag = flag;
  return c;
}

// ---------------------------------------------------------------------------
// BRAM — retired keeper, cottage. He will not talk business until he has
// his pipe, and he will not stop talking once he has it.
// ---------------------------------------------------------------------------

function bramFirstMeeting(world) {
  const hasPipe = world.inventory.indexOf("pipe") !== -1;
  const lines = [
    L("Bram", "Well. So the new apprentice finally made it up the hill. In the middle of a proper storm, no less."),
    L("Wren", "The lamp is dark, Bram. There's a ship coming in, and I don't know this light yet."),
    L("Bram", "Aye, she's dark. The old girl's been coughing all week, and tonight she gave up entirely. Cracked lens, dry reservoir, the works."),
    L("Wren", "Then tell me what to do. Fast, please. The ship won't wait for a lesson."),
    L("Bram", "Fast. Hah. Girl, I have sat in that chair for forty years and the sea has never once hurried for anybody."),
    L("Bram", "I'll tell you everything. But first — my pipe. I left it on the shelf, plain as your nose, and my hands are too stiff to climb up after it."),
    L("Wren", "Your pipe? Bram, there's a ship—"),
    L("Bram", "And there will be a ship tomorrow too, if the light is lit. A keeper thinks clear or a keeper thinks not at all. Pipe first. Then the lens, then the lamp, then the sea."),
  ];
  if (hasPipe) {
    lines.push(
      L("Wren", "Wait — I think I already have it. This pipe, on the shelf. Is this yours?"),
      L("Bram", "That's her. That's my girl. Hand it over and I'll tell you where the spare lens is hiding, and you'll want to hear it."),
      L("Bram", "Use the pipe on me, child. Don't just wave it about like a flag. Put it in my hand.")
    );
  } else {
    lines.push(
      L("Wren", "Where exactly did you leave it?"),
      L("Bram", "On the shelf above the logbook, where it always lives. Reach up, take it, bring it here. Even a storm can't hide a pipe from its own shelf."),
      L("Bram", "And while you're up there — mind the logbook. Everything I ever learned about this light is written in it, and most of it is written twice.")
    );
  }
  lines.push(
    L("Bram", "Now. What do you want to know while your feet are still dry?", [
      choice("Ask about the storm", [
        L("Bram", "Worst blow in ten years, and I have counted all ten. The wind is coming straight off the grey water, no land to slow it."),
        L("Bram", "It'll howl till dawn, then break like a fever. If the ship is still afloat by then, she'll make harbour on her own."),
        L("Wren", "And if she isn't?"),
        L("Bram", "Then we will have done everything we could, and the sea will have done what it does. But we are not there yet, girl."),
      ], "askedStorm"),
      choice("Ask about the ship", [
        L("Bram", "A coastal trader, by her lights. Three masts, deep laden, and a captain who trusts his charts more than his eyes."),
        L("Bram", "She's making for the gap between the headland and the rocks. Without the beam she'll read the cliff as open water."),
        L("Wren", "How long do we have?"),
        L("Bram", "Long enough to do it right, and not one minute longer than that. So stop asking and start fetching, eh?"),
      ], "askedShip"),
      choice("Ask about the lens", [
        L("Bram", "The great lens is cracked clean through — a hairline from the last gale, grown overnight like a weed."),
        L("Bram", "A cracked lens scatters the beam. You might as well light a candle and wave it at the sea."),
        L("Bram", "There's a spare. There is always a spare, and I hid it where no thief and no storm could find it. Pipe first, and I'll tell you where."),
        L("Wren", "You hid the spare lens and then forgot where?"),
        L("Bram", "I did not forget. I am simply a man who believes a secret is worth a pipe. Fetch it."),
      ], "askedLens"),
      choice("Ask about the storm of '98", bramStorm98(world), "askedStorm98"),
      choice("Ask about the keeper before you", bramPreviousKeeper(world), "askedTomas"),
      choice("Ask about the keeper's creed", bramTheCreed(world), "askedCreed"),
    ])
  );
  return lines;
}

function bramAfterPipe(world) {
  const lines = [
    L("Bram", "Ahh. There she is. That's better. That's a great deal better."),
    L("Wren", "You promised me the spare lens, Bram."),
    L("Bram", "And a promise from a man with a lit pipe is worth the paper it's written on. Listen close, girl."),
    L("Bram", "The spare lens is behind the logbook shelf. Loose floorboard, third from the wall. I hid it there the winter the wreckers came through."),
    L("Wren", "Behind the logbook? I've been staring at that shelf since I arrived."),
    L("Bram", "That's the point of a hiding place. If you could see it, so could they. Go on — the board lifts clean. The lens is wrapped in sailcloth."),
    L("Bram", "And mind how you carry it. It's the only spare in the bay, and if you drop it, we will be lighting candles and praying."),
  ];
  if (!world.flags.lensTaken) {
    lines.push(
      L("Wren", "Loose floorboard, behind the logbook shelf. Got it."),
      L("Bram", "And while you're at it, take the oil and the matches if you haven't. A lamp without oil is a paperweight, and a lamp without a match is a wish.")
    );
  } else {
    lines.push(
      L("Bram", "You found her. Good hands, girl. Now get up to the lamp room and do the work. Oil, lens, polish, match — in that order, and no skipping."),
      L("Wren", "Oil, lens, polish, match. I can remember that."),
      L("Bram", "Remember it with your hands, not your head. The sea doesn't care what you remember. It cares what you do.")
    );
  }
  lines.push(
    L("Bram", "Anything else before you go climbing stairs in a storm?", [
      choice("Ask about the storm", [
        L("Bram", "Still howling, still coming off the grey water. It'll break by dawn, but dawn is a long way off when a ship is on the rocks."),
        L("Bram", "Keep your lantern lit on the stairs. The wind gets in through the tower door and it loves to kill a flame."),
      ], "askedStorm"),
      choice("Ask about the ship", [
        L("Bram", "She's closer than she was. I can feel her engines through the floorboards — or maybe that's just my knees."),
        L("Bram", "Light the lamp and she'll see the beam ten miles out. Then she'll turn, and this will all be a story you tell one day."),
      ], "askedShip"),
      choice("Ask about the clockwork", [
        L("Bram", "Ah, the clockwork. The lamp doesn't just burn, girl — she turns. The clockwork turns the lens so the beam sweeps the sea."),
        L("Bram", "Without the winding, the beam would sit still and stare at one patch of water like a drunk. The crank for it went missing years ago."),
        L("Bram", "If you find a crank anywhere — in a boat, in a pocket, in the sea itself — bring it to the clockwork and wind her till she sings."),
      ], "askedCrank"),
      choice("Ask about the cracked lens", bramCrackedLens(world), "askedLensStory"),
      choice("Ask about the clockwork's maker", bramClockworkMaker(world), "askedVoss"),
      choice("Ask about the wreckers", bramWreckers(world), "askedWreckers"),
    ])
  );
  return lines;
}

function bramLampLit(world) {
  const lines = [
    L("Bram", "I can see the beam from here, girl. Through the window, over the hill — you did it. You actually did it."),
    L("Wren", "It's lit, Bram. The lamp is lit. But the beam isn't turning yet — the clockwork needs winding."),
    L("Bram", "Then wind it. The crank fits the socket on the side of the clockwork — one good turn and the gears will remember what they're for."),
    L("Bram", "Forty years I kept that light, and tonight a nineteen-year-old apprentice does it in one storm. The sea has a sense of humour, I'll give it that."),
  ];
  if (world.flags.clockWound) {
    lines.push(
      L("Bram", "And she's turning now. Listen — you can hear her. That slow sweep, like a heartbeat. That's the sound of a ship turning away from the rocks."),
      L("Wren", "Then it's nearly done?"),
      L("Bram", "Nearly. The flare, girl. Light it on the shore, high and red, so the captain sees it over the beam and knows the bay is watching him home.")
    );
  } else if (world.flags.crankFitted) {
    lines.push(
      L("Wren", "The crank is fitted. Now I just need to wind it."),
      L("Bram", "Use the clockwork again and put your back into it. She'll resist at first — she's old and stubborn, like me — and then she'll give.")
    );
  } else if (!world.flags.crankTaken) {
    lines.push(
      L("Wren", "I don't have a crank yet."),
      L("Bram", "Then find one. Ask the shore — the sea gives back what it takes, sooner or later, and usually in a rowboat.")
    );
  }
  lines.push(
    L("Bram", "Go on, then. The ship is waiting, and so is the dawn.", [
      choice("Ask about the ship", [
        L("Bram", "She's turning already, or she will be, the moment that beam sweeps across her bridge. A captain sees a sweeping beam and knows the light is manned."),
        L("Bram", "Finish the job with the flare and she'll be in harbour by morning, safe as houses."),
      ], "askedShip"),
      choice("Ask about the storm", [
        L("Bram", "Breaking, slowly. The wind has lost its edge. By the time that ship is in harbour, the rain will be a drizzle and the gulls will be back to complaining."),
      ], "askedStorm"),
      choice("Ask about the Meridian Star", bramMeridianStar(world), "askedMeridian"),
      choice("Ask about the gap and the rocks", bramTheGap(world), "askedGap"),
    ])
  );
  return lines;
}

function bramEnding(world) {
  return [
    L("Bram", "There she goes. Turning, turning — look at her go. The flare did it, girl. She saw it over the rocks and she turned."),
    L("Wren", "We did it. The lamp, the lens, the clockwork, the flare — all of it."),
    L("Bram", "You did it. I sat here with my pipe and told stories. You climbed the stairs and lit the dark."),
    L("Bram", "The keeper's chair is yours when you're ready, Wren. The bay will need a keeper who doesn't wait for permission to act."),
    L("Wren", "First, I'm going to sit down. Then I'm going to sleep for a week."),
    L("Bram", "Ha! Spoken like a true keeper. Welcome to Marrow Bay, apprentice. No — welcome home, Keeper."),
  ];
}

function bramDefault(world) {
  // Fallback Bram: lamp not lit yet, pipe already given, lens already taken.
  // Keeps the conversation useful instead of looping the greeting.
  const lines = [
    L("Bram", "Still here, girl? The lamp room is up the stairs, and the ship is not getting any further away."),
  ];
  if (!world.flags.lampOiled) {
    lines.push(L("Bram", "Oil first. The reservoir takes the whole can — don't be shy with it. A thirsty lamp is a dark lamp."));
  } else if (!world.flags.lensFitted) {
    lines.push(L("Bram", "Lens next. She sits in the assembly like an egg in a nest — gentle, square, and certain."));
  } else if (!world.flags.lensPolished) {
    lines.push(L("Bram", "Polish her now. A lens with salt on it is a window with mud on it. Shine her till you can see your own worry in her."));
  } else if (!world.flags.lampLit) {
    lines.push(L("Bram", "Then the match. Strike it steady, hold it to the wick, and don't flinch when she catches. She's been waiting all night to burn."));
  }
  lines.push(
    L("Wren", "Oil, lens, polish, match. I'm going."),
    L("Bram", "And Wren — if the wind takes the door, let it. Doors can be fixed. Ships cannot.", [
      choice("Ask about the storm", [
        L("Bram", "Still blowing, but you've got the measure of it now. Keep your feet wide on the stairs and your lantern close."),
      ], "askedStorm"),
      choice("Ask about the ship", [
        L("Bram", "Closer than I'd like, further than I feared. Light the lamp and she'll turn. That's the whole of it."),
      ], "askedShip"),
      choice("Ask him to read from the logbook", bramLogbookReading(world), "askedLogbook"),
      choice("Ask about the oil and the matches", bramOilLamp(world), "askedOilLamp"),
      choice("Ask about the apprentice who left", bramApprenticeJory(world), "askedJory"),
      choice("Ask about the sayings of the bay", bramBaySayings(world), "askedSayings"),
    ])
  );
  return lines;
}

// ---------------------------------------------------------------------------
// EDDA — washed ashore, freezing, on the Cliff Path. She has the crank.
// ---------------------------------------------------------------------------

function eddaFirstMeeting(world) {
  const hasBlanket = world.inventory.indexOf("blanket") !== -1;
  const lines = [
    L("Edda", "D-don't — don't come any closer. I don't know you, and I don't know this shore, and I am very cold and very done with tonight."),
    L("Wren", "Easy. I'm Wren, apprentice keeper at the lighthouse. You're on Marrow Bay. You're safe — or as safe as anyone is in this storm."),
    L("Edda", "Safe. I was on a boat. Then I was in the water. Then I was on these rocks, and the boat was — the boat was somewhere else."),
    L("Wren", "The rowboat up the path? Is that yours?"),
    L("Edda", "It was. It isn't much of a boat now. It isn't much of anything now."),
    L("Wren", "You're shivering. You need warmth before anything else — before talk, before the boat, before all of it."),
    L("Edda", "Warmth. Yes. Warmth would be — warmth would be a miracle, actually. I would trade a great deal for warmth right now."),
  ];
  if (hasBlanket) {
    lines.push(
      L("Wren", "I have a wool blanket. It's heavy, it's dry, and it's yours if you want it."),
      L("Edda", "You — you'd just give it to me? A stranger, in a storm, and you'd give me your blanket?"),
      L("Wren", "It's what the blanket is for. But you have to let me put it around you — use it on her, properly, or the wind will just take it."),
      L("Edda", "Then do it. Please. Before I forget what warm feels like.")
    );
  } else {
    lines.push(
      L("Edda", "If you have anything warm — anything at all — bring it. A blanket, a coat, a sail. I am not proud tonight. I am cold."),
      L("Wren", "There's a wool blanket in the cottage, by the door. I'll fetch it. Don't move — the rocks are slick and the tide is coming in."),
      L("Edda", "Hurry, keeper. I am trying very hard not to become a story the fishermen tell.")
    );
  }
  lines.push(
    L("Edda", "Ask me whatever you like. Talking keeps me awake, and awake is good.", [
      choice("Ask who she is", [
        L("Edda", "Edda. Edda Marlowe, out of Greyhook. I run cargo up and down this coast — or I did, until tonight."),
        L("Edda", "I know these waters. I know the rocks, I know the currents, and I still ended up on them. The storm didn't care what I knew."),
        L("Wren", "Greyhook is two days north. You came a long way to wash up here."),
        L("Edda", "The sea has a long arm and a short temper. But I'm alive, and the boat is — well. The boat is a story for later."),
      ], "askedEddaStory"),
      choice("Ask about the ship", [
        L("Edda", "The big one? The trader? I saw her lights before I went in the water. She's heading for the gap, and the gap is full of rocks."),
        L("Edda", "Without the lighthouse beam she'll never see the rocks till she's on them. You have to light that lamp, keeper. Whatever it takes."),
        L("Wren", "I'm trying. The lamp needs work first."),
        L("Edda", "Then work fast. That captain has a crew, and a crew has families, and families are waiting for a ship that doesn't know it's lost."),
      ], "askedShip"),
      choice("Ask about the rocks", [
        L("Edda", "The rocks under this cliff have eaten more ships than the whole of Greyhook harbour. They don't look like much — just black teeth in black water."),
        L("Edda", "At high tide they're covered. At low tide they grin. Tonight, with this sea running, they're hungry."),
        L("Wren", "Then the flare has to go up high, over them, where the ship can see it."),
        L("Edda", "High and red. Fire it from the top of the path and they'll see it for miles. I'll show you the spot, once I can feel my feet again."),
      ], "askedRocks"),
      choice("Ask about her voyage", eddaVoyage(world), "askedVoyage"),
      choice("Ask what the flare means to sailors", eddaFlareMeaning(world), "askedFlareMeaning"),
      choice("Ask about Greyhook", eddaGreyhook(world), "askedGreyhook"),
    ])
  );
  return lines;
}

function eddaAfterBlanket(world) {
  const lines = [
    L("Edda", "Oh. Oh, that's — that's warm. That's actually warm. I can feel my fingers again. I didn't think I'd feel my fingers again."),
    L("Wren", "Keep it around your shoulders. The wind will try to steal it — don't let it."),
    L("Edda", "You saved me a great deal of suffering tonight, keeper. I don't forget debts like that."),
    L("Edda", "Here. Take this — I found it in the rowboat, wedged under the thwart. A brass crank. I don't know what it winds, but it's heavy, and it's yours now."),
    L("Wren", "A crank? The clockwork in the lamp room needs a crank — this could be it."),
    L("Edda", "Then it's fate, or luck, or the sea paying me back for once. Either way, take it, and go wind your light."),
  ];
  if (world.flags.lampLit) {
    lines.push(
      L("Edda", "Is that the beam? There — sweeping over the water. You lit it. You actually lit it."),
      L("Wren", "It's lit, but it isn't turning yet. This crank is the last piece."),
      L("Edda", "Then go. Go wind it, and when the ship turns, come back and tell me, so I can stop holding my breath.")
    );
  } else {
    lines.push(
      L("Wren", "Thank you, Edda. Really. This crank might be the difference between a lit lamp and a dark one."),
      L("Edda", "Then don't stand here thanking me — go light it. I'll be right here, warm, watching the cliff for your beam.")
    );
  }
  lines.push(
    L("Edda", "Anything else? I'm warm now, I'm talking now, and I owe you answers.", [
      choice("Ask who she is", [
        L("Edda", "Edda Marlowe, out of Greyhook. Cargo runner, rock dodger, and — as of tonight — professional survivor."),
        L("Edda", "When this is over I'm going to write to my sister and tell her the lighthouse keeper of Marrow Bay is nineteen and fearless."),
      ], "askedEddaStory"),
      choice("Ask about the ship", [
        L("Edda", "She's still out there, still coming in. But now there's a keeper on the cliff with a plan, and that changes the arithmetic."),
        L("Edda", "Light the lamp, wind the clock, fire the flare — do all three and that captain will be telling this story in harbour tomorrow."),
      ], "askedShip"),
      choice("Ask about the rocks", [
        L("Edda", "Stay off them. That's the whole of my advice. The tide comes in fast here and the rocks don't care how brave you are."),
        L("Edda", "Fire your flare from the top of the path, not the bottom. Height is everything — the higher the flare, the further the ship sees it."),
      ], "askedRocks"),
      choice("Ask about her crew", eddaCrew(world), "askedCrew"),
      choice("Ask about the ship's cargo", eddaCargo(world), "askedCargo"),
      choice("Ask about the night she went in the water", eddaStormNight(world), "askedStormNight"),
    ])
  );
  return lines;
}

function eddaFlareReady(world) {
  return [
    L("Edda", "The beam is sweeping. I can see it from here — slow, steady, turning across the water like a hand reaching out."),
    L("Wren", "The lamp is lit and the clockwork is wound. All that's left is the flare."),
    L("Edda", "Then fire it high — they'll see it over the rocks. From the top of the path, red and bright, and hold it up till it burns out."),
    L("Wren", "What if the ship doesn't see it?"),
    L("Edda", "She'll see it. A red flare over a sweeping beam is the oldest sentence in the sailor's language, and it only ever means one thing: turn."),
    L("Edda", "Go on, keeper. Light the sky. I'll be right here, watching her turn."),
    L("Wren", "If she turns, I'll come back and we'll both watch her come into harbour.", [
      choice("Ask about the rocks", [
        L("Edda", "One last thing: fire from the signal point at the top of the path, not down by the water. The rocks eat light down there."),
        L("Edda", "High, red, and steady. That's how you talk to a ship."),
      ], "askedRocks"),
      choice("Ask about the ship", [
        L("Edda", "She's close now — close enough that the flare will be the brightest thing in her whole sky. Make it count."),
      ], "askedShip"),
      choice("Ask what is waiting in the harbour", eddaHarbourWaiting(world), "askedHarbour"),
      choice("Ask about the piano aboard the ship", eddaThePiano(world), "askedPiano"),
    ]),
  ];
}

function eddaEnding(world) {
  return [
    L("Edda", "She's turning! Look — there she goes, turning away from the rocks, turning for the harbour mouth."),
    L("Wren", "We did it. The lamp, the crank, the flare — all of it. She's safe."),
    L("Edda", "You did it, keeper. I just sat here being cold and holding a crank. You climbed a lighthouse in a storm and lit the dark."),
    L("Edda", "When I get back to Greyhook, I'm telling everyone about Marrow Bay. About the nineteen-year-old keeper who wouldn't let the sea win."),
    L("Wren", "Stay the night, Edda. The cottage is warm, Bram snores, and the storm will be gone by morning."),
    L("Edda", "I think I will. And Wren — thank you. For the blanket, and for the light, and for all of it."),
  ];
}

function eddaDefault(world) {
  // Edda is warm already, lamp not lit yet, no flare ready: keep her useful.
  const lines = [
    L("Edda", "I'm warm, I'm alive, and I'm watching the cliff for your beam. What do you need?"),
  ];
  if (!world.flags.lampLit) {
    lines.push(
      L("Edda", "The lamp, keeper. Oil, lens, polish, match — that's what Bram always says, or so I imagine. Old keepers all sound the same."),
      L("Wren", "Oil, lens, polish, match. I'm on it."),
      L("Edda", "And if you need anything from the shore — the flare, the cloth, anything in the rowboat — it's yours. The sea gave it to me, and I'm giving it to you.")
    );
  } else if (!world.flags.clockWound) {
    lines.push(
      L("Edda", "The beam is lit but it's not turning. That crank I gave you — it fits the clockwork, doesn't it?"),
      L("Wren", "It does. I just need to fit it and wind it."),
      L("Edda", "Then go wind it. I'll keep watch here and shout if the ship does anything foolish.")
    );
  }
  lines.push(
    L("Edda", "Go on. The ship is waiting.", [
      choice("Ask about the ship", [
        L("Edda", "Still coming in, still trusting a dark coast. Light the lamp and she'll learn the coast is manned after all."),
      ], "askedShip"),
      choice("Ask about the rocks", [
        L("Edda", "Black teeth, black water, and no mercy. Fire the flare high, from the top of the path, and the ship will see it over them."),
      ], "askedRocks"),
      choice("Ask about the blanket and the crank", eddaBlanketTrade(world), "askedBlanketTrade"),
      choice("Ask for the whole story of the rocks", eddaRocks(world), "askedRocksStory"),
    ])
  );
  return lines;
}

// ---------------------------------------------------------------------------
// BRAM STORY BRANCHES — long, state-aware stories Bram tells once he has
// his pipe (or once the lamp is lit). Each returns a fresh array of lines;
// nested choices let the player ask on. All of them quote lore.js.
// ---------------------------------------------------------------------------

function bramStorm98(world) {
  const lines = [
    L("Bram", "The storm of '98. Aye, girl. They call it that like it was a name, but I was here, and I know it was not a name. It was a week."),
    L("Bram", "Seven nights of wind that never dropped below a scream. Rain coming sideways. A sea that stood up on its hind legs and tried to climb the cliff."),
    L("Bram", "On the third night the beam went out — not the lamp, the beam. The clockwork jammed, a tooth broke off a gear, and the lens sat still and stared at one patch of water while the storm did its worst."),
    L("Bram", "I wound it by hand that night. An old man with a crank and a prayer, turning the lens a little at a time, all night, until my shoulders gave out at dawn."),
    L("Wren", "And the ship? The timber carrier?"),
    L("Bram", "Fifth night. She came in deep laden, her captain shouting at the dark, and I watched her lights come on toward the rocks and I could do nothing but keep the beam moving and pray she saw it."),
    L("Bram", "She did. She turned so late her wake crossed the outer teeth, and I have never been so glad to be wrong about a ship."),
    L("Bram", "On the seventh night the storm broke like a fever, and the gulls came back, and I sat in this chair and shook for an hour, and then I wrote it all down in the logbook."),
    L("Bram", "So the next keeper would know: the light is not a building, girl. It is a promise you keep with your hands, one winding at a time."),
  ];
  if (world.flags.lampLit) {
    lines.push(
      L("Bram", "And tonight you have done the same as I did in '98 — only faster, and with better knees. The beam is sweeping, the ship is turning, and the storm of '98 would be proud of you."),
      L("Wren", "I just did what the logbook said, Bram."),
      L("Bram", "Aye. And the logbook said it because I lived it. That is how this job works, girl. One keeper lives it, the next keeper reads it.")
    );
  } else {
    lines.push(
      L("Wren", "And tonight — is this storm as bad as '98?"),
      L("Bram", "Worse in some ways, kinder in others. The wind is the same wind. The difference is you, girl. In '98 I was alone. Tonight I am not.")
    );
  }
  lines.push(
    L("Bram", "Anything else you want to know about that week?", [
      choice("What did the logbook say about it?", [
        L("Bram", "It says what I just told you, only in a shakier hand. I wrote: the light is not a building, it is a promise you keep with your hands, one winding at a time."),
        L("Bram", "Read it yourself, when the storm breaks. The logbook is on the shelf, and it has outlasted three keepers. It will outlast me, too."),
        L("Wren", "I already read some of it. The storm of '98 is the longest entry in the book."),
        L("Bram", "Aye. The long nights make the long entries. The short nights make the short ones, and there are not many short nights in Marrow Bay."),
      ], "askedStorm98Log"),
      choice("Were you frightened?", [
        L("Bram", "Frightened? Girl, I was terrified. My hands shook so hard I could barely hold the crank, and my shoulders gave out at dawn, and I sat in this chair and shook for an hour."),
        L("Bram", "But frightened is not the same as stopped. I was frightened and I wound the clockwork anyway, because the ship did not care whether I was frightened. She only cared whether the beam was moving."),
        L("Wren", "I'm frightened tonight, Bram."),
        L("Bram", "Good. Then you are doing it right. A keeper who is not frightened on a night like this is a keeper who is not paying attention."),
      ], "askedStorm98Fear"),
      choice("What happened to the timber carrier?", [
        L("Bram", "She made harbour. Deep laden, timber from the northern forests, and a captain who never did thank me, because he never knew my name."),
        L("Bram", "That is the whole of the job, girl. You do the work, and the work does the saving, and you never get to see the faces of the people you save."),
        L("Wren", "Like the Meridian Star tonight."),
        L("Bram", "Exactly like her. Only tonight, you will get to see her turn, and that is more than I ever got in '98."),
      ], "askedStorm98Ship"),
    ])
  );
  return lines;
}

function bramPreviousKeeper(world) {
  const lines = [
    L("Bram", "Tomas. That was his name, and he was the keeper before me, and he was the one who told me the first rule of this light."),
    L("Bram", "The lamp is never yours, he said. You only hold it for the next keeper. Thirty-one years he kept it, through storms that took the roof and seas that took the boats, and he never once let it go dark on his watch."),
    L("Bram", "He had a gammy leg and a pipe that never went out, and he showed me the lamp once, the clockwork once, and the logbook once, and then he walked down the hill and never came back up it."),
    L("Bram", "He taught me to oil the reservoir before the storm, not during it. He taught me to polish the lens with a cloth, not a rag, and to hold the spare like it was made of dawn."),
    L("Bram", "He taught me the creed, and he made me say it back until I could say it without thinking, because on the night you need it, thinking is too slow."),
    L("Wren", "Where is he now?"),
    L("Bram", "Buried in the churchyard down the coast, under a stone that says KEEPER, and nothing else, because nothing else needed saying."),
    L("Bram", "When my time comes, girl, bury me beside him, and tell the next keeper what I am telling you now: the chair is hard, the nights are long, and the light is worth every minute of it."),
  ];
  if (world.flags.pipeGiven) {
    lines.push(
      L("Bram", "Tomas smoked a pipe like this one, you know. Same briar, same tobacco, same cloud of contentment. He would have liked you, girl. He liked keepers who asked what to do first instead of whether it would be hard."),
      L("Wren", "I'll try to be the kind of keeper he'd have liked."),
      L("Bram", "You already are. Now go and be it up in the lamp room, before the ship teaches us all a lesson.")
    );
  } else {
    lines.push(
      L("Wren", "Did Tomas ever have an apprentice like me?"),
      L("Bram", "He had me, and I was worse — slower, surlier, and twice as sure I knew better. He waited me out, the way the sea waits out a storm. You will have to wait me out too, I expect.")
    );
  }
  lines.push(
    L("Bram", "What else about old Tomas?", [
      choice("What was his first rule?", [
        L("Bram", "The lamp is never yours. You only hold it for the next keeper. That is the first rule, and it is the last rule, and everything in between is only the explanation."),
        L("Bram", "It means: do the work properly, even when nobody is watching, because the next keeper will inherit whatever you leave behind — a clean lens or a cracked one, a wound clock or a still one."),
        L("Wren", "Then I'd better leave it clean."),
        L("Bram", "Aye. And lit, if you can manage it."),
      ], "askedTomasRule"),
      choice("Did he ever lose a ship?", [
        L("Bram", "Not on his watch. Not one. Thirty-one years, and every ship that came for the gap found the beam waiting for it."),
        L("Bram", "He used to say the light was not for him, it was for the ships he would never meet, and the crews he would never know, and the families waiting in harbours he had never seen."),
        L("Wren", "That sounds like something you'd say."),
        L("Bram", "I stole it from him, the way he stole it from the keeper before him. The good lines get passed down, girl. That is how they survive."),
      ], "askedTomasShips"),
      choice("What did he think of the storm of '98?", [
        L("Bram", "He was already in the churchyard by '98, God rest him. But he would have laughed at it, the way he laughed at every storm — not because it was funny, but because if you do not laugh at a storm, you will cry at it instead."),
        L("Bram", "He taught me that too. A lamp that goes out at noon is funny, if you look at it right. A roof that goes in a mean wind is funny, if you have a bucket and a blanket and a prayer."),
        L("Wren", "Nothing about tonight feels funny, Bram."),
        L("Bram", "Not yet, girl. Wait till dawn. Dawn makes everything funny, if the ship is safe."),
      ], "askedTomasStorm"),
    ])
  );
  return lines;
}

function bramMeridianStar(world) {
  const lines = [
    L("Bram", "The Meridian Star. A coastal trader, three masts, deep laden, out of Greyhook and bound for the harbour. I have watched her lights for an hour now, and I know her by the way she pitches."),
    L("Bram", "Her captain is Ilya Sorren, and he has run this coast for twenty-two years without losing a ship, which is the kind of record that makes a man trust his charts more than his eyes."),
    L("Bram", "He has made the Greyhook run forty times, and forty times this light has shown him the gap, and forty times he has sailed through it without a second thought. Tonight is the forty-first time."),
    L("Wren", "What is she carrying?"),
    L("Bram", "Timber from the northern forests, forty tonnes of it, and sixty barrels of lamp oil, and two hundred sacks of seed grain for the spring planting, and twelve crates of glassware, and — would you believe it — a piano, bound for the harbour school."),
    L("Bram", "The school saved for three years to buy that piano. The cook aboard says a ship that carries a piano deserves to make harbour, and the crew have decided to take it personally if she does not."),
    L("Bram", "And the lamp oil, girl — think on that. A ship full of lamp oil, sailing toward a lighthouse whose lamp is dark. If she strikes the rocks, the oil will be in the sea before the crew is out of the water."),
    L("Wren", "How many aboard?"),
    L("Bram", "Five that I know of, likely more. Sorren, his first mate Dara Venn, the cook Pellam Rook, the bosun Merrick Hale, and a boy of seventeen on his first voyage — Tobin Ash. Dara has a sister in the harbour, and a letter in her pocket she meant to post in Greyhook."),
  ];
  if (world.flags.flareFired || world.flags.shipTurned) {
    lines.push(
      L("Bram", "And she turned, girl. She saw the beam, and she saw the flare, and she turned for the harbour mouth, and every barrel and sack and piano aboard her is safe because of what you did tonight."),
      L("Wren", "They'll be in harbour by morning."),
      L("Bram", "Aye. And the schoolmistress will clear a corner for that piano, and the farmers will fetch their grain, and Dara Venn will post her letter herself. That is what the light is for.")
    );
  } else if (world.flags.lampLit) {
    lines.push(
      L("Bram", "She is still out there, but she can see the beam now, sweeping across her bridge, and a captain who sees a sweeping beam knows the light is manned. Finish it with the flare, girl, and she will turn."),
      L("Wren", "The flare, high and red, from the top of the path."),
      L("Bram", "High and red. A red flare over a sweeping beam is the oldest sentence in the sailor's language, and it only ever means one thing: turn.")
    );
  } else {
    lines.push(
      L("Bram", "The storm has been shoving her inshore for six hours, a little at a time, the way a tide shoves a boat. She is making for the gap, and the gap is full of rocks, and without the beam she will read the cliff as open water."),
      L("Wren", "How long do we have?"),
      L("Bram", "Perhaps an hour before the sea makes the choice for her. Light the lamp, girl, and the choice becomes hers again.")
    );
  }
  lines.push(
    L("Bram", "What else about the Meridian Star?", [
      choice("Tell me about Captain Sorren", [
        L("Bram", "Fifty-four, grey at the temples, with a voice like a rusted hinge and a habit of tapping his charts with one finger while he thinks."),
        L("Bram", "He trusts the Meridian Star the way a rider trusts a good horse — completely, and a little too much. He has made this run forty times, and forty times the light was burning."),
        L("Bram", "Tonight he is holding his course, trusting his instruments, and waiting for a light that has not come. If the beam sweeps across his bridge, he will turn. He has turned forty times before."),
        L("Wren", "He only needs to see it once more."),
        L("Bram", "Exactly, girl. Once more is all it takes."),
      ], "askedSorren"),
      choice("Tell me about the crew", [
        L("Bram", "Dara Venn reads the weather the way other people read letters, and she was the first to say the light was dark — quietly, to the captain, the way you tell a man his house is on fire."),
        L("Bram", "Pellam Rook keeps the galley the way I keep the lamp: low, steady, and never quite out. He has already laid out the bread for the morning, because a cook who stops cooking has stopped believing the ship will make harbour."),
        L("Bram", "Merrick Hale is the bosun, and he will go over the side first if she strikes, because that is what a bosun does. And Tobin Ash is seventeen, on his first voyage, holding on with both hands and doing everything he is told."),
        L("Wren", "A boy's first storm."),
        L("Bram", "Aye. And if the light is lit, it will not be his last. That is the whole of it."),
      ], "askedStarCrew"),
      choice("Why is she so close to the rocks?", [
        L("Bram", "The wind, girl. Straight off the grey water, no land to slow it, shoving her toward the coast for six hours. Her captain has corrected for it, and corrected again, but a storm does not stop shoving because you have corrected for it."),
        L("Bram", "She is making for the gap, and the gap is two hundred paces of deep water between the headland and the outer teeth, and from the sea it looks like nothing — a stretch of dark water like any other."),
        L("Bram", "That is the danger of it. A captain who cannot see the light reads the cliff as open water, and the rocks as a shadow, and sails straight on. The beam draws the map on the water, again and again, until the ship is through."),
        L("Wren", "Then I'd better draw the map."),
        L("Bram", "You had better, girl. And quickly."),
      ], "askedStarRocks"),
    ])
  );
  return lines;
}

function bramCrackedLens(world) {
  const lines = [
    L("Bram", "The great lens. Aye, she is cracked clean through — a hairline from the last gale, grown overnight like a weed."),
    L("Bram", "I heard it happen, girl. A sound like a knuckle popping, small and final, in the middle of a quiet afternoon. I stood and looked at it for a long while, the way you look at a friend who has just told you bad news."),
    L("Bram", "That lens has thrown this beam for longer than I have been alive, through gales that tore the slates off the cottage roof and seas that came right up over the cliff path. It was the last gale that did it, I think — the wind got under the lamp room door and slammed it, and the whole assembly shuddered, and somewhere in that shudder the glass gave up a little of itself."),
    L("Bram", "A cracked lens scatters the beam. I have seen it with my own eyes: instead of one clean road of light, the sea gets a handful of broken pieces, none of them pointing where a captain needs them."),
    L("Wren", "So the lamp could burn all night and still save no one."),
    L("Bram", "Exactly. A half-working light is not half a light. It is no light at all, because a captain who sees a broken beam will trust it anyway, and trust in a broken beam is worse than no beam at all."),
    L("Bram", "That is why there is a spare, and that is why I hid it where no thief and no storm could find it — behind the logbook shelf, loose floorboard, third from the wall, wrapped in sailcloth."),
  ];
  if (world.flags.lensFitted) {
    lines.push(
      L("Bram", "And you fitted her, girl. Square and true, like an egg in a nest, and then you polished her until you could see your own worry in her. The spare is doing the work the great lens can no longer do."),
      L("Wren", "She shines, Bram. She really shines."),
      L("Bram", "Aye. And when the storm breaks, I will take the cracked lens down and I will keep it, because a lens that served this long deserves better than the scrap heap.")
    );
  } else if (world.flags.lensTaken) {
    lines.push(
      L("Wren", "I have the spare lens, Bram. It's heavy, and flawless, and I'm carrying it like it's made of dawn."),
      L("Bram", "Good hands, girl. Now get up to the lamp room and fit it in the assembly — gentle, square, and certain — and then polish it with the cloth before you light anything.")
    );
  } else if (world.flags.pipeGiven) {
    lines.push(
      L("Wren", "The spare lens is behind the logbook shelf. Loose floorboard, third from the wall. I'm going for it now."),
      L("Bram", "Mind how you carry it. It is the only spare in the bay, and if you drop it, we will be lighting candles and praying.")
    );
  } else {
    lines.push(
      L("Wren", "And the spare? Where is it?"),
      L("Bram", "Ah, now that is a secret, and a secret is worth a pipe. Fetch my pipe, girl, and I will tell you where the spare lens is hiding, and you will want to hear it.")
    );
  }
  lines.push(
    L("Bram", "What else about the lens?", [
      choice("Why hide the spare at all?", [
        L("Bram", "The wreckers, girl. They came through the bay one spring, the kind of men who pray for dark nights and broken ships, asking after the light and the lens and the clockwork, as if they were only curious travellers."),
        L("Bram", "I gave them tea and I gave them nothing else, and I watched them from the window until their boat was out of sight. That night I wrapped the spare in sailcloth and put it under the floorboard."),
        L("Bram", "A lighthouse keeps its spare the way a sailor keeps his knife: close, quiet, and never where a stranger would look. If you are reading this in the logbook, girl, the secret is yours to keep now."),
        L("Wren", "The wreckers are long gone, though."),
        L("Bram", "Aye, and good riddance to them. But the hiding place stays, because a good hiding place is worth keeping even after the danger is gone."),
      ], "askedLensHidden"),
      choice("Can the cracked lens be mended?", [
        L("Bram", "No, girl. Glass does not mend, not like wood and not like iron. Once the hairline is there, it only grows, a little more every gale, until the whole lens is a web of cracks."),
        L("Bram", "The harbour glaziers could cut a new one, given time and money, and neither of those is something a lighthouse has in plenty. For tonight, the spare is the lens. For tomorrow, we will write to the harbour and ask, nicely, and twice."),
        L("Wren", "And the cracked one?"),
        L("Bram", "I will keep it on the sill, where the light catches it. A lens that served this long deserves to be remembered, not thrown away."),
      ], "askedLensMend"),
      choice("How do you polish a lens?", [
        L("Bram", "Slow circles, girl, with the chamois cloth, and no shortcuts. You work the salt and the storage haze away until the glass is bright as a held breath."),
        L("Bram", "Tomas taught me: polish until you can see your own worry in it. If you can see your own face, the glass is clean enough to throw a beam. If you can only see salt and haze, polish it again."),
        L("Wren", "The cloth is on the shore, by the tide pools."),
        L("Bram", "Aye, and it has shined a thousand lenses, and it is about to shine one more. Fetch it, fit the lens first, and then polish. Fit, then polish — never the other way around."),
      ], "askedLensPolish"),
    ])
  );
  return lines;
}

function bramClockworkMaker(world) {
  const lines = [
    L("Bram", "Ah, the clockwork. The lamp does not just burn, girl — she turns. The clockwork turns the lens so the beam sweeps the sea, out and back, out and back, like a slow heartbeat."),
    L("Bram", "Without the winding, the beam would sit still and stare at one patch of water like a drunk, and the ship is never on that patch. A still beam is a wasted beam."),
    L("Bram", "The man who built it was Anselm Voss, from the north, with a cart full of brass and a head full of numbers. He stayed three months, ate at my table, slept in the spare room, and talked to the gears the way some men talk to horses — low and steady, like they might spook."),
    L("Bram", "He built this clockwork to turn a lens the size of a cartwheel with nothing but weights and teeth and patience, and when he left he gave me a tin of oil and a warning."),
    L("Bram", "Never force the crank, he said. Never let the gears run dry. And never, ever let a landsman wind it who does not know the difference between winding and wrenching."),
    L("Wren", "And the crank?"),
    L("Bram", "The crank he made fits one socket and one socket only, and it is the only key to this machine. I lost it years ago — the sea took it, or a gull took it, or I put it somewhere clever and forgot the cleverness — and I have wound the clockwork by hand ever since, a little at a time, like turning a millstone."),
    L("Bram", "If a crank ever comes back to this bay, girl, fit it gentle, wind it slow, and listen for the gears to remember what they are for. They will. Anselm built them to remember."),
  ];
  if (world.flags.clockWound) {
    lines.push(
      L("Bram", "And listen — you can hear her now. That slow sweep, like a heartbeat. The gears remembered, girl. Anselm would be proud, and so am I."),
      L("Wren", "She turns, Bram. The beam is sweeping the whole sea."),
      L("Bram", "Aye. Out and back, out and back, exactly as a lighthouse should. The clockwork is doing its work, and so are you.")
    );
  } else if (world.flags.crankFitted) {
    lines.push(
      L("Wren", "The crank is fitted. Now I just need to wind it."),
      L("Bram", "Use the clockwork again and put your back into it. She will resist at first — she is old and stubborn, like me — and then she will give, all at once, with a sound like a waking animal.")
    );
  } else if (world.flags.crankTaken) {
    lines.push(
      L("Wren", "I have the crank, Bram. Edda found it in the rowboat."),
      L("Bram", "Then it came back, after all these years, the way the sea gives back what it takes. Fit it gentle, girl. Anselm's crank, in Anselm's socket. It was made for that hole and no other.")
    );
  } else {
    lines.push(
      L("Wren", "Where would I even find a crank?"),
      L("Bram", "Ask the shore, girl. The sea gives back what it takes, sooner or later, and usually in a rowboat. And mind Edda — she has been picking over that wreck since she washed up, and she knows salvage when she sees it.")
    );
  }
  lines.push(
    L("Bram", "What else about the clockwork?", [
      choice("What happens if I wind it wrong?", [
        L("Bram", "If you force it, you will strip a tooth off a gear, and then the clockwork will jam, and then the beam will sit still, and then we will be back to winding it by hand, a little at a time, all night."),
        L("Bram", "Wind it slow, girl. Let the gears catch one at a time. You will feel it when she is ready — a little give, like a door opening, and then she will turn on her own."),
        L("Wren", "Slow and steady. Like the lamp."),
        L("Bram", "Like everything in this job, girl. Slow and steady, and the sea does the rest."),
      ], "askedCrankWrong"),
      choice("Why does the beam need to sweep at all?", [
        L("Bram", "Because the sea is wide and the ship is small, and a still beam only lights one patch of water. The sweep is what finds the ship — it crosses her bridge once in every turn, and for that one moment she can see the light, and the light can see her."),
        L("Bram", "Think of it like waving, girl. A hand held still is just a hand. A hand waving is a signal. The clockwork is what makes the lamp wave."),
        L("Wren", "And the flare is what makes it shout."),
        L("Bram", "Ha! Aye. The beam waves, and the flare shouts, and between the two of them the captain cannot help but listen."),
      ], "askedBeamSweep"),
      choice("Tell me about Anselm Voss", [
        L("Bram", "A quiet man, tall, with oil under his fingernails and a pencil behind his ear, always. He measured everything twice and wrote it down once, and he never once raised his voice, not even when a gear did not fit."),
        L("Bram", "He said a clockwork is a promise made of brass: you wind it, and it keeps the promise, and it does not ask for anything in return except oil and patience."),
        L("Bram", "He left on a grey morning, with his cart and his tools, and he never came back. But his clockwork is still here, still turning, still keeping its promise, forty years later. That is the kind of man he was."),
        L("Wren", "I hope he'd like what I did with it tonight."),
        L("Bram", "He would, girl. He would say: she winds it slow, she winds it true, and the gears remember. That is all he ever asked."),
      ], "askedVoss"),
    ])
  );
  return lines;
}

function bramWreckers(world) {
  const lines = [
    L("Bram", "The wreckers. Aye, girl, I will tell you about the wreckers, because a keeper who does not know the wreckers is a keeper who will feed them."),
    L("Bram", "They came through the bay one spring, the kind of men who pray for dark nights and broken ships. They came up the cliff path with their lanterns shuttered and their talk all smooth, asking after the light and the lens and the clockwork, as if they were only curious travellers."),
    L("Bram", "I gave them tea and I gave them nothing else, and I watched them from the window until their boat was out of sight. Men who ask after a lens are not travellers, girl. They are shoppers, and the lens is what they came to buy — or to take."),
    L("Bram", "That night I took the spare lens from its cradle in the lamp room and I wrapped it in sailcloth and I put it under the loose floorboard behind the logbook shelf, third from the wall, and I nailed the board down loose enough to lift and tight enough to look like every other board."),
    L("Bram", "A lighthouse keeps its spare the way a sailor keeps his knife: close, quiet, and never where a stranger would look."),
    L("Wren", "Did they come back?"),
    L("Bram", "They came back twice more, and twice more I gave them tea and nothing else, and the third time they did not come back at all, because there is nothing to steal in a lighthouse that is watched by a keeper who knows their game."),
    L("Bram", "They are long gone now, and good riddance to them. But the hiding place stays, because a good hiding place is worth keeping even after the danger is gone."),
  ];
  if (world.flags.lensTaken) {
    lines.push(
      L("Bram", "And you found it, girl, exactly where I hid it all those years ago. The wreckers never found it. The storm never found it. You found it, because I told you, and because you are the keeper now."),
      L("Wren", "I'll keep the secret, Bram. Third board from the wall."),
      L("Bram", "Aye. And one day you will tell it to the next keeper, the way I am telling it to you. That is how secrets survive in a lighthouse.")
    );
  } else if (world.flags.lensRevealed) {
    lines.push(
      L("Wren", "The spare lens is behind the logbook shelf, then. The wreckers never stood a chance."),
      L("Bram", "They did not, girl. Now go and lift that floorboard, and carry the lens like it is made of dawn, and do not drop it, because the wreckers are gone and the floor is the only danger left.")
    );
  }
  lines.push(
    L("Bram", "What else about those men?", [
      choice("What do wreckers do with a lens?", [
        L("Bram", "They sell it, girl. A lens like ours is worth more than the whole cottage, and there are men in the northern ports who will pay for a lens without asking where it came from, and without caring."),
        L("Bram", "Worse than that: a wrecker with a lens can build a false light, down on the rocks, to lure a ship in. A false light is the cruellest thing on this coast, because a captain who trusts it will sail straight onto the rocks believing he is sailing into harbour."),
        L("Wren", "That's monstrous."),
        L("Bram", "Aye. And that is why a keeper guards his lens the way a mother guards her child. It is not only glass, girl. It is trust, made solid."),
      ], "askedWreckerLens"),
      choice("How did you know they were wreckers?", [
        L("Bram", "By their questions, girl. A traveller asks where the harbour is. A wrecker asks where the lens is, and how the clockwork works, and whether the keeper sleeps soundly."),
        L("Bram", "And by their lanterns, shuttered tight, and by their boat, with no name on it, and by the way they looked at the tower — not up at it, the way a traveller does, but at it, the way a man looks at a shop window."),
        L("Wren", "You gave them tea."),
        L("Bram", "Aye. Tea costs nothing, and it tells you a great deal about a man, watching how he drinks it. They drank it fast, standing up, looking at the door. Honest men sit down for tea, girl. Remember that."),
      ], "askedWreckerTell"),
      choice("Are there still wreckers on this coast?", [
        L("Bram", "Fewer than there were, and none that I know of in Marrow Bay, not anymore. The harbour-master keeps a list, and the fishermen keep a watch, and a wrecker on this coast today would find the welcome a good deal colder than the tea I gave them."),
        L("Bram", "But the sea is wide, girl, and there will always be men who pray for dark nights. That is why the light matters, and why the spare stays hidden, and why a keeper never tells a stranger where the lens is."),
        L("Wren", "I'll remember, Bram."),
        L("Bram", "Good. Remember it the way you remember oil, lens, polish, match. It is the same kind of remembering."),
      ], "askedWreckerNow"),
    ])
  );
  return lines;
}

function bramTheCreed(world) {
  const lines = [
    L("Bram", "The creed, girl. Aye, I will teach you the creed, because Tomas taught it to me, and I made him wait until I could say it back without thinking."),
    L("Bram", "On the night you need it, thinking is too slow. You have to know it in your hands, the way you know oil, lens, polish, match."),
    L("Bram", "Listen, then. I will say it slow, and you will say it back: I keep the light, and the light keeps the bay."),
    L("Wren", "I keep the light, and the light keeps the bay."),
    L("Bram", "I oil the lamp before the storm, not during it. I polish the lens until I can see my own worry in it. I wind the clock, and I let the beam sweep the whole sea."),
    L("Wren", "I oil the lamp before the storm. I polish the lens until I can see my own worry in it. I wind the clock, and I let the beam sweep the whole sea."),
    L("Bram", "I do not wait for permission to act when a ship is on the rocks. I do the work with my hands, and I let the work do the saving."),
    L("Wren", "I do not wait for permission. I do the work with my hands, and I let the work do the saving."),
    L("Bram", "I remember the ships I will never meet, and the crews I will never know. Keep the light, and the light keeps you."),
    L("Wren", "I remember the ships I will never meet. Keep the light, and the light keeps you."),
    L("Bram", "Good. That is the whole of the oath, and the rest is only the explanation. Say it again tonight, on the stairs, when your legs are shaking, and it will hold you up."),
  ];
  if (world.flags.lampLit) {
    lines.push(
      L("Bram", "And you have kept it tonight, girl. The lamp is lit, the beam is sweeping, and the creed is not words anymore — it is a light on the water."),
      L("Wren", "Keep the light, and the light keeps you."),
      L("Bram", "Aye. And the bay, and the ship, and everyone aboard her. That is what the creed means, when it is lit.")
    );
  } else {
    lines.push(
      L("Wren", "I'll say it on the stairs, Bram. All the way up."),
      L("Bram", "Do that, girl. And say the verses too, if the creed runs out. One foot, then the other, then the door — the lamp is dark and the sea is sore.")
    );
  }
  lines.push(
    L("Bram", "What do you want to know about the creed?", [
      choice("Why say it without thinking?", [
        L("Bram", "Because on the night you need it, thinking is too slow. When the storm is beating on the glass and the ship is on the rocks, you do not have time to think about what a keeper does. You have to know it, the way your feet know the stairs."),
        L("Bram", "Tomas made me say it back a hundred times, until I could say it in my sleep, and I thought he was being cruel. Then the storm of '98 came, and I said it on the stairs, and it held me up, and I understood."),
        L("Wren", "I'll say it a hundred times, Bram."),
        L("Bram", "You will not need a hundred, girl. You have already said it twice, and you said it like you meant it."),
      ], "askedCreedThink"),
      choice("What does the last line mean?", [
        L("Bram", "Keep the light, and the light keeps you. It means: tend the lamp and the lamp will tend the bay, and the bay will tend you, because a bay with a working light is a bay with ships coming in, and ships coming in means work, and food, and a roof that stays on."),
        L("Bram", "Neglect the lamp and the bay neglects you, and it will not even be unkind about it. It will simply forget you. That is the bargain, girl, and it is a fair one."),
        L("Wren", "Then I'll keep the bargain."),
        L("Bram", "Aye. And the bargain will keep you. That is how it works."),
      ], "askedCreedLast"),
      choice("Teach me a storm verse too", [
        L("Bram", "A verse, is it? Aye, I will teach you one. Tomas taught me this one, and I have said it on the stairs a thousand times:"),
        L("Bram", "One foot, then the other, then the door, the lamp is dark and the sea is sore, the wind may howl and the rain may pour, but I have climbed this stair before."),
        L("Wren", "One foot, then the other, then the door..."),
        L("Bram", "Good. And when that one runs out, there are more in the logbook — the beam, the rocks, the flare, the clockwork, the gull's bargain, and dawn. Say them all, girl, if the night is long enough. They were written for nights like this."),
      ], "askedCreedVerse"),
    ])
  );
  return lines;
}

function bramThreeShips(world) {
  const lines = [
    L("Bram", "Three ships in one night. Aye, girl, that was a night. I have never been so tired, nor so proud, and I have never forgotten a minute of it."),
    L("Bram", "The first was a fishing boat out of the north, her engine dead, her crew bailing with buckets and shouting at the dark. The beam found her, and she followed it in like a child following a candle down a hall."),
    L("Bram", "The second was a coal barge, low in the water, her captain too proud to turn back and too tired to turn right. The beam swept across her bridge and she turned, and I saw her running lights swing away from the rocks like a door closing."),
    L("Bram", "The third I never saw at all, only her lights, far out, holding steady on the line the beam draws for them. Three ships, one night, one lamp, one keeper, one match."),
    L("Bram", "I write that down in the logbook because on the bad nights — and there are bad nights, when the oil runs low and the wind gets in and the lens fogs — I read that entry and I remember what the light is for."),
    L("Bram", "It is not for me. It is for the ships I will never meet, and the crews I will never know, and the families waiting in harbours I have never seen. That is the whole of the job, and it is enough."),
    L("Wren", "Three ships, and you never learned a single name aboard any of them."),
    L("Bram", "Not one, girl. And I remember them anyway. That is the bargain, and it is a fair one."),
  ];
  if (world.flags.shipTurned) {
    lines.push(
      L("Bram", "And tonight you have added a fourth ship to my count — or rather, a first ship to yours. The Meridian Star, turned away from the rocks, bound for the harbour, with a piano aboard and a boy of seventeen on his first voyage."),
      L("Wren", "Will I remember her the way you remember those three?"),
      L("Bram", "You will, girl. You will write her in the logbook, and you will read it on the bad nights, and it will hold you up, the way those three have held me up for all these years.")
    );
  } else if (world.flags.lampLit) {
    lines.push(
      L("Bram", "Tonight the Meridian Star is your first ship, girl. She is out there, and the beam is sweeping, and she will see it, and she will turn, and one day you will tell a girl of nineteen about her, the way I am telling you about my three."),
      L("Wren", "Then I'd better finish the job, Bram. The flare, high and red."),
      L("Bram", "Aye. Finish it, girl, and make it a story worth telling.")
    );
  } else {
    lines.push(
      L("Wren", "Three ships in one night. And tonight, just one ship — but she needs the lamp just as much."),
      L("Bram", "Aye, girl. One ship or three, the lamp does not count. It only burns. Go and light it, and let the Meridian Star be the first ship in your own logbook.")
    );
  }
  lines.push(
    L("Bram", "What else about that night?", [
      choice("Which ship was the hardest to save?", [
        L("Bram", "The coal barge, girl. The fishing boat wanted to be saved, and the third ship only needed the beam to hold steady. But the barge — her captain was too proud to turn back, and too tired to turn right, and pride is a heavier cargo than coal."),
        L("Bram", "I watched her lights come on toward the rocks, and I thought: this one will not turn. And then the beam swept across her bridge, and she turned, slow as a millstone, and I sat down in the lamp room and laughed, because if you do not laugh at a ship that turns, you will cry at it instead."),
        L("Wren", "Pride, and a beam, and a turn."),
        L("Bram", "Aye. The beam does not argue with a captain, girl. It only shows him the way, and lets him choose it himself."),
      ], "askedThreeHardest"),
      choice("Did you sleep after that night?", [
        L("Bram", "Sleep? Girl, I sat in this chair until dawn, and then I slept for a day and a night, and when I woke up the gulls were back and the sea was calm, and I wrote it all down in the logbook before I forgot a minute of it."),
        L("Bram", "That is the rule, girl: write it down before you sleep, or the night will steal the details, and the details are the whole of it. Three ships, one night, one lamp, one keeper, one match."),
        L("Wren", "I'll write tonight down, Bram. All of it."),
        L("Bram", "Good. Start with the pipe, girl. The pipe is always the beginning of the story."),
      ], "askedThreeSleep"),
      choice("What did the harbour say?", [
        L("Bram", "The harbour-master wrote all three ships in his log, in ink, and he came up the hill the next day with a bottle and a handshake, and he said: Bram, the bay owes you a debt."),
        L("Bram", "I told him the bay owes me nothing, because the light is not a debt, it is a promise, and a promise kept is its own reward. He drank to that, and I drank to that, and then he went back down the hill, and I went back to the lamp room."),
        L("Wren", "A bottle and a handshake."),
        L("Bram", "Aye. And a logbook entry, girl, which is worth more than both. The bottle is long gone. The entry is still here."),
      ], "askedThreeHarbour"),
    ])
  );
  return lines;
}

function bramLogbookReading(world) {
  const entry = KEEPER_LOG_ALL[11] || KEEPER_LOG_ALL[0];
  const lines = [
    L("Bram", "The logbook, girl. Aye, I will read you a page, because the logbook is not a book you read alone — it is a book you read aloud, so the next keeper can hear it in your voice."),
    L("Bram", "Here. This one is from the year I took the chair, my first night. Listen:"),
    L("Bram", "I stood in the lamp room after dark with the storm beating on the glass and thought: this is a job for a braver man. Then I oiled the lamp, because the lamp did not care whether I was brave."),
    L("Bram", "The beam went out over the sea like a hand opening. Somewhere out there a ship I will never meet saw it and turned, and I understood the whole of the job in that one moment."),
    L("Bram", "You do the work, and the work does the saving, and you never get to see the faces of the people you save. I wrote that down so I would not forget it on the nights when the work feels small."),
    L("Wren", "That's... that's the whole job, isn't it? In one page."),
    L("Bram", "Aye, girl. And here is another page, from the year of the dry summer, about the cracked lens. I wrote: a cracked lens scatters the beam, and a scattered beam saves no one."),
    L("Bram", "And here — the storm of '98, the longest entry in the book. And here — the wreckers, and the hiding place, third board from the wall. And here — the last page, the one I wrote tonight, for the next keeper."),
    L("Bram", "It says: everything she needs is here, in this cottage and on this cliff, and everything she needs to know is in this book. If you are reading this, girl, then you are the keeper now."),
    L("Wren", "Bram... you wrote that tonight? Before I even arrived?"),
    L("Bram", "I wrote it when the storm came in, girl, because a keeper writes the last page before the night, not after it. The logbook is ready for you. The only question is whether you are ready for it."),
  ];
  if (world.flags.logbookRead) {
    lines.push(
      L("Bram", "And you have read it, girl — or some of it, anyway. The logbook clue: oil the lamp, fit the lens, polish it, then light it, in that order. You read that in my hand, and now you are doing it with your hands."),
      L("Wren", "The logbook is the best teacher on this cliff, Bram. After you."),
      L("Bram", "Ha! Flattery, girl. But I will take it. The logbook and I have been teaching keepers for forty years, between us.")
    );
  } else {
    lines.push(
      L("Wren", "I haven't read it properly yet, Bram. I've been running since I got here."),
      L("Bram", "Then read it, girl, when the storm breaks — or read it now, if you have a minute. It is on the shelf, and it has outlasted three keepers, and it will wait for you. Books are patient that way. Ships are not.")
    );
  }
  lines.push(
    L("Bram", "What else from the logbook?", [
      choice("Read me the entry about the oil", [
        L("Bram", "Aye. Here it is: a young keeper asked me once why we fill the reservoir to the brim when half would do for a calm night, and I told him what Tomas told me."),
        L("Bram", "The lamp does not know what kind of night it is going to be. You fill it in the afternoon, when your hands are steady, because at midnight, when the storm is doing its worst, you will not be able to pour oil straight."),
        L("Bram", "A thirsty lamp is a dark lamp, and a dark lamp is a wreck waiting for a name. So fill it to the brim, every time, even on the calm nights, especially on the calm nights, because the calm nights are the ones that teach you to be careless."),
        L("Wren", "Fill it to the brim. Every time."),
        L("Bram", "Every time, girl. The oil can lives by the hearth, where I can see it, and the lamp lives in the tower, where it belongs."),
      ], "askedLogOil"),
      choice("Read me the entry about the gulls", [
        L("Bram", "Here: I counted the gulls today, the way I do every year on this day, and there were forty-one of them on the cliff, which is three fewer than last year and eleven fewer than the year before."),
        L("Bram", "The old fishermen say the gull count tells you what kind of winter is coming, but I have counted gulls for forty years and I have learned that the gull count tells you only one thing: how many gulls there are."),
        L("Bram", "Still, I count them, because counting is a way of paying attention, and paying attention is the whole of the keeper's trade. You count the gulls, you count the tides, you count the ships, and when the night comes when everything matters at once, you already know how to count."),
        L("Wren", "Forty-one gulls. High tide at midnight. One ship, coming in."),
        L("Bram", "Exactly, girl. All counted, all known, all ready — except the ship, which nobody counted, and which is why I am talking to you by lamplight instead of sleeping."),
      ], "askedLogGulls"),
      choice("What does the last page say?", [
        L("Bram", "The last page says: I do not know how tonight ends, so I will write it plainly, in case this is the last page. The lamp is dark. The lens is cracked. The clockwork is still. The crank is lost."),
        L("Bram", "It says: the spare lens is behind the logbook shelf, third board from the wall, wrapped in sailcloth. The oil is by the hearth. The matches are on the table. The blanket is by the door. The flare is on the shore path."),
        L("Bram", "It says: everything she needs is here, and everything she needs to know is in this book. If you are reading this, girl, then you are the keeper now, whether you meant to be or not, and the bay is yours to keep."),
        L("Bram", "And it says: oil, lens, polish, match. Wind the clock. Fire the flare. Keep the light, and the light keeps you. That is the whole of the job, and it is enough, and it always was."),
        L("Wren", "...Thank you, Bram. For writing it. For all of it."),
        L("Bram", "Go and do it, girl. The logbook has done its part. Now you do yours."),
      ], "askedLogLast"),
    ])
  );
  return lines;
}

function bramTheGap(world) {
  const lines = [
    L("Bram", "The gap, girl. Every keeper learns the gap by heart, because the gap is the whole reason the light exists."),
    L("Bram", "It is not a gap at all, not really. It is a passage of deep water, perhaps two hundred paces wide, between the headland to the north and the outer teeth to the south, and it is the only way into the harbour that does not cross the rocks."),
    L("Bram", "From the sea it looks like nothing — a stretch of dark water like any other stretch of dark water — and that is the danger of it. A captain who cannot see the light reads the cliff as open water, and he reads the rocks as a shadow, and he sails straight on."),
    L("Bram", "The headland is a shoulder of black rock, high and sheer, with gulls nesting in its cracks. In daylight it is a landmark any sailor can read. In a storm, at night, it is a black wall, and a captain who sees it too late has already made his mistake."),
    L("Bram", "The outer teeth are a row of black rocks, low in the water, half-covered at high tide and grinning at low tide. They have eaten more ships than Greyhook harbour has ever launched, and they look hungry tonight."),
    L("Bram", "And inside the gap, the water shelves up over the inner shelf — a flat of rock that looks like deep water at high tide, and a ship that strays onto it will ground herself gently, the way a tired horse lies down, and then the tide will go out and leave her there."),
    L("Bram", "The gap is marked on the charts with a small star, drawn in the same ink as the lighthouse, because the chart-makers understood what I have spent forty years learning: the gap is only a gap when the light is burning."),
    L("Wren", "And when the lamp is dark?"),
    L("Bram", "When the lamp is dark, the gap is a rumour, and a rumour is not enough to steer by. That is why you are here, girl. That is why the lamp must burn."),
  ];
  if (world.flags.shipTurned) {
    lines.push(
      L("Bram", "And she found it, girl. The Meridian Star found the gap, because the beam drew the map on the water, again and again, until she was through. The gap is a gap again, because the light is burning."),
      L("Wren", "The map, drawn in light."),
      L("Bram", "Aye. And you drew it, girl, with your own hands.")
    );
  } else if (world.flags.lampLit) {
    lines.push(
      L("Bram", "The beam is sweeping now, and once in every sweep it crosses the gap, and for that one moment the whole passage is lit up like a road. The captain will see it, girl. He only needs to see it once."),
      L("Wren", "And the flare will show him the rocks."),
      L("Bram", "Exactly. The beam shows him the gap, and the flare shows him the rocks, and between the two of them he cannot help but turn.")
    );
  }
  lines.push(
    L("Bram", "What else about the gap?", [
      choice("Tell me about the Widowmaker", [
        L("Bram", "The Widowmaker is the last tooth, the outermost rock, and the fishermen call it that because it took three boats in one winter, and the widows still leave flowers on the cliff above it."),
        L("Bram", "It is low, and black, and it looks like nothing from the sea — just a shadow in the foam — and a captain who does not know it is there will sail straight over it, and the sea will do the rest."),
        L("Bram", "The beam marks it, girl. When the light sweeps across the outer teeth, the Widowmaker shows black against the light, and a captain who sees that knows to stay clear. Without the beam, there is nothing to see, and nothing to stay clear of."),
        L("Wren", "Three boats in one winter."),
        L("Bram", "Aye. And not one since the light was raised, because the light is the only thing that has ever beaten the Widowmaker."),
      ], "askedGapWidowmaker"),
      choice("How does the beam mark the gap?", [
        L("Bram", "When the lamp is lit and the clockwork is wound, the beam sweeps the sea, out and back, out and back, and once in every sweep it crosses the gap, and for that one moment the whole passage is lit up like a road."),
        L("Bram", "A captain who sees the beam cross the gap knows where the gap is. A captain who sees the beam cross the rocks knows where the rocks are. That is the whole of the light's work: it draws the map on the water, again and again, until the ship is through."),
        L("Wren", "Without the beam, there is no map."),
        L("Bram", "Without the beam, there is only the dark, and the rocks, and the sea. And the sea does not draw maps, girl. It only takes ships."),
      ], "askedGapBeam"),
      choice("What is waiting in the harbour?", [
        L("Bram", "The harbour is waiting with its lights in the windows, the way it always does on a storm night. The harbour-master has written the Meridian Star in his log, in pencil, because he does not write a ship in ink until she is tied up safe."),
        L("Bram", "The chandlers have left the lamp oil barrels stacked by the door. The farmers are waiting on the grain. The schoolmistress has cleared a corner for the piano, and she has told the children it is coming, and the children have told their parents."),
        L("Bram", "Dara Venn's sister has left a lamp burning in her window. Pellam Rook's wife has made a stew and put it on the back of the stove, and she will not eat any of it until he is home."),
        L("Wren", "A whole harbour, waiting on one light."),
        L("Bram", "Aye, girl. That is what the light is for. Not the beam, not the lens, not the clockwork. The quay at dawn, full of people, with a ship tied up safe."),
      ], "askedGapHarbour"),
    ])
  );
  return lines;
}

function bramOilLamp(world) {
  const lines = [
    L("Bram", "Oil, girl. Aye, I will tell you about the oil, because the oil is the beginning of everything, and nobody respects the beginning until they have seen the end of it."),
    L("Bram", "A young keeper asked me once — not you, a boy from the harbour, years ago — why we fill the reservoir to the brim when half would do for a calm night. I told him what Tomas told me."),
    L("Bram", "The lamp does not know what kind of night it is going to be. You fill it in the afternoon, when your hands are steady and the wind is only a rumour, because at midnight, when the storm is doing its worst and the ship is on the rocks, you will not be able to pour oil straight."),
    L("Bram", "A thirsty lamp is a dark lamp, and a dark lamp is a wreck waiting for a name. So fill it to the brim, every time, even on the calm nights, especially on the calm nights, because the calm nights are the ones that teach you to be careless."),
    L("Bram", "The oil can lives by the hearth, where I can see it, and the matches live in oilcloth on the table, where they stay dry, and the lamp lives in the tower, where it belongs. That is the whole of it."),
    L("Wren", "And the matches? Why oilcloth?"),
    L("Bram", "Because a match that has been in the damp is a match that will not strike, and a match that will not strike is a wish, not a tool. Waxed, dry, fat-headed — that is how a match should be, and that is how the box on the table keeps them."),
    L("Bram", "One match is going to wake the great lamp tonight, girl. One match, struck steady, held to the wick, without flinching when she catches. She has been waiting all night to burn."),
  ];
  if (world.flags.lampOiled) {
    lines.push(
      L("Bram", "And you filled her, girl — slow and steady, till the oil glistened at the brim. The reservoir is full, and the lamp has drunk her fill, and she is ready for the rest."),
      L("Wren", "To the brim, Bram. Just like the logbook says."),
      L("Bram", "Aye. And when she burns tonight, she will burn for hours, and the ship will see her, and the harbour will see her, and the whole bay will know the lamp is lit.")
    );
  } else if (world.flags.lampLit) {
    lines.push(
      L("Bram", "She is lit, girl, and she is burning on the oil you poured. The reservoir is doing its work, and the flame is steady, and the beam is out over the sea."),
      L("Wren", "One match, Bram. Just like you said."),
      L("Bram", "One match, girl. And a whole can of oil behind it. That is the bargain, and it is a fair one.")
    );
  } else {
    lines.push(
      L("Wren", "The oil can is by the hearth. I'll take it up to the lamp room."),
      L("Bram", "Do that, girl. Pour it slow, pour it steady, and do not be shy with it. The reservoir takes the whole can, and a lamp without oil is a paperweight.")
    );
  }
  lines.push(
    L("Bram", "What else about the oil?", [
      choice("What if the oil runs out?", [
        L("Bram", "Then the lamp goes out, girl, and the beam goes with it, and the ship is on her own. That is why we keep a spare can, and that is why we fill the reservoir before the storm, not during it."),
        L("Bram", "The Meridian Star is carrying sixty barrels of lamp oil, would you believe it — bound for the harbour chandlers. There is a joke in that, somewhere, but nobody aboard her is laughing tonight."),
        L("Wren", "A ship full of lamp oil, sailing toward a dark lamp."),
        L("Bram", "Aye. And if she makes harbour, the harbour will have oil enough for a year. If she does not, the oil will be in the sea. Light the lamp, girl, and let the oil come home."),
      ], "askedOilRunsOut"),
      choice("Why is the lamp oil different from cooking oil?", [
        L("Bram", "Because lamp oil burns clean and steady, and cooking oil smokes and spits and gutters, and a guttering flame in a lens assembly is a fire waiting for a reason."),
        L("Bram", "The lamp wants kerosene, girl, and nothing else. It wants it poured slow, and it wants the wick trimmed, and it wants a match struck steady. Give it those three things and it will burn all night without complaint."),
        L("Wren", "Kerosene, a trimmed wick, and a steady match."),
        L("Bram", "Aye. And a keeper who does not rush, which is the hardest of the four to find on a night like this."),
      ], "askedOilKind"),
      choice("Tell me about the day the lamp went out at noon", [
        L("Bram", "Ha! That was a day. Flat calm, broad daylight, no storm and no excuse, and the lamp went out at noon, and I stood in the lamp room and laughed, because if you do not laugh at a lamp that goes out at noon, you will cry at it instead."),
        L("Bram", "The wick had burned down to nothing — forty years of wicks, and I had let this one go too long, telling myself it had another week in it. It did not. I trimmed it, I oiled the reservoir, I polished the lens even though it did not need polishing, and I struck the match, and the beam came back like a dog that had only gone around the corner."),
        L("Bram", "I wrote it down so the next keeper knows: the lamp does not fail only in storms. It fails on quiet afternoons, when you are thinking about something else, and that is why you check it every day, storm or no storm, the way you check your own pulse."),
        L("Wren", "Check it every day. Even when it's calm."),
        L("Bram", "Especially when it is calm, girl. A keeper who only tends the light when the weather is bad is a keeper who will lose a ship on a fine day."),
      ], "askedOilNoon"),
    ])
  );
  return lines;
}

function bramApprenticeJory(world) {
  const lines = [
    L("Bram", "Jory. Aye, I will tell you about Jory, because you should know what happened to the apprentice before you, and why you are not him."),
    L("Bram", "His name was Jory, and he was a good lad, and he lasted eleven days. On the twelfth day a storm came in, the way storms do, and he stood in the lamp room and watched the sea stand up, and he said to me: Bram, I did not know it would be like this."),
    L("Bram", "And I said: nobody does, until they do. He packed his bag that night and he walked down the hill in the morning, and I did not stop him, because a keeper who stays out of fear is worse than a keeper who leaves out of honesty."),
    L("Bram", "I gave him a hot meal and I gave him my blessing and I told him the bay would be here if he ever changed his mind. I write this down not to judge the boy — he was honest, and honesty is worth more than bravery in a lighthouse."),
    L("Bram", "But so the next keeper knows: the job is not the lamp, the job is the staying. The lamp is the easy part. The staying is the whole of it."),
    L("Wren", "And I stayed, Bram. I climbed the hill in the middle of a proper storm."),
    L("Bram", "Aye, girl, you did. And you did not ask whether it would be like this. You asked what to do first. That is the difference, and it is everything."),
    L("Bram", "Jory asked whether it would be like this. You asked what to do first. I have been a keeper for forty years, and I can tell you: the second question is the one that saves ships."),
  ];
  if (world.flags.lampLit) {
    lines.push(
      L("Bram", "And look at you now, girl. The lamp is lit, the beam is sweeping, and Jory is somewhere down the coast, probably telling his friends about the storm he ran away from, while you are up here, in the middle of it, lighting the dark."),
      L("Wren", "I hope he's all right, Bram. Wherever he is."),
      L("Bram", "So do I, girl. He was a good lad. But he was not a keeper, and you are. That is the difference, and it is everything.")
    );
  } else {
    lines.push(
      L("Wren", "I'm not leaving, Bram. Not tonight, not ever, until the lamp is lit and the ship is safe."),
      L("Bram", "Good, girl. Then go and light it, and let Jory's story be the last time this lighthouse ever loses an apprentice to a storm.")
    );
  }
  lines.push(
    L("Bram", "What else about Jory?", [
      choice("Did he ever come back?", [
        L("Bram", "He wrote me a letter, once, from the harbour, saying he had found work in the yards, and that he thought of the lighthouse sometimes, and that he hoped the lamp was lit."),
        L("Bram", "I wrote him back, and I said: the lamp is lit, Jory, and the bay is here, if you ever change your mind. He never did write again, and I never did blame him. The sea is not for everyone, girl, and the lighthouse is for fewer still."),
        L("Wren", "Do you miss him?"),
        L("Bram", "I miss the boy he was on his first day, full of questions and full of hurry. But I do not miss the boy he was on his twelfth day, frightened and ready to run. I have you now, girl, and you are not running."),
      ], "askedJoryBack"),
      choice("What did Jory get wrong?", [
        L("Bram", "He thought the job was the lamp, girl. He thought if he could learn the lamp, he could do the job, and the lamp is the easy part. The job is the staying — the nights, the storms, the waiting, the counting of the gulls and the tides and the ships."),
        L("Bram", "He also thought the storm was the enemy, and the storm is not the enemy. The sea is not your enemy, and it is not your friend. It is the sea. Jory never learned that, because he left before the sea could teach him."),
        L("Wren", "The sea is teaching me right now, Bram."),
        L("Bram", "Aye, girl. And you are listening, which is more than Jory ever did. Keep listening, and the sea will teach you everything."),
      ], "askedJoryWrong"),
      choice("Am I really better than Jory?", [
        L("Bram", "Better is not the word, girl. Different is the word. Jory was brave on a calm day, and you are brave on a storm night, and a storm night is the only kind of brave that counts in a lighthouse."),
        L("Bram", "You climbed the hill in the middle of a proper storm, and you asked what to do first, and you took my pipe, and you found the lens, and you are going to light the lamp. Jory never did any of that, because he left before the storm taught him how."),
        L("Wren", "Then I'll finish what he never started, Bram."),
        L("Bram", "You will, girl. And one day you will tell the next keeper about Jory, the way I am telling you about him now, and the next keeper will understand, the way you understand now."),
      ], "askedJoryBetter"),
    ])
  );
  return lines;
}

// ---------------------------------------------------------------------------
// EDDA STORY BRANCHES — Edda's voyage, her crew, her cargo, the rocks, and
// what the flare means to sailors. State-aware: she answers differently
// before and after the blanket, the lamp, and the flare.
// ---------------------------------------------------------------------------

function eddaVoyage(world) {
  const lines = [
    L("Edda", "My voyage? Aye, keeper, I will tell you, because talking keeps me awake, and awake is good, and the story is the only warm thing I have left besides your blanket."),
    L("Edda", "I run cargo up and down this coast, out of Greyhook, two days north. I have made the run forty times, in fair weather and foul, and I know these waters — I know the rocks, I know the currents, and I still ended up on them."),
    L("Edda", "We left Greyhook three days ago, with a hold full of salt fish and wool and a deck full of crates, bound for the harbour, and the weather was fair when we left, and then it was not, and then it was worse than not."),
    L("Edda", "The storm came on us the way a wave comes on a boat — all at once, and from nowhere, and with no time to get out of its way. The wind took the sail, the sea took the rudder, and then the sea took the boat, and then the sea took me."),
    L("Edda", "I was in the water, keeper. I do not remember going in. I remember the cold, and the dark, and the rocks, and then I remember this shore, and the rain, and you, standing over me with a blanket in your hands."),
    L("Edda", "The sea has a long arm and a short temper. But I am alive, and the boat is — well. The boat is a story for later."),
    L("Wren", "And your crew?"),
    L("Edda", "Safe, I think — I hope. They were in the boat when I went over, and the boat went on without me, and I have been telling myself ever since that they made the harbour, and that they are warm, and that they are wondering where I am."),
  ];
  if (world.flags.eddaBlanketGiven) {
    lines.push(
      L("Edda", "And now I am warm, keeper, and I am talking, and I owe you answers, and I owe you more than answers. You saved me a great deal of suffering tonight, and I do not forget debts like that."),
      L("Wren", "You gave me the crank, Edda. That settles the debt, and then some."),
      L("Edda", "A crank for a blanket, and a light for a ship. That is a fair trade, keeper, and the sea itself would approve of it.")
    );
  } else {
    lines.push(
      L("Edda", "But I am cold, keeper, and I am getting colder, and talking only keeps me awake for so long. If you have anything warm — anything at all — bring it, and I will tell you the rest of the story when I can feel my feet again."),
      L("Wren", "The blanket, in the cottage, by the door. I'm going for it now. Don't move — the rocks are slick and the tide is coming in."),
      L("Edda", "Hurry, keeper. I am trying very hard not to become a story the fishermen tell.")
    );
  }
  lines.push(
    L("Edda", "What else about my voyage?", [
      choice("What was in your hold?", [
        L("Edda", "Salt fish, mostly, and wool, and crates of crockery from the northern kilns, and a few things I am not supposed to talk about, and one thing I am very supposed to talk about, which is nothing at all, because it is at the bottom of the sea now."),
        L("Edda", "The salt fish is gone, the wool is gone, the crockery is gone, and the boat is gone, and I am here, on your shore, with a blanket that is not mine and a crank that is not mine either, telling you about it."),
        L("Wren", "The crank — you found it in the rowboat."),
        L("Edda", "Aye. Wedged under the thwart, heavy and brass, and I do not know what it winds, but I know salvage when I see it, and I know a keeper when I see one, and I know a trade when I see one."),
      ], "askedVoyageHold"),
      choice("How did you end up on the rocks?", [
        L("Edda", "The same way every sailor ends up on the rocks, keeper: the storm pushed us inshore, a little at a time, and the light was dark, and the gap looked like open water, and the rocks looked like a shadow."),
        L("Edda", "I know the rocks. I have sailed past them forty times. But knowing the rocks and seeing the rocks are two different things, and on a night like this, with no beam to mark them, even a sailor who knows them can sail straight onto them."),
        L("Wren", "That's why the lamp matters."),
        L("Edda", "Exactly, keeper. The lamp is the only thing that tells a sailor where the rocks are when she cannot see them herself. Light it, and the next sailor will not end up where I did."),
      ], "askedVoyageRocks"),
      choice("What will you do when this is over?", [
        L("Edda", "When this is over, I am going to write to my sister in Greyhook, and tell her the lighthouse keeper of Marrow Bay is nineteen and fearless, and that she saved my life with a blanket and a crank."),
        L("Edda", "And then I am going to find my crew, and buy a new boat, and go back out on the water, because the sea took my boat, keeper, and it did not take me, and I am not going to let it have the last word."),
        L("Wren", "You'll sail again? After tonight?"),
        L("Edda", "Aye, keeper. The sea is not my enemy, and it is not my friend. It is the sea. And I am a sailor, and sailors sail, even after the sea has tried to drown them. Especially after."),
      ], "askedVoyageAfter"),
    ])
  );
  return lines;
}

function eddaCrew(world) {
  const lines = [
    L("Edda", "My crew? Aye, keeper, I will tell you about my crew, because they are the best crew on this coast, and they deserve to be talked about, even here, on a cold rock, in a storm."),
    L("Edda", "There was Ansel, my first mate, who has sailed with me for six years, and who reads the weather the way other people read letters. He was the first to say the light was dark — quietly, to me, the way you tell a captain her house is on fire."),
    L("Edda", "There was Mira, my cook, who keeps the galley the way Bram keeps the lamp: low, steady, and never quite out. She had laid out the bread for the morning before the storm even hit, because a cook who stops cooking has stopped believing the ship will make harbour."),
    L("Edda", "There was Joss, my bosun, who will go over the side first if the boat strikes, because that is what a bosun does. He rigged a line from the bow to the mast, and he told the youngest hand twice to stay clear of the rails."),
    L("Edda", "And there was Pip, seventeen, on his first voyage, holding on with both hands and doing everything he was told, and that is exactly right for a first storm."),
    L("Edda", "They were in the boat when I went over, keeper. The boat went on without me, and I have been telling myself ever since that they made the harbour, and that they are warm, and that they are wondering where I am."),
    L("Wren", "We'll find them, Edda. After the ship is safe, we'll send word to the harbour."),
    L("Edda", "Thank you, keeper. That is a kindness I will not forget. A crew is not a crew without its captain, and I intend to be their captain again, as soon as I can feel my feet."),
  ];
  if (world.flags.lampLit) {
    lines.push(
      L("Edda", "And the beam is sweeping now, keeper, and if my crew is out there, on the water, they will see it, and they will know the light is manned, and they will know I am somewhere safe, because a lit lamp means a keeper is awake, and a keeper who is awake does not let sailors freeze on the rocks."),
      L("Wren", "The beam is for them too, Edda. All of them."),
      L("Edda", "Aye. And when I find them, I will tell them about the nineteen-year-old keeper who lit it, and they will not believe me, and then they will see it with their own eyes, and they will believe.")
    );
  }
  lines.push(
    L("Edda", "What else about my crew?", [
      choice("Tell me about Ansel, your first mate", [
        L("Edda", "Ansel has sailed with me for six years, and he is the one who reads the weather, and the one who tells me the truth when I do not want to hear it."),
        L("Edda", "He told me the light was dark, keeper, and he told me quietly, because that is how you tell a captain bad news — quietly, and once, and then you wait for her to act."),
        L("Edda", "He is the one who will have kept the boat together after I went over, because that is what a first mate does. He keeps the boat together, and he keeps the crew together, and he does not panic, even when the captain is in the water."),
        L("Wren", "He sounds like a good first mate."),
        L("Edda", "He is the best first mate on this coast, keeper. And when I find him again, I am going to tell him so, and then I am going to buy him a drink, and then I am going to buy him another one."),
      ], "askedCrewAnsel"),
      choice("Tell me about Pip, the youngest hand", [
        L("Edda", "Pip is seventeen, on his first voyage, and he is the one the crew are all quietly watching, because a boy's first storm tells you what kind of sailor he will be."),
        L("Edda", "He is at the rail, holding on with both hands, saying nothing, and doing everything he is told, and that is exactly right for a first storm. He is frightened, and he is not stopped, and that is the whole of it."),
        L("Wren", "That sounds like me, tonight."),
        L("Edda", "Aye, keeper. It sounds like you, and it sounds like me, on my first storm, and it sounds like every sailor who ever lived. Frightened is not the same as stopped. Remember that, when your legs are shaking on the stairs."),
      ], "askedCrewPip"),
      choice("Do you think they made the harbour?", [
        L("Edda", "I think so, keeper. I have to think so, because the alternative is not a thought I can hold in my head on a night like this, on a cold rock, in a storm."),
        L("Edda", "The boat was sound, and Ansel is a good first mate, and Joss is a good bosun, and Mira is a good cook, and Pip does everything he is told. A boat with a crew like that does not sink because its captain went over the side."),
        L("Edda", "And when the Meridian Star comes in, keeper, the harbour-master will write her in his log, in ink, and my crew will be on the quay, waiting for me, and I will be there, warm and dry, because of your blanket."),
        L("Wren", "Then let's get the Meridian Star in, Edda. For your crew, and for hers."),
        L("Edda", "Aye, keeper. For all of them."),
      ], "askedCrewHarbour"),
    ])
  );
  return lines;
}

function eddaCargo(world) {
  const lines = [
    L("Edda", "The cargo? Aye, keeper, I will tell you about the cargo, because the cargo is the reason the Meridian Star is out there, and the reason her crew is out there with her."),
    L("Edda", "Forty tonnes of timber from the northern forests, bound for the harbour yards, stacked below decks and lashed down tight. Timber is patient cargo — it does not spoil, it does not complain — but it is heavy, and a heavy ship turns slowly, and a slow turn is the difference between a gap and a rock."),
    L("Edda", "Sixty barrels of lamp oil, iron-hooped and wax-sealed, bound for the harbour chandlers. There is a joke in it that nobody aboard her is laughing at tonight: a ship full of lamp oil, sailing toward a lighthouse whose lamp is dark."),
    L("Edda", "Two hundred sacks of seed grain for the spring planting, stowed forward, dry and carefully covered. The harbour farms are waiting on this grain the way a man waits on rain — if it does not come, the planting does not happen, and if the planting does not happen, the winter after is a hungry one."),
    L("Edda", "Twelve crates of glassware and crockery from the northern kilns, packed in straw, bound for the harbour shops. It is the lightest cargo aboard and the most breakable, and the crew have a saying about it: if you hear the glass, you have already hit something."),
    L("Edda", "And a piano, keeper. One upright piano, bound for the harbour school, lashed to the deck under tarpaulin and talked about by the whole crew. The school saved for three years to buy it."),
    L("Wren", "A piano? On a coastal trader, in a storm?"),
    L("Edda", "Aye. The cook says a ship that carries a piano deserves to make harbour, and the crew have decided to take it personally if she does not. The schoolmistress has cleared a corner of the schoolroom for it, and the children have been told it is coming, and the whole harbour knows about the piano."),
  ];
  if (world.flags.flareFired || world.flags.shipTurned) {
    lines.push(
      L("Edda", "And she turned, keeper. She saw the beam, and she saw the flare, and she turned for the harbour mouth, and every barrel and sack and piano aboard her is safe because of what you did tonight."),
      L("Wren", "The timber, the oil, the grain, the glass, the piano — all of it, safe."),
      L("Edda", "Aye. And the schoolmistress will clear her corner, and the farmers will fetch their grain, and the chandlers will stack their barrels, and the children will have their piano. That is what the light is for, keeper. Not the beam. The piano.")
    );
  } else if (world.flags.lampLit) {
    lines.push(
      L("Edda", "The beam is sweeping now, keeper, and the captain will see it, and he will turn, and the timber and the oil and the grain and the glass and the piano will all come into harbour, safe as houses."),
      L("Wren", "Finish it with the flare, Edda. High and red."),
      L("Edda", "Aye, keeper. High and red, from the top of the path, and the captain will see it over the rocks, and he will know the bay is watching him home.")
    );
  } else {
    lines.push(
      L("Edda", "If she strikes the rocks, keeper, the oil will be in the sea before the crew is out of the water, and the grain will be spoiled, and the glass will be broken, and the piano will be at the bottom of the bay, and the school will have nothing to play."),
      L("Wren", "Then the lamp has to burn, Edda. For the piano, if nothing else."),
      L("Edda", "For the piano, keeper. And for the crew, and for the grain, and for the oil, and for all of it. Light the lamp.")
    );
  }
  lines.push(
    L("Edda", "What else about the cargo?", [
      choice("Tell me about the piano", [
        L("Edda", "The piano is an upright, keeper, bound for the harbour school, and the school saved for three years to buy it. The schoolmistress has cleared a corner of the schoolroom for it, and the children have been told it is coming."),
        L("Edda", "It is lashed to the deck under tarpaulin, and the crew talk about it the way sailors talk about anything precious: quietly, and often, and with a great deal of feeling."),
        L("Edda", "The cook says a ship that carries a piano deserves to make harbour. The bosun says he will carry it ashore himself, if he has to, one key at a time. The boy of seventeen says he has never seen a piano, and he wants to hear it played."),
        L("Wren", "A piano, on a ship, in a storm."),
        L("Edda", "Aye, keeper. And if the light is lit, it will be in the schoolroom by morning, and the children will hear it, and the whole harbour will know the Meridian Star came home."),
      ], "askedCargoPiano"),
      choice("What happens to the grain if she doesn't make it?", [
        L("Edda", "The grain is seed grain, keeper, for the spring planting, and if it does not come, the planting does not happen, and if the planting does not happen, the winter after is a hungry one."),
        L("Edda", "The harbour farms are waiting on this grain the way a man waits on rain. It is not worth a ship, and the crew know it, but they also know the farms, and they know the winter, and they know what hungry means."),
        L("Wren", "So the ship is carrying next year's food."),
        L("Edda", "Aye, keeper. Two hundred sacks of it, stowed forward, dry and carefully covered. Light the lamp, and the grain will come home, and the farms will plant, and the winter will be fed."),
      ], "askedCargoGrain"),
      choice("Sixty barrels of lamp oil — isn't that dangerous?", [
        L("Edda", "Aye, keeper, it is dangerous, and the crew know it. Lamp oil is patient cargo until it is not, and if the ship strikes the rocks, the oil will be in the sea before the crew is out of the water."),
        L("Edda", "But the harbour needs the oil, keeper. The lamps of the whole harbour burn on it, and the chandlers are waiting on it, and the winter is coming, and a harbour without lamp oil is a harbour in the dark."),
        L("Wren", "A ship full of lamp oil, sailing toward a dark lamp."),
        L("Edda", "There is a joke in it, keeper, and nobody aboard her is laughing. Light the lamp, and the joke becomes a story, and the story becomes a song, and the oil comes home."),
      ], "askedCargoOil"),
    ])
  );
  return lines;
}

function eddaRocks(world) {
  const lines = [
    L("Edda", "The rocks, keeper. Aye, I will tell you about the rocks, because I know them better than any sailor on this coast, and I still ended up on them."),
    L("Edda", "The rocks under this cliff have eaten more ships than the whole of Greyhook harbour. They do not look like much — just black teeth in black water — but they are the hungriest thing on this coast."),
    L("Edda", "At high tide they are covered. At low tide they grin. Tonight, with this sea running, they are hungry, and they are waiting, and they do not care how brave you are."),
    L("Edda", "The outer teeth are the worst of them: a row of black rocks, low in the water, half-covered at high tide. The last tooth, the fishermen call the Widowmaker, because it took three boats in one winter, and the widows still leave flowers on the cliff above it."),
    L("Edda", "Inside the gap, the water shelves up over the inner shelf — a flat of rock that looks like deep water at high tide, and a ship that strays onto it will ground herself gently, the way a tired horse lies down, and then the tide will go out and leave her there."),
    L("Edda", "Every keeper learns the rocks by heart: the outer teeth, the inner shelf, the gap that is not a gap. The ship is heading for the gap that is not a gap, keeper, and without the beam she will never see it until she is on it."),
    L("Wren", "Then the flare has to go up high, over them, where the ship can see it."),
    L("Edda", "High and red. Fire it from the top of the path and they will see it for miles. I will show you the spot, once I can feel my feet again."),
  ];
  if (world.flags.flareFired || world.flags.shipTurned) {
    lines.push(
      L("Edda", "And she saw it, keeper. The flare, high and red, over the rocks, and the beam sweeping across them, and the captain saw the rocks for what they are, and he turned, and the rocks went hungry tonight."),
      L("Wren", "The rocks will have to wait for another ship, Edda."),
      L("Edda", "Aye. And if the light stays lit, they will wait a long time. The rocks are patient, keeper, but the light is more patient, and that is the whole of it.")
    );
  } else if (world.flags.lampLit) {
    lines.push(
      L("Edda", "The beam is sweeping now, keeper, and once in every sweep it crosses the rocks, and for that one moment the whole of them is lit up, black against the gold, and the captain can see them for what they are."),
      L("Wren", "And the flare will show him the rest."),
      L("Edda", "Aye. The beam shows him the rocks, and the flare shows him the way around them. Together they are the oldest sentence in the sailor's language: turn.")
    );
  }
  lines.push(
    L("Edda", "What else about the rocks?", [
      choice("How do you sail past them safely?", [
        L("Edda", "You follow the beam, keeper. That is the whole of it. The beam draws the map on the water, again and again, until the ship is through, and a captain who follows the beam will find the gap, and a captain who does not will find the rocks."),
        L("Edda", "In daylight, you read the water: the colour, the foam, the way the waves break. The rocks show white at their feet, and the deep water shows dark, and a sailor who knows the coast can read it like a letter."),
        L("Edda", "At night, in a storm, with no beam, you cannot read anything, and that is why the light matters. The light is the only letter the sea writes at night, and a captain who cannot read it is sailing blind."),
        L("Wren", "Then I'd better keep the letter lit."),
        L("Edda", "You had better, keeper. The rocks are waiting, and the ship is coming, and the letter is the only thing between them."),
      ], "askedRocksSail"),
      choice("Have you ever hit the rocks before?", [
        L("Edda", "Once, keeper, years ago, when I was younger and braver and stupider, all at the same time. I was coming in on a falling tide, in a fog, and I thought I knew the gap, and I did not, and the boat kissed the outer teeth, and I have never forgotten the sound of it."),
        L("Edda", "It was a kiss, keeper, not a crash — just a scrape, and a shudder, and a long silence while the whole crew held its breath. We got off, and we made harbour, and I have never sailed that gap in a fog again, not once, not ever."),
        L("Wren", "A kiss, not a crash."),
        L("Edda", "Aye. And tonight, the Meridian Star is heading for more than a kiss, and the beam is the only thing that will keep it from being a crash. Light the lamp, keeper."),
      ], "askedRocksHit"),
      choice("What lives in the tide pools?", [
        L("Edda", "Crabs, keeper, and limpets, and starfish, and one very determined crab in the pool by the rocks who is defending it like a fortress."),
        L("Edda", "The tide pools are the only quiet thing on this whole cliff, keeper. Salt water, weed, and a crab the size of your thumb, holding on to its rock like it is holding on for both of us."),
        L("Edda", "I have sat by tide pools in a hundred harbours, and I have learned this: the small things hold on, and the big things break, and the keeper who notices the small things is the keeper who will notice the ship."),
        L("Wren", "I'll mind the crab, Edda. And the ship."),
        L("Edda", "Mind them both, keeper. The crab and the ship are both counting on you tonight, in their own way."),
      ], "askedRocksPools"),
    ])
  );
  return lines;
}

function eddaFlareMeaning(world) {
  const lines = [
    L("Edda", "The flare, keeper. Aye, I will tell you what the flare means to sailors, because it means more than you think, and it has meant it for longer than you have been alive."),
    L("Edda", "A red flare over a sweeping beam is the oldest sentence in the sailor's language, and it only ever means one thing: turn. The beam says the light is manned. The flare says the bay is watching. Together they say: the gap is here, the rocks are there, and the harbour is waiting."),
    L("Edda", "A captain who sees both does not hesitate. He turns. He has turned forty times before, and he will turn again, because a captain who sees a red flare over a sweeping beam knows the coast is manned, and a manned coast is a coast that can be trusted."),
    L("Edda", "But a flare is more than a signal, keeper. It is a promise. When a sailor sees a red flare, she knows there is a person on the shore, awake, watching, and willing to stand in a storm and light the sky for a ship she has never met."),
    L("Edda", "I have seen flares from the sea, keeper. I have seen them from the deck of my own boat, in storms worse than this one, and I can tell you: a red flare is the most beautiful thing in the world, when you are cold and wet and frightened and far from home."),
    L("Edda", "It is red, and it is high, and it is impossible to miss, and it says: turn. And you turn, keeper, because the flare is not only telling you where the rocks are. It is telling you that someone is watching, and that someone cares whether you live or die."),
    L("Wren", "Then I'll fire it high, Edda. High and red, from the top of the path."),
    L("Edda", "High and red, keeper. From the signal point, at the top of the path, not down by the water, because the rocks eat light down low. Height is everything — the higher the flare, the further the ship sees it."),
  ];
  if (world.flags.flareLit) {
    lines.push(
      L("Edda", "And it is lit, keeper. I can see it hissing in its tube, red sparks and all, and it is ready, and it is waiting, and the ship is waiting, and the only thing left is for you to fire it, high and red, over the rocks."),
      L("Wren", "From the signal point, at the top of the path."),
      L("Edda", "Aye. Fire it, keeper, and hold it up till it burns out, and watch the ship turn, and know that you lit the sky for a ship you have never met, and that is the whole of the job.")
    );
  } else if (world.flags.flareFired || world.flags.shipTurned) {
    lines.push(
      L("Edda", "And you fired it, keeper. High and red, over the rocks, and the ship saw it, and she turned, and the oldest sentence in the sailor's language did its work, the way it has done it for a hundred years."),
      L("Wren", "Turn. Just that one word, and she turned."),
      L("Edda", "Aye. One word, written in red, across the whole sky. That is what a flare is, keeper. One word, and a ship, and a harbour.")
    );
  } else {
    lines.push(
      L("Edda", "The flare is on the shore path, keeper, red and dry in its tube, and it needs a match before it can be fired. Combine it with the matches, and then fire it from the signal point, high over the rocks, before it burns down."),
      L("Wren", "Combine it with the matches, then fire it high. Got it."),
      L("Edda", "And do not wait, keeper. A lit flare burns down, and a burned-down flare is only smoke. Fire it while it is bright, and fire it while the ship can see it.")
    );
  }
  lines.push(
    L("Edda", "What else about the flare?", [
      choice("Have you ever fired a flare yourself?", [
        L("Edda", "Aye, keeper, once, years ago, when I was younger and the sea was kinder. My boat was taking water, and the harbour was too far, and I fired a red flare, high and bright, and a fishing boat saw it, and came for us, and towed us in."),
        L("Edda", "I have never forgotten what that flare felt like in my hand — the hiss, the heat, the red light on the water — and I have never forgotten what it felt like to see the fishing boat turn toward us, because that is what a flare does, keeper. It turns a boat toward you."),
        L("Wren", "And tonight, it will turn a ship away from the rocks."),
        L("Edda", "Aye. Toward the harbour, and away from the rocks, and that is the same thing, in the end. A flare turns a ship. That is its whole job."),
      ], "askedFlareFired"),
      choice("Why red? Why not white?", [
        L("Edda", "Because red is the colour of danger, keeper, and the colour of warning, and the colour that a sailor's eye finds first, even in a storm, even in the rain, even when the sea is throwing white foam at her."),
        L("Edda", "A white flare is a light, and a light can be anything — a star, a window, a wave. A red flare is a signal, and a signal can only mean one thing: turn. That is why the flare is red, and that is why it is fired high, and that is why it is never mistaken for anything else."),
        L("Wren", "Red means turn."),
        L("Edda", "Red means turn, keeper. And white means nothing, and green means go, and the sea does not care about any of it, except the red. Remember that, when you are holding it in your hand."),
      ], "askedFlareRed"),
      choice("What if the ship doesn't see it?", [
        L("Edda", "She will see it, keeper. A red flare over a sweeping beam is the brightest thing in her whole sky, and a captain who misses it is a captain who is not looking, and Captain Sorren is looking."),
        L("Edda", "He has made this run forty times, and forty times the light was burning, and tonight he is waiting for a light that has not come, and when it comes, he will see it, because he is a captain, and captains look for lights the way other men look for doors."),
        L("Wren", "And if he doesn't?"),
        L("Edda", "Then we will have done everything we could, keeper, and the sea will have done what it does. But we are not there yet, and we will not be there, because you are going to fire that flare, high and red, and he is going to see it."),
      ], "askedFlareMiss"),
    ])
  );
  return lines;
}

function eddaGreyhook(world) {
  const lines = [
    L("Edda", "Greyhook, keeper. Aye, I will tell you about Greyhook, because it is my home, and a sailor who does not talk about home is a sailor who has forgotten why she sails."),
    L("Edda", "Greyhook is two days north, a harbour town built on a hook of rock, with houses painted every colour the chandlers had in stock, and a quay that smells of salt fish and tar and rope."),
    L("Edda", "It is a working harbour, keeper, not a pretty one. The boats go out before dawn and come in after dark, and the fishermen mend their nets on the quay, and the chandlers stack their barrels, and the children play on the boats that are pulled up for repair."),
    L("Edda", "My sister lives there, in a house at the top of the hill, with a lamp in the window that she leaves burning when I am at sea, the way the wives and sisters of sailors have done for as long as there have been sailors and windows."),
    L("Edda", "I run cargo up and down this coast, out of Greyhook, and I have made the run forty times, and I know every rock and every current between here and there, and I still ended up on the rocks tonight, because the storm did not care what I knew."),
    L("Edda", "When this is over, I am going to write to my sister, and tell her the lighthouse keeper of Marrow Bay is nineteen and fearless, and that she saved my life with a blanket and a crank, and that I am coming home."),
    L("Wren", "Two days north. You came a long way to wash up here, Edda."),
    L("Edda", "The sea has a long arm and a short temper, keeper. But I am alive, and the boat is a story for later, and Greyhook is waiting, and I intend to go home."),
  ];
  if (world.flags.eddaBlanketGiven) {
    lines.push(
      L("Edda", "And I am warm now, keeper, and I am talking now, and I owe you answers, and I owe you more than answers. When I get back to Greyhook, I am telling everyone about Marrow Bay, and about the nineteen-year-old keeper who would not let the sea win."),
      L("Wren", "Stay the night, Edda. The cottage is warm, Bram snores, and the storm will be gone by morning."),
      L("Edda", "I think I will, keeper. And in the morning, I will write to my sister, and I will tell her everything, and she will not believe a word of it, and then she will see the Meridian Star come into harbour, and she will believe.")
    );
  }
  lines.push(
    L("Edda", "What else about Greyhook?", [
      choice("Tell me about your sister", [
        L("Edda", "My sister is called Mara, and she is older than me by three years, and wiser than me by ten, and she has told me, many times, that I should stop sailing and come home and keep the shop, and I have told her, many times, that I will, and I have never once meant it."),
        L("Edda", "She keeps a house at the top of the hill, and she leaves a lamp burning in the window when I am at sea, and she writes me letters that I read on the boat, and she worries, and she pretends she does not worry, and she worries anyway."),
        L("Edda", "When I get back, I am going to tell her about the blanket, and the crank, and the keeper, and the flare, and she is going to say: Edda, you are impossible, and then she is going to hug me, and then she is going to feed me, and then she is going to tell me to stop sailing, and I am going to say yes, and mean no."),
        L("Wren", "She sounds like she loves you very much, Edda."),
        L("Edda", "Aye, keeper. She does. And I love her, and I am going home, and that is the whole of it."),
      ], "askedGreyhookSister"),
      choice("What is the Greyhook run like?", [
        L("Edda", "The Greyhook run is two days, north to south, with the gap at Marrow Bay the only deep-water passage between the headland and the rocks, and it is the run every cargo sailor on this coast makes, sooner or later."),
        L("Edda", "In fair weather, it is a fine run: the coast on your left, the open sea on your right, and the light of Marrow Bay to show you the gap, and the harbour waiting at the end of it."),
        L("Edda", "In foul weather, it is a hard run: the wind straight off the grey water, the sea standing up, and the light the only thing between you and the rocks. I have made it forty times, keeper, and tonight was the forty-first, and the light was dark, and the rocks were waiting."),
        L("Wren", "Forty times, and the light was burning every time. Until tonight."),
        L("Edda", "Aye. And tonight, you are lighting it again, and the forty-second run will be a fair one, and the light will be burning, and that is the whole of it."),
      ], "askedGreyhookRun"),
      choice("Will you sail again after tonight?", [
        L("Edda", "Aye, keeper. The sea took my boat, and it did not take me, and I am not going to let it have the last word. I am going to find my crew, and buy a new boat, and go back out on the water, because I am a sailor, and sailors sail."),
        L("Edda", "The sea is not my enemy, and it is not my friend. It is the sea. And I am a sailor, and sailors sail, even after the sea has tried to drown them. Especially after."),
        L("Wren", "Even after tonight?"),
        L("Edda", "Especially after tonight, keeper. Because tonight I learned that there is a keeper on this cliff who will light the lamp for a ship she has never met, and give her blanket to a sailor she has never met, and fire a flare for a crew she has never met. A sea with keepers like that in it is a sea worth sailing."),
      ], "askedGreyhookAgain"),
    ])
  );
  return lines;
}

function eddaStormNight(world) {
  const lines = [
    L("Edda", "The night I went in the water, keeper. Aye, I will tell you, because talking keeps me awake, and awake is good, and the story is the only way to make sense of it."),
    L("Edda", "The storm came on us the way a wave comes on a boat — all at once, and from nowhere, and with no time to get out of its way. The wind took the sail, the sea took the rudder, and then the sea took the boat, and then the sea took me."),
    L("Edda", "I do not remember going in, keeper. I remember the cold, and the dark, and the rocks, and the sound of the water in my ears, and the feeling of the sea holding me, the way a mother holds a child, only colder, and without the love."),
    L("Edda", "I remember thinking: this is it. This is how it ends. On a rock, in a storm, in the dark, with no light and no boat and no one to know. And then I thought: no. Not tonight. Not like this. Not on a rock, in a storm, with a whole life still in me."),
    L("Edda", "I held on, keeper. I held on to the rock, and I held on to the rope, and I held on to the thought of my sister's lamp in the window, and I held on until the sea let go of me, and I crawled up onto this shore, and I lay there, and I waited."),
    L("Edda", "And then you came, keeper, with a blanket in your hands, and a lamp in your voice, and you said: easy, I am Wren, apprentice keeper at the lighthouse, and you are on Marrow Bay, and you are safe — or as safe as anyone is in this storm."),
    L("Edda", "And I believed you, keeper. Because you were warm, and you were steady, and you were nineteen years old, and you were not frightened, or you were frightened and you did it anyway, which is the same thing, only better."),
    L("Wren", "I was frightened, Edda. I still am."),
    L("Edda", "Good, keeper. Then you are doing it right. A keeper who is not frightened on a night like this is a keeper who is not paying attention. And a sailor who is not frightened in the water is a sailor who has forgotten what the sea can do."),
  ];
  if (world.flags.eddaBlanketGiven) {
    lines.push(
      L("Edda", "And now I am warm, keeper, and I can feel my fingers again, and I can feel my feet again, and I can tell you the whole story without my teeth chattering, and that is a miracle, actually."),
      L("Wren", "Warmth first, Edda. Before talk, before the boat, before all of it."),
      L("Edda", "Aye. Warmth first. And then the crank, and then the lamp, and then the flare, and then the ship, and then the harbour. That is the order of things, keeper, and it has never yet been otherwise.")
    );
  } else {
    lines.push(
      L("Edda", "But I am cold, keeper, and I am getting colder, and the story only keeps me awake for so long. If you have anything warm — anything at all — bring it, and I will tell you the rest when I can feel my feet again."),
      L("Wren", "The blanket, Edda. In the cottage, by the door. I'm going for it now."),
      L("Edda", "Hurry, keeper. I am trying very hard not to become a story the fishermen tell.")
    );
  }
  lines.push(
    L("Edda", "What else about that night?", [
      choice("What did the water feel like?", [
        L("Edda", "Cold, keeper. Colder than anything you have ever felt, and darker than anything you have ever seen, and louder than anything you have ever heard, all at the same time."),
        L("Edda", "The water was black, and the sky was black, and the rocks were black, and the only thing that was not black was the foam, white as bone, and the lightning, white as a knife, and the thought in my head, which was: hold on."),
        L("Edda", "I held on, keeper. To the rock, and to the rope, and to the thought of my sister's lamp, and to the thought that somewhere, on a cliff, there was a lighthouse, and a keeper, and a light, and that the light would come, even if I could not see it yet."),
        L("Wren", "And the light is coming, Edda. It's lit, and it's sweeping, and the ship will see it."),
        L("Edda", "Aye, keeper. And so will my crew, if they are out there, and so will the harbour, and so will my sister, in her window, two days north. The light is coming, and it is coming for all of us."),
      ], "askedStormWater"),
      choice("What were you thinking, in the water?", [
        L("Edda", "I was thinking about my sister, keeper. About her house, and her lamp, and her letters, and the way she says: Edda, you are impossible, and then she hugs me, and then she feeds me."),
        L("Edda", "I was thinking about my crew, and Ansel, and Mira, and Joss, and Pip, and whether they were safe, and whether they were wondering where I was, and whether they would remember me if I did not come back."),
        L("Edda", "And I was thinking about the boat, keeper, and the salt fish, and the wool, and the crockery, and how all of it was gone, and how none of it mattered, because I was alive, and the boat was a story for later."),
        L("Wren", "And now you're here, Edda. Alive, and warm, and telling me about it."),
        L("Edda", "Aye, keeper. Alive, and warm, and telling you about it, because of your blanket, and your lamp, and your flare. That is the whole of it."),
      ], "askedStormThoughts"),
      choice("How did you get to this shore?", [
        L("Edda", "I do not know, keeper, not really. I remember the water, and the rocks, and the cold, and then I remember this shore, and the rain, and the sound of the gulls, or what I thought were gulls, in the dark."),
        L("Edda", "The sea brought me here, keeper, the way it brings everything to this shore, sooner or later: boats, and crates, and cranks, and sailors. The sea gives back what it takes, and it gave me back, and I am grateful, even though I do not understand it."),
        L("Wren", "The sea gives back what it takes. Bram says that about the crank, too."),
        L("Edda", "Aye. Bram is right, keeper. The sea took my boat, and it gave me back, and it took the crank, and it gave it back in the rowboat, and it will take the Meridian Star, or it will give her back, and the light is the thing that decides which."),
      ], "askedStormShore"),
    ])
  );
  return lines;
}

function eddaHarbourWaiting(world) {
  const lines = [
    L("Edda", "The harbour, keeper. Aye, I will tell you what is waiting in the harbour, because the harbour is the reason the Meridian Star is out there, and the reason her crew is out there with her."),
    L("Edda", "The harbour is a small place, as harbours go: a stone quay, a row of warehouses, a chandlery, a school with a piano on order, and houses with lights in their windows that stay lit later than they should on a storm night."),
    L("Edda", "The harbour-master keeps a log of every ship that comes in, and he has already written the Meridian Star in it, in pencil, because he does not write a ship in ink until she is tied up safe."),
    L("Edda", "The fishermen have pulled their boats up and gone home. The chandlers have left the lamp oil barrels stacked by the door, waiting for the sixty barrels aboard the Meridian Star. The schoolmistress has cleared a corner of the schoolroom for the piano, and she has told the children it is coming."),
    L("Edda", "Dara Venn's sister keeps a house at the top of the harbour hill, and she has left a lamp burning in the window, the way the wives and sisters of sailors have done for as long as there have been sailors and windows."),
    L("Edda", "Pellam Rook's wife has made a stew and put it on the back of the stove, and she will not eat any of it until he is home, because that is the bargain she made with the sea a long time ago."),
    L("Edda", "Merrick Hale's boy is asleep in his bed with his father's old cap on the pillow beside him, and he does not know the storm is out there, and that is the way his mother means to keep it."),
    L("Edda", "Tobin Ash's mother has not slept at all. She is sitting by her own window, watching the same dark water her son is sailing on, and she is thinking the same thought every mother of a sailor thinks on a storm night: come home."),
    L("Wren", "A whole harbour, waiting on one light."),
    L("Edda", "Aye, keeper. That is what the light is for. Not the beam, not the lens, not the clockwork. The quay at dawn, full of people, with a ship tied up safe."),
  ];
  if (world.flags.shipTurned) {
    lines.push(
      L("Edda", "And she is coming, keeper. The Meridian Star is turning for the harbour mouth, and by morning she will be tied up safe, and the harbour-master will cross out the pencil and write her in ink, and the whole harbour will come down to the quay to meet her."),
      L("Wren", "The quay at dawn, full of people."),
      L("Edda", "Aye. And you will be there, keeper, standing on the quay with salt in your hair, and a story you will tell for the rest of your life. And I will be there too, warm and dry, because of your blanket.")
    );
  } else if (world.flags.lampLit) {
    lines.push(
      L("Edda", "The beam is sweeping now, keeper, and the harbour can see it, and the harbour knows the light is manned, and the harbour is waiting, and the ship is turning, and the quay at dawn will be a busy place."),
      L("Wren", "Finish it with the flare, Edda. High and red."),
      L("Edda", "Aye, keeper. High and red, and the captain will see it, and the harbour will see it, and the whole bay will know the ship is coming home.")
    );
  }
  lines.push(
    L("Edda", "What else about the harbour?", [
      choice("Tell me about the schoolmistress and the piano", [
        L("Edda", "The schoolmistress has cleared a corner of the schoolroom for the piano, keeper, and she has told the children it is coming, and the children have told their parents, and the whole harbour knows about the piano."),
        L("Edda", "The school saved for three years to buy it, and the children have been practicing on a painted keyboard, drawn on a board, because that is what you do when you have no piano and you want one very much."),
        L("Edda", "When the Meridian Star comes in, keeper, the piano will be carried ashore, and the children will gather around it, and the schoolmistress will play the first note, and the whole harbour will hear it, and that is what the light is for."),
        L("Wren", "The first note, played in the schoolroom, because the lamp was lit."),
        L("Edda", "Aye, keeper. The first note, and the second, and the third, and all the notes after that. That is what you are lighting the lamp for, tonight."),
      ], "askedHarbourPiano"),
      choice("Tell me about Tobin Ash's mother", [
        L("Edda", "Tobin Ash's mother has not slept at all, keeper. She is sitting by her own window, watching the same dark water her son is sailing on, and she is thinking the same thought every mother of a sailor thinks on a storm night: come home."),
        L("Edda", "She has made his bed, and she has laid out his clothes, and she has put a plate on the table, and she will not eat any of it until he is home, because that is the bargain she made with the sea a long time ago."),
        L("Edda", "When the Meridian Star comes in, keeper, she will be on the quay, before anyone else, and she will see her son, and she will hold him, and she will not let go, and the whole harbour will pretend not to see her crying, because that is what harbours do."),
        L("Wren", "Come home. That's all she's thinking."),
        L("Edda", "Aye, keeper. Come home. And the light is the thing that brings him home. Light it, and let her sleep, and let him come home."),
      ], "askedHarbourMother"),
      choice("What will the quay look like at dawn?", [
        L("Edda", "If the Meridian Star makes harbour, keeper, the quay at dawn will be a busy place: the harbour-master with his log, the chandlers with their carts, the farmers with their wagons for the grain, the schoolmistress with her children, and you, standing on the quay with salt in your hair."),
        L("Edda", "The ship will come in slow, under her own power, and the crew will throw lines, and the harbour will catch them, and the whole bay will let out a breath it has been holding all night."),
        L("Edda", "And the harbour-master will cross out the pencil, and write her in ink, and the schoolmistress will clear her corner, and the farmers will fetch their grain, and the chandlers will stack their barrels, and the children will have their piano."),
        L("Wren", "And my crew — your crew — will be there too, Edda."),
        L("Edda", "Aye, keeper. My crew will be there, and your crew will be there, and the whole harbour will be there, and the light will be lit, and the ship will be safe. That is what the quay at dawn looks like. That is what we are working for."),
      ], "askedHarbourDawn"),
    ])
  );
  return lines;
}

function eddaBlanketTrade(world) {
  const lines = [
    L("Edda", "The blanket, keeper. Aye, I will tell you about the blanket, because the blanket is the most important thing on this cliff tonight, after the lamp, and it deserves to be talked about."),
    L("Edda", "Warmth is the first thing a person in the water needs, keeper. Before talk, before the boat, before all of it. A blanket is worth more than a boat, on the night you need it."),
    L("Edda", "I was freezing, keeper. I was so cold I had forgotten what warm felt like, and then you wrapped that wool blanket around my shoulders, and I stopped shivering almost at once, and I could feel my fingers again, and I did not think I would feel my fingers again."),
    L("Edda", "A keeper who gives away her blanket is not losing a blanket, keeper. She is buying a crank, and a friend, and a story, and a debt that I will repay, and repay, and repay, for as long as I live."),
    L("Edda", "The blanket is heavy, and grey, and still warm from the hearth, and it smells of woodsmoke, and it is the warmest thing I have felt in hours, and I am not giving it back, keeper, not until I am warm, and dry, and safe, and home."),
    L("Wren", "It's yours, Edda. As long as you need it."),
    L("Edda", "Thank you, keeper. For the blanket, and for the light, and for all of it. You saved me a great deal of suffering tonight, and I do not forget debts like that."),
    L("Edda", "And here — take this. I found it in the rowboat, wedged under the thwart. A brass crank. I do not know what it winds, but it is heavy, and it is yours now, because the sea gave it to me, and I am giving it to you."),
  ];
  if (world.flags.eddaBlanketGiven) {
    lines.push(
      L("Edda", "And the crank is yours now, keeper, and it fits the clockwork, and the clockwork turns the lens, and the lens throws the beam, and the beam saves the ship. A blanket for a crank, and a crank for a light, and a light for a ship. That is a fair trade, keeper, and the sea itself would approve of it."),
      L("Wren", "A fair trade, Edda. The sea gave it to you, and you gave it to me."),
      L("Edda", "Aye. And when I get back to Greyhook, I am going to tell everyone about the blanket, and the crank, and the keeper, and they are not going to believe me, and then they are going to see the Meridian Star come into harbour, and they are going to believe.")
    );
  } else {
    lines.push(
      L("Edda", "But I am cold, keeper, and I do not have the blanket yet, and the crank is still in my hand, or in the rowboat, or somewhere between the two, and I will not part with it until I am warm."),
      L("Wren", "The blanket is in the cottage, by the door. I'll fetch it. Don't move — the rocks are slick and the tide is coming in."),
      L("Edda", "Hurry, keeper. Warmth first, and then the crank, and then the lamp, and then the flare, and then the ship. That is the order of things.")
    );
  }
  lines.push(
    L("Edda", "What else about the blanket?", [
      choice("Why is warmth more important than anything else?", [
        L("Edda", "Because a cold sailor cannot think, keeper, and a sailor who cannot think cannot sail, and a sailor who cannot sail is only a person in the water, waiting to be saved."),
        L("Edda", "Warmth brings the thinking back, and the thinking brings the doing back, and the doing brings the living back. That is why the blanket comes first, before talk, before the boat, before all of it."),
        L("Wren", "Warmth first. Then talk."),
        L("Edda", "Aye, keeper. Warmth first, and then talk, and then the crank, and then the lamp, and then the ship. You knew that already, I think. You brought the blanket before you brought the questions."),
      ], "askedBlanketWarmth"),
      choice("Where did you find the crank?", [
        L("Edda", "In the rowboat, keeper, wedged under the thwart, heavy and brass, and I do not know what it winds, but I know salvage when I see it."),
        L("Edda", "The rowboat is mine, or it was mine, before the storm unfolded it, and the crank was in it, and I do not know how it got there, and I do not care, because the sea gives back what it takes, sooner or later, and usually in a rowboat."),
        L("Wren", "Bram says the same thing about the crank. He lost it years ago."),
        L("Edda", "Then it came back, keeper, after all these years, the way the sea gives back what it takes. Fit it gentle, and wind it slow, and listen for the gears to remember what they are for."),
      ], "askedBlanketCrank"),
      choice("Will you keep the blanket?", [
        L("Edda", "I will keep it until I am warm, and dry, and safe, and home, keeper, and then I will wash it, and fold it, and bring it back to this cottage, and put it by the door, where it belongs, for the next sailor who washes up on these rocks."),
        L("Edda", "Because that is how a blanket works, keeper. It is not yours, and it is not mine. It is the bay's, and it goes where it is needed, and tonight it was needed here, on my shoulders, and tomorrow it will be needed somewhere else."),
        L("Wren", "By the door, for the next sailor."),
        L("Edda", "Aye, keeper. By the door, for the next sailor, and the next, and the next. That is the whole of it. A blanket is a promise, the same as a light."),
      ], "askedBlanketKeep"),
    ])
  );
  return lines;
}

function eddaThePiano(world) {
  const lines = [
    L("Edda", "The piano, keeper. Aye, I will tell you about the piano, because the piano is the strangest cargo I have ever heard of, and the best reason I have ever heard to light a lamp."),
    L("Edda", "One upright piano, bound for the harbour school, lashed to the deck of the Meridian Star under tarpaulin, and talked about by the whole crew, every day, since they loaded it in Greyhook."),
    L("Edda", "The school saved for three years to buy it, keeper. Three years of fairs, and raffles, and pennies in a jar, and the schoolmistress has cleared a corner of the schoolroom for it, and the children have been told it is coming, and the children have told their parents."),
    L("Edda", "The cook says a ship that carries a piano deserves to make harbour. The bosun says he will carry it ashore himself, if he has to, one key at a time. The boy of seventeen says he has never seen a piano, and he wants to hear it played."),
    L("Edda", "And the captain — Captain Sorren, who has run this coast for twenty-two years without losing a ship — the captain says nothing about the piano, keeper, because he does not have to. He just taps his charts, and looks at the coast, and waits for the light."),
    L("Wren", "A piano, on a ship, in a storm. It's the strangest thing I've heard tonight, Edda."),
    L("Edda", "Aye, keeper. And the best thing, too. Because a ship that carries timber is carrying wood, and a ship that carries grain is carrying food, and a ship that carries a piano is carrying music, and music is the thing that makes a harbour a home, and not just a place where boats stop."),
    L("Edda", "If the Meridian Star makes harbour, keeper, the piano will be carried ashore, and the children will gather around it, and the schoolmistress will play the first note, and the whole harbour will hear it, and that is what the light is for."),
  ];
  if (world.flags.shipTurned) {
    lines.push(
      L("Edda", "And she turned, keeper. The Meridian Star turned for the harbour mouth, and the piano is safe, and the children will hear it, and the schoolmistress will play the first note, and the whole harbour will know the ship came home."),
      L("Wren", "The first note, played in the schoolroom, because the lamp was lit."),
      L("Edda", "Aye, keeper. The first note, and the second, and the third, and all the notes after that. That is what you lit the lamp for, tonight.")
    );
  } else if (world.flags.lampLit) {
    lines.push(
      L("Edda", "The beam is sweeping now, keeper, and the captain will see it, and he will turn, and the piano will come into harbour, safe as houses, and the children will hear it, and the schoolmistress will play the first note."),
      L("Wren", "Finish it with the flare, Edda. High and red, for the piano."),
      L("Edda", "Aye, keeper. High and red, for the piano, and for the crew, and for the grain, and for the oil, and for all of it. Fire it, and let the music come home.")
    );
  } else {
    lines.push(
      L("Edda", "If she strikes the rocks, keeper, the piano will be at the bottom of the bay, and the school will have nothing to play, and the children will have nothing to hear, and three years of saving will be gone, in one wave."),
      L("Wren", "Then the lamp has to burn, Edda. For the piano, if nothing else."),
      L("Edda", "For the piano, keeper. And for the crew, and for the grain, and for the oil. Light the lamp, and let the music come home.")
    );
  }
  lines.push(
    L("Edda", "What else about the piano?", [
      choice("Have you ever heard a piano played?", [
        L("Edda", "Once, keeper, in Greyhook, in a hall by the harbour, when I was younger. A woman played, and the whole hall went quiet, and the sea went quiet, or it seemed to, and I thought: that is what music is. It is the sound of a harbour at peace."),
        L("Edda", "I have never forgotten it, keeper. And I have never forgotten the way the children in Greyhook gather around a piano, the way they gather around a boat, or a fire, or a story — because a piano is all three, in a way. It is a boat, and a fire, and a story, all at once."),
        L("Wren", "I hope I hear it played, Edda. In the schoolroom, at dawn."),
        L("Edda", "You will, keeper. If the light is lit, you will hear it, and the whole harbour will hear it, and the sea will hear it, and the sea will know that the ship came home."),
      ], "askedPianoHeard"),
      choice("Why does the crew care so much about a piano?", [
        L("Edda", "Because sailors are sentimental, keeper, even when they pretend they are not. They have carried timber, and grain, and oil, and glass, and none of it ever made them talk the way the piano does."),
        L("Edda", "The timber is for the yards, and the grain is for the farms, and the oil is for the lamps, and the glass is for the shops, but the piano is for the children, and the children are for the future, and the future is the thing a sailor is sailing for, even when she does not know it."),
        L("Wren", "The piano is the future."),
        L("Edda", "Aye, keeper. The piano is the future, lashed to the deck under tarpaulin, in a storm, on a ship that is heading for the rocks. Light the lamp, and let the future come home."),
      ], "askedPianoCrew"),
      choice("What will the first note sound like?", [
        L("Edda", "It will sound like dawn, keeper. Like the storm breaking, and the rain thinning, and the gulls coming back, and the harbour waking up, and a ship tied up safe, and a schoolroom full of children, holding their breath."),
        L("Edda", "The schoolmistress will play the first note, keeper, and the children will hear it, and they will not believe it, and then they will believe it, and then they will cheer, and the whole harbour will hear them cheering, and that is what the first note sounds like."),
        L("Wren", "Dawn, in one note."),
        L("Edda", "Aye, keeper. Dawn, in one note, played on a piano that came home on a ship that turned away from the rocks, because a keeper lit a lamp. That is the whole of it."),
      ], "askedPianoNote"),
    ])
  );
  return lines;
}

function bramBaySayings(world) {
  const lines = [
    L("Bram", "The sayings of the bay, girl. Aye, I will teach you them, because a keeper who does not know the sayings is a keeper who does not know the bay."),
    L("Bram", "The first is the one you already know: keep the light, and the light keeps you. Tend the lamp and the lamp will tend the bay, and the bay will tend you, because a bay with a working light is a bay with ships coming in."),
    L("Bram", "The second is: oil, lens, polish, match — in that order, and no skipping. The order matters because the lamp is a sequence, not a pile of parts. Skip a step and the lamp will remind you, usually at the worst possible moment."),
    L("Bram", "The third is: a keeper thinks clear or a keeper thinks not at all. Slow down, breathe, and do the next thing properly. The sea does not hurry, and neither should you."),
    L("Bram", "The fourth is: the sea is not your enemy, and it is not your friend. It is the sea. Do not hate it for the storm, and do not thank it for the calm. It does what it does, and your job is to be ready for both."),
    L("Bram", "The fifth is: at high tide they are covered, at low tide they grin. About the rocks, girl. The danger is not always visible, and the times when it is hidden are the times when it is worst."),
    L("Bram", "The sixth is: a cracked lens scatters the beam, and a scattered beam saves no one. Fix it properly, or do not pretend it is fixed. The spare lens is there for a reason."),
    L("Bram", "The seventh is: fire the flare high, or do not fire it at all. A flare fired low is eaten by the rocks. A flare fired high is seen for miles. Height is everything."),
    L("Bram", "The eighth is: the gulls come back when the storm breaks, and so will you. The storm ends, girl. It always ends. Hold on until the gulls come back."),
    L("Bram", "And the last is the one Tomas said to me on my first night, and the one I say to you now: the chair is hard, the nights are long, and the light is worth every minute of it."),
    L("Wren", "Keep the light, oil, lens, polish, match, think clear, the sea is the sea, the rocks grin, the lens must be whole, the flare goes high, the gulls come back, and the chair is hard but the light is worth it."),
    L("Bram", "Aye, girl. You have them all, and you have them in order, and that is more than I had on my first night. Say them on the stairs, if the creed runs out."),
  ];
  if (world.flags.lampLit) {
    lines.push(
      L("Bram", "And tonight you have lived every one of them, girl. You kept the light, and the light kept the bay, and the gulls will come back at dawn, and the chair will be yours when you are ready for it."),
      L("Wren", "The chair is hard, Bram. But the light is worth it."),
      L("Bram", "Aye. It always was, girl. It always was.")
    );
  }
  lines.push(
    L("Bram", "Which saying do you want to hear again?", [
      choice("The one about the gulls", [
        L("Bram", "The gulls come back when the storm breaks, and so will you. The storm ends, girl. It always ends. The rain thins, the wind drops, the gulls come back to the cliff and start complaining again, and you will still be here, with the lamp lit and the ship safe."),
        L("Bram", "Hold on until the gulls come back, girl. That is the whole of it. The gulls are the clock, and the storm is the hour, and dawn is the morning after."),
        L("Wren", "I'll listen for the gulls, Bram. At dawn."),
        L("Bram", "You will hear them, girl. Forty-one of them, complaining about the weather, the way they always do. And you will laugh, because you made it through the night."),
      ], "askedSayingGulls"),
      choice("The one about the blanket", [
        L("Bram", "A blanket is worth more than a boat, on the night you need it. Warmth is the first thing a person in the water needs, before talk, before the boat, before all of it."),
        L("Bram", "Edda taught me that one, or rather, the night taught it to both of us. A keeper who gives away her blanket is not losing a blanket. She is buying a crank, and a friend, and a story."),
        L("Wren", "I gave her the blanket, Bram. And she gave me the crank."),
        L("Bram", "Aye, girl. And the crank fits the clockwork, and the clockwork turns the lens, and the lens throws the beam, and the beam saves the ship. A blanket for a ship, girl. That is a fair trade, and the sea itself would approve of it."),
      ], "askedSayingBlanket"),
      choice("The one about counting", [
        L("Bram", "Count the gulls, count the tides, count the ships. Paying attention is the whole of the keeper's trade."),
        L("Bram", "Count everything, even the things that do not seem to matter, because on the night when everything matters at once, you will already know how to count, and you will not have to learn it in the dark."),
        L("Bram", "Forty-one gulls. High tide at midnight. One ship, coming in. All counted, all known, all ready — except the ship, which nobody counted, and which is why I am talking to you by lamplight instead of sleeping."),
        L("Wren", "Forty-one gulls, Bram. I'll count them again at dawn."),
        L("Bram", "Do that, girl. And count the ships, too. Count them all, and write them down, and the logbook will remember them for you."),
      ], "askedSayingCounting"),
    ])
  );
  return lines;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function getDialogue(npcId, world) {
  const w = world || {};
  const flags = w.flags || {};
  if (npcId === "bram") {
    if (flags.shipTurned || flags.flareFired) return bramEnding(w);
    if (flags.lampLit) return bramLampLit(w);
    if (flags.pipeGiven) return bramAfterPipe(w);
    // Not met yet, or met but no pipe: first meeting covers both, and it
    // adapts when Wren already carries the pipe.
    return bramFirstMeeting(w);
  }
  if (npcId === "edda") {
    if (flags.shipTurned || flags.flareFired) return eddaEnding(w);
    if (flags.flareLit || (flags.lampLit && flags.clockWound)) return eddaFlareReady(w);
    if (flags.eddaBlanketGiven) return eddaAfterBlanket(w);
    return eddaFirstMeeting(w);
  }
  // Unknown NPC: Wren thinks out loud instead of crashing.
  return [
    L("Wren", "There's nobody here to talk to. Just me, the wind, and a ship that needs a light."),
  ];
}

// Wren's thoughts, expanded: 2-3 thought lines per quest stage (7 stages).
// wrenThought() below is preserved verbatim — it returns the single most
// direct hint for the stage, so the Hint system never changes behaviour.
// WREN_THOUGHTS holds the fuller set (the direct hint first, then two
// more in-character reflections), and wrenThoughtAll() returns the whole
// stage's set for any UI that wants to show more than one line.
export const WREN_THOUGHTS = {
  0: [
    "Oil and matches, both in the cottage. The oil can is by the hearth; the matches are on the table. Take both before I do anything else.",
    "Bram is sitting by the fire with forty years of keeper's habit in his chair, and the shelves hold everything a keeper needs — if I look properly, instead of panicking.",
    "The lamp is dark, the lens is cracked, the clockwork is still, and there is a ship coming in. One thing at a time, Wren. Oil first, then matches, then Bram.",
  ],
  1: [
    "Bram wants his pipe before he'll say another useful word. It's on the shelf above the logbook. Take it, then use it on him.",
    "A keeper thinks clear or a keeper thinks not at all — and Bram thinks clearest with a pipe in his hand. Pipe first. Then the lens, then the lamp, then the sea.",
    "The logbook says the spare lens is hidden where no thief would look, and the clockwork only turns if it's wound with its own crank. Bram knows where the lens is. The pipe is the price of the secret.",
  ],
  2: [
    "Edda is freezing on the shore and I have the wool blanket. Use the blanket on her — she said she found a brass crank in the rowboat.",
    "The spare lens is behind the logbook shelf — loose floorboard, third from the wall — but Edda is cold now, and the lens will wait, and Edda will not. Blanket first, then lens, then lamp.",
    "A blanket is worth more than a boat, on the night you need it. Edda needs warmth before anything else — before talk, before the boat, before all of it.",
  ],
  3: [
    "Lamp work, in order: oil the lamp, fit the spare lens, polish it, and light it with a match. Oil, lens, polish, match — in that order, and no skipping.",
    "The reservoir takes the whole can, the lens sits in the assembly like an egg in a nest, and the cloth is on the shore by the tide pools. Slow and steady, Wren. The sea doesn't care what I remember. It cares what I do.",
    "Bram's voice in my head: polish until I can see my own worry in it. If I can see my own face in the glass, the glass is clean enough to throw a beam.",
  ],
  4: [
    "The lamp is lit. Now fit the brass crank into the clockwork in the lamp room — use the crank on the clockwork.",
    "The beam is burning but it isn't turning, and a still beam only lights one patch of water. Anselm Voss built the clockwork to turn, and the crank is the only key to it. Fit it gentle, wind it slow.",
    "Edda's salvage, Bram's clockwork, my hands. The crank slides into the socket like it was made for it — because it was. Wind it till the gears remember what they're for.",
  ],
  5: [
    "The lamp is lit and turning. Now the flare: combine it with the matches to light it, then fire it from the shore signal point.",
    "The flare is on the shore path, red and dry in its tube. A red flare over a sweeping beam is the oldest sentence in the sailor's language, and it only ever means one thing: turn.",
    "Fire it high, or do not fire it at all. The signal point at the top of the path is the highest ground on the cliff, and the rocks eat light down low. Height is everything.",
  ],
  6: [
    "It's done. The beam is sweeping, the flare is up, and the ship is turning for harbour. Marrow Bay endures.",
    "The Meridian Star is turning away from the rocks, turning for the harbour mouth, with a piano aboard and a boy of seventeen on his first voyage. The quay at dawn will be full of people, and the ship will be tied up safe.",
    "Keep the light, and the light keeps you. Tonight I kept it, and it kept the bay, and the ship, and everyone aboard her. That is the whole of the job, and it is enough.",
  ],
};

// The full set of Wren's thoughts for the current quest stage, as an array
// of 3 lines (direct hint first). Pure function of world; never mutates it.
export function wrenThoughtAll(world) {
  const w = world || {};
  const flags = w.flags || {};
  const inv = w.inventory || [];
  const has = function (id) { return inv.indexOf(id) !== -1; };
  let stage = typeof w.quest === "number" ? w.quest : 0;
  if (flags.shipTurned || flags.flareFired) stage = 6;
  else if (flags.clockWound) stage = 5;
  else if (flags.lampLit) stage = 4;
  else if (flags.crankTaken) stage = 3;
  else if (flags.pipeGiven) stage = 2;
  else if (has("oilCan") && has("matches")) stage = 1;
  else stage = 0;
  return (WREN_THOUGHTS[stage] || WREN_THOUGHTS[0]).slice();
}

// Wren's thoughts — the Hint system. One honest line about the current
// quest stage, so a stuck player always has a next step. Reads world.quest
// when present and derives it from flags otherwise.
export function wrenThought(world) {
  const w = world || {};
  const flags = w.flags || {};
  const inv = w.inventory || [];
  const has = function (id) { return inv.indexOf(id) !== -1; };

  let stage = typeof w.quest === "number" ? w.quest : 0;
  if (flags.shipTurned || flags.flareFired) stage = 6;
  else if (flags.clockWound) stage = 5;
  else if (flags.lampLit) stage = 4;
  else if (flags.crankTaken) stage = 3;
  else if (flags.pipeGiven) stage = 2;
  else if (has("oilCan") && has("matches")) stage = 1;
  else stage = 0;

  switch (stage) {
    case 0:
      if (!has("oilCan") && !has("matches")) {
        return "Oil and matches, both in the cottage. The oil can is by the hearth; the matches are on the table. Take both before I do anything else.";
      }
      if (!has("oilCan")) return "I have the matches. Now the oil can — it's by the hearth, dented brass, half full. A lamp without oil is just a tall ornament.";
      return "I have the oil. Now the matches — waxed box on the cottage table. Then I can talk to Bram properly.";
    case 1:
      if (has("pipe")) return "I have Bram's pipe. He said to use it on him — put it in his hand, don't just wave it about. Then he'll tell me where the spare lens is hidden.";
      return "Bram wants his pipe before he'll say another useful word. It's on the shelf above the logbook. Take it, then use it on him.";
    case 2:
      if (!flags.lensTaken && flags.lensRevealed) return "The spare lens is behind the logbook shelf — loose floorboard, third from the wall. Take it, then go and warm Edda on the shore. She has the crank.";
      if (!flags.eddaBlanketGiven) {
        if (has("blanket")) return "Edda is freezing on the shore and I have the wool blanket. Use the blanket on her — she said she found a brass crank in the rowboat.";
        return "Edda needs warmth, and the wool blanket is in the cottage by the door. Fetch it, take it to the shore, and use it on her. She has the crank the clockwork needs.";
      }
      return "Edda is warm and the crank is mine. Now the lamp room: oil the lamp, fit the spare lens, polish it, and light it.";
    case 3: {
      const missing = [];
      if (!flags.lampOiled) missing.push("oil the lamp");
      if (!flags.lensFitted) missing.push("fit the spare lens");
      if (!flags.lensPolished) missing.push("polish the lens");
      if (!flags.lampLit) missing.push("light it with a match");
      if (missing.length === 0) return "The lamp is lit. Now the clockwork — it needs the crank.";
      if (!flags.lensTaken) return "I still need the spare lens — behind the logbook shelf in the cottage, loose floorboard. Bram told me where it hides.";
      if (!has("spareLens") && !flags.lensFitted) return "The spare lens is in my pack or in the lamp room. Fit it into the lens assembly, then polish it with the cloth.";
      if (!has("cloth") && !flags.lensPolished) return "I need the polishing cloth — it's on the shore, near the tide pools. Polish the fitted lens till it shines.";
      return "Lamp work, in order: " + missing.join(", then ") + ". Oil, lens, polish, match.";
    }
    case 4:
      if (!flags.crankFitted) {
        if (has("crank")) return "The lamp is lit. Now fit the brass crank into the clockwork in the lamp room — use the crank on the clockwork.";
        return "The lamp is lit, but the beam isn't turning. I need the crank — Edda found it in the rowboat, and she'll trade it for warmth.";
      }
      return "The crank is fitted. Now use the clockwork again and wind it till the gears catch and the beam starts to sweep.";
    case 5:
      if (!flags.flareLit) {
        if (has("flare")) return "The lamp is lit and turning. Now the flare: combine it with the matches to light it, then fire it from the shore signal point.";
        return "The lamp is lit and turning. Now I need the signal flare — it's on the shore path. Combine it with matches, then fire it high.";
      }
      return "The flare is lit. Fire it from the signal point on the shore — high, red, over the rocks — and the ship will turn.";
    case 6:
      return "It's done. The beam is sweeping, the flare is up, and the ship is turning for harbour. Marrow Bay endures.";
    default:
      return "One thing at a time. Oil, lens, polish, match — and then the flare. The ship is waiting.";
  }
}

export default getDialogue;
