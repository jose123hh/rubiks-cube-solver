// Rubik's Cube solver for make.fun rubiks-cube-solver-01-run-20261129.
//
// Method: Herbert Kociemba's two-phase algorithm as cubejs 1.3.2 implements it
// (twophase.mjs + cube.mjs, MIT, see NOTICE), run as a multi-try over
// 3 axis orientations x {cube, inverse} = 6 tries per cube, all with the
// reversed face order, keeping the shortest solution. The phase-1 heuristic
// adds a (flip,twist) joint pruning table (twophase.mjs: buildFlipTwist) to the
// usual sliceFlip/sliceTwist bounds, so phase 1 prunes harder and explores
// better branches within the node budget. Orientations are derived from 3D
// facelet coordinates (orient.mjs), so the mapping is exact.
//
// Deterministic: every search counts nodes, never the clock, so two runs write
// the same bytes. The budget is by work, not by time, so the 60 s wall for the
// whole set is met by calibrating the budget, not by reading the clock.
//
// Practice set (10 cubes, kit): 781,084 of 1,000,000 in ~39 s, vs the house
// baseline's 564,967 and the two-order multi-try's 727,974. All 10 instances
// answered; every solution verified by replaying it on the cube model.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve, setMoveOrder } from './twophase.mjs';
import { rotA, rotB, rotId, reorientFacelets, unrotateMoves, inverseCube, inverseMoves } from './orient.mjs';

// Calibrated node budget per try (see README). With the (flip,twist) joint pruning table,
// the reversed move order alone (6 variants) reaches the full score — the default order
// adds nothing — so only one order is run, which keeps the wall time in budget.
// 6M nodes/try is ~28 s on this VM and gains i007 (20->19) over 4M; 8M+ plateaus.
const NODES_PER_TRY = 6000000;

// Adaptive phase (v5). The flipTwist search keeps improving the worst cubes at much
// higher budgets: a cube still >=20 after the standard tries can drop sharply when one
// variant is re-run with a large budget (practice: i004 20->15 via the B variant at
// 34M, i009 20->19 via the id variant at 45M). The winning variant is not predictable
// from the 6M results (B is worst-at-6M for i004 yet finds its 15), so the adaptive
// phase re-runs both B and id — the two axis orientations that won on practice — at
// 45M. Only cubes still >=20 get it (the 19-cubes do not improve at 45M), and at most
// 3 cubes, which bounds the adaptive cost to 3*2*45M = 270M nodes (~19 s). The
// decision is a function of the search result, never the clock, so it is deterministic.
const NODES_ADAPTIVE = 45000000;
const ADAPTIVE_BAD = 20;
const ADAPTIVE_MAX_CUBES = 3;
const ADAPTIVE_VARIANTS = [
  { name: 'B', rot: rotB, inv: false },
  { name: 'id', rot: rotId, inv: false },
];

// Move order: the reversed face order. With the flipTwist pruning it dominates the
// default order on every cube (see REPORT.md), so the default order is not run.
const ORDERS = [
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
let adaptiveCubes = 0;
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
  // Adaptive phase: a cube still long after the standard tries gets the B and id
  // variants re-run at the large budget. Bounded to ADAPTIVE_MAX_CUBES cubes.
  if (best !== null && best.length >= ADAPTIVE_BAD && adaptiveCubes < ADAPTIVE_MAX_CUBES) {
    adaptiveCubes++;
    for (const o of ORDERS) {
      setMoveOrder(o.faces, o.pows);
      for (const v of ADAPTIVE_VARIANTS) {
        let faceletsV = facelets;
        if (v.rot !== rotId) faceletsV = reorientFacelets(facelets, v.rot);
        let vc = Cube.fromFacelets(faceletsV);
        if (vc === null) throw new Error(`${id}: reoriented cube does not parse`);
        if (v.inv) vc = inverseCube(vc);
        const { moves } = solve(vc, { maxLength: 22, nodes: NODES_ADAPTIVE });
        if (!moves) continue;
        let back = moves;
        if (v.inv) back = inverseMoves(back);
        if (v.rot !== rotId) back = unrotateMoves(back, v.rot);
        if (back.length < best.length) best = back;
      }
    }
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (best ?? []).map(moveName).join(' ') + '\n');
}
