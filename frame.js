/* ============================================================
 * frame.js —— 桌面端设备外框的等比缩放
 * frame.css 把 body 固定成 390×844 的设备尺寸；窗口不够高时，
 * 这里整体等比缩放，保证版式与手机上完全一致（而不是被压扁）。
 * 手机端（<560px）不做任何处理，保持全屏。
 * ============================================================ */
(function () {
  'use strict';

  var DEVICE_W = 390;
  var DEVICE_H = 844;
  var MARGIN = 48;

  var mq = window.matchMedia('(min-width: 560px) and (min-height: 480px)');

  function apply() {
    var body = document.body;
    if (!body) return;
    if (!mq.matches) {
      body.style.transform = '';
      body.style.margin = '';
      return;
    }
    var scale = Math.min(
      1,
      (window.innerWidth - MARGIN) / DEVICE_W,
      (window.innerHeight - MARGIN) / DEVICE_H
    );
    body.style.transform = scale < 0.999 ? 'scale(' + scale.toFixed(4) + ')' : '';
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', apply);
  } else {
    apply();
  }

  var timer = null;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(apply, 120);
  }
  window.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', schedule);
  if (mq.addEventListener) mq.addEventListener('change', apply);
})();
