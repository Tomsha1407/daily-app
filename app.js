'use strict';
/* Daily — a personal app. All data lives in this phone's localStorage. */

const KEY = 'daily-app-v1';
const DAY_START_HOUR = 4; // before 04:00 still counts as the previous day ("tonight")

// ---------- helpers ----------
const $ = (sel, el = document) => el.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function todayDate() { const d = new Date(); if (d.getHours() < DAY_START_HOUR) d.setDate(d.getDate() - 1); d.setHours(12, 0, 0, 0); return d; }
const todayKey = () => keyOf(todayDate());
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const fmtDay = k => { if (!k) return ''; const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };

const ICON = {
  check: '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  pin: '<svg viewBox="0 0 24 24" style="fill:currentColor;stroke:none;width:18px;height:18px"><path d="M6 3h12v18l-6-4-6 4z"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
};

// ---------- state ----------
function seed() {
  return {
    v: 1,
    tags: ['People', 'Errands', 'Ideas'],
    remember: [],
    phrases: [],
    daily: { date: null, id: null, bag: [] },
    rituals: [
      { id: uid(), name: 'Phone charges outside the bedroom', log: {} },
      { id: uid(), name: 'No screens 1 hour before sleep', log: {} },
      { id: uid(), name: 'Sleep without my phone', log: {} },
    ],
    exercises: [], programs: [], activeProgram: null, workouts: [], goals: [],
    lastBackup: null,
  };
}
let S;
function load() {
  try { S = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { S = seed(); }
  const base = seed();
  for (const k of Object.keys(base)) if (S[k] === undefined) S[k] = base[k];
}
function save() { localStorage.setItem(KEY, JSON.stringify(S)); }
function commit(fn) { fn(); save(); render(); }

// ---------- daily phrase ----------
function dailyPhrase() {
  const ids = new Set(S.phrases.map(p => p.id));
  if (!ids.size) return null;
  const k = todayKey();
  if (S.daily.date === k && ids.has(S.daily.id)) return S.phrases.find(p => p.id === S.daily.id);
  let bag = (S.daily.bag || []).filter(id => ids.has(id));
  if (!bag.length) {
    bag = S.phrases.flatMap(p => p.fav ? [p.id, p.id] : [p.id]);
    shuffle(bag);
    if (bag.length > 1 && bag[0] === S.daily.id) bag.push(bag.shift());
  }
  const id = bag.shift();
  bag = bag.filter(x => x !== id);
  S.daily = { date: k, id, bag };
  const p = S.phrases.find(x => x.id === id); p.lastShown = k;
  save();
  return p;
}

// ---------- sport helpers ----------
const KINDS = { reps: 'Reps', time: 'Time (m:ss)', distance: 'Distance (km)', weight: 'Weight (kg)' };
function parseVal(kind, s) {
  s = String(s).trim(); if (!s) return null;
  if (kind === 'time') { const parts = s.split(':').map(Number); if (parts.some(isNaN)) return null; return parts.reduce((a, b) => a * 60 + b, 0); }
  const n = parseFloat(s.replace(',', '.')); return isNaN(n) ? null : n;
}
function fmtVal(kind, v) {
  if (v == null) return '—';
  if (kind === 'time') { const m = Math.floor(v / 60), s = Math.round(v % 60); return `${m}:${pad(s)}`; }
  if (kind === 'distance') return `${+v.toFixed(2)} km`;
  if (kind === 'weight') return `${+v.toFixed(1)} kg`;
  return `${v} reps`;
}
function best(exId) {
  let b = null;
  for (const w of S.workouts) for (const e of w.entries) if (e.exerciseId === exId && e.value != null && (b == null || e.value > b)) b = e.value;
  return b;
}
function weekStart() { const d = todayDate(); return addDays(d, -((d.getDay() + 6) % 7)); } // Monday
function workoutsThisWeek() { const ws = keyOf(weekStart()); return new Set(S.workouts.filter(w => w.date >= ws).map(w => w.date)).size; }
function goalProgress(g) {
  let current = g.current || 0;
  if (g.type === 'exercise') current = best(g.exerciseId) || 0;
  if (g.type === 'weekly') current = workoutsThisWeek();
  const pct = g.target > 0 ? Math.max(0, Math.min(100, Math.round(current / g.target * 100))) : 0;
  return { current, pct };
}
function goalDetail(g, cur) {
  if (g.type === 'exercise') { const ex = S.exercises.find(e => e.id === g.exerciseId); return ex ? `Best ${ex.name}: ${fmtVal(ex.kind, cur || null)} of ${fmtVal(ex.kind, g.target)}` : 'Exercise was deleted'; }
  if (g.type === 'weekly') return `${cur} of ${g.target} workouts this week`;
  return `${cur} of ${g.target}${g.unit ? ' ' + esc(g.unit) : ''}`;
}

// ---------- rituals helpers ----------
function streak(r) {
  let d = todayDate(), n = 0;
  if (!r.log[keyOf(d)]) d = addDays(d, -1); // today not done yet doesn't break the streak
  while (r.log[keyOf(d)]) { n++; d = addDays(d, -1); }
  return n;
}
function last7() { const t = todayDate(); return Array.from({ length: 7 }, (_, i) => addDays(t, i - 6)); }

// ---------- UI: sheet + toast ----------
function sheet(html, mount) {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="backdrop"><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div></div>`;
  const bd = $('.backdrop', root);
  bd.addEventListener('click', e => { if (e.target === bd) close(); });
  function close() { root.innerHTML = ''; }
  mount?.($('.sheet', root), close);
  const first = $('input, textarea', root); if (first && !first.value) setTimeout(() => first.focus(), 50);
  return close;
}
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.append(t); setTimeout(() => t.remove(), 2200); }

// ---------- routing ----------
let sportTab = 'goals';
let rememberFilter = 'All';
const routes = { today: viewToday, remember: viewRemember, phrases: viewPhrases, rituals: viewRituals, sport: viewSport };
function route() { const r = location.hash.slice(1); return routes[r] ? r : 'today'; }
function render() {
  const r = route();
  document.querySelectorAll('.tabs a').forEach(a => a.dataset.tab === r ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const view = $('#view');
  view.innerHTML = routes[r]();
  bind(view);
}
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

// Event delegation: elements carry data-act="name" (+ data-id)
const ACTS = {};
function bind(root) {
  root.querySelectorAll('[data-act]').forEach(el => {
    const ev = el.tagName === 'FORM' ? 'submit' : 'click';
    el.addEventListener(ev, e => { if (ev === 'submit') e.preventDefault(); ACTS[el.dataset.act](el.dataset.id, el, e); });
  });
}

// ---------- TODAY ----------
function viewToday() {
  const d = new Date();
  const hour = d.getHours();
  const greet = hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const p = dailyPhrase();
  const tk = todayKey();
  const done = S.rituals.filter(r => r.log[tk]).length;
  const pinned = S.remember.filter(x => x.pinned && !x.done);
  const open = S.remember.filter(x => !x.done);
  const prog = S.programs.find(x => x.id === S.activeProgram);
  const topGoal = S.goals[0];
  return `
  <header class="between">
    <div class="col" style="gap:4px">
      <p class="lbl">${esc(d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
      <h1>${greet}, Tom</h1>
    </div>
    <button class="icon-btn" data-act="settings" aria-label="Settings and backup">${ICON.gear}</button>
  </header>
  ${p ? `
  <section class="hero" aria-label="Phrase of the day">
    <p class="lbl">Today's phrase</p>
    <p class="quote">${esc(p.text)}</p>
    <div class="between">
      <p class="by">${p.by ? '— ' + esc(p.by) : 'Added ' + fmtDay(p.created)}</p>
      <button class="icon-btn fav ${p.fav ? 'on' : ''}" data-act="favPhrase" data-id="${p.id}" aria-pressed="${!!p.fav}" aria-label="Favourite this phrase">${ICON.heart}</button>
    </div>
  </section>` : `
  <a class="hero" href="#phrases" style="text-decoration:none">
    <p class="lbl">Today's phrase</p>
    <p class="quote">Add your first inspiring phrase, and one will greet you here every morning.</p>
  </a>`}
  ${S.rituals.length ? `
  <section class="card col" style="gap:4px">
    <div class="between"><h2 class="lbl">Tonight's rituals</h2><span class="muted">${done} of ${S.rituals.length}</span></div>
    ${S.rituals.map(r => `
      <button class="ritual-line" data-act="toggleRitual" data-id="${r.id}" aria-pressed="${!!r.log[tk]}">
        <span class="check ${r.log[tk] ? 'on' : ''}">${r.log[tk] ? ICON.check : ''}</span>${esc(r.name)}
      </button>`).join('')}
  </section>` : ''}
  <div class="grid2">
    <a class="card" href="#remember">
      <span class="lbl">Remember</span>
      <span style="font-size:15px;font-weight:500;line-height:1.35;overflow-wrap:anywhere">${pinned[0] ? esc(pinned[0].text) : open[0] ? esc(open[0].text) : 'Nothing yet'}</span>
      <span class="muted">${open.length > 1 ? `+${open.length - 1} more` : open.length ? '' : 'Tap to add'}</span>
    </a>
    <a class="card" href="#sport">
      <span class="lbl">${prog ? 'Your program' : 'Sport'}</span>
      <span style="font-size:15px;font-weight:500;line-height:1.35">${prog ? esc(prog.name) : 'Choose a program'}</span>
      <span class="muted" style="color:var(--orange-ink);font-weight:600">${topGoal ? `${esc(topGoal.name)} · ${goalProgress(topGoal).pct}%` : `${workoutsThisWeek()} workouts this week`}</span>
    </a>
  </div>
  ${pinned.length > 1 ? `<section class="card col"><h2 class="lbl">Pinned</h2>${pinned.slice(1).map(x => `<p style="font-size:15px">${esc(x.text)}</p>`).join('')}</section>` : ''}`;
}
ACTS.favPhrase = id => commit(() => { const p = S.phrases.find(x => x.id === id); p.fav = !p.fav; });
ACTS.toggleRitual = id => commit(() => { const r = S.rituals.find(x => x.id === id); const k = todayKey(); r.log[k] ? delete r.log[k] : (r.log[k] = true); });

// ---------- SETTINGS / BACKUP ----------
ACTS.settings = () => sheet(`
  <h2 style="font-size:20px">Backup</h2>
  <p class="muted">Your data is stored only on this phone. Export a backup now and then and keep it in Files or iCloud Drive, so nothing is lost if Safari's data is cleared.</p>
  <p class="muted">Last backup: ${S.lastBackup ? fmtDay(S.lastBackup) : 'never'}</p>
  <button class="btn block" data-x="export">Export backup</button>
  <label class="btn block soft" style="display:flex;align-items:center;justify-content:center">Import a backup<input type="file" accept="application/json,.json" class="sr" data-x="import"></label>
  <p class="muted small">Importing replaces everything in the app with the backup.</p>`,
  (el, close) => {
    $('[data-x=export]', el).onclick = async () => {
      S.lastBackup = todayKey(); save();
      const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
      const name = `daily-backup-${todayKey()}.json`;
      const file = new File([blob], name, { type: 'application/json' });
      try {
        if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); close(); return; }
      } catch (e) { if (e.name === 'AbortError') return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000); close();
    };
    $('[data-x=import]', el).onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        if (!data || data.v !== 1 || !Array.isArray(data.phrases)) throw new Error('bad');
        if (!confirm('Replace everything in the app with this backup?')) return;
        S = Object.assign(seed(), data); save(); close(); render(); toast('Backup restored');
      } catch { toast("That file isn't a Daily backup"); }
    };
  });

// ---------- REMEMBER ----------
function viewRemember() {
  const tags = ['All', ...S.tags];
  const items = S.remember
    .filter(x => rememberFilter === 'All' || x.tag === rememberFilter)
    .sort((a, b) => (a.done - b.done) || (b.pinned - a.pinned) || (b.created > a.created ? 1 : -1));
  return `
  <h1>Remember</h1>
  <form class="row" style="gap:8px" data-act="addRemember">
    <label for="newRem" class="sr">New thing to remember</label>
    <input id="newRem" class="input" placeholder="Something to remember…" autocomplete="off" style="flex:1;min-width:0">
    <button class="btn" type="submit" aria-label="Add" style="width:48px;padding:0">${ICON.plus}</button>
  </form>
  <div class="chips" role="group" aria-label="Filter">
    ${tags.map(t => `<button class="chip" data-act="filterRem" data-id="${esc(t)}" aria-pressed="${rememberFilter === t}">${esc(t)}</button>`).join('')}
    <button class="chip" data-act="editTags" aria-label="Edit categories">Edit</button>
  </div>
  <div class="col">
    ${items.length ? items.map(x => `
    <div class="card item ${x.done ? 'done' : ''}">
      <button class="check sq ${x.done ? 'on' : ''}" data-act="doneRem" data-id="${x.id}" aria-label="Mark done" aria-pressed="${!!x.done}">${x.done ? ICON.check : ''}</button>
      <button class="text" data-act="editRem" data-id="${x.id}"><span class="t">${esc(x.text)}</span><span class="muted small">${esc(x.tag || 'No category')}${x.due ? ' · ' + fmtDay(x.due) : ''}</span></button>
      ${x.pinned ? `<span style="color:var(--orange-ink)" role="img" aria-label="Pinned">${ICON.pin}</span>` : ''}
    </div>`).join('') : `<p class="empty">Nothing here yet. Add something above.</p>`}
  </div>
  ${S.remember.some(x => x.done) ? `<button class="btn ghost block" data-act="clearDone">Clear done items</button>` : ''}
  <p class="muted" style="text-align:center">Tap an item to edit or pin it. Pinned items show on Today.</p>`;
}
ACTS.addRemember = (_, form) => {
  const inp = $('input', form); const text = inp.value.trim(); if (!text) return;
  commit(() => S.remember.unshift({ id: uid(), text, tag: rememberFilter === 'All' ? '' : rememberFilter, pinned: false, done: false, created: todayKey(), due: '' }));
  $('#newRem')?.focus();
};
ACTS.filterRem = t => { rememberFilter = t; render(); };
ACTS.doneRem = id => commit(() => { const x = S.remember.find(i => i.id === id); x.done = !x.done; });
ACTS.clearDone = () => { if (confirm('Delete all done items?')) commit(() => { S.remember = S.remember.filter(x => !x.done); }); };
ACTS.editRem = id => {
  const x = S.remember.find(i => i.id === id);
  sheet(`
    <h2 style="font-size:20px">Edit</h2>
    <label class="field"><span>Text</span><textarea class="input" rows="3" data-x="text">${esc(x.text)}</textarea></label>
    <label class="field"><span>Category</span><select class="input" data-x="tag"><option value="">No category</option>${S.tags.map(t => `<option ${t === x.tag ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
    <label class="field"><span>Date (optional)</span><input type="date" class="input" data-x="due" value="${esc(x.due || '')}"></label>
    <label class="row" style="min-height:44px"><input type="checkbox" data-x="pinned" ${x.pinned ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--teal)"> Pin to Today screen</label>
    <button class="btn block" data-x="save">Save</button>
    <button class="btn block danger" data-x="del">Delete</button>`,
    (el, close) => {
      $('[data-x=save]', el).onclick = () => { commit(() => { x.text = $('[data-x=text]', el).value.trim() || x.text; x.tag = $('[data-x=tag]', el).value; x.due = $('[data-x=due]', el).value; x.pinned = $('[data-x=pinned]', el).checked; }); close(); };
      $('[data-x=del]', el).onclick = () => { commit(() => { S.remember = S.remember.filter(i => i.id !== id); }); close(); };
    });
};
ACTS.editTags = () => sheet(`
  <h2 style="font-size:20px">Categories</h2>
  <p class="muted">One per line.</p>
  <textarea class="input" rows="6" data-x="tags">${esc(S.tags.join('\n'))}</textarea>
  <button class="btn block" data-x="save">Save</button>`,
  (el, close) => { $('[data-x=save]', el).onclick = () => { commit(() => { S.tags = [...new Set($('[data-x=tags]', el).value.split('\n').map(s => s.trim()).filter(Boolean))]; if (!S.tags.includes(rememberFilter)) rememberFilter = 'All'; }); close(); }; });

// ---------- PHRASES ----------
function viewPhrases() {
  const list = [...S.phrases].sort((a, b) => (b.created > a.created ? 1 : b.created < a.created ? -1 : 0));
  const todayId = S.daily.date === todayKey() ? S.daily.id : null;
  return `
  <div class="between"><h1>Phrases</h1><span class="muted" style="font-size:14px">${S.phrases.length} saved</span></div>
  <form class="card col" data-act="addPhrase">
    <label for="ph" class="lbl">Add a phrase</label>
    <textarea id="ph" class="input" rows="3" placeholder="Write something that lifts you up…"></textarea>
    <div class="row" style="gap:8px">
      <label for="phBy" class="sr">Author (optional)</label>
      <input id="phBy" class="input" placeholder="Author (optional)" style="flex:1;min-width:0" autocomplete="off">
      <button class="btn" type="submit">Save</button>
    </div>
  </form>
  <div class="note">${ICON.shuffle}<p>Each morning one phrase is picked at random. None repeats until you have seen them all, and favourites come up twice as often.</p></div>
  <div class="col">
    ${list.length ? list.map(p => `
    <div class="card quote-card row" style="align-items:flex-start">
      <button class="col" data-act="editPhrase" data-id="${p.id}" style="flex:1;min-width:0;gap:6px;border:0;background:none;padding:0;text-align:left">
        <span class="q">“${esc(p.text)}”</span>
        <span class="muted small">${p.by ? esc(p.by) + ' · ' : ''}${p.id === todayId ? 'Shown today' : p.lastShown ? 'Last shown ' + fmtDay(p.lastShown) : 'Not shown yet'}</span>
      </button>
      <button class="icon-btn fav ${p.fav ? 'on' : ''}" data-act="favPhrase" data-id="${p.id}" aria-pressed="${!!p.fav}" aria-label="Favourite">${ICON.heart}</button>
    </div>`).join('') : `<p class="empty">Your phrases will appear here.</p>`}
  </div>`;
}
ACTS.addPhrase = (_, form) => {
  const text = $('#ph').value.trim(); if (!text) return;
  const by = $('#phBy').value.trim();
  commit(() => {
    const p = { id: uid(), text, by, fav: false, created: todayKey(), lastShown: null };
    S.phrases.push(p);
    S.daily.bag = [...(S.daily.bag || []), p.id];
  });
  toast('Phrase saved');
};
ACTS.editPhrase = id => {
  const p = S.phrases.find(x => x.id === id);
  sheet(`
    <h2 style="font-size:20px">Edit phrase</h2>
    <label class="field"><span>Phrase</span><textarea class="input" rows="4" data-x="text">${esc(p.text)}</textarea></label>
    <label class="field"><span>Author</span><input class="input" data-x="by" value="${esc(p.by)}"></label>
    <button class="btn block" data-x="save">Save</button>
    <button class="btn block soft" data-x="show">Show this one today</button>
    <button class="btn block danger" data-x="del">Delete</button>`,
    (el, close) => {
      $('[data-x=save]', el).onclick = () => { commit(() => { p.text = $('[data-x=text]', el).value.trim() || p.text; p.by = $('[data-x=by]', el).value.trim(); }); close(); };
      $('[data-x=show]', el).onclick = () => { commit(() => { S.daily.date = todayKey(); S.daily.id = p.id; p.lastShown = todayKey(); }); close(); location.hash = '#today'; };
      $('[data-x=del]', el).onclick = () => { if (!confirm('Delete this phrase?')) return; commit(() => { S.phrases = S.phrases.filter(x => x.id !== id); }); close(); };
    });
};

// ---------- RITUALS ----------
function viewRituals() {
  const days = last7(), tk = todayKey();
  let done = 0; const total = S.rituals.length * 7;
  for (const r of S.rituals) for (const d of days) if (r.log[keyOf(d)]) done++;
  const pct = total ? Math.round(done / total * 100) : 0;
  const C = 2 * Math.PI * 15;
  return `
  <h1>Rituals</h1>
  <section class="dark between">
    <div class="col" style="gap:4px">
      <p class="lbl">Last 7 days</p>
      <p class="big">${pct}%</p>
      <p class="muted">${done} of ${total} check-ins kept</p>
    </div>
    <svg class="ring" viewBox="0 0 36 36" role="img" aria-label="${pct} percent"><circle cx="18" cy="18" r="15" stroke="#33413A"/><circle cx="18" cy="18" r="15" stroke="#5FD3AE" stroke-dasharray="${(pct / 100 * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 18 18)"/></svg>
  </section>
  ${S.rituals.map(r => {
    const on = !!r.log[tk], st = streak(r);
    return `
    <div class="card col" style="gap:14px">
      <div class="between" style="align-items:flex-start">
        <button class="col" data-act="editRitual" data-id="${r.id}" style="gap:4px;border:0;background:none;padding:0;text-align:left;flex:1;min-width:0">
          <h2>${esc(r.name)}</h2>
          <span class="streak">${st ? `${st}-night streak` : 'Start a streak tonight'}</span>
        </button>
        <button class="btn small ${on ? '' : 'outline'}" data-act="toggleRitual" data-id="${r.id}" aria-pressed="${on}" style="min-width:88px">${on ? 'Done' : 'Tonight'}</button>
      </div>
      <div class="week">
        ${days.map(d => { const k = keyOf(d); return `<button class="day ${r.log[k] ? 'on' : ''} ${k === tk ? 'today' : ''}" data-act="toggleDay" data-id="${r.id}|${k}" aria-label="${d.toLocaleDateString('en-GB', { weekday: 'long' })}${r.log[k] ? ', done' : ''}">${d.toLocaleDateString('en-GB', { weekday: 'narrow' })}<span></span></button>`; }).join('')}
      </div>
    </div>`; }).join('')}
  <button class="btn ghost block row" data-act="addRitual" style="justify-content:center;gap:8px">${ICON.plus} Add a ritual</button>
  <p class="muted" style="text-align:center">Forgot to check in? Tap a day in the grid to fix it. After midnight and until 4:00, check-ins still count for the night before.</p>`;
}
ACTS.toggleDay = v => { const [id, k] = v.split('|'); commit(() => { const r = S.rituals.find(x => x.id === id); r.log[k] ? delete r.log[k] : (r.log[k] = true); }); };
function ritualSheet(r) {
  sheet(`
    <h2 style="font-size:20px">${r ? 'Edit ritual' : 'New ritual'}</h2>
    <label class="field"><span>Ritual</span><input class="input" data-x="name" value="${esc(r?.name || '')}" placeholder="e.g. Read 10 pages before sleep"></label>
    <button class="btn block" data-x="save">Save</button>
    ${r ? '<button class="btn block danger" data-x="del">Delete ritual</button>' : ''}`,
    (el, close) => {
      $('[data-x=save]', el).onclick = () => { const name = $('[data-x=name]', el).value.trim(); if (!name) return; commit(() => { r ? (r.name = name) : S.rituals.push({ id: uid(), name, log: {} }); }); close(); };
      if (r) $('[data-x=del]', el).onclick = () => { if (!confirm('Delete this ritual and its history?')) return; commit(() => { S.rituals = S.rituals.filter(x => x.id !== r.id); }); close(); };
    });
}
ACTS.addRitual = () => ritualSheet(null);
ACTS.editRitual = id => ritualSheet(S.rituals.find(x => x.id === id));

// ---------- SPORT ----------
function viewSport() {
  const seg = ['goals', 'programs', 'exercises'].map(t => `<button role="tab" aria-selected="${sportTab === t}" data-act="sportTab" data-id="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('');
  let body = '';
  if (sportTab === 'goals') {
    body = `
    ${S.goals.length ? S.goals.map(g => { const { current, pct } = goalProgress(g); return `
      <button class="card col" data-act="editGoal" data-id="${g.id}" style="border:0;text-align:left;width:100%">
        <span class="between" style="width:100%"><h2>${esc(g.name)}</h2><span class="pct">${pct}%</span></span>
        <span class="bar" style="width:100%;display:block"><div style="width:${pct}%"></div></span>
        <span class="muted">${goalDetail(g, current)}</span>
      </button>`; }).join('') : `<p class="empty">No goals yet. Add one to track your progress.</p>`}
    <button class="btn block" data-act="logWorkout">Log a workout</button>
    <button class="btn ghost block" data-act="addGoal">Add a goal</button>
    ${S.workouts.length ? `<section class="card list"><h2 class="lbl" style="padding-top:12px">Recent workouts</h2>${S.workouts.slice(-5).reverse().map(w => { const p = S.programs.find(x => x.id === w.programId); return `<button class="list-row" data-act="viewWorkout" data-id="${w.id}"><span>${p ? esc(p.name) : 'Free workout'}</span><span class="muted">${fmtDay(w.date)}</span></button>`; }).join('')}</section>` : ''}`;
  } else if (sportTab === 'programs') {
    body = `
    ${S.programs.length ? S.programs.map(p => `
      <div class="card prog ${p.id === S.activeProgram ? 'active' : ''}">
        <button data-act="editProgram" data-id="${p.id}" class="col" style="gap:6px;border:0;background:none;padding:0;text-align:left;width:100%">
          <span class="between" style="width:100%"><h2>${esc(p.name)}</h2>${p.id === S.activeProgram ? '<span class="badge">Active</span>' : ''}</span>
          <span class="muted">${p.exerciseIds.map(id => S.exercises.find(e => e.id === id)?.name).filter(Boolean).map(esc).join(' · ') || 'No exercises yet'}</span>
          ${p.notes ? `<span class="muted small">${esc(p.notes)}</span>` : ''}
        </button>
        ${p.id === S.activeProgram ? '' : `<button class="btn small soft" data-act="activateProgram" data-id="${p.id}" style="align-self:flex-start">Choose this program</button>`}
      </div>`).join('') : `<p class="empty">No programs yet. Add exercises first, then build a program from them.</p>`}
    <button class="btn ghost block" data-act="addProgram">New program</button>`;
  } else {
    body = `
    ${S.exercises.length ? `<section class="card list">${S.exercises.map(e => `
      <button class="list-row" data-act="editExercise" data-id="${e.id}">
        <span class="col" style="gap:2px"><span style="font-size:15px;font-weight:500">${esc(e.name)}</span><span class="muted small">${KINDS[e.kind]}</span></span>
        <span style="font-size:13px;font-weight:600">${best(e.id) != null ? 'Best ' + fmtVal(e.kind, best(e.id)) : ''}</span>
      </button>`).join('')}</section>` : `<p class="empty">Add the exercises you do, like pull-ups, running or plank.</p>`}
    <button class="btn ghost block" data-act="addExercise">Add an exercise</button>`;
  }
  return `<h1>Sport</h1><div class="seg" role="tablist" aria-label="Sport views">${seg}</div>${body}`;
}
ACTS.sportTab = t => { sportTab = t; render(); };
ACTS.activateProgram = id => commit(() => { S.activeProgram = id; });

function exerciseSheet(e) {
  sheet(`
    <h2 style="font-size:20px">${e ? 'Edit exercise' : 'New exercise'}</h2>
    <label class="field"><span>Name</span><input class="input" data-x="name" value="${esc(e?.name || '')}" placeholder="e.g. Pull-ups"></label>
    <label class="field"><span>Measured in</span><select class="input" data-x="kind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}" ${e?.kind === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <button class="btn block" data-x="save">Save</button>
    ${e ? '<button class="btn block danger" data-x="del">Delete exercise</button>' : ''}`,
    (el, close) => {
      $('[data-x=save]', el).onclick = () => { const name = $('[data-x=name]', el).value.trim(); if (!name) return; const kind = $('[data-x=kind]', el).value; commit(() => { e ? Object.assign(e, { name, kind }) : S.exercises.push({ id: uid(), name, kind }); }); close(); };
      if (e) $('[data-x=del]', el).onclick = () => { if (!confirm('Delete this exercise? Logged results stay in old workouts.')) return; commit(() => { S.exercises = S.exercises.filter(x => x.id !== e.id); S.programs.forEach(p => p.exerciseIds = p.exerciseIds.filter(i => i !== e.id)); }); close(); };
    });
}
ACTS.addExercise = () => exerciseSheet(null);
ACTS.editExercise = id => exerciseSheet(S.exercises.find(x => x.id === id));

function programSheet(p) {
  if (!S.exercises.length) { toast('Add an exercise first'); sportTab = 'exercises'; render(); return; }
  const sel = new Set(p?.exerciseIds || []);
  sheet(`
    <h2 style="font-size:20px">${p ? 'Edit program' : 'New program'}</h2>
    <label class="field"><span>Name</span><input class="input" data-x="name" value="${esc(p?.name || '')}" placeholder="e.g. Upper body A"></label>
    <div class="field"><span>Exercises</span>
      <div class="card list">${S.exercises.map(e => `<label class="list-row" style="min-height:48px"><span>${esc(e.name)}</span><input type="checkbox" value="${e.id}" ${sel.has(e.id) ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--teal)"></label>`).join('')}</div>
    </div>
    <label class="field"><span>Notes (sets, reps, rest…)</span><textarea class="input" rows="3" data-x="notes">${esc(p?.notes || '')}</textarea></label>
    <button class="btn block" data-x="save">Save</button>
    ${p ? '<button class="btn block danger" data-x="del">Delete program</button>' : ''}`,
    (el, close) => {
      $('[data-x=save]', el).onclick = () => {
        const name = $('[data-x=name]', el).value.trim(); if (!name) return;
        const exerciseIds = [...el.querySelectorAll('input[type=checkbox]:checked')].map(c => c.value);
        const notes = $('[data-x=notes]', el).value.trim();
        commit(() => { if (p) Object.assign(p, { name, exerciseIds, notes }); else { const np = { id: uid(), name, exerciseIds, notes }; S.programs.push(np); if (!S.activeProgram) S.activeProgram = np.id; } });
        close();
      };
      if (p) $('[data-x=del]', el).onclick = () => { if (!confirm('Delete this program?')) return; commit(() => { S.programs = S.programs.filter(x => x.id !== p.id); if (S.activeProgram === p.id) S.activeProgram = S.programs[0]?.id || null; }); close(); };
    });
}
ACTS.addProgram = () => programSheet(null);
ACTS.editProgram = id => programSheet(S.programs.find(x => x.id === id));

function goalSheet(g) {
  const type = g?.type || 'manual';
  sheet(`
    <h2 style="font-size:20px">${g ? 'Edit goal' : 'New goal'}</h2>
    <label class="field"><span>Goal</span><input class="input" data-x="name" value="${esc(g?.name || '')}" placeholder="e.g. 20 pull-ups in a row"></label>
    <label class="field"><span>How to track it</span><select class="input" data-x="type">
      <option value="manual" ${type === 'manual' ? 'selected' : ''}>I update the number myself</option>
      <option value="exercise" ${type === 'exercise' ? 'selected' : ''} ${S.exercises.length ? '' : 'disabled'}>From my best result in an exercise</option>
      <option value="weekly" ${type === 'weekly' ? 'selected' : ''}>Workouts per week</option>
    </select></label>
    <label class="field" data-show="exercise"><span>Exercise</span><select class="input" data-x="ex">${S.exercises.map(e => `<option value="${e.id}" ${g?.exerciseId === e.id ? 'selected' : ''}>${esc(e.name)} (${KINDS[e.kind]})</option>`).join('')}</select></label>
    <label class="field"><span>Target</span><input class="input" data-x="target" inputmode="decimal" value="${g ? esc(g.type === 'exercise' ? fmtVal(S.exercises.find(e => e.id === g.exerciseId)?.kind, g.target).replace(/ (km|kg|reps)$/, '') : g.target) : ''}" placeholder="e.g. 20"></label>
    <label class="field" data-show="manual"><span>Where you are now</span><input class="input" data-x="current" inputmode="decimal" value="${esc(g?.current ?? '')}" placeholder="e.g. 9"></label>
    <label class="field" data-show="manual"><span>Unit (optional)</span><input class="input" data-x="unit" value="${esc(g?.unit || '')}" placeholder="e.g. km, kg, sessions"></label>
    <button class="btn block" data-x="save">Save</button>
    ${g ? '<button class="btn block danger" data-x="del">Delete goal</button>' : ''}`,
    (el, close) => {
      const typeSel = $('[data-x=type]', el);
      const sync = () => el.querySelectorAll('[data-show]').forEach(f => f.style.display = f.dataset.show === typeSel.value ? '' : 'none');
      typeSel.onchange = sync; sync();
      $('[data-x=save]', el).onclick = () => {
        const name = $('[data-x=name]', el).value.trim(); const t = typeSel.value; if (!name) return;
        const exId = $('[data-x=ex]', el)?.value;
        const kind = t === 'exercise' ? S.exercises.find(e => e.id === exId)?.kind : 'reps';
        const target = parseVal(kind, $('[data-x=target]', el).value); if (target == null) { toast('Enter a target number'); return; }
        const data = { name, type: t, target, exerciseId: t === 'exercise' ? exId : null, current: parseFloat($('[data-x=current]', el).value) || 0, unit: $('[data-x=unit]', el).value.trim() };
        commit(() => { g ? Object.assign(g, data) : S.goals.push({ id: uid(), ...data }); }); close();
      };
      if (g) $('[data-x=del]', el).onclick = () => { if (!confirm('Delete this goal?')) return; commit(() => { S.goals = S.goals.filter(x => x.id !== g.id); }); close(); };
    });
}
ACTS.addGoal = () => goalSheet(null);
ACTS.editGoal = id => goalSheet(S.goals.find(x => x.id === id));

ACTS.logWorkout = () => {
  if (!S.exercises.length) { toast('Add your exercises first'); sportTab = 'exercises'; render(); return; }
  let progId = S.activeProgram || '';
  const draw = el => {
    const p = S.programs.find(x => x.id === progId);
    const exs = p ? p.exerciseIds.map(id => S.exercises.find(e => e.id === id)).filter(Boolean) : S.exercises;
    $('[data-x=fields]', el).innerHTML = exs.map(e => `<label class="field"><span>${esc(e.name)} · ${KINDS[e.kind]}${best(e.id) != null ? ` · best ${fmtVal(e.kind, best(e.id))}` : ''}</span><input class="input" data-ex="${e.id}" inputmode="${e.kind === 'time' ? 'text' : 'decimal'}" placeholder="${e.kind === 'time' ? 'm:ss' : 'leave empty if skipped'}"></label>`).join('');
  };
  sheet(`
    <h2 style="font-size:20px">Log a workout</h2>
    <label class="field"><span>Program</span><select class="input" data-x="prog"><option value="">Free workout (all exercises)</option>${S.programs.map(p => `<option value="${p.id}" ${p.id === progId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
    <label class="field"><span>Date</span><input type="date" class="input" data-x="date" value="${todayKey()}"></label>
    <div class="col" data-x="fields"></div>
    <button class="btn block" data-x="save">Save workout</button>`,
    (el, close) => {
      draw(el);
      $('[data-x=prog]', el).onchange = e => { progId = e.target.value; draw(el); };
      $('[data-x=save]', el).onclick = () => {
        const entries = [...el.querySelectorAll('[data-ex]')].map(i => { const ex = S.exercises.find(e => e.id === i.dataset.ex); return { exerciseId: ex.id, value: parseVal(ex.kind, i.value) }; }).filter(e => e.value != null);
        const prevBests = Object.fromEntries(entries.map(e => [e.exerciseId, best(e.exerciseId)]));
        commit(() => { S.workouts.push({ id: uid(), date: $('[data-x=date]', el).value || todayKey(), programId: progId || null, entries }); S.workouts.sort((a, b) => a.date < b.date ? -1 : 1); });
        close();
        const pb = entries.filter(e => prevBests[e.exerciseId] == null || e.value > prevBests[e.exerciseId]).length;
        toast(pb ? `Saved. ${pb} new personal best${pb > 1 ? 's' : ''}!` : 'Workout saved');
      };
    });
};
ACTS.viewWorkout = id => {
  const w = S.workouts.find(x => x.id === id); const p = S.programs.find(x => x.id === w.programId);
  sheet(`
    <h2 style="font-size:20px">${p ? esc(p.name) : 'Free workout'} · ${fmtDay(w.date)}</h2>
    <div class="card list">${w.entries.map(e => { const ex = S.exercises.find(x => x.id === e.exerciseId); return `<div class="list-row"><span>${ex ? esc(ex.name) : 'Deleted exercise'}</span><span style="font-weight:600">${fmtVal(ex?.kind || 'reps', e.value)}</span></div>`; }).join('') || '<p class="empty">No results logged.</p>'}</div>
    <button class="btn block danger" data-x="del">Delete workout</button>`,
    (el, close) => { $('[data-x=del]', el).onclick = () => { if (!confirm('Delete this workout?')) return; commit(() => { S.workouts = S.workouts.filter(x => x.id !== id); }); close(); }; });
};

// ---------- start ----------
load();
render();
// refresh the day (new phrase, new ritual day) when the app comes back to the front
let shownDay = todayKey();
document.addEventListener('visibilitychange', () => { if (!document.hidden && todayKey() !== shownDay) { shownDay = todayKey(); render(); } });
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
