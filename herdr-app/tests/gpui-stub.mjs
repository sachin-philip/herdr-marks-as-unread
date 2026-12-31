// Stand-in for gpui-kit and gpui-base under node --test. Every builder returns an element that
// records what it was given: its id, its children, its handlers (on_click...) and its other
// settings. `.when(cond, fn)` runs fn only when cond holds, as the real one does. Tests read the
// record through node(el) and look elements up by id with byId().
const NODE = Symbol("node");
function element(kind, arg) {
  const record = { kind, arg, id: null, kids: [], on: {}, set: {} };
  const el = new Proxy(function () {}, {
    get(_target, key) {
      if (key === NODE) return record;
      if (key === "then") return undefined;
      return (...args) => {
        if (key === "id") record.id = args[0];
        else if (key === "child") { if (args[0] != null) record.kids.push(args[0]); }
        else if (key === "children") record.kids.push(...args[0].filter(kid => kid != null));
        else if (key === "when") { if (args[0]) return args[1](el) ?? el; }
        else if (String(key).startsWith("on_")) record.on[key] = args.at(-1);
        else record.set[key] = args.length <= 1 ? args[0] ?? true : args;
        return el;
      };
    },
  });
  return el;
}
export const node = el => (el && typeof el === "function" ? el[NODE] : null);
// Every recorded element under the given ones, depth first.
export function walk(els, out = []) {
  for (const el of [els].flat()) {
    const record = node(el);
    if (!record) continue;
    out.push(record);
    walk(record.kids, out);
  }
  return out;
}
export const byId = (els, id) => walk(els).find(record => record.id === id) ?? null;
// The words drawn under the given elements, in order.
export const texts = els => walk(els).flatMap(record => record.kids.filter(kid => typeof kid === "string"));

export class View {}
export const div = () => element("div"), svg = path => element("svg", path), image = path => element("image", path);
export const v_flex = () => element("v_flex"), h_flex = () => element("h_flex");
export const ScrollHandle = { new: () => ({ scroll_to_item() {} }) };
