const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let me = null, classes = [], students = [];
let SET = { name: 'MATHEMAGIC ACADEMY', tagline: 'where all learning becomes magic', slogan: 'Learn Today, Build a Greater Tomorrow', phone: '', address: '', term: '' };
const isOwner = () => me && me.role === 'owner';

/* Stage 15: friendly empty states + small icons (used by lists and the student/parent page) */
const ES_IC = {
  cap: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  wallet: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/><path d="M6 15h4"/>',
  check: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  board: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/>',
  quiz: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  video: '<circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/>',
  chat: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
  talk: '<path d="M17 11V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2v3l3-3"/><path d="M21 12v5a2 2 0 0 1-2 2h-1l-3 3v-3h-3a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2z"/>',
  pulse: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'
};
const icSvg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ES_IC[n] || ''}</svg>`;
function esHtml(ic, title, text, focusId, btn) {
  return `<div class="empty-state"><div class="es-ic">${icSvg(ic)}</div><b>${esc(title)}</b><p>${esc(text)}</p>${focusId ? `<button type="button" class="es-btn" data-focus="${esc(focusId)}">${esc(btn || 'Add one')}</button>` : ''}</div>`;
}

function say(text, ok) { const m = $('appMsg'); m.textContent = text || ''; m.className = 'msg wide' + (ok ? ' ok' : ''); }
function showView(v) { $('loginView').classList.toggle('hidden', v !== 'login'); $('appView').classList.toggle('hidden', v !== 'app'); }

async function loadProfile() {
  const { data: u } = await db.auth.getUser();
  if (!u || !u.user) { showView('login'); return; }
  const { data: p, error } = await db.from('profiles').select('full_name, role, student_id').eq('id', u.user.id).single();
  if (error || !p) {
    await db.auth.signOut(); showView('login');
    $('loginMsg').textContent = 'No profile found for this account. Contact the owner.'; return;
  }
  me = p;
  $('whoLabel').textContent = (p.full_name || 'User') + ' (' + p.role + ')';
  $('classForm').classList.toggle('hidden', !isOwner());
  showView('app');
  const staff = p.role === 'owner' || p.role === 'teacher';
  $('home').classList.toggle('hidden', !staff);
  document.querySelector('.tabs').classList.toggle('hidden', !staff);
  if (!staff) {
    ['classes', 'students', 'fees', 'attendance', 'results', 'timetable', 'logins', 'activity', 'board', 'quizzes', 'recordings', 'qa', 'discuss'].forEach(n => $('tab-' + n).classList.add('hidden'));
    $('tab-mine').classList.remove('hidden'); await loadMine(p); return;
  }
  $('tab-mine').classList.add('hidden');
  $('loginsTab').classList.toggle('hidden', !isOwner());
  $('activityTab').classList.toggle('hidden', !isOwner());
  document.querySelector('[data-tab="classes"]').click();
  $('feesTab').classList.toggle('hidden', !isOwner());
  await loadClasses(); await loadStudents();
  if (isOwner()) { await loadPayments(); await loadBalances(); }
  $('lessonForm').classList.toggle('hidden', !isOwner());
  await loadLessons(); await loadResults(); await loadPosts(); await loadQuizzes(); await loadRecordings(); await loadQA();
}

$('loginBtn').addEventListener('click', async () => {
  const email = $('email').value.trim(), password = $('password').value;
  $('loginMsg').textContent = '';
  if (!email || !password) { $('loginMsg').textContent = 'Enter your email and password.'; return; }
  const b = $('loginBtn'); b.disabled = true; b.textContent = 'Logging in...';
  const { error } = await db.auth.signInWithPassword({ email, password });
  b.disabled = false; b.textContent = 'Log in';
  if (error) { $('loginMsg').textContent = 'Login failed: ' + error.message; return; }
  $('password').value = ''; loadProfile();
});
$('logoutBtn').addEventListener('click', async () => { await db.auth.signOut(); me = null; showView('login'); });

document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x === t));
  ['classes', 'students', 'fees', 'attendance', 'results', 'timetable', 'logins', 'activity', 'board', 'quizzes', 'recordings', 'qa', 'discuss'].forEach(n => $('tab-' + n).classList.toggle('hidden', n !== t.dataset.tab));
  say('');
}));

/* ---------- CLASSES ---------- */
async function loadClasses() {
  const { data, error } = await db.from('classes').select('*').order('name');
  if (error) { say('Could not load classes: ' + error.message); return; }
  classes = data || [];
  $('classList').innerHTML = classes.length ? classes.map(c => {
    const link = /^https?:\/\//i.test(c.meeting_link || '') ? `<small><a href="${esc(c.meeting_link)}" target="_blank" rel="noopener">Join link</a></small>` : '';
    return `<div class="item"><b>${esc(c.name)}</b>${c.category ? `<span class="tag">${esc(c.category)}</span>` : ''}${link}
      ${isOwner() ? `<div class="acts"><button data-trk="${c.id}">Attendance: ${c.track_attendance ? 'on' : 'off'}</button><button class="del" data-delclass="${c.id}">Delete</button></div>` : ''}</div>`;
  }).join('') : esHtml('cap', 'No classes yet', isOwner() ? 'Add your first class to get started.' : 'Classes added by the owner will show here.', isOwner() ? 'clName' : '', 'Add a class');
  const opts = classes.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  $('stClass').innerHTML = '<option value="">No class yet</option>' + opts;
  $('stFilter').innerHTML = '<option value="">All classes</option>' + opts;
  fillClassSelects(); renderStats();
}

$('classForm').addEventListener('submit', async e => {
  e.preventDefault();
  const row = { name: $('clName').value.trim(), category: $('clCat').value || null, meeting_link: $('clLink').value.trim() || null };
  if (!row.name) return;
  const { error } = await db.from('classes').insert(row);
  if (error) { say('Could not save class: ' + error.message); return; }
  e.target.reset(); say('Class saved.', true); loadClasses();
});

$('classList').addEventListener('click', async e => {
  const tk = e.target.dataset.trk;
  if (tk) {
    const c = classes.find(x => x.id === tk);
    const { error } = await db.from('classes').update({ track_attendance: !c.track_attendance }).eq('id', tk);
    if (error) { say('Could not update: ' + error.message); return; }
    loadClasses(); return;
  }
  const id = e.target.dataset.delclass; if (!id) return;
  if (!confirm('Delete this class? Students stay but lose this class.')) return;
  const { error } = await db.from('classes').delete().eq('id', id);
  if (error) { say('Could not delete: ' + error.message); return; }
  say('Class deleted.', true); await loadClasses(); loadStudents();
});

/* ---------- STUDENTS ---------- */
async function loadStudents() {
  const { data, error } = await db.from('students').select('*').order('full_name');
  if (error) { say('Could not load students: ' + error.message); return; }
  students = data || []; renderStudents(); fillFeeStudents(); fillResultStudents(); fillGStudents(); renderStats();
}

function renderStudents() {
  const q = $('stSearch').value.trim().toLowerCase(), f = $('stFilter').value;
  const list = students.filter(s => (!f || s.class_id === f) && (!q || s.full_name.toLowerCase().includes(q)));
  $('studentList').innerHTML = list.length ? list.map(s => {
    const cls = classes.find(c => c.id === s.class_id);
    const parent = [s.parent_name, s.parent_phone].filter(Boolean).map(esc).join(' · ');
    return `<div class="item"><b>${esc(s.full_name)}</b><span class="tag ${s.status === 'active' ? '' : 'off'}">${s.status}</span>
      <small>${cls ? esc(cls.name) : 'No class'}</small>${parent ? `<small>Parent: ${parent}</small>` : ''}
      <div class="acts"><button data-toggle="${s.id}">${s.status === 'active' ? 'Mark inactive' : 'Mark active'}</button>
      ${isOwner() ? `<button class="del" data-delst="${s.id}">Delete</button>` : ''}</div></div>`;
  }).join('') : ((q || f) ? esHtml('users', 'No students match', 'Try a different name or choose another class.') : esHtml('users', 'No students yet', 'Add your first student above, or import many at once.', 'stName', 'Add a student'));
}
$('stSearch').addEventListener('input', renderStudents);
$('stFilter').addEventListener('change', renderStudents);

$('stForm').addEventListener('submit', async e => {
  e.preventDefault();
  const row = { full_name: $('stName').value.trim(), class_id: $('stClass').value || null,
    parent_name: $('stParent').value.trim() || null, parent_phone: $('stPhone').value.trim() || null };
  if (!row.full_name) return;
  const { error } = await db.from('students').insert(row);
  if (error) { say('Could not save student: ' + error.message); return; }
  e.target.reset(); say('Student saved.', true); loadStudents();
});

$('studentList').addEventListener('click', async e => {
  const t = e.target.dataset;
  if (t.toggle) {
    const s = students.find(x => x.id === t.toggle); if (!s) return;
    const { error } = await db.from('students').update({ status: s.status === 'active' ? 'inactive' : 'active' }).eq('id', s.id);
    if (error) { say('Could not update: ' + error.message); return; }
    loadStudents();
  } else if (t.delst) {
    if (!confirm('Delete this student permanently?')) return;
    const { error } = await db.from('students').delete().eq('id', t.delst);
    if (error) { say('Could not delete: ' + error.message); return; }
    say('Student deleted.', true); loadStudents();
  }
});

/* ---------- FEES (owner only) ---------- */
let payments = [];
const money = n => '\u20A6' + Number(n).toLocaleString('en-NG');
const rno = n => 'MA-' + String(n).padStart(4, '0');
const stName = id => (students.find(s => s.id === id) || {}).full_name || 'Unknown';

function fillFeeStudents() {
  $('fStudent').innerHTML = students.filter(s => s.status === 'active')
    .map(s => `<option value="${s.id}">${esc(s.full_name)}</option>`).join('');
}

async function loadPayments() {
  const { data, error } = await db.from('payments').select('*').order('receipt_no', { ascending: false }).limit(100);
  if (error) { say('Could not load payments: ' + error.message); return; }
  payments = data || [];
  const total = payments.filter(p => p.status === 'valid').reduce((t, p) => t + Number(p.amount), 0);
  $('feeTotal').textContent = 'Total received (latest 100 valid payments): ' + money(total);
  $('payList').innerHTML = payments.length ? payments.map(p => `<div class="item">
    <b>${money(p.amount)}</b><span class="tag ${p.status === 'valid' ? '' : 'off'}">${p.status === 'valid' ? rno(p.receipt_no) : 'VOID'}</span>
    <small>${esc(stName(p.student_id))} \u00B7 ${esc(p.method)} \u00B7 ${new Date(p.paid_at).toLocaleDateString('en-NG')}</small>
    ${p.term ? `<small>Term: ${esc(p.term)}</small>` : ''}${p.note ? `<small>${esc(p.note)}</small>` : ''}${p.status === 'void' ? `<small>Void reason: ${esc(p.void_reason)}</small>` : ''}
    <div class="acts"><button data-receipt="${p.id}">Receipt</button>${p.status === 'valid' ? `<button class="del" data-void="${p.id}">Void</button>` : ''}</div></div>`).join('')
    : esHtml('wallet', 'No payments yet', 'Payments you record will show here, with a receipt for each.', 'fAmount', 'Record a payment');
  renderStats();
}

$('feeForm').addEventListener('submit', async e => {
  e.preventDefault();
  const row = { student_id: $('fStudent').value, amount: $('fAmount').value, method: $('fMethod').value, note: $('fNote').value.trim() || null, term: ($('fTerm') && $('fTerm').value) || null };
  if (!row.student_id) { say('Add an active student first.'); return; }
  const { error } = await db.from('payments').insert(row);
  if (error) { say('Could not save payment: ' + error.message); return; }
  e.target.reset(); say('Payment saved.', true); loadPayments(); loadBalances();
});

$('payList').addEventListener('click', async e => {
  const t = e.target.dataset;
  if (t.void) {
    const reason = (prompt('Why is this payment being voided? (required)') || '').trim();
    if (!reason) { say('Void cancelled: a reason is required.'); return; }
    const { error } = await db.from('payments').update({ status: 'void', void_reason: reason }).eq('id', t.void);
    if (error) { say('Could not void: ' + error.message); return; }
    say('Payment voided.', true); loadPayments(); loadBalances();
  } else if (t.receipt) {
    const p = payments.find(x => x.id === t.receipt); if (!p) return;
    const w = window.open('', '_blank'); if (!w) { say('Allow pop-ups to print receipts.'); return; }
    w.document.write(`<html><head><title>Receipt ${rno(p.receipt_no)}</title></head>
