// ============================================================
//  common.js — общие константы и хранилища
// ============================================================

const B_TREE = 1, B_TOOLS = 2, B_SPROUT = 3, B_WATER = 4, B_WHEAT = 5,
      B_FLOUR = 6, B_DOUGH = 7, B_COAL = 8, B_BREAD = 9, B_HOUSE = 10;

const BLOCK_NAMES = {
  [B_TREE]:   'Дерево',
  [B_TOOLS]:  'Инструменты',
  [B_SPROUT]: 'Росток',
  [B_WATER]:  'Вода',
  [B_WHEAT]:  'Пшеница',
  [B_FLOUR]:  'Мука',
  [B_DOUGH]:  'Тесто',
  [B_COAL]:   'Уголь',
  [B_BREAD]:  'Хлеб',
  [B_HOUSE]:  'Дом',
};

const BLOCK_SRC = [
  'blocks/tree.png',  'blocks/tools.png', 'blocks/sprout.png',
  'blocks/water.png', 'blocks/wheat.png', 'blocks/flour.png',
  'blocks/dough.png', 'blocks/coal.png',  'blocks/bread.png',
  'blocks/house.png',
];

const DROPABLE_BLOCKS = [B_SPROUT, B_TREE, B_WATER, B_TOOLS, B_COAL];

const Settings = {
  get(key, def) {
    try {
      const v = localStorage.getItem('bremen_' + key);
      return v === null ? def : JSON.parse(v);
    } catch (_) { return def; }
  },
  set(key, val) {
    try { localStorage.setItem('bremen_' + key, JSON.stringify(val)); } catch (_) {}
  },
  remove(key) { try { localStorage.removeItem('bremen_' + key); } catch (_) {} },
};

const Session = {
  get(key, def) {
    try {
      const v = sessionStorage.getItem('bremen_' + key);
      return v === null ? def : JSON.parse(v);
    } catch (_) { return def; }
  },
  set(key, val) {
    try { sessionStorage.setItem('bremen_' + key, JSON.stringify(val)); } catch (_) {}
  },
  remove(key) {
    try { sessionStorage.removeItem('bremen_' + key); } catch (_) {}
  },
  clear() {
    try {
      Object.keys(sessionStorage)
        .filter(k => k.startsWith('bremen_'))
        .forEach(k => sessionStorage.removeItem(k));
    } catch (_) {}
  },
};

// [+ ЛБ5] Объект Sound — обёртка над Audio с перехватом volumechange и error
const Sound = {
  music: null,
  enabled: Settings.get('musicEnabled', true),
  init() {
    try {
      this.music = new Audio('audio/music.mp3');
      this.music.loop = true;
      this.music.volume = Settings.get('musicVolume', 0.3);
      this.music.addEventListener('volumechange', () => {
        this.music.dataset.vol = String(this.music.volume);
      });
      this.music.addEventListener('error', () => {
        console.warn('[Sound] audio/music.mp3 not loaded');
      });
    } catch (_) {}
  },
  play() {
    if (this.enabled && this.music) {
      this.music.play().catch(() => {});
    }
  },
  stop() { if (this.music) this.music.pause(); },
  setEnabled(val) {
    this.enabled = !!val;
    Settings.set('musicEnabled', this.enabled);
    if (!this.enabled) this.stop();
  },
};
Sound.init();