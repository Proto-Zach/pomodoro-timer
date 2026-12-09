// Shared task + study-session store. Used by the Electron main process and by the
// MCP server, which run as separate processes and share one JSON file on disk.
// Every operation re-reads the file and writes it back atomically, so changes made
// by Claude show up in the app and vice versa.

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const APP_DIR_NAME = 'Pomo';
const FILE_NAME = 'pomo-data.json';
// Before v1.1.0 the app was called Pomodoro and kept its data here.
const OLD_DIR_NAME = 'Pomodoro';
const OLD_FILE_NAME = 'pomodoro-data.json';
const STATUSES = ['todo', 'in_progress', 'done'];

function appDataRoot() {
  if (process.platform === 'win32') return process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support');
  return process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
}

function defaultDataDir() {
  if (process.env.POMO_DATA_DIR) return process.env.POMO_DATA_DIR;
  if (process.env.POMODORO_DATA_DIR) return process.env.POMODORO_DATA_DIR;
  return path.join(appDataRoot(), APP_DIR_NAME);
}

// Copy tasks and sessions from the old Pomodoro folder the first time Pomo runs.
function migrateOldData(dir) {
  const file = path.join(dir, FILE_NAME);
  if (fs.existsSync(file)) return false;
  const candidates = [path.join(dir, OLD_FILE_NAME), path.join(appDataRoot(), OLD_DIR_NAME, OLD_FILE_NAME)];
  for (const old of candidates) {
    if (!fs.existsSync(old)) continue;
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.copyFileSync(old, file);
      return true;
    } catch (e) {
      console.error('Could not copy old data from', old, e);
    }
  }
  return false;
}

function emptyData() {
  return { version: 1, tasks: [], activeTaskId: null, sessions: [] };
}

