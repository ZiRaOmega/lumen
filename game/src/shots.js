// The scenes behind ?shot=<name>&seed=<n>: each one walks a real floor with the game's own rules and
// then freezes the clock where the frame tells the most. The same seed gives the same frame.
import { distanceField, neighbours } from './maze.js';
import { createLevel, exitBearing, reveal } from './level.js';
import { createRandom } from './random.js';

const ORDER = ['north', 'east', 'south', 'west'];

/** Walks the whole floor, every cell once, as a completionist with a map in hand would. */
function walkEverywhere(level) {
  const seen = new Set([level.player.cell]);
  const stack = [level.player.cell];
  const visit = (cell) => {
    level.player.from = level.player.cell;
    level.player.cell = cell;
    level.player.progress = 1;
    level.trail.push(cell);
    level.steps += 1;
    const shard = level.shards.indexOf(cell);
    if (shard >= 0) {
      level.shards.splice(shard, 1);
      level.shardsHeld += 1;
    }
    if (level.sconces.includes(cell) && !level.litSconces.includes(cell)) level.litSconces.push(cell);
    reveal(level, cell, 1);
    seen.add(cell);
    stack.push(cell);
  };
  while (stack.length) {
    const cell = stack.pop();
    for (const { cell: next } of neighbours(level.maze, cell)) {
      if (seen.has(next)) continue;
      visit(next);
    }
  }
}

/** Walks the floor's own shortest road to `goal`, taking what lies on it as a player would. */
function walkTo(level, goal) {
  const distance = distanceField(level.maze, goal);
  let cell = level.player.cell;
  let guard = 0;
  while (cell !== goal && guard < 400) {
    guard += 1;
    const next = neighbours(level.maze, cell).find(({ cell: other }) => distance[other] < distance[cell]);
    if (!next) break;
    level.player.from = cell;
    level.player.cell = next.cell;
    level.player.progress = 1;
    level.player.facing = 0;
    level.trail.push(next.cell);
    level.steps += 1;
    const shard = level.shards.indexOf(next.cell);
    if (shard >= 0) {
      level.shards.splice(shard, 1);
      level.shardsHeld += 1;
    }
    if (level.sconces.includes(next.cell) && !level.litSconces.includes(next.cell)) level.litSconces.push(next.cell);
    reveal(level, next.cell, 2);
    cell = next.cell;
  }
}

/** A floor with its road already walked: two sigils taken, one sconce lit, the map filled behind. */
function pickedFloor(seed, floor, targets) {
  // a floor whose door and one of its wisps the walk has brought into sight, so the frame tells the story
  for (let trial = 0; trial < 60; trial += 1) {
    const candidate = walkedFloor(seed + trial, floor, targets);
    if (candidate.level.explored[candidate.level.exit] && candidate.level.wisps.some((wisp) => candidate.level.explored[wisp.cell])) return candidate;
  }
  return walkedFloor(seed, floor, targets);
}

function walkedFloor(seed, floor, targets) {
  const random = createRandom(seed);
  let level = createLevel(random, 1);
  for (let index = 1; index < floor; index += 1) level = createLevel(random, level.number + 1);
  const wanted = [];
  if (targets.includes('shard') && level.shards.length) wanted.push(level.shards[0]);
  if (targets.includes('sconce') && level.sconces.length) wanted.push(level.sconces[0]);
  if (targets.includes('shard2') && level.shards.length) wanted.push(level.shards[0]);
  if (targets.includes('door')) {
    const before = neighbours(level.maze, level.exit).find(({ cell }) => cell !== level.player.cell);
    if (before) wanted.push(before.cell);
  }
  for (const goal of wanted) walkTo(level, goal);
  level.time = 24 + floor * 11;
  level.penalty = floor >= 4 ? 5 : 0;
  return { level, random };
}

export function stageShot(app, name, seed) {
  const run = { seed, random: createRandom(seed), levels: [], level: null };
  if (name === 'leadger' || name === 'ledger') {
    run.level = walkedFloor(seed, 5, ['shard']).level;
    run.levels = [
      { time: 52, penalty: 0, steps: 61, shape: '9×7 · 2 sigils' },
      { time: 71, penalty: 5, steps: 88, shape: '11×9 · 2 sigils' },
      { time: 64, penalty: 0, steps: 79, shape: '13×9 · 3 sigils' },
      { time: 82, penalty: 0, steps: 96, shape: '15×11 · 3 sigils' },
      { time: 74, penalty: 5, steps: 91, shape: '17×11 · 4 sigils' },
    ];
    app.screen = 'ledger';
  } else if (name === 'clear') {
    const walked = walkedFloor(seed, 2, ['shard', 'shard2']);
    run.level = walked.level;
    run.level.solved = true;
    run.levels = [{ time: 52, penalty: 0, steps: 61 }];
    app.screen = 'floorclear';
    app.clearAt = 0.2;
  } else if (name === 'map') {
    // a floor walked to its last cell: every sigil taken, the plan complete, the door burning gold
    const walked = walkedFloor(seed, 4, ['shard']);
    walkEverywhere(walked.level);
    walked.level.player.facing = 2;
    run.level = walked.level;
    run.level.time = 96;
    run.level.steps = run.level.trail.length - 1;
    run.levels = [{ time: 52, penalty: 0, steps: 61 }, { time: 71, penalty: 5, steps: 88 }, { time: 64, penalty: 0, steps: 79 }];
    run.screen = 'play';
  } else {
    const floor = 3;
    const walked = pickedFloor(seed, floor, ['shard', 'sconce', 'door']);
    run.level = walked.level;
    run.levels = Array.from({ length: floor - 1 }, (_, index) => ({ time: 48 + index * 14, penalty: index % 3 === 2 ? 5 : 0, steps: 55 + index * 17 }));
    run.screen = 'play';
  }
  app.run = run;
  app.screen = run.screen ?? app.screen;
  app.bearing = exitBearing(run.level);
  app.frozen = name === 'clear' ? 1.6 : 1.2;
}
