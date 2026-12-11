/* 番茄（同人论坛）Service Worker
 * ------------------------------------------------------------
 * 目标：
 *   ① 满足 PWA 可安装要求；
 *   ② 让 3.2MB 的样式 / 脚本 / 字体在第二次打开时直接从缓存出，
 *      不再每次打开都重新下载 —— 这是「打开番茄频繁闪屏」的根因：
 *      旧版 SW 对每个请求都强制 cache:'no-store'，把上层 sw.js
 *      对 fanqie/ 的运行时缓存也一并废掉了，于是每次打开都要重新
 *      拉全部资源，浏览器只能一块一块地绘制，看起来就是连续闪屏。
 *
 * 策略：
 *   - 导航请求（HTML）与 version.json：网络优先，失败回退缓存
 *     → 保证 index.html 里的版本探测能立刻看到新版本；
 *   - 其它同源 GET（css/js/字体/图片）：缓存优先，命中即用，
 *     未命中再取网络并写入缓存；
 *   - 缓存名带版本号，activate 时清理旧版本缓存；
 *   - 跨域（Google Fonts 等）直接放行，不拦截。
 * ------------------------------------------------------------
 * 升级番茄内部文件时，把 CACHE_VERSION 的日期改一下即可（旧缓存自动清）。
 */
const CACHE_VERSION = 'fq-20261210c';
const CACHE_NAME = 'fanqie-' + CACHE_VERSION;

const CORE = [
  './index.html',
  './manifest.webmanifest',
  './css/01-core.css',
  './css/11-white-base.css',
  './css/12-fanqie-realhome.css',
  './css/13-clarity-fix.css',
  './css/14-embed-desktop.css'
];

self.addEventListener('install', function (event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(CORE.map(function (url) {
        return cache.add(url).catch(function () { return null; });
      }));
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key !== CACHE_NAME ? caches.delete(key) : null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function isVersionProbe(url) {
  return /(^|\/)version\.json(\?|$)/.test(url) || url.indexOf('_ovoii_cb=') !== -1;
}

function isNavigation(request) {
  return request.mode === 'navigate' ||
    (request.headers.get('accept') || '').indexOf('text/html') !== -1;
}

self.addEventListener('fetch', function (event) {
  const request = event.request;
  if (request.method !== 'GET') return;

  let sameOrigin = false;
  try { sameOrigin = new URL(request.url).origin === self.location.origin; } catch (e) { sameOrigin = false; }
  if (!sameOrigin) return; // 跨域交给浏览器默认策略

  // 版本探测 / HTML 导航：网络优先，保证更新可见
  if (isVersionProbe(request.url) || isNavigation(request)) {
    event.respondWith(
      fetch(request).then(function (response) {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); }).catch(function () {});
        }
        return response;
      }).catch(function () {
        return caches.match(request).then(function (hit) {
          return hit || caches.match('./index.html') || Response.error();
        });
      })
    );
    return;
  }

  // 其余同源资源：缓存优先
  event.respondWith(
    caches.match(request).then(function (hit) {
      if (hit) return hit;
      return fetch(request).then(function (response) {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); }).catch(function () {});
        }
        return response;
      });
    }).catch(function () { return fetch(request); })
  );
});
