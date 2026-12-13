// Every number the maze plays by: the sizes of its five levels, its light, its palette.
export const VIEW = { width: 1280, height: 720 };
export const CELL = 64;
export const LEVELS = 5;
export const SIZES = [[9, 7], [11, 9], [13, 9], [15, 11], [17, 11]];
export const SHARDS = [2, 2, 3, 3, 4];
export const WISPS = [0, 1, 1, 2, 2];
export const SCONCES = [2, 2, 3, 3, 3];
export const LOOPS = 0.1;
export const MOVE_SECONDS = 0.135;
export const WISP_SECONDS = 0.62;
export const PENALTY_SECONDS = 5;
export const LIGHT = { radius: 4.6, sconce: 4.6, dim: 0.34, explored: 0.52 };
export const SAVE_KEY = 'lumen.run.v1';
export const PALETTE = {
  ink: '#f6ecdb', dim: '#b3a894', wall: '#413e4c', wallTop: '#8b7f8f', floor: '#191821', floorLine: '#26232f',
  amber: '#ffc46b', flame: '#ff9a3c', teal: '#63ecd4', gold: '#ffd166', blood: '#ff5a6e', night: '#04050a',
};
export const FONT = {
  ui: '"Lato", "Segoe UI", "Helvetica Neue", system-ui, sans-serif',
  title: '"DejaVu Serif", "Liberation Serif", Georgia, serif',
};
