// Keyboard, pointer and touch: which way the player is asking to walk, and what was clicked.
import { EAST, NORTH, SOUTH, WEST } from './maze.js';

/** The directions, in the order the walking code numbers them: north, east, south, west. */
const ORDER = [0, 1, 2, 3];

const KEYS = {
  ArrowUp: NORTH, KeyW: NORTH, KeyZ: NORTH,
  ArrowRight: EAST, KeyD: EAST,
  ArrowDown: SOUTH, KeyS: SOUTH,
  ArrowLeft: WEST, KeyA: WEST, KeyQ: WEST,
};

export function createInput(canvas, toWorld) {
  const state = { x: -1, y: -1, inside: false };
  const held = new Map();
  const events = [];

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    if (KEYS[event.code] !== undefined) held.set(event.code, performance.now());
    else events.push({ kind: 'key', code: event.code });
  });
  window.addEventListener('keyup', (event) => { held.delete(event.code); });
  window.addEventListener('blur', () => held.clear());

  const point = (event) => {
    const place = toWorld(event.clientX, event.clientY);
    state.x = place.x;
    state.y = place.y;
    state.inside = true;
    return place;
  };
  canvas.addEventListener('pointermove', (event) => point(event));
  canvas.addEventListener('pointerleave', () => { state.inside = false; });
  canvas.addEventListener('pointerdown', (event) => { const place = point(event); events.push({ kind: 'click', x: place.x, y: place.y }); });

  return {
    state,
    /** The index in DIRECTIONS (north, east, south, west) that the oldest held key asks for, or -1. */
    wanted: () => {
      let oldest = null;
      let at = Infinity;
      for (const [code, since] of held) if (since < at) { at = since; oldest = code; }
      if (oldest === null) return -1;
      const wall = KEYS[oldest];
      return ORDER.findIndex((index) => [NORTH, EAST, SOUTH, WEST][index] === wall);
    },
    take: () => events.splice(0),
  };
}
