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

  // 1) v2.9.30 交互守卫：
  //    - 遮罩层彻底不拦截（pointer-events:none），点击/滑动直接穿透到主界面；
  //    - 内容框只在自己范围内可点（确认/不再提示按钮仍可用），不再吞掉整屏事件；
  //    - 兜底：任何情况下都不让一个透明层盖住可交互界面。
  var css = document.createElement('style');
  css.id = 'notice-interaction-fix-css';
  css.textContent =
    /* 整个公告层（含内容框）一律不拦截指针：它只是提示，绝不能挡住主界面的点击/滑动 */
    '#update-notice-modal,' +
    '#update-notice-modal .update-notice-content,' +
    '#update-notice-modal .update-notice-content *{pointer-events:none !important;}' +
    /* 开屏期间任何残留的全屏透明遮罩都不得拦截主界面点击/滑动 */
    '.modal[style*="transparent"]{pointer-events:none !important;}';
  (document.head || document.documentElement).appendChild(css);

  // 立即尝试关闭一次：公告仅为提示，不应长期占据屏幕中央
  var COOLDOWN = 700;    // 倒计时归零后尽快关闭
  var HARD_MAX = 4500;   // 硬兜底从 20s 缩到 4.5s，避免"长时间点不动"
  var AUTO_CLOSE = 3200; // 无论有无倒计时，显示 3.2s 后自动关闭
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
    // 倒计时曾出现且已归零 / 到达自动关闭时间 / 到达硬超时 —— 任一满足即关闭
    if (!closing && ((sawCountdown && !hasCd && elapsed > 1500) ||
                     elapsed > AUTO_CLOSE || elapsed > HARD_MAX)) {
      closing = true;
      setTimeout(closeNotice, COOLDOWN);
    }
  }

  function start() {
    if (tickTimer) return;
    tickTimer = setInterval(tick, 200);
    tick(); // 立即检查一次
  }

  // v2.9.30：不依赖 DOMContentLoaded（被 2MB script.js 拖慢），尽早开始守卫
  start();

  // 暴露给验证/手动调用
  window.noticeFixClose = closeNotice;
})();
