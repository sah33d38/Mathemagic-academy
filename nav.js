/* Navigation + dashboard (Stage 14; Stage 15 adds charts, toast messages, empty-state buttons and the student page jump bar). Home = welcome card, statistics, sections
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
  Object.assign(IC, {
    chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>'
  });
  const svg = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = IC[n] || ''; return s; };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  let sig = '', current = '', sbName = null, actCache = null, actAt = 0, attCache = null;
  let chartCache = null, chartAt = 0, chartBusy = false, chartSig = '';
  const tileEls = {}, sideEls = {}, badges = {};

  const sidebar = el('aside'); sidebar.id = 'sidebar'; sidebar.setAttribute('aria-label', 'Main menu');
  body.appendChild(sidebar);

  /* page title in the header (shown on wide screens where the sidebar has the logo) */
  const topTitle = el('div', 'top-title', 'Dashboard');
  if (topBar) topBar.insertBefore(topTitle, topBar.querySelector('.who'));

  /* home layout: welcome, stats, then two columns (sections | side cards) */
  const dashBody = el('div', 'dash-body');
  const dashMain = el('div', 'dash-main'), dash = el('div', 'dash-side'); dash.id = 'dash';
  const chartHost = el('div', 'dash-charts'); chartHost.id = 'dashCharts';
  dashMain.append(launcher, chartHost); dashBody.append(dashMain, dash);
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
    renderCharts();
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
    renderCharts();
  };

  /* ---------- Stage 15: dashboard charts (real data only) ---------- */
  const dayKey = d => { const p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const shortMoney = n => '\u20A6' + (n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(Math.round(n)));

  function colChart(items, aria) {
    const wrap = el('div', 'cc'); wrap.setAttribute('role', 'img'); wrap.setAttribute('aria-label', aria);
    items.forEach(it => {
      const col = el('div', 'cc-col' + (it.today ? ' today' : '') + (it.none ? ' none' : '')); if (it.tip) col.title = it.tip;
      const track = el('div', 'cc-track'), bar = el('i', 'cc-bar'); bar.style.height = Math.max(it.h, 4) + '%'; track.appendChild(bar);
      col.append(el('small', 'cc-v', it.text), track, el('small', 'cc-l', it.label)); wrap.appendChild(col);
    });
    return wrap;
  }
  function rowChart(items, aria) {
    const wrap = el('div', 'rc'); wrap.setAttribute('role', 'img'); wrap.setAttribute('aria-label', aria);
    const max = Math.max.apply(null, items.map(i => i.v).concat([1]));
    items.forEach(it => {
      const row = el('div', 'rc-row'), t = el('div', 'rc-t'), b = el('i', 'rc-b'); b.style.width = Math.max(Math.round(it.v / max * 100), 3) + '%'; t.appendChild(b);
      const n = el('span', 'rc-n', it.name); n.title = it.name;
      row.append(n, t, el('b', 'rc-c', String(it.v))); wrap.appendChild(row);
    });
    return wrap;
  }
  function chartCard(title, iconName, sub) {
    const c = card(title, iconName); c.classList.add('ccard');
    if (sub) c.appendChild(el('p', 'cc-sub', sub));
    return c;
  }
  const skel = () => { const s = el('div', 'skel'); s.style.height = '120px'; return s; };

  function paintCharts() {
    if (!isStaff() || !me) { chartHost.textContent = ''; chartSig = ''; return; }
    const owner = me.role === 'owner';
    const perClass = (typeof classes !== 'undefined' ? classes : []).map(c => ({ name: c.name, v: (typeof students !== 'undefined' ? students : []).filter(s => s.class_id === c.id && s.status === 'active').length }))
      .sort((a, b) => b.v - a.v).slice(0, 6);
    const sg = JSON.stringify([chartCache ? chartAt : 0, perClass, owner]);
    if (sg === chartSig) return;
    chartSig = sg;
    chartHost.textContent = '';
    chartHost.appendChild(el('h3', 'dh', 'Overview'));
    const grid = el('div', 'charts');

    /* attendance, last 7 days */
    const ac = chartCard('Attendance, last 7 days', 'check', 'Share of marked students who were present');
    if (!chartCache) ac.appendChild(skel());
    else if (!chartCache.tracked) ac.appendChild(emptyState('check', 'Attendance is switched off', 'Turn it on for a class in Classes to see the weekly trend.'));
    else if (!chartCache.att.some(d => d.marked)) ac.appendChild(emptyState('check', 'Nothing marked this week', 'Mark the register in Attendance and the bars will appear here.'));
    else {
      const todayK = dayKey(new Date());
      ac.appendChild(colChart(chartCache.att.map(d => {
        const pct = d.marked ? Math.round(d.present / d.marked * 100) : null;
        return { label: d.d.toLocaleDateString('en-NG', { weekday: 'short' }), text: pct === null ? '\u2013' : pct + '%', h: pct === null ? 4 : pct, none: pct === null, today: dayKey(d.d) === todayK,
          tip: d.d.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'short' }) + (d.marked ? ': ' + d.present + ' of ' + d.marked + ' present' : ': not marked') };
      }), 'Attendance for the last 7 days'));
    }
    grid.appendChild(ac);

    /* fees by month (owner only) */
    if (owner) {
      const total = chartCache && chartCache.fees ? chartCache.fees.reduce((t, m) => t + m.sum, 0) : 0;
      const fc = chartCard('Fees received, last 6 months', 'wallet', total ? '\u20A6' + Math.round(total).toLocaleString('en-NG') + ' in total' : '');
      if (!chartCache) fc.appendChild(skel());
      else if (!chartCache.fees || !total) fc.appendChild(emptyState('wallet', 'No payments yet', 'Recorded payments will build this chart month by month.'));
      else {
        const max = Math.max.apply(null, chartCache.fees.map(m => m.sum));
        const nowK = new Date().getFullYear() * 12 + new Date().getMonth();
        fc.appendChild(colChart(chartCache.fees.map(m => ({ label: m.label, text: m.sum ? shortMoney(m.sum) : '\u2013', h: max ? m.sum / max * 100 : 0, none: !m.sum, today: m.key === nowK, tip: m.label + ': \u20A6' + Math.round(m.sum).toLocaleString('en-NG') })), 'Fees received per month'));
      }
      grid.appendChild(fc);
    }

    /* students per class */
    const cc = chartCard('Students per class', 'users', 'Active students in each class');
    if (!perClass.length) cc.appendChild(emptyState('cap', 'No classes yet', 'Add a class and its student count will show here.'));
    else if (!perClass.some(c => c.v)) cc.appendChild(emptyState('users', 'No students in classes yet', 'Add students to a class to fill this chart.'));
    else cc.appendChild(rowChart(perClass, 'Active students per class'));
    grid.appendChild(cc);

    chartHost.appendChild(grid);
  }

  async function loadCharts() {
    if (chartBusy || !isStaff() || !me || typeof db === 'undefined') return;
    const tracked = classes.filter(x => x.track_attendance).length, payN = typeof payments !== 'undefined' ? payments.length : 0;
    if (chartCache && Date.now() - chartAt < 60000 && chartCache.tracked === tracked && chartCache.payN === payN) return;
    chartBusy = true;
    try {
      const days = []; for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(d); }
      let att = [];
      if (tracked) {
        const res = await Promise.all(days.map(d => db.from('attendance').select('present').eq('day', dayKey(d))));
        att = days.map((d, i) => { const r = res[i]; return (r.error || !r.data) ? { d, marked: 0, present: 0 } : { d, marked: r.data.length, present: r.data.filter(x => x.present).length }; });
      }
      let fees = null;
      if (me.role === 'owner') {
        const start = new Date(); start.setDate(1); start.setMonth(start.getMonth() - 5); start.setHours(0, 0, 0, 0);
        const { data, error } = await db.from('payments').select('amount,paid_at').eq('status', 'valid').gte('paid_at', start.toISOString()).limit(1000);
        if (!error && data) {
          const months = []; for (let i = 0; i < 6; i++) { const m = new Date(start.getFullYear(), start.getMonth() + i, 1); months.push({ key: m.getFullYear() * 12 + m.getMonth(), label: m.toLocaleDateString('en-NG', { month: 'short' }), sum: 0 }); }
          data.forEach(p => { const d = new Date(p.paid_at), k = d.getFullYear() * 12 + d.getMonth(), m = months.find(x => x.key === k); if (m) m.sum += Number(p.amount); });
          fees = months;
        }
      }
      chartCache = { att, fees, tracked, payN }; chartAt = Date.now();
    } catch (e) { /* the dashboard still works without charts */ }
    chartBusy = false;
    paintCharts();
  }
  function renderCharts() { paintCharts(); loadCharts(); }

  /* ---------- Stage 15: toast messages (also shown when the page is scrolled down) ---------- */
  const toast = el('div', 'toast'); toast.setAttribute('role', 'status'); toast.setAttribute('aria-live', 'polite'); body.appendChild(toast);
  let toastTimer = 0;
  function showToast(text, ok) {
    clearTimeout(toastTimer);
    if (!text) { toast.classList.remove('show'); return; }
    toast.textContent = '';
    toast.append(svg(ok ? 'check' : 'info'), el('span', null, text));
    toast.className = 'toast show ' + (ok ? 'ok' : 'err');
    toastTimer = setTimeout(() => toast.classList.remove('show'), ok ? 3200 : 6500);
  }
  toast.addEventListener('click', () => toast.classList.remove('show'));
  if (typeof window.say === 'function') {
    const baseSay = window.say;
    window.say = function (text, ok) { baseSay(text, ok); showToast(text, ok); };
    body.classList.add('has-toast');
  }

  /* ---------- Stage 15: empty-state buttons + jump bar on the student/parent page ---------- */
  document.addEventListener('click', e => {
    const f = e.target.closest('[data-focus]');
    if (f) {
      const t = document.getElementById(f.dataset.focus);
      if (t) { t.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => { try { t.focus({ preventScroll: true }); } catch (x) { /* ignore */ } }, 350); }
      return;
    }
    const j = e.target.closest('[data-jump]');
    if (j) { const t = document.getElementById(j.dataset.jump); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });

  /* header height, so the sticky jump bar sits just under the header */
  function setTopH() { document.documentElement.style.setProperty('--topH', (topBar ? topBar.offsetHeight : 64) + 'px'); }
  window.addEventListener('resize', setTopH); window.addEventListener('load', setTopH); setTimeout(setTopH, 300);

  function sync() {
    body.classList.toggle('staff-mode', isStaff());
    if (!isStaff()) { body.classList.remove('in-section'); sig = ''; current = ''; return; }
    build();
  }
  new MutationObserver(sync).observe(tabs, { attributes: true, attributeFilter: ['class'], subtree: true });
  new MutationObserver(() => { if (appView.classList.contains('hidden')) { body.classList.remove('in-section'); sig = ''; current = ''; actCache = null; attCache = null; chartCache = null; chartSig = ''; chartHost.textContent = ''; } setTopH(); })
    .observe(appView, { attributes: true, attributeFilter: ['class'] });
  sync();
})();
