/* ============================================================
 * avatar-initial.js —— 未设置头像的角色，用「名字第一个字」当头像
 *
 * 背景：应用给没设置头像的角色/群聊一律塞一张在线默认图
 *       （postimg 的卡通脸 o-o-1.jpg / 1.jpg，以及本地 avatar-a~d.svg），
 *       聊天列表里一排完全相同的粉色小人，既难看也分不清是谁；
 *       而且那些图片托管在境外图床，弱网下经常加载不出来。
 *
 * 做法：不动 script.js（混淆代码，改不得），只在 DOM 层做「装饰」——
 *       凡是「头像元素 + 用的是默认图 + 附近能找到名字」的，就把 src
 *       换成一张现场生成的内联 SVG：白底 + 黑字 + 名字的第一个字。
 *
 * 边界：
 *   · 只认默认图 / 空 src。用户上传过的头像（data: / blob: / http）一律不动。
 *   · 找不到名字就跳过，绝不用「?」之类的占位瞎猜。
 *   · 只改 <img src>，不替换节点，所以应用之后要换头像时照常能换。
 *   · 同一个 img 上重复执行是幂等的（记在 dataset 里）。
 * ============================================================ */
(function () {
  'use strict';

  // 这些地址都表示「没有自定义头像」
  var DEFAULT_SRC = /(^|\/)(o-o-1\.jpg|1\.jpg)(\?|$)|assets\/demo\/avatar-[a-d]\.svg|assets\/demo\/placeholder\.svg|VkQfgzGJ|PxZrFFFL/i;

  var NAME_SELECTORS = [
    '.name-line .name', '.chat-story-name', '.chat-name', '.group-name',
    '.member-name', '.npc-name', '.contact-name', '.name', '[data-name]'
  ];

  var AVATAR_SELECTORS = [
    '.chat-list-item img.avatar',
    '.chat-story-avatar img',
    '.chat-story img',
    '.avatar-group img',
    'img.avatar',
    'img[class*="avatar"]',
    'img[id*="avatar"]'
  ].join(',');

  function firstChar(name) {
    var s = String(name || '').replace(/^[\s@#]+/, '').trim();
    if (!s) return '';
    // emoji / 代理对：取一个「字」
    var ch = Array.from(s)[0] || '';
    return ch.toUpperCase ? ch.toUpperCase() : ch;
  }

  function pickName(img) {
    // 1) 聊天列表 / 成员列表：同一条目里的名字
    var scope = img.closest('.chat-list-item, .chat-story, .chat-group-header, .npc-item, .member-item, .contact-item, .message-wrapper, .message-bubble');
    if (scope) {
      for (var i = 0; i < NAME_SELECTORS.length; i++) {
        var el = scope.querySelector(NAME_SELECTORS[i]);
        if (el && el.textContent.trim()) return el.textContent.trim();
      }
    }
    // 2) 兄弟节点里的名字（头像常和名字并列）
    var parent = img.parentElement;
    if (parent) {
      for (var j = 0; j < NAME_SELECTORS.length; j++) {
        var el2 = parent.querySelector(NAME_SELECTORS[j]);
        if (el2 && el2.textContent.trim()) return el2.textContent.trim();
      }
    }
    // 3) alt（排除「头像」「avatar」这种占位文案）
    var alt = (img.getAttribute('alt') || '').trim();
    if (alt && !/^(头像|avatar|image)$/i.test(alt)) return alt;
    return '';
  }

  function isDefault(img) {
    var src = img.getAttribute('src') || '';
    if (!src) return true;
    if (src.indexOf('data:image/svg+xml') === 0) return false; // 已经是我们的产物
    return DEFAULT_SRC.test(src);
  }

  function svgFor(ch) {
    var esc = String(ch).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">' +
        '<rect width="100" height="100" fill="#ffffff"/>' +
        '<text x="50" y="50" text-anchor="middle" dominant-baseline="central" ' +
          'font-family="-apple-system,BlinkMacSystemFont,PingFang SC,Microsoft YaHei,sans-serif" ' +
          'font-size="46" font-weight="600" fill="#111111">' + esc + '</text>' +
      '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function apply(img) {
    if (!img || img.tagName !== 'IMG') return;
    if (img.dataset && img.dataset.avatarInitialDone === '1') return;
    if (!isDefault(img)) return;
    var name = pickName(img);
    var ch = firstChar(name);
    if (!ch) return;
    img.dataset.avatarInitialDone = '1';
    img.dataset.avatarInitial = ch;
    img.classList.add('avatar-initial');
    img.src = svgFor(ch);
  }

  function sweep(root) {
    var list;
    try {
      list = (root || document).querySelectorAll(AVATAR_SELECTORS);
    } catch (e) { return; }
    for (var i = 0; i < list.length; i++) apply(list[i]);
  }

  // 应用会不断重建列表（切换筛选、发消息、刷新），并且是异步渲染，
  // 所以用 MutationObserver 跟着补，而不是只扫一次。
  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () {
      pending = false;
      sweep(document);
    });
  }

  function boot() {
    sweep(document);
    var host = document.getElementById('phone-screen') || document.body;
    if (!host) return;
    var mo = new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var r = records[i];
        if (r.type === 'childList' && (r.addedNodes.length || r.removedNodes.length)) { schedule(); return; }
        if (r.type === 'attributes' && r.target && r.target.tagName === 'IMG') {
          var t = r.target;
          var s = t.getAttribute('src') || '';
          // 自己刚写进去的 SVG 也会触发一次 src 变更，必须忽略，否则死循环
          if (t.dataset && t.dataset.avatarInitialDone === '1' && s.indexOf('data:image/svg+xml') === 0) continue;
          if (t.dataset) delete t.dataset.avatarInitialDone;
          schedule();
          return;
        }
      }
    });
    mo.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
    // 兜底：首屏异步数据可能晚于脚本执行
    setTimeout(function () { sweep(document); }, 800);
    setTimeout(function () { sweep(document); }, 2000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
