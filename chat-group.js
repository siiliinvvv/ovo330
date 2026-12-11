/* ============================================================
 * chat-group.js —— 消息界面「按角色分组」增强（v1）
 *
 * 不改动混淆的 script.js 核心渲染，只在 #chat-list 渲染完成后，
 * 通过「移动 DOM 节点」（保留原事件监听器）实现三种分组展示：
 *   - 按群聊（none）：还原脚本原生渲染（含其内建群聊分组）
 *   - 全部（all）   ：把所有会话平铺，不分组
 *   - 按角色（role）：按会话角色所属的 NPC 分组归类，可折叠
 *
 * 分组依据（读 IndexedDB GeminiChatDB）：
 *   chat 名字 → npc.associatedWith 命中 → npc.npcGroupId → npcGroups 名称
 *   未命中任何 NPC 分组的角色，以自身名字单独成一组。
 *
 * 状态持久化：localStorage['ovoii_chat_group_mode']
 * ============================================================ */
(function () {
  'use strict';

  var MODE_KEY = 'ovoii_chat_group_mode';
  var mode = 'none';                 // none | all | role
  var isApplying = false;
  var applyTimer = null;
  var origTop = null;                // 进入分组模式前的顶层子节点顺序
  var origParent = [];               // [{el, parent, index}] 每个 chat-item 的原始归属
  var groupCache = null;             // {nameOfChat: {group, order}}

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  function injectStyle() {
    if ($('#chat-group-style')) return;
    var st = document.createElement('style');
    st.id = 'chat-group-style';
    st.textContent = [
      /* 分组切换按钮条：独立成一条，上边缘贴合顶部栏下沿、下边缘贴合第一条
         消息条框。用 absolute 定位压在 #chat-list 顶部的 padding 区内，
         不占用 flowing 高度，因此不会把消息列表整体往下推。移动端顶栏 93px、
         桌面顶栏 62px，分别用媒体查询对齐；桌面还要避开左侧 76px 导航轨。 */
      '#main-chat-list-header ~ #chat-group-switch,' +
      '#chat-list-screen > #chat-group-switch{' +
        'position:absolute;top:93px;left:0;right:0;height:40px;' +
        'box-sizing:border-box;display:flex;align-items:stretch;' +
        'gap:8px;padding:5px 15px 6px;background:#f7f7f7;' +
        'border-bottom:1px solid var(--border-color,#ececec);z-index:12;' +
        'font-size:0;}',
      '#chat-group-switch .cg-btn{' +
        'flex:1 1 0;min-width:0;appearance:none;-webkit-appearance:none;' +
        'border:1px solid var(--border-color,#e2e2e2);background:#fff;' +
        'color:var(--text-secondary,#666);font-size:13px;line-height:1;' +
        'border-radius:6px;cursor:pointer;padding:0 4px;white-space:nowrap;' +
        'transition:background .15s,color .15s,border-color .15s;}',
      '#chat-group-switch .cg-btn.active{' +
        'background:var(--accent-color,#ff2442);border-color:var(--accent-color,#ff2442);' +
        'color:#fff;font-weight:600;}',
      '#phone-screen.dark-mode #chat-group-switch{' +
        'background:#1c1c1e;border-bottom-color:#2b2c30;}',
      '#phone-screen.dark-mode #chat-group-switch .cg-btn{' +
        'background:#2a2a2d;border-color:#3a3a3d;color:#ccc;}',
      '#phone-screen.dark-mode #chat-group-switch .cg-btn.active{' +
        'background:var(--accent-color,#ff2442);border-color:var(--accent-color,#ff2442);color:#fff;}',
      '/* 给消息列表顶部留出按钮条高度（按钮条底 133px），避免第一条消息被压住 */',
      '#chat-list-screen #chat-list{padding-top:138px !important;}',
      '@media (min-width:1024px){' +
        '#chat-list-screen > #chat-group-switch{' +
          'top:62px;left:76px;padding:5px 28px 6px;height:44px;}' +
        '#chat-list-screen #chat-list{padding-top:112px !important;}' +
      '}',
      '.chat-list .chat-group-container,.chat-list-view .chat-group-container{border-bottom:1px solid var(--border-color,#eee);}',
      '.chat-group-header{display:flex;align-items:center;gap:8px;padding:11px 15px;cursor:pointer;background:var(--group-header-bg,#f7f7f7);user-select:none;}',
      '.chat-group-header .arrow{font-size:14px;transition:transform .2s;color:var(--text-secondary,#888);}',
      '.chat-group-header.collapsed .arrow{transform:rotate(-90deg);}',
      '.chat-group-header .group-name{font-weight:600;font-size:14px;color:var(--text-color,#333);}',
      '.chat-group-header .group-count{font-size:12px;color:#aaa;font-weight:400;}',
      '.chat-group-content{overflow:hidden;}',
      '.chat-group-content.collapsed{display:none;}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function injectBar() {
    var screen = $('#chat-list-screen');
    var header = $('#main-chat-list-header');
    var list = $('#chat-list');
    if (!screen || !header || !list || $('#chat-group-switch')) return;
    var bar = document.createElement('div');
    bar.id = 'chat-group-switch';
    bar.className = 'chat-group-switch';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', '分组显示');
    var opts = [
      { v: 'none', t: '按群聊' },
      { v: 'all', t: '全部' },
      { v: 'role', t: '按角色' }
    ];
    opts.forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cg-btn';
      b.setAttribute('data-cgmode', o.v);
      b.textContent = o.t;
      b.addEventListener('click', function () { setMode(o.v); });
      bar.appendChild(b);
    });
    // 紧贴顶部栏下沿：作为 header 的下一个兄弟节点
    if (header.nextSibling) screen.insertBefore(bar, header.nextSibling);
    else screen.appendChild(bar);
    updateBar();
  }

  function updateBar() {
    var bar = $('#chat-group-switch');
    if (!bar) return;
    $$('.cg-btn', bar).forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-cgmode') === mode);
    });
  }

  // 记录原始结构（仅在从 none 切出时调用一次）
  function captureOriginal() {
    var list = $('#chat-list');
    if (!list) return;
    origTop = Array.prototype.slice.call(list.childNodes);
    origParent = $$('.chat-list-item', list).map(function (el) {
      return { el: el, parent: el.parentNode, next: el.nextSibling };
    });
  }

  // 恢复脚本原生渲染结构
  function restoreOriginal() {
    var list = $('#chat-list');
    if (!list || !origTop) return;
    isApplying = true;
    // 把所有 item 先摘出来，避免被 innerHTML 清空时丢失事件引用
    var items = $$('.chat-list-item', document);
    // 重建顶层
    while (list.firstChild) list.removeChild(list.firstChild);
    origTop.forEach(function (node) {
      // 跳过已经被移除且不属于当前文档的旧节点引用也没关系，appendChild 会重新挂载
      list.appendChild(node);
    });
    // 归位每个 chat-item
    origParent.forEach(function (rec) {
      if (!rec.parent || !document.contains(rec.parent)) rec.parent = list;
      // next 节点若不在 parent 中了，退化为追加到末尾前
      var ref = rec.next && rec.next.parentNode === rec.parent ? rec.next : null;
      try { rec.parent.insertBefore(rec.el, ref); } catch (e) { rec.parent.appendChild(rec.el); }
    });
    setTimeout(function () { isApplying = false; }, 60);
  }

  // 从 IndexedDB 读取 NPC 分组映射
  function loadGroups(cb) {
    if (groupCache) { cb(groupCache); return; }
    var empty = { map: {}, groups: {} };
    function done(val) { groupCache = val || empty; cb(groupCache); }
    try {
      if (!indexedDB.databases) { done(empty); return; }
      indexedDB.databases().then(function (dbs) {
        var has = dbs.some(function (d) { return d.name === 'GeminiChatDB'; });
        if (!has) { done(empty); return; }
        var req = indexedDB.open('GeminiChatDB');
        req.onsuccess = function () {
          var db = req.result;
          var names = db.objectStoreNames;
          if (!names.contains('npcs') || !names.contains('npcGroups')) { done(empty); return; }
          var tx = db.transaction(['npcs', 'npcGroups'], 'readonly');
          var allNpc = tx.objectStore('npcs').getAll();
          var allGrp = tx.objectStore('npcGroups').getAll();
          tx.oncomplete = function () {
            var groups = {};
            (allGrp.result || []).forEach(function (g) { groups[g.id] = g.name; });
            var map = {};
            (allNpc.result || []).forEach(function (n) {
              var gname = (n.npcGroupId != null && groups[n.npcGroupId]) ? groups[n.npcGroupId] : '';
              (n.associatedWith || []).forEach(function (name) {
                if (name && !map[name]) map[name] = { group: gname, npc: n.name };
              });
            });
            done({ map: map, groups: groups });
          };
          tx.onerror = function () { done(empty); };
        };
        req.onerror = function () { done(empty); };
      }).catch(function () { done(empty); });
    } catch (e) { done(empty); }
  }

  function makeHeader(name, count) {
    var h = document.createElement('div');
    h.className = 'chat-group-header';
    h.innerHTML = '<span class="arrow">▾</span><span class="group-name"></span><span class="group-count">(' + count + ')</span>';
    h.querySelector('.group-name').textContent = name;
    return h;
  }

  function makeContainer(name, count) {
    var box = document.createElement('div');
    box.className = 'chat-group-container';
    var h = makeHeader(name, count);
    var content = document.createElement('div');
    content.className = 'chat-group-content';
    box.appendChild(h);
    box.appendChild(content);
    h.addEventListener('click', function () {
      h.classList.toggle('collapsed');
      content.classList.toggle('collapsed');
    });
    return { box: box, content: content };
  }

  // 平铺：移除分组容器，把 item 直接放回到 #chat-list
  function applyAll() {
    var list = $('#chat-list');
    if (!list || !origTop) return;
    var items = $$('.chat-list-item', list);
    isApplying = true;
    while (list.firstChild) list.removeChild(list.firstChild);
    items.forEach(function (el) { list.appendChild(el); });
    setTimeout(function () { isApplying = false; }, 60);
  }

  // 按角色分组
  function applyRole() {
    var list = $('#chat-list');
    if (!list || !origTop) return;
    var items = $$('.chat-list-item', list);
    if (!items.length) return;
    loadGroups(function (data) {
      var buckets = {};   // groupName -> [item]
      items.forEach(function (el) {
        var nameEl = $('.name', el);
        var name = nameEl ? nameEl.textContent.trim() : '';
        var g = (data.map[name] && data.map[name].group) || '';
        var key = g || name || '未分组';
        (buckets[key] = buckets[key] || []).push(el);
      });
      // 排序：有明确分组名的在前（按名称），单人角色组在后
      var keys = Object.keys(buckets).sort(function (a, b) {
        var ag = !!(data.groups && Object.values(data.groups).indexOf(a) >= 0);
        var bg = !!(data.groups && Object.values(data.groups).indexOf(b) >= 0);
        if (ag !== bg) return ag ? -1 : 1;
        return a.localeCompare(b, 'zh-CN');
      });
      isApplying = true;
      while (list.firstChild) list.removeChild(list.firstChild);
      keys.forEach(function (k) {
        var arr = buckets[k];
        var c = makeContainer(k, arr.length);
        arr.forEach(function (el) { c.content.appendChild(el); });
        list.appendChild(c.box);
      });
      setTimeout(function () { isApplying = false; }, 80);
    });
  }

  function applyCurrent() {
    injectBar();
    var list = $('#chat-list');
    if (!list) return;
    // 只有在 none 模式下才把「原生渲染」作为基准记录；分组模式下若检测到
    // 外部重渲染（脚本重画了 #chat-list），origTop 里的节点可能已脱离文档，
    // 此时需要重新记录基准。
    if (mode === 'none') return;
    if (!origTop || !origTop.length || !origTop.some(function (n) { return document.contains(n); })) {
      captureOriginal();
    }
    if (mode === 'all') applyAll();
    else if (mode === 'role') applyRole();
    else restoreOriginal();
  }

  function setMode(next) {
    if (next === mode) return;
    if (mode !== 'none' && next === 'none') {
      // 从分组态回到原生：先恢复，再把模式置 none
      restoreOriginal();
      mode = 'none';
      try { localStorage.setItem(MODE_KEY, mode); } catch (e) {}
      updateBar();
      return;
    }
    if (mode === 'none' && next !== 'none') captureOriginal();
    mode = next;
    try { localStorage.setItem(MODE_KEY, mode); } catch (e) {}
    updateBar();
    applyCurrent();
  }

  function init() {
    injectStyle();
    try { mode = localStorage.getItem(MODE_KEY) || 'none'; } catch (e) { mode = 'none'; }
    if (['none', 'all', 'role'].indexOf(mode) < 0) mode = 'none';
    injectBar();
    updateBar();

    var list = $('#chat-list');
    if (!list) return;
    var mo = new MutationObserver(function () {
      if (isApplying) return;
      clearTimeout(applyTimer);
      applyTimer = setTimeout(applyCurrent, 120);
    });
    mo.observe(list, { childList: true, subtree: false });
    // 首次进入：若非 none，延时应用（等待脚本首渲染完成）
    if (mode !== 'none') setTimeout(applyCurrent, 300);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 200); });
  } else {
    setTimeout(init, 200);
  }

  // 暴露给手动调试
  window.chatGroup = { setMode: setMode, reload: function () { groupCache = null; applyCurrent(); } };
})();
