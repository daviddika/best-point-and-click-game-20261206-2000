// ui.js — "The Last Light of Marrow Bay"
// All on-canvas UI: top bar, inventory strip, dialogue box, toasts,
// journal overlay, hint line, title / ending / pause screens.
// Drawn on top of the painted scene by renderWorld's caller (main.ts).
// Canvas space is 1280x720. No DOM UI, no network.
//
// Contract (defined by Builder A in world.js):
//   world.scene, world.inventory (item ids), world.selectedItem,
//   world.flags, world.quest, world.cogsFound, world.shipDistance,
//   world.dialogue {npc, lines:[{who,text,choices?}], index},
//   world.toast, world.toastUntil, world.journal, world.ended,
//   world.endStats {time, itemsUsed, dialoguesFound, cogs},
//   world.scenes (SCENES defs with .name per scene)
//   questStatus(world) -> quest text (string, or {text} / {hint})

import { questStatus } from './world.js';

// Item display names (mirror config ITEMS; used if config is unavailable).
export const ITEM_NAMES = {
  oilCan: "Oil Can",
  matches: "Matches",
  logbook: "Keeper's Logbook",
  lantern: "Storm Lantern",
  blanket: "Wool Blanket",
  pipe: "Bram's Pipe",
  spareLens: "Spare Lens",
  crank: "Brass Crank",
  flare: "Signal Flare",
  cloth: "Polishing Cloth",
  cog: "Brass Cog",
};

export const ITEM_ORDER = [
  'oilCan', 'matches', 'logbook', 'lantern', 'blanket', 'pipe',
  'spareLens', 'crank', 'flare', 'cloth', 'cog',
];

// Layout constants (1280x720 space).
const TOP_BAR_H = 44;
const INV_Y = 640;
const INV_H = 68;
const INV_SLOT = 62;
const INV_GAP = 8;
const DIALOGUE_H = 150;

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

// Hit-testing helpers — main.js uses these so clicks always match what is
// drawn here (single source of truth for the strip / dialogue geometry).

// Which inventory item id sits under canvas point (x, y), or null.
export function inventorySlotAt(x, y) {
  const totalW = ITEM_ORDER.length * INV_SLOT + (ITEM_ORDER.length - 1) * INV_GAP;
  const startX = (1280 - totalW) / 2;
  if (y < INV_Y || y > INV_Y + INV_SLOT) return null;
  const rel = x - startX;
  if (rel < 0) return null;
  const idx = Math.floor(rel / (INV_SLOT + INV_GAP));
  if (idx < 0 || idx >= ITEM_ORDER.length) return null;
  if (rel - idx * (INV_SLOT + INV_GAP) >= INV_SLOT) return null;
  return ITEM_ORDER[idx];
}

// Which dialogue choice index sits under canvas point (x, y), or -1.
// Choices are drawn as a single row at the bottom of the dialogue box.
export function dialogueChoiceAt(x, y, world) {
  const dlg = world.dialogue;
  if (!dlg) return -1;
  const lines = dlg.lines || [];
  const line = lines[clamp(dlg.index || 0, 0, Math.max(0, lines.length - 1))];
  if (!line || !line.choices || line.choices.length === 0) return -1;
  const boxW = 880;
  const boxX = (1280 - boxW) / 2;
  const boxY = INV_Y - 14 - DIALOGUE_H;
  const n = Math.min(line.choices.length, 3);
  const rowY = boxY + DIALOGUE_H - 40;
  if (y < rowY || y > rowY + 28) return -1;
  const cw = (boxW - 56) / n;
  const rel = x - (boxX + 28);
  if (rel < 0) return -1;
  const idx = Math.floor(rel / cw);
  if (idx < 0 || idx >= n) return -1;
  if (rel - idx * cw >= cw - 10) return -1;
  return idx;
}

export function createUI() {
  return {
    screen: 'title',      // 'title' | 'play' | 'ending'
    hint: '',             // Wren thought line (H key), '' = none
    journalOpen: false,   // toggled by Q
    paused: false,        // toggled by Esc
  };
}

// ---------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------

export function wrapText(ctx, text, maxWidth) {
  if (!text) return [];
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function vgrad(ctx, x, y, w, h, stops) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  for (const [off, col] of stops) g.addColorStop(off, col);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  return g;
}

function ellipsize(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = String(text);
  while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) {
    t = t.slice(0, -1);
  }
  return t + '…';
}

