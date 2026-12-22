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

  var V = '20261222a';
  var state = { chatId: null, name: '', timer: null, last: '' };

  function el(id) { return document.getElementById(id); }
  function nowHM() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function clean(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

  /* 从顶栏标题 + db 找到当前会话（复用 role-time-sense 记录的 activeChatId 优先） */
  async function currentChat() {
    var id = null;
    try { id = window.roleTimeSense && window.roleTimeSense._state && window.roleTimeSense._state.activeChatId; } catch (e) {}
    var list = [];
    try { if (window.db && window.db.chats) list = await window.db.chats.toArray(); } catch (e) {}
    if (id != null) {
      var hit = list.filter(function (c) { return String(c.id) === String(id); })[0];
      if (hit) return hit;
    }
    var name = clean((el('chat-header-title') || {}).textContent || '');
    if (!name || name === '聊天对象') return null;
    return list.filter(function (c) { return clean(c.name || c.originalName) === name; })[0] || null;
  }

  /* 生成状态文案：此刻站点 + 下一站；群聊取全员摘要 */
  function statusText(chat) {
    if (!chat || !window.LifeSchedule) return '';
    var profiles = [];
    try {
      // 通过公开的 senseBlock 拿不到结构化数据；直接读 localStorage 档案
      var o = JSON.parse(localStorage.getItem('ovo330_life_schedule_v1') || '{}');
      var all = o.profiles || {};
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
        o = JSON.parse(localStorage.getItem('ovo330_life_schedule_v1') || '{}');
        all = o.profiles || {};
        // 下一拍再刷一次，确保文案用的是刚生成的时间线
        setTimeout(refresh, 120);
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
        return parts.length ? '此刻 ' + parts.slice(0, 3).join(' / ') + (parts.length > 3 ? ' 等' + parts.length + '人' : '') : '';
      }
      var id = 'ls_char:' + String(chat.id);
      var p = all[id] || (chat.name ? all['ls_char:' + String(chat.name)] : null);
      if (!p) return '';
      var cur = stationAt(p);
      if (!cur) return '';
      var next = nextStation(p);
      var place = (cur.place || '').split('·')[0];
      var doing = (cur.doing || '').slice(0, 12);
      var txt = '此刻 ' + place + ' · ' + doing;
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
    box.classList.remove('busy');
  }

  function install() {
    if (state.timer) return;
    state.timer = setInterval(refresh, 30000); // 每 30 秒 + 事件触发
    // 打开会话 / 切换 tab / 状态栏被主脚本改写后，用微任务补刷
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || typeof t.closest !== 'function') return;
      if (t.closest('.chat-list-item') || t.closest('#back-to-list-btn') || t.closest('.ls-char')) {
        setTimeout(refresh, 400);
      }
    }, true);
    // 监听标题变化：主脚本写完标题后立刻刷新
    var title = el('chat-header-title');
    if (title && window.MutationObserver) {
      var mo = new MutationObserver(function () { setTimeout(refresh, 120); });
      mo.observe(title, { childList: true, characterData: true, subtree: true });
    }
    refresh();
  }

  window.chatStatusSense = { refresh: refresh, VERSION: V, statusText: statusText };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
})();
