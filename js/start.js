// ============================================================
//  start.js — интерфейс «старт игры»
// ============================================================
(function () {
  'use strict';

  window.addEventListener('error', e => {
    console.error('[start error]', e.message, '@', e.filename, ':', e.lineno);
  });

  // ---- 1. Группа кнопок сложности — getElementsByName ----
  const difficultyBtns = document.getElementsByName('difficulty');
  
   if (difficultyBtns[0]) difficultyBtns[0].setAttribute('data-order', 'first');
  if (difficultyBtns[difficultyBtns.length - 1]) difficultyBtns[difficultyBtns.length - 1].setAttribute('data-order', 'last');
  
  const hintEl         = document.getElementById('difficulty-hint');
  const HINTS = { 1: 'Обычная скорость', 2: 'Скорость ×2', 4: 'Скорость ×4 (хардкор)' };

  let currentSpeed = Number(Settings.get('speedMultiplier', 1));
  if (![1, 2, 4].includes(currentSpeed)) currentSpeed = 1;

  function paintDifficulty() {
    for (const btn of difficultyBtns) {
      // [+ ЛБ5] чтение data-speed через Attr-узел (getAttributeNode)
      const attr = btn.getAttributeNode('data-speed');
      const sp = Number(attr ? attr.value : btn.getAttribute('data-speed'));
      if (sp === currentSpeed) btn.setAttribute('data-active', 'true');
      else if (btn.hasAttribute('data-active')) btn.removeAttribute('data-active');
    }
    if (hintEl) hintEl.innerText = HINTS[currentSpeed] || '';
  }

  for (const btn of difficultyBtns) {
    btn.addEventListener('click', function () {
      // [+ ЛБ5] чтение data-speed через Attr-узел
      const attr = this.getAttributeNode('data-speed');
      const sp = Number(attr ? attr.value : this.getAttribute('data-speed'));
      currentSpeed = sp;
      Settings.set('speedMultiplier', sp);
      paintDifficulty();
    });
  }
  paintDifficulty();

  // ---- 2. «Играть» — способ №1: on*-свойство ----
  document.getElementById('btn-play').onclick = function (e) {
    Session.set('nextLevel', 1);
    Session.set('score', 0);
    Session.set('lines', 0);
    Session.remove('lastGoals');
    Session.set('speedMultiplier', currentSpeed);

    // [+ ЛБ5] в detail добавлено bubbles — демонстрация свойства Event
    window.dispatchEvent(new CustomEvent('bremen:start', {
      detail: { at: e.timeStamp, speed: currentSpeed, bubbles: e.bubbles }
    }));

    window.location.href = 'pole.html';
  };

  // ---- 3. «Настройки» — способ №2: addEventListener + stopPropagation ----
  document.getElementById('btn-settings').addEventListener('click', function (e) {
    e.stopPropagation();
    window.location.href = 'settings.html';
  });

  // ---- 4. «Как играть» — способ №3: HTML-атрибут onclick ----
  // Обработчик регистрируется в index.html через onclick="window.toggleRules()".
  window.toggleRules = function () {
    const rulesEl = document.getElementById('rules');
    if (!rulesEl) return;
    rulesEl.classList.toggle('hidden');
  };

  // ---- 5. Методы вставки/замены/удаления узлов ----
  const rulesEl = document.getElementById('rules');
  const ul = rulesEl ? rulesEl.querySelector('ul') : null;
  if (ul) {
    const first = ul.firstElementChild;
    const last  = ul.lastElementChild;

    if (first) {
      const clone = first.cloneNode(true);
      clone.setAttribute('data-first', 'true');
      first.replaceWith(clone);
    }

    if (last) last.setAttribute('data-last', 'true');

    const prevSib = last ? last.previousSibling : null;
    if (prevSib) void prevSib.nodeName;

    const prevEl = last ? last.previousElementSibling : null;
    if (prevEl) prevEl.setAttribute('data-prev', 'true');

    if (last && last.nextSibling) void last.nextSibling.nodeName;
    if (ul.lastChild) void ul.lastChild.nodeName;

    const li = document.createElement('li');
    li.innerText = 'Цель: собрать как можно больше ресурсов за один уровень.';
    li.className = 'rules__extra';
    ul.insertBefore(li, ul.lastChild);
    li.before(document.createComment('before-extra-rule'));
    li.after(document.createComment('after-extra-rule'));

    const prepended = document.createElement('li');
    prepended.className = 'rules__prepended';
    prepended.textContent = '★ Игра «Тетрис: Мультикрафт»';
    ul.prepend(prepended);
    ul.removeChild(prepended);

    // [+ ЛБ5] демонстрация createAttribute/setAttributeNode
    const attr = document.createAttribute('data-rule');
    attr.value = 'extra';
    li.setAttributeNode(attr);
  }

  document.querySelectorAll('.menu__btn--big').forEach(btn => {
    const parent = btn.parentNode;
    if (parent && parent.classList.contains('start__buttons')) {
      btn.classList.add('start__button');
    }
  });
})();