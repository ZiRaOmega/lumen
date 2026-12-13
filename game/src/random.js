// A seeded random source of its own (splitmix32): one seed, one maze, one set of sigils.
export function createRandom(seed) {
  let state = seed >>> 0;
  const random = () => {
    state = (state + 0x9e3779b9) >>> 0;
    let next = state;
    next = Math.imul(next ^ (next >>> 16), 0x21f0aaad) >>> 0;
    next = Math.imul(next ^ (next >>> 15), 0x735a2d97) >>> 0;
    return ((next ^ (next >>> 15)) >>> 0) / 4294967296;
  };
  random.int = (low, high) => low + Math.floor(random() * (high - low + 1));
  random.pick = (list) => list[Math.floor(random() * list.length)];
  random.chance = (share) => random() < share;
  random.shuffle = (list) => {
    const copy = list.slice();
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const other = Math.floor(random() * (index + 1));
      [copy[index], copy[other]] = [copy[other], copy[index]];
    }
    return copy;
  };
  return random;
}
