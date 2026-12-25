/* token-meter.js — v2.9.74
 * 聊天顶栏「统一管理」浮窗内的 Token 占比面板：
 *   - 浮窗顶部显示当前会话的紧凑占比条；
 *   - 浮窗新增「Token 占比」入口，打开全量面板，按角色/会话列出估算 token 与上下文占比；
 *   - 数据来自 IndexedDB GeminiChatDB.chats（不额外请求网络、不改任何聊天逻辑）。
 */
(function () {
  'use strict';
  if (window.__tokenMeterLoaded) return;
  window.__tokenMeterLoaded = true;

  var BUDGET_KEY = 'ovo330_token_budget';
  var PANEL_ID = 'token-usage-panel';
  var MINI_ID = 'cqm-token-mini';
  var ITEM_ID = 'cqm-token-item';
  var SYSTEM_BASE = 420;
  var BUDGETS = [8000, 16000, 32000, 64000, 128000, 200000];
  var cache = { at: 0, list: [], rows: [] };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function fmt(n) {
    n = Math.round(n || 0);
    return n >= 10000 ? (n / 1000).toFixed(1) + 'k' : String(n);
  }
  function fmtFull(n) { return Math.round(n || 0).toLocaleString('zh-CN'); }
  function pctOf(n, budget) { return Math.min(999, (n / budget) * 100); }
  function level(p) { return p >= 80 ? 'danger' : (p >= 50 ? 'warn' : ''); }
  function shortName(s, n) {
    s = String(s || '未命名');
    return s.length > n ? s.slice(0, n) + '…' : s;
  }

  /* 估算规则：中文/日文/韩文约 1.5 token/字，英文及符号约 1 token/3.6 字符，
     每条消息另有 4 token 的结构开销。与主流 BPE 分词器误差通常在 ±25% 内。 */
  function estTokens(text) {
    if (!text) return 0;
    var s = String(text);
    var cjk = (s.match(/[\u3400-\u9fff\uac00-\ud7af\uf900-\ufaff]/g) || []).length;
    var other = s.length - cjk;
    return Math.ceil(cjk * 1.5 + other / 3.6);
  }

  function guessBudget() {
    var model = ($('model-select') && $('model-select').value) || '';
    var m = String(model).toLowerCase();
    if (/claude/.test(m)) return 200000;
    if (/gpt-3\.5|gpt-4-turbo|gpt-4-0613|qwen-turbo|glm-3/.test(m)) return 16000;
    if (/gemini.*1\.5|gemini.*2\.5|gemini-2\.0/.test(m)) return 128000;
    return 128000;
  }
  function budget() {
    var v = Number(localStorage.getItem(BUDGET_KEY));
    if (BUDGETS.indexOf(v) >= 0) return v;
    return guessBudget();
  }

  function activeChatId() {
    try {
      var id = window.roleTimeSense && window.roleTimeSense._state && window.roleTimeSense._state.activeChatId;
      if (id != null) return id;
    } catch (e) {}
    return null;
  }
  function activeTitle() {
    var el = $('chat-header-title');
    return el ? (el.textContent || '').trim() : '';
  }

  function calc(chat) {
    var hist = (chat && Array.isArray(chat.history)) ? chat.history : [];
    var histTokens = 0, count = 0;
    for (var i = 0; i < hist.length; i++) {
      var m = hist[i];
      if (!m || m.isHidden) continue;
      var c = m.content;
      if (typeof c === 'object' && c !== null) c = JSON.stringify(c);
      if (!c) continue;
      count++;
      histTokens += estTokens(c) + 4;
    }
    var st = chat && chat.settings ? chat.settings : {};
    var persona = st.aiPersona || st.persona || st.systemPrompt || '';
    var extra = st.worldBook || st.preset || '';
    var baseTokens = SYSTEM_BASE + estTokens(persona) + estTokens(extra);
    var noLimit = !!(window.NoLimit && window.NoLimit.enabled());
    var memTokens = noLimit
      ? Math.min(2800, Math.round(count * 12))
      : Math.min(700, Math.round(count * 6));
    return {
      id: chat && chat.id,
      name: (chat && (chat.name || chat.originalName)) || '未命名会话',
      isGroup: !!(chat && chat.isGroup),
      lastActive: (chat && chat.lastActive) || 0,
      count: count,
      hist: histTokens,
      base: baseTokens,
      mem: memTokens,
      total: histTokens + baseTokens + memTokens
    };
  }

  function domFallbackRow() {
    var box = $('chat-messages');
    var texts = box ? box.querySelectorAll('.message-bubble') : [];
    var histTokens = 0;
    for (var i = 0; i < texts.length; i++) histTokens += estTokens(texts[i].textContent || '') + 4;
    var title = activeTitle() || '当前会话';
    return {
      id: activeChatId(), name: title, isGroup: false, lastActive: Date.now(),
      count: texts.length, hist: histTokens, base: SYSTEM_BASE, mem: 0,
      total: histTokens + SYSTEM_BASE
    };
  }

  async function collect(force) {
    var now = Date.now();
    if (!force && now - cache.at < 2500) return cache.rows;
    var list = [];
    try {
      if (window.db && window.db.chats && typeof window.db.chats.toArray === 'function') {
        list = await window.db.chats.toArray();
      }
    } catch (e) { list = []; }
    var rows = (list || []).map(calc);
    if (!rows.length) rows = [domFallbackRow()];
    rows.sort(function (a, b) { return b.total - a.total; });
    cache = { at: now, list: list || [], rows: rows };
    return rows;
  }

  function currentRow(rows) {
    var id = activeChatId();
    var title = activeTitle();
    var hit = null;
    if (id != null) {
      for (var i = 0; i < rows.length; i++) if (String(rows[i].id) === String(id)) { hit = rows[i]; break; }
    }
    if (!hit && title) {
      for (var j = 0; j < rows.length; j++) {
        if (rows[j].name === title || rows[j].name.indexOf(title) >= 0 || title.indexOf(rows[j].name) >= 0) {
          hit = rows[j]; break;
        }
      }
    }
    if (!hit) hit = rows[0];
    return hit || domFallbackRow();
  }

  function barHtml(row, budget) {
    var p = pctOf(row.total, budget);
    var h = Math.min(100, row.hist / budget * 100);
    var b = Math.min(100 - h, row.base / budget * 100);
    var m = Math.min(100 - h - b, row.mem / budget * 100);
    return '<div class="tup-bar">' +
      '<i class="seg-hist" style="width:' + h.toFixed(2) + '%"></i>' +
      '<i class="seg-base" style="width:' + b.toFixed(2) + '%"></i>' +
      '<i class="seg-mem" style="width:' + m.toFixed(2) + '%"></i>' +
      '</div>';
  }

  function ensurePopEntries() {
    var pop = $('chat-quick-menu-pop');
    if (!pop) return false;
    var grid = pop.querySelector('.cqm-grid');
    if (!grid) return false;

    var mini = $(MINI_ID);
    if (!mini) {
      mini = document.createElement('div');
      mini.id = MINI_ID;
      mini.className = 'cqm-token-mini';
      mini.innerHTML =
        '<div class="cqm-token-mini-top"><span>当前会话 Token</span><b id="cqm-token-mini-pct">--</b></div>' +
        '<div class="cqm-token-mini-bar"><i id="cqm-token-mini-fill"></i></div>' +
        '<div class="cqm-token-mini-sub" id="cqm-token-mini-val">估算中…</div>';
      pop.insertBefore(mini, grid);
    }
    var item = $(ITEM_ID);
    if (!item) {
      item = document.createElement('button');
      item.type = 'button';
      item.id = ITEM_ID;
      item.className = 'cqm-item';
      item.setAttribute('role', 'menuitem');
      item.innerHTML =
        '<span class="cqm-ico"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg></span>' +
        '<span class="cqm-text"><strong>Token 占比</strong><small>各角色 / 会话上下文用量</small></span>';
      item.addEventListener('click', function (e) {
        e.stopPropagation();
        if (window.ChatQuickMenu && window.ChatQuickMenu.close) window.ChatQuickMenu.close();
        openPanel();
      });
      grid.appendChild(item);
    }
    return true;
  }

  async function refreshMini() {
    if (!ensurePopEntries()) return;
    var rows = await collect(false);
    var row = currentRow(rows), b = budget();
    var p = pctOf(row.total, b), lv = level(p);
    var pctEl = $('cqm-token-mini-pct'), fillEl = $('cqm-token-mini-fill'), valEl = $('cqm-token-mini-val');
    if (pctEl) { pctEl.textContent = p.toFixed(1) + '%'; pctEl.className = lv; }
    if (fillEl) { fillEl.style.width = Math.max(1, Math.min(100, p)).toFixed(1) + '%'; fillEl.className = lv; }
    if (valEl) valEl.textContent = fmtFull(row.total) + ' / ' + fmt(b) + ' tokens · ' + row.count + ' 条消息';
  }

  async function renderPanel() {
    var body = $('token-usage-panel-body');
    if (!body) return;
    var rows = await collect(true);
    var b = budget(), cur = currentRow(rows), cp = pctOf(cur.total, b), clv = level(cp);
    var html = '<div class="tup-card">' +
      '<div class="tup-card-head"><span class="tup-cur">当前会话 · ' + esc(shortName(cur.name, 18)) + '</span>' +
      '<span class="tup-pct ' + clv + '">' + cp.toFixed(1) + '%</span></div>' +
      '<div class="tup-card-sub">' + fmtFull(cur.total) + ' / ' + fmt(b) + ' tokens · 历史 ' + cur.count + ' 条消息</div>' +
      barHtml(cur, b) +
      '<div class="tup-legend">' +
        '<span><em class="hist"></em>历史消息 ' + fmt(cur.hist) + '</span>' +
        '<span><em class="base"></em>人设与系统 ' + fmt(cur.base) + '</span>' +
        '<span><em class="mem"></em>记忆注入 ' + fmt(cur.mem) + '</span>' +
      '</div></div>' +

      '<div class="tup-budget"><span>上下文预算（用于计算占比）</span>' +
      '<select id="tup-budget-select">' + (function () {
        return BUDGETS.map(function (v) {
          return '<option value="' + v + '"' + (v === b ? ' selected' : '') + '>' +
            (v >= 1000 ? (v / 1000) + 'K' : v) + ' tokens</option>';
        }).join('');
      })() + '</select></div>' +

      '<div class="tup-section-title"><span>各角色 / 会话</span><span>共 ' + rows.length + ' 个 · 按用量排序</span></div>' +
      '<div class="tup-list">' + rows.map(function (r) {
        var p = pctOf(r.total, b), lv = level(p), isCur = String(r.id) === String(cur.id);
        return '<div class="tup-row' + (isCur ? ' cur' : '') + '" data-id="' + esc(r.id) + '">' +
          '<div class="tup-row-top"><span class="tup-row-name">' + esc(shortName(r.name, 16)) +
          (r.isGroup ? '<small>群聊</small>' : '') + (isCur ? '<small>当前</small>' : '') + '</span>' +
          '<span class="tup-row-pct ' + lv + '">' + p.toFixed(1) + '%</span></div>' +
          '<div class="tup-bar"><i class="seg-hist" style="width:' + Math.min(100, r.hist / b * 100).toFixed(2) + '%"></i>' +
          '<i class="seg-base" style="width:' + Math.min(100, r.base / b * 100).toFixed(2) + '%"></i>' +
          '<i class="seg-mem" style="width:' + Math.min(100, r.mem / b * 100).toFixed(2) + '%"></i></div>' +
          '<div class="tup-row-sub">' + fmtFull(r.total) + ' tokens · ' + r.count + ' 条消息</div>' +
          '<div class="tup-row-detail" hidden>历史消息 ' + fmtFull(r.hist) + ' · 人设与系统 ' + fmtFull(r.base) +
          ' · 记忆注入 ' + fmtFull(r.mem) + (r.lastActive ? '<br>最近活跃 ' + new Date(r.lastActive).toLocaleString('zh-CN') : '') + '</div>' +
          '</div>';
      }).join('') + '</div>' +
      '<div class="tup-note">按中文约 1.5 token/字、英文约 1 token/3.6 字符估算，含人设与记忆注入开销，仅供参考。<br>超过 80% 建议减少历史消息或降低记忆注入量。</div>';
    body.innerHTML = html;
  }

  function ensurePanel() {
    if ($(PANEL_ID)) return $(PANEL_ID);
    var screen = $('chat-interface-screen');
    if (!screen) return null;
    var panel = document.createElement('div');
    panel.id = PANEL_ID;
    panel.innerHTML =
      '<div class="tup-head"><button type="button" class="tup-back" title="返回聊天">‹</button>' +
      '<b>Token 占比 · 会话用量</b><button type="button" class="tup-refresh">↻ 刷新</button></div>' +
      '<div class="tup-body" id="token-usage-panel-body"></div>';
    screen.appendChild(panel);
    panel.querySelector('.tup-back').addEventListener('click', closePanel);
    panel.querySelector('.tup-refresh').addEventListener('click', function () { renderPanel(); refreshMini(); });
    panel.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'tup-budget-select') {
        localStorage.setItem(BUDGET_KEY, e.target.value);
        renderPanel(); refreshMini();
      }
    });
    panel.addEventListener('click', function (e) {
      var row = e.target.closest && e.target.closest('.tup-row');
      if (!row) return;
      var d = row.querySelector('.tup-row-detail');
      if (d) d.hidden = !d.hidden;
    });
    return panel;
  }

  function openPanel() {
    var panel = ensurePanel();
    if (!panel) return;
    panel.classList.add('open');
    renderPanel();
    refreshMini();
  }
  function closePanel() {
    var panel = $(PANEL_ID);
    if (panel) panel.classList.remove('open');
  }

  function boot() {
    ensurePopEntries();
    var pop = $('chat-quick-menu-pop');
    if (pop && window.MutationObserver) {
      new MutationObserver(function () {
        ensurePopEntries();
        if (pop.classList.contains('open')) refreshMini();
      }).observe(pop, { attributes: true, attributeFilter: ['class'] });
    }
    var btn = $('chat-quick-menu-btn');
    if (btn) btn.addEventListener('click', function () { setTimeout(refreshMini, 60); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePanel(); });
    setTimeout(refreshMini, 1800);
    setInterval(function () {
      var p = $('chat-quick-menu-pop');
      if (p && p.classList.contains('open')) refreshMini();
    }, 15000);
  }

  window.TokenMeter = {
    open: openPanel, close: closePanel, refresh: refreshMini,
    estimate: estTokens, budget: budget, collect: collect
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
