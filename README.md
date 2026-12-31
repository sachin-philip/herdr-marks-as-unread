<h1 align="center">
  <img src="assets/marks.svg" width="86" alt=""><br>
  Marks for Herdr
</h1>

<p align="center">
  Mark an agent as <strong>unread</strong> before you switch tasks.<br>
  A red badge keeps your place in the sidebar and clears when you return.
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#herdr-tui">TUI</a> ·
  <a href="#herdr-desktop-app">Desktop</a> ·
  <a href="#walkthrough">Walkthrough</a> ·
  <a href="#how-marks-work">How marks work</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-8897ab"></a>
  <a href="docs/tui.md"><img alt="Herdr TUI plugin" src="https://img.shields.io/badge/Herdr-TUI_plugin-367bb8"></a>
  <a href="herdr-app/RECIPE.md"><img alt="Herdr desktop mod" src="https://img.shields.io/badge/Herdr-desktop_mod-d85270"></a>
  <a href="https://github.com/sachin-philip/herdr-marks-as-unread/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/sachin-philip/herdr-marks-as-unread?style=social"></a>
</p>

[![The TUI shows unread beside an idle Codex agent. On desktop, hovering over an agent reveals the square Mark as unread button.](assets/mark-as-unread.png)](assets/mark-as-unread.png)

## Install

Choose the client you use. You can install both, but marks stay separate.

| Client | Requirements | Toggle the focused agent |
| --- | --- | --- |
| [Herdr TUI](#herdr-tui) | Herdr 0.9.3+, Node.js 18+, Python 3.11+ | <kbd>Ctrl</kbd> + <kbd>B</kbd> then <kbd>M</kbd> |
| [Herdr desktop app](#herdr-desktop-app) | Node.js 18+, `herdr-app` on your PATH, a layout with an Agents list | <kbd>⌘</kbd> + <kbd>Shift</kbd> + <kbd>M</kbd> |

### Herdr TUI

Run these commands in a shell inside Herdr on macOS or Linux.

```sh
herdr plugin install sachin-philip/herdr-marks-as-unread
herdr plugin action invoke local.herdr-marks.setup
```

Setup backs up your config, adds the badge to the sidebar, binds `prefix+m` and
reloads Herdr’s config. **Expand the agent rows** to see the badge. If you’ve
changed your prefix, use it in place of <kbd>Ctrl</kbd> + <kbd>B</kbd>.

<details>
<summary>Shortcut conflicts, updates and removal</summary>

Setup stops if another command uses `prefix+m`. Follow the
[manual configuration guide](docs/tui.md#manual-configuration) to choose another key
or add `$herdr_mark` to custom `rows_by_agent` layouts.

Update the plugin and rerun setup.

```sh
herdr plugin update local.herdr-marks
herdr plugin action invoke local.herdr-marks.setup
```

To uninstall, clear your marks and run `herdr plugin uninstall local.herdr-marks`.
Remove `$herdr_mark` and the plugin’s key binding from your config, then run
`herdr server reload-config`. See the [TUI guide](docs/tui.md) for linked installs.

</details>

### Herdr desktop app

Open the layout where you want marks. Tested on Herdr app 0.1.21 with `main`
and the [Asks](https://github.com/sachin-philip/herdr-agent-ask) layouts `asks`
and `asks-classic`. **Terminals** has no Agents list, so the installer stops
without changing anything there.

**With an agent** · Paste this into Claude Code or another agent running in Herdr.

```text
Install the unread marks mod from https://github.com/sachin-philip/herdr-marks-as-unread
in my current Herdr desktop layout. Follow herdr-app/RECIPE.md.
```

**From a terminal** · Run the installer with Herdr open.

```sh
git clone https://github.com/sachin-philip/herdr-marks-as-unread
cd herdr-marks-as-unread
node herdr-app/install.mjs
```

The installer copies `main` to `herdr-marks` or backs up a custom layout and
edits it in place. It changes only the Agents block, binds **Cmd+Shift+M** if
available and switches to the target layout.

<details>
<summary>Choose a layout, check compatibility or uninstall</summary>

From the cloned repository, you can add marks to an existing `asks` layout
without switching to it.

```sh
node herdr-app/install.mjs --layout asks --no-switch
```

The mod uses a copy of Herdr’s sidebar. After a Herdr update, check whether
the original files have changed.

```sh
node herdr-app/base.mjs
```

To restore the original Agents block and remove the shortcut from the current
layout, run the following command. Add `--layout asks` to target that layout instead.

```sh
node herdr-app/install.mjs --uninstall
```

See the [desktop recipe](herdr-app/RECIPE.md) for manual setup and verification.

</details>

## Walkthrough

1. **Save your place.** An agent finishes a review just as you need to switch tasks.
   Press your client’s shortcut. The red `unread` badge stays visible while you’re
   still looking at the review.
2. **Switch agents.** The badge stays beside the first agent. On desktop, you can
   also hover over any other agent and click the square to mark it without switching.
3. **Return to the review.** Focusing the marked agent clears the badge. To clear
   it yourself, press the shortcut again while focused or click the badge on desktop.

## How marks work

Marks leave agent status, sorting and notifications alone. An idle agent stays
idle, so a status filter can still hide it.

| Detail | TUI | Desktop |
| --- | --- | --- |
| Where to look | Expanded detail row, e.g. `unread · idle · claude` | Badge beside the name, unread count on folded sections and a red dot in the narrow Sheet sidebar |
| Where it’s saved | Pane metadata shared by clients on the same server | The `herdr.mark=unread` label on the terminal |
| When it expires | Pane closes or server restarts | Terminal closes. Marks survive app restarts. |

<details>
<summary>Set or clear a desktop mark from a shell</summary>

Replace `t4` with the agent’s terminal address. Remote addresses such as
`machine/t7` work too.

```sh
hc label t4 herdr.mark=unread
```

To clear the mark, leave the value empty.

```sh
hc label t4 herdr.mark=
```

</details>

## License

[MIT](LICENSE)
