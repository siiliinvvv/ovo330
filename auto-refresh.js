/* EPhone 自动刷新模块
 * 目标：既避免浏览器 / Service Worker 缓存导致更新后仍显示旧文件，
 *       又不在用户操作到一半时把页面刷掉。
 *
 * 机制：
 *  1) 每次加载检查 SW 更新（registration.update）；
 *  2) 新 SW 就绪 -> skipWaiting -> controllerchange；
 *  3) 只有在「用户还没开始操作、且刚打开不久」时才自动 reload；
 *     否则在底部浮出一个「有新版本 · 点击刷新」的小药丸，由用户决定；
 *  4) 暴露 window.forceRefreshEPhone()：清缓存 + 注销旧 SW + 重载。
 */
(function () {
  'use strict';

  var RELOAD_STAMP_KEY = 'ephone_last_auto_reload';
  var LOAD_AT = Date.now();
  var AUTO_RELOAD_WINDOW = 60 * 1000; // 打开后 60 秒内且未交互才自动刷新
  var interacted = false;

  ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(function (ev) {
    window.addEventListener(ev, function () { interacted = true; }, { once: true, passive: true });
  });

  function canReload() {
    try {
      var last = parseInt(sessionStorage.getItem(RELOAD_STAMP_KEY) || '0', 10);
      // 5 秒内只允许一次自动刷新，防止循环刷新
      if (Date.now() - last < 5000) return false;
      sessionStorage.setItem(RELOAD_STAMP_KEY, String(Date.now()));
      return true;
    } catch (e) { return true; }
  }

  window.forceRefreshEPhone = function () {
    var jobs = [];
    if ('serviceWorker' in navigator) {
      jobs.push(navigator.serviceWorker.getRegistrations().then(function (regs) {
        return Promise.all(regs.map(function (r) { return r.unregister(); }));
      }).catch(function () {}));
    }
    if (window.caches && caches.keys) {
      jobs.push(caches.keys().then(function (keys) {
        return Promise.all(keys.map(function (k) { return caches.delete(k); }));
      }).catch(function () {}));
    }
    Promise.all(jobs).then(function () {
      location.reload();
    });
  };

  /* 用户已经在用时，不打断，只提示 */
  function showUpdatePill() {
    if (document.getElementById('ephone-update-pill')) return;
    var pill = document.createElement('div');
    pill.id = 'ephone-update-pill';
    pill.textContent = '有新版本 · 点击刷新';
    pill.style.cssText = [
      'position:absolute', 'left:50%', 'bottom:74px', 'transform:translateX(-50%)',
      'padding:9px 16px', 'border-radius:999px', 'background:rgba(20,20,20,.86)',
      'color:#fff', 'font-size:13px', 'line-height:1', 'z-index:99998',
      'box-shadow:0 6px 18px rgba(0,0,0,.22)', 'cursor:pointer',
      'font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif'
    ].join(';');
    pill.addEventListener('click', function () { location.reload(); });
    var host = document.getElementById('phone-screen') || document.body;
    host.appendChild(pill);
  }

  if (!('serviceWorker' in navigator)) return;

  navigator.serviceWorker.addEventListener('controllerchange', function () {
    var early = (Date.now() - LOAD_AT) < AUTO_RELOAD_WINDOW;
    if (!interacted && early && canReload()) {
      location.reload();
    } else {
      showUpdatePill();
    }
  });

  navigator.serviceWorker.register('./sw.js').then(function (reg) {
    // 立即检查一次更新
    if (reg.update) reg.update().catch(function () {});

    reg.addEventListener('updatefound', function () {
      var installing = reg.installing;
      if (!installing) return;
      installing.addEventListener('statechange', function () {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          // 新 SW 已就绪，请求它跳过等待并接管
          installing.postMessage({ type: 'SKIP_WAITING' });
        }
      });
    });

    // 定时检查更新（每 60 秒）
    setInterval(function () {
      if (reg.update) reg.update().catch(function () {});
    }, 60000);
  }).catch(function (err) {
    console.warn('[auto-refresh] SW 注册/检查失败:', err);
  });

  // 页面重新可见时检查更新
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') {
      navigator.serviceWorker.getRegistration().then(function (reg) {
        if (reg && reg.update) reg.update().catch(function () {});
      }).catch(function () {});
    }
  });
})();
