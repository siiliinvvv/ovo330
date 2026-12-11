/* ============================================================
 * chat-group.js —— 消息界面增强（v2，微信式布局 + 三种分组）
 *
 * 不改动混淆的 script.js 核心渲染，只在 #messages-view 内注入：
 *   - 横向「故事/联系人」头像栏
 *   - 搜索框「搜索好友 / 群聊」（实时过滤会话）
 *   - 三个切换标签：好友 / 群聊 / 自定义分组
 * 并把底部导航改成 4 个图标（回忆 + 收藏合并到同一个图标槽）。
 *
 * 分组映射（复用原有逻辑，移动 DOM 节点保留事件）：
 *   好友(all)        → 全部会话平铺
 *   群聊(none)       → 还原脚本原生渲染（含内建群聊分组）
 *   自定义分组(role) → 按 NPC 分组归类，可折叠
 *
 * 状态持久化：localStorage['ovoii_chat_group_mode']
 * ============================================================ */
(function () {
  'use strict';

  var MODE_KEY = 'ovoii_chat_group_mode';
  var mode = 'all';                  // all | none | role
  var isApplying = false;
  var applyTimer = null;
  var origTop = null;
  var origParent = [];
  var groupCache = null;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  var SVG = {
    personAdd: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M18 8v6M15 11h6"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-4-.9L3 21l1.9-4.5A8.4 8.4 0 0 1 4 11.5 8.5 8.5 0 0 1 12.5 3 8.5 8.5 0 0 1 21 11.5z"/></svg>',
    discover: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2.1 5-5 2.1 2.1-5z"/></svg>',
    bookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z"/></svg>',
    people: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.5a3 3 0 0 1 0 5.8M18 14c1.8.9 3 2.8 3 5"/></svg>',
    search: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M20 20l-5-5"/></svg>'
  };

  function injectStyle() {
    if ($('#chat-group-style')) return;
    var st = document.createElement('style');
    st.id = 'chat-group-style';
    st.textContent = [
      '/* ---- 顶部微信式区块：故事 / 搜索 / 分组标签（在列表滚动区内、顶栏之下）---- */',
      '#messages-view > #chat-ui-header{box-sizing:border-box;padding:93px 0 0;background:var(--secondary-bg,#f7f7f7);}',
      '#messages-view > #chat-ui-header .chat-ui-sticky{background:var(--secondary-bg,#f7f7f7);}',
      '@media (min-width:1024px){#messages-view > #chat-ui-header{padding-top:62px;}}',
      '#chat-ui-header .chat-stories{display:flex;gap:14px;overflow-x:auto;padding:12px 15px 10px;scrollbar-width:none;-webkit-overflow-scrolling:touch;}',
      '#chat-ui-header .chat-stories::-webkit-scrollbar{display:none;}',
      '#chat-ui-header .chat-story{flex:0 0 52px;width:52px;text-align:center;cursor:pointer;}',
      '#chat-ui-header .chat-story-avatar{position:relative;width:48px;height:48px;margin:0 auto;}',
      '#chat-ui-header .chat-story-avatar img,#chat-ui-header .chat-story-avatar .avatar-img{width:48px;height:48px;border-radius:50%;object-fit:cover;background:#e3e3e3;display:block;}',
      '#chat-ui-header .chat-story-add{position:absolute;right:-2px;bottom:-2px;width:18px;height:18px;border-radius:50%;background:var(--accent-color,#ff2442);color:#fff;font-size:14px;line-height:16px;text-align:center;border:2px solid var(--secondary-bg,#f7f7f7);box-sizing:content-box;}',
      '#chat-ui-header .chat-story-name{display:block;margin-top:5px;font-size:11px;color:var(--text-secondary,#777);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '#chat-ui-header .chat-search{display:flex;align-items:center;gap:8px;margin:2px 15px 10px;padding:0 12px;height:38px;border-radius:19px;background:var(--bg-hover,#eef0f2);color:var(--text-secondary,#888);}',
      '#chat-ui-header .chat-search input{flex:1;border:none;outline:none;background:transparent;font-size:14px;color:var(--text-color,#333);}',
      '#chat-ui-header .chat-ui-tabs{display:flex;align-items:stretch;gap:26px;padding:0 18px;border-bottom:1px solid var(--border-color,#ececec);}',
      '#chat-ui-header .chat-ui-tab{position:relative;padding:9px 2px 11px;font-size:14px;color:var(--text-secondary,#777);cursor:pointer;user-select:none;}',
      '#chat-ui-header .chat-ui-tab.active{color:var(--text-color,#222);font-weight:700;}',
      '#chat-ui-header .chat-ui-tab.active::after{content:"";position:absolute;left:50%;bottom:0;transform:translateX(-50%);width:26px;height:3px;border-radius:2px;background:var(--accent-color,#ff2442);}',
      '#phone-screen.dark-mode #chat-ui-header,#phone-screen.dark-mode #chat-ui-header .chat-ui-sticky{background:#1c1c1e;}',
      '#phone-screen.dark-mode #chat-ui-header .chat-search{background:#2a2a2d;}',

      '/* ---- 列表本身不需要再为旧的绝对按钮条留白 ---- */',
      '#chat-list-screen #chat-list{padding-top:0 !important;}',

      '/* ---- 底栏：4 图标悬浮胶囊；回忆+收藏合并到同一图标槽 ---- */',
      '@media (max-width:1023px){',
        '#chat-list-bottom-nav{left:12px !important;right:12px !important;width:auto !important;bottom:calc(8px + env(safe-area-inset-bottom,0px)) !important;height:56px !important;max-width:none !important;border-radius:28px !important;background:rgba(255,255,255,.97) !important;border:1px solid rgba(0,0,0,.06) !important;box-shadow:0 6px 22px rgba(0,0,0,.13) !important;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);padding:4px 6px !important;gap:2px;align-items:center;}',
        '#phone-screen.dark-mode #chat-list-bottom-nav{background:rgba(40,40,42,.97) !important;border-color:#3a3a3d !important;}',
        '#chat-list-bottom-nav .nav-item{flex:1 1 0;min-width:0;display:flex !important;flex-direction:column !important;align-items:center !important;justify-content:center !important;gap:2px;padding:3px 0 !important;font-size:10px !important;border-radius:22px;}',
        '#chat-list-bottom-nav .nav-item.active{color:var(--accent-color,#ff2442) !important;font-weight:600;}',
        '#chat-list-bottom-nav .nav-item .dock-ico{width:34px;height:34px;display:flex;align-items:center;justify-content:center;border-radius:50%;}',
        '#chat-list-bottom-nav .nav-item .dock-ico svg{width:22px;height:22px;}',
        '#chat-list-bottom-nav .nav-item.active .dock-ico{background:var(--text-color,#1a1a1a);color:#fff;}',
        '#phone-screen.dark-mode #chat-list-bottom-nav .nav-item.active .dock-ico{background:#f2f2f2;color:#111;}',
        '#chat-list-bottom-nav .nav-item .dock-sub{position:absolute;top:2px;right:calc(50% - 24px);font-size:9px;line-height:1;padding:1px 4px;border-radius:8px;background:var(--accent-color,#ff2442);color:#fff;transform:scale(.9);pointer-events:auto;}',
        '#chat-list-bottom-nav .nav-item[data-view="memories-view"]{position:relative;}',
        '#chat-list-bottom-nav .nav-item[data-view="favorites-view"]{display:none !important;}',
      '}',
      '/* 桌面端保留左侧竖导航，仅隐藏「收藏」独立项并给回忆加子入口 */',
      '@media (min-width:1024px){',
        '#chat-list-bottom-nav .nav-item[data-view="favorites-view"]{display:none !important;}',
        '#chat-list-bottom-nav .nav-item[data-view="memories-view"]{position:relative;}',
      '}',
      '#chat-list-bottom-nav .nav-item .dock-sub{pointer-events:auto;cursor:pointer;}',
      '#chat-list-bottom-nav .dock-ico{display:flex;align-items:center;justify-content:center;}',
      '#chat-list-bottom-nav .dock-ico svg{width:22px;height:22px;}',
      '@media (min-width:1024px){#chat-list-bottom-nav .nav-item .dock-ico{display:none;}}',

      /* 分组容器样式（原生风格） */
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

  // 把现有底栏改造成 4 图标（回忆+收藏合并）
  function decorateDock() {
    var nav = $('#chat-list-bottom-nav');
    if (!nav || nav.dataset.dockReady) return;
    nav.dataset.dockReady = '1';
    var map = { 'messages-view': SVG.chat, 'qzone-screen': SVG.discover, 'memories-view': SVG.bookmark, 'npc-list-view': SVG.people };
    $$('.nav-item', nav).forEach(function (item) {
      var v = item.getAttribute('data-view');
      if (!map[v]) return;
      var span = $('span', item);
      if (span) span.textContent = v === 'memories-view' ? '回忆' : span.textContent;
      var ico = document.createElement('span');
      ico.className = 'dock-ico';
      ico.innerHTML = map[v];
      item.insertBefore(ico, item.firstChild);
      if (v === 'memories-view') {
        var sub = document.createElement('span');
        sub.className = 'dock-sub';
        sub.textContent = '收藏';
        sub.title = '打开我的收藏';
        sub.addEventListener('click', function (e) {
          e.stopPropagation();
          var fav = $('.nav-item[data-view="favorites-view"]', nav);
          if (fav) fav.click();
        });
        item.appendChild(sub);
      }
    });
  }

  // 注入微信式头部区块
  function injectUi() {
    var view = $('#messages-view');
    var list = $('#chat-list');
    if (!view || !list || $('#chat-ui-header')) return;
    var head = document.createElement('div');
    head.id = 'chat-ui-header';
    head.innerHTML =
      '<div class="chat-ui-sticky">' +
        '<div class="chat-stories" id="chat-stories"></div>' +
        '<div class="chat-search">' + SVG.search + '<input id="chat-ui-search" type="text" placeholder="搜索好友 / 群聊" autocomplete="off"></div>' +
        '<div class="chat-ui-tabs">' +
          '<div class="chat-ui-tab" data-cgmode="all">好友</div>' +
          '<div class="chat-ui-tab" data-cgmode="none">群聊</div>' +
          '<div class="chat-ui-tab" data-cgmode="role">自定义分组</div>' +
        '</div>' +
      '</div>';
    view.insertBefore(head, list);
    $$('.chat-ui-tab', head).forEach(function (t) {
      t.addEventListener('click', function () { setMode(t.getAttribute('data-cgmode')); });
    });
    var input = $('#chat-ui-search');
    if (input) input.addEventListener('input', applySearch);
  }

  function updateTabs() {
    $$('#chat-ui-header .chat-ui-tab').forEach(function (t) {
      t.classList.toggle('active', t.getAttribute('data-cgmode') === mode);
    });
  }

  // 故事栏：优先用会话头像/昵称，其次用 NPC 资料
  function renderStories() {
    var box = $('#chat-stories');
    if (!box) return;
    var items = [];
    $$('#chat-list .chat-list-item').forEach(function (el) {
      var img = $('img', el) || $('.avatar-img', el);
      var nameEl = $('.name', el);
      var name = nameEl ? nameEl.textContent.trim() : '';
      if (name) items.push({ name: name, avatar: img ? (img.getAttribute('src') || '') : '', chatId: el.getAttribute('data-chat-id') });
    });
    var done = function (extra) {
      if (!items.length) items = extra || [];
      else (extra || []).forEach(function (e) {
        if (!items.some(function (i) { return i.name === e.name; })) items.push(e);
      });
      box.innerHTML = '';
      items.slice(0, 12).forEach(function (it) {
        var s = document.createElement('div');
        s.className = 'chat-story';
        var av = document.createElement('div');
        av.className = 'chat-story-avatar';
        var img = document.createElement('img');
        img.src = it.avatar || 'assets/demo/avatar-a.svg';
        img.alt = '';
        av.appendChild(img);
        var plus = document.createElement('span');
        plus.className = 'chat-story-add';
        plus.textContent = '+';
        av.appendChild(plus);
        var nm = document.createElement('span');
        nm.className = 'chat-story-name';
        nm.textContent = it.name;
        s.appendChild(av);
        s.appendChild(nm);
        s.addEventListener('click', function () {
          if (it.chatId) {
            var target = $('.chat-list-item[data-chat-id="' + it.chatId + '"]');
            if (target) { target.click(); return; }
          }
          var addBtn = $('#add-chat-btn');
          if (addBtn) addBtn.click();
        });
        box.appendChild(s);
      });
    };
    try {
      if (!indexedDB.databases) { done([]); return; }
      indexedDB.databases().then(function (dbs) {
        if (!dbs.some(function (d) { return d.name === 'GeminiChatDB'; })) { done([]); return; }
        var req = indexedDB.open('GeminiChatDB');
        req.onsuccess = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains('npcs')) { done([]); return; }
          var tx = db.transaction(['npcs'], 'readonly');
          var all = tx.objectStore('npcs').getAll();
          tx.oncomplete = function () {
            done((all.result || []).map(function (n) {
              return { name: n.name, avatar: n.avatar || '' };
            }));
          };
          tx.onerror = function () { done([]); };
        };
        req.onerror = function () { done([]); };
      }).catch(function () { done([]); });
    } catch (e) { done([]); }
  }

  function applySearch() {
    var input = $('#chat-ui-search');
    var list = $('#chat-list');
    if (!input || !list) return;
    var q = (input.value || '').trim().toLowerCase();
    $$('.chat-list-item', list).forEach(function (el) {
      el.style.display = (!q || el.textContent.toLowerCase().indexOf(q) >= 0) ? '' : 'none';
    });
    $$('.chat-group-container', list).forEach(function (g) {
      if (!q) { g.style.display = ''; return; }
      var any = $$('.chat-list-item', g).some(function (i) { return i.style.display !== 'none'; });
      g.style.display = any ? '' : 'none';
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

  function restoreOriginal() {
    var list = $('#chat-list');
    if (!list || !origTop) return;
    isApplying = true;
    while (list.firstChild) list.removeChild(list.firstChild);
    origTop.forEach(function (node) { list.appendChild(node); });
    origParent.forEach(function (rec) {
      if (!rec.parent || !document.contains(rec.parent)) rec.parent = list;
      var ref = rec.next && rec.next.parentNode === rec.parent ? rec.next : null;
      try { rec.parent.insertBefore(rec.el, ref); } catch (e) { rec.parent.appendChild(rec.el); }
    });
    setTimeout(function () { isApplying = false; applySearch(); renderStories(); }, 60);
  }

  function loadGroups(cb) {
    if (groupCache) { cb(groupCache); return; }
    var empty = { map: {}, groups: {} };
    function done(val) { groupCache = val || empty; cb(groupCache); }
    try {
      if (!indexedDB.databases) { done(empty); return; }
      indexedDB.databases().then(function (dbs) {
        if (!dbs.some(function (d) { return d.name === 'GeminiChatDB'; })) { done(empty); return; }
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

  function applyAll() {
    var list = $('#chat-list');
    if (!list || !origTop) return;
    var items = $$('.chat-list-item', list);
    isApplying = true;
    while (list.firstChild) list.removeChild(list.firstChild);
    items.forEach(function (el) { list.appendChild(el); });
    setTimeout(function () { isApplying = false; applySearch(); renderStories(); }, 60);
  }

  function applyRole() {
    var list = $('#chat-list');
    if (!list || !origTop) return;
    var items = $$('.chat-list-item', list);
    if (!items.length) return;
    loadGroups(function (data) {
      var buckets = {};
      items.forEach(function (el) {
        var nameEl = $('.name', el);
        var name = nameEl ? nameEl.textContent.trim() : '';
        var g = (data.map[name] && data.map[name].group) || '';
        var key = g || name || '未分组';
        (buckets[key] = buckets[key] || []).push(el);
      });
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
      setTimeout(function () { isApplying = false; applySearch(); renderStories(); }, 80);
    });
  }

  function applyCurrent() {
    injectUi();
    decorateDock();
    var list = $('#chat-list');
    if (!list) return;
    applySearch();
    renderStories();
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
      restoreOriginal();
      mode = 'none';
      try { localStorage.setItem(MODE_KEY, mode); } catch (e) {}
      updateTabs();
      return;
    }
    if (mode === 'none' && next !== 'none') captureOriginal();
    mode = next;
    try { localStorage.setItem(MODE_KEY, mode); } catch (e) {}
    updateTabs();
    applyCurrent();
  }

  // 顶栏标题「聊天」+ 右侧「加好友」图标（保留原 id 与事件）
  function tweakHeader() {
    var title = $('#chat-list-title');
    if (title) { title.removeAttribute('data-lang-key'); title.textContent = '聊天'; }
    var add = $('#add-chat-btn');
    if (add && !add.dataset.tweaked) {
      add.dataset.tweaked = '1';
      add.innerHTML = SVG.personAdd;
      add.style.display = 'inline-flex';
      add.style.alignItems = 'center';
      add.style.justifyContent = 'center';
      add.title = '添加好友';
    }
  }

  function init() {
    injectStyle();
    tweakHeader();
    decorateDock();
    try { mode = localStorage.getItem(MODE_KEY) || 'all'; } catch (e) { mode = 'all'; }
    if (['all', 'none', 'role'].indexOf(mode) < 0) mode = 'all';
    injectUi();
    updateTabs();
    var list = $('#chat-list');
    if (!list) return;
    var mo = new MutationObserver(function () {
      if (isApplying) return;
      clearTimeout(applyTimer);
      applyTimer = setTimeout(applyCurrent, 120);
    });
    mo.observe(list, { childList: true, subtree: false });
    setTimeout(applyCurrent, 250);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 200); });
  } else {
    setTimeout(init, 200);
  }

  window.chatGroup = {
    setMode: setMode,
    reload: function () { groupCache = null; applyCurrent(); },
    applySearch: applySearch
  };
})();
