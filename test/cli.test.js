import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { dailyWord, dayNumber } from "../src/engine.js";
import { solutions } from "../src/words.js";

const entry = fileURLToPath(new URL("../index.js", import.meta.url));
const folder = mkdtempSync(join(tmpdir(), "wordlecli-"));
after(() => rmSync(folder, { recursive: true, force: true }));

// Runs the real program from another folder, with the keys piped in.
const run = (args, input = "") =>
  spawnSync(process.execPath, [entry, ...args], {
    cwd: folder,
    input,
    encoding: "utf8",
    timeout: 20_000,
    env: { ...process.env, FORCE_COLOR: "0", WORDLECLI_SAVE: join(folder, "save.json") },
  });

test("help, version and unknown options", () => {
  assert.match(run(["--help"]).stdout, /Usage: cli-wordle/);
  assert.match(run(["--version"]).stdout, /^\d+\.\d+\.\d+/);
  assert.equal(run(["--nope"]).status, 1);
});

test("a daily game is won, saved, and cannot be replayed", () => {
  const answer = dailyWord(solutions, dayNumber());
  const first = run(["--daily"], `zzzzz\r${"\x7f".repeat(5)}${answer}\rq`);
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /Not in the word list/);
  assert.match(first.stdout, /You got it in 1!/);
  assert.equal(JSON.parse(readFileSync(join(folder, "save.json"), "utf8")).stats.won, 1);

  assert.match(run(["--daily"], "q").stdout, /already played/);
  assert.match(run(["--stats"]).stdout, /Played 1 {3}Won 100%/);
});

test("hints and analysis work in the terminal", () => {
  const answer = dailyWord(solutions, dayNumber());
  const result = run(["--random"], "?");
  assert.match(result.stdout, /Try [A-Z]{5}\. \d+ words still fit\./);

  // Today's game is already saved, so its analysis can be opened again.
  const review = run(["--daily"], "aq");
  assert.equal(review.status, 0, review.stderr);
  assert.match(review.stdout, new RegExp(`1  ${answer.toUpperCase()} .*→ 0`));
});

test("themes are checked, remembered and shown in the menu", () => {
  const bad = run(["--theme", "nope"]);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Unknown theme "nope"\. Choose from: classic, contrast/);

  run(["--theme", "ocean", "--stats"]);
  assert.match(run([], "q").stdout, /Theme: ocean/);
  assert.match(run([], "tq").stdout, /Theme: classic/); // Goes round to the first one.
  run(["--no-animation", "--stats"]);
  assert.match(run([], "q").stdout, /Theme: classic [^]*Animation: off/);
  assert.match(run(["--stats"]).stdout, /Played 1 /); // Settings leave statistics alone.
});

test("quitting early does not count as a game", () => {
  assert.equal(run(["--random"], "cra").status, 0);
  assert.match(run(["--stats"]).stdout, /Played 1 /);
});
