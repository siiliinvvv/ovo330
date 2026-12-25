// Service Worker (sw.js) —— 网络优先 + 离线回退
// 依赖已全部本地化到 vendor/，这里只缓存同源资源，不再依赖外部 CDN。

// 缓存版本号（每次发布核心文件有更新时 +1，会触发旧缓存清理）
const CACHE_VERSION = 'v2.9.74';
const CACHE_NAME = `ephone-cache-${CACHE_VERSION}`;

// 安装时预缓存：只放体积小、首屏必需的文件
const PRECACHE = [
  './index.html',
  './style.css',
  './white-base.css',
  './clarity-fix.css',
  './desktop.css',
  './desktop.css?v=20261214f',
  './polish.css',
  './splash.css',
  './splash.js',
  './auto-refresh.js',
  // v2.9.34 长久机制：兼容节点托管 + 交互自愈守卫
  './legacy-compat.js?v=20261216a',
  './interaction-guard.js?v=20261222c',
  './lazy-apps.js',
  './img-fallback.js?v=20261222c',
  './empty-state.js',
  './avatar-initial.js',
  // v2.9.1 新增：带 ?v= 的 URL 走缓存优先，这里预缓存版本号 URL 保证离线可用
  './ui-feedback.js?v=20261212v292',
  './avatar-upload-fix.js?v=20261212v293',
  './life-map.js?v=20261212v299',
  './life-map-view.js?v=20261216a',
  './chat-status-sense.js?v=20261224c',
  './chat-live-sync.js?v=20261224a',
  './life-schedule.js?v=20261225d',
  './life-schedule.css?v=20261225d',
  './worldmap-data.js?v=20261212v294',
  './theme-switcher.js?v=20261222c',
  './cloud-backup.js?v=20261225a',
  './view-stack.css?v=20261224a',
  './view-stack.js?v=20261224a',
  './offline-info-layer.js?v=20261224a',
  './char-privacy-apps.css?v=20261224a',
  './char-privacy-apps.js?v=20261224a',
  './app-store.css?v=20261224a',
  './app-store.js?v=20261225c',
  './sticker-studio.css?v=20261225d',
  './sticker-studio.js?v=20261225c',
  './app-sdk.css?v=20261225c',
  './app-sdk.js?v=20261225c',
  './notify-bar.css?v=20261224a',
  './notify-bar.js?v=20261224a',
  './daon-mobile.css?v=20261222c',
  './daon-desktop.css?v=20261222c',
  './gr-cleanup.js',
  './chat-group.js?v=20261215v2928',
  './qqmail-bridge.css?v=20261216a',
  './qqmail-bridge.js?v=20261216a',
  './qqchannel-bridge.css?v=20261215k',
  './qqchannel-bridge.js?v=20261215k',
  './qq-profile.css?v=20261214b',
  './qq-profile.js?v=20261215i',
  './qq-social.css?v=20261214c',
  './qq-social.js?v=20261216a',
  './notice-interaction-fix.js?v=20261215f',
  './npc-relations.js?v=20261215e',
  './no-limit.js?v=20261222d',
  './no-limit-ui.js?v=20261222d',
  './role-time-sense.js?v=20261224e',
  './app-usage-sense.js?v=20261216a',
  './npc-extract.js?v=20261216a',
  './desk-chat-layout.js?v=20261216a',
  './ephone-cache.js?v=20261216c',
  './ephone-tools.js?v=20261216c',
  './ephone-memory.js?v=20261222d',
  './ephone-rag.js?v=20261222d',
  './ephone-graph.js?v=20261216c',
  './ephone-taskq.js?v=20261216c',
  './ephone-gateway.js?v=20261225a',
  './st-facts.css?v=20261224b',
  './st-facts.js?v=20261224h',
  './st-facts-ui.js?v=20261224d',
  './st-facts-viz.css?v=20261225d',
  './st-facts-viz.js?v=20261225d',
  './st-facts-voice.css?v=20261224a',
  './st-facts-voice.js?v=20261224c',
  './header-scroll-fix.css?v=20261224a',
  './api-doctor.js?v=20261225a',
  './api-model-fetch.js?v=20261225a',
  './chat-quick-menu.css?v=20261224a',
  './chat-quick-menu.js?v=20261224e',
  './token-meter.css?v=20261225d',
  './token-meter.js?v=20261225d',
  './memory-table.css?v=20261225a',
  './memory-table.js?v=20261225a',
  './linked-memory-bridge.js?v=20261224b',
  './group-chat-404-fix.js?v=20261225a',
  './vendor/remixicon/remixicon.css',
  './vendor/remixicon/remixicon.woff2',
  './vendor/dexie.min.js',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png'
];

// 哪些请求必须走网络才能保证「拿到最新代码」：
//   - index.html / manifest.json 没有 ?v=，必须每次取网络；
//   - 任何没有 ?v= 的 html / js / css / json（代码类资源），也走网络优先，避免漏更新。
// 其余同源资源（带 ?v= 的，以及图片 / 字体这类不变的内容）走缓存优先：
//   ?v= 变了 URL 就变了，天然不会取到旧内容；而每次打开都重新下载 11MB 正是
//   移动端「打开后长时间点不动」的主因之一。
const NETWORK_FIRST = new Set([
  'index.html', 'manifest.json'
]);

const CODE_EXT = /\.(?:js|mjs|css|html|json)$/i;

