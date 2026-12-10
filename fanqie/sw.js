/* ovoii Service Worker：仅满足 PWA 可安装要求，不做资源缓存。
   应用更新由 index.html 内的 version.json 探测 + cache-bust 刷新负责。 */
self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;
  // 所有请求直接走网络，避免旧缓存导致版本探测失效
  event.respondWith(fetch(request, { cache: 'no-store' }));
});
