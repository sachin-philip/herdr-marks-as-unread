#!/usr/bin/env node
// Puts the unread marks into the Herdr desktop app. Idempotent; --uninstall reverses it.
//
// A mod is only drawn when a block of the shown layout names it, so besides copying the two
// mods this changes one block: the one that draws the agents list. It is found by what it is,
// not by a text search:
//   - the new look (Herdr's main layout from 0.1.19, and Asks' `asks`): the block whose content
//     is { mod: "sheet-side", props: { part: "agents" } } gets sheet-side-marks;
//   - the earlier look (Asks' `asks-classic`, older copies): the block with mod "agents" gets
//     agents-marks.
// No other block is touched, so Asks' spaces list, tab bar and panel stay as they are.
// A layout with neither block is an error, and nothing is changed.
//
// A layout that is your own copy is changed in place (a backup is written beside it). One that
// Herdr ships (main) is replaced on every start, so it is copied first, as `herdr-marks`.
//   node install.mjs [--layout <name>] [--as herdr-marks] [--no-switch] [--uninstall]
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { appHome, behind } from "./base.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const HOME = appHome();
const MODS = { "sheet-side-marks": "sheet-side", "agents-marks": "agents" };   // ours -> Herdr's
const KEY = "cmd-shift-m";
const args = process.argv.slice(2);
const flag = n => args.includes(n);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const AS = opt("--as", "herdr-marks");

