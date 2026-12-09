# Changelog

All notable changes to Pomo (called Pomodoro before 1.1.0) are listed here. Versions follow [Semantic Versioning](https://semver.org): MAJOR.MINOR.PATCH.

## [1.1.0] - 2026-12-09

Pomodoro is now **Pomo**, with a new logo.

### Added
- New logo: the Pomodoroborus, a cut-paper snake looping in a figure eight and biting its own tail. The big loop is focus and the small loop is your break.
- The logo takes the colors of your theme. It shows in the title bar, and the window and taskbar icon repaint when you switch themes. The installer, Start menu and desktop shortcut use the gold version.

### Changed
- Renamed to Pomo everywhere: window, installer, shortcuts, and Settings > Apps.
- Your tasks, study sessions, settings and theme move over to the new name on first launch.
- The MCP server is now called `pomo`. If you set it up before, copy the new config from Settings > Claude (MCP server).

## [1.0.0] - 2026-12-08

The first full release, now a proper Windows app.

### Added
- **Windows installer** with Start menu and desktop shortcuts, a choice of install folder, and an uninstaller in Settings > Apps.
- **Automatic updates.** Pomodoro checks GitHub for new releases, downloads them in the background, and installs them when you restart. You can turn this off in Settings > About.
- **What's new** screen, shown once after each update and anytime from Settings > About.
- App icon, version, and publisher details in Windows.
- Opening Pomodoro a second time brings the existing window forward instead of starting another copy.

### Changed
- Windows notifications now show under Pomodoro's own name and icon.
- The Claude (MCP) setup in Settings points at the installed app, so its path stays the same across updates.

## [0.2.0] - 2026-12-08

### Added
- Reorder tasks by dragging them or with the ▲▼ buttons.
- Claude can reorder tasks with the new `reorder_tasks` and `move_task` MCP tools.

## [0.1.0] - 2026-12-07

The first version.

### Added
- Timer with adjustable focus, short break, and long break lengths, and a setting for how many short breaks come before a long break.
- Jump straight to any segment (start with a break if you like), restart, or skip ahead.
- 492 themes with search, categories, favorites and a random pick, plus six fonts.
- Always on top (pin button or **T**), and mini mode (**M**).
- Task list. Finished focus sessions are credited to the task you're working on, and every session is logged.
- MCP server so Claude can manage your tasks and read your study sessions and totals.
- Sound, Windows notification, and taskbar progress when a segment ends.
