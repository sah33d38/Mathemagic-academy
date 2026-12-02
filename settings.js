/* Stage 12C: Settings tab (owner), forgot password, change password. Loaded after app.js. */
(function () {
  const clean = v => String(v == null ? '' : v).trim();

  /* ---------- academy settings ---------- */
  function apply() {
    document.title = SET.name;
    const h1 = document.querySelector('#loginView h1'); if (h1) h1.textContent = SET.name;
    const tg = document.querySelector('#loginView .tagline'); if (tg) tg.textContent = SET.tagline;
    const bb = document.querySelector('.top .brand b'); if (bb) bb.textContent = SET.name;
    const rt = $('rTerm'); if (rt && !rt.value && SET.term) rt.value = SET.term;
    $('sName').value = SET.name; $('sTagline').value = SET.tagline; $('sSlogan').value = SET.slogan;
    $('sPhone').value = SET.phone; $('sAddress').value = SET.address; $('sTerm').value = SET.term;
  }
  async function load() {
    const { data } = await db.from('settings').select('*').eq('id', 1).maybeSingle();
    if (data) {
      if (clean(data.academy_name)) SET.name = clean(data.academy_name);
      if (clean(data.tagline)) SET.tagline = clean(data.tagline);
      if (clean(data.slogan)) SET.slogan = clean(data.slogan);
      SET.phone = clean(data.phone); SET.address = clean(data.address); SET.term = clean(data.current_term);
    }
    apply();
  }
  $('setForm').addEventListener('submit', async e => {
    e.preventDefault();
    const row = { academy_name: clean($('sName').value), tagline: clean($('sTagline').value), slogan: clean($('sSlogan').value),
      phone: clean($('sPhone').value), address: clean($('sAddress').value), current_term: clean($('sTerm').value), updated_at: new Date().toISOString() };
    if (!row.academy_name) { say('Enter the academy name.'); return; }
    const { error } = await db.from('settings').update(row).eq('id', 1);
    if (error) { say('Could not save settings: ' + error.message); return; }
    await load(); say('Settings saved. Receipts, report cards and reminders now use them.', true);
  });

  // Settings tab: owner only (mirrors the owner-only Logins tab); shown/hidden with the other tabs
  const lt = $('loginsTab'), st = $('settingsTab');
  const mirror = () => st.classList.toggle('hidden', lt.classList.contains('hidden'));
  new MutationObserver(mirror).observe(lt, { attributes: true, attributeFilter: ['class'] }); mirror();
  document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => $('tab-settings').classList.toggle('hidden', t.dataset.tab !== 'settings')));

  /* ---------- change password (everyone) + forgot password ---------- */
  const ov = document.createElement('div');
  ov.className = 'overlay hidden'; ov.style.zIndex = '60';
  ov.innerHTML = `<div class="qwrap" style="max-width:420px;padding-top:40px"><form id="pwForm" class="box"><h2>Set a new password</h2>
    <input id="pw1" type="password" placeholder="New password (at least 6 characters)" autocomplete="new-password" minlength="6" required>
    <input id="pw2" type="password" placeholder="Type it again" autocomplete="new-password" minlength="6" required>
    <button class="btn" type="submit">Save password</button>
    <button class="btn" type="button" id="pwCancel" style="background:var(--soft);color:var(--head);box-shadow:none;margin-top:8px">Cancel</button>
    <p id="pwMsg" class="msg"></p></form></div>`;
  document.body.appendChild(ov);
  const pwMsg = (t, ok) => { const m = $('pwMsg'); m.textContent = t; m.className = 'msg' + (ok ? ' ok' : ''); };
  function openPw() { $('pwForm').reset(); pwMsg(''); ov.classList.remove('hidden'); }
  function closePw() { ov.classList.add('hidden'); }
  $('pwBtn').addEventListener('click', openPw);
  $('pwCancel').addEventListener('click', closePw);
  $('pwForm').addEventListener('submit', async e => {
    e.preventDefault();
    if ($('pw1').value !== $('pw2').value) { pwMsg('The two passwords do not match.'); return; }
    const { error } = await db.auth.updateUser({ password: $('pw1').value });
    if (error) { pwMsg(error.message); return; }
    pwMsg('Password changed.', true); setTimeout(closePw, 1200);
  });
  db.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') setTimeout(openPw, 300); });

  $('forgotBtn').addEventListener('click', async () => {
    const m = $('loginMsg'), email = $('email').value.trim();
    if (!email) { m.className = 'msg'; m.textContent = 'Type your email above first.'; return; }
    const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    m.className = error ? 'msg' : 'msg ok';
    m.textContent = error ? 'Could not send: ' + error.message : 'If this email has a login, a reset link has been sent. No email? Ask the academy to reset your password.';
  });

  load();
})();
