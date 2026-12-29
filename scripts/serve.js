// A tiny static server for trying the website locally.
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = normalize(fileURLToPath(new URL("../dist/", import.meta.url)));
const port = Number(process.env.PORT ?? 4173);
const types = {
  ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".txt": "text/plain", ".svg": "image/svg+xml",
};

createServer((request, response) => {
  try {
    const { pathname } = new URL(request.url, "http://localhost");
    const file = join(root, decodeURIComponent(pathname === "/" ? "/index.html" : pathname));
    if (!file.startsWith(root.endsWith(sep) ? root : root + sep) || !statSync(file).isFile()) throw new Error();
    response.writeHead(200, { "content-type": `${types[extname(file)] ?? "application/octet-stream"}; charset=utf-8` });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404).end("Not found");
  }
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}`));
