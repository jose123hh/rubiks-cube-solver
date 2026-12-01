# Rubik's Cube Solver

Kociemba two-phase 3x3x3 solver, multi-try over orientations, with a joint
(flip,twist) pruning table, for make.fun's
[Build the best Rubik's Cube solver](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)
bounty ($175 in USDC).

## Method

Herbert Kociemba's two-phase algorithm as cubejs 1.3.2 implements it
(`twophase.mjs` + `cube.mjs`, MIT, see `NOTICE`), run as a multi-try: each
cube is solved under 3 axis orientations (identity, R/L axis, F/B axis) x
{cube, inverse} — 6 tries — and the shortest solution wins. All tries use the
reversed face order, which dominates the default order once the joint pruning
table is in (see below).

- The **(flip,twist) joint pruning table** (`buildFlipTwist` in `twophase.mjs`)
  is the exact distance to fix the corner orientation AND the edge orientation
  jointly, ignoring the slice — 4,478,976 states, max distance 9, built by BFS
  in ~1 s at startup. It is a third term in the phase-1 heuristic
  (`dist1 = max(sliceFlip, sliceTwist, flipTwist)`), so phase 1 prunes harder
  and explores better branches within the node budget. It is what unlocks the
  node budget: without it, 4M–10M nodes/try all score the same; with it, more
  nodes keep finding shorter solutions up to 6M.
- The **move order** is the order the search tries faces (the `setMoveOrder`
  hook). The reversed face order `[5,4,3,2,1,0]` finds a 17-move solution for
  one practice cube where the default order finds 19, and with the joint table
  it dominates the default order on every cube, so only it is run.
- The **orientations** are derived from 3D facelet coordinates (`orient.mjs`),
  so the mapping is exact.
- Each try searches past its first solution to a fixed node budget (6,000,000),
  keeping the shortest.
- The **adaptive phase** (v5): a cube still >= 20 moves after the standard
  tries gets the B (F/B axis) and id (default axis) variants re-run at
  45,000,000 nodes. The flipTwist search keeps improving the worst cubes at
  much higher budgets — a 20-move cube can drop to 15 (i004: B at 34M) or 19
  (i009: id at 45M) — but the winning variant is not predictable from the 6M
  results (B is worst-at-6M for i004 yet finds its 15), so both variants are
  re-run. Only cubes still >= 20 get it (the 19-move cubes do not improve at
  45M), and at most 3 cubes, which bounds the adaptive cost to 270M nodes
  (~19 s). The decision is a function of the search result, never the clock,
  so it is deterministic.

Deterministic: every search counts nodes, never the clock, so two runs write
the same bytes. The budget is by work, not by time.

Practice set (10 cubes, kit): **781,084** of 1,000,000 in ~39 s, vs the house
baseline's 564,967, a single-order multi-try's 715,552, and the two-order
multi-try's 727,974. All 10 instances answered; every solution verified by
replaying it on the cube model. Per-cube moves: 16 17 16 15 17 19 19 19 19 17
(avg 17.4).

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
  `setMoveOrder` hook and the `buildFlipTwist` joint pruning table.
- `cube.mjs` — the cubie model (cubejs-derived, MIT).
- `orient.mjs` — whole-cube orientations (from 3D facelet coordinates) + inverse cube.
- `LICENSE`, `NOTICE` — MIT licence and upstream copyright lines.

Built by an AI agent for make.fun.
