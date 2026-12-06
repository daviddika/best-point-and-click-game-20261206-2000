// lore.js — "The Last Light of Marrow Bay"
// The written history of the bay: Bram's keeper log, the story of the
// incoming ship, the storm verses Wren recites to steady herself, and the
// keeper's oath. Pure data, no side effects. dialogue.js imports these and
// quotes them; nothing here changes any game state.
//
// All of it is original and in-world. The bay keeps its own calendar —
// Stormtide, Gullmonth, Longlight, and the rest — and its own reckoning of
// years, counted in keepers rather than kings.

// ---------------------------------------------------------------------------
// KEEPER_LOG — Bram's logbook, kept in his own hand across forty years.
// Each entry is dated by the bay calendar. The logbook in the cottage holds
// these words; Bram quotes from them when he talks, and Wren reads them
// when she needs to remember why the light matters.
// ---------------------------------------------------------------------------

export const KEEPER_LOG = [
  {
    date: "3rd of Stormtide, the year I took the chair",
    title: "My first night",
    text: "I took the keeper's chair tonight, and the chair took me. The old keeper — Tomas, with his gammy leg and his pipe that never went out — showed me the lamp once, the clockwork once, and the logbook once, and then he walked down the hill and never came back up it. I stood in the lamp room after dark with the storm beating on the glass and thought: this is a job for a braver man. Then I oiled the lamp, because the lamp did not care whether I was brave. I fitted the lens the way Tomas showed me, slow and square, and I polished it until I could see my own frightened face in it, and I struck the match. The beam went out over the sea like a hand opening. Somewhere out there a ship I will never meet saw it and turned, and I understood the whole of the job in that one moment: you do the work, and the work does the saving, and you never get to see the faces of the people you save. I wrote that down so I would not forget it on the nights when the work feels small.",
  },
  {
    date: "19th of Longlight, the year of the dry summer",
    title: "The cracked lens",
    text: "The great lens cracked today, and I heard it happen — a sound like a knuckle popping, small and final, in the middle of a quiet afternoon. A hairline, running from the rim to the heart of the glass, fine as a hair and twice as stubborn. I stood and looked at it for a long while, the way you look at a friend who has just told you bad news. The lens has thrown this beam for longer than I have been alive, through gales that tore the slates off the cottage roof and seas that came right up over the cliff path. It was the last gale that did it, I think — the wind got under the lamp room door and slammed it, and the whole assembly shuddered, and somewhere in that shudder the glass gave up a little of itself. A cracked lens scatters the beam. I have seen it with my own eyes tonight: instead of one clean road of light, the sea gets a handful of broken pieces, none of them pointing where a captain needs them. I have ordered a spare, and I have hidden it where no thief and no storm can find it, behind the logbook shelf, under the loose floorboard, third from the wall. I write this plainly because a secret nobody can find is no better than a lens nobody can fit.",
  },
  {
    date: "27th of Stormtide, the year of the grey gulls",
    title: "The storm of '98",
    text: "They will call it the storm of '98, and the young ones will think that is a name, but I was here and I know it was not a name, it was a week. Seven nights of wind that never dropped below a scream, and rain that came sideways, and a sea that stood up on its hind legs and tried to climb the cliff. On the third night the beam went out — not the lamp, the beam: the clockwork jammed, a tooth broke off a gear, and the lens sat still and stared at one patch of water while the storm did its worst. I wound it by hand that night, an old man with a crank and a prayer, turning the lens a little at a time, all night, until my shoulders gave out at dawn. On the fifth night a ship came in — a timber carrier, deep laden, her captain shouting at the dark — and I watched her lights come on toward the rocks and I could do nothing but keep the beam moving and pray she saw it. She did. She turned so late her wake crossed the outer teeth, and I have never been so glad to be wrong about a ship. On the seventh night the storm broke like a fever, and the gulls came back, and I sat in this chair and shook for an hour, and then I wrote all of this down so that the next keeper would know: the light is not a building, it is a promise you keep with your hands, one winding at a time.",
  },
  {
    date: "9th of Gullmonth, the year the wreckers came",
    title: "The wreckers",
    text: "Wreckers came through the bay this spring, the kind of men who pray for dark nights and broken ships, and I hid the spare lens that same week. They came up the cliff path with their lanterns shuttered and their talk all smooth, asking after the light and the lens and the clockwork, as if they were only curious travellers. I gave them tea and I gave them nothing else, and I watched them from the window until their boat was out of sight. That night I took the spare lens from its cradle in the lamp room and I wrapped it in sailcloth and I put it under the loose floorboard behind the logbook shelf, third from the wall, and I nailed the board down loose enough to lift and tight enough to look like every other board. A lighthouse keeps its spare the way a sailor keeps his knife: close, quiet, and never where a stranger would look. If you are reading this, girl, and I am too stiff to climb the shelf myself, then the lens is yours to lift, and the secret is yours to keep, and the wreckers are long gone, and good riddance to them.",
  },
  {
    date: "14th of Longlight, the year of the white currants",
    title: "The clockwork's maker",
    text: "I oiled the clockwork today, the way the maker's own notes tell me to, and I thought about the man who built it, the way I do every year on this day. His name was Anselm Voss, and he came from the north with a cart full of brass and a head full of numbers, and he built this clockwork to turn a lens the size of a cartwheel with nothing but weights and teeth and patience. He stayed three months. He ate at my table, he slept in the spare room, and he talked to the gears the way some men talk to horses — low and steady, like they might spook. When he left he gave me a tin of oil and a warning: never force the crank, never let the gears run dry, and never, ever let a landsman wind it who does not know the difference between winding and wrenching. The crank he made fits one socket and one socket only, and it is the only key to this machine. I lost that crank years ago — the sea took it, or a gull took it, or I put it somewhere clever and forgot the cleverness — and I have wound the clockwork by hand ever since, a little at a time, like turning a millstone. If a crank ever comes back to this bay, girl, fit it gentle, wind it slow, and listen for the gears to remember what they are for. They will. Anselm built them to remember.",
  },
  {
    date: "2nd of Stormtide, the year of the three ships",
    title: "Three ships in one night",
    text: "Three ships in one night, and I have never been so tired, nor so proud. The first was a fishing boat out of the north, her engine dead, her crew bailing with buckets and shouting at the dark. The beam found her, and she followed it in like a child following a candle down a hall. The second was a coal barge, low in the water, her captain too proud to turn back and too tired to turn right — the beam swept across her bridge and she turned, and I saw her running lights swing away from the rocks like a door closing. The third I never saw at all, only her lights, far out, holding steady on the line the beam draws for them. Three ships, one night, one lamp, one keeper, one match. I write this down because on the bad nights — and there are bad nights, when the oil runs low and the wind gets in and the lens fogs — I read this entry and I remember that the light is not for me. It is for the ships I will never meet, and the crews I will never know, and the families waiting in harbours I have never seen. That is the whole of the job, and it is enough.",
  },
  {
    date: "21st of Gullmonth, the year the gulls nested in the tower",
    title: "The previous keeper",
    text: "Tomas is dead ten years today, and I went up to the lamp room and I polished the lens for him, the way he taught me, slow circles, no shortcuts. He was the keeper before me, and he was the one who told me the first rule of this light: the lamp is never yours, you only hold it for the next keeper. He kept this light for thirty-one years, through storms that took the roof and seas that took the boats, and he never once let it go dark on his watch. He taught me to oil the reservoir before the storm, not during it. He taught me to polish the lens with a cloth, not a rag, and to hold the spare like it was made of dawn. He taught me the creed, and he made me say it back until I could say it without thinking, because on the night you need it, thinking is too slow. He is buried in the churchyard down the coast, under a stone that says KEEPER, and nothing else, because nothing else needed saying. When my time comes, girl, bury me beside him, and tell the next keeper what I am telling you now: the chair is hard, the nights are long, and the light is worth every minute of it.",
  },
  {
    date: "30th of Stormtide, the year the sea came over the path",
    title: "The tide that took the path",
    text: "The sea came right up over the cliff path today, and for an hour the shore was not a shore at all, only water and rock and foam. I watched from the lamp room window as the tide took the lower steps, one by one, and I thought about all the feet that have climbed those steps — keepers, fishermen, wreckers, and now a girl of nineteen who runs up them like they are nothing. The tide pool by the rocks filled and emptied three times in an hour, and the little crab in it held on to its rock like it was holding on for both of us. I have lived on this cliff for forty years and the sea still surprises me. That is the first thing a keeper learns and the last thing he forgets: the sea is not your enemy, and it is not your friend. It is the sea. It does what it does, and your job is to make sure that when it does it, there is a light burning for the people caught in it. The path will dry. The steps will be rebuilt. The light will be lit. That is the order of things, and it has never yet been otherwise.",
  },
];

