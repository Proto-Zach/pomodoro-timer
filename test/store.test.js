const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { Store } = require('../src/shared/store.js');

const fresh = () => new Store(fs.mkdtempSync(path.join(os.tmpdir(), 'pomo-')));

test('focus sessions are credited to the active task', () => {
  const s = fresh();
  const t = s.addTask({ title: 'Read ch. 3', estimatedPomodoros: 2 });
  assert.equal(s.listTasks().activeTaskId, t.id);
  s.logSession({ type: 'focus', minutes: 25, completed: true });
  s.logSession({ type: 'short', minutes: 5, completed: true });
  s.logSession({ type: 'focus', minutes: 10, completed: false });
  const got = s.getTask(t.id);
  assert.equal(got.completedPomodoros, 1);
  assert.equal(got.focusMinutes, 35);
  assert.equal(got.status, 'in_progress');
  const sum = s.summary({});
  assert.equal(sum.focusMinutes, 35);
  assert.equal(sum.completedPomodoros, 1);
});

test('completing the active task clears it; bad status rejected', () => {
  const s = fresh();
  const t = s.addTask({ title: 'x' });
  s.updateTask(t.id, { status: 'done' });
  assert.equal(s.listTasks().activeTaskId, null);
  assert.ok(s.getTask(t.id).completedAt);
  assert.throws(() => s.updateTask(t.id, { status: 'nope' }));
  assert.throws(() => s.addTask({ title: '  ' }));
});

test('two store instances (app + MCP) see each other\'s writes', () => {
  const a = fresh(); const b = new Store(a.dir);
  a.addTask({ title: 'from app' });
  b.addTask({ title: 'from claude' });
  assert.deepEqual(a.listTasks().tasks.map((t) => t.title), ['from app', 'from claude']);
});

test('reorderTasks: listed tasks fill their own slots, others stay put', () => {
  const s = fresh();
  const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((title) => s.addTask({ title }));
  s.updateTask(b.id, { status: 'done' });
  s.reorderTasks([d.id, a.id, c.id]); // reorder only the open ones
  assert.deepEqual(s.listTasks().tasks.map((t) => t.title), ['d', 'b', 'a', 'c']);
  assert.throws(() => s.reorderTasks([a.id, a.id]));
  assert.throws(() => s.reorderTasks(['nope']));
});

test('moveTask: top, bottom, up, down, position, before, after', () => {
  const s = fresh();
  const [a, b, c] = ['a', 'b', 'c'].map((title) => s.addTask({ title }));
  const order = () => s.listTasks().tasks.map((t) => t.title).join('');
  s.moveTask(c.id, { to: 'top' }); assert.equal(order(), 'cab');
  s.moveTask(c.id, { to: 'bottom' }); assert.equal(order(), 'abc');
  s.moveTask(c.id, { to: 'up' }); assert.equal(order(), 'acb');
  s.moveTask(a.id, { to: 'down' }); assert.equal(order(), 'cab');
  s.moveTask(a.id, { to: 'up' }); s.moveTask(a.id, { to: 'up' }); assert.equal(order(), 'acb');
  s.moveTask(b.id, { position: 1 }); assert.equal(order(), 'bac');
  s.moveTask(b.id, { after: c.id }); assert.equal(order(), 'acb');
  s.moveTask(b.id, { before: a.id }); assert.equal(order(), 'bac');
  assert.throws(() => s.moveTask(a.id, {}));
  assert.throws(() => s.moveTask(a.id, { to: 'top', position: 2 }));
  assert.throws(() => s.moveTask(a.id, { before: a.id }));
});

test('first run after the rename copies data from the old Pomodoro folder', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pomo-root-'));
  const oldDir = path.join(root, 'Pomodoro');
  fs.mkdirSync(oldDir);
  const old = new Store(oldDir, { migrate: false });
  old.file = path.join(oldDir, 'pomodoro-data.json');
  old.addTask({ title: 'carried over' });
  const prev = process.env.XDG_CONFIG_HOME, prevA = process.env.APPDATA;
  process.env.XDG_CONFIG_HOME = root; process.env.APPDATA = root;
  try {
    const { migrateOldData } = require('../src/shared/store.js');
    const newDir = path.join(root, 'Pomo');
    assert.equal(migrateOldData(newDir), true);
    const s = new Store(newDir);
    assert.deepEqual(s.listTasks().tasks.map((t) => t.title), ['carried over']);
    assert.equal(migrateOldData(newDir), false); // only once
  } finally {
    process.env.XDG_CONFIG_HOME = prev; process.env.APPDATA = prevA;
  }
});
