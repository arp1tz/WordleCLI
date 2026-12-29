import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { emptyStats } from "./engine.js";
import { THEME_NAMES } from "./themes.js";

const file = () => process.env.WORDLECLI_SAVE ?? join(homedir(), ".wordlecli.json");

/** Saved data: statistics, the last finished daily game, and display settings. */
export function load() {
  const fresh = { stats: emptyStats(), daily: null, theme: "classic", animation: true };
  try {
    const saved = JSON.parse(readFileSync(file(), "utf8"));
    return {
      ...fresh,
      ...saved,
      stats: { ...fresh.stats, ...saved.stats },
      theme: THEME_NAMES.includes(saved.theme) ? saved.theme : fresh.theme,
    };
  } catch {
    return fresh; // First run, or an unreadable file.
  }
}

/** Returns false when the file cannot be written; the game carries on. */
export function save(data) {
  try {
    writeFileSync(file(), JSON.stringify(data, null, 2));
    return true;
  } catch {
    return false;
  }
}