function hasVersionQuery(requestUrl) {
  try {
    return /[?&]v=/.test(new URL(requestUrl).search);
  } catch (e) {
    return false;
  }
}

// 预缓存用 './index.html' 存，导航请求却是 `.../ovo330/`。
// 统一成 `.../ovo330/index.html` 才能互相命中缓存。
function indexCacheKey() {
  try {
    return new URL('index.html', self.registration.scope).href;
  } catch (e) {
    return null;
  }
}

function isNetworkFirst(requestUrl) {
  try {
    const u = new URL(requestUrl);
    if (u.origin !== self.location.origin) return false;
    let name = u.pathname.split('/').pop();
    if (!name) name = 'index.html';
    if (NETWORK_FIRST.has(decodeURIComponent(name))) return true;
    if (hasVersionQuery(requestUrl)) return false;
    // 没版本号的图片 / 字体（含 CSS 里的 url(...)）：缓存优先即可，不必每次回源
    return CODE_EXT.test(u.pathname) || u.pathname.endsWith('/');
  } catch (e) {
    return false;
  }
}


// 1. 安装：预缓存首屏资源
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.all(
        PRECACHE.map(u => cache.add(u).catch(e => {
          console.warn('[sw] 预缓存跳过:', u, e && e.message);
          return null;
        }))
      )
    )
  );
});

// 2. 激活：清理「自己这个前缀」的旧版本缓存并接管页面
//    同时清理已下线子模块遗留的旧缓存（仅删自己的前缀，不动其他应用）。
const CACHE_PREFIX = 'ephone-cache-';

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(names.map(name => (
        (name.indexOf(CACHE_PREFIX) === 0 && name !== CACHE_NAME) || name.indexOf('fanqie-') === 0
          ? caches.delete(name) : null
      ))))
      .then(() => self.clients.claim())
  );
});

// 3. 拦截请求
self.addEventListener('fetch', event => {
  const req = event.request;

  // 心跳 Ping（虚拟地址）直接返回，不走网络
  if (req.url.includes('/_keep_alive_ping_')) {
    event.respondWith(new Response('pong'));
    return;
  }
  if (req.method !== 'GET') return;

  // 跨域请求：直接放行，交给浏览器默认策略
  let sameOrigin = false;
  try { sameOrigin = new URL(req.url).origin === self.location.origin; } catch (e) { sameOrigin = false; }
  if (!sameOrigin) return;

  // 核心文件：网络优先，网络失联时回退缓存
  // v2.9.0：v2.8.7 给 index.html 加过「0.5 秒没回来就先用缓存」，结果手机网络上
  // 307KB 的 HTML 基本永远超过 0.5 秒 —— 于是**每次打开都在画上一版**，用户看到
  // 的就是「先出现旧版界面，隔一阵才变成最新版」。现在不再抢跑缓存：HTML 拿到
  // 网络结果才渲染（开屏遮罩覆盖这段等待），只有网络真的失败才用缓存兜底。
  if (isNetworkFirst(req.url)) {
    const isDoc = req.mode === 'navigate' || req.destination === 'document';
    // 导航请求的 URL 可能是 `.../ovo330/`，而预缓存里的 key 是 `.../ovo330/index.html`，
    // 两者不相等，这里统一成同一个 key，否则永远命不中。
    const keyUrl = isDoc ? indexCacheKey() : null;
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cacheKey = keyUrl || req.url;
      try {
        // 文档绕开 HTTP 缓存，确保拿到的是最新那份 HTML
        const res = await fetch(req, isDoc ? { cache: 'no-store' } : undefined);
        if (res && res.ok) {
          cache.put(cacheKey, res.clone()).catch(() => {});
        }
        return res;
      } catch (e) {
        const cached = await cache.match(cacheKey);
        if (cached) return cached;
        const loose = await cache.match(cacheKey, { ignoreSearch: true });
        return loose || Response.error();
      }
    })());
    return;
  }

  // 其余同源资源：缓存优先。
  //  · 带 ?v= 的（代码 / 样式）：发版时 index.html 换了版本号 → URL 变 → 必然 miss
  //    → 重新下载，所以不会拿到旧内容；而日常重复打开完全不产生网络请求。
  //  · 不带版本号的（图片 / 字体）：命中即用，未命中再回源并缓存。
  // 注意：带版本号时绝不能用 ignoreSearch 兜底去捞旧版本的缓存，否则发版后会
  //       拿上一版 CSS/JS 顶上，表现就是“新版本里混进了旧样子”。
  const versioned = hasVersionQuery(req.url);
  function store(res) {
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
    }
    return res;
  }
  event.respondWith(
    caches.match(req).then(hit => {
      if (hit) return hit;
      if (versioned) return fetch(req).then(store);
      return caches.match(req, { ignoreSearch: true })
        .then(loose => loose || fetch(req).then(store));
    })
  );
});

// 4. 消息：跳过等待 / 清缓存
self.addEventListener('message', event => {
  const data = event.data;
  if (data && data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (data && data.type === 'CLEAR_CACHE') {
    event.waitUntil(caches.keys().then(keys => Promise.all(
      keys.filter(k => k.indexOf(CACHE_PREFIX) === 0 || k.indexOf('fanqie-') === 0).map(k => caches.delete(k))
    )));
  }
});

// 5. 通知点击：聚焦或打开应用
self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (let i = 0; i < list.length; i++) {
        const client = list[i];
        if (client.url.includes('index.html') && 'focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow('./index.html');
    })
  );
});
