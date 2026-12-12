/* ================================================================== */
/* theme-switcher.js —— 内置美化（Daon UI）开关                        */
/* v1.0 · 20261212v291                                                 */
/*                                                                    */
/* 默认不启用，不影响原版外观。四个档位：                                */
/*   none        原版（默认）                                           */
/*   auto        Daon 自适应：手机雾灰 + 桌面双栏（推荐）                */
/*   mobile      仅手机雾灰                                             */
/*   desktop     仅桌面双栏                                             */
/* 两套 CSS 自身带媒体查询，所以 auto 同时挂两条 link 也不会互相干扰。   */
/* ================================================================== */
(function () {
  'use strict';

  var KEY = 'ephone-builtin-theme';
  var VER = '20261212v291';
  var FILES = {
    mobile: 'daon-mobile.css?v=' + VER,
    desktop: 'daon-desktop.css?v=' + VER
  };
  var AMP = {
    none: [],
    auto: ['mobile', 'desktop'],
    mobile: ['mobile'],
    desktop: ['desktop']
  };
  var LABEL = {
    none: '原版（未启用美化）',
    auto: 'Daon · 自适应（推荐）',
    mobile: 'Daon · 雾灰（仅手机）',
    desktop: 'Daon · 双栏（仅桌面）'
  };

  var links = {};
  var select = null;

  function ensureLinks() {
    Object.keys(FILES).forEach(function (name) {
      if (links[name]) return;
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = FILES[name];
      link.dataset.daonTheme = name;
      link.disabled = true;
      document.head.appendChild(link);
      links[name] = link;
    });
  }

  function read() {
    var v = null;
    try { v = localStorage.getItem(KEY); } catch (e) { /* 隐私模式 */ }
    return Object.prototype.hasOwnProperty.call(AMP, v) ? v : 'none';
  }

  function apply(mode, persist) {
    if (!Object.prototype.hasOwnProperty.call(AMP, mode)) mode = 'none';
    ensureLinks();
    var on = AMP[mode];
    Object.keys(links).forEach(function (name) {
      links[name].disabled = on.indexOf(name) < 0;
    });
    try { if (persist !== false) localStorage.setItem(KEY, mode); } catch (e) { /* ignore */ }
    document.documentElement.setAttribute('data-builtin-theme', mode);
    if (select && select.value !== mode) select.value = mode;
    window.dispatchEvent(new CustomEvent('builtin-theme-change', { detail: { mode: mode } }));
    return mode;
  }

  function buildUI() {
    // 放在「外观与视觉」组，气泡主题之后、字体大小之前
    var anchor = document.getElementById('theme-preset-select');
    var block = anchor && anchor.closest('.settings-item-block');
    if (!block || document.getElementById('builtin-theme-select')) return;

    var wrap = document.createElement('div');
    wrap.className = 'settings-item-block';
    wrap.id = 'builtin-theme-block';
    wrap.innerHTML =
      '<label>内置美化 <span style="color:#8f6472;font-size:12px;">(可选)</span></label>' +
      '<div style="display:flex;align-items:center;gap:8px;margin-top:8px;">' +
      '<select id="builtin-theme-select" class="settings-select" style="flex:1;">' +
      '<option value="none">原版（未启用美化）</option>' +
      '<option value="auto">Daon · 自适应（推荐）</option>' +
      '<option value="mobile">Daon · 雾灰（仅手机）</option>' +
      '<option value="desktop">Daon · 双栏（仅桌面）</option>' +
      '</select>' +
      '<button id="builtin-theme-reset-btn" class="settings-mini-btn" title="恢复原版">还原</button>' +
      '</div>' +
      '<div id="builtin-theme-hint" style="color:#8a8e98;font-size:12px;margin-top:6px;line-height:1.6;"></div>';

    block.parentNode.insertBefore(wrap, block.nextSibling);

    select = document.getElementById('builtin-theme-select');
    select.value = read();
    select.addEventListener('change', function () {
      var mode = apply(select.value);
      hint(mode);
      if (typeof window.showToast === 'function') {
        window.showToast('内置美化已切换：' + LABEL[mode]);
      }
    });
    document.getElementById('builtin-theme-reset-btn').addEventListener('click', function () {
      select.value = 'none';
      apply('none');
      hint('none');
      if (typeof window.showToast === 'function') window.showToast('已恢复原版外观');
    });
    hint(select.value);
  }

  function hint(mode) {
    var el = document.getElementById('builtin-theme-hint');
    if (!el) return;
    if (mode === 'none') {
      el.textContent = '当前使用原版样式。选择任意美化后立即生效，刷新后仍然保留。';
    } else if (mode === 'auto') {
      el.textContent = '手机使用雾灰拟物风，桌面（≥1024px）使用双栏工作台；可随时切回原版。';
    } else if (mode === 'mobile') {
      el.textContent = '仅在窄屏（<900px）生效，桌面端保持原版布局。';
    } else {
      el.textContent = '仅在宽屏（≥1024px）生效，手机端保持原版布局。';
    }
  }

  function init() {
    apply(read(), false);
    buildUI();
  }

  // 暴露给控制台 / 其它脚本
  window.setBuiltinTheme = apply;
  window.getBuiltinTheme = read;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
