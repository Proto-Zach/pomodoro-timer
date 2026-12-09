# Pomo

<img src="build-resources/icon.png" width="96" alt="Pomo logo">

Pomo (from *pomo d'oro*, the golden apple that gave the tomato and the pomodoro their name) is a customizable pomodoro timer for Windows, with a task list that Claude can manage through MCP.

## Features
- Set focus, short break and long break lengths, and how many short breaks come before a long break.
- Jump straight to any segment (start with a break if you like), restart, or skip ahead.
- 492 themes: hand-made ones, editor favorites (Dracula, Nord, Solarized, Gruvbox, Catppuccin...) and 12 generated styles across 36 hues. Search, filter, favorite, or pick at random. Six font choices.
- Always on top (pin button or **T**), using the highest window level so it stays above other apps.
- Mini mode (**M**) shrinks it to just the time and start button.
- Tasks: pick the task you're working on and finished focus sessions are credited to it. Every session is logged. Reorder tasks by dragging or with the arrow buttons.
- Sound, Windows notification, and taskbar progress when a segment ends.
- MCP server so Claude can add, update and complete tasks, and read your study sessions and totals.

Keys: Space start/pause, R restart, S skip, 1/2/3 focus/short/long, T on top, M mini mode.

## Install
Download **Pomo-Setup-x.y.z.exe** from the [latest release](https://github.com/Proto-Zach/pomodoro-timer/releases/latest) and run it. It installs for your user only (no admin needed), adds Start menu and desktop shortcuts, and shows up in Settings > Apps for uninstalling.

The app isn't code-signed yet, so Windows SmartScreen may say "Windows protected your PC". Click **More info**, then **Run anyway**.

Pomo updates itself: it checks GitHub Releases on launch and every few hours, downloads new versions in the background, and installs them when you restart it. Turn this off in Settings > About. A portable zip is attached to each release too, but it doesn't auto-update.

## The logo
The snake is drawn in code (`src/renderer/logo.js`) so it can follow the active theme: the big loop uses the theme's focus color, the small loop its short-break color, and the bands its long-break color. `npm run icons` renders the fixed gold version into `build-resources/` for the installer and shortcuts.

## Develop
```
npm install
npm run build:mcp   # bundles the MCP server
npm start           # runs the app from source
npm test            # unit tests
npm run dist        # builds the installer (needs Windows, or Wine on Linux)
```

## Versions and releases
Versions follow [Semantic Versioning](https://semver.org): MAJOR for breaking changes, MINOR for new features, PATCH for fixes. Every change goes in [CHANGELOG.md](CHANGELOG.md), which is also what the app shows under What's new.

To release:
1. Add a `## [x.y.z] - YYYY-MM-DD` section to `CHANGELOG.md`.
2. Set `"version"` in `package.json` to the same number (`npm version x.y.z --no-git-tag-version`).
3. Commit and push to `main`.

When `package.json` has a version that isn't released yet, the **Release** workflow builds the installer on Windows, uses the changelog section as the patch notes, creates the `vx.y.z` tag, and publishes the GitHub Release. Installed copies pick it up automatically.

## Connect Claude
Open **Settings > Claude (MCP server)** in the app. It shows the exact config with your paths and has Copy buttons. The paths below assume the default install folder.

Claude Desktop (`%APPDATA%\Claude\claude_desktop_config.json`):
```json
{
  "mcpServers": {
    "pomo": {
      "command": "C:\\Users\\you\\AppData\\Local\\Programs\\Pomo\\Pomo.exe",
      "args": ["C:\\Users\\you\\AppData\\Local\\Programs\\Pomo\\resources\\mcp-server.cjs"],
      "env": { "ELECTRON_RUN_AS_NODE": "1" }
    }
  }
}
```
Claude Code:
```
claude mcp add pomo --scope user -e ELECTRON_RUN_AS_NODE=1 -- "%LOCALAPPDATA%\Programs\Pomo\Pomo.exe" "%LOCALAPPDATA%\Programs\Pomo\resources\mcp-server.cjs"
```
`ELECTRON_RUN_AS_NODE=1` makes Pomo.exe act as plain Node, so you don't need Node installed.

Tools: `list_tasks`, `add_task`, `update_task`, `reorder_tasks`, `move_task`, `complete_task`, `delete_task`, `set_active_task`, `list_study_sessions`, `study_summary`, `log_study_session`.

The app and the MCP server share `%APPDATA%\Pomo\pomo-data.json`. The app watches it, so changes from Claude show up right away.

## Layout
- `src/main.js` window, always-on-top, IPC, file watching
- `src/renderer/engine.js` timer logic (unit tested)
- `src/renderer/themes.js` theme library
- `src/shared/store.js` tasks and sessions on disk (shared with MCP)
- `src/mcp/server.js` MCP server, bundled to `resources/mcp-server.cjs`
