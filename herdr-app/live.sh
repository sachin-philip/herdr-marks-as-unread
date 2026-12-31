#!/bin/sh
# The real thing: the marks in the Herdr app that is running on this computer. Needs the app
# open with the marks installed (node install.mjs). It sets marks and takes them away again:
# on the agent in focus through the key's command, and on one other agent through hc.
set -e
cd "$(dirname "$0")"
exec node --input-type=module - <<'JS'
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";

const HOME = process.env.HERDR_APP_HOME || path.join(os.homedir(), ".config", "herdr-app");
const sh = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return `${e.stdout ?? ""}${e.stderr ?? ""}` || String(e); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const say = (ok, what, more = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${what}${more ? `: ${more}` : ""}`); if (!ok) failed++; };
const marked = t => JSON.parse(sh("hc", ["get", t, "--json"])).labels?.["herdr.mark"] === "unread";
// Core's answer can take a moment to arrive.
const until = async test => { for (let i = 0; i < 25; i++) { if (test()) return true; await sleep(200); } return false; };

// 1. Both mods load in Herdr's checker, as they are in the repo and as they are installed.
for (const dir of ["mods/sheet-side-marks", "mods/agents-marks", path.join(HOME, "mods/sheet-side-marks"), path.join(HOME, "mods/agents-marks")]) {
  const out = sh("herdr-app", ["check", path.resolve(dir)]);
  say(/check passed/.test(out), `herdr-app check ${dir.replace(HOME, "<app home>")}`, /check passed/.test(out) ? "" : out.trim());
}

// 2. The app reports no errors, and the layout it shows has the marks in its agents block.
const status = JSON.parse(sh("herdr-app", ["status"]));
say(Array.isArray(status.errors) && status.errors.length === 0, "herdr-app status has no errors", JSON.stringify(status.errors));
const all = (n, out = []) => { out.push(n); for (const c of n.children ?? []) all(c, out); return out; };
const layout = JSON.parse(fs.readFileSync(path.join(HOME, "layouts", `${status.layout}.json`), "utf8"));
const mod = all(layout).map(n => n.content?.mod).find(m => m === "sheet-side-marks" || m === "agents-marks");
say(Boolean(mod), `the shown layout (${status.layout}) draws its agents list with a marks mod`, mod ?? "none found");
if (!mod) process.exit(1);
const mods = all(layout).map(n => n.content?.mod).filter(Boolean);
if (mods.includes("tabs-asks")) say(mods.includes("asks") && (mods.includes("sheet-side-asks") || mods.includes("spaces-asks")), "Asks is in the same layout, with its own blocks", mods.join(", "));

// 3. The command the key runs reaches the mod. Issue 1 was this command being unknown.
const agent = status.agent;
if (!agent) say(false, "an agent is in focus, to try the key on");
else {
  const was = marked(agent);
  const first = sh("herdr-app", ["do", `${mod}.toggle`]);
  say(/"ok":\s*true/.test(first), `the app knows ${mod}.toggle`, /"ok":\s*true/.test(first) ? "" : first.trim());
  say(await until(() => marked(agent) === !was), `the key ${was ? "cleared" : "set"} the mark on the agent in focus (${agent})`);
  // A press while the last one is still being written is dropped, so wait as a person would.
  await sleep(1000);
  sh("herdr-app", ["do", `${mod}.toggle`]);
  say(await until(() => marked(agent) === was), `a second press put it back (${was ? "marked" : "not marked"})`);
}

// 4. A mark set from a shell on another agent reads back, and is removed again.
const other = JSON.parse(sh("hc", ["ls", "--json"])).terminals.find(t => t.status && t.state === "live" && t.address !== agent && !t.address.includes("/") && !marked(t.address));
if (!other) say(false, "a second agent without a mark, to try hc label on");
else {
  sh("hc", ["label", other.address, "herdr.mark=unread"]);
  say(await until(() => marked(other.address)), `hc label ${other.address} herdr.mark=unread reads back`);
  sh("hc", ["label", other.address, "herdr.mark="]);
  say(await until(() => !marked(other.address)), `hc label ${other.address} herdr.mark= removes it`);
}

// 5. The copies are still copies of what this Herdr ships.
const base = sh("node", ["base.mjs"]);
say(/Up to date/.test(base), "the copies match the Herdr on this computer", /Up to date/.test(base) ? "" : base.trim());

// 6. The TUI plugin is untouched: its tests still pass.
const tui = sh("node", ["--test", "../marks.test.mjs"]);
say(/ℹ fail 0/.test(tui) && /ℹ pass 22/.test(tui), "the 22 tests of the TUI plugin pass");

console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
JS
