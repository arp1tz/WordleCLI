import assert from "node:assert/strict";
import { test } from "node:test";
import { flipFrames, winFrames } from "../src/render.js";
import { THEMES } from "../src/themes.js";

const score = ["correct", "absent", "present", "absent", "correct"];

test("tiles turn over one at a time and end on the real result", () => {
  const frames = flipFrames(score);
  assert.equal(frames.length, 10);
  assert.deepEqual(frames[0], ["edge", null, null, null, null]);
  assert.deepEqual(frames[3], ["correct", "absent", null, null, null]);
  assert.deepEqual(frames.at(-1), score);
});

test("the winning star visits each tile and leaves the row as it was", () => {
  const won = Array(5).fill("correct");
  const frames = winFrames(won);
  assert.equal(frames[4][4], "star");
  assert.deepEqual(frames.at(-1), won);
});

test("every theme has every colour", () => {
  for (const theme of Object.values(THEMES)) {
    for (const part of ["correct", "present", "absent", "accent"]) assert.equal(typeof theme[part], "function");
  }
});
