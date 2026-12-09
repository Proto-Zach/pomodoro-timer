const { app, BrowserWindow, ipcMain, Notification, clipboard, shell, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { Store, appDataRoot, OLD_DIR_NAME } = require('./shared/store.js');

const APP_ID = 'com.protozach.pomodoro';
const RELEASES_URL = 'https://github.com/Proto-Zach/pomodoro-timer/releases';

// Pomo used to be called Pomodoro. Bring its settings, theme and window state along
// (Chromium's Local Storage lives in the userData folder) the first time Pomo starts.
function migrateUserData() {
  try {
    const target = app.getPath('userData');
    const old = path.join(appDataRoot(), OLD_DIR_NAME);
    if (fs.existsSync(path.join(target, 'Local Storage')) || !fs.existsSync(path.join(old, 'Local Storage'))) return;
    fs.mkdirSync(target, { recursive: true });
    fs.cpSync(path.join(old, 'Local Storage'), path.join(target, 'Local Storage'), { recursive: true, filter: (src) => !/LOCK$/i.test(src) });
  } catch (e) {
    console.error('Settings migration failed', e);
  }
}
migrateUserData();

// Windows: tie notifications and the taskbar to the installed app's shortcut.
app.setAppUserModelId(APP_ID);

// Only one copy of the app at a time; a second launch focuses the first.
if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}
app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
});

// Keep app data in %APPDATA%\Pomo so the MCP server finds the same file.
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
    title: 'Pomo',
    icon: path.join(__dirname, 'renderer', 'icon.png'),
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
    if (url.startsWith('https://github.com/Proto-Zach/pomodoro-timer')) shell.openExternal(url);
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

// ---------- auto-update (GitHub Releases) ----------
let updater = null;
let updateState = { status: 'idle', version: null, error: null, progress: 0 };
function sendUpdate(patch) {
  updateState = Object.assign({}, updateState, patch);
  if (win && !win.isDestroyed()) win.webContents.send('update:state', updateState);
}
function setupUpdater() {
  if (!app.isPackaged) return; // nothing to update when running from source
  try {
    ({ autoUpdater: updater } = require('electron-updater'));
  } catch (e) {
    console.error('electron-updater unavailable', e);
    return;
  }
  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;
  updater.on('checking-for-update', () => sendUpdate({ status: 'checking', error: null }));
  updater.on('update-available', (i) => sendUpdate({ status: 'downloading', version: i.version, progress: 0 }));
  updater.on('update-not-available', () => sendUpdate({ status: 'latest' }));
  updater.on('download-progress', (p) => sendUpdate({ status: 'downloading', progress: Math.round(p.percent) }));
  updater.on('update-downloaded', (i) => sendUpdate({ status: 'ready', version: i.version }));
  updater.on('error', (e) => sendUpdate({ status: 'error', error: String((e && e.message) || e).split('\n')[0] }));
}
async function checkForUpdates() {
  if (!updater) { sendUpdate({ status: app.isPackaged ? 'error' : 'dev', error: app.isPackaged ? 'Updater not available' : null }); return updateState; }
  try { await updater.checkForUpdates(); } catch (e) { sendUpdate({ status: 'error', error: String(e.message || e).split('\n')[0] }); }
  return updateState;
}

function readChangelog() {
  try { return fs.readFileSync(path.join(__dirname, '..', 'CHANGELOG.md'), 'utf8'); }
  catch { return ''; }
}

app.whenReady().then(() => {
  createWindow();
  watchData();
  setupUpdater();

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
  // The window and taskbar icon follow the theme: the renderer paints the logo and sends a PNG.
  let themedIcon = null;
  ipcMain.on('win:icon', (_e, dataUrl) => {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,') || dataUrl.length > 2_000_000) return;
    const img = nativeImage.createFromDataURL(dataUrl);
    if (img.isEmpty()) return;
    themedIcon = img;
    win.setIcon(img);
  });
  ipcMain.on('notify', (_e, title, body) => {
    if (Notification.isSupported()) new Notification({ title, body, silent: true, icon: themedIcon || undefined }).show();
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
  handle('app:info', () => ({ version: require('../package.json').version, packaged: app.isPackaged, releasesUrl: RELEASES_URL }));
  handle('app:changelog', () => readChangelog());
  handle('update:check', () => checkForUpdates());
  handle('update:state', () => updateState);
  handle('update:install', () => { if (updater && updateState.status === 'ready') setImmediate(() => updater.quitAndInstall(false, true)); return true; });
  ipcMain.on('open:releases', () => shell.openExternal(RELEASES_URL));
});

app.on('window-all-closed', () => app.quit());