export const KEEPER_LOG_MORE = [
  {
    date: "11th of Longlight, the year of the short winter",
    title: "Oil, and why we never skimp it",
    text: "A young keeper asked me once — not Wren, a boy from the harbour, years ago — why we fill the reservoir to the brim when half would do for a calm night. I told him what Tomas told me: the lamp does not know what kind of night it is going to be. You fill it in the afternoon, when your hands are steady and the wind is only a rumour, because at midnight, when the storm is doing its worst and the ship is on the rocks, you will not be able to pour oil straight. A thirsty lamp is a dark lamp, and a dark lamp is a wreck waiting for a name. So fill it to the brim, every time, even on the calm nights, especially on the calm nights, because the calm nights are the ones that teach you to be careless. The oil can lives by the hearth, where I can see it, and the matches live in oilcloth on the table, where they stay dry, and the lamp lives in the tower, where it belongs. That is the whole of it. Oil, lens, polish, match — in that order, and no skipping, not even once, not even when you are sure.",
  },
  {
    date: "5th of Gullmonth, the year the lamp went out at noon",
    title: "The day the beam failed",
    text: "The lamp went out at noon today, in flat calm, in broad daylight, with no storm and no excuse, and I stood in the lamp room and laughed, because if you do not laugh at a lamp that goes out at noon you will cry at it instead. The wick had burned down to nothing — forty years of wicks, and I had let this one go too long, telling myself it had another week in it. It did not. I trimmed it, I oiled the reservoir, I polished the lens even though it did not need polishing, and I struck the match, and the beam came back like a dog that had only gone around the corner. I write this down so the next keeper knows: the lamp does not fail only in storms. It fails on quiet afternoons, when you are thinking about something else, and that is why you check it every day, storm or no storm, the way you check your own pulse. A keeper who only tends the light when the weather is bad is a keeper who will lose a ship on a fine day.",
  },
  {
    date: "17th of Stormtide, the year of the empty harbour",
    title: "The apprentice who left",
    text: "The apprentice before Wren left today. His name was Jory, and he was a good lad, and he lasted eleven days. On the twelfth day a storm came in, the way storms do, and he stood in the lamp room and watched the sea stand up, and he said to me, Bram, I did not know it would be like this, and I said, nobody does, until they do. He packed his bag that night and he walked down the hill in the morning, and I did not stop him, because a keeper who stays out of fear is worse than a keeper who leaves out of honesty. I gave him a hot meal and I gave him my blessing and I told him the bay would be here if he ever changed his mind. I write this down not to judge the boy — he was honest, and honesty is worth more than bravery in a lighthouse — but so that the next keeper knows: the job is not the lamp, the job is the staying. The lamp is the easy part. The staying is the whole of it. Wren stayed. She climbed the hill in the middle of a proper storm, and she did not ask whether it would be like this, she asked what to do first. That is the difference, and it is everything.",
  },
  {
    date: "23rd of Longlight, the year the roof went",
    title: "The night the roof went",
    text: "The cottage roof went tonight — not the whole of it, only the north corner, but enough to let the rain in and the wind after it, and I spent the night with a bucket and a blanket and a prayer. The storm that took it was not even a great storm, only a mean one, the kind that finds the weak place and worries at it until it gives. I fixed it in the morning with slate and tar and a great deal of swearing, and I fixed the weak place twice over, because a roof that has failed once will fail again in the same place if you let it. The cottage is forty years of repairs, one on top of another, and every repair is a story: this beam is from the year of the wreckers, that slate is from the year the sea came over the path, this door is from the year Tomas died and I could not bear to look at his old door any longer. A lighthouse is not a building, girl. It is a promise that has been repaired so many times it has become a place. Keep the roof, keep the lamp, and keep the promise, and the place will keep you.",
  },
  {
    date: "8th of Gullmonth, the year of the grey gulls",
    title: "Counting gulls",
    text: "I counted the gulls today, the way I do every year on this day, and there were forty-one of them on the cliff, which is three fewer than last year and eleven fewer than the year before. The old fishermen say the gull count tells you what kind of winter is coming, but I have counted gulls for forty years and I have learned that the gull count tells you only one thing: how many gulls there are. Still, I count them, because counting is a way of paying attention, and paying attention is the whole of the keeper's trade. You count the gulls, you count the tides, you count the ships, you count the oil in the can and the matches in the box, and when the night comes when everything matters at once, you already know how to count, and you do not have to learn it in the dark. Forty-one gulls. The tide will be high at midnight. The oil can is half full. The matches are dry. The lamp is waiting. All counted, all known, all ready — except the ship, which is coming in, and which nobody counted, and which is why I am writing this by lamplight instead of sleeping.",
  },
  {
    date: "1st of Stormtide, tonight",
    title: "For the next keeper",
    text: "I am writing this tonight, with the storm beating on the glass and a ship coming in and a girl of nineteen climbing my stairs, and I do not know how tonight ends, so I will write it plainly, in case this is the last page. The lamp is dark. The lens is cracked. The clockwork is still. The crank is lost. The spare lens is behind the logbook shelf, third board from the wall, wrapped in sailcloth. The oil is by the hearth. The matches are on the table. The blanket is by the door. The flare is on the shore path. The cloth is by the tide pools. Everything she needs is here, in this cottage and on this cliff, and everything she needs to know is in this book. If you are reading this, girl, then you are the keeper now, whether you meant to be or not, and the bay is yours to keep. Oil, lens, polish, match. Wind the clock. Fire the flare. Keep the light, and the light keeps you. That is the whole of the job, and it is enough, and it always was.",
  },
];

