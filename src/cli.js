// The terminal version: reads keys, updates the game, draws the screen.
import { readFileSync } from "node:fs";
import { emitKeypressEvents } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import chalk from "chalk";
import {
  MAX_GUESSES, WORD_LENGTH, createGame, dailyWord, dayNumber, randomWord, recordResult, shareText, submitGuess,
} from "./engine.js";
import * as render from "./render.js";
import { analyseGame, takeHint } from "./solver.js";
import * as storage from "./storage.js";
import { THEME_NAMES, nextTheme } from "./themes.js";
import { allowed, solutions } from "./words.js";

const HELP = `WordleCLI: guess the five-letter word in six tries.

Usage: cli-wordle [options]

  -d, --daily      play today's word (the same for everyone)
  -r, --random     start a random word straight away
  -H, --hard       hints must be used in later guesses
  -t, --theme      colours: ${THEME_NAMES.join(", ")}
  -c, --contrast   the same as --theme contrast
      --no-animation   show results at once
  -s, --stats      show your statistics
  -v, --version    show the version
  -h, --help       show this help

Your theme and animation choices are remembered (--animation turns it back on).
With no options you get a menu. During a game, press ? for a hint.`;

const OPTIONS = {
  daily: { type: "boolean", short: "d" },
  random: { type: "boolean", short: "r" },
  hard: { type: "boolean", short: "H" },
  theme: { type: "string", short: "t" },
  contrast: { type: "boolean", short: "c" },
  animation: { type: "boolean" },
  "no-animation": { type: "boolean" },
  stats: { type: "boolean", short: "s" },
  version: { type: "boolean", short: "v" },
  help: { type: "boolean", short: "h" },
};

/** Queues key presses so that fast typing is never lost. */
function openKeys(input) {
  const queue = [];
  let waiting = null;
  const push = (key) => {
    if (waiting) {
      waiting(key);
      waiting = null;
    } else queue.push(key);
  };
  const onKey = (text, key) =>
    push(key.ctrl && (key.name === "c" || key.name === "d") ? "quit" : key.name ?? text ?? "");
  const onEnd = () => push("quit");

  emitKeypressEvents(input);
  if (input.isTTY) input.setRawMode(true);
  input.on("keypress", onKey);
  input.on("end", onEnd);
  input.resume();

  return {
    waiting: () => queue.length > 0,
    next: () => (queue.length ? Promise.resolve(queue.shift()) : new Promise((r) => { waiting = r; })),
    close() {
      input.off("keypress", onKey);
      input.off("end", onEnd);
      if (input.isTTY) input.setRawMode(false);
      input.pause();
    },
  };
}

/** Draws a full screen. Writing over the old one in a single step avoids flicker. */
function draw(...parts) {
  const text = parts.join("\n\n");
  if (process.stdout.isTTY) {
    const lines = text.split("\n").map((line) => `${line}\x1b[K`); // Clear the rest of each line,
    process.stdout.write(`\x1b[H${lines.join("\n")}\n\x1b[J`); // then everything below.
  } else console.log(text);
}

function showCursor(visible) {
  if (process.stdout.isTTY) process.stdout.write(visible ? "\x1b[?25h" : "\x1b[?25l");
}

/** Plays one game. Returns the finished game, or null if the player quit. */
async function play(keys, game, label, { theme, animation }) {
  let typed = "";
  let message = "Type a five-letter word.";
  const help = chalk.dim("Enter guess    ? hint    Esc quit");

  const show = (rows = game.rows, lastRow) => draw(
    render.heading(label, game.hard, theme, process.stdout.rows),
    render.board(game, typed, theme, lastRow),
    render.keyboard(rows, theme),
    `${message}\n${help}`,
  );

  async function animate(frames, delay) {
    for (const frame of frames) {
      if (keys.waiting()) return; // Never make a fast typist wait.
      // The keyboard changes only after the flip, so it cannot spoil the result.
      show(game.rows.slice(0, -1), frame);
      await sleep(delay);
    }
  }

  while (game.status === "playing") {
    show();
    const key = await keys.next();
    if (key === "quit" || key === "escape") return null;
    if (key === "backspace") typed = typed.slice(0, -1);
    else if (key === "?") ({ game, message } = takeHint(game, solutions));
    else if (key === "return" || key === "enter") {
      const result = submitGuess(game, typed, allowed);
      if (result.error) message = chalk.red(result.error);
      else {
        game = result.game;
        typed = "";
        message = "";
        if (animation && process.stdout.isTTY) {
          const { score } = game.rows.at(-1);
          await animate(render.flipFrames(score), 80);
          if (game.status === "won") await animate(render.winFrames(score), 90);
        }
        message = `${MAX_GUESSES - game.rows.length} left`;
      }
    } else if (/^[a-z]$/i.test(key) && typed.length < WORD_LENGTH) {
      typed += key.toLowerCase();
      message = "";
    }
  }
  return game;
}

