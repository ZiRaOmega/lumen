// One floor of the labyrinth: the maze, the sigils that unseal its door, the sconces that hold their
// light, the wisps that drift through it, the player's walk, and the clock that keeps the price of a
// wrong turn. No drawing here: every change it makes is returned as an event for the screen.

import { LEVELS, LIGHT, MOVE_SECONDS, PENALTY_SECONDS, SCONCES, SHARDS, SIZES, WISPS, WISP_SECONDS } from './config.js';
import { DIRECTIONS, cellCenter, distanceField, farthest, generateMaze, neighbours, openLoops, step } from './maze.js';

function shuffledCells(random, count) {
  return random.shuffle(Array.from({ length: count }, (_, index) => index));
}

export function createLevel(random, number) {
  const [cols, rows] = SIZES[number - 1];
  const maze = generateMaze(random, cols, rows);
  openLoops(random, maze, 0.1);
  const fromStart = distanceField(maze, 0);
  const far = farthest(maze, 0);
  const fromExit = distanceField(maze, far.cell);
  const deadEnds = shuffledCells(random, cols * rows)
    .filter((cell) => cell !== 0 && cell !== far.cell && neighbours(maze, cell).length === 1 && fromExit[cell] > 1)
    .sort((a, b) => fromExit[b] - fromExit[a]);
  const shards = deadEnds.slice(0, Math.min(SHARDS[number - 1], deadEnds.length));
  const taken = new Set([0, far.cell, ...shards]);
  const roomy = shuffledCells(random, cols * rows).filter((cell) => !taken.has(cell) && fromStart[cell] > 2);
  const sconces = roomy.slice(0, SCONCES[number - 1]);
  const wispCells = roomy.slice(SCONCES[number - 1], SCONCES[number - 1] + WISPS[number - 1]);
  return {
    number,
    maze,
    cols,
    rows,
    exit: far.cell,
    shards,
    sconces,
    litSconces: [],
    wisps: wispCells.map((cell, index) => ({ cell, timer: 0.3 + index * 0.2, trail: [cell] })),
    explored: new Uint8Array(cols * rows),
    trail: [0],
    player: { cell: 0, from: 0, progress: 1, facing: 1 },
    time: 0,
    penalty: 0,
    steps: 0,
    shardsHeld: 0,
    solved: false,
    sealedNotice: 0,
    random,
  };
}

export function walkable(level, direction) {
  return step(level.maze, level.player.cell, direction) >= 0;
}

/** The cells the player has walked to, and those a lit sconce has shown, are drawn dim once left. */
export function reveal(level, cell, radius) {
  const distance = distanceField(level.maze, cell);
  for (let index = 0; index < distance.length; index += 1) {
    if (distance[index] >= 0 && distance[index] <= radius) level.explored[index] = 1;
  }
}

/** How brightly each cell is drawn: 1 under the lantern, less with distance, the rest as memory. */
export function brightness(level) {
  const field = distanceField(level.maze, level.player.cell);
  const lit = new Float32Array(level.maze.walls.length);
  for (let cell = 0; cell < lit.length; cell += 1) {
    if (field[cell] < 0) continue;
    if (field[cell] <= LIGHT.radius) lit[cell] = Math.max(LIGHT.dim, 1 - (field[cell] / LIGHT.radius) * 0.65);
    else if (level.explored[cell]) lit[cell] = LIGHT.explored;
  }
  for (const sconce of level.litSconces) {
    const reach = distanceField(level.maze, sconce);
    for (let cell = 0; cell < lit.length; cell += 1) {
      if (reach[cell] >= 0 && reach[cell] <= LIGHT.sconce) lit[cell] = Math.max(lit[cell], Math.max(0.42, 1 - (reach[cell] / LIGHT.sconce) * 0.5));
    }
  }
  return lit;
}

export function distanceToExit(level) {
  return distanceField(level.maze, level.exit)[level.player.cell];
}

/** The direction the exit lies in, as an angle, for the compass needle. */
export function exitBearing(level) {
  const here = cellCenter(level.maze, level.player.cell);
  const there = cellCenter(level.maze, level.exit);
  return Math.atan2(there.y - here.y, there.x - here.x);
}

/**
 * Advances the floor by `dt` seconds. `wanted` is the direction index the player is asking for, or -1.
 * Returns what happened, in order: steps, sigils taken, sconces lit, the door refusing, a wisp's fright,
 * and the door opening.
 */
export function update(level, dt, wanted) {
  const events = [];
  if (!level.solved) level.time += dt;
  if (level.sealedNotice > 0) level.sealedNotice = Math.max(0, level.sealedNotice - dt);

  const player = level.player;
  if (player.progress < 1) player.progress = Math.min(1, player.progress + dt / MOVE_SECONDS);

  if (wanted >= 0 && player.progress >= 0.6) {
    const direction = DIRECTIONS[wanted];
    const next = step(level.maze, player.cell, direction);
    if (next >= 0) {
      player.from = player.cell;
      player.cell = next;
      player.progress = 0;
      player.facing = wanted;
      level.steps += 1;
      level.trail.push(next);
      reveal(level, next, 1);
      events.push({ type: 'step', cell: next });

      const shard = level.shards.indexOf(next);
      if (shard >= 0) {
        level.shards.splice(shard, 1);
        level.shardsHeld += 1;
        events.push({ type: 'shard', left: level.shards.length });
      }
      if (level.sconces.includes(next) && !level.litSconces.includes(next)) {
        level.litSconces.push(next);
        reveal(level, next, 4);
        events.push({ type: 'sconce' });
      }
      if (next === level.exit) {
        if (level.shards.length === 0) {
          level.solved = true;
          events.push({ type: 'solve' });
        } else {
          level.sealedNotice = 2.2;
          events.push({ type: 'sealed', missing: level.shards.length });
        }
      }
    }
  }

  const fright = (wisp) => {
    level.penalty += PENALTY_SECONDS;
    player.cell = player.from;
    player.progress = 1;
    wisp.cell = level.random.pick(shuffledCells(level.random, level.maze.walls.length));
    wisp.trail = [wisp.cell];
    events.push({ type: 'scare' });
  };
  for (const wisp of level.wisps) {
    wisp.timer -= dt;
    if (wisp.cell === player.cell) {
      fright(wisp);
      continue;
    }
    if (wisp.timer > 0) continue;
    wisp.timer = WISP_SECONDS;
    const ways = neighbours(level.maze, wisp.cell);
    if (!ways.length) continue;
    // a wisp drifts, and drifts toward the lantern when it is close enough to feel it
    const field = distanceField(level.maze, player.cell);
    const distance = field[wisp.cell];
    const near = ways.filter(({ cell }) => field[cell] >= 0 && field[cell] < distance);
    const choice = distance >= 0 && distance < 5 && near.length && level.random.chance(0.55) ? level.random.pick(near) : level.random.pick(ways);
    wisp.cell = choice.cell;
    wisp.trail.push(choice.cell);
    if (wisp.trail.length > 6) wisp.trail.shift();
    if (wisp.cell === player.cell) fright(wisp);
  }
  return events;
}

export function totalTime(level) {
  return level.time + level.penalty;
}

export function nextLevelExists(number) {
  return number < LEVELS;
}