const readJson = (p, d) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return d; } };
const writeJson = (p, v) => fs.writeFileSync(p, JSON.stringify(v, null, 2) + "\n");
const stamp = () => new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
const fail = msg => { console.error(msg); process.exit(1); };
const app = (...a) => { try { return execFileSync("herdr-app", a, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return e.stdout || e.stderr || String(e); } };
const run = (cmd, params) => { const out = app("do", cmd, ...Object.entries(params).flatMap(([k, v]) => [`--${k}`, String(v)])); if (out.includes('"error"')) throw new Error(`${cmd}: ${out.trim()}`); return out; };
const all = (node, out = []) => { if (node && typeof node === "object") { out.push(node); for (const c of node.children ?? []) all(c, out); } return out; };
const layoutPath = name => path.join(HOME, "layouts", `${name}.json`);
// Our folders say so in mod.json; anything else under that name is someone's own and is left alone.
const ours = dir => /\(marks\)$/.test(readJson(path.join(dir, "mod.json"), {}).title ?? "");

// The block that draws the agents list, and the marks mod that takes its place.
function agentsBlock(layout) {
  const blocks = all(layout).filter(n => n.content && typeof n.content === "object");
  const sheet = blocks.find(n => ["sheet-side", "sheet-side-marks"].includes(n.content.mod) && n.content.props?.part === "agents");
  if (sheet) return { block: sheet, mod: "sheet-side-marks", look: "the new look" };
  const earlier = blocks.find(n => ["agents", "agents-marks"].includes(n.content.mod));
  if (earlier) return { block: earlier, mod: "agents-marks", look: "the earlier look" };
  return null;
}
const blocksOf = layout => [...new Set(all(layout).map(n => n.content?.mod).filter(Boolean))].join(", ") || "none";

if (!fs.existsSync(path.join(HOME, "layouts"))) fail(`No Herdr app home at ${HOME}. Open the Herdr app once first.`);
const shared = readJson(path.join(HOME, "shared.json"), {});
const shipped = readJson(path.join(HOME, "installed.json"), {});
const keysFile = path.join(HOME, "keys.json");
const source = opt("--layout", shared.layout ?? "main");
if (!fs.existsSync(layoutPath(source))) fail(`No layout named ${source} in ${path.join(HOME, "layouts")}.`);
// Herdr lists the layouts it ships, and rewrites them on every start.
const isShipped = name => `layout:${name}` in shipped || (!Object.keys(shipped).length && !readJson(layoutPath(name), {}).cloned_from);

if (flag("--uninstall")) {
  const layout = readJson(layoutPath(source), null);
  const found = layout && all(layout).find(n => n.content?.mod in MODS);
  if (found) {
    const was = found.content.mod;
    found.content.mod = MODS[was];
    fs.copyFileSync(layoutPath(source), `${layoutPath(source)}.before-marks-${stamp()}`);
    writeJson(layoutPath(source), layout);
    console.log(`layouts/${source}.json: the agents list is Herdr's ${MODS[was]} again.`);
  } else console.log(`layouts/${source}.json has no marks; left as it is.`);
  const keys = readJson(keysFile, null);
  const section = keys?.[`layout:${source}`];
  if (section && /^(sheet-side-marks|agents-marks)\.toggle$/.test(section[KEY] ?? "")) {
    delete section[KEY];
    if (!Object.keys(section).length) delete keys[`layout:${source}`];
    writeJson(keysFile, keys);
    console.log(`Keys: removed ${KEY} from layout:${source}.`);
  }
  // A mod stays while another layout still shows it.
  const layouts = fs.readdirSync(path.join(HOME, "layouts")).filter(f => f.endsWith(".json"));
  for (const mod of Object.keys(MODS)) {
    const users = layouts.filter(f => all(readJson(path.join(HOME, "layouts", f), null)).some(n => n.content?.mod === mod)).map(f => f.slice(0, -5));
    const dir = path.join(HOME, "mods", mod);
    if (users.length) console.log(`Kept mods/${mod}: ${users.join(", ")} still ${users.length > 1 ? "use" : "uses"} it.`);
    else if (fs.existsSync(dir) && ours(dir)) { fs.rmSync(dir, { recursive: true }); console.log(`Removed mods/${mod}.`); }
  }
  process.exit(0);
}

// 1. Look before writing anything: which layout, and does it have an agents list at all?
const target = isShipped(source) ? AS : source;
const before = readJson(layoutPath(target), null) ?? readJson(layoutPath(source), null);
if (!before) fail(`layouts/${source}.json could not be read.`);
if (!agentsBlock(before)) fail(
  `Layout ${source} has no agents list to put the marks in, so nothing was changed.\n` +
  `Looked for a block with content { mod: "sheet-side", props: { part: "agents" } } (the new look) or { mod: "agents" } (the earlier look).\n` +
  `This layout's blocks use: ${blocksOf(before)}.`);

// 2. Mods. Only ever replace folders that are ours.
for (const mod of Object.keys(MODS)) {
  const dst = path.join(HOME, "mods", mod);
  if (fs.existsSync(dst) && !ours(dst)) fail(`mods/${mod} exists and is not the marks mod. Move it aside first. Nothing else was changed.`);
}
for (const mod of Object.keys(MODS)) {
  const dst = path.join(HOME, "mods", mod);
  fs.rmSync(dst, { recursive: true, force: true });
  fs.cpSync(path.join(here, "mods", mod), dst, { recursive: true, filter: p => !/gpui-kit\.d\.ts$|jsconfig\.json$/.test(p) });   // Herdr writes those itself
}
console.log(`Copied mods: ${Object.keys(MODS).join(", ")}`);

// 3. A shipped layout is copied first; your own is changed where it is.
if (target !== source && !fs.existsSync(layoutPath(target))) {
  try { run("layout.clone", { name: source, as: target }); }
  catch {
    // The window is closed: copy the file ourselves.
    const copy = readJson(layoutPath(source), null);
    copy.cloned_from = { name: source, version: "unknown" };
    writeJson(layoutPath(target), copy);
  }
  if (!fs.existsSync(layoutPath(target))) fail(`Could not copy layout ${source} as ${target}.`);
  console.log(`Copied Herdr's layout ${source} as ${target} (Herdr replaces its own layouts on every start).`);
}

// 4. The one block.
const layout = readJson(layoutPath(target), null);
const found = agentsBlock(layout);
if (!found) fail(`layouts/${target}.json has no agents list; the marks were not added.`);
const wasMod = found.block.content.mod;
if (wasMod !== found.mod) {
  if (target === source) fs.copyFileSync(layoutPath(target), `${layoutPath(target)}.before-marks-${stamp()}`);
  found.block.content.mod = found.mod;
  writeJson(layoutPath(target), layout);
}
// Proof that the install did something: read the file back and find the marks in it.
const after = agentsBlock(readJson(layoutPath(target), null));
if (after?.block.content.mod !== found.mod) fail(`layouts/${target}.json does not show ${found.mod} after the change. The marks are not installed.`);
console.log(wasMod === found.mod
  ? `layouts/${target}.json already uses ${found.mod} for its agents list (${found.look}).`
  : `layouts/${target}.json: block "${found.block.id ?? "agents"}" now uses ${found.mod} instead of ${wasMod} (${found.look}). No other block changed.`);

// 5. The key, in this layout's section: a mod's command reaches it only where it is shown.
const action = `${found.mod}.toggle`;
const keys = readJson(keysFile, {});
const name = `layout:${target}`;
const section = { ...(target !== source ? keys[`layout:${source}`] : {}), ...(keys[name] ?? {}) };
const isOurs = v => /^(sheet-side-marks|agents-marks)\.toggle$/.test(v ?? "");
const taken = [section[KEY], keys.global?.[KEY]].find(v => v && !isOurs(v));
if (taken) console.warn(`Not binding ${KEY}: it already runs ${taken}. Add "<your key>": "${action}" under "${name}" in keys.json yourself.`);
else if (section[KEY] !== action || !keys[name]) {
  if (fs.existsSync(keysFile)) fs.copyFileSync(keysFile, `${keysFile}.before-marks-${stamp()}`);
  section[KEY] = action;
  keys[name] = section;
  writeJson(keysFile, keys);
}
console.log(`Keys: ${name} → ${JSON.stringify(taken ? keys[name] ?? {} : section)}`);

// 6. Is this Herdr still the one the copies were made from?
for (const line of behind(HOME)) console.warn(`Behind Herdr: ${line}`);

// 7. Load the mod once in Herdr's checker, then show the layout.
const out = app("check", path.join(HOME, "mods", found.mod));
const ok = /check passed/.test(out);
console.log(`check ${found.mod}: ${ok ? "ok" : out.trim()}`);
if (!ok) process.exit(1);
if (!flag("--no-switch") && shared.layout !== target) {
  try { run("layout.switch", { name: target }); console.log(`Switched to layout ${target}`); }
  catch (e) { console.warn(`Could not switch layouts (is the window open?): ${e.message}`); }
}
console.log(`Done. Press ${taken ? "your key" : KEY} to mark the agent you are in, or hover an agent and click the square.`);
