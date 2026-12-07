// Dev helper: launches the real app, drives it, and saves screenshots.
// Usage: electron test/shots.js <outDir>
const { app } = require('electron');
const fs = require('fs');
const path = require('path');
const out = path.resolve(process.argv[process.argv.length - 1]);
fs.mkdirSync(out, { recursive: true });
require('../src/main.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.on('browser-window-created', (_e, win) => {
  const wc = win.webContents;
  wc.on('console-message', (e) => console.log('[renderer]', e.level, e.message));
  wc.on('did-finish-load', async () => {
    const js = (s) => wc.executeJavaScript(s);
    const shot = async (name) => { await sleep(400); fs.writeFileSync(path.join(out, name + '.png'), (await wc.capturePage()).toPNG()); };
    try {
      await shot('1-timer');
      await js(`document.querySelector('[data-view=tasks]').click();
        document.getElementById('taskInput').value='Organic chem ch.5'; document.getElementById('taskEst').value='4';
        document.getElementById('taskForm').requestSubmit();`);
      await sleep(300);
      await js(`document.getElementById('taskInput').value='Calc problem set 7'; document.getElementById('taskForm').requestSubmit();`);
      await sleep(500);
      await shot('2-tasks');
      await js(`document.querySelector('[data-view=themes]').click()`);
      await shot('3-themes');
      await js(`document.querySelector('.theme-card[data-id="dracula"]').click(); document.querySelector('[data-view=timer]').click(); document.querySelector('[data-seg=short]').click(); document.getElementById('startBtn').click();`);
      await sleep(1500);
      await shot('4-dracula-short-running');
      await js(`document.querySelector('.theme-card[data-id="cyan-sunset"]').click(); document.querySelector('[data-seg=focus]').click()`);
      await shot('5-cyan-sunset');
      await js(`document.querySelector('[data-view=settings]').click()`);
      await shot('6-settings');
      const state = await js(`({onTop: document.getElementById('pinBtn').click() || document.getElementById('pinBtn').getAttribute('aria-pressed')})`);
      await sleep(200);
      console.log('pin pressed:', state.onTop, 'window alwaysOnTop:', win.isAlwaysOnTop());
      await js(`document.querySelector('[data-view=timer]').click(); document.getElementById('compactBtn').click()`);
      await sleep(500);
      await shot('7-mini');
      console.log('mini size', win.getSize());
    } catch (e) { console.error('SHOT ERROR', e); }
    app.quit();
  });
});
