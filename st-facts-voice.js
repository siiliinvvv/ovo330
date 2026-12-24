/* st-facts-voice.js — v2.9.61
 * 把「每个角色的结构化记忆」放进该角色的「心声记录」中，替代原心声流水：
 *  - 事实由聊天记录 + 心声自动整理（离线规则即时可用，可选 AI 精细整理）
 *  - 不提供手动新增，支持编辑 / 置顶 / 采纳 / 恢复 / 删除
 *  - 原始心声流水保留在折叠入口里，数据不丢失
 */
(function () {
  'use strict';
  if (window.__stFactsVoiceLoaded) return;
  window.__stFactsVoiceLoaded = true;

  var ui = { mode: 'facts', busy: false, role: '', showOld: false };
  var TYPES = { preference: '偏好', relationship: '关系', identity: '身份', promise: '约定', event: '事件', state: '状态', other: '其他' };
  var SCOPES = { chat: '本会话', role: '角色跨会话', world: '世界共享', user: '用户本人' };
  var SOURCES = { heartfelt: '心声', chat: '聊天', 'auto-ai': 'AI整理', migrate: '旧记忆', extract: '抽取', manual: '手动' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function short(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n) + '…' : s; }
  function fmtTime(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' +
      String(d.getMinutes()).padStart(2, '0');
  }
  function currentRole() {
    var st = window.StFacts && window.StFacts._state;
    var c = st && st.activeChat;
    if (c && (c.name || c.originalName)) return c.name || c.originalName;
    try {
      var t = document.getElementById('chat-header-title');
      if (t && t.textContent && t.textContent.trim() && t.textContent.trim() !== '聊天对象') return t.textContent.trim();
    } catch (e) {}
    return '';
  }
  function toast(msg) {
    try { if (typeof window.showToast === 'function') window.showToast(msg); } catch (e) {}
  }

  function buildDOM() {
    var host = document.getElementById('profile-thoughts-history-view');
    var list = document.getElementById('thoughts-history-list');
    if (!host || !list || document.getElementById('stf-voice-wrap')) return;
    var wrap = document.createElement('div');
    wrap.id = 'stf-voice-wrap';
    wrap.innerHTML =
      '<div class="stfv-toolbar">' +
        '<div class="stfv-toolbar-tip">根据聊天记录与心声自动整理 · 可直接编辑</div>' +
        '<div class="stfv-toolbar-btns">' +
          '<button type="button" class="stfv-tbtn" id="stf-voice-refresh" title="立即重新整理">重新整理</button>' +
          '<button type="button" class="stfv-tbtn" id="stf-voice-ai" title="调用已配置 API 精细整理">AI 整理</button>' +
          '<button type="button" class="stfv-tbtn ghost" id="stf-voice-toggle" title="查看原始心声记录">原始心声</button>' +
        '</div>' +
      '</div>' +
      '<div class="stfv-status" id="stf-voice-status"></div>' +
      '<div class="stfv-facts" id="stf-voice-facts"></div>';
    host.insertBefore(wrap, list);

    document.getElementById('stf-voice-refresh').addEventListener('click', function () { collect(false); });
    document.getElementById('stf-voice-ai').addEventListener('click', function () { collect(true); });
    document.getElementById('stf-voice-toggle').addEventListener('click', function () {
      ui.mode = ui.mode === 'facts' ? 'raw' : 'facts';
      applyMode();
    });
    applyMode();
  }

  function applyMode() {
    var list = document.getElementById('thoughts-history-list');
    var wrap = document.getElementById('stf-voice-wrap');
    var toggle = document.getElementById('stf-voice-toggle');
    if (!list || !wrap) return;
    var showFacts = ui.mode === 'facts';
    wrap.style.display = showFacts ? '' : 'none';
    list.style.display = showFacts ? 'none' : 'flex';
    if (toggle) toggle.textContent = showFacts ? '原始心声' : '结构化记忆';
    if (showFacts) render();
  }

  function cardHTML(f) {
    var tag = TYPES[f.type] || '其他';
    var src = SOURCES[f.source] || '自动整理';
    var status = f.status === 'pending' ? '<span class="stfv-pill pending">待确认</span>' :
      (f.status === 'superseded' ? '<span class="stfv-pill old">已覆盖</span>' : '');
    var pin = f.pinned ? '<span class="stfv-pill pin">置顶</span>' : '';
    var acts = '';
    if (f.status === 'pending') acts += '<button data-act="accept" data-id="' + f.id + '">采纳</button>';
    if (f.status === 'superseded') acts += '<button data-act="restore" data-id="' + f.id + '">恢复</button>';
    if (f.status !== 'superseded') {
      acts += '<button data-act="edit" data-id="' + f.id + '">编辑</button>';
      acts += '<button data-act="pin" data-id="' + f.id + '">' + (f.pinned ? '取消置顶' : '置顶') + '</button>';
      acts += '<button data-act="delete" data-id="' + f.id + '">删除</button>';
    }
    return '<div class="stfv-fact-card' + (f.status === 'superseded' ? ' is-old' : '') + '">' +
      '<div class="stfv-fact-head"><span>' + esc(fmtTime(f.createdAt) || '自动整理') + '</span>' +
        '<span class="stfv-fact-tags">' + pin + status +
          '<span class="stfv-pill">' + esc(tag) + '</span>' +
          '<span class="stfv-pill src">' + esc(src) + '</span>' +
        '</span></div>' +
      '<div class="stfv-fact-triple"><b>' + esc(f.subject) + '</b>' +
        '<span class="stfv-rel">' + esc(f.predicate) + '</span>' +
        '<span class="stfv-obj">' + esc(f.object) + '</span></div>' +
      (f.conflictNote ? '<div class="stfv-conflict">⚠ ' + esc(f.conflictNote) + '</div>' : '') +
      '<div class="stfv-fact-foot"><span>置信度 ' + Math.round((f.confidence || 0.85) * 100) + '% · ' +
        esc(SCOPES[f.scope] || f.scope) + '</span><span class="stfv-acts">' + acts + '</span></div>' +
    '</div>';
  }

  function render() {
    var box = document.getElementById('stf-voice-facts');
    var statusEl = document.getElementById('stf-voice-status');
    if (!box || !window.StFacts) return;
    var role = currentRole();
    ui.role = role;
    var all = window.StFacts.list({ status: null, roleName: role, onlyRole: true });
    var active = all.filter(function (f) { return f.status === 'active'; });
    var pending = all.filter(function (f) { return f.status === 'pending'; });
    var old = all.filter(function (f) { return f.status === 'superseded'; });
    var la = window.StFacts.autoCollectInfo();
    if (statusEl) {
      statusEl.textContent = '「' + (role || '当前角色') + '」生效 ' + active.length + ' 条' +
        (pending.length ? ' · 待确认 ' + pending.length : '') +
        (la && la.roleName === role && la.at ? ' · 上次整理 ' + fmtTime(la.at) : '');
    }
    if (!all.length) {
      box.innerHTML = '<div class="stfv-empty">正在整理该角色的聊天记录与心声…<br><small>也可点击上方「重新整理」或「AI 整理」</small></div>';
      return;
    }
    var html = '';
    if (active.length) html += active.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); }).map(cardHTML).join('');
    if (pending.length) html += '<div class="stfv-group-title">待确认（' + pending.length + '）</div>' + pending.map(cardHTML).join('');
    if (old.length) html += '<div class="stfv-group-title">历史变更（' + old.length + '）</div>' + old.slice(0, 30).map(cardHTML).join('');
    box.innerHTML = html;
  }

  async function collect(useAI) {
    if (ui.busy || !window.StFacts) return;
    ui.busy = true;
    var statusEl = document.getElementById('stf-voice-status');
    if (statusEl) statusEl.textContent = '正在从聊天记录与心声整理事实…';
    var role = currentRole();
    try {
      var res = await window.StFacts.autoCollectForRole(role, { ai: !!useAI });
      render();
      toast('已整理 ' + res.added + ' 条新事实' + (res.ai ? '' : '（离线规则）'));
    } catch (e) {
      render();
      toast('整理失败：' + (e && e.message ? e.message : '未知错误'));
    } finally {
      ui.busy = false;
      if (statusEl) render();
    }
  }

  function bind() {
    var box = document.getElementById('stf-voice-facts');
    if (box && !box.__bound) {
      box.__bound = true;
      box.addEventListener('click', function (e) {
        var btn = e.target.closest('button[data-act]');
        if (!btn || !window.StFacts) return;
        var act = btn.getAttribute('data-act'), id = btn.getAttribute('data-id');
        var f = window.StFacts.get(id);
        if (!f) return;
        if (act === 'edit') {
          if (window.StFactsUI && window.StFactsUI.openEditor) window.StFactsUI.openEditor(f);
        } else if (act === 'pin') {
          window.StFacts.update(id, { pinned: !f.pinned });
        } else if (act === 'delete') {
          if (window.confirm('删除这条事实卡？')) window.StFacts.remove(id);
        } else if (act === 'accept') {
          window.StFacts.setStatus(id, 'active');
        } else if (act === 'restore') {
          window.StFacts.setStatus(id, 'active');
        }
        render();
      });
    }
    // 监听心声记录页显示（原脚本以 inline style.display 控制）
    var historyView = document.getElementById('profile-thoughts-history-view');
    var modal = document.getElementById('character-profile-modal');
    function checkOpen() {
      var visible = historyView && historyView.style.display === 'flex' &&
        modal && (modal.classList.contains('active') || getComputedStyle(modal).display !== 'none');
      if (!visible) return;
      ui.mode = 'facts';
      applyMode();
      var role = currentRole();
      if (role && window.StFacts && window.StFacts.shouldAutoCollect(role, 5 * 60 * 1000)) {
        collect(false);
      }
    }
    if (historyView && !historyView.__stfObs) {
      historyView.__stfObs = true;
      var obs = new MutationObserver(function () { checkOpen(); });
      obs.observe(historyView, { attributes: true, attributeFilter: ['style'] });
      if (modal) obs.observe(modal, { attributes: true, attributeFilter: ['class', 'style'] });
    }
    window.addEventListener('stf:changed', function () {
      if (ui.mode === 'facts') render();
    });
    // 低频后台自动整理：当前角色有活动且超过 3 分钟即增量整理一次（离线规则，零成本）
    setInterval(function () {
      var role = currentRole();
      if (role && window.StFacts && !ui.busy && window.StFacts.shouldAutoCollect(role, 3 * 60 * 1000)) {
        collect(false);
      }
    }, 3 * 60 * 1000);
  }

  function init() {
    buildDOM();
    bind();
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else setTimeout(init, 0);

  window.StFactsVoice = { open: function () { ui.mode = 'facts'; applyMode(); }, collect: collect, render: render, currentRole: currentRole };
})();
