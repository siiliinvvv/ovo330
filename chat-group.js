/* ============================================================
 * chat-group.js —— 消息界面增强（v3，微信式布局 + 三种视图）
 *
 * 不改动混淆的 script.js 核心渲染，只在 #messages-view 内注入：
 *   - 顶部「最近聊天」头像栏：只显示最近聊天的 5 个角色
 *   - 搜索框「搜索好友 / 群聊」（实时过滤会话）
 *   - 三个切换标签：好友 / 群聊 / 自定义分组
 * 并把底部导航改成 4 个图标（回忆 + 收藏合并到同一个图标槽）。
 *
 * 三种视图：
 *   好友(all)       → 全部会话平铺，置顶优先 + 按最近消息排序
 *   群聊(group)     → 只显示群聊会话
 *   自定义分组(role) → 按角色分组归类，可折叠，未归类统一进「未分组」
 *
 * 关键点：始终移动原生 DOM 节点（保留点击/长按事件），不克隆。
 * 排序依据直接读 IndexedDB 里的 chats（最近一条消息时间），
 * 不依赖 DOM 顺序 —— 否则切换分组后顺序会被打乱、无法还原。
 *
 * 状态持久化：localStorage['ovoii_chat_group_mode']
 *            localStorage['ovoii_chat_group_collapsed']
 * ============================================================ */
