/* ============================================================================
 * legacy-compat.js —— 「被删除功能」的 DOM 兼容节点集中托管（长久机制 · 第一部分）
 *
 * 背景 / 为什么需要这个文件：
 *   script.js 是 2MB 的混淆大脚本，启动期在 document 的 DOMContentLoaded 回调里
 *   一次性给几十个旧元素 addEventListener。历史上「删除某功能」时我们把它的 DOM
 *   整块删掉了，但混淆脚本里对这些元素的绑定还在 —— 于是
 *     document.getElementById('start-generate-email-btn').addEventListener(...)  // null
 *   抛 TypeError，直接中断整条初始化回调，导致它后面所有事件绑定（主页滑动、
 *   按钮点击等）都没有注册。表现就是「主页滑不动、按钮点不动」，而且是间歇性的
 *   （取决于脚本执行速度/缓存），反复出现、难以定位。
 *
 * 长久机制：
 *   任何从 index.html 删除的功能，只要 script.js 仍可能引用它的元素，就在这里
 *   注册一个隐藏占位节点，让启动期绑定永远拿得到真实 DOM。删功能时：
 *     1) 从 index.html 移走可见 DOM；
 *     2) 把该功能的元素 id 追加到下面 LEGACY_IDS / LEGACY_BLOCK；
 *     3) 保证本文件在 script.js 之前 defer 加载（见 index.html 脚本顺序）。
 *   这样再也不会因为「删 DOM 漏改混淆脚本」而卡死界面。
 *
 * 注意：只托管「已永久删除、不会再被别处 create-if-null 创建」的节点。
 *   仍在使用的节点（open-life-map-btn 等）不要放进来，否则会让那些模块的
 *   `if (getElementById(...)) return` 早退、反而不再创建真实 UI。
 * ========================================================================== */
(function () {
  'use strict';

  // 旧 QQ 邮箱完整 DOM（v2.9.33 删除，script.js 的邮件生成器仍绑定其中元素）
  var EMAIL_BLOCK =
    '<div id="email-screen"></div>' +
    '<button id="mail-edit-btn"></button>' +
    '<input id="mail-search-input">' +
    '<div id="email-list"></div>' +
    '<div id="mail-action-bar"></div>' +
    '<button id="mail-select-all-btn"></button>' +
    '<button id="mail-delete-selected-btn"></button>' +
    '<div id="email-detail-screen"></div>' +
    '<button id="forward-email-btn"></button>' +
    '<button id="delete-email-btn"></button>' +
    '<div id="mail-detail-subject"></div>' +
    '<div id="mail-detail-avatar"></div>' +
    '<div id="mail-detail-from"></div>' +
    '<div id="mail-detail-time"></div>' +
    '<div id="mail-detail-to"></div>' +
    '<div id="mail-detail-body"></div>' +
    '<div id="email-generator-modal"></div>' +
    '<select id="mail-user-persona-select"></select>' +
    '<div id="mail-user-mask"></div>' +
    '<div id="mail-world-context"></div>' +
    '<div id="mail-sender-list"></div>' +
    '<input id="mail-allow-random-npc" type="checkbox">' +
    '<div id="mail-context-list"></div>' +
    '<input id="mail-gen-count">' +
    '<button id="start-generate-email-btn"></button>';

  var host = document.createElement('div');
  host.id = 'legacy-compat-host';
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'display:none !important;position:absolute;left:-99999px;top:-99999px;width:0;height:0;overflow:hidden;';
  host.innerHTML = EMAIL_BLOCK;

  function mount() {
    if (host.parentNode) return;
    (document.body || document.documentElement).appendChild(host);
  }

  // defer 脚本在 HTML 解析完成后、DOMContentLoaded 之前按文档顺序执行，
  // 此时 document.body 已存在 —— 立即挂载即可保证 script.js 的回调能看到节点。
  mount();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  }
  window.addEventListener('load', mount, { once: true });

  window.legacyCompat = { host: host, remount: mount };
})();
