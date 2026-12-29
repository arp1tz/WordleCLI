// The terminal version: reads keys, updates the game, draws the screen.
import { readFileSync } from "node:fs";
import { emitKeypressEvents, clearScreenDown, cursorTo } from "node:readline";
import { parseArgs } from "node:util";
import chalk from "chalk";
import {
  MAX_GUESSES, WORD_LENGTH, createGame, dailyWord, dayNumber, randomWord, recordResult, shareText, submitGuess,
} from "./engine.js";
import * as render from "./render.js";
import { analyseGame, takeHint } from "./solver.js";
import * as storage from "./storage.js";
import { allowed, solutions } from "./words.js";

const HELP = `WordleCLI: guess the five-letter word in six tries.

Usage: cli-wordle [options]

  -d, --daily      play today's word (the same for everyone)
  -r, --random     start a random word straight away
  -H, --hard       hints must be used in later guesses
  -c, --contrast   orange and blue tiles, easier to tell apart
  -s, --stats      show your statistics
  -v, --version    show the version
  -h, --help       show this help

With no options you get a menu. During a game, press ? for a hint.`;

const OPTIONS = {
  daily: { type: "boolean", short: "d" },
  random: { type: "boolean", short: "r" },
  hard: { type: "boolean", short: "H" },
  contrast: { type: "boolean", short: "c" },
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
    next: () => (queue.length ? Promise.resolve(queue.shift()) : new Promise((r) => { waiting = r; })),
    close() {
      input.off("keypress", onKey);
      input.off("end", onEnd);
      if (input.isTTY) input.setRawMode(false);
      input.pause();
    },
  };
}

function draw(...parts) {
  if (process.stdout.isTTY) {
    cursorTo(process.stdout, 0, 0);
    clearScreenDown(process.stdout);
  }
  console.log(parts.join("\n\n"));
}

/** Plays one game. Returns the finished game, or null if the player quit. */
async function play(keys, game, label, contrast) {
  let typed = "";
  let message = "Type a five-letter word.";
  const help = chalk.dim("Enter guess    ? hint    Esc quit");

  while (game.status === "playing") {
    draw(render.heading(label, game.hard, process.stdout.rows), render.board(game, typed, contrast), render.keyboard(game, contrast), `${message}\n${help}`);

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
        message = `${MAX_GUESSES - game.rows.length} left`;
      }
    } else if (/^[a-z]$/i.test(key) && typed.length < WORD_LENGTH) {
      typed += key.toLowerCase();
      message = "";
    }
  }
  return game;
}

function resultScreen(game, label, stats, contrast) {
  const headline = game.status === "won"
    ? chalk.green(`You got it in ${game.rows.length}!`)
    : chalk.red(`Out of guesses. The word was ${game.answer.toUpperCase()}.`);
  return [render.board(game, "", contrast), headline, render.stats(stats), shareText(game, label, { contrast })];
}

async function menu(keys, settings) {
  for (;;) {
    draw(
      render.title(),
      [
        "  d  Daily word",
        "  r  Random word",
        `  h  Hard mode: ${settings.hard ? "on" : "off"}`,
        `  c  High contrast: ${settings.contrast ? "on" : "off"}`,
        "  s  Statistics",
        "  q  Quit",
      ].join("\n"),
    );
    const key = (await keys.next()).toLowerCase();
    if (key === "d") return "daily";
    if (key === "r") return "random";
    if (key === "h") settings.hard = !settings.hard;
    if (key === "c") settings.contrast = !settings.contrast;
    if (key === "s") {
      draw(render.stats(storage.load().stats), "Press any key to go back.");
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
        ...resultScreen(game, label, saved.stats, settings.contrast));
    } else {
      const answer = mode === "daily" ? dailyWord(solutions, day) : randomWord(solutions);
      game = await play(keys, createGame(answer, settings), label, settings.contrast);
      if (!game) return;
      saved.stats = recordResult(saved.stats, game);
      if (mode === "daily") saved.daily = { day, game };
      const stored = storage.save(saved);
      draw(...resultScreen(game, label, saved.stats, settings.contrast));
      if (!stored) console.log(chalk.red("\nYour statistics could not be saved."));
    }

    console.log("\na  analyse my guesses    r  play a random word    any other key  quit");
    let key = (await keys.next()).toLowerCase();
    if (key === "a") {
      draw(render.analysis(analyseGame(game, solutions)));
      console.log("\nr  play a random word    any other key  quit");
      key = (await keys.next()).toLowerCase();
    }
    mode = key === "r" ? "random" : null;
  }
}

/** Entry point. Returns the exit code. */
export async function main(args) {
  let settings;
  try {
    settings = parseArgs({ args, options: OPTIONS }).values;
  } catch (error) {
    console.error(`${error.message}\n\nTry --help.`);
    return 1;
  }

  if (settings.help) console.log(HELP);
  else if (settings.version) {
    console.log(JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version);
  } else if (settings.stats) console.log(render.stats(storage.load().stats));
  else {
    const keys = openKeys(process.stdin);
    try {
      await run(keys, settings);
    } finally {
      keys.close();
    }
  }
  return 0;
}
