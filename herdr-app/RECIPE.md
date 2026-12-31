# Agents with unread marks

The Agents list of the Herdr desktop app, with one addition: any agent you
want to come back to carries a small red `unread` badge after its name, and the
badge goes away by itself when you focus that agent. Everything else in the
list (sections, sorting, pins, helpers, the narrow rail) is Herdr's own.

![Agents with unread marks](preview.png)

Made on and tried with Herdr app 0.1.21. It works in Herdr's main layout, in the
layouts of [Asks](https://github.com/sachin-philip/herdr-agent-ask) (`asks`,
`asks-classic`) and in layouts of the earlier look. It does not apply to the
Terminals layout, which has no agents list.

## What you see

- Herdr's Agents list in the left sidebar under Spaces: the `Agents` heading,
  then `Needs you`, `Done`, `Working` and `Idle` sections (or spaces, when
  grouped), each agent a 30 px row with its program icon, name, age and status.
- A marked agent has a pill after its name: the word `unread` in 10 px
  semibold text, colour `theme().ansi1` (the theme's red) on the same red at
  15% opacity, 16 px tall, 4 px radius, 5 px side padding.
- Hovering an unmarked row shows a square outline icon (13 px, dim, red on
  hover) to the left of the pin icon. Hovering a marked row shows only the pin.
- A folded section (Herdr keeps `Idle` folded until you open it) shows the same
  pill on its header with a count, `2 unread`, when agents inside it are marked.
- In the narrow rail (sidebar under 160 px) a marked agent has a 5 px red dot at
  the top right of its cell. In the earlier look its number is red instead.

## How it behaves

- A mark is the label `herdr.mark=unread` on the agent's core terminal, set
  and removed with `hc label <address> herdr.mark=unread` and
  `hc label <address> herdr.mark=`. The mod reads it from `terminals()`, so
  marks survive app restarts, show in every Herdr client, and end with the
  terminal.
- `sheet-side-marks.toggle` (a key action, bound to `cmd-shift-m` in the
  layout's section of `keys.json`) marks or unmarks the focused terminal. If the
  focused terminal is not a listed agent, a 3 s warning toast says "No agent to
  mark". In the earlier look the action is `agents-marks.toggle`.
- Clicking the square icon marks that row. Clicking the `unread` pill clears
  it. Both stop the click from focusing the row.
- When the focused agent changes to one that is marked, the mark is cleared.
  Marking the agent currently in view keeps the mark until you leave and
  return. The focus at the moment the mod loads counts as already seen, so a
  reload never clears anything.
- Agent statuses are unchanged; a mark never changes sorting or sections.
- Label writes are deduplicated per address while one is in flight; a failed
  `hc` call shows an error toast with its stderr.

## Built from

- `mods/sheet-side-marks/`: Herdr's shipped `sheet-side` mod (0.1.21), the
  sidebar of the new look, copied whole. The layout uses it for one block only,
  the agents list (`props: { part: "agents" }`). Changes to Herdr's files:
  - `agents.js`: the lines that say `marks` or `marked`: the import, two fields
    in the constructor, `marksOf(all)` and `marks.seen(...)` in `rows`, the
    badge and the hover button in `row`, the count on a folded header, the dot
    in the rail.
  - `main.js`: `this.agents.marks.listen(cx)` after the list is made.
  - `marks.js` (new): `MARK_LABEL = "herdr.mark"`, `MARK = "unread"`,
    `marksOf(terminals())` and the class `Marks` with `listen` (a
    `nextCommand()` loop answering `toggle`), `set(address, on)` (runs
    `hc(["label", address, ...])`), `toggle(address)`, `seen(list, marked)`
    and the elements `badge`, `button`, `count` and `dot`.
- `mods/agents-marks/`: Herdr's shipped `agents` mod (0.1.21), the agents list
  of the earlier look, with the same `marks.js` and the same few lines.
- `install.mjs`: copies both mods, finds the block that draws the agents list
  and points it at the marks mod, binds the key, and ends with an error when
  the layout has no such block.
- `base.mjs` and `base.json`: a fingerprint of each Herdr file the copies were
  made from. `node base.mjs` says whether this Herdr still ships the same.
- `herdr` functions used beyond the shipped mods': `hc`, `nextCommand`,
  `notify`, `focused().terminal`.

## Install

Tell the person before installing: the mod runs `hc` (to write labels) and
reads nothing outside Herdr's own data.

```sh
node install.mjs
```

It takes the layout the person shows. One that is their own copy (for example
`asks`) is changed in place, with a backup beside it. One that Herdr ships
(`main`) is copied as `herdr-marks` first, because Herdr replaces its own
layouts on every start. `--layout <name>` picks another layout, `--as <name>`
another name for the copy, `--no-switch` leaves the shown layout alone and
`--uninstall` puts everything back.

By hand, the same four steps:

1. Copy `mods/sheet-side-marks/` and `mods/agents-marks/` into
   `~/.config/herdr-app/mods/`.
2. If the layout is Herdr's own:
   `herdr-app do layout.clone --name main --as herdr-marks`.
3. In that layout's file, find the block that draws the agents list and change
   its `mod`. In the new look it is
   `"content": { "mod": "sheet-side", "props": { "part": "agents" } }`: change
   `sheet-side` to `sheet-side-marks` in that block only (the layout has three
   more `sheet-side` blocks, for the top, the spaces and the foot; leave them).
   In the earlier look it is `"content": { "mod": "agents" }`: change it to
   `agents-marks`. Then search the file for `-marks`: no match means nothing
   was changed and the key will only show an error toast.
4. Add `"cmd-shift-m": "sheet-side-marks.toggle"` (or `agents-marks.toggle`)
   under `"layout:<that layout>"` in `~/.config/herdr-app/keys.json`. Ask before
   replacing a key the person already uses.

Then `herdr-app check ~/.config/herdr-app/mods/sheet-side-marks` must pass and
`herdr-app status` must list no errors.

## Next to Asks

Asks changes the spaces list, the tab bar and the panel of a layout. The marks
change only the agents list, so both fit in one layout and either can be
installed first. In an `asks` layout the result is `sheet-side-asks` for the
spaces, `sheet-side-marks` for the agents and Herdr's own `sheet-side` for the
top and the foot.

## Watch out

- Shipped layouts and mods are read-only; an edit to `mods/sheet-side/` is
  moved aside on the next start. The copy of the mod is required.
- The key must be under `layout:<the layout>` (or `global`): `<mod>.<command>`
  actions reach shown copies only.
- Only the agents block may use `sheet-side-marks`. The mod answers `toggle`
  once per agents list it draws.
- `marksOf` filters on `state === "live"`; a lost terminal's label is ignored
  until core gives it a shell again.
- Only agents (terminals reporting a status) are listed, so a mark on a plain
  shell is stored but never drawn. Helper rows under an agent carry no badge.
- `herdr-app shot` returns the last drawn frame; when the window is not
  redrawing (the person is away), repeated shots are byte-identical and prove
  nothing.
- Remote agents use `machine/t7` addresses; `hc label machine/t7 ...` accepts
  them unchanged.
- The copies do not follow Herdr. After a Herdr update run `node base.mjs`: it
  names the shipped files that changed since the copy was made. The marks keep
  working as before; to take Herdr's changes over, copy the shipped mod again,
  add the `marks` lines back, and run `node base.mjs --record <version>`.

## Done when

- `node --import ./tests/register.mjs --test tests/*.test.mjs` passes.
- `herdr-app check` passes for both mods and `herdr-app status` shows no errors.
- `hc label <idle agent> herdr.mark=unread` makes a red `unread` pill appear on
  that row within a second (open `Idle` first, or see the count on its
  header); `hc label <it> herdr.mark=` removes it.
- With another agent focused, `cmd-shift-m` adds the pill to the focused
  agent; pressing again removes it.
- Focusing a marked agent (click, `cmd-]`) removes its pill and
  `hc get <it> --json` no longer lists `herdr.mark`.
- Marking the focused agent keeps its pill until you focus another agent and
  come back.
