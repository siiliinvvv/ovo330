/* v2.9.16 —— 公告弹窗交互修复
   问题：#update-notice-modal 的遮罩被 style.css 强制设为 transparent，
   但它仍是 position:fixed / pointer-events:auto 全屏覆盖，于是用户看到的是
   "干净的主页"，实际整屏点击与滑动都被这层透明遮罩拦截，且倒计时结束后
   弹窗不会自动关闭 —— 表现为"长时间停在主页、点不动也滑不动"。
   修复：
   1) 遮罩层 pointer-events:none，让点击/滑动穿透到主页；只保留内容框可交互；
   2) 倒计时结束后（或硬超时）自动关闭弹窗，避免用户找不到关闭入口。 */
(function () {
  'use strict';

  // 1) 注入高优先级样式：遮罩不拦截，内容框保留
  var css = document.createElement('style');
  css.id = 'notice-interaction-fix-css';
  css.textContent =
    '#update-notice-modal{pointer-events:none !important;}' +
    '#update-notice-modal .update-notice-content,' +
    '#update-notice-modal .update-notice-content *{pointer-events:auto !important;}';
  (document.head || document.documentElement).appendChild(css);

  var COOLDOWN = 1200;   // 倒计时归零后尽快关闭，缩短阻塞窗口
  var HARD_MAX = 20000;  // 硬兜底：显示 20s 后无论如何关闭
  var shownAt = 0;
  var sawCountdown = false;
  var closing = false;
  var tickTimer = null;

  function closeNotice() {
    var m = document.getElementById('update-notice-modal');
    if (m) {
      m.classList.remove('visible');
      m.style.display = 'none';
    }
    shownAt = 0;
    sawCountdown = false;
    closing = false;
  }

  function tick() {
    var m = document.getElementById('update-notice-modal');
    var btn = document.getElementById('update-notice-confirm-btn');
    if (!m || !btn) return;
    var visible = (m.classList && m.classList.contains('visible')) &&
      getComputedStyle(m).display !== 'none';
    if (!visible) {
      if (shownAt) { shownAt = 0; sawCountdown = false; closing = false; }
      return;
    }
    if (!shownAt) shownAt = Date.now();
    var txt = btn.textContent || '';
    var hasCd = /\(\d+\s*s\)/.test(txt);
    if (hasCd) sawCountdown = true;
    var elapsed = Date.now() - shownAt;
    // 倒计时曾出现且已归零，或到达硬超时
    if (!closing && ((sawCountdown && !hasCd && elapsed > 4000) || elapsed > HARD_MAX)) {
      closing = true;
      setTimeout(closeNotice, COOLDOWN);
    }
  }

  function start() {
    if (tickTimer) return;
    tickTimer = setInterval(tick, 400);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

  // 暴露给验证/手动调用
  window.noticeFixClose = closeNotice;
})();
