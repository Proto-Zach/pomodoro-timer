const { app, BrowserWindow, ipcMain, Notification, clipboard, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { Store } = require('./shared/store.js');

// Keep app data in %APPDATA%\Pomodoro so the MCP server finds the same file.
const store = new Store();
let win;
let normalBounds = null;

function createWindow() {
  win = new BrowserWindow({
    width: 440,
    height: 640,
    minWidth: 220,
    minHeight: 120,
    frame: false,
    backgroundColor: '#1e1e2e',
    title: 'Pomodoro',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.setMenu(null);
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
}

// Live-reload tasks in the UI when Claude (via MCP) edits the data file.
function watchData() {
  fs.mkdirSync(store.dir, { recursive: true });
  let timer = null;
  try {
    fs.watch(store.dir, (_evt, file) => {
      if (file && !String(file).startsWith('pomodoro-data.json')) return;
      clearTimeout(timer);
      timer = setTimeout(() => win && !win.isDestroyed() && win.webContents.send('data:changed'), 150);
    });
  } catch (e) {
    console.error('Could not watch data folder', e);
  }
}

function mcpPaths() {
  const script = app.isPackaged
    ? path.join(process.resourcesPath, 'mcp-server.cjs')
    : path.join(__dirname, '..', 'build', 'mcp-server.cjs');
  return { exe: process.execPath, script, dataFile: store.file };
}

const handle = (channel, fn) => ipcMain.handle(channel, async (_e, ...args) => {
  try { return { ok: true, value: await fn(...args) }; }
  catch (e) { return { ok: false, error: e.message }; }
});

app.whenReady().then(() => {
  createWindow();
  watchData();

  // Window controls
  ipcMain.on('win:minimize', () => win.minimize());
  ipcMain.on('win:close', () => win.close());
  ipcMain.on('win:alwaysOnTop', (_e, on) => {
    // 'screen-saver' level keeps it above other always-on-top windows and most full-screen apps.
    win.setAlwaysOnTop(!!on, 'screen-saver');
    win.setVisibleOnAllWorkspaces(!!on);
  });
  ipcMain.on('win:compact', (_e, on) => {
    if (on) {
      normalBounds = win.getBounds();
      win.setMinimumSize(180, 90);
      win.setSize(240, 120);
    } else if (normalBounds) {
      win.setMinimumSize(220, 120);
      win.setBounds(normalBounds);
    }
  });
  ipcMain.on('win:progress', (_e, p, mode) => win.setProgressBar(p, { mode: mode || 'normal' }));
  ipcMain.on('win:title', (_e, t) => win.setTitle(t));
  ipcMain.on('notify', (_e, title, body) => {
    if (Notification.isSupported()) new Notification({ title, body, silent: true }).show();
    if (!win.isFocused()) win.flashFrame(true);
  });
  ipcMain.on('clipboard', (_e, text) => clipboard.writeText(String(text)));

  // Data
  handle('tasks:list', () => store.listTasks());
  handle('tasks:add', (t) => store.addTask(t));
  handle('tasks:update', (id, c) => store.updateTask(id, c));
  handle('tasks:reorder', (ids) => store.reorderTasks(ids));
  handle('tasks:move', (id, where) => store.moveTask(id, where));
  handle('tasks:delete', (id) => store.deleteTask(id));
  handle('tasks:setActive', (id) => store.setActiveTask(id));
  handle('sessions:log', (s) => store.logSession(s));
  handle('sessions:summary', (r) => store.summary(r));
  handle('mcp:paths', () => mcpPaths());
});

app.on('window-all-closed', () => app.quit());
