// Service Worker (sw.js) —— 网络优先 + 离线回退
// 依赖已全部本地化到 vendor/，这里只缓存同源资源，不再依赖外部 CDN。

// 缓存版本号（每次发布核心文件有更新时 +1，会触发旧缓存清理）
const CACHE_VERSION = 'v2.8.4';
const CACHE_NAME = `ephone-cache-${CACHE_VERSION}`;

// 安装时预缓存：只放体积小、首屏必需的文件
const PRECACHE = [
  './index.html',
  './style.css',
  './white-base.css',
  './clarity-fix.css',
  './desktop.css',
  './polish.css',
  './splash.css',
  './splash.js',
  './auto-refresh.js',
  './img-fallback.js',
  './empty-state.js',
  './gr-cleanup.js',
  './chat-group.js',
  './fanqie-bridge.css',
  './fanqie-bridge.js',
  './xhs/xhs-app.css',
  './xhs/xhs-bridge.js',
  './xhs/xhs-core.js',
  './xhs/xhs-icon.svg',
  './vendor/remixicon/remixicon.css',
  './vendor/remixicon/remixicon.woff2',
  './vendor/dexie.min.js',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png'
];

// 需要「网络优先」的同源文件：先取网络最新版本，失败才回退缓存。
// 这样更新后能立刻拿到新的 index.html / 样式 / 脚本，而不是旧缓存。
const NETWORK_FIRST = new Set([
  'index.html', 'style.css', 'script.js', 'white-base.css', 'clarity-fix.css',
  'desktop.css', 'polish.css', 'splash.css', 'splash.js', 'auto-refresh.js', 'img-fallback.js',
  'empty-state.js', 'gr-cleanup.js', 'chat-group.js',
  'fanqie-bridge.css', 'fanqie-bridge.js', 'manifest.json',
  'xhs-app.css', 'xhs-bridge.js', 'xhs-core.js', 'xhs-icon.svg'
]);

// 大体积依赖（pp.js / echarts / tone 等）：缓存优先，命中即用，未命中再走网络
const RUNTIME_CACHE_PREFIXES = ['vendor/', 'assets/', 'fanqie/'];

function isNetworkFirst(requestUrl) {
  try {
    const u = new URL(requestUrl);
    if (u.origin !== self.location.origin) return false;
    let name = u.pathname.split('/').pop();
    if (!name) name = 'index.html';
    return NETWORK_FIRST.has(decodeURIComponent(name));
  } catch (e) {
    return false;
  }
}

function isRuntimeCacheable(requestUrl) {
  try {
    const u = new URL(requestUrl);
    if (u.origin !== self.location.origin) return false;
    const path = u.pathname.replace(/^\//, '');
    return RUNTIME_CACHE_PREFIXES.some(p => path.startsWith(p));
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

// 2. 激活：清理旧版本缓存并接管页面
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(names.map(name => (name !== CACHE_NAME ? caches.delete(name) : null))))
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

  // 核心文件：网络优先
  if (isNetworkFirst(req.url)) {
    // index.html 没有版本 query，GitHub Pages 又允许 HTTP 缓存；如果只写 fetch(req)，
    // 浏览器可能拿 10 分钟前的旧 HTML，看起来就是“之前的页面又出现了”。
    // 文档请求强制绕过 HTTP 缓存；脚本/样式仍靠 ?v= 版本号换 URL。
    const isDoc = req.mode === 'navigate' || req.destination === 'document';
    event.respondWith(
      fetch(req, isDoc ? { cache: 'no-store' } : undefined).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(req)
        .then(hit => hit || caches.match(req, { ignoreSearch: true }))
        .then(hit => hit || Response.error()))
    );
    return;
  }

  // 依赖与静态资源：缓存优先
  if (isRuntimeCacheable(req.url)) {
    event.respondWith(
      caches.match(req)
        .then(hit => hit || caches.match(req, { ignoreSearch: true }))
        .then(hit => {
          if (hit) return hit;
          return fetch(req).then(res => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
            }
            return res;
          });
        })
    );
  }
});

// 4. 消息：跳过等待 / 清缓存
self.addEventListener('message', event => {
  const data = event.data;
  if (data && data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (data && data.type === 'CLEAR_CACHE') {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k)))));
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
