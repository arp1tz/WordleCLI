// Turns game data into text. Nothing here prints or reads input.
import chalk from "chalk";
import figlet from "figlet";
import { KEY_ROWS, MAX_GUESSES, WORD_LENGTH, keyboardState } from "./engine.js";
import { THEMES } from "./themes.js";

function tile(letter, state, theme) {
  const text = letter.toUpperCase();
  if (state === "edge") return chalk.dim("───"); // Halfway through a flip.
  if (state === "star") return THEMES[theme].correct(" ★ ");
  // Without colour, brackets carry the meaning: [A] correct, (A) present.
  if (chalk.level === 0) {
    if (state === "correct") return `[${text}]`;
    if (state === "present") return `(${text})`;
    return ` ${text} `;
  }
  return state ? THEMES[theme][state](` ${text} `) : ` ${chalk.bold(text)} `;
}

export function title(theme) {
  return THEMES[theme].accent(figlet.textSync("WORDLE"));
}

/** The big title when the window is tall enough for it, otherwise one line. */
export function heading(label, hard, theme, windowRows = 0) {
  const details = chalk.dim(label + (hard ? " · hard" : ""));
  return windowRows >= 28
    ? `${title(theme)}\n  ${details}`
    : `${THEMES[theme].accent.bold("WORDLE")} ${details}`;
}

/** Three tiles that show what a theme looks like. */
export function themeSample(theme) {
  return ["correct", "present", "absent"].map((state, i) => tile("ABC"[i], state, theme)).join(" ");
}

/** Pass `lastRow` (five tile states) to draw the newest guess partway through an animation. */
export function board(game, typed, theme, lastRow) {
  const lines = game.rows.map(({ word, score }, r) => {
    const states = lastRow && r === game.rows.length - 1 ? lastRow : score;
    return word.split("").map((letter, i) => tile(letter, states[i], theme)).join(" ");
  });
  if (game.status === "playing" && !lastRow) {
    lines.push(typed.padEnd(WORD_LENGTH, "_").split("").map((l) => tile(l, null, theme)).join(" "));
  }
  while (lines.length < MAX_GUESSES) {
    lines.push(Array(WORD_LENGTH).fill(chalk.dim(" · ")).join(" "));
  }
  return lines.map((line) => `        ${line}`).join("\n\n");
}

/** The newest guess turning over, one tile at a time. Null is a face-down tile. */
export function flipFrames(score) {
  return score.flatMap((state, i) => {
    const before = score.slice(0, i);
    const after = Array(WORD_LENGTH - i - 1).fill(null);
    return [[...before, "edge", ...after], [...before, state, ...after]];
  });
}

/** A star that runs along the winning row. */
export function winFrames(score) {
  return [...score.keys(), WORD_LENGTH].map((star) =>
    score.map((state, i) => (i === star ? "star" : state)));
}

export function keyboard(rows, theme) {
  const keys = keyboardState(rows);
  return KEY_ROWS.map((row, i) => {
    const letters = row.split("").map((letter) => {
      // Ruled-out letters fade away, so the useful ones stand out.
      if (keys[letter] === "absent") return chalk.level === 0 ? " - " : chalk.dim(` ${letter} `);
      return tile(letter, keys[letter], theme);
    });
    return " ".repeat(2 + i * 2) + letters.join("");
  }).join("\n");
}

/** One line per guess. `steps` comes from analyseGame. */
export function analysis(steps, theme) {
  const lines = steps.map((step, i) => {
    const change = `${String(step.before).padStart(3)} → ${String(step.after).padEnd(3)}`;
    const verdict = step.wasBest
      ? THEMES[theme].accent("best choice")
      : `left ${step.average.toFixed(1)} on average; ${step.best.toUpperCase()} left ${step.bestAverage.toFixed(1)}`;
    return `  ${i + 1}  ${chalk.bold(step.word.toUpperCase())}   ${change}   ${verdict}`;
  });
  return [
    chalk.bold("Your guesses"),
    chalk.dim("  Possible words before → after each guess. Fewer left is better."),
    "",
    ...lines,
  ].join("\n");
}

export function stats({ played, won, streak, bestStreak, distribution }, theme) {
  const rate = played ? Math.round((won / played) * 100) : 0;
  const most = Math.max(...distribution, 1);
  const bars = distribution.map((count, i) =>
    `  ${i + 1} ${THEMES[theme].accent("█".repeat(Math.round((count / most) * 20)) || "▏")} ${count}`);
  return [
    chalk.bold("Statistics"),
    `  Played ${played}   Won ${rate}%   Streak ${streak}   Best ${bestStreak}`,
    "",
    chalk.bold("Guesses needed to win"),
    ...bars,
  ].join("\n");
}
