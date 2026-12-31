// The installer, end to end against a throwaway app home. `herdr-app` is a stand-in on PATH
// that records its calls and does what the installer needs (layout.clone, layout.switch, check),
// so nothing here touches a real Herdr app. The layouts are real: Herdr 0.1.21's main and
// Terminals, Asks' asks and asks-classic, and a herdr-marks copy made by the old written steps.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const dir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const readJson = p => JSON.parse(fs.readFileSync(p, "utf8"));
const fixture = name => readJson(path.join(dir, "tests", "fixtures", "layouts", `${name}.json`));
const all = (node, out = []) => { out.push(node); for (const c of node.children ?? []) all(c, out); return out; };
const mods = layout => all(layout).filter(n => n.content?.mod).map(n => [n.id ?? null, n.content.mod, n.content.props?.part ?? null]);

const STUB = `#!/usr/bin/env node
const fs = require("fs"), path = require("path");
const home = process.env.HERDR_APP_HOME, a = process.argv.slice(2);
fs.appendFileSync(path.join(home, "calls.log"), JSON.stringify(a) + "\\n");
const arg = n => a[a.indexOf("--" + n) + 1];
const json = (p, d) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return d; } };
const sharedFile = path.join(home, "shared.json");
if (a[0] === "do" && process.env.STUB_WINDOW === "closed") { console.log('{"error":"no window"}'); process.exit(1); }
if (a[0] === "do" && a[1] === "layout.clone") {
  const copy = json(path.join(home, "layouts", arg("name") + ".json"));
  copy.cloned_from = { name: arg("name"), version: "0.1.21" };
  fs.writeFileSync(path.join(home, "layouts", arg("as") + ".json"), JSON.stringify(copy, null, 2));
  console.log('{"ok":true}');
} else if (a[0] === "do" && a[1] === "layout.switch") {
  fs.writeFileSync(sharedFile, JSON.stringify({ ...json(sharedFile, {}), layout: arg("name") }));
  console.log('{"ok":true}');
} else if (a[0] === "check") {
  if (process.env.STUB_CHECK === "fail" || !fs.existsSync(path.join(a[1], "main.js"))) { console.log("check failed: " + a[1]); process.exit(1); }
  console.log("check passed: " + a[1]);
}
`;

// A fresh app home showing `shown`, with Herdr's own layouts listed as shipped.
function home(shown, { layouts = ["main", "terminals"], keys } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "marks-install-"));
  fs.mkdirSync(path.join(root, "layouts"));
  fs.mkdirSync(path.join(root, "mods"));
  fs.mkdirSync(path.join(root, "bin"));
  fs.writeFileSync(path.join(root, "bin", "herdr-app"), STUB, { mode: 0o755 });
  for (const name of new Set([...layouts, shown])) fs.writeFileSync(path.join(root, "layouts", `${name}.json`), JSON.stringify(fixture(name), null, 2) + "\n");
  fs.writeFileSync(path.join(root, "installed.json"), JSON.stringify({ "layout:main": {}, "layout:terminals": {}, "sheet-side": {}, agents: {} }));
  fs.writeFileSync(path.join(root, "shared.json"), JSON.stringify({ layout: shown }));
  if (keys) fs.writeFileSync(path.join(root, "keys.json"), JSON.stringify(keys, null, 2));
  // Herdr's own mods, as shipped: the installer compares its copies with them.
  fs.cpSync(path.join(dir, "tests", "fixtures", "shipped"), path.join(root, "mods"), { recursive: true });
  const install = (args = [], env = {}) => {
    const r = spawnSync(process.execPath, [path.join(dir, "install.mjs"), ...args], { encoding: "utf8", env: { ...process.env, HERDR_APP_HOME: root, PATH: `${path.join(root, "bin")}${path.delimiter}${process.env.PATH}`, ...env } });
    return { code: r.status, out: `${r.stdout}${r.stderr}` };
  };
  return {
    root, install,
    layout: name => readJson(path.join(root, "layouts", `${name}.json`)),
    raw: name => fs.readFileSync(path.join(root, "layouts", `${name}.json`), "utf8"),
    keys: () => readJson(path.join(root, "keys.json")),
    shown: () => readJson(path.join(root, "shared.json")).layout,
    has: rel => fs.existsSync(path.join(root, rel)),
    files: rel => fs.readdirSync(path.join(root, rel)),
  };
}
// Every block of `after` is as in `before`, except the one agents block.
function onlyAgentsChanged(before, after, from, to) {
  const was = mods(before), now = mods(after);
  assert.equal(now.length, was.length);
  const changed = now.filter((block, i) => block[1] !== was[i][1]);
  assert.deepEqual(changed.length, 1, "exactly one block changed");
  assert.equal(changed[0][1], to);
  assert.deepEqual(was.find(b => b[0] === changed[0][0]), [changed[0][0], from, changed[0][2]]);
  const { cloned_from: _a, ...rest } = after, { cloned_from: _b, ...orig } = before;
  assert.equal(JSON.stringify(rest).replace(`"mod":"${to}"`, `"mod":"${from}"`), JSON.stringify(orig), "nothing else in the layout changed");
}

