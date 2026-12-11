const viewport = document.querySelector('#viewport');
const pickups = document.querySelector('#pickups');
const effects = document.querySelector('#effects');
const hint = document.querySelector('#play-hint');
const count = document.querySelector('#count');
const blessing = document.querySelector('#blessing');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const shakeDuration = 1300;
const wishes = [
  ['财源广进', '愿你所求皆如愿，所行皆坦途。'],
  ['岁岁有余', '愿时光常温柔，每一年都有新的收获。'],
  ['顺遂安康', '愿你三餐四季有暖意，岁岁年年皆平安。'],
  ['好事成双', '愿你满心欢喜，期待的好消息接连而来。'],
  ['喜上眉梢', '愿你常有小欢喜，也有不期而遇的大惊喜。'],
  ['步步高升', '愿你的每一份努力，都开出喜欢的花。'],
  ['阖家欢乐', '愿灯火常暖，想念的人常在身旁。'],
  ['前程似锦', '愿往后的日子有奔头，也有一路的好风景。'],
  ['诸事如意', '愿开头有期待，过程有收获，结尾有圆满。'],
  ['平安喜乐', '愿你身边有温暖，心里有欢喜，脚下有坦途。'],
  ['福星高照', '愿你有恰到好处的好运，也有稳稳当当的幸福。'],
  ['花开富贵', '愿生活有烟火气，日子越过越有滋味。'],
];

const slots = new Array(5).fill(null);
let scene;
let collected = 0;
let remainingWishes = [];
try {
  const saved = Number(localStorage.getItem('golden-tree-count'));
  if (Number.isSafeInteger(saved) && saved >= 0) collected = saved;
} catch {
  // Some browsers restrict storage for local files.
}
count.textContent = collected;

function refreshHint() {
  const pending = slots.find((item) => item && !item.done);
  const ready = slots.some((item) => item?.done);
  const text = pending
    ? (pending.released ? '金元宝正在落下…' : '金叶摇动中…')
    : (ready ? '点地上的元宝，收下祝福' : '点一下树，摇落元宝');
  if (hint.textContent !== text) hint.textContent = text;
}

function playEffect(name, { x, y }) {
  if (reducedMotion.matches) return;
  const burst = document.createElement('span');
  burst.className = `burst ${name}`;
  burst.style.left = `${x}px`;
  burst.style.top = `${y}px`;
  for (let i = 0; i < (name === 'landing' ? 9 : 5); i++) {
    const sparkle = document.createElement('i');
    const angle = name === 'landing' ? Math.PI * i / 8 : Math.PI * 2 * i / 5;
    const distance = 20 + Math.random() * 23;
    sparkle.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    sparkle.style.setProperty('--dy', `${-Math.sin(angle) * distance * 0.62 - 6}px`);
    burst.append(sparkle);
  }
  effects.append(burst);
  setTimeout(() => burst.remove(), 650);
}

function updatePickups() {
  refreshHint();
  for (const item of slots) {
    if (!item?.done) continue;
    if (!item.button) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'pickup';
      button.setAttribute('aria-label', '拾起金元宝，查看祝福');
      button.addEventListener('click', () => collect(item));
      pickups.append(button);
      item.button = button;
    }
    const position = scene.getPickup(item);
    const placement = `${position.x.toFixed(2)}|${position.y.toFixed(2)}|${position.scale.toFixed(2)}`;
    if (item.placement !== placement) {
      item.button.style.left = `${position.x}px`;
      item.button.style.top = `${position.y}px`;
      item.button.style.width = `${position.scale * 1.13}px`;
      item.button.style.height = `${position.scale * 0.49}px`;
      item.placement = placement;
    }
  }
}

function shake() {
  if (blessing.open || slots.some((item) => item && !item.done)) return;
  const slot = slots.indexOf(null);
  if (slot === -1) {
    hint.textContent = '先拾起一枚元宝，再摇金枝';
    return;
  }
  slots[slot] = scene.drop(slot);
  refreshHint();
}

function collect(item) {
  const slot = slots.indexOf(item);
  if (slot < 0 || !item.done || blessing.open) return;
  scene.collect(item);
  item.button.remove();
  slots[slot] = null;
  collected += 1;
  count.textContent = collected;
  try {
    localStorage.setItem('golden-tree-count', String(collected));
  } catch {
    // The current session still keeps its count.
  }

  if (!remainingWishes.length) remainingWishes = [...wishes];
  const wishIndex = Math.floor(Math.random() * remainingWishes.length);
  const [[title, text]] = remainingWishes.splice(wishIndex, 1);
  document.querySelector('#wish-caption').textContent = `第 ${collected} 份祝福`;
  document.querySelector('#wish-title').textContent = title;
  document.querySelector('#wish-text').textContent = text;
  refreshHint();
  blessing.showModal();
}

