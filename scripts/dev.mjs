// `npm run dev` with a safety net, so any launcher (a terminal, Beacon) gets it.
// On a machine with little RAM it caps the Node heap and stops the server
// before Windows runs out of memory and freezes.
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import os from "node:os";

const MB = 1024 * 1024;
const lowRam = os.totalmem() < 12 * 1024 * MB;
const floorMb = Number(process.env.DEV_MIN_FREE_MB ?? 600);

const args = process.argv.slice(2);
if (!args.some((a) => a === "-p" || a.startsWith("--port"))) {
  args.push("-p", process.env.PORT || "3001");
}

const env = { ...process.env };
if (lowRam) {
  env.LOW_MEMORY = "1";
  env.NODE_OPTIONS = `${env.NODE_OPTIONS ?? ""} --max-old-space-size=1536`.trim();
}

const freeMb = () => Math.round(os.freemem() / MB);

if (lowRam && freeMb() < floorMb + 900) {
  console.error(
    `Only ${freeMb()} MB of RAM is free and the dev server needs about 1.5 GB.\n` +
      "Close your browser or another app, then start it again."
  );
  process.exit(1);
}

const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const server = spawn(process.execPath, [next, "dev", ...args], { stdio: "inherit", env });

// next dev runs workers of its own, so stop the whole tree.
function stopTree() {
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(server.pid), "/t", "/f"]);
  else server.kill("SIGTERM");
}

let lowReadings = 0;
const guard = setInterval(() => {
  lowReadings = freeMb() < floorMb ? lowReadings + 1 : 0;
  if (lowReadings < 2) return;
  clearInterval(guard);
  console.error(
    `Stopped the dev server: only ${freeMb()} MB of RAM was left.\n` +
      "Close other apps and start it again."
  );
  stopTree();
}, 1500);

for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, stopTree);
server.on("exit", (code) => process.exit(code ?? 1));
