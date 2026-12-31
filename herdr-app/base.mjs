#!/usr/bin/env node
// Says whether the two mods here are still copies of what Herdr ships. sheet-side-marks is a
// copy of Herdr's sheet-side and agents-marks of its agents mod; base.json holds a fingerprint
// of each shipped file at the time of the copy. Herdr replaces its own mods on every start, so
// after an update that changed one of them the copy is behind: it still works as it did, but
// it lacks what Herdr changed, and a new look may not use it at all.
//   node base.mjs            compare with the Herdr app on this computer; exit 1 when behind
//   node base.mjs --record   (for whoever renews the copies) write base.json from the shipped mods
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const appHome = () => process.env.HERDR_APP_HOME || path.join(os.homedir(), ".config", "herdr-app");
export const readBase = () => JSON.parse(fs.readFileSync(path.join(here, "base.json"), "utf8"));
const print = file => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 16);

// One entry per copy: { mod, from, version, state: "same" | "changed" | "gone", files: [changed or missing] }.
export function compare(home = appHome(), base = readBase()) {
  return Object.entries(base).map(([mod, { from, version, files }]) => {
    const dir = path.join(home, "mods", from);
    if (!fs.existsSync(dir)) return { mod, from, version, state: "gone", files: [] };
    const changed = Object.entries(files).filter(([file, was]) => {
      const now = path.join(dir, file);
      return !fs.existsSync(now) || print(now) !== was;
    }).map(([file]) => file);
    return { mod, from, version, state: changed.length ? "changed" : "same", files: changed };
  });
}

// The lines to tell a person, one per copy that is behind. Empty when all are as copied.
export function behind(home, base) {
  return compare(home, base).filter(c => c.state !== "same").map(c => c.state === "gone"
    ? `${c.mod}: Herdr no longer ships ${c.from}, the mod this is a copy of (copied at ${c.version}). Its look may be gone from this Herdr.`
    : `${c.mod}: Herdr changed ${c.files.map(f => `${c.from}/${f}`).join(", ")} since ${c.version}, when this copy was made. The marks still work as before, without those changes.`);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const home = appHome();
  if (!fs.existsSync(path.join(home, "mods"))) { console.error(`No Herdr app home at ${home}. Open the Herdr app once first.`); process.exit(2); }
  if (process.argv.includes("--record")) {
    const at = process.argv[process.argv.indexOf("--record") + 1];
    const base = readBase();
    for (const entry of Object.values(base)) {
      if (at && !at.startsWith("-")) entry.version = at;
      for (const file of Object.keys(entry.files)) entry.files[file] = print(path.join(home, "mods", entry.from, file));
    }
    fs.writeFileSync(path.join(here, "base.json"), JSON.stringify(base, null, 2) + "\n");
    console.log("Wrote base.json from the mods Herdr ships here.");
    process.exit(0);
  }
  const lines = behind(home);
  if (!lines.length) { console.log(`Up to date: both copies match what this Herdr ships (${Object.values(readBase()).map(e => `${e.from} ${e.version}`).join(", ")}).`); process.exit(0); }
  for (const line of lines) console.log(line);
  process.exit(1);
}
