// The browser version. All the rules come from engine.js, the same file the
// terminal game uses; this file only draws the page and handles input.
import {
  KEY_ROWS, MAX_GUESSES, WORD_LENGTH, createGame, dailyWord, dayNumber, emptyStats,
  keyboardState, parseWords, randomWord, recordResult, shareText, submitGuess,
} from "./engine.js";
import { analyseGame, takeHint } from "./solver.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "wordlecli";

const saved = { stats: emptyStats(), daily: null, hard: false, contrast: false, ...readSave() };
let solutions;
let allowed;
let mode = "daily";
let day;
let game;
let typed = "";

function readSave() {
  try {
    return JSON.parse(localStorage.getItem(SAVE_KEY));
  } catch {
    return null;
  }
}

function writeSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
  } catch {
    // Storage can be blocked; the game still works for this visit.
  }
}

function element(tag, props = {}, data = {}) {
  const node = Object.assign(document.createElement(tag), props);
  Object.assign(node.dataset, data);
  return node;
}

function drawBoard(newRow) {
  const rows = Array.from({ length: MAX_GUESSES }, (_, r) => {
    const played = game.rows[r];
    const current = r === game.rows.length && game.status === "playing";
    const row = element("div", { className: "row" }, r === newRow ? { new: "" } : {});
    if (played) {
      row.setAttribute("role", "img");
      row.setAttribute("aria-label",
        `Guess ${r + 1}: ${[...played.word].map((l, i) => `${l} ${played.score[i]}`).join(", ")}`);
    }
    for (let i = 0; i < WORD_LENGTH; i++) {
      const letter = played?.word[i] ?? (current ? typed[i] : "") ?? "";
      const tile = element("div", { className: "tile", textContent: letter });
      tile.style.setProperty("--i", i);
      if (played) tile.dataset.state = played.score[i];
      else if (letter) tile.dataset.filled = "";
      else if (current && i === typed.length) tile.dataset.cursor = "";
      row.append(tile);
    }
    return row;
  });
  $("board").replaceChildren(...rows);
}

function buildKeyboard() {
  $("keyboard").replaceChildren(...KEY_ROWS.map((letters, r) => {
    const row = element("div", { className: "keys" });
    const add = (key, text, wide) => {
      const button = element("button", { type: "button", textContent: text }, { key, ...(wide && { wide: "" }) });
      button.addEventListener("click", () => press(key));
      row.append(button);
    };
    if (r === 2) add("Enter", "Enter", true);
    for (const letter of letters) add(letter, letter);
    if (r === 2) add("Backspace", "Del", true);
    return row;
  }));
}

function drawControls() {
  const keys = keyboardState(game.rows);
  for (const button of document.querySelectorAll(".keys button")) {
    const state = keys[button.dataset.key];
    if (state) {
      button.dataset.state = state;
      button.setAttribute("aria-label", `${button.dataset.key}, ${state}`);
    } else if (button.dataset.key.length === 1) {
      delete button.dataset.state;
      button.removeAttribute("aria-label");
    }
  }
  $("daily").setAttribute("aria-pressed", mode === "daily");
  $("random").setAttribute("aria-pressed", mode === "random");
  $("hard").setAttribute("aria-pressed", game.hard);
  // Changing the rules halfway through a game would be cheating.
  $("hard").disabled = game.rows.length > 0 && game.status === "playing";
  $("contrast").setAttribute("aria-pressed", saved.contrast);
  document.documentElement.toggleAttribute("data-contrast", saved.contrast);
  const playing = game.status === "playing";
  $("hint").hidden = !playing;
  for (const id of ["share", "analyse", "again"]) $(id).hidden = playing;
}

function resultMessage() {
  if (game.status === "won") return `You got it in ${game.rows.length}!`;
  if (game.status === "lost") return `Out of guesses. The word was ${game.answer.toUpperCase()}.`;
  return mode === "daily" ? `Daily word #${day}` : "Random word";
}

function draw(message = resultMessage(), newRow) {
  drawBoard(newRow);
  drawControls();
  $("message").textContent = message;
}

function start(newMode) {
  mode = newMode;
  typed = "";
  day = dayNumber();
  if (mode === "daily") {
    // Carry on with today's game if there is one.
    game = saved.daily?.day === day
      ? saved.daily.game
      : createGame(dailyWord(solutions, day), { hard: saved.hard });
  } else {
    game = createGame(randomWord(solutions), { hard: saved.hard });
  }
  draw();
}

function saveDaily() {
  if (mode === "daily") saved.daily = { day, game };
  writeSave();
}

function hint() {
  let message;
  ({ game, message } = takeHint(game, solutions));
  saveDaily(); // So a reload cannot hide the hint.
  $("message").textContent = message;
}

