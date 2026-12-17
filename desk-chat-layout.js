/* ================================================================
 * desk-chat-layout.js  (v2.9.39 · 2026-12-16)
 * 桌面端聊天界面「双栏 / 宽屏单栏」切换按钮。
 * - 只在 ≥1024px 的桌面生效，按钮移动端隐藏。
 * - 状态持久化到 localStorage.ephone-desk-chat-wide ('1'/'0')。
 * - 按钮注入到聊天顶栏，点击切换 body.desk-chat-wide。
 * 样式在 daon-desktop.css 第 11 节；本脚本只管行为与注入。
 * ================================================================ */
(function () {
  'use strict';

  var KEY = 'ephone-desk-chat-wide';
  var BTN_ID = 'desk-chat-layout-btn';
  var mq = window.matchMedia ? window.matchMedia('(min-width: 1024px)') : null;

  function isDesktop() {
    return mq ? mq.matches : (window.innerWidth >= 1024);
  }

  function readWide() {
    try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
  }
  function saveWide(on) {
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {}
  }

  function applyState(on) {
    if (on) document.body.classList.add('desk-chat-wide');
    else document.body.classList.remove('desk-chat-wide');
  }

  function btnLabel(on) {
    // 宽屏模式时按钮显示「回双栏」图标，双栏时显示「展开」图标
    return on ? '⤡' : '⤢';
  }
  function btnTitle(on) {
    return on ? '切回双栏（显示会话列表）' : '宽屏模式（聊天铺满）';
  }

  function ensureBtn() {
    var header = document.querySelector('#chat-interface-screen > .header');
    if (!header) return null;
    var btn = document.getElementById(BTN_ID);
    if (!btn) {
      btn = document.createElement('button');
      btn.id = BTN_ID;
      btn.type = 'button';
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var next = !document.body.classList.contains('desk-chat-wide');
        applyState(next);
        saveWide(next);
        btn.textContent = btnLabel(next);
        btn.title = btnTitle(next);
      });
      header.appendChild(btn);
    }
    btn.textContent = btnLabel(document.body.classList.contains('desk-chat-wide'));
    btn.title = btnTitle(document.body.classList.contains('desk-chat-wide'));
    btn.style.display = isDesktop() ? '' : 'none';
    return btn;
  }

  function init() {
    applyState(readWide());
    ensureBtn();
    // 视口变化时显隐按钮（旋转 / 响应式调试）
    if (mq && typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', function () {
        var btn = document.getElementById(BTN_ID);
        if (btn) btn.style.display = mq.matches ? '' : 'none';
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // 供外部调用
  window.deskChatLayout = {
    setWide: function (on) { applyState(!!on); saveWide(!!on); ensureBtn(); },
    getWide: function () { return document.body.classList.contains('desk-chat-wide'); }
  };
})();
