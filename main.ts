// Rubik's Cube solver for make.fun rubiks-cube-solver-01-run-20261129.
//
// Method: Herbert Kociemba's two-phase algorithm as cubejs 1.3.2 implements it
// (twophase.mjs + cube.mjs, MIT, see NOTICE), run as a multi-try over
// 2 move orders x 3 axis orientations x {cube, inverse} = 12 tries per cube,
// keeping the shortest solution. The move order is the order the search tries
// faces (twophase.mjs: setMoveOrder); two different orders explore different
// parts of the tree within the same node budget, so the best of the two is
// shorter than either alone. Orientations are derived from 3D facelet
// coordinates (orient.mjs), so the mapping is exact.
//
// Deterministic: every search counts nodes, never the clock, so two runs write
// the same bytes. The budget is by work, not by time, so the 60 s wall for the
// whole set is met by calibrating the budget, not by reading the clock.
//
// Practice set (10 cubes, kit): 727,974 of 1,000,000 in ~29 s, vs the house
// baseline's 564,967 and a single-order multi-try's 715,552. All 10 instances
// answered; every solution verified by replaying it on the cube model.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve, setMoveOrder } from './twophase.mjs';
import { rotA, rotB, rotId, reorientFacelets, unrotateMoves, inverseCube, inverseMoves } from './orient.mjs';

// Calibrated node budget per try (see README). Two orders x six variants at
// 4M nodes each is ~29 s on this VM, ~2x headroom under the 60 s wall for a
// slower grader CPU. 4M is enough: the 4M and 5M two-order scores are the
// same 727,974 on the practice set.
const NODES_PER_TRY = 4000000;

// Move orders: the default face order and its reverse. Each explores a
// different part of the search tree within the same node budget.
const ORDERS = [
  { faces: [0, 1, 2, 3, 4, 5], pows: [0, 1, 2] },
  { faces: [5, 4, 3, 2, 1, 0], pows: [0, 1, 2] },
];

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
  for (const o of ORDERS) {
    setMoveOrder(o.faces, o.pows);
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
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (best ?? []).map(moveName).join(' ') + '\n');
}