function questText(world) {
  try {
    const q = questStatus(world);
    if (typeof q === 'string') return q;
    if (q && typeof q === 'object') {
      return q.text || q.hint || q.title || q.quest || '';
    }
    return '';
  } catch (err) {
    // questStatus is Builder A's; if it is unavailable, fall back to a
    // static per-quest hint so the top bar never goes blank.
    return FALLBACK_QUESTS[world.quest || 0] || '';
  }
}

const FALLBACK_QUESTS = [
  'Meet Bram in the cottage and find out what happened to the lamp.',
  'Find oil for the lamp and a way to fit the spare lens.',
  'Fit the lens, polish it, and oil the lamp.',
  'Wind the clockwork and light the great lamp.',
  'Warn the ship: light the signal flare on the shore.',
  'Guide the ship past the rocks and see her turn.',
  'The light is lit. Bring the ship home.',
];

function sceneDisplayName(world) {
  const scene = world.scenes && world.scenes[world.scene];
  if (scene && scene.name) return scene.name;
  return { cottage: 'Keeper’s Cottage', lampRoom: 'Lamp Room', shore: 'The Shore' }[world.scene] || 'Marrow Bay';
}

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ':' + String(r).padStart(2, '0');
}

// ---------------------------------------------------------------------------
// Panels / chrome helpers
// ---------------------------------------------------------------------------

