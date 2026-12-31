// base.mjs: is each copy still a copy of what this Herdr ships?
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { compare, behind, readBase } from "../base.mjs";

const dir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
function home() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "marks-base-"));
  fs.cpSync(path.join(dir, "tests", "fixtures", "shipped"), path.join(root, "mods"), { recursive: true });
  return root;
}
const cli = root => { const r = spawnSync(process.execPath, [path.join(dir, "base.mjs")], { encoding: "utf8", env: { ...process.env, HERDR_APP_HOME: root } }); return { code: r.status, out: `${r.stdout}${r.stderr}` }; };

test("with the shipped files as on 0.1.21 it says up to date", () => {
  const root = home();
  assert.deepEqual(compare(root).map(c => [c.mod, c.state]), [["sheet-side-marks", "same"], ["agents-marks", "same"]]);
  assert.deepEqual(behind(root), []);
  const r = cli(root);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /Up to date/);
});

test("one shipped file changed: it names that file and exits 1", () => {
  const root = home();
  fs.appendFileSync(path.join(root, "mods", "sheet-side", "agents.js"), "\n// changed by a later Herdr\n");
  assert.deepEqual(compare(root).find(c => c.mod === "sheet-side-marks"), { mod: "sheet-side-marks", from: "sheet-side", version: "0.1.21", state: "changed", files: ["agents.js"] });
  const r = cli(root);
  assert.equal(r.code, 1);
  assert.match(r.out, /sheet-side-marks: Herdr changed sheet-side\/agents\.js since 0\.1\.21/);
  assert.doesNotMatch(r.out, /agents-marks:/, "the copy that still matches is not named");
});

test("a shipped file that is gone counts as changed", () => {
  const root = home();
  fs.rmSync(path.join(root, "mods", "sheet-side", "menus.js"));
  assert.deepEqual(compare(root).find(c => c.mod === "sheet-side-marks").files, ["menus.js"]);
});

test("the shipped mod gone: it says the look is no longer there", () => {
  const root = home();
  fs.rmSync(path.join(root, "mods", "agents"), { recursive: true });
  const r = cli(root);
  assert.equal(r.code, 1);
  assert.match(r.out, /agents-marks: Herdr no longer ships agents/);
  assert.match(r.out, /look may be gone/);
});

test("base.json names every file of each copy that came from Herdr", () => {
  const base = readBase();
  for (const [mod, entry] of Object.entries(base)) {
    const ours = fs.readdirSync(path.join(dir, "mods", mod)).filter(f => f.endsWith(".js") && f !== "marks.js").sort();
    assert.deepEqual(Object.keys(entry.files).sort(), ours, mod);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, "mods", mod, "mod.json"), "utf8")).cloned_from, { name: entry.from, version: entry.version });
  }
});

test("no app home: exit 2 and a plain sentence", () => {
  const r = cli(path.join(os.tmpdir(), "no-such-herdr-home"));
  assert.equal(r.code, 2);
  assert.match(r.out, /No Herdr app home/);
});