<body style="font-family:Georgia,serif;max-width:380px;margin:20px auto;padding:20px;border:3px double #2f5240;color:#2f5240;text-align:center">
<h2 style="margin:0;letter-spacing:1px">${esc(SET.name)}</h2><i style="color:#666">${esc(SET.tagline)}</i><hr style="border-color:#c9a23a">
<h3>Receipt ${rno(p.receipt_no)}${p.status === 'void' ? ' (VOID)' : ''}</h3>
<p style="text-align:left;line-height:1.8;color:#222">Student: <b>${esc(stName(p.student_id))}</b><br>Amount: <b>${money(p.amount)}</b><br>Method: ${esc(p.method)}<br>Date: ${new Date(p.paid_at).toLocaleString('en-NG')}<br>${p.term ? 'Term: ' + esc(p.term) + '<br>' : ''}${p.note ? 'For: ' + esc(p.note) : ''}</p>
<p style="color:#666;font-size:13px">Thank you. ${esc(SET.slogan)}${SET.phone ? '<br>Tel: ' + esc(SET.phone) : ''}${SET.address ? '<br>' + esc(SET.address) : ''}</p></body></html>`);
    w.document.close(); w.focus(); w.print();
  }
});

/* ---------- ATTENDANCE (stage 3) ---------- */
$('aDate').value = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
function fillClassSelects() {
  const o = list => list.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  $('lClass').innerHTML = o(classes);
  $('bClass').innerHTML = '<option value="">All classes</option>' + o(classes);
  $('qClass').innerHTML = '<option value="">All classes</option>' + o(classes);
  $('rcClass').innerHTML = '<option value="">All classes</option>' + o(classes);
  $('aClass').innerHTML = o(classes.filter(c => c.track_attendance));
  loadAttendance();
}
async function loadAttendance() {
  const cid = $('aClass').value, day = $('aDate').value;
  if (!cid || !day) { $('attList').innerHTML = esHtml('check', 'Attendance is switched off', 'Open Classes and turn attendance on for a class to start marking the register.'); return; }
  const { data, error } = await db.from('attendance').select('student_id, present').eq('class_id', cid).eq('day', day);
  if (error) { say('Could not load attendance: ' + error.message); return; }
  const m = {}; (data || []).forEach(r => m[r.student_id] = r.present);
  const list = students.filter(s => s.class_id === cid && s.status === 'active');
  $('attList').innerHTML = list.length ? list.map(s => `<label class="item"><input type="checkbox" data-st="${s.id}" ${m[s.id] === false ? '' : 'checked'}>${esc(s.full_name)}</label>`).join('')
    + '<p class="empty" style="padding:4px">Ticked = present</p><button class="btn" id="attSave">Save attendance</button>'
    : esHtml('users', 'No active students here', 'Add students to this class first, then mark the register.');
}
$('aClass').addEventListener('change', loadAttendance);
$('aDate').addEventListener('change', loadAttendance);
document.querySelector('[data-tab="attendance"]').addEventListener('click', loadAttendance);
$('attList').addEventListener('click', async e => {
  if (e.target.id !== 'attSave') return;
  const rows = [...$('attList').querySelectorAll('input[data-st]')].map(i => ({ class_id: $('aClass').value, student_id: i.dataset.st, day: $('aDate').value, present: i.checked }));
  const { error } = await db.from('attendance').upsert(rows, { onConflict: 'class_id,student_id,day' });
  say(error ? 'Could not save attendance: ' + error.message : 'Attendance saved.', !error);
});

/* ---------- RESULTS + REPORT CARD (stage 4) ---------- */
let results = [];
function fillResultStudents() {
  $('rStudent').innerHTML = students.filter(s => s.status === 'active').map(s => `<option value="${s.id}">${esc(s.full_name)}</option>`).join('');
}
async function loadResults() {
  const { data, error } = await db.from('results').select('*').order('created_at', { ascending: false }).limit(100);
  if (error) { say('Could not load results: ' + error.message); return; }
  results = data || [];
  $('resList').innerHTML = results.length ? results.map(r => `<div class="item"><b>${esc(stName(r.student_id))}</b><span class="tag">${r.score}/${r.max_score}</span>
    <small>${esc(r.subject)} \u00B7 ${esc(r.kind)}${r.term ? ' \u00B7 ' + esc(r.term) : ''}</small>
    ${isOwner() ? `<div class="acts"><button class="del" data-delres="${r.id}">Delete</button></div>` : ''}</div>`).join('') : esHtml('chart', 'No results yet', 'Scores you add will show here, and report cards can be printed.', 'rScore', 'Add a result');
  loadStudentChart();
}
$('resForm').addEventListener('submit', async e => {
  e.preventDefault();
  const row = { student_id: $('rStudent').value, subject: $('rSubject').value.trim(), kind: $('rKind').value,
    score: $('rScore').value, max_score: $('rMax').value || 100, term: $('rTerm').value.trim() || null };
  if (!row.student_id) { say('Add an active student first.'); return; }
  const { error } = await db.from('results').insert(row);
  if (error) { say('Could not save result: ' + error.message); return; }
  e.target.reset(); say('Result saved.', true); loadResults();
});
$('resList').addEventListener('click', async e => {
  const id = e.target.dataset.delres; if (!id || !confirm('Delete this result?')) return;
  const { error } = await db.from('results').delete().eq('id', id);
  if (error) { say('Could not delete: ' + error.message); return; }
  loadResults();
});
$('rCard').addEventListener('click', async () => {
  const id = $('rStudent').value; if (!id) return;
  const { data, error } = await db.from('results').select('*').eq('student_id', id).order('subject');
  if (error) { say('Could not load results: ' + error.message); return; }
  if (!data.length) { say('This student has no results yet.'); return; }
  const avg = data.reduce((t, r) => t + (r.score / r.max_score) * 100, 0) / data.length;
  const [qa, qt] = await Promise.all([db.from('quiz_attempts').select('*').eq('student_id', id).order('taken_at'), db.from('quizzes').select('id, title')]);
  const qTitle = {}; (qt.data || []).forEach(q => qTitle[q.id] = q.title);
  const qRows = (qa.data || []).filter(x => Number(x.total) > 0);
  const qAvg = qRows.length ? qRows.reduce((t, x) => t + (x.score / x.total) * 100, 0) / qRows.length : 0;
  const quizHtml = qRows.length ? `<h4 style="margin:18px 0 6px">Quiz scores</h4><table style="width:100%;border-collapse:collapse;color:#222"><tr style="background:#2f5240;color:#c9a23a"><th align="left">Quiz</th><th align="left">Date</th><th>Score</th><th>%</th></tr>${qRows.map(x => `<tr style="border-bottom:1px solid #ccc"><td>${esc(qTitle[x.quiz_id] || 'Quiz')}</td><td>${new Date(x.taken_at).toLocaleDateString('en-NG')}</td><td align="center">${x.score}/${x.total}</td><td align="center">${Math.round((x.score / x.total) * 100)}%</td></tr>`).join('')}</table><p><b>Quiz average: ${qAvg.toFixed(1)}%</b></p>` : '';
  const w = window.open('', '_blank'); if (!w) { say('Allow pop-ups to print.'); return; }
  w.document.write(`<html><head><title>Report card</title></head><body style="font-family:Georgia,serif;max-width:640px;margin:20px auto;padding:20px;border:3px double #2f5240;color:#2f5240">
