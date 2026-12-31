// The agents list of the earlier look (agents-marks): the same marks, on Herdr's 0.1.21 list.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { resetHerdr, agent, earlier, click, settle, coreLabels, markRules, sameBesidesMarks } from "herdr";
import { byId, walk } from "gpui-kit";

const H = globalThis.__herdr;
const read = p => fs.readFileSync(new URL(p, import.meta.url), "utf8");

markRules(test, assert, earlier);

test("the earlier list shows the badge, the hover button and the click to clear", async () => {
  resetHerdr(); H.hc = coreLabels;
  agent("t1", { focused: true }); agent("t2", { marked: true }); agent("t3");
  const list = await earlier();
  list.hover("t3");
  let tree = list.draw();
  assert.deepEqual(byId(byId(tree, "ag-t2").kids, "mark-t2")?.kids, ["unread"]);
  assert.ok(byId(tree, "mark-on-t3"));
  click(tree, "mark-on-t3", list.cx); await settle();
  click(tree, "mark-t2", list.cx); await settle();
  assert.deepEqual(H.calls, [["label", "t3", "herdr.mark=unread"], ["label", "t2", "herdr.mark="]]);
  tree = list.draw();
  assert.ok(byId(tree, "mark-t3"));
  assert.equal(byId(tree, "mark-t2"), null);
});

test("in the narrow rail a marked agent's number is red", async () => {
  resetHerdr();
  agent("t1", { focused: true }); agent("t2", { marked: true });
  const list = await earlier();
  const tree = list.draw({ rail: true });
  const red = a => walk(byId(tree, `ag-${a}`).kids).some(r => r.set.text_color === "#ff0000");
  assert.equal(red("t2"), true);
  assert.equal(red("t1"), false);
});

test("besides the marks, the list is Herdr's 0.1.21 agents mod", () => {
  const { shipped, ours } = sameBesidesMarks(read("fixtures/shipped/agents/main.js"), read("../mods/agents-marks/main.js"), ["String(i + 1)", "sortMenu: true } }))", "`\\u00b7 ${more}`"]);
  assert.deepEqual(ours, shipped);
  assert.deepEqual(JSON.parse(read("../mods/agents-marks/mod.json")).cloned_from, { name: "agents", version: "0.1.21" });
  assert.equal(read("../mods/agents-marks/marks.js"), read("../mods/sheet-side-marks/marks.js"), "one set of rules in both mods");
});
