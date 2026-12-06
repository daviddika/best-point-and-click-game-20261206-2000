// render.js — "The Last Light of Marrow Bay"
// Painted-scene renderer. Canvas 1280x720. All art is drawn in code:
// layered gradients, silhouettes, rain, light beams. No images, no network.
//
// Consumed contract (defined by Builder A in world.js):
//   world.scene: 'cottage' | 'lampRoom' | 'shore'
//   world.player {x, y}, world.walking
//   world.flags: lampOiled, lensFitted, lensPolished, lampLit, crankFitted,
//     clockWound, flareLit, flareFired, shipTurned, pipeGiven, lensRevealed,
//     eddaBlanketGiven, bramMet, eddaMet
//   world.quest (0..6), world.elapsed, world.shipDistance (100 -> 0)
//   world.scenes: { name, hotspots [{id,label,x,y,w,h,kind}],
//     npcs [{id,x,y}], exits [{id,label,x,y,w,h,to}] }
//   world.dialogue, world.toast, world.ended, world.endStats

// ---------------------------------------------------------------------------
// Small drawing helpers
// ---------------------------------------------------------------------------

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function smooth(t) { return t * t * (3 - 2 * t); }

// Deterministic pseudo-random from an integer seed (stable per frame element).
function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// Vertical gradient fill helper.
function vgrad(ctx, x, y, w, h, stops) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  for (const [off, col] of stops) g.addColorStop(off, col);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  return g;
}

function rgrad(ctx, cx, cy, r0, r1, stops) {
  const g = ctx.createRadialGradient(cx, cy, r0, cx, cy, r1);
  for (const [off, col] of stops) g.addColorStop(off, col);
  return g;
}

function ellipse(ctx, cx, cy, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

// Soft glow disc (additive via globalCompositeOperation 'lighter').
function glow(ctx, cx, cy, radius, color, alpha) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Warm light pool on a surface.
function lightPool(ctx, cx, cy, rx, ry, color, alpha) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(rx, ry));
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
  ctx.translate(-cx, -cy);
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(rx, ry), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Sky / storm shared pieces
// ---------------------------------------------------------------------------

function drawStormSky(ctx, nowMs, opts) {
  // opts: { top, mid, bottom, horizonY, lightning (0..1), cloudTint }
  const t = nowMs / 1000;
  vgrad(ctx, 0, 0, 1280, opts.horizonY + 40, [
    [0, opts.top], [0.55, opts.mid], [1, opts.bottom],
  ]);
  // Distant lightning wash (rare, brief).
  const flash = opts.lightning || 0;
  if (flash > 0.01) {
    ctx.save();
    ctx.globalAlpha = flash * 0.22;
    ctx.fillStyle = '#cdd8ff';
    ctx.fillRect(0, 0, 1280, opts.horizonY);
    ctx.restore();
  }
  // Moon smudge behind cloud (only faintly visible on the shore/lamp room).
  if (opts.moon) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#e8ecff';
    ellipse(ctx, 1050, 90, 34, 34);
    ctx.fill();
    ctx.globalAlpha = 0.18;
    ellipse(ctx, 1050, 90, 60, 60);
    ctx.fill();
    ctx.restore();
  }
}

function drawClouds(ctx, nowMs, horizonY, tint, count, speed, yBase, ySpread) {
  const t = nowMs / 1000;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const seed = i * 17.31;
    const span = 1280 + 560;
    const x = (((hash1(seed) * span + t * speed * (1 + hash1(seed + 3) * 0.6)) % span) + span) % span - 280;
    const y = yBase + hash1(seed + 7) * ySpread;
    const w = 260 + hash1(seed + 11) * 320;
    const h = 34 + hash1(seed + 13) * 42;
    ctx.fillStyle = tint;
    ctx.globalAlpha = 0.55 + hash1(seed + 19) * 0.25;
    // Lumpy cloud = cluster of ellipses.
    ellipse(ctx, x, y, w * 0.5, h * 0.62); ctx.fill();
    ellipse(ctx, x - w * 0.28, y + h * 0.18, w * 0.32, h * 0.5); ctx.fill();
    ellipse(ctx, x + w * 0.3, y + h * 0.16, w * 0.34, h * 0.52); ctx.fill();
    ellipse(ctx, x + w * 0.08, y - h * 0.28, w * 0.3, h * 0.45); ctx.fill();
    ellipse(ctx, x - w * 0.12, y - h * 0.22, w * 0.26, h * 0.4); ctx.fill();
  }
  ctx.restore();
}

