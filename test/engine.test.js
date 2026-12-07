const test = require('node:test');
const assert = require('node:assert');
const { PomodoroEngine, formatTime } = require('../src/renderer/engine.js');

function make(settings = {}) {
  let t = 0;
  const clock = { now: () => t, advance: (ms) => (t += ms) };
  const e = new PomodoroEngine(Object.assign({ autoStartBreaks: false, autoStartFocus: false }, settings), clock.now);
  return { e, clock };
}

function finish(e, clock) {
  e.start();
  clock.advance(e.getRemainingMs());
  assert.equal(e.tick(), true);
}

test('default cycle: 3 short breaks then a long break', () => {
  const { e, clock } = make();
  const seq = [];
  for (let i = 0; i < 9; i++) { seq.push(e.segment); finish(e, clock); }
  assert.deepEqual(seq, ['focus','short','focus','short','focus','short','focus','long','focus']);
});

test('short breaks per long break is configurable', () => {
  const { e, clock } = make({ shortBreaksBeforeLong: 1 });
  const seq = [];
  for (let i = 0; i < 5; i++) { seq.push(e.segment); finish(e, clock); }
  assert.deepEqual(seq, ['focus','short','focus','long','focus']);
  const z = make({ shortBreaksBeforeLong: 0 });
  finish(z.e, z.clock);
  assert.equal(z.e.segment, 'long');
});

test('custom durations are used', () => {
  const { e } = make({ focusMinutes: 50, shortMinutes: 10, longMinutes: 30 });
  assert.equal(e.getRemainingMs(), 50 * 60000);
  e.jumpTo('short'); assert.equal(e.getRemainingMs(), 10 * 60000);
  e.jumpTo('long'); assert.equal(e.getRemainingMs(), 30 * 60000);
});

test('can start with a break, then flows into focus', () => {
  const { e, clock } = make();
  e.jumpTo('short', { autoStart: true });
  assert.equal(e.running, true);
  clock.advance(5 * 60000);
  e.tick();
  assert.equal(e.segment, 'focus');
});

test('pause and resume keep remaining time', () => {
  const { e, clock } = make();
  e.start(); clock.advance(60000); e.pause();
  clock.advance(10 * 60000);
  assert.equal(e.getRemainingMs(), 24 * 60000);
  e.start(); clock.advance(1000);
  assert.equal(e.getRemainingMs(), 24 * 60000 - 1000);
});

test('auto-start settings', () => {
  const { e, clock } = make({ autoStartBreaks: true, autoStartFocus: false });
  finish(e, clock);
  assert.equal(e.segment, 'short'); assert.equal(e.running, true);
  clock.advance(5 * 60000); e.tick();
  assert.equal(e.segment, 'focus'); assert.equal(e.running, false);
});

test('skip moves on without counting a finished focus', () => {
  const { e } = make();
  e.skip();
  assert.equal(e.segment, 'short');
  assert.equal(e.totalFocusDone, 0);
});

test('settings change updates an unstarted timer', () => {
  const { e } = make();
  e.updateSettings({ focusMinutes: 45 });
  assert.equal(e.getRemainingMs(), 45 * 60000);
});

test('bad settings are clamped', () => {
  const { e } = make({ focusMinutes: -5, shortBreaksBeforeLong: 'abc' });
  assert.ok(e.settings.focusMinutes > 0);
  assert.equal(e.settings.shortBreaksBeforeLong, 3);
});

test('formatTime', () => {
  assert.equal(formatTime(25 * 60000), '25:00');
  assert.equal(formatTime(61500), '01:02');
  assert.equal(formatTime(90 * 60000), '1:30:00');
});