function panel(ctx, x, y, w, h, opts) {
  const o = opts || {};
  const r = o.radius != null ? o.radius : 10;
  ctx.save();
  ctx.fillStyle = o.fill || 'rgba(10,14,24,0.82)';
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  if (o.border) {
    ctx.strokeStyle = o.border;
    ctx.lineWidth = o.borderWidth || 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function goldRule(ctx, x, y, w) {
  ctx.save();
  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, 'rgba(201,162,39,0)');
  g.addColorStop(0.5, 'rgba(201,162,39,0.9)');
  g.addColorStop(1, 'rgba(201,162,39,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, 1.5);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Item pictograms — one tiny drawn icon per item id
// ---------------------------------------------------------------------------

function drawItemIcon(ctx, id, cx, cy, s) {
  // s is a scale factor (~1 at 20px). All icons are drawn centred on cx,cy.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';
  switch (id) {
    case 'oilCan': {
      // Brass oil can with spout.
      ctx.fillStyle = '#c9a227';
      ctx.beginPath(); ctx.ellipse(0, 3, 9, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a6d2f';
      ctx.beginPath(); ctx.moveTo(7, -2); ctx.lineTo(15, -9); ctx.stroke();
      ctx.fillStyle = '#8a6d2f';
      ctx.fillRect(-3, -9, 6, 4);
      ctx.beginPath(); ctx.arc(-9, -2, 4, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.arc(2, 1, 3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'matches': {
      // Matchbox, slightly open, one match out.
      ctx.fillStyle = '#7a2e2e';
      ctx.fillRect(-10, -4, 20, 12);
      ctx.fillStyle = '#d9c9a0';
      ctx.fillRect(-10, -4, 20, 4);
      ctx.strokeStyle = '#e8c9a0';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(4, -4); ctx.lineTo(10, -13); ctx.stroke();
      ctx.fillStyle = '#ff6a2a';
      ctx.beginPath(); ctx.arc(11, -14, 2.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'logbook': {
      // Keeper's logbook with a brass clasp.
      ctx.fillStyle = '#4a3423';
      ctx.fillRect(-9, -11, 18, 22);
      ctx.fillStyle = '#d9c9a0';
      ctx.fillRect(-7, -9, 14, 18);
      ctx.strokeStyle = '#5d4229';
      ctx.beginPath();
      ctx.moveTo(-4, -3); ctx.lineTo(4, -3);
      ctx.moveTo(-4, 1); ctx.lineTo(4, 1);
      ctx.moveTo(-4, 5); ctx.lineTo(2, 5);
      ctx.stroke();
      ctx.fillStyle = '#c9a227';
      ctx.fillRect(6, -2, 4, 6);
      break;
    }
    case 'lantern': {
      // Storm lantern, glowing.
      ctx.fillStyle = '#8a6d2f';
      ctx.fillRect(-6, -11, 12, 3);
      ctx.fillRect(-6, 8, 12, 3);
      ctx.fillStyle = '#ffd98a';
      ctx.fillRect(-5, -8, 10, 16);
      ctx.strokeStyle = '#6b5220';
      ctx.strokeRect(-6, -11, 12, 22);
      ctx.fillStyle = '#8a6d2f';
      ctx.beginPath(); ctx.arc(0, -13, 3, Math.PI, 0); ctx.stroke();
      break;
    }
    case 'blanket': {
      // Folded wool blanket, red with a cream stripe.
      ctx.fillStyle = '#7a2e2e';
      ctx.beginPath();
      ctx.moveTo(-11, -7); ctx.quadraticCurveTo(0, -11, 11, -7);
      ctx.lineTo(11, 7); ctx.quadraticCurveTo(0, 11, -11, 7);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e8ddc0';
      ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(11, 0); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.moveTo(-11, -4); ctx.lineTo(11, -4); ctx.stroke();
      break;
    }
    case 'pipe': {
      // Bram's pipe, with a curl of smoke.
      ctx.strokeStyle = '#5d4229';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-10, 6); ctx.quadraticCurveTo(-2, 10, 8, 4); ctx.stroke();
      ctx.fillStyle = '#3a2817';
      ctx.beginPath(); ctx.arc(10, 0, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(220,220,220,0.7)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(10, -5);
      ctx.quadraticCurveTo(14, -11, 10, -16);
      ctx.stroke();
      break;
    }
    case 'spareLens': {
      // Round glass lens with a glint.
      ctx.fillStyle = 'rgba(160,200,235,0.85)';
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c9a227';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-6, 5); ctx.lineTo(4, -6); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case 'crank': {
      // Brass crank: hub, arm, handle.
      ctx.fillStyle = '#c9a227';
      ctx.beginPath(); ctx.arc(-4, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a6d2f';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(9, -8); ctx.stroke();
      ctx.fillStyle = '#8a6d2f';
      ctx.beginPath(); ctx.arc(10, -9, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6b5220';
      ctx.beginPath(); ctx.arc(-4, 0, 2, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'flare': {
      // Signal flare: red tube with a sparking tip.
      ctx.fillStyle = '#a32e2e';
      ctx.fillRect(-3, -4, 14, 7);
      ctx.fillStyle = '#5a1a1a';
      ctx.fillRect(-6, -4, 3, 7);
      ctx.fillStyle = '#ff6a2a';
      ctx.beginPath(); ctx.arc(13, 0, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffd98a';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) {
        const a = -0.9 + i * 0.9;
        ctx.beginPath();
        ctx.moveTo(13, -1);
        ctx.lineTo(13 + Math.cos(a) * 8, -1 + Math.sin(a) * 8);
        ctx.stroke();
      }
      break;
    }
    case 'cloth': {
      // Polishing cloth, folded, pale blue-grey.
      ctx.fillStyle = '#9ab0c0';
      ctx.beginPath();
      ctx.moveTo(-11, -8); ctx.lineTo(11, -8); ctx.lineTo(8, 8); ctx.lineTo(-8, 8);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath(); ctx.moveTo(-8, -3); ctx.lineTo(8, -3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-8, 3); ctx.lineTo(8, 3); ctx.stroke();
      break;
    }
    case 'cog': {
      // Brass cog with eight teeth.
      ctx.fillStyle = '#c9a227';
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i / 8) * Math.PI * 2);
        ctx.fillRect(-2, -14, 4, 6);
        ctx.restore();
      }
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6b5220';
      ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    default: {
      // Unknown item: a small brass star so the slot is never blank.
      ctx.fillStyle = '#c9a227';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.quadraticCurveTo(2, -2, 10, -2);
      ctx.quadraticCurveTo(3, 2, 6, 9);
      ctx.quadraticCurveTo(0, 5, -6, 9);
      ctx.quadraticCurveTo(-3, 2, -10, -2);
      ctx.quadraticCurveTo(-2, -2, 0, -10);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Top bar
// ---------------------------------------------------------------------------

function drawShipIcon(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#d9e2f0';
  ctx.beginPath();
  ctx.moveTo(-12, 2); ctx.lineTo(12, 2); ctx.lineTo(8, 8); ctx.lineTo(-8, 8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#d9e2f0';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-5, 2); ctx.lineTo(-6, -8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(5, 2); ctx.lineTo(6, -6); ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(-6, -9, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(6, -7, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawTopBar(ctx, world, nowMs) {
  const flags = world.flags || {};
  // Bar background: dark translucent band + gold hairline.
  ctx.save();
  ctx.fillStyle = 'rgba(8,11,20,0.78)';
  ctx.fillRect(0, 0, 1280, TOP_BAR_H);
  ctx.fillStyle = 'rgba(201,162,39,0.55)';
  ctx.fillRect(0, TOP_BAR_H, 1280, 1.5);
  // Scene name, left.
  ctx.fillStyle = '#e8ddc0';
  ctx.font = '600 19px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(sceneDisplayName(world), 18, TOP_BAR_H / 2 + 1);
  // Quest hint, centre (wrapped to one ellipsized line).
  const q = questText(world);
  if (q) {
    ctx.font = 'italic 15px Georgia, "Times New Roman", serif';
    ctx.fillStyle = '#c9d4e8';
    ctx.textAlign = 'center';
    ctx.fillText(ellipsize(ctx, '✦ ' + q, 640), 640, TOP_BAR_H / 2 + 1);
  }
  // Ship distance, right, with a tiny ship icon.
  const d = world.shipDistance == null ? 100 : Math.max(0, Math.round(world.shipDistance));
  const shipText = flags.shipTurned
    ? 'Ship: turning away — safe'
    : 'Ship: ' + d + 'm off the rocks';
  ctx.font = '600 15px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = flags.shipTurned ? '#8ac74a' : (d <= 30 ? '#ff9a6a' : '#e8ddc0');
  ctx.fillText(shipText, 1224, TOP_BAR_H / 2 + 1);
  drawShipIcon(ctx, 1224 - ctx.measureText(shipText).width - 22, TOP_BAR_H / 2, 0.9);
  // Ship proximity pips: 5 dots filling as the ship nears.
  const near = 1 - d / 100;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < Math.round(near * 5) ? '#ff9a6a' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(1010 + i * 14, TOP_BAR_H / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Inventory strip (always visible during play, even over dialogue)
// ---------------------------------------------------------------------------

function drawInventory(ctx, world, nowMs) {
  const inv = world.inventory || [];
  const totalW = ITEM_ORDER.length * INV_SLOT + (ITEM_ORDER.length - 1) * INV_GAP;
  const startX = (1280 - totalW) / 2;
  ctx.save();
  // Strip background.
  panel(ctx, startX - 12, INV_Y - 6, totalW + 24, INV_H + 4, {
    fill: 'rgba(8,11,20,0.78)', border: 'rgba(201,162,39,0.4)', radius: 10,
  });
  ITEM_ORDER.forEach((id, i) => {
    const x = startX + i * (INV_SLOT + INV_GAP);
    const y = INV_Y;
    const owned = inv.includes(id);
    const selected = world.selectedItem === id;
    // Slot.
    ctx.fillStyle = selected ? 'rgba(201,162,39,0.35)' : 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.moveTo(x + 6, y);
    ctx.arcTo(x + INV_SLOT, y, x + INV_SLOT, y + INV_SLOT, 6);
    ctx.arcTo(x + INV_SLOT, y + INV_SLOT, x, y + INV_SLOT, 6);
    ctx.arcTo(x, y + INV_SLOT, x, y, 6);
    ctx.arcTo(x, y, x + INV_SLOT, y, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = selected ? '#c9a227' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = selected ? 2.5 : 1;
    ctx.stroke();
    if (owned) {
      // Pictogram + name.
      drawItemIcon(ctx, id, x + INV_SLOT / 2, y + 22, 1.15);
      ctx.fillStyle = selected ? '#ffe9a8' : '#d9d4c2';
      ctx.font = '11px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const name = ITEM_NAMES[id] || id;
      ctx.fillText(ellipsize(ctx, name, INV_SLOT - 6), x + INV_SLOT / 2, y + INV_SLOT - 11);
      // Count badge for stackable cogs: show how many cogs are held.
      if (id === 'cog') {
        const n = (world.cogsFound || []).length;
        if (n > 1) {
          ctx.fillStyle = '#c9a227';
          ctx.beginPath(); ctx.arc(x + INV_SLOT - 9, y + 9, 9, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#10131c';
          ctx.font = 'bold 11px Georgia, serif';
          ctx.fillText(String(n), x + INV_SLOT - 9, y + 9);
        }
      }
    } else {
      // Empty slot: dimmed dotted outline + faint item name as a tease.
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.font = '10px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('· · ·', x + INV_SLOT / 2, y + 24);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillText(ellipsize(ctx, ITEM_NAMES[id] || id, INV_SLOT - 8), x + INV_SLOT / 2, y + INV_SLOT - 11);
    }
  });
  // Selected-item label to the right of the strip is unnecessary; instead
  // show a tiny "selected" caption above the strip when something is held.
  if (world.selectedItem && inv.includes(world.selectedItem)) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'italic 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      'Holding: ' + (ITEM_NAMES[world.selectedItem] || world.selectedItem) + ' — click a hotspot to use it, or another item to combine',
      640, INV_Y - 20,
    );
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Controls hint — small key recap in the free corner left of the inventory
// ---------------------------------------------------------------------------

function drawControlsHint(ctx, world) {
  // The inventory strip is centred (~762px wide), leaving the bottom
  // corners free. Keep this to two short lines so it never collides with
  // the strip or the dialogue box above it.
  ctx.save();
  ctx.fillStyle = 'rgba(200,210,230,0.55)';
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Q  journal', 18, INV_Y + 14);
  ctx.fillText('H  hint', 18, INV_Y + 32);
  ctx.fillText('M  mute', 18, INV_Y + 50);
  ctx.textAlign = 'right';
  ctx.fillText('Esc  pause', 1262, INV_Y + 14);
  ctx.fillText('Click hotspot to walk', 1262, INV_Y + 32);
  ctx.fillText('Click item, then hotspot, to use', 1262, INV_Y + 50);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------

function drawToast(ctx, world, nowMs) {
  if (!world.toast) return;
  const until = world.toastUntil || 0;
  const remaining = until - nowMs;
  if (remaining <= 0) return;
  const alpha = clamp(remaining / 600, 0, 1);
  const lines = wrapText(ctx, world.toast, 620);
  const w = Math.min(680, Math.max(240, ctx.measureText(world.toast).width + 48));
  const h = 20 + lines.length * 20;
  const x = (1280 - w) / 2;
  const y = TOP_BAR_H + 12;
  ctx.save();
  ctx.globalAlpha = alpha;
  panel(ctx, x, y, w, h, { fill: 'rgba(10,14,24,0.88)', border: 'rgba(201,162,39,0.6)', radius: 8 });
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((ln, i) => ctx.fillText(ln, 640, y + h / 2 + (i - (lines.length - 1) / 2) * 20));
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Hint line (Wren thought, H key)
// ---------------------------------------------------------------------------

function drawHint(ctx, ui) {
  if (!ui.hint) return;
  const lines = wrapText(ctx, ui.hint, 900);
  const h = 16 + lines.length * 22;
  const y = 560 - h;
  ctx.save();
  panel(ctx, (1280 - 940) / 2, y, 940, h, { fill: 'rgba(10,14,24,0.75)', border: 'rgba(150,180,220,0.4)', radius: 8 });
  ctx.fillStyle = '#c9d4e8';
  ctx.font = 'italic 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((ln, i) => ctx.fillText(ln, 640, y + h / 2 + (i - (lines.length - 1) / 2) * 22));
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Dialogue box — sits ABOVE the inventory strip, never covers it
// ---------------------------------------------------------------------------

function currentDialogueLine(world) {
  if (!world.dialogue) return null;
  const lines = world.dialogue.lines || [];
  const idx = clamp(world.dialogue.index || 0, 0, Math.max(0, lines.length - 1));
  return lines[idx] || null;
}

function drawDialogue(ctx, world, nowMs) {
  const dlg = world.dialogue;
  if (!dlg) return;
  const line = currentDialogueLine(world);
  if (!line) return;
  const boxW = 880;
  const boxX = (1280 - boxW) / 2;
  // Dialogue sits directly above the inventory strip.
  const boxH = DIALOGUE_H;
  const boxY = INV_Y - 14 - boxH;
  ctx.save();
  panel(ctx, boxX, boxY, boxW, boxH, {
    fill: 'rgba(8,12,22,0.92)', border: 'rgba(201,162,39,0.75)', radius: 12,
  });
  // Speaker name tab.
  const who = line.who || dlg.npc || 'Wren';
  ctx.font = '600 15px Georgia, serif';
  const nameW = ctx.measureText(who).width + 28;
  panel(ctx, boxX + 18, boxY - 14, nameW, 26, {
    fill: '#c9a227', border: '#8a6d2f', radius: 6,
  });
  ctx.fillStyle = '#10131c';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(who, boxX + 32, boxY - 1);
  // Line text, word-wrapped, legible at 1280x720.
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#f0ead6';
  const textLines = wrapText(ctx, line.text || '', boxW - 56);
  const textTop = boxY + 30;
  textLines.forEach((ln, i) => {
    ctx.fillText(ln, boxX + 28, textTop + i * 24);
  });
  // Choices, or the continue hint.
  const choices = line.choices || [];
  if (choices.length > 0) {
    ctx.font = '15px Georgia, serif';
    choices.slice(0, 3).forEach((c, i) => {
      const cy = boxY + boxH - 34 - (Math.min(choices.length, 3) - 1 - i) * 0; // single row
      const cx = boxX + 28 + i * ((boxW - 56) / Math.min(choices.length, 3));
      const cw = (boxW - 56) / Math.min(choices.length, 3) - 10;
      panel(ctx, cx, boxY + boxH - 40, cw, 28, {
        fill: 'rgba(201,162,39,0.18)', border: 'rgba(201,162,39,0.7)', radius: 6,
      });
      ctx.fillStyle = '#ffe9a8';
      ctx.textAlign = 'left';
      const label = typeof c === 'string' ? c : (c.label || '');
      ctx.fillText((i + 1) + '. ' + ellipsize(ctx, label, cw - 34), cx + 10, boxY + boxH - 26);
    });
  } else {
    // Blinking "click to continue" hint.
    const blink = 0.55 + 0.45 * Math.sin(nowMs / 350);
    ctx.save();
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#c9d4e8';
    ctx.font = 'italic 13px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText('click to continue ▸', boxX + boxW - 22, boxY + boxH - 16);
    ctx.restore();
    // Progress dots for multi-line dialogue.
    const total = (dlg.lines || []).length;
    if (total > 1) {
      const idx = clamp(dlg.index || 0, 0, total - 1);
      for (let i = 0; i < total; i++) {
        ctx.fillStyle = i === idx ? '#c9a227' : 'rgba(255,255,255,0.3)';
        ctx.beginPath();
        ctx.arc(boxX + 28 + i * 14, boxY + boxH - 16, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Journal overlay (Q) — HUD + inventory stay visible underneath
// ---------------------------------------------------------------------------

function drawJournal(ctx, world, ui) {
  if (!ui.journalOpen) return;
  ctx.save();
  // Dim the scene, but keep the top bar and inventory readable.
  ctx.fillStyle = 'rgba(4,6,12,0.55)';
  ctx.fillRect(0, TOP_BAR_H, 1280, 720 - TOP_BAR_H);
  const w = 620;
  const h = 430;
  const x = (1280 - w) / 2;
  const y = 90;
  panel(ctx, x, y, w, h, { fill: 'rgba(10,14,24,0.96)', border: 'rgba(201,162,39,0.8)', radius: 12 });
  ctx.fillStyle = '#e8ddc0';
  ctx.font = '600 22px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Keeper’s Journal', x + 28, y + 34);
  goldRule(ctx, x + 28, y + 54, w - 56);
  // Current quest.
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillStyle = '#c9d4e8';
  const qLines = wrapText(ctx, 'Current task: ' + questText(world), w - 56);
  qLines.forEach((ln, i) => ctx.fillText(ln, x + 28, y + 82 + i * 22));
  // Cogs found.
  const cogs = (world.cogsFound || []).length;
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('Brass cogs found: ' + cogs + ' / 3', x + 28, y + 82 + qLines.length * 22 + 14);
  // Ship + time.
  ctx.fillStyle = '#c9d4e8';
  const d = world.shipDistance == null ? 100 : Math.max(0, Math.round(world.shipDistance));
  ctx.fillText('Ship: ' + d + 'm off the rocks   ·   Time: ' + formatTime(world.elapsed), x + 28, y + 82 + qLines.length * 22 + 40);
  goldRule(ctx, x + 28, y + 82 + qLines.length * 22 + 56, w - 56);
  // Journal entries.
  const entries = world.journal || [];
  ctx.font = '15px Georgia, serif';
  let ey = y + 82 + qLines.length * 22 + 84;
  if (entries.length === 0) {
    ctx.fillStyle = 'rgba(220,225,240,0.6)';
    ctx.fillText('Nothing written yet. Talk to people and explore —', x + 28, ey);
    ctx.fillText('Wren writes down what matters.', x + 28, ey + 22);
  } else {
    entries.slice(-9).forEach((entry) => {
      const lines = wrapText(ctx, '•  ' + entry, w - 56);
      lines.forEach((ln) => {
        if (ey > y + h - 40) return;
        ctx.fillStyle = '#e8e2d0';
        ctx.fillText(ln, x + 28, ey);
        ey += 20;
      });
      ey += 4;
    });
  }
  ctx.fillStyle = '#c9d4e8';
  ctx.font = 'italic 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press Q to close the journal', 640, y + h - 18);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Title screen
// ---------------------------------------------------------------------------

function drawTitle(ctx, world, nowMs) {
  const t = nowMs / 1000;
  // Painted backdrop: night sea + lighthouse beam behind the title.
  vgrad(ctx, 0, 0, 1280, 720, [[0, '#0a1220'], [0.55, '#16283e'], [1, '#060a12']]);
  // Stars.
  ctx.save();
  ctx.fillStyle = '#e8ecff';
  for (let i = 0; i < 60; i++) {
    const sx = hash1(i * 3.7) * 1280;
    const sy = hash1(i * 7.1) * 320;
    ctx.globalAlpha = 0.3 + 0.6 * hash1(i * 1.3);
    ctx.fillRect(sx, sy, 1.8, 1.8);
  }
  ctx.restore();
  // Sea.
  ctx.fillStyle = '#0a1826';
  ctx.fillRect(0, 430, 1280, 290);
  ctx.strokeStyle = 'rgba(150,180,215,0.3)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const wy = 470 + i * 42;
    ctx.beginPath();
    ctx.moveTo(0, wy);
    for (let px = 0; px <= 1280; px += 32) {
      ctx.quadraticCurveTo(px + 16, wy - 4 + Math.sin(t * 1.2 + px * 0.02 + i) * 3, px + 32, wy);
    }
    ctx.stroke();
  }
  // Lighthouse silhouette, centre-left, beam sweeping.
  ctx.fillStyle = '#0c0f16';
  ctx.beginPath();
  ctx.moveTo(300, 430);
  ctx.lineTo(340, 180);
  ctx.lineTo(380, 180);
  ctx.lineTo(420, 430);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0c0f16';
  ctx.fillRect(330, 150, 60, 32);
  ctx.beginPath();
  ctx.moveTo(325, 150); ctx.lineTo(360, 128); ctx.lineTo(395, 150);
  ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(360, 166);
  ctx.rotate(Math.sin(t * 0.35) * 0.9 - 0.3);
  const g = ctx.createLinearGradient(0, 0, 900, 0);
  g.addColorStop(0, 'rgba(255,230,160,0.5)');
  g.addColorStop(1, 'rgba(255,230,160,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -8); ctx.lineTo(900, -120); ctx.lineTo(900, 120); ctx.lineTo(0, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // Ship lights far off.
  ctx.fillStyle = '#ffe6b0';
  ctx.beginPath(); ctx.arc(1020, 452, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1044, 456, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1000, 458, 2, 0, Math.PI * 2); ctx.fill();
  // Title block.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(4,6,12,0.55)';
  ctx.fillRect(0, 150, 1280, 300);
  goldRule(ctx, 440, 176, 400);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '600 13px Georgia, serif';
  ctx.fillText('A POINT-AND-CLICK ADVENTURE', 640, 196);
  ctx.fillStyle = '#f5ecd0';
  ctx.font = '600 54px Georgia, "Times New Roman", serif';
  ctx.fillText('The Last Light', 640, 248);
  ctx.fillText('of Marrow Bay', 640, 306);
  goldRule(ctx, 440, 348, 400);
  ctx.fillStyle = '#c9d4e8';
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillText('The great lamp is dark, and a ship is coming in.', 640, 380);
  ctx.fillText('You are Wren, nineteen, apprentice keeper — and tonight,', 640, 404);
  ctx.fillText('the light is yours to relight.', 640, 428);
  // Blinking "Click to begin".
  const blink = 0.6 + 0.4 * Math.sin(nowMs / 400);
  ctx.save();
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '600 20px Georgia, serif';
  ctx.fillText('— Click to begin —', 640, 500);
  ctx.restore();
  // Controls list.
  ctx.fillStyle = '#c9d4e8';
  ctx.font = '14px Georgia, serif';
  ctx.fillText('Mouse: walk · look · take · use · talk      Q: journal      H: hint      M: mute      Esc: pause', 640, 560);
  ctx.fillText('Click a hotspot to walk there. Click an item, then a hotspot, to use it.', 640, 584);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Ending + pause screens
// ---------------------------------------------------------------------------

function drawEnding(ctx, world, nowMs) {
  const stats = world.endStats || {};
  ctx.save();
  // Warm dawn wash over the scene.
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, 'rgba(255,190,110,0.25)');
  g.addColorStop(0.6, 'rgba(20,30,50,0.45)');
  g.addColorStop(1, 'rgba(4,6,12,0.72)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '600 13px Georgia, serif';
  ctx.fillText('M A R R O W   B A Y', 640, 150);
  ctx.fillStyle = '#f5ecd0';
  ctx.font = '600 40px Georgia, serif';
  ctx.fillText('The ship turns —', 640, 210);
  ctx.fillText('Marrow Bay is lit again.', 640, 258);
  goldRule(ctx, 440, 296, 400);
  ctx.fillStyle = '#c9d4e8';
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillText('The beam sweeps the black water. Somewhere out there,', 640, 330);
  ctx.fillText('a captain steadies his course — and a light answers back.', 640, 354);
  // Stats panel.
  panel(ctx, 440, 392, 400, 150, { fill: 'rgba(8,12,22,0.88)', border: 'rgba(201,162,39,0.7)', radius: 12 });
  ctx.fillStyle = '#e8ddc0';
  ctx.font = '16px Georgia, serif';
  const rows = [
    ['Time', formatTime(stats.time != null ? stats.time : world.elapsed)],
    ['Items used', String(stats.itemsUsed != null ? stats.itemsUsed : 0)],
    ['Dialogues found', String(stats.dialoguesFound != null ? stats.dialoguesFound : 0)],
    ['Brass cogs', String(stats.cogs != null ? stats.cogs : (world.cogsFound || []).length) + ' / 3'],
  ];
  rows.forEach(([label, value], i) => {
    const ry = 420 + i * 28;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c9d4e8';
    ctx.fillText(label, 470, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(value, 810, ry);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5ecd0';
  ctx.font = '600 18px Georgia, serif';
  ctx.fillText('Thanks for playing.', 640, 590);
  ctx.fillStyle = '#c9d4e8';
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillText('The lamp stays lit as long as someone keeps it.', 640, 618);
  ctx.restore();
}

function drawPause(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,12,0.62)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 390, 220, 500, 280, { fill: 'rgba(8,12,22,0.94)', border: 'rgba(201,162,39,0.8)', radius: 12 });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f5ecd0';
  ctx.font = '600 34px Georgia, serif';
  ctx.fillText('Paused', 640, 268);
  goldRule(ctx, 490, 296, 300);
  ctx.fillStyle = '#c9d4e8';
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Esc — resume', 640, 330);
  ctx.fillText('Q — journal      H — hint      M — mute', 640, 360);
  ctx.fillText('Click a hotspot to walk there.', 640, 390);
  ctx.fillText('Click an item, then a hotspot, to use it.', 640, 416);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText('The storm waits. The ship does not.', 640, 462);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Main UI entry point
// ---------------------------------------------------------------------------

function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function drawUI(ctx, world, ui, nowMs) {
  if (!world || !ui) return;
  ctx.save();
  if (ui.screen === 'title') {
    drawTitle(ctx, world, nowMs);
    ctx.restore();
    return;
  }
  if (ui.screen === 'ending' || world.ended) {
    drawEnding(ctx, world, nowMs);
    ctx.restore();
    return;
  }
  // Play screen: HUD is ALWAYS drawn during play.
  drawTopBar(ctx, world, nowMs);
  drawToast(ctx, world, nowMs);
  drawHint(ctx, ui);
  drawDialogue(ctx, world, nowMs);
  drawControlsHint(ctx, world);
  // Inventory strip stays visible even when dialogue is open, and under
  // the journal / pause overlays.
  drawInventory(ctx, world, nowMs);
  // Overlays on top of the HUD (journal / pause), but the inventory and
  // top bar remain visible underneath them.
  if (ui.journalOpen) drawJournal(ctx, world, ui);
  if (ui.paused) drawPause(ctx);
  ctx.restore();
}
