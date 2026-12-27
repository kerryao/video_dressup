/**
 * 换装页逻辑
 * ------------------------------------------------------------------
 * 数据来源：js/config.js
 *   window.GROUPS  面板分类（分类名、单选/可叠加、是否必穿）
 *   window.LAYERS  图层清单，**数组顺序就是层级**
 * 分类是数据驱动的：在 config 里加一组就能多一个分类，这里不用改。
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'dressup.layers.v1';
  const LAYERS_TAB = '__layers__';

  const stage = document.getElementById('stage');
  const hint = document.getElementById('stageHint');
  const listEl = document.getElementById('layerList');
  const groupsEl = document.getElementById('groups');
  const tabsEl = document.getElementById('tabs');
  const toastEl = document.getElementById('toast');
  const dialog = document.getElementById('exportDialog');

  /* --------------------------- 数据准备 --------------------------- */

  const CONFIG = (window.LAYERS || []).map(normalizeLayer).filter(Boolean);

  if (!CONFIG.length) {
    hint.hidden = false;
    hint.textContent = 'js/config.js 里还没有图层';
    return;
  }

  const GROUPS = buildGroups();
  const groupById = new Map(GROUPS.map((g) => [g.id, g]));
  const byId = new Map(CONFIG.map((l) => [l.id, l]));

  // 图层没写 single 的，跟随所属分类
  CONFIG.forEach((l) => {
    if (l.single === null) {
      const g = groupById.get(l.group);
      l.single = g ? g.single : true;
    }
  });

  /** 图层顺序（靠前 = 在下层） */
  let order = CONFIG.map((l) => l.id);
  /** 谁穿着 */
  let onState = new Map(CONFIG.map((l) => [l.id, l.on]));

  function normalizeLayer(raw, i) {
    if (!raw || !raw.src) {
      console.warn('[dressup] 第 ' + (i + 1) + ' 条图层缺少 src，已跳过', raw);
      return null;
    }
    return {
      id: String(raw.id || 'layer-' + i),
      name: raw.name || raw.id || '未命名',
      group: raw.group ? String(raw.group) : 'other',
      src: raw.src,
      thumb: raw.thumb || raw.src,
      single: typeof raw.single === 'boolean' ? raw.single : null,
      on: raw.on !== false,
    };
  }

  /** 分类：先按 config 里声明的顺序，再补上图层里用到但没声明的 */
  function buildGroups() {
    const list = [];
    const declared = Array.isArray(window.GROUPS) ? window.GROUPS : [];

    declared.forEach((g, i) => {
      if (!g) return;
      const id = String(g.id || 'group-' + i);
      if (list.some((x) => x.id === id)) return;
      list.push({
        id,
        label: g.label || id,
        single: g.single !== false,
        required: !!g.required,
      });
    });

    CONFIG.forEach((l) => {
      if (!list.some((g) => g.id === l.group)) {
        list.push({ id: l.group, label: l.group, single: true, required: false });
      }
    });

    return list;
  }

  function labelOf(groupId) {
    const g = groupById.get(groupId);
    return g ? g.label : groupId;
  }

  function groupOf(layer) {
    return groupById.get(layer.group) || null;
  }

  /* --------------------------- 本地存档 --------------------------- */

  function loadSaved() {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    } catch (e) {
      console.warn('[dressup] 读取本地存档失败，使用默认配置', e);
    }
    if (!saved || typeof saved !== 'object') return;

    if (Array.isArray(saved.order)) {
      const kept = [];
      saved.order.forEach((id) => {
        if (byId.has(id) && !kept.includes(id)) kept.push(id);
      });
      const rest = CONFIG.map((l) => l.id).filter((id) => !kept.includes(id));
      order = kept.concat(rest);
    }

    if (saved.on && typeof saved.on === 'object') {
      CONFIG.forEach((l) => {
        if (Object.prototype.hasOwnProperty.call(saved.on, l.id)) {
          onState.set(l.id, !!saved.on[l.id]);
        }
      });
    }
  }

  function save() {
    const on = {};
    CONFIG.forEach((l) => { on[l.id] = isOn(l); });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ order, on }));
    } catch (e) {
      /* 隐私模式 / 本地文件限制时静默失败，不影响使用 */
    }
  }

  /* --------------------------- 状态查询 --------------------------- */

  function isOn(layer) {
    const g = groupOf(layer);
    if (g && g.required) return true;      // 必穿分类（本体）不允许脱
    return !!onState.get(layer.id);
  }

  function layerAt(id) { return byId.get(id) || null; }

  function orderedLayers() {
    return order.map(layerAt).filter(Boolean);
  }

  /* --------------------------- 舞台渲染 --------------------------- */

  const imgEls = new Map();

  function renderStage() {
    const shown = new Set();

    orderedLayers().forEach((l) => {
      if (!isOn(l)) return;
      shown.add(l.id);
      let img = imgEls.get(l.id);
      if (!img) {
        img = new Image();
        img.className = 'layer';
        img.dataset.id = l.id;
        img.alt = l.name;
        img.draggable = false;
        img.src = l.src;
        imgEls.set(l.id, img);
      }
      // appendChild 会把节点移到末尾：数组后 = DOM 后 = 盖在上面
      stage.appendChild(img);
    });

    imgEls.forEach((img, id) => {
      if (!shown.has(id) && img.parentNode) img.parentNode.removeChild(img);
    });

    hint.hidden = shown.size > 0;
  }

  /* --------------------------- 衣橱面板 --------------------------- */

  function buildPanel() {
    groupsEl.innerHTML = '';
    const used = GROUPS.filter((g) => CONFIG.some((l) => l.group === g.id));

    used.forEach((g, idx) => {
      const items = CONFIG.filter((l) => l.group === g.id);

      const section = document.createElement('section');
      section.className = 'group' + (idx === 0 ? ' is-active' : '');
      section.dataset.group = g.id;

      const title = document.createElement('div');
      title.className = 'group-title';
      title.appendChild(document.createTextNode(g.label));
      if (g.required) title.appendChild(makeMuted('必穿'));
      else if (g.single) title.appendChild(makeMuted('点已选中的可以脱下'));
      else title.appendChild(makeMuted('可多件叠加'));
      section.appendChild(title);

      const grid = document.createElement('div');
      grid.className = 'chips';

      if (g.single && !g.required) grid.appendChild(makeClearChip(g));
      items.forEach((l) => grid.appendChild(makeChip(l)));

      section.appendChild(grid);
      groupsEl.appendChild(section);
    });
  }

  function makeMuted(text) {
    const span = document.createElement('span');
    span.className = 'muted';
    span.textContent = text;
    return span;
  }

  /** 缩略图挂了就退回用原图，不至于显示一个裂图标 */
  function thumbWithFallback(img, layer) {
    img.src = layer.thumb;
    img.addEventListener('error', () => {
      if (img.dataset.fallback) return;      // 原图也挂了就到此为止
      img.dataset.fallback = '1';
      img.src = layer.src;
    });
  }

  function makeChip(layer) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.dataset.id = layer.id;
    btn.title = layer.name + ' · ' + labelOf(layer.group);
    btn.setAttribute('aria-pressed', 'false');

    const img = document.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    thumbWithFallback(img, layer);

    const label = document.createElement('span');
    label.textContent = layer.name;

    btn.appendChild(img);
    btn.appendChild(label);
    btn.addEventListener('click', () => toggleLayer(layer));
    return btn;
  }

  /** 「不穿」按钮：把这一组单选的都脱掉 */
  function makeClearChip(group) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip chip-clear';
    btn.dataset.clear = group.id;
    btn.title = '不穿' + group.label;
    btn.setAttribute('aria-pressed', 'false');

    const img = document.createElement('img');
    img.src = CLEAR_ICON;
    img.alt = '';

    const label = document.createElement('span');
    label.textContent = '不穿';

    btn.appendChild(img);
    btn.appendChild(label);
    btn.addEventListener('click', () => clearGroup(group.id));
    return btn;
  }

  const CLEAR_ICON = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
    '<circle cx="50" cy="50" r="32" fill="none" stroke="#C6DCF0" stroke-width="6"/>' +
    '<path d="M39 39 L61 61 M61 39 L39 61" stroke="#C6DCF0" stroke-width="6" stroke-linecap="round"/>' +
    '</svg>'
  );

  function toggleLayer(layer) {
    const g = groupOf(layer);
    if (g && g.required) {
      toast(g.label + '不能脱哦');
      return;
    }
    const next = !isOn(layer);
    if (next && layer.single) {
      CONFIG.forEach((o) => { if (o.group === layer.group) onState.set(o.id, false); });
    }
    onState.set(layer.id, next);
    render();
  }

  function clearGroup(groupId) {
    const g = groupById.get(groupId);
    if (g && g.required) return;
    CONFIG.forEach((o) => { if (o.group === groupId) onState.set(o.id, false); });
    render();
  }

  function syncChips() {
    groupsEl.querySelectorAll('.chip[data-id]').forEach((chip) => {
      const l = layerAt(chip.dataset.id);
      chip.setAttribute('aria-pressed', l && isOn(l) ? 'true' : 'false');
    });
    groupsEl.querySelectorAll('.chip[data-clear]').forEach((chip) => {
      const group = chip.dataset.clear;
      const anyOn = CONFIG.some((l) => l.group === group && isOn(l));
      chip.setAttribute('aria-pressed', anyOn ? 'false' : 'true');
    });
  }

  /* --------------------------- 手机端标签栏 --------------------------- */

  function buildTabs() {
    if (!tabsEl) return;

    const entries = GROUPS
      .filter((g) => CONFIG.some((l) => l.group === g.id))
      .map((g) => ({ id: g.id, label: g.label }));

    entries.push({ id: LAYERS_TAB, label: '图层' });

    tabsEl.innerHTML = '';
    entries.forEach((e, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tab';
      b.textContent = e.label;
      b.dataset.tab = e.id;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
      b.addEventListener('click', () => setActiveTab(e.id));
      tabsEl.appendChild(b);
    });

    setActiveTab(entries[0].id);
  }

  function setActiveTab(id) {
    if (!tabsEl) return;
    tabsEl.querySelectorAll('.tab').forEach((t) => {
      t.setAttribute('aria-selected', t.dataset.tab === id ? 'true' : 'false');
    });
    document.querySelectorAll('.panel .group').forEach((sec) => {
      sec.classList.toggle('is-active', sec.dataset.group === id);
    });
  }

  /* --------------------------- 图层顺序列表 --------------------------- */

  function renderList() {
    listEl.innerHTML = '';
    const topFirst = order.slice().reverse();   // 面板里最上面 = 舞台最上层

    topFirst.forEach((id) => {
      const l = layerAt(id);
      if (!l) return;
      listEl.appendChild(makeRow(l));
    });
  }

  function makeRow(layer) {
    const li = document.createElement('li');
    li.className = 'layer-row' + (isOn(layer) ? '' : ' off');
    li.dataset.id = layer.id;
    li.draggable = true;

    const grip = document.createElement('span');
    grip.className = 'grip';
    grip.textContent = '⠿';
    grip.setAttribute('aria-hidden', 'true');

    const thumb = document.createElement('img');
    thumb.className = 'layer-thumb';
    thumb.alt = '';
    thumbWithFallback(thumb, layer);

    const name = document.createElement('span');
    name.className = 'layer-name';
    name.textContent = layer.name;

    const tag = document.createElement('span');
    tag.className = 'layer-tag';
    tag.textContent = labelOf(layer.group);

    const idx = order.indexOf(layer.id);
    const up = makeMoveBtn('↑', layer, +1, idx === order.length - 1, '上移一层');
    const down = makeMoveBtn('↓', layer, -1, idx === 0, '下移一层');

    li.append(grip, thumb, name, tag, up, down);
    attachDrag(li, layer);
    return li;
  }

  function makeMoveBtn(text, layer, delta, disabled, title) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mv';
    btn.textContent = text;
    btn.title = title;
    btn.setAttribute('aria-label', layer.name + ' ' + title);
    btn.dataset.dir = delta > 0 ? 'up' : 'down';
    btn.disabled = disabled;
    btn.addEventListener('click', () => moveLayer(layer.id, delta));
    return btn;
  }

  /** delta = +1 往上（更靠上层），-1 往下 */
  function moveLayer(id, delta) {
    const i = order.indexOf(id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= order.length) return;
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
    render();

    const row = listEl.querySelector('.layer-row[data-id="' + cssEscape(id) + '"]');
    if (row) {
      const btn = row.querySelector('.mv[data-dir="' + (delta > 0 ? 'up' : 'down') + '"]');
      if (btn && !btn.disabled) btn.focus();
    }
  }

  /* --------------------------- 拖拽排序 --------------------------- */

  let dragId = null;

  function attachDrag(li, layer) {
    li.addEventListener('dragstart', (e) => {
      dragId = layer.id;
      li.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', layer.id); } catch (err) { /* 忽略 */ }
    });

    li.addEventListener('dragend', () => {
      dragId = null;
      li.classList.remove('dragging');
      clearDropMarks();
    });

    li.addEventListener('dragover', (e) => {
      if (!dragId || dragId === layer.id) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const rect = li.getBoundingClientRect();
      const after = e.clientY - rect.top > rect.height / 2;
      clearDropMarks();
      li.classList.add('drop-target');
      if (after) li.classList.add('after');
    });

    li.addEventListener('dragleave', () => {
      li.classList.remove('drop-target', 'after');
    });

    li.addEventListener('drop', (e) => {
      e.preventDefault();
      if (!dragId || dragId === layer.id) return;
      const rect = li.getBoundingClientRect();
      const after = e.clientY - rect.top > rect.height / 2;

      const display = order.slice().reverse();          // 面板顺序：上 → 下
      const from = display.indexOf(dragId);
      if (from < 0) return;
      display.splice(from, 1);
      const to = display.indexOf(layer.id);
      display.splice(after ? to + 1 : to, 0, dragId);

      order = display.reverse();
      dragId = null;
      clearDropMarks();
      render();
    });
  }

  function clearDropMarks() {
    listEl.querySelectorAll('.drop-target').forEach((el) => {
      el.classList.remove('drop-target', 'after');
    });
  }

  function cssEscape(value) {
    if (window.CSS && CSS.escape) return CSS.escape(value);
    return String(value).replace(/["\\]/g, '\\$&');
  }

  /* --------------------------- 随机 / 还原 --------------------------- */

  function randomize() {
    GROUPS.forEach((g) => {
      const items = CONFIG.filter((l) => l.group === g.id);
      if (!items.length) return;

      if (g.required) {
        items.forEach((l) => onState.set(l.id, true));
        return;
      }

      if (g.single) {
        items.forEach((l) => onState.set(l.id, false));
        if (Math.random() < 0.85) {
          onState.set(items[Math.floor(Math.random() * items.length)].id, true);
        }
      } else {
        items.forEach((l) => onState.set(l.id, Math.random() < 0.42));
      }
    });
    render();
  }

  function resetAll() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* 忽略 */ }
    order = CONFIG.map((l) => l.id);
    onState = new Map(CONFIG.map((l) => [l.id, l.on]));
    render();
    toast('已还原成 config.js 的默认设置');
  }

  /* --------------------------- 导出配置 --------------------------- */

  function buildConfigText() {
    const lines = ['window.LAYERS = ['];

    orderedLayers().forEach((l) => {
      lines.push('  {');
      lines.push("    id: '" + l.id + "',");
      lines.push("    name: '" + l.name + "',");
      lines.push("    group: '" + l.group + "',");
      lines.push("    src: '" + l.src + "',");
      lines.push("    thumb: '" + l.thumb + "',");
      lines.push('    single: ' + l.single + ',');
      lines.push('    on: ' + (isOn(l) ? 'true' : 'false') + ',');
      lines.push('  },');
    });

    lines.push('];');
    return lines.join('\n');
  }

  function openExport() {
    document.getElementById('exportCode').textContent = buildConfigText();
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function closeExport() {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  function copyExport() {
    const text = document.getElementById('exportCode').textContent;
    const done = () => toast('已复制，去覆盖 js/config.js 里的 window.LAYERS');
    const fail = () => {
      const pre = document.getElementById('exportCode');
      const range = document.createRange();
      range.selectNodeContents(pre);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      toast('已选中，按 Ctrl+C 复制');
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fail);
    } else {
      fail();
    }
  }

  /* --------------------------- 小提示 --------------------------- */

  let toastTimer = null;
  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  /* --------------------------- 总渲染 --------------------------- */

  function render() {
    renderStage();
    syncChips();
    renderList();
    save();
  }

  /* --------------------------- 事件绑定 --------------------------- */

  document.getElementById('randomBtn').addEventListener('click', randomize);
  document.getElementById('resetBtn').addEventListener('click', resetAll);
  document.getElementById('exportBtn').addEventListener('click', openExport);
  document.getElementById('closeExport').addEventListener('click', closeExport);
  document.getElementById('copyExport').addEventListener('click', copyExport);

  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) closeExport();
  });

  /* --------------------------- 启动 --------------------------- */

  loadSaved();
  CONFIG.forEach((l) => {
    const g = groupOf(l);
    if (g && g.required) onState.set(l.id, true);
  });

  buildPanel();
  buildTabs();
  render();
})();
