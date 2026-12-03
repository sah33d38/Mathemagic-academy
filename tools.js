/* Stage 12D: bulk import students, promote a class, backup (CSV). Loaded after settings.js. */
(function () {
  const soft = 'background:var(--soft);color:var(--head);box-shadow:none;margin-top:8px';
  const clsName = id => { const c = classes.find(x => x.id === id); return c ? c.name : ''; };

  /* ---------- helpers ---------- */
  function parseLine(line) {
    if (line.includes('\t')) return line.split('\t').map(s => s.trim());
    const out = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === ',') { out.push(cur.trim()); cur = ''; }
      else cur += c;
    }
    out.push(cur.trim()); return out;
  }
  function cleanPhone(p) {
    p = String(p || '').trim(); if (!p) return null;
    const d = p.replace(/[^\d]/g, '');
    if (/^[789]\d{9}$/.test(d)) return '0' + d;   // Excel drops the leading 0
    return p.slice(0, 30);
  }

  /* ---------- bulk import ---------- */
  const impBox = $('impBox');
  function fillClassSelects2() {
    const opts = classes.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
    $('impClass').innerHTML = '<option value="">Choose the class for these students</option>' + opts;
    $('prFrom').innerHTML = '<option value="">Promote from...</option>' + opts;
    $('prTo').innerHTML = '<option value="">Move them to...</option>' + opts + '<option value="__grad">Graduated (mark inactive)</option>';
  }
  let pending = [];
  $('impFile').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    $('impText').value = await f.text(); e.target.value = ''; $('impOut').innerHTML = ''; $('impGo').classList.add('hidden');
  });
  $('impPreview').addEventListener('click', () => {
    pending = []; $('impGo').classList.add('hidden');
    const cid = $('impClass').value;
    if (!cid) { $('impOut').innerHTML = '<p class="msg">Choose the class first.</p>'; return; }
    const have = new Set(students.filter(s => s.class_id === cid).map(s => s.full_name.trim().toLowerCase()));
    let blank = 0, dup = 0;
    $('impText').value.split(/\r?\n/).forEach((line, i) => {
      if (!line.trim()) { blank++; return; }
      const c = parseLine(line), name = (c[0] || '').replace(/\s+/g, ' ').trim().slice(0, 120);
      if (!name) { blank++; return; }
      if (i === 0 && /^(student\s*)?(full\s*)?name$/i.test(name)) return;      // header row
      const key = name.toLowerCase();
      if (have.has(key)) { dup++; return; }
      have.add(key);
      pending.push({ full_name: name, class_id: cid, parent_name: (c[1] || '').trim().slice(0, 120) || null, parent_phone: cleanPhone(c[2]) });
    });
    if (pending.length > 500) { $('impOut').innerHTML = '<p class="msg">Too many at once (' + pending.length + '). Import 500 or fewer at a time.</p>'; pending = []; return; }
    $('impOut').innerHTML = `<p><b>${pending.length}</b> new student(s) ready for <b>${esc(clsName(cid))}</b>. ${dup} skipped (already in this class). ${blank} blank line(s) ignored.</p>`
      + pending.slice(0, 5).map(r => `<small style="display:block">${esc(r.full_name)}${r.parent_name ? ' \u00B7 ' + esc(r.parent_name) : ''}${r.parent_phone ? ' \u00B7 ' + esc(r.parent_phone) : ''}</small>`).join('')
      + (pending.length > 5 ? '<small>...and more</small>' : '');
    if (pending.length) $('impGo').classList.remove('hidden');
  });
  $('impGo').addEventListener('click', async () => {
    if (!pending.length) return;
    $('impGo').disabled = true;
    for (let i = 0; i < pending.length; i += 100) {
      const { error } = await db.from('students').insert(pending.slice(i, i + 100));
      if (error) { say('Import stopped: ' + error.message + ' (some students may already be added; check the list).'); $('impGo').disabled = false; await loadStudents(); return; }
    }
    const n = pending.length; pending = [];
    $('impText').value = ''; $('impOut').innerHTML = ''; $('impGo').classList.add('hidden'); $('impGo').disabled = false;
    await loadStudents(); say(n + ' student(s) imported.', true);
  });

  /* ---------- promote a class (owner) ---------- */
  const prBox = $('prBox');
  function prCount() {
    const f = $('prFrom').value; return f ? students.filter(s => s.class_id === f && s.status === 'active').length : 0;
  }
  function prInfo() {
    const f = $('prFrom').value, t = $('prTo').value;
    $('prOut').textContent = f ? prCount() + ' active student(s) in ' + clsName(f) + (t ? ' will be moved.' : '.') : '';
  }
  $('prFrom').addEventListener('change', prInfo); $('prTo').addEventListener('change', prInfo);
  $('prGo').addEventListener('click', async () => {
    const f = $('prFrom').value, t = $('prTo').value;
    if (!f || !t) { say('Choose both classes.'); return; }
    if (f === t) { say('Choose two different classes.'); return; }
    const n = prCount(); if (!n) { say('There are no active students in that class.'); return; }
    const grad = t === '__grad';
    if (!confirm(grad ? `Mark all ${n} active student(s) of ${clsName(f)} as inactive (graduated)?` : `Move all ${n} active student(s) from ${clsName(f)} to ${clsName(t)}?`)) return;
    const patch = grad ? { status: 'inactive' } : { class_id: t };
    const { data, error } = await db.from('students').update(patch).eq('class_id', f).eq('status', 'active').select('id');
    if (error) { say('Could not promote: ' + error.message); return; }
    await loadStudents(); prInfo();
    say((data ? data.length : n) + ' student(s) ' + (grad ? 'marked graduated.' : 'moved to ' + clsName(t) + '.'), true);
  });

  document.querySelector('[data-tab="students"]').addEventListener('click', () => {
    fillClassSelects2(); prBox.classList.toggle('hidden', !isOwner());
  });
  impBox.addEventListener('toggle', fillClassSelects2);

  /* ---------- backup (owner, in Settings) ---------- */
  async function all(table, order) {
    let rows = [], from = 0;
    for (;;) {
      const { data, error } = await db.from(table).select('*').order(order, { ascending: true }).range(from, from + 999);
      if (error) throw new Error(table + ': ' + error.message);
      rows = rows.concat(data || []); if (!data || data.length < 1000) break; from += 1000;
    }
    return rows;
  }
  function cell(v) {
    if (v == null) return '';
    let s = String(v);
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;   // stops spreadsheet formula tricks
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function saveCsv(name, head, rows) {
    const text = '\uFEFF' + [head.join(','), ...rows.map(r => r.map(cell).join(','))].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    a.download = 'mathemagic-' + name + '-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  async function exportOne(kind) {
    const st = await all('students', 'full_name');
    const sName = {}; st.forEach(s => sName[s.id] = s.full_name);
    if (kind === 'students') saveCsv('students', ['Name', 'Class', 'Parent name', 'Parent phone', 'Status', 'Total fee'],
      st.map(s => [s.full_name, clsName(s.class_id), s.parent_name, s.parent_phone, s.status, s.fee_due]));
    else if (kind === 'payments') saveCsv('payments', ['Receipt no', 'Student', 'Amount', 'Method', 'Note', 'Date', 'Status', 'Void reason', 'Term'],
      (await all('payments', 'receipt_no')).map(p => [p.receipt_no, sName[p.student_id], p.amount, p.method, p.note, p.paid_at, p.status, p.void_reason, p.term]));
    else if (kind === 'results') saveCsv('results', ['Student', 'Subject', 'Type', 'Score', 'Out of', 'Term', 'Date'],
      (await all('results', 'created_at')).map(r => [sName[r.student_id], r.subject, r.kind, r.score, r.max_score, r.term, r.created_at]));
    else if (kind === 'attendance') saveCsv('attendance', ['Date', 'Class', 'Student', 'Present'],
      (await all('attendance', 'day')).map(a => [a.day, clsName(a.class_id), sName[a.student_id], a.present ? 'Yes' : 'No']));
    else if (kind === 'quizzes') {
      const qz = {}; (await all('quizzes', 'created_at')).forEach(q => qz[q.id] = q.title);
      saveCsv('quiz-scores', ['Quiz', 'Student', 'Score', 'Out of', 'Date'],
        (await all('quiz_attempts', 'taken_at')).map(a => [qz[a.quiz_id], sName[a.student_id], a.score, a.total, a.taken_at]));
    }
  }
  $('bkBox').addEventListener('click', async e => {
    const k = e.target.dataset.bk; if (!k) return;
    const kinds = k === 'all' ? ['students', 'payments', 'results', 'attendance', 'quizzes'] : [k];
    e.target.disabled = true; say('Preparing the download...', true);
    try {
      for (const x of kinds) { await exportOne(x); await new Promise(r => setTimeout(r, 600)); }
      say('Backup downloaded. Keep the files somewhere safe (Google Drive).', true);
    } catch (err) { say('Backup failed: ' + err.message); }
    e.target.disabled = false;
  });
})();
