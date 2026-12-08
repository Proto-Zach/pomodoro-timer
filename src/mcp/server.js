// Pomodoro MCP server (stdio). Lets Claude manage your task list and read your
// study sessions. It shares the same data file as the desktop app, so the app
// updates live when Claude changes something.
//
// Run with Node:      node server.cjs
// Or with the app:    set ELECTRON_RUN_AS_NODE=1 and run Pomodoro.exe server.cjs
// The app's Settings > Claude (MCP) panel shows the exact config to paste.

const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { z } = require('zod');
const { Store, STATUSES } = require('../shared/store.js');

const store = new Store();
const server = new McpServer({ name: 'pomodoro', version: '0.2.0' });

const ok = (value) => ({ content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] });
const wrap = (fn) => async (args) => {
  try { return ok(await fn(args || {})); }
  catch (e) { return { isError: true, content: [{ type: 'text', text: e.message }] }; }
};

const status = z.enum(STATUSES);

server.registerTool('list_tasks', {
  description: 'List tasks in the Pomodoro app, in the order shown in the app (top first). Shows which task is active (the one focus time is being credited to), progress in pomodoros and minutes, status and due date.',
  inputSchema: {
    status: status.optional().describe('Only tasks with this status'),
    include_done: z.boolean().optional().describe('Include finished tasks (default true)'),
  },
}, wrap(({ status: s, include_done }) => store.listTasks({ status: s, includeDone: include_done !== false })));

server.registerTool('add_task', {
  description: 'Add a task (for example a study topic or assignment) to the Pomodoro app.',
  inputSchema: {
    title: z.string().min(1),
    notes: z.string().optional(),
    subject: z.string().optional().describe('Course or subject, e.g. "Biology"'),
    estimated_pomodoros: z.number().int().min(0).optional().describe('How many focus sessions this should take'),
    due_date: z.string().optional().describe('ISO date, e.g. 2026-12-15'),
    make_active: z.boolean().optional().describe('Make this the task the timer is working on'),
  },
}, wrap((a) => store.addTask({ title: a.title, notes: a.notes, subject: a.subject, estimatedPomodoros: a.estimated_pomodoros, dueDate: a.due_date, makeActive: a.make_active })));

server.registerTool('update_task', {
  description: 'Change a task: rename it, edit notes, change status (todo, in_progress, done), estimate, due date, or correct its progress.',
  inputSchema: {
    id: z.string(),
    title: z.string().optional(),
    notes: z.string().optional(),
    subject: z.string().optional(),
    status: status.optional(),
    estimated_pomodoros: z.number().int().min(0).nullable().optional(),
    completed_pomodoros: z.number().int().min(0).optional(),
    focus_minutes: z.number().min(0).optional(),
    due_date: z.string().nullable().optional(),
  },
}, wrap((a) => store.updateTask(a.id, {
  title: a.title, notes: a.notes, subject: a.subject, status: a.status,
  estimatedPomodoros: a.estimated_pomodoros, completedPomodoros: a.completed_pomodoros,
  focusMinutes: a.focus_minutes, dueDate: a.due_date,
})));

server.registerTool('reorder_tasks', {
  description: 'Set the order of tasks in the app (first id = top of the list). You can list just some tasks, for example only the open ones: those fill the positions they already hold, in your order, and unlisted tasks stay where they are. Returns the full new order of ids.',
  inputSchema: { ids: z.array(z.string()).min(1).describe('Task ids in the order you want') },
}, wrap(({ ids }) => store.reorderTasks(ids)));

server.registerTool('move_task', {
  description: "Move one task in the list. Give exactly one of: to ('top', 'bottom', 'up', 'down'), position (1 = top), before (another task's id) or after (another task's id). Returns the full new order of ids.",
  inputSchema: {
    id: z.string(),
    to: z.enum(['top', 'bottom', 'up', 'down']).optional(),
    position: z.number().int().min(1).optional(),
    before: z.string().optional(),
    after: z.string().optional(),
  },
}, wrap((a) => store.moveTask(a.id, { to: a.to, position: a.position, before: a.before, after: a.after })));

server.registerTool('complete_task', {
  description: 'Mark a task as done.',
  inputSchema: { id: z.string() },
}, wrap(({ id }) => store.updateTask(id, { status: 'done' })));

server.registerTool('delete_task', {
  description: 'Delete a task permanently. Its past study sessions are kept.',
  inputSchema: { id: z.string() },
}, wrap(({ id }) => store.deleteTask(id)));

server.registerTool('set_active_task', {
  description: 'Choose which task the timer is working on. Finished focus sessions are credited to the active task. Pass no id to clear it.',
  inputSchema: { id: z.string().nullable().optional() },
}, wrap(({ id }) => ({ activeTaskId: store.setActiveTask(id || null) })));

server.registerTool('list_study_sessions', {
  description: 'List logged timer sessions (focus, short and long breaks), newest last. Each has start and end time, minutes, the task it was for, and whether it ran to completion or was skipped early.',
  inputSchema: {
    from: z.string().optional().describe('ISO date or datetime, inclusive'),
    to: z.string().optional().describe('ISO date or datetime, inclusive'),
    task_id: z.string().optional(),
    type: z.enum(['focus', 'short', 'long']).optional(),
    limit: z.number().int().min(1).max(5000).optional(),
  },
}, wrap((a) => store.listSessions({ from: a.from, to: a.to, taskId: a.task_id, type: a.type, limit: a.limit || 200 })));

server.registerTool('study_summary', {
  description: 'Totals of focus time and completed pomodoros for a date range, broken down by task and by day. Good for progress check-ins.',
  inputSchema: {
    from: z.string().optional().describe('ISO date or datetime'),
    to: z.string().optional().describe('ISO date or datetime'),
  },
}, wrap((a) => store.summary({ from: a.from, to: a.to })));

server.registerTool('log_study_session', {
  description: 'Manually record a focus session that happened outside the timer (e.g. studied 40 minutes at the library). Credits the time to a task.',
  inputSchema: {
    minutes: z.number().positive(),
    task_id: z.string().optional().describe('Defaults to the active task'),
    ended_at: z.string().optional().describe('ISO datetime, defaults to now'),
    counts_as_pomodoro: z.boolean().optional().describe('Count it as one completed pomodoro (default true)'),
  },
}, wrap((a) => {
  const endedAt = a.ended_at ? new Date(a.ended_at).toISOString() : new Date().toISOString();
  const startedAt = new Date(new Date(endedAt).getTime() - a.minutes * 60000).toISOString();
  return store.logSession({ type: 'focus', minutes: a.minutes, taskId: a.task_id, startedAt, endedAt, completed: a.counts_as_pomodoro !== false });
}));

async function main() {
  await server.connect(new StdioServerTransport());
  console.error(`Pomodoro MCP server running. Data file: ${store.file}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