function press(key) {
  if (!game || game.status !== "playing") return;
  if (key === "?") return hint();
  if (key === "Enter") {
    const result = submitGuess(game, typed, allowed);
    if (result.error) {
      $("message").textContent = result.error;
      const row = $("board").children[game.rows.length];
      delete row.dataset.shake;
      void row.offsetWidth; // Restarts the animation.
      row.dataset.shake = "";
      return;
    }
    game = result.game;
    typed = "";
    if (game.status !== "playing") saved.stats = recordResult(saved.stats, game);
    saveDaily();
    const left = MAX_GUESSES - game.rows.length;
    draw(game.status === "playing" ? `${left} ${left === 1 ? "guess" : "guesses"} left` : undefined, game.rows.length - 1);
  } else if (key === "Backspace") {
    typed = typed.slice(0, -1);
    drawBoard();
  } else if (/^[a-z]$/i.test(key) && typed.length < WORD_LENGTH) {
    typed += key.toLowerCase();
    drawBoard();
  }
}

function drawStats() {
  const { played, won, streak, bestStreak, distribution } = saved.stats;
  const totals = {
    Played: played,
    Won: `${played ? Math.round((won / played) * 100) : 0}%`,
    "Current streak": streak,
    "Best streak": bestStreak,
  };
  $("totals").replaceChildren(...Object.entries(totals).flatMap(([name, value]) =>
    [element("dt", { textContent: name }), element("dd", { textContent: value })]));
  const most = Math.max(...distribution, 1);
  $("distribution").replaceChildren(...distribution.map((count) => {
    const item = element("li");
    const bar = element("span", { textContent: count });
    bar.style.setProperty("--share", count / most);
    item.append(bar);
    return item;
  }));
}

function drawAnalysis() {
  $("steps").replaceChildren(...analyseGame(game, solutions).map((step) => {
    const item = element("li");
    const line = element("div");
    line.append(
      element("span", { textContent: step.word.toUpperCase() }),
      element("span", { textContent: step.after ? `${step.before} to ${step.after}` : `${step.before} to 0, solved` }),
    );
    const verdict = step.wasBest
      ? element("p", { textContent: "Best choice" }, { best: "" })
      : element("p", {
        textContent: `Leaves ${step.average.toFixed(1)} on average. ${step.best.toUpperCase()} leaves ${step.bestAverage.toFixed(1)}.`,
      });
    item.append(line, verdict);
    return item;
  }));
}

async function share() {
  const label = mode === "daily" ? `#${day}` : "practice";
  const text = `${shareText(game, label, saved)}\n${location.origin}${location.pathname}`;
  try {
    await navigator.clipboard.writeText(text);
    $("message").textContent = "Result copied";
  } catch {
    $("message").textContent = "Your browser blocked copying";
  }
}

document.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector("dialog[open]")) return;
  // Let Enter activate a focused control, except the on-screen letter keys.
  if (event.key === "Enter" && event.target.closest("a, button") && !event.target.closest(".keys")) return;
  if (event.key === "Enter") event.preventDefault();
  press(event.key);
});

// A mouse click must not leave focus on a button, or Enter would press it again.
document.addEventListener("click", (event) => {
  if (event.detail > 0) event.target.closest("main button")?.blur();
});

for (const button of document.querySelectorAll("[data-open]")) {
  button.addEventListener("click", () => {
    if (button.dataset.open === "stats") drawStats();
    $(button.dataset.open).showModal();
  });
}
$("daily").addEventListener("click", () => mode !== "daily" && start("daily"));
$("random").addEventListener("click", () => start("random"));
$("again").addEventListener("click", () => start("random"));
$("share").addEventListener("click", share);
$("hint").addEventListener("click", () => press("?"));
$("analyse").addEventListener("click", () => {
  drawAnalysis();
  $("analysis").showModal();
});
$("contrast").addEventListener("click", () => {
  saved.contrast = !saved.contrast;
  writeSave();
  drawControls();
});
$("hard").addEventListener("click", () => {
  saved.hard = !saved.hard;
  writeSave();
  if (game.status === "playing") game = { ...game, hard: saved.hard };
  drawControls();
  $("message").textContent = `Hard mode ${saved.hard ? "on" : "off"}${game.status === "playing" ? "" : " for the next game"}`;
});

try {
  const [answers, words] = await Promise.all(["solutions", "dictionary"].map(async (name) => {
    const response = await fetch(`data/${name}.txt`);
    if (!response.ok) throw new Error(response.statusText);
    return parseWords(await response.text());
  }));
  solutions = answers;
  allowed = new Set([...words, ...answers]);
  buildKeyboard();
  start("daily");
  for (const id of ["daily", "random", "hard", "contrast", "hint"]) $(id).disabled = false;
} catch {
  $("message").textContent = "The word list did not load. Reload the page to try again.";
}
