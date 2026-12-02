/* Dark mode button + install support */
(function () {
  const root = document.documentElement;
  const btn = document.getElementById('themeBtn');
  function paint() { if (btn) btn.textContent = root.dataset.theme === 'dark' ? 'Light mode' : 'Dark mode'; }
  paint();
  if (btn) btn.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
    paint();
  });

  let deferred = null;
  const inst = document.getElementById('installBtn');
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); deferred = e;
    if (inst) inst.classList.remove('hidden');
  });
  if (inst) inst.addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt(); await deferred.userChoice; deferred = null; inst.classList.add('hidden');
  });
  window.addEventListener('appinstalled', () => { if (inst) inst.classList.add('hidden'); });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }
})();
