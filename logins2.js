/* Stage 12B: add / reset / disable / remove logins inside the app (owner only).
   Talks to the Supabase Edge Function "bright-worker" (code title: manage-login). Loaded after app.js. */
(function () {
  const old = $('loginForm');
  const form = old.cloneNode(true);       // clone = drops the old Supabase-dashboard handler
  old.replaceWith(form);
  $('loginList').style.display = 'none';
  const box = $('loginAdmin');

  async function call(body) {
    const { data, error } = await db.functions.invoke('bright-worker', { body });
    if (error) {
      let msg = error.message || 'Something went wrong.';
      try { if (error.context && error.context.json) { const j = await error.context.json(); if (j && j.error) msg = j.error; } } catch (e) {}
      if (/Failed to send|NetworkError|fetch/i.test(msg)) msg = 'The login service is not set up yet (Edge Function bright-worker).';
      throw new Error(msg);
    }
    if (data && data.error) throw new Error(data.error);
    return data;
  }
  function genPass() {
    const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
    const a = new Uint32Array(10); crypto.getRandomValues(a);
    return Array.from(a, n => chars[n % chars.length]).join('');
  }
  function cred(email, pass, what) {
    return `<div style="background:var(--soft);border:1px dashed var(--pr);border-radius:14px;padding:12px;margin-top:10px;word-break:break-all">
      <b>${esc(what)}</b><br>Email: ${esc(email)}<br>Password: <b>${esc(pass)}</b>
      <div class="acts"><button type="button" data-copy="${esc('Mathemagic Academy login\nEmail: ' + email + '\nPassword: ' + pass + '\nWebsite: ' + location.origin)}">Copy details</button></div>
      <small style="display:block;color:var(--muted);margin-top:4px">Send these to the person. This password is only shown now.</small></div>`;
  }

  const role = $('gRole'), stu = $('gStudent');
  function syncRole() { stu.style.display = role.value === 'teacher' ? 'none' : ''; }
  role.addEventListener('change', syncRole); syncRole();
  $('gGen').addEventListener('click', () => { $('gPass').type = 'text'; $('gPass').value = genPass(); });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = form.querySelector('button[type=submit]'); btn.disabled = true;
    const email = $('gEmail').value.trim(), pass = $('gPass').value;
    try {
      await call({ action: 'create', email, name: $('gName').value.trim(), role: role.value, student_id: stu.value || null, password: pass });
      $('loginResult').innerHTML = cred(email, pass, 'Login created');
      form.reset(); $('gPass').type = 'password'; syncRole(); say('Login created.', true); loadAdmin();
    } catch (err) { $('loginResult').innerHTML = ''; say(err.message); }
    btn.disabled = false;
  });

  async function loadAdmin() {
    box.innerHTML = '<p class="empty">Loading logins...</p>';
    try {
      const { users } = await call({ action: 'list' });
      const order = { owner: 0, teacher: 1, parent: 2, student: 3 };
      users.sort((a, b) => (order[a.role] - order[b.role]) || String(a.full_name).localeCompare(String(b.full_name)));
      box.innerHTML = users.map(x => `<div class="item${x.disabled ? ' hid' : ''}"><b>${esc(x.full_name || 'User')}</b><span class="tag">${esc(x.role)}</span>${x.disabled ? '<span class="tag off">Disabled</span>' : ''}
        <small>${esc(x.email)}${x.student_id ? ' \u00B7 Student: ' + esc(stName(x.student_id)) : ''}</small>
        ${x.me || x.role === 'owner' ? '' : `<div class="acts">${x.role === 'parent' ? `<button data-act="children" data-id="${esc(x.id)}" data-name="${esc(x.full_name)}" data-student="${esc(x.student_id || '')}">Children</button>` : ''}<button data-act="reset" data-id="${esc(x.id)}" data-name="${esc(x.full_name)}" data-email="${esc(x.email)}">Reset password</button><button data-act="${x.disabled ? 'enable' : 'disable'}" data-id="${esc(x.id)}">${x.disabled ? 'Enable' : 'Disable'}</button><button class="del" data-act="remove" data-id="${esc(x.id)}" data-name="${esc(x.full_name)}">Remove</button></div>`}</div>`).join('') || '<p class="empty">No logins yet.</p>';
    } catch (err) { box.innerHTML = ''; say('Could not load logins: ' + err.message); }
  }

  box.addEventListener('click', async e => {
    const c = e.target.dataset.copy;
    if (c) { try { await navigator.clipboard.writeText(c); say('Copied.', true); } catch (x) { say('Could not copy. Select and copy the text by hand.'); } return; }
    const act = e.target.dataset.act; if (!act) return; if (act === 'children') return;
    const id = e.target.dataset.id, name = e.target.dataset.name || 'this person';
    try {
      if (act === 'reset') {
        const p = prompt('New password for ' + name + ' (at least 6 characters):', genPass());
        if (!p) return;
        await call({ action: 'reset', user_id: id, password: p });
        $('loginResult').innerHTML = cred(e.target.dataset.email, p, 'Password changed for ' + name);
        say('Password changed.', true); window.scrollTo(0, 0);
      } else if (act === 'remove') {
        if (!confirm('Remove the login of ' + name + '? They will no longer be able to log in. Their student record stays.')) return;
        await call({ action: 'remove', user_id: id }); say('Login removed.', true); loadAdmin();
      } else {
        await call({ action: act, user_id: id }); say(act === 'disable' ? 'Login disabled.' : 'Login enabled.', true); loadAdmin();
      }
    } catch (err) { say(err.message); }
  });

  document.querySelector('[data-tab="logins"]').addEventListener('click', () => { $('loginResult').innerHTML = ''; loadAdmin(); });
})();
