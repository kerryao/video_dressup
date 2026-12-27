/**
 * 首页：把「当前穿在身上的那一套」当成一群小人在背景里弹来弹去
 * ------------------------------------------------------------------
 * 数据来源和换装页完全一样：
 *   - 图层清单 / 顺序：js/config.js 的 window.LAYERS
 *   - 你实际穿着什么、调到什么层级：localStorage（换装页每次操作都会写）
 * 所以换装页换完衣服回到首页，所有小人身上的衣服都跟着变。
 *
 * 小人数量随屏幕宽度变化；每个的大小、速度、方向都不一样，互相会撞开。
 * 弹跳的数学在 js/bounce.js（纯计算，可单独测）。
 */
(function () {
  'use strict';

  const host = document.getElementById('strays');
  if (!host) return;

  const core = window.BounceCore;
  const CONFIG = window.LAYERS || [];
  if (!core || !CONFIG.length) { host.remove(); return; }

  const STORAGE_KEY = 'dressup.layers.v1';

  /* ---------------------------- 可调参数 ---------------------------- */
  const SPEED = 78;          // 基准速度：每秒多少像素（每个小人会在此基础上浮动）
  const EDGE = 12;           // 离屏幕边缘留多少
  const INSET = 0.09;        // 画布里角色四周的透明留白比例（碰撞框内缩）
  const PAD = 6;             // 撞按钮时多留一点余量

  /* 数量：按屏幕面积算，手机和电脑自动分开，不用你手调
       390×844 的手机 ≈ 5 个；1400×800 的电脑 ≈ 14 个 */
  const COUNT_MIN = 5;        // 最少（手机）
  const COUNT_MAX = 16;       // 最多（大屏）
  const PX_PER_BODY = 80000;  // 每 8 万平方像素放一个

  // 系统里开了「减少动画效果」时，浏览器会报 prefers-reduced-motion: reduce。
  // 默认仍然照常动；不想要动画就把它改成 true。
  const RESPECT_REDUCED_MOTION = false;

  const OPTS = { edge: EDGE, inset: INSET };

  const reduceMotion = RESPECT_REDUCED_MOTION && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;

  /* ------------------------- 1. 图层清单 ------------------------- */

  const byId = new Map();
  const allIds = [];

  CONFIG.forEach((raw, i) => {
    if (!raw || !raw.src) return;
    const id = String(raw.id || 'layer-' + i);
    byId.set(id, {
      id,
      src: raw.src,
      group: raw.group || 'other',
      on: raw.on !== false,
    });
    allIds.push(id);
  });

  if (!allIds.length) { host.remove(); return; }

  /** 读 localStorage，得到「谁穿着 + 什么顺序」 */
  function readState() {
    const order = allIds.slice();
    const onMap = new Map(allIds.map((id) => [id, byId.get(id).on]));

    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && Array.isArray(saved.order)) {
        const kept = [];
        saved.order.forEach((id) => {
          if (byId.has(id) && kept.indexOf(id) < 0) kept.push(id);
        });
        const rest = allIds.filter((id) => kept.indexOf(id) < 0);
        order.length = 0;
        order.push.apply(order, kept.concat(rest));
      }
      if (saved && saved.on && typeof saved.on === 'object') {
        allIds.forEach((id) => {
          if (Object.prototype.hasOwnProperty.call(saved.on, id)) {
            onMap.set(id, !!saved.on[id]);
          }
        });
      }
    } catch (e) {
      /* 读不到就用 config 的默认值 */
    }

    return { order, onMap };
  }

  /** 把当前这身衣服画进某个小人的元素里 */
  function fillLayers(c) {
    const { order, onMap } = readState();
    const el = c.el;

    el.innerHTML = '';
    let count = 0;

    order.forEach((id) => {
      const l = byId.get(id);
      if (!l) return;
      if (l.group !== 'body' && !onMap.get(id)) return;
      const img = new Image();
      img.src = l.src;
      img.alt = '';
      img.draggable = false;
      el.appendChild(img);
      count++;
    });

    return count > 0;
  }

  /* ------------------------- 2. 造小人 ------------------------- */

  const characters = [];
  const obstacles = [];      // 两个按钮，外扩成碰撞盒
  let lastTs = 0;
  let rafId = 0;

  function bodyCount() {
    // 按面积来：手机（390×844）≈5 个，桌面（1400×800）≈14 个
    const area = window.innerWidth * window.innerHeight;
    const n = Math.round(area / PX_PER_BODY);
    return Math.max(COUNT_MIN, Math.min(COUNT_MAX, n || COUNT_MIN));
  }

  function measureObstacles() {
    obstacles.length = 0;
    Array.prototype.forEach.call(document.querySelectorAll('.btn'), (el) => {
      const r = el.getBoundingClientRect();
      obstacles.push({
        l: r.left - PAD,
        t: r.top - PAD,
        r: r.right + PAD,
        b: r.bottom + PAD,
      });
    });
  }

  function boundsOf(c) {
    return core.limits(c.state.size, window.innerWidth, window.innerHeight, EDGE, INSET);
  }

  function contentBox(c, x, y) {
    const m = c.state.size * INSET;
    return {
      l: x + m,
      t: y + m,
      r: x + c.state.size - m,
      b: y + c.state.size - m,
    };
  }

  function overlapsRect(box, r) {
    return box.r > r.l && box.l < r.r && box.b > r.t && box.t < r.b;
  }

  /** 打乱一个数组（原地） */
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }

  /** 把屏幕切成网格，用于「铺开」摆位，保证十几个也能散得开 */
  function gridCells(cellSize) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cols = Math.max(1, Math.floor((vw - EDGE * 2) / cellSize));
    const rows = Math.max(1, Math.floor((vh - EDGE * 2) / cellSize));
    const cells = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        cells.push({ x: EDGE + c * cellSize, y: EDGE + r * cellSize });
      }
    }
    return shuffle(cells);
  }

  function isFree(c, x, y) {
    const b = boundsOf(c);
    if (x < b.minX - 0.5 || x > b.maxX + 0.5 || y < b.minY - 0.5 || y > b.maxY + 0.5) return false;

    const box = contentBox(c, x, y);
    if (obstacles.some((o) => overlapsRect(box, o))) return false;

    return !characters.some((other) => {
      if (other === c || other.state.size === 0) return false;
      return overlapsRect(box, contentBox(other, other.state.x, other.state.y));
    });
  }

  /** 在某个格子里随机取一个位置（内容框保证不出格子） */
  function spotInCell(cell, cellSize, c) {
    const m = c.state.size * INSET;
    const loX = cell.x - m;
    const hiX = cell.x + cellSize - c.state.size + m;
    const loY = cell.y - m;
    const hiY = cell.y + cellSize - c.state.size + m;
    if (hiX < loX || hiY < loY) return null;

    for (let i = 0; i < 6; i++) {
      const x = loX + Math.random() * (hiX - loX);
      const y = loY + Math.random() * (hiY - loY);
      if (isFree(c, x, y)) return { x, y };
    }
    return null;
  }

  function overlapArea(a, b) {
    const w = Math.min(a.r, b.r) - Math.max(a.l, b.l);
    const h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    return w > 0 && h > 0 ? w * h : 0;
  }

  /** 这个位置有多"挤"（和按钮、其他小人重叠的面积） */
  function penalty(c, x, y) {
    const box = contentBox(c, x, y);
    let sum = 0;

    obstacles.forEach((o) => { sum += overlapArea(box, o); });
    characters.forEach((other) => {
      if (other === c || other.state.size === 0) return;
      sum += overlapArea(box, contentBox(other, other.state.x, other.state.y));
    });

    return sum;
  }

  /** 格子中心（夹在合法范围内） */
  function cellCenter(cell, cellSize, c) {
    const b = boundsOf(c);
    const size = c.state.size;
    const x = Math.min(Math.max(cell.x + (cellSize - size) / 2, b.minX), b.maxX);
    const y = Math.min(Math.max(cell.y + (cellSize - size) / 2, b.minY), b.maxY);
    return { x, y };
  }

  /** 这个位置离已经摆好的小人最近有多远（越大越不挤） */
  function distanceToPlaced(spot, c, placed) {
    let min = Infinity;
    const cx = spot.x + c.state.size / 2;
    const cy = spot.y + c.state.size / 2;

    placed.forEach((p) => {
      const dx = p.x + p.size / 2 - cx;
      const dy = p.y + p.size / 2 - cy;
      min = Math.min(min, Math.sqrt(dx * dx + dy * dy));
    });

    return min === Infinity ? 1e9 : min;
  }

  /** 找一个不压按钮、不压别人的位置：先按网格铺，再退回随机 */
  function findSpot(c, cells, cellSize) {
    if (cells) {
      while (cells.length) {
        const spot = spotInCell(cells.pop(), cellSize, c);
        if (spot) return spot;
      }
    }

    const b = boundsOf(c);
    let best = null;
    let bestScore = Infinity;

    for (let i = 0; i < 300; i++) {
      const x = b.minX + Math.random() * Math.max(1, b.maxX - b.minX);
      const y = b.minY + Math.random() * Math.max(1, b.maxY - b.minY);
      if (isFree(c, x, y)) return { x, y };

      // 实在挤不下时，也别丢到角落去 —— 挑最不挤的那个
      const score = penalty(c, x, y);
      if (score < bestScore) {
        bestScore = score;
        best = { x, y };
      }
    }

    return best || { x: b.minX, y: b.minY };
  }

  function randomDirection(c) {
    const a = Math.random() * Math.PI * 2;
    let ux = Math.cos(a);
    let uy = Math.sin(a);
    if (Math.abs(ux) < 0.42) ux = 0.42 * (ux < 0 ? -1 : 1);
    if (Math.abs(uy) < 0.42) uy = 0.42 * (uy < 0 ? -1 : 1);
    const n = Math.sqrt(ux * ux + uy * uy);
    c.state.vx = (ux / n) * c.speed;
    c.state.vy = (uy / n) * c.speed;
  }

  function paint(c) {
    c.el.style.transform =
      'translate3d(' + c.state.x.toFixed(1) + 'px,' + c.state.y.toFixed(1) + 'px,0)';
  }

  function clampIn(c) {
    const b = boundsOf(c);
    const s = c.state;
    if (s.x < b.minX) s.x = b.minX; else if (s.x > b.maxX) s.x = b.maxX;
    if (s.y < b.minY) s.y = b.minY; else if (s.y > b.maxY) s.y = b.maxY;
  }

  function build() {
    const count = bodyCount();
    host.classList.toggle('many', count > 8);   // 数量多时去掉投影，省点性能

    // 先用 CSS 给的宽度量一个基准尺寸，再按基准给每个小人分配大小
    const probe = document.createElement('div');
    probe.className = 'stray';
    probe.style.visibility = 'hidden';
    host.appendChild(probe);
    const baseWidth = probe.offsetWidth || 140;
    host.removeChild(probe);

    for (let i = 0; i < count; i++) {
      const el = document.createElement('div');
      el.className = 'stray';
      const scale = 0.45 + Math.random() * 0.45;      // 大小不一，画面才有层次
      el.style.width = Math.round(baseWidth * scale) + 'px';
      host.appendChild(el);

      const c = {
        el,
        state: { size: 0, x: 0, y: 0, vx: 0, vy: 0 },
        speed: SPEED * (0.75 + Math.random() * 0.55),
      };
      c.state.size = el.offsetWidth || baseWidth;

      characters.push(c);
      fillLayers(c);
    }
  }

  /* ------------------------- 3. 动画 ------------------------- */

  function frame(ts) {
    rafId = requestAnimationFrame(frame);
    if (!lastTs) { lastTs = ts; return; }

    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (dt > 0.05) dt = 0.05;      // 切走标签页再回来别瞬移

    for (let i = 0; i < characters.length; i++) {
      core.step(characters[i].state, dt, window.innerWidth, window.innerHeight, obstacles, OPTS);
    }

    // 小人之间互相顶开
    for (let i = 0; i < characters.length; i++) {
      for (let j = i + 1; j < characters.length; j++) {
        core.separate(characters[i].state, characters[j].state, INSET);
      }
    }

    for (let i = 0; i < characters.length; i++) {
      clampIn(characters[i]);
      paint(characters[i]);
    }
  }

  function place() {
    measureObstacles();

    // 先量尺寸；都先挪到屏幕外，摆位时才不会互相干扰
    characters.forEach((c) => {
      c.state.size = c.el.offsetWidth || c.state.size;
      c.state.x = -99999;
      c.state.y = -99999;
    });

    // 按最大那个定网格，铺满屏幕
    const maxSize = characters.reduce((m, c) => Math.max(m, c.state.size), 0);
    const cellSize = Math.max(56, maxSize * 1.2);
    const cells = gridCells(cellSize);
    const placed = [];

    // 大的先占位；每个都挑「离已摆好的最远」的格子，保证散得开
    characters
      .slice()
      .sort((a, b) => b.state.size - a.state.size)
      .forEach((c) => {
        let best = null;
        let bestDist = -1;

        cells.forEach((cell) => {
          const spot = cellCenter(cell, cellSize, c);
          if (!isFree(c, spot.x, spot.y)) return;
          const d = distanceToPlaced(spot, c, placed);
          if (d > bestDist) {
            bestDist = d;
            best = spot;
          }
        });

        const spot = best || findSpot(c, cells, cellSize);
        c.state.x = spot.x;
        c.state.y = spot.y;
        placed.push({ x: spot.x, y: spot.y, size: c.state.size });
        paint(c);
      });
  }

  function start() {
    build();
    place();

    if (reduceMotion) return;      // 系统要求减少动画时只摆着不动

    characters.forEach(randomDirection);
    rafId = requestAnimationFrame(frame);
  }

  /** 布局稳定后，把压在按钮上 / 互相压住 / 跑出边界的小人挪开 */
  function reflow() {
    measureObstacles();
    characters.forEach((c) => {
      c.state.size = c.el.offsetWidth || c.state.size;
    });

    characters.forEach((c) => {
      const box = contentBox(c, c.state.x, c.state.y);
      const b = boundsOf(c);

      const bad =
        obstacles.some((o) => overlapsRect(box, o)) ||
        characters.some((other) => other !== c &&
          overlapsRect(box, contentBox(other, other.state.x, other.state.y))) ||
        c.state.x < b.minX - 0.5 || c.state.x > b.maxX + 0.5 ||
        c.state.y < b.minY - 0.5 || c.state.y > b.maxY + 0.5;

      if (!bad) return;

      const cellSize = Math.max(56, c.state.size * 1.2 * 2);
      const spot = findSpot(c, gridCells(cellSize), cellSize);
      c.state.x = spot.x;
      c.state.y = spot.y;
      paint(c);
    });
  }

  /* ------------------- 4. 尺寸变化 / 从换装页返回 ------------------- */

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      measureObstacles();
      characters.forEach((c) => {
        c.state.size = c.el.offsetWidth || c.state.size;
        clampIn(c);
        paint(c);
      });
    }, 120);
  });

  window.addEventListener('load', () => {
    // 脚本执行时按钮可能还没排好版（尤其是 iframe / 字体未加载），
    // 等 load 之后重新量一次，把压线的小人挪开。
    reflow();
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(reflow).catch(() => {});
  }

  // 从换装页按「后退」回来时，浏览器可能直接复用缓存页面（bfcache），
  // 脚本不会重跑，衣服就会是旧的 —— 这里补一次重绘。
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;

    characters.forEach((c) => fillLayers(c));
    place();

    // pagehide 里把动画停了，回来要接着跑
    if (!reduceMotion && !rafId) {
      lastTs = 0;
      rafId = requestAnimationFrame(frame);
    }
  });

  window.addEventListener('pagehide', () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  });

  start();
})();


