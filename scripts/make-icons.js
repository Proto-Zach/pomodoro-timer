// Renders the fixed (gold) Pomo logo into the files Windows needs.
// Run with: npx electron scripts/make-icons.js
// Writes build-resources/icon.png (1024), build-resources/icon.ico (16-256) and src/renderer/icon.png (256).
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

function ico(pngs) {
  // ICO with PNG-compressed entries (supported since Windows Vista).
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(pngs.length, 4);
  const dir = Buffer.alloc(16 * pngs.length);
  let offset = 6 + dir.length;
  pngs.forEach(({ size, data }, i) => {
    const o = i * 16;
    dir.writeUInt8(size >= 256 ? 0 : size, o); dir.writeUInt8(size >= 256 ? 0 : size, o + 1);
    dir.writeUInt8(0, o + 2); dir.writeUInt8(0, o + 3);
    dir.writeUInt16LE(1, o + 4); dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(data.length, o + 8); dir.writeUInt32LE(offset, o + 12);
    offset += data.length;
  });
  return Buffer.concat([header, dir, ...pngs.map((p) => p.data)]);
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });
  await win.loadURL('data:text/html,<html><body></body></html>');
  await win.webContents.executeJavaScript(fs.readFileSync(path.join(root, 'src/renderer/logo.js'), 'utf8') + ';true');
  const sizes = [1024, 256, 128, 64, 48, 32, 24, 16];
  const out = await win.webContents.executeJavaScript(`(async () => {
    const r = {};
    for (const size of ${JSON.stringify(sizes)}) {
      // Small sizes skip the paper grain and shadow so the shape stays crisp.
      const svg = PomoLogo.svg({}, { paper: size >= 48 });
      r[size] = await new Promise((ok, bad) => {
        const img = new Image();
        img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = size;
          const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, size, size); ok(c.toDataURL('image/png')); };
        img.onerror = bad;
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      });
    }
    return r; })()`);
  const buf = (s) => Buffer.from(out[s].split(',')[1], 'base64');
  fs.mkdirSync(path.join(root, 'build-resources'), { recursive: true });
  fs.writeFileSync(path.join(root, 'build-resources/icon.png'), buf(1024));
  fs.writeFileSync(path.join(root, 'src/renderer/icon.png'), buf(256));
  fs.writeFileSync(path.join(root, 'build-resources/icon.ico'), ico([256, 128, 64, 48, 32, 24, 16].map((size) => ({ size, data: buf(size) }))));
  console.log('icons written');
  app.quit();
});
