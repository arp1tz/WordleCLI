import { readFileSync } from "node:fs";
import { parseWords } from "./engine.js";

// Paths are relative to this file, so the game runs from any folder.
const load = (name) =>
  parseWords(readFileSync(new URL(`../data/${name}`, import.meta.url), "utf8"));

export const solutions = load("solutions.txt");
export const allowed = new Set([...load("dictionary.txt"), ...solutions]);
