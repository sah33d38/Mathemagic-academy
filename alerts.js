/* Stage 12E: notification badges.
   Staff: red numbers on the Q&A and Discuss tiles. Student/parent: "New since your last visit" card. Loaded after app.js and nav.js. */
(function () {
  const mine = $('mine'), appView = $('appView');
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const uid = async () => { const { data } = await db.auth.getUser(); return data && data.user ? data.user.id : null; };
  const isStaffRole = () => me && (me.role === 'owner' || me.role === 'teacher');
  async function cnt(table, col, iso) {
    const { count, error } = await db.from(table).select('id', { count: 'exact', head: true }).gt(col, iso);
    return error ? 0 : (count || 0);
  }

  /* ---------- staff: tile badges ---------- */
  async function staffRefresh() {
    if (!isStaffRole() || !window.setTileBadge) return;
    const u = await uid(); if (!u) return;
    const q = await db.from('questions').select('id', { count: 'exact', head: true }).is('answered_at', null);
    setTileBadge('qa', q.error ? 0 : (q.count || 0));
    const key = 'mma_disc_' + u; let seen = ls.get(key);
    if (!seen) { seen = new Date().toISOString(); ls.set(key, seen); }
    setTileBadge('discuss', (await cnt('discussions', 'created_at', seen)) + (await cnt('discussion_replies', 'created_at', seen)));
  }
  const discTab = document.querySelector('[data-tab="discuss"]');
  if (discTab) discTab.addEventListener('click', async () => {
    const u = await uid(); if (u) ls.set('mma_disc_' + u, new Date().toISOString());
    if (window.setTileBadge) setTileBadge('discuss', 0);
  });
  new MutationObserver(() => { if (!appView.classList.contains('hidden')) setTimeout(staffRefresh, 400); }).observe(appView, { attributes: true, attributeFilter: ['class'] });
  $('secBack').addEventListener('click', () => setTimeout(staffRefresh, 600));
  window.addEventListener('popstate', () => setTimeout(staffRefresh, 600));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) staffRefresh(); });

  /* ---------- student / parent: "new since your last visit" ---------- */
  let cache = {}, busy = false;
  const parts = [['posts', 'created_at', 'Board post', 'Board posts'], ['recordings', 'created_at', 'class recording', 'class recordings'],
    ['questions', 'answered_at', 'new answer', 'new answers'], ['quizzes', 'created_at', 'quiz', 'quizzes'],
    ['discussions', 'created_at', 'discussion post', 'discussion posts'], ['discussion_replies', 'created_at', 'discussion reply', 'discussion replies']];
  async function ensureNews() {
    if (busy || !me || isStaffRole() || !mine || mine.querySelector('.news')) return;
    busy = true;
    try {
      const u = await uid(); if (!u) return;
      const key = 'mma_seen_' + u + '_' + (me.student_id || '');
      if (!(key in cache)) {
        const seen = ls.get(key); ls.set(key, new Date().toISOString());
        let html = '';
        if (seen) {
          const res = await Promise.all(parts.map(p => cnt(p[0], p[1], seen)));
          const list = parts.map((p, i) => res[i] ? res[i] + ' ' + (res[i] > 1 ? p[3] : p[2]) : '').filter(Boolean);
          if (list.length) html = '<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:#e53935;margin-right:8px"></span><b>New since your last visit</b><small style="display:block;margin-top:4px">' + esc(list.join(' \u00B7 ')) + '</small>';
        }
        cache[key] = html;
      }
      if (cache[key] && !mine.querySelector('.news')) {
        const d = document.createElement('div'); d.className = 'box news'; d.innerHTML = cache[key];
        const k = mine.querySelector('.kids'); if (k) k.after(d); else mine.prepend(d);
      }
    } finally { busy = false; }
  }
  new MutationObserver(ensureNews).observe(mine, { childList: true });
  new MutationObserver(() => { if (appView.classList.contains('hidden')) cache = {}; }).observe(appView, { attributes: true, attributeFilter: ['class'] });
})();
