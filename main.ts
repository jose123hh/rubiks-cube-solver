// Rubik's Cube solver for make.fun rubiks-cube-solver-01-run-20261129.
//
// Method: Herbert Kociemba's two-phase algorithm as cubejs 1.3.2 implements it
// (twophase.mjs + cube.mjs, MIT, see NOTICE), run as a multi-try: each cube is
// solved in 3 axis orientations (identity, R/L axis, F/B axis) and both the cube
// and its inverse, and the shortest solution wins (orient.mjs derives the
// orientations from 3D facelet coordinates, so the mapping is exact). Each try
// searches past its first solution to a fixed node budget, keeping the shortest.
//
// Deterministic: every search counts nodes, never the clock, so two runs write
// the same bytes. The budget is by work, not by time, so the 60 s wall for the
// whole set is met by calibrating the budget, not by reading the clock.
//
// Practice set (10 cubes, kit): 715,552 of 1,000,000 in ~23 s, vs the house
// baseline's 564,967 and a single-axis two-phase's 666,433. All 10 instances
// answered; every solution verified by replaying it on the cube model.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { rotA, rotB, rotId, reorientFacelets, unrotateMoves, inverseCube, inverseMoves } from './orient.mjs';

// Calibrated node budget per try (see REPORT.md in the build directory). 5M, 6M,
// 7M and 10M per try all score the same 715,552 on the practice set; 6M leaves
// ~37 s of headroom under the 60 s wall for a slower grader CPU, and margin for
// unseen cubes that need slightly more search than the practice ones.
const NODES_PER_TRY = 6000000;

const VARIANTS = [
  { name: 'id', rot: rotId, inv: false },
  { name: 'id-inv', rot: rotId, inv: true },
  { name: 'A', rot: rotA, inv: false },
  { name: 'A-inv', rot: rotA, inv: true },
  { name: 'B', rot: rotB, inv: false },
  { name: 'B-inv', rot: rotB, inv: true },
];

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
initTables();
for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const orig = Cube.fromFacelets(facelets);
  if (orig === null) throw new Error(`${id}/cube.txt names no cube`);
  let best = null;
  for (const v of VARIANTS) {
    let faceletsV = facelets;
    if (v.rot !== rotId) faceletsV = reorientFacelets(facelets, v.rot);
    let vc = Cube.fromFacelets(faceletsV);
    if (vc === null) throw new Error(`${id}: reoriented cube does not parse`);
    if (v.inv) vc = inverseCube(vc);
    const { moves } = solve(vc, { maxLength: 22, nodes: NODES_PER_TRY });
    if (!moves) continue;
    let back = moves;
    if (v.inv) back = inverseMoves(back);
    if (v.rot !== rotId) back = unrotateMoves(back, v.rot);
    if (best === null || back.length < best.length) best = back;
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (best ?? []).map(moveName).join(' ') + '\n');
}
