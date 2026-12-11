/* ============================================================
 * home-drag.js —— 主屏 App 图标「长按拖拽移动」增强
 *
 * - 作用域：#home-screen 内的应用图标（.desktop-app-icon / .small-widget）
 * - 长按 ~420ms 进入拖拽态：出现幽灵图标跟随手指/鼠标，原位留占位
 * - 拖动时只移动图标，不再带动主屏翻页（原生翻页手势被拦在捕获阶段）
 * - 拖到屏幕左右边缘停留约 0.5s 会翻到另一屏，可跨屏放置
 * - 松手落位并保存到 localStorage；短按仍然打开 App；拖拽后抑制误触点击
 * ============================================================ */
(function () {
  'use strict';

  var STORE_KEY = 'ovoii_home_icon_order_v1';
  var LONG_PRESS = 420;   // 长按判定
  var MOVE_TOL = 10;      // 长按前允许的抖动
  var SWIPE_TOL = 30;     // 长按前横滑多少算翻页
  var EDGE_ZONE = 42;     // 左右边缘热区宽度
  var EDGE_HOLD = 480;    // 边缘悬停多久翻页
  var ICON_SEL = '#home-screen .desktop-app-icon, #home-screen .small-widget';
  var ICON_LOCAL = '.desktop-app-icon, .small-widget';
  // 注意：ICON_SEL 带逗号，后面直接拼 ' img' 只会作用到最后一项，必须单独列一份
  var ICON_IMG_SEL = '#home-screen .desktop-app-icon img, #home-screen .small-widget img';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  function injectStyle() {
    if ($('#home-drag-style')) return;
    var st = document.createElement('style');
    st.id = 'home-drag-style';
    st.textContent = [
      // 长按拖拽的三件套：禁掉浏览器自己的滚动/拨号/选中，否则手指一停就弹菜单
      ICON_SEL + '{touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;}',
      // 图标里的 <img> 不再接收指针事件：桌面端拖动图片会触发浏览器原生「拖拽图片」，
      // 那一瞬间指针序列被 pointercancel 掐断，长按拖拽就永远起不来
      ICON_IMG_SEL + '{pointer-events:none;-webkit-user-drag:none;user-select:none;}',
      ICON_SEL + '.hd-dragging{opacity:.28;filter:grayscale(.4);}',
      '.hd-ghost{position:fixed;z-index:2147483000;pointer-events:none;margin:0;',
        'display:flex;flex-direction:column;align-items:center;gap:8px;',
        'transform:translate(-50%,-50%) scale(1.1);opacity:.92;',
        'filter:drop-shadow(0 8px 14px rgba(0,0,0,.28));}',
      '.hd-ghost .icon-bg-desktop,.hd-ghost .small-widget-icon-wrapper{box-shadow:0 0 0 2px var(--accent-color,#ff2442);}',
      '.hd-hint{position:fixed;left:50%;top:14%;transform:translateX(-50%);z-index:2147483001;',
        'padding:8px 16px;border-radius:20px;background:rgba(0,0,0,.72);color:#fff;font-size:13px;',
        'pointer-events:none;opacity:0;transition:opacity .18s;}',
      '.hd-hint.show{opacity:1;}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function keyOf(el) {
    if (el.dataset.hdKey) return el.dataset.hdKey;
    var img = el.querySelector('img');
    var k = (img && img.id) || el.getAttribute('onclick') ||
      (el.querySelector('.label,.small-widget-label') || {}).textContent || el.className;
    k = (k || '').trim().replace(/\s+/g, ' ');
    el.dataset.hdKey = k;
    return k;
  }

  function containerKey(el) {
    var box = el.parentNode;
    if (!box.dataset.hdContainer) {
      var base = box.id || box.className || 'box';
      var same = $$('#home-screen ' + (box.id ? '#' + box.id : '.' + String(box.className).trim().split(/\s+/).join('.')));
      var i = same.indexOf(box);
      box.dataset.hdContainer = base + '#' + (i < 0 ? 0 : i);
    }
    return box.dataset.hdContainer;
  }

  function readStore() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }

  function saveStore(data) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch (e) {}
  }

  function restore() {
    var store = readStore();
    if (!Object.keys(store).length) return;
    $$(ICON_SEL).forEach(function (el) {
      var box = el.parentNode;
      var order = store[containerKey(el)];
      if (!order || !order.length) return;
      var kids = $$(':scope > .desktop-app-icon, :scope > .small-widget', box);
      kids.sort(function (a, b) {
        var ia = order.indexOf(keyOf(a)), ib = order.indexOf(keyOf(b));
        if (ia < 0) ia = 999; if (ib < 0) ib = 999;
        return ia - ib;
      });
      kids.forEach(function (k) { box.appendChild(k); });
    });
  }

  // 保存当前所有图标容器的顺序（支持跨屏拖拽后多个容器都落盘）
  function saveAll() {
    var store = readStore();
    var boxes = [];
    $$(ICON_SEL).forEach(function (el) {
      var b = el.parentNode;
      if (!b || boxes.indexOf(b) >= 0) return;
      boxes.push(b);
      store[containerKey(b)] = $$(':scope > .desktop-app-icon, :scope > .small-widget', b).map(keyOf);
    });
    saveStore(store);
  }

  /* ---------------- 主屏翻页（拖到边缘时用） ---------------- */

  var pageIdx = 0;

  function pagesEl() { return document.getElementById('home-screen-pages'); }

  function syncPageIdx() {
    var el = pagesEl();
    if (!el) return;
    var t = el.style.transform || '';
    var m = /translateX\((-?[\d.]+)%\)/.exec(t);
    if (m) { pageIdx = parseFloat(m[1]) < -1 ? 1 : 0; return; }
    var mt = /matrix\(([^)]+)\)/.exec(getComputedStyle(el).transform || '');
    if (mt) {
      var parts = mt[1].split(',');
      var x = parseFloat(parts[4] || '0') || 0;
      pageIdx = x < -1 ? 1 : 0;
    }
  }

  function setPage(i, animate) {
    var el = pagesEl();
    if (!el) return;
    i = i ? 1 : 0;
    if (!animate) {
      el.style.transition = 'none';
      el.style.transform = i ? 'translateX(-50%)' : 'translateX(0%)';
      // 下一帧恢复过渡，避免影响后续手势
      requestAnimationFrame(function () { setTimeout(function () { el.style.transition = ''; }, 32); });
    } else {
      el.style.transition = '';
      el.style.transform = i ? 'translateX(-50%)' : 'translateX(0%)';
    }
    pageIdx = i;
    $$('#home-screen-pagination .pagination-dot').forEach(function (d, k) {
      d.classList.toggle('active', k === i);
    });
  }

  /* ---------------- 拖拽 ---------------- */

  var pressTimer = null, drag = null, hint = null, edgeTimer = null, edgeDir = 0;
  var lastDownAt = 0, lastDownEl = null;

  function ensureHint() {
    if (hint) return hint;
    hint = document.createElement('div');
    hint.className = 'hd-hint';
    hint.textContent = '松手放置 · 拖到边缘可换屏';
    document.body.appendChild(hint);
    return hint;
  }

  function makeGhost(el, x, y) {
    var g = el.cloneNode(true);
    g.classList.add('hd-ghost');
    g.removeAttribute('onclick');
    g.style.width = Math.round(el.getBoundingClientRect().width) + 'px';
    g.style.left = x + 'px';
    g.style.top = y + 'px';
    document.body.appendChild(g);
    return g;
  }

  function onDown(e) {
    if (e.button != null && e.button !== 0) return;
    var el = e.target && e.target.closest ? e.target.closest(ICON_LOCAL) : null;
    var home = document.getElementById('home-screen');
    if (!el || !home || !home.contains(el)) return;   // 非图标 → 放行，主屏照常翻页

    // 关键：拦住原生主屏翻页手势（pointerdown / touchstart 都拦），
    // 否则长按图标时整屏会跟着横向平移，图标反而拖不动。
    // 横滑翻页改由下面的 onMove 自行处理，保证图标上起手也能翻页。
    if (e.stopPropagation) e.stopPropagation();

    // pointerdown 与 touchstart 会成对触发，同一次按下只初始化一次
    var now = Date.now();
    if (now - lastDownAt < 90 && lastDownEl === el) return;
    lastDownAt = now;
    lastDownEl = el;

    var p = point(e);
    var start = { x: p.x, y: p.y, el: el, box: el.parentNode, at: Date.now() };
    clearTimeout(pressTimer);
    pressTimer = setTimeout(function () { begin(start); }, LONG_PRESS);
    drag = { phase: 'pending', start: start, last: p };

    document.addEventListener('pointermove', onMove, { passive: false });
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onUp);
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onUp);
    document.addEventListener('touchcancel', onUp);
  }

  function point(e) {
    if (e.touches && e.touches[0]) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    if (e.changedTouches && e.changedTouches[0] && !e.clientX) {
      return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
    }
    return { x: e.clientX, y: e.clientY };
  }

  function begin(start) {
    if (!drag || drag.phase !== 'pending') return;
    drag.phase = 'active';
    var p = drag.last || start;
    start.el.classList.add('hd-dragging');
    drag.ghost = makeGhost(start.el, p.x, p.y);
    ensureHint().classList.add('show');
    if (navigator.vibrate) { try { navigator.vibrate(15); } catch (e) {} }
  }

  // 拖到左右边缘 → 悬停一会儿翻页，让图标可以放到另一屏
  function checkEdge(p) {
    var vw = window.innerWidth || 390;
    var dir = 0;
    if (p.x <= EDGE_ZONE && pageIdx > 0) dir = -1;
    else if (p.x >= vw - EDGE_ZONE && pageIdx < 1) dir = 1;
    if (dir === edgeDir) return;
    clearTimeout(edgeTimer);
    edgeDir = dir;
    if (!dir) return;
    edgeTimer = setTimeout(function () {
      setPage(pageIdx + dir, true);
      if (navigator.vibrate) { try { navigator.vibrate(10); } catch (e) {} }
      edgeDir = 0;
    }, EDGE_HOLD);
  }

  function onMove(e) {
    if (!drag) return;
    var p = point(e);

    if (drag.phase === 'pending') {
      drag.last = p;
      var dx = p.x - drag.start.x, dy = p.y - drag.start.y;
      var adx = Math.abs(dx), ady = Math.abs(dy);
      var held = Date.now() - drag.start.at;
      // 手指动了就不再算长按，但仍继续判断是不是翻页手势
      if (adx > MOVE_TOL || ady > MOVE_TOL) clearTimeout(pressTimer);
      // 定时器被浏览器节流、或长按期间手抖把它清掉了：只要按够时长就照常进入拖拽
      if (held >= LONG_PRESS && adx <= SWIPE_TOL && ady <= SWIPE_TOL) { begin(drag.start); return; }
      // 横向为主且过阈值 → 翻页（图标上起手也能翻屏）
      if (adx > SWIPE_TOL && adx > ady * 1.2) {
        if (dx < 0 && pageIdx < 1) setPage(1, true);
        else if (dx > 0 && pageIdx > 0) setPage(0, true);
        suppressClick();
        cleanupListeners();
        drag = null;
        return;
      }
      // 纵向为主 → 不是翻页，也不是长按
      if (ady > SWIPE_TOL && ady > adx * 0.8) {
        cleanupListeners();
        drag = null;
      }
      return;
    }
    if (drag.phase !== 'active') return;

    if (e.cancelable) e.preventDefault();
    drag.last = p;
    if (drag.ghost) { drag.ghost.style.left = p.x + 'px'; drag.ghost.style.top = p.y + 'px'; }
    checkEdge(p);

    var el = drag.start.el;
    if (!document.contains(el)) return;

    var under = document.elementFromPoint(p.x, p.y);
    var target = under && under.closest ? under.closest(ICON_LOCAL) : null;
    if (!target || target === el || el.contains(target)) return;

    var box = target.parentNode;
    if (!box) return;

    var r = target.getBoundingClientRect();
    // 同一行按左右判断，否则按上下判断（适配网格与纵向列表）
    var sameRow = p.y > r.top - r.height * 0.3 && p.y < r.bottom + r.height * 0.3;
    var before = sameRow ? (p.x < r.left + r.width / 2) : (p.y < r.top + r.height / 2);

    box.insertBefore(el, before ? target : target.nextSibling);
    drag.box = box;
  }

  function onUp() {
    clearTimeout(pressTimer);
    clearTimeout(edgeTimer);
    edgeDir = 0;
    if (drag && drag.phase === 'active') {
      drag.start.el.classList.remove('hd-dragging');
      if (drag.ghost && drag.ghost.parentNode) drag.ghost.parentNode.removeChild(drag.ghost);
      if (hint) hint.classList.remove('show');
      saveAll();
      suppressClick();
    }
    cleanupListeners();
    drag = null;
  }

  function cleanupListeners() {
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onUp);
    document.removeEventListener('touchmove', onMove);
    document.removeEventListener('touchend', onUp);
    document.removeEventListener('touchcancel', onUp);
  }

  var suppressUntil = 0;
  function suppressClick() {
    suppressUntil = Date.now() + 600;
  }
  document.addEventListener('click', function (e) {
    if (Date.now() < suppressUntil) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  function init() {
    injectStyle();
    restore();
    syncPageIdx();

    // 图标里的图片一律不可原生拖拽（含后续动态插入的）
    $$(ICON_SEL).forEach(function (el) {
      el.setAttribute('draggable', 'false');
      $$('img', el).forEach(function (img) { img.setAttribute('draggable', 'false'); });
    });

    var pages = pagesEl();
    if (pages) {
      new MutationObserver(syncPageIdx).observe(pages, { attributes: true, attributeFilter: ['style'] });
    }

    var home = document.getElementById('home-screen');
    if (!home) return;

    // 浏览器原生图片拖拽 / 长按菜单会直接掐断指针序列，必须在捕获阶段拦掉
    home.addEventListener('dragstart', function (e) {
      if (e.target && e.target.closest && e.target.closest(ICON_LOCAL)) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
    home.addEventListener('contextmenu', function (e) {
      if (e.target && e.target.closest && e.target.closest(ICON_LOCAL)) e.preventDefault();
    }, true);
    home.addEventListener('selectstart', function (e) {
      if (e.target && e.target.closest && e.target.closest(ICON_LOCAL)) e.preventDefault();
    }, true);

    // 捕获阶段：先于主屏翻页处理器执行，只在按到图标时拦截
    home.addEventListener('pointerdown', onDown, true);
    home.addEventListener('touchstart', onDown, { capture: true, passive: false });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 60); });
  } else {
    setTimeout(init, 60);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') syncPageIdx();
  });

  window.homeDrag = { restore: restore, reset: function () { localStorage.removeItem(STORE_KEY); } };
})();
