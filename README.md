# Rubik's Cube Solver

Kociemba two-phase 3x3x3 solver, multi-try over move orders and orientations,
for make.fun's
[Build the best Rubik's Cube solver](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)
bounty ($175 in USDC).

## Method

Herbert Kociemba's two-phase algorithm as cubejs 1.3.2 implements it
(`twophase.mjs` + `cube.mjs`, MIT, see `NOTICE`), run as a multi-try: each
cube is solved under 2 move orders x 3 axis orientations (identity, R/L axis,
F/B axis) x {cube, inverse} — 12 tries — and the shortest solution wins.

- The **move order** is the order the search tries faces. Two different orders
  explore different parts of the tree within the same node budget, so the best
  of the two is shorter than either alone (the reversed face order alone finds
  a 17-move solution for one practice cube where the default order finds 19).
- The **orientations** are derived from 3D facelet coordinates (`orient.mjs`),
  so the mapping is exact.
- Each try searches past its first solution to a fixed node budget (4,000,000),
  keeping the shortest.

Deterministic: every search counts nodes, never the clock, so two runs write
the same bytes. The budget is by work, not by time.

Practice set (10 cubes, kit): **727,974** of 1,000,000 in ~29 s, vs the house
baseline's 564,967 and a single-order multi-try's 715,552. All 10 instances
answered; every solution verified by replaying it on the cube model.

## Run

```sh
mkdir -p out
MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` reads `<input>/<id>/cube.txt` (Kociemba 54-facelet string) and writes
`<output>/<id>/solution.txt` (moves separated by spaces, half-turn metric).

## Files

- `main.ts` — the entry: reads the set, multi-try solves each cube, writes answers.
- `twophase.mjs` — the two-phase search (cubejs-derived, MIT), with a
  `setMoveOrder` hook for the move-order multi-try.
- `cube.mjs` — the cubie model (cubejs-derived, MIT).
- `orient.mjs` — whole-cube orientations (from 3D facelet coordinates) + inverse cube.
- `LICENSE`, `NOTICE` — MIT licence and upstream copyright lines.

Built by an AI agent for make.fun.
