// Boot and the one loop: the key held asks for a direction, the floor decides what that costs, and
// the screen paints it. It also keeps the run's floors and moves between the screens.
import { LEVELS } from './config.js';
import { createLevel, exitBearing, update } from './level.js';
import { createRandom } from './random.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const renderer = createRenderer(canvas);
const input = createInput(canvas, renderer.toWorld);
const audio = createAudio();

const app = { screen: 'title', run: null, clock: 0, frozen: null, clearAt: 0, bearing: 0, muted: false, seed: 0 };

function newRun(seed = Math.floor(Math.random() * 2 ** 31)) {
  const random = createRandom(seed);
  app.seed = seed;
  app.run = { seed, level: createLevel(random, 1), levels: [], random };
  app.screen = 'play';
  app.clock = 0;
  app.bearing = exitBearing(app.run.level);
}

function nextFloor() {
  const run = app.run;
  run.levels.push({ time: run.level.time, penalty: run.level.penalty, steps: run.level.steps, shape: `${run.level.cols}×${run.level.rows} · ${run.level.shardsHeld} sigils` });
  if (run.level.number >= LEVELS) {
    app.screen = 'ledger';
    return;
  }
  run.level = createLevel(run.random, run.level.number + 1);
  app.screen = 'play';
  app.bearing = exitBearing(run.level);
  audio.play('start');
}

/** What each event the floor returned sounds like, and what the status line says of it. */
function after(events) {
  for (const event of events) {
    if (event.type === 'step') audio.play('step');
    else if (event.type === 'shard') audio.play('shard');
    else if (event.type === 'sconce') audio.play('sconce');
    else if (event.type === 'sealed') audio.play('sealed');
    else if (event.type === 'scare') audio.play('scare');
    else if (event.type === 'solve') {
      audio.play('solve');
      app.screen = 'floorclear';
      app.clearAt = app.clock;
    }
    if (event.type === 'shard') statusLine.textContent = `A sigil taken; ${event.left} still lost on this floor.`;
    else if (event.type === 'sealed') statusLine.textContent = `The door is sealed: ${event.missing} sigils still lost.`;
    else if (event.type === 'scare') statusLine.textContent = 'A wisp found you: five seconds, and back the way you came.';
    else if (event.type === 'sconce') statusLine.textContent = 'A sconce catches; the floor around it opens.';
    else if (event.type === 'solve') statusLine.textContent = 'The door opens.';
  }
}

function handleKey(code) {
  if (code === 'KeyM') {
    app.muted = audio.toggleMute();
    return;
  }
  const go = code === 'Enter' || code === 'Space';
  if (app.screen === 'title') {
    if (go) {
      audio.unlock();
      audio.play('start');
      newRun();
    }
  } else if (app.screen === 'floorclear') {
    if (go) nextFloor();
  } else if (app.screen === 'ledger') {
    if (go) newRun();
  }
}

let delta = 0.016;
function step() {
  for (const event of input.take()) {
    audio.unlock();
    if (event.kind === 'key') handleKey(event.code);
    else if (app.screen === 'title' || app.screen === 'floorclear' || app.screen === 'ledger') handleKey('Enter');
  }
  if (app.screen !== 'play' || !app.run) return;
  const level = app.run.level;
  after(update(level, delta, input.wanted()));
  app.bearing = exitBearing(level);
  if (app.screen === 'play') statusLine.textContent = level.shards.length ? `${level.shards.length} sigils lost on floor ${level.number}.` : `Every sigil on floor ${level.number} is yours: find the door.`;
}

window.__app = app;
window.__errors = [];
window.addEventListener('error', (event) => window.__errors.push(event.message));
window.addEventListener('unhandledrejection', (event) => window.__errors.push(String(event.reason)));

if (params.get('shot')) stageShot(app, params.get('shot'), Number(params.get('seed')) || 7);

let last = performance.now();
let paints = 0;
function frame(now) {
  delta = Math.min(0.05, (now - last) / 1000);
  if (app.frozen === null) app.clock += delta;
  else app.clock = app.frozen;
  last = now;
  step();
  renderer.draw(app);
  paints += 1;
  if (params.get('shot') && paints >= 2) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
