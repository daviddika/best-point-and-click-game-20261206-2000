// input.js — "The Last Light of Marrow Bay"
// Mouse + keyboard input for the 1280x720 canvas.
//
//   attachInput(canvas, handlers)
//     handlers = { click(x, y), move(x, y), key(k) }
//     x, y are canvas coordinates in the 1280x720 space (converted from
//     client coords using getBoundingClientRect scale).
//     Returns { setCursor(kind) } where kind is one of
//     'walk' | 'look' | 'take' | 'use' | 'talk' | 'default'.
//
// Hard-won lessons baked in here (a previous build died on these):
//  - The page must be full-bleed and the canvas must take focus with
//    preventScroll, so clicking never scrolls the page.
//  - Space / arrows must preventDefault, or the page scrolls under the game.
//  - Mouse coordinates must be scaled through the canvas rect, because the
//    canvas is CSS-scaled to fit the window while its backing store stays
//    1280x720.

const CANVAS_W = 1280;
const CANVAS_H = 720;

// Cursor kinds mapped to CSS cursors. 'talk' and 'take' get the most
// distinctive shapes so the player can tell at a glance what a click does.
const CURSOR_MAP = {
  walk: 'crosshair',
  look: 'zoom-in',
  take: 'grab',
  use: 'pointer',
  talk: 'help',
  default: 'default',
};

// Keys that would scroll the page if left to the browser.
const SCROLL_KEYS = new Set([
  ' ', 'Spacebar', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'PageUp', 'PageDown', 'Home', 'End',
]);

function toCanvasCoords(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
  const x = ((clientX - rect.left) / rect.width) * CANVAS_W;
  const y = ((clientY - rect.top) / rect.height) * CANVAS_H;
  return {
    x: Math.max(0, Math.min(CANVAS_W, x)),
    y: Math.max(0, Math.min(CANVAS_H, y)),
  };
}

function makePageFullBleed() {
  // The game canvas should own the whole viewport: no margins, no scroll
  // bars, no accidental page movement on click or keypress.
  const doc = document.documentElement;
  const body = document.body;
  if (doc) {
    doc.style.margin = '0';
    doc.style.padding = '0';
    doc.style.overflow = 'hidden';
    doc.style.height = '100%';
    doc.style.background = '#060a12';
  }
  if (body) {
    body.style.margin = '0';
    body.style.padding = '0';
    body.style.overflow = 'hidden';
    body.style.height = '100%';
    body.style.background = '#060a12';
  }
}

function styleCanvas(canvas) {
  canvas.style.display = 'block';
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  // Keep the 1280x720 aspect: letterbox with object-fit behaviour via CSS.
  // The canvas element itself is stretched by the browser; coordinate
  // conversion in toCanvasCoords handles the scaling either way.
  canvas.style.objectFit = 'contain';
  canvas.style.background = '#060a12';
  canvas.style.touchAction = 'none';
  canvas.style.userSelect = 'none';
  canvas.style.webkitUserSelect = 'none';
  canvas.style.outline = 'none';
  // Make the canvas focusable so keydown always reaches it.
  if (!canvas.hasAttribute('tabindex')) {
    canvas.setAttribute('tabindex', '0');
  }
}

export function attachInput(canvas, handlers) {
  const h = handlers || {};
  let currentCursor = 'default';
  let disposed = false;

  makePageFullBleed();
  styleCanvas(canvas);

  // Focus the canvas (without scrolling) so keyboard input works from the
  // first click. Some browsers throw if focus is called before layout;
  // guard it.
  function focusCanvas() {
    try {
      canvas.focus({ preventScroll: true });
    } catch (err) {
      try { canvas.focus(); } catch (e2) { /* focus is best-effort */ }
    }
  }
  focusCanvas();

  function onMouseMove(e) {
    if (disposed) return;
    const { x, y } = toCanvasCoords(canvas, e.clientX, e.clientY);
    if (typeof h.move === 'function') h.move(x, y);
  }

  function onClick(e) {
    if (disposed) return;
    // Focus first so the very first click also enables the keyboard.
    focusCanvas();
    const { x, y } = toCanvasCoords(canvas, e.clientX, e.clientY);
    if (typeof h.click === 'function') h.click(x, y);
  }

  function onKeyDown(e) {
    if (disposed) return;
    // Never let Space / arrows scroll the page under the game.
    if (SCROLL_KEYS.has(e.key) || e.key === ' ') {
      e.preventDefault();
    }
    // Ignore repeats for action keys (holding a key should not re-trigger
    // dialogue advance / journal toggle dozens of times), but still pass
    // the first press through.
    if (e.repeat) return;
    if (typeof h.key === 'function') h.key(e.key);
  }

  function onContextMenu(e) {
    // Right-click does nothing in the game; suppress the menu so it never
    // covers the scene.
    e.preventDefault();
  }

  function onBlur() {
    // When the canvas loses focus (e.g. the player alt-tabs), nothing
    // special is needed — the next click re-focuses — but keep the cursor
    // state consistent.
    canvas.style.cursor = CURSOR_MAP[currentCursor] || 'default';
  }

  function onTouchStart(e) {
    // Touch taps behave like clicks; prevent the synthetic mouse events
    // and page gestures that would follow.
    if (disposed) return;
    e.preventDefault();
    focusCanvas();
    const touch = e.touches && e.touches[0];
    if (!touch) return;
    const { x, y } = toCanvasCoords(canvas, touch.clientX, touch.clientY);
    if (typeof h.click === 'function') h.click(x, y);
  }

  function onTouchMove(e) {
    if (disposed) return;
    e.preventDefault();
    const touch = e.touches && e.touches[0];
    if (!touch) return;
    const { x, y } = toCanvasCoords(canvas, touch.clientX, touch.clientY);
    if (typeof h.move === 'function') h.move(x, y);
  }

  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('click', onClick);
  canvas.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('blur', onBlur);
  canvas.addEventListener('touchstart', onTouchStart, { passive: false });
  canvas.addEventListener('touchmove', onTouchMove, { passive: false });

  // Also listen for keydown on the window as a fallback: if focus ever
  // lands on the body instead of the canvas (for example after the user
  // clicks a browser chrome element), keys still reach the game. The
  // canvas listener fires first when focused; the window listener ignores
  // events whose target is the canvas to avoid double-handling.
  function onWindowKeyDown(e) {
    if (disposed) return;
    if (e.target === canvas) return;
    if (SCROLL_KEYS.has(e.key) || e.key === ' ') e.preventDefault();
    if (e.repeat) return;
    if (typeof h.key === 'function') h.key(e.key);
  }
  window.addEventListener('keydown', onWindowKeyDown);

  function setCursor(kind) {
    const next = CURSOR_MAP[kind] || CURSOR_MAP.default;
    currentCursor = kind in CURSOR_MAP ? kind : 'default';
    canvas.style.cursor = next;
    return next;
  }

  // Set the default cursor immediately so the canvas never shows the
  // text caret or an inherited cursor on first paint.
  setCursor('default');

  return {
    setCursor,
    // Extra handle for the host: remove all listeners (used by tests and
    // by the harness when the game is torn down).
    detach() {
      disposed = true;
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('blur', onBlur);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('keydown', onWindowKeyDown);
    },
  };
}