<div style="text-align:center"><h2 style="margin:0;letter-spacing:1px">${esc(SET.name)}</h2><i style="color:#666">${esc(SET.tagline)}</i></div><hr style="border-color:#c9a23a">
<h3>Report card: ${esc(stName(id))}</h3>
<table style="width:100%;border-collapse:collapse;color:#222"><tr style="background:#2f5240;color:#c9a23a"><th align="left">Subject</th><th align="left">Type</th><th align="left">Term</th><th>Score</th><th>%</th></tr>
${data.map(r => `<tr style="border-bottom:1px solid #ccc"><td>${esc(r.subject)}</td><td>${esc(r.kind)}</td><td>${esc(r.term || '')}</td><td align="center">${r.score}/${r.max_score}</td><td align="center">${Math.round((r.score / r.max_score) * 100)}%</td></tr>`).join('')}</table>
<p><b>Average: ${avg.toFixed(1)}%</b></p>${quizHtml}
<h4 style="margin:18px 0 6px">Progress</h4>${progressHtml(data, CH_PRINT)}</body></html>`);
  w.document.close(); w.focus(); w.print();
});

/* ---------- TIMETABLE + ONLINE LINKS (stage 5) ---------- */
let lessons = [];
const DAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
function minsUntil(l) {
  const now = new Date(), [h, m] = l.start_time.split(':').map(Number);
  const t = new Date(now); t.setDate(now.getDate() + ((l.weekday % 7) - now.getDay())); t.setHours(h, m, 0, 0);
  if (t < now) t.setDate(t.getDate() + 7);
  return Math.round((t - now) / 60000);
}
function inLabel(m) { return m < 60 ? m + ' min' : m < 1440 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : Math.floor(m / 1440) + ' day(s)'; }
async function loadLessons() {
  const { data, error } = await db.from('lessons').select('*');
  if (error) { say('Could not load timetable: ' + error.message); return; }
  lessons = (data || []).map(l => ({ ...l, mins: minsUntil(l) })).sort((a, b) => a.mins - b.mins);
  calLessons = lessons.map(l => { const c = classes.find(x => x.id === l.class_id) || {}; return { ...l, name: c.name || 'Class', link: c.meeting_link || '' }; });
  $('lessonList').innerHTML = lessons.length ? lessons.map(l => {
    const c = classes.find(x => x.id === l.class_id) || {};
    const join = /^https?:\/\//i.test(c.meeting_link || '') ? `<button onclick="window.open('${esc(c.meeting_link)}','_blank','noopener')">Join class</button>` : '';
    return `<div class="item"><b>${esc(c.name || 'Class')}</b><span class="tag">Starts in ${inLabel(l.mins)}</span>
      <small>${DAYS[l.weekday]} ${l.start_time.slice(0, 5)}${l.title ? ' \u00B7 ' + esc(l.title) : ''}</small>
      <div class="acts">${join}${calBtns(l.id)}${isOwner() ? `<button class="del" data-dellesson="${l.id}">Delete</button>` : ''}</div></div>`;
  }).join('') + calAllBtn() : esHtml('cal', 'No lessons yet', isOwner() ? 'Add a lesson to build the weekly timetable.' : 'The owner has not added lessons yet.', isOwner() ? 'lTime' : '', 'Add a lesson');
  renderStats();
}
$('lessonForm').addEventListener('submit', async e => {
  e.preventDefault();
  const row = { class_id: $('lClass').value, weekday: $('lDay').value, start_time: $('lTime').value, title: $('lTitle').value.trim() || null };
  if (!row.class_id) { say('Add a class first.'); return; }
  const { error } = await db.from('lessons').insert(row);
  if (error) { say('Could not save lesson: ' + error.message); return; }
  e.target.reset(); say('Lesson saved.', true); loadLessons();
});
$('lessonList').addEventListener('click', async e => {
  const id = e.target.dataset.dellesson; if (!id || !confirm('Delete this lesson?')) return;
  const { error } = await db.from('lessons').delete().eq('id', id);
  if (error) { say('Could not delete: ' + error.message); return; }
  loadLessons();
});

/* ---------- LOGINS (owner) + STUDENT/PARENT PAGE (stage 7) ---------- */
function fillGStudents() {
  $('gStudent').innerHTML = '<option value="">No student (teacher)</option>' + students.map(s => `<option value="${s.id}">${esc(s.full_name)}</option>`).join('');
}
async function loadLogins() {
  const { data, error } = await db.from('profiles').select('full_name, role, student_id').order('role');
  if (error) { say('Could not load logins: ' + error.message); return; }
  $('loginList').innerHTML = (data || []).map(x => `<div class="item"><b>${esc(x.full_name || 'User')}</b><span class="tag">${esc(x.role)}</span>${x.student_id ? `<small>Student: ${esc(stName(x.student_id))}</small>` : ''}</div>`).join('');
}
document.querySelector('[data-tab="logins"]').addEventListener('click', loadLogins);
$('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const { error } = await db.rpc('link_login', { p_email: $('gEmail').value.trim(), p_name: $('gName').value.trim(), p_role: $('gRole').value, p_student: $('gStudent').value || null });
  if (error) { say(error.message); return; }
  e.target.reset(); say('Login saved. Share the email and password with them.', true); loadLogins();
});

/* Stage 12G: parent sees fees term by term (fee, paid, balance) */
function termBox(tf, pay) {
  const fees = (tf && !tf.error && tf.data) || [];
  if (!fees.length || !pay || !pay.data) return '';
  const terms = new Set(fees.map(x => x.term)), paid = {}; let other = 0, fee = 0, pd = 0;
  pay.data.forEach(x => { const a = Number(x.amount); if (x.term && terms.has(x.term)) paid[x.term] = (paid[x.term] || 0) + a; else other += a; });
  pd = other;
  const rows = fees.map(x => {
    const a = Number(x.amount), q = paid[x.term] || 0; fee += a; pd += q;
    return `<div class="item"><b>${esc(x.term)}</b><span class="tag ${a - q > 0 ? '' : 'off'}">${a - q > 0 ? 'Owes ' + money(a - q) : 'Paid up'}</span><small>Fee ${money(a)} \u00B7 Paid ${money(q)}</small></div>`;
  }).join('');
  return `<div class="box"><h2>Fees by term</h2>${rows}${other ? `<div class="item"><b>Other payments</b><small>${money(other)} paid with no matching term (older payments)</small></div>` : ''}<p class="msg ok">Total fee ${money(fee)} \u00B7 Total paid ${money(pd)} \u00B7 Balance ${money(fee - pd)}</p></div>`;
}
async function loadMine(p) {
  const box = $('mine'), sid = p.student_id;
  if (!sid) { box.innerHTML = '<p class="empty">Your login is not linked to a student yet. Please contact the academy.</p>'; return; }
  const [s, r, at, pay, l, c, po, tf] = await Promise.all([
    db.from('students').select('full_name, class_id').eq('id', sid).single(),
    db.from('results').select('*').eq('student_id', sid).order('created_at', { ascending: false }),
    db.from('attendance').select('present').eq('student_id', sid),
    p.role === 'parent' ? db.from('payments').select('*').eq('student_id', sid).eq('status', 'valid').order('receipt_no', { ascending: false }) : Promise.resolve({ data: null }),
    db.from('lessons').select('*'), db.from('classes').select('id, name, meeting_link'),
    db.from('posts').select('*').order('created_at', { ascending: false }).limit(30),
    p.role === 'parent' ? db.from('term_fees').select('term, amount').eq('student_id', sid).order('created_at') : Promise.resolve({ data: null })]);
  if (s.error || !s.data) { box.innerHTML = '<p class="empty">Could not load your page. Please try again.</p>'; return; }
  const cls = (c.data || [])[0] || {}, rs = r.data || [], days = at.data || [];
  myClassId = cls.id || null;
  const present = days.filter(d => d.present).length;
  const avg = rs.length ? rs.reduce((t, x) => t + (x.score / x.max_score) * 100, 0) / rs.length : null;
  const ls = (l.data || []).map(x => ({ ...x, mins: minsUntil(x) })).sort((x, y) => x.mins - y.mins);
  calLessons = ls.map(x => ({ ...x, name: cls.name || 'Class', link: cls.meeting_link || '' }));
  const nxt = ls[0] || null;
  const meetUrl = /^https?:\/\//i.test(cls.meeting_link || '') ? cls.meeting_link : '';
  const link = meetUrl ? `<div class="acts"><button onclick="window.open('${esc(meetUrl)}','_blank','noopener')">Join class</button></div>` : '';
  const hh = (ic, t) => `<h2><span class="h-ic">${icSvg(ic)}</span><span>${t}</span></h2>`;
  const attPct = days.length ? Math.round((present / days.length) * 100) : null;
  const stat = (ic, t, v, sub) => `<div class="stat"><div class="stat-top"><span class="stat-ic">${icSvg(ic)}</span><small>${t}</small></div><b>${v}</b><span class="stat-sub">${sub}</span></div>`;
  const paidTotal = pay.data ? pay.data.reduce((t, x) => t + Number(x.amount), 0) : null;
  const stats = [
    stat('check', 'Attendance', attPct !== null ? attPct + '%' : '\u2014', days.length ? present + ' of ' + days.length + ' days present' : 'Nothing recorded yet'),
    stat('chart', 'Average score', avg !== null ? avg.toFixed(1) + '%' : '\u2014', rs.length ? 'From ' + rs.length + (rs.length === 1 ? ' result' : ' results') : 'No results yet'),
    stat('clock', 'Next class', nxt ? 'in ' + inLabel(nxt.mins) : '\u2014', nxt ? DAYS[nxt.weekday] + ' ' + nxt.start_time.slice(0, 5) : 'No lessons yet')
  ];
  if (paidTotal !== null) stats.push(stat('wallet', 'Fees paid', money(paidTotal), pay.data.length + (pay.data.length === 1 ? ' payment' : ' payments')));
  const soon = nxt && nxt.mins <= 30;
  const nextCard = nxt ? `<div class="next-class${soon ? ' soon' : ''}"><div class="nc-t"><small>${soon ? 'Starting soon' : 'Next class'}</small><b>${esc(cls.name || 'Class')}</b><span>${DAYS[nxt.weekday]} at ${nxt.start_time.slice(0, 5)}${nxt.title ? ' \u00B7 ' + esc(nxt.title) : ''}</span><span class="tag">Starts in ${inLabel(nxt.mins)}</span></div>${meetUrl ? `<div class="nc-a"><button class="btn" type="button" onclick="window.open('${esc(meetUrl)}','_blank','noopener')">Join class</button></div>` : ''}</div>` : '';
  const jumps = [['my-results', 'Results'], ['my-time', 'Timetable'], ['my-quiz', 'Quizzes'], ['my-rec', 'Recordings'], ['my-qa', 'Q&amp;A'], ['my-disc', 'Discussion'], ['my-board', 'Board']];
  if (pay.data) jumps.push(['my-fees', 'Fees']);
  box.innerHTML = `<div class="my-hero"><span class="my-av" aria-hidden="true">${esc((s.data.full_name || '?').trim().charAt(0).toUpperCase())}</span><div class="my-hero-t"><small>${p.role === 'parent' ? 'Parent view' : 'Welcome back'}</small><b>${esc(s.data.full_name)}</b><span class="chip">${esc(cls.name || 'No class yet')}</span></div></div>
  <div class="stats my-stats" data-n="${stats.length}">${stats.join('')}</div>
  ${nextCard}
  <nav class="my-jump" aria-label="Jump to a section">${jumps.map(j => `<button type="button" data-jump="${j[0]}">${j[1]}</button>`).join('')}</nav>
  <div class="box" id="my-results">${hh('chart', 'Results' + (avg !== null ? ' \u00B7 average ' + avg.toFixed(1) + '%' : ''))}${rs.length ? rs.map(x => `<div class="item"><b>${esc(x.subject)}</b><span class="tag">${x.score}/${x.max_score}</span><small>${esc(x.kind)}${x.term ? ' \u00B7 ' + esc(x.term) : ''}</small></div>`).join('') : esHtml('chart', 'No results yet', 'Scores will show here once the teacher adds them.')}</div>
  ${rs.length ? `<div class="box">${hh('pulse', 'Progress')}${progressHtml(rs, CH_APP)}</div>` : ''}
  <div class="box" id="my-time">${hh('cal', 'Timetable')}${ls.length ? ls.map(x => `<div class="item"><b>${DAYS[x.weekday]} ${x.start_time.slice(0, 5)}</b><span class="tag">in ${inLabel(x.mins)}</span>${x.title ? `<small>${esc(x.title)}</small>` : ''}<div class="acts">${calBtns(x.id)}</div></div>`).join('') + link + calAllBtn() : esHtml('cal', 'No lessons yet', 'Your class timetable will show here.')}</div>
  <div class="box" id="my-quiz">${hh('quiz', 'Quizzes')}<div id="myQuizzes"><div class="skel"></div></div></div>
  <div class="box" id="my-rec">${hh('video', 'Class recordings')}<div id="myRecs"><div class="skel"></div></div></div>
  <div class="box" id="my-qa">${hh('chat', 'Questions and answers')}${p.role === 'student' ? '<input id="mqTopic" placeholder="Lesson or topic (optional)"><textarea id="mqText" rows="3" placeholder="Type your question"></textarea><button class="btn" id="mqSend" style="margin-bottom:12px">Ask question</button>' : ''}<div id="myQA"><div class="skel"></div></div></div>
  <div class="box" id="my-disc">${hh('talk', 'Class discussion')}${p.role === 'student' ? '<textarea id="mdText" rows="3" placeholder="Ask your classmates a question or start a discussion"></textarea><button class="btn" id="mdSend" style="margin-bottom:12px">Post</button>' : ''}<div id="myDisc"><div class="skel"></div></div></div>
  <div class="box" id="my-board">${hh('board', 'Board')}${(po.data || []).length ? po.data.map(x => postHtml(x, false)).join('') : esHtml('board', 'No posts yet', 'Announcements and materials will show here.')}</div>
  ${pay.data ? '<span id="my-fees" class="anchor"></span>' : ''}${termBox(tf, pay)}
  ${pay.data ? `<div class="box">${hh('wallet', 'Fees paid \u00B7 ' + money(paidTotal))}${pay.data.length ? pay.data.map(x => `<div class="item"><b>${money(x.amount)}</b><span class="tag">${rno(x.receipt_no)}</span><small>${new Date(x.paid_at).toLocaleDateString('en-NG')}${x.term ? ' \u00B7 ' + esc(x.term) : ''}${x.note ? ' \u00B7 ' + esc(x.note) : ''}</small></div>`).join('') : esHtml('wallet', 'No payments yet', 'Payments recorded by the academy will show here.')}</div>` : ''}`;
  loadMyQuizzes(p); loadMyRecs(); loadMyQA(p); loadMyDisc();
}

/* ---------- BOARD: announcements, assignments, materials, past questions (stage 6) ---------- */
let posts = [];
const FILE_MAX = 15 * 1024 * 1024;
const EXT_MIME = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', txt: 'text/plain',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
const fileBtn = x => x.file_path ? `<div class="acts"><button data-dlfile="${esc(x.file_path)}" data-fname="${esc(x.file_name || 'file')}">Download ${esc(x.file_name || 'file')}</button></div>` : '';
const KIND = { announcement: 'Announcement', assignment: 'Assignment', material: 'Material', pastq: 'Past question' };
function postHtml(x, canDel) {
  const cls = classes.find(c => c.id === x.class_id);
  const link = /^https?:\/\//i.test(x.link || '') ? `<div class="acts"><button onclick="window.open('${esc(x.link)}','_blank','noopener')">Open link</button></div>` : '';
  return `<div class="item"><b>${esc(x.title)}</b><span class="tag">${KIND[x.kind]}</span>
    <small>${x.class_id ? esc((cls || {}).name || 'Your class') : 'All classes'} \u00B7 ${new Date(x.created_at).toLocaleDateString('en-NG')}${x.due_date ? ' \u00B7 Due ' + x.due_date : ''}</small>
    ${x.kind === 'pastq' ? `<small>${esc([x.subject, x.year, x.exam_type].filter(Boolean).join(' \u00B7 '))}</small>` : ''}
    ${x.body ? `<p style="margin:8px 0 0;white-space:pre-wrap">${esc(x.body)}</p>` : ''}
    ${x.answer ? `<details><summary>Show answer</summary><p style="white-space:pre-wrap">${esc(x.answer)}</p></details>` : ''}
    ${link}${fileBtn(x)}${canDel ? `<div class="acts"><button class="del" data-delpost="${x.id}">Delete</button></div>` : ''}</div>`;
}
function bToggle() {
  const k = $('bKind').value;
  document.querySelectorAll('#boardForm [data-k]').forEach(el => el.classList.toggle('hidden', !el.dataset.k.split(' ').includes(k)));
}
$('bKind').addEventListener('change', bToggle); bToggle();
async function loadPosts() {
  const { data, error } = await db.from('posts').select('*').order('created_at', { ascending: false }).limit(100);
  if (error) { say('Could not load the board: ' + error.message); return; }
  posts = data || []; renderPosts();
}
function renderPosts() {
  const f = $('bFilter').value, list = posts.filter(x => !f || x.kind === f);
  $('boardList').innerHTML = list.length ? list.map(x => postHtml(x, isOwner())).join('') : esHtml('board', 'Nothing posted yet', 'Announcements, assignments and materials will show here.', 'bTitle', 'Post to the board');
}
$('bFilter').addEventListener('change', renderPosts);
$('boardForm').addEventListener('submit', async e => {
  e.preventDefault();
  const k = $('bKind').value, v = (id, ks) => ks.includes(k) ? ($(id).value.trim() || null) : null;
  const row = { kind: k, title: $('bTitle').value.trim(), body: $('bBody').value.trim() || null, class_id: $('bClass').value || null,
    due_date: v('bDue', ['assignment']), link: v('bLink', ['assignment', 'material']), subject: v('bSubject', ['pastq']),
    year: v('bYear', ['pastq']), exam_type: k === 'pastq' ? $('bExam').value : null, answer: v('bAnswer', ['pastq']) };
  const f = ['assignment', 'material', 'pastq'].includes(k) ? $('bFile').files[0] : null;
  const btn = e.target.querySelector('button[type=submit]'); let path = null;
  btn.disabled = true;
  try {
    if (f) {
      const ext = (f.name.split('.').pop() || '').toLowerCase();
      if (!EXT_MIME[ext]) { say('That file type is not allowed. Use PDF, Word, PowerPoint, Excel, text or an image.'); return; }
      if (f.size > FILE_MAX) { say('That file is too big. The limit is 15 MB.'); return; }
      path = 'posts/' + crypto.randomUUID() + '/' + f.name.replace(/[^A-Za-z0-9._-]+/g, '_');
      btn.textContent = 'Uploading...';
      const up = await db.storage.from('materials').upload(path, f, { contentType: EXT_MIME[ext], upsert: false });
      if (up.error) { say('Could not upload the file: ' + up.error.message); path = null; return; }
      row.file_path = path; row.file_name = f.name;
    }
    const { error } = await db.from('posts').insert(row);
    if (error) { if (path) await db.storage.from('materials').remove([path]); say('Could not post: ' + error.message); return; }
    e.target.reset(); bToggle(); say('Posted.', true); loadPosts();
  } finally { btn.disabled = false; btn.textContent = 'Post'; }
});
async function dlClick(e) {
  const t = e.target.dataset;
  if (e.target.tagName !== 'BUTTON' || !t.dlfile) return;
  const { data, error } = await db.storage.from('materials').createSignedUrl(t.dlfile, 120, { download: t.fname || true });
  if (error) { say('Could not open the file: ' + error.message); return; }
  const a = document.createElement('a'); a.href = data.signedUrl; a.download = t.fname || 'file';
  document.body.appendChild(a); a.click(); a.remove();
}
$('boardList').addEventListener('click', dlClick);
$('mine').addEventListener('click', dlClick);
$('boardList').addEventListener('click', async e => {
  const id = e.target.dataset.delpost; if (!id || !confirm('Delete this post?')) return;
  const p = posts.find(x => x.id === id);
  const { error } = await db.from('posts').delete().eq('id', id);
  if (error) { say('Could not delete: ' + error.message); return; }
  if (p && p.file_path) await db.storage.from('materials').remove([p.file_path]);
  loadPosts();
});

/* ---------- QUIZZES / CBT (stage 8) ---------- */
let quizzes = [], run = null;
const LET = ['a', 'b', 'c', 'd'];
function parseQuestions(txt) {
  const blocks = txt.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean), out = [];
  blocks.forEach((b, i) => {
    const q = { question: '', opt_a: '', opt_b: '', opt_c: '', opt_d: '', correct: '', explanation: '' };
    let last = 'question';
    b.split('\n').map(l => l.trim()).filter(Boolean).forEach(l => {
      let m;
      if ((m = l.match(/^([A-D])\s*[).:]\s*(.*)$/i))) { last = 'opt_' + m[1].toLowerCase(); q[last] = m[2]; }
      else if ((m = l.match(/^answer\s*[:\-]\s*([A-D])\b/i))) { q.correct = m[1].toLowerCase(); last = 'correct'; }
      else if ((m = l.match(/^explain(?:ation)?\s*[:\-]\s*(.*)$/i))) { last = 'explanation'; q.explanation = m[1]; }
      else if (last !== 'correct') q[last] += (q[last] ? ' ' : '') + l;
    });
    const n = i + 1;
    if (!q.question) throw new Error('Question ' + n + ' has no question text.');
    if (!q.opt_a || !q.opt_b || !q.opt_c || !q.opt_d) throw new Error('Question ' + n + ' needs options A, B, C and D.');
    if (!q.correct) throw new Error('Question ' + n + ' needs a line like: Answer: B');
    out.push(q);
  });
  return out;
}
async function loadQuizzes() {
  const [qz, at] = await Promise.all([
    db.from('quizzes').select('*, quiz_questions(id)').order('created_at', { ascending: false }),
    db.from('quiz_attempts').select('*').order('taken_at', { ascending: false }).limit(50)]);
  if (qz.error) { say('Could not load quizzes: ' + qz.error.message); return; }
  quizzes = qz.data || [];
  $('quizList').innerHTML = quizzes.length ? quizzes.map(q => {
    const c = classes.find(x => x.id === q.class_id);
    return `<div class="item"><b>${esc(q.title)}</b><span class="tag">${q.quiz_questions.length} questions \u00B7 ${q.minutes} min</span>
      <small>${q.class_id ? esc((c || {}).name || 'Class') : 'All classes'}${q.subject ? ' \u00B7 ' + esc(q.subject) : ''}</small>
      ${isOwner() ? `<div class="acts"><button class="del" data-delquiz="${q.id}">Delete</button></div>` : ''}</div>`;
  }).join('') : esHtml('quiz', 'No quizzes yet', 'Create a quiz and students can take it on their phones.', 'qTitle', 'Create a quiz');
  const att = at.data || [];
  $('attemptList').innerHTML = att.length ? att.map(x => {
    const q = quizzes.find(z => z.id === x.quiz_id) || {};
    return `<div class="item"><b>${esc(stName(x.student_id))}</b><span class="tag">${x.score}/${x.total}</span>
      <small>${esc(q.title || 'Quiz')} \u00B7 ${new Date(x.taken_at).toLocaleDateString('en-NG')}</small></div>`;
  }).join('') : esHtml('quiz', 'No quiz scores yet', 'Scores appear here after students take a quiz.');
}
$('quizForm').addEventListener('submit', async e => {
  e.preventDefault();
  let qs; try { qs = parseQuestions($('qText').value); } catch (err) { say(err.message); return; }
  if (!qs.length) { say('Paste at least one question.'); return; }
  const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true; say('Saving quiz...', true);
  const { data: qz, error } = await db.from('quizzes').insert({ title: $('qTitle').value.trim(), subject: $('qSubject').value.trim() || null,
    class_id: $('qClass').value || null, minutes: $('qMinutes').value || 20 }).select().single();
  if (error) { btn.disabled = false; say('Could not save quiz: ' + error.message); return; }
  const fail = async msg => { await db.from('quizzes').delete().eq('id', qz.id); btn.disabled = false; say(msg); };
  const { data: qr, error: e2 } = await db.from('quiz_questions').insert(qs.map((q, i) => ({ quiz_id: qz.id, position: i + 1, question: q.question,
    opt_a: q.opt_a, opt_b: q.opt_b, opt_c: q.opt_c, opt_d: q.opt_d }))).select('id, position');
  if (e2) { await fail('Could not save questions: ' + e2.message); return; }
  const pos = {}; qr.forEach(r => pos[r.position] = r.id);
  const { error: e3 } = await db.from('quiz_keys').insert(qs.map((q, i) => ({ question_id: pos[i + 1], correct: q.correct, explanation: q.explanation || null })));
  if (e3) { await fail('Could not save answers: ' + e3.message); return; }
  btn.disabled = false; e.target.reset(); $('qMinutes').value = 20; say('Quiz saved with ' + qs.length + ' questions.', true); loadQuizzes();
});
$('quizList').addEventListener('click', async e => {
  const id = e.target.dataset.delquiz; if (!id || !confirm('Delete this quiz and all its scores?')) return;
  const { error } = await db.from('quizzes').delete().eq('id', id);
  if (error) { say('Could not delete: ' + error.message); return; }
  loadQuizzes();
});

async function loadMyQuizzes(p) {
  const box = $('myQuizzes'); if (!box) return;
  const [qz, at] = await Promise.all([
    db.from('quizzes').select('*, quiz_questions(id)').order('created_at', { ascending: false }),
    db.from('quiz_attempts').select('*').eq('student_id', p.student_id).order('taken_at', { ascending: false })]);
  if (qz.error) { box.textContent = 'Could not load quizzes.'; return; }
  quizzes = qz.data || [];
  const att = at.data || [], list = quizzes.filter(q => q.quiz_questions.length);
  box.innerHTML = list.length ? list.map(q => {
    const mine = att.filter(a => a.quiz_id === q.id), best = mine.length ? Math.max(...mine.map(a => a.score)) : null;
    return `<div class="item"><b>${esc(q.title)}</b><span class="tag">${q.quiz_questions.length} questions \u00B7 ${q.minutes} min</span>
      <small>${q.subject ? esc(q.subject) + ' \u00B7 ' : ''}${best !== null ? 'Best ' + best + '/' + mine[0].total + ' \u00B7 taken ' + mine.length + 'x' : 'Not taken yet'}</small>
      ${p.role === 'student' ? `<div class="acts"><button data-startquiz="${q.id}">${mine.length ? 'Retake' : 'Start'} quiz</button></div>` : ''}</div>`;
  }).join('') : esHtml('quiz', 'No quizzes yet', 'Quizzes from your teacher will show here.');
}
$('mine').addEventListener('click', async e => {
  const id = e.target.dataset.startquiz; if (!id) return;
  const q = quizzes.find(x => x.id === id); if (!q) return;
  const { data, error } = await db.from('quiz_questions').select('*').eq('quiz_id', id).order('position');
  if (error || !data || !data.length) { say('Could not open the quiz. Try again.'); return; }
  openQuiz(q, data);
});
function openQuiz(q, qs) {
  run = { q, qs, done: false, left: q.minutes * 60, t: null };
  const box = $('quizRun'); box.classList.remove('hidden'); box.scrollTop = 0;
  box.innerHTML = `<div class="qbar"><b>${esc(q.title)}</b><span id="qTimer" class="timer"></span></div>
  <div class="qwrap">${qs.map((x, i) => `<div class="box"><b>${i + 1}. ${esc(x.question)}</b><div style="margin-top:10px">${LET.map(l =>
    `<label class="opt"><input type="radio" name="q${x.id}" value="${l}"><span><b>${l.toUpperCase()}.</b> ${esc(x['opt_' + l])}</span></label>`).join('')}</div></div>`).join('')}
  <button class="btn" id="qSubmit">Submit quiz</button>
  <button class="btn" id="qCancel" style="margin-top:8px;background:#e8edfb;color:#2f5240">Cancel quiz</button></div>`;
  tick(); run.t = setInterval(tick, 1000);
}
function tick() {
  if (!run || run.done) return;
  const m = Math.floor(run.left / 60), s = run.left % 60;
  $('qTimer').textContent = m + ':' + String(s).padStart(2, '0');
  if (run.left <= 0) { submitQuiz(true); return; }
  run.left--;
}
async function submitQuiz(auto) {
  if (!run || run.done) return;
  const ans = {};
  run.qs.forEach(x => { const c = document.querySelector(`input[name="q${x.id}"]:checked`); if (c) ans[x.id] = c.value; });
  const left = run.qs.length - Object.keys(ans).length;
  if (!auto && left && !confirm(left + ' question(s) not answered. Submit anyway?')) return;
  run.done = true; clearInterval(run.t);
  const { data, error } = await db.rpc('submit_quiz', { p_quiz: run.q.id, p_answers: ans });
  if (error) { alert('Could not submit: ' + error.message + '. Check your internet. We will try again.'); run.done = false; run.t = setInterval(tick, 1000); return; }
  const pct = data.total ? Math.round((data.score / data.total) * 100) : 0, key = {};
  data.review.forEach(r => key[r.id] = r);
  $('quizRun').scrollTop = 0;
  $('quizRun').innerHTML = `<div class="qbar"><b>${esc(run.q.title)}</b><span class="timer">Result</span></div><div class="qwrap">
  <div class="box"><h2>You scored ${data.score}/${data.total} (${pct}%)</h2>Review your answers below.</div>
  ${run.qs.map((x, i) => { const k = key[x.id] || {}, mine = ans[x.id];
    return `<div class="box"><b>${i + 1}. ${esc(x.question)}</b><div style="margin-top:10px">${LET.map(l =>
      `<div class="opt ${l === k.correct ? 'right' : l === mine ? 'wrong' : ''}"><span><b>${l.toUpperCase()}.</b> ${esc(x['opt_' + l])}</span></div>`).join('')}</div>
      ${mine ? '' : '<small style="font-family:Arial,sans-serif">Not answered</small>'}${k.explanation ? `<p style="font-family:Arial,sans-serif;margin:8px 0 0">${esc(k.explanation)}</p>` : ''}</div>`; }).join('')}
  <button class="btn" id="qClose">Close</button></div>`;
  loadMyQuizzes(me);
}
$('quizRun').addEventListener('click', e => {
  if (e.target.id === 'qSubmit') submitQuiz(false);
  else if (e.target.id === 'qCancel') {
    if (!confirm('Cancel this quiz? Your answers will not be saved.')) return;
    clearInterval(run && run.t); run = null; $('quizRun').classList.add('hidden'); $('quizRun').innerHTML = '';
  } else if (e.target.id === 'qClose') {
    run = null; $('quizRun').classList.add('hidden'); $('quizRun').innerHTML = '';
  }
});

/* ---------- FEE REMINDERS, RECORDINGS, Q&A (stage 9) ---------- */
let paidBy = {}, myClassId = null, recs = [], qas = [];
const okLink = u => /^https?:\/\//i.test(u || '');
const clsName = id => id ? ((classes.find(c => c.id === id) || {}).name || 'Class') : 'All classes';

function waPhone(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = '234' + d.slice(1); else if (d.length === 10) d = '234' + d;
  return d.length >= 12 ? d : '';
}
async function loadBalances() {
  const { data, error } = await db.rpc('fee_balances');
  if (error) { say('Could not load fee balances: ' + error.message); return; }
  paidBy = {}; (data || []).forEach(r => paidBy[r.student_id] = Number(r.paid));
  renderBalances();
}
function renderBalances() {
  const list = students.filter(s => s.status === 'active');
  $('balList').innerHTML = list.length ? list.map(s => {
    const fee = s.fee_due == null ? null : Number(s.fee_due), paid = paidBy[s.id] || 0, bal = fee === null ? null : fee - paid;
    return `<div class="item"><b>${esc(s.full_name)}</b>${bal === null ? '<span class="tag off">No fee set</span>' : `<span class="tag ${bal > 0 ? '' : 'off'}">${bal > 0 ? 'Owes ' + money(bal) : 'Paid up'}</span>`}
      <small>Fee ${fee === null ? 'not set' : money(fee)} \u00B7 Paid ${money(paid)}</small>
      <div class="acts"><button data-setfee="${s.id}">Set fee</button>${bal > 0 && waPhone(s.parent_phone) ? `<button data-wa="${s.id}">WhatsApp reminder</button>` : ''}</div></div>`;
  }).join('') : '<p class="empty">No active students.</p>';
}
$('balList').addEventListener('click', async e => {
  const t = e.target.dataset, s = students.find(x => x.id === (t.setfee || t.wa)); if (!s) return;
  if (t.setfee) {
    const v = prompt('Total fee expected for ' + s.full_name + ' (naira, numbers only)', s.fee_due == null ? '' : s.fee_due);
    if (v === null) return;
    const n = Number(String(v).replace(/[^\d.]/g, ''));
    if (!n || n < 0) { say('Enter a valid amount.'); return; }
    const { error } = await db.from('students').update({ fee_due: n }).eq('id', s.id);
    if (error) { say('Could not save fee: ' + error.message); return; }
    await loadStudents(); renderBalances(); say('Fee saved.', true);
  } else if (t.wa) {
    const fee = Number(s.fee_due), paid = paidBy[s.id] || 0, ph = waPhone(s.parent_phone);
    const msg = `Good day${s.parent_name ? ' ' + s.parent_name : ''}. This is a reminder from ${SET.name}. ${s.full_name}'s fee balance is ${money(fee - paid)} (fee ${money(fee)}, paid ${money(paid)}). Kindly make the payment as soon as you can. Thank you. ${SET.slogan}.`;
    window.open('https://wa.me/' + ph + '?text=' + encodeURIComponent(msg), '_blank', 'noopener');
  }
});

