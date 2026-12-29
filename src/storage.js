import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { emptyStats } from "./engine.js";

const file = () => process.env.WORDLECLI_SAVE ?? join(homedir(), ".wordlecli.json");

/** Saved data: { stats, daily }, where daily is the last finished daily game. */
export function load() {
  const fresh = { stats: emptyStats(), daily: null };
  try {
    const saved = JSON.parse(readFileSync(file(), "utf8"));
    return { stats: { ...fresh.stats, ...saved.stats }, daily: saved.daily ?? null };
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
