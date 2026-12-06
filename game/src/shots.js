// Staged states for screenshots and playtests.
// Each state mutates a fresh world into a deterministic scene that shows,
// at a glance: a painted scene, Wren the character, three hotspots with
// visible glints (drawn by render.js), an open dialogue line, and two
// objects in the inventory strip.

export const SHOT_NAMES = ['start', 'play', 'shore', 'ending'];

function stage(world, { scene, inventory, flags, who, text, player }) {
  world.scene = scene;
  // Wren stands BESIDE the dialogue box (which covers x 200-1080, y 476-626),
  // never behind it, so the character stays visible in the screenshot.
  world.player.x = player ? player.x : 640;
  world.player.y = player ? player.y : 560;
  world.walking = false;
  world.inventory = [...inventory];
  world.selectedItem = null;
  Object.assign(world.flags, flags);
  world.dialogue = { npc: who, lines: [{ who, text }], index: 0 };
  return world;
}

export function applyShotState(world, name) {
  switch (name) {
    case 'start':
      return stage(world, {
        scene: 'cottage',
        inventory: ['oilCan', 'matches'],
        flags: { bramMet: true },
        who: 'Bram',
        text: "Wren! Thank the tides you're here. The lamp is dark and a ship is coming in — and I've lost my pipe again.",
        player: { x: 150, y: 580 },
      });
    case 'play':
      return stage(world, {
        scene: 'lampRoom',
        inventory: ['crank', 'flare'],
        flags: {
          pipeGiven: true, lensRevealed: true, lensTaken: true,
          eddaBlanketGiven: true, crankTaken: true,
          lampOiled: true, lensFitted: true, lensPolished: true,
        },
        who: 'Wren',
        text: 'Oil in, lens fitted and polished. Now — matches to the wick, and the lamp should catch.',
        player: { x: 1150, y: 580 },
      });
    case 'shore':
      return stage(world, {
        scene: 'shore',
        inventory: ['blanket', 'crank'],
        flags: { pipeGiven: true, lensRevealed: true, lensTaken: true, eddaMet: true },
        who: 'Edda',
        text: "Cold… so cold. The rowboat broke on the rocks. If you've a blanket, lass, I'll trade you the crank I salvaged.",
        player: { x: 150, y: 580 },
      });
    case 'ending':
      return stage(world, {
        scene: 'lampRoom',
        inventory: ['crank', 'flare'],
        flags: {
          lampOiled: true,
          lensFitted: true,
          lensPolished: true,
          lampLit: true,
          crankFitted: true,
          clockWound: true,
          flareFired: true,
          shipTurned: true,
        },
        who: 'Wren',
        text: 'The beam is turning — and look, the ship is turning away from the rocks. Marrow Bay is lit again.',
        player: { x: 1150, y: 580 },
      });
    default:
      return world;
  }
}
