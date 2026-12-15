/* EPhone 自动刷新模块
 * 目标：让新文件在「下一次打开」时自然生效，绝不在页面已经显示后整页 reload。
 *
 * 为什么移除自动 reload（v2.7.8）：
 *   原来 controllerchange 时若刚打开且未交互就 location.reload()，
 *   用户会看到「先渲染旧界面 → 闪一下 → 新界面」——这正是"先显示以前界面
 *   再显示最新界面"的根源。sw.js 已对 index.html / 全部 CSS / JS 走网络优先，
 *   每次新开页面本身就会拿到最新版本，reload 既多余又是闪屏元凶。
 *   现在改为：SW 在后台静默更新，不自动刷新；只有用户主动点药丸才刷新。
 */
(function () {
  'use strict';

  var interacted = false;
  ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(function (ev) {
    window.addEventListener(ev, function () { interacted = true; }, { once: true, passive: true });
  });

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

  var bootAt = Date.now();
  // 页面加载时是否已经被某个 SW 接管：
  //   true  → 说明是「旧 SW 换成了新 SW」，此时页面里的 HTML 可能是旧版本，值得重载；
  //   false → 首次访问（原来没有 SW），HTML 本来就是网络拿的新版，重载纯属浪费。
  var hadController = !!navigator.serviceWorker.controller;

  navigator.serviceWorker.addEventListener('controllerchange', function () {
    // v2.9.0：新 SW 接管时，如果页面还停在开屏阶段（用户还没看到、也没操作），
    // 立刻静默重载一次 —— 闪屏被开屏挡着，用户看不到，但拿到的一定是最新代码。
    // 这是「打开后先显示上一版界面、隔一会儿才变成最新版」的根治手段之一：
    // 老 SW 已经把旧 HTML 交给了页面，只有重载才能换掉它。
    // 每次标签页最多重载一次（sessionStorage 打标），不可能形成刷新死循环。
    var early = hadController && !interacted && (Date.now() - bootAt) < 8000;
    var reloaded = false;
    try { reloaded = sessionStorage.getItem('ephone_sw_reloaded') === '1'; } catch (e) {}
    if (early && !reloaded) {
      try { sessionStorage.setItem('ephone_sw_reloaded', '1'); } catch (e) {}
      location.reload();
      return;
    }
    // 绝不自动 reload：页面已在显示，整页刷新会造成「旧界面→新界面」闪现。
    // SW 网络优先保证下次打开即最新；这里只在用户已交互时给一个温和提示。
    if (interacted) showUpdatePill();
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
