// Works out good guesses. Like engine.js, it only takes data in and gives data
// back, so the terminal and the website share it.
import { WORD_LENGTH, hardModeProblem, scoreGuess } from "./engine.js";

/** The words that fit every result so far. */
export function possibleWords(rows, words) {
  return words.filter((word) =>
    rows.every((row) => scoreGuess(row.word, word).every((s, i) => s === row.score[i])));
}

/**
 * The same result as scoreGuess, packed into one number from 0 to 242 (three
 * colours, five places). It makes no arrays, because the solver needs around a
 * million scores for one hint. A test checks that it always agrees.
 */
export function colourCode(guess, answer) {
  let code = 0;
  let used = 0; // One bit for each answer letter already matched.
  for (let i = 0, place = 1; i < WORD_LENGTH; i++, place *= 3) {
    if (guess.charCodeAt(i) === answer.charCodeAt(i)) {
      code += 2 * place;
      used |= 1 << i;
    }
  }
  const exact = used;
  for (let i = 0, place = 1; i < WORD_LENGTH; i++, place *= 3) {
    if (exact & (1 << i)) continue;
    for (let j = 0; j < WORD_LENGTH; j++) {
      if (!(used & (1 << j)) && guess.charCodeAt(i) === answer.charCodeAt(j)) {
        code += place;
        used |= 1 << j;
        break;
      }
    }
  }
  return code;
}

/**
 * How many wrong words would be left, on average, after playing `guess`.
 * Words that would give the same colours form a group. If the answer is in a
 * group of n, n words remain, and that happens n times out of all the words.
 */
export function averageLeft(guess, possible) {
  const groups = new Uint16Array(3 ** WORD_LENGTH);
  for (const word of possible) groups[colourCode(guess, word)]++;
  let total = 0;
  for (const size of groups) total += size * size;
  // If the guess can itself be the answer, that case leaves nothing to find.
  if (possible.includes(guess)) total -= 1;
  return total / possible.length;
}

// The best opening never changes for a list and is the slowest to find: keep it.
const openings = new WeakMap();

/** The guess that leaves the fewest words on average, or null if none fit. */
export function bestGuess(game, words) {
  if (game.rows.length === 0 && openings.has(words)) return openings.get(words);
  const possible = possibleWords(game.rows, words);
  if (possible.length === 0) return null;

  let best = null;
  for (const word of words) {
    if (game.rows.some((row) => row.word === word)) continue;
    if (game.hard && hardModeProblem(word, game.rows)) continue;
    const average = averageLeft(word, possible);
    if (!best || average < best.average) best = { word, average };
  }
  const result = best && { ...best, possible: possible.length };
  if (game.rows.length === 0) openings.set(words, result);
  return result;
}

/** Takes a hint. Returns { game, message }; the game remembers how many were used. */
export function takeHint(game, words) {
  const best = bestGuess(game, words);
  if (!best) return { game, message: "No hint available" };
  const word = best.word.toUpperCase();
  return {
    game: { ...game, hints: (game.hints ?? 0) + 1 },
    message: best.possible === 1
      ? `Only one word fits: ${word}`
      : `Try ${word}. ${best.possible} words still fit.`,
  };
}

/** Looks back at each guess: words left before and after, and the best choice then. */
export function analyseGame(game, words) {
  return game.rows.map(({ word }, i) => {
    const before = possibleWords(game.rows.slice(0, i), words);
    const best = bestGuess({ ...game, rows: game.rows.slice(0, i) }, words);
    const average = before.length ? averageLeft(word, before) : 0;
    return {
      word,
      before: before.length,
      after: word === game.answer ? 0 : possibleWords(game.rows.slice(0, i + 1), words).length,
      average,
      best: best?.word ?? word,
      bestAverage: best?.average ?? average,
      // Allow for rounding, and for unusual guesses that beat the answer list.
      wasBest: !best || average <= best.average + 1e-9,
    };
  });
}
