// Rubik's Cube solver for make.fun rubiks-cube-solver-01-run-20261129.
//
// Method: Herbert Kociemba's two-phase algorithm with the (flip,twist) joint
// pruning table, compiled to WebAssembly from C (wasm_solver.c) for speed.
// The WASM module (wasm.mjs, base64) does the table building and the IDA*
// search; this file keeps the orchestration: 6 tries per cube (3 axis
// orientations x {cube, inverse}, reversed face order), plus two adaptive
// phases for the worst cubes. Orientations are derived from 3D facelet
// coordinates (orient.mjs).
//
// Deterministic: every search counts nodes, never the clock, so two runs write
// the same bytes. The budget is by work, not by time.
//
// Practice set (10 cubes, kit): 822,408 of 1,000,000 in ~37 s (WASM), vs the
// house baseline's 564,967 and the pure-JS v5's 781,084 in ~36 s. All 10
// instances answered; every solution verified by replaying it on the cube model.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { rotA, rotB, rotId, reorientFacelets, unrotateMoves, inverseCube, inverseMoves } from './orient.mjs';
import { WASM_B64 } from './wasm.mjs';

// Calibrated node budget per try (v5 base, verified). WASM runs ~2.7x faster
// than the JS, so the same work takes far less wall time.
const NODES_PER_TRY = 6000000;

// Adaptive phase 1 (v5). A cube still >=20 after the standard tries gets the
// B and id variants re-run at 45M. Only cubes still >=20 get it, at most 3,
// bounding the cost to 3*2*45M = 270M nodes.
const NODES_ADAPTIVE = 45000000;
const ADAPTIVE_BAD = 20;
const ADAPTIVE_MAX_CUBES = 3;
const ADAPTIVE_VARIANTS = [
  { name: 'B', rot: rotB, inv: false },
  { name: 'id', rot: rotId, inv: false },
];

// Adaptive phase 2 (v6). A cube still >=19 after phase 1 gets three variants
// re-run at 90M: id-inv, B and B-inv. These are the variants that win at high
// budget on the practice set (i006 id-inv 60M, i007 B 90M, i008 B-inv 90M);
// the winning variant is not predictable from low-budget results, so a
// diverse 3-variant subset is run. At most 3 cubes (first in input order),
// bounding the cost to 3*3*90M = 810M nodes.
const NODES_ADAPTIVE2 = 90000000;
const ADAPTIVE2_BAD = 19;
const ADAPTIVE2_MAX_CUBES = 3;
const ADAPTIVE2_VARIANTS = [
  { name: 'id-inv', rot: rotId, inv: true },
  { name: 'B', rot: rotB, inv: false },
  { name: 'B-inv', rot: rotB, inv: true },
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

// Instantiate the WASM solver (synchronous; no network, no clock).
const wasmModule = new WebAssembly.Module(Buffer.from(WASM_B64, 'base64'));
const instance = new WebAssembly.Instance(wasmModule, {});
const exp = instance.exports;
const mem = exp.memory;
exp.wasm_init();
const fptr = exp.wasm_facelets_buf();
const mptr = exp.wasm_moves_buf();
const fview = new Uint8Array(mem.buffer, fptr, 54);

/** Solve the cube named by `facelets` with a node budget; move numbers or null. */
function solveFacelets(facelets, nodes) {
  fview.set(Buffer.from(facelets, 'ascii'));
  const len = exp.wasm_solve(fptr, BigInt(nodes), 22, mptr);
  if (len < 0) return null;
  return Array.from(new Uint8Array(mem.buffer, mptr, len));
}

/** Solve one variant of a cube (facelets + rotation + inverse) and map the
 *  moves back to the original frame; returns move numbers or null. */
function solveVariant(facelets, v, nodes) {
  let faceletsV = facelets;
  if (v.rot !== rotId) faceletsV = reorientFacelets(facelets, v.rot);
  let vc = Cube.fromFacelets(faceletsV);
  if (vc === null) throw new Error(`reoriented cube does not parse`);
  if (v.inv) vc = inverseCube(vc);
  const moves = solveFacelets(vc.toFacelets(), nodes);
  if (!moves) return null;
  let back = moves;
  if (v.inv) back = inverseMoves(back);
  if (v.rot !== rotId) back = unrotateMoves(back, v.rot);
  return back;
}

let adaptiveCubes = 0;
let adaptive2Cubes = 0;
for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const orig = Cube.fromFacelets(facelets);
  if (orig === null) throw new Error(`${id}/cube.txt names no cube`);
  let best = null;
  for (const v of VARIANTS) {
    const back = solveVariant(facelets, v, NODES_PER_TRY);
    if (!back) continue;
    if (best === null || back.length < best.length) best = back;
  }
  // Adaptive phase 1 (v5): cubes still >=20 get B and id at 45M.
  if (best !== null && best.length >= ADAPTIVE_BAD && adaptiveCubes < ADAPTIVE_MAX_CUBES) {
    adaptiveCubes++;
    for (const v of ADAPTIVE_VARIANTS) {
      const back = solveVariant(facelets, v, NODES_ADAPTIVE);
      if (!back) continue;
      if (back.length < best.length) best = back;
    }
  }
  // Adaptive phase 2 (v6): cubes still >=19 get id-inv, B, B-inv at 90M.
  if (best !== null && best.length >= ADAPTIVE2_BAD && adaptive2Cubes < ADAPTIVE2_MAX_CUBES) {
    adaptive2Cubes++;
    for (const v of ADAPTIVE2_VARIANTS) {
      const back = solveVariant(facelets, v, NODES_ADAPTIVE2);
      if (!back) continue;
      if (back.length < best.length) best = back;
    }
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (best ?? []).map(moveName).join(' ') + '\n');
}
