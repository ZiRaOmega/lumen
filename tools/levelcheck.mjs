// Checks the mazes rather than the pictures: every floor must be walkable end to end, its sigils and
// sconces reachable, its walls closed on both sides, and the door only behind all its sigils.
// Run: node tools/levelcheck.mjs [how many seeds]

import assert from 'node:assert/strict';
import { createRandom } from '../game/src/random.js';
import { DIRECTIONS, distanceField, neighbours, step } from '../game/src/maze.js';
import { createLevel, update } from '../game/src/level.js';
import { LEVELS, SIZES } from '../game/src/config.js';

const seeds = Number(process.argv[2]) || 200;
const opposite = (index) => DIRECTIONS[(index + 2) % 4];
let floors = 0;

for (let seed = 1; seed <= seeds; seed += 1) {
  for (let number = 1; number <= LEVELS; number += 1) {
    const level = createLevel(createRandom(seed * 31 + number), number);
    const { maze } = level;
    assert.equal(maze.cols, SIZES[number - 1][0], `seed ${seed} floor ${number}: wrong width`);
    assert.equal(maze.rows, SIZES[number - 1][1], `seed ${seed} floor ${number}: wrong height`);
    const fromStart = distanceField(maze, 0);
    const fromExit = distanceField(maze, level.exit);
    for (let cell = 0; cell < maze.walls.length; cell += 1) {
      assert.ok(fromStart[cell] >= 0, `seed ${seed} floor ${number}: cell ${cell} cannot be reached`);
      assert.ok(fromExit[cell] >= 0, `seed ${seed} floor ${number}: cell ${cell} cannot reach the door`);
      DIRECTIONS.forEach((direction, index) => {
        const next = step(maze, cell, direction);
        if (next < 0) return;
        assert.equal(step(maze, next, opposite(index)), cell, `seed ${seed} floor ${number}: the wall between ${cell} and ${next} is one-sided`);
      });
    }
    assert.notEqual(level.exit, 0, 'the door stands on the entrance');
    assert.ok(fromStart[level.exit] >= 4, `seed ${seed} floor ${number}: the door is only ${fromStart[level.exit]} steps in`);
    assert.ok(level.shards.length >= 1, `seed ${seed} floor ${number}: no sigil to find`);
    for (const shard of level.shards) assert.ok(fromStart[shard] >= 2, `seed ${seed} floor ${number}: a sigil sits on the doorstep`);
    for (const sconce of level.sconces) assert.ok(!level.shards.includes(sconce), `seed ${seed} floor ${number}: a sigil hides under a sconce`);
    assert.equal(new Set([...level.shards, ...level.sconces]).size, level.shards.length + level.sconces.length, `seed ${seed} floor ${number}: two things share a cell`);
    floors += 1;
  }
}

// the door refuses the step that carries a missing sigil, and opens the one that carries the last
{
  const level = createLevel(createRandom(99), 2);
  const door = level.exit;
  const approach = neighbours(level.maze, door)[0];
  const index = DIRECTIONS.findIndex((direction) => step(level.maze, approach.cell, direction) === door);
  assert.ok(index >= 0, 'no road leads into the door');
  const arrive = () => {
    level.player.cell = approach.cell;
    level.player.from = approach.cell;
    level.player.progress = 1;
    return update(level, 0.016, index);
  };
  level.shards = [0];
  level.shardsHeld = 0;
  level.solved = false;
  const sealed = arrive();
  assert.ok(sealed.some((event) => event.type === 'sealed'), 'the door did not refuse a walker short of sigils');
  assert.ok(!level.solved, 'the door opened with a sigil still lost');
  level.shards = [];
  level.shardsHeld = 1;
  level.player.cell = approach.cell;
  level.player.from = approach.cell;
  level.player.progress = 1;
  const opened = update(level, 0.016, index);
  assert.ok(opened.some((event) => event.type === 'solve'), 'the door did not open with every sigil in hand');
  assert.ok(level.solved, 'the door stayed shut with every sigil in hand');
}

// a wisp's fright costs time and sends the walker back the way it came
{
  const level = createLevel(createRandom(7), 3);
  assert.ok(level.wisps.length > 0, 'this floor was expected to hold a wisp');
  const wisp = level.wisps[0];
  level.player.cell = wisp.cell;
  level.player.from = 0;
  level.player.progress = 1;
  const before = level.penalty;
  wisp.timer = 0;
  const events = update(level, 0.016, -1);
  assert.ok(events.some((event) => event.type === 'scare'), 'a wisp on the walker frightened nobody');
  assert.ok(level.penalty > before, 'the fright cost no time');
  assert.equal(level.player.cell, 0, 'the walker was not sent back');
}

console.log(`ok   ${floors} floors across ${seeds} seeds: reachable, walled on both sides, a door worth finding`);
