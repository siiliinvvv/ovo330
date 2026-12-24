/* app-usage-sense.js — v2.9.38
 * 每个 char（QQ 消息界面创建的角色；群聊除外）单独开关「感知用户 app 使用情况」。
 * 开启后：
 *   1. 本机会持续记录用户（user）打开各 app 的时间戳，按「时间 / 频率 / 时间段」统计；
 *   2. 该 char 发往 AI 的请求会在 system 提示里追加一段「用户手机 App 使用画像」，
 *      让 TA 知道用户近期常用哪些 app、什么时段用、频率如何，并以其为准自然提及。
 * 设置保存在 chat.settings.enableAppUsageSense。
 * 统计数据存储 localStorage['ephone-app-usage-log']，只记录本机、不上报。
 */
(function () {
  'use strict';
  if (window.__appUsageSenseLoaded) return;
  window.__appUsageSenseLoaded = true;

  var MARK = '用户手机App使用画像';
  var LOG_KEY = 'ephone-app-usage-log';
  var state = {
    activeChatId: null,
    editingChatId: null,
    editingChatObj: null,
    pending: null,
    saveSeq: 0
  };
  var chatCache = { at: 0, list: null };

  /* ---------------- 工具 ---------------- */
  function normId(id) { return id == null ? '' : String(id); }
  function sameId(a, b) { return normId(a) === normId(b) && normId(a) !== ''; }
  function el(id) { return document.getElementById(id); }
  function getSettings(chat) { return (chat && chat.settings) || {}; }
  function isEnabled(chat) { return !!getSettings(chat).enableAppUsageSense; }

  /* ---------------- app 使用记录 ---------------- */
  var APP_NAMES = {
    'home-screen': '主屏幕', 'chat-list-screen': 'QQ消息', 'qzone-screen': 'QQ动态',
    'xhsScreen': '小红书', 'xhs-screen': '小红书', 'douban-screen': '豆瓣',
    'browser-screen': '浏览器', 'album-screen': '相册', 'alipay-screen': '支付宝',
    'fund-screen': '基金', 'todo-list-screen': '待办', 'shopping-screen': '购物',
    'cart-screen': '购物车', 'product-detail-screen': '商品详情',
    'werewolf-game-screen': '狼人杀', 'long-term-memory-screen': '长期记忆',
    'world-book-screen': '世界书', 'preset-screen': '预设',
    'character-selection-screen': '角色选择', 'chat-settings-screen': '聊天设置'
  };
  var IGNORE = {
    'api-settings-screen': 1, 'font-settings-screen': 1, 'rendering-rules-screen': 1,
    'wallpaper-screen': 1, 'phone-screen': 1, 'lock-screen': 1, 'splash-screen': 1,
    'tutorial-screen': 1, 'chat-interface-screen': 1
  };
  function friendlyName(id) { return id ? (APP_NAMES[id] || '') : ''; }
  function slotOf(d) {
    var h = d.getHours();
    if (h >= 5 && h < 9) return '清晨';
    if (h >= 9 && h < 12) return '上午';
    if (h >= 12 && h < 14) return '午间';
    if (h >= 14 && h < 18) return '下午';
    if (h >= 18 && h < 22) return '晚间';
    return '深夜';
  }
  function dayKey(t) {
    var d = new Date(t);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function loadLog() {
    try { return JSON.parse(localStorage.getItem(LOG_KEY) || '[]') || []; } catch (e) { return []; }
  }
  function saveLog(log) {
    try { localStorage.setItem(LOG_KEY, JSON.stringify(log)); } catch (e) {}
  }
  function pushUse(name) {
    name = String(name || '').trim();
    if (!name) return;
    var log = loadLog(), now = Date.now();
    log.push({ app: name, t: now, day: dayKey(now), slot: slotOf(new Date(now)) });
    if (log.length > 600) log = log.slice(-600);
    saveLog(log);
  }
  // 供第三方面板（晋江等）主动记录
  window.recordAppUsage = pushUse;
  window.getAppUsageLog = loadLog;

  /* ---------------- 统计画像 ---------------- */
  function buildUsageBlock() {
    var log = loadLog();
    if (!log.length) return '';
    var recent = log.slice(-200); // 近期 200 次
    var byApp = {}, bySlot = {}, days = {};
    recent.forEach(function (r) {
      if (!r || !r.app) return;
      byApp[r.app] = (byApp[r.app] || 0) + 1;
      if (r.slot) bySlot[r.slot] = (bySlot[r.slot] || 0) + 1;
      if (r.day) days[r.day] = (days[r.day] || 0) + 1;
    });
    var appList = Object.keys(byApp).map(function (k) { return { k: k, n: byApp[k] }; })
      .sort(function (a, b) { return b.n - a.n; }).slice(0, 8);
    var slotList = Object.keys(bySlot).map(function (k) { return { k: k, n: bySlot[k] }; })
      .sort(function (a, b) { return b.n - a.n; });
    var dayCount = Object.keys(days).length;
    var lines = [];
    lines.push('【' + MARK + '】以下是本机记录的「我」（用户）近期真实 App 使用情况，仅统计时间/频率/时间段，请以此为准，在合适时自然地提及（不要生硬报数据）：');
    if (appList.length) {
      lines.push('- 常用 App（按频率）：' + appList.map(function (x) { return x.k + '(' + x.n + '次)'; }).join('、'));
    }
    if (slotList.length) {
      lines.push('- 活跃时间段：' + slotList.map(function (x) { return x.k + '(' + x.n + '次)'; }).join('、'));
    }
    if (dayCount) lines.push('- 覆盖天数：约 ' + dayCount + ' 天');
    var nowSlot = slotOf(new Date());
    if (bySlot[nowSlot]) lines.push('- 此刻通常处在「' + nowSlot + '」，TA 这个时段常用 ' + (appList[0] ? appList[0].k : '手机'));
    lines.push('说明：这些数据来自用户手机本地统计，可能不精确；把它当作了解用户的线索，不要逐条念出来。');
    return lines.join('\n');
  }

  /* ---------------- AI 注入：hook fetch ---------------- */
  function findCharForSystem(systemText) {
    // 用当前激活聊天的 settings 判断；system 里通常含角色名，做宽松匹配兜底
    var chat = null;
    if (state.activeChatId != null) {
      chat = (chatCache.list || []).filter(function (c) { return sameId(c.id, state.activeChatId); })[0] || null;
    }
    if (chat && isEnabled(chat)) return chat;
    // 兜底：从 system 文本里找已开启该开关的角色名
    var enabled = (chatCache.list || []).filter(function (c) { return !c.isGroup && isEnabled(c) && c.name; });
    for (var i = 0; i < enabled.length; i++) {
      if (systemText && String(systemText).indexOf(enabled[i].name) >= 0) return enabled[i];
    }
    return null;
  }
  function injectIntoSystem(systemText) {
    if (!systemText || typeof systemText !== 'string') return systemText;
    if (systemText.indexOf(MARK) >= 0) return systemText; // 已注入
    var chat = findCharForSystem(systemText);
    if (!chat) return systemText;
    var block = buildUsageBlock();
    if (!block) return systemText;
    return systemText + '\n\n' + block;
  }
  async function allChats(force) {
    var now = Date.now();
    if (!force && chatCache.list && now - chatCache.at < 2000) return chatCache.list;
    var list = [];
    try { if (window.db && window.db.chats) list = await window.db.chats.toArray(); } catch (e) { list = []; }
    chatCache.list = list; chatCache.at = now;
    return list;
  }
  async function adjustFetch(origFetch, input, init) {
    // OpenAI 兼容 /v1/chat/completions 与 Gemini :generateContent
    var isChat = false, sysIdx = -1, sysKey = null, payload = null;
    try {
      var urlStr = typeof input === 'string' ? input : (input && input.url) || '';
      var body = init && init.body;
      if (typeof body === 'string' && /messages|contents|system_instruction/.test(body)) {
        payload = JSON.parse(body);
        if (payload && Array.isArray(payload.messages)) {
          isChat = true;
          sysIdx = payload.messages.findIndex(function (m) { return m && m.role === 'system'; });
          sysKey = 'messages';
        } else if (payload && (payload.contents || payload.system_instruction)) {
          isChat = true; sysKey = 'gemini';
        }
      }
      // 导航首次调用可能还没缓存角色，先异步取一次（不阻塞太久）
      if (isChat && (!chatCache.list || !chatCache.list.length)) await allChats(true);
      if (!isChat) return null;
      if (sysKey === 'messages') {
        var cur = sysIdx >= 0 ? payload.messages[sysIdx].content : '';
        var next = injectIntoSystem(cur);
        if (next === cur) return null;
        if (sysIdx >= 0) payload.messages[sysIdx].content = next;
        else payload.messages.unshift({ role: 'system', content: next });
      } else if (sysKey === 'gemini') {
        var gcur = '';
        if (payload.system_instruction && payload.system_instruction.parts) {
          gcur = (payload.system_instruction.parts[0] || {}).text || '';
        }
        var gnext = injectIntoSystem(gcur);
        if (gnext === gcur) return null;
        payload.system_instruction = { parts: [{ text: gnext }] };
      } else return null;
      var init2 = Object.assign({}, init || {}, { body: JSON.stringify(payload) });
      return [input, init2];
    } catch (e) { return null; }
  }
  function installFetchHook() {
    if (window.__ausFetchHooked) return;
    var orig = window.fetch;
    if (typeof orig !== 'function') return;
    window.__ausFetchHooked = true;
    window.fetch = function (input, init) {
      var p = null, self = this, args = arguments;
      try { p = adjustFetch(orig, input, init); } catch (e) { p = null; }
      if (p && typeof p.then === 'function') {
        // v2.9.64：必须回放外层原始参数（input/init）；此前写成回调内的 arguments（=[null]），
        // 导致 adjustFetch 返回 null 时把请求发到相对路径 /null → 404，群聊等请求全挂。
        return p.then(function (arr) { return arr ? orig.apply(self, arr) : orig.apply(self, args); });
      }
      if (p) return orig.apply(this, p);
      return orig.apply(this, arguments);
    };
  }

  /* ---------------- 设置 UI ---------------- */
  function injectStyle() {
    if (el('aus-style')) return;
    var st = document.createElement('style');
    st.id = 'aus-style';
    st.textContent = [
      '#app-usage-sense-group{padding-top:12px;padding-bottom:12px;}',
      '#app-usage-sense-preview{margin-top:8px;font-size:12px;opacity:.7;line-height:1.6;}',
      '#phone-screen.dark-mode #app-usage-sense-preview{color:#a9adb8;}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }
  function injectUI() {
    if (el('app-usage-sense-group')) return true;
    var anchor = el('time-zone-group');
    if (!anchor || !anchor.parentNode) return false;
    var group = document.createElement('div');
    group.className = 'settings-item';
    group.id = 'app-usage-sense-group';
    group.innerHTML =
      '<div style="flex:1;min-width:0;padding-right:10px;">' +
        '<label style="margin-bottom:2px;display:block;">感知我的 App 使用</label>' +
        '<div class="settings-desc">开启后，TA 会知道你最近常用哪些 App、什么时段用、使用频率（仅对当前 char 生效，群聊不适用）</div>' +
        '<div id="app-usage-sense-preview"></div>' +
      '</div>' +
      '<label class="toggle-switch" style="margin:0;flex-shrink:0;">' +
        '<input type="checkbox" id="app-usage-sense-toggle"><span class="slider"></span>' +
      '</label>';
    anchor.parentNode.insertBefore(group, anchor.nextSibling);
    el('app-usage-sense-toggle').addEventListener('change', function () { updatePreview(state.editingChatObj); });
    return true;
  }
  function updatePreview(chat) {
    var pv = el('app-usage-sense-preview');
    if (!pv) return;
    if (!chat || chat.isGroup) { pv.textContent = chat && chat.isGroup ? '群聊不适用此功能。' : ''; return; }
    var tg = el('app-usage-sense-toggle');
    if (!tg || !tg.checked) { pv.textContent = '开启后，TA 会了解你的 App 使用习惯。'; return; }
    var block = buildUsageBlock();
    pv.textContent = block ? block.split('\n').slice(1, 4).join(' / ') : '还没有使用记录，用一会儿手机后就会形成画像。';
  }
  function syncUiFromChat(chat) {
    state.editingChatObj = chat || null;
    if (!injectUI()) return;
    var group = el('app-usage-sense-group');
    var tg = el('app-usage-sense-toggle');
    if (!tg) return;
    if (group) group.style.display = chat && chat.isGroup ? 'none' : '';
    tg.checked = !!chat && isEnabled(chat);
    updatePreview(chat);
  }

  /* ---------------- 反查正在编辑的 chat ---------------- */
  function screenFields() {
    var nameEl = el('chat-name-input'), origEl = el('ai-original-name-input');
    var personaEl = el('ai-persona'), myEl = el('my-persona');
    return {
      name: nameEl && nameEl.value ? nameEl.value.trim() : '',
      orig: origEl && origEl.value ? origEl.value.trim() : '',
      persona: personaEl && personaEl.value ? personaEl.value : '',
      myp: myEl && myEl.value ? myEl.value : ''
    };
  }
  function scoreChat(chat, f) {
    if (!chat) return 0;
    var s = chat.settings || {}, score = 0;
    if (f.persona && s.aiPersona === f.persona) score += 4;
    if (f.orig && chat.originalName === f.orig) score += 2;
    if (f.name && chat.name === f.name) score += 2;
    if (f.myp && s.myPersona === f.myp) score += 1;
    return score;
  }
  async function refreshEditingFromDom() {
    var chats = await allChats(true);
    var f = screenFields(), best = null, active = null;
    chats.forEach(function (c) {
      var sc = scoreChat(c, f);
      if (!best || sc > best.score) best = { chat: c, score: sc };
    });
    if (state.activeChatId != null) {
      active = chats.filter(function (c) { return sameId(c.id, state.activeChatId); })[0] || null;
    }
    var chat = null;
    if (active) {
      chat = (scoreChat(active, f) >= 2 || (best && best.score >= 2)) ? active : (best && best.score >= 2 ? best.chat : active);
    } else if (best && best.score >= 2) chat = best.chat;
    if (chat) { state.editingChatId = chat.id; if (!active || (best && best.score >= 2)) state.activeChatId = chat.id; }
    else state.editingChatId = null;
    syncUiFromChat(chat);
    return chat;
  }
  function onSettingsOpen() {
    injectStyle(); injectUI(); installDbHook();
    var tries = 0;
    (function attempt() {
      tries++;
      refreshEditingFromDom().then(function (chat) { if (!chat && tries < 3) setTimeout(attempt, 160); });
    })();
  }
  function captureSave() {
    var tg = el('app-usage-sense-toggle');
    if (!tg) return;
    var chatId = state.editingChatId;
    if (chatId == null && chatCache.list) {
      var m = screenFields();
      var best = null;
      chatCache.list.forEach(function (c) { var sc = scoreChat(c, m); if (!best || sc > best.score) best = { c: c, sc: sc }; });
      if (best && best.sc >= 2) chatId = best.c.id;
    }
    if (chatId == null) return;
    var token = ++state.saveSeq;
    state.pending = { chatId: chatId, enabled: !!tg.checked, token: token };
    setTimeout(function () { if (state.pending && state.pending.token === token) state.pending = null; }, 2500);
  }
  function installDbHook() {
    try {
      var tbl = window.db && window.db.chats;
      if (!tbl || tbl.__ausHooked) return;
      var origPut = tbl.put;
      if (typeof origPut !== 'function') return;
      tbl.put = function (obj) {
        try {
          if (obj && state.pending && sameId(obj.id, state.pending.chatId)) {
            var p = state.pending; state.pending = null;
            if (!obj.settings) obj.settings = {};
            obj.settings.enableAppUsageSense = !!p.enabled;
            state.editingChatId = obj.id; state.activeChatId = obj.id; chatCache.at = 0;
          }
        } catch (e) {}
        return origPut.apply(this, arguments);
      };
      tbl.__ausHooked = true;
    } catch (e) {}
  }
  function installDomHooks() {
    injectStyle(); injectUI(); installDbHook();
    var scr = el('chat-settings-screen');
    if (scr && window.MutationObserver) {
      var wasActive = scr.classList.contains('active');
      var mo = new MutationObserver(function () {
        var on = scr.classList.contains('active');
        if (on && !wasActive) onSettingsOpen();
        wasActive = on;
      });
      mo.observe(scr, { attributes: true, attributeFilter: ['class'] });
      if (wasActive) onSettingsOpen();
    }
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || typeof t.closest !== 'function') return;
      var item = t.closest('.chat-list-item[data-chat-id]');
      if (item) { var cid = item.getAttribute('data-chat-id'); if (cid) { state.activeChatId = cid; state.editingChatId = null; chatCache.at = 0; } return; }
      if (t.closest('#save-chat-settings-btn')) captureSave();
    }, true);
  }
  function hookShowScreen() {
    var tries = 0;
    (function attempt() {
      if (typeof window.showScreen === 'function' && !window.__ausScreenHooked) {
        var orig = window.showScreen;
        window.__ausScreenHooked = true;
        window.showScreen = function (id) {
          try { pushUse(friendlyName(id)); } catch (e) {}
          return orig.apply(this, arguments);
        };
        return;
      }
      if (tries++ < 40) setTimeout(attempt, 150);
    })();
  }

  /* ---------------- 启动 ---------------- */
  installFetchHook();
  hookShowScreen();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', installDomHooks);
  else installDomHooks();

  window.appUsageSense = {
    recordUse: pushUse,
    buildUsageBlock: buildUsageBlock,
    getLog: loadLog,
    _state: state,
    refreshEditingFromDom: refreshEditingFromDom
  };
})();
