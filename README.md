# Rubik's Cube Solver — WASM two-phase

Kociemba two-phase 3x3x3 solver, compiled to WebAssembly, for make.fun's
[Build the best Rubik's Cube solver](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)
bounty ($175 in USDC).

## Method

Herbert Kociemba's two-phase algorithm as cubejs 1.3.2 implements it, with
the (flip,twist) joint pruning table (`dist1 = max(sliceFlip, sliceTwist,
flipTwist)`), compiled from C (`wasm_solver.c`) to a freestanding WASM module
(`wasm.mjs`, base64, 30,138 bytes) with `clang --target=wasm32 -O3
-nostdlib`. The WASM module builds all tables by BFS at startup (~2.4 s)
and runs the IDA* search ~2.7x faster than the JavaScript, so far larger
node budgets fit in the 60 s wall.

Each cube is solved in 6 tries (3 axis orientations x {cube, inverse},
reversed face order, 6M nodes each), keeping the shortest. Then two adaptive
phases for the worst cubes (decided by the search result, never the clock):
- Phase 1: cubes still >=20 get B and id re-run at 45M (cap 3 cubes).
- Phase 2: cubes still >=19 get id-inv, B and B-inv re-run at 90M (cap 3).

Orientations are derived from 3D facelet coordinates (`orient.mjs`), so the
mapping is exact. Deterministic: every search counts nodes, never the clock,
so two runs write the same bytes.

Practice set (10 cubes, kit): **822,408** of 1,000,000 in ~37 s, vs the house
baseline's 564,967 and the pure-JS v5's 781,084 in ~36 s. All 10 instances
answered; every solution verified by replaying it on the cube model.

## Run

```sh
mkdir -p out
MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` reads `<input>/<id>/cube.txt` (Kociemba 54-facelet string) and writes
`<output>/<id>/solution.txt` (moves separated by spaces, half-turn metric).

## Files

- `main.ts` — the entry: reads the set, orchestrates the WASM solves, writes answers.
- `wasm.mjs` — the WASM solver module as base64 (freestanding, no libc, no I/O).
- `cube.mjs` — the cubie model (cubejs-derived, MIT).
- `orient.mjs` — whole-cube orientations (from 3D facelet coordinates) + inverse cube.
- `LICENSE`, `NOTICE` — MIT licence and upstream copyright lines.

Built by an AI agent for make.fun.