test("Herdr 0.1.21's main layout: copied as herdr-marks, its sheet-side agents block gets the marks", () => {
  const h = home("main");
  const r = h.install();
  assert.equal(r.code, 0, r.out);
  assert.equal(h.raw("main"), JSON.stringify(fixture("main"), null, 2) + "\n", "Herdr's own layout is not edited");
  onlyAgentsChanged(fixture("main"), h.layout("herdr-marks"), "sheet-side", "sheet-side-marks");
  assert.deepEqual(mods(h.layout("herdr-marks")).find(b => b[1] === "sheet-side-marks"), ["agents", "sheet-side-marks", "agents"]);
  assert.deepEqual(h.keys()["layout:herdr-marks"], { "cmd-shift-m": "sheet-side-marks.toggle" });
  assert.equal(h.shown(), "herdr-marks");
  assert.ok(h.has("mods/sheet-side-marks/marks.js") && h.has("mods/agents-marks/marks.js"));
  assert.match(r.out, /block "agents" now uses sheet-side-marks instead of sheet-side/);
});

test("the old written step on 0.1.21 (rename mod agents) would match nothing here", () => {
  assert.equal(mods(fixture("main")).filter(b => b[1] === "agents").length, 0, "this is issue 1: main has no block with mod agents");
});

test("an asks layout is changed in place, and no Asks block is touched", () => {
  const h = home("asks", { layouts: ["main", "terminals"], keys: { "layout:asks": { "cmd-shift-a": "tabs-asks.toggle" }, global: { "cmd-shift-a": "tabs-asks.toggle" } } });
  const r = h.install();
  assert.equal(r.code, 0, r.out);
  onlyAgentsChanged(fixture("asks"), h.layout("asks"), "sheet-side", "sheet-side-marks");
  const now = mods(h.layout("asks"));
  for (const asksMod of ["sheet-side-asks", "tabs-asks", "asks"]) assert.ok(now.some(b => b[1] === asksMod), `${asksMod} is still there`);
  assert.equal(h.has("layouts/herdr-marks.json"), false, "no second layout is made");
  assert.equal(h.shown(), "asks");
  assert.deepEqual(h.keys()["layout:asks"], { "cmd-shift-a": "tabs-asks.toggle", "cmd-shift-m": "sheet-side-marks.toggle" });
  assert.deepEqual(h.keys().global, { "cmd-shift-a": "tabs-asks.toggle" });
  assert.equal(h.files("layouts").filter(f => f.startsWith("asks.json.before-marks-")).length, 1, "a backup of your layout sits beside it");
});

test("the earlier look (asks-classic): the agents mod becomes agents-marks", () => {
  const h = home("asks-classic");
  const r = h.install();
  assert.equal(r.code, 0, r.out);
  onlyAgentsChanged(fixture("asks-classic"), h.layout("asks-classic"), "agents", "agents-marks");
  assert.deepEqual(h.keys()["layout:asks-classic"], { "cmd-shift-m": "agents-marks.toggle" });
});

test("a herdr-marks layout from the old steps keeps working and is left as it is", () => {
  const h = home("herdr-marks", { keys: { "layout:herdr-marks": { "cmd-shift-m": "agents-marks.toggle" } } });
  fs.mkdirSync(path.join(h.root, "mods", "agents-marks"));
  fs.writeFileSync(path.join(h.root, "mods", "agents-marks", "mod.json"), JSON.stringify({ place: "none", title: "Agents (marks)", cloned_from: { name: "agents", version: "0.1.13" } }));
  fs.writeFileSync(path.join(h.root, "mods", "agents-marks", "main.js"), "// the 0.1.13 copy\n");
  const before = h.raw("herdr-marks");
  const r = h.install();
  assert.equal(r.code, 0, r.out);
  assert.equal(h.raw("herdr-marks"), before);
  assert.match(r.out, /already uses agents-marks/);
  assert.equal(readJson(path.join(h.root, "mods", "agents-marks", "mod.json")).cloned_from.version, "0.1.21", "the old copy of the mod is renewed");
  assert.deepEqual(h.keys()["layout:herdr-marks"], { "cmd-shift-m": "agents-marks.toggle" });
});

