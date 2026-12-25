/* app-store.js —— 应用商店（v2.9.67）
 *
 * 背景：小红书 / 番茄小说 / 美团外卖 / 晋江文学城 / X 这些「平行互联网」板块
 * 原来全部塞在首屏：脚本随页面一起解析、桌面直接摆满图标，一进主屏就要加载太多东西。
 *
 * 现在：桌面上只留一个「应用商店」入口；应用默认不加载、不上桌面。
 *   · 安装 = 按需加载该应用的 CSS / 界面片段(HTML) / 脚本，加载完成后缓存到本机
 *            （SW 对带 ?v= 的资源缓存优先；CacheStorage 命中即「已缓存 · 离线可开」）
 *            并把图标注入主屏第二页桌面网格；
 *   · 打开 = 若本次会话尚未加载则补加载，再调用应用自己的入口；
 *   · 移除 = 只清桌面图标与安装标记，应用数据保留；
 *   · 刷新页面后，只有「已安装」的应用保留桌面图标，但仍不预加载代码 ——
 *            点图标那一刻才加载（缓存命中时几乎瞬时）。
 * 不改主脚本，不改各应用自身逻辑。
 */
(function () {
  'use strict';
  if (window.__appStoreLoaded) return;
  window.__appStoreLoaded = true;

  var VERSION = '20261225b';
  var V = VERSION;
  var STORE_KEY = 'ovo330_appstore_v1';
  var SEEN_KEY = 'ovo330_appstore_seen_v1';

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function toast(msg) {
    try { if (typeof window.showToast === 'function') { window.showToast(msg, 2400); return; } } catch (e) {}
    try { if (typeof window.toast === 'function') { window.toast(msg); } } catch (e2) {}
  }

  /* ---------------- 图标（内联 SVG，不额外发请求） ---------------- */
  var ICONS = {
    xhs:
      '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs><linearGradient id="asg-xhs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5470"/><stop offset="1" stop-color="#e8153a"/></linearGradient></defs>' +
      '<rect width="48" height="48" rx="12" fill="url(#asg-xhs)"/>' +
      '<rect x="10" y="9" width="28" height="30" rx="5" fill="#fff" opacity=".16"/>' +
      '<text x="24" y="30.5" text-anchor="middle" font-size="19" font-weight="800" fill="#fff" font-family="-apple-system,BlinkMacSystemFont,\'PingFang SC\',\'Microsoft YaHei\',sans-serif">红</text>' +
      '</svg>',
    fanqie:
      '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs><linearGradient id="asg-fq" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8a4c"/><stop offset="1" stop-color="#ff4a24"/></linearGradient></defs>' +
      '<rect width="48" height="48" rx="12" fill="url(#asg-fq)"/>' +
      '<path d="M24 11c-1.5-2.8-4.4-4-7-3.2.8 2.7 3.2 4.5 7 4.8Z" fill="#c7f3a5"/>' +
      '<path d="M24 11c1.5-2.8 4.4-4 7-3.2-.8 2.7-3.2 4.5-7 4.8Z" fill="#9be37f"/>' +
      '<text x="24" y="32" text-anchor="middle" font-size="19" font-weight="800" fill="#fff" font-family="-apple-system,BlinkMacSystemFont,\'PingFang SC\',\'Microsoft YaHei\',sans-serif">番</text>' +
      '</svg>',
    meituan:
      '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs><linearGradient id="asg-mt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe14d"/><stop offset="1" stop-color="#ffc400"/></linearGradient></defs>' +
      '<rect width="48" height="48" rx="12" fill="url(#asg-mt)"/>' +
      '<text x="24" y="31" text-anchor="middle" font-size="20" font-weight="800" fill="#3d2b00" font-family="-apple-system,BlinkMacSystemFont,\'PingFang SC\',\'Microsoft YaHei\',sans-serif">美</text>' +
      '</svg>',
    jinjiang:
      '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<rect width="48" height="48" rx="12" fill="#fff2ee"/>' +
      '<rect x="1" y="1" width="46" height="46" rx="11" fill="none" stroke="#ffd9cf" stroke-width="2"/>' +
      '<text x="24" y="32.5" text-anchor="middle" font-size="22" font-weight="900" fill="#ff5b45" font-family="Georgia,\'Songti SC\',\'SimSun\',serif">晋</text>' +
      '</svg>',
    x:
      '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<rect width="48" height="48" rx="12" fill="#0f1013"/>' +
      '<path d="M27.6 21.7 37.4 10h-2.3l-8.5 10.1L19.9 10H11l10.3 15L11 38h2.3l9-10.7L29.2 38H38L27.6 21.7Zm-3.2 3.8-1-1.5-8.3-11.8h3.6l6.7 9.6 1 1.5 8.7 12.4h-3.6l-7.1-10.2Z" fill="#fff"/>' +
      '</svg>',
    'sticker-studio':
      '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs><linearGradient id="asg-ss" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb36b"/><stop offset="1" stop-color="#ff5a36"/></linearGradient></defs>' +
      '<rect width="48" height="48" rx="12" fill="url(#asg-ss)"/>' +
      '<path d="M10 10h28v20l-10 10H10z" fill="#fff" opacity=".95"/>' +
      '<path d="M28 40v-10h10z" fill="#ffd9c9"/>' +
      '<circle cx="18.5" cy="22" r="1.8" fill="#ff5a36"/><circle cx="27.5" cy="22" r="1.8" fill="#ff5a36"/>' +
      '<path d="M18 28c1.6 2.2 3.2 3 4.5 3s2.9-.8 4.5-3" fill="none" stroke="#ff5a36" stroke-width="2" stroke-linecap="round"/>' +
      '</svg>'
  };

  /* ---------------- 应用目录 ---------------- */
  var CATALOG = [
    {
      id: 'xhs', name: '小红书', cat: '社交', tag: '标记我的生活',
      desc: '刷笔记、发日常、看热榜与私信；角色和「我」共用一个平行社区。',
      rating: '4.8', size: '约 236 KB',
      css: ['xhs/xhs-app.css?v=' + V],
      html: ['apps/xhs-app.html?v=' + V],
      js: ['xhs/xhs-bridge.js?v=' + V, 'xhs/xhs-core.js?v=' + V],
      screen: 'xhs-app',
      open: function () { if (typeof window.showScreen === 'function') window.showScreen('xhs-app'); }
    },
    {
      id: 'fanqie', name: '番茄小说', cat: '阅读', tag: '原生小说板块',
      desc: '在手机里直接翻小说：书架、分类、同人梗与 CP 设定，原生界面不是 iframe。',
      rating: '4.7', size: '约 51 KB',
      css: ['fanqie-native.css?v=' + V],
      html: ['apps/fanqie-screen.html?v=' + V],
      js: ['fanqie-native.js?v=' + V],
      screen: 'fanqie-screen',
      open: function () { if (typeof window.showScreen === 'function') window.showScreen('fanqie-screen'); }
    },
    {
      id: 'meituan', name: '美团外卖', cat: '生活', tag: '点一份热的',
      desc: '外卖点单、商家与骑手进度；同时覆盖旧的 openAuctionScreen 入口。',
      rating: '4.6', size: '约 116 KB',
      css: ['meituan/meituan.css?v=' + V],
      js: ['meituan/meituan.js?v=' + V],
      screen: 'mt-screen',
      open: function () {
        if (typeof window.mtOpen === 'function') window.mtOpen();
        else if (typeof window.showScreen === 'function') window.showScreen('mt-screen');
      }
    },
    {
      id: 'jinjiang', name: '晋江文学城', cat: '阅读', tag: '看文 · 书架',
      desc: '内嵌晋江书架与阅读器；装好后才预创建 iframe，平时不占启动。',
      rating: '4.7', size: '约 38 KB',
      css: ['jinjiang-bridge.css?v=' + V],
      js: ['jinjiang-bridge.js?v=' + V],
      open: function () { if (typeof window.openJinjiangBoard === 'function') window.openJinjiangBoard(); }
    },
    {
      id: 'x', name: 'X', cat: '社交', tag: '平行时间线',
      desc: 'X（推特）信息流。5.4MB 大包，只有真正点开时才加载，安装不预下载。',
      rating: '4.5', size: '约 5.4 MB',
      bare: true, // 资源由 lazy-apps.js / pp.js 在打开时按需加载
      open: function () { if (typeof window.openXSocialApp === 'function') window.openXSocialApp(); }
    },
    {
      id: 'sticker-studio', name: '表情包', cat: '工具', tag: '导入 · 分组 · 角色绑定',
      desc: '本地 Blob 存储的表情包管理：导入图片、分组、绑定角色；聊天里发 [表情:名称] 就会自动冒出来。',
      rating: '4.9', size: '约 36 KB',
      bare: true, // 随主页面预加载（聊天表情面板与提示词注入需要常驻）
      screen: 'sticker-studio-screen',
      open: function () {
        if (window.StickerStudio && typeof window.StickerStudio.open === 'function') window.StickerStudio.open('home-screen');
        else if (typeof window.showScreen === 'function') window.showScreen('sticker-studio-screen');
      }
    }
  ];
  function appById(id) {
    var all = allApps();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  /* ---------------- 自定义应用（OVOApp SDK） ---------------- */
  var external = [];
  function extFromDef(def) {
    return {
      id: def.id, name: def.name, cat: '自制', tag: def.desc || '自定义小应用',
      desc: def.desc || '自定义小应用', rating: '自建', size: '本地存储',
      icon: def.icon || '✨', color: def.color || '#7c3aed', custom: true,
      bare: true, // 运行时由 app-sdk.js 现场构建屏幕
      open: function () {
        if (window.OVOApp && typeof window.OVOApp.run === 'function') window.OVOApp.run(def);
      }
    };
  }
  function syncExternal() {
    var defs = (window.OVOApp && typeof window.OVOApp.all === 'function') ? window.OVOApp.all() : [];
    external = defs.map(extFromDef);
  }
  function allApps() {
    syncExternal();
    return CATALOG.concat(external);
  }
  function registerExternal(def) {
    syncExternal();
    renderDesktop(); renderStore();
  }
  function unregisterExternal(id) {
    state.apps = state.apps.filter(function (x) { return x !== id; });
    saveState();
    syncExternal();
    renderDesktop(); renderStore();
  }

  /* ---------------- 安装状态 ---------------- */
  function loadState() {
    try {
      var o = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (o && Array.isArray(o.apps)) {
        var out = [];
        o.apps.forEach(function (id) { if (appById(id) && out.indexOf(id) < 0) out.push(id); });
        return { v: 1, apps: out };
      }
    } catch (e) {}
    return { v: 1, apps: [] };
  }
  function saveState() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {} }
  var state = loadState();
  function isInstalled(id) { return state.apps.indexOf(id) >= 0; }

  /* ---------------- 资源按需加载 ---------------- */
  var loaded = {};      // 本次会话已完整加载
  var pending = {};     // 进行中的加载 Promise
  var installing = {};  // 安装中（按钮 loading）
  var savedGlobalToast = null;

  function assetUrls(app) { return [].concat(app.css || [], app.html || [], app.js || []); }

  function loadCss(href, id) {
    return new Promise(function (resolve) {
      if (document.querySelector('link[data-ovo-src="' + href + '"]')) { resolve(); return; }
      var l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = href;
      l.setAttribute('data-ovo-src', href);
      l.setAttribute('data-ovo-app', id);
      l.onload = function () { resolve(); };
      l.onerror = function () { resolve(); }; // 样式失败不阻塞主流程，界面会退化为朴素排版
      document.head.appendChild(l);
    });
  }

  function loadScript(src, id) {
    return new Promise(function (resolve, reject) {
      var prev = document.querySelector('script[data-ovo-src="' + src + '"]');
      if (prev) {
        if (prev.getAttribute('data-ovo-loaded') === '1') { resolve(); return; }
        prev.addEventListener('load', function () { resolve(); });
        prev.addEventListener('error', function () { reject(new Error('脚本加载失败')); });
        return;
      }
      var s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.setAttribute('data-ovo-src', src);
      s.setAttribute('data-ovo-app', id);
      s.onload = function () { s.setAttribute('data-ovo-loaded', '1'); resolve(); };
      s.onerror = function () {
        if (s.parentNode) s.parentNode.removeChild(s);
        reject(new Error('脚本加载失败'));
      };
      document.head.appendChild(s);
    });
  }

  function loadFragment(url) {
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error('界面片段加载失败 (' + res.status + ')');
      return res.text();
    }).then(function (html) {
      var host = $('phone-screen') || document.body;
      var box = document.createElement('div');
      box.innerHTML = html;
      var nodes = Array.prototype.slice.call(box.childNodes);
      nodes.forEach(function (n) {
        if (n.nodeType !== 1) return;
        if (n.id && $(n.id)) return; // 已注入过，避免重复
        host.appendChild(n);
      });
    });
  }

  function checkCached(app) {
    if (!window.caches || typeof caches.match !== 'function') return Promise.resolve(false);
    var urls = assetUrls(app);
    if (!urls.length) return Promise.resolve(false);
    return Promise.all(urls.map(function (u) {
      return caches.match(u).then(function (r) { return !!r; }).catch(function () { return false; });
    })).then(function (arr) {
      return arr.every(function (x) { return x; });
    });
  }

  function ensureLoaded(app) {
    if (loaded[app.id] || app.bare) { loaded[app.id] = true; return Promise.resolve(); }
    if (pending[app.id]) return pending[app.id];
    if (!savedGlobalToast && typeof window.showToast === 'function' && window.showToast.ex) savedGlobalToast = window.showToast;
    pending[app.id] = (function () {
      var chain = Promise.resolve();
      (app.css || []).forEach(function (u) { chain = chain.then(function () { return loadCss(u, app.id); }); });
      (app.html || []).forEach(function (u) { chain = chain.then(function () { return loadFragment(u); }); });
      (app.js || []).forEach(function (u) { chain = chain.then(function () { return loadScript(u, app.id); }); });
      return chain.then(function () {
        loaded[app.id] = true;
        delete pending[app.id];
        // xhs-bridge 会把 window.showToast 换回只作用于 #xhs-app 里的版本，这里恢复全局 toast
        if (savedGlobalToast && window.showToast !== savedGlobalToast) {
          try { window.showToast = savedGlobalToast; } catch (e) {}
        }
        checkCached(app).then(function (ok) { app._cached = ok; updateCardCache(app.id); });
      }, function (err) {
        delete pending[app.id];
        throw err;
      });
    })();
    return pending[app.id];
  }

  /* ---------------- 加载遮罩（打开已安装但本次会话尚未加载的应用时） ---------------- */
  function showVeil(name) {
    var v = $('as-loading-veil');
    if (!v) {
      var host = $('phone-screen') || document.body;
      v = document.createElement('div');
      v.id = 'as-loading-veil';
      v.innerHTML = '<span class="as-veil-spin"></span><span id="as-loading-text"></span>';
      host.appendChild(v);
    }
    var t = $('as-loading-text');
    if (t) t.textContent = '正在打开「' + name + '」…';
    v.classList.add('show');
  }
  function hideVeil() {
    var v = $('as-loading-veil');
    if (v) v.classList.remove('show');
  }

  /* ---------------- 安装 / 移除 / 打开 ---------------- */
  function install(id) {
    var app = appById(id);
    if (!app || installing[id] || isInstalled(id)) return;
    installing[id] = true;
    renderStore();
    ensureLoaded(app).then(function () {
      installing[id] = false;
      if (!isInstalled(id)) { state.apps.push(id); saveState(); }
      renderDesktop();
      renderStore();
      setTimeout(function () { checkCached(app).then(function (ok) { app._cached = ok; updateCardCache(id); }); }, 80);
      toast('「' + app.name + '」已安装到桌面');
    }).catch(function () {
      installing[id] = false;
      renderStore();
      toast('「' + app.name + '」安装失败，请检查网络后重试');
    });
  }

  function remove(id) {
    var app = appById(id);
    if (!app) return;
    if (!isInstalled(id)) return;
    state.apps = state.apps.filter(function (x) { return x !== id; });
    saveState();
    renderDesktop();
    renderStore();
    toast('已从桌面移除「' + app.name + '」，数据保留');
  }

  function launch(id) {
    var app = appById(id);
    if (!app) return;
    var needLoad = !loaded[app.id] && !app.bare;
    if (needLoad) showVeil(app.name);
    ensureLoaded(app).then(function () {
      hideVeil();
      try { app.open(); } catch (err) { toast('「' + app.name + '」打开失败'); }
    }).catch(function () {
      hideVeil();
      toast('「' + app.name + '」加载失败，请检查网络后重试');
    });
  }

  /* ---------------- 商店界面 ---------------- */
  var curTab = 'all';

  function ensureScreen() {
    if ($('app-store-screen')) return;
    var host = $('phone-screen') || document.body;
    var box = document.createElement('div');
    box.innerHTML =
      '<div id="app-store-screen" class="screen">' +
        '<div class="header">' +
          '<span class="back-btn" id="as-back-btn">‹</span>' +
          '<span>应用商店</span>' +
          '<span style="width:30px;"></span>' +
        '</div>' +
        '<div class="as-scroll" id="as-scroll">' +
          '<div class="as-hero">' +
            '<div class="as-hero-kicker">OVO APP STORE</div>' +
            '<div class="as-hero-title">需要什么，再装什么</div>' +
            '<div class="as-hero-sub">平行互联网不再全部堆在桌面：用到时在这里安装，下载并缓存到本机，装好就能在桌面点开；不用不加载、不占启动。</div>' +
            '<div class="as-hero-stats">' +
              '<span class="as-pill">应用 <b id="as-stat-all">0</b></span>' +
              '<span class="as-pill">已安装 <b id="as-stat-on">0</b></span>' +
              '<span class="as-pill">已缓存 <b id="as-stat-cache">0</b></span>' +
            '</div>' +
          '</div>' +
          '<div class="as-tabs" id="as-tabs">' +
            '<button type="button" class="as-tab active" data-tab="all">全部应用</button>' +
            '<button type="button" class="as-tab" data-tab="installed">已安装</button>' +
            '<button type="button" class="as-tab" data-tab="custom">我的应用</button>' +
            '<button type="button" id="as-new-app-btn">＋ 新建应用</button>' +
          '</div>' +
          '<div class="as-grid" id="as-grid"></div>' +
          '<div class="as-foot">安装 = 按需下载并缓存该应用的样式、界面与脚本 · 移除只清桌面图标，角色数据仍保留在本机。<br>支持用 OVOApp SDK 写自己的小应用，或在聊天里让 TA 一句话现搓一个。</div>' +
        '</div>' +
      '</div>';
    var el = box.firstElementChild;
    host.appendChild(el);
    $('as-back-btn').addEventListener('click', function () {
      if (typeof window.showScreen === 'function') window.showScreen('home-screen');
    });
    $('as-tabs').addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.as-tab') : null;
      if (!b) return;
      curTab = b.getAttribute('data-tab') || 'all';
      Array.prototype.forEach.call(document.querySelectorAll('#as-tabs .as-tab'), function (x) {
        x.classList.toggle('active', x === b);
      });
      renderStore();
    });
    $('as-new-app-btn').addEventListener('click', function () { openEditor(); });
    $('as-grid').addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
      if (!b) return;
      var act = b.getAttribute('data-action');
      var id = b.getAttribute('data-id');
      if (act === 'install') install(id);
      else if (act === 'remove') remove(id);
      else if (act === 'open') launch(id);
      else if (act === 'edit') openEditor(id);
    });
  }

  var EMPTY_SVG =
    '<svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">' +
    '<rect x="12" y="18" width="40" height="32" rx="8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-dasharray="4 5"/>' +
    '<path d="M32 28v12M26 34h12" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>' +
    '</svg>';

  function cardHtml(app) {
    var inst = isInstalled(app.id);
    var busy = !!installing[app.id];
    var cache = '<span class="as-cache" data-cache-for="' + app.id + '"' + (inst && app._cached === true ? '' : ' style="display:none"') + '>已缓存 · 离线可开</span>';
    var actions;
    if (inst) {
      actions =
        '<button type="button" class="as-btn as-primary" data-action="open" data-id="' + app.id + '">打开</button>' +
        (app.custom ? '<button type="button" class="as-btn as-ghost" data-action="edit" data-id="' + app.id + '">编辑</button>' : '') +
        '<button type="button" class="as-btn as-ghost" data-action="remove" data-id="' + app.id + '">移除</button>';
    } else if (busy) {
      actions = '<button type="button" class="as-btn as-install" disabled><span class="as-spin"></span>正在下载并缓存…</button>';
    } else {
      actions = '<button type="button" class="as-btn as-install" data-action="install" data-id="' + app.id + '">安装到桌面</button>' +
        (app.custom ? '<button type="button" class="as-btn as-ghost" data-action="edit" data-id="' + app.id + '">编辑</button>' : '');
    }
    var iconHtml = app.custom
      ? '<span style="font-size:26px;line-height:1;">' + esc(app.icon || '✨') + '</span>'
      : (ICONS[app.id] || '');
    return '<div class="as-card' + (inst ? ' is-installed' : '') + (app.custom ? ' is-custom' : '') + '" data-app="' + app.id + '">' +
      '<div class="as-card-top">' +
        '<div class="as-icon"' + (app.custom ? ' style="background:' + esc(app.color || '#7c3aed') + '"' : '') + '>' + iconHtml + '</div>' +
        '<div class="as-info">' +
          '<div class="as-name">' + esc(app.name) + '<span class="as-cat">' + esc(app.cat) + '</span></div>' +
          '<div class="as-tag">' + esc(app.tag) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="as-desc">' + esc(app.desc) + '</div>' +
      '<div class="as-meta"><span>★ ' + esc(app.rating) + '</span><span>' + esc(app.size) + '</span>' + cache + '</div>' +
      '<div class="as-actions">' + actions + '</div>' +
    '</div>';
  }

  function updateCardCache(id) {
    var app = appById(id);
    if (!app) return;
    var el = document.querySelector('#as-grid [data-cache-for="' + id + '"]');
    if (el) el.style.display = (isInstalled(id) && app._cached === true) ? '' : 'none';
    var cached = allApps().filter(function (a) { return isInstalled(a.id) && a._cached === true; }).length;
    if ($('as-stat-cache')) $('as-stat-cache').textContent = String(cached);
  }

  function refreshCacheBadges() {
    if (!window.caches || typeof caches.match !== 'function') return;
    allApps().forEach(function (app) {
      if (!isInstalled(app.id)) return;
      checkCached(app).then(function (ok) { app._cached = ok; updateCardCache(app.id); });
    });
  }

  function renderStore() {
    var grid = $('as-grid');
    if (!grid) return;
    var list = allApps().filter(function (a) {
      if (curTab === 'custom') return !!a.custom;
      if (curTab === 'installed') return isInstalled(a.id);
      return true;
    });
    if (!list.length) {
      grid.innerHTML =
        '<div class="as-empty">' + EMPTY_SVG +
          '<div class="as-empty-title">' + (curTab === 'custom' ? '还没有自制应用' : '还没有安装应用') + '</div>' +
          '<div class="as-empty-sub">' + (curTab === 'custom' ? '点右上角「＋ 新建应用」用 SDK 写一个小应用，或在聊天里让 TA 现搓' : '去「全部应用」挑几个装到桌面，桌面上点开即用') + '</div>' +
        '</div>';
    } else {
      grid.innerHTML = list.map(cardHtml).join('');
    }
    var all = allApps();
    var cached = all.filter(function (a) { return isInstalled(a.id) && a._cached === true; }).length;
    if ($('as-stat-all')) $('as-stat-all').textContent = String(all.length);
    if ($('as-stat-on')) $('as-stat-on').textContent = String(state.apps.length);
    if ($('as-stat-cache')) $('as-stat-cache').textContent = String(cached);
    refreshCacheBadges();
    updateBadge();
  }

  function openStore() {
    ensureScreen();
    try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) {}
    renderStore();
    updateBadge();
    if (typeof window.showScreen === 'function') window.showScreen('app-store-screen');
  }

  /* ---------------- 桌面图标（主屏第二页 · 原功能板块所在位置） ---------------- */
  var DESK_CLASS = 'ovo-installed-app';

  function desktopHost() {
    return document.querySelector('#page-2-app-container .left-app-grid') || $('desktop-app-container');
  }

  function renderDesktop() {
    var host = desktopHost();
    if (!host) return;
    Array.prototype.forEach.call(document.querySelectorAll('.' + DESK_CLASS), function (el) {
      if (el.parentNode) el.parentNode.removeChild(el);
    });
    state.apps.forEach(function (id) {
      var app = appById(id);
      if (!app) return;
      var d = document.createElement('div');
      d.className = 'desktop-app-icon ' + DESK_CLASS;
      d.setAttribute('data-ovo-app', id);
      var deskIcon = app.custom
        ? '<span style="font-size:26px;line-height:1;display:flex;align-items:center;justify-content:center;width:100%;height:100%;">' + esc(app.icon || '✨') + '</span>'
        : (ICONS[id] || '');
      d.innerHTML =
        '<div class="icon-bg-desktop as-desk-icon"' + (app.custom ? ' style="background:' + esc(app.color || '#7c3aed') + '"' : '') + '>' + deskIcon + '</div>' +
        '<span class="label">' + esc(app.name) + '</span>';
      d.addEventListener('click', function () { launch(id); });
      host.appendChild(d);
    });
  }

  /* ---------------- 商店入口角标（可安装数量，进过一次商店后消失） ---------------- */
  function updateBadge() {
    var dock = $('dock-app-store');
    if (!dock) return;
    var b = dock.querySelector('.as-dock-badge');
    var seen = false;
    try { seen = localStorage.getItem(SEEN_KEY) === '1'; } catch (e) {}
    var left = allApps().filter(function (a) { return !isInstalled(a.id); }).length;
    if (!seen && left > 0) {
      if (!b) { b = document.createElement('span'); b.className = 'as-dock-badge'; dock.appendChild(b); }
      b.textContent = String(left);
    } else if (b && b.parentNode) {
      b.parentNode.removeChild(b);
    }
  }

  /* ---------------- 自定义应用编辑器（OVOApp SDK） ---------------- */
  var SDK_EXAMPLE = [
    '<div style="padding:8px 0">',
    '  <div style="font-size:22px;font-weight:800;" id="og-count">0</div>',
    '  <div style="font-size:12px;color:#8b8f98;margin-bottom:14px;">今天已经记下啦</div>',
    '  <button id="og-add" style="border:none;border-radius:12px;padding:11px 16px;background:#7c3aed;color:#fff;font-weight:700;">＋ 记一次</button>',
    '</div>'
  ].join('\n');
  var SDK_JS_EXAMPLE = [
    'var n = api.data.get("count", 0);',
    'api.text("og-count", String(n));',
    'api.on("og-add", "click", function () {',
    '  n += 1; api.data.set("count", n);',
    '  api.text("og-count", String(n));',
    '  api.toast("已记下第 " + n + " 次～");',
    '});'
  ].join('\n');

  function ensureEditor() {
    if ($('as-editor-mask')) return;
    var box = document.createElement('div');
    box.id = 'as-editor-mask';
    box.className = 'as-editor-mask';
    box.innerHTML =
      '<div class="as-editor">' +
        '<h3 id="as-editor-title">新建自定义应用 <span>OVOApp SDK v1.0</span></h3>' +
        '<div class="as-editor-scroll">' +
          '<div class="as-editor-row">' +
            '<div class="as-editor-field" style="flex:2"><label>应用名称</label><input id="ae-name" maxlength="12" placeholder="例如：今日打卡"></div>' +
            '<div class="as-editor-field" style="flex:1"><label>图标 emoji</label><input id="ae-icon" maxlength="4" value="✨"></div>' +
            '<div class="as-editor-field" style="flex:1"><label>主题色</label><input id="ae-color" value="#7c3aed"></div>' +
          '</div>' +
          '<div class="as-editor-field"><label>一句话简介</label><input id="ae-desc" maxlength="60" placeholder="这个小应用能做什么"></div>' +
          '<div class="as-editor-field"><label>HTML（界面片段）</label><textarea id="ae-html" rows="4"></textarea></div>' +
          '<div class="as-editor-field"><label>CSS（自动限定在本应用内）</label><textarea id="ae-css" rows="3"></textarea></div>' +
          '<div class="as-editor-field"><label>JS（已注入 OVOApp / api / root）</label><textarea id="ae-js" rows="5"></textarea></div>' +
          '<div style="font-size:10.5px;color:#8b8f98;line-height:1.6;">SDK：<b>api.html / api.on / api.text / api.val / api.data.get|set / api.ai / api.chat.send / api.toast / api.router.back</b></div>' +
        '</div>' +
        '<div class="as-editor-btns"><button class="danger" id="ae-del" style="display:none">删除</button>' +
          '<button class="cancel" id="ae-cancel">取消</button><button class="save" id="ae-save">保存并安装</button></div>' +
      '</div>';
    ($('phone-screen') || document.body).appendChild(box);
    $('ae-cancel').onclick = function () { box.classList.remove('show'); };
    box.addEventListener('click', function (e) { if (e.target === box) box.classList.remove('show'); });
    $('ae-save').onclick = function () {
      var name = ($('ae-name').value || '').trim();
      if (!name) return toast('请填写应用名称');
      if (!window.OVOApp) return toast('SDK 尚未加载');
      var def = window.OVOApp.register({
        id: $('ae-del').getAttribute('data-id') || undefined,
        name: name, icon: ($('ae-icon').value || '✨').trim(),
        color: ($('ae-color').value || '#7c3aed').trim(),
        desc: ($('ae-desc').value || '').trim(),
        html: $('ae-html').value, css: $('ae-css').value, js: $('ae-js').value
      });
      if (!def) return;
      if (!isInstalled(def.id)) install(def.id);
      else { renderDesktop(); renderStore(); }
      box.classList.remove('show');
      toast('「' + def.name + '」已保存并安装到桌面');
    };
    $('ae-del').onclick = function () {
      var id = $('ae-del').getAttribute('data-id');
      if (!id || !window.confirm('删除这个自制应用？')) return;
      if (window.OVOApp) window.OVOApp.unregister(id);
      box.classList.remove('show');
      toast('已删除自制应用');
    };
  }

  function openEditor(id) {
    ensureEditor();
    var def = id && window.OVOApp ? window.OVOApp.get(id) : null;
    $('as-editor-title').firstChild.textContent = def ? '编辑自定义应用 ' : '新建自定义应用 ';
    $('ae-name').value = def ? def.name : '';
    $('ae-icon').value = def ? def.icon : '✨';
    $('ae-color').value = def ? def.color : '#7c3aed';
    $('ae-desc').value = def ? def.desc : '';
    $('ae-html').value = def ? def.html : SDK_EXAMPLE;
    $('ae-css').value = def ? def.css : '#og-count{color:#7c3aed}';
    $('ae-js').value = def ? def.js : SDK_JS_EXAMPLE;
    var del = $('ae-del');
    del.style.display = def ? '' : 'none';
    del.setAttribute('data-id', def ? def.id : '');
    $('as-editor-mask').classList.add('show');
  }

  /* ---------------- 启动 ---------------- */
  function boot() {
    if (typeof window.showToast === 'function' && window.showToast.ex) savedGlobalToast = window.showToast;
    syncExternal();
    ensureScreen();
    renderDesktop();
    renderStore();
  }

  window.appStoreOpen = openStore;
  window.appStoreInstall = install;
  window.appStoreRemove = remove;
  window.appStoreLaunch = launch;
  window.appStoreRefresh = function () { renderDesktop(); renderStore(); };
  window.AppStore = {
    VERSION: VERSION,
    STORE_KEY: STORE_KEY,
    catalog: CATALOG,
    installed: function () { return state.apps.slice(); },
    isInstalled: isInstalled,
    install: install,
    remove: remove,
    launch: launch,
    open: openStore,
    checkCached: checkCached,
    registerExternal: registerExternal,
    unregisterExternal: unregisterExternal,
    allApps: allApps
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
