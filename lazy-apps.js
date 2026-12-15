/* EPhone 按需加载（v2.8.6）
 * 背景：移动端打开 app 后长时间点不动、滑不动，量化之后发现两个真因——
 *   1) vendor/pp.js 是 5.5MB 的混淆第三方应用（X / 推特），却跟首屏一起解析执行，
 *      单它一份就占了整页 11.7MB 传输里的将近一半，主线程还被它拖出好几个长任务；
 *   2) 它只在用户点 X 图标时才需要。
 * 所以这里把「大而少用」的东西改成点开才加载，首屏只付真正需要的成本。
 *
 * 用法：
 *   window.ovoiiLoadLib('pp')            -> Promise
 *   window.openXSocialApp()              -> 点 X 图标走这里
 */
(function () {
  'use strict';

  var LIBS = {
    pp: { src: 'vendor/pp.js?v=20261210b', size: '5.4MB' }
  };

  var pending = {};

  function loadLib(key) {
    if (pending[key]) return pending[key];
    var def = LIBS[key];
    if (!def) return Promise.reject(new Error('unknown lib: ' + key));
    pending[key] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = def.src;
      s.async = true;
      s.onload = function () { resolve(true); };
      s.onerror = function () {
        pending[key] = null;
        reject(new Error('load failed: ' + key));
      };
      document.head.appendChild(s);
    });
    return pending[key];
  }

  window.ovoiiLoadLib = loadLib;

  /* X 应用自己的加载提示：pp.js 会自己创建 #x-social-screen，
     所以必须「先加载完再 showScreen」，否则 showScreen 找不到目标。 */
  var hintEl = null;
  function showHint(text) {
    if (!hintEl) {
      hintEl = document.createElement('div');
      hintEl.id = 'ovoii-lazy-hint';
      hintEl.style.cssText = [
        'position:fixed', 'left:0', 'top:0', 'width:100%', 'height:100%',
        'background:#fff', 'z-index:9999', 'display:flex',
        'flex-direction:column', 'align-items:center', 'justify-content:center',
        'gap:14px', 'font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif'
      ].join(';');
      var dot = document.createElement('div');
      dot.style.cssText = [
        'width:26px', 'height:26px', 'border-radius:50%',
        'border:2.5px solid #eee', 'border-top-color:#ff2442',
        'animation:ovoii-lazy-spin .8s linear infinite'
      ].join(';');
      var label = document.createElement('div');
      label.id = 'ovoii-lazy-hint-text';
      label.style.cssText = 'font-size:13px;color:#888;line-height:1.5;text-align:center;padding:0 32px;';
      hintEl.appendChild(dot);
      hintEl.appendChild(label);
      if (!document.getElementById('ovoii-lazy-spin-kf')) {
        var st = document.createElement('style');
        st.id = 'ovoii-lazy-spin-kf';
        st.textContent = '@keyframes ovoii-lazy-spin{to{transform:rotate(360deg)}}';
        document.head.appendChild(st);
      }
      document.body.appendChild(hintEl);
    }
    var t = document.getElementById('ovoii-lazy-hint-text');
    if (t) t.textContent = text || '';
    hintEl.style.display = 'flex';
  }

  function hideHint() {
    if (hintEl) hintEl.style.display = 'none';
  }

  function toastSafe(msg) {
    if (typeof window.toast === 'function') { try { window.toast(msg); return; } catch (e) {} }
    showHint(msg);
    setTimeout(hideHint, 1600);
  }

  window.openXSocialApp = function () {
    // 已经加载过：直接进
    if (window.__ovoiiPpReady) {
      if (typeof window.showScreen === 'function') window.showScreen('x-social-screen');
      return;
    }
    showHint('正在加载 X…');
    loadLib('pp').then(function () {
      window.__ovoiiPpReady = true;
      hideHint();
      if (typeof window.showScreen === 'function') window.showScreen('x-social-screen');
    }).catch(function (e) {
      console.warn('[lazy-apps] pp.js 加载失败:', e);
      hideHint();
      toastSafe('X 加载失败，请检查网络后重试');
    });
  };
})();
