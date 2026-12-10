// ============================================================
//  levelup.js — интерфейс «уровень пройден»
// ============================================================
(function () {
  'use strict';

  const nextLevel = Session.get('nextLevel', 2);
  const score     = Session.get('score', 0);
  const lines     = Session.get('lines', 0);

  document.getElementById('lu-level').textContent = nextLevel;
  document.getElementById('lu-score').textContent = score;
  document.getElementById('lu-lines').textContent = lines;
  document.getElementById('lu-sub').textContent   = 'Переход на уровень ' + nextLevel;

  const goals = Session.get('lastGoals', []);
  const goalsHost = document.getElementById('lu-goals');

  if (Array.isArray(goals) && goals.length) {
    goals.forEach(g => {
      const div = document.createElement('div');
      div.className = 'goal-item goal-item--done';

      const img = document.createElement('img');
      img.className = 'goal-item__icon';
      img.src = BLOCK_SRC[g.type - 1];
      img.alt = BLOCK_NAMES[g.type] || '';

      const name = document.createElement('span');
      name.textContent = BLOCK_NAMES[g.type] || '—';

      const count = document.createElement('span');
      count.className = 'goal-item__count';
      const got = (g.got != null) ? g.got : g.need;
      count.textContent = got + '/' + g.need;

      div.append(img, name, count);
      goalsHost.append(div);
    });
  } else {
    const p = document.createElement('p');
    p.style.color = '#8291b3';
    p.style.fontSize = '13px';
    p.textContent = 'Все цели уровня выполнены.';
    goalsHost.append(p);
  }

  const btn = document.getElementById('btn-continue');

  function waitForClick(el) {
    return new Promise(resolve => {
      el.addEventListener('click', function h(ev) {
        el.removeEventListener('click', h);
        resolve(ev);
      });
    });
  }

  (async function () {
    const ev = await waitForClick(btn);
    window.dispatchEvent(new CustomEvent('bremen:continue', {
      detail: { level: nextLevel, ts: ev.timeStamp }
    }));
    setTimeout(() => { window.location.href = 'pole.html'; }, 30);
  })();

  const statsBox = document.querySelector('.levelup__stats');
  if (statsBox) {
    const firstRow = statsBox.firstElementChild;
    if (firstRow) {
      const clone = firstRow.cloneNode(true);
      clone.setAttribute('data-first', 'true');
      if (clone.children.length === 2) {
        clone.children[1].style.fontWeight = '700';
      }
      firstRow.parentNode.replaceChild(clone, firstRow);
    }
  }
})();