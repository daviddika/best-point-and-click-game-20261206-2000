// The Last Light of Marrow Bay — game loop and wiring.
// Routes player input into the world simulation and draws each frame.
// Scene content, rendering, audio and UI widgets live in the sibling
// modules (world.js, render.js, audio.js, input.js, ui.js); this file
// only wires them together.

import {
  createWorld,
  walkTo,
  update,
  hotspotAt,
  interact,
  useItemOn,
  combineItems,
  advanceDialogue,
  chooseDialogue,
  questStatus,
} from './world.js';
import { renderWorld } from './render.js';
import { createAudio } from './audio.js';
import { attachInput } from './input.js';
import { createUI, drawUI, inventorySlotAt, dialogueChoiceAt } from './ui.js';
import { applyShotState } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const world = createWorld();
const ui = createUI();
const audio = createAudio();

canvas.tabIndex = 0;

// --- hover tooltip state -------------------------------------------------
// The hover label is drawn here in main.js, after drawUI, near the cursor.
const lastMouse = { x: 640, y: 360 };
let hoverLabel = '';

// Inventory strip + dialogue choice hit-testing live in ui.js (the same
// module that draws them) — main.js calls its helpers so clicks always
// match what is drawn. Number keys 1-3 are the primary way to pick a
// choice; clicking a choice row also works. Any other click while dialogue
// is open advances the current line, but only when that line has no
// choices to pick from.

function dialogueLine() {
  if (!world.dialogue) return null;
  return world.dialogue.lines[world.dialogue.index] ?? null;
}

function handleDialogueClick(x, y) {
  const line = dialogueLine();
  const choices = line ? (line.choices ?? []) : [];
  if (choices.length > 0) {
    // A line with choices waits for a pick: only a click on a choice row acts.
    const idx = dialogueChoiceAt(x, y, world);
    if (idx >= 0 && idx < choices.length) {
      chooseDialogue(world, idx);
      audio.sfx('talk');
    }
    return;
  }
  advanceDialogue(world);
  audio.sfx('talk');
}

function handleInventoryClick(x, y) {
  const itemId = inventorySlotAt(x, y);
  if (!itemId || !world.inventory.includes(itemId)) return false;
  // An item already held + a different item clicked = combine the two
  // (flare + matches, cloth + spare lens, oil + lantern, ...). This is the
  // only way inventory+inventory combinations happen: hotspot ids can
  // never name an inventory item.
  if (world.selectedItem && world.selectedItem !== itemId) {
    const result = combineItems(world, world.selectedItem, itemId);
    if (result && result.ok) {
      audio.sfx('combine');
      world.selectedItem = null;
    } else {
      audio.sfx('error');
    }
    return true;
  }
  world.selectedItem = world.selectedItem === itemId ? null : itemId;
  audio.sfx('click');
  return true;
}

function handleClick(x, y) {
  canvas.focus({ preventScroll: true });
  if (ui.screen === 'title') {
    ui.screen = 'play';
    audio.unlock();
    return;
  }
  if (ui.screen !== 'play' || ui.paused || world.ended) return;
  if (world.dialogue) {
    handleDialogueClick(x, y);
    return;
  }
  if (y >= 640 && y <= 708) {
    handleInventoryClick(x, y);
    return;
  }
  const hotspot = hotspotAt(world, x, y);
  if (world.selectedItem && hotspot) {
    const result = useItemOn(world, world.selectedItem, hotspot.id);
    if (result && result.ok) {
      audio.sfx('combine');
      world.selectedItem = null;
    } else {
      audio.sfx('error');
    }
    return;
  }
  walkTo(world, x, y);
  // No item selected: interact handles take / talk / look / use / exit.
  // Exits change world.scene and reposition the player.
  if (hotspot && !world.selectedItem) interact(world, hotspot.id);
}

function handleMove(x, y) {
  lastMouse.x = x;
  lastMouse.y = y;
  if (ui.screen !== 'play' || world.dialogue) {
    hoverLabel = '';
    input.setCursor('default');
    return;
  }
  const hotspot = hotspotAt(world, x, y);
  if (!hotspot) {
    hoverLabel = '';
    input.setCursor('walk');
    return;
  }
  hoverLabel = hotspot.label || '';
  const kind = hotspot.kind;
  if (kind === 'take') input.setCursor('take');
  else if (kind === 'talk') input.setCursor('talk');
  else if (kind === 'use') input.setCursor('use');
  else if (kind === 'look') input.setCursor('look');
  else input.setCursor('walk'); // exits and anything else
}

function handleKey(k) {
  if (k === 'Enter' || k === ' ') {
    if (ui.screen === 'title') {
      ui.screen = 'play';
      audio.unlock();
      return;
    }
    if (world.dialogue) {
      advanceDialogue(world);
      audio.sfx('talk');
    }
    return;
  }
  if (ui.screen !== 'play') return;
  if (k === 'Escape') {
    ui.paused = !ui.paused;
    return;
  }
  if (ui.paused) return;
  if (k === 'q' || k === 'Q') {
    ui.journalOpen = !ui.journalOpen;
    return;
  }
  if (k === 'h' || k === 'H') {
    const status = questStatus(world);
    ui.hint = 'Wren thinks: ' + (status ? status.text : '');
    return;
  }
  if (k === 'm' || k === 'M') {
    audio.setMuted(!audio.muted());
    return;
  }
  if ((k === '1' || k === '2' || k === '3') && world.dialogue) {
    const line = dialogueLine();
    const choices = line ? (line.choices ?? []) : [];
    const idx = Number(k) - 1;
    if (idx < choices.length) {
      chooseDialogue(world, idx);
      audio.sfx('talk');
    }
  }
}

const input = attachInput(canvas, {
  click: (x, y) => handleClick(x, y),
  move: (x, y) => handleMove(x, y),
  key: (k) => handleKey(k),
});

function drawHoverLabel() {
  ctx.save();
  ctx.font = '14px sans-serif';
  const pad = 6;
  const w = ctx.measureText(hoverLabel).width + pad * 2;
  const x = Math.min(lastMouse.x + 14, 1280 - w - 4);
  const y = Math.max(lastMouse.y - 24, 4);
  ctx.fillStyle = 'rgba(10, 12, 18, 0.85)';
  ctx.fillRect(x, y, w, 22);
  ctx.fillStyle = '#f2e8c9';
  ctx.textBaseline = 'middle';
  ctx.fillText(hoverLabel, x + pad, y + 11);
  ctx.restore();
}

// --- shot query param ------------------------------------------------------
// ?shot=start|play|shore|ending (with &seed=...) stages the world
// deterministically so screenshots render the staged state.
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  ui.screen = 'play';
  applyShotState(world, shotName);
}

// --- playtest / screenshot hooks -------------------------------------------
window.__game = { world, ui, applyShot: (name) => applyShotState(world, name) };
window.__shotReady = false;

// --- main loop ---------------------------------------------------------------
let lastNow = 0;
let shotReady = false;
function frame(nowMs) {
  const dt = lastNow ? Math.min((nowMs - lastNow) / 1000, 0.1) : 0;
  lastNow = nowMs;
  if (ui.screen === 'play' && !ui.paused) update(world, dt);
  renderWorld(ctx, world, nowMs);
  drawUI(ctx, world, ui, nowMs);
  if (hoverLabel && ui.screen === 'play' && !world.dialogue) drawHoverLabel();
  if (!shotReady) {
    shotReady = true;
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
