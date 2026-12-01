// Rubik's Cube solver for make.fun rubiks-cube-solver-01-run-20261129.
//
// Method: Herbert Kociemba's two-phase algorithm as cubejs 1.3.2 implements it
// (twophase.mjs + cube.mjs, MIT, see NOTICE), with one change of driver: instead of
// stopping at the first solution of at most 22 moves (the house baseline), this
// driver keeps searching for shorter solutions until a fixed node budget per cube
// is spent. Deterministic: the search counts nodes, never the clock, so two runs
// write the same bytes. The budget is by work, not by time, so the 60 s wall is
// met by calibrating the budget, not by reading the clock.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

// Calibrated node budget per cube (see calibrate.mjs). Total wall for 10 cubes on
// a 1-CPU container stays well under 60 s with margin; table build takes ~2 s.
// 50M nodes scored 670,078 in ~30 s; 40M is nearly as good (~666k) at ~25 s,
// leaving a 2x margin for a slower grader CPU. A timeout scores 0, so margin wins.
const NODES_PER_CUBE = 40000000;

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
initTables();
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const { moves } = solve(cube, { maxLength: 22, nodes: NODES_PER_CUBE });
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (moves ?? []).map(moveName).join(' ') + '\n');
}
