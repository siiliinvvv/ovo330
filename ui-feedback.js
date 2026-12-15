/* ================================================================== */
/* ui-feedback.js —— 全局操作反馈                                      */
/* v1.1 · 20261212v292                                                 */
/*                                                                    */
/* 解决"点了按钮却看不出有没有生效"：                                    */
/*  1. 全局 Toast 改为 fixed 定位，脱离 #xhs-app 的 overflow:hidden，     */
/*     任何页面都能看见，带类型图标与进度条。                             */
/*  2. 已知异步按钮点击后立刻加旋转环 + aria-busy + 不可重复点击，         */
/*     成功 Toast 到达时自动结束；失败/超时也有明确结束。                  */
/*  3. 仍调用原有业务逻辑，只是包一层可见反馈，不改各模块实现。             */
/*  4. 弹窗自动置顶：后打开的弹窗永远在上层，修复嵌套弹窗被压住的问题。      */
/* ================================================================== */
(function () {
  'use strict';

  var STYLE_ID = 'ui-feedback-style';
  var TOAST_ID = 'global-ui-toast';
  var BUSY_MS = 20000;
  var timers = new WeakMap();

  // 需要"正在执行"反馈的按钮：按 id / onclick 特征匹配
  var TARGETS = [
    '#refreshXhsBtn', '#refreshTrendsBtn', '#refreshXhsDMsBtn',
    '[onclick*="refreshXhsDMs"]', '[onclick*="refreshPostComments"]',
    '#regenerate-char-reddit-btn', '#regenerate-char-bilibili-btn',
    '#char-bilibili-search-btn', '#github-upload-btn', '#github-download-btn',
    '#github-cloud-test-btn', '#builtin-theme-reset-btn'
  ];

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = [
      '#' + TOAST_ID + '{position:fixed;left:50%;top:76px;transform:translateX(-50%) translateY(-8px);',
      ' min-width:180px;max-width:min(86vw,460px);z-index:2147482000;pointer-events:none;',
      ' background:rgba(32,34,40,.94);color:#fff;border-radius:12px;padding:11px 16px 12px;',
      ' font:13px/1.55 system-ui,-apple-system,"Microsoft YaHei",sans-serif;text-align:center;',
      ' box-shadow:0 8px 28px rgba(0,0,0,.24);opacity:0;transition:opacity .2s,transform .2s;overflow:hidden;}',
      '#' + TOAST_ID + '.show{opacity:1;transform:translateX(-50%) translateY(0);}',
      '#' + TOAST_ID + ' .g-toast-icon{margin-right:7px;font-weight:700;}',
      '#' + TOAST_ID + ' .g-toast-bar{position:absolute;left:0;bottom:0;height:2px;width:100%;background:#8f6472;',
      ' transform-origin:left;animation:g-toast-shrink var(--g-dur,2600ms) linear forwards;}',
      '@keyframes g-toast-shrink{from{transform:scaleX(1)}to{transform:scaleX(0)}}',
      '.ui-busy{position:relative!important;pointer-events:none!important;opacity:.9!important;}',
      '.ui-busy::after{content:"";position:absolute;left:50%;top:50%;width:20px;height:20px;margin:-10px 0 0 -10px;',
      ' border:2px solid rgba(255,255,255,.35);border-top-color:currentColor;border-radius:50%;',
      ' background:rgba(20,22,28,.45);animation:ui-spin .7s linear infinite;z-index:3;}',
      '@keyframes ui-spin{to{transform:rotate(360deg)}}',
      // 所有可点元素都给即时按压反馈，避免"点了像没反应"
      'button:active,.nav-btn:active,.action-btn:active,[onclick]:active{transform:scale(.96);filter:brightness(.94);}',
      'button:focus-visible,[onclick]:focus-visible{outline:2px solid #8f6472;outline-offset:2px;}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function toast(message, duration, kind) {
    injectStyle();
    var el = document.getElementById(TOAST_ID);
    if (!el) {
      el = document.createElement('div');
      el.id = TOAST_ID;
      document.body.appendChild(el);
    }
    var icon = kind === 'success' ? '✓' : kind === 'error' ? '!' : kind === 'loading' ? '◌' : '';
    el.innerHTML = '';
    if (icon) {
      var i = document.createElement('span');
      i.className = 'g-toast-icon';
      i.textContent = icon;
      el.appendChild(i);
    }
    el.appendChild(document.createTextNode(String(message == null ? '' : message)));
    var bar = document.createElement('div');
    bar.className = 'g-toast-bar';
    var dur = Math.max(900, Number(duration) || (kind === 'loading' ? 60000 : 2600));
    el.style.setProperty('--g-dur', dur + 'ms');
    el.appendChild(bar);
    el.classList.add('show');
    clearTimeout(el._timer);
    el._timer = setTimeout(function () { el.classList.remove('show'); }, dur);
    // "正在…" 不清除忙碌态；结果类 Toast 清除
    if (!/^(正在|加载中|请稍|处理中)/.test(String(message))) clearAllBusy();
  }

  function busy(el, label) {
    if (!el || el.classList.contains('ui-busy')) return;
    injectStyle();
    el.classList.add('ui-busy');
    el.setAttribute('aria-busy', 'true');
    if (label) toast('正在' + label + '…', 60000, 'loading');
    var t = setTimeout(function () { done(el); }, BUSY_MS);
    timers.set(el, t);
  }

  function done(el) {
    if (!el) return;
    el.classList.remove('ui-busy');
    el.removeAttribute('aria-busy');
    var t = timers.get(el);
    if (t) { clearTimeout(t); timers.delete(el); }
  }

  function clearAllBusy() {
    var list = document.querySelectorAll('.ui-busy');
    for (var i = 0; i < list.length; i++) done(list[i]);
  }

  function match(el) {
    if (!el || el.nodeType !== 1) return null;
    var hit = el.closest ? el.closest(TARGETS.join(',')) : null;
    return hit || null;
  }

  /* ---- 弹窗自动置顶：谁后打开谁在最上层，修复嵌套弹窗被压住 ---- */
  var MODAL_SEL = '.modal, .xhs-dialog, #custom-modal-overlay, #gh-cloud-backdrop, .modal-overlay';
  var layerState = new WeakMap();
  var layerCounter = 3000; // 高于项目里既有的 2000 级别弹窗（公告/电量告警）

  function modalVisible(el) {
    var st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function scanModals() {
    var list = document.querySelectorAll(MODAL_SEL);
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var vis = modalVisible(el);
      var st = layerState.get(el);
      if (vis && (!st || !st.shown)) {
        layerCounter += 1;
        if (layerCounter > 900000) layerCounter = 3001; // 极端情况下归零，避免溢出
        el.style.zIndex = String(layerCounter);
        layerState.set(el, { shown: true, z: layerCounter });
      } else if (!vis && st && st.shown) {
        // 关闭后保留提升过的 z-index：同弹窗反复开关时 counter 只会更高，保证最新在上
        layerState.set(el, { shown: false, z: st.z });
      }
    }
  }

  var layerTimer = 0;
  function scheduleScan() {
    if (layerTimer) return;
    layerTimer = setTimeout(function () { layerTimer = 0; scanModals(); }, 0);
  }

  function initModalLayer() {
    scanModals();
    var ob = new MutationObserver(scheduleScan);
    ob.observe(document.documentElement, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style']
    });
    document.addEventListener('click', scheduleScan, true);
  }

  function init() {
    injectStyle();
    // 覆盖 xhs-bridge.js 的 showToast：全局可见，不受 #xhs-app overflow 影响
    window.showToast = function (message, duration) { toast(message, duration); };
    window.showToast.ex = toast;

    document.addEventListener('click', function (e) {
      var el = match(e.target);
      if (el) busy(el);
    }, true); // 捕获阶段，先给反馈再执行原 onclick

    // 弹窗出现也算操作结束（例如 AI 未配置的 showAlert）
    var observer = new MutationObserver(function (records) {
      // 只在真的有新节点插入时才检查，避免监听全部属性变化带来的高频回调
      var added = false;
      for (var i = 0; i < records.length; i++) {
        if (records[i].addedNodes && records[i].addedNodes.length) { added = true; break; }
      }
      if (added) {
        var dlg = document.querySelector('.xhs-dialog.show, #custom-modal-overlay.visible, #gh-cloud-backdrop[style*="flex"]');
        if (dlg) clearAllBusy();
      }
      // class 变化也算：.modal.show / .visible 这类切换不插入节点
      for (var j = 0; j < records.length; j++) {
        if (records[j].type === 'attributes' && records[j].target.classList &&
            (records[j].target.classList.contains('show') || records[j].target.classList.contains('visible'))) {
          clearAllBusy();
          break;
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });

    initModalLayer();
  }

  window.UIFeedback = { toast: toast, busy: busy, done: done, clearAll: clearAllBusy };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
