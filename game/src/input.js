// input.js — keyboard and mouse state for Stardrift Survey: a held-key set, an edge-triggered
// pressed set (cleared each frame by the loop), and canvas-relative mouse tracking.

export const keys = new Set();
export const pressed = new Set();
export const mouse = { x: 0, y: 0, down: false, clicked: false };

const GAME_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyP', 'KeyM', 'KeyR',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'Enter', 'Escape',
]);

export function initInput(canvas) {
  window.addEventListener('keydown', (ev) => {
    if (GAME_KEYS.has(ev.code)) ev.preventDefault();
    if (!ev.repeat) pressed.add(ev.code);
    keys.add(ev.code);
  });
  window.addEventListener('keyup', (ev) => {
    keys.delete(ev.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });

  const toLocal = (ev) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (canvas.width / rect.width),
      y: (ev.clientY - rect.top) * (canvas.height / rect.height),
    };
  };
  canvas.addEventListener('mousemove', (ev) => {
    const p = toLocal(ev);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (ev) => {
    const p = toLocal(ev);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });
}

// endFrame clears the edge-triggered sets; the game loop calls it after each update.
export function endFrame() {
  pressed.clear();
  mouse.clicked = false;
}

export function thrustVector() {
  let x = 0;
  let y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  const len = Math.hypot(x, y);
  if (len > 0) { x /= len; y /= len; }
  return { x, y };
}

export function boosting() {
  return keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Space');
}