function recHtml(r, canDel) {
  return `<div class="item"><b>${esc(r.title)}</b><span class="tag">${esc(clsName(r.class_id))}</span>
    <small>${new Date(r.created_at).toLocaleDateString('en-NG')}</small>${r.note ? `<small>${esc(r.note)}</small>` : ''}
    <div class="acts">${okLink(r.link) ? `<a href="${esc(r.link)}" target="_blank" rel="noopener">Watch recording</a>` : ''}${canDel ? `<button class="del" data-delrec="${r.id}">Delete</button>` : ''}</div></div>`;
}
async function loadRecordings() {
  const { data, error } = await db.from('recordings').select('*').order('created_at', { ascending: false }).limit(100);
  if (error) { say('Could not load recordings: ' + error.message); return; }
  recs = data || [];
  $('recList').innerHTML = recs.length ? recs.map(r => recHtml(r, isOwner())).join('') : esHtml('video', 'No recordings yet', 'Add a link to a class recording and students can watch it.', 'rcTitle', 'Add a recording');
}
$('recForm').addEventListener('submit', async e => {
  e.preventDefault();
  const link = $('rcLink').value.trim();
  if (!okLink(link)) { say('Enter a link starting with http:// or https://'); return; }
  const { error } = await db.from('recordings').insert({ title: $('rcTitle').value.trim(), class_id: $('rcClass').value || null, link, note: $('rcNote').value.trim() || null });
  if (error) { say('Could not save recording: ' + error.message); return; }
  e.target.reset(); say('Recording saved.', true); loadRecordings();
});
$('recList').addEventListener('click', async e => {
  const id = e.target.dataset.delrec; if (!id || !confirm('Delete this recording?')) return;
  const { error } = await db.from('recordings').delete().eq('id', id);
  if (error) { say('Could not delete: ' + error.message); return; }
  loadRecordings();
});
async function loadMyRecs() {
  const box = $('myRecs'); if (!box) return;
  const { data, error } = await db.from('recordings').select('*').order('created_at', { ascending: false }).limit(30);
  if (error) { box.textContent = 'Could not load recordings.'; return; }
  box.innerHTML = (data || []).length ? data.map(r => recHtml(r, false)).join('') : esHtml('video', 'No recordings yet', 'Class recordings will show here.');
}

