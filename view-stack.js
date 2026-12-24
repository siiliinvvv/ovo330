/* view-stack.js —— Z-index 物理视图栈 + 手势返回（v2.9.67）
 *
 * 解决：
 *   1) 原来 .screen 非 active 用 display:none / visibility:hidden，切页/返回时下层页面
 *      不在 DOM 渲染里，边缘右滑或返回过程中会露出白底（白屏）；
 *   2) 浏览器/系统返回手势（iOS 边缘右滑、Android 返回键、微信返回）直接触发浏览器
 *      历史后退，容易直接退出页面/小红书内部页面，回不到上一屏。
 *
 * 做法：
 *   · 接管 window.showScreen（以及 switchToCharScreen），把走过的页面按顺序压入视图栈；
 *   · 栈内页面保留渲染、叠加 z-index，新页面从右侧滑入，返回时上层页面向右滑出，
 *     下层页面一直在下面，全程不白屏；
 *   · 每次压栈同步一条 history 记录，popstate（浏览器手势/返回键）→ 在应用内弹栈 +
 *     同样的滑出动画；同时自实现左缘 26px 的跟手右滑返回（PWA/桌面/安卓浏览器）。
 * 只做旁路包装，不改主脚本。
 */
(function () {
  'use strict';
  if (window.__viewStackLoaded) return;
  window.__viewStackLoaded = true;

  var VERSION = '20261224a';
  var EDGE = 26;          // 左缘热区宽度
  var DURATION = 280;     // 与 view-stack.css 的 transition 对齐
  var RENDER_LIMIT = 4;   // 最多同时保留渲染的栈层数（控制内存）

  var rootStack = [];
  var charStack = [];
  var rawShow = null;
  var rawCharShow = null;
  var historyTotal = 0;
  var suppressPopUntil = 0;

  /* ---------------- 通用小工具 ---------------- */
  function $(id) { return document.getElementById(id); }
  function isDirectScreen(el) { return !!(el && el.parentNode && el.parentNode.id === 'phone-screen'); }
  function isCharScreen(el) { return !!(el && el.parentNode && el.parentNode.id === 'character-phone-screen'); }
  function stripLayer(el) {
    if (!el) return;
    el.classList.remove('vs-layer', 'vs-top', 'vs-under', 'vs-bottom', 'vs-leaving', 'vs-noanim', 'vs-dragging');
    el.style.transform = '';
    el.style.removeProperty('--vs-z');
    el.style.removeProperty('transition');
  }

  /* ---------------- 根视图栈（.screen） ---------------- */
  function rootScreens() {
    return Array.prototype.slice.call(document.querySelectorAll('#phone-screen > .screen'));
  }
  function renderRoot() {
    var start = Math.max(0, rootStack.length - RENDER_LIMIT);
    rootScreens().forEach(function (el) {
      var idx = rootStack.indexOf(el.id);
      if (idx < start) {
        if (!el.classList.contains('vs-leaving') && !el.classList.contains('vs-dragging')) stripLayer(el);
      }
    });
    for (var i = start; i < rootStack.length; i++) {
      var el = $(rootStack[i]);
      if (!el) continue;
      el.classList.add('vs-layer');
      el.classList.toggle('vs-top', i === rootStack.length - 1);
      el.classList.toggle('vs-under', i < rootStack.length - 1);
      el.classList.toggle('vs-bottom', i === 0);
      el.classList.toggle('vs-dragging', false);
      el.style.setProperty('--vs-z', String(10 + i));
    }
  }
  function rootPush(id) {
    var el = $(id);
    if (!el) return false;
    // 若该页此前被裁剪过渲染，先放到右侧待入场
    el.classList.add('vs-layer', 'vs-noanim');
    el.classList.remove('vs-leaving', 'vs-dragging');
    el.style.transform = 'translate3d(100%,0,0)';
    rootStack.push(id);
    renderRoot();
    void el.offsetWidth;
    el.classList.remove('vs-noanim');
    el.style.transform = 'translate3d(0,0,0)';
    setTimeout(function () {
      if (el.classList.contains('vs-top') && !el.classList.contains('vs-dragging')) el.style.transform = '';
    }, DURATION + 50);
    return true;
  }
  /* 弹到指定下标：上层顶部页向右滑出，目标页保留在下面 */
  function rootPopTo(index, animate) {
    if (index < 0 || index >= rootStack.length - 1) return 0;
    var leaving = rootStack.slice(index + 1);
    var topEl = $(leaving[leaving.length - 1]);
    // 中间层直接丢弃渲染
    for (var k = 0; k < leaving.length - 1; k++) {
      var mid = $(leaving[k]);
      if (mid) stripLayer(mid);
    }
    rootStack = rootStack.slice(0, index + 1);
    if (topEl) {
      topEl.classList.add('vs-leaving');
      topEl.classList.remove('vs-top', 'vs-dragging');
    }
    renderRoot();
    var target = $(rootStack[rootStack.length - 1]);
    if (target) { target.classList.add('vs-top', 'active'); }
    if (topEl) {
      topEl.classList.remove('active');
      if (!animate) topEl.classList.add('vs-noanim');
      void topEl.offsetWidth;
      topEl.style.transform = 'translate3d(100%,0,0)';
      setTimeout(function () { stripLayer(topEl); }, animate ? DURATION + 40 : 20);
    }
    trimRootDom();
    return leaving.length;
  }
  function trimRootDom() {
    // rootStack 数组仍保留用于返回，只把超出 RENDER_LIMIT 的层从 DOM 渲染里摘掉（在下一次 renderRoot 已处理）
  }

  /* ---------------- 角色手机内部视图栈（.char-screen） ---------------- */
  function charScreens() {
    return Array.prototype.slice.call(document.querySelectorAll('#character-phone-screen > .char-screen'));
  }
  function renderChar() {
    if (!charStack.length) charStack = ['char-home-screen'];
    var start = Math.max(0, charStack.length - RENDER_LIMIT);
    charScreens().forEach(function (el) {
      var idx = charStack.indexOf(el.id);
      if (idx < start) {
        if (!el.classList.contains('vs-leaving') && !el.classList.contains('vs-dragging')) stripLayer(el);
      }
    });
    for (var i = start; i < charStack.length; i++) {
      var el = $(charStack[i]);
      if (!el) continue;
      el.classList.add('vs-layer');
      el.classList.toggle('vs-top', i === charStack.length - 1);
      el.classList.toggle('vs-under', i < charStack.length - 1);
      el.classList.toggle('vs-bottom', i === 0);
      el.style.setProperty('--vs-z', String(2 + i));
    }
  }
  function charPush(id) {
    var el = $(id);
    if (!el) return false;
    el.classList.add('vs-layer', 'vs-noanim');
    el.classList.remove('vs-leaving', 'vs-dragging');
    el.style.transform = 'translate3d(100%,0,0)';
    charStack.push(id);
    renderChar();
    void el.offsetWidth;
    el.classList.remove('vs-noanim');
    el.style.transform = 'translate3d(0,0,0)';
    setTimeout(function () {
      if (el.classList.contains('vs-top') && !el.classList.contains('vs-dragging')) el.style.transform = '';
    }, DURATION + 50);
    return true;
  }
  function charPopTo(index, animate) {
    if (index < 0 || index >= charStack.length - 1) return 0;
    var leaving = charStack.slice(index + 1);
    var topEl = $(leaving[leaving.length - 1]);
    for (var k = 0; k < leaving.length - 1; k++) {
      var mid = $(leaving[k]);
      if (mid) stripLayer(mid);
    }
    charStack = charStack.slice(0, index + 1);
    if (topEl) {
      topEl.classList.add('vs-leaving');
      topEl.classList.remove('vs-top', 'vs-dragging');
    }
    renderChar();
    var cTarget = $(charStack[charStack.length - 1]);
    if (cTarget) cTarget.classList.add('active', 'vs-top');
    if (topEl) {
      topEl.classList.remove('active');
      if (!animate) topEl.classList.add('vs-noanim');
      void topEl.offsetWidth;
      topEl.style.transform = 'translate3d(100%,0,0)';
      setTimeout(function () { stripLayer(topEl); }, animate ? DURATION + 40 : 20);
    }
    return leaving.length;
  }
  function resetCharStack() {
    charScreens().forEach(function (el) { if (el.id !== 'char-home-screen') stripLayer(el); });
    charStack = ['char-home-screen'];
    renderChar();
  }

  /* ---------------- 历史记录同步 ---------------- */
  function stateObj() {
    return { vsTotal: historyTotal, rootDepth: rootStack.length, charDepth: charStack.length, vs: 1 };
  }
  function pushHistoryState() {
    historyTotal++;
    try { history.pushState(stateObj(), ''); } catch (e) {}
  }
  function goHistoryBack(delta) {
    if (delta <= 0) return;
    suppressPopUntil = Date.now() + 600;
    historyTotal = Math.max(0, historyTotal - delta);
    try { history.go(-delta); } catch (e) {}
  }

  /* ---------------- 接管 showScreen ---------------- */
  /* 把「当前真正 active 的屏幕」同步进视图栈：
     无论是通过 window.showScreen 还是主脚本内部直接切 .active，最终都走这里。 */
  function syncActive(id) {
    id = String(id);
    var el = $(id);
    if (!el) return;
    if (isCharScreen(el)) { charOnShow(id); return; }
    if (!isDirectScreen(el)) return;
    if (!rootStack.length) { rootStack = [id]; renderRoot(); return; }
    var topId = rootStack[rootStack.length - 1];
    if (id === topId) { renderRoot(); return; }
    var idx = rootStack.indexOf(id);
    if (idx >= 0) {
      var n = rootPopTo(idx, true);
      if (n) goHistoryBack(n);
    } else {
      if (rootPush(id)) pushHistoryState();
    }
    if (id === 'character-phone-screen') {
      if (charStack.length !== 1 || charStack[0] !== 'char-home-screen') resetCharStack();
    }
  }

  function installShowScreen() {
    if (window.__vsShowHooked) return;
    window.__vsShowHooked = true;
    // 主脚本已在 defer 阶段把 window.showScreen 指向它自己的函数，先接住再接管
    if (!rawShow && typeof window.showScreen === 'function') rawShow = window.showScreen;
    function wrapper(id) {
      if (!rawShow) return;
      var ret = rawShow.apply(this, arguments);
      try { syncActive(String(id)); } catch (e) { /* 动画/栈异常不能影响主流程 */ }
      return ret;
    }
    // 用普通函数替换（不用 get/set 访问器）：其它模块（app-usage-sense 等）会
    // 「读 window.showScreen → 包一层 → 写回」，普通属性下链路是 新包装→本包装→主脚本，
    // 访问器则会把「新包装→本包装」再次存成 rawShow 造成互相递归。
    window.showScreen = wrapper;
  }

  function charOnShow(id) {
    var el = $(id);
    if (!el || !isCharScreen(el)) return;
    var inPhone = rootStack[rootStack.length - 1] === 'character-phone-screen';
    if (!charStack.length) charStack = ['char-home-screen'];
    var idx = charStack.indexOf(id);
    if (idx >= 0) {
      if (idx < charStack.length - 1) {
        var popped = charPopTo(idx, true);
        if (inPhone) goHistoryBack(popped);
      } else {
        renderChar();
      }
    } else {
      if (charPush(id) && inPhone) pushHistoryState();
    }
  }

  function installSwitchToCharScreen() {
    if (window.__vsCharHooked) return;
    window.__vsCharHooked = true;
    if (!rawCharShow && typeof window.switchToCharScreen === 'function') rawCharShow = window.switchToCharScreen;
    function wrapper(id) {
      if (!rawCharShow) return;
      var ret = rawCharShow.apply(this, arguments);
      try { charOnShow(String(id)); } catch (e) {}
      return ret;
    }
    window.switchToCharScreen = wrapper;
  }

  /* ---------------- popstate：浏览器返回手势/返回键 ---------------- */
  window.addEventListener('popstate', function (ev) {
    var st = ev.state;
    if (Date.now() < suppressPopUntil) {
      if (st && typeof st.vsTotal === 'number') historyTotal = st.vsTotal;
      return;
    }
    if (!st || typeof st.vsTotal !== 'number') return; // 不是我们压的历史条目：交给浏览器
    var targetRoot = st.rootDepth || 1;
    var targetChar = st.charDepth || 1;
    historyTotal = st.vsTotal;
    try {
      if (rootStack.length > targetRoot) {
        rootPopTo(targetRoot - 1, true);
        if (charStack.length > targetChar) { charStack = charStack.slice(0, targetChar); renderChar(); }
        else if (charStack.length < targetChar && charStack.length) { /* 保持 */ }
      } else if (rootStack.length === targetRoot && charStack.length > targetChar) {
        charPopTo(targetChar - 1, true);
      }
    } catch (e) {}
  });

  /* ---------------- 左缘跟手右滑返回 ---------------- */
  var drag = null;
  function canSwipeTarget(target) {
    if (target && target.closest) {
      if (target.closest('#gh-cloud-backdrop, #gh-sync-choice, .modal.visible, .modal.show, #gh-cloud-panel')) return false;
      if (target.closest('input, textarea, select, [contenteditable="true"]')) return false;
    }
    return true;
  }
  function activeDragContext() {
    var charRoot = $('character-phone-screen');
    var inPhone = rootStack[rootStack.length - 1] === 'character-phone-screen' && charRoot;
    if (inPhone && charStack.length > 1) {
      return {
        type: 'char',
        topId: charStack[charStack.length - 1],
        prevId: charStack[charStack.length - 2],
        pop: function () { charPopTo(charStack.length - 2, true); goHistoryBack(1); }
      };
    }
    if (rootStack.length > 1) {
      return {
        type: 'root',
        topId: rootStack[rootStack.length - 1],
        prevId: rootStack[rootStack.length - 2],
        pop: function () { rootPopTo(rootStack.length - 2, true); goHistoryBack(1); }
      };
    }
    return null;
  }
  function ensurePrevRendered(ctx) {
    var prevEl = $(ctx.prevId);
    if (!prevEl) return null;
    if (!prevEl.classList.contains('vs-layer')) {
      // 之前的层被裁剪了渲染：临时放回底层
      prevEl.classList.add('vs-layer', 'vs-noanim');
      prevEl.classList.remove('vs-top');
      var stack = ctx.type === 'root' ? rootStack : charStack;
      var idx = stack.length - 2;
      prevEl.style.setProperty('--vs-z', String((ctx.type === 'root' ? 10 : 2) + Math.max(0, idx)));
      void prevEl.offsetWidth;
    }
    return prevEl;
  }

  function onTouchStart(e) {
    if (drag) return;
    if (!e.touches || e.touches.length !== 1) return;
    var t = e.touches[0];
    if (t.clientX > EDGE) return;
    if (!canSwipeTarget(e.target)) return;
    var ctx = activeDragContext();
    if (!ctx) return;
    var topEl = $(ctx.topId), prevEl = ensurePrevRendered(ctx);
    if (!topEl || !prevEl) return;
    drag = {
      ctx: ctx, topEl: topEl, prevEl: prevEl,
      startX: t.clientX, startY: t.clientY, lastX: t.clientX, lastT: Date.now(),
      velocity: 0, moved: false, dx: 0,
      width: window.innerWidth || 390
    };
  }
  function onTouchMove(e) {
    if (!drag || !e.touches || e.touches.length !== 1) return;
    var t = e.touches[0];
    var dx = t.clientX - drag.startX;
    var dy = t.clientY - drag.startY;
    var now = Date.now();
    if (!drag.moved) {
      if (Math.abs(dy) > Math.abs(dx) + 6) { cancelDrag(); return; }
      if (dx > 7) {
        drag.moved = true;
        drag.topEl.classList.add('vs-dragging');
        drag.prevEl.classList.add('vs-dragging', 'vs-layer');
        drag.prevEl.classList.remove('vs-top');
      } else return;
    }
    if (e.cancelable) e.preventDefault();
    dx = Math.max(0, dx);
    drag.dx = dx;
    if (now > drag.lastT) {
      drag.velocity = (t.clientX - drag.lastX) / (now - drag.lastT);
      drag.lastX = t.clientX; drag.lastT = now;
    }
    var progress = Math.min(1, dx / drag.width);
    drag.topEl.style.transform = 'translate3d(' + dx + 'px,0,0)';
    drag.prevEl.style.transform = 'translate3d(' + (-drag.width * 0.28 * (1 - progress)) + 'px,0,0)';
  }
  function finishDrag(e) {
    if (!drag) return;
    var d = drag; drag = null;
    if (!d.moved) return;
    var progress = d.dx / d.width;
    var complete = progress > 0.32 || (d.velocity > 0.35 && d.dx > 24);
    d.topEl.classList.remove('vs-dragging');
    d.prevEl.classList.remove('vs-dragging');
    if (complete) {
      // 下层回正，交给 pop 动画把上层滑出
      d.prevEl.style.transform = '';
      void d.topEl.offsetWidth;
      try { d.ctx.pop(); } catch (err) {}
    } else {
      d.topEl.style.transform = 'translate3d(0,0,0)';
      d.prevEl.style.transform = 'translate3d(0,0,0)';
      setTimeout(function () {
        d.topEl.style.transform = '';
        d.prevEl.style.transform = '';
        d.prevEl.classList.remove('vs-layer');
        try { renderRoot(); } catch (err) {}
        try { if (d.ctx.type === 'char') renderChar(); } catch (err) {}
      }, DURATION + 40);
    }
  }
  function cancelDrag() {
    if (!drag) return;
    var d = drag; drag = null;
    if (d.moved) {
      d.topEl.classList.remove('vs-dragging');
      d.prevEl.classList.remove('vs-dragging');
      d.topEl.style.transform = 'translate3d(0,0,0)';
      d.prevEl.style.transform = 'translate3d(0,0,0)';
    }
    d.topEl.style.transform = '';
    d.prevEl.style.transform = '';
    d.prevEl.classList.remove('vs-layer');
    try { renderRoot(); renderChar(); } catch (e) {}
  }

  function installGesture() {
    document.addEventListener('touchstart', onTouchStart, { passive: true, capture: true });
    document.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
    document.addEventListener('touchend', finishDrag, { passive: true, capture: true });
    document.addEventListener('touchcancel', cancelDrag, { passive: true, capture: true });
  }

  /* ---------------- 初始化 ---------------- */
  function boot() {
    var act0 = document.querySelector('#phone-screen > .screen.active');
    var initial = act0 ? act0.id : 'home-screen';
    rootStack = [initial];
    renderRoot();
    var charActive = document.querySelector('#character-phone-screen > .char-screen.active');
    charStack = [charActive ? charActive.id : 'char-home-screen'];
    renderChar();
    try { history.replaceState(stateObj(), ''); } catch (e) {}
    installShowScreen();
    installSwitchToCharScreen();
    installGesture();
    // 主脚本内部直接调用本地 showScreen 时不会经过 window.showScreen 包装，
    // 用 MutationObserver 监听 .active 变化兜底同步视图栈与历史记录。
    var mo = null;
    function screenTick() {
      var act = document.querySelector('#phone-screen > .screen.active');
      if (act && (!rootStack.length || rootStack[rootStack.length - 1] !== act.id)) {
        try { syncActive(act.id); } catch (e) {}
      }
      var cact = document.querySelector('#character-phone-screen > .char-screen.active');
      if (cact && (!charStack.length || charStack[charStack.length - 1] !== cact.id)) {
        try { charOnShow(cact.id); } catch (e) {}
      }
    }
    function observeEl(el) {
      if (!el || el.__vsObs || !el.classList) return;
      if (!(el.classList.contains('screen') || el.classList.contains('char-screen'))) return;
      el.__vsObs = true;
      try { mo.observe(el, { attributes: true, attributeFilter: ['class'] }); } catch (e) {}
    }
    try {
      mo = new MutationObserver(screenTick);
      rootScreens().forEach(observeEl);
      charScreens().forEach(observeEl);
      // 动态插入的屏幕（美团 #mt-screen、应用商店安装的小红书/番茄、角色手机子页）自动纳入观察
      ['phone-screen', 'character-phone-screen'].forEach(function (pid) {
        var host = $(pid);
        if (!host) return;
        new MutationObserver(function (muts) {
          for (var i = 0; i < muts.length; i++) {
            var added = muts[i].addedNodes || [];
            for (var j = 0; j < added.length; j++) if (added[j].nodeType === 1) observeEl(added[j]);
          }
          screenTick();
        }).observe(host, { childList: true });
      });
    } catch (e) {}
  }

  // 暴露少量调试/控制接口
  function back() {
    var ctx = activeDragContext();
    if (!ctx) return false;
    ctx.pop();
    return true;
  }
  window.ViewStack = {
    VERSION: VERSION,
    rootStack: function () { return rootStack.slice(); },
    charStack: function () { return charStack.slice(); },
    back: back,
    isDragging: function () { return !!drag; },
    _push: function (id) { if (rootStack.indexOf(id) >= 0) return; if (rootPush(id)) pushHistoryState(); },
    _popTo: function (index) { var n = rootPopTo(index, true); if (n) goHistoryBack(n); return n; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
