// Service Worker (sw.js) —— 网络优先 + 离线回退
// 依赖已全部本地化到 vendor/，这里只缓存同源资源，不再依赖外部 CDN。

// 缓存版本号（每次发布核心文件有更新时 +1，会触发旧缓存清理）
const CACHE_VERSION = 'v2.8.7';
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
  './lazy-apps.js',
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

  // 核心文件：网络优先，但带「超时即用缓存」兜底
  if (isNetworkFirst(req.url)) {
    // index.html 没有版本 query，GitHub Pages 又允许 HTTP 缓存；如果只写 fetch(req)，
    // 浏览器可能拿 10 分钟前的旧 HTML，看起来就是“之前的页面又出现了”。
    // 文档请求强制绕过 HTTP 缓存。
    //
    // v2.8.6：光有网络优先不够——慢网下 307KB 的 index.html 要等好几秒，页面白屏/停在
    // 开屏，体验就是“打开后很久点不动”。这里改成：已有缓存时，网络 1.2 秒内回来就用
    // 最新的（发版当天照样立刻生效），超过 1.2 秒就先用缓存把界面拉起来，网络结果在
    // 后台落盘、下次打开即最新。
    const isDoc = req.mode === 'navigate' || req.destination === 'document';
    // 导航请求的 URL 可能是 `.../ovo330/`，而预缓存里的 key 是 `.../ovo330/index.html`，
    // 两者不相等，这里统一成同一个 key，否则永远命不中。
    const keyUrl = isDoc ? indexCacheKey() : null;
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cacheKey = keyUrl || req.url;
      const cached = await cache.match(cacheKey);
      const netP = fetch(req, isDoc ? { cache: 'no-store' } : undefined)
        .then(res => {
          if (res && res.ok) {
            cache.put(cacheKey, res.clone()).catch(() => {});
          }
          return res;
        })
        .catch(() => null);

      if (!cached) {
        const res = await netP;
        if (res) return res;
        const loose = await cache.match(cacheKey, { ignoreSearch: true });
        return loose || Response.error();
      }

      const NET_TIMEOUT = 1200;
      const timeout = new Promise(r => setTimeout(() => r(null), NET_TIMEOUT));
      const winner = await Promise.race([netP, timeout]);
      if (winner) return winner;      // 网络够快：直接用最新 HTML
      event.waitUntil(netP);          // 超时：先给缓存，网络结果后台落盘
      return cached;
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