async function loadQA() {
  const { data, error } = await db.from('questions').select('*').order('created_at', { ascending: false }).limit(100);
  if (error) { say('Could not load questions: ' + error.message); return; }
  qas = data || []; renderQA();
}
function renderQA() {
  const f = $('qaFilter').value, list = qas.filter(x => f === 'all' || (f === 'open' ? !x.answer : !!x.answer));
  $('qaList').innerHTML = list.length ? list.map(x => `<div class="item"><b>${esc(stName(x.student_id))}</b><span class="tag ${x.answer ? '' : 'off'}">${x.answer ? 'Answered' : 'Waiting'}</span>
    <small>${esc(clsName(x.class_id))} \u00B7 ${x.topic ? esc(x.topic) : 'General'} \u00B7 ${new Date(x.created_at).toLocaleDateString('en-NG')}</small>
    <p style="margin:8px 0;white-space:pre-wrap">${esc(x.question)}</p>
    <textarea data-ans="${x.id}" rows="3" placeholder="Type the answer">${esc(x.answer || '')}</textarea>
    <div class="acts"><button data-saveans="${x.id}">${x.answer ? 'Update answer' : 'Save answer'}</button>${isOwner() ? `<button class="del" data-delq="${x.id}">Delete</button>` : ''}</div></div>`).join('')
    : esHtml('chat', 'No questions here', 'Questions from students will show here for you to answer.');
}
$('qaFilter').addEventListener('change', renderQA);
$('qaList').addEventListener('click', async e => {
  const t = e.target.dataset;
  if (t.saveans) {
    const txt = document.querySelector(`textarea[data-ans="${t.saveans}"]`).value.trim();
    const { error } = await db.from('questions').update({ answer: txt || null, answered_at: txt ? new Date().toISOString() : null }).eq('id', t.saveans);
    if (error) { say('Could not save answer: ' + error.message); return; }
    say('Answer saved.', true); loadQA();
  } else if (t.delq) {
    if (!confirm('Delete this question?')) return;
    const { error } = await db.from('questions').delete().eq('id', t.delq);
    if (error) { say('Could not delete: ' + error.message); return; }
    loadQA();
  }
});
async function loadMyQA(p) {
  const box = $('myQA'); if (!box) return;
  const { data, error } = await db.from('questions').select('*').order('created_at', { ascending: false }).limit(50);
  if (error) { box.textContent = 'Could not load questions.'; return; }
  box.innerHTML = (data || []).length ? data.map(x => {
    const own = x.student_id === p.student_id;
    return `<div class="item"><b>${own ? (p.role === 'parent' ? 'Your child\u2019s question' : 'Your question') : 'A classmate asked'}</b><span class="tag ${x.answer ? '' : 'off'}">${x.answer ? 'Answered' : 'Waiting'}</span>
      <small>${x.topic ? esc(x.topic) : 'General'} \u00B7 ${new Date(x.created_at).toLocaleDateString('en-NG')}</small>
      <p style="margin:8px 0 0;white-space:pre-wrap">${esc(x.question)}</p>
      ${x.answer ? `<p style="margin:8px 0 0;white-space:pre-wrap;color:#1b7f3b"><b>Answer:</b> ${esc(x.answer)}</p>` : ''}</div>`;
  }).join('') : esHtml('chat', 'No questions yet', p.role === 'student' ? 'Ask your teacher anything above and the answer will show here.' : 'Questions and answers will show here.');
}
$('mine').addEventListener('click', async e => {
  if (e.target.id !== 'mqSend') return;
  const text = $('mqText').value.trim(); if (!text) { say('Type your question first.'); return; }
  e.target.disabled = true;
  const { error } = await db.from('questions').insert({ student_id: me.student_id, class_id: myClassId, topic: $('mqTopic').value.trim() || null, question: text });
  e.target.disabled = false;
  if (error) { say('Could not send: ' + error.message); return; }
  $('mqText').value = ''; $('mqTopic').value = ''; say('Question sent. Your teacher will answer it.', true); loadMyQA(me);
});

