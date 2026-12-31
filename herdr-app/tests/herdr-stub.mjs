// Stand-in for the "herdr" module under node --test. Tests steer it through globalThis.__herdr:
// the terminals, agents and panes lists, what focused() gives, the `hc` handler, the notices
// given to notify(), the commands given to run(), and the commands waiting for nextCommand().
const H = (globalThis.__herdr ??= {});
export const resetHerdr = () => {
  Object.assign(H, {
    terminals: [], agents: [], panes: [], spaces: [], focused: null, notices: [], ran: [], calls: [],
    store: new Map(), layout: {}, props: null, commands: [], waiting: [],
    hc: async () => ({ code: 0, stdout: "", stderr: "" }),
  });
  globalThis.localStorage = { data: new Map(), getItem(k) { return this.data.get(k) ?? null; }, setItem(k, v) { this.data.set(k, String(v)); }, removeItem(k) { this.data.delete(k); } };
  return H;
};
resetHerdr();
// Hands a key command to the mod, as "<mod>.<command>" does in the app.
export const sendCommand = command => { const wake = H.waiting.shift(); if (wake) wake(command); else H.commands.push(command); };
export const nextCommand = () => H.commands.length ? Promise.resolve(H.commands.shift()) : new Promise(resolve => H.waiting.push(resolve));
export const terminals = () => H.terminals;
export const agents = () => H.agents;
export const panes = () => H.panes;
export const spaces = () => H.spaces;
export const focused = () => H.focused;
export const hc = args => { H.calls.push(args); return H.hc(args); };
export const notify = n => { H.notices.push(n); };
export const run = (name, args) => { H.ran.push([name, args]); return null; };
export const shared = k => H.store.get(k) ?? null;
export const setShared = (k, v) => { H.store.set(k, v); };
export const setAgentOrder = order => { H.order = order; };
export const theme = () => ({ ansi1: "#ff0000", dim: "#777777", hover: "#222222", selected: "#333333", foreground: "#ffffff", muted: "#999999", blocked: "#ff8800", working: "#00aaff", done: "#00ff00", border: "#111111" });
export const layout = () => H.layout;
export const layoutOptions = () => ({});
export const props = () => H.props;
export const window = () => ({ visible: true, platform: "macos" });
export const checking = () => false;
export const keys = () => [];
export const updates = () => ({ app: {}, mode: "manual" });
export const openOverlay = o => { H.ran.push(["overlay", o]); };
export const closeOverlay = () => {};
export const exec = async () => ({ code: 127, stdout: "", stderr: "not found" });
export const machines = () => [];
export const watchFolder = () => {};

// A view's cx: timers never fire, spawn starts the task at once.
export const context = () => {
  const cx = { notified: 0, stopped: 0, notify() { cx.notified++; }, stop_propagation() { cx.stopped++; }, timer: { every() {}, after() {} }, spawn(task) { task(cx); } };
  return cx;
};
// Lets the promises a click or a key started run to their end.
export const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); await new Promise(resolve => setImmediate(resolve)); };

// One agent as agents() gives it, with its terminal. `label` sets herdr.mark on the terminal.
export function agent(address, { status = "idle", focused = false, marked = false, state = "live", pinned = false, space = "sp1", tab = `tab-${address}` } = {}) {
  H.agents.push({ address, status, focused, pinned, pane: `p-${address}`, tab, space, space_name: "Space", tab_name: address, seq: H.agents.length, program: { name: "Claude", key: "claude", icon: "icons/claude.svg" } });
  H.terminals.push({ address, state, status, labels: marked ? { "herdr.mark": "unread" } : {} });
  if (focused) H.focused = { agent: address, terminal: address };
}
// Moves focus, as clicking another agent does.
export function focus(address) {
  for (const a of H.agents) a.focused = a.address === address;
  H.focused = address ? { agent: address, terminal: address } : null;
}
// What `hc label` does in core: the label lands on the terminal.
export const coreLabels = async args => {
  if (args[0] === "label") { const t = H.terminals.find(t => t.address === args[1]); const [k, v] = args[2].split("="); if (v) t.labels[k] = v; else delete t.labels[k]; }
  return { code: 0, stdout: "", stderr: "" };
};

// The two lists that carry marks, behind one face, so the same rules are tested on both.
import { byId } from "./gpui-stub.mjs";

export async function sheetSide({ idleOpen = true } = {}) {
  localStorage.setItem("idle.open", String(idleOpen));
  const { AgentList } = await import("../mods/sheet-side-marks/agents.js");
  const { default: SheetSide } = await import("../mods/sheet-side-marks/main.js");
  const H = globalThis.__herdr;
  H.props = { part: "agents" };
  const cx = context();
  const view = new SheetSide();
  view.init(null, cx);
  if (!(view.agents instanceof AgentList)) throw new Error("the agents part did not make an AgentList");
  return {
    mod: "sheet-side-marks", cx, row: a => `agent-${a}`,
    draw: ({ rail = false } = {}) => view.agents.rows(theme(), rail),
    hover(a) { view.agents.hovered = a; },
  };
}

