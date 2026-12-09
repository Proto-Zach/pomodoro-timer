# Changelog

All notable changes to Pomodoro are listed here. Versions follow [Semantic Versioning](https://semver.org): MAJOR.MINOR.PATCH.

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