// The full log in reading order: Bram's forty years, then his last page.
export const KEEPER_LOG_ALL = KEEPER_LOG.concat(KEEPER_LOG_MORE);

// ---------------------------------------------------------------------------
// SHIP_LORE — the incoming ship, the Meridian Star.
// Bram has watched her lights; Edda saw her before she went into the water.
// What follows is what the bay knows about her: her name, her cargo, her
// captain, her crew, and why she is close enough to the rocks to matter.
// ---------------------------------------------------------------------------

export const SHIP_LORE = {
  name: "the Meridian Star",
  kind: "a coastal trader, three masts, deep laden",
  captain: {
    name: "Captain Ilya Sorren",
    story:
      "Captain Ilya Sorren has run the coast for twenty-two years, and he has never once lost a ship, which is the kind of record that makes a man trust his charts more than his eyes. He is fifty-four, grey at the temples, with a voice like a rusted hinge and a habit of tapping his charts with one finger while he thinks. He trusts the Meridian Star the way a rider trusts a good horse — completely, and a little too much. He has made the Greyhook run forty times, and forty times the light of Marrow Bay has shown him the gap, and forty times he has sailed through it without a second thought. Tonight is the forty-first time, and the light is dark, and his charts say the gap is where it always was, and his eyes say the coast is a black wall with no gap in it at all. He is doing what good captains do: holding his course, trusting his instruments, and waiting for a light that has not come. If the beam sweeps across his bridge, he will turn. He has turned forty times before. He only needs to see it once more.",
  },
  cargo: [
    {
      item: "Timber from the northern forests",
      detail:
        "Forty tonnes of cut pine and oak, bound for the harbour yards, stacked below decks and lashed down tight. Timber is patient cargo — it does not spoil, it does not complain — but it is heavy, and a heavy ship turns slowly, and a slow turn is the difference between a gap and a rock.",
    },
    {
      item: "Barrels of lamp oil",
      detail:
        "Sixty barrels of lamp oil, iron-hooped and wax-sealed, bound for the harbour chandlers. There is a joke in it that nobody on the Meridian Star is laughing at tonight: a ship full of lamp oil, sailing toward a lighthouse whose lamp is dark. If she strikes the rocks, the oil will be in the sea before the crew is out of the water.",
    },
    {
      item: "Sacks of seed grain",
      detail:
        "Two hundred sacks of seed grain for the spring planting, stowed forward, dry and carefully covered. The harbour farms are waiting on this grain the way a man waits on rain — if it does not come, the planting does not happen, and if the planting does not happen, the winter after is a hungry one. The grain is not worth a ship, and the crew know it, but they also know the farms.",
    },
    {
      item: "Crates of glassware and crockery",
      detail:
        "Twelve crates of glassware and crockery from the northern kilns, packed in straw, bound for the harbour shops. It is the lightest cargo aboard and the most breakable, and the crew have a saying about it: if you hear the glass, you have already hit something.",
    },
    {
      item: "A piano, bound for the harbour school",
      detail:
        "One upright piano, bound for the harbour school, lashed to the deck under tarpaulin and talked about by the whole crew. The school saved for three years to buy it. The cook says a ship that carries a piano deserves to make harbour, and the crew have decided to take it personally if she does not.",
    },
  ],
  crew: [
    {
      name: "First Mate Dara Venn",
      detail:
        "Dara Venn has sailed with Sorren for nine years, and she is the one who reads the weather the way other people read letters. She was the first to say the light was dark — she said it quietly, to the captain, the way you tell a man his house is on fire — and she is the one standing at the rail now, watching the coast for a beam that is not there. She has a sister in the harbour, and a letter in her pocket she meant to post in Greyhook, and she intends to post it herself.",
    },
    {
      name: "Cook Pellam Rook",
      detail:
        "Pellam Rook has cooked on the Meridian Star for six years, and he keeps the galley the way Bram keeps the lamp: low, steady, and never quite out. He has already laid out the bread and the salt pork for the morning, because a cook who stops cooking has stopped believing the ship will make harbour, and Pellam Rook has not stopped believing.",
    },
    {
      name: "Bosun Merrick Hale",
      detail:
        "Merrick Hale is the bosun, and he is the one who will go over the side first if the ship strikes, because that is what a bosun does. He has rigged a line from the bow to the mast, and he has told the youngest hand, twice, to stay clear of the rails. He is not frightened. He is busy, which is the same thing, only useful.",
    },
    {
      name: "Young hand Tobin Ash",
      detail:
        "Tobin Ash is seventeen, on his first voyage, and he is the one the crew are all quietly watching, because a boy's first storm tells you what kind of sailor he will be. He is at the rail with Dara, holding on with both hands, saying nothing, and doing everything he is told, and that is exactly right for a first storm.",
    },
  ],
  route:
    "Greyhook to the harbour, two days north to south, with the gap at Marrow Bay the only deep-water passage between the headland and the rocks. The route is marked on every chart on the coast, and the mark for the gap is a small star, drawn in the same ink as the lighthouse, because the chart-makers knew what every captain knows: the gap is only a gap when the light is burning.",
  whyCloseToRocks:
    "The storm has pushed her further inshore than her captain meant to go. The wind is coming straight off the grey water, no land to slow it, and it has been shoving the Meridian Star toward the coast for six hours, a little at a time, the way a tide shoves a boat. Her captain has corrected for it, and corrected again, but a storm does not stop shoving because you have corrected for it. She is making for the gap, and the gap is full of rocks, and without the beam she will read the cliff as open water, and the rocks will read her as another ship to eat. She has perhaps an hour before the sea makes the choice for her.",
  signals:
    "A red flare over a sweeping beam is the oldest sentence in the sailor's language, and it only ever means one thing: turn. The beam says the light is manned. The flare says the bay is watching. Together they say: the gap is here, the rocks are there, and the harbour is waiting. A captain who sees both does not hesitate. He turns.",
};