(function () {
  'use strict';

  var MODE_KEY = 'ovoii_chat_group_mode';
  var COLLAPSE_KEY = 'ovoii_chat_group_collapsed';
  var MODES = ['all', 'group', 'role'];

  var mode = 'all';
  var applying = false;
  var applyTimer = null;
  var storyTimer = null;
  var collapsed = {};

  var meta = null;              // chatId -> { id, name, isGroup, ts, pinned, avatar, group }
  var metaAt = 0;
  var loading = false;
  var waiting = [];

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
      '/* ---- 顶部微信式区块：最近聊天 / 搜索 / 视图标签（在列表滚动区内、顶栏之下）---- */',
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

      '/* ---- 空视图提示 ---- */',
      '#chat-list .cg-empty{padding:56px 20px;text-align:center;font-size:13px;color:var(--text-secondary,#999);}',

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
          '<div class="chat-ui-tab" data-cgmode="group">群聊</div>' +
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

  /* ---------------- 数据层：从 IndexedDB 读会话/角色/分组 ---------------- */

  function loadMeta(cb, force) {
    if (!force && meta && Date.now() - metaAt < 4000) { cb(meta); return; }
    waiting.push(cb);
    if (loading) return;
    loading = true;

    function done(val) {
      meta = val || {};
      metaAt = Date.now();
      loading = false;
      var list = waiting.slice();
      waiting.length = 0;
      list.forEach(function (fn) { try { fn(meta); } catch (e) { /* 单个回调出错不影响其它 */ } });
    }

    try {
      if (!indexedDB.databases) { done({}); return; }
      indexedDB.databases().then(function (dbs) {
        if (!dbs.some(function (d) { return d.name === 'GeminiChatDB'; })) { done({}); return; }
        var req = indexedDB.open('GeminiChatDB');
        req.onsuccess = function () {
          var db = req.result;
          var names = db.objectStoreNames;
          if (!names.contains('chats')) { try { db.close(); } catch (e) {} done({}); return; }
          var stores = ['chats'];
          ['npcs', 'npcGroups'].forEach(function (n) { if (names.contains(n)) stores.push(n); });
          var tx = db.transaction(stores, 'readonly');
          var allChats = tx.objectStore('chats').getAll();
          var allNpc = stores.indexOf('npcs') >= 0 ? tx.objectStore('npcs').getAll() : null;
          var allGrp = stores.indexOf('npcGroups') >= 0 ? tx.objectStore('npcGroups').getAll() : null;
          // 读完即关闭连接，避免反复开库把连接数占满
          tx.oncomplete = function () {
            try { db.close(); } catch (e) {}
            done(buildMeta(allChats.result || [], (allNpc && allNpc.result) || [], (allGrp && allGrp.result) || []));
          };
          tx.onerror = tx.onabort = function () { try { db.close(); } catch (e) {} done({}); };
        };
        req.onerror = function () { done({}); };
      }).catch(function () { done({}); });
    } catch (e) { done({}); }
  }

  function buildMeta(chats, npcs, groups) {
    var groupName = {};
    (groups || []).forEach(function (g) { if (g && g.id != null) groupName[g.id] = g.name || ''; });

    var npcById = {}, npcByName = {};
    (npcs || []).forEach(function (n) {
      if (!n) return;
      if (n.id != null) npcById[n.id] = n;
      if (n.name) npcByName[n.name] = n;
    });

    var map = {};
    (chats || []).forEach(function (c) {
      if (!c || c.id == null) return;
      var last = 0;
      if (Array.isArray(c.history)) {
        for (var i = 0; i < c.history.length; i++) {
          var t = c.history[i] && c.history[i].timestamp;
          if (t > last) last = t;
        }
      }
      if (!last && c.lastActive) last = c.lastActive;
      var npc = npcById[c.id] || npcById[c.npcId] || npcByName[c.name] || npcByName[c.originalName] || null;
      var gid = c.groupId != null ? c.groupId : (npc ? npc.npcGroupId : null);
      var st = c.settings || {};
      var member = (c.members && c.members[0]) || null;
      map[c.id] = {
        id: c.id,
        name: c.name || c.originalName || (npc && npc.name) || '未命名',
        isGroup: !!c.isGroup,
        ts: last,
        pinned: !!c.isPinned,
        avatar: (npc && npc.avatar) || st.avatar || st.aiAvatar || (member && member.avatar) || '',
        group: groupName[gid] || ''
      };
    });
    return map;
  }

  /* ---------------- 顶部最近聊天：最近 5 个角色 ---------------- */

  var STORY_LIMIT = 5;

  function renderStories() {
    var box = $('#chat-stories');
    if (!box) return;
    loadMeta(function (map) {
      var list = [];
      Object.keys(map).forEach(function (id) {
        var m = map[id];
        if (!m || m.isGroup) return;      // 只要角色，不要群聊
        list.push(m);
      });
      list.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });

      var seen = {}, out = [];
      list.forEach(function (m) {
        if (seen[m.name]) return;
        seen[m.name] = 1;
        out.push({ id: m.id, name: m.name, avatar: m.avatar });
      });
      out = out.slice(0, STORY_LIMIT);

      // 会话数据还没写入时，退回列表前 5 条（列表本身就是最近聊天顺序）
      if (!out.length) {
        out = $$('#chat-list .chat-list-item').slice(0, STORY_LIMIT).map(function (el) {
          var img = $('.avatar', el);
          var nameEl = $('.name', el);
          return {
            id: el.getAttribute('data-chat-id'),
            name: nameEl ? nameEl.textContent.trim() : '',
            avatar: img ? img.getAttribute('src') || '' : ''
          };
        }).filter(function (it) { return it.name; });
      }

      box.innerHTML = '';
      box.style.display = out.length ? '' : 'none';
      out.forEach(function (it) {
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
        s.addEventListener('click', function () { openChatById(it.id); });
        box.appendChild(s);
      });
    });
  }

  // 原生会话项的「打开聊天」监听挂在 .info 上，必须点它（点整行无效）
  function openChatById(id) {
    var item = id != null ? $('.chat-list-item[data-chat-id="' + id + '"]', $('#chat-list')) : null;
    var info = item ? $('.info', item) : null;
    if (info) { info.click(); return true; }
    return false;
  }

  /* ---------------- 搜索过滤 ---------------- */

  function applySearch() {
    var input = $('#chat-ui-search');
    var list = $('#chat-list');
    if (!input || !list) return;
    var q = (input.value || '').trim().toLowerCase();
    var map = meta || {};
    $$('.chat-list-item', list).forEach(function (el) {
      var okQ = !q || el.textContent.toLowerCase().indexOf(q) >= 0;
      var okMode = true;
      if (mode === 'group') {
        var m = map[el.getAttribute('data-chat-id')];
        okMode = m ? !!m.isGroup : !!$('.group-tag', el);
      }
      el.style.display = (okQ && okMode) ? '' : 'none';
    });
    $$('.chat-group-container', list).forEach(function (g) {
      if (!q) { g.style.display = ''; return; }
      var any = $$('.chat-list-item', g).some(function (i) { return i.style.display !== 'none'; });
      g.style.display = any ? '' : 'none';
    });
    $$('.cg-empty', list).forEach(function (h) {
      h.style.display = q ? 'none' : '';
    });
  }

  /* ---------------- 视图渲染 ---------------- */

  function makeContainer(name, count) {
    var box = document.createElement('div');
    box.className = 'chat-group-container';
    var h = document.createElement('div');
    h.className = 'chat-group-header';
    h.innerHTML = '<span class="arrow">▾</span><span class="group-name"></span><span class="group-count">(' + count + ')</span>';
    h.querySelector('.group-name').textContent = name;
    var content = document.createElement('div');
    content.className = 'chat-group-content';
    if (collapsed[name]) {
      h.classList.add('collapsed');
      content.classList.add('collapsed');
    }
    h.addEventListener('click', function () {
      var isCollapsed = h.classList.toggle('collapsed');
      content.classList.toggle('collapsed', isCollapsed);
      if (isCollapsed) collapsed[name] = 1; else delete collapsed[name];
      try { localStorage.setItem(COLLAPSE_KEY, JSON.stringify(collapsed)); } catch (e) {}
    });
    box.appendChild(h);
    box.appendChild(content);
    return { box: box, header: h, content: content };
  }

  function sortItems(items, map) {
    var nativeIndex = {};
    items.forEach(function (el, i) { nativeIndex[el.getAttribute('data-chat-id')] = i; });
    items.sort(function (a, b) {
      var ma = map[a.getAttribute('data-chat-id')] || {};
      var mb = map[b.getAttribute('data-chat-id')] || {};
      if (!!ma.pinned !== !!mb.pinned) return mb.pinned ? 1 : -1;
      var d = (mb.ts || 0) - (ma.ts || 0);
      if (d) return d;
      return (nativeIndex[a.getAttribute('data-chat-id')] || 0) - (nativeIndex[b.getAttribute('data-chat-id')] || 0);
    });
    return items;
  }

  function applyMode() {
    if (applying) return;
    var list = $('#chat-list');
    if (!list) return;

    loadMeta(function (map) {
      var items = $$('.chat-list-item', list);
      if (!items.length) return;
      sortItems(items, map);

      // 原生「加载更早的会话」等附加节点：重建后放回列表末尾
      var extras = [];
      Array.prototype.forEach.call(list.children, function (n) {
        if (n.classList.contains('chat-list-item')) return;
        if (n.classList.contains('chat-group-container')) return;
        extras.push(n);
      });

      // 重建前记住滚动位置：清空子节点会让滚动高度归零，不还原就会「跳回顶部」
      var scroller = $('#messages-view');
      var keepTop = scroller ? scroller.scrollTop : 0;

      applying = true;
      while (list.firstChild) list.removeChild(list.firstChild);

      if (mode === 'group') {
        // 群聊视图：所有会话节点都留在列表里，非群聊只是隐藏，切换回来不会丢数据
        items.forEach(function (el) { list.appendChild(el); });
        var groups = items.filter(function (el) { return (map[el.getAttribute('data-chat-id')] || {}).isGroup; });
        // 旧数据没有 isGroup 字段时，退回原生「群聊」角标判断
        if (!groups.length) groups = items.filter(function (el) { return !!$('.group-tag', el); });
        if (!groups.length) {
          var hint = document.createElement('div');
          hint.className = 'cg-empty';
          hint.textContent = '还没有群聊会话';
          list.appendChild(hint);
        }
      } else if (mode === 'role') {
        var buckets = {}, order = [];
        items.forEach(function (el) {
          var m = map[el.getAttribute('data-chat-id')] || {};
          var key = m.group || '未分组';
          if (!buckets[key]) { buckets[key] = []; order.push(key); }
          buckets[key].push(el);
        });
        var names = order.filter(function (k) { return k !== '未分组'; }).sort(function (a, b) {
          return a.localeCompare(b, 'zh-CN');
        });
        if (buckets['未分组']) names.push('未分组');
        names.forEach(function (name) {
          var arr = buckets[name];
          var c = makeContainer(name, arr.length);
          arr.forEach(function (el) { c.content.appendChild(el); });
          list.appendChild(c.box);
        });
      } else {
        items.forEach(function (el) { list.appendChild(el); });
      }

      extras.forEach(function (n) { list.appendChild(n); });

      if (scroller) {
        scroller.scrollTop = keepTop;
        requestAnimationFrame(function () { scroller.scrollTop = keepTop; });
      }

      setTimeout(function () {
        applying = false;
        applySearch();
        renderStories();
      }, 60);
    });
  }

  function setMode(next) {
    if (next === mode) return;
    if (MODES.indexOf(next) < 0) next = 'all';
    mode = next;
    try { localStorage.setItem(MODE_KEY, mode); } catch (e) {}
    updateTabs();
    applyMode();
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
    if (mode === 'none') mode = 'group';         // 旧版本遗留值
    if (MODES.indexOf(mode) < 0) mode = 'all';
    try { collapsed = JSON.parse(localStorage.getItem(COLLAPSE_KEY) || '{}') || {}; } catch (e) { collapsed = {}; }

    injectUi();
    updateTabs();

    var list = $('#chat-list');
    if (!list) return;

    var mo = new MutationObserver(function () {
      if (applying) return;
      metaAt = 0;                  // 列表变了（新消息 / 新会话）→ 重新读排序数据
      clearTimeout(applyTimer);
      applyTimer = setTimeout(applyMode, 150);
    });
    mo.observe(list, { childList: true });

    // 从聊天页返回 / 发送消息后，刷新顶部最近聊天
    var screen = $('#chat-list-screen');
    if (screen) {
      var so = new MutationObserver(function () {
        if (!screen.classList.contains('active')) return;
        clearTimeout(storyTimer);
        storyTimer = setTimeout(renderStories, 400);
      });
      so.observe(screen, { attributes: true, attributeFilter: ['class'] });
    }

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') { metaAt = 0; renderStories(); }
    });

    setTimeout(applyMode, 250);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 200); });
  } else {
    setTimeout(init, 200);
  }

  window.chatGroup = {
    setMode: setMode,
    reload: function () { metaAt = 0; applyMode(); },
    applySearch: applySearch,
    stories: renderStories
  };
})();