loadProfile();


/* ---------- HOME CARD (stage 10D) ---------- */
function renderStats() {
  if (!me || !$('home')) return;
  const h = new Date().getHours();
  const hi = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const first = String(me.full_name || '').trim().split(/\s+/)[0];
  $('helloText').textContent = hi + (first ? ', ' + first : '');
  $('helloDate').textContent = new Date().toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const wd = new Date().getDay() || 7;
  const tiles = [
    ['Active students', students.filter(s => s.status === 'active').length],
    ['Classes today', lessons.filter(l => Number(l.weekday) === wd).length],
    ['Classes', classes.length]
  ];
  if (isOwner()) tiles.push(['Fees received (recent)', money(payments.filter(p => p.status === 'valid').reduce((t, p) => t + Number(p.amount), 0))]);
  $('stats').innerHTML = tiles.map(t => `<div class="stat"><small>${esc(t[0])}</small><b>${esc(t[1])}</b></div>`).join('');
}

/* ---------- ACTIVITY LOG (stage 10B, owner only) ---------- */
const ACT_LABEL = { payments: 'Payment', students: 'Student', results: 'Result', classes: 'Class', lessons: 'Timetable', posts: 'Board', quizzes: 'Quiz', recordings: 'Recording', profiles: 'Login' };
const ACT_VERB = { insert: 'added', update: 'changed', delete: 'deleted', void: 'voided' };
let actRows = [];
async function loadActivity(more) {
  if (!isOwner()) return;
  if (!more) actRows = [];
  let q = db.from('activity_log').select('*').order('id', { ascending: false }).limit(30);
  const f = $('actFilter').value; if (f) q = q.eq('table_name', f);
  if (more && actRows.length) q = q.lt('id', actRows[actRows.length - 1].id);
  const { data, error } = await q;
  if (error) { say('Could not load activity: ' + error.message); return; }
  actRows = actRows.concat(data || []);
  $('actMore').classList.toggle('hidden', (data || []).length < 30);
  $('actList').innerHTML = actRows.length ? actRows.map(r => `<div class="item"><b>${esc(r.actor_name || 'Someone')}</b><span class="tag ${r.action === 'delete' || r.action === 'void' ? 'off' : ''}">${esc(ACT_VERB[r.action] || r.action)}</span>
    <small>${esc(ACT_LABEL[r.table_name] || r.table_name)}${r.summary ? ': ' + esc(r.summary) : ''}</small>
    <small>${new Date(r.at).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</small></div>`).join('')
    : esHtml('pulse', 'No activity yet', 'New actions will show here.');
}
document.querySelector('[data-tab="activity"]').addEventListener('click', () => loadActivity(false));
$('actFilter').addEventListener('change', () => loadActivity(false));
$('actMore').addEventListener('click', () => loadActivity(true));