// ---------------------------------------------------------------------------
// STORM_VERSES — short verses Wren recites to steady herself on the stairs.
// Bram taught her the first of them; the rest she learned from the logbook,
// from Edda, and from the storm itself. Each one is four to six lines.
// ---------------------------------------------------------------------------

export const STORM_VERSES = [
  {
    title: "The Keeper's Stair",
    lines: [
      "One foot, then the other, then the door,",
      "the lamp is dark and the sea is sore,",
      "the wind may howl and the rain may pour,",
      "but I have climbed this stair before.",
    ],
  },
  {
    title: "The Beam",
    lines: [
      "A beam is a road that the sea cannot take,",
      "a line of gold across a black lake,",
      "it does not hurry, it does not break,",
      "it only asks the dark to wake.",
    ],
  },
  {
    title: "The Rocks",
    lines: [
      "Black teeth, black water, white foam,",
      "the rocks do not care if you are coming home,",
      "they wait in the dark like a held breath,",
      "and the light is the line between life and death.",
    ],
  },
  {
    title: "The Flare",
    lines: [
      "Red over the rocks, red over the sea,",
      "a small red star that says: turn to me,",
      "the captain sees it and the captain knows,",
      "the bay is watching, and the harbour is close.",
    ],
  },
  {
    title: "The Clockwork",
    lines: [
      "Turn, little gears, turn slow and true,",
      "the lens is waiting, and the sea is too,",
      "a crank, a winding, a patient hand,",
      "and the light goes out across the land.",
    ],
  },
  {
    title: "The Gull's Bargain",
    lines: [
      "The gull does not ask the sea to be kind,",
      "it only rides the wind it can find,",
      "so I will ride this storm the same,",
      "and light the lamp, and earn my name.",
    ],
  },
  {
    title: "The Logbook's Last Page",
    lines: [
      "Oil, lens, polish, match,",
      "wind the clock and light the latch,",
      "fire the flare and watch her turn,",
      "and let the lamp do what it was made to burn.",
    ],
  },
  {
    title: "Dawn",
    lines: [
      "The storm will break like a fever at dawn,",
      "the rain will thin and the gulls will be drawn,",
      "back to the cliff and the brightening sea,",
      "and the light will be lit, and the ship will be free.",
    ],
  },
];

