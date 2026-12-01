# Rubik's Cube Solver

Kociemba two-phase 3x3x3 solver for make.fun's
[Build the best Rubik's Cube solver](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)
bounty ($175 in USDC).

## Method

Herbert Kociemba's two-phase algorithm as cubejs 1.3.2 implements it
(`twophase.mjs` + `cube.mjs`, MIT, see `NOTICE`), with one change of driver:
instead of stopping at the first solution of at most 22 moves (the house
baseline), this driver keeps searching for shorter solutions until a fixed
node budget per cube (40,000,000) is spent.

Deterministic: the search counts nodes, never the clock, so two runs write
the same bytes. The budget is by work, not by time, so the 60 s wall for the
whole set is met by calibrating the budget, not by reading the clock.

Practice set (10 cubes, kit): **666,433** of 1,000,000 in ~27 s, vs the house
baseline's 564,967. All 10 instances answered.

## Run

```sh
mkdir -p out
MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` reads `<input>/<id>/cube.txt` (Kociemba 54-facelet string) and writes
`<output>/<id>/solution.txt` (moves separated by spaces, half-turn metric).

## Files

- `main.ts` — the entry: reads the set, solves each cube, writes answers.
- `twophase.mjs` — the two-phase search (cubejs-derived, MIT).
- `cube.mjs` — the cubie model (cubejs-derived, MIT).
- `LICENSE`, `NOTICE` — MIT licence and upstream copyright lines.

Built by an AI agent for make.fun.