function drawRain(ctx, nowMs, intensity, region) {
  // intensity 0..1. region {x,y,w,h}. Deterministic streaks from time so
  // rain falls smoothly instead of flickering randomly each frame.
  const t = nowMs / 1000;
  const n = Math.floor(40 + intensity * 190);
  ctx.save();
  ctx.strokeStyle = 'rgba(174,196,230,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const seed = i * 3.7;
    const rx = region.x + hash1(seed) * region.w;
    const speed = 520 + hash1(seed + 1) * 260;
    const len = 14 + hash1(seed + 2) * 18 + intensity * 10;
    const fall = (t * speed + hash1(seed + 5) * region.h) % (region.h + 60);
    const ry = region.y - 30 + fall;
    const slant = 9 + intensity * 8;
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - slant, ry + len);
  }
  ctx.stroke();
  // Occasional heavier diagonal sheets.
  if (intensity > 0.55) {
    ctx.strokeStyle = 'rgba(174,196,230,0.18)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const seed = i * 91.7;
      const rx = region.x + ((t * 260 + hash1(seed) * region.w) % region.w);
      const ry = region.y + ((t * 700 + hash1(seed + 2) * region.h) % region.h);
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 26, ry + 90);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// Rain splashes where drops hit a ground line.
function drawRainSplashes(ctx, nowMs, groundY, intensity) {
  const t = nowMs / 1000;
  const n = Math.floor(intensity * 26);
  ctx.save();
  ctx.strokeStyle = 'rgba(190,210,240,0.5)';
  ctx.lineWidth = 1;
  for (let i = 0; i < n; i++) {
    const seed = i * 13.13;
    const x = hash1(seed) * 1280;
    const phase = (t * 2.2 + hash1(seed + 4)) % 1;
    const r = 2 + phase * 9;
    ctx.globalAlpha = (1 - phase) * 0.55;
    ctx.beginPath();
    ctx.ellipse(x, groundY + hash1(seed + 9) * 26, r, r * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Ship lights — far off, visibly nearer as world.shipDistance falls
// ---------------------------------------------------------------------------

function drawShipLights(ctx, world, nowMs, baseX, baseY, scale) {
  const d = clamp(world.shipDistance == null ? 100 : world.shipDistance, 0, 100);
  const near = 1 - d / 100; // 0 far .. 1 at the rocks
  const t = nowMs / 1000;
  // Ship drifts slightly left/right and grows as it nears.
  const sx = baseX + Math.sin(t * 0.11) * 14 - near * 60;
  const sy = baseY + near * 26 + Math.sin(t * 0.7) * 1.5;
  const s = scale * (0.55 + near * 0.9);
  ctx.save();
  // Hull silhouette (dark, low).
  ctx.fillStyle = '#0a0e1a';
  poly(ctx, [
    [sx - 46 * s, sy], [sx + 46 * s, sy],
    [sx + 34 * s, sy + 12 * s], [sx - 34 * s, sy + 12 * s],
  ]);
  ctx.fill();
  // Two masts.
  ctx.strokeStyle = '#0a0e1a';
  ctx.lineWidth = 2.5 * s;
  ctx.beginPath();
  ctx.moveTo(sx - 20 * s, sy); ctx.lineTo(sx - 22 * s, sy - 34 * s);
  ctx.moveTo(sx + 18 * s, sy); ctx.lineTo(sx + 20 * s, sy - 30 * s);
  ctx.stroke();
  // Masthead + deck lanterns: warm dots that brighten as the ship nears.
  const lampAlpha = 0.45 + near * 0.55;
  const lamps = [
    [sx - 22 * s, sy - 36 * s, 3.2],
    [sx + 20 * s, sy - 32 * s, 2.8],
    [sx - 8 * s, sy - 6 * s, 2.6],
    [sx + 12 * s, sy - 6 * s, 2.6],
    [sx, sy - 10 * s, 2.2],
  ];
  for (const [lx, ly, lr] of lamps) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr * 5);
    g.addColorStop(0, `rgba(255,196,110,${lampAlpha})`);
    g.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(lx, ly, lr * 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffe6b0';
    ctx.beginPath(); ctx.arc(lx, ly, lr * (0.7 + near * 0.5), 0, Math.PI * 2); ctx.fill();
  }
  // Flicker: one lantern gutters in the wind.
  const flick = 0.6 + 0.4 * Math.sin(t * 9.3) * Math.sin(t * 3.1);
  ctx.save();
  ctx.globalAlpha = flick * lampAlpha;
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(sx + 30 * s, sy - 4 * s, 2.2 * s, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Wake shimmer on the water under the ship.
  ctx.save();
  ctx.globalAlpha = 0.25 + near * 0.3;
  ctx.strokeStyle = '#9fb6d8';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    const wy = sy + 16 * s + i * 6;
    const wob = Math.sin(t * 1.4 + i * 1.7) * 6;
    ctx.beginPath();
    ctx.moveTo(sx - 52 * s + wob, wy);
    ctx.lineTo(sx + 52 * s - wob, wy);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Hotspot glints — ALWAYS visible so hotspots read as usable
// ---------------------------------------------------------------------------

function drawSparkle(ctx, x, y, nowMs, seed, scale) {
  const t = nowMs / 1000;
  const pulse = 0.65 + 0.35 * Math.sin(t * 2.4 + seed * 2.1);
  const r = (7 + 3 * Math.sin(t * 1.8 + seed)) * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4 + Math.sin(t * 0.6 + seed) * 0.12);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.9 * pulse;
  // 4-point star.
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.quadraticCurveTo(0, 0, 0, r);
  ctx.quadraticCurveTo(0, 0, -r, 0);
  ctx.quadraticCurveTo(0, 0, 0, -r);
  ctx.fill();
  ctx.globalAlpha = 0.35 * pulse;
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawHotspotGlints(ctx, world, nowMs) {
  if (!world.scenes) return;
  const scene = world.scenes[world.scene];
  if (!scene) return;
  const spots = [...(scene.hotspots || []), ...(scene.exits || [])];
  spots.forEach((h, i) => {
    const cx = h.x + h.w / 2;
    const cy = h.y + h.h / 2;
    // Soft glow behind the sparkle so it reads on dark paint.
    glow(ctx, cx, cy, 26, 'rgba(255,214,130,0.55)', 0.5);
    drawSparkle(ctx, cx, cy - h.h * 0.12, nowMs, i * 1.7 + 0.4, 1);
    // A second smaller sparkle offset for larger hotspots.
    if (h.w > 90 || h.h > 70) {
      drawSparkle(ctx, h.x + h.w * 0.24, h.y + h.h * 0.3, nowMs, i * 2.3 + 1.1, 0.6);
    }
  });
}

// ---------------------------------------------------------------------------
// Wren — hooded cloak, lantern in hand
// ---------------------------------------------------------------------------

export function drawWren(ctx, x, y, walking, nowMs) {
  const t = nowMs / 1000;
  const bob = walking ? Math.sin(t * 9) * 2.5 : Math.sin(t * 1.6) * 0.8;
  const sway = walking ? Math.sin(t * 9) * 1.6 : 0;
  const groundY = y;
  ctx.save();
  ctx.translate(x, groundY + bob * 0.3);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ellipse(ctx, 0, 2, 20, 5);
  ctx.fill();
  // Cloak body: deep teal-blue hooded silhouette.
  const cloak = ctx.createLinearGradient(0, -62, 0, 2);
  cloak.addColorStop(0, '#2c4a63');
  cloak.addColorStop(0.55, '#1d3247');
  cloak.addColorStop(1, '#12222f');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-6, -58);
  ctx.quadraticCurveTo(-20, -30, -24, 0);
  ctx.quadraticCurveTo(-12, 3, 0, 3);
  ctx.quadraticCurveTo(12, 3, 24, 0);
  ctx.quadraticCurveTo(20, -30, 6, -58);
  ctx.closePath();
  ctx.fill();
  // Cloak folds.
  ctx.strokeStyle = 'rgba(10,20,32,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-8, -40); ctx.quadraticCurveTo(-11, -18, -9, -2);
  ctx.moveTo(8, -40); ctx.quadraticCurveTo(11, -18, 9, -2);
  ctx.moveTo(0, -38); ctx.quadraticCurveTo(1, -18, 0, 0);
  ctx.stroke();
  // Hood + face shadow.
  ctx.fillStyle = '#24405a';
  ctx.beginPath();
  ctx.arc(0, -62, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b1520';
  ellipse(ctx, 1, -60, 8, 9);
  ctx.fill();
  // Face hint: two faint warm cheek dots + pale chin, readable at distance.
  ctx.fillStyle = '#e8c9a0';
  ctx.beginPath(); ctx.arc(1, -57, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0b1520';
  ctx.beginPath(); ctx.arc(-1, -61, 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(4, -61, 1.2, 0, Math.PI * 2); ctx.fill();
  // Hood point + clasp.
  ctx.fillStyle = '#1d3247';
  poly(ctx, [[-4, -74], [2, -78], [6, -70], [0, -68]]);
  ctx.fill();
  ctx.fillStyle = '#c9a227';
  ctx.beginPath(); ctx.arc(0, -46, 2.4, 0, Math.PI * 2); ctx.fill();
  // Arm reaching forward holding the lantern.
  ctx.strokeStyle = '#1d3247';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(4, -42);
  ctx.quadraticCurveTo(16 + sway, -34, 22 + sway, -24);
  ctx.stroke();
  // Lantern: brass frame + warm glass, swinging slightly when walking.
  const lx = 24 + sway * 1.4;
  const ly = -20 + (walking ? Math.sin(t * 9 + 1) * 1.5 : 0);
  ctx.save();
  ctx.translate(lx, ly);
  ctx.fillStyle = '#8a6d2f';
  ctx.fillRect(-5, -9, 10, 3);
  ctx.fillRect(-5, 7, 10, 3);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(-4, -6, 8, 13);
  ctx.strokeStyle = '#6b5220';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-5, -9, 10, 18);
  ctx.restore();
  // Lantern light pool on the ground around Wren.
  lightPool(ctx, lx + 6, 4, 46, 16, 'rgba(255,196,110,0.5)', 0.35);
  glow(ctx, lx, ly, 26, 'rgba(255,205,120,0.8)', 0.5);
  // Boots peeking under the cloak when walking.
  if (walking) {
    ctx.fillStyle = '#0d1826';
    const step = Math.sin(t * 9) * 5;
    ellipse(ctx, -8 + step, 1, 6, 3); ctx.fill();
    ellipse(ctx, 8 - step, 1, 6, 3); ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// NPCs
// ---------------------------------------------------------------------------

function drawBram(ctx, x, y, nowMs, flags) {
  const t = nowMs / 1000;
  const breathe = Math.sin(t * 1.3) * 1.2;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ellipse(ctx, 0, 2, 22, 5); ctx.fill();
  // Shawl-wrapped old man seated by the fire: hunched silhouette.
  const shawl = ctx.createLinearGradient(0, -58, 0, 2);
  shawl.addColorStop(0, '#5a4632');
  shawl.addColorStop(0.6, '#3d2f22');
  shawl.addColorStop(1, '#241b12');
  ctx.fillStyle = shawl;
  ctx.beginPath();
  ctx.moveTo(-8, -52 + breathe * 0.4);
  ctx.quadraticCurveTo(-24, -30, -26, 0);
  ctx.quadraticCurveTo(0, 4, 26, 0);
  ctx.quadraticCurveTo(24, -30, 8, -52 + breathe * 0.4);
  ctx.closePath();
  ctx.fill();
  // Head + white beard.
  ctx.fillStyle = '#c9a98a';
  ctx.beginPath(); ctx.arc(0, -58, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath();
  ctx.moveTo(-9, -54);
  ctx.quadraticCurveTo(-8, -38, 0, -34);
  ctx.quadraticCurveTo(8, -38, 9, -54);
  ctx.quadraticCurveTo(0, -48, -9, -54);
  ctx.fill();
  // Bushy eyebrows + eyes.
  ctx.strokeStyle = '#e8e2d4';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-7, -61); ctx.lineTo(-2, -60); ctx.moveTo(3, -60); ctx.lineTo(8, -61); ctx.stroke();
  ctx.fillStyle = '#1a120a';
  ctx.beginPath(); ctx.arc(-4, -58, 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(5, -58, 1.3, 0, Math.PI * 2); ctx.fill();
  // Flat cap.
  ctx.fillStyle = '#2e2118';
  ellipse(ctx, 0, -66, 12, 5); ctx.fill();
  ctx.fillRect(-11, -70, 22, 5);
  // Shawl stripes.
  ctx.strokeStyle = 'rgba(214,178,110,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-20, -26); ctx.quadraticCurveTo(0, -20, 20, -26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-22, -12); ctx.quadraticCurveTo(0, -6, 22, -12); ctx.stroke();
  // Hand holding the pipe (if not yet given away, a wisp of smoke).
  if (!flags.pipeGiven) {
    ctx.strokeStyle = 'rgba(200,200,200,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(20, -30);
    ctx.quadraticCurveTo(24 + Math.sin(t * 2) * 3, -44, 20 + Math.sin(t * 1.4) * 4, -56);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEdda(ctx, x, y, nowMs, flags) {
  const t = nowMs / 1000;
  const sway = Math.sin(t * 1.1) * 1.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ellipse(ctx, 0, 2, 20, 5); ctx.fill();
  // Sailor standing in the rain: oilskin coat, wet hair plastered down.
  const coat = ctx.createLinearGradient(0, -64, 0, 2);
  coat.addColorStop(0, '#3a3f2e');
  coat.addColorStop(0.6, '#262a1e');
  coat.addColorStop(1, '#14170e');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-7, -56);
  ctx.quadraticCurveTo(-22, -28, -23, 0);
  ctx.quadraticCurveTo(0, 4, 23, 0);
  ctx.quadraticCurveTo(22, -28, 7, -56);
  ctx.closePath();
  ctx.fill();
  // Coat sheen (wet).
  ctx.strokeStyle = 'rgba(180,200,170,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-12, -44); ctx.quadraticCurveTo(-14, -20, -12, -4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(12, -44); ctx.quadraticCurveTo(14, -20, 12, -4); ctx.stroke();
  // Head + wet hair.
  ctx.fillStyle = '#d9b48f';
  ctx.beginPath(); ctx.arc(0, -62, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#241a10';
  ctx.beginPath();
  ctx.arc(0, -64, 11, Math.PI, 0);
  ctx.quadraticCurveTo(11, -52, 8, -50);
  ctx.quadraticCurveTo(6, -58, 0, -58);
  ctx.quadraticCurveTo(-6, -58, -8, -50);
  ctx.quadraticCurveTo(-11, -52, -11, -64);
  ctx.fill();
  // Hair drips.
  ctx.strokeStyle = 'rgba(160,190,220,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-8, -50); ctx.lineTo(-8 - sway, -42);
  ctx.moveTo(7, -51); ctx.lineTo(7 + sway, -43);
  ctx.stroke();
  // Eyes, resolute.
  ctx.fillStyle = '#101010';
  ctx.beginPath(); ctx.arc(-4, -62, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(5, -62, 1.4, 0, Math.PI * 2); ctx.fill();
  // If she has the blanket, it is draped over her shoulders.
  if (flags.eddaBlanketGiven) {
    ctx.fillStyle = '#7a2e2e';
    ctx.beginPath();
    ctx.moveTo(-14, -54);
    ctx.quadraticCurveTo(0, -62, 14, -54);
    ctx.quadraticCurveTo(12, -34, 10, -30);
    ctx.quadraticCurveTo(0, -38, -10, -30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,210,160,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-12, -40); ctx.quadraticCurveTo(0, -46, 12, -40); ctx.stroke();
  }
  // One arm pointing out to sea when the ship is close.
  ctx.strokeStyle = '#262a1e';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -40);
  ctx.quadraticCurveTo(-20, -30, -26, -18);
  ctx.stroke();
  ctx.restore();
}

function drawNPCs(ctx, world, nowMs) {
  if (!world.scenes) return;
  const scene = world.scenes[world.scene];
  if (!scene || !scene.npcs) return;
  for (const npc of scene.npcs) {
    if (npc.id === 'bram') drawBram(ctx, npc.x, npc.y, nowMs, world.flags || {});
    else if (npc.id === 'edda') drawEdda(ctx, npc.x, npc.y, nowMs, world.flags || {});
  }
}

// ---------------------------------------------------------------------------
// Scene 1 — Cottage (warm interior)
// ---------------------------------------------------------------------------

function drawCottage(ctx, world, nowMs) {
  const t = nowMs / 1000;
  const flags = world.flags || {};
  // Walls: warm plaster gradient, darker at the edges.
  vgrad(ctx, 0, 0, 1280, 720, [
    [0, '#4a3423'], [0.45, '#5d4229'], [0.75, '#43301e'], [1, '#2c1e12'],
  ]);
  // Wainscot + floor boards.
  ctx.fillStyle = '#3a2817';
  ctx.fillRect(0, 470, 1280, 250);
  ctx.fillStyle = '#2e1f11';
  for (let i = 0; i < 12; i++) {
    ctx.fillRect(0, 478 + i * 21, 1280, 2);
  }
  // Floor sheen from the fire.
  lightPool(ctx, 210, 640, 420, 90, 'rgba(255,150,60,0.55)', 0.28);
  // Wooden beams across the ceiling.
  ctx.fillStyle = '#241608';
  for (const bx of [90, 420, 750, 1080]) {
    ctx.fillRect(bx, 0, 46, 470);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(bx + 38, 0, 8, 470);
    ctx.fillStyle = '#241608';
  }
  ctx.fillStyle = '#1d1106';
  ctx.fillRect(0, 0, 1280, 26);
  // Big braided rug centre.
  ctx.save();
  ctx.translate(640, 600);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = ['#7a2e2e', '#a34d2d', '#c9a227', '#5d6b3a', '#7a2e2e'][i];
    ellipse(ctx, 0, 0, 260 - i * 34, 52 - i * 7);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(240,220,180,0.35)';
  ctx.lineWidth = 1.5;
  ellipse(ctx, 0, 0, 190, 38); ctx.stroke();
  ctx.restore();
  // Densifier: extra wall and floor detail (background layers).
  drawCottageCharts(ctx, nowMs);
  drawSecondShelfJars(ctx, nowMs);
  drawRopeCoils(ctx, nowMs);
  drawHerbBundlesExtra(ctx, nowMs);
  drawOilCansRow(ctx, nowMs);
  drawBramChair(ctx, nowMs);
  drawWallNails(ctx, nowMs);
  drawBooksStack(ctx, nowMs);
  drawMantelPortraits(ctx, nowMs);
  drawFirewoodStack(ctx, nowMs);
  drawKettleDetail(ctx, nowMs);
  drawRugPattern(ctx, nowMs);
  drawWindowSill(ctx, nowMs);
  drawCeilingBeamsDetail(ctx, nowMs);
  drawWindowCurtains(ctx, nowMs);
  drawCeilingHook(ctx, nowMs);
  drawTeaTray(ctx, nowMs);
  drawFloorMat(ctx, nowMs);
  drawCoatStand(ctx, nowMs);
  drawBreadBox(ctx, nowMs);
  // Window with rain (right of centre) — storm visible outside.
  drawCottageWindow(ctx, nowMs, 880, 120, 220, 260);
  // Door, right edge.
  ctx.fillStyle = '#33200f';
  ctx.fillRect(1150, 150, 110, 330);
  ctx.fillStyle = '#402812';
  ctx.fillRect(1162, 162, 86, 306);
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1162, 162, 86, 306);
  ctx.beginPath(); ctx.moveTo(1205, 162); ctx.lineTo(1205, 468); ctx.stroke();
  ctx.fillStyle = '#c9a227';
  ctx.beginPath(); ctx.arc(1178, 320, 6, 0, Math.PI * 2); ctx.fill();
  // Fireplace, left — the warm heart of the room.
  drawFireplace(ctx, nowMs, 60, 210, 300, 260, flags);
  // Shelf with objects above the side table.
  drawShelf(ctx, nowMs, 560, 150, 260, flags);
  // Side table + kettle + mugs.
  ctx.fillStyle = '#3a2412';
  ctx.fillRect(560, 330, 260, 14);
  ctx.fillRect(580, 344, 12, 120);
  ctx.fillRect(788, 344, 12, 120);
  ctx.fillStyle = '#1c1c22';
  ellipse(ctx, 640, 322, 26, 14); ctx.fill();
  ctx.fillRect(614, 296, 52, 28);
  ctx.strokeStyle = '#1c1c22';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(668, 310, 12, -Math.PI / 2, Math.PI / 2); ctx.stroke();
  // Steam curls from the kettle.
  ctx.save();
  ctx.strokeStyle = 'rgba(220,220,220,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    const sx = 632 + i * 16;
    ctx.moveTo(sx, 292);
    ctx.quadraticCurveTo(sx + Math.sin(t * 1.8 + i * 2) * 8, 272, sx + Math.sin(t * 1.2 + i) * 6, 250);
    ctx.stroke();
  }
  ctx.restore();
  // Two mugs.
  for (const [mx, col] of [[700, '#7a2e2e'], [740, '#2e4a5a']]) {
    ctx.fillStyle = col;
    ctx.fillRect(mx, 306, 26, 24);
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(mx + 28, 318, 7, -Math.PI / 2, Math.PI / 2); ctx.stroke();
  }
  // Hanging dried herbs + rope by the door.
  ctx.strokeStyle = '#6b5a2e';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(1090, 60); ctx.lineTo(1090, 120); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = ['#4d6b2f', '#6b7a2f', '#3f5a2a'][i];
    ellipse(ctx, 1090, 128 + i * 16, 10, 18); ctx.fill();
  }
  // Framed chart of the bay on the wall.
  ctx.fillStyle = '#2a1c0e';
  ctx.fillRect(430, 130, 110, 90);
  ctx.fillStyle = '#d9c9a0';
  ctx.fillRect(438, 138, 94, 74);
  ctx.strokeStyle = '#2e4a63';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(448, 200); ctx.quadraticCurveTo(470, 170, 486, 188); ctx.quadraticCurveTo(500, 200, 522, 172);
  ctx.stroke();
  ctx.fillStyle = '#7a2e2e';
  ctx.beginPath(); ctx.arc(516, 156, 4, 0, Math.PI * 2); ctx.fill();
  // Candle on the mantel + wall sconce.
  drawCandle(ctx, 380, 196, nowMs);
  // Densifier: foreground detail + light effects.
  drawFireplaceTools(ctx, nowMs);
  drawCatDetails(ctx, nowMs);
  drawWindowRainDrops(ctx, nowMs);
  drawCottageMoonlight(ctx, nowMs);
  drawHangingLanterns(ctx, nowMs);
  drawLampGlowSpill(ctx, nowMs);
  drawEmberGlow(ctx, nowMs);
  drawHearthBroom(ctx, nowMs);
  drawPrayerBook(ctx, nowMs);
  drawWindowLatch(ctx, nowMs);
  drawMantelVase(ctx, nowMs);
  drawSpareCandleBox(ctx, nowMs);
  // Firelight flicker washing the whole room.
  const flick = 0.16 + 0.05 * Math.sin(t * 7.3) * Math.sin(t * 3.7) + 0.03 * Math.sin(t * 13.1);
  lightPool(ctx, 210, 380, 420, 240, 'rgba(255,140,50,0.6)', flick + 0.12);
  glow(ctx, 210, 380, 260, 'rgba(255,160,70,0.9)', 0.28 + flick * 0.4);
}

function drawCottageWindow(ctx, nowMs, x, y, w, h) {
  const t = nowMs / 1000;
  // Frame.
  ctx.fillStyle = '#1d1106';
  ctx.fillRect(x - 10, y - 10, w + 20, h + 20);
  // Night sea + rain outside the panes.
  vgrad(ctx, x, y, w, h, [[0, '#0d1626'], [0.6, '#16283e'], [1, '#0a1420']]);
  ctx.fillStyle = '#0a1420';
  ctx.fillRect(x, y + h * 0.62, w, h * 0.38);
  ctx.strokeStyle = 'rgba(140,170,210,0.4)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 8, y + h * 0.68 + i * 14);
    ctx.quadraticCurveTo(x + w * 0.5, y + h * 0.64 + i * 14, x + w - 8, y + h * 0.7 + i * 14);
    ctx.stroke();
  }
  // Rain on the glass: streaks + beads.
  ctx.save();
  ctx.strokeStyle = 'rgba(190,210,240,0.5)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 22; i++) {
    const seed = i * 7.7;
    const rx = x + hash1(seed) * w;
    const fall = (t * 60 + hash1(seed + 2) * h) % h;
    const ry = y + fall;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 2, ry + 10 + hash1(seed + 1) * 8);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(200,220,245,0.5)';
  for (let i = 0; i < 10; i++) {
    const seed = i * 3.3 + 40;
    ctx.beginPath();
    ctx.arc(x + hash1(seed) * w, y + hash1(seed + 1) * h, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Mullions + sill.
  ctx.fillStyle = '#1d1106';
  ctx.fillRect(x + w / 2 - 4, y, 8, h);
  ctx.fillRect(x, y + h / 2 - 4, w, 8);
  ctx.fillRect(x - 14, y + h, w + 28, 12);
  // Cold blue light spilling in.
  lightPool(ctx, x + w / 2, y + h + 40, 180, 60, 'rgba(120,160,220,0.5)', 0.14);
}

function drawFireplace(ctx, nowMs, x, y, w, h, flags) {
  const t = nowMs / 1000;
  // Stone surround.
  ctx.fillStyle = '#4a4a48';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#5a5a56';
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 3; c++) {
      ctx.fillRect(x + 8 + c * 96 + (r % 2) * 20, y + 8 + r * 34, 84, 28);
    }
  }
  // Firebox (dark).
  ctx.fillStyle = '#120a06';
  ctx.fillRect(x + 40, y + 90, w - 80, h - 110);
  // Logs.
  ctx.fillStyle = '#2a1a0c';
  ctx.save();
  ctx.translate(x + 150, y + 208);
  ctx.rotate(0.12);
  ctx.fillRect(-70, -8, 140, 16);
  ctx.rotate(-0.24);
  ctx.fillRect(-70, -6, 140, 15);
  ctx.restore();
  // Flames: layered teardrops, flickering.
  const flick = Math.sin(t * 9.1) * 0.5 + Math.sin(t * 5.3) * 0.5;
  const flames = [
    ['#ff9a2a', 62, 1.0], ['#ffc23a', 46, 0.9], ['#ffe98a', 28, 0.85],
  ];
  for (const [col, fh, alpha] of flames) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = col;
    ctx.beginPath();
    const cx = x + 150 + flick * 4;
    const cy = y + 210;
    ctx.moveTo(cx, cy - fh - flick * 6);
    ctx.quadraticCurveTo(cx + 26, cy - fh * 0.4, cx + 14, cy);
    ctx.quadraticCurveTo(cx, cy + 6, cx - 14, cy);
    ctx.quadraticCurveTo(cx - 26, cy - fh * 0.4, cx, cy - fh - flick * 6);
    ctx.fill();
    ctx.restore();
  }
  // Embers.
  ctx.save();
  for (let i = 0; i < 8; i++) {
    const seed = i * 5.5;
    const ex = x + 80 + hash1(seed) * 140;
    const ey = y + 200 + hash1(seed + 1) * 16;
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 6 + seed);
    ctx.fillStyle = '#ff6a1a';
    ctx.beginPath(); ctx.arc(ex, ey, 2 + hash1(seed + 2) * 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Rising sparks.
  ctx.save();
  ctx.fillStyle = '#ffca6a';
  for (let i = 0; i < 6; i++) {
    const seed = i * 11.1;
    const ph = (t * 0.5 + hash1(seed)) % 1;
    const sx = x + 110 + hash1(seed + 3) * 80 + Math.sin(t * 3 + seed) * 6;
    const sy = y + 190 - ph * 90;
    ctx.globalAlpha = (1 - ph) * 0.9;
    ctx.beginPath(); ctx.arc(sx, sy, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Mantel + objects on it.
  ctx.fillStyle = '#33241a';
  ctx.fillRect(x - 12, y - 16, w + 24, 20);
  // Small clock + framed photo on the mantel.
  ctx.fillStyle = '#c9a227';
  ctx.beginPath(); ctx.arc(x + 250, y - 34, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f5ecd0';
  ctx.beginPath(); ctx.arc(x + 250, y - 34, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x + 250, y - 34); ctx.lineTo(x + 250, y - 41); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 250, y - 34); ctx.lineTo(x + 256, y - 31); ctx.stroke();
  ctx.fillStyle = '#2a1c0e';
  ctx.fillRect(x + 30, y - 52, 34, 40);
  ctx.fillStyle = '#d9c9a0';
  ctx.fillRect(x + 34, y - 48, 26, 32);
  // Hearth rug + fire tools.
  ctx.fillStyle = '#5d2a2a';
  ellipse(ctx, x + 150, y + h + 22, 120, 16); ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + w + 6, y + 120); ctx.lineTo(x + w + 6, y + 250); ctx.stroke();
}

function drawShelf(ctx, nowMs, x, y, w, flags) {
  ctx.fillStyle = '#33241a';
  ctx.fillRect(x, y + 60, w, 12);
  // Jars, books, a spare oil can silhouette on the shelf.
  const jars = [['#4a6b4a', 0], ['#6b4a3a', 60], ['#3a4a6b', 120]];
  for (const [col, dx] of jars) {
    ctx.fillStyle = col;
    ctx.fillRect(x + 14 + dx, y + 18, 34, 42);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(x + 18 + dx, y + 22, 6, 34);
  }
  // Leaning books.
  const bookCols = ['#7a2e2e', '#2e4a5a', '#5d6b3a', '#c9a227'];
  bookCols.forEach((col, i) => {
    ctx.save();
    ctx.translate(x + 170 + i * 18, y + 60);
    ctx.rotate(i === 3 ? -0.18 : 0);
    ctx.fillStyle = col;
    ctx.fillRect(0, -44, 15, 44);
    ctx.restore();
  });
  // Brass oil can (glints if the player still needs it — hotspot sparkle
  // is drawn separately; this is just the painted object).
  ctx.fillStyle = '#8a6d2f';
  ellipse(ctx, x + 236, y + 44, 14, 16); ctx.fill();
  ctx.fillRect(x + 228, y + 26, 16, 8);
}

function drawCandle(ctx, x, y, nowMs) {
  const t = nowMs / 1000;
  ctx.fillStyle = '#e8ddc0';
  ctx.fillRect(x - 4, y, 8, 22);
  ctx.fillStyle = '#8a6d2f';
  ctx.fillRect(x - 8, y + 22, 16, 4);
  const fl = 5 + Math.sin(t * 8.7) * 1.2;
  ctx.fillStyle = '#ffca5a';
  ctx.beginPath();
  ctx.moveTo(x, y - fl - 4);
  ctx.quadraticCurveTo(x + 4, y - 2, x, y);
  ctx.quadraticCurveTo(x - 4, y - 2, x, y - fl - 4);
  ctx.fill();
  glow(ctx, x, y - 4, 30, 'rgba(255,200,100,0.9)', 0.4);
}

// ---------------------------------------------------------------------------
// Scene 2 — Lamp Room (round tower room, great lens centre)
// ---------------------------------------------------------------------------

function drawLampRoom(ctx, world, nowMs) {
  const t = nowMs / 1000;
  const flags = world.flags || {};
  const lit = !!flags.lampLit;
  // Curved tower walls: dark stone gradient, warm when lit.
  vgrad(ctx, 0, 0, 1280, 720, lit
    ? [[0, '#3a2f26'], [0.5, '#54402c'], [1, '#241a12']]
    : [[0, '#1a2233'], [0.5, '#232c40'], [1, '#0e1420']]);
  // Wall curvature: darker vertical bands at the edges, lighter centre.
  ctx.save();
  const wallShade = ctx.createLinearGradient(0, 0, 1280, 0);
  wallShade.addColorStop(0, 'rgba(0,0,0,0.55)');
  wallShade.addColorStop(0.25, 'rgba(0,0,0,0)');
  wallShade.addColorStop(0.75, 'rgba(0,0,0,0)');
  wallShade.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = wallShade;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.restore();
  // Stone block lines (curved rows).
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 2;
  for (let r = 0; r < 9; r++) {
    const y = 60 + r * 52;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(640, y + 14, 1280, y);
    ctx.stroke();
  }
  ctx.restore();
  // Densifier: extra wall detail (background layers).
  drawTowerRoundWindow(ctx, nowMs);
  drawChalkMarks(ctx, nowMs);
  drawGauges(ctx, nowMs);
  drawBrassPipes(ctx, nowMs);
  drawWindingChain(ctx, nowMs);
  drawStairRailDetail(ctx, nowMs);
  drawWallLantern(ctx, nowMs);
  drawBrassPlaqueDetail(ctx, nowMs);
  drawBrassBell(ctx, nowMs);
  drawSpareWicks(ctx, nowMs);
  drawLampRoomClock(ctx, nowMs);
  drawToolBelt(ctx, nowMs);
  drawWallHookRow(ctx, nowMs);
  // Floor: circular boards radiating from the lens pedestal.
  ctx.fillStyle = lit ? '#4a3423' : '#2c241c';
  ctx.fillRect(0, 560, 1280, 160);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 16; i++) {
    ctx.beginPath();
    ctx.moveTo(640 + (i - 8) * 90, 560);
    ctx.lineTo(640 + (i - 8) * 150, 720);
    ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(0, 560); ctx.lineTo(1280, 560); ctx.stroke();
  // Tall storm window (right side): sea + ship lights + rain.
  drawStormWindow(ctx, world, nowMs, 980, 90, 230, 330);
  // Stairs down (left): dark spiral suggestion.
  ctx.fillStyle = '#0a0d14';
  poly(ctx, [[40, 560], [40, 330], [210, 330], [210, 560]]);
  ctx.fill();
  ctx.fillStyle = '#1c2233';
  for (let i = 0; i < 7; i++) {
    const sy = 350 + i * 30;
    ctx.fillRect(52, sy, 146 - i * 8, 12);
  }
  ctx.strokeStyle = '#3a4258';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(210, 330); ctx.lineTo(210, 560); ctx.stroke();
  // Handrail posts.
  ctx.fillStyle = '#3a4258';
  for (let i = 0; i < 5; i++) ctx.fillRect(196, 360 + i * 40, 6, 26);
  // Brass clockwork machine (right, below the window).
  drawClockwork(ctx, world, nowMs, 1010, 470, flags);
  // Workbench with tools (left-mid).
  ctx.fillStyle = '#33241a';
  ctx.fillRect(300, 500, 190, 14);
  ctx.fillRect(314, 514, 12, 56);
  ctx.fillRect(464, 514, 12, 56);
  ctx.fillStyle = '#8a6d2f';
  ctx.fillRect(330, 482, 60, 8);
  ctx.fillRect(420, 488, 12, 12);
  ctx.fillStyle = '#5a5a56';
  ctx.beginPath(); ctx.arc(352, 488, 7, 0, Math.PI * 2); ctx.fill();
  // Oil rag + cloth on the bench.
  ctx.fillStyle = '#7a2e2e';
  poly(ctx, [[400, 496], [428, 492], [436, 500], [404, 504]]);
  ctx.fill();
  // Wall charts: lens diagram + tide table.
  ctx.fillStyle = '#d9c9a0';
  ctx.fillRect(560, 96, 90, 120);
  ctx.strokeStyle = '#2e4a63';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(605, 150, 26, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(605, 124); ctx.lineTo(605, 176); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(579, 150); ctx.lineTo(631, 150); ctx.stroke();
  ctx.fillStyle = '#2a1c0e';
  ctx.fillRect(560, 96, 90, 120);
  ctx.fillStyle = '#d9c9a0';
  ctx.fillRect(564, 100, 82, 112);
  ctx.strokeStyle = '#2e4a63';
  ctx.beginPath(); ctx.arc(605, 150, 26, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(605, 124); ctx.lineTo(605, 176); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(579, 150); ctx.lineTo(631, 150); ctx.stroke();
  ctx.fillStyle = '#7a2e2e';
  ctx.beginPath(); ctx.arc(605, 150, 5, 0, Math.PI * 2); ctx.fill();
  // The great lens assembly — centre of the room.
  drawLensAssembly(ctx, world, nowMs, 640, 330);
  // Densifier: brass, oil, glass, and moths around the lamp.
  drawBrassRivets(ctx, nowMs);
  drawOilStains(ctx, nowMs);
  drawLensShard(ctx, nowMs);
  drawLogbookOnSill(ctx, nowMs);
  drawMothSwarm(ctx, world, nowMs);
  drawSparePartsCrate(ctx, nowMs);
  drawLensCleaningKit(ctx, nowMs);
  drawDustMotesExtra(ctx, world, nowMs);
  drawLampRoomMoonlight(ctx, nowMs);
  drawSpareLensCrate(ctx, nowMs);
  drawOilBarrel(ctx, nowMs);
  drawWorkbenchVice(ctx, nowMs);
  drawLampRoomRug(ctx, nowMs);
  drawSpareBulb(ctx, nowMs);
  drawLampRoomBroom(ctx, nowMs);
  // Rotating beam when lit (drawn after the lens so it sweeps over the room).
  if (lit) drawLampBeam(ctx, nowMs, 640, 300);
  // Warm glow washing the room when lit; cold gloom when dark.
  if (lit) {
    glow(ctx, 640, 300, 420, 'rgba(255,205,120,0.9)', 0.5);
    lightPool(ctx, 640, 640, 480, 110, 'rgba(255,190,100,0.6)', 0.3);
  } else {
    ctx.save();
    ctx.fillStyle = 'rgba(8,12,24,0.25)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.restore();
    // Faint cold light through the storm window.
    lightPool(ctx, 1095, 300, 200, 180, 'rgba(120,160,220,0.5)', 0.12);
  }
  // Dust motes drifting in the beam when lit.
  if (lit) {
    ctx.save();
    ctx.fillStyle = 'rgba(255,230,170,0.7)';
    for (let i = 0; i < 18; i++) {
      const seed = i * 7.3;
      const mx = 480 + hash1(seed) * 320;
      const my = 180 + ((t * 12 + hash1(seed + 1) * 300) % 300);
      ctx.globalAlpha = 0.25 + 0.5 * hash1(seed + 2);
      ctx.beginPath(); ctx.arc(mx, my, 1.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  // Rain on the inside of the tall window + light rain streaks in the room
  // air (the tower leaks a little in a storm).
  drawRain(ctx, nowMs, 0.25, { x: 0, y: 0, w: 1280, h: 560 });
}

function drawStormWindow(ctx, world, nowMs, x, y, w, h) {
  const t = nowMs / 1000;
  ctx.fillStyle = '#101623';
  ctx.fillRect(x - 12, y - 12, w + 24, h + 24);
  // Sea + sky outside.
  drawStormSky(ctx, nowMs, {
    top: '#0d1626', mid: '#1b2c44', bottom: '#0a1420',
    horizonY: y + h * 0.55, moon: true, lightning: lightningFlash(nowMs),
  });
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  vgrad(ctx, x, y, w, h, [[0, '#0d1626'], [0.5, '#1b2c44'], [0.62, '#0a1420'], [1, '#060a12']]);
  // Sea: dark water with wave lines.
  ctx.fillStyle = '#0a1826';
  ctx.fillRect(x, y + h * 0.58, w, h * 0.42);
  ctx.strokeStyle = 'rgba(140,170,210,0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    const wy = y + h * (0.64 + i * 0.09);
    ctx.beginPath();
    ctx.moveTo(x + 6, wy);
    for (let px = 0; px <= w - 12; px += 24) {
      ctx.quadraticCurveTo(x + 6 + px + 12, wy - 4 + Math.sin(t * 1.5 + px * 0.1 + i) * 2, x + 6 + px + 24, wy);
    }
    ctx.stroke();
  }
  // Ship lights visible through the window, nearer as it approaches.
  drawShipLights(ctx, world, nowMs, x + w * 0.55, y + h * 0.5, 0.55);
  // Rain streaks on the glass.
  ctx.strokeStyle = 'rgba(190,210,240,0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 26; i++) {
    const seed = i * 9.1;
    const rx = x + hash1(seed) * w;
    const fall = (t * 70 + hash1(seed + 2) * h) % h;
    ctx.moveTo(rx, y + fall);
    ctx.lineTo(rx - 3, y + fall + 12);
  }
  ctx.stroke();
  ctx.restore();
  // Iron frame: vertical bars + crossbar + sill.
  ctx.fillStyle = '#0a0d14';
  ctx.fillRect(x + w * 0.33 - 3, y, 6, h);
  ctx.fillRect(x + w * 0.66 - 3, y, 6, h);
  ctx.fillRect(x, y + h * 0.5 - 3, w, 6);
  ctx.fillRect(x - 16, y + h, w + 32, 12);
}

function lightningFlash(nowMs) {
  // Rare brief flash: a ~0.4s spike every ~17s, deterministic.
  const cycle = (nowMs / 1000) % 17;
  if (cycle < 0.15) return cycle / 0.15;
  if (cycle < 0.45) return 1 - (cycle - 0.15) / 0.3;
  return 0;
}

function drawClockwork(ctx, world, nowMs, x, y, flags) {
  const t = nowMs / 1000;
  const wound = !!flags.clockWound;
  const fitted = !!flags.crankFitted;
  // Cabinet.
  ctx.fillStyle = '#2e2118';
  ctx.fillRect(x - 70, y - 60, 140, 120);
  ctx.fillStyle = '#402812';
  ctx.fillRect(x - 62, y - 52, 124, 104);
  // Brass gears: two interlocked, turning when wound.
  const rot = wound ? t * 0.9 : 0;
  drawGear(ctx, x - 26, y - 18, 30, rot, '#c9a227', '#8a6d2f');
  drawGear(ctx, x + 28, y + 6, 22, -rot * 1.4 + 0.5, '#b08d2e', '#77591f');
  drawGear(ctx, x + 26, y - 34, 13, rot * 2.2, '#d9b64a', '#8a6d2f');
  // Crank socket: empty hole, or the brass crank when fitted.
  if (fitted) {
    ctx.strokeStyle = '#c9a227';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    const a = wound ? t * 0.9 : 0.6;
    ctx.beginPath();
    ctx.moveTo(x - 26, y - 18);
    ctx.lineTo(x - 26 + Math.cos(a) * 34, y - 18 + Math.sin(a) * 34);
    ctx.stroke();
    ctx.fillStyle = '#8a6d2f';
    ctx.beginPath(); ctx.arc(x - 26 + Math.cos(a) * 34, y - 18 + Math.sin(a) * 34, 6, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#0a0a0a';
    ctx.beginPath(); ctx.arc(x - 26, y - 18, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c9a227';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x - 26, y - 18, 8, 0, Math.PI * 2); ctx.stroke();
  }
  // Wound indicator: small green lamp when wound, red when not.
  ctx.fillStyle = wound ? '#7ac74a' : '#c74a3a';
  ctx.beginPath(); ctx.arc(x + 52, y - 44, 5, 0, Math.PI * 2); ctx.fill();
  if (wound) glow(ctx, x + 52, y - 44, 18, 'rgba(140,220,90,0.9)', 0.5);
  // Pendulum below (swings only when wound).
  const swing = wound ? Math.sin(t * 2.2) * 0.35 : 0.04;
  ctx.save();
  ctx.translate(x + 28, y + 30);
  ctx.rotate(swing);
  ctx.strokeStyle = '#8a6d2f';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 34); ctx.stroke();
  ctx.fillStyle = '#c9a227';
  ctx.beginPath(); ctx.arc(0, 38, 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawGear(ctx, cx, cy, r, rot, face, edge) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = edge;
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-3, -r - 6, 6, 10);
  }
  ctx.fillStyle = face;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b5220';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawLensAssembly(ctx, world, nowMs, cx, cy) {
  const t = nowMs / 1000;
  const flags = world.flags || {};
  const lit = !!flags.lampLit;
  const fitted = !!flags.lensFitted;
  const polished = !!flags.lensPolished;
  // Pedestal.
  const ped = ctx.createLinearGradient(cx - 90, 0, cx + 90, 0);
  ped.addColorStop(0, '#3a2c1c');
  ped.addColorStop(0.5, '#5d4630');
  ped.addColorStop(1, '#2a2013');
  ctx.fillStyle = ped;
  ctx.fillRect(cx - 90, cy + 90, 180, 140);
  ctx.fillStyle = '#241a10';
  ctx.fillRect(cx - 100, cy + 82, 200, 16);
  // Pedestal rivets.
  ctx.fillStyle = '#c9a227';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.arc(cx - 76 + i * 38, cy + 104, 3, 0, Math.PI * 2); ctx.fill();
  }
  // Brass frame ring.
  ctx.strokeStyle = '#8a6d2f';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(cx, cy, 108, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, 98, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 118, 0, Math.PI * 2); ctx.stroke();
  // Lens panels: if the spare lens is fitted, glass glints; if not, a gap.
  if (fitted) {
    const glass = ctx.createRadialGradient(cx - 30, cy - 30, 10, cx, cy, 100);
    if (polished) {
      glass.addColorStop(0, 'rgba(200,230,255,0.85)');
      glass.addColorStop(0.5, 'rgba(140,190,235,0.55)');
      glass.addColorStop(1, 'rgba(80,130,190,0.7)');
    } else {
      glass.addColorStop(0, 'rgba(160,170,160,0.5)');
      glass.addColorStop(0.5, 'rgba(110,125,115,0.45)');
      glass.addColorStop(1, 'rgba(70,85,75,0.55)');
    }
    ctx.fillStyle = glass;
    ctx.beginPath(); ctx.arc(cx, cy, 96, 0, Math.PI * 2); ctx.fill();
    // Fresnel rings.
    ctx.strokeStyle = polished ? 'rgba(255,255,255,0.55)' : 'rgba(200,200,190,0.3)';
    ctx.lineWidth = 2;
    for (const rr of [30, 52, 74, 92]) {
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
    }
    // Diagonal glint sweeping slowly.
    const ga = 0.25 + 0.2 * Math.sin(t * 0.8);
    ctx.save();
    ctx.globalAlpha = ga;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 70, cy + 50);
    ctx.lineTo(cx + 40, cy - 70);
    ctx.stroke();
    ctx.restore();
    if (!polished) {
      // Grime smudges on the unpolished lens.
      ctx.fillStyle = 'rgba(60,55,40,0.45)';
      ellipse(ctx, cx - 34, cy + 22, 22, 12); ctx.fill();
      ellipse(ctx, cx + 30, cy - 10, 16, 10); ctx.fill();
      ellipse(ctx, cx + 8, cy + 42, 18, 9); ctx.fill();
    }
  } else {
    // Empty socket: dark hole with a jagged broken rim.
    ctx.fillStyle = '#05070c';
    ctx.beginPath(); ctx.arc(cx, cy, 96, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a2233';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r0 = 88 + hash1(i * 3.1) * 10;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a + 0.3) * 96, cy + Math.sin(a + 0.3) * 96);
      ctx.lineTo(cx + Math.cos(a + 0.6) * r0, cy + Math.sin(a + 0.6) * r0);
      ctx.fill();
    }
  }
  // The great lamp bulb at the centre.
  const bulbR = lit ? 30 : 22;
  if (lit) {
    glow(ctx, cx, cy, 130, 'rgba(255,220,140,1)', 0.85);
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath(); ctx.arc(cx, cy, bulbR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9a0';
    ctx.beginPath(); ctx.arc(cx, cy, bulbR * 0.7, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#3a3f4a';
    ctx.beginPath(); ctx.arc(cx, cy, bulbR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#232833';
    ctx.beginPath(); ctx.arc(cx, cy, bulbR * 0.7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(200,210,230,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, bulbR * 0.85, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
  }
  // Lamp cap + oil feed pipe (oiled = brass sheen, dry = dull).
  ctx.fillStyle = flags.lampOiled ? '#c9a227' : '#5a4a2a';
  ctx.fillRect(cx - 12, cy - 128, 24, 16);
  ctx.strokeStyle = flags.lampOiled ? '#8a6d2f' : '#4a3a20';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx - 60, cy + 120);
  ctx.quadraticCurveTo(cx - 120, cy + 160, cx - 130, cy + 220);
  ctx.stroke();
}

function drawLampBeam(ctx, nowMs, cx, cy) {
  const t = nowMs / 1000;
  // Slow rotation: one full sweep every ~14s, beam fans out to the right
  // and left alternately as it turns.
  const angle = (t * (Math.PI * 2 / 14)) % (Math.PI * 2);
  const beamLen = 900;
  const spread = 0.16;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  const g = ctx.createLinearGradient(0, 0, beamLen, 0);
  g.addColorStop(0, 'rgba(255,230,160,0.55)');
  g.addColorStop(0.5, 'rgba(255,220,140,0.22)');
  g.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(beamLen, -beamLen * spread);
  ctx.lineTo(beamLen, beamLen * spread);
  ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fill();
  // Core of the beam, brighter and narrower.
  const g2 = ctx.createLinearGradient(0, 0, beamLen, 0);
  g2.addColorStop(0, 'rgba(255,245,200,0.7)');
  g2.addColorStop(1, 'rgba(255,245,200,0)');
  ctx.fillStyle = g2;
  ctx.beginPath();
  ctx.moveTo(0, -3);
  ctx.lineTo(beamLen, -beamLen * spread * 0.4);
  ctx.lineTo(beamLen, beamLen * spread * 0.4);
  ctx.lineTo(0, 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Lit window glow: the tower window itself shines from outside.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.35 + 0.1 * Math.sin(t * 2.4);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(980, 90, 230, 330);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Scene 3 — Shore (cliff path, wrecked rowboat, tide pool, dark sea)
// ---------------------------------------------------------------------------

function drawShore(ctx, world, nowMs) {
  const t = nowMs / 1000;
  const flags = world.flags || {};
  const lit = !!flags.lampLit;
  const horizonY = 300;
  // Sky.
  drawStormSky(ctx, nowMs, {
    top: '#0a1220', mid: '#16283e', bottom: '#0e1a2c',
    horizonY, moon: true, lightning: lightningFlash(nowMs),
  });
  drawClouds(ctx, nowMs, horizonY, '#0c1424', 9, 16, 30, 120);
  drawClouds(ctx, nowMs, horizonY, '#131f33', 6, 26, 110, 80);
  // Densifier: slow ambient layer + gulls over the sea.
  drawSlowAmbient(ctx, world, nowMs);
  drawGullsFlock(ctx, nowMs);
  drawStarfield(ctx, nowMs);
  drawDistantHeadland(ctx, nowMs);
  // The lighthouse itself, up on the cliff to the left, seen from the shore.
  drawLighthouseFromShore(ctx, nowMs, 150, 300, lit);
  // Sea: layered dark water with moving wave lines.
  vgrad(ctx, 0, horizonY, 1280, 240, [[0, '#0d1c2e'], [0.5, '#0a1624'], [1, '#060d18']]);
  ctx.save();
  ctx.strokeStyle = 'rgba(150,180,215,0.30)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const wy = horizonY + 18 + i * 30;
    const amp = 3 + i * 1.2;
    ctx.beginPath();
    ctx.moveTo(0, wy);
    for (let px = 0; px <= 1280; px += 32) {
      ctx.quadraticCurveTo(px + 16, wy - amp + Math.sin(t * 1.3 + px * 0.02 + i * 1.9) * 3, px + 32, wy);
    }
    ctx.stroke();
  }
  // Whitecaps near the rocks.
  ctx.strokeStyle = 'rgba(210,225,245,0.5)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 10; i++) {
    const seed = i * 4.4;
    const wx = 620 + hash1(seed) * 640;
    const wy = horizonY + 30 + hash1(seed + 1) * 180;
    const ph = (t * 0.7 + hash1(seed + 2)) % 1;
    ctx.globalAlpha = (1 - ph) * 0.7;
    ctx.beginPath();
    ctx.ellipse(wx, wy, 14 + ph * 22, 3 + ph * 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // Ship lights out at sea, nearer as it approaches.
  drawShipLights(ctx, world, nowMs, 880, horizonY - 6, 1.0);
  // If the flare has been fired, a red star hangs over the sea.
  if (flags.flareFired || flags.flareLit) {
    const fx = 700 + Math.sin(t * 0.5) * 20;
    const fy = 150 - Math.min(60, (world.elapsed || 0) * 0.2);
    glow(ctx, fx, fy, 60, 'rgba(255,80,60,0.9)', 0.8);
    ctx.fillStyle = '#ff6a4a';
    ctx.beginPath(); ctx.arc(fx, fy, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd0c0';
    ctx.beginPath(); ctx.arc(fx, fy, 3, 0, Math.PI * 2); ctx.fill();
  }
  // Cliff / shore ground: rocky slope from mid-right down to the foreground.
  const ground = ctx.createLinearGradient(0, 520, 0, 720);
  ground.addColorStop(0, '#2a2f36');
  ground.addColorStop(0.5, '#1d2126');
  ground.addColorStop(1, '#101318');
  ctx.fillStyle = ground;
  ctx.beginPath();
  ctx.moveTo(0, 720);
  ctx.lineTo(0, 560);
  ctx.quadraticCurveTo(320, 520, 640, 545);
  ctx.quadraticCurveTo(960, 570, 1280, 540);
  ctx.lineTo(1280, 720);
  ctx.closePath();
  ctx.fill();
  // Rocks scattered on the shore.
  ctx.fillStyle = '#31363e';
  const rocks = [[180, 640, 34, 18], [420, 668, 48, 22], [760, 650, 28, 14], [1020, 668, 56, 24], [1180, 620, 30, 16], [560, 690, 40, 16]];
  for (const [rx, ry, rw, rh] of rocks) {
    ellipse(ctx, rx, ry, rw, rh); ctx.fill();
    ctx.fillStyle = 'rgba(200,215,235,0.18)';
    ellipse(ctx, rx - rw * 0.2, ry - rh * 0.4, rw * 0.5, rh * 0.4); ctx.fill();
    ctx.fillStyle = '#31363e';
  }
  // Tide pool: still water reflecting the sky + the lamp when lit.
  drawTidePool(ctx, nowMs, 880, 620, 150, 34, lit);
  // Wrecked rowboat, left.
  drawRowboat(ctx, nowMs, 130, 600);
  // Cliff path back up (right side): winding steps to the lighthouse.
  drawCliffPath(ctx, nowMs);
  // Wet sand sheen + rain splashes.
  lightPool(ctx, 640, 690, 500, 50, 'rgba(140,170,210,0.4)', 0.12);
  drawRainSplashes(ctx, nowMs, 640, 0.85);
  // Heavy rain outside.
  drawRain(ctx, nowMs, 0.9, { x: 0, y: 0, w: 1280, h: 720 });
  // Densifier: shore foreground detail + rain variation.
  drawLightningForks(ctx, nowMs);
  drawWreckMast(ctx, nowMs);
  drawWhitecapsExtra(ctx, nowMs);
  drawShipWake(ctx, world, nowMs);
  drawFoamLine(ctx, nowMs);
  drawBeachShells(ctx, nowMs);
  drawSeaweed(ctx, nowMs);
  drawTidePoolGlints(ctx, nowMs);
  drawSignalCairn(ctx, nowMs);
  drawRainVariation(ctx, nowMs);
  drawCliffGrassExtra(ctx, nowMs);
  drawSeagullNest(ctx, nowMs);
  drawTidePoolCrab(ctx, nowMs);
  drawRowboatExtra(ctx, nowMs);
  drawCliffPathLantern(ctx, nowMs);
  drawMoonPath(ctx, nowMs);
  drawRockPoolsExtra(ctx, nowMs);
  drawFishingBuoy(ctx, nowMs);
  drawSeagullPerched(ctx, nowMs);
  drawCliffPathSteps(ctx, nowMs);
  drawSeaSpray(ctx, nowMs);
  drawTideLine(ctx, nowMs);
  drawGullFeathers(ctx, nowMs);
  drawSignalFlagBox(ctx, nowMs);
  drawRockArch(ctx, nowMs);
  drawTideBell(ctx, nowMs);
  drawDriftwood(ctx, nowMs);
  drawCliffFlowers(ctx, nowMs);
  // If the lamp is lit, its beam sweeps across the sea from the tower.
  if (lit) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const angle = (t * (Math.PI * 2 / 14)) % (Math.PI * 2);
    ctx.translate(150, 120);
    ctx.rotate(angle * 0.4 - 0.5);
    const g = ctx.createLinearGradient(0, 0, 1000, 0);
    g.addColorStop(0, 'rgba(255,230,160,0.4)');
    g.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(1000, -90);
    ctx.lineTo(1000, 90);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Beam reflection path on the water.
    ctx.save();
    ctx.globalAlpha = 0.22 + 0.08 * Math.sin(t * 2.4);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(150, horizonY + 4);
    ctx.lineTo(560, horizonY + 4);
    ctx.lineTo(760, horizonY + 200);
    ctx.lineTo(300, horizonY + 200);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawLighthouseFromShore(ctx, nowMs, x, baseY, lit) {
  const t = nowMs / 1000;
  // Cliff rock under the tower.
  ctx.fillStyle = '#1a1e24';
  poly(ctx, [[x - 120, baseY], [x - 60, baseY - 60], [x + 60, baseY - 60], [x + 120, baseY], [x + 90, baseY + 40], [x - 90, baseY + 40]]);
  ctx.fill();
  ctx.fillStyle = '#232830';
  poly(ctx, [[x - 60, baseY - 60], [x - 20, baseY - 90], [x + 40, baseY - 90], [x + 60, baseY - 60]]);
  ctx.fill();
  // Tower: tapered, striped.
  const towerTop = baseY - 210;
  ctx.fillStyle = '#c9c2b2';
  poly(ctx, [[x - 34, baseY - 88], [x - 24, towerTop], [x + 24, towerTop], [x + 34, baseY - 88]]);
  ctx.fill();
  // Red bands.
  ctx.fillStyle = '#8a2e2e';
  poly(ctx, [[x - 31, baseY - 130], [x - 27, towerTop + 34], [x + 27, towerTop + 34], [x + 31, baseY - 130]]);
  ctx.fill();
  poly(ctx, [[x - 33, baseY - 96], [x - 32, baseY - 118], [x + 32, baseY - 118], [x + 33, baseY - 96]]);
  ctx.fill();
  // Gallery + lamp room at the top.
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(x - 34, towerTop - 8, 68, 8);
  ctx.fillStyle = lit ? '#ffe9a8' : '#2a313e';
  ctx.fillRect(x - 22, towerTop - 44, 44, 36);
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 22, towerTop - 44, 44, 36);
  ctx.beginPath(); ctx.moveTo(x, towerTop - 44); ctx.lineTo(x, towerTop - 8); ctx.stroke();
  ctx.fillStyle = '#1a1a1a';
  poly(ctx, [[x - 28, towerTop - 44], [x, towerTop - 62], [x + 28, towerTop - 44]]);
  ctx.fill();
  // Tower windows (two small lit/dark slits).
  ctx.fillStyle = lit ? '#ffd98a' : '#0e1420';
  ctx.fillRect(x - 8, baseY - 160, 6, 14);
  ctx.fillRect(x + 4, baseY - 130, 6, 14);
  if (lit) {
    glow(ctx, x, towerTop - 26, 90, 'rgba(255,220,140,1)', 0.8);
    lightPool(ctx, x, baseY - 60, 160, 60, 'rgba(255,200,110,0.5)', 0.25);
  }
  // A gull circling the tower (two frames of wing flap).
  const gx = x + 90 + Math.sin(t * 0.4) * 40;
  const gy = towerTop - 40 + Math.cos(t * 0.7) * 18;
  ctx.strokeStyle = 'rgba(220,230,245,0.8)';
  ctx.lineWidth = 2;
  const flap = Math.sin(t * 6) * 6;
  ctx.beginPath();
  ctx.moveTo(gx - 12, gy + flap);
  ctx.quadraticCurveTo(gx, gy - 2, gx, gy);
  ctx.quadraticCurveTo(gx, gy - 2, gx + 12, gy + flap);
  ctx.stroke();
}

function drawTidePool(ctx, nowMs, cx, cy, rx, ry, lit) {
  const t = nowMs / 1000;
  ctx.save();
  ellipse(ctx, cx, cy, rx, ry);
  const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
  g.addColorStop(0, lit ? '#2a3a4e' : '#16222f');
  g.addColorStop(1, '#0a1420');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(180,200,230,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  // Ripples.
  ctx.strokeStyle = 'rgba(190,210,240,0.35)';
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.5 + i / 3) % 1;
    ctx.globalAlpha = (1 - ph) * 0.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * ph * 0.8 + 6, ry * ph * 0.8 + 3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Starfish + shell in the pool.
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#c96a3a';
  ctx.save();
  ctx.translate(cx - 60, cy - 4);
  for (let i = 0; i < 5; i++) {
    ctx.rotate(Math.PI * 2 / 5);
    ctx.beginPath(); ctx.ellipse(0, -7, 3, 7, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#d9c9a0';
  ctx.beginPath(); ctx.arc(cx + 52, cy + 6, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b09a70';
  ctx.beginPath(); ctx.arc(cx + 52, cy + 6, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawRowboat(ctx, nowMs, x, y) {
  const t = nowMs / 1000;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.06 + Math.sin(t * 0.8) * 0.004);
  // Hull: weathered wood, stove in on one side.
  ctx.fillStyle = '#4a3423';
  ctx.beginPath();
  ctx.moveTo(-90, 0);
  ctx.quadraticCurveTo(-70, 26, 0, 28);
  ctx.quadraticCurveTo(70, 26, 90, 0);
  ctx.quadraticCurveTo(60, -6, 0, -6);
  ctx.quadraticCurveTo(-60, -6, -90, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2e2012';
  ctx.beginPath();
  ctx.moveTo(-78, -2);
  ctx.quadraticCurveTo(0, 10, 78, -2);
  ctx.quadraticCurveTo(40, -4, 0, -4);
  ctx.quadraticCurveTo(-40, -4, -78, -2);
  ctx.closePath();
  ctx.fill();
  // Planks.
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(i * 34, -4); ctx.lineTo(i * 30, 24); ctx.stroke();
  }
  // Broken thwart + loose oar.
  ctx.fillStyle = '#3a2817';
  ctx.fillRect(-50, -8, 40, 6);
  ctx.save();
  ctx.translate(60, 10);
  ctx.rotate(0.5);
  ctx.fillStyle = '#5d4229';
  ctx.fillRect(-8, -40, 7, 80);
  ellipse(ctx, 0, -46, 9, 14); ctx.fill();
  ctx.restore();
  // Rope coil in the bow.
  ctx.strokeStyle = '#8a7a52';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc(-58, 4, 6 + i * 4, 0, Math.PI * 2); ctx.stroke();
  }
  // Water lapping at the hull.
  ctx.strokeStyle = 'rgba(190,210,240,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-90, 30);
  ctx.quadraticCurveTo(0, 36 + Math.sin(t * 1.6) * 2, 90, 30);
  ctx.stroke();
  ctx.restore();
}

function drawCliffPath(ctx, nowMs) {
  // Winding steps up the right-hand cliff to the lighthouse door.
  ctx.save();
  ctx.fillStyle = '#232830';
  ctx.beginPath();
  ctx.moveTo(1120, 720);
  ctx.lineTo(1120, 600);
  ctx.quadraticCurveTo(1180, 560, 1220, 520);
  ctx.quadraticCurveTo(1260, 480, 1280, 470);
  ctx.lineTo(1280, 720);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#31363e';
  const steps = [[1130, 640], [1160, 610], [1190, 582], [1218, 552], [1240, 524]];
  for (const [sx, sy] of steps) {
    ctx.fillRect(sx, sy, 46, 10);
    ctx.fillStyle = 'rgba(200,215,235,0.15)';
    ctx.fillRect(sx, sy, 46, 3);
    ctx.fillStyle = '#31363e';
  }
  // Grass tufts on the cliff edge.
  ctx.strokeStyle = '#3f5a2a';
  ctx.lineWidth = 2;
  for (const [gx, gy] of [[1140, 596], [1200, 548], [1252, 508], [1100, 668]]) {
    ctx.beginPath();
    ctx.moveTo(gx, gy); ctx.lineTo(gx - 5, gy - 14);
    ctx.moveTo(gx, gy); ctx.lineTo(gx, gy - 16);
    ctx.moveTo(gx, gy); ctx.lineTo(gx + 5, gy - 13);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Vignette + main entry point
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Ambient life — small moving details that keep each scene breathing
// ---------------------------------------------------------------------------

function drawLightningBolt(ctx, nowMs) {
  const flash = lightningFlash(nowMs);
  if (flash < 0.55) return;
  // A jagged bolt, placed deterministically so it reads as one strike.
  const x0 = 820 + hash1(Math.floor(nowMs / 17000)) * 260;
  ctx.save();
  ctx.globalAlpha = flash * 0.9;
  ctx.strokeStyle = '#dfe8ff';
  ctx.lineWidth = 2.5;
  ctx.shadowColor = '#bcd0ff';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  let bx = x0;
  let by = 0;
  ctx.moveTo(bx, by);
  for (let i = 0; i < 7; i++) {
    bx += (hash1(i * 7.7 + Math.floor(nowMs / 17000)) - 0.5) * 70;
    by += 34 + hash1(i * 3.3) * 20;
    ctx.lineTo(bx, by);
  }
  ctx.stroke();
  ctx.restore();
}

function drawAmbientLife(ctx, world, nowMs) {
  const t = nowMs / 1000;
  if (world.scene === 'cottage') {
    // Embers drifting up from the fireplace, dust motes in the firelight.
    ctx.save();
    for (let i = 0; i < 10; i++) {
      const seed = i * 6.3;
      const ph = (t * 0.22 + hash1(seed)) % 1;
      const ex = 150 + hash1(seed + 1) * 160 + Math.sin(t * 1.5 + seed) * 12;
      const ey = 420 - ph * 220;
      ctx.globalAlpha = (1 - ph) * 0.7;
      ctx.fillStyle = i % 2 ? '#ff9a3a' : '#ffca6a';
      ctx.beginPath(); ctx.arc(ex, ey, 1.6 + hash1(seed + 2) * 1.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,230,180,0.5)';
    for (let i = 0; i < 14; i++) {
      const seed = i * 9.9 + 50;
      const mx = 500 + hash1(seed) * 500;
      const my = 200 + ((t * 8 + hash1(seed + 1) * 260) % 260);
      ctx.globalAlpha = 0.12 + 0.25 * hash1(seed + 2);
      ctx.beginPath(); ctx.arc(mx, my, 1.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // Cat asleep on the rug, breathing slowly (a dark curled shape).
    ctx.save();
    ctx.translate(700, 616);
    ctx.fillStyle = '#1a1a1c';
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-26, -6, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a1c';
    ctx.beginPath();
    ctx.moveTo(-34, -14); ctx.lineTo(-30, -24); ctx.lineTo(-26, -15);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-24, -15); ctx.lineTo(-20, -25); ctx.lineTo(-16, -15);
    ctx.closePath(); ctx.fill();
    // Breathing: the flank rises and falls.
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.ellipse(6, -3 + Math.sin(t * 1.1) * 1.2, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tail tip flicking occasionally.
    const flick = Math.max(0, Math.sin(t * 0.9)) * 6;
    ctx.strokeStyle = '#1a1a1c';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(30, 2);
    ctx.quadraticCurveTo(44, 4 + flick, 48, -4 + flick);
    ctx.stroke();
    ctx.restore();
  } else if (world.scene === 'lampRoom') {
    // A moth circling the great lamp when it is lit; a spider's thread
    // in the corner when it is dark.
    if (world.flags && world.flags.lampLit) {
      const ma = t * 1.8;
      const mx = 640 + Math.cos(ma) * 150;
      const my = 300 + Math.sin(ma * 1.3) * 60;
      ctx.save();
      ctx.fillStyle = '#d9c9a0';
      ctx.beginPath(); ctx.ellipse(mx, my, 4, 2.5, ma, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(217,201,160,0.7)';
      const flap = Math.sin(t * 22) * 0.9;
      ctx.beginPath(); ctx.ellipse(mx - 3, my - 3, 4, 2.5, -0.6 + flap, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(mx + 3, my - 3, 4, 2.5, 0.6 - flap, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      ctx.strokeStyle = 'rgba(200,200,200,0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(60, 60);
      for (let i = 1; i <= 6; i++) ctx.lineTo(60 + i * 14, 60 + i * 10);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(60, 60);
      ctx.lineTo(150, 78);
      ctx.stroke();
      ctx.fillStyle = 'rgba(40,30,20,0.9)';
      ctx.beginPath(); ctx.arc(96, 84, 4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // Oil drip from the lamp feed pipe when un-oiled: a slow dark bead.
    if (world.flags && !world.flags.lampOiled) {
      const ph = (t * 0.25) % 1;
      ctx.save();
      ctx.globalAlpha = 0.8 * (1 - ph * 0.5);
      ctx.fillStyle = '#1a1206';
      ctx.beginPath();
      ctx.arc(510, 452 + ph * 60, 2.5 + ph * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (world.scene === 'shore') {
    // Lightning bolt over the sea + foam creeping up the beach.
    drawLightningBolt(ctx, nowMs);
    ctx.save();
    ctx.strokeStyle = 'rgba(210,225,245,0.4)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = 556 + i * 8 + Math.sin(t * 1.1 + i * 2) * 4;
      ctx.beginPath();
      ctx.moveTo(0, wy);
      for (let px = 0; px <= 1280; px += 40) {
        ctx.quadraticCurveTo(px + 20, wy - 3 + Math.sin(t * 1.4 + px * 0.03 + i) * 2, px + 40, wy);
      }
      ctx.stroke();
    }
    // Two gulls riding the wind, far off.
    ctx.strokeStyle = 'rgba(220,230,245,0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const gx = 480 + i * 120 + Math.sin(t * 0.3 + i * 2) * 50;
      const gy = 110 + i * 36 + Math.cos(t * 0.5 + i) * 10;
      const flap2 = Math.sin(t * 5 + i * 3) * 5;
      ctx.beginPath();
      ctx.moveTo(gx - 11, gy + flap2);
      ctx.quadraticCurveTo(gx, gy - 2, gx, gy);
      ctx.quadraticCurveTo(gx, gy - 2, gx + 11, gy + flap2);
      ctx.stroke();
    }
    // A piece of driftwood with a gull perched on it, mid-shore.
    ctx.fillStyle = '#3a2c1c';
    ctx.save();
    ctx.translate(980, 600);
    ctx.rotate(0.08);
    ctx.fillRect(-46, -5, 92, 10);
    ctx.restore();
    ctx.fillStyle = '#c9ccd4';
    ctx.beginPath(); ctx.ellipse(980, 588, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(988, 580, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d9a03a';
    poly(ctx, [[992, 580], [998, 582], [992, 584]]);
    ctx.fill();
    ctx.restore();
  }
}

function drawVignette(ctx) {
  const g = ctx.createRadialGradient(640, 360, 300, 640, 360, 760);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);
}

function drawSceneBackdrop(ctx, world, nowMs) {
  if (world.scene === 'cottage') drawCottage(ctx, world, nowMs);
  else if (world.scene === 'lampRoom') drawLampRoom(ctx, world, nowMs);
  else if (world.scene === 'shore') drawShore(ctx, world, nowMs);
  else drawCottage(ctx, world, nowMs);
}

export function renderWorld(ctx, world, nowMs) {
  if (!world) return;
  ctx.save();
  ctx.clearRect(0, 0, 1280, 720);
  // Backdrop for the current scene.
  drawSceneBackdrop(ctx, world, nowMs);
  // NPCs stand in the scene, behind the player.
  drawNPCs(ctx, world, nowMs);
  // The player, on top of the scene.
  if (world.player) {
    drawWren(ctx, world.player.x, world.player.y, !!world.walking, nowMs);
  }
  // Hotspot glints always visible (drawn last so they are never hidden
  // behind the player or NPCs).
  drawHotspotGlints(ctx, world, nowMs);
  // Small ambient life on top of the scene (embers, moth, gulls, foam).
  drawAmbientLife(ctx, world, nowMs);
  // Cinematic vignette to finish the painted look.
  drawVignette(ctx);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// DENSIFIER ADDITIONS — extra painted detail for the cottage, the lamp room,
// and the shore. All additive: new helper functions called from inside the
// existing scene painters, drawn as background or ambient layers. No existing
// drawing was moved, removed, or restyled, and nothing here draws over the
// hotspot-glint pass (the glints are drawn after the backdrops).
// ---------------------------------------------------------------------------

// --- Cottage: second wall chart (bay map with soundings + compass rose) ---
function drawCottageCharts(ctx, nowMs) {
  const t = nowMs / 1000;
  // Pinned chart of the bay, left of the beams, with soundings and a rose.
  ctx.save();
  ctx.fillStyle = '#2a1c0e';
  ctx.fillRect(296, 86, 118, 98);
  ctx.fillStyle = '#d9c9a0';
  ctx.fillRect(302, 92, 106, 86);
  // Coastline: headland top, bay curve, rocks at the mouth.
  ctx.strokeStyle = '#2e4a63';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(308, 100);
  ctx.quadraticCurveTo(330, 120, 326, 150);
  ctx.quadraticCurveTo(340, 168, 366, 160);
  ctx.quadraticCurveTo(392, 152, 402, 132);
  ctx.stroke();
  // Sounding numbers.
  ctx.fillStyle = '#2e4a63';
  ctx.font = '9px monospace';
  ctx.fillText('12', 330, 140);
  ctx.fillText('9', 352, 128);
  ctx.fillText('4', 376, 148);
  ctx.fillText('21', 340, 164);
  // Compass rose.
  ctx.strokeStyle = '#7a2e2e';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(392, 100); ctx.lineTo(392, 116);
  ctx.moveTo(384, 108); ctx.lineTo(400, 108);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(392, 108, 3, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#7a2e2e';
  ctx.font = '8px monospace';
  ctx.fillText('N', 389, 98);
  // The gap marked with a small star, in the same ink as the lighthouse.
  ctx.fillStyle = '#7a2e2e';
  ctx.beginPath();
  ctx.moveTo(360, 140); ctx.lineTo(362, 145); ctx.lineTo(367, 145);
  ctx.lineTo(363, 148); ctx.lineTo(364, 153); ctx.lineTo(360, 150);
  ctx.lineTo(356, 153); ctx.lineTo(357, 148); ctx.lineTo(353, 145);
  ctx.lineTo(358, 145); ctx.closePath(); ctx.fill();
  // Pin + curled corner.
  ctx.fillStyle = '#8a6d2f';
  ctx.beginPath(); ctx.arc(306, 96, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  poly(ctx, [[402, 178], [408, 178], [408, 172]]);
  ctx.fill();
  // Tide table pinned beside the chart, in Bram's hand.
  ctx.fillStyle = '#e8ddc0';
  ctx.fillRect(296, 196, 118, 64);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(296, 196, 118, 64);
  ctx.fillStyle = '#2a1c0e';
  ctx.font = '9px monospace';
  ctx.fillText('TIDES — HIGH WATER', 302, 210);
  ctx.fillText('1st  midnight', 302, 224);
  ctx.fillText('2nd  1 past', 302, 236);
  ctx.fillText('3rd  2 past', 302, 248);
  ctx.fillStyle = '#7a2e2e';
  ctx.fillText('tide comes fast', 302, 258);
  ctx.restore();
}

// --- Cottage: second shelf with jars, tins, and bottles ---
function drawSecondShelfJars(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // Shelf board above the window, with jars and tins.
  ctx.fillStyle = '#33241a';
  ctx.fillRect(936, 56, 220, 12);
  ctx.fillStyle = '#241608';
  ctx.fillRect(936, 66, 220, 3);
  // Jars: pickled onions, honey, nails, buttons.
  const jars = [
    ['#6b7a2f', 946, 26, 'onions'],
    ['#c9a227', 984, 30, 'honey'],
    ['#5a5a56', 1022, 24, 'nails'],
    ['#7a2e2e', 1060, 28, 'buttons'],
  ];
  for (const [col, jx, jh, label] of jars) {
    ctx.fillStyle = col;
    ctx.fillRect(jx, 68 - jh, 30, jh);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(jx + 4, 72 - jh, 5, jh - 6);
    ctx.fillStyle = '#e8ddc0';
    ctx.fillRect(jx + 2, 68 - jh + 8, 26, 10);
    ctx.fillStyle = '#2a1c0e';
    ctx.font = '7px monospace';
    ctx.fillText(label, jx + 3, 68 - jh + 16);
    // Lid.
    ctx.fillStyle = '#8a6d2f';
    ctx.fillRect(jx - 1, 64 - jh, 32, 5);
  }
  // A small brass oil funnel leaning at the end.
  ctx.fillStyle = '#8a6d2f';
  poly(ctx, [[1108, 68], [1124, 68], [1116, 44], [1112, 44]]);
  ctx.fill();
  ctx.fillRect(1112, 36, 6, 10);
  // Cobweb in the corner of the shelf (the cottage is old, and Bram does
  // not dust the high shelf).
  ctx.strokeStyle = 'rgba(220,220,220,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(1156, 56);
  for (let i = 1; i <= 4; i++) ctx.lineTo(1156 - i * 6, 56 + i * 5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1156, 56);
  ctx.lineTo(1132, 76);
  ctx.stroke();
  ctx.restore();
}

// --- Cottage: rope coils on the floor by the fireplace ---
function drawRopeCoils(ctx, nowMs) {
  ctx.save();
  // Two rope coils, one flat, one standing against the wall.
  ctx.strokeStyle = '#8a7a52';
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc(392, 540, 12 + i * 7, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc(392, 540, 12 + i * 7, 0.4, 2.4); ctx.stroke();
  }
  // Standing coil hung on a peg, with a loose end.
  ctx.strokeStyle = '#8a7a52';
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc(420, 300, 10 + i * 6, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(420, 322);
  ctx.quadraticCurveTo(428, 350, 420, 380);
  ctx.stroke();
  // Peg.
  ctx.fillStyle = '#33241a';
  ctx.fillRect(416, 292, 8, 8);
  // A frayed end and a knot.
  ctx.fillStyle = '#6b5a2e';
  ctx.beginPath(); ctx.arc(420, 382, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Cottage: extra hanging herbs, garlic, and dried fish by the door ---
function drawHerbBundlesExtra(ctx, nowMs) {
  const t = nowMs / 1000;
  const sway = Math.sin(t * 1.1) * 2;
  ctx.save();
  // Garlic string above the window, clear of the glass.
  ctx.strokeStyle = '#6b5a2e';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(856, 58); ctx.lineTo(856, 108); ctx.stroke();
  ctx.fillStyle = '#e8e2d4';
  for (let i = 0; i < 4; i++) {
    ellipse(ctx, 856 + sway * 0.4, 112 + i * 10, 6, 8); ctx.fill();
  }
  // Dried fish hanging by the door, swaying gently.
  ctx.strokeStyle = '#6b5a2e';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(1120, 60); ctx.lineTo(1120 + sway, 100); ctx.stroke();
  ctx.fillStyle = '#8a7a52';
  ctx.save();
  ctx.translate(1120 + sway, 112);
  ctx.rotate(0.1);
  ellipse(ctx, 0, 0, 5, 18); ctx.fill();
  poly(ctx, [[-5, 14], [0, 24], [5, 14]]);
  ctx.fill();
  ctx.fillStyle = '#0b1520';
  ctx.beginPath(); ctx.arc(2, -12, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Herb bundles: sage, thyme, and rosemary, tied with twine.
  const herbs = [[1028, '#4d6b2f'], [1046, '#6b7a2f'], [1064, '#3f5a2a']];
  for (const [hx, col] of herbs) {
    ctx.strokeStyle = '#6b5a2e';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(hx, 58); ctx.lineTo(hx, 92); ctx.stroke();
    ctx.fillStyle = col;
    ellipse(ctx, hx + sway * 0.3, 100, 7, 14); ctx.fill();
    ellipse(ctx, hx + sway * 0.3 - 4, 108, 5, 10); ctx.fill();
    ellipse(ctx, hx + sway * 0.3 + 4, 108, 5, 10); ctx.fill();
    ctx.strokeStyle = '#c9a227';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(hx - 6, 94); ctx.lineTo(hx + 6, 94); ctx.stroke();
  }
  ctx.restore();
}

// --- Cottage: row of oil cans and a funnel by the door ---
function drawOilCansRow(ctx, nowMs) {
  ctx.save();
  // Three oil cans of different sizes on the floor, plus a funnel.
  const cans = [[950, 30, 44], [992, 24, 36], [1024, 18, 28]];
  for (const [cx, cw, ch] of cans) {
    ctx.fillStyle = '#8a6d2f';
    ellipse(ctx, cx, 640, cw * 0.5, ch * 0.55); ctx.fill();
    ctx.fillRect(cx - cw * 0.32, 640 - ch, cw * 0.64, ch * 0.7);
    ctx.fillStyle = '#6b5220';
    ctx.fillRect(cx - cw * 0.32, 640 - ch, cw * 0.64, 5);
    // Spout.
    ctx.strokeStyle = '#6b5220';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx + cw * 0.3, 640 - ch + 8);
    ctx.lineTo(cx + cw * 0.55, 640 - ch - 8);
    ctx.stroke();
    // Handle.
    ctx.strokeStyle = '#5a4a2a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx - cw * 0.2, 640 - ch - 2, 8, Math.PI, 0); ctx.stroke();
    // Highlight.
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(cx - cw * 0.22, 640 - ch + 6, 5, ch * 0.5);
  }
  // Funnel leaning on the biggest can.
  ctx.fillStyle = '#b08d2e';
  poly(ctx, [[986, 640], [1002, 640], [994, 612]]);
  ctx.fill();
  ctx.fillRect(992, 600, 5, 12);
  // A dark oil drip on the floorboards.
  ctx.fillStyle = 'rgba(20,12,4,0.8)';
  ellipse(ctx, 1010, 668, 14, 4); ctx.fill();
  ctx.restore();
}

// --- Cottage: Bram's chair — footstool, draped shawl, cushion ---
function drawBramChair(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // Footstool in front of Bram's chair, worn leather top.
  ctx.fillStyle = '#33241a';
  ctx.fillRect(368, 500, 74, 12);
  ctx.fillStyle = '#5d4229';
  ctx.fillRect(372, 484, 66, 16);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(378, 486, 20, 4);
  ctx.fillStyle = '#2e2012';
  ctx.fillRect(374, 512, 8, 26);
  ctx.fillRect(428, 512, 8, 26);
  // A cushion, squashed flat by forty years of sitting.
  ctx.fillStyle = '#7a2e2e';
  ctx.beginPath();
  ctx.moveTo(378, 484);
  ctx.quadraticCurveTo(405, 474, 432, 484);
  ctx.quadraticCurveTo(405, 492, 378, 484);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,210,160,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(382, 482); ctx.quadraticCurveTo(405, 478, 428, 482); ctx.stroke();
  // Draped shawl over the chair arm, peeking from behind Bram.
  ctx.fillStyle = '#5a4632';
  ctx.beginPath();
  ctx.moveTo(336, 420);
  ctx.quadraticCurveTo(352, 416, 360, 428);
  ctx.quadraticCurveTo(366, 452, 358, 478);
  ctx.quadraticCurveTo(350, 486, 342, 478);
  ctx.quadraticCurveTo(338, 452, 336, 420);
  ctx.fill();
  ctx.strokeStyle = 'rgba(214,178,110,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(340, 436); ctx.quadraticCurveTo(350, 440, 358, 436); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(342, 456); ctx.quadraticCurveTo(350, 460, 356, 456); ctx.stroke();
  // A pair of worn slippers under the chair.
  ctx.fillStyle = '#3a2c1c';
  ellipse(ctx, 292, 540, 12, 5); ctx.fill();
  ellipse(ctx, 316, 542, 12, 5); ctx.fill();
  ctx.restore();
}

// --- Cottage: coat, hat, and scarf on hooks by the wall ---
function drawWallNails(ctx, nowMs) {
  const t = nowMs / 1000;
  const sway = Math.sin(t * 0.9) * 1.5;
  ctx.save();
  // Two iron hooks on the wall between the beams.
  ctx.fillStyle = '#1a1a1a';
  for (const hx of [196, 262]) {
    ctx.fillRect(hx, 66, 5, 14);
    ctx.beginPath(); ctx.arc(hx + 2, 82, 4, 0, Math.PI * 2); ctx.fill();
  }
  // Wren's cloak hanging on the first hook, swaying.
  ctx.fillStyle = '#1d3247';
  ctx.save();
  ctx.translate(198 + sway, 82);
  ctx.rotate(sway * 0.01);
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.quadraticCurveTo(-22, 60, -18, 108);
  ctx.quadraticCurveTo(0, 114, 18, 108);
  ctx.quadraticCurveTo(22, 60, 16, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,20,32,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-6, 20); ctx.quadraticCurveTo(-8, 60, -6, 100); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, 20); ctx.quadraticCurveTo(8, 60, 6, 100); ctx.stroke();
  ctx.restore();
  // Bram's flat cap on the second hook + a scarf.
  ctx.fillStyle = '#2e2118';
  ellipse(ctx, 264, 88, 14, 6); ctx.fill();
  ctx.fillRect(252, 82, 24, 6);
  ctx.fillStyle = '#7a2e2e';
  ctx.beginPath();
  ctx.moveTo(264, 94);
  ctx.quadraticCurveTo(272, 130, 266, 168);
  ctx.quadraticCurveTo(262, 174, 258, 168);
  ctx.quadraticCurveTo(254, 132, 258, 96);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,210,160,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(258, 116); ctx.lineTo(266, 116); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(257, 140); ctx.lineTo(265, 140); ctx.stroke();
  // A nail with a coiled spare wick hanging from it.
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(320, 70, 4, 10);
  ctx.strokeStyle = '#d9c9a0';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(322, 92, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(322, 92, 5, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// --- Cottage: stack of books and spectacles on the side table ---
function drawBooksStack(ctx, nowMs) {
  ctx.save();
  // Stack of three books on the side table, beside the mugs.
  const books = [
    [770, 306, 64, 12, '#2e4a5a'],
    [774, 294, 56, 12, '#7a2e2e'],
    [778, 282, 48, 12, '#5d6b3a'],
  ];
  for (const [bx, by, bw, bh, col] of books) {
    ctx.fillStyle = col;
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = 'rgba(240,230,200,0.85)';
    ctx.fillRect(bx + bw - 6, by + 2, 4, bh - 4);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(bx, by + bh - 2, bw, 2);
  }
  // Brass spectacles resting on top, lenses catching the firelight.
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(790, 278, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(806, 278, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(797, 278); ctx.lineTo(799, 278); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(783, 276); ctx.lineTo(776, 272); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(813, 276); ctx.lineTo(820, 272); ctx.stroke();
  ctx.fillStyle = 'rgba(255,230,170,0.35)';
  ctx.beginPath(); ctx.arc(790, 278, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(806, 278, 6, 0, Math.PI * 2); ctx.fill();
  // A pencil tucked in the top book.
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(816, 284, 3, 18);
  ctx.fillStyle = '#2a1c0e';
  ctx.beginPath(); ctx.moveTo(816, 302); ctx.lineTo(819, 302); ctx.lineTo(817.5, 306); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// --- Cottage: small framed mini-portraits on the mantel ---
function drawMantelPortraits(ctx, nowMs) {
  ctx.save();
  // Two small framed portraits leaning on the mantel, between the clock
  // and the photo that are already there.
  const frames = [
    [200, 158, 26, 34, '#2e4a5a'],
    [244, 164, 20, 28, '#5d6b3a'],
  ];
  for (const [fx, fy, fw, fh, col] of frames) {
    ctx.fillStyle = '#2a1c0e';
    ctx.fillRect(fx - 3, fy - 3, fw + 6, fh + 6);
    ctx.fillStyle = '#d9c9a0';
    ctx.fillRect(fx, fy, fw, fh);
    // Tiny painted head + shoulders.
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(fx + fw / 2, fy + fh * 0.38, fw * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(fx + fw * 0.2, fy + fh);
    ctx.quadraticCurveTo(fx + fw / 2, fy + fh * 0.55, fx + fw * 0.8, fy + fh);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(fx + 2, fy + 2, 3, fh - 4);
  }
  // A shell and a smooth pebble on the mantel, keepsakes from the shore.
  ctx.fillStyle = '#d9c9a0';
  ctx.beginPath(); ctx.arc(160, 190, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b09a70';
  ctx.beginPath(); ctx.arc(160, 190, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a5a56';
  ellipse(ctx, 176, 192, 8, 5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ellipse(ctx, 174, 190, 4, 2); ctx.fill();
  ctx.restore();
}

// --- Cottage: fireplace tools — poker, tongs, bellows, coal scuttle ---
function drawFireplaceTools(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // Poker and tongs leaning against the fireplace surround.
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(372, 340); ctx.lineTo(372, 470); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(372, 340); ctx.lineTo(380, 332); ctx.stroke();
  ctx.fillStyle = '#c9a227';
  ctx.beginPath(); ctx.arc(372, 336, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(384, 350); ctx.lineTo(384, 470); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(384, 350); ctx.lineTo(378, 358); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(384, 350); ctx.lineTo(390, 358); ctx.stroke();
  // Bellows on the floor by the side table, leather and wood.
  ctx.fillStyle = '#5d4229';
  poly(ctx, [[502, 500], [546, 486], [546, 514], [502, 500]]);
  ctx.fill();
  ctx.fillStyle = '#7a2e2e';
  poly(ctx, [[502, 500], [524, 492], [524, 508], [502, 500]]);
  ctx.fill();
  ctx.fillStyle = '#2e2012';
  ctx.fillRect(546, 492, 14, 8);
  ctx.fillStyle = '#c9a227';
  ctx.beginPath(); ctx.arc(510, 500, 3, 0, Math.PI * 2); ctx.fill();
  // Coal scuttle with lumps of coal.
  ctx.fillStyle = '#1c1c22';
  ctx.beginPath();
  ctx.moveTo(562, 520);
  ctx.lineTo(602, 520);
  ctx.lineTo(596, 556);
  ctx.lineTo(568, 556);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0a0a0a';
  for (const [kx, ky, kr] of [[572, 516, 6], [584, 512, 7], [596, 517, 5]]) {
    ctx.beginPath(); ctx.arc(kx, ky, kr, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath(); ctx.arc(582, 510, 2, 0, Math.PI * 2); ctx.fill();
  // Scuttle handle.
  ctx.strokeStyle = '#1c1c22';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(582, 520, 12, Math.PI, 0); ctx.stroke();
  ctx.restore();
}

// --- Cottage: cat bed, yarn ball, and food bowl by the fire ---
function drawCatDetails(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // Woven cat bed near the hearth, empty while the cat sleeps on the rug.
  ctx.fillStyle = '#6b5a2e';
  ellipse(ctx, 470, 560, 44, 14); ctx.fill();
  ctx.fillStyle = '#8a7a52';
  ellipse(ctx, 470, 556, 38, 11); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.ellipse(470, 558, 30 - i * 8, 8 - i * 2, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // A small cushion inside the bed.
  ctx.fillStyle = '#7a2e2e';
  ellipse(ctx, 470, 554, 22, 6); ctx.fill();
  // Yarn ball, half-unravelled, with a trailing thread.
  ctx.fillStyle = '#a34d2d';
  ctx.beginPath(); ctx.arc(530, 580, 11, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(530, 580, 11, 0.6, 2.4); ctx.stroke();
  ctx.beginPath(); ctx.arc(530, 580, 7, 2.8, 4.6); ctx.stroke();
  ctx.strokeStyle = '#a34d2d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(540, 586);
  ctx.quadraticCurveTo(570, 596, 600, 588);
  ctx.quadraticCurveTo(620, 584, 632, 592);
  ctx.stroke();
  // Food bowl, with a fish bone beside it.
  ctx.fillStyle = '#2e4a5a';
  ctx.beginPath();
  ctx.moveTo(556, 620);
  ctx.lineTo(588, 620);
  ctx.lineTo(582, 636);
  ctx.lineTo(562, 636);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d9c9a0';
  ellipse(ctx, 572, 620, 14, 3); ctx.fill();
  ctx.strokeStyle = '#e8e2d4';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(606, 628); ctx.lineTo(626, 628); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(610, 624); ctx.lineTo(614, 628); ctx.lineTo(610, 632); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(622, 624); ctx.lineTo(618, 628); ctx.lineTo(622, 632); ctx.stroke();
  ctx.restore();
}

// --- Cottage: slow rain drips running down the window panes ---
function drawWindowRainDrops(ctx, nowMs) {
  const t = nowMs / 1000;
  const x = 880, y = 120, w = 220, h = 260;
  ctx.save();
  // Long drips that run down the glass, merging as they go.
  ctx.strokeStyle = 'rgba(200,220,245,0.6)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) {
    const seed = i * 11.7;
    const dx = x + 12 + hash1(seed) * (w - 24);
    const speed = 26 + hash1(seed + 1) * 30;
    const drop = (t * speed + hash1(seed + 2) * h) % h;
    const len = 18 + hash1(seed + 3) * 26;
    ctx.beginPath();
    ctx.moveTo(dx, y + drop);
    ctx.lineTo(dx - 1.5, y + drop + len);
    ctx.stroke();
    // Bead at the head of the drip.
    ctx.fillStyle = 'rgba(210,230,250,0.75)';
    ctx.beginPath(); ctx.arc(dx, y + drop, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  // Condensation fogging the lower corners of the panes.
  ctx.fillStyle = 'rgba(200,215,240,0.10)';
  ctx.beginPath(); ctx.ellipse(x + 22, y + h - 18, 40, 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + w - 22, y + h - 14, 36, 18, 0, 0, Math.PI * 2); ctx.fill();
  // One drip that has run all the way to the sill.
  const ph = (t * 0.12) % 1;
  ctx.fillStyle = 'rgba(210,230,250,0.8)';
  ctx.beginPath(); ctx.arc(x + w * 0.62, y + h * ph, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Cottage: cold moonlight shaft through the window ---
function drawCottageMoonlight(ctx, nowMs) {
  const t = nowMs / 1000;
  const flick = 0.9 + 0.1 * Math.sin(t * 0.7);
  ctx.save();
  // A pale shaft from the window down to the floorboards.
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(990, 120, 1080, 560);
  g.addColorStop(0, 'rgba(150,180,230,0.16)');
  g.addColorStop(1, 'rgba(150,180,230,0)');
  ctx.globalAlpha = flick * 0.9;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(900, 130);
  ctx.lineTo(1080, 130);
  ctx.lineTo(1150, 560);
  ctx.lineTo(1010, 560);
  ctx.closePath();
  ctx.fill();
  // Moonlit pool on the floor where the shaft lands.
  lightPool(ctx, 1080, 580, 120, 34, 'rgba(150,180,230,0.5)', 0.12 * flick);
  // The mullion cross, thrown as a shadow across the floor.
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = 'rgba(10,16,30,0.55)';
  ctx.fillRect(1076, 400, 6, 160);
  ctx.fillRect(1000, 470, 160, 5);
  ctx.restore();
}

// --- Cottage: two hanging lanterns with warm glow ---
function drawHangingLanterns(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  const lanterns = [
    [520, 46, 0.9],
    [1000, 34, 0.75],
  ];
  for (const [lx, ly, scale] of lanterns) {
    const sway = Math.sin(t * 0.8 + lx) * 3;
    // Chain from the beam.
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, 26);
    ctx.lineTo(lx + sway, ly);
    ctx.stroke();
    ctx.fillStyle = '#1a1a1a';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(lx + sway * (i / 3), 30 + i * 6, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    const gx = lx + sway;
    const gy = ly + 18 * scale;
    // Brass frame + warm glass.
    ctx.fillStyle = '#8a6d2f';
    ctx.fillRect(gx - 11 * scale, gy - 12 * scale, 22 * scale, 4);
    ctx.fillRect(gx - 11 * scale, gy + 10 * scale, 22 * scale, 4);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(gx - 8 * scale, gy - 8 * scale, 16 * scale, 18 * scale);
    ctx.strokeStyle = '#6b5220';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(gx - 11 * scale, gy - 12 * scale, 22 * scale, 26 * scale);
    // Flame flicker inside.
    const fl = 0.8 + 0.2 * Math.sin(t * 9 + lx);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.ellipse(gx, gy + 1, 3 * scale * fl, 5 * scale, 0, 0, Math.PI * 2); ctx.fill();
    // Glow spilling around the lantern.
    glow(ctx, gx, gy, 60 * scale, 'rgba(255,205,120,0.9)', 0.35);
    lightPool(ctx, gx, gy + 320, 90 * scale, 30, 'rgba(255,196,110,0.5)', 0.10);
  }
  ctx.restore();
}

// --- Cottage: warm glow spill from the hanging lanterns ---
function drawLampGlowSpill(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // Broad warm wash across the middle of the room from the lanterns.
  const g = ctx.createRadialGradient(760, 420, 40, 760, 420, 420);
  g.addColorStop(0, 'rgba(255,200,110,0.10)');
  g.addColorStop(0.6, 'rgba(255,190,100,0.05)');
  g.addColorStop(1, 'rgba(255,190,100,0)');
  ctx.fillStyle = g;
  ctx.fillRect(340, 0, 840, 720);
  // Bright pools under each hanging lantern.
  const sway1 = Math.sin(t * 0.8 + 520) * 3;
  const sway2 = Math.sin(t * 0.8 + 1000) * 3;
  lightPool(ctx, 520 + sway1, 660, 110, 26, 'rgba(255,200,110,0.55)', 0.14);
  lightPool(ctx, 1000 + sway2, 660, 90, 22, 'rgba(255,200,110,0.55)', 0.12);
  // A faint warm edge on the rug where the light catches it.
  ctx.globalAlpha = 0.10 + 0.03 * Math.sin(t * 2.2);
  ctx.fillStyle = '#ffca6a';
  ctx.beginPath(); ctx.ellipse(640, 600, 200, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Lamp room: brass rivets on the pedestal, frame, and cabinet ---
function drawBrassRivets(ctx, nowMs) {
  ctx.save();
  // Rivet rows on the lens pedestal.
  ctx.fillStyle = '#c9a227';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath(); ctx.arc(560 + i * 26, 432, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(559 + i * 26, 431, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9a227';
  }
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.arc(576 + i * 38, 548, 3, 0, Math.PI * 2); ctx.fill();
  }
  // Rivets around the brass frame ring.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rx = 640 + Math.cos(a) * 108;
    const ry = 330 + Math.sin(a) * 108;
    ctx.fillStyle = '#8a6d2f';
    ctx.beginPath(); ctx.arc(rx, ry, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.arc(rx - 1, ry - 1, 1.4, 0, Math.PI * 2); ctx.fill();
  }
  // Rivets on the clockwork cabinet corners.
  ctx.fillStyle = '#b08d2e';
  for (const [cx, cy] of [[948, 418], [1072, 418], [948, 582], [1072, 582]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
  }
  // Rivets along the oil feed pipe brackets.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#8a6d2f';
    ctx.beginPath(); ctx.arc(566 - i * 18, 462 + i * 26, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// --- Lamp room: pressure gauges with needles and glass ---
function drawGauges(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  const gauges = [
    [820, 150, 'OIL'],
    [900, 150, 'WIND'],
  ];
  for (const [gx, gy, label] of gauges) {
    // Brass case.
    ctx.fillStyle = '#8a6d2f';
    ctx.beginPath(); ctx.arc(gx, gy, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5ecd0';
    ctx.beginPath(); ctx.arc(gx, gy, 21, 0, Math.PI * 2); ctx.fill();
    // Tick marks.
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * 16, gy + Math.sin(a) * 16);
      ctx.lineTo(gx + Math.cos(a) * 19, gy + Math.sin(a) * 19);
      ctx.stroke();
    }
    // Red zone.
    ctx.strokeStyle = '#c74a3a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(gx, gy, 17, Math.PI * 1.65, Math.PI * 1.95); ctx.stroke();
    // Needle: oil gauge trembles with the lamp, wind gauge with the storm.
    const wob = label === 'OIL'
      ? Math.sin(t * 2.3) * 0.06 + 0.5
      : Math.sin(t * 1.4) * 0.35 + 0.4;
    const na = Math.PI * 0.75 + wob * Math.PI * 1.5;
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(na) * 15, gy + Math.sin(na) * 15);
    ctx.stroke();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.arc(gx, gy, 3, 0, Math.PI * 2); ctx.fill();
    // Label plate + glass glint.
    ctx.fillStyle = '#2a1c0e';
    ctx.font = '8px monospace';
    ctx.fillText(label, gx - 10, gy + 36);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(gx, gy, 19, Math.PI * 1.15, Math.PI * 1.45); ctx.stroke();
    // Pipe from gauge down to the lamp.
    ctx.strokeStyle = '#8a6d2f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gx, gy + 26);
    ctx.lineTo(gx, gy + 44);
    ctx.quadraticCurveTo(gx, gy + 60, gx - 30, gy + 66);
    ctx.stroke();
  }
  ctx.restore();
}

// --- Lamp room: oil stains, a rag, and a drip trail on the floor ---
function drawOilStains(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // Old oil stains on the floorboards, dark and glossy.
  const stains = [
    [400, 650, 46, 12, 0.5],
    [900, 680, 60, 14, 0.45],
    [740, 700, 34, 9, 0.4],
    [300, 690, 26, 8, 0.35],
  ];
  for (const [sx, sy, sw, sh, alpha] of stains) {
    ctx.fillStyle = `rgba(18,12,4,${alpha})`;
    ellipse(ctx, sx, sy, sw, sh); ctx.fill();
    ctx.fillStyle = `rgba(60,45,20,${alpha * 0.5})`;
    ellipse(ctx, sx - sw * 0.2, sy - sh * 0.3, sw * 0.5, sh * 0.5); ctx.fill();
  }
  // A fresh drip trail from the lamp feed pipe toward the drain.
  ctx.fillStyle = 'rgba(18,12,4,0.65)';
  for (let i = 0; i < 6; i++) {
    const dx = 510 + i * 8;
    const dy = 560 + i * 14 + Math.sin(i * 1.7) * 4;
    ctx.beginPath(); ctx.arc(dx, dy, 3.5 - i * 0.3, 0, Math.PI * 2); ctx.fill();
  }
  // The rag: oil-dark, crumpled, beside the pedestal.
  ctx.fillStyle = '#3a2c1c';
  ctx.beginPath();
  ctx.moveTo(760, 640);
  ctx.quadraticCurveTo(790, 630, 812, 642);
  ctx.quadraticCurveTo(820, 656, 800, 662);
  ctx.quadraticCurveTo(772, 664, 760, 652);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(772, 644); ctx.quadraticCurveTo(790, 650, 806, 646); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(776, 654); ctx.quadraticCurveTo(792, 658, 804, 654); ctx.stroke();
  // A footprint in the oil, heading for the stairs.
  ctx.fillStyle = 'rgba(18,12,4,0.5)';
  ellipse(ctx, 340, 660, 10, 5); ctx.fill();
  ellipse(ctx, 320, 676, 9, 4.5); ctx.fill();
  ctx.restore();
}

// --- Lamp room: the cracked great lens shard on the floor ---
function drawLensShard(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // The shard: a curved piece of the old great lens, on the floor by the
  // pedestal, with its sailcloth half under it.
  ctx.translate(850, 622);
  ctx.rotate(-0.18);
  // Sailcloth.
  ctx.fillStyle = '#b8ab8a';
  poly(ctx, [[-52, 6], [52, -4], [58, 14], [-48, 20]]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-48, 8); ctx.lineTo(48, 0); ctx.stroke();
  // Glass shard: curved, with a hairline crack still in it.
  const glass = ctx.createLinearGradient(-40, -26, 40, 10);
  glass.addColorStop(0, 'rgba(200,230,255,0.75)');
  glass.addColorStop(0.5, 'rgba(140,190,235,0.55)');
  glass.addColorStop(1, 'rgba(80,130,190,0.6)');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-42, -8);
  ctx.quadraticCurveTo(-10, -34, 44, -18);
  ctx.quadraticCurveTo(52, 2, 30, 10);
  ctx.quadraticCurveTo(-12, 16, -42, -8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // The hairline crack, running across the shard.
  ctx.strokeStyle = 'rgba(40,50,70,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-30, -14);
  ctx.lineTo(-8, -6);
  ctx.lineTo(6, -12);
  ctx.lineTo(28, -4);
  ctx.stroke();
  // Slow glint sweeping across the shard.
  const ga = 0.25 + 0.2 * Math.sin(t * 0.8 + 2);
  ctx.save();
  ctx.globalAlpha = ga;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-30, 4);
  ctx.lineTo(20, -20);
  ctx.stroke();
  ctx.restore();
  // A smaller chip beside it.
  ctx.fillStyle = 'rgba(160,200,240,0.6)';
  poly(ctx, [[-58, -2], [-46, -12], [-40, -2]]);
  ctx.fill();
  ctx.restore();
}

// --- Lamp room: logbook on the storm-window sill ---
function drawLogbookOnSill(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // The logbook, open on the sill, with a pencil and spectacles.
  ctx.translate(1000, 420);
  ctx.rotate(0.03);
  // Cover + open pages.
  ctx.fillStyle = '#3a2c1c';
  ctx.fillRect(-42, -8, 84, 16);
  ctx.fillStyle = '#e8ddc0';
  ctx.fillRect(-40, -7, 40, 14);
  ctx.fillRect(0, -7, 40, 14);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-40, -7, 40, 14);
  ctx.strokeRect(0, -7, 40, 14);
  // Handwriting lines.
  ctx.strokeStyle = 'rgba(40,30,18,0.7)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(-36, -2 + i * 4); ctx.lineTo(-6, -3 + i * 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4, -2 + i * 4); ctx.lineTo(36, -3 + i * 4); ctx.stroke();
  }
  // A word underlined twice, the way Bram underlines the important ones.
  ctx.strokeStyle = '#7a2e2e';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(6, 8); ctx.lineTo(30, 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, 10); ctx.lineTo(30, 10); ctx.stroke();
  // Pencil, and spectacles folded on the page.
  ctx.fillStyle = '#c9a227';
  ctx.save();
  ctx.translate(48, 4);
  ctx.rotate(0.5);
  ctx.fillRect(-14, -2, 26, 4);
  ctx.fillStyle = '#2a1c0e';
  ctx.beginPath(); ctx.moveTo(12, -2); ctx.lineTo(16, 0); ctx.lineTo(12, 2); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(-18, 10, 6, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(-4, 10, 6, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-12, 10); ctx.lineTo(-10, 10); ctx.stroke();
  ctx.restore();
}

// --- Lamp room: moths around the lamp when lit (a small swarm) ---
function drawMothSwarm(ctx, world, nowMs) {
  const flags = world.flags || {};
  if (!flags.lampLit) return;
  const t = nowMs / 1000;
  ctx.save();
  // Three moths on different orbits around the great lamp.
  const moths = [
    { r: 130, speed: 1.4, phase: 0, size: 1 },
    { r: 165, speed: -1.0, phase: 2.1, size: 0.8 },
    { r: 105, speed: 2.1, phase: 4.4, size: 0.7 },
  ];
  for (const m of moths) {
    const a = t * m.speed + m.phase;
    const mx = 640 + Math.cos(a) * m.r;
    const my = 300 + Math.sin(a * 1.3) * m.r * 0.45;
    const flap = Math.sin(t * 20 + m.phase * 5) * 0.9;
    // Body.
    ctx.fillStyle = '#d9c9a0';
    ctx.beginPath(); ctx.ellipse(mx, my, 4 * m.size, 2.5 * m.size, a, 0, Math.PI * 2); ctx.fill();
    // Wings.
    ctx.fillStyle = 'rgba(217,201,160,0.75)';
    ctx.beginPath(); ctx.ellipse(mx - 3 * m.size, my - 3 * m.size, 4 * m.size, 2.5 * m.size, -0.6 + flap, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(mx + 3 * m.size, my - 3 * m.size, 4 * m.size, 2.5 * m.size, 0.6 - flap, 0, Math.PI * 2); ctx.fill();
    // Moth shadow on the wall behind, faint and large.
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.beginPath(); ctx.ellipse(mx + 40, my + 60, 10 * m.size, 6 * m.size, a, 0, Math.PI * 2); ctx.fill();
  }
  // A fourth moth, resting on the brass frame ring.
  ctx.fillStyle = '#c9b896';
  ctx.beginPath(); ctx.ellipse(742, 252, 4, 2.5, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(201,184,150,0.7)';
  ctx.beginPath(); ctx.ellipse(738, 249, 4, 2.5, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(746, 249, 4, 2.5, 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Lamp room: brass feed pipes, valves, and joints ---
function drawBrassPipes(ctx, nowMs) {
  ctx.save();
  // Vertical feed pipe with three valve wheels, right of the charts.
  ctx.strokeStyle = '#8a6d2f';
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(930, 96); ctx.lineTo(930, 380); ctx.stroke();
  ctx.strokeStyle = '#6b5220';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(926, 96); ctx.lineTo(926, 380); ctx.stroke();
  // Pipe joints.
  ctx.fillStyle = '#c9a227';
  for (const py of [140, 230, 320]) {
    ctx.fillRect(920, py, 20, 8);
  }
  // Valve wheels.
  for (const [vy, open] of [[170, 0.6], [260, 1.9], [345, 3.1]]) {
    ctx.save();
    ctx.translate(930, vy);
    ctx.rotate(open);
    ctx.strokeStyle = '#c74a3a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, 12); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#8a6d2f';
    ctx.beginPath(); ctx.arc(930, vy, 4, 0, Math.PI * 2); ctx.fill();
  }
  // Horizontal pipe running to the lamp pedestal.
  ctx.strokeStyle = '#8a6d2f';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(930, 380);
  ctx.quadraticCurveTo(860, 420, 780, 430);
  ctx.stroke();
  // A pressure release puff, rare and brief.
  const ph = (nowMs / 1000) % 23;
  if (ph < 0.6) {
    ctx.save();
    ctx.globalAlpha = (1 - ph / 0.6) * 0.5;
    ctx.fillStyle = '#d9e2ee';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.arc(930 + i * 4, 96 - ph * 40 - i * 6, 3 + ph * 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

// --- Lamp room: crate of spare parts — gears, springs, wicks ---
function drawSparePartsCrate(ctx, nowMs) {
  ctx.save();
  // Wooden crate on the floor, left, with spare parts spilling out.
  ctx.fillStyle = '#4a3423';
  ctx.fillRect(300, 620, 110, 60);
  ctx.fillStyle = '#5d4229';
  ctx.fillRect(300, 620, 110, 10);
  ctx.fillStyle = '#33241a';
  ctx.fillRect(300, 620, 10, 60);
  ctx.fillRect(400, 620, 10, 60);
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(300, 650); ctx.lineTo(410, 650); ctx.stroke();
  // Spare gears poking out of the crate.
  ctx.fillStyle = '#c9a227';
  ctx.beginPath(); ctx.arc(330, 612, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b5220';
  ctx.beginPath(); ctx.arc(330, 612, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b08d2e';
  ctx.beginPath(); ctx.arc(368, 614, 9, 0, Math.PI * 2); ctx.fill();
  // A coil spring.
  ctx.strokeStyle = '#8a6d2f';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    ctx.arc(392, 608 + i * 4, 5, 0, Math.PI);
  }
  ctx.stroke();
  // Spare wicks, rolled, tied with twine.
  ctx.fillStyle = '#e8ddc0';
  for (const [wx, wy] of [[318, 640], [330, 644]]) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(0.3);
    ctx.fillRect(-12, -3, 24, 6);
    ctx.restore();
  }
  ctx.strokeStyle = '#6b5a2e';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(318, 637); ctx.lineTo(318, 647); ctx.stroke();
  // (No stencil text here: the crate sits in the dialogue box's band,
  // so a label would peek out from behind it in screenshots.)
  ctx.restore();
}

// --- Lamp room: lens cleaning kit on the workbench ---
function drawLensCleaningKit(ctx, nowMs) {
  ctx.save();
  // Cleaning bottles, cloths, and a brush, laid out on the bench.
  // Bottle of lens wash.
  ctx.fillStyle = '#3a4a6b';
  ctx.fillRect(440, 470, 20, 26);
  ctx.fillStyle = '#2e3a55';
  ctx.fillRect(446, 460, 8, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(443, 474, 4, 18);
  ctx.fillStyle = '#e8ddc0';
  ctx.fillRect(442, 480, 16, 10);
  ctx.fillStyle = '#2a1c0e';
  ctx.font = '6px monospace';
  ctx.fillText('WASH', 444, 487);
  // Small oil bottle.
  ctx.fillStyle = '#6b4a3a';
  ctx.fillRect(468, 478, 14, 18);
  ctx.fillStyle = '#8a6d2f';
  ctx.fillRect(471, 470, 8, 8);
  // Folded cloths.
  ctx.fillStyle = '#e8ddc0';
  poly(ctx, [[330, 496], [360, 492], [366, 500], [334, 504]]);
  ctx.fill();
  ctx.fillStyle = '#b8ab8a';
  poly(ctx, [[336, 500], [362, 497], [366, 503], [340, 506]]);
  ctx.fill();
  // Soft brush.
  ctx.fillStyle = '#5d4229';
  ctx.fillRect(386, 490, 26, 5);
  ctx.fillStyle = '#3a2c1c';
  ctx.fillRect(412, 488, 12, 9);
  ctx.strokeStyle = '#2a1c0e';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(424 + i * 0, 497); ctx.lineTo(424, 500); ctx.stroke();
  }
  // A smear of polish on the bench.
  ctx.fillStyle = 'rgba(200,210,220,0.35)';
  ellipse(ctx, 400, 498, 12, 3); ctx.fill();
  ctx.restore();
}

// --- Lamp room: chalk maintenance marks and tally on the wall ---
function drawChalkMarks(ctx, nowMs) {
  ctx.save();
  // Chalk marks on the wall above the stairs: winding tallies, oil
  // checks, and a reminder in Bram's hand.
  ctx.strokeStyle = 'rgba(240,240,230,0.6)';
  ctx.fillStyle = 'rgba(240,240,230,0.75)';
  ctx.lineWidth = 2;
  // Tally: five-bar gates for windings.
  for (let g = 0; g < 3; g++) {
    const gx = 70 + g * 40;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(gx + i * 7, 96); ctx.lineTo(gx + i * 7, 116); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(gx - 2, 112); ctx.lineTo(gx + 24, 100); ctx.stroke();
  }
  ctx.font = '10px monospace';
  ctx.fillText('WINDINGS', 66, 88);
  // Oil check marks.
  ctx.fillText('OIL', 66, 140);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(100 + i * 16, 132); ctx.lineTo(106 + i * 16, 140); ctx.lineTo(116 + i * 16, 126); ctx.stroke();
  }
  // Reminder, in chalk, in Bram's hand.
  ctx.font = '11px monospace';
  ctx.fillText('OIL — LENS — POLISH — MATCH', 66, 168);
  ctx.strokeStyle = 'rgba(240,240,230,0.5)';
  ctx.beginPath(); ctx.moveTo(66, 174); ctx.lineTo(210, 174); ctx.stroke();
  // A small chalk gull, drawn by a bored keeper on a calm night.
  ctx.strokeStyle = 'rgba(240,240,230,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(180, 110);
  ctx.quadraticCurveTo(188, 104, 194, 110);
  ctx.quadraticCurveTo(200, 104, 208, 110);
  ctx.stroke();
  ctx.restore();
}

// --- Lamp room: winding chain and hanging weights ---
function drawWindingChain(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // Chain hanging from a ceiling hook, with brass weights.
  ctx.strokeStyle = '#3a3a3a';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(700, 60); ctx.lineTo(700, 190); ctx.stroke();
  // Chain links.
  ctx.strokeStyle = '#5a5a56';
  for (let i = 0; i < 10; i++) {
    ctx.beginPath(); ctx.ellipse(700, 70 + i * 12, 4, 6, (i % 2) * Math.PI / 2, 0, Math.PI * 2); ctx.stroke();
  }
  // Brass weights, swaying almost imperceptibly.
  const sway = Math.sin(t * 0.5) * 1.5;
  ctx.fillStyle = '#8a6d2f';
  ctx.beginPath(); ctx.arc(700 + sway, 200, 12, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(700 + sway, 224, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath(); ctx.arc(696 + sway, 196, 3, 0, Math.PI * 2); ctx.fill();
  // Hook in the ceiling.
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(700, 56, 6, Math.PI, 0); ctx.stroke();
  // A second, shorter chain with a single weight, for the counterbalance.
  ctx.strokeStyle = '#5a5a56';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(740, 60); ctx.lineTo(740, 140); ctx.stroke();
  ctx.fillStyle = '#6b5220';
  ctx.beginPath(); ctx.arc(740, 150, 8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Lamp room: small round tower window with rain ---
function drawTowerRoundWindow(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // Round window high on the wall, between the charts and the storm
  // window, with the storm outside it.
  ctx.fillStyle = '#101623';
  ctx.beginPath(); ctx.arc(760, 84, 34, 0, Math.PI * 2); ctx.fill();
  vgrad(ctx, 726, 50, 68, 68, [[0, '#0d1626'], [1, '#1b2c44']]);
  ctx.save();
  ctx.beginPath(); ctx.arc(760, 84, 30, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#0d1626';
  ctx.fillRect(726, 50, 68, 68);
  // Rain streaks on the round glass.
  ctx.strokeStyle = 'rgba(190,210,240,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const seed = i * 5.1;
    const rx = 736 + hash1(seed) * 48;
    const fall = (t * 50 + hash1(seed + 1) * 60) % 60;
    ctx.moveTo(rx, 54 + fall);
    ctx.lineTo(rx - 2, 54 + fall + 9);
  }
  ctx.stroke();
  // A gull passing the round window, far off.
  const gx = 742 + ((t * 12) % 40);
  ctx.strokeStyle = 'rgba(220,230,245,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(gx - 6, 78 + Math.sin(t * 2) * 2);
  ctx.quadraticCurveTo(gx, 74, gx, 78);
  ctx.quadraticCurveTo(gx, 74, gx + 6, 78 + Math.sin(t * 2) * 2);
  ctx.stroke();
  ctx.restore();
  // Iron ring + crossbar.
  ctx.strokeStyle = '#0a0d14';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(760, 84, 32, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(728, 84); ctx.lineTo(792, 84); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(760, 52); ctx.lineTo(760, 116); ctx.stroke();
  // Cold light spilling from the round window.
  lightPool(ctx, 760, 200, 90, 60, 'rgba(120,160,220,0.5)', 0.08);
  ctx.restore();
}

// --- Lamp room: extra dust motes, thicker near the beam ---
function drawDustMotesExtra(ctx, world, nowMs) {
  const flags = world.flags || {};
  if (!flags.lampLit) return;
  const t = nowMs / 1000;
  ctx.save();
  // A second, slower cloud of motes, drifting down through the beam.
  ctx.fillStyle = 'rgba(255,235,180,0.8)';
  for (let i = 0; i < 22; i++) {
    const seed = i * 13.7 + 200;
    const mx = 500 + hash1(seed) * 300;
    const my = 160 + ((t * 6 + hash1(seed + 1) * 320) % 320);
    const tw = 0.15 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.8 + seed));
    ctx.globalAlpha = tw;
    ctx.beginPath(); ctx.arc(mx, my, 1 + hash1(seed + 2) * 1.2, 0, Math.PI * 2); ctx.fill();
  }
  // A few larger motes, catching the light as they turn.
  ctx.fillStyle = 'rgba(255,240,200,0.9)';
  for (let i = 0; i < 6; i++) {
    const seed = i * 29.3 + 500;
    const mx = 560 + hash1(seed) * 180;
    const my = 220 + ((t * 9 + hash1(seed + 1) * 240) % 240);
    ctx.globalAlpha = 0.3 + 0.3 * Math.sin(t * 3 + seed);
    ctx.beginPath(); ctx.arc(mx, my, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// --- Lamp room: moonlight shaft through the storm window ---
function drawLampRoomMoonlight(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // Cold moonlight falling from the storm window onto the floor.
  const g = ctx.createLinearGradient(980, 90, 1150, 560);
  g.addColorStop(0, 'rgba(150,180,230,0.13)');
  g.addColorStop(1, 'rgba(150,180,230,0)');
  ctx.globalAlpha = 0.85 + 0.15 * Math.sin(t * 0.6);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(990, 100);
  ctx.lineTo(1200, 100);
  ctx.lineTo(1120, 560);
  ctx.lineTo(940, 560);
  ctx.closePath();
  ctx.fill();
  // Moonlit pool where the shaft lands, cut by the window bars' shadows.
  lightPool(ctx, 1030, 600, 130, 36, 'rgba(150,180,230,0.5)', 0.10);
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = 'rgba(10,16,30,0.5)';
  ctx.fillRect(1052, 430, 6, 170);
  ctx.fillRect(1090, 430, 6, 170);
  ctx.restore();
}

// --- Slow ambient layer: drifting clouds + moon halo, by scene ---
function drawSlowAmbient(ctx, world, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  if (world.scene === 'shore') {
    // Slow, high cloud layer drifting over the sea, paler than the storm.
    for (let i = 0; i < 4; i++) {
      const seed = i * 23.7 + 900;
      const span = 1280 + 700;
      const x = (((hash1(seed) * span + t * 6 * (1 + hash1(seed + 3) * 0.5)) % span) + span) % span - 350;
      const y = 18 + hash1(seed + 7) * 60;
      const w = 320 + hash1(seed + 11) * 260;
      ctx.fillStyle = '#1a2638';
      ctx.globalAlpha = 0.4 + hash1(seed + 19) * 0.2;
      ellipse(ctx, x, y, w * 0.5, 26); ctx.fill();
      ellipse(ctx, x - w * 0.25, y + 8, w * 0.3, 20); ctx.fill();
      ellipse(ctx, x + w * 0.28, y + 6, w * 0.32, 22); ctx.fill();
    }
    // Moon halo: a faint ring around the moon smudge.
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = '#cdd8ff';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(1050, 90, 52, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.07;
    ctx.beginPath(); ctx.arc(1050, 90, 72, 0, Math.PI * 2); ctx.stroke();
  } else if (world.scene === 'lampRoom') {
    // Faint moon halo seen through the storm window glass.
    ctx.globalAlpha = 0.10;
    ctx.strokeStyle = '#cdd8ff';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(1095, 150, 40, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

// --- Shore: extra whitecaps breaking over the outer teeth ---
function drawWhitecapsExtra(ctx, nowMs) {
  const t = nowMs / 1000;
  const horizonY = 300;
  ctx.save();
  // A second field of whitecaps, further out, breaking over the rocks.
  ctx.strokeStyle = 'rgba(220,232,250,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const seed = i * 6.9 + 300;
    const wx = 80 + hash1(seed) * 1120;
    const wy = horizonY + 12 + hash1(seed + 1) * 120;
    const ph = (t * 0.55 + hash1(seed + 2)) % 1;
    ctx.globalAlpha = (1 - ph) * 0.8;
    ctx.beginPath();
    ctx.ellipse(wx, wy, 10 + ph * 30, 2.5 + ph * 3, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Spray flecks above the breaking crest.
    if (ph > 0.4 && ph < 0.7) {
      ctx.fillStyle = 'rgba(220,232,250,0.6)';
      for (let j = 0; j < 3; j++) {
        ctx.beginPath();
        ctx.arc(wx - 8 + j * 8 + Math.sin(t * 3 + j) * 2, wy - 6 - j * 3, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Long foam streaks running with the wind.
  ctx.strokeStyle = 'rgba(210,225,245,0.3)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const seed = i * 17.3 + 700;
    const sy = horizonY + 40 + i * 26;
    const off = (t * 30 + hash1(seed) * 400) % 400;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(off - 200, sy);
    ctx.lineTo(off + 120, sy + Math.sin(t * 1.2 + i) * 3);
    ctx.stroke();
  }
  ctx.restore();
}

// --- Shore: a flock of gulls riding the wind ---
function drawGullsFlock(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  ctx.strokeStyle = 'rgba(225,233,245,0.85)';
  ctx.lineWidth = 2;
  const gulls = [
    [300, 80, 0.5, 1.2],
    [380, 120, 0.3, 1.0],
    [520, 60, 0.7, 1.4],
    [640, 100, 0.2, 0.9],
    [760, 70, 0.6, 1.1],
  ];
  for (const [bx, by, phase, speed] of gulls) {
    const gx = bx + Math.sin(t * 0.25 * speed + phase * 4) * 60;
    const gy = by + Math.cos(t * 0.4 * speed + phase * 3) * 12;
    const flap = Math.sin(t * 5 * speed + phase * 6) * 5;
    ctx.beginPath();
    ctx.moveTo(gx - 12, gy + flap);
    ctx.quadraticCurveTo(gx, gy - 2, gx, gy);
    ctx.quadraticCurveTo(gx, gy - 2, gx + 12, gy + flap);
    ctx.stroke();
    // A second, smaller gull trailing behind the first.
    if (phase > 0.5) {
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(gx - 30, gy + 14 + flap * 0.5);
      ctx.quadraticCurveTo(gx - 22, gy + 10, gx - 22, gy + 14);
      ctx.quadraticCurveTo(gx - 22, gy + 10, gx - 14, gy + 14 + flap * 0.5);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

// --- Shore: seaweed and wet kelp on the rocks ---
function drawSeaweed(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // Strands of kelp draped over the shore rocks, swaying with the wind.
  const clumps = [
    [1030, 664, 5],
    [1080, 672, 4],
    [1180, 616, 6],
    [760, 648, 4],
    [430, 664, 5],
  ];
  for (const [sx, sy, strands] of clumps) {
    for (let i = 0; i < strands; i++) {
      const seed = i * 3.1 + sx;
      const sway = Math.sin(t * 1.3 + seed) * 4;
      const len = 14 + hash1(seed) * 16;
      ctx.strokeStyle = i % 2 ? '#2f4a22' : '#3f5a2a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx - strands * 4 + i * 8, sy);
      ctx.quadraticCurveTo(sx - strands * 4 + i * 8 + sway, sy - len * 0.6, sx - strands * 4 + i * 8 + sway * 1.6, sy - len);
      ctx.stroke();
      // A bead of water on the tip.
      ctx.fillStyle = 'rgba(200,220,245,0.6)';
      ctx.beginPath();
      ctx.arc(sx - strands * 4 + i * 8 + sway * 1.6, sy - len, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // A long kelp frond washed up on the sand, curled like a question mark.
  ctx.strokeStyle = '#2f4a22';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(600, 700);
  ctx.quadraticCurveTo(650, 690, 680, 700);
  ctx.quadraticCurveTo(700, 706, 690, 712);
  ctx.stroke();
  ctx.strokeStyle = '#3f5a2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(612, 698);
  ctx.quadraticCurveTo(630, 686, 648, 694);
  ctx.stroke();
  ctx.restore();
}

// --- Shore: the wreck's mast sticking out of the water ---
function drawWreckMast(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // A broken mast, leaning, with a tattered sail and a rope, out past the
  // rocks — all that is left of a ship the bay ate years ago.
  const mx = 350;
  const my = 330;
  const lean = 0.28 + Math.sin(t * 0.6) * 0.01;
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(lean);
  // Mast.
  ctx.fillStyle = '#2a2013';
  ctx.fillRect(-4, -70, 8, 70);
  // Broken top, splintered.
  ctx.fillStyle = '#3a2c1c';
  poly(ctx, [[-4, -70], [4, -70], [2, -80], [-2, -78]]);
  ctx.fill();
  // Cross-tree.
  ctx.fillRect(-22, -52, 44, 5);
  // Tattered sail, flapping.
  const flap = Math.sin(t * 2.2) * 5;
  ctx.fillStyle = 'rgba(184,171,138,0.85)';
  ctx.beginPath();
  ctx.moveTo(4, -50);
  ctx.quadraticCurveTo(34 + flap, -44, 30 + flap, -18);
  ctx.quadraticCurveTo(18, -22, 4, -20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(10, -46); ctx.lineTo(24, -24); ctx.stroke();
  // A rope hanging from the cross-tree, swaying.
  ctx.strokeStyle = '#8a7a52';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-20, -48);
  ctx.quadraticCurveTo(-26 + Math.sin(t * 1.5) * 4, -30, -22, -12);
  ctx.stroke();
  // A gull perched on the very top, watching the bay.
  ctx.fillStyle = '#c9ccd4';
  ctx.beginPath(); ctx.ellipse(0, -82, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(5, -86, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Foam and broken spar around the base of the mast.
  ctx.strokeStyle = 'rgba(210,225,245,0.5)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.6 + i / 3) % 1;
    ctx.globalAlpha = (1 - ph) * 0.6;
    ctx.beginPath();
    ctx.ellipse(mx, my + 2, 18 + ph * 26, 4 + ph * 3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#3a2c1c';
  ctx.save();
  ctx.translate(mx + 60, my + 6);
  ctx.rotate(0.4);
  ctx.fillRect(-26, -3, 52, 6);
  ctx.restore();
  ctx.restore();
}

// --- Shore: tide-pool glints, tiny fish, and anemones ---
function drawTidePoolGlints(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // Glints on the tide pool, catching the lamp and the moon.
  const cx = 880, cy = 620;
  for (let i = 0; i < 6; i++) {
    const seed = i * 7.7 + 100;
    const gx = cx - 110 + hash1(seed) * 220;
    const gy = cy - 20 + hash1(seed + 1) * 40;
    const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 2.4 + seed));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillStyle = '#cfe0f5';
    ctx.beginPath();
    ctx.moveTo(gx, gy - 4);
    ctx.quadraticCurveTo(gx, gy, gx + 4, gy);
    ctx.quadraticCurveTo(gx, gy, gx, gy + 4);
    ctx.quadraticCurveTo(gx, gy, gx - 4, gy);
    ctx.quadraticCurveTo(gx, gy, gx, gy - 4);
    ctx.fill();
  }
  // Tiny fish darting in the pool.
  ctx.fillStyle = 'rgba(180,200,220,0.8)';
  for (let i = 0; i < 3; i++) {
    const seed = i * 9.3 + 50;
    const fx = cx - 60 + ((t * 14 + hash1(seed) * 120) % 120);
    const fy = cy - 8 + Math.sin(t * 2 + seed) * 6;
    ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.ellipse(fx, fy, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
    poly(ctx, [[fx - 5, fy], [fx - 9, fy - 3], [fx - 9, fy + 3]]);
    ctx.fill();
  }
  // Anemones on the pool's edge, opening and closing.
  for (const [ax, ay, col] of [[cx - 90, cy + 12, '#c96a3a'], [cx + 80, cy + 10, '#7a4a8a'], [cx + 40, cy - 14, '#4a7a5a']]) {
    const open = 0.7 + 0.3 * Math.sin(t * 1.1 + ax);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(ax, ay, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + Math.cos(a) * 8 * open, ay + Math.sin(a) * 8 * open);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// --- Shore: branching lightning forks over the sea ---
function drawLightningForks(ctx, nowMs) {
  const flash = lightningFlash(nowMs);
  if (flash < 0.55) return;
  const t = nowMs / 1000;
  // A second, branching fork, striking further out to sea than the main
  // bolt, with two prongs that split as they fall.
  const x0 = 180 + hash1(Math.floor(nowMs / 17000) + 5) * 200;
  ctx.save();
  ctx.globalAlpha = flash * 0.75;
  ctx.strokeStyle = '#e8eeff';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#bcd0ff';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  let bx = x0;
  let by = 0;
  ctx.moveTo(bx, by);
  const joints = [];
  for (let i = 0; i < 5; i++) {
    bx += (hash1(i * 5.5 + Math.floor(nowMs / 17000)) - 0.5) * 56;
    by += 30 + hash1(i * 2.9) * 18;
    ctx.lineTo(bx, by);
    joints.push([bx, by]);
  }
  ctx.stroke();
  // Two branches splitting off from the middle joints.
  ctx.lineWidth = 1.5;
  for (const [jx, jy] of [joints[1], joints[3]]) {
    ctx.beginPath();
    ctx.moveTo(jx, jy);
    let px = jx, py = jy;
    for (let i = 0; i < 3; i++) {
      px += (hash1(i * 8.8 + jx) - 0.5) * 60;
      py += 24 + hash1(i * 4.4) * 14;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  // The sea lights up where the fork strikes.
  ctx.globalAlpha = flash * 0.25;
  ctx.fillStyle = '#cdd8ff';
  ctx.beginPath(); ctx.ellipse(bx, 300, 90, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Shore: foam line creeping up the beach ---
function drawFoamLine(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // The foam line: a lace of white where the sea meets the shore, creeping
  // up and falling back with the waves.
  ctx.strokeStyle = 'rgba(220,232,250,0.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const wy = 548 + i * 10 + Math.sin(t * 0.9 + i * 2.1) * 5;
    ctx.globalAlpha = 0.75 - i * 0.2;
    ctx.beginPath();
    ctx.moveTo(0, wy);
    for (let px = 0; px <= 1280; px += 32) {
      ctx.quadraticCurveTo(px + 16, wy - 4 + Math.sin(t * 1.5 + px * 0.02 + i * 1.9) * 3, px + 32, wy);
    }
    ctx.stroke();
  }
  // Bubbles left behind by the retreating foam.
  ctx.fillStyle = 'rgba(220,232,250,0.5)';
  for (let i = 0; i < 14; i++) {
    const seed = i * 4.7 + 800;
    const bx = hash1(seed) * 1280;
    const by = 560 + hash1(seed + 1) * 40;
    const ph = (t * 0.4 + hash1(seed + 2)) % 1;
    ctx.globalAlpha = (1 - ph) * 0.6;
    ctx.beginPath(); ctx.arc(bx, by, 1.5 + ph * 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// --- Shore: shells, pebbles, and driftwood on the sand ---
function drawBeachShells(ctx, nowMs) {
  ctx.save();
  // Shells scattered on the wet sand, catching the light.
  const shells = [
    [480, 692, '#d9c9a0', 6],
    [520, 700, '#b09a70', 5],
    [700, 688, '#c9a227', 4],
    [740, 704, '#d9c9a0', 6],
    [900, 696, '#7a4a8a', 5],
    [1060, 692, '#d9c9a0', 4],
  ];
  for (const [sx, sy, col, r] of shells) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.arc(sx, sy, r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.arc(sx - r * 0.3, sy - r * 0.3, r * 0.25, 0, Math.PI * 2); ctx.fill();
  }
  // Pebbles: smooth, grey, half-buried.
  ctx.fillStyle = '#31363e';
  for (const [px, py, pr] of [[560, 696, 7], [640, 700, 5], [820, 694, 8], [980, 700, 6], [1120, 696, 5]]) {
    ellipse(ctx, px, py, pr, pr * 0.6); ctx.fill();
    ctx.fillStyle = 'rgba(200,215,235,0.18)';
    ellipse(ctx, px - pr * 0.2, py - pr * 0.25, pr * 0.45, pr * 0.25); ctx.fill();
    ctx.fillStyle = '#31363e';
  }
  // A piece of driftwood, bleached white by the sea.
  ctx.fillStyle = '#b8ab8a';
  ctx.save();
  ctx.translate(860, 684);
  ctx.rotate(-0.06);
  ctx.fillRect(-40, -4, 80, 8);
  ctx.fillRect(-30, -8, 12, 4);
  ctx.fillRect(18, -8, 10, 4);
  ctx.restore();
  // A crab track: tiny footprints crossing the sand.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let i = 0; i < 8; i++) {
    ctx.beginPath(); ctx.arc(620 + i * 6, 706 - i * 1.5, 1.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// --- Shore: signal-point cairn, flag, and rope ---
function drawSignalCairn(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // A cairn of flat stones at the signal point, with a red flag on a pole.
  const cx = 670, cy = 470;
  // Stones, stacked.
  const stones = [
    [cx - 24, cy + 8, 52, 12],
    [cx - 18, cy - 2, 40, 11],
    [cx - 12, cy - 12, 28, 10],
    [cx - 6, cy - 21, 16, 9],
  ];
  for (const [sx, sy, sw, sh] of stones) {
    ctx.fillStyle = '#31363e';
    ellipse(ctx, sx + sw / 2, sy + sh / 2, sw / 2, sh / 2); ctx.fill();
    ctx.fillStyle = 'rgba(200,215,235,0.16)';
    ellipse(ctx, sx + sw * 0.35, sy + sh * 0.3, sw * 0.28, sh * 0.3); ctx.fill();
  }
  // Pole + red flag, snapping in the wind.
  ctx.strokeStyle = '#3a2c1c';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx + 2, cy - 21); ctx.lineTo(cx + 2, cy - 78); ctx.stroke();
  const wave = Math.sin(t * 4) * 4;
  ctx.fillStyle = '#c74a3a';
  ctx.beginPath();
  ctx.moveTo(cx + 2, cy - 78);
  ctx.quadraticCurveTo(cx + 26, cy - 76 + wave, cx + 44, cy - 70 + wave);
  ctx.quadraticCurveTo(cx + 26, cy - 64 + wave, cx + 2, cy - 62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.arc(cx + 14, cy - 72 + wave, 3, 0, Math.PI * 2); ctx.fill();
  // A coil of rope at the foot of the cairn, for tying off the flare.
  ctx.strokeStyle = '#8a7a52';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc(cx - 44, cy + 10, 6 + i * 4, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

// --- Shore: rain variation — heavier sheets and gust-driven slant ---
function drawRainVariation(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // Gusts: the rain slants harder when the wind gusts, then eases.
  const gust = 0.5 + 0.5 * Math.sin(t * 0.45) * Math.sin(t * 0.13);
  const intensity = 0.55 + gust * 0.45;
  // Heavy diagonal sheets, denser in the gusts.
  ctx.strokeStyle = `rgba(174,196,230,${0.10 + gust * 0.12})`;
  ctx.lineWidth = 9;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const seed = i * 41.3;
    const rx = ((t * (220 + gust * 160) + hash1(seed) * 1280) % 1280);
    const ry = ((t * (500 + gust * 300) + hash1(seed + 2) * 720) % 720);
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 30 - gust * 14, ry + 110);
  }
  ctx.stroke();
  // Fine, fast streaks in the foreground, slanted by the gust.
  ctx.strokeStyle = 'rgba(190,210,240,0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 60; i++) {
    const seed = i * 8.3;
    const rx = hash1(seed) * 1280;
    const fall = (t * (600 + gust * 240) + hash1(seed + 5) * 720) % 780;
    const ry = -30 + fall;
    const slant = 10 + gust * 12;
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - slant, ry + 16);
  }
  ctx.stroke();
  // Splash rings where the heavy drops hit the cliff path.
  ctx.strokeStyle = 'rgba(190,210,240,0.45)';
  for (let i = 0; i < 10; i++) {
    const seed = i * 15.9;
    const sx = 1120 + hash1(seed) * 140;
    const sy = 620 + hash1(seed + 1) * 80;
    const ph = (t * 1.8 + hash1(seed + 2)) % 1;
    ctx.globalAlpha = (1 - ph) * 0.5;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 3 + ph * 10, 1.5 + ph * 3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// --- Shore: the ship's wake and bow wave, widening as she nears ---
function drawShipWake(ctx, world, nowMs) {
  const d = clamp(world.shipDistance == null ? 100 : world.shipDistance, 0, 100);
  const near = 1 - d / 100;
  const t = nowMs / 1000;
  const sx = 880 + Math.sin(t * 0.11) * 14 - near * 60;
  const sy = 300 - 6 + near * 26;
  ctx.save();
  // V-shaped wake trailing behind the ship, foam-white at the bow.
  ctx.strokeStyle = `rgba(210,225,245,${0.25 + near * 0.35})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx - 40, sy + 12);
  ctx.lineTo(sx - 110 - near * 60, sy + 34);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(sx + 40, sy + 12);
  ctx.lineTo(sx + 110 + near * 60, sy + 34);
  ctx.stroke();
  // Bow wave, curling white at the stem.
  ctx.fillStyle = `rgba(220,232,250,${0.4 + near * 0.3})`;
  ctx.beginPath();
  ctx.ellipse(sx, sy + 10, 18 + near * 14, 4 + near * 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wake foam flecks, drifting back from the hull.
  for (let i = 0; i < 8; i++) {
    const seed = i * 6.1;
    const wx = sx - 50 - hash1(seed) * (60 + near * 80);
    const wy = sy + 16 + hash1(seed + 1) * 18;
    const ph = (t * 0.5 + hash1(seed + 2)) % 1;
    ctx.globalAlpha = (1 - ph) * 0.6;
    ctx.fillStyle = '#dbe8fa';
    ctx.beginPath(); ctx.arc(wx, wy, 1.5 + ph * 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// --- Cottage: firewood stack by the window ---
function drawFirewoodStack(ctx, nowMs) {
  ctx.save();
  // Neat stack of split logs beside the cottage window, bark and all.
  const logs = [
    [16, 470, 46, 12],
    [20, 456, 42, 12],
    [14, 442, 48, 12],
    [22, 428, 40, 12],
    [18, 414, 44, 12],
  ];
  for (const [lx, ly, lw, lh] of logs) {
    // Log body.
    ctx.fillStyle = '#4a3423';
    ctx.fillRect(lx, ly, lw, lh);
    ctx.fillStyle = '#2e2012';
    ctx.fillRect(lx, ly, lw, 3);
    // Cut end with rings.
    ctx.fillStyle = '#c9a97a';
    ctx.beginPath(); ctx.ellipse(lx + lw, ly + lh / 2, 3, lh / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a6d4a';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(lx + lw, ly + lh / 2, 2, lh / 2 - 2, 0, 0, Math.PI * 2); ctx.stroke();
    // Bark ridge.
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.moveTo(lx + 4, ly + 4); ctx.lineTo(lx + lw - 6, ly + 4); ctx.stroke();
  }
  // An axe leaning on the stack.
  ctx.strokeStyle = '#5d4229';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(66, 400); ctx.lineTo(74, 470); ctx.stroke();
  ctx.fillStyle = '#5a5a56';
  ctx.beginPath();
  ctx.moveTo(66, 398);
  ctx.quadraticCurveTo(82, 394, 84, 406);
  ctx.quadraticCurveTo(76, 412, 66, 408);
  ctx.closePath();
  ctx.fill();
  // Wood chips and bark on the floor.
  ctx.fillStyle = '#6b4a2a';
  for (const [cx, cy, cr] of [[24, 496, 4], [40, 502, 3], [58, 494, 4], [32, 508, 3]]) {
    ctx.beginPath(); ctx.ellipse(cx, cy, cr, cr * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// --- Cottage: tea things on the side table — sugar bowl, spoon, tea tin ---
function drawKettleDetail(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // Sugar bowl with a spoon, left of the kettle.
  ctx.fillStyle = '#d9c9a0';
  ctx.beginPath();
  ctx.moveTo(586, 312);
  ctx.lineTo(612, 312);
  ctx.lineTo(608, 330);
  ctx.lineTo(590, 330);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b09a70';
  ellipse(ctx, 599, 312, 13, 3); ctx.fill();
  // Sugar lumps.
  ctx.fillStyle = '#f5f0e0';
  for (const [sx, sy] of [[594, 309], [601, 307], [607, 310]]) {
    ctx.fillRect(sx, sy, 5, 4);
  }
  // Teaspoon leaning on the bowl.
  ctx.fillStyle = '#c9c9c9';
  ctx.save();
  ctx.translate(616, 306);
  ctx.rotate(0.5);
  ctx.fillRect(-1, -12, 2, 18);
  ctx.beginPath(); ctx.ellipse(0, 8, 3, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Tea tin, labelled, behind the mugs.
  ctx.fillStyle = '#2e4a5a';
  ctx.fillRect(756, 282, 22, 26);
  ctx.fillStyle = '#1d3247';
  ctx.fillRect(756, 282, 22, 5);
  ctx.fillStyle = '#e8ddc0';
  ctx.fillRect(759, 292, 16, 10);
  ctx.fillStyle = '#2a1c0e';
  ctx.font = '7px monospace';
  ctx.fillText('TEA', 762, 299);
  // Extra steam curls from the kettle, thicker than the first ones.
  ctx.save();
  ctx.strokeStyle = 'rgba(220,220,220,0.3)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    const sx = 624 + i * 12;
    ctx.moveTo(sx, 296);
    ctx.quadraticCurveTo(sx + Math.sin(t * 1.6 + i * 2) * 7, 278, sx + Math.sin(t * 1.1 + i) * 5, 258);
    ctx.stroke();
  }
  ctx.restore();
  // A tea towel draped over the table edge.
  ctx.fillStyle = '#7a2e2e';
  ctx.fillRect(800, 330, 16, 34);
  ctx.fillStyle = 'rgba(240,210,160,0.5)';
  ctx.fillRect(800, 330, 16, 4);
  ctx.fillRect(800, 346, 16, 3);
  ctx.restore();
}

// --- Cottage: extra pattern on the braided rug — border + tassels ---
function drawRugPattern(ctx, nowMs) {
  ctx.save();
  // Dashed border rings on the rug, following its ellipses.
  ctx.strokeStyle = 'rgba(240,220,180,0.4)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath(); ctx.ellipse(640, 600, 230, 46, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(640, 600, 150, 30, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // Small diamond stitches between the rings.
  ctx.fillStyle = 'rgba(240,220,180,0.5)';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const dx = 640 + Math.cos(a) * 190;
    const dy = 600 + Math.sin(a) * 38;
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(a);
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
  }
  // Tassels at both ends of the rug.
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 2;
  for (const tx of [378, 902]) {
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(tx, 596 + i * 4);
      ctx.lineTo(tx + (tx < 640 ? -14 : 14), 598 + i * 5);
      ctx.stroke();
    }
  }
  // A worn patch where Bram's chair has sat for forty years.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(640, 560, 60, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Cottage: plant pot and candle on the window sill ---
function drawWindowSill(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // Clay pot with a green plant, on the left end of the sill.
  ctx.fillStyle = '#7a4a3a';
  ctx.beginPath();
  ctx.moveTo(908, 372);
  ctx.lineTo(936, 372);
  ctx.lineTo(932, 392);
  ctx.lineTo(912, 392);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a5a44';
  ctx.fillRect(906, 368, 32, 5);
  // Plant leaves, swaying in the draught from the window.
  const sway = Math.sin(t * 1.4) * 2;
  ctx.fillStyle = '#4d6b2f';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.35;
    ctx.save();
    ctx.translate(922, 368);
    ctx.rotate(a + sway * 0.01);
    ctx.beginPath(); ctx.ellipse(0, -12, 4, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // A small candle in a brass holder, on the right end of the sill.
  ctx.fillStyle = '#8a6d2f';
  ctx.beginPath(); ctx.ellipse(1068, 388, 10, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8ddc0';
  ctx.fillRect(1064, 370, 8, 18);
  const fl = 4 + Math.sin(t * 8.1) * 1;
  ctx.fillStyle = '#ffca5a';
  ctx.beginPath();
  ctx.moveTo(1068, 370 - fl - 3);
  ctx.quadraticCurveTo(1071, 368, 1068, 370);
  ctx.quadraticCurveTo(1065, 368, 1068, 370 - fl - 3);
  ctx.fill();
  glow(ctx, 1068, 366, 26, 'rgba(255,200,100,0.9)', 0.35);
  // A matchbox on the sill, for lighting the candle.
  ctx.fillStyle = '#7a2e2e';
  ctx.fillRect(1036, 382, 18, 10);
  ctx.fillStyle = '#e8ddc0';
  ctx.fillRect(1038, 384, 14, 6);
  ctx.restore();
}

// --- Cottage: ceiling beam pegs and a hanging basket ---
function drawCeilingBeamsDetail(ctx, nowMs) {
  const t = nowMs / 1000;
  const sway = Math.sin(t * 0.7) * 2;
  ctx.save();
  // Wooden pegs driven through the beams.
  ctx.fillStyle = '#1d1106';
  for (const bx of [90, 420, 750, 1080]) {
    for (const py of [60, 150, 260, 380]) {
      ctx.beginPath(); ctx.arc(bx + 23, py, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath(); ctx.arc(bx + 22, py - 1, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1d1106';
    }
  }
  // A hanging basket from the beam at 750, with dried apples.
  ctx.strokeStyle = '#6b5a2e';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(750, 26); ctx.lineTo(750 + sway, 64); ctx.stroke();
  ctx.fillStyle = '#6b5a2e';
  ctx.beginPath();
  ctx.moveTo(730 + sway, 64);
  ctx.quadraticCurveTo(750 + sway, 96, 770 + sway, 64);
  ctx.quadraticCurveTo(750 + sway, 72, 730 + sway, 64);
  ctx.fill();
  ctx.fillStyle = '#8a7a52';
  ctx.beginPath(); ctx.ellipse(750 + sway, 66, 20, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a34d2d';
  for (const [ax, ay] of [[742, 62], [752, 60], [760, 63]]) {
    ctx.beginPath(); ctx.arc(ax + sway, ay, 4, 0, Math.PI * 2); ctx.fill();
  }
  // A second basket, empty, hanging from the beam at 420.
  ctx.strokeStyle = '#6b5a2e';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(420, 26); ctx.lineTo(420 - sway, 58); ctx.stroke();
  ctx.fillStyle = '#5a4a2a';
  ctx.beginPath();
  ctx.moveTo(404 - sway, 58);
  ctx.quadraticCurveTo(420 - sway, 84, 436 - sway, 58);
  ctx.quadraticCurveTo(420 - sway, 64, 404 - sway, 58);
  ctx.fill();
  ctx.restore();
}

// --- Lamp room: stair rail — posts and rope handrail ---
function drawStairRailDetail(ctx, nowMs) {
  ctx.save();
  // Rope handrail along the spiral stairs, with brass posts.
  ctx.strokeStyle = '#8a6d2f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(214, 340);
  ctx.quadraticCurveTo(230, 440, 214, 556);
  ctx.stroke();
  ctx.strokeStyle = '#6b5220';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(212, 340);
  ctx.quadraticCurveTo(228, 440, 212, 556);
  ctx.stroke();
  // Brass posts.
  ctx.fillStyle = '#c9a227';
  for (const [px, py] of [[214, 360], [218, 440], [214, 520]]) {
    ctx.fillRect(px - 3, py - 14, 6, 28);
    ctx.beginPath(); ctx.arc(px, py - 16, 5, 0, Math.PI * 2); ctx.fill();
  }
  // A lantern hanging by the top of the stairs, for the climb down.
  const sway = Math.sin(nowMs / 1000 * 0.9) * 2;
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(240, 330); ctx.lineTo(240 + sway, 356); ctx.stroke();
  ctx.fillStyle = '#8a6d2f';
  ctx.fillRect(234 + sway, 356, 12, 3);
  ctx.fillRect(234 + sway, 372, 12, 3);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(236 + sway, 359, 8, 13);
  ctx.strokeStyle = '#6b5220';
  ctx.lineWidth = 1;
  ctx.strokeRect(234 + sway, 356, 12, 19);
  glow(ctx, 240 + sway, 366, 30, 'rgba(255,205,120,0.8)', 0.4);
  // Worn step edges, polished by forty years of feet.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 7; i++) {
    ctx.fillRect(52, 350 + i * 30, 146 - i * 8, 3);
  }
  ctx.restore();
}

// --- Lamp room: wall lantern by the stairs ---
function drawWallLantern(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // A fixed wall lantern, burning low, beside the stairs.
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(252, 240, 30, 8);
  ctx.fillStyle = '#8a6d2f';
  // Bracket arm.
  ctx.strokeStyle = '#8a6d2f';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(267, 248); ctx.lineTo(267, 268); ctx.stroke();
  // Lantern body.
  ctx.fillStyle = '#8a6d2f';
  ctx.fillRect(256, 268, 22, 4);
  ctx.fillRect(256, 296, 22, 4);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(259, 272, 16, 24);
  ctx.strokeStyle = '#6b5220';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(256, 268, 22, 32);
  // Flame, steady with a slow flicker.
  const fl = 0.85 + 0.15 * Math.sin(t * 7.3);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.ellipse(267, 286, 3 * fl, 6, 0, 0, Math.PI * 2); ctx.fill();
  glow(ctx, 267, 284, 44, 'rgba(255,205,120,0.9)', 0.4);
  lightPool(ctx, 267, 340, 60, 24, 'rgba(255,196,110,0.5)', 0.12);
  // Soot mark on the wall above the lantern.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(267, 252, 16, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Lamp room: the brass plaque on the wall, engraved ---
function drawBrassPlaqueDetail(ctx, nowMs) {
  ctx.save();
  // The plaque itself, brass, green at the edges, with screws.
  ctx.fillStyle = '#8a6d2f';
  ctx.fillRect(740, 240, 120, 60);
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(744, 244, 112, 52);
  // Green verdigris at the edges.
  ctx.fillStyle = 'rgba(60,120,90,0.5)';
  ctx.fillRect(744, 244, 112, 4);
  ctx.fillRect(744, 292, 112, 4);
  ctx.fillRect(744, 244, 4, 52);
  ctx.fillRect(852, 244, 4, 52);
  // Engraved lines (dark, incised).
  ctx.fillStyle = '#4a3a20';
  ctx.font = '10px monospace';
  ctx.fillText('MARROW BAY LIGHT', 758, 262);
  ctx.font = '8px monospace';
  ctx.fillText('ERECTED 1887', 778, 276);
  ctx.fillText('KEEP THE LIGHT,', 768, 288);
  ctx.fillText('AND THE LIGHT KEEPS YOU', 752, 296);
  // Screws in the corners.
  ctx.fillStyle = '#6b5220';
  for (const [sx, sy] of [[750, 250], [850, 250], [750, 290], [850, 290]]) {
    ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2a1c0e';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(sx - 2, sy); ctx.lineTo(sx + 2, sy); ctx.stroke();
  }
  // A handprint of polish where keepers touch the words.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.ellipse(800, 288, 34, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Lamp room: padded crate for the spare lens ---
function drawSpareLensCrate(ctx, nowMs) {
  ctx.save();
  // A padded crate under the workbench, sized for a lens, with straw.
  ctx.fillStyle = '#4a3423';
  ctx.fillRect(450, 630, 96, 54);
  ctx.fillStyle = '#5d4229';
  ctx.fillRect(450, 630, 96, 9);
  ctx.fillStyle = '#33241a';
  ctx.fillRect(450, 630, 9, 54);
  ctx.fillRect(537, 630, 9, 54);
  // Straw padding spilling out.
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) {
    const seed = i * 7.1;
    ctx.beginPath();
    ctx.moveTo(458 + hash1(seed) * 80, 630);
    ctx.lineTo(458 + hash1(seed) * 80 + (hash1(seed + 1) - 0.5) * 12, 622 - hash1(seed + 2) * 8);
    ctx.stroke();
  }
  // Sailcloth folded on top.
  ctx.fillStyle = '#b8ab8a';
  poly(ctx, [[462, 632], [500, 626], [534, 632], [500, 638]]);
  ctx.fill();
  // (No stencil text here: the crate sits in the dialogue box's band,
  // so a label would peek out from behind it in screenshots.)
  ctx.restore();
}

// --- Lamp room: barrel of lamp oil in the corner ---
function drawOilBarrel(ctx, nowMs) {
  ctx.save();
  // An iron-hooped barrel of lamp oil, with a dipper on top.
  ctx.fillStyle = '#4a3423';
  ctx.beginPath();
  ctx.moveTo(1126, 612);
  ctx.quadraticCurveTo(1120, 650, 1128, 686);
  ctx.lineTo(1172, 686);
  ctx.quadraticCurveTo(1180, 650, 1174, 612);
  ctx.closePath();
  ctx.fill();
  // Hoops.
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(1124, 626); ctx.lineTo(1176, 626); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1122, 668); ctx.lineTo(1178, 668); ctx.stroke();
  // Staves.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  for (const bx of [1140, 1152, 1164]) {
    ctx.beginPath(); ctx.moveTo(bx, 614); ctx.lineTo(bx, 684); ctx.stroke();
  }
  // Lid + dipper.
  ctx.fillStyle = '#5d4229';
  ctx.beginPath(); ctx.ellipse(1150, 612, 24, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a6d2f';
  ctx.fillRect(1146, 600, 8, 12);
  ctx.beginPath(); ctx.arc(1150, 598, 6, 0, Math.PI * 2); ctx.fill();
  // A dark oil drip down the side.
  ctx.fillStyle = 'rgba(18,12,4,0.7)';
  ctx.beginPath(); ctx.ellipse(1136, 650, 3, 10, 0, 0, Math.PI * 2); ctx.fill();
  // Stencil: LAMP OIL.
  ctx.fillStyle = '#e8ddc0';
  ctx.font = '8px monospace';
  ctx.fillText('LAMP OIL', 1132, 650);
  ctx.restore();
}

// --- Shore: extra cliff grass tufts and wildflowers ---
function drawCliffGrassExtra(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // Grass tufts along the top edge of the ground, bending in the wind.
  const tufts = [
    [100, 556], [240, 540], [420, 548], [560, 542], [820, 552],
    [980, 544], [1080, 560], [1200, 540], [60, 600], [700, 560],
  ];
  for (const [gx, gy] of tufts) {
    const bend = Math.sin(t * 1.6 + gx * 0.05) * 3;
    ctx.strokeStyle = '#3f5a2a';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + i * 3, gy);
      ctx.quadraticCurveTo(gx + i * 3 + bend * 0.5, gy - 9, gx + i * 4 + bend, gy - 14 - Math.abs(i));
      ctx.stroke();
    }
  }
  // Wildflowers: tiny white and yellow dots among the grass.
  const flowers = [
    [120, 548, '#e8e2d4'], [260, 534, '#c9a227'], [440, 542, '#e8e2d4'],
    [840, 546, '#c9a227'], [1000, 538, '#e8e2d4'], [1220, 534, '#c9a227'],
  ];
  for (const [fx, fy, col] of flowers) {
    ctx.fillStyle = col;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 2.5, fy + Math.sin(a) * 2.5, 1.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#7a2e2e';
    ctx.beginPath(); ctx.arc(fx, fy, 1.2, 0, Math.PI * 2); ctx.fill();
  }
  // A patch of thrift, pink, on the cliff edge.
  ctx.fillStyle = '#a34d6b';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath(); ctx.arc(340 + i * 5, 544 - (i % 2) * 3, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// --- Shore: a gull's nest on the cliff ledge, with eggs ---
function drawSeagullNest(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // Ledge on the cliff path wall, with a nest of twigs and grass.
  ctx.fillStyle = '#232830';
  ctx.fillRect(1220, 470, 60, 10);
  ctx.fillStyle = '#31363e';
  ctx.fillRect(1220, 470, 60, 4);
  // Nest: woven twigs.
  ctx.strokeStyle = '#6b5a2e';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(1250, 462, 20, 8, 0, a, a + 1.2);
    ctx.stroke();
  }
  ctx.fillStyle = '#3f5a2a';
  ellipse(ctx, 1250, 460, 16, 5); ctx.fill();
  // Two speckled eggs.
  ctx.fillStyle = '#c9b896';
  ctx.beginPath(); ctx.ellipse(1244, 458, 5, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(1256, 459, 5, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a5a3a';
  ctx.beginPath(); ctx.arc(1244, 456, 1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1246, 460, 1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1256, 457, 1, 0, Math.PI * 2); ctx.fill();
  // The parent gull, standing guard beside the nest.
  ctx.fillStyle = '#c9ccd4';
  ctx.beginPath(); ctx.ellipse(1214, 456, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1222, 448, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9a03a';
  poly(ctx, [[1226, 448], [1232, 450], [1226, 452]]);
  ctx.fill();
  ctx.fillStyle = '#101010';
  ctx.beginPath(); ctx.arc(1223, 447, 1.2, 0, Math.PI * 2); ctx.fill();
  // A feather caught on the ledge.
  ctx.fillStyle = 'rgba(230,235,245,0.85)';
  ctx.save();
  ctx.translate(1270, 474);
  ctx.rotate(0.4 + Math.sin(t * 1.2) * 0.05);
  ctx.beginPath(); ctx.ellipse(0, 0, 7, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}

// --- Shore: the determined crab, bigger, with a second starfish ---
function drawTidePoolCrab(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  const cx = 880, cy = 620;
  // The crab: body, claws, legs, and eyestalks, defending its pool.
  const scuttle = Math.sin(t * 1.8) * 2;
  ctx.translate(cx - 30 + scuttle, cy + 8);
  // Legs.
  ctx.strokeStyle = '#a34d2d';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-16 - i * 2, -6 - i * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(16 + i * 2, -6 - i * 2); ctx.stroke();
  }
  // Body.
  ctx.fillStyle = '#c96a3a';
  ctx.beginPath(); ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a34d2d';
  ctx.beginPath(); ctx.ellipse(0, -3, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
  // Claws, raised.
  ctx.fillStyle = '#c96a3a';
  ctx.beginPath(); ctx.arc(-14, -8, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(14, -8, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath(); ctx.arc(-14, -10, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(14, -10, 2, 0, Math.PI * 2); ctx.fill();
  // Eyestalks.
  ctx.strokeStyle = '#a34d2d';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-4, -6); ctx.lineTo(-5, -12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -6); ctx.lineTo(5, -12); ctx.stroke();
  ctx.fillStyle = '#101010';
  ctx.beginPath(); ctx.arc(-5, -13, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(5, -13, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Second starfish, purple, on the far side of the pool.
  ctx.fillStyle = '#7a4a8a';
  ctx.save();
  ctx.translate(cx + 70, cy - 10);
  for (let i = 0; i < 5; i++) {
    ctx.rotate(Math.PI * 2 / 5);
    ctx.beginPath(); ctx.ellipse(0, -6, 2.5, 6, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Periwinkle shells at the pool's edge.
  ctx.fillStyle = '#3a3f4a';
  for (const [px, py] of [[cx - 120, cy + 18], [cx - 104, cy + 22], [cx + 108, cy + 16]]) {
    ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath(); ctx.arc(px - 1, py - 1, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a3f4a';
  }
  ctx.restore();
}

// --- Shore: oar, bailer, and fishing net in the rowboat ---
function drawRowboatExtra(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  ctx.translate(130, 600);
  ctx.rotate(-0.06 + Math.sin(t * 0.8) * 0.004);
  // Second oar, intact, shipped along the gunwale.
  ctx.fillStyle = '#5d4229';
  ctx.fillRect(-70, -12, 7, 70);
  ellipse(ctx, -66, -18, 8, 12); ctx.fill();
  // Bailer: a tin can with a handle, in the bilge.
  ctx.fillStyle = '#5a5a56';
  ctx.fillRect(20, 8, 14, 12);
  ctx.beginPath(); ctx.arc(27, 8, 7, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#c9c9c9';
  ctx.beginPath(); ctx.arc(27, 14, 5, 0, Math.PI * 2); ctx.fill();
  // Fishing net, folded, with cork floats.
  ctx.strokeStyle = '#8a7a52';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(40 + i * 8, -2); ctx.lineTo(44 + i * 8, 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(48 + i * 8, -2); ctx.lineTo(44 + i * 8, 14); ctx.stroke();
  }
  ctx.fillStyle = '#c9a227';
  for (const [fx, fy] of [[42, -4], [58, -4], [74, -4]]) {
    ctx.beginPath(); ctx.arc(fx, fy, 3, 0, Math.PI * 2); ctx.fill();
  }
  // Water in the bilge, sloshing gently.
  ctx.fillStyle = 'rgba(20,40,60,0.7)';
  ctx.beginPath();
  ctx.moveTo(-60, 16);
  ctx.quadraticCurveTo(0, 20 + Math.sin(t * 1.6) * 1.5, 60, 16);
  ctx.lineTo(60, 24);
  ctx.quadraticCurveTo(0, 28, -60, 24);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// --- Shore: lantern post beside the cliff path ---
function drawCliffPathLantern(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // A wooden post with a storm lantern, lighting the top of the path.
  ctx.fillStyle = '#2e2012';
  ctx.fillRect(1106, 560, 10, 110);
  ctx.fillStyle = '#3a2c1c';
  ctx.fillRect(1102, 556, 18, 6);
  // Cross-arm.
  ctx.fillStyle = '#2e2012';
  ctx.fillRect(1106, 566, 26, 6);
  // Hanging lantern, swaying in the wind.
  const sway = Math.sin(t * 1.1) * 3;
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(1130, 572); ctx.lineTo(1130 + sway, 590); ctx.stroke();
  ctx.fillStyle = '#8a6d2f';
  ctx.fillRect(1122 + sway, 590, 16, 3);
  ctx.fillRect(1122 + sway, 610, 16, 3);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(1124 + sway, 593, 12, 17);
  ctx.strokeStyle = '#6b5220';
  ctx.lineWidth = 1;
  ctx.strokeRect(1122 + sway, 590, 16, 23);
  const fl = 0.85 + 0.15 * Math.sin(t * 8.3);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.ellipse(1130 + sway, 601, 3 * fl, 5, 0, 0, Math.PI * 2); ctx.fill();
  glow(ctx, 1130 + sway, 601, 46, 'rgba(255,205,120,0.9)', 0.5);
  lightPool(ctx, 1130 + sway, 660, 70, 20, 'rgba(255,196,110,0.5)', 0.14);
  // Rope tied around the post, with a spare coil at its foot.
  ctx.strokeStyle = '#8a7a52';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(1111, 620, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(1111, 620, 4, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// --- Shore: the distant headland, dark against the storm ---
function drawDistantHeadland(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // The headland to the north, a shoulder of black rock on the horizon.
  ctx.fillStyle = '#0a0e1a';
  ctx.beginPath();
  ctx.moveTo(1080, 300);
  ctx.quadraticCurveTo(1140, 252, 1210, 262);
  ctx.quadraticCurveTo(1260, 270, 1280, 288);
  ctx.lineTo(1280, 300);
  ctx.closePath();
  ctx.fill();
  // Trees on the headland, bent by the wind.
  ctx.fillStyle = '#0d1420';
  for (const [tx, ty, th] of [[1130, 262, 14], [1170, 256, 18], [1210, 260, 12], [1240, 268, 10]]) {
    ctx.beginPath();
    ctx.moveTo(tx - 6, ty);
    ctx.quadraticCurveTo(tx - 4, ty - th, tx + 2, ty - th - 2);
    ctx.quadraticCurveTo(tx + 8, ty - th * 0.6, tx + 6, ty);
    ctx.closePath();
    ctx.fill();
  }
  // A tiny light on the headland: a fisherman's cottage, watching.
  const blink = 0.6 + 0.4 * Math.sin(t * 1.7);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(1186, 272, 4, 5);
  ctx.restore();
  glow(ctx, 1188, 274, 18, 'rgba(255,205,120,0.9)', 0.25 * blink);
  ctx.restore();
}

// --- Cottage: extra fireplace ember glow, pulsing with the fire ---
function drawEmberGlow(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // A slow, breathing glow around the firebox, brighter than the flicker.
  const breathe = 0.5 + 0.5 * Math.sin(t * 1.3);
  glow(ctx, 210, 380, 300, 'rgba(255,140,50,0.9)', 0.10 + breathe * 0.08);
  lightPool(ctx, 210, 420, 380, 200, 'rgba(255,150,60,0.6)', 0.10 + breathe * 0.06);
  // Embers on the hearth, glowing in sequence.
  for (let i = 0; i < 6; i++) {
    const seed = i * 4.4;
    const ex = 120 + hash1(seed) * 180;
    const ey = 460 + hash1(seed + 1) * 12;
    const pulse = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 3 + seed * 2));
    ctx.globalAlpha = pulse * 0.8;
    ctx.fillStyle = '#ff6a1a';
    ctx.beginPath(); ctx.arc(ex, ey, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// --- Shore: stars breaking through the storm clouds ---
function drawStarfield(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // A few stars, visible where the cloud layer is thin, twinkling slowly.
  for (let i = 0; i < 24; i++) {
    const seed = i * 11.1 + 400;
    const sx = hash1(seed) * 1280;
    const sy = 8 + hash1(seed + 1) * 120;
    const tw = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.5 + seed));
    // Stars only show where the clouds are thin: skip the densest band.
    if (hash1(seed + 2) < 0.45) continue;
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath(); ctx.arc(sx, sy, 1 + hash1(seed + 3) * 1.2, 0, Math.PI * 2); ctx.fill();
    if (hash1(seed + 4) > 0.8) {
      ctx.globalAlpha = tw * 0.6;
      ctx.strokeStyle = '#dfe8ff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx - 4, sy); ctx.lineTo(sx + 4, sy);
      ctx.moveTo(sx, sy - 4); ctx.lineTo(sx, sy + 4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// --- Shore: moon path shimmering on the water ---
function drawMoonPath(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // A broken path of moonlight on the water, under the moon smudge.
  ctx.globalAlpha = 0.16 + 0.05 * Math.sin(t * 0.8);
  ctx.fillStyle = '#cdd8ff';
  for (let i = 0; i < 8; i++) {
    const wy = 306 + i * 22;
    const ww = 26 + i * 14 + Math.sin(t * 1.3 + i) * 6;
    ctx.beginPath();
    ctx.ellipse(1050 + Math.sin(t * 0.5 + i) * 8, wy, ww, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The path widens and breaks as the waves pass through it.
  ctx.globalAlpha = 0.10;
  for (let i = 0; i < 5; i++) {
    const seed = i * 3.7;
    const wx = 990 + hash1(seed) * 120;
    const wy = 320 + hash1(seed + 1) * 140;
    ctx.beginPath(); ctx.ellipse(wx, wy, 10 + hash1(seed + 2) * 14, 2, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// --- Cottage: curtains on the cottage window ---
function drawWindowCurtains(ctx, nowMs) {
  const t = nowMs / 1000;
  const sway = Math.sin(t * 0.8) * 2;
  ctx.save();
  // Heavy wool curtains, tied back, framing the window.
  for (const side of [-1, 1]) {
    const cx = side < 0 ? 872 : 1108;
    ctx.fillStyle = '#5d2a2a';
    ctx.beginPath();
    ctx.moveTo(cx, 108);
    ctx.quadraticCurveTo(cx + side * 26 + sway, 200, cx + side * 14 + sway, 300);
    ctx.quadraticCurveTo(cx + side * 8, 360, cx + side * 20 + sway, 392);
    ctx.lineTo(cx + side * 34, 392);
    ctx.quadraticCurveTo(cx + side * 30, 300, cx + side * 40, 200);
    ctx.quadraticCurveTo(cx + side * 34, 130, cx + 12 * side, 108);
    ctx.closePath();
    ctx.fill();
    // Folds.
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + side * (8 + i * 8), 130);
      ctx.quadraticCurveTo(cx + side * (12 + i * 8) + sway, 240, cx + side * (10 + i * 8) + sway, 380);
      ctx.stroke();
    }
    // Tie-back cord with a tassel.
    ctx.strokeStyle = '#c9a227';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + side * 6, 250);
    ctx.lineTo(cx + side * 30, 250);
    ctx.stroke();
    ctx.fillStyle = '#c9a227';
    ctx.beginPath(); ctx.arc(cx + side * 32, 258, 4, 0, Math.PI * 2); ctx.fill();
  }
  // Curtain rod with brass finials.
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(856, 104); ctx.lineTo(1124, 104); ctx.stroke();
  ctx.fillStyle = '#c9a227';
  ctx.beginPath(); ctx.arc(856, 104, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1124, 104, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Cottage: broom and dustpan by the fireplace ---
function drawHearthBroom(ctx, nowMs) {
  ctx.save();
  // Broom leaning on the fireplace surround, bristles down.
  ctx.strokeStyle = '#5d4229';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(352, 300); ctx.lineTo(340, 470); ctx.stroke();
  ctx.fillStyle = '#c9a227';
  ctx.beginPath(); ctx.ellipse(346, 478, 12, 8, 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a7a52';
  ctx.lineWidth = 1.5;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(346 + i * 4, 472);
    ctx.lineTo(346 + i * 5, 486);
    ctx.stroke();
  }
  // Dustpan hanging on a nail beside it.
  ctx.fillStyle = '#5a5a56';
  ctx.beginPath();
  ctx.moveTo(330, 320);
  ctx.lineTo(348, 320);
  ctx.lineTo(352, 344);
  ctx.lineTo(326, 344);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(339, 320); ctx.lineTo(339, 306); ctx.stroke();
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(336, 300, 6, 8);
  // A small pile of swept ash by the hearth.
  ctx.fillStyle = 'rgba(120,120,115,0.6)';
  ctx.beginPath(); ctx.ellipse(330, 500, 16, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Cottage: hanging pot hook over the fire ---
function drawCeilingHook(ctx, nowMs) {
  const t = nowMs / 1000;
  const sway = Math.sin(t * 0.6) * 1.5;
  ctx.save();
  // Iron hook from the ceiling beam, with a blackened pot hanging over
  // the edge of the fire.
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(120, 26); ctx.lineTo(120, 120); ctx.stroke();
  ctx.beginPath(); ctx.arc(120, 126, 6, Math.PI, 0); ctx.stroke();
  // Chain links down to the pot.
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.ellipse(120 + sway * (i / 4), 136 + i * 12, 3, 5, (i % 2) * Math.PI / 2, 0, Math.PI * 2); ctx.stroke();
  }
  // Pot, blackened, with a lid and a wisp of steam.
  ctx.fillStyle = '#1c1c22';
  ctx.beginPath();
  ctx.moveTo(100 + sway, 190);
  ctx.lineTo(140 + sway, 190);
  ctx.lineTo(134 + sway, 214);
  ctx.lineTo(106 + sway, 214);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2a2a30';
  ctx.beginPath(); ctx.ellipse(120 + sway, 190, 20, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a6d2f';
  ctx.beginPath(); ctx.arc(120 + sway, 188, 3, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.strokeStyle = 'rgba(220,220,220,0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(118 + sway, 186);
  ctx.quadraticCurveTo(118 + Math.sin(t * 1.5) * 5, 172, 120 + sway, 158);
  ctx.stroke();
  ctx.restore();
  // Pot hook on the mantel: a spare hook, empty.
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(300, 214); ctx.lineTo(300, 230); ctx.stroke();
  ctx.beginPath(); ctx.arc(300, 234, 4, Math.PI, 0); ctx.stroke();
  ctx.restore();
}

// --- Cottage: tea tray with cups on the floor by the chair ---
function drawTeaTray(ctx, nowMs) {
  ctx.save();
  // A wooden tray on the floor by Bram's chair, with two cups.
  ctx.fillStyle = '#4a3423';
  ctx.fillRect(440, 560, 84, 8);
  ctx.fillStyle = '#5d4229';
  ctx.fillRect(440, 560, 84, 3);
  ctx.fillStyle = '#33241a';
  ctx.fillRect(440, 560, 4, 8);
  ctx.fillRect(520, 560, 4, 8);
  // Two cups, one with tea still in it.
  ctx.fillStyle = '#d9c9a0';
  ctx.beginPath();
  ctx.moveTo(452, 546);
  ctx.lineTo(472, 546);
  ctx.lineTo(470, 560);
  ctx.lineTo(454, 560);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6b4a3a';
  ctx.beginPath(); ctx.ellipse(462, 546, 9, 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e4a5a';
  ctx.beginPath();
  ctx.moveTo(488, 546);
  ctx.lineTo(508, 546);
  ctx.lineTo(506, 560);
  ctx.lineTo(490, 560);
  ctx.closePath();
  ctx.fill();
  // Saucers.
  ctx.fillStyle = '#b09a70';
  ctx.beginPath(); ctx.ellipse(462, 561, 12, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(498, 561, 12, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  // A teaspoon on the tray.
  ctx.fillStyle = '#c9c9c9';
  ctx.fillRect(514, 552, 2, 12);
  ctx.beginPath(); ctx.ellipse(515, 566, 3, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Lamp room: brass signal bell by the door ---
function drawBrassBell(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // A brass bell by the shore door, for sounding the fog signal.
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(1236, 340, 24, 6);
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(1248, 346); ctx.lineTo(1248, 360); ctx.stroke();
  // Bell, brass, with a clapper.
  const ring = Math.sin(t * 0.8) * 0.03;
  ctx.save();
  ctx.translate(1248, 360);
  ctx.rotate(ring);
  ctx.fillStyle = '#c9a227';
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.quadraticCurveTo(-14, -18, 0, -20);
  ctx.quadraticCurveTo(14, -18, 14, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a6d2f';
  ctx.beginPath(); ctx.ellipse(0, 0, 15, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b5220';
  ctx.beginPath(); ctx.arc(0, 6, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Rope pull hanging beside the bell.
  ctx.strokeStyle = '#8a7a52';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(1268, 340);
  ctx.quadraticCurveTo(1272, 380, 1268 + Math.sin(t * 1.1) * 3, 410);
  ctx.stroke();
  ctx.fillStyle = '#6b5a2e';
  ctx.beginPath(); ctx.arc(1268 + Math.sin(t * 1.1) * 3, 414, 4, 0, Math.PI * 2); ctx.fill();
  // Sound rings, faint, when the bell is rung by the wind.
  const ph = (t * 0.25) % 1;
  ctx.globalAlpha = (1 - ph) * 0.25;
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(1248, 360, 22 + ph * 26, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// --- Lamp room: workbench vice and scattered tools ---
function drawWorkbenchVice(ctx, nowMs) {
  ctx.save();
  // A brass vice bolted to the end of the workbench.
  ctx.fillStyle = '#5a5a56';
  ctx.fillRect(466, 486, 26, 14);
  ctx.fillStyle = '#3a3f4a';
  ctx.fillRect(466, 486, 26, 4);
  // Vice jaws.
  ctx.fillStyle = '#8a6d2f';
  ctx.fillRect(462, 478, 6, 22);
  ctx.fillRect(490, 478, 6, 22);
  // A gear held in the jaws.
  ctx.fillStyle = '#c9a227';
  ctx.beginPath(); ctx.arc(479, 488, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b5220';
  ctx.beginPath(); ctx.arc(479, 488, 3, 0, Math.PI * 2); ctx.fill();
  // Vice handle.
  ctx.strokeStyle = '#5a5a56';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(466, 500); ctx.lineTo(446, 510); ctx.stroke();
  ctx.fillStyle = '#3a3f4a';
  ctx.beginPath(); ctx.arc(444, 511, 3, 0, Math.PI * 2); ctx.fill();
  // Scattered tools on the bench: screwdriver, spanner, file.
  ctx.fillStyle = '#7a2e2e';
  ctx.fillRect(330, 506, 18, 4);
  ctx.fillStyle = '#c9c9c9';
  ctx.fillRect(348, 506, 16, 4);
  ctx.fillStyle = '#8a6d2f';
  ctx.save();
  ctx.translate(400, 508);
  ctx.rotate(0.2);
  ctx.fillRect(-14, -3, 28, 6);
  ctx.restore();
  ctx.fillStyle = '#5a5a56';
  ctx.save();
  ctx.translate(430, 508);
  ctx.rotate(-0.3);
  ctx.fillRect(-12, -2, 24, 4);
  ctx.restore();
  ctx.restore();
}

// --- Lamp room: spare wicks hanging on the wall ---
function drawSpareWicks(ctx, nowMs) {
  ctx.save();
  // Spare wicks, rolled and hung on pegs, with a pair of wick trimmers.
  ctx.fillStyle = '#1a1a1a';
  for (const px of [700, 740, 780]) {
    ctx.fillRect(px, 200, 4, 10);
  }
  ctx.fillStyle = '#e8ddc0';
  for (const [wx, len] of [[700, 44], [740, 36], [780, 50]]) {
    ctx.save();
    ctx.translate(wx + 2, 210);
    ctx.fillRect(-5, 0, 10, len);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(-5, 0, 2, len);
    ctx.fillStyle = '#e8ddc0';
    ctx.restore();
    // Twine tie.
    ctx.strokeStyle = '#6b5a2e';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(wx - 4, 218); ctx.lineTo(wx + 8, 218); ctx.stroke();
  }
  // Wick trimmers, brass, hanging below.
  ctx.strokeStyle = '#8a6d2f';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(736, 262); ctx.lineTo(748, 282); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(748, 262); ctx.lineTo(736, 282); ctx.stroke();
  ctx.fillStyle = '#c9a227';
  ctx.beginPath(); ctx.arc(742, 286, 4, 0, Math.PI * 2); ctx.fill();
  // A small brass tin of wick wax.
  ctx.fillStyle = '#b08d2e';
  ctx.beginPath(); ctx.ellipse(700, 292, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a6d2f';
  ctx.fillRect(688, 292, 24, 8);
  ctx.restore();
}

// --- Lamp room: wall clock above the workbench ---
function drawLampRoomClock(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // A round wall clock, brass, ticking the storm away.
  ctx.fillStyle = '#8a6d2f';
  ctx.beginPath(); ctx.arc(420, 130, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f5ecd0';
  ctx.beginPath(); ctx.arc(420, 130, 21, 0, Math.PI * 2); ctx.fill();
  // Hour marks.
  ctx.fillStyle = '#1a1a1a';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(420 + Math.cos(a) * 17, 130 + Math.sin(a) * 17, 1.5, 0, Math.PI * 2); ctx.fill();
  }
  // Hands: near midnight, the hour the tide turns.
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(420, 130); ctx.lineTo(420 - 6, 130 - 10); ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(420, 130); ctx.lineTo(420 + 10, 130 - 12); ctx.stroke();
  // Second hand, sweeping.
  ctx.strokeStyle = '#c74a3a';
  ctx.lineWidth = 1;
  const sa = (t % 60) / 60 * Math.PI * 2 - Math.PI / 2;
  ctx.beginPath(); ctx.moveTo(420, 130); ctx.lineTo(420 + Math.cos(sa) * 18, 130 + Math.sin(sa) * 18); ctx.stroke();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath(); ctx.arc(420, 130, 3, 0, Math.PI * 2); ctx.fill();
  // Glass glint.
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(420, 130, 19, Math.PI * 1.1, Math.PI * 1.4); ctx.stroke();
  // The clock's pendulum case below it.
  ctx.fillStyle = '#5d4229';
  ctx.fillRect(412, 158, 16, 30);
  ctx.fillStyle = '#c9a227';
  ctx.beginPath(); ctx.arc(420, 176, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Shore: a second, smaller tide pool with a limpet ---
function drawRockPoolsExtra(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // A second tide pool, smaller, near the rowboat.
  const cx = 480, cy = 668;
  ellipse(ctx, cx, cy, 70, 16);
  const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 70);
  g.addColorStop(0, '#1a2a3e');
  g.addColorStop(1, '#0a1420');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(180,200,230,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(cx, cy, 70, 16, 0, 0, Math.PI * 2); ctx.stroke();
  // Ripples.
  ctx.strokeStyle = 'rgba(190,210,240,0.3)';
  for (let i = 0; i < 2; i++) {
    const ph = (t * 0.4 + i / 2) % 1;
    ctx.globalAlpha = (1 - ph) * 0.5;
    ctx.beginPath(); ctx.ellipse(cx, cy, 60 * ph + 6, 14 * ph + 2, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // A limpet, clinging to the pool's edge.
  ctx.fillStyle = '#8a7a52';
  ctx.beginPath(); ctx.ellipse(cx - 40, cy - 6, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(cx - 40, cy - 8, 5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  // A tiny hermit crab, carrying a borrowed shell.
  ctx.fillStyle = '#c96a3a';
  ctx.beginPath(); ctx.arc(cx + 30, cy + 4, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9c9a0';
  ctx.beginPath(); ctx.arc(cx + 34, cy + 2, 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a34d2d';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(cx + 26, cy + 6); ctx.lineTo(cx + 22, cy + 10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + 30, cy + 7); ctx.lineTo(cx + 30, cy + 11); ctx.stroke();
  ctx.restore();
}

// --- Shore: a fishing buoy bobbing in the water ---
function drawFishingBuoy(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // A red-and-white buoy, bobbing on the swell beyond the rocks.
  const bx = 620 + Math.sin(t * 0.5) * 6;
  const by = 380 + Math.sin(t * 0.9) * 3;
  const tilt = Math.sin(t * 0.7) * 0.12;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(tilt);
  // Buoy body.
  ctx.fillStyle = '#c74a3a';
  ctx.beginPath(); ctx.ellipse(0, 0, 12, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8e2d4';
  ctx.fillRect(-12, -3, 24, 6);
  ctx.fillStyle = '#c74a3a';
  ctx.beginPath(); ctx.ellipse(0, -8, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Mast + tiny flag.
  ctx.strokeStyle = '#3a2c1c';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, -24); ctx.stroke();
  ctx.fillStyle = '#c9a227';
  ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(10, -21); ctx.lineTo(0, -18); ctx.closePath(); ctx.fill();
  ctx.restore();
  // Rings spreading from the buoy.
  ctx.strokeStyle = 'rgba(210,225,245,0.4)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.5 + i / 3) % 1;
    ctx.globalAlpha = (1 - ph) * 0.6;
    ctx.beginPath(); ctx.ellipse(bx, by + 4, 16 + ph * 26, 5 + ph * 6, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

// --- Shore: a gull perched on the rowboat's gunwale ---
function drawSeagullPerched(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // A gull standing on the rowboat, watching the storm, unbothered.
  const gx = 200, gy = 592;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(gx, gy + 8, 12, 3, 0, 0, Math.PI * 2); ctx.fill();
  // Body + head.
  ctx.fillStyle = '#c9ccd4';
  ctx.beginPath(); ctx.ellipse(gx, gy, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(gx + 9, gy - 8, 5, 0, Math.PI * 2); ctx.fill();
  // Beak + eye.
  ctx.fillStyle = '#d9a03a';
  poly(ctx, [[gx + 13, gy - 9], [gx + 19, gy - 7], [gx + 13, gy - 6]]);
  ctx.fill();
  ctx.fillStyle = '#101010';
  ctx.beginPath(); ctx.arc(gx + 10, gy - 9, 1.3, 0, Math.PI * 2); ctx.fill();
  // Folded wing + tail.
  ctx.fillStyle = '#a8adb8';
  ctx.beginPath(); ctx.ellipse(gx - 2, gy - 1, 8, 4, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(gx - 10, gy + 2); ctx.lineTo(gx - 18, gy + 6); ctx.lineTo(gx - 10, gy + 6); ctx.closePath(); ctx.fill();
  // Legs, thin and orange.
  ctx.strokeStyle = '#d9a03a';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(gx - 3, gy + 6); ctx.lineTo(gx - 3, gy + 10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(gx + 3, gy + 6); ctx.lineTo(gx + 3, gy + 10); ctx.stroke();
  // Head turn, slow, watching the sea.
  const look = Math.sin(t * 0.4) * 2;
  ctx.fillStyle = '#c9ccd4';
  ctx.beginPath(); ctx.arc(gx + 9 + look * 0.3, gy - 8, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Shore: moss and worn steps on the cliff path ---
function drawCliffPathSteps(ctx, nowMs) {
  ctx.save();
  // Moss growing between the cliff path steps.
  ctx.fillStyle = '#3f5a2a';
  for (const [mx, my, mw] of [[1140, 646, 18], [1170, 616, 14], [1200, 588, 16], [1226, 558, 12], [1246, 530, 14]]) {
    ctx.beginPath(); ctx.ellipse(mx, my, mw, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.ellipse(mx - 3, my - 1, mw * 0.4, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f5a2a';
  }
  // Worn hollows in the middle of each step, polished by feet.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (const [sx, sy] of [[1153, 645], [1183, 615], [1213, 587], [1241, 557], [1263, 529]]) {
    ctx.beginPath(); ctx.ellipse(sx, sy, 14, 3, 0, 0, Math.PI * 2); ctx.fill();
  }
  // A white pebble marking the top step, left by a keeper for luck.
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath(); ctx.arc(1252, 522, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.arc(1252, 522, 2, 0, Math.PI * 2); ctx.fill();
  // Rainwater running down the steps in a thin stream.
  ctx.strokeStyle = 'rgba(190,210,240,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(1240, 520);
  ctx.quadraticCurveTo(1220, 580, 1200, 640);
  ctx.quadraticCurveTo(1180, 680, 1160, 710);
  ctx.stroke();
  ctx.restore();
}

// --- Cottage: a small prayer book on the window sill ---
function drawPrayerBook(ctx, nowMs) {
  ctx.save();
  // A small, worn book on the sill, between the plant and the candle.
  ctx.fillStyle = '#2e2118';
  ctx.fillRect(958, 372, 34, 6);
  ctx.fillStyle = '#5d2a2a';
  ctx.fillRect(960, 366, 30, 6);
  ctx.fillStyle = '#e8ddc0';
  ctx.fillRect(961, 367, 28, 4);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(975, 367); ctx.lineTo(975, 371); ctx.stroke();
  // Gold cross on the cover.
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(972, 360, 2, 6);
  ctx.fillRect(970, 362, 6, 2);
  // A ribbon marker, red, hanging from the pages.
  ctx.fillStyle = '#7a2e2e';
  ctx.fillRect(982, 372, 3, 10);
  // A pressed flower between the pages, peeking out.
  ctx.fillStyle = '#a34d6b';
  ctx.beginPath(); ctx.arc(966, 374, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(969, 374, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Cottage: window latch and handle, brass ---
function drawWindowLatch(ctx, nowMs) {
  ctx.save();
  // Brass latch on the centre mullion of the cottage window.
  ctx.fillStyle = '#8a6d2f';
  ctx.fillRect(986, 236, 8, 26);
  ctx.fillStyle = '#c9a227';
  ctx.beginPath(); ctx.arc(990, 236, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(990, 262, 4, 0, Math.PI * 2); ctx.fill();
  // Latch lever, turned to locked.
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(990, 249); ctx.lineTo(1002, 242); ctx.stroke();
  ctx.fillStyle = '#8a6d2f';
  ctx.beginPath(); ctx.arc(1002, 242, 3, 0, Math.PI * 2); ctx.fill();
  // Handle on the window frame.
  ctx.strokeStyle = '#6b5220';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(1096, 240); ctx.lineTo(1096, 258); ctx.stroke();
  ctx.fillStyle = '#8a6d2f';
  ctx.beginPath(); ctx.arc(1096, 240, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1096, 258, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Cottage: door mat by the lamp-room door ---
function drawFloorMat(ctx, nowMs) {
  ctx.save();
  // A braided door mat, worn thin in the middle, by the lamp-room door.
  ctx.fillStyle = '#5d4229';
  ctx.beginPath(); ctx.ellipse(1205, 515, 46, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a5a3a';
  ctx.beginPath(); ctx.ellipse(1205, 513, 40, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(1205, 514, 32, 8, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(1205, 514, 22, 5, 0, 0, Math.PI * 2); ctx.stroke();
  // Muddy boot prints across the mat, coming in from the storm.
  ctx.fillStyle = 'rgba(30,20,10,0.6)';
  ctx.beginPath(); ctx.ellipse(1190, 512, 7, 4, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(1200, 518, 7, 4, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(1214, 512, 7, 4, 0.2, 0, Math.PI * 2); ctx.fill();
  // A loose thread at the mat's edge.
  ctx.strokeStyle = '#8a7a52';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(1160, 520); ctx.quadraticCurveTo(1150, 524, 1146, 530); ctx.stroke();
  ctx.restore();
}

// --- Lamp room: small rug by the stairs ---
function drawLampRoomRug(ctx, nowMs) {
  ctx.save();
  // A small, dark rug at the foot of the stairs, to catch the rain.
  ctx.fillStyle = '#2e2a4a';
  ctx.beginPath(); ctx.ellipse(130, 590, 70, 18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a3560';
  ctx.beginPath(); ctx.ellipse(130, 588, 58, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(240,220,180,0.4)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.ellipse(130, 589, 46, 10, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // Wet footprints across the rug, from the shore door.
  ctx.fillStyle = 'rgba(20,30,45,0.6)';
  ctx.beginPath(); ctx.ellipse(110, 586, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(126, 592, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(144, 587, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
  // A curled corner, where the rug has been kicked up.
  ctx.fillStyle = '#2e2a4a';
  ctx.beginPath();
  ctx.moveTo(196, 584);
  ctx.quadraticCurveTo(204, 578, 206, 570);
  ctx.quadraticCurveTo(200, 576, 194, 580);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// --- Lamp room: tool belt hanging on the wall ---
function drawToolBelt(ctx, nowMs) {
  ctx.save();
  // A leather tool belt on a peg, with a hammer loop and a wrench.
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(516, 196, 4, 10);
  // Belt, hanging in a loop.
  ctx.strokeStyle = '#4a3423';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(518, 206);
  ctx.quadraticCurveTo(518, 250, 540, 252);
  ctx.quadraticCurveTo(562, 250, 562, 206);
  ctx.stroke();
  // Brass buckle.
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(530, 246, 14, 10);
  // Hammer in the loop.
  ctx.fillStyle = '#5d4229';
  ctx.fillRect(524, 216, 5, 34);
  ctx.fillStyle = '#5a5a56';
  ctx.fillRect(518, 210, 17, 10);
  // Wrench hanging from the belt.
  ctx.strokeStyle = '#8a8a8a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(556, 230); ctx.lineTo(556, 258); ctx.stroke();
  ctx.beginPath(); ctx.arc(556, 262, 5, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// --- Lamp room: spare bulb in a padded box ---
function drawSpareBulb(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // A padded box on the floor with a spare lamp bulb, glowing faintly.
  ctx.fillStyle = '#4a3423';
  ctx.fillRect(880, 660, 72, 26);
  ctx.fillStyle = '#5d4229';
  ctx.fillRect(880, 660, 72, 6);
  // Straw padding.
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const seed = i * 5.3;
    ctx.beginPath();
    ctx.moveTo(886 + hash1(seed) * 60, 660);
    ctx.lineTo(886 + hash1(seed) * 60 + (hash1(seed + 1) - 0.5) * 10, 654 - hash1(seed + 2) * 6);
    ctx.stroke();
  }
  // The bulb: glass, with a filament, catching the light.
  ctx.fillStyle = 'rgba(255,246,216,0.9)';
  ctx.beginPath(); ctx.arc(916, 650, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a6d2f';
  ctx.fillRect(912, 658, 8, 6);
  ctx.strokeStyle = '#6b5220';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(912, 650); ctx.lineTo(920, 650); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(916, 644); ctx.lineTo(916, 656); ctx.stroke();
  // Faint glow from the bulb, even unlit.
  glow(ctx, 916, 650, 26, 'rgba(255,240,200,0.9)', 0.18 + 0.05 * Math.sin(t * 2));
  // (No stencil text here: the crate sits in the dialogue box's band,
  // so a label would peek out from behind it in screenshots.)
  ctx.restore();
}

// --- Shore: sea spray bursting over the rocks ---
function drawSeaSpray(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // Spray bursting where the waves hit the outer teeth.
  for (const [rx, ry] of [[1030, 580], [1120, 590], [1180, 600]]) {
    const ph = (t * 0.7 + rx * 0.01) % 1;
    const height = 20 + ph * 46;
    ctx.globalAlpha = (1 - ph) * 0.7;
    ctx.fillStyle = '#dbe8fa';
    for (let i = 0; i < 7; i++) {
      const seed = i * 3.3 + rx;
      const dx = rx + (hash1(seed) - 0.5) * 30 * ph;
      const dy = ry - hash1(seed + 1) * height;
      ctx.beginPath(); ctx.arc(dx, dy, 1.5 + hash1(seed + 2) * 1.5, 0, Math.PI * 2); ctx.fill();
    }
    // The white crown of the breaking wave.
    ctx.globalAlpha = (1 - ph) * 0.5;
    ctx.beginPath(); ctx.ellipse(rx, ry, 14 + ph * 12, 4 + ph * 2, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// --- Shore: tide line debris along the beach ---
function drawTideLine(ctx, nowMs) {
  ctx.save();
  // The high-tide line: a dark band of weed, shells, and driftwood.
  ctx.fillStyle = 'rgba(20,25,20,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, 598);
  for (let px = 0; px <= 1280; px += 64) {
    ctx.quadraticCurveTo(px + 32, 594 + Math.sin(px * 0.02) * 4, px + 64, 598);
  }
  ctx.lineTo(1280, 606);
  ctx.lineTo(0, 606);
  ctx.closePath();
  ctx.fill();
  // Weed clumps on the line.
  ctx.fillStyle = '#2f4a22';
  for (let i = 0; i < 10; i++) {
    const seed = i * 13.7;
    ctx.beginPath(); ctx.ellipse(hash1(seed) * 1280, 600 + hash1(seed + 1) * 4, 8 + hash1(seed + 2) * 8, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  // A bottle, a cork, and a piece of rope on the line.
  ctx.fillStyle = '#3a4a6b';
  ctx.save();
  ctx.translate(340, 600);
  ctx.rotate(0.4);
  ctx.fillRect(-10, -3, 20, 6);
  ctx.fillRect(10, -2, 4, 4);
  ctx.restore();
  ctx.fillStyle = '#8a6d2f';
  ctx.beginPath(); ctx.arc(760, 601, 3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a7a52';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(900, 598); ctx.quadraticCurveTo(930, 604, 960, 599); ctx.stroke();
  ctx.restore();
}

// --- Shore: gull feathers scattered on the sand ---
function drawGullFeathers(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // White feathers, dropped by the gulls, drifting in the wind.
  const feathers = [
    [250, 640, 0.4],
    [300, 652, -0.3],
    [340, 644, 0.9],
    [940, 648, 0.2],
    [1080, 644, -0.6],
  ];
  for (const [fx, fy, rot] of feathers) {
    const drift = Math.sin(t * 0.9 + fx) * 2;
    ctx.fillStyle = 'rgba(230,235,245,0.9)';
    ctx.save();
    ctx.translate(fx + drift, fy);
    ctx.rotate(rot);
    ctx.beginPath(); ctx.ellipse(0, 0, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.stroke();
    ctx.restore();
  }
  // One feather still tumbling in the air.
  const ph = (t * 0.15) % 1;
  ctx.fillStyle = 'rgba(230,235,245,0.8)';
  ctx.save();
  ctx.translate(600 + ph * 120, 200 + ph * 260 + Math.sin(t * 2) * 10);
  ctx.rotate(ph * 6);
  ctx.beginPath(); ctx.ellipse(0, 0, 7, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}

// --- Shore: box of spare signal flags at the signal point ---
function drawSignalFlagBox(ctx, nowMs) {
  ctx.save();
  // A wooden box of spare signal flags, by the cairn.
  ctx.fillStyle = '#4a3423';
  ctx.fillRect(600, 500, 56, 22);
  ctx.fillStyle = '#5d4229';
  ctx.fillRect(600, 500, 56, 5);
  // Folded flags: red, white, and yellow, peeking out.
  const flags = ['#c74a3a', '#e8e2d4', '#c9a227'];
  flags.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(606 + i * 16, 500);
    ctx.quadraticCurveTo(612 + i * 16, 488, 620 + i * 16, 500);
    ctx.closePath();
    ctx.fill();
  });
  // A spare flagpole, leaning on the box.
  ctx.strokeStyle = '#3a2c1c';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(656, 492); ctx.lineTo(664, 524); ctx.stroke();
  // Stencil: FLAGS.
  ctx.fillStyle = '#e8ddc0';
  ctx.font = '8px monospace';
  ctx.fillText('FLAGS', 614, 516);
  ctx.restore();
}

// --- Cottage: standing coat stand by the lamp-room door ---
function drawCoatStand(ctx, nowMs) {
  ctx.save();
  ctx.translate(-232, 0);
  // A wooden coat stand beside the door, with Bram's spare coat.
  ctx.fillStyle = '#2e2012';
  ctx.fillRect(1252, 500, 8, 120);
  ctx.fillStyle = '#3a2c1c';
  ctx.beginPath(); ctx.ellipse(1256, 622, 16, 4, 0, 0, Math.PI * 2); ctx.fill();
  // Hooks.
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 3;
  for (const hy of [512, 540]) {
    ctx.beginPath(); ctx.moveTo(1256, hy); ctx.lineTo(1244, hy - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1256, hy); ctx.lineTo(1268, hy - 6); ctx.stroke();
  }
  // Spare coat, oilskin, hanging on the top hook.
  ctx.fillStyle = '#262a1e';
  ctx.beginPath();
  ctx.moveTo(1246, 508);
  ctx.quadraticCurveTo(1240, 560, 1244, 600);
  ctx.quadraticCurveTo(1256, 606, 1268, 600);
  ctx.quadraticCurveTo(1272, 560, 1266, 508);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(180,200,170,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(1250, 530); ctx.quadraticCurveTo(1252, 560, 1250, 590); ctx.stroke();
  // A sou'wester hat on the lower hook.
  ctx.fillStyle = '#c9a227';
  ctx.beginPath(); ctx.ellipse(1248, 548, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1248, 544, 7, Math.PI, 0); ctx.fill();
  ctx.restore();
}

// --- Cottage: bread box and loaf on the side table ---
function drawBreadBox(ctx, nowMs) {
  ctx.save();
  ctx.translate(-60, 270);
  // A wooden bread box on the side table, with a loaf beside it.
  ctx.fillStyle = '#4a3423';
  ctx.fillRect(600, 296, 52, 34);
  ctx.fillStyle = '#5d4229';
  ctx.fillRect(600, 296, 52, 8);
  ctx.fillStyle = '#33241a';
  ctx.fillRect(600, 296, 52, 3);
  // Lid handle.
  ctx.fillStyle = '#8a6d2f';
  ctx.beginPath(); ctx.arc(626, 300, 4, 0, Math.PI * 2); ctx.fill();
  // Loaf, crusty, on a board.
  ctx.fillStyle = '#8a5a2a';
  ctx.beginPath(); ctx.ellipse(676, 322, 22, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a3703a';
  ctx.beginPath(); ctx.ellipse(676, 318, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5d4229';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(660, 314); ctx.quadraticCurveTo(676, 310, 692, 314); ctx.stroke();
  // A slice, cut, leaning on the loaf.
  ctx.fillStyle = '#e8ddc0';
  ctx.save();
  ctx.translate(700, 316);
  ctx.rotate(0.3);
  ctx.fillRect(-3, -12, 6, 24);
  ctx.restore();
  ctx.fillStyle = '#c9a97a';
  ctx.save();
  ctx.translate(700, 316);
  ctx.rotate(0.3);
  ctx.fillRect(-4, -13, 8, 3);
  ctx.fillRect(-4, 10, 8, 3);
  ctx.restore();
  // Crumbs on the table.
  ctx.fillStyle = '#8a6d2a';
  for (const [cx, cy] of [[668, 332], [684, 334], [692, 330]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 1.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// --- Lamp room: broom by the stairs, for the brass dust ---
function drawLampRoomBroom(ctx, nowMs) {
  ctx.save();
  // A small broom for sweeping brass dust and salt off the floor.
  ctx.strokeStyle = '#5d4229';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(226, 420); ctx.lineTo(214, 560); ctx.stroke();
  ctx.fillStyle = '#c9a227';
  ctx.beginPath(); ctx.ellipse(218, 566, 12, 7, 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a7a52';
  ctx.lineWidth = 1.5;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(218 + i * 4, 560);
    ctx.lineTo(218 + i * 5, 572);
    ctx.stroke();
  }
  // A dustpan leaning beside it.
  ctx.fillStyle = '#5a5a56';
  ctx.beginPath();
  ctx.moveTo(238, 520);
  ctx.lineTo(254, 520);
  ctx.lineTo(258, 544);
  ctx.lineTo(234, 544);
  ctx.closePath();
  ctx.fill();
  // A pile of swept salt and brass dust.
  ctx.fillStyle = 'rgba(180,180,170,0.5)';
  ctx.beginPath(); ctx.ellipse(240, 580, 12, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(200,170,60,0.5)';
  ctx.beginPath(); ctx.ellipse(246, 582, 6, 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Shore: natural rock arch at the water's edge ---
function drawRockArch(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  ctx.translate(0, -30);
  // A natural arch in the rocks at the far right, with the sea behind it.
  ctx.fillStyle = '#1a1e24';
  ctx.beginPath();
  ctx.moveTo(1180, 540);
  ctx.quadraticCurveTo(1200, 470, 1250, 470);
  ctx.quadraticCurveTo(1290, 470, 1290, 540);
  ctx.lineTo(1270, 540);
  ctx.quadraticCurveTo(1270, 500, 1250, 498);
  ctx.quadraticCurveTo(1224, 498, 1220, 540);
  ctx.closePath();
  ctx.fill();
  // Lighter rock face on the arch.
  ctx.fillStyle = '#232830';
  ctx.beginPath();
  ctx.moveTo(1196, 540);
  ctx.quadraticCurveTo(1210, 490, 1240, 484);
  ctx.quadraticCurveTo(1260, 484, 1268, 500);
  ctx.lineTo(1250, 498);
  ctx.quadraticCurveTo(1224, 498, 1220, 540);
  ctx.closePath();
  ctx.fill();
  // Sea visible through the arch, with a wave passing under it.
  ctx.strokeStyle = 'rgba(150,180,215,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(1226, 520);
  ctx.quadraticCurveTo(1245, 514 + Math.sin(t * 1.4) * 2, 1264, 520);
  ctx.stroke();
  // Gulls nesting on top of the arch.
  ctx.fillStyle = '#c9ccd4';
  ctx.beginPath(); ctx.ellipse(1246, 468, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1252, 462, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Shore: warning bell on a post at the top of the path ---
function drawTideBell(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  ctx.translate(0, 30);
  // A warning bell on a post where the path meets the cliff top, rung
  // when the tide turns and the lower steps go under.
  ctx.fillStyle = '#2e2012';
  ctx.fillRect(90, 420, 10, 130);
  ctx.fillStyle = '#3a2c1c';
  ctx.beginPath(); ctx.ellipse(95, 550, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
  // Little roof over the bell.
  ctx.fillStyle = '#1a1a1a';
  poly(ctx, [[78, 420], [112, 420], [95, 402]]);
  ctx.fill();
  // Bell, brass, swinging gently in the wind.
  const swing = Math.sin(t * 0.9) * 0.05;
  ctx.save();
  ctx.translate(95, 420);
  ctx.rotate(swing);
  ctx.fillStyle = '#c9a227';
  ctx.beginPath();
  ctx.moveTo(-11, 0);
  ctx.quadraticCurveTo(-11, -14, 0, -16);
  ctx.quadraticCurveTo(11, -14, 11, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a6d2f';
  ctx.beginPath(); ctx.ellipse(0, 0, 12, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b5220';
  ctx.beginPath(); ctx.arc(0, 5, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Rope pull.
  ctx.strokeStyle = '#8a7a52';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(104, 420); ctx.lineTo(104 + Math.sin(t * 1.1) * 2, 448); ctx.stroke();
  // A small sign nailed to the post: BEWARE THE TIDE.
  ctx.fillStyle = '#d9c9a0';
  ctx.fillRect(80, 470, 30, 18);
  ctx.fillStyle = '#2a1c0e';
  ctx.font = '6px monospace';
  ctx.fillText('BEWARE', 83, 478);
  ctx.fillText('THE TIDE', 82, 485);
  ctx.restore();
}

// --- Cottage: vase with dried flowers on the mantel ---
function drawMantelVase(ctx, nowMs) {
  ctx.save();
  // A clay vase on the mantel, holding dried sea lavender.
  ctx.fillStyle = '#7a5a3a';
  ctx.beginPath();
  ctx.moveTo(328, 212);
  ctx.lineTo(344, 212);
  ctx.lineTo(341, 186);
  ctx.quadraticCurveTo(336, 180, 330, 186);
  ctx.lineTo(327, 212);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a6d4a';
  ctx.beginPath(); ctx.ellipse(336, 186, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
  // Glaze band.
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(329, 200); ctx.lineTo(343, 200); ctx.stroke();
  // Dried stems, leaning out of the vase.
  const t = nowMs / 1000;
  const sway = Math.sin(t * 0.7) * 1.5;
  ctx.strokeStyle = '#6b5a2e';
  ctx.lineWidth = 1.5;
  for (const [sx, lean] of [[332, -6], [336, 0], [340, 6]]) {
    ctx.beginPath();
    ctx.moveTo(sx, 186);
    ctx.quadraticCurveTo(sx + lean + sway, 168, sx + lean * 1.6 + sway, 152);
    ctx.stroke();
    // Tiny dried buds along the stem.
    ctx.fillStyle = '#8a6d8a';
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(sx + lean * (i / 3) + sway * (i / 3), 186 - i * 11, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // A sprig of dried rosemary lying beside the vase.
  ctx.strokeStyle = '#3f5a2a';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(352, 210); ctx.lineTo(368, 206); ctx.stroke();
  ctx.fillStyle = '#3f5a2a';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.ellipse(354 + i * 4, 209 - i, 3, 1.5, 0.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// --- Lamp room: row of wall hooks with coiled rope ---
function drawWallHookRow(ctx, nowMs) {
  ctx.save();
  // A row of brass hooks on the wall, holding coils of rope and a spare
  // oil funnel.
  ctx.fillStyle = '#1a1a1a';
  for (const hx of [880, 920, 960]) {
    ctx.fillRect(hx, 196, 4, 10);
  }
  // Rope coil on the first hook.
  ctx.strokeStyle = '#8a7a52';
  ctx.lineWidth = 5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc(882, 216 + i * 2, 10 - i * 2, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = '#6b5a2e';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(882, 230); ctx.quadraticCurveTo(888, 250, 884, 268); ctx.stroke();
  // A second, smaller coil on the middle hook.
  ctx.strokeStyle = '#a08a5a';
  ctx.lineWidth = 4;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath(); ctx.arc(922, 214 + i * 2, 8 - i * 2, 0, Math.PI * 2); ctx.stroke();
  }
  // Oil funnel on the third hook.
  ctx.fillStyle = '#8a6d2f';
  ctx.beginPath();
  ctx.moveTo(952, 206);
  ctx.lineTo(972, 206);
  ctx.lineTo(964, 222);
  ctx.lineTo(960, 222);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(961, 222, 2, 10);
  // A chalk mark under the hooks: ROPE — 3 COILS.
  ctx.fillStyle = '#e8ddc0';
  ctx.font = '8px monospace';
  ctx.fillText('ROPE', 872, 290);
  ctx.restore();
}

// --- Shore: driftwood log washed up on the beach ---
function drawDriftwood(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // A driftwood log, bleached grey, with a barnacle cluster and a gull
  // footprint or two.
  ctx.fillStyle = '#6b6258';
  ctx.beginPath();
  ctx.moveTo(700, 646);
  ctx.quadraticCurveTo(760, 634, 830, 642);
  ctx.quadraticCurveTo(840, 648, 830, 654);
  ctx.quadraticCurveTo(760, 662, 700, 654);
  ctx.closePath();
  ctx.fill();
  // Wood grain lines.
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(706, 648); ctx.quadraticCurveTo(760, 640, 824, 648); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(710, 654); ctx.quadraticCurveTo(762, 648, 820, 654); ctx.stroke();
  // A broken branch stub.
  ctx.fillStyle = '#5a5248';
  ctx.beginPath();
  ctx.moveTo(742, 640);
  ctx.lineTo(748, 640);
  ctx.lineTo(752, 626);
  ctx.lineTo(746, 626);
  ctx.closePath();
  ctx.fill();
  // Barnacles on the log's end.
  ctx.fillStyle = '#c9ccd4';
  for (const [bx, by, br] of [[706, 650, 3], [712, 648, 2.5], [710, 653, 2], [828, 648, 3], [824, 652, 2]]) {
    ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.arc(bx, by, br * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9ccd4';
  }
  // Seaweed draped over the log.
  ctx.fillStyle = '#2f4a22';
  ctx.beginPath();
  ctx.moveTo(780, 640);
  ctx.quadraticCurveTo(786, 648, 782, 656);
  ctx.quadraticCurveTo(776, 652, 778, 644);
  ctx.closePath();
  ctx.fill();
  // A gull footprint in the sand beside the log.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(700, 662); ctx.lineTo(698, 668); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(704, 662); ctx.lineTo(704, 668); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(708, 662); ctx.lineTo(710, 668); ctx.stroke();
  ctx.restore();
}

// --- Cottage: box of spare candles under the side table ---
function drawSpareCandleBox(ctx, nowMs) {
  ctx.save();
  // A small box of spare candles tucked under the side table.
  ctx.fillStyle = '#4a3423';
  ctx.fillRect(640, 560, 56, 24);
  ctx.fillStyle = '#5d4229';
  ctx.fillRect(640, 560, 56, 5);
  // Candles standing in the box.
  ctx.fillStyle = '#e8ddc0';
  ctx.fillRect(646, 540, 7, 20);
  ctx.fillRect(656, 536, 7, 24);
  ctx.fillRect(666, 542, 7, 18);
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(649, 538, 2, 3);
  ctx.fillRect(659, 534, 2, 3);
  ctx.fillRect(669, 540, 2, 3);
  // A box of matches lying on top of the box.
  ctx.fillStyle = '#7a2e2e';
  ctx.fillRect(676, 552, 16, 10);
  ctx.fillStyle = '#e8ddc0';
  ctx.font = '6px monospace';
  ctx.fillText('MATCH', 677, 559);
  // Stencil: CANDLES — 12.
  ctx.fillStyle = '#e8ddc0';
  ctx.font = '7px monospace';
  ctx.fillText('CANDLES', 644, 578);
  ctx.restore();
}

// --- Shore: sea pinks growing on the cliff edge ---
function drawCliffFlowers(ctx, nowMs) {
  const t = nowMs / 1000;
  ctx.save();
  // Sea pinks, pink and stubborn, growing where the cliff meets the path.
  const clusters = [
    [1060, 560],
    [1100, 540],
    [1140, 570],
    [1180, 545],
  ];
  for (const [fx, fy] of clusters) {
    // Leaves, grey-green.
    ctx.fillStyle = '#5a6b4a';
    for (let i = 0; i < 4; i++) {
      const seed = fx + i * 7;
      ctx.beginPath(); ctx.ellipse(fx + (hash1(seed) - 0.5) * 14, fy + (hash1(seed + 1) - 0.5) * 6, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Flower heads, pink, on thin stems.
    for (let i = 0; i < 3; i++) {
      const seed = fx + i * 11;
      const hx = fx + (hash1(seed) - 0.5) * 16;
      const hy = fy - 6 - hash1(seed + 2) * 8;
      const sway = Math.sin(t * 1.2 + seed) * 1.5;
      ctx.strokeStyle = '#5a6b4a';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(hx, fy); ctx.lineTo(hx + sway, hy); ctx.stroke();
      ctx.fillStyle = '#c96a8a';
      ctx.beginPath(); ctx.arc(hx + sway, hy, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8a0b8';
      ctx.beginPath(); ctx.arc(hx + sway, hy, 1.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  // A bee, out in the storm, looking for the flowers.
  const bx = 1100 + Math.sin(t * 0.8) * 20;
  const by = 520 + Math.cos(t * 1.1) * 8;
  ctx.fillStyle = '#c9a227';
  ctx.beginPath(); ctx.ellipse(bx, by, 4, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(bx - 1, by - 2); ctx.lineTo(bx - 1, by + 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx + 1, by - 2); ctx.lineTo(bx + 1, by + 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath(); ctx.ellipse(bx, by - 3, 3, 1.5, -0.4, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