export async function earlier() {
  const { default: Agents } = await import("../mods/agents-marks/main.js");
  const H = globalThis.__herdr;
  H.props = null;
  const cx = context();
  const view = new Agents();
  view.init(null, cx);
  return {
    mod: "agents-marks", cx, row: a => `ag-${a}`,
    draw({ rail = false } = {}) { H.layout = { id: "root", children: [{ id: "sidebar", size: { px: rail ? 76 : 268 } }] }; return view.render(cx); },
    hover(a) { view.hovered = a; },
  };
}

export const click = (tree, id, cx) => {
  const el = byId(tree, id);
  if (!el?.on.on_click) throw new Error(`nothing to click at ${id}`);
  el.on.on_click({}, cx);
};

// Herdr's own file and our copy, each without the lines the marks added or changed.
export function sameBesidesMarks(shipped, ours, changed) {
  const keep = text => text.split("\n").filter(line => !/mark/i.test(line) && !changed.some(part => line.includes(part)));
  return { shipped: keep(shipped), ours: keep(ours) };
}

// The rules of a mark, the same in both lists. `make` gives a fresh list.
export function markRules(test, assert, make) {
  const H = globalThis.__herdr;
  const labels = () => H.calls.filter(c => c[0] === "label");

  test("the key marks the agent in focus, and a second press unmarks it", async () => {
    resetHerdr(); H.hc = coreLabels;
    agent("t1", { focused: true }); agent("t2");
    const list = await make();
    list.draw();
    sendCommand("toggle"); await settle();
    assert.deepEqual(labels(), [["label", "t1", "herdr.mark=unread"]]);
    assert.ok(byId(list.draw(), "mark-t1"), "the badge shows after core has the label");
    sendCommand("toggle"); await settle();
    assert.deepEqual(labels().at(-1), ["label", "t1", "herdr.mark="]);
    assert.equal(byId(list.draw(), "mark-t1"), null);
    assert.equal(labels().length, 2, "one label write per press");
  });

  test("the key on a terminal that is no agent says so and sets nothing", async () => {
    resetHerdr(); H.hc = coreLabels;
    agent("t1");
    H.terminals.push({ address: "t9", state: "live", labels: {} });
    H.focused = { terminal: "t9" };
    const list = await make();
    list.draw();
    sendCommand("toggle"); await settle();
    assert.equal(labels().length, 0);
    assert.equal(H.notices.length, 1);
    assert.equal(H.notices[0].title, "No agent to mark");
    assert.equal(H.notices[0].timeout, 3000);
  });

  test("arriving at a marked agent clears its mark", async () => {
    resetHerdr(); H.hc = coreLabels;
    agent("t1", { focused: true }); agent("t2", { marked: true });
    const list = await make();
    list.draw();
    assert.equal(labels().length, 0, "a mark on an agent you are not in stays");
    focus("t2"); list.draw(); await settle();
    assert.deepEqual(labels(), [["label", "t2", "herdr.mark="]]);
    assert.equal(byId(list.draw(), "mark-t2"), null);
  });

  test("marking the agent in view keeps the mark until you leave and return", async () => {
    resetHerdr(); H.hc = coreLabels;
    agent("t1", { focused: true }); agent("t2");
    const list = await make();
    list.draw();
    sendCommand("toggle"); await settle();
    list.draw(); list.draw(); await settle();
    assert.ok(byId(list.draw(), "mark-t1"), "still marked while you stay");
    focus("t2"); list.draw(); await settle();
    assert.ok(byId(list.draw(), "mark-t1"), "still marked after you left");
    focus("t1"); list.draw(); await settle();
    assert.equal(byId(list.draw(), "mark-t1"), null, "cleared when you came back");
    assert.equal(labels().length, 2);
  });

  test("a reload clears nothing: the focus at load counts as seen", async () => {
    resetHerdr(); H.hc = coreLabels;
    agent("t1", { focused: true, marked: true });
    const list = await make();
    list.draw(); list.draw(); await settle();
    assert.equal(labels().length, 0);
    assert.ok(byId(list.draw(), "mark-t1"));
  });

  test("one focus clears once, even when the list is drawn again before core answers", async () => {
    resetHerdr();
    let answer;
    H.hc = () => new Promise(resolve => { answer = resolve; });
    agent("t1", { focused: true }); agent("t2", { marked: true });
    const list = await make();
    list.draw();
    focus("t2"); list.draw(); focus("t1"); list.draw(); focus("t2"); list.draw();
    assert.equal(labels().length, 1);
    answer({ code: 0, stdout: "", stderr: "" }); await settle();
  });

  test("a failed hc call shows its error", async () => {
    resetHerdr();
    H.hc = async () => ({ code: 1, stdout: "", stderr: "no such terminal t1\n" });
    agent("t1", { focused: true });
    const list = await make();
    list.draw();
    sendCommand("toggle"); await settle();
    assert.equal(H.notices.length, 1);
    assert.deepEqual([H.notices[0].title, H.notices[0].body, H.notices[0].level], ["Could not change the mark", "no such terminal t1", "error"]);
    H.hc = async () => { throw new Error("hc is not running"); };
    sendCommand("toggle"); await settle();
    assert.match(H.notices[1].body, /hc is not running/);
  });
}
