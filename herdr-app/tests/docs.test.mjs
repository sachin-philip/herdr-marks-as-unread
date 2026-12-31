// The README and the RECIPE describe the install as it is: what they name exists.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const repo = path.dirname(app);
const readme = fs.readFileSync(path.join(repo, "README.md"), "utf8");
const recipe = fs.readFileSync(path.join(app, "RECIPE.md"), "utf8");
const part = readme.slice(readme.indexOf("## Herdr desktop app"), readme.indexOf("## License"));
const version = JSON.parse(fs.readFileSync(path.join(app, "mods", "sheet-side-marks", "mod.json"), "utf8")).cloned_from.version;

test("every file and folder the two texts name is in the repo", () => {
  for (const [text, root, names] of [
    [part, repo, ["herdr-app/install.mjs", "herdr-app/base.mjs", "herdr-app/RECIPE.md"]],
    [recipe, app, ["install.mjs", "base.mjs", "base.json", "preview.png", "mods/sheet-side-marks/", "mods/agents-marks/", "tests/register.mjs"]],
  ]) for (const name of names) {
    assert.ok(text.includes(name), `the text names ${name}`);
    assert.ok(fs.existsSync(path.join(root, name)), `${name} exists`);
  }
  for (const [, file] of recipe.matchAll(/`((?:mods\/[a-z-]+\/)?[a-z-]+\.(?:mjs|js|json))`/g)) {
    if (file === "keys.json") continue;
    const at = file.includes("/") ? [file] : [file, `mods/sheet-side-marks/${file}`];
    assert.ok(at.some(f => fs.existsSync(path.join(app, f))), `${file}, named in the RECIPE, exists`);
  }
});

test("the step that matched nothing on 0.1.21 is gone", () => {
  for (const text of [part, recipe]) {
    assert.doesNotMatch(text, /change (its|the)? ?`"mod": "agents"`\s+to `"mod": "agents-marks"`/);
    assert.doesNotMatch(text, /\bsed\b/);
    assert.doesNotMatch(text, /0\.1\.13/);
  }
  assert.match(recipe, /"mod": "sheet-side", "props": \{ "part": "agents" \}/, "the RECIPE names the block of the new look");
  assert.match(recipe, /no match means nothing\s+was changed/, "and how to tell that a hand edit did nothing");
});

test("both texts name the Herdr version it was tried on, the one the copies were made from", () => {
  assert.ok(part.includes(`Herdr app ${version}`));
  assert.ok(recipe.includes(`Herdr app ${version}`));
  assert.equal(JSON.parse(fs.readFileSync(path.join(app, "base.json"), "utf8"))["sheet-side-marks"].version, version);
});

test("the commands and names in the texts are the real ones", () => {
  const install = fs.readFileSync(path.join(app, "install.mjs"), "utf8");
  for (const option of ["--layout", "--as", "--no-switch", "--uninstall"]) {
    assert.ok(recipe.includes(option) && install.includes(`"${option}"`), option);
  }
  const marks = fs.readFileSync(path.join(app, "mods", "sheet-side-marks", "marks.js"), "utf8");
  for (const name of ["listen", "set", "toggle", "seen", "badge", "button", "count", "dot"]) assert.match(marks, new RegExp(`^  ${name}\\(`, "m"), `marks.js has ${name}`);
  assert.ok(install.includes('"cmd-shift-m"') && recipe.includes("cmd-shift-m") && part.includes("Cmd+Shift+M"));
  assert.equal(JSON.parse(fs.readFileSync(path.join(app, "keys.json"), "utf8"))["layout:herdr-marks"]["cmd-shift-m"], "sheet-side-marks.toggle");
  assert.match(fs.readFileSync(path.join(app, "base.mjs"), "utf8"), /--record/);
});