const newId = (prefix) => `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
const nowIso = () => new Date().toISOString();

class Store {
  constructor(dir = defaultDataDir(), { migrate = true } = {}) {
    this.dir = dir;
    this.file = path.join(dir, FILE_NAME);
    if (migrate) migrateOldData(dir);
  }

  read() {
    try {
      const data = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      return Object.assign(emptyData(), data);
    } catch (e) {
      if (e.code === 'ENOENT') return emptyData();
      // A half-written or corrupt file: keep a copy rather than silently losing it.
      try { fs.copyFileSync(this.file, this.file + '.corrupt-' + Date.now()); } catch (_) {}
      return emptyData();
    }
  }

  write(data) {
    fs.mkdirSync(this.dir, { recursive: true });
    const tmp = `${this.file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
    fs.renameSync(tmp, this.file);
    return data;
  }

  mutate(fn) {
    const data = this.read();
    const result = fn(data);
    this.write(data);
    return result;
  }

  // ---------- tasks ----------

  listTasks({ status, includeDone = true } = {}) {
    const data = this.read();
    let tasks = data.tasks;
    if (status) tasks = tasks.filter((t) => t.status === status);
    else if (!includeDone) tasks = tasks.filter((t) => t.status !== 'done');
    return { tasks, activeTaskId: data.activeTaskId };
  }

  getTask(id) {
    const t = this.read().tasks.find((x) => x.id === id);
    if (!t) throw new Error(`No task with id ${id}`);
    return t;
  }

  addTask({ title, notes = '', subject = '', estimatedPomodoros = null, dueDate = null, makeActive = false }) {
    if (!title || !String(title).trim()) throw new Error('Task title is required');
    return this.mutate((data) => {
      const task = {
        id: newId('task'),
        title: String(title).trim(),
        notes: String(notes || ''),
        subject: String(subject || ''),
        estimatedPomodoros: estimatedPomodoros == null ? null : Math.max(0, Math.round(Number(estimatedPomodoros)) || 0),
        completedPomodoros: 0,
        focusMinutes: 0,
        status: 'todo',
        dueDate: dueDate || null,
        createdAt: nowIso(),
        updatedAt: nowIso(),
        completedAt: null,
      };
      data.tasks.push(task);
      if (makeActive || !data.activeTaskId) data.activeTaskId = task.id;
      return task;
    });
  }

  updateTask(id, changes) {
    return this.mutate((data) => {
      const task = data.tasks.find((t) => t.id === id);
      if (!task) throw new Error(`No task with id ${id}`);
      const allowed = ['title', 'notes', 'subject', 'estimatedPomodoros', 'completedPomodoros', 'focusMinutes', 'status', 'dueDate'];
      for (const k of allowed) {
        if (changes[k] === undefined) continue;
        if (k === 'status' && !STATUSES.includes(changes[k])) throw new Error(`status must be one of ${STATUSES.join(', ')}`);
        if (k === 'title' && !String(changes[k]).trim()) throw new Error('Task title cannot be empty');
        task[k] = changes[k];
      }
      if (changes.status === 'done' && !task.completedAt) task.completedAt = nowIso();
      if (changes.status && changes.status !== 'done') task.completedAt = null;
      if (task.status === 'done' && data.activeTaskId === id) data.activeTaskId = null;
      task.updatedAt = nowIso();
      return task;
    });
  }

  deleteTask(id) {
    return this.mutate((data) => {
      const i = data.tasks.findIndex((t) => t.id === id);
      if (i < 0) throw new Error(`No task with id ${id}`);
      const [task] = data.tasks.splice(i, 1);
      if (data.activeTaskId === id) data.activeTaskId = null;
      return task;
    });
  }

  // ---------- ordering ----------
  // The order of data.tasks is the order shown in the app (top = first).

  // Put the given tasks in this order. Tasks you don't list keep their places,
  // and the listed ones fill the slots they already occupy, so reordering only
  // the open tasks leaves finished ones where they are.
  reorderTasks(ids) {
    if (!Array.isArray(ids) || !ids.length) throw new Error('Give a list of task ids');
    if (new Set(ids).size !== ids.length) throw new Error('Task ids must not repeat');
    return this.mutate((data) => {
      const byId = new Map(data.tasks.map((t) => [t.id, t]));
      for (const id of ids) if (!byId.has(id)) throw new Error(`No task with id ${id}`);
      const wanted = new Set(ids);
      const queue = ids.map((id) => byId.get(id));
      data.tasks = data.tasks.map((t) => (wanted.has(t.id) ? queue.shift() : t));
      return data.tasks.map((t) => t.id);
    });
  }

  // Move one task. Give exactly one of: to ('top' | 'bottom' | 'up' | 'down'),
  // position (1-based, among all tasks), before (task id) or after (task id).
  moveTask(id, { to, position, before, after } = {}) {
    const given = [to, position, before, after].filter((x) => x != null).length;
    if (given !== 1) throw new Error('Give exactly one of to, position, before or after');
    return this.mutate((data) => {
      const from = data.tasks.findIndex((t) => t.id === id);
      if (from < 0) throw new Error(`No task with id ${id}`);
      const [task] = data.tasks.splice(from, 1);
      let i;
      if (to === 'top') i = 0;
      else if (to === 'bottom') i = data.tasks.length;
      else if (to === 'up') i = Math.max(0, from - 1);
      else if (to === 'down') i = Math.min(data.tasks.length, from + 1);
      else if (to != null) throw new Error("to must be 'top', 'bottom', 'up' or 'down'");
      else if (position != null) i = Math.min(data.tasks.length, Math.max(0, Math.round(Number(position)) - 1));
      else {
        const ref = before != null ? before : after;
        if (ref === id) throw new Error('Cannot move a task relative to itself');
        const r = data.tasks.findIndex((t) => t.id === ref);
        if (r < 0) throw new Error(`No task with id ${ref}`);
        i = before != null ? r : r + 1;
      }
      data.tasks.splice(i, 0, task);
      return data.tasks.map((t) => t.id);
    });
  }

  setActiveTask(id) {
    return this.mutate((data) => {
      if (id != null && !data.tasks.some((t) => t.id === id)) throw new Error(`No task with id ${id}`);
      data.activeTaskId = id || null;
      const t = data.tasks.find((x) => x.id === id);
      if (t && t.status === 'todo') { t.status = 'in_progress'; t.updatedAt = nowIso(); }
      return data.activeTaskId;
    });
  }

  // ---------- sessions ----------

  // Called by the app whenever a segment ends. Focus time is credited to the task.
  logSession({ type, startedAt, endedAt = nowIso(), minutes, completed = true, taskId }) {
    return this.mutate((data) => {
      const tid = taskId === undefined ? data.activeTaskId : taskId;
      const task = data.tasks.find((t) => t.id === tid) || null;
      const session = {
        id: newId('sess'),
        type,
        taskId: task ? task.id : null,
        taskTitle: task ? task.title : null,
        startedAt: startedAt || endedAt,
        endedAt,
        minutes: Math.round(Number(minutes) * 100) / 100,
        completed: !!completed,
      };
      data.sessions.push(session);
      if (task && type === 'focus') {
        task.focusMinutes = Math.round((task.focusMinutes + session.minutes) * 100) / 100;
        if (completed) task.completedPomodoros += 1;
        if (task.status === 'todo') task.status = 'in_progress';
        task.updatedAt = nowIso();
      }
      return session;
    });
  }

  listSessions({ from, to, taskId, type, limit = 200 } = {}) {
    let s = this.read().sessions;
    if (from) s = s.filter((x) => x.endedAt >= new Date(from).toISOString());
    if (to) s = s.filter((x) => x.endedAt <= new Date(to).toISOString());
    if (taskId) s = s.filter((x) => x.taskId === taskId);
    if (type) s = s.filter((x) => x.type === type);
    return s.slice(-limit);
  }

  summary({ from, to } = {}) {
    const data = this.read();
    const sessions = this.listSessions({ from, to, type: 'focus', limit: Infinity });
    const byTask = {};
    const byDay = {};
    let minutes = 0;
    let pomodoros = 0;
    for (const s of sessions) {
      minutes += s.minutes;
      if (s.completed) pomodoros++;
      const key = s.taskId || 'no_task';
      byTask[key] = byTask[key] || { taskId: s.taskId, title: s.taskTitle || '(no task)', minutes: 0, pomodoros: 0 };
      byTask[key].minutes += s.minutes;
      if (s.completed) byTask[key].pomodoros++;
      const d = new Date(s.endedAt);
      const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; // local day
      byDay[day] = byDay[day] || { day, minutes: 0, pomodoros: 0 };
      byDay[day].minutes += s.minutes;
      if (s.completed) byDay[day].pomodoros++;
    }
    const r = (x) => Math.round(x * 10) / 10;
    return {
      from: from || null,
      to: to || null,
      focusMinutes: r(minutes),
      completedPomodoros: pomodoros,
      byTask: Object.values(byTask).map((x) => ({ ...x, minutes: r(x.minutes) })),
      byDay: Object.values(byDay).map((x) => ({ ...x, minutes: r(x.minutes) })),
      openTasks: data.tasks.filter((t) => t.status !== 'done').length,
      doneTasks: data.tasks.filter((t) => t.status === 'done').length,
    };
  }
}

module.exports = { Store, defaultDataDir, migrateOldData, appDataRoot, STATUSES, FILE_NAME, OLD_DIR_NAME, OLD_FILE_NAME };
