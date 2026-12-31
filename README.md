# Herdr Marks as Unread

![Mark as unread in the Herdr TUI (prefix, then M) and in the Herdr app (hover an agent, click the unread icon)](assets/mark-as-unread.png)

Flag an agent you want to come back to. It gets a red `unread` badge in the
sidebar, and the badge clears by itself when you return to it. The mark is
display-only: it never changes the agent's status, name, or notifications.

Works in both Herdrs, with a separate implementation for each:

| You run | Install from |
|---|---|
| The Herdr TUI (`herdr` 0.9.3+) | the repo root, with `herdr plugin install` |
| The Herdr desktop app | the `herdr-app/` folder, as a Herdr mod |

Marks set in one are not shown by the other.

## Herdr TUI

From a shell inside Herdr:

```sh
herdr plugin install sachin-philip/herdr-marks-as-unread
herdr plugin action invoke local.herdr-marks.setup
```

Setup adds the badge to your sidebar layout, binds `prefix+m`, and reloads the
config. Rerun it after updating. Needs Node.js 18+ and Python 3.11+.

Press **Control+B**, release, then **M** to mark the focused agent. Press again
to unmark. Switch away; when you come back, the mark clears.

Details, manual configuration, development, and uninstall: [docs/tui.md](docs/tui.md).

## Herdr desktop app

Open Claude Code (or another agent) in a Herdr terminal and ask:

```
Add the Herdr mod from https://github.com/sachin-philip/herdr-marks-as-unread,
folder herdr-app. Follow its RECIPE.md.
```

Or yourself, with Node.js 18+:

```sh
git clone https://github.com/sachin-philip/herdr-marks-as-unread
node herdr-marks-as-unread/herdr-app/install.mjs
```

The installer puts the marks into the layout you show. A layout of your own is
changed in place, with a backup beside it; Herdr's `main` is copied as
`herdr-marks` first. It changes one block, the agents list, and stops with an
error if the layout has none. `--uninstall` puts everything back.

Press **Cmd+Shift+M** to mark the focused agent, or hover its row and click the
square icon. Click the badge, or focus the agent, to clear it. From a shell,
`hc label t4 herdr.mark=unread` sets a mark and `hc label t4 herdr.mark=` clears it.

Tried on Herdr app 0.1.21, in its main layout and next to
[Asks](https://github.com/sachin-philip/herdr-agent-ask). The mod is a copy of
Herdr's sidebar and does not follow Herdr's later changes to it; after a Herdr
update, `node herdr-app/base.mjs` says whether the copy is behind. Everything
else, and the steps by hand: [herdr-app/RECIPE.md](herdr-app/RECIPE.md).

## License

MIT. See [LICENSE](LICENSE).