/* ---------- CLASS DISCUSSION (stage 11) ---------- */
let discs = [], discReps = [], discBlocked = new Set();
const isStaff = () => !!me && (me.role === 'owner' || me.role === 'teacher');
const firstName = s => String(s || 'Someone').trim().split(/\s+/)[0];
const dtime = t => new Date(t).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
function discWho(x, staff) {
  const name = staff ? (x.author_name || 'Someone') : firstName(x.author_name);
  const role = x.author_role && x.author_role !== 'student' ? `<span class="tag">${x.author_role === 'owner' ? 'Admin' : 'Teacher'}</span>` : '';
  return `<b>${esc(name)}</b>${role}${x.hidden ? '<span class="tag off">Hidden</span>' : ''}`;
}
function discBlockBtn(x) {
  if (!isStaff() || x.author_role !== 'student' || !x.author_student_id) return '';
  return discBlocked.has(x.author_student_id)
    ? `<button data-unblock="${x.author_student_id}">Unblock</button>`
    : `<button class="del" data-block="${x.author_student_id}">Block</button>`;
}
function discHtml(d, canReply) {
  const staff = isStaff();
  const reps = discReps.filter(r => r.discussion_id === d.id);
  const repHtml = reps.map(r => {
    const best = d.best_reply_id === r.id;
    return `<div class="reply${best ? ' best' : ''}${r.hidden ? ' hid' : ''}">${discWho(r, staff)}${best ? '<span class="tag">Best answer</span>' : ''}
      <small>${dtime(r.created_at)}</small><p>${esc(r.body)}</p>
      ${staff ? `<div class="acts"><button data-best="${d.id}" data-rid="${best ? '' : r.id}">${best ? 'Remove best' : 'Mark best answer'}</button><button data-hider="${r.id}">${r.hidden ? 'Unhide' : 'Hide'}</button>${isOwner() ? `<button class="del" data-delr="${r.id}">Delete</button>` : ''}${discBlockBtn(r)}</div>` : ''}</div>`;
  }).join('');
  return `<div class="item${d.hidden ? ' hid' : ''}">${discWho(d, staff)}
    <small>${esc(clsName(d.class_id))} \u00B7 ${dtime(d.created_at)}</small>
    <p style="margin:8px 0 0;white-space:pre-wrap">${esc(d.body)}</p>
    ${repHtml}
    ${canReply ? `<textarea data-rtext="${d.id}" rows="2" placeholder="Write a reply" style="margin-top:10px"></textarea><div class="acts"><button data-reply="${d.id}">Reply</button>${staff ? `<button data-hidep="${d.id}">${d.hidden ? 'Unhide post' : 'Hide post'}</button>${isOwner() ? `<button class="del" data-deld="${d.id}">Delete post</button>` : ''}${discBlockBtn(d)}` : ''}</div>` : ''}</div>`;
}
async function fetchDisc(classId) {
  let q = db.from('discussions').select('*').order('created_at', { ascending: false }).limit(50);
  if (classId) q = q.eq('class_id', classId);
  const { data, error } = await q;
  if (error) return error;
  discs = data || []; discReps = [];
  if (discs.length) {
    const r = await db.from('discussion_replies').select('*').in('discussion_id', discs.map(d => d.id)).order('created_at');
    if (r.error) return r.error;
    discReps = r.data || [];
  }
  if (isStaff()) {
    const b = await db.from('board_blocks').select('student_id');
    discBlocked = new Set((b.data || []).map(x => x.student_id));
  }
  return null;
}
async function loadDisc() {
  const sel = $('discClass');
  if (sel.options.length !== classes.length) {
    const keep = sel.value;
    sel.innerHTML = classes.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
    if (keep) sel.value = keep;
  }
  if (!sel.value) { $('discList').innerHTML = esHtml('cap', 'Add a class first', 'Discussions belong to a class. Add a class in Classes.'); return; }
  const err = await fetchDisc(sel.value);
  if (err) { say('Could not load discussions: ' + err.message); return; }
  $('discList').innerHTML = discs.length ? discs.map(d => discHtml(d, true)).join('') : esHtml('talk', 'No discussion yet', 'Start one above and your students can reply.', 'discText', 'Start a discussion');
}
async function loadMyDisc() {
  const box = $('myDisc'); if (!box) return;
  const err = await fetchDisc(null);
  if (err) { box.textContent = 'Could not load the discussion.'; return; }
  box.innerHTML = discs.length ? discs.map(d => discHtml(d, me.role === 'student')).join('') : esHtml('talk', 'No discussion yet', me.role === 'student' ? 'Be the first to ask your classmates something.' : 'Class discussion will show here.');
}
const refreshDisc = () => (isStaff() ? loadDisc() : loadMyDisc());
function discFail(error) {
  say(me && me.role === 'student' ? 'You cannot post on the board right now. Please ask your teacher.' : 'Could not do that: ' + error.message);
}
document.querySelector('[data-tab="discuss"]').addEventListener('click', loadDisc);
$('discClass').addEventListener('change', loadDisc);
$('discForm').addEventListener('submit', async e => {
  e.preventDefault();
  const cid = $('discClass').value, body = $('discText').value.trim();
  if (!cid) { say('Choose a class first.'); return; }
  if (!body) { say('Type something first.'); return; }
  const { error } = await db.from('discussions').insert({ class_id: cid, body });
  if (error) { discFail(error); return; }
  $('discText').value = ''; say('Posted.', true); loadDisc();
});
async function discClick(e) {
  if (e.target.tagName !== 'BUTTON') return;
  const t = e.target.dataset; let r = null;
  if (t.reply) {
    const body = document.querySelector(`textarea[data-rtext="${t.reply}"]`).value.trim();
    if (!body) { say('Type your reply first.'); return; }
    e.target.disabled = true;
    r = await db.from('discussion_replies').insert({ discussion_id: t.reply, body });
    e.target.disabled = false;
  } else if (t.hidep) {
    const d = discs.find(x => x.id === t.hidep); if (!d) return;
    r = await db.from('discussions').update({ hidden: !d.hidden }).eq('id', t.hidep);
  } else if (t.hider) {
    const x = discReps.find(y => y.id === t.hider); if (!x) return;
    r = await db.from('discussion_replies').update({ hidden: !x.hidden }).eq('id', t.hider);
  } else if (t.best) {
    r = await db.from('discussions').update({ best_reply_id: t.rid || null }).eq('id', t.best);
  } else if (t.deld) {
    if (!confirm('Delete this post and its replies?')) return;
    r = await db.from('discussions').delete().eq('id', t.deld);
  } else if (t.delr) {
    if (!confirm('Delete this reply?')) return;
    r = await db.from('discussion_replies').delete().eq('id', t.delr);
  } else if (t.block) {
    if (!confirm('Block this student from posting on the board?')) return;
    r = await db.from('board_blocks').insert({ student_id: t.block });
  } else if (t.unblock) {
    r = await db.from('board_blocks').delete().eq('student_id', t.unblock);
  } else return;
  if (r && r.error) { discFail(r.error); return; }
  say(''); refreshDisc();
}
$('discList').addEventListener('click', discClick);
$('mine').addEventListener('click', discClick);
$('mine').addEventListener('click', async e => {
  if (e.target.id !== 'mdSend') return;
  const body = $('mdText').value.trim(); if (!body) { say('Type something first.'); return; }
  e.target.disabled = true;
  const { error } = await db.from('discussions').insert({ body });
  e.target.disabled = false;
  if (error) { discFail(error); return; }
  $('mdText').value = ''; say('Posted.', true); loadMyDisc();
});

