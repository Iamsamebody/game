// ============================================================
//  game.js — основной игровой интерфейс (без canvas)
// ============================================================
(function () {
  'use strict';

  window.addEventListener('error', e => {
    console.error('[game error]', e.message, '@', e.filename, ':', e.lineno);
  });

  // ---------- Константы ----------
  // [+ ЛБ5] COLS/ROWS изменяемы — поддерживают расширение поля
  let COLS = 10;
  let ROWS = 20;

  const SHAPES = {
    I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
    O: [[1,1],[1,1]],
    T: [[0,1,0],[1,1,1],[0,0,0]],
    S: [[0,1,1],[1,1,0],[0,0,0]],
    Z: [[1,1,0],[0,1,1],[0,0,0]],
    J: [[0,1,0],[0,1,0],[0,1,1]],
    L: [[0,0,1],[0,0,1],[0,1,1]],
  };
  const SHAPE_KEYS = Object.keys(SHAPES);
  const DIRS_4 = [[-1,0],[1,0],[0,-1],[0,1]];

  // ---------- DOM-ссылки ----------
  const boardEl      = document.getElementById('board');
  const nextEl       = document.getElementById('next');
  const overlay      = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlay-title');
  const overlayText  = document.getElementById('overlay-text');
  const overlayBtn   = document.getElementById('overlay-restart');
  const scoreEl      = document.getElementById('score');
  const linesEl      = document.getElementById('lines');
  const levelEl      = document.getElementById('level');
  const speedEl      = document.getElementById('speed');
  const goalsEl      = document.getElementById('goals-list');
  const housesEl     = document.getElementById('houses');
  const musicBtn     = document.getElementById('music-toggle');
  const sfxBtn       = document.getElementById('sfx-toggle');

  // ---------- Состояние ----------
  let cells = [];
  let nextCells = [];
  let field, reacted;
  let current, nextPiece;
  let gameOver, paused;
  let score, lines, level;
  let dropCounter, dropInterval, lastTime;
  let goals = [];
  let levelComplete = false;
  let speedMultiplier = 1;
  let overlayAction = null;

  // [+ ЛБ5] банк домов и звук
  let housesBank = 0;
  const HOUSES_PER_EXPAND = 3;
  const MAX_COLS = 14;
  const MAX_ROWS = 24;
  let sfxOn = Settings.get('sfxEnabled', true);

  // ============================================================
  //  ОВЕРЛЕЙ
  // ============================================================
  overlayBtn.addEventListener('click', () => {
    if (typeof overlayAction === 'function') {
      const fn = overlayAction;
      overlayAction = null;
      try { fn(); } catch (err) { console.error('[overlay] action threw:', err); }
    }
  });

  function showOverlay(title, text, btnText, onClick) {
    overlayTitle.textContent = title;
    overlayText.textContent  = text;
    overlayBtn.textContent   = btnText;
    overlayAction            = onClick;
    overlay.classList.remove('overlay--hidden');
  }
  function hideOverlay() { overlay.classList.add('overlay--hidden'); }

  overlay.addEventListener('transitionstart',  e => {
    if (e.target === overlay) overlay.dataset.transitioning = '1';
  });
  overlay.addEventListener('transitionend',    e => {
    if (e.target === overlay) delete overlay.dataset.transitioning;
  });
  overlay.addEventListener('transitioncancel', e => {
    if (e.target === overlay) delete overlay.dataset.transitioning;
  });

  // ============================================================
  //  ПОСТРОЕНИЕ СЕТОК
  // ============================================================
  function buildBoard() {
    boardEl.style.setProperty('--cols', COLS);
    boardEl.style.setProperty('--rows', ROWS);

    const frag = document.createDocumentFragment();
    cells = [];
    for (let r = 0; r < ROWS; r++) {
      const row = [];
      for (let c = 0; c < COLS; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.id = 'cell-' + r + '-' + c;
        cell.setAttribute('data-row', r);
        cell.setAttribute('data-col', c);
        cell.addEventListener('animationstart', onCellAnimationStart);
        cell.addEventListener('animationend',   onCellAnimationEnd);
        frag.appendChild(cell);
        row.push(cell);
      }
      cells.push(row);
    }
    while (boardEl.firstChild) boardEl.firstChild.remove();
    boardEl.appendChild(frag);
  }

  function buildNext() {
    const frag = document.createDocumentFragment();
    nextCells = [];
    for (let r = 0; r < 4; r++) {
      const row = [];
      for (let c = 0; c < 4; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell cell--small';
        frag.appendChild(cell);
        row.push(cell);
      }
      nextCells.push(row);
    }
    while (nextEl.firstChild) nextEl.firstChild.remove();
    nextEl.appendChild(frag);
  }

  // ---------- Ячейки ----------
  function setCellContent(el, blockType) {
    const oldImg  = el.firstElementChild;
    const oldType = el.hasAttribute('data-block-type')
      ? Number(el.getAttribute('data-block-type'))
      : 0;

    if (oldType === blockType && oldImg) return;

    if (!blockType) {
      if (oldImg) oldImg.remove();
      el.classList.remove('cell--filled', 'cell--missing');
      el.removeAttribute('data-block-type');
      return;
    }

    const src = BLOCK_SRC[blockType - 1];

    if (oldImg && oldImg.tagName === 'IMG') {
      oldImg.src = src;
      oldImg.alt = BLOCK_NAMES[blockType] || '';
    } else {
      if (oldImg) oldImg.remove();
      const img = document.createElement('img');
      img.className = 'cell__img';
      img.alt = BLOCK_NAMES[blockType] || '';
      img.draggable = false;
      img.addEventListener('error', () => {
        console.warn('Не загрузился спрайт:', img.src);
        el.classList.add('cell--missing');
      });
      img.addEventListener('load', () => {
        el.classList.remove('cell--missing');
      });
      img.src = src;
      el.append(img);
    }

    let attr = el.getAttributeNode('data-block-type');
    if (!attr) {
      attr = el.ownerDocument.createAttribute('data-block-type');
      el.setAttributeNode(attr);
    }
    attr.value = String(blockType);

    el.classList.add('cell--filled');
    el.classList.remove('cell--missing');
  }

  function glowCell(r, c, color) {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return;
    const el = cells[r][c];
    el.style.setProperty('--glow-color', color);
    el.classList.add('glow');
  }

  function onCellAnimationStart(e) {
    if (e.animationName === 'cell-glow') e.target.dataset.animating = '1';
  }
  function onCellAnimationEnd(e) {
    if (e.animationName === 'cell-glow') {
      delete e.target.dataset.animating;
      e.target.classList.remove('glow');
      e.target.style.removeProperty('--glow-color');
    }
  }

  // ============================================================
  //  ЦЕЛИ УРОВНЯ
  // ============================================================
  function generateGoals(levelNum) {
    const pool = [
      { type: B_TREE,   need: 3 + levelNum },
      { type: B_TOOLS,  need: 2 + levelNum },
      { type: B_SPROUT, need: 2 + levelNum },
      { type: B_WATER,  need: 3 + levelNum },
      { type: B_WHEAT,  need: 2 + Math.floor(levelNum / 2) },
      { type: B_FLOUR,  need: 1 + Math.floor(levelNum / 3) },
      { type: B_DOUGH,  need: 1 + Math.floor(levelNum / 3) },
      { type: B_COAL,   need: 2 + levelNum },
      { type: B_BREAD,  need: 1 + Math.floor(levelNum / 4) },
      { type: B_HOUSE,  need: 1 + Math.floor(levelNum / 2) },
    ];
    const count = Math.min(3 + Math.floor(levelNum / 2), 6);
    const shuffled = pool.slice().sort(() => Math.random() - 0.5);
    goals = shuffled.slice(0, count).map(g => ({ ...g, got: 0 }));
  }

  function renderGoals() {
    while (goalsEl.firstChild) goalsEl.firstChild.remove();

    goals.forEach(goal => {
      const done = goal.got >= goal.need;
      const div = document.createElement('div');
      div.className = 'goal-item' + (done ? ' goal-item--done' : '');

      const img = document.createElement('img');
      img.className = 'goal-item__icon';
      img.src = BLOCK_SRC[goal.type - 1];
      img.alt = BLOCK_NAMES[goal.type];

      const name = document.createElement('span');
      name.textContent = BLOCK_NAMES[goal.type];

      const count = document.createElement('span');
      count.className = 'goal-item__count';
      count.textContent = goal.got + '/' + goal.need;

      div.append(img, name, count);
      goalsEl.append(div);
    });
  }

  function checkGoals() {
    const allDone = goals.every(g => g.got >= g.need);
    if (allDone && !levelComplete) {
      levelComplete = true;
      paused = true;

      // [+ ЛБ5] в detail добавлено speed
      window.dispatchEvent(new CustomEvent('bremen:levelup', {
        detail: {
          level, score, lines,
          goals: goals.map(g => ({ type: g.type, need: g.need })),
          speed: speedMultiplier,
        }
      }));

      Session.set('lastGoals', goals.map(g => ({
        type: g.type, need: g.need, got: g.got,
      })));
      Session.set('nextLevel', level + 1);
      Session.set('score', score);
      Session.set('lines', lines);

      setTimeout(() => { window.location.href = 'levelup.html'; }, 500);
    }
  }

  // ============================================================
  //  ИНИЦИАЛИЗАЦИЯ
  // ============================================================
  function initField() {
    field   = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    reacted = Array.from({ length: ROWS }, () => Array(COLS).fill(0));

    gameOver = false;
    paused = false;
    dropCounter = 0;
    lastTime = performance.now();
    levelComplete = false;

    nextPiece = createPiece();
    spawnPiece();
    updateInfo();
    renderGoals();
    render();
  }

  function initGame() {
    // [+ ЛБ5] сброс размеров поля и банка домов на новой игре
    COLS = 10;
    ROWS = 20;
    housesBank = 0;

    level = Session.get('nextLevel', 1);
    score = Session.get('score', 0);
    lines = Session.get('lines', 0);
    Session.set('nextLevel', level);

    speedMultiplier = Number(
      Session.get('speedMultiplier', Settings.get('speedMultiplier', 1))
    ) || 1;
    if (![1, 2, 4].includes(speedMultiplier)) speedMultiplier = 1;

    const baseInterval = Math.max(60, 1000 - (level - 1) * 80);
    dropInterval = Math.max(50, baseInterval / speedMultiplier);

    generateGoals(level);
    buildBoard();
    initField();
    updateHousesUI();
    updateExpandZones();
    hideOverlay();
  }

  // [+ ЛБ5] UI-обновление счётчика домов
  function updateHousesUI() {
    if (housesEl) housesEl.textContent = housesBank + '/' + HOUSES_PER_EXPAND;
  }

  // [+ ЛБ5] подсветка активных зон расширения
  function updateExpandZones() {
    const canExpand = housesBank >= HOUSES_PER_EXPAND;
    document.querySelectorAll('.expand-zone').forEach(z => {
      z.classList.toggle('expand-zone--enabled', canExpand);
    });
  }

  // ============================================================
  //  ФИГУРЫ
  // ============================================================
  function createPiece() {
    const type = SHAPE_KEYS[Math.floor(Math.random() * SHAPE_KEYS.length)];
    const blockType = DROPABLE_BLOCKS[Math.floor(Math.random() * DROPABLE_BLOCKS.length)];
    return {
      shape: SHAPES[type],
      type: type,
      blockIndex: blockType - 1,
      row: 0,
      col: Math.floor((COLS - SHAPES[type][0].length) / 2),
    };
  }

  function spawnPiece() {
    current = nextPiece;
    nextPiece = createPiece();
    drawNext();
    if (!isValid(current.shape, current.row, current.col)) {
      gameOver = true;
      showOverlay(
        'Игра окончена',
        'Нажми «Начать сначала», чтобы попробовать снова',
        'Начать сначала',
        () => {
          Session.set('nextLevel', 1);
          Session.set('score', 0);
          Session.set('lines', 0);
          Session.remove('lastGoals');
          initGame();
          boardEl.focus();
        }
      );
    }
  }

  // ============================================================
  //  ВАЛИДНОСТЬ / ПОВОРОТ
  // ============================================================
  function isValid(shape, row, col) {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const nr = row + r, nc = col + c;
        if (nc < 0 || nc >= COLS) return false;
        if (nr >= ROWS) return false;
        if (nr >= 0 && field[nr][nc]) return false;
      }
    }
    return true;
  }

  function rotateMatrix(m) {
    const n = m.length;
    const res = Array.from({ length: n }, () => Array(n).fill(0));
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++)
        res[c][n - 1 - r] = m[r][c];
    return res;
  }

  // ============================================================
  //  ФИКСАЦИЯ / ПРЕВРАЩЕНИЯ
  // ============================================================
  function lockPiece() {
    for (let r = 0; r < current.shape.length; r++) {
      for (let c = 0; c < current.shape[r].length; c++) {
        if (current.shape[r][c]) {
          field[current.row + r][current.col + c] = current.blockIndex + 1;
        }
      }
    }

    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        reacted[r][c] = 0;

    processTransformations();
    clearLines();

    if (levelComplete) return;

    processTransformations();
    spawnPiece();
  }

  function processTransformations() {
    let changed = true;
    let guard = 0;

    while (changed && guard++ < 50) {
      changed = false;

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (reacted[r][c]) continue;
          const cell = field[r][c];
          if (!cell) continue;

          for (const [dr, dc] of DIRS_4) {
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
            if (reacted[nr][nc]) continue;

            const neighbor = field[nr][nc];
            if (!neighbor) continue;

            const reaction = tryTransform(cell, neighbor);
            if (!reaction) continue;

            if (reaction.active === 'a') {
              field[r][c]   = reaction.result;
              reacted[r][c] = 1;
              glowCell(r, c, '#ffe066');
            } else {
              field[nr][nc]   = reaction.result;
              reacted[nr][nc] = 1;
              glowCell(nr, nc, '#ffe066');
            }

            changed = true;
            break;
          }
          if (changed) break;
        }
        if (changed) break;
      }
    }
  }

  function tryTransform(a, b) {
    if (a === B_TREE   && b === B_TOOLS) return { active: 'a', result: B_HOUSE };
    if (a === B_TOOLS  && b === B_TREE)  return { active: 'b', result: B_HOUSE };
    if (a === B_SPROUT && b === B_WATER) return { active: 'a', result: B_WHEAT };
    if (a === B_WATER  && b === B_SPROUT)return { active: 'b', result: B_WHEAT };
    if (a === B_WHEAT  && b === B_TOOLS) return { active: 'a', result: B_FLOUR };
    if (a === B_TOOLS  && b === B_WHEAT) return { active: 'b', result: B_FLOUR };
    if (a === B_FLOUR  && b === B_WATER) return { active: 'a', result: B_DOUGH };
    if (a === B_WATER  && b === B_FLOUR) return { active: 'b', result: B_DOUGH };
    if (a === B_DOUGH  && b === B_COAL)  return { active: 'a', result: B_BREAD };
    if (a === B_COAL   && b === B_DOUGH) return { active: 'b', result: B_BREAD };
    return null;
  }

  // ============================================================
  //  ОЧИСТКА ЛИНИЙ + СБОР РЕСУРСОВ
  // ============================================================
  function clearLines() {
    const fullRows = [];
    for (let r = 0; r < ROWS; r++) {
      if (field[r].every(v => v !== 0)) fullRows.push(r);
    }
    if (fullRows.length === 0) return;

    for (const r of fullRows) {
      for (let c = 0; c < COLS; c++) {
        const cell = field[r][c];
        if (!cell) continue;
        const goal = goals.find(g => g.type === cell);
        if (goal) goal.got++;
        // [+ ЛБ5] считаем дома в банк
        if (cell === B_HOUSE) housesBank++;
        glowCell(r, c, '#ffd166');
      }
    }

    for (const r of fullRows) {
      for (let c = 0; c < COLS; c++) {
        field[r][c] = 0;
        reacted[r][c] = 0;
      }
    }

    const newField   = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    const newReacted = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    let writeRow = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (!field[r].every(v => v === 0)) {
        newField[writeRow]   = field[r].slice();
        newReacted[writeRow] = reacted[r].slice();
        writeRow--;
      }
    }
    field = newField;
    reacted = newReacted;

    const points = [0, 100, 300, 500, 800];
    const base = points[Math.min(fullRows.length, 4)] || 800;
    score += base * level;
    lines += fullRows.length;

    updateInfo();
    renderGoals();
    // [+ ЛБ5] обновляем счётчик домов и подсветку зон расширения
    updateHousesUI();
    updateExpandZones();
    checkGoals();
  }

  // ============================================================
  //  РАСШИРЕНИЕ ПОЛЯ
  // ============================================================
  function expandField(side) {
    if (side === 'left' || side === 'right') {
      if (COLS >= MAX_COLS) return false;
      for (let r = 0; r < ROWS; r++) {
        if (side === 'left') { field[r].unshift(0); reacted[r].unshift(0); }
        else                 { field[r].push(0);    reacted[r].push(0);    }
      }
      COLS++;
      if (current && side === 'left') current.col++;
    } else {
      if (ROWS >= MAX_ROWS) return false;
      if (side === 'top') {
        field.unshift(Array(COLS).fill(0));
        reacted.unshift(Array(COLS).fill(0));
        if (current) current.row++;
      } else {
        field.push(Array(COLS).fill(0));
        reacted.push(Array(COLS).fill(0));
      }
      ROWS++;
    }

    buildBoard();
    // анимация роста поля
    boardEl.classList.add('board--expand');
    setTimeout(() => boardEl.classList.remove('board--expand'), 700);

    render();
    boardEl.focus();
    return true;
  }

  // [+ ЛБ5] обработчики зон расширения
  document.querySelectorAll('.expand-zone').forEach(zone => {
    zone.addEventListener('click', () => {
      if (housesBank < HOUSES_PER_EXPAND) {
        zone.classList.add('expand-zone--deny');
        setTimeout(() => zone.classList.remove('expand-zone--deny'), 350);
        return;
      }
      const side = zone.dataset.side;
      if (expandField(side)) {
        housesBank -= HOUSES_PER_EXPAND;
        updateHousesUI();
        updateExpandZones();
      } else {
        zone.classList.add('expand-zone--deny');
        setTimeout(() => zone.classList.remove('expand-zone--deny'), 350);
      }
    });
  });

  // ============================================================
  //  ОТРИСОВКА
  // ============================================================
  function render() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        setCellContent(cells[r][c], field[r][c]);
      }
    }
    if (current && !gameOver && !paused && !levelComplete) {
      for (let r = 0; r < current.shape.length; r++) {
        for (let c = 0; c < current.shape[r].length; c++) {
          if (current.shape[r][c]) {
            const fr = current.row + r, fc = current.col + c;
            if (fr >= 0 && fr < ROWS && fc >= 0 && fc < COLS) {
              setCellContent(cells[fr][fc], current.blockIndex + 1);
            }
          }
        }
      }
    }
  }

  function drawNext() {
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++)
        setCellContent(nextCells[r][c], 0);

    if (!nextPiece) return;
    const shape = nextPiece.shape;
    const offR = Math.floor((4 - shape.length) / 2);
    const offC = Math.floor((4 - shape[0].length) / 2);

    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (shape[r][c]) {
          const nr = r + offR, nc = c + offC;
          if (nr >= 0 && nr < 4 && nc >= 0 && nc < 4) {
            setCellContent(nextCells[nr][nc], nextPiece.blockIndex + 1);
          }
        }
      }
    }
  }

  function updateInfo() {
    scoreEl.innerText = score;
    linesEl.innerText = lines;
    levelEl.textContent = level;
    if (speedEl) speedEl.innerText = 'x' + speedMultiplier;
  }

  // ============================================================
  //  ПАУЗА
  // ============================================================
  function togglePause() {
    if (gameOver || levelComplete) return;
    paused = !paused;
    if (paused) {
      showOverlay('Пауза', 'Нажми «Продолжить», чтобы вернуться к игре',
                  'Продолжить',
                  () => { paused = false; hideOverlay(); lastTime = performance.now(); });
    } else {
      hideOverlay();
      lastTime = performance.now();
    }
  }

  // ============================================================
  //  СЕНСОРНЫЕ СОБЫТИЯ
  // ============================================================
  let touchStart = null;

  boardEl.addEventListener('touchstart', e => {
    const t = e.changedTouches[0];
    touchStart = { x: t.clientX, y: t.clientY, t: e.timeStamp };
  }, { passive: true });

  boardEl.addEventListener('touchmove', e => {
    if (touchStart) e.preventDefault();
  }, { passive: false });

  boardEl.addEventListener('touchend', e => {
    if (!touchStart || gameOver || paused || !current || levelComplete) {
      touchStart = null; return;
    }
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.x;
    const dy = t.clientY - touchStart.y;
    const adx = Math.abs(dx), ady = Math.abs(dy);

    if (Math.max(adx, ady) < 24) {
      rotateCurrent();
    } else if (adx > ady) {
      if (dx > 0) tryMove(0, 1); else tryMove(0, -1);
    } else {
      if (dy > 0) hardDrop(); else rotateCurrent();
    }
    touchStart = null;
  });

  // ============================================================
  //  КЛАВИАТУРА
  // ============================================================
  document.addEventListener('keydown', e => {
    if (e.key === 'p' || e.key === 'P') {
      togglePause();
      e.preventDefault();
      return;
    }
    if (gameOver || !current || paused || levelComplete) return;

    switch (e.key) {
      case 'ArrowLeft':  tryMove(0, -1); break;
      case 'ArrowRight': tryMove(0,  1); break;
      case 'ArrowDown':
        if (isValid(current.shape, current.row + 1, current.col)) {
          current.row++;
          score += 1;
          updateInfo();
        }
        break;
      case 'ArrowUp':    rotateCurrent(); break;
      case ' ':          hardDrop();      break;
      default: return;
    }
    e.preventDefault();
  });

  // [+ ЛБ5] пауза при скрытии вкладки
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !gameOver && !paused && !levelComplete) {
      paused = true;
      showOverlay('Пауза', 'Вкладка скрыта — игра приостановлена',
                  'Продолжить',
                  () => { paused = false; hideOverlay(); lastTime = performance.now(); });
    }
  });

  function tryMove(dr, dc) {
    if (!current) return;
    if (isValid(current.shape, current.row + dr, current.col + dc)) {
      current.row += dr;
      current.col += dc;
    }
  }

  function rotateCurrent() {
    if (!current) return;
    const rotated = rotateMatrix(current.shape);
    for (const off of [0, -1, 1, -2, 2]) {
      if (isValid(rotated, current.row, current.col + off)) {
        current.shape = rotated;
        current.col += off;
        return;
      }
    }
  }

  function hardDrop() {
    if (!current) return;
    while (isValid(current.shape, current.row + 1, current.col)) {
      current.row++;
      score += 2;
    }
    lockPiece();
    updateInfo();
  }

  // ============================================================
  //  ИГРОВОЙ ЦИКЛ
  // ============================================================
  function update(time) {
    if (time === undefined) time = 0;

    if (gameOver || paused) {
      requestAnimationFrame(update);
      return;
    }

    const delta = time - lastTime;
    lastTime = time;
    dropCounter += delta;

    if (dropCounter > dropInterval) {
      if (isValid(current.shape, current.row + 1, current.col)) {
        current.row++;
      } else {
        lockPiece();
      }
      dropCounter = 0;
    }

    render();
    requestAnimationFrame(update);
  }

  // ============================================================
  //  САЙДБАР: рестарт, настройки
  // ============================================================
  document.getElementById('restart').addEventListener('click', () => {
    Session.set('nextLevel', 1);
    Session.set('score', 0);
    Session.set('lines', 0);
    Session.remove('lastGoals');
    initGame();
    boardEl.focus();
  });

  document.getElementById('to-settings').addEventListener('click', () => {
    window.location.href = 'settings.html';
  });

  boardEl.addEventListener('focus', () => {
    boardEl.classList.add('board--active');
    document.title = 'Поле — игра (в фокусе)';
  });
  boardEl.addEventListener('blur', () => {
    boardEl.classList.remove('board--active');
    document.title = 'Поле — игра';
  });

  overlay.addEventListener('click', e => {
    if (e.target === overlay && paused) {
      paused = false;
      hideOverlay();
      lastTime = performance.now();
    }
  });

  // ============================================================
  //  [+ ЛБ5] АУДИО-ПЕРЕКЛЮЧАТЕЛИ
  // ============================================================
  function paintAudioBtns() {
    if (musicBtn) musicBtn.textContent = (Sound.enabled ? '🔊' : '🔇') + ' Музыка';
    if (sfxBtn)   sfxBtn.textContent   = (sfxOn       ? '🔊' : '🔇') + ' Звуки';
  }

  if (musicBtn) {
    musicBtn.addEventListener('click', () => {
      Sound.setEnabled(!Sound.enabled);
      if (Sound.enabled) Sound.play();
      paintAudioBtns();
    });
  }
  if (sfxBtn) {
    sfxBtn.addEventListener('click', () => {
      sfxOn = !sfxOn;
      Settings.set('sfxEnabled', sfxOn);
      paintAudioBtns();
    });
  }
  paintAudioBtns();

  // ============================================================
  //  СТАРТ
  // ============================================================
  buildNext();
  initGame();
  boardEl.focus();
  requestAnimationFrame(update);
})();