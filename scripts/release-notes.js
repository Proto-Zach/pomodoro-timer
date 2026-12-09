// Prints the CHANGELOG.md section for one version, for GitHub Release notes.
// Usage: node scripts/release-notes.js 1.2.3
const fs = require('fs');
const path = require('path');
const version = process.argv[2];
if (!version) { console.error('Usage: node scripts/release-notes.js <version>'); process.exit(1); }
const lines = fs.readFileSync(path.join(__dirname, '..', 'CHANGELOG.md'), 'utf8').split(/\r?\n/);
const start = lines.findIndex((l) => new RegExp(`^## \\[?${version.replace(/\./g, '\\.')}\\]?(\\s|$)`).test(l));
if (start < 0) { console.error(`No CHANGELOG.md entry for ${version}`); process.exit(1); }
let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
if (end < 0) end = lines.length;
const body = lines.slice(start + 1, end).join('\n').trim();
process.stdout.write(body + '\n\n---\nInstall: download **Pomodoro-Setup-' + version + '.exe** below and run it. Already installed? The app updates itself.\n');
