/* no-limit-ui.js — v2.9.54 · 破限模式开关 UI 接线
 * 依赖 no-limit.js（先加载）。负责：
 *   ① API 设置页开关显示当前状态、切换时写入 NoLimit.set()
 *   ② 跨标签页/iframe 同步（storage 事件 + nolimit:change 自定义事件）
 */
(function () {
  'use strict';
  if (window.__noLimitUILoaded) return;
  window.__noLimitUILoaded = true;

  function syncSwitch() {
    var el = document.getElementById('no-limit-switch');
    if (!el || !window.NoLimit) return;
    el.checked = window.NoLimit.enabled();
  }

  function bind() {
    var el = document.getElementById('no-limit-switch');
    if (el && window.NoLimit && !el.__bound) {
      el.__bound = true;
      el.checked = window.NoLimit.enabled();
      el.addEventListener('change', function () {
        window.NoLimit.set(el.checked);
        try {
          if (window.showToast) window.showToast(el.checked ? '破限模式已开启 · 正在生效' : '破限模式已关闭 · 上限已恢复');
        } catch (e) {}
        // 部分模块在脚本加载时读取上限，切换后需重载才能让全部改动生效
        setTimeout(function () { try { location.reload(); } catch (e) {} }, 500);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { syncSwitch(); bind(); });
  } else {
    syncSwitch(); bind();
  }
  // 打开 API 设置页时也同步一次（开关可能被其他标签页改过）
  window.addEventListener('nolimit:change', syncSwitch);
  window.addEventListener('storage', function (e) {
    if (e.key === 'ephone-no-limit-cfg') syncSwitch();
  });
})();
