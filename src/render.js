// Turns game data into text. Nothing here prints or reads input.
import chalk from "chalk";
import figlet from "figlet";
import { KEY_ROWS, MAX_GUESSES, WORD_LENGTH, keyboardState } from "./engine.js";

const PALETTES = {
  standard: { correct: chalk.black.bgGreen, present: chalk.black.bgYellow },
  contrast: { correct: chalk.black.bgHex("#f5793a"), present: chalk.black.bgHex("#85c0f9") },
};

function tile(letter, state, contrast) {
  const text = letter.toUpperCase();
  // Without colour, brackets carry the meaning: [A] correct, (A) present.
  if (chalk.level === 0) {
    if (state === "correct") return `[${text}]`;
    if (state === "present") return `(${text})`;
    return ` ${text} `;
  }
  const palette = PALETTES[contrast ? "contrast" : "standard"];
  if (state === "absent") return chalk.white.bgBlackBright(` ${text} `);
  return palette[state] ? palette[state](` ${text} `) : ` ${chalk.bold(text)} `;
}

export function title() {
  return chalk.green(figlet.textSync("WORDLE"));
}

/** The big title when the window is tall enough for it, otherwise one line. */
export function heading(label, hard, windowRows = 0) {
  const details = chalk.dim(label + (hard ? " · hard" : ""));
  return windowRows >= 28 ? `${title()}\n  ${details}` : `${chalk.bold.green("WORDLE")} ${details}`;
}

export function board(game, typed = "", contrast = false) {
  const lines = game.rows.map(({ word, score }) =>
    word.split("").map((letter, i) => tile(letter, score[i], contrast)).join(" "));
  if (game.status === "playing") {
    lines.push(typed.padEnd(WORD_LENGTH, "_").split("").map((l) => tile(l, null, contrast)).join(" "));
  }
  while (lines.length < MAX_GUESSES) {
    lines.push(Array(WORD_LENGTH).fill(chalk.dim(" · ")).join(" "));
  }
  return lines.map((line) => `        ${line}`).join("\n\n");
}

export function keyboard(game, contrast = false) {
  const keys = keyboardState(game.rows);
  return KEY_ROWS.map((row, i) => {
    const letters = row.split("").map((letter) => {
      // Ruled-out letters fade away, so the useful ones stand out.
      if (keys[letter] === "absent") return chalk.level === 0 ? " - " : chalk.dim(` ${letter} `);
      return tile(letter, keys[letter], contrast);
    });
    return " ".repeat(2 + i * 2) + letters.join("");
  }).join("\n");
}

/** One line per guess. `steps` comes from analyseGame. */
export function analysis(steps) {
  const lines = steps.map((step, i) => {
    const change = `${String(step.before).padStart(3)} → ${String(step.after).padEnd(3)}`;
    const verdict = step.wasBest
      ? chalk.green("best choice")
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

export function stats({ played, won, streak, bestStreak, distribution }) {
  const rate = played ? Math.round((won / played) * 100) : 0;
  const most = Math.max(...distribution, 1);
  const bars = distribution.map((count, i) =>
    `  ${i + 1} ${chalk.green("█".repeat(Math.round((count / most) * 20)) || "▏")} ${count}`);
  return [
    chalk.bold("Statistics"),
    `  Played ${played}   Won ${rate}%   Streak ${streak}   Best ${bestStreak}`,
    "",
    chalk.bold("Guesses needed to win"),
    ...bars,
  ].join("\n");
}
