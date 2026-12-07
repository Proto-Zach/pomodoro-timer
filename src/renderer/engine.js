// Pomodoro timer engine. Pure logic, no DOM, so it can be unit tested in Node.
// Time is tracked against an absolute end timestamp so the countdown never drifts,
// even if the window is hidden or the machine is busy.

(function (root) {
  const SEGMENTS = ['focus', 'short', 'long'];

  const DEFAULT_SETTINGS = {
    focusMinutes: 25,
    shortMinutes: 5,
    longMinutes: 15,
    shortBreaksBeforeLong: 3, // 3 short breaks -> long break after the 4th focus
    autoStartBreaks: true,
    autoStartFocus: false,
  };

  function clampSettings(s) {
    const out = Object.assign({}, DEFAULT_SETTINGS, s);
    const num = (v, min, max, d) => {
      const n = Number(v);
      if (!Number.isFinite(n)) return d;
      return Math.min(max, Math.max(min, n));
    };
    out.focusMinutes = num(out.focusMinutes, 0.1, 600, DEFAULT_SETTINGS.focusMinutes);
    out.shortMinutes = num(out.shortMinutes, 0.1, 600, DEFAULT_SETTINGS.shortMinutes);
    out.longMinutes = num(out.longMinutes, 0.1, 600, DEFAULT_SETTINGS.longMinutes);
    out.shortBreaksBeforeLong = Math.round(num(out.shortBreaksBeforeLong, 0, 50, DEFAULT_SETTINGS.shortBreaksBeforeLong));
    out.autoStartBreaks = !!out.autoStartBreaks;
    out.autoStartFocus = !!out.autoStartFocus;
    return out;
  }

  class PomodoroEngine {
    constructor(settings, now = () => Date.now()) {
      this.now = now;
      this.settings = clampSettings(settings);
      this.segment = 'focus';
      this.focusDoneInCycle = 0; // focus sessions finished since the last long break
      this.totalFocusDone = 0;
      this.running = false;
      this.endAt = 0;
      this.remainingMs = this.durationMs('focus');
      this.listeners = {};
    }

    on(evt, fn) { (this.listeners[evt] = this.listeners[evt] || []).push(fn); }
    emit(evt, data) { (this.listeners[evt] || []).forEach((fn) => fn(data)); }

    durationMs(segment) {
      const m = { focus: this.settings.focusMinutes, short: this.settings.shortMinutes, long: this.settings.longMinutes }[segment];
      return Math.round(m * 60000);
    }

    get focusPerCycle() { return this.settings.shortBreaksBeforeLong + 1; }

    updateSettings(s) {
      const before = this.durationMs(this.segment);
      this.settings = clampSettings(Object.assign({}, this.settings, s));
      // If the current segment hasn't been started yet, show the new length right away.
      if (!this.running && this.remainingMs === before) this.remainingMs = this.durationMs(this.segment);
      if (this.focusDoneInCycle >= this.focusPerCycle) this.focusDoneInCycle = this.focusPerCycle - 1;
      this.emit('change');
    }

    getRemainingMs() {
      if (!this.running) return this.remainingMs;
      return Math.max(0, this.endAt - this.now());
    }

    progress() {
      const total = this.durationMs(this.segment);
      return total ? 1 - this.getRemainingMs() / total : 0;
    }

    start() {
      if (this.running) return;
      if (this.remainingMs <= 0) this.remainingMs = this.durationMs(this.segment);
      this.running = true;
      this.endAt = this.now() + this.remainingMs;
      this.emit('change');
    }

    pause() {
      if (!this.running) return;
      this.remainingMs = this.getRemainingMs();
      this.running = false;
      this.emit('change');
    }

    toggle() { this.running ? this.pause() : this.start(); }

    reset() {
      this.running = false;
      this.remainingMs = this.durationMs(this.segment);
      this.emit('change');
    }

    // Manually jump to any segment (e.g. start the day with a break).
    jumpTo(segment, { autoStart = false } = {}) {
      if (!SEGMENTS.includes(segment)) throw new Error('Unknown segment ' + segment);
      this.segment = segment;
      this.running = false;
      this.remainingMs = this.durationMs(segment);
      this.emit('change');
      if (autoStart) this.start();
    }

    // What comes after the current segment in the normal cycle.
    nextSegment() {
      if (this.segment !== 'focus') return 'focus';
      return this.focusDoneInCycle + 1 >= this.focusPerCycle ? 'long' : 'short';
    }

    // Finish the current segment (naturally or by skipping) and move on.
    advance({ completed = true } = {}) {
      const finished = this.segment;
      const next = this.nextSegment();
      if (finished === 'focus' && completed) {
        this.totalFocusDone++;
      }
      if (finished === 'focus') this.focusDoneInCycle++;
      if (finished === 'long') this.focusDoneInCycle = 0;
      this.segment = next;
      this.running = false;
      this.remainingMs = this.durationMs(next);
      if (completed) this.emit('complete', { finished, next });
      this.emit('change');
      const auto = next === 'focus' ? this.settings.autoStartFocus : this.settings.autoStartBreaks;
      if (auto) this.start();
    }

    skip() { this.advance({ completed: false }); }

    // Call regularly (e.g. every 250ms). Returns true if a segment finished.
    tick() {
      if (this.running && this.getRemainingMs() <= 0) {
        this.remainingMs = 0;
        this.advance({ completed: true });
        return true;
      }
      return false;
    }

    // Dots shown under the timer: how many focus sessions are done in this cycle.
    cycleDots() {
      const n = this.focusPerCycle;
      const done = this.segment === 'long' ? n : Math.min(this.focusDoneInCycle, n);
      return Array.from({ length: n }, (_, i) => i < done);
    }

    serialize() {
      return {
        segment: this.segment,
        focusDoneInCycle: this.focusDoneInCycle,
        totalFocusDone: this.totalFocusDone,
      };
    }

    restore(state) {
      if (!state) return;
      if (SEGMENTS.includes(state.segment)) this.segment = state.segment;
      this.focusDoneInCycle = Math.max(0, Math.min(this.focusPerCycle, state.focusDoneInCycle | 0));
      this.totalFocusDone = Math.max(0, state.totalFocusDone | 0);
      this.running = false;
      this.remainingMs = this.durationMs(this.segment);
    }
  }

  function formatTime(ms) {
    const total = Math.ceil(ms / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = (x) => String(x).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  }

  const api = { PomodoroEngine, DEFAULT_SETTINGS, SEGMENTS, clampSettings, formatTime };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Pomodoro = api;
})(typeof window !== 'undefined' ? window : globalThis);
