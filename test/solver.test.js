import assert from "node:assert/strict";
import { test } from "node:test";
import { createGame, scoreGuess, shareText, submitGuess } from "../src/engine.js";
import { analyseGame, averageLeft, bestGuess, colourCode, possibleWords, takeHint } from "../src/solver.js";
import { allowed, solutions } from "../src/words.js";

const play = (answer, guesses, options) =>
  guesses.reduce((game, word) => submitGuess(game, word, allowed).game, createGame(answer, options));

test("keeps only the words that fit the results", () => {
  const rows = [{ word: "react", score: scoreGuess("react", "crane") }];
  assert.deepEqual(possibleWords(rows, ["crane", "react", "moist"]), ["crane"]);
});

test("averages how many words a guess leaves", () => {
  // From GRAPE: GRAPE wins (0 left), GRACE is alone (1), MOIST is alone (1).
  assert.equal(averageLeft("grape", ["grape", "grace", "moist"]), 2 / 3);
  // ZZZZZ tells you nothing.
  assert.equal(averageLeft("zzzzz", ["grape", "grace", "moist"]), 3);
});

test("hints are counted, shown when sharing, and leave the old game alone", () => {
  const game = play("crane", ["react"]);
  const { game: hinted, message } = takeHint(game, ["crane", "moist"]);
  assert.equal(message, "Only one word fits: CRANE");
  assert.equal(hinted.hints, 1);
  assert.equal(game.hints, 0);
  assert.match(shareText(submitGuess(hinted, "crane", allowed).game, "#7"), /^WordleCLI #7 2\/6 💡1\n/);
  assert.equal(takeHint(game, ["moist"]).message, "No hint available");
});

test("analysis follows the words left after each guess", () => {
  const steps = analyseGame(play("crane", ["moist", "react", "crane"]), solutions);
  assert.equal(steps[0].before, solutions.length);
  assert.equal(steps[1].before, steps[0].after);
  assert.equal(steps[2].after, 0);
  assert.ok(steps.every((step) => step.wasBest || step.bestAverage < step.average));
});

test("the fast score agrees with scoreGuess", () => {
  const value = { absent: 0, present: 1, correct: 2 };
  const slow = (guess, answer) =>
    scoreGuess(guess, answer).reduce((code, s, i) => code + value[s] * 3 ** i, 0);
  const guesses = [...allowed].filter((_, i) => i % 40 === 0).concat("geese", "sheep", "allow");
  for (const guess of guesses) {
    for (const answer of solutions) {
      if (colourCode(guess, answer) !== slow(guess, answer)) assert.fail(`${guess} / ${answer}`);
    }
  }
});

function lostWords(hard) {
  const cache = new Map(); // Many games share their first guesses.
  return solutions.filter((answer) => {
    let game = createGame(answer, { hard });
    while (game.status === "playing") {
      const key = JSON.stringify(game.rows);
      if (!cache.has(key)) cache.set(key, bestGuess(game, solutions).word);
      const result = submitGuess(game, cache.get(key), allowed);
      assert.equal(result.error, undefined);
      game = result.game;
    }
    return game.status === "lost";
  });
}

test("solves every answer", () => {
  assert.deepEqual(lostWords(false), []);
});

test("solves at least 99% of answers in hard mode", () => {
  // Hard mode can trap any player: with _IGHT fixed, only one letter can change.
  assert.ok(lostWords(true).length <= solutions.length * 0.01);
});