function resultScreen(game, label, stats, theme) {
  const headline = game.status === "won"
    ? chalk.green(`You got it in ${game.rows.length}!`)
    : chalk.red(`Out of guesses. The word was ${game.answer.toUpperCase()}.`);
  return [
    render.board(game, "", theme),
    headline,
    render.stats(stats, theme),
    shareText(game, label, { contrast: theme === "contrast" }),
  ];
}

/** Changes a display setting now and remembers it for next time. */
function remember(settings, change) {
  Object.assign(settings, change);
  storage.save({ ...storage.load(), ...change });
}

async function menu(keys, settings) {
  for (;;) {
    draw(
      render.title(settings.theme),
      [
        "  d  Daily word",
        "  r  Random word",
        `  h  Hard mode: ${settings.hard ? "on" : "off"}`,
        `  t  Theme: ${settings.theme.padEnd(9)} ${render.themeSample(settings.theme)}`,
        `  a  Animation: ${settings.animation ? "on" : "off"}`,
        "  s  Statistics",
        "  q  Quit",
      ].join("\n"),
    );
    const key = (await keys.next()).toLowerCase();
    if (key === "d") return "daily";
    if (key === "r") return "random";
    if (key === "h") settings.hard = !settings.hard;
    if (key === "t") remember(settings, { theme: nextTheme(settings.theme) });
    if (key === "a") remember(settings, { animation: !settings.animation });
    if (key === "s") {
      draw(render.stats(storage.load().stats, settings.theme), "Press any key to go back.");
      if ((await keys.next()) === "quit") return null;
    }
    if (["q", "quit", "escape"].includes(key)) return null;
  }
}

async function run(keys, settings) {
  let mode = settings.daily ? "daily" : settings.random ? "random" : await menu(keys, settings);

  while (mode) {
    const saved = storage.load();
    const day = dayNumber();
    const label = mode === "daily" ? `#${day}` : "practice";
    let game = saved.daily?.game;

    if (mode === "daily" && saved.daily?.day === day) {
      draw("You have already played today's word.",
        ...resultScreen(game, label, saved.stats, settings.theme));
    } else {
      const answer = mode === "daily" ? dailyWord(solutions, day) : randomWord(solutions);
      game = await play(keys, createGame(answer, settings), label, settings);
      if (!game) return;
      saved.stats = recordResult(saved.stats, game);
      if (mode === "daily") saved.daily = { day, game };
      const stored = storage.save(saved);
      draw(...resultScreen(game, label, saved.stats, settings.theme));
      if (!stored) console.log(chalk.red("\nYour statistics could not be saved."));
    }

    console.log("\na  analyse my guesses    r  play a random word    any other key  quit");
    let key = (await keys.next()).toLowerCase();
    if (key === "a") {
      draw(render.analysis(analyseGame(game, solutions), settings.theme));
      console.log("\nr  play a random word    any other key  quit");
      key = (await keys.next()).toLowerCase();
    }
    mode = key === "r" ? "random" : null;
  }
}

/** Works out the settings from the options and what was saved last time. */
function readSettings(args) {
  const { values } = parseArgs({ args, options: OPTIONS });
  const theme = values.contrast ? "contrast" : values.theme?.toLowerCase();
  if (theme && !THEME_NAMES.includes(theme)) {
    throw new Error(`Unknown theme "${theme}". Choose from: ${THEME_NAMES.join(", ")}`);
  }

  const saved = storage.load();
  const settings = { ...values, theme: saved.theme, animation: saved.animation };
  const change = {};
  if (theme) change.theme = theme;
  if (values.animation) change.animation = true;
  if (values["no-animation"]) change.animation = false;
  if (Object.keys(change).length > 0) remember(settings, change);
  return settings;
}

/** Entry point. Returns the exit code. */
export async function main(args) {
  let settings;
  try {
    settings = readSettings(args);
  } catch (error) {
    console.error(`${error.message}\n\nTry --help.`);
    return 1;
  }

  if (settings.help) console.log(HELP);
  else if (settings.version) {
    console.log(JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version);
  } else if (settings.stats) console.log(render.stats(storage.load().stats, settings.theme));
  else {
    const keys = openKeys(process.stdin);
    showCursor(false);
    try {
      await run(keys, settings);
    } finally {
      showCursor(true);
      keys.close();
    }
  }
  return 0;
}
