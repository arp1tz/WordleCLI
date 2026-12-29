// The rules of the game. No printing, no files, no browser: only data in and
// data out, so the terminal and the website can share this one file.

export const WORD_LENGTH = 5;
export const MAX_GUESSES = 6;
export const KEY_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

const RANK = { absent: 0, present: 1, correct: 2 };
const FIRST_DAY = Date.UTC(2026, 0, 1);

/** Turns the text of a word file into a clean list without repeats. */
export function parseWords(text) {
  const words = text.split(/\r?\n/).map((word) => word.trim().toLowerCase());
  return [...new Set(words.filter((word) => /^[a-z]{5}$/.test(word)))];
}

/**
 * Scores a guess as five of "correct" | "present" | "absent".
 * Two passes, so a repeated letter is only marked as often as the answer has it.
 */
export function scoreGuess(guess, answer) {
  const score = Array(WORD_LENGTH).fill("absent");
  const unmatched = {};

  for (let i = 0; i < WORD_LENGTH; i++) {
    if (guess[i] === answer[i]) score[i] = "correct";
    else unmatched[answer[i]] = (unmatched[answer[i]] ?? 0) + 1;
  }

  for (let i = 0; i < WORD_LENGTH; i++) {
    if (score[i] !== "correct" && unmatched[guess[i]] > 0) {
      score[i] = "present";
      unmatched[guess[i]]--;
    }
  }

  return score;
}

export function createGame(answer, { hard = false } = {}) {
  return { answer, hard, rows: [], hints: 0, status: "playing" };
}

/** Hard mode: every hint already revealed must be used. Returns a message or null. */
export function hardModeProblem(guess, rows) {
  for (const { word, score } of rows) {
    for (let i = 0; i < WORD_LENGTH; i++) {
      if (score[i] === "correct" && guess[i] !== word[i]) {
        return `Hard mode: letter ${i + 1} must be ${word[i].toUpperCase()}`;
      }
    }
    const needed = {};
    word.split("").forEach((letter, i) => {
      if (score[i] !== "absent") needed[letter] = (needed[letter] ?? 0) + 1;
    });
    for (const [letter, count] of Object.entries(needed)) {
      if (guess.split(letter).length - 1 < count) {
        return `Hard mode: guess must contain ${letter.toUpperCase()}${count > 1 ? ` x${count}` : ""}`;
      }
    }
  }
  return null;
}

/**
 * Plays one guess. Returns { game } with a new game object, or { error }.
 * `allowed` is a Set of words that may be guessed.
 */
export function submitGuess(game, input, allowed) {
  const word = input.trim().toLowerCase();
  if (game.status !== "playing") return { error: "This game is over" };
  if (word.length !== WORD_LENGTH) return { error: "Not enough letters" };
  if (!allowed.has(word)) return { error: "Not in the word list" };
  if (game.rows.some((row) => row.word === word)) return { error: "Already guessed" };

  const problem = game.hard ? hardModeProblem(word, game.rows) : null;
  if (problem) return { error: problem };

  const rows = [...game.rows, { word, score: scoreGuess(word, game.answer) }];
  let status = "playing";
  if (word === game.answer) status = "won";
  else if (rows.length === MAX_GUESSES) status = "lost";
  return { game: { ...game, rows, status } };
}

/** Best result seen so far for each guessed letter, for colouring the keyboard. */
export function keyboardState(rows) {
  const keys = {};
  for (const { word, score } of rows) {
    word.split("").forEach((letter, i) => {
      if (!(letter in keys) || RANK[score[i]] > RANK[keys[letter]]) keys[letter] = score[i];
    });
  }
  return keys;
}

export function randomWord(words, random = Math.random) {
  return words[Math.floor(random() * words.length)];
}

/** Puzzle number for the player's local calendar date. 1 January 2026 is #1. */
export function dayNumber(date = new Date()) {
  const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((today - FIRST_DAY) / 86_400_000) + 1;
}

// A small seeded random generator (mulberry32): same seed, same sequence.
function seededRandom(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Same word for everyone on the same day, with no server. The list is shuffled
 * with a fixed seed, so no word repeats until every word has been used.
 */
export function dailyWord(words, day) {
  const index = (((day - 1) % words.length) + words.length) % words.length;
  const random = seededRandom(Math.floor((day - 1) / words.length));
  const shuffled = [...words].sort();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled[index];
}

export function emptyStats() {
  return { played: 0, won: 0, streak: 0, bestStreak: 0, distribution: Array(MAX_GUESSES).fill(0) };
}

export function recordResult(stats, game) {
  const won = game.status === "won";
  const streak = won ? stats.streak + 1 : 0;
  return {
    played: stats.played + 1,
    won: stats.won + (won ? 1 : 0),
    streak,
    bestStreak: Math.max(stats.bestStreak, streak),
    distribution: stats.distribution.map((n, i) => (won && i === game.rows.length - 1 ? n + 1 : n)),
  };
}

/** Spoiler-free emoji grid. `label` is for example "#12" or "practice". */
export function shareText(game, label, { contrast = false } = {}) {
  const emoji = contrast
    ? { correct: "🟧", present: "🟦", absent: "⬛" }
    : { correct: "🟩", present: "🟨", absent: "⬛" };
  const tries = game.status === "won" ? game.rows.length : "X";
  const grid = game.rows.map(({ score }) => score.map((s) => emoji[s]).join(""));
  const extras = (game.hard ? "*" : "") + (game.hints ? ` 💡${game.hints}` : "");
  return [`WordleCLI ${label} ${tries}/${MAX_GUESSES}${extras}`, "", ...grid].join("\n");
}
