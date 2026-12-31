// The badge in Herdr's sidebar of the new look (sheet-side-marks).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { resetHerdr, agent, sheetSide, click, settle, coreLabels, sameBesidesMarks } from "herdr";
import { byId, texts } from "gpui-kit";

const H = globalThis.__herdr;
const read = p => fs.readFileSync(new URL(p, import.meta.url), "utf8");

test("a marked agent shows the red unread badge after its name, and no mark button", async () => {
  resetHerdr();
  agent("t1", { focused: true }); agent("t2", { marked: true });
  const list = await sheetSide();
  list.hover("t2");
  const tree = list.draw();
  const badge = byId(tree, "mark-t2");
  assert.ok(badge, "the badge is drawn");
  assert.deepEqual(badge.kids, ["unread"]);
  assert.equal(badge.set.text_color, "#ff0000");
  assert.equal(badge.set.bg, "#ff000026");
  assert.ok(byId(byId(tree, "agent-t2").kids, "mark-t2"), "inside the agent's own row");
  assert.equal(byId(tree, "mark-on-t2"), null, "a marked row offers no mark button");
  assert.ok(byId(tree, "pin-t2"), "the pin is still there");
  assert.equal(byId(tree, "mark-t1"), null, "an unmarked agent has no badge");
});

test("hovering an unmarked row shows the mark button, left of the pin, and a click marks it", async () => {
  resetHerdr(); H.hc = coreLabels;
  agent("t1", { focused: true }); agent("t2");
  const list = await sheetSide();
  assert.equal(byId(list.draw(), "mark-on-t2"), null, "no button without hover");
  list.hover("t2");
  const tree = list.draw();
  const row = byId(tree, "agent-t2");
  const order = row.kids.map(kid => byId([kid], "mark-on-t2") ? "mark" : byId([kid], "pin-t2") ? "pin" : null).filter(Boolean);
  assert.deepEqual(order, ["mark", "pin"]);
  click(tree, "mark-on-t2", list.cx); await settle();
  assert.deepEqual(H.calls, [["label", "t2", "herdr.mark=unread"]]);
  assert.equal(list.cx.stopped, 1, "the click does not focus the row");
  assert.equal(H.ran.filter(r => r[0] === "pane.focus").length, 0);
  assert.ok(byId(list.draw(), "mark-t2"));
});

test("clicking the badge clears the mark without focusing the row", async () => {
  resetHerdr(); H.hc = coreLabels;
  agent("t1", { focused: true }); agent("t2", { marked: true });
  const list = await sheetSide();
  click(list.draw(), "mark-t2", list.cx); await settle();
  assert.deepEqual(H.calls, [["label", "t2", "herdr.mark="]]);
  assert.equal(list.cx.stopped, 1);
  assert.equal(byId(list.draw(), "mark-t2"), null);
});

test("a lost terminal's label is ignored", async () => {
  resetHerdr();
  agent("t1", { focused: true }); agent("t2", { marked: true, state: "lost" });
  const list = await sheetSide();
  assert.equal(byId(list.draw(), "mark-t2"), null);
});

test("a folded section says how many of its agents are marked", async () => {
  resetHerdr();
  agent("t1", { focused: true, status: "working" }); agent("t2", { marked: true }); agent("t3", { marked: true }); agent("t4");
  const folded = await sheetSide({ idleOpen: false });
  let tree = folded.draw();
  assert.equal(byId(tree, "agent-t2"), null, "Herdr folds Idle until you open it");
  assert.deepEqual(byId(tree, "mark-count-status-idle")?.kids, ["2 unread"]);
  assert.equal(byId(tree, "mark-count-status-working"), null);
  const open = await sheetSide({ idleOpen: true });
  tree = open.draw();
  assert.equal(byId(tree, "mark-count-status-idle"), null, "an open section shows the badges instead");
  assert.ok(byId(tree, "mark-t2") && byId(tree, "mark-t3"));
});

test("the narrow rail shows a marked agent with a red dot", async () => {
  resetHerdr();
  agent("t1", { focused: true }); agent("t2", { marked: true });
  const list = await sheetSide();
  const tree = list.draw({ rail: true });
  assert.equal(byId(tree, "mark-dot-t2")?.set.bg, "#ff0000");
  assert.equal(byId(tree, "mark-dot-t1"), null);
  assert.equal(byId(tree, "mark-t2"), null, "no word in the rail");
});

test("a mark changes no section and no order", async () => {
  const draw = async marked => {
    resetHerdr();
    agent("t1", { focused: true, status: "working" }); agent("t2", { status: "blocked" }); agent("t3", { status: "idle", marked }); agent("t4", { status: "done" });
    const list = await sheetSide();
    return { words: texts(list.draw()).filter(w => w !== "unread"), order: H.order };
  };
  const plain = await draw(false), marked = await draw(true);
  assert.deepEqual(marked.order, plain.order);
  assert.deepEqual(marked.words, plain.words);
  assert.ok(plain.words.includes("Needs you") && plain.words.includes("Idle"));
});

test("besides the marks, the list is Herdr's 0.1.21 sheet-side", () => {
  for (const file of ["agents.js", "main.js", "menus.js", "sidebar.js", "spaces.js"]) {
    const { shipped, ours } = sameBesidesMarks(read(`fixtures/shipped/sheet-side/${file}`), read(`../mods/sheet-side-marks/${file}`), ["`· ${detail}`"]);
    assert.deepEqual(ours, shipped, file);
  }
  assert.deepEqual(JSON.parse(read("../mods/sheet-side-marks/mod.json")).cloned_from, { name: "sheet-side", version: "0.1.21" });
});
