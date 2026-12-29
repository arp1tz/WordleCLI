// Colour themes for the terminal. To add one, copy a line and change the colours.
import chalk from "chalk";

const theme = (correct, present, absent, text) => ({
  correct: chalk.black.bgHex(correct),
  present: chalk.black.bgHex(present),
  absent: chalk.hex(text).bgHex(absent),
  accent: chalk.hex(correct),
});

export const THEMES = {
  // Classic uses the terminal's own green and yellow, so it follows your settings.
  classic: {
    correct: chalk.black.bgGreen,
    present: chalk.black.bgYellow,
    absent: chalk.white.bgBlackBright,
    accent: chalk.green,
  },
  contrast: theme("#f5793a", "#85c0f9", "#4d4d4d", "#ffffff"),
  dracula: theme("#50fa7b", "#ffb86c", "#44475a", "#f8f8f2"),
  gruvbox: theme("#b8bb26", "#fe8019", "#504945", "#ebdbb2"),
  ocean: theme("#4fd1c5", "#f6ad8f", "#2c4a63", "#e6f1f5"),
};

export const THEME_NAMES = Object.keys(THEMES);

export function nextTheme(name) {
  return THEME_NAMES[(THEME_NAMES.indexOf(name) + 1) % THEME_NAMES.length];
}
