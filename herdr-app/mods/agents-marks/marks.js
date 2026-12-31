// Unread marks (herdr-marks-as-unread). An agent carries a red `unread` badge while its
// terminal has the core label `herdr.mark=unread`. The label is display-only and is set
// with `hc label`, so every Herdr client sees it and it ends with the terminal.
// This file is the same in sheet-side-marks and agents-marks; the list beside it is Herdr's.
import { div, svg } from "gpui-kit";
import { agents, terminals, focused, hc, notify, nextCommand } from "herdr";

export const MARK_LABEL = "herdr.mark";
export const MARK = "unread";

// The addresses of live terminals that carry a mark. A lost terminal's label is ignored.
export const marksOf = all => new Set(all.filter(t => t.state === "live" && t.labels?.[MARK_LABEL]).map(t => t.address));

export class Marks {
  constructor() {
    // The agent that had focus at the last draw: undefined before the first, null for none.
    this.prevFocused = undefined;
    // Addresses whose label write is under way, so one click or one focus writes once.
    this.writes = new Set();
  }

  // Answers the key: `<mod>.toggle` marks or unmarks the terminal in focus.
  listen(cx) {
    cx.spawn(async cx => {
      for (;;) {
        const command = await nextCommand();
        if (command === "toggle") this.toggle(focused()?.terminal ?? focused()?.agent);
        cx.notify();
      }
    });
  }

  // Sets or clears the label. The badge follows what core reports back.
  set(address, on) {
    if (this.writes.has(address)) return Promise.resolve();
    this.writes.add(address);
    const failed = body => notify({ title: "Could not change the mark", body, level: "error" });
    let call;
    try { call = Promise.resolve(hc(["label", address, `${MARK_LABEL}=${on ? MARK : ""}`])); }
    catch (e) { call = Promise.reject(e); }
    return call
      .then(r => { if (r.code !== 0) failed((r.stderr ?? "").trim() || `hc exited ${r.code}`); })
      .catch(e => failed(String(e)))
      .finally(() => this.writes.delete(address));
  }

  // Only agents are listed, so only an agent can carry a mark you can see.
  toggle(address) {
    if (!address || !agents().some(a => a.address === address)) {
      notify({ title: "No agent to mark", body: "Focus an agent and press the shortcut again.", level: "warning", timeout: 3000 });
      return Promise.resolve();
    }
    return this.set(address, !marksOf(terminals()).has(address));
  }

  // Called on every draw. Arriving at a marked agent clears its mark. Marking the agent in
  // view keeps it until you leave and return. The focus at load counts as seen.
  seen(list, marked) {
    const current = list.find(a => a.focused)?.address;
    if (this.prevFocused !== undefined && current && current !== this.prevFocused && marked.has(current)) this.set(current, false);
    this.prevFocused = current ?? null;
  }

  // The red pill after an agent's name. A click clears the mark and does not focus the row.
  badge(t, a) {
    return div().id(`mark-${a.address}`).flex_none().flex().items_center().h(16).px(5).rounded(4)
      .bg(t.ansi1 + "26").text_size(10).font_semibold().text_color(t.ansi1).cursor_pointer()
      .tooltip("Clear the unread mark")
      .on_click((_e, cx) => { cx.stop_propagation(); this.set(a.address, false); cx.notify(); })
      .child(MARK);
  }

  // Shown on a hovered row that has no mark, left of the pin.
  button(t, a) {
    return div().id(`mark-on-${a.address}`).flex_none().p(2).rounded(4).text_color(t.dim).cursor_pointer()
      .hover(s => s.bg(t.hover).text_color(t.ansi1))
      .tooltip("Mark as unread")
      .on_click((_e, cx) => { cx.stop_propagation(); this.set(a.address, true); cx.notify(); })
      .child(svg("mods/workspace-chrome/square.svg").size(13));
  }

  // On the header of a folded section: how many of its agents are marked, so a mark on an
  // agent in the folded Idle section is not out of sight.
  count(t, id, n) {
    return div().id(`mark-count-${id}`).flex_none().flex().items_center().h(16).px(5).rounded(4)
      .bg(t.ansi1 + "26").text_size(10).font_semibold().text_color(t.ansi1).child(`${n} ${MARK}`);
  }

  // In the narrow rail there is no room for the word: a red dot on the agent's cell.
  dot(t, a) {
    return div().id(`mark-dot-${a.address}`).absolute().top(2).right(2).size(5).rounded_full().bg(t.ansi1);
  }
}
