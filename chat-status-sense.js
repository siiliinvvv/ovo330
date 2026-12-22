/* ==================================================================
 * chat-status-sense.js —— 聊天顶栏状态栏「跟随生活地图日程实时刷新」
 * v2.9.51 / 2026-12-22
 *
 * 需求：聊天界面顶部栏角色名字下面的状态栏（#chat-header-status .status-text）
 *       要根据角色自己的生活地图时间线实时刷新——显示此刻在做什么、下一站是什么，
 *       并按分钟级推进；用户问「你现在在做什么」时 AI 的回答也能一致。
 *
 * 设计：
 *   · 只拦截/接管状态栏的「文案」，不碰主脚本的显示/隐藏逻辑（群聊仍可隐藏）。
 *   · 每条消息、打开会话、切换主题、每分钟 tick 都会重算一次。
 *   · 数据源：window.LifeSchedule（本地日程档案 + 城市天气），不额外请求网络。
 *   · 若日程数据还没生成，则回退到主脚本原本写入的文案（如「在线」），不制造空白。
 * ================================================================== */
(function () {
  'use strict';
  if (window.__chatStatusSenseLoaded) return;
  window.__chatStatusSenseLoaded = true;

  var V = '20261222c';
  // v2.9.52 性能：加会话缓存 + 档案缓存 + refresh 节流，避免每次点击/标题变化
  // 都全表读 IndexedDB 并重复 JSON.parse 同一份档案。
  var state = {
    chatId: null, name: '', timer: null, last: '',
    _chatCache: null, _chatCacheId: null, _chatCacheAt: 0,
    _allCache: null, _allCacheAt: 0, _lastRun: 0, _throttleT: null
  };
  var CHAT_TTL = 4000, ALL_TTL = 4000, THROTTLE_MS = 700, TICK_MS = 60000;

  function el(id) { return document.getElementById(id); }
  function nowHM() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function clean(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

  /* 从顶栏标题 + db 找到当前会话（复用 role-time-sense 记录的 activeChatId 优先）
   * v2.9.52：同一会话 4 秒内直接复用缓存，不再每次全表 toArray。 */
  async function currentChat() {
    var id = null;
    try { id = window.roleTimeSense && window.roleTimeSense._state && window.roleTimeSense._state.activeChatId; } catch (e) {}
    var name = clean((el('chat-header-title') || {}).textContent || '');
    var key = (id != null ? 'id:' + id : 'name:' + name);
    var now = Date.now();
    if (state._chatCache && state._chatCacheId === key && (now - state._chatCacheAt) < CHAT_TTL) {
      return state._chatCache;
    }
    var list = [];
    try { if (window.db && window.db.chats) list = await window.db.chats.toArray(); } catch (e) {}
    var hit = null;
    if (id != null) hit = list.filter(function (c) { return String(c.id) === String(id); })[0];
    if (!hit && name && name !== '聊天对象') {
      hit = list.filter(function (c) { return clean(c.name || c.originalName) === name; })[0];
    }
    state._chatCache = hit || null;
    state._chatCacheId = key;
    state._chatCacheAt = now;
    return state._chatCache;
  }

  /* v2.9.52：档案 JSON.parse 缓存，同一份原始串 4 秒内复用解析结果 */
  function loadAll() {
    var raw = localStorage.getItem('ovo330_life_schedule_v1') || '{}';
    var now = Date.now();
    if (state._allCache && state._allCacheRaw === raw && (now - state._allCacheAt) < ALL_TTL) {
      return state._allCache;
    }
    var o;
    try { o = JSON.parse(raw); } catch (e) { o = {}; }
    state._allCache = o.profiles || {};
    state._allCacheRaw = raw;
    state._allCacheAt = now;
    return state._allCache;
  }
  function invalidateAll() { state._allCache = null; state._allCacheRaw = null; state._allCacheAt = 0; }

  /* 生成状态文案：此刻站点 + 下一站；群聊取全员摘要 */
  function statusText(chat) {
    if (!chat || !window.LifeSchedule) return '';
    var profiles = [];
    try {
      // v2.9.52：用缓存的档案解析结果，避免每次刷新重复 JSON.parse
      var all = loadAll();
      // 首次打开某会话时还没有日程档案：借 senseBlock 即时按人设生成并落盘，
      // 这样顶栏状态与 AI 的「自我感应」用的是同一份时间线，不会各说各话。
      var missing = false;
      if (chat.isGroup && Array.isArray(chat.members)) {
        missing = chat.members.some(function (m, i) {
          if (!m) return false;
          var refId = m.id != null ? m.id : (m.npcId != null ? m.npcId : i);
          return !all['ls_gm:' + String(chat.id) + ':' + String(refId)];
        });
      } else {
        missing = !all['ls_char:' + String(chat.id)] && !all['ls_char:' + String(chat.name)];
      }
      if (missing) {
        window.LifeSchedule.senseBlock(chat);
        invalidateAll();
        all = loadAll();
        // v2.9.52：不再 setTimeout(refresh,120) 造成额外刷新；节流会合并在下一拍统一刷新
      }
      if (chat.isGroup && Array.isArray(chat.members)) {
        chat.members.forEach(function (m, i) {
          if (!m) return;
          var refId = m.id != null ? m.id : (m.npcId != null ? m.npcId : i);
          var p = all['ls_gm:' + String(chat.id) + ':' + String(refId)];
          if (p) profiles.push({ name: m.name || m.originalName || '', p: p });
        });
        if (!profiles.length) return '';
        var parts = [];
        profiles.forEach(function (x) {
          var st = stationAt(x.p);
          if (st) parts.push(x.name + '·' + (st.place || '').split('·')[0]);
        });
        // v2.9.53：群聊最多列 2 人，避免长串折行遮挡顶部按钮
        return parts.length ? '此刻 ' + parts.slice(0, 2).join(' / ') + (parts.length > 2 ? ' 等' + parts.length + '人' : '') : '';
      }
      var id = 'ls_char:' + String(chat.id);
      var p = all[id] || (chat.name ? all['ls_char:' + String(chat.name)] : null);
      if (!p) return '';
      var cur = stationAt(p);
      if (!cur) return '';
      var next = nextStation(p);
      var place = (cur.place || '').split('·')[0];
      // v2.9.53：顶栏状态只留「此刻地点 + 下一站」，不再拼整句 doing。
      // 原来的「此刻 宠物店·蹲在橱窗前看了半天那只橘猫 → 17:30 健身房」太长，
      // 在窄屏会折成两行、横跨顶栏遮挡返回键与按钮，导致误触。
      var txt = '此刻 ' + place;
      if (next) txt += ' → ' + (next.time || '') + ' ' + (next.place || '').split('·')[0];
      return txt;
    } catch (e) { return ''; }
  }

  function stationAt(p) {
    var st = Array.isArray(p && p.stations) ? p.stations : [], now = nowHM(), cur = null;
    st.forEach(function (s) { if (String(s.time || '') <= now) cur = s; });
    return cur;
  }
  function nextStation(p) {
    var st = Array.isArray(p && p.stations) ? p.stations : [], now = nowHM();
    for (var i = 0; i < st.length; i++) if (String(st[i].time || '') > now) return st[i];
    return null;
  }

  async function refresh() {
    var scr = el('chat-interface-screen');
    if (!scr || !scr.classList.contains('active')) return;
    var box = el('chat-header-status');
    if (!box) return;
    var txtEl = box.querySelector('.status-text');
    if (!txtEl) return;
    var chat = await currentChat();
    var txt = statusText(chat);
    if (!txt) return; // 没有日程数据：保留主脚本原文案
    if (txt !== state.last) {
      txtEl.textContent = txt;
      txtEl.title = txt;
      state.last = txt;
    }
    // v2.9.53：双保险——即使旧 CSS 缓存未刷新，也用行内样式保证状态栏不接收点击，
    // 避免长文案（或群聊摘要）盖住返回键/功能键造成误触。
    box.style.pointerEvents = 'none';
    txtEl.style.pointerEvents = 'none';
    box.classList.remove('busy');
  }

  /* v2.9.52：节流包装——THROTTLE_MS 内的多次触发合并为一次，
   * 保证标题 MutationObserver + click + 定时器叠加时也只跑一次。 */
  function throttled() {
    var now = Date.now();
    var wait = THROTTLE_MS - (now - state._lastRun);
    if (wait <= 0) {
      state._lastRun = now;
      refresh();
      return;
    }
    if (state._throttleT) clearTimeout(state._throttleT);
    state._throttleT = setTimeout(function () {
      state._throttleT = null;
      state._lastRun = Date.now();
      refresh();
    }, wait);
  }

  function install() {
    if (state.timer) return;
    state.timer = setInterval(throttled, TICK_MS); // v2.9.52：60 秒 + 事件触发（原 30 秒）
    // 打开会话 / 切换 tab / 状态栏被主脚本改写后，用节流补刷
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || typeof t.closest !== 'function') return;
      if (t.closest('.chat-list-item') || t.closest('#back-to-list-btn') || t.closest('.ls-char')) {
        throttled();
      }
    }, true);
    // 监听标题变化：主脚本写完标题后节流刷新（不再每次 setTimeout 独立触发）
    var title = el('chat-header-title');
    if (title && window.MutationObserver) {
      var mo = new MutationObserver(throttled);
      mo.observe(title, { childList: true, characterData: true, subtree: true });
    }
    refresh();
  }

  window.chatStatusSense = { refresh: refresh, VERSION: V, statusText: statusText };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
})();
