/* Home screen with section tiles. Tap a tile = only that section shows. */
(function () {
  const body = document.body;
  const tabs = document.querySelector('.tabs');
  const appView = document.getElementById('appView');
  const launcher = document.getElementById('launcher');
  const secTitle = document.getElementById('secTitle');
  const secBack = document.getElementById('secBack');
  if (!tabs || !launcher) return;

  const DESC = {
    classes: 'Classes and online links', students: 'Add and edit students', fees: 'Payments and receipts',
    attendance: 'Daily register', results: 'Scores and report cards', timetable: 'Lessons and calendar',
    board: 'Announcements and materials', quizzes: 'CBT tests and scores', recordings: 'Class videos',
    qa: 'Student questions', discuss: 'Class discussion', logins: 'Manage accounts', activity: 'Who did what', settings: 'Academy name, phones, term'
  };
  const HUE = {
    classes: 152, students: 172, fees: 42, attendance: 140, results: 200, timetable: 215,
    board: 28, quizzes: 265, recordings: 345, qa: 190, discuss: 160, logins: 50, activity: 120, settings: 210
  };
  let sig = '';

  const isStaff = () => !tabs.classList.contains('hidden');

  function build() {
    const list = Array.from(tabs.querySelectorAll('.tab')).filter(t => !t.classList.contains('hidden'));
    const s = list.map(t => t.dataset.tab).join(',');
    if (s === sig) return;
    sig = s;
    launcher.textContent = '';
    const h = document.createElement('h3'); h.textContent = 'Sections';
    const grid = document.createElement('div'); grid.className = 'grid';
    list.forEach(t => {
      const name = t.dataset.tab;
      const label = t.querySelector('span').textContent;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'tile'; b.style.setProperty('--h', HUE[name] || 150);
      const ic = document.createElement('span'); ic.className = 'ic'; ic.appendChild(t.querySelector('svg').cloneNode(true));
      const tt = document.createElement('b'); tt.textContent = label;
      const sm = document.createElement('small'); sm.textContent = DESC[name] || '';
      b.append(ic, tt, sm);
      b.addEventListener('click', () => openSection(name, label));
      grid.appendChild(b);
    });
    launcher.append(h, grid);
  }

  function openSection(name, label) {
    const t = tabs.querySelector('[data-tab="' + name + '"]');
    if (!t) return;
    t.click();
    secTitle.textContent = label;
    body.classList.add('in-section');
    history.pushState({ sec: name }, '');
    window.scrollTo(0, 0);
  }

  function closeSection() {
    body.classList.remove('in-section');
    window.scrollTo(0, 0);
  }

  secBack.addEventListener('click', () => {
    if (history.state && history.state.sec) history.back(); else closeSection();
  });
  window.addEventListener('popstate', closeSection);

  function sync() {
    body.classList.toggle('staff-mode', isStaff());
    if (!isStaff()) { body.classList.remove('in-section'); sig = ''; return; }
    build();
  }
  new MutationObserver(sync).observe(tabs, { attributes: true, attributeFilter: ['class'], subtree: true });
  new MutationObserver(() => { if (appView.classList.contains('hidden')) { body.classList.remove('in-section'); sig = ''; } })
    .observe(appView, { attributes: true, attributeFilter: ['class'] });
  sync();
})();