/* ---------- PROGRESS CHARTS (stage 4B) ---------- */
const CH_APP = { bar: 'var(--pr)', low: 'var(--err)', track: 'var(--line)', line: 'var(--pr)', grid: 'var(--line)', text: 'var(--muted)', head: 'var(--head)' };
const CH_PRINT = { bar: '#2f5240', low: '#b3261e', track: '#e3e3e3', line: '#2f5240', grid: '#dddddd', text: '#555555', head: '#2f5240' };
const pct = r => (Number(r.score) / Number(r.max_score)) * 100;
function subjectBars(rs, c) {
  const g = {};
  rs.forEach(r => { (g[r.subject] = g[r.subject] || []).push(pct(r)); });
  const names = Object.keys(g).sort(); if (!names.length) return '';
  const rowH = 34;
  const rows = names.map((s, i) => {
    const a = g[s].reduce((t, x) => t + x, 0) / g[s].length, y = i * rowH, w = Math.max(0, Math.min(100, a)) * 3.2;
    return `<text x="0" y="${y + 12}" style="fill:${c.head};font-size:13px">${esc(s)}</text><text x="320" y="${y + 12}" text-anchor="end" style="fill:${c.head};font-size:13px;font-weight:700">${Math.round(a)}%</text><rect x="0" y="${y + 18}" width="320" height="8" rx="4" style="fill:${c.track}"/><rect x="0" y="${y + 18}" width="${w}" height="8" rx="4" style="fill:${a < 50 ? c.low : c.bar}"/>`;
  }).join('');
  return `<svg viewBox="0 0 320 ${names.length * rowH}" width="100%" role="img" aria-label="Average score by subject">${rows}</svg>`;
}
function trendSvg(rs, c) {
  const d = rs.slice().sort((a, b) => new Date(a.created_at) - new Date(b.created_at)).slice(-20);
  if (d.length < 2) return `<p style="color:${c.text};font-size:13px;margin:4px 0">Add at least 2 results to see the trend.</p>`;
  const X0 = 30, X1 = 312, y = v => 120 - (Math.max(0, Math.min(100, v)) / 100) * 110;
  const x = i => X0 + (i * (X1 - X0)) / (d.length - 1);
  const grid = [0, 50, 100].map(v => `<line x1="${X0}" x2="${X1}" y1="${y(v)}" y2="${y(v)}" style="stroke:${c.grid};stroke-width:1"/><text x="${X0 - 5}" y="${y(v) + 4}" text-anchor="end" style="fill:${c.text};font-size:10px">${v}</text>`).join('');
  const pts = d.map((r, i) => `${x(i).toFixed(1)},${y(pct(r)).toFixed(1)}`).join(' ');
  const dots = d.map((r, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(pct(r)).toFixed(1)}" r="3.5" style="fill:${c.line}"><title>${esc(r.subject)}: ${Math.round(pct(r))}%</title></circle>`).join('');
  const dt = r => new Date(r.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
  return `<svg viewBox="0 0 320 150" width="100%" role="img" aria-label="Score trend over time">${grid}<polyline points="${pts}" style="fill:none;stroke:${c.line};stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round"/>${dots}<text x="${X0}" y="144" style="fill:${c.text};font-size:10px">${dt(d[0])}</text><text x="${X1}" y="144" text-anchor="end" style="fill:${c.text};font-size:10px">${dt(d[d.length - 1])}</text></svg>`;
}
function progressHtml(rs, c) {
  if (!rs.length) return '<p class="empty">No results yet.</p>';
  const lab = t => `<div style="font-size:13px;color:${c.text};margin:8px 0 4px">${t}</div>`;
  return lab('Average by subject (red = below 50%)') + subjectBars(rs, c) + lab('Score trend (latest results, left = oldest)') + trendSvg(rs, c);
}
async function loadStudentChart() {
  const box = $('rChartBox'); if (!box) return;
  const id = $('rStudent').value;
  if (!id) { box.classList.add('hidden'); return; }
  const { data, error } = await db.from('results').select('*').eq('student_id', id).order('created_at').limit(200);
  if (error) { say('Could not load chart: ' + error.message); return; }
  $('rChartTitle').textContent = 'Progress: ' + stName(id);
  $('rChart').innerHTML = progressHtml(data || [], CH_APP);
  box.classList.remove('hidden');
}
$('rStudent').addEventListener('change', loadStudentChart);
document.querySelector('[data-tab="results"]').addEventListener('click', loadStudentChart);

/* ---------- CALENDAR REMINDERS (stage 5B) ---------- */
let calLessons = [];
const BYDAY = ['', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
const calBtns = id => `<button data-gcal="${id}">Google Calendar</button><button data-ics="${id}">Calendar file</button>`;
const calAllBtn = () => `<div class="acts"><button data-icsall="1">Add all lessons to calendar (file)</button></div>`;
function calStart(l) {
  const now = new Date(), [h, m] = l.start_time.split(':').map(Number);
  const t = new Date(now); t.setDate(now.getDate() + ((l.weekday % 7) - now.getDay())); t.setHours(h, m, 0, 0);
  if (t < now) t.setDate(t.getDate() + 7);
  return t;
}
const p2 = n => String(n).padStart(2, '0');
const calFmt = d => d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + 'T' + p2(d.getHours()) + p2(d.getMinutes()) + '00';
const icsEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function calInfo(l) {
  const s = calStart(l), e = new Date(s.getTime() + 60 * 60000);
  return { s, e, title: l.name + (l.title ? ': ' + l.title : ''), rule: 'FREQ=WEEKLY;BYDAY=' + BYDAY[l.weekday],
    desc: 'Mathemagic Academy class' + (l.link ? '. Join: ' + l.link : '') };
}
function icsFor(list) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ev = list.map(l => { const i = calInfo(l); return ['BEGIN:VEVENT', 'UID:' + l.id + '@mathemagicacademy.netlify.app', 'DTSTAMP:' + stamp,
    'DTSTART:' + calFmt(i.s), 'DTEND:' + calFmt(i.e), 'RRULE:' + i.rule, 'SUMMARY:' + icsEsc(i.title), 'DESCRIPTION:' + icsEsc(i.desc),
    ...(l.link ? ['LOCATION:' + icsEsc(l.link)] : []),
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Class starts in 15 minutes', 'TRIGGER:-PT15M', 'END:VALARM', 'END:VEVENT'].join('\r\n'); });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mathemagic Academy//Classes//EN', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].join('\r\n') + '\r\n';
}
function downloadIcs(list, name) {
  const url = URL.createObjectURL(new Blob([icsFor(list)], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function calClick(e) {
  if (e.target.tagName !== 'BUTTON') return;
  const t = e.target.dataset;
  if (t.icsall) {
    if (!calLessons.length) return;
    downloadIcs(calLessons, 'mathemagic-classes.ics'); say('Calendar file downloaded. Open it to add your classes with a 15-minute reminder.', true);
  } else if (t.ics) {
    const l = calLessons.find(x => x.id === t.ics); if (!l) return;
    downloadIcs([l], 'mathemagic-class.ics'); say('Calendar file downloaded. Open it to add this class with a 15-minute reminder.', true);
  } else if (t.gcal) {
    const l = calLessons.find(x => x.id === t.gcal); if (!l) return;
    const i = calInfo(l), enc = encodeURIComponent;
    window.open('https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + enc(i.title) + '&dates=' + calFmt(i.s) + '/' + calFmt(i.e) +
      '&details=' + enc(i.desc) + (l.link ? '&location=' + enc(l.link) : '') + '&recur=' + enc('RRULE:' + i.rule), '_blank', 'noopener');
  }
}
$('lessonList').addEventListener('click', calClick);
$('mine').addEventListener('click', calClick);
