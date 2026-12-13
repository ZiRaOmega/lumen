// The maze itself: cells and the walls between them, carved by a backtracker, opened into loops,
// and measured with a breadth-first walk so every distance here is a distance the player can walk.

export const NORTH = 1;
export const EAST = 2;
export const SOUTH = 4;
export const WEST = 8;

export const DIRECTIONS = [
  { wall: NORTH, dx: 0, dy: -1, opposite: SOUTH, name: 'north' },
  { wall: EAST, dx: 1, dy: 0, opposite: WEST, name: 'east' },
  { wall: SOUTH, dx: 0, dy: 1, opposite: NORTH, name: 'south' },
  { wall: WEST, dx: -1, dy: 0, opposite: EAST, name: 'west' },
];

export function generateMaze(random, cols, rows) {
  const walls = new Uint8Array(cols * rows).fill(NORTH | EAST | SOUTH | WEST);
  const seen = new Uint8Array(cols * rows);
  const stack = [0];
  seen[0] = 1;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const x = cell % cols;
    const y = Math.floor(cell / cols);
    const open = DIRECTIONS.filter((direction) => {
      const nx = x + direction.dx;
      const ny = y + direction.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && seen[ny * cols + nx] === 0;
    });
    if (open.length === 0) {
      stack.pop();
      continue;
    }
    const direction = random.pick(open);
    const next = (y + direction.dy) * cols + (x + direction.dx);
    walls[cell] &= ~direction.wall;
    walls[next] &= ~direction.opposite;
    seen[next] = 1;
    stack.push(next);
  }
  return { cols, rows, walls };
}

export function isOpen(maze, cell, direction) {
  return (maze.walls[cell] & direction.wall) === 0;
}

export function step(maze, cell, direction) {
  const x = cell % maze.cols;
  const y = Math.floor(cell / maze.cols);
  const nx = x + direction.dx;
  const ny = y + direction.dy;
  if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) return -1;
  if (!isOpen(maze, cell, direction)) return -1;
  return ny * maze.cols + nx;
}

export function neighbours(maze, cell) {
  const out = [];
  for (const direction of DIRECTIONS) {
    const next = step(maze, cell, direction);
    if (next >= 0) out.push({ cell: next, direction });
  }
  return out;
}

/** A perfect maze is one road through every cell; a few walls come out so a wrong turn can be undone. */
export function openLoops(random, maze, share) {
  for (let cell = 0; cell < maze.walls.length; cell += 1) {
    const x = cell % maze.cols;
    const y = Math.floor(cell / maze.cols);
    for (const direction of [EAST, SOUTH]) {
      const nx = x + direction.dx;
      const ny = y + direction.dy;
      if (nx >= 0 && ny >= 0 && nx < maze.cols && ny < maze.rows && random.chance(share)) {
        const next = ny * maze.cols + nx;
        maze.walls[cell] &= ~direction.wall;
        maze.walls[next] &= ~direction.opposite;
      }
    }
  }
}

/** Steps from `origin` to every cell, through open walls; -1 where nothing reaches. */
export function distanceField(maze, origin) {
  const distance = new Int32Array(maze.walls.length).fill(-1);
  distance[origin] = 0;
  const queue = [origin];
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    for (const { cell: next } of neighbours(maze, cell)) {
      if (distance[next] >= 0) continue;
      distance[next] = distance[cell] + 1;
      queue.push(next);
    }
  }
  return distance;
}

/** The cell farthest from `origin` by the walked distance, with that distance. */
export function farthest(maze, origin) {
  const distance = distanceField(maze, origin);
  let best = origin;
  for (let cell = 0; cell < distance.length; cell += 1) if (distance[cell] > distance[best]) best = cell;
  return { cell: best, distance: distance[best] };
}

export function cellCenter(maze, cell) {
  return { x: (cell % maze.cols) + 0.5, y: Math.floor(cell / maze.cols) + 0.5 };
}

/** The first step of the shortest road from `cell` to `goal`, as a direction index, or -1. */
export function toward(maze, cell, goal) {
  const distance = distanceField(maze, goal);
  let best = -1;
  let bestDistance = distance[cell];
  for (let index = 0; index < DIRECTIONS.length; index += 1) {
    const next = step(maze, cell, DIRECTIONS[index]);
    if (next >= 0 && distance[next] >= 0 && (bestDistance < 0 || distance[next] < bestDistance)) {
      bestDistance = distance[next];
      best = index;
    }
  }
  return best;
}
