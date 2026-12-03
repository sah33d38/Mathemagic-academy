/* Navigation + dashboard (Stage 14). Home = welcome card, statistics, sections
   grid, today's lessons, quick actions and recent activity. A left sidebar
   appears on wide screens. Tiles and sidebar items click the hidden .tab
   buttons, so all app.js logic keeps working. renderStats() from app.js is
   replaced here so the dashboard shows real data in a richer layout. */
(function () {
  const body = document.body;
  const tabs = document.querySelector('.tabs');
  const appView = document.getElementById('appView');
  const launcher = document.getElementById('launcher');
  const home = document.getElementById('home');
  const secTitle = document.getElementById('secTitle');
  const secBack = document.getElementById('secBack');
  const topBar = document.querySelector('.top');
  if (!tabs || !launcher) return;

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', '#416b52');

  const DESC = {
    classes: 'Classes and online links', students: 'Add and edit students', fees: 'Payments and receipts',
    attendance: 'Daily register', results: 'Scores and report cards', timetable: 'Lessons and calendar',
    board: 'Announcements and materials', quizzes: 'CBT tests and scores', recordings: 'Class videos',
    qa: 'Student questions', discuss: 'Class discussion', logins: 'Manage accounts', activity: 'Who did what', settings: 'Academy name, phones, term'
  };
  const QUICK = ['students', 'fees', 'attendance', 'results', 'timetable', 'board'];
  const ACT_LABEL = { payments: 'Payment', students: 'Student', results: 'Result', classes: 'Class', lessons: 'Timetable', posts: 'Board', quizzes: 'Quiz', recordings: 'Recording', profiles: 'Login' };
  const ACT_VERB = { insert: 'added', update: 'changed', delete: 'deleted', void: 'voided' };
  const IC = {
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    cap: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
    check: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    wallet: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/><path d="M6 15h4"/>',
    cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
    pulse: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
  };
  const svg = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = IC[n] || ''; return s; };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  let sig = '', current = '', sbName = null, actCache = null, actAt = 0, attCache = null;
  const tileEls = {}, sideEls = {}, badges = {};

  const sidebar = el('aside'); sidebar.id = 'sidebar'; sidebar.setAttribute('aria-label', 'Main menu');
  body.appendChild(sidebar);

  /* page title in the header (shown on wide screens where the sidebar has the logo) */
  const topTitle = el('div', 'top-title', 'Dashboard');
  if (topBar) topBar.insertBefore(topTitle, topBar.querySelector('.who'));

  /* home layout: welcome, stats, then two columns (sections | side cards) */
  const dashBody = el('div', 'dash-body');
  const dashMain = el('div', 'dash-main'), dash = el('div', 'dash-side'); dash.id = 'dash';
  dashMain.appendChild(launcher); dashBody.append(dashMain, dash);
  if (home) home.appendChild(dashBody);

  function paintBadge(name) {
    [tileEls[name], sideEls[name]].forEach(e => {
      if (!e) return;
      let s = e.querySelector('.badge'); const c = badges[name] || 0;
      if (!c) { if (s) s.remove(); return; }
      if (!s) { s = el('span', 'badge'); e.appendChild(s); }
      s.textContent = c > 99 ? '99+' : String(c);
    });
  }
  window.setTileBadge = (name, c) => { badges[name] = c; paintBadge(name); };

  const isStaff = () => !tabs.classList.contains('hidden');
  const isOwnerView = () => { const a = document.getElementById('activityTab'); return a && !a.classList.contains('hidden'); };
  const visibleTabs = () => Array.from(tabs.querySelectorAll('.tab')).filter(t => !t.classList.contains('hidden'));
  const labelOf = t => t.querySelector('span').textContent;
  const iconOf = t => t.querySelector('svg').cloneNode(true);
  const acadName = () => (typeof SET !== 'undefined' && SET.name) || 'MATHEMAGIC ACADEMY';

  function markActive() {
    Object.keys(sideEls).forEach(k => sideEls[k].classList.toggle('on', k === current));
    const h = sidebar.querySelector('[data-home]'); if (h) h.classList.toggle('on', !current);
    topTitle.textContent = current ? (secTitle.textContent || '') : 'Dashboard';
  }

  function build() {
    const list = visibleTabs();
    const s = list.map(t => t.dataset.tab).join(',');
    if (s === sig) return;
    sig = s;
    launcher.textContent = ''; sidebar.textContent = '';
    [tileEls, sideEls].forEach(o => Object.keys(o).forEach(k => delete o[k]));

    const h = el('h3', 'dh', 'Sections');
    const grid = el('div', 'grid');

    const brand = el('div', 'sb-brand');
    const logo = el('img', 'crest sm'); logo.src = 'icon-192.png'; logo.alt = '';
    sbName = el('b', null, acadName());
    brand.append(logo, sbName);
    const homeBtn = el('button', 'sb-item'); homeBtn.type = 'button'; homeBtn.setAttribute('data-home', '1');
    homeBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>';
    homeBtn.appendChild(el('span', null, 'Home'));
    homeBtn.addEventListener('click', goHome);
    sidebar.append(brand, homeBtn, el('div', 'sb-label', 'Menu'));

    list.forEach(t => {
      const name = t.dataset.tab, label = labelOf(t);
      const b = el('button', 'tile'); b.type = 'button';
      const ic = el('span', 'ic'); ic.appendChild(iconOf(t));
      b.append(ic, el('b', null, label), el('small', null, DESC[name] || ''));
      b.addEventListener('click', () => openSection(name, label));
      tileEls[name] = b; grid.appendChild(b);

      const si = el('button', 'sb-item'); si.type = 'button';
      si.append(iconOf(t), el('span', null, label));
      si.addEventListener('click', () => openSection(name, label));
      sideEls[name] = si; sidebar.appendChild(si);
      paintBadge(name);
    });
    launcher.append(h, grid);
    markActive();
    renderDash();
  }

  function openSection(name, label) {
    const t = tabs.querySelector('[data-tab="' + name + '"]');
    if (!t) return;
    t.click();
    secTitle.textContent = label;
    current = name;
    const had = body.classList.contains('in-section');
    body.classList.add('in-section');
    if (had) history.replaceState({ sec: name }, ''); else history.pushState({ sec: name }, '');
    markActive();
    window.scrollTo(0, 0);
  }
  function closeSection() {
    body.classList.remove('in-section');
    current = '';
    markActive();
    renderDash(true);
    window.scrollTo(0, 0);
  }
  function goHome() { if (history.state && history.state.sec) history.back(); else closeSection(); }
  secBack.addEventListener('click', goHome);
  window.addEventListener('popstate', closeSection);

  /* ---------- dashboard side cards ---------- */
  function card(title, iconName) {
    const c = el('section', 'dcard'); const h = el('h3', 'dcard-h');
    h.append(svg(iconName), el('span', null, title)); c.appendChild(h); return c;
  }
  function emptyState(iconName, title, text) {
    const e = el('div', 'empty-state'); const i = el('div', 'es-ic'); i.appendChild(svg(iconName));
    e.append(i, el('b', null, title), el('p', null, text)); return e;
  }

  function renderDash(refreshAct) {
    if (!isStaff()) { dash.textContent = ''; return; }
    const have = visibleTabs().reduce((o, t) => (o[t.dataset.tab] = labelOf(t), o), {});
    dash.textContent = '';

    /* today's lessons (real timetable data) */
    const lc = card("Today's lessons", 'cal');
    const wd = new Date().getDay() || 7;
    const todays = (typeof lessons !== 'undefined' ? lessons : []).filter(l => Number(l.weekday) === wd)
      .sort((a, b) => String(a.start_time).localeCompare(String(b.start_time))).slice(0, 5);
    if (todays.length) {
      const feed = el('div', 'feed');
      todays.forEach(l => {
        const c = (typeof classes !== 'undefined' ? classes : []).find(x => x.id === l.class_id) || {};
        const row = el('div', 'row'); const d = el('div', 'dot time', String(l.start_time).slice(0, 5));
        const tx = el('div', 'txt'); tx.append(el('b', null, c.name || 'Class'));
        if (l.title) tx.appendChild(el('small', null, l.title));
        row.append(d, tx); feed.appendChild(row);
      });
      lc.appendChild(feed);
    } else lc.appendChild(emptyState('cal', 'No lessons today', 'Lessons you add to the timetable will show here on their day.'));
    dash.appendChild(lc);

    /* quick actions */
    const qc = card('Quick actions', 'plus'); const row = el('div', 'qa-row');
    QUICK.filter(n => have[n]).forEach(n => {
      const b = el('button', 'qa'); b.type = 'button';
      b.append(iconOf(tabs.querySelector('[data-tab="' + n + '"]')), el('span', null, have[n]));
      b.addEventListener('click', () => openSection(n, have[n]));
      row.appendChild(b);
    });
    qc.appendChild(row); dash.appendChild(qc);

    /* recent activity feed (owner) */
    if (isOwnerView()) {
      const ac = card('Recent activity', 'pulse'); const box = el('div'); ac.appendChild(box); dash.appendChild(ac);
      paintActivity(box);
      if (refreshAct || !actCache || Date.now() - actAt > 30000) loadActivity(box);
    }
  }

  function paintActivity(box) {
    box.textContent = '';
    if (!actCache) { box.appendChild(el('p', 'empty', 'Loading...')); return; }
    if (!actCache.length) { box.appendChild(emptyState('pulse', 'No activity yet', 'Changes made by you and your team will appear here.')); return; }
    const feed = el('div', 'feed');
    actCache.forEach(r => {
      const row = el('div', 'row'); const d = el('div', 'dot');
      d.appendChild(svg(r.action === 'insert' ? 'plus' : r.action === 'delete' ? 'trash' : r.action === 'void' ? 'x' : 'edit'));
      if (r.action === 'delete' || r.action === 'void') d.classList.add('off');
      const tx = el('div', 'txt');
      const line = el('b', null, (r.actor_name || 'Someone') + ' ' + (ACT_VERB[r.action] || r.action) + ' ' + (ACT_LABEL[r.table_name] || r.table_name).toLowerCase());
      tx.appendChild(line);
      if (r.summary) tx.appendChild(el('small', null, r.summary));
      tx.appendChild(el('small', 'when', new Date(r.at).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })));
      row.append(d, tx); feed.appendChild(row);
    });
    box.appendChild(feed);
  }
  async function loadActivity(box) {
    try {
      if (typeof db === 'undefined') return;
      actAt = Date.now();
      const { data, error } = await db.from('activity_log').select('actor_name,action,table_name,summary,at').order('id', { ascending: false }).limit(6);
      if (error || !data) return;
      actCache = data; paintActivity(box);
    } catch (e) { /* dashboard still works without activity */ }
  }

  /* ---------- welcome card + statistics (replaces app.js renderStats) ---------- */
  function statCard(iconName, title, value, sub) {
    const c = el('div', 'stat');
    const top = el('div', 'stat-top'); const i = el('span', 'stat-ic'); i.appendChild(svg(iconName));
    top.append(i, el('small', null, title));
    const v = el('b', null, value), s = el('span', 'stat-sub', sub);
    c.append(top, v, s); c.valueEl = v; c.subEl = s; return c;
  }
  const dayStr = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };

  async function fillAttendance(c) {
    const tracked = classes.filter(x => x.track_attendance).length;
    if (!tracked) { attCache = { v: '\u2014', s: 'Attendance is switched off' }; c.valueEl.textContent = attCache.v; c.subEl.textContent = attCache.s; return; }
    try {
      const day = dayStr();
      const { data, error } = await db.from('attendance').select('present').eq('day', day);
      if (error) return;
      const marked = data.length, present = data.filter(r => r.present).length;
      attCache = marked ? { v: present + ' / ' + marked, s: 'students present today' } : { v: '\u2014', s: 'Not marked yet today' };
      c.valueEl.textContent = attCache.v; c.subEl.textContent = attCache.s;
    } catch (e) { /* keep placeholder */ }
  }

  window.renderStats = function () {
    if (!me || !home) return;
    const first = String(me.full_name || '').trim().split(/\s+/)[0];
    document.getElementById('helloText').textContent = 'Welcome back' + (first ? ', ' + first : '') + '!';
    document.getElementById('helloDate').textContent = "Here's what is happening at " + acadName() + ' today.';
    let hm = document.getElementById('helloMeta');
    if (!hm) { hm = el('div', 'hello-meta'); hm.id = 'helloMeta'; home.querySelector('.hello').appendChild(hm); }
    hm.textContent = '';
    hm.appendChild(el('span', 'chip', acadName()));
    if (SET.term) hm.appendChild(el('span', 'chip gold', 'Term: ' + SET.term));
    hm.appendChild(el('span', 'chip', new Date().toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })));
    if (sbName) sbName.textContent = acadName();

    const wd = new Date().getDay() || 7;
    const todayN = lessons.filter(l => Number(l.weekday) === wd).length;
    const active = students.filter(s => s.status === 'active').length;
    const cards = [
      statCard('users', 'Active students', String(active), students.length + ' on record'),
      statCard('cap', 'Classes', String(classes.length), todayN + (todayN === 1 ? ' lesson' : ' lessons') + ' today')
    ];
    const att = statCard('check', 'Attendance today', attCache ? attCache.v : '\u2014', attCache ? attCache.s : 'Checking...');
    cards.push(att);
    if (me.role === 'owner') {
      const valid = payments.filter(p => p.status === 'valid');
      cards.push(statCard('wallet', 'Fees received', money(valid.reduce((t, p) => t + Number(p.amount), 0)), 'From ' + valid.length + ' recent payments'));
    }
    const st = document.getElementById('stats');
    st.textContent = ''; st.setAttribute('data-n', String(cards.length));
    cards.forEach(c => st.appendChild(c));
    fillAttendance(att);
    renderDash(false);
  };

  function sync() {
    body.classList.toggle('staff-mode', isStaff());
    if (!isStaff()) { body.classList.remove('in-section'); sig = ''; current = ''; return; }
    build();
  }
  new MutationObserver(sync).observe(tabs, { attributes: true, attributeFilter: ['class'], subtree: true });
  new MutationObserver(() => { if (appView.classList.contains('hidden')) { body.classList.remove('in-section'); sig = ''; current = ''; actCache = null; attCache = null; } })
    .observe(appView, { attributes: true, attributeFilter: ['class'] });
  sync();
})();
