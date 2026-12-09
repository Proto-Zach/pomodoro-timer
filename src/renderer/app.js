/* global Pomodoro, PomodoroThemes, PomoLogo */
(function () {
  const { PomodoroEngine, DEFAULT_SETTINGS, formatTime } = Pomodoro;
  const { THEMES, CATEGORIES, DEFAULT_THEME } = PomodoroThemes;
  const $ = (id) => document.getElementById(id);
  const api = window.app;

  // ---------- persistence ----------
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } };
  const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  const prefs = Object.assign({
    theme: DEFAULT_THEME, font: 'system', favorites: [], alwaysOnTop: false,
    sound: true, volume: 0.6, notify: true, autoUpdate: true, lastSeenVersion: null,
  }, load('prefs', {}));
  const savePrefs = () => save('prefs', prefs);

  const engine = new PomodoroEngine(load('settings', DEFAULT_SETTINGS));
  engine.restore(load('engineState', null));

  const LABELS = { focus: 'Focus', short: 'Short break', long: 'Long break' };
  const CIRC = 2 * Math.PI * 88;

  // ---------- tasks state ----------
  let tasks = [];
  let activeTaskId = null;
  let segStartedAt = null; // when the current segment was first started

  async function refreshTasks() {
    try {
      const r = await api.tasks.list();
      tasks = r.tasks; activeTaskId = r.activeTaskId;
    } catch (e) { console.error(e); }
    renderTasks();
    renderActiveTask();
    renderStats();
  }

  // ---------- sound ----------
  let audioCtx;
  function chime() {
    if (!prefs.sound) return;
    audioCtx = audioCtx || new AudioContext();
    const t0 = audioCtx.currentTime;
    [660, 880, 1320].forEach((f, i) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      const t = t0 + i * 0.18;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.35 * prefs.volume, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(g).connect(audioCtx.destination);
      o.start(t); o.stop(t + 1);
    });
  }

  // ---------- session logging ----------
  function logSegment(type, minutes, completed) {
    if (minutes < 0.5 && !completed) return; // ignore accidental clicks
    api.sessions.log({
      type, minutes, completed,
      startedAt: segStartedAt ? new Date(segStartedAt).toISOString() : undefined,
      endedAt: new Date().toISOString(),
    }).then(refreshTasks).catch(console.error);
  }

  // Log partial time when the user leaves a started segment early (skip / jump).
  function logPartialIfStarted() {
    if (!segStartedAt) return;
    const elapsed = (engine.durationMs(engine.segment) - engine.getRemainingMs()) / 60000;
    if (elapsed > 0) logSegment(engine.segment, elapsed, false);
    segStartedAt = null;
  }

  engine.on('complete', ({ finished, next }) => {
    logSegment(finished, engine.durationMs(finished) / 60000, true);
    segStartedAt = null;
    chime();
    if (prefs.notify) {
      const task = tasks.find((t) => t.id === activeTaskId);
      const body = finished === 'focus'
        ? `Nice work${task ? ' on ' + task.title : ''}. Time for a ${next === 'long' ? 'long' : 'short'} break.`
        : 'Break is over. Back to focus.';
      api.notify(finished === 'focus' ? 'Focus session done' : 'Break done', body);
    }
  });

  engine.on('change', () => {
    if (engine.running && !segStartedAt) segStartedAt = Date.now();
    save('engineState', engine.serialize());
    render();
  });

  // ---------- timer rendering ----------
  let lastTitle = '';
  function render() {
    const seg = engine.segment;
    document.body.dataset.segment = seg;
    const remaining = engine.getRemainingMs();
    $('time').textContent = formatTime(remaining);
    $('segLabel').textContent = LABELS[seg];
    $('startBtn').textContent = engine.running ? 'Pause' : (remaining < engine.durationMs(seg) ? 'Resume' : 'Start');
    document.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.seg === seg));
    const p = engine.progress();
    $('ringBar').style.strokeDasharray = CIRC;
    $('ringBar').style.strokeDashoffset = CIRC * (1 - p);

    const dots = engine.cycleDots();
    const dotsEl = $('dots');
    if (dotsEl.childElementCount !== dots.length) {
      dotsEl.replaceChildren(...dots.map(() => Object.assign(document.createElement('span'), { className: 'dot' })));
    }
    dots.forEach((d, i) => dotsEl.children[i].classList.toggle('done', d));
    const next = engine.nextSegment();
    $('cycleText').textContent = `Next: ${LABELS[next].toLowerCase()} · ${engine.totalFocusDone} focus session${engine.totalFocusDone === 1 ? '' : 's'} total`;

    const title = `${formatTime(remaining)} · ${LABELS[seg]}`;
    if (title !== lastTitle) { api.setTitle(engine.running ? title : 'Pomo'); lastTitle = title; }
    api.setProgress(engine.running || p > 0 ? p : -1, engine.running ? 'normal' : 'paused');
  }

  setInterval(() => {
    engine.tick();
    if (engine.running) render();
  }, 250);

  // ---------- timer controls ----------
  $('startBtn').onclick = () => { audioCtx && audioCtx.resume(); engine.toggle(); };
  $('resetBtn').onclick = () => { logPartialIfStarted(); engine.reset(); };
  $('skipBtn').onclick = () => { logPartialIfStarted(); engine.skip(); };
  document.querySelectorAll('.seg-btn').forEach((b) => {
    b.onclick = () => jump(b.dataset.seg);
  });
  function jump(seg) {
    if (seg === engine.segment && !engine.running && engine.getRemainingMs() === engine.durationMs(seg)) return;
    logPartialIfStarted();
    engine.jumpTo(seg);
  }
  $('activeTask').onclick = () => showView('tasks');

  // ---------- views ----------
  function showView(name) {
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + name));
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === name));
    if (name === 'themes') renderThemes();
    if (name === 'tasks') refreshTasks();
  }
  document.querySelectorAll('.tab').forEach((t) => { t.onclick = () => showView(t.dataset.view); });

  // ---------- window ----------
  $('minBtn').onclick = () => api.minimize();
  $('closeBtn').onclick = () => api.close();
  function setOnTop(on) {
    prefs.alwaysOnTop = !!on; savePrefs();
    api.setAlwaysOnTop(prefs.alwaysOnTop);
    $('pinBtn').setAttribute('aria-pressed', String(prefs.alwaysOnTop));
    $('setOnTop').checked = prefs.alwaysOnTop;
  }
  $('pinBtn').onclick = () => setOnTop(!prefs.alwaysOnTop);
  let compact = false;
  function setCompact(on) {
    compact = on;
    document.body.classList.toggle('compact', on);
    api.setCompact(on);
  }
  $('compactBtn').onclick = () => setCompact(!compact);

  // ---------- tasks ----------
  function el(tag, props = {}, children = []) {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...children);
    return e;
  }

  function taskRow(t) {
    const li = el('li', { className: 'task' + (t.id === activeTaskId ? ' active' : '') + (t.status === 'done' ? ' done' : '') });
    const check = el('input', { type: 'checkbox', className: 'check', checked: t.status === 'done', title: 'Mark done' });
    check.onchange = () => api.tasks.update(t.id, { status: check.checked ? 'done' : 'todo' }).then(refreshTasks);
    const est = t.estimatedPomodoros ? `${t.completedPomodoros}/${t.estimatedPomodoros} 🍅` : `${t.completedPomodoros} 🍅`;
    const meta = [est, `${Math.round(t.focusMinutes)} min`];
    if (t.subject) meta.unshift(t.subject);
    if (t.dueDate) meta.push('due ' + t.dueDate);
    if (t.id === activeTaskId) meta.push('working on this');
    const body = el('div', { className: 'body', title: t.notes || 'Click to work on this task. Double-click to rename.' }, [
      el('div', { className: 'title', textContent: t.title }),
      el('div', { className: 'meta', textContent: meta.join(' · ') }),
    ]);
    body.onclick = () => {
      if (t.status === 'done') return;
      api.tasks.setActive(t.id === activeTaskId ? null : t.id).then(refreshTasks);
    };
    body.ondblclick = () => {
      const input = el('input', { type: 'text', value: t.title });
      body.firstChild.replaceWith(input);
      input.focus(); input.select();
      const done = (commit) => {
        if (commit && input.value.trim() && input.value.trim() !== t.title) api.tasks.update(t.id, { title: input.value.trim() }).then(refreshTasks);
        else renderTasks();
      };
      input.onkeydown = (e) => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); e.stopPropagation(); };
      input.onblur = () => done(true);
    };
    const del = el('button', { className: 'del', textContent: '×', title: 'Delete task' });
    del.onclick = () => api.tasks.remove(t.id).then(refreshTasks);
    if (t.status === 'done') { li.append(check, body, del); return li; }

    // Open tasks can be reordered: drag the row, or use the arrow buttons.
    li.dataset.id = t.id;
    li.draggable = true;
    const handle = el('span', { className: 'handle', textContent: '⠿', title: 'Drag to reorder' });
    const up = el('button', { className: 'mv', textContent: '▲', title: 'Move up' });
    const down = el('button', { className: 'mv', textContent: '▼', title: 'Move down' });
    up.onclick = () => moveOpen(t.id, -1);
    down.onclick = () => moveOpen(t.id, 1);
    li.append(handle, check, body, el('div', { className: 'mv-wrap' }, [up, down]), del);
    return li;
  }

  // Move among open tasks only, skipping over finished ones.
  function moveOpen(id, delta) {
    const ids = tasks.filter((t) => t.status !== 'done').map((t) => t.id);
    const i = ids.indexOf(id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    api.tasks.reorder(ids).then(refreshTasks);
  }

  // Drag and drop within the open task list.
  let dragId = null;
  const list = $('taskList');
  const clearMarks = () => list.querySelectorAll('.drop-before, .drop-after, .dragging').forEach((n) => n.classList.remove('drop-before', 'drop-after', 'dragging'));
  list.addEventListener('dragstart', (e) => {
    const li = e.target.closest('li.task');
    if (!li || !li.dataset.id) return;
    dragId = li.dataset.id;
    li.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dragId);
  });
  list.addEventListener('dragover', (e) => {
    if (!dragId) return;
    const li = e.target.closest('li.task');
    if (!li || !li.dataset.id) return;
    e.preventDefault();
    const r = li.getBoundingClientRect();
    const after = e.clientY > r.top + r.height / 2;
    list.querySelectorAll('.drop-before, .drop-after').forEach((n) => n.classList.remove('drop-before', 'drop-after'));
    if (li.dataset.id !== dragId) li.classList.add(after ? 'drop-after' : 'drop-before');
  });
  list.addEventListener('drop', (e) => {
    e.preventDefault();
    const target = list.querySelector('.drop-before, .drop-after');
    const id = dragId;
    if (target && id) {
      const ids = tasks.filter((t) => t.status !== 'done' && t.id !== id).map((t) => t.id);
      let at = ids.indexOf(target.dataset.id);
      if (target.classList.contains('drop-after')) at++;
      ids.splice(at, 0, id);
      api.tasks.reorder(ids).then(refreshTasks);
    }
    clearMarks(); dragId = null;
  });
  list.addEventListener('dragend', () => { clearMarks(); dragId = null; });

  function renderTasks() {
    const open = tasks.filter((t) => t.status !== 'done');
    const done = tasks.filter((t) => t.status === 'done');
    $('taskList').replaceChildren(...open.map(taskRow));
    if (!open.length) $('taskList').append(el('li', { className: 'muted small', textContent: 'No tasks yet. Add one above, or ask Claude to plan your study session.' }));
    $('doneList').replaceChildren(...done.map(taskRow));
    $('doneWrap').style.display = done.length ? '' : 'none';
    $('doneSummary').textContent = `Done (${done.length})`;
  }

  function renderActiveTask() {
    const t = tasks.find((x) => x.id === activeTaskId);
    $('activeTask').textContent = t ? t.title : 'No task selected';
    $('activeTask').classList.toggle('has-task', !!t);
  }

  async function renderStats() {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    try {
      const s = await api.sessions.summary({ from: start.toISOString() });
      $('todayStats').textContent = `Today: ${s.completedPomodoros} pomodoro${s.completedPomodoros === 1 ? '' : 's'}, ${Math.round(s.focusMinutes)} focus minutes.`;
    } catch (e) { console.error(e); }
  }

  $('taskForm').onsubmit = (e) => {
    e.preventDefault();
    const title = $('taskInput').value.trim();
    if (!title) return;
    const est = $('taskEst').value ? Number($('taskEst').value) : null;
    api.tasks.add({ title, estimatedPomodoros: est }).then(() => {
      $('taskInput').value = ''; $('taskEst').value = '';
      refreshTasks();
    }).catch((err) => console.error(err));
  };
  api.onDataChanged(refreshTasks);

  // ---------- themes ----------
  const probe = document.createElement('span');
  probe.style.display = 'none';
  document.body.append(probe);
  function luminance(color) {
    probe.style.color = ''; probe.style.color = color;
    const m = getComputedStyle(probe).color.match(/[\d.]+/g);
    if (!m) return 0;
    const [r, g, b] = m.slice(0, 3).map((v) => { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const onColor = (c) => (luminance(c) > 0.4 ? '#111111' : '#ffffff');

  function applyTheme(id) {
    const t = THEMES.find((x) => x.id === id) || THEMES[0];
    prefs.theme = t.id; savePrefs();
    const s = document.body.style;
    s.setProperty('--bg', t.bg);
    s.setProperty('--surface', t.surface);
    s.setProperty('--text', t.text);
    s.setProperty('--muted', t.muted);
    s.setProperty('--focus', t.focus);
    s.setProperty('--short', t.short);
    s.setProperty('--long', t.long);
    s.setProperty('--on-focus', onColor(t.focus));
    s.setProperty('--on-short', onColor(t.short));
    s.setProperty('--on-long', onColor(t.long));
    document.querySelectorAll('.theme-card').forEach((c) => c.classList.toggle('selected', c.dataset.id === t.id));
    paintLogo(t);
  }

  // The snake logo takes the theme's colours: in the title bar, and as the window/taskbar icon.
  let iconTimer = null;
  function paintLogo(t) {
    const colors = PomoLogo.themeColors(t);
    $('logo').innerHTML = PomoLogo.svg(colors, { paper: false, id: 'tb' });
    clearTimeout(iconTimer);
    iconTimer = setTimeout(() => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        c.getContext('2d').drawImage(img, 0, 0, 256, 256);
        api.setIcon(c.toDataURL('image/png'));
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(PomoLogo.svg(colors, { id: 'ic' }));
    }, 150);
  }

  function applyFont(f) {
    prefs.font = f; savePrefs();
    document.body.dataset.font = f;
    $('fontSelect').value = f;
  }

  $('themeCategory').replaceChildren(...CATEGORIES.map((c) => el('option', { value: c, textContent: c })));
  $('themeSearch').oninput = renderThemes;
  $('themeCategory').onchange = renderThemes;
  $('randomTheme').onclick = () => {
    const list = filteredThemes();
    const pool = list.length > 1 ? list.filter((t) => t.id !== prefs.theme) : THEMES;
    applyTheme(pool[Math.floor(Math.random() * pool.length)].id);
  };
  $('fontSelect').onchange = () => applyFont($('fontSelect').value);

  function filteredThemes() {
    const q = $('themeSearch').value.trim().toLowerCase();
    const cat = $('themeCategory').value || 'All';
    return THEMES.filter((t) => {
      if (cat === 'Favorites' && !prefs.favorites.includes(t.id)) return false;
      if (cat !== 'All' && cat !== 'Favorites' && t.category !== cat) return false;
      return !q || t.name.toLowerCase().includes(q) || t.category.toLowerCase().includes(q);
    });
  }

  function renderThemes() {
    const list = filteredThemes();
    $('themeCount').textContent = `${list.length} of ${THEMES.length} themes`;
    $('themeGrid').replaceChildren(...list.map((t) => {
      const preview = el('div', { className: 'preview' }, ['focus', 'short', 'long'].map((k) => {
        const sw = el('span', { className: 'sw' });
        sw.style.background = t[k];
        return sw;
      }));
      preview.style.background = t.bg;
      const name = el('span', { className: 'tname', textContent: t.name });
      name.style.background = t.surface; name.style.color = t.text;
      const fav = el('button', { className: 'fav' + (prefs.favorites.includes(t.id) ? ' on' : ''), textContent: prefs.favorites.includes(t.id) ? '★' : '☆', title: 'Favorite' });
      fav.style.color = t.text;
      fav.onclick = (e) => {
        e.stopPropagation();
        const i = prefs.favorites.indexOf(t.id);
        if (i >= 0) prefs.favorites.splice(i, 1); else prefs.favorites.push(t.id);
        savePrefs(); renderThemes();
      };
      const card = el('div', { className: 'theme-card' + (t.id === prefs.theme ? ' selected' : ''), title: `${t.name} (${t.category})`, tabIndex: 0 }, [preview, name, fav]);
      card.dataset.id = t.id;
      card.onclick = () => applyTheme(t.id);
      return card;
    }));
  }

  // ---------- settings ----------
  function fillSettings() {
    const s = engine.settings;
    $('setFocus').value = s.focusMinutes;
    $('setShort').value = s.shortMinutes;
    $('setLong').value = s.longMinutes;
    $('setCount').value = s.shortBreaksBeforeLong;
    $('setAutoBreak').checked = s.autoStartBreaks;
    $('setAutoFocus').checked = s.autoStartFocus;
    $('setSound').checked = prefs.sound;
    $('setVolume').value = prefs.volume;
    $('setNotify').checked = prefs.notify;
    renderCyclePreview();
  }
  function renderCyclePreview() {
    const n = engine.settings.shortBreaksBeforeLong;
    const parts = [];
    for (let i = 0; i < n; i++) parts.push('Focus', 'Short');
    parts.push('Focus', 'Long');
    $('cyclePreview').textContent = 'One cycle: ' + parts.join(' → ');
  }
  function saveSettings() {
    engine.updateSettings({
      focusMinutes: $('setFocus').value, shortMinutes: $('setShort').value, longMinutes: $('setLong').value,
      shortBreaksBeforeLong: $('setCount').value,
      autoStartBreaks: $('setAutoBreak').checked, autoStartFocus: $('setAutoFocus').checked,
    });
    save('settings', engine.settings);
    renderCyclePreview();
  }
  ['setFocus', 'setShort', 'setLong', 'setCount'].forEach((id) => { $(id).onchange = () => { saveSettings(); fillSettings(); }; });
  ['setAutoBreak', 'setAutoFocus'].forEach((id) => { $(id).onchange = saveSettings; });
  $('setOnTop').onchange = () => setOnTop($('setOnTop').checked);
  $('setSound').onchange = () => { prefs.sound = $('setSound').checked; savePrefs(); };
  $('setVolume').oninput = () => { prefs.volume = Number($('setVolume').value); savePrefs(); };
  $('setNotify').onchange = () => { prefs.notify = $('setNotify').checked; savePrefs(); };
  $('testSound').onclick = () => { const was = prefs.sound; prefs.sound = true; chime(); prefs.sound = was; };

  async function fillMcp() {
    try {
      const p = await api.mcpPaths();
      const desktop = { mcpServers: { pomo: { command: p.exe, args: [p.script], env: { ELECTRON_RUN_AS_NODE: '1' } } } };
      $('mcpDesktop').textContent = JSON.stringify(desktop, null, 2);
      $('mcpCode').textContent = `claude mcp add pomo --scope user -e ELECTRON_RUN_AS_NODE=1 -- "${p.exe}" "${p.script}"`;
      $('dataFile').textContent = p.dataFile;
    } catch (e) { console.error(e); }
  }
  document.querySelectorAll('.copy').forEach((b) => {
    b.onclick = () => { api.copy($(b.dataset.copy).textContent); b.textContent = 'Copied'; setTimeout(() => (b.textContent = 'Copy'), 1200); };
  });

  // ---------- about, updates, what's new ----------
  // Minimal, safe Markdown for CHANGELOG.md: ## version, ### section, - bullets, plain text.
  function renderChangelog(md) {
    const box = $('changelog');
    box.replaceChildren();
    let ul = null;
    let started = false; // skip the file's intro, start at the first version
    const inline = (text) => {
      // **bold** and `code` only; everything else stays as plain text.
      const frag = document.createDocumentFragment();
      text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).forEach((part) => {
        if (/^\*\*.+\*\*$/.test(part)) frag.append(el('strong', { textContent: part.slice(2, -2) }));
        else if (/^`.+`$/.test(part)) frag.append(el('code', { textContent: part.slice(1, -1) }));
        else if (part) frag.append(part);
      });
      return frag;
    };
    for (const raw of md.split(/\r?\n/)) {
      const line = raw.trimEnd();
      let m;
      if ((m = line.match(/^## \[?([^\]\s]+)\]?\s*(?:-\s*(.+))?$/))) {
        ul = null; started = true;
        const h = el('h4', { textContent: 'Version ' + m[1] });
        if (m[2]) h.append(el('span', { className: 'date', textContent: m[2] }));
        box.append(h);
      } else if (!started) continue;
      else if ((m = line.match(/^### (.+)$/))) { ul = null; box.append(el('h5', { textContent: m[1] })); }
      else if ((m = line.match(/^[-*] (.+)$/))) {
        if (!ul) { ul = el('ul'); box.append(ul); }
        ul.append(el('li', {}, [inline(m[1])]));
      } else if (line && !line.startsWith('# ') && !line.startsWith('[')) { ul = null; box.append(el('p', {}, [inline(line)])); }
    }
  }
  let viewBeforeWhatsNew = 'timer';
  async function showWhatsNew() {
    viewBeforeWhatsNew = (document.querySelector('.tab.active') || {}).dataset?.view || 'timer';
    renderChangelog(await api.changelog());
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-whatsnew'));
  }
  $('whatsNewBtn').onclick = showWhatsNew;
  $('whatsNewClose').onclick = () => showView(viewBeforeWhatsNew);
  $('releasesBtn').onclick = () => api.openReleases();

  const UPDATE_TEXT = {
    idle: '', dev: 'Updates are off when running from source.', checking: 'Checking for updates…',
    latest: "You're on the latest version.",
  };
  function renderUpdate(st) {
    let text = UPDATE_TEXT[st.status] || '';
    if (st.status === 'downloading') text = `Downloading version ${st.version || ''}… ${st.progress || 0}%`;
    if (st.status === 'ready') text = `Version ${st.version} is ready to install.`;
    if (st.status === 'error') text = `Couldn't check for updates: ${st.error || 'unknown error'}`;
    $('updateStatus').textContent = text;
    $('updateBanner').hidden = st.status !== 'ready';
    $('updateBannerText').textContent = `Version ${st.version} is ready.`;
  }
  api.updates.onState(renderUpdate);
  $('checkUpdates').onclick = () => api.updates.check().then(renderUpdate);
  $('updateRestart').onclick = () => {
    if (engine.running && !confirm('The timer is running. Restart to update anyway?')) return;
    api.updates.install();
  };
  $('setAutoUpdate').checked = prefs.autoUpdate;
  $('setAutoUpdate').onchange = () => { prefs.autoUpdate = $('setAutoUpdate').checked; savePrefs(); if (prefs.autoUpdate) api.updates.check(); };

  api.info().then((info) => {
    $('appVersion').textContent = 'v' + info.version;
    if (info.packaged && prefs.autoUpdate) {
      setTimeout(() => api.updates.check(), 5000);
      setInterval(() => prefs.autoUpdate && api.updates.check(), 6 * 60 * 60 * 1000);
    }
    if (prefs.lastSeenVersion !== info.version) {
      prefs.lastSeenVersion = info.version; savePrefs();
      if (info.packaged) showWhatsNew();
    }
  });
  api.updates.state().then(renderUpdate);

  // ---------- keyboard ----------
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, select, textarea')) return;
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); $('startBtn').click(); }
    else if (k === 'r') $('resetBtn').click();
    else if (k === 's') $('skipBtn').click();
    else if (k === '1') jump('focus');
    else if (k === '2') jump('short');
    else if (k === '3') jump('long');
    else if (k === 't') setOnTop(!prefs.alwaysOnTop);
    else if (k === 'm') setCompact(!compact);
  });

  // ---------- start ----------
  applyTheme(prefs.theme);
  applyFont(prefs.font);
  setOnTop(prefs.alwaysOnTop);
  fillSettings();
  fillMcp();
  render();
  refreshTasks();
})();
