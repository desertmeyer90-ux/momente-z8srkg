(() => {
  'use strict';

  const STORAGE_KEY = 'momente-v1';
  const OLD_STORAGE_KEY = 'mein-tag-v1';
  const THEME_KEY = 'momente-theme';

  const GROUPS = [
    { id: 'gut',    label: 'Gute Momente' },
    { id: 'schwer', label: 'Belastende Momente' },
    { id: 'schlaf', label: 'Schlaf & Energie' },
  ];

  const DEFAULT_NAMES = {
    gut:    ['Spaß', 'Lachen', 'Wohnung sauber', 'Alles geschafft', 'Musik', 'Entspannung'],
    schwer: ['Gedankenkarussell', 'Stress', 'Traurigkeit', 'Wut', 'Zweifel', 'Angst'],
    schlaf: ['Schlafstörung', 'Wenig Schlaf', 'Erschöpft'],
  };

  const TRASH_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>';

  // Momos aufbauende Sprüche (einer pro Tag, Antippen zeigt den nächsten)
  const QUOTES = [
    'Schön, dass du da bist.',
    'Du machst das besser, als du denkst.',
    'Kleine Schritte zählen auch. Vor allem die.',
    'Heute muss nicht perfekt sein. Du auch nicht.',
    'Du darfst stolz auf dich sein, auch für die kleinen Dinge.',
    'Atme einmal tief durch. Genau so.',
    'Es ist okay, wie du dich gerade fühlst.',
    'Ein schwerer Tag macht dich nicht schwach.',
    'Du bist wichtiger, als du glaubst.',
    'Schau mal, wie weit du schon gekommen bist.',
    'Auch Pausen sind Fortschritt.',
    'Dein Tempo ist das richtige Tempo.',
    'Du musst nicht stark sein. Du darfst einfach sein.',
    'Morgen ist ein neuer Versuch. Heute reicht dein Bestes.',
    'Jemand denkt gerade an dich. Wirklich.',
    'Deine Gefühle dürfen da sein. Alle.',
    'Du hast heute schon mehr geschafft, als du merkst.',
    'Sei so lieb zu dir wie zu deiner besten Freundin.',
    'Auch ein kleiner Moment kann ein guter Moment sein.',
    'Es zählt nicht, wie oft du stolperst, sondern dass du weitergehst.',
    'Du bist genug. Genau so, wie du bist.',
    'Manche Tage tragen dich, an manchen trägst du dich selbst. Beides ist okay.',
    'Was du heute fühlst, muss morgen nicht mehr so schwer sein.',
    'Du darfst um Hilfe bitten. Das ist Stärke.',
    'Vergiss nicht zu trinken und einmal ans Fenster zu gehen.',
    'Die Welt ist besser mit dir drin.',
    'Ein Schritt nach dem anderen. Mehr braucht es nicht.',
    'Heute ist ein guter Tag, um freundlich zu dir zu sein.',
    'Du hast bisher jeden schweren Tag überstanden. Alle.',
    'Auch wenn es gerade schwer ist: Es bleibt nicht so.',
    'Niemand macht es genau wie du. Und das ist gut so.',
    'Gönn dir heute etwas Kleines, das dir guttut.',
    'Deine Geschichte ist noch lange nicht zu Ende erzählt.',
    'Ruh dich aus, wenn du müde bist. Aber gib nicht auf.',
    'Es ist mutig, sich um sich selbst zu kümmern.',
    'Ich freu mich, dass du wieder reinschaust.',
  ];

  // ---------- Zustand ----------

  function defaultState() {
    const categories = [];
    let n = 1;
    for (const g of GROUPS) {
      for (const name of DEFAULT_NAMES[g.id]) {
        categories.push({ id: 'c' + (n++), name, group: g.id });
      }
    }
    return { categories, entries: {}, nextId: n, pin: '' };
  }

  function loadState() {
    try {
      // alte Daten unter dem früheren App-Namen übernehmen
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(OLD_STORAGE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && Array.isArray(s.categories) && s.entries) {
          if (typeof s.pin !== 'string') s.pin = '';
          return s;
        }
      }
    } catch (e) { /* defekte Daten: mit Standard starten */ }
    return defaultState();
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  // ---------- Datum ----------

  function pad(n) { return String(n).padStart(2, '0'); }
  function fmtDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function todayStr() { return fmtDate(new Date()); }
  function parseDate(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  function addDays(s, n) { const d = parseDate(s); d.setDate(d.getDate() + n); return fmtDate(d); }

  function entryFor(dateStr) {
    return state.entries[dateStr] || { checked: [], notes: [] };
  }
  function ensureEntry(dateStr) {
    if (!state.entries[dateStr]) state.entries[dateStr] = { checked: [], notes: [] };
    return state.entries[dateStr];
  }

  let state = loadState();
  let currentDate = todayStr();
  let monthCursor = { y: new Date().getFullYear(), m: new Date().getMonth() };

  const $ = (sel) => document.querySelector(sel);
  function el(tag, cls) { const e = document.createElement(tag); if (cls) e.className = cls; return e; }

  // kurzes Vibrieren als Rückmeldung (nur auf Handys, die das können)
  function buzz(ms) { if (navigator.vibrate) navigator.vibrate(ms); }

  // ---------- Momo: der kleine Begleiter ----------

  let quoteOffset = 0;

  function dailyQuoteIndex() {
    const t = new Date();
    return (t.getFullYear() * 372 + (t.getMonth() + 1) * 31 + t.getDate()) % QUOTES.length;
  }

  function showQuote(animate) {
    const p = $('#buddyText');
    p.textContent = QUOTES[(dailyQuoteIndex() + quoteOffset) % QUOTES.length];
    if (animate) {
      p.classList.remove('swap');
      void p.offsetWidth; // Animation neu starten
      p.classList.add('swap');
    }
  }

  function buddyTap() {
    quoteOffset++;
    showQuote(true);
    buzz(15);
    const buddy = $('#buddy');
    buddy.classList.remove('tapped');
    void buddy.offsetWidth;
    buddy.classList.add('tapped');
  }

  // ---------- Theme (Hell/Dunkel) ----------

  function currentTheme() {
    return localStorage.getItem(THEME_KEY) ||
      (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }

  function applyTheme(theme, animate) {
    const root = document.documentElement;
    if (animate) {
      root.classList.add('theming');
      setTimeout(() => root.classList.remove('theming'), 420);
    }
    root.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#161311' : '#f6f3ef';
  }

  // ---------- Rückgängig-Leiste (Snackbar) ----------

  let undoBuffer = null;
  let snackTimer = null;

  function showSnack(text) {
    $('#snackText').textContent = text;
    $('#snackbar').classList.add('show');
    clearTimeout(snackTimer);
    snackTimer = setTimeout(hideSnack, 5000);
  }

  function hideSnack() {
    $('#snackbar').classList.remove('show');
    undoBuffer = null;
  }

  function deleteNoteWithUndo(dateStr, noteId) {
    const entry = state.entries[dateStr];
    if (!entry) return;
    const idx = entry.notes.findIndex(n => n.id === noteId);
    if (idx < 0) return;
    const note = entry.notes.splice(idx, 1)[0];
    saveState();
    buzz(15);
    undoBuffer = { dateStr, note, idx };
    showSnack('Notiz gelöscht');
    renderTodayNotes();
    renderAllNotes();
  }

  function undoDelete() {
    if (!undoBuffer) return;
    const { dateStr, note, idx } = undoBuffer;
    const entry = ensureEntry(dateStr);
    entry.notes.splice(Math.min(idx, entry.notes.length), 0, note);
    saveState();
    hideSnack();
    renderTodayNotes();
    renderAllNotes();
  }

  // ---------- Wisch-Geste zum Löschen ----------

  function attachSwipe(itemEl, delBg, onDelete) {
    let startX = 0, startY = 0, dx = 0, dragging = false, pid = null, justDragged = false;

    // Bugfix: nach einem Wisch darf kein versehentlicher Klick (z. B. aufs ×) durchrutschen
    itemEl.addEventListener('click', (e) => {
      if (justDragged) {
        e.preventDefault();
        e.stopPropagation();
        justDragged = false;
      }
    }, true);

    itemEl.addEventListener('pointerdown', (e) => {
      if (e.button || pid !== null) return; // zweiter Finger stört nicht
      startX = e.clientX;
      startY = e.clientY;
      dx = 0;
      dragging = false;
      pid = e.pointerId;
    });

    itemEl.addEventListener('pointermove', (e) => {
      if (pid === null || e.pointerId !== pid) return;
      const mx = e.clientX - startX;
      const my = e.clientY - startY;
      if (!dragging) {
        if (Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my) + 4) {
          dragging = true;
          try { itemEl.setPointerCapture(pid); } catch (err) { /* Finger schon weg */ }
          itemEl.classList.add('dragging');
        } else {
          return;
        }
      }
      dx = Math.min(0, mx); // nur nach links wischen
      itemEl.style.transform = 'translateX(' + dx + 'px)';
      delBg.style.opacity = Math.min(1, -dx / 70);
    });

    const end = (e) => {
      if (pid === null || e.pointerId !== pid) return;
      pid = null;
      itemEl.classList.remove('dragging');
      if (dragging && -dx > 90) {
        itemEl.style.transform = 'translateX(-120%)';
        setTimeout(onDelete, 180);
      } else {
        itemEl.style.transform = '';
        delBg.style.opacity = 0;
      }
      if (dragging) {
        justDragged = true;
        setTimeout(() => { justDragged = false; }, 400);
      }
      dragging = false;
    };
    itemEl.addEventListener('pointerup', end);
    itemEl.addEventListener('pointercancel', end);
  }

  // ---------- Ansicht: Heute ----------

  function renderToday() {
    const d = parseDate(currentDate);
    $('#dateWeekday').textContent = d.toLocaleDateString('de-DE', { weekday: 'long' });
    $('#dateFull').textContent = d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

    const isToday = currentDate === todayStr();
    $('#nextDay').disabled = isToday;
    $('#notTodayHint').hidden = isToday;

    const wrap = $('#groupsWrap');
    wrap.innerHTML = '';
    const entry = entryFor(currentDate);

    for (const g of GROUPS) {
      const cats = state.categories.filter(c => c.group === g.id);
      if (!cats.length) continue;
      const card = el('div', 'card group-card');
      const h = el('h2', 'group-title');
      h.append(el('span', 'dot g-' + g.id), g.label);
      card.append(h);
      const chips = el('div', 'chips');
      for (const c of cats) {
        const b = el('button', 'chip g-' + g.id);
        b.type = 'button';
        b.textContent = c.name;
        if (entry.checked.includes(c.id)) b.classList.add('on');
        b.addEventListener('click', () => toggleCheck(c.id, b));
        chips.append(b);
      }
      card.append(chips);
      wrap.append(card);
    }

    renderTodayNotes();
  }

  function toggleCheck(catId, btn) {
    const entry = ensureEntry(currentDate);
    const i = entry.checked.indexOf(catId);
    if (i >= 0) entry.checked.splice(i, 1);
    else entry.checked.push(catId);
    saveState();
    buzz(10);
    const nowOn = i < 0;
    btn.classList.toggle('on', nowOn);
    if (nowOn) {
      btn.classList.add('pop');
      setTimeout(() => btn.classList.remove('pop'), 320);
    }
  }

  function renderTodayNotes() {
    const list = $('#todayNotes');
    list.innerHTML = '';
    const notes = entryFor(currentDate).notes;
    $('#swipeHint').hidden = notes.length === 0;
    for (const note of notes.slice().reverse()) {
      list.append(noteItem(currentDate, note));
    }
  }

  function noteItem(dateStr, note) {
    const swipe = el('div', 'note-swipe');
    const delBg = el('div', 'note-del-bg');
    delBg.innerHTML = TRASH_SVG;

    const item = el('div', 'note-item');
    const head = el('div', 'note-head');
    const time = el('span', 'note-time');
    time.textContent = note.time + ' Uhr';
    const del = el('button', 'note-del');
    del.type = 'button';
    del.textContent = '×';
    del.setAttribute('aria-label', 'Notiz löschen');
    del.addEventListener('click', () => deleteNoteWithUndo(dateStr, note.id));
    head.append(time, del);
    const body = el('div', 'note-text');
    body.textContent = note.text;
    item.append(head, body);

    attachSwipe(item, delBg, () => deleteNoteWithUndo(dateStr, note.id));

    swipe.append(delBg, item);
    return swipe;
  }

  function saveNote() {
    const input = $('#noteInput');
    const text = input.value.trim();
    if (!text) return;
    const now = new Date();
    ensureEntry(currentDate).notes.push({
      id: 'n' + Date.now(),
      time: pad(now.getHours()) + ':' + pad(now.getMinutes()),
      text,
    });
    saveState();
    buzz(10);
    input.value = '';
    renderTodayNotes();
  }

  // ---------- Ansicht: Monat ----------

  function renderMonth() {
    const { y, m } = monthCursor;
    $('#monthLabel').textContent = new Date(y, m, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });

    const now = new Date();
    $('#nextMonth').disabled = y > now.getFullYear() || (y === now.getFullYear() && m >= now.getMonth());

    const days = new Date(y, m + 1, 0).getDate();
    const today = todayStr();
    const dateOf = (d) => y + '-' + pad(m + 1) + '-' + pad(d);

    const table = el('table', 'month-table');

    const thead = el('thead');
    const hr = el('tr');
    hr.append(el('th', 'sticky-col'));
    for (let d = 1; d <= days; d++) {
      const th = el('th', 'day-head');
      const ds = dateOf(d);
      if (ds === today) th.classList.add('today');
      const btn = el('button', 'day-btn');
      btn.type = 'button';
      btn.textContent = d;
      btn.addEventListener('click', () => { currentDate = ds; switchView('heute'); });
      th.append(btn);
      hr.append(th);
    }
    thead.append(hr);
    table.append(thead);

    const tbody = el('tbody');
    for (const g of GROUPS) {
      const cats = state.categories.filter(c => c.group === g.id);
      if (!cats.length) continue;

      const sep = el('tr', 'sep-row');
      const sepTd = el('td');
      sepTd.colSpan = days + 1;
      const label = el('span', 'sep-label');
      label.append(el('span', 'dot g-' + g.id), g.label);
      sepTd.append(label);
      sep.append(sepTd);
      tbody.append(sep);

      for (const c of cats) {
        const tr = el('tr');
        const name = el('td', 'sticky-col cat-name');
        name.textContent = c.name;
        name.title = c.name;
        tr.append(name);
        for (let d = 1; d <= days; d++) {
          const ds = dateOf(d);
          const td = el('td', 'cell');
          if (ds === today) td.classList.add('today');
          const box = el('div', 'cell-box');
          if (entryFor(ds).checked.includes(c.id)) box.append(el('span', 'cell-dot g-' + g.id));
          td.append(box);
          tr.append(td);
        }
        tbody.append(tr);
      }
    }

    // Zeile: an welchen Tagen gibt es Notizen?
    const sepN = el('tr', 'sep-row');
    const sepNTd = el('td');
    sepNTd.colSpan = days + 1;
    const labelN = el('span', 'sep-label');
    labelN.append(el('span', 'dot g-note'), 'Notizen');
    sepNTd.append(labelN);
    sepN.append(sepNTd);
    tbody.append(sepN);

    const trN = el('tr');
    const nName = el('td', 'sticky-col cat-name');
    nName.textContent = 'Notiz vorhanden';
    trN.append(nName);
    for (let d = 1; d <= days; d++) {
      const ds = dateOf(d);
      const td = el('td', 'cell');
      if (ds === today) td.classList.add('today');
      const box = el('div', 'cell-box');
      if (entryFor(ds).notes.length) box.append(el('span', 'cell-dot g-note'));
      td.append(box);
      trN.append(td);
    }
    tbody.append(trN);

    table.append(tbody);
    const wrap = $('#gridWrap');
    wrap.innerHTML = '';
    wrap.append(table);

    // automatisch zum heutigen Tag scrollen
    const todayHead = wrap.querySelector('th.today');
    if (todayHead) wrap.scrollLeft = Math.max(0, todayHead.offsetLeft - 170);
  }

  // ---------- Ansicht: alle Notizen ----------

  function renderAllNotes() {
    const wrap = $('#allNotes');
    wrap.innerHTML = '';
    const dates = Object.keys(state.entries)
      .filter(ds => (state.entries[ds].notes || []).length)
      .sort()
      .reverse();

    if (!dates.length) {
      const empty = el('div', 'card empty-card');
      empty.textContent = 'Noch keine Notizen. Auf der Heute-Seite kannst du deine erste Notiz schreiben.';
      wrap.append(empty);
      return;
    }

    for (const ds of dates) {
      const card = el('div', 'card notes-day-card');
      const h = el('h2', 'group-title');
      h.textContent = parseDate(ds).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      card.append(h);
      for (const note of state.entries[ds].notes.slice().reverse()) {
        card.append(noteItem(ds, note));
      }
      wrap.append(card);
    }
  }

  // ---------- PIN-Sperre ----------

  function initLock() {
    if (!state.pin) return;
    $('#lockScreen').hidden = false;
    document.body.classList.add('locked');
    setTimeout(() => $('#lockInput').focus(), 150);
  }

  function tryUnlock() {
    const input = $('#lockInput');
    if (input.value === state.pin) {
      $('#lockScreen').hidden = true;
      document.body.classList.remove('locked');
      $('#lockError').hidden = true;
      input.value = '';
      buzz(10);
    } else {
      $('#lockError').hidden = false;
      input.value = '';
      buzz(60);
      const box = $('#lockBox');
      box.classList.remove('shake');
      void box.offsetWidth; // Animation neu starten
      box.classList.add('shake');
    }
  }

  function renderLockSection() {
    const wrap = $('#lockSection');
    wrap.innerHTML = '';
    const sec = el('div', 'settings-section');
    const h = el('h3');
    h.textContent = 'App-Sperre (PIN)';
    sec.append(h);

    const hint = el('p', 'hint');
    hint.textContent = state.pin
      ? 'Die PIN-Sperre ist aktiv. Beim Öffnen der App wird nach der PIN gefragt.'
      : 'Mit einer PIN lässt sich die App nur noch mit Code öffnen. Gut, wenn mal jemand anderes das Handy in der Hand hat.';
    sec.append(hint);

    const row = el('div', 'add-row');
    const input = el('input', 'add-input');
    input.type = 'password';
    input.inputMode = 'numeric';
    input.maxLength = 6;
    input.placeholder = state.pin ? 'Neue PIN (4 bis 6 Ziffern)' : 'PIN (4 bis 6 Ziffern)';
    const btn = el('button', 'secondary-btn');
    btn.type = 'button';
    btn.textContent = state.pin ? 'PIN ändern' : 'PIN aktivieren';
    const setPin = () => {
      const v = input.value.trim();
      if (!/^\d{4,6}$/.test(v)) { alert('Bitte 4 bis 6 Ziffern eingeben.'); return; }
      state.pin = v;
      saveState();
      renderLockSection();
    };
    btn.addEventListener('click', setPin);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') setPin(); });
    row.append(input, btn);
    sec.append(row);

    if (state.pin) {
      const offBtn = el('button', 'secondary-btn');
      offBtn.type = 'button';
      offBtn.style.marginTop = '10px';
      offBtn.textContent = 'Sperre entfernen';
      offBtn.addEventListener('click', () => {
        state.pin = '';
        saveState();
        renderLockSection();
      });
      sec.append(offBtn);
    }

    const warn = el('p', 'hint');
    warn.textContent = 'Wichtig: Merk dir die PIN gut. Ohne PIN kommst du nicht mehr an deine Einträge.';
    sec.append(warn);

    wrap.append(sec);
  }

  // ---------- Einstellungen ----------

  function renderSettings() {
    const wrap = $('#settingsGroups');
    wrap.innerHTML = '';
    for (const g of GROUPS) {
      const sec = el('div', 'settings-section');
      const h = el('h3');
      h.append(el('span', 'dot g-' + g.id), g.label);
      sec.append(h);

      const list = el('div', 'cat-list');
      for (const c of state.categories.filter(c => c.group === g.id)) {
        const row = el('div', 'cat-row');
        const nameSpan = el('span');
        nameSpan.textContent = c.name;
        const del = el('button', 'note-del');
        del.type = 'button';
        del.textContent = '×';
        del.setAttribute('aria-label', c.name + ' entfernen');
        del.addEventListener('click', () => {
          if (!confirm('"' + c.name + '" wirklich entfernen? Alte Haken bleiben gespeichert, werden aber nicht mehr angezeigt.')) return;
          state.categories = state.categories.filter(x => x.id !== c.id);
          saveState();
          renderSettings();
          renderToday();
        });
        row.append(nameSpan, del);
        list.append(row);
      }
      sec.append(list);

      const addRow = el('div', 'add-row');
      const input = el('input', 'add-input');
      input.type = 'text';
      input.placeholder = 'Neuer Punkt ...';
      input.maxLength = 40;
      const btn = el('button', 'secondary-btn');
      btn.type = 'button';
      btn.textContent = 'Hinzufügen';
      const add = () => {
        const name = input.value.trim();
        if (!name) return;
        state.categories.push({ id: 'c' + (state.nextId++), name, group: g.id });
        saveState();
        renderSettings();
        renderToday();
      };
      btn.addEventListener('click', add);
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
      addRow.append(input, btn);
      sec.append(addRow);

      wrap.append(sec);
    }
    renderLockSection();
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'momente-backup-' + todayStr() + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  function importData(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const s = JSON.parse(reader.result);
        if (!s || !Array.isArray(s.categories) || typeof s.entries !== 'object') throw new Error('Format');
        if (!confirm('Backup laden? Die aktuellen Daten auf diesem Gerät werden ersetzt.')) return;
        state = s;
        if (!state.nextId) state.nextId = 1000;
        if (typeof state.pin !== 'string') state.pin = '';
        saveState();
        currentDate = todayStr();
        renderToday();
        renderAllNotes();
        renderSettings();
        alert('Backup wurde geladen.');
      } catch (e) {
        alert('Diese Datei ist leider kein gültiges Backup.');
      }
    };
    reader.readAsText(file);
  }

  // ---------- Ansichten wechseln ----------

  function switchView(name) {
    for (const v of document.querySelectorAll('.view')) v.hidden = (v.id !== 'view-' + name);
    for (const b of document.querySelectorAll('.nav-btn')) b.classList.toggle('active', b.dataset.view === name);
    if (name === 'heute') renderToday();
    if (name === 'monat') {
      const d = parseDate(currentDate);
      monthCursor = { y: d.getFullYear(), m: d.getMonth() };
      renderMonth();
    }
    if (name === 'notizen') renderAllNotes();
    window.scrollTo(0, 0);
  }

  // ---------- Start ----------

  document.querySelectorAll('.nav-btn').forEach(b => {
    b.addEventListener('click', () => switchView(b.dataset.view));
  });
  $('#prevDay').addEventListener('click', () => { currentDate = addDays(currentDate, -1); renderToday(); });
  $('#nextDay').addEventListener('click', () => {
    if (currentDate !== todayStr()) { currentDate = addDays(currentDate, 1); renderToday(); }
  });
  $('#jumpToday').addEventListener('click', () => { currentDate = todayStr(); renderToday(); });
  $('#saveNoteBtn').addEventListener('click', saveNote);
  $('#prevMonth').addEventListener('click', () => {
    monthCursor.m--;
    if (monthCursor.m < 0) { monthCursor.m = 11; monthCursor.y--; }
    renderMonth();
  });
  $('#nextMonth').addEventListener('click', () => {
    monthCursor.m++;
    if (monthCursor.m > 11) { monthCursor.m = 0; monthCursor.y++; }
    renderMonth();
  });
  $('#settingsBtn').addEventListener('click', () => { renderSettings(); $('#settingsModal').hidden = false; });
  $('#closeSettings').addEventListener('click', () => { $('#settingsModal').hidden = true; });
  $('#settingsModal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) $('#settingsModal').hidden = true;
  });
  $('#exportBtn').addEventListener('click', exportData);
  $('#importFile').addEventListener('change', (e) => {
    if (e.target.files[0]) importData(e.target.files[0]);
    e.target.value = '';
  });
  $('#themeBtn').addEventListener('click', () => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, next);
    applyTheme(next, true);
    buzz(10);
  });
  $('#snackUndo').addEventListener('click', undoDelete);
  $('#lockBtn').addEventListener('click', tryUnlock);
  $('#lockInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') tryUnlock(); });
  $('#buddy').addEventListener('click', buddyTap);

  // Bugfix: bleibt die App über Mitternacht offen, auf den neuen Tag umschalten
  let lastToday = todayStr();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    const t = todayStr();
    if (t !== lastToday) {
      if (currentDate === lastToday) currentDate = t;
      lastToday = t;
      quoteOffset = 0;
      showQuote(false);
      const active = document.querySelector('.nav-btn.active');
      switchView(active ? active.dataset.view : 'heute');
    }
  });

  applyTheme(currentTheme(), false);
  showQuote(false);
  renderToday();
  initLock();

  // Offline-Modus: nur auf einer richtigen Webadresse (https), nicht beim lokalen Testen
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
