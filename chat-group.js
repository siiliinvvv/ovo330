/* ============================================================
 * chat-group.js —— 消息界面增强（v3，微信式布局 + 三种视图）
 *
 * 不改动混淆的 script.js 核心渲染，只在 #messages-view 内注入：
 *   - 顶部「最近聊天」头像栏：只显示最近聊天的 5 个角色
 *   - 搜索框「搜索好友 / 群聊」（实时过滤会话）
 *   - 三个切换标签：分组 / 好友 / 群聊（v2.9.28：原「自定义分组」改名为「分组」并移到最左）
 * 并把底部导航改成 4 个图标（回忆 + 收藏合并到同一个图标槽）。
 *
 * 三种视图：
 *   好友(all)       → 全部会话平铺，置顶优先 + 按最近消息排序
 *   群聊(group)     → 只显示群聊会话
 *   分组(role)       → 按角色分组归类，可折叠，未归类统一进「未分组」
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
  var STORIES_KEY = 'ovoii_chat_stories';
  var MODES = ['all', 'group', 'role'];

  var mode = 'all';
  var applying = false;
  var applyTimer = null;
  var storyTimer = null;
  var collapsed = {};
  var lastSig = '';           // 上次渲染的结构签名：没变就不重建，避免每次新消息整屏重排
  var lastModeKey = null;     // 上次渲染用的模式，用于判断切换后是否回到顶部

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
      '/* ---- 顶部微信式区块：最近聊天 / 搜索 / 视图标签（钉在滚动区顶部，只让列表滚动）---- */',
      '#messages-view{overscroll-behavior-y:contain;}',
      '#messages-view > #chat-ui-header{box-sizing:border-box;padding:93px 0 0;background:var(--secondary-bg,#f7f7f7);',
        'position:-webkit-sticky;position:sticky;top:0;z-index:6;flex:0 0 auto;}',
      '#messages-view > #chat-ui-header .chat-ui-sticky{background:var(--secondary-bg,#f7f7f7);}',
      '@media (min-width:1024px){#messages-view > #chat-ui-header{padding-top:62px;}}',
      // 头像栏固定预留行高：头像晚一步渲染也不会把下面的搜索框/标签顶下去
      '#chat-ui-header .chat-stories{display:flex;gap:14px;overflow-x:auto;padding:12px 15px 10px;min-height:90px;box-sizing:border-box;scrollbar-width:none;-webkit-overflow-scrolling:touch;}',
      '#chat-ui-header .chat-stories[data-empty="1"]{visibility:hidden;}',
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

      '/* ---- 回忆板块已并入收藏：整块隐藏（保留 DOM，避免混淆脚本空引用报错）---- */',
      '#memories-view{display:none !important;}',
      '#chat-list-bottom-nav .nav-item[data-view="memories-view"],',
      '#chat-list-screen > #chat-list-bottom-nav .nav-item[data-view="memories-view"]{display:none !important;}',

      '/* ---- 底栏：4 图标悬浮胶囊（消息 / 动态 / 收藏 / NPC）---- */',
      '@media (max-width:1023px){',
        '#chat-list-bottom-nav{display:flex !important;left:12px !important;right:12px !important;width:auto !important;bottom:calc(8px + env(safe-area-inset-bottom,0px)) !important;height:56px !important;max-width:none !important;border-radius:28px !important;background:rgba(255,255,255,.97) !important;border:1px solid rgba(0,0,0,.06) !important;box-shadow:0 6px 22px rgba(0,0,0,.13) !important;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);padding:4px 6px !important;gap:2px;align-items:center;}',
        '/* v2.9.28：动态 / 收藏 / 主页视图也显示这条悬浮栏（脚本切视图时会给它写内联 display:none，用 !important 压回），并给内容区留出栏高避免被遮住 */',
        '#favorites-list{padding-bottom:calc(96px + env(safe-area-inset-bottom,0px)) !important;}',
        '#qzone-screen #qq-social-feed .qzone-content{padding-bottom:calc(80px + env(safe-area-inset-bottom,0px)) !important;box-sizing:border-box;}',
        '#qzone-screen #qq-social-detail{padding-bottom:calc(80px + env(safe-area-inset-bottom,0px)) !important;box-sizing:border-box;}',
        '#qzone-screen #qq-social-detail .qq-com-compose{padding-bottom:10px !important;}',
        '#npc-list-view .qq-home-scroll{padding-bottom:calc(92px + env(safe-area-inset-bottom,0px)) !important;}',
        '#phone-screen.dark-mode #chat-list-bottom-nav{background:rgba(40,40,42,.97) !important;border-color:#3a3a3d !important;}',
        '#chat-list-bottom-nav .nav-item{flex:1 1 0;min-width:0;display:flex !important;flex-direction:column !important;align-items:center !important;justify-content:center !important;gap:2px;padding:3px 0 !important;font-size:10px !important;border-radius:22px;}',
        '#chat-list-bottom-nav .nav-item.active{color:var(--accent-color,#ff2442) !important;font-weight:600;}',
        '#chat-list-bottom-nav .nav-item .dock-ico{width:34px;height:34px;display:flex;align-items:center;justify-content:center;border-radius:50%;}',
        '#chat-list-bottom-nav .nav-item .dock-ico svg{width:22px;height:22px;}',
        '#chat-list-bottom-nav .nav-item.active .dock-ico{background:var(--text-color,#1a1a1a);color:#fff;}',
        '#phone-screen.dark-mode #chat-list-bottom-nav .nav-item.active .dock-ico{background:#f2f2f2;color:#111;}',
        '#chat-list-bottom-nav .nav-item .dock-sub{position:absolute;top:2px;right:calc(50% - 24px);font-size:9px;line-height:1;padding:1px 4px;border-radius:8px;background:var(--accent-color,#ff2442);color:#fff;transform:scale(.9);pointer-events:auto;}',
      '}',
      '/* 桌面端保留左侧竖导航 */',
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

  // 把底栏改成图标版（回忆已删除，收藏为独立入口）
  function decorateDock() {
    var nav = $('#chat-list-bottom-nav');
    if (!nav || nav.dataset.dockReady) return;
    nav.dataset.dockReady = '1';
    var map = {
      'messages-view': { ico: SVG.chat, name: '消息' },
      'qzone-screen': { ico: SVG.discover, name: '动态' },
      'favorites-view': { ico: SVG.bookmark, name: '收藏' },
      'npc-list-view': { ico: SVG.people, name: 'NPC' }
    };
    $$('.nav-item', nav).forEach(function (item) {
      var v = item.getAttribute('data-view');
      var cfg = map[v];
      if (!cfg) return;
      var span = $('span', item);
      if (span) span.textContent = cfg.name;
      var ico = document.createElement('span');
      ico.className = 'dock-ico';
      ico.innerHTML = cfg.ico;
      item.insertBefore(ico, item.firstChild);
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
          '<div class="chat-ui-tab" data-cgmode="role">分组</div>' +
          '<div class="chat-ui-tab" data-cgmode="all">好友</div>' +
          '<div class="chat-ui-tab" data-cgmode="group">群聊</div>' +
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
      // 空结果（数据库被别的标签页占着、还没写完）只缓存 1.5 秒就重读
      metaAt = Object.keys(meta).length ? Date.now() : Date.now() - 2500;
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
          // qzoneGroups = 聊天详情「好友分组」的分组表（chats.groupId 指向它）
          // npcGroups  = NPC 分组表（npc.npcGroupId），作为旧数据兜底
          ['npcs', 'npcGroups', 'qzoneGroups'].forEach(function (n) { if (names.contains(n)) stores.push(n); });
          var tx = db.transaction(stores, 'readonly');
          var allChats = tx.objectStore('chats').getAll();
          var allNpc = stores.indexOf('npcs') >= 0 ? tx.objectStore('npcs').getAll() : null;
          var allGrp = stores.indexOf('npcGroups') >= 0 ? tx.objectStore('npcGroups').getAll() : null;
          var allQGrp = stores.indexOf('qzoneGroups') >= 0 ? tx.objectStore('qzoneGroups').getAll() : null;
          // 读完即关闭连接，避免反复开库把连接数占满
          tx.oncomplete = function () {
            try { db.close(); } catch (e) {}
            done(buildMeta(
              allChats.result || [],
              (allNpc && allNpc.result) || [],
              (allGrp && allGrp.result) || [],
              (allQGrp && allQGrp.result) || []
            ));
          };
          tx.onerror = tx.onabort = function () { try { db.close(); } catch (e) {} done({}); };
        };
        req.onerror = function () { done({}); };
      }).catch(function () { done({}); });
    } catch (e) { done({}); }
  }

  function buildMeta(chats, npcs, groups, qgroups) {
    // 聊天详情「好友分组」写入 chats.groupId，分组名在 qzoneGroups；
    // 旧的 NPC 分组名在 npcGroups，作为兜底（同名 id 以 qzoneGroups 为准，避免张冠李戴）。
    var groupName = {};
    (groups || []).forEach(function (g) { if (g && g.id != null) groupName[g.id] = g.name || ''; });
    (qgroups || []).forEach(function (g) { if (g && g.id != null) groupName[g.id] = g.name || ''; });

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

  // 头像栏先画缓存：进消息页的第一帧就有头像，头部高度不会晚一步撑开（这也是「闪一下」的主要来源）
  function paintStories(out) {
    var box = $('#chat-stories');
    if (!box) return;
    out = (out || []).slice(0, STORY_LIMIT);
    box.innerHTML = '';
    box.setAttribute('data-empty', out.length ? '0' : '1');
    // 注意：这里不能用 display:none 收起整行——行高塌了会把下面的搜索框/标签整体上移，
    // 看起来就是「进消息页闪一下」。空的时候只隐藏内容，位置一直留着。
    box.style.display = '';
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
  }

  function readStoryCache() {
    try {
      var arr = JSON.parse(localStorage.getItem(STORIES_KEY) || '[]');
      return Array.isArray(arr) ? arr.filter(function (x) { return x && x.name; }) : [];
    } catch (e) { return []; }
  }

  function writeStoryCache(out) {
    try { localStorage.setItem(STORIES_KEY, JSON.stringify(out.slice(0, STORY_LIMIT))); } catch (e) {}
  }

  // 同步兜底：直接读已渲染的会话行，第一帧就能把头像填上，不用等 IndexedDB
  function storiesFromDom() {
    return $$('#chat-list .chat-list-item').filter(function (el) {
      return !$('.group-tag', el);
    }).slice(0, STORY_LIMIT).map(function (el) {
      var img = $('.avatar', el);
      var nameEl = $('.name', el);
      return {
        id: el.getAttribute('data-chat-id'),
        name: nameEl ? nameEl.textContent.trim() : '',
        avatar: img ? (img.getAttribute('src') || img.style.backgroundImage.replace(/^url\(["']?|["']?\)$/g, '')) : ''
      };
    }).filter(function (it) { return it.name; });
  }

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
        out = $$('#chat-list .chat-list-item').filter(function (el) {
          return !$('.group-tag', el);
        }).slice(0, STORY_LIMIT).map(function (el) {
          var img = $('.avatar', el);
          var nameEl = $('.name', el);
          return {
            id: el.getAttribute('data-chat-id'),
            name: nameEl ? nameEl.textContent.trim() : '',
            avatar: img ? img.getAttribute('src') || '' : ''
          };
        }).filter(function (it) { return it.name; });
      }

      // 结果没变就别重画，避免头像栏每次进页面都闪一下；
      // 读到空结果时也别清空上一次的头像（数据库连接被占用的那几秒会读不到）
      var sig = JSON.stringify(out);
      if (box.dataset.sig === sig) return;
      if (!out.length && box.dataset.sig && box.dataset.sig !== '[]') return;
      box.dataset.sig = sig;
      paintStories(out);
      if (out.length) writeStoryCache(out);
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

  // 群聊是多角色会话，不算「单个好友」
  function isGroupItem(el, map) {
    var m = (map || {})[el.getAttribute('data-chat-id')];
    if (m) return !!m.isGroup;
    return !!$('.group-tag', el);
  }

  // 当前模式是否允许这个会话出现（分组模式由容器归属决定，全部可见）
  function modeAllows(el, map) {
    if (mode === 'role') return true;
    var g = isGroupItem(el, map);
    return mode === 'group' ? g : !g;
  }

  function applySearch() {
    var input = $('#chat-ui-search');
    var list = $('#chat-list');
    if (!input || !list) return;
    var q = (input.value || '').trim().toLowerCase();
    var map = meta || {};
    $$('.chat-list-item', list).forEach(function (el) {
      var okQ = !q || el.textContent.toLowerCase().indexOf(q) >= 0;
      el.style.display = (okQ && modeAllows(el, map)) ? '' : 'none';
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

  function applyMode(force) {
    if (applying) return;
    var list = $('#chat-list');
    if (!list) return;

    loadMeta(function (map) {
      var items = $$('.chat-list-item', list);
      if (!items.length) {
        // 会话被清空：把自定义分组的外壳一起收拾干净，别留下空分组头
        $$('.chat-group-container', list).forEach(function (n) { n.parentNode.removeChild(n); });
        lastSig = '';
        return;
      }
      sortItems(items, map);

      // 结构没变（同模式下顺序一样）就不重建：避免每条新消息都整屏重排闪一下
      var sig = mode + '|' + items.map(function (el) { return el.getAttribute('data-chat-id'); }).join(',');
      if (!force && sig === lastSig) { applySearch(); return; }
      lastSig = sig;

      // 原生「加载更早的会话」等附加节点：重建后放回列表末尾
      var extras = [];
      Array.prototype.forEach.call(list.children, function (n) {
        if (n.classList.contains('chat-list-item')) return;
        if (n.classList.contains('chat-group-container')) return;
        extras.push(n);
      });

      // 重建前记住滚动位置：清空子节点会让滚动高度归零，不还原就会「跳回顶部」
      var scroller = $('#messages-view');
      var switching = lastModeKey !== mode;
      var keepTop = (switching || !scroller) ? 0 : scroller.scrollTop;

      applying = true;

      // 先在文档碎片里拼好，再一次性换掉，中间不会出现「空列表」的一帧
      var frag = document.createDocumentFragment();

      if (mode === 'role') {
        var buckets = {}, order = [];
        items.forEach(function (el) {
          var m = map[el.getAttribute('data-chat-id')] || {};
          // 群聊不是单个角色：统一收进「群聊」分组，不混进角色分组
          var key = isGroupItem(el, map) ? '群聊' : (m.group || '未分组');
          if (!buckets[key]) { buckets[key] = []; order.push(key); }
          buckets[key].push(el);
        });
        var names = order.filter(function (k) { return k !== '未分组' && k !== '群聊'; }).sort(function (a, b) {
          return a.localeCompare(b, 'zh-CN');
        });
        if (buckets['群聊']) names.push('群聊');
        if (buckets['未分组']) names.push('未分组');
        names.forEach(function (name) {
          var arr = buckets[name];
          var c = makeContainer(name, arr.length);
          arr.forEach(function (el) { el.style.display = ''; c.content.appendChild(el); });
          frag.appendChild(c.box);
        });
      } else {
        var shown = 0;
        items.forEach(function (el) {
          var ok = modeAllows(el, map);
          // 立刻写 display，别等 applySearch 的 60ms 之后再关：那一瞬间会看到不该出现的会话冒出来
          el.style.display = ok ? '' : 'none';
          if (ok) shown++;
          frag.appendChild(el);
        });
        if (mode === 'group' && !shown) {
          var h1 = document.createElement('div');
          h1.className = 'cg-empty';
          h1.textContent = '还没有群聊会话';
          frag.appendChild(h1);
        }
        if (mode === 'all' && !shown) {
          var h2 = document.createElement('div');
          h2.className = 'cg-empty';
          h2.textContent = '还没有好友会话';
          frag.appendChild(h2);
        }
      }

      extras.forEach(function (n) { frag.appendChild(n); });
      list.textContent = '';
      list.appendChild(frag);
      lastModeKey = mode;
      applySearch();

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
    // 第一帧就把头像栏填上：先缓存，再退回已渲染的会话行，最后才等数据库
    var seed = readStoryCache();
    if (!seed.length) seed = storiesFromDom();
    if (seed.length) {
      paintStories(seed);
      var box = $('#chat-stories');
      if (box) box.dataset.sig = JSON.stringify(seed);
    }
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

    // 从聊天页返回 / 发送消息后，刷新顶部最近聊天 + 重新读分组
    // （聊天详情里改了「好友分组」后返回，chats.groupId 变了，必须让 meta 缓存失效并重建分组桶）
    var screen = $('#chat-list-screen');
    if (screen) {
      var so = new MutationObserver(function () {
        if (!screen.classList.contains('active')) return;
        clearTimeout(storyTimer);
        storyTimer = setTimeout(function () {
          metaAt = 0;
          renderStories();
          if (mode === 'role') { lastSig = ''; applyMode(true); }
        }, 400);
      });
      so.observe(screen, { attributes: true, attributeFilter: ['class'] });
    }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') {
      metaAt = 0;
      renderStories();
      if (mode === 'role') { lastSig = ''; applyMode(true); }
    }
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
    reload: function () { metaAt = 0; lastSig = ''; applyMode(true); },
    applySearch: applySearch,
    stories: renderStories
  };
})();