test("a layout with no agents list ends with an error, exit 1, and nothing changed", () => {
  const h = home("terminals");
  const r = h.install();
  assert.equal(r.code, 1);
  assert.match(r.out, /has no agents list to put the marks in, so nothing was changed/);
  assert.match(r.out, /terminals-bar/, "it says which blocks the layout has");
  assert.deepEqual(h.files("layouts").sort(), ["main.json", "terminals.json"]);
  assert.equal(h.has("mods/sheet-side-marks"), false);
  assert.equal(h.has("keys.json"), false);
  assert.equal(h.has("calls.log"), false, "the app was not asked to do anything");
});

test("a second run changes nothing", () => {
  const h = home("asks");
  assert.equal(h.install().code, 0);
  const layout = h.raw("asks"), keys = JSON.stringify(h.keys()), files = h.files("layouts").length + h.files(".").length;
  const r = h.install();
  assert.equal(r.code, 0, r.out);
  assert.equal(h.raw("asks"), layout);
  assert.equal(JSON.stringify(h.keys()), keys);
  assert.equal(h.files("layouts").length + h.files(".").length, files, "no new backups");
  assert.match(r.out, /already uses sheet-side-marks/);
  const m = home("main");
  assert.equal(m.install().code, 0);
  const copy = m.raw("herdr-marks");
  assert.equal(m.install(["--layout", "main"]).code, 0);
  assert.equal(m.raw("herdr-marks"), copy);
});

test("uninstall puts the block back and removes the key and the mods", () => {
  const h = home("asks", { keys: { "layout:asks": { "cmd-shift-a": "tabs-asks.toggle" } } });
  assert.equal(h.install().code, 0);
  const r = h.install(["--uninstall"]);
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(h.layout("asks"), fixture("asks"));
  assert.deepEqual(h.keys(), { "layout:asks": { "cmd-shift-a": "tabs-asks.toggle" } });
  assert.equal(h.has("mods/sheet-side-marks"), false);
  assert.equal(h.has("mods/agents-marks"), false);
  assert.ok(h.has("mods/sheet-side/agents.js"), "Herdr's own mods are not removed");
});

test("uninstalling one layout keeps a mod another layout still shows", () => {
  const h = home("asks", { layouts: ["main", "terminals", "asks-classic"] });
  assert.equal(h.install().code, 0);
  assert.equal(h.install(["--layout", "asks-classic", "--no-switch"]).code, 0);
  const r = h.install(["--uninstall", "--layout", "asks"]);
  assert.equal(r.code, 0, r.out);
  assert.equal(h.has("mods/sheet-side-marks"), false);
  assert.ok(h.has("mods/agents-marks/main.js"));
  assert.match(r.out, /Kept mods\/agents-marks: asks-classic still uses it/);
});

test("a key you already use is not taken", () => {
  const h = home("asks", { keys: { global: { "cmd-shift-m": "app.palette" } } });
  const r = h.install();
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /Not binding cmd-shift-m: it already runs app\.palette/);
  assert.deepEqual(h.keys(), { global: { "cmd-shift-m": "app.palette" } });
});

test("a mods folder of that name that is not ours stops the install before any change", () => {
  const h = home("asks");
  fs.mkdirSync(path.join(h.root, "mods", "sheet-side-marks"));
  fs.writeFileSync(path.join(h.root, "mods", "sheet-side-marks", "mod.json"), JSON.stringify({ title: "Mine" }));
  const before = h.raw("asks");
  const r = h.install();
  assert.equal(r.code, 1);
  assert.match(r.out, /is not the marks mod/);
  assert.equal(h.raw("asks"), before);
  assert.equal(h.has("mods/agents-marks"), false);
});

test("with the window closed the shipped layout is still copied", () => {
  const h = home("main");
  const r = h.install([], { STUB_WINDOW: "closed" });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(h.layout("herdr-marks").cloned_from, { name: "main", version: "unknown" });
  onlyAgentsChanged(fixture("main"), h.layout("herdr-marks"), "sheet-side", "sheet-side-marks");
  assert.match(r.out, /Could not switch layouts/);
});

test("a mod that fails Herdr's check ends with exit 1", () => {
  const h = home("asks");
  const r = h.install([], { STUB_CHECK: "fail" });
  assert.equal(r.code, 1);
  assert.match(r.out, /check failed/);
});

test("on a Herdr whose sidebar changed, the installer says the copy is behind", () => {
  const h = home("asks");
  fs.appendFileSync(path.join(h.root, "mods", "sheet-side", "agents.js"), "\n// a later Herdr\n");
  const r = h.install();
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /Behind Herdr: sheet-side-marks: Herdr changed sheet-side\/agents\.js since 0\.1\.21/);
  assert.doesNotMatch(home("asks").install().out, /Behind Herdr/);
});
