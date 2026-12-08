# Pomodoro

A customizable pomodoro timer for Windows, with a task list that Claude can manage through MCP.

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

## Run it
Download `Pomodoro-<version>-win.zip`, unzip it somewhere permanent (for example `C:\Apps\Pomodoro`), and run `Pomodoro.exe`.

From source: `npm install`, `npm run build:mcp`, `npm start`. Build the Windows zip with `npm run dist`.

## Connect Claude
Open **Settings > Claude (MCP server)** in the app. It shows the exact config with your paths and has Copy buttons.

Claude Desktop (`%APPDATA%\Claude\claude_desktop_config.json`):
```json
{
  "mcpServers": {
    "pomodoro": {
      "command": "C:\\Apps\\Pomodoro\\Pomodoro.exe",
      "args": ["C:\\Apps\\Pomodoro\\resources\\mcp-server.cjs"],
      "env": { "ELECTRON_RUN_AS_NODE": "1" }
    }
  }
}
```
Claude Code:
```
claude mcp add pomodoro --scope user -e ELECTRON_RUN_AS_NODE=1 -- "C:\Apps\Pomodoro\Pomodoro.exe" "C:\Apps\Pomodoro\resources\mcp-server.cjs"
```
`ELECTRON_RUN_AS_NODE=1` makes Pomodoro.exe act as plain Node, so you don't need Node installed.

Tools: `list_tasks`, `add_task`, `update_task`, `reorder_tasks`, `move_task`, `complete_task`, `delete_task`, `set_active_task`, `list_study_sessions`, `study_summary`, `log_study_session`.

The app and the MCP server share `%APPDATA%\Pomodoro\pomodoro-data.json`. The app watches it, so changes from Claude show up right away.

## Layout
- `src/main.js` window, always-on-top, IPC, file watching
- `src/renderer/engine.js` timer logic (unit tested)
- `src/renderer/themes.js` theme library
- `src/shared/store.js` tasks and sessions on disk (shared with MCP)
- `src/mcp/server.js` MCP server, bundled to `resources/mcp-server.cjs`
