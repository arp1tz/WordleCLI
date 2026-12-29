// Collects the website into dist/. There is no bundler: the browser loads the
// same engine.js, solver.js and word lists that the terminal game uses.
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const path = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));

rmSync(path("dist"), { recursive: true, force: true });
mkdirSync(path("dist"));
cpSync(path("web"), path("dist"), { recursive: true });
for (const file of ["engine.js", "solver.js"]) cpSync(path(`src/${file}`), path(`dist/${file}`));
cpSync(path("data"), path("dist/data"), { recursive: true });
console.log("Built dist/");