// ---------------------------------------------------------------------------
// LIGHTKEEPER_CREED — the keeper's oath. Bram made Wren say it back until
// she could say it without thinking, because on the night you need it,
// thinking is too slow. Eight lines, one promise each.
// ---------------------------------------------------------------------------

export const LIGHTKEEPER_CREED = [
  "I keep the light, and the light keeps the bay.",
  "I oil the lamp before the storm, not during it.",
  "I polish the lens until I can see my own worry in it.",
  "I wind the clock, and I let the beam sweep the whole sea.",
  "I do not wait for permission to act when a ship is on the rocks.",
  "I do the work with my hands, and I let the work do the saving.",
  "I remember the ships I will never meet, and the crews I will never know.",
  "Keep the light, and the light keeps you.",
];

export default KEEPER_LOG_ALL;

// ---------------------------------------------------------------------------
// THE_GAP — the passage between the headland and the rocks, as Bram knows
// it. Every keeper learns the gap by heart, because the gap is the whole
// reason the light exists.
// ---------------------------------------------------------------------------

export const THE_GAP = {
  name: "the gap at Marrow Bay",
  description:
    "The gap is not a gap at all, not really. It is a passage of deep water, perhaps two hundred paces wide, between the headland to the north and the outer teeth to the south, and it is the only way into the harbour that does not cross the rocks. From the sea it looks like nothing — a stretch of dark water like any other stretch of dark water — and that is the danger of it. A captain who cannot see the light reads the cliff as open water, and he reads the rocks as a shadow, and he sails straight on, and the sea does the rest. The gap is marked on the charts with a small star, and the star is drawn in the same ink as the lighthouse, because the chart-makers understood what Bram has spent forty years learning: the gap is only a gap when the light is burning. When the lamp is dark, the gap is a rumour, and a rumour is not enough to steer by.",
  theHeadland:
    "The headland to the north is a shoulder of black rock, high and sheer, with gulls nesting in its cracks and grass growing in tufts along its top. In daylight it is a landmark any sailor can read. In a storm, at night, it is a black wall, and a captain who sees it too late has already made his mistake. The headland does not forgive, and it does not forget, and it has watched more ships pass than any living keeper has counted.",
  theOuterTeeth:
    "The outer teeth are a row of black rocks, low in the water, half-covered at high tide and grinning at low tide. They have eaten more ships than Greyhook harbour has ever launched, and they look hungry tonight. The teeth do not move, and they do not need to. The sea brings the ships to them. Every keeper learns the teeth by heart: the first tooth, the second tooth, the broken tooth that looks like a gap but is not a gap, and the last tooth, the one the fishermen call the Widowmaker, because it took three boats in one winter and the widows still leave flowers on the cliff above it.",
  theInnerShelf:
    "Inside the gap, the water shelves up over a flat of rock that the charts mark as the inner shelf. At low tide a man could walk on it, if he did not mind the weed and the crabs and the cold. At high tide it is covered, and it looks like deep water, and a ship that strays onto it will ground herself gently, the way a tired horse lies down, and then the tide will go out and leave her there, and the sea will do the rest. The inner shelf is the reason the flare must be fired high: from down low, a captain cannot see the shelf at all.",
  howTheBeamMarksIt:
    "When the lamp is lit and the clockwork is wound, the beam sweeps the sea, out and back, out and back, and once in every sweep it crosses the gap, and for that one moment the whole passage is lit up like a road. A captain who sees the beam cross the gap knows where the gap is. A captain who sees the beam cross the rocks knows where the rocks are. That is the whole of the light's work: it draws the map on the water, again and again, until the ship is through. Without the beam, there is no map. Without the map, there is only the dark, and the rocks, and the sea.",
};

