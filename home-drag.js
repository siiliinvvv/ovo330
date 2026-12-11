/* ============================================================
 * home-drag.js —— 主屏 App 图标「长按拖拽移动」增强
 *
 * - 作用域：#home-screen 内的应用图标（.desktop-app-icon / .small-widget）
 * - 长按 ~420ms 进入拖拽态：出现幽灵图标跟随手指/鼠标，原位置留占位
 * - 拖动过程中实时与目标交换位置；松手落位并保存到 localStorage
 * - 短按仍然正常 onclick 打开 App；拖拽后抑制误触点击
 * - 刷新后按保存顺序还原
 * ============================================================ */
(function () {
  'use strict';

  var STORE_KEY = 'ovoii_home_icon_order_v1';
  var LONG_PRESS = 420;
  var MOVE_TOL = 10;
  var ICON_SEL = '#home-screen .desktop-app-icon, #home-screen .small-widget';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  function injectStyle() {
    if ($('#home-drag-style')) return;
    var st = document.createElement('style');
    st.id = 'home-drag-style';
    st.textContent = [
      ICON_SEL + '{touch-action:manipulation;}',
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
      var ck = containerKey(el);
      var order = store[ck];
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

  function saveCurrent(box) {
    var store = readStore();
    store[containerKey(box.firstElementChild || box)] = $$(':scope > .desktop-app-icon, :scope > .small-widget', box).map(keyOf);
    // containerKey from a child is stable even if box has no icons (edge case)
    saveStore(store);
  }

  var pressTimer = null, drag = null, hint = null;

  function ensureHint() {
    if (hint) return hint;
    hint = document.createElement('div');
    hint.className = 'hd-hint';
    hint.textContent = '松手放置 · 拖动调整位置';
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
    var el = e.target.closest ? e.target.closest(ICON_SEL.replace('#home-screen ', '')) : null;
    if (!el || !$('#home-screen').contains(el)) return;
    var p = point(e);
    var start = { x: p.x, y: p.y, el: el, box: el.parentNode };
    clearTimeout(pressTimer);
    pressTimer = setTimeout(function () { begin(start); }, LONG_PRESS);
    drag = { phase: 'pending', start: start, moved: false };
    document.addEventListener('pointermove', onMove, { passive: false });
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onUp);
    document.addEventListener('touchmove', blockTouch, { passive: false });
  }

  function point(e) {
    if (e.touches && e.touches[0]) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    return { x: e.clientX, y: e.clientY };
  }

  function blockTouch(e) { if (drag && drag.phase === 'active') e.preventDefault(); }

  function begin(start) {
    if (!drag || drag.phase !== 'pending') return;
    drag.phase = 'active';
    drag.moved = true;
    var p = drag.last || start;
    start.el.classList.add('hd-dragging');
    drag.ghost = makeGhost(start.el, p.x, p.y);
    ensureHint().classList.add('show');
    if (navigator.vibrate) { try { navigator.vibrate(15); } catch (e) {} }
  }

  function onMove(e) {
    if (!drag || drag.phase === 'pending') {
      if (!drag) return;
      var p0 = point(e);
      drag.last = p0;
      if (Math.abs(p0.x - drag.start.x) > MOVE_TOL || Math.abs(p0.y - drag.start.y) > MOVE_TOL) {
        clearTimeout(pressTimer);
        cleanupListeners();
        drag = null;
      }
      return;
    }
    if (drag.phase !== 'active') return;
    e.preventDefault();
    var p = point(e);
    drag.last = p;
    if (drag.ghost) { drag.ghost.style.left = p.x + 'px'; drag.ghost.style.top = p.y + 'px'; }

    var el = drag.start.el, box = drag.start.box;
    if (!document.contains(el)) { box = $('#' + (box.id || '')) || box; }
    var under = document.elementFromPoint(p.x, p.y);
    var target = under && under.closest ? under.closest(ICON_SEL.replace('#home-screen ', '')) : null;
    if (!target || target === el || target.parentNode !== box) return;
    var r = target.getBoundingClientRect();
    var before = p.y < r.top + r.height / 2;
    box.insertBefore(el, before ? target : target.nextSibling);
  }

  function onUp(e) {
    clearTimeout(pressTimer);
    if (drag && drag.phase === 'active') {
      var box = drag.start.box;
      drag.start.el.classList.remove('hd-dragging');
      if (drag.ghost && drag.ghost.parentNode) drag.ghost.parentNode.removeChild(drag.ghost);
      if (hint) hint.classList.remove('show');
      saveCurrent(box);
      suppressClick();
    }
    cleanupListeners();
    drag = null;
  }

  function cleanupListeners() {
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onUp);
    document.removeEventListener('touchmove', blockTouch);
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
    $('#home-screen').addEventListener('pointerdown', onDown, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 60); });
  } else {
    setTimeout(init, 60);
  }

  window.homeDrag = { restore: restore, reset: function () { localStorage.removeItem(STORE_KEY); } };
})();
