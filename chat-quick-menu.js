/* chat-quick-menu.js — v2.9.64
 * 聊天顶栏「日程（生活地图）」「音乐（一起听）」「长期记忆」合并为一个统一入口，
 * 点击弹出功能浮窗选择；原按钮留在 DOM 中并保留全部事件绑定，
 * 浮窗选择时转发点击，避免改动 2MB 混淆 script.js。
 */
(function () {
  var BTN_ID = 'chat-quick-menu-btn';
  var POP_ID = 'chat-quick-menu-pop';
  var HIDDEN_IDS = ['open-life-map-btn', 'open-memory-screen-btn', 'listen-together-btn'];
  var ITEMS = [
    {
      id: 'open-life-map-btn',
      label: '日程',
      desc: '生活日程 · 此刻在做什么',
      icon: '<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21 3 6" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' +
            '<line x1="9" y1="3" x2="9" y2="18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
            '<line x1="15" y1="6" x2="15" y2="21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
    },
    {
      id: 'open-memory-screen-btn',
      label: '长期记忆',
      desc: '记忆表格 · 事实线索',
      icon: '<path d="M16 3H5C3.89543 3 3 3.89543 3 5V19C3 20.1046 3.89543 21 5 21H16" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<path d="M12 6L9 9L12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<path d="M21 5V19C21 20.1046 20.1046 21 19 21H16" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    {
      id: 'listen-together-btn',
      label: '一起听',
      desc: '音乐 · 歌单 · 歌词',
      icon: '<path d="M9 18V5l12-2v13" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<circle cx="6" cy="18" r="3" stroke="currentColor" stroke-width="2"/>' +
            '<circle cx="18" cy="16" r="3" stroke="currentColor" stroke-width="2"/>'
    }
  ];

  function host() {
    return document.querySelector('#chat-interface-screen > .header .default-controls .header-actions');
  }

  function close() {
    var pop = document.getElementById(POP_ID);
    if (pop) pop.classList.remove('open');
    var btn = document.getElementById(BTN_ID);
    if (btn) btn.classList.remove('active');
  }

  function toggle() {
    var pop = document.getElementById(POP_ID);
    var btn = document.getElementById(BTN_ID);
    if (!pop || !btn) return;
    var isOpen = pop.classList.toggle('open');
    btn.classList.toggle('active', isOpen);
  }

  function buildPop() {
    if (document.getElementById(POP_ID)) return;
    var screen = document.getElementById('chat-interface-screen');
    if (!screen) return;
    var pop = document.createElement('div');
    pop.id = POP_ID;
    pop.className = 'cqm-pop';
    pop.setAttribute('role', 'menu');
    pop.innerHTML = '<div class="cqm-pop-title">快捷功能</div><div class="cqm-grid">' +
      ITEMS.map(function (it) {
        return '<button type="button" class="cqm-item" data-target="' + it.id + '" role="menuitem">' +
          '<span class="cqm-ico"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round">' + it.icon + '</svg></span>' +
          '<span class="cqm-text"><strong>' + it.label + '</strong><small>' + it.desc + '</small></span>' +
          '</button>';
      }).join('') + '</div>';
    pop.addEventListener('click', function (e) {
      e.stopPropagation();
      var item = e.target.closest ? e.target.closest('.cqm-item') : null;
      if (!item) return;
      var target = document.getElementById(item.getAttribute('data-target'));
      close();
      if (target) target.click();
    });
    screen.appendChild(pop);
  }

  function inject() {
    var box = host();
    if (!box) return false;
    var first = null;
    HIDDEN_IDS.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.classList.add('cqm-hidden');
        if (!first) first = el;
      }
    });
    if (!first) return false;
    var btn = document.getElementById(BTN_ID);
    if (!btn) {
      btn = document.createElement('span');
      btn.className = 'action-btn cqm-btn';
      btn.id = BTN_ID;
      btn.title = '更多功能';
      btn.setAttribute('aria-label', '更多功能');
      btn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<rect x="3" y="3" width="7" height="7" rx="1.6"></rect>' +
        '<rect x="14" y="3" width="7" height="7" rx="1.6"></rect>' +
        '<rect x="3" y="14" width="7" height="7" rx="1.6"></rect>' +
        '<rect x="14" y="14" width="7" height="7" rx="1.6"></rect></svg>';
      btn.addEventListener('click', function (e) { e.stopPropagation(); toggle(); });
      box.insertBefore(btn, first);
    }
    buildPop();
    return true;
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || (t.closest && (t.closest('#' + BTN_ID) || t.closest('#' + POP_ID)))) return;
    close();
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') close();
  });

  function boot() {
    inject();
    var guard = 0;
    var hostEl = document.getElementById('chat-interface-screen');
    if (!hostEl) return;
    var obs = new MutationObserver(function () {
      if (++guard > 400) { obs.disconnect(); return; }
      inject();
      close();
    });
    try { obs.observe(hostEl.querySelector('.header') || hostEl, { childList: true, subtree: true }); } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.ChatQuickMenu = { open: function () { inject(); close(); toggle(); }, close: close, inject: inject };
})();
