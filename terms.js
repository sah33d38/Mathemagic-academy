/* Stage 12F: fees per term (owner, Fees tab). Loaded after tools.js. */
(function () {
  const soft = 'background:var(--soft);color:var(--head);box-shadow:none;margin-top:8px';
  let known = [];

  async function loadTerms() {
    const { data } = await db.from('term_fees').select('term');
    known = Array.from(new Set((data || []).map(r => r.term))).sort();
    if (SET.term && !known.includes(SET.term)) known.unshift(SET.term);
    $('tTerms').innerHTML = known.map(t => `<option value="${esc(t)}">`).join('');
    // payment form: term list, current term preselected (reset() brings it back)
    $('fTerm').innerHTML = '<option value="">Term (optional)</option>' + known.map(t => `<option value="${esc(t)}"${t === SET.term ? ' selected' : ''}>${esc(t)}</option>`).join('');
    if (SET.term && !$('tTerm').value) $('tTerm').value = SET.term;
  }
  function fillSelects() {
    const act = students.filter(s => s.status === 'active');
    $('tStudent').innerHTML = act.map(s => `<option value="${esc(s.id)}">${esc(s.full_name)}</option>`).join('');
    $('tClass').innerHTML = '<option value="">Whole class...</option>' + classes.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  }

  // total fee of a student = all term fees added together (keeps the old balance list working)
  async function syncTotals(ids) {
    const { data, error } = await db.from('term_fees').select('student_id, amount').in('student_id', ids);
    if (error) throw new Error(error.message);
    const sum = {}; (data || []).forEach(r => sum[r.student_id] = (sum[r.student_id] || 0) + Number(r.amount));
    const list = ids.filter(id => id in sum);
    for (let i = 0; i < list.length; i += 20) {
      await Promise.all(list.slice(i, i + 20).map(id => db.from('students').update({ fee_due: sum[id] }).eq('id', id)));
    }
    await loadStudents(); loadBalances();
  }

  async function showList() {
    const sid = $('tStudent').value; if (!sid) { $('tList').innerHTML = ''; return; }
    const [f, p] = await Promise.all([db.from('term_fees').select('*').eq('student_id', sid).order('created_at'),
      db.from('payments').select('amount, term').eq('student_id', sid).eq('status', 'valid')]);
    if (f.error || p.error) { say('Could not load: ' + (f.error || p.error).message); return; }
    const paid = {}; let other = 0; const terms = new Set((f.data || []).map(x => x.term));
    (p.data || []).forEach(x => { if (x.term && terms.has(x.term)) paid[x.term] = (paid[x.term] || 0) + Number(x.amount); else other += Number(x.amount); });
    let fee = 0, pd = other;
    const rows = (f.data || []).map(x => { const a = Number(x.amount), q = paid[x.term] || 0; fee += a; pd += q;
      return `<div class="item"><b>${esc(x.term)}</b><span class="tag ${a - q > 0 ? '' : 'off'}">${a - q > 0 ? 'Owes ' + money(a - q) : 'Paid up'}</span>
        <small>Fee ${money(a)} \u00B7 Paid ${money(q)}</small><div class="acts"><button class="del" data-delterm="${esc(x.id)}">Delete</button></div></div>`; }).join('');
    $('tList').innerHTML = (rows || '<p class="empty">No term fees set for this student yet.</p>')
      + (other ? `<div class="item"><b>Other payments</b><small>${money(other)} paid with no matching term (older payments)</small></div>` : '')
      + (rows ? `<p class="msg ok">Total fee ${money(fee)} \u00B7 Total paid ${money(pd)} \u00B7 Balance ${money(fee - pd)}</p>` : '');
  }

  function readForm() {
    const term = $('tTerm').value.trim(), amt = Number($('tAmount').value);
    if (!term) { say('Type the term, e.g. 1st term 2026/2027.'); return null; }
    if (!(amt >= 0) || $('tAmount').value === '') { say('Enter the fee for this term.'); return null; }
    return { term, amt };
  }
  $('tSave').addEventListener('click', async () => {
    const sid = $('tStudent').value, v = readForm(); if (!sid || !v) return;
    const { error } = await db.from('term_fees').upsert({ student_id: sid, term: v.term, amount: v.amt }, { onConflict: 'student_id,term' });
    if (error) { say('Could not save: ' + error.message); return; }
    try { await syncTotals([sid]); } catch (e) { say(e.message); return; }
    say('Term fee saved.', true); loadTerms(); showList();
  });
  $('tApply').addEventListener('click', async () => {
    const cid = $('tClass').value, v = readForm(); if (!cid) { say('Choose the class first.'); return; } if (!v) return;
    const ids = students.filter(s => s.class_id === cid && s.status === 'active').map(s => s.id);
    if (!ids.length) { say('That class has no active students.'); return; }
    if (!confirm(`Set ${v.term} fee of ${money(v.amt)} for all ${ids.length} active student(s) in ${clsName(cid)}? This replaces any fee already set for that term.`)) return;
    const { error } = await db.from('term_fees').upsert(ids.map(id => ({ student_id: id, term: v.term, amount: v.amt })), { onConflict: 'student_id,term' });
    if (error) { say('Could not save: ' + error.message); return; }
    try { await syncTotals(ids); } catch (e) { say(e.message); return; }
    say('Term fee set for ' + ids.length + ' student(s).', true); loadTerms(); showList();
  });
  $('tList').addEventListener('click', async e => {
    const id = e.target.dataset.delterm; if (!id) return;
    if (!confirm('Delete this term fee? Payments stay.')) return;
    const sid = $('tStudent').value;
    const { error } = await db.from('term_fees').delete().eq('id', id);
    if (error) { say('Could not delete: ' + error.message); return; }
    try { await syncTotals([sid]); } catch (x) { say(x.message); }
    say('Deleted. If this was the last term fee, the old total fee stays as it was.', true); showList();
  });
  $('tStudent').addEventListener('change', showList);
  document.querySelector('[data-tab="fees"]').addEventListener('click', () => { fillSelects(); loadTerms(); showList(); });
})();
