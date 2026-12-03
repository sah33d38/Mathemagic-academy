/* Stage 12E: one parent, several children.
   Parent: child chips on My page. Owner: "Children" button on a parent login. Loaded after app.js. */
(function () {
  /* ---------- parent side: switch child ---------- */
  const mine = $('mine'), appView = $('appView');
  let kids = null;
  async function ensureKids() {
    if (!me || me.role !== 'parent' || !mine || mine.querySelector('.kids')) return;
    if (kids === null) { const { data, error } = await db.rpc('my_children'); kids = error ? [] : (data || []); }
    if (kids.length < 2 || mine.querySelector('.kids')) return;
    const d = document.createElement('div'); d.className = 'kids';
    d.innerHTML = kids.map(k => `<button type="button" data-sid="${esc(k.student_id)}" class="${k.student_id === me.student_id ? 'on' : ''}">${esc(k.full_name)}</button>`).join('');
    mine.prepend(d);
  }
  new MutationObserver(ensureKids).observe(mine, { childList: true });
  new MutationObserver(() => { if (appView.classList.contains('hidden')) kids = null; }).observe(appView, { attributes: true, attributeFilter: ['class'] });
  mine.addEventListener('click', async e => {
    const b = e.target.closest('.kids button'); if (!b || b.dataset.sid === me.student_id) return;
    const { error } = await db.rpc('switch_child', { p_student: b.dataset.sid });
    if (error) { say('Could not switch: ' + error.message); return; }
    await loadProfile();
  });

  /* ---------- owner side: manage a parent's children ---------- */
  const ov = document.createElement('div');
  ov.className = 'overlay hidden'; ov.style.zIndex = '60';
  ov.innerHTML = '<div class="qwrap" style="max-width:460px;padding-top:40px"><div class="box"><h2 id="fmTitle"></h2><div id="fmList"></div><select id="fmSel"></select><button class="btn" type="button" id="fmAdd">Add this child</button><button class="btn" type="button" id="fmClose" style="background:var(--soft);color:var(--head);box-shadow:none;margin-top:8px">Close</button></div></div>';
  document.body.appendChild(ov);
  let pid = '', primary = '';
  const sName = id => { const s = students.find(x => x.id === id); return s ? s.full_name : 'Student'; };

  async function fmLoad() {
    const { data, error } = await db.from('parent_children').select('student_id').eq('parent_id', pid);
    if (error) { say('Could not load children: ' + error.message); return; }
    const ids = new Set((data || []).map(r => r.student_id)); if (primary) ids.add(primary);
    $('fmList').innerHTML = Array.from(ids).map(id => `<div class="item"><b>${esc(sName(id))}</b>${id === primary ? '<span class="tag">current</span>' : ''}
      ${id === primary ? '' : `<div class="acts"><button class="del" data-rm="${esc(id)}">Remove</button></div>`}</div>`).join('') || '<p class="empty">No children yet.</p>';
    $('fmSel').innerHTML = '<option value="">Choose a student to add</option>' + students.filter(s => s.status === 'active' && !ids.has(s.id))
      .map(s => `<option value="${esc(s.id)}">${esc(s.full_name)}</option>`).join('');
  }
  $('loginAdmin').addEventListener('click', e => {
    const b = e.target.closest('[data-act="children"]'); if (!b) return;
    pid = b.dataset.id; primary = b.dataset.student || '';
    $('fmTitle').textContent = 'Children of ' + (b.dataset.name || 'this parent');
    ov.classList.remove('hidden'); fmLoad();
  });
  $('fmClose').addEventListener('click', () => ov.classList.add('hidden'));
  $('fmAdd').addEventListener('click', async () => {
    const sid = $('fmSel').value; if (!sid) { say('Choose a student first.'); return; }
    const rows = [{ parent_id: pid, student_id: sid }];
    if (primary) rows.push({ parent_id: pid, student_id: primary });
    const { error } = await db.from('parent_children').upsert(rows, { onConflict: 'parent_id,student_id' });
    if (error) { say('Could not add: ' + error.message); return; }
    say('Child added. The parent will see a switch button on My page.', true); fmLoad();
  });
  $('fmList').addEventListener('click', async e => {
    const id = e.target.dataset.rm; if (!id) return;
    if (!confirm('Remove ' + sName(id) + ' from this parent?')) return;
    const { error } = await db.from('parent_children').delete().eq('parent_id', pid).eq('student_id', id);
    if (error) { say('Could not remove: ' + error.message); return; }
    fmLoad();
  });
})();
