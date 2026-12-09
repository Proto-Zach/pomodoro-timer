const { contextBridge, ipcRenderer } = require('electron');

const call = async (channel, ...args) => {
  const r = await ipcRenderer.invoke(channel, ...args);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

contextBridge.exposeInMainWorld('app', {
  minimize: () => ipcRenderer.send('win:minimize'),
  close: () => ipcRenderer.send('win:close'),
  setAlwaysOnTop: (on) => ipcRenderer.send('win:alwaysOnTop', on),
  setCompact: (on) => ipcRenderer.send('win:compact', on),
  setProgress: (p, mode) => ipcRenderer.send('win:progress', p, mode),
  setTitle: (t) => ipcRenderer.send('win:title', t),
  setIcon: (dataUrl) => ipcRenderer.send('win:icon', dataUrl),
  notify: (title, body) => ipcRenderer.send('notify', title, body),
  copy: (text) => ipcRenderer.send('clipboard', text),
  tasks: {
    list: () => call('tasks:list'),
    add: (t) => call('tasks:add', t),
    update: (id, c) => call('tasks:update', id, c),
    remove: (id) => call('tasks:delete', id),
    reorder: (ids) => call('tasks:reorder', ids),
    move: (id, where) => call('tasks:move', id, where),
    setActive: (id) => call('tasks:setActive', id),
  },
  sessions: {
    log: (s) => call('sessions:log', s),
    summary: (r) => call('sessions:summary', r),
  },
  mcpPaths: () => call('mcp:paths'),
  info: () => call('app:info'),
  changelog: () => call('app:changelog'),
  openReleases: () => ipcRenderer.send('open:releases'),
  updates: {
    check: () => call('update:check'),
    state: () => call('update:state'),
    install: () => call('update:install'),
    onState: (fn) => ipcRenderer.on('update:state', (_e, s) => fn(s)),
  },
  onDataChanged: (fn) => ipcRenderer.on('data:changed', () => fn()),
});