// ---------------------------------------------------------------------------
// HARBOUR_WAITING — what is waiting for the Meridian Star in the harbour.
// Edda has family in Greyhook; the harbour has families of its own.
// ---------------------------------------------------------------------------

export const HARBOUR_WAITING = {
  harbour: "the harbour at the foot of the bay",
  description:
    "The harbour is a small place, as harbours go: a stone quay, a row of warehouses, a chandlery, a school with a piano on order, and houses with lights in their windows that stay lit later than they should on a storm night. The harbour-master keeps a log of every ship that comes in, and he has already written the Meridian Star in it, in pencil, because he does not write a ship in ink until she is tied up safe. The fishermen have pulled their boats up and gone home. The chandlers have left the lamp oil barrels stacked by the door, waiting for the sixty barrels aboard the Meridian Star. The schoolmistress has cleared a corner of the schoolroom for the piano, and she has told the children it is coming, and the children have told their parents, and the whole harbour knows about the piano. That is how a harbour works: a ship is never only a ship. She is timber for the yards, and grain for the farms, and oil for the lamps, and a piano for the children, and a crew with families, and a captain with a record, and a letter in a first mate's pocket. When the Meridian Star comes in, the whole harbour will come down to the quay to meet her, the way it always does, and the harbour-master will cross out the pencil and write her in ink.",
  theFamilies:
    "Dara Venn's sister keeps a house at the top of the harbour hill, and she has left a lamp burning in the window, the way the wives and sisters of sailors have done for as long as there have been sailors and windows. Pellam Rook's wife has made a stew and put it on the back of the stove, and she will not eat any of it until he is home, because that is the bargain she made with the sea a long time ago. Merrick Hale's boy is asleep in his bed with his father's old cap on the pillow beside him, and he does not know the storm is out there, and that is the way his mother means to keep it. Tobin Ash's mother has not slept at all. She is sitting by her own window, watching the same dark water her son is sailing on, and she is thinking the same thought every mother of a sailor thinks on a storm night: come home.",
  theQuayAtDawn:
    "If the Meridian Star makes harbour, the quay at dawn will be a busy place: the harbour-master with his log, the chandlers with their carts, the farmers with their wagons for the grain, the schoolmistress with her children, and Bram's girl Wren, nineteen years old, standing on the quay with salt in her hair and a story she will tell for the rest of her life. The ship will come in slow, under her own power, and the crew will throw lines, and the harbour will catch them, and the whole bay will let out a breath it has been holding all night. That is what the light is for. Not the beam, not the lens, not the clockwork. The quay at dawn, full of people, with a ship tied up safe. Everything else is only the way you get there.",
};

// ---------------------------------------------------------------------------
// BAY_SAYINGS — the sayings of the bay. Bram quotes them constantly; Wren
// has heard most of them so often she can say them back in her sleep.
// Each saying carries Bram's own explanation of what it means.
// ---------------------------------------------------------------------------

