// ============================================================
//  settings.js — экран настроек
// ============================================================
(function () {
  'use strict';

  window.addEventListener('error', e => {
    console.error('[settings error]', e.message, '@', e.filename, ':', e.lineno);
  });

  const statusEl = document.getElementById('status');
  let statusTimer = 0;
  function showStatus(msg) {
    if (!statusEl) return;
    statusEl.textContent = msg;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { statusEl.textContent = ''; }, 2200);
  }

  document.getElementById('btn-back').addEventListener('click', () => {
    if (document.referrer && history.length > 1) {
      history.back();
    } else {
      window.location.href = 'index.html';
    }
  });

  document.getElementById('btn-reset').addEventListener('click', () => {
    if (!window.confirm('Сбросить прогресс?')) return;
    try {
      Object.keys(localStorage)
        .filter(k => k.startsWith('bremen_'))
        .forEach(k => localStorage.removeItem(k));
    } catch (_) {}
    Session.clear();
    showStatus('Прогресс сброшен');
  });
})();