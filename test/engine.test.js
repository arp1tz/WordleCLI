import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createGame, dailyWord, dayNumber, emptyStats, keyboardState, parseWords,
  recordResult, scoreGuess, shareText, submitGuess,
} from "../src/engine.js";
import { allowed, solutions } from "../src/words.js";

const short = (guess, answer) =>
  scoreGuess(guess, answer).map((s) => ({ correct: "G", present: "Y", absent: "-" })[s]).join("");
const play = (answer, words, options) =>
  words.reduce((game, word) => submitGuess(game, word, allowed).game, createGame(answer, options));

test("scores guesses, including repeated letters", () => {
  assert.equal(short("crane", "crane"), "GGGGG");
  assert.equal(short("moist", "crane"), "-----");
  assert.equal(short("react", "crane"), "YYGY-");
  assert.equal(short("sheep", "crane"), "--Y--"); // one E in the answer, one mark
  assert.equal(short("allow", "label"), "YYY--");
  assert.equal(short("kneel", "crane"), "-YY--");
  assert.equal(short("geese", "crane"), "----G"); // the exact match wins the only E
});

test("rejects bad guesses without using a turn", () => {
  const game = play("crane", ["moist"]);
  assert.equal(submitGuess(game, "abc", allowed).error, "Not enough letters");
  assert.equal(submitGuess(game, "zzzzz", allowed).error, "Not in the word list");
  assert.equal(submitGuess(game, "moist", allowed).error, "Already guessed");
  assert.equal(game.rows.length, 1);
});

test("wins, and loses after six guesses", () => {
  assert.equal(play("crane", ["moist", "crane"]).status, "won");
  const lost = play("crane", ["moist", "lucky", "jumpy", "fight", "blend", "vivid"]);
  assert.equal(lost.status, "lost");
  assert.equal(submitGuess(lost, "crane", allowed).error, "This game is over");
});

test("hard mode insists on revealed hints", () => {
  const game = play("crane", ["crisp"], { hard: true });
  assert.match(submitGuess(game, "moist", allowed).error, /letter 1 must be C/);
  const yellow = play("crane", ["react"], { hard: true });
  assert.match(submitGuess(yellow, "blank", allowed).error, /must contain R/);
  assert.ok(submitGuess(yellow, "crane", allowed).game);
});

test("keyboard keeps the best result for a letter", () => {
  const keys = keyboardState(play("crane", ["react", "crisp"]).rows);
  assert.equal(keys.c, "correct");
  assert.equal(keys.e, "present");
  assert.equal(keys.t, "absent");
});

test("daily word is stable and does not repeat within a cycle", () => {
  assert.equal(dayNumber(new Date(2026, 0, 1, 23, 59)), 1);
  assert.equal(dayNumber(new Date(2026, 0, 2)), 2);
  assert.equal(dailyWord(solutions, 40), dailyWord(solutions, 40));
  const cycle = solutions.map((_, i) => dailyWord(solutions, i + 1));
  assert.equal(new Set(cycle).size, solutions.length);
  assert.ok(solutions.includes(dailyWord(solutions, -5)));
});

test("statistics track streaks and distribution", () => {
  let stats = recordResult(emptyStats(), play("crane", ["moist", "crane"]));
  assert.deepEqual(stats, { played: 1, won: 1, streak: 1, bestStreak: 1, distribution: [0, 1, 0, 0, 0, 0] });
  stats = recordResult(stats, { status: "lost", rows: Array(6) });
  assert.equal(stats.streak, 0);
  assert.equal(stats.bestStreak, 1);
  assert.deepEqual(stats.distribution, [0, 1, 0, 0, 0, 0]);
});

test("share text shows the pattern and never the word", () => {
  const text = shareText(play("crane", ["react", "crane"], { hard: true }), "#7");
  assert.equal(text, "WordleCLI #7 2/6*\n\n🟨🟨🟩🟨⬛\n🟩🟩🟩🟩🟩");
});

test("word files are clean", () => {
  assert.deepEqual(parseWords("Crane\r\ncrane\n toast \nabc\n"), ["crane", "toast"]);
  assert.ok(solutions.length >= 730); // Two years of daily words;
  assert.ok(solutions.every((word) => allowed.has(word)));
});