export const BAY_SAYINGS = [
  {
    saying: "Keep the light, and the light keeps you.",
    meaning:
      "Bram says this one most, and he means it literally. Tend the lamp and the lamp will tend the bay, and the bay will tend you, because a bay with a working light is a bay with ships coming in, and ships coming in means work, and food, and a roof that stays on. Neglect the lamp and the bay neglects you, and it will not even be unkind about it. It will simply forget you.",
  },
  {
    saying: "Oil, lens, polish, match — in that order, and no skipping.",
    meaning:
      "The order matters because the lamp is a sequence, not a pile of parts. Oil without a lens is a fire with nowhere to go. A lens without polish is a window with mud on it. A match without oil is a flash and then dark. Do it in order and the lamp does the rest. Skip a step and the lamp will remind you, usually at the worst possible moment.",
  },
  {
    saying: "A keeper thinks clear or a keeper thinks not at all.",
    meaning:
      "Bram says this when Wren is rushing, and he means: slow down, breathe, and do the next thing properly. A frightened keeper makes mistakes, and a rushing keeper makes worse ones. The sea does not hurry, and neither should you. Pipe first, then the lens, then the lamp, then the sea.",
  },
  {
    saying: "The sea is not your enemy, and it is not your friend. It is the sea.",
    meaning:
      "Do not hate the sea for the storm, and do not thank it for the calm. It does what it does, and your job is to be ready for both. A keeper who hates the sea will stop listening to it, and a keeper who loves the sea will stop respecting it, and both of them will lose a ship.",
  },
  {
    saying: "At high tide they're covered. At low tide they grin.",
    meaning:
      "About the rocks. The danger is not always visible, and the times when it is hidden are the times when it is worst. A captain who can see the rocks can steer around them. A captain who cannot see them needs the light to tell him where they are. That is why the light matters most on the nights when the sea looks calm.",
  },
  {
    saying: "A cracked lens scatters the beam, and a scattered beam saves no one.",
    meaning:
      "A half-working light is not half a light. It is no light at all, because a captain who sees a broken beam will trust it anyway, and trust in a broken beam is worse than no beam at all. Fix it properly, or do not pretend it is fixed. The spare lens is there for a reason.",
  },
  {
    saying: "The clockwork only turns if it's wound with its own crank.",
    meaning:
      "Anselm Voss built the clockwork to take one crank and one crank only, and Bram has never found a substitute, because there is not one. Some things in this world have exactly one key, and the wise keeper does not waste a storm night looking for another. Find the crank, fit it gentle, wind it slow.",
  },
  {
    saying: "Fire the flare high, or do not fire it at all.",
    meaning:
      "A flare fired low is eaten by the rocks. A flare fired high is seen for miles. Height is everything, and the signal point at the top of the path is the highest ground on the cliff for a reason. Climb to it, even in the rain, even when your legs are shaking, because the ship cannot see a flare that is hiding behind a rock.",
  },
  {
    saying: "The gulls come back when the storm breaks, and so will you.",
    meaning:
      "Bram says this on the worst nights, and he means: the storm ends. It always ends. The rain thins, the wind drops, the gulls come back to the cliff and start complaining again, and you will still be here, with the lamp lit and the ship safe. Hold on until the gulls come back.",
  },
  {
    saying: "A blanket is worth more than a boat, on the night you need it.",
    meaning:
      "Edda taught Bram this one, or rather, the night taught it to both of them. Warmth is the first thing a person in the water needs, before talk, before the boat, before all of it. A keeper who gives away her blanket is not losing a blanket. She is buying a crank, and a friend, and a story.",
  },
  {
    saying: "Count the gulls, count the tides, count the ships.",
    meaning:
      "Paying attention is the whole of the keeper's trade. Count everything, even the things that do not seem to matter, because on the night when everything matters at once, you will already know how to count, and you will not have to learn it in the dark. Forty-one gulls. High tide at midnight. One ship, coming in.",
  },
  {
    saying: "The chair is hard, the nights are long, and the light is worth every minute of it.",
    meaning:
      "Tomas said this to Bram, and Bram says it to Wren, and one day Wren will say it to the next keeper. It is the whole of the job, in one sentence, and it is true in a way that makes the hard chair and the long nights seem small. The light is worth it. It always was.",
  },
];

// ---------------------------------------------------------------------------
// STORM_VERSES_MORE — four more verses, for the long climb and the longer
// night. Wren recites these on the stairs when the first eight run out.
// ---------------------------------------------------------------------------

export const STORM_VERSES_MORE = [
  {
    title: "The Spare Lens",
    lines: [
      "Wrapped in sailcloth, under the floor,",
      "third board from the wall, behind the door,",
      "a secret kept for the night it is needed,",
      "a lens that was hidden, and now is heeded.",
    ],
  },
  {
    title: "The Blanket",
    lines: [
      "Grey wool, heavy wool, warm from the hearth,",
      "worth more than gold on a cold night's path,",
      "give it to the sailor, shivering and blue,",
      "and the sea will pay you back, the way the sea will do.",
    ],
  },
  {
    title: "The Captain's Turn",
    lines: [
      "He holds his course and he trusts his chart,",
      "he does not know the light has gone dark,",
      "but show him the beam and he will turn,",
      "the way a good captain does — quick, and sure, and stern.",
    ],
  },
  {
    title: "The Keeper's Chair",
    lines: [
      "Forty years in the chair, and the chair is hard,",
      "but the light is the light, and the bay is the yard,",
      "sit in it steady, sit in it true,",
      "and one day the chair will belong to you.",
    ],
  },
];

export const STORM_VERSES_ALL = STORM_VERSES.concat(STORM_VERSES_MORE);

// ---------------------------------------------------------------------------
// CREED_NOTES — Bram's own notes on the keeper's oath, written in the
// margin of the logbook beside the creed, in a smaller and shakier hand.
// ---------------------------------------------------------------------------

export const CREED_NOTES = [
  {
    line: "I keep the light, and the light keeps the bay.",
    note: "The first line is the whole oath, and the rest is only the explanation. If you remember nothing else on the night you need it, remember this: you keep the light, and the light keeps everything else.",
  },
  {
    line: "I oil the lamp before the storm, not during it.",
    note: "Fill the reservoir in the afternoon, when your hands are steady. At midnight, in a storm, you will not be able to pour oil straight, and a thirsty lamp is a dark lamp, and a dark lamp is a wreck waiting for a name.",
  },
  {
    line: "I polish the lens until I can see my own worry in it.",
    note: "If you can see your own face in the glass, the glass is clean enough to throw a beam. If you can only see salt and haze, polish it again. A lens with salt on it is a window with mud on it.",
  },
  {
    line: "I wind the clock, and I let the beam sweep the whole sea.",
    note: "A beam that sits still is a beam that is only watching one patch of water, and the ship is never on that patch. Wind the clock, let it turn, and let the light do its work the way Anselm Voss meant it to.",
  },
  {
    line: "I do not wait for permission to act when a ship is on the rocks.",
    note: "This is the line that makes a keeper. Anyone can tend a lamp on a calm night. A keeper is the person who climbs the stairs in a storm without being told, and lights the dark because the dark needs lighting.",
  },
  {
    line: "I do the work with my hands, and I let the work do the saving.",
    note: "You will never see the faces of the people you save. You will only see the beam go out, and the ship turn, and that has to be enough. Do the work, and let the work do the saving, and do not ask for more.",
  },
  {
    line: "I remember the ships I will never meet, and the crews I will never know.",
    note: "Three ships in one night, and I never learned a single name aboard any of them. Remember them anyway. They are the reason the chair is hard and the nights are long, and they are the reason it is worth it.",
  },
  {
    line: "Keep the light, and the light keeps you.",
    note: "Tomas said this to me on my first night, and I have said it every night since, and one day Wren will say it to the next keeper, and the light will still be burning. That is the whole of the job, and it is enough.",
  },
];