function createFallbackScene() {
  viewport.querySelector('canvas')?.remove();
  viewport.classList.add('fallback');
  viewport.style.setProperty('--shake-time', `${shakeDuration}ms`);
  document.querySelector('#rotation-tip').hidden = true;
  const art = document.createElement('span');
  art.className = 'fallback-tree';
  viewport.prepend(art);
  const frames = new Image();
  frames.addEventListener('load', () => viewport.classList.add('has-leaf-frames'), { once: true });
  frames.src = 'assets/tree-shake.webp?v=leaves-in-motion';
  const offsets = [0.49, 0.35, 0.63, 0.21, 0.77];
  const treeHeight = () => Math.min(viewport.clientHeight * 0.91, viewport.clientWidth);
  function position(slot) {
    return { x: viewport.clientWidth * offsets[slot], y: viewport.clientHeight * .475 + treeHeight() * .43, scale: 39 };
  }
  new ResizeObserver(() => {
    art.style.setProperty('--tree-size', `${treeHeight()}px`);
    updatePickups();
  }).observe(viewport);
  return {
    checkTree: () => true,
    rotate() {},
    drop(slot) {
      const coin = document.createElement('span');
      const gentle = reducedMotion.matches;
      const fallDuration = gentle ? 660 : 1320;
      const target = position(slot);
      const height = Math.min(viewport.clientWidth * .51, viewport.clientHeight * .52);
      coin.className = 'fallback-ingot falling';
      coin.style.setProperty('--drop-height', `${height}px`);
      coin.style.setProperty('--fall-time', `${fallDuration}ms`);
      coin.style.left = `${target.x}px`;
      coin.style.top = `${target.y}px`;
      viewport.append(coin);
      const item = { slot, coin, released: false, done: false };
      viewport.classList.add('shaking');
      setTimeout(() => {
        viewport.classList.remove('shaking');
        item.released = true;
        refreshHint();
        playEffect('release', { x: target.x + 22, y: target.y - height });
      }, shakeDuration);
      if (!gentle) setTimeout(() => playEffect('landing', target), shakeDuration + 800);
      setTimeout(() => {
        item.done = true;
        coin.classList.remove('falling');
        updatePickups();
      }, shakeDuration + fallDuration);
      return item;
    },
    getPickup({ slot, coin }) {
      const point = position(slot);
      coin.style.left = `${point.x}px`;
      coin.style.top = `${point.y}px`;
      return point;
    },
    collect({ coin }) { coin.remove(); },
  };
}

try {
  scene = createGoldenScene(viewport, reducedMotion, shakeDuration, updatePickups, playEffect);
  viewport.dataset.engine = 'webgl';
} catch (error) {
  console.info('正在使用摇钱树的兼容模式。', error.message);
  scene = createFallbackScene();
  viewport.dataset.engine = 'fallback';
}

let gesture;
viewport.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || !event.isPrimary) return;
  gesture = { id: event.pointerId, startX: event.clientX, startY: event.clientY, lastX: event.clientX, moved: false };
  viewport.setPointerCapture(event.pointerId);
});
viewport.addEventListener('pointermove', (event) => {
  if (gesture?.id !== event.pointerId) return;
  if (Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) > 7) gesture.moved = true;
  if (gesture.moved) scene.rotate(event.clientX - gesture.lastX);
  gesture.lastX = event.clientX;
});
viewport.addEventListener('pointercancel', () => { gesture = undefined; });
viewport.addEventListener('pointerup', (event) => {
  if (gesture?.id !== event.pointerId) return;
  if (!gesture.moved && scene.checkTree(event.clientX, event.clientY)) shake();
  gesture = undefined;
});

viewport.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  if (!event.repeat) shake();
});
viewport.addEventListener('click', (event) => {
  if (event.detail === 0) shake();
});
document.querySelector('#close-wish').addEventListener('click', () => blessing.close());
document.querySelector('#accept').addEventListener('click', () => blessing.close());
blessing.addEventListener('click', (event) => {
  if (event.target === blessing) blessing.close();
});
blessing.addEventListener('close', () => viewport.focus({ preventScroll: true }));
