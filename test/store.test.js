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