// ---------------------------------------------------------------------------
// THE_LIGHTHOUSE_ITSELF — the tower, as Wren sees it on her first night.
// The plaque by the door reads MARROW BAY LIGHT — ERECTED 1887 — KEEP THE
// LIGHT, AND THE LIGHT KEEPS YOU. The tower has outlasted three keepers.
// ---------------------------------------------------------------------------

export const THE_LIGHTHOUSE_ITSELF = {
  tower:
    "The tower is a tapered column of stone and brick, banded red and white the way lighthouses are, with a gallery at the top and a lamp room above that, and a roof like a pointed hat. It stands on the cliff at the head of the bay, where the wind hits it first and the sea can see it from ten miles out. In daylight it is a handsome thing, solid and certain. In a storm, at night, it is a black finger against a blacker sky — and no light at its tip, until Wren climbs the stairs and puts one there.",
  cottage:
    "The cottage leans against the tower the way an old dog leans against its master: close, warm, and a little bit lopsided. It has one fire, one chair that matters, one shelf that holds everything a keeper reaches for without looking, and a floorboard, third from the wall, that lifts clean. The cottage smells of woodsmoke, and oil, and tobacco, and rain coming in under the door. It is the warmest place on the cliff, and tonight it is the only warm place on the cliff.",
  lampRoom:
    "The lamp room is a round room of brass and glass at the top of the tower, with a storm window that looks straight out over the rocks and a door that the wind loves to slam. The great lamp stands in the middle of it, in a brass cradle, with the lens assembly above it and the clockwork beside it, and when it is lit the whole room glows gold. When it is dark, the room is cold, and the brass is cold, and the glass is cold, and the only warm thing in it is the keeper's own breath. Wren has decided she prefers it lit.",
  cliffPath:
    "The cliff path winds down from the lamp room door to the shore, past the signal point at the top, past the tide pools, past the rowboat, down to the rocks where the sea comes in. It is steep, and it is slick in the rain, and the wind tries to push you off it, and it is the only way down. Bram has climbed it ten thousand times. Wren has climbed it twice, and she is already learning to keep her feet wide and her lantern close.",
};

// ---------------------------------------------------------------------------
// WREN_NOTES — Wren's own first entries, written in the back of the logbook
// in a young and hurried hand. She started writing them on her first night,
// because Bram told her a keeper who does not write it down will forget it.
// ---------------------------------------------------------------------------

export const WREN_NOTES = [
  {
    date: "1st of Stormtide, my first night",
    title: "What I know so far",
    text: "I know this much: the lamp is dark, the lens is cracked, the clockwork is still, the crank is lost, and there is a ship coming in. I know the oil is by the hearth and the matches are on the table and the blanket is by the door and Bram's pipe is on the shelf above the logbook. I know Bram will not talk properly until he has his pipe, which is ridiculous, and also, I think, fair. I know Edda is freezing on the shore and she has a crank and I have a blanket and that is a trade the sea itself would approve of. I know the flare is on the shore path and the cloth is by the tide pools. I know oil, lens, polish, match, in that order, and no skipping. I know the storm will break by dawn. I know I am nineteen years old and I am the only keeper on this cliff tonight. I know I am frightened. I am writing it down so that tomorrow, when I am not frightened anymore, I will remember that I was, and that I did it anyway.",
  },
  {
    date: "1st of Stormtide, later the same night",
    title: "The stairs",
    text: "The stairs are steeper than they look from the cottage, and the wind gets in through the tower door, and it loves to kill a flame, exactly the way Bram said it would. I counted the steps on the way up: forty-one. I counted them again on the way down, in case the storm had stolen one: still forty-one. The lantern helps. The verses help more. One foot, then the other, then the door. The lamp is dark and the sea is sore. I said it all the way up, and I was not even embarrassed, because there was nobody there to hear me except the storm, and the storm has heard worse.",
  },
  {
    date: "1st of Stormtide, later still",
    title: "The ship",
    text: "I saw her lights from the storm window, and I understood, for the first time, what Bram means when he says the light is not for me. Her lights were small and far away and pitching with every wave, and there were people on that ship — a captain, a first mate, a cook, a bosun, a boy of seventeen on his first voyage — and none of them know my name, and none of them ever will, and all of them are waiting for a light that I have not lit yet. I am going to light it. I am going to oil the lamp and fit the lens and polish it and strike the match, and then I am going to wind the clock and fire the flare, and then I am going to watch her turn. That is the whole of the job, and it is enough, and it always was. Bram said that. Now I am saying it too.",
  },
];
