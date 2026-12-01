// Whole-cube orientations + inverse cube, for multi-try solving (NOT part of the entry
// unless adopted). Rotations are derived from 3D facelet coordinates, so the mapping
// is exact. Faces: U=0, R=1, F=2, D=3, L=4, B=5 (FACES order in cube.mjs).
import { Cube } from './cube.mjs';

export const FACES = 'URFDLB';

// Facelet (face, r, c) -> 3D position and outward normal, from the net in cube.mjs
// (each face read row by row as seen from outside, U up for R/F/L/B, F at the bottom
// of U's picture and at the top of D's).
function faceletCoord(face, r, c) {
  switch (face) {
    case 0: return { p: [c - 1, 1, r - 1], n: [0, 1, 0] };   // U
    case 1: return { p: [1, 1 - r, 1 - c], n: [1, 0, 0] };   // R
    case 2: return { p: [c - 1, 1 - r, 1], n: [0, 0, 1] };   // F
    case 3: return { p: [c - 1, -1, 1 - r], n: [0, -1, 0] }; // D
    case 4: return { p: [-1, 1 - r, c - 1], n: [-1, 0, 0] }; // L
    case 5: return { p: [1 - c, 1 - r, -1], n: [0, 0, -1] }; // B
    default: throw new Error('bad face');
  }
}

const COORDS = [];
for (let f = 0; f < 6; f++) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) COORDS.push(faceletCoord(f, r, c));
const keyOf = (p, n) => `${p[0]},${p[1]},${p[2]}|${n[0]},${n[1]},${n[2]}`;
const INDEX_BY_KEY = new Map(COORDS.map((co, i) => [keyOf(co.p, co.n), i]));

/** A 3D rotation as [fn] mapping [x,y,z] -> [x',y',z']. Returns {perm, faceInv}. */
function makeRotation(rot) {
  const perm = new Array(54);
  for (let i = 0; i < 54; i++) {
    const { p, n } = COORDS[i];
    const p2 = rot(p);
    const n2 = rot(n);
    const j = INDEX_BY_KEY.get(keyOf(p2, n2));
    if (j === undefined) throw new Error('rotation does not map facelets onto facelets');
    perm[i] = j;
  }
  // Face map: original face f -> rotated face g (normal of f maps to normal of g).
  const normals = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];
  const faceOf = new Map(normals.map((n, f) => [keyOf(n, n), f]));
  const faceFwd = new Array(6);
  for (let f = 0; f < 6; f++) {
    const n2 = rot(normals[f]);
    faceFwd[f] = faceOf.get(keyOf(n2, n2));
  }
  // faceInv[g] = original face f with R(f) = g (for mapping moves back).
  const faceInv = new Array(6);
  for (let f = 0; f < 6; f++) faceInv[faceFwd[f]] = f;
  return { perm, faceInv, faceFwd };
}

// rotA: 90 deg about the F-B axis; R -> U (so the R/L axis becomes the U/D axis).
export const rotA = makeRotation(([x, y, z]) => [-y, x, z]);
// rotB: 90 deg about the R-L axis; F -> U (so the F/B axis becomes the U/D axis).
export const rotB = makeRotation(([x, y, z]) => [x, z, -y]);
export const rotId = makeRotation(([x, y, z]) => [x, y, z]);

/** The facelet string of the cube rotated by `rot` (perm[i] = new index of facelet i). */
export function rotateFacelets(s, rot) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[rot.perm[i]] = s[i];
  return out.join('');
}

/**
 * The facelet string of the cube in the rotated frame: permute positions AND relabel
 * letters by the face map, so every face's centre is its own letter and the string
 * parses with Cube.fromFacelets. Solving this string with the standard solver and
 * mapping the moves back with unrotateMoves solves the original cube.
 */
export function reorientFacelets(s, rot) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) {
    out[rot.perm[i]] = FACES[rot.faceFwd[FACES.indexOf(s[i])]];
  }
  return out.join('');
}

/** Map a move list from the rotated frame back to the original frame (same powers). */
export function unrotateMoves(moves, rot) {
  return moves.map((m) => rot.faceInv[(m / 3) | 0] * 3 + (m % 3));
}

/** The inverse cube C^-1: C then C^-1 (and C^-1 then C) is solved. */
export function inverseCube(cube) {
  const cp = new Array(8);
  const co = new Array(8);
  const ep = new Array(12);
  const eo = new Array(12);
  for (let i = 0; i < 8; i++) {
    cp[cube.cp[i]] = i;
    co[cube.cp[i]] = (3 - cube.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    ep[cube.ep[i]] = i;
    eo[cube.ep[i]] = cube.eo[i];
  }
  return new Cube({ cp, co, ep, eo });
}

/** The inverse of a move list: reverse order, invert each move's power (0<->2, 1 stays). */
export function inverseMoves(moves) {
  return moves.slice().reverse().map((m) => (m / 3 | 0) * 3 + (m % 3 === 0 ? 2 : m % 3 === 2 ? 0 : 1));
}
