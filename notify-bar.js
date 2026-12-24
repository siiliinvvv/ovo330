/* ==================================================================
 * notify-bar.js —— 轻量顶部通知条 + 未读角标 v2.9.68
 *
 * 角色发来新消息（chat.unreadCount 增加）时，在手机顶部弹出一条 iOS 风格横幅：
 *   · 头像 + 角色名 + 消息摘要（群聊带发言人）+ 未读条数
 *   · 4.8 秒自动收起；同一会话连发消息则原地更新；不同会话排队依次弹出
 *   · 点击横幅：收起并跳进对应聊天（走「消息列表 → 点开该会话」的真实路径，未读随之清零）
 * 未读角标：
 *   · 桌面「消息」图标右上角显示总未读数（>99 显示 99+），随 db 轮询实时刷新
 *   · 聊天列表项的 .unread-count 若主脚本刷新不及时，也会按 db 兜底对齐
 * 说明：不依赖主脚本内部函数，只读 db.chats（Dexie）与公开 UI；无浏览器权限弹窗。
 * ================================================================== */
(function () {
  'use strict';
  if (window.__notifyBarLoaded) return;
  window.__notifyBarLoaded = true;

  var V = '20261224a';
  var POLL_MS = 1200;
  var SHOW_MS = 4800;
  var state = {
    baselines: {}, ready: false, queue: [], showing: null, showingNode: null,
    hideTimer: null, lastTotal: -1
  };

  function el(id) { return document.getElementById(id); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function clean(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function escAttr(s) { return String(s == null ? '' : s).replace(/"/g, '&quot;'); }

  /* ---------------- 消息摘要 / 头像 ---------------- */
  function lastVisibleMsg(chat) {
    var h = Array.isArray(chat && chat.history) ? chat.history : [];
    for (var i = h.length - 1; i >= 0; i--) {
      var m = h[i]; if (!m) continue;
      if (m.role === 'system' || m.isHidden) continue;
      return m;
    }
    return null;
  }
  function previewOf(chat) {
    var h = Array.isArray(chat && chat.history) ? chat.history : [];
    for (var i = h.length - 1; i >= 0; i--) {
      var m = h[i]; if (!m) continue;
      if (m.role === 'system' || m.isHidden) continue;
      var type = m.type || '';
      if (type === 'ai_image' || type === 'image') return '[图片]';
      if (type === 'sticker') return '[表情]';
      if (type === 'transfer') return '[转账]';
      if (type === 'red_packet') return '[红包]';
      if (type === 'voice' || type === 'audio') return '[语音]';
      if (type === 'call' || type === 'video_call') return '[通话]';
      var c = clean(m.content || m.text || '');
      if (!c) continue;
      c = c.replace(/<[^>]+>/g, ' ').replace(/\[CQ:[^\]]+\]/g, '').replace(/\s+/g, ' ').trim();
      if (!c) continue;
      return c.length > 46 ? c.slice(0, 46) + '…' : c;
    }
    return '发来一条新消息';
  }
  function avatarOf(chat) {
    var s = (chat && chat.settings) || {};
    return chat && chat.isGroup ? (s.groupAvatar || '') : (s.aiAvatar || s.avatar || '');
  }

  /* ---------------- 通知条渲染 ---------------- */
  function ensureStack() {
    var st = el('nb-stack');
    if (st && document.body.contains(st)) return st;
    var host = el('phone-screen') || document.body;
    st = document.createElement('div');
    st.id = 'nb-stack';
    st.setAttribute('aria-live', 'polite');
    host.appendChild(st);
    return st;
  }
  function fillNode(node, item) {
    var av = node.querySelector('.nb-avatar'), img = av.querySelector('img'), ini = av.querySelector('.nb-initial');
    var name = item.name || '新消息';
    ini.textContent = Array.from(name)[0] || '新';
    if (item.avatar) {
      img.onload = function () { img.style.display = ''; };
      img.onerror = function () { img.style.display = 'none'; };
      img.src = item.avatar;
    } else {
      img.style.display = 'none';
    }
    node.querySelector('.nb-name').textContent = name;
    node.querySelector('.nb-text').textContent = item.text || '发来一条新消息';
    var ce = node.querySelector('.nb-count');
    if (item.count > 1) { ce.textContent = item.count > 99 ? '99+' : String(item.count); ce.style.display = 'inline-flex'; }
    else { ce.style.display = 'none'; }
  }
  function enqueue(item) {
    var cur = state.showing;
    if (cur && String(cur.chatId) === String(item.chatId)) {
      cur.name = item.name; cur.avatar = item.avatar || cur.avatar; cur.text = item.text; cur.count = item.count;
      if (state.showingNode) fillNode(state.showingNode, cur);
      resetTimer();
      return;
    }
    for (var i = 0; i < state.queue.length; i++) {
      if (String(state.queue[i].chatId) === String(item.chatId)) { state.queue[i] = item; return; }
    }
    state.queue.push(item);
    if (state.queue.length > 4) state.queue = state.queue.slice(-4);
    if (!state.showing) showNext();
  }
  function showNext() {
    var item = state.queue.shift();
    if (!item) return;
    var st = ensureStack();
    var node = document.createElement('div');
    node.className = 'nb-banner';
    node.setAttribute('data-chat-id', String(item.chatId));
    node.setAttribute('role', 'button');
    node.innerHTML = '<div class="nb-avatar"><span class="nb-initial"></span><img alt="" decoding="async"></div>' +
      '<div class="nb-main"><div class="nb-head"><span class="nb-name"></span><span class="nb-time">现在</span><span class="nb-count"></span></div>' +
      '<div class="nb-text"></div></div><div class="nb-chev">›</div>';
    node._item = item;
    node.addEventListener('click', function () {
      var id = item.chatId;
      dismissCurrent(true);
      openChat(id);
    });
    st.appendChild(node);
    state.showing = item;
    state.showingNode = node;
    fillNode(node, item);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { try { node.classList.add('nb-in'); } catch (e) {} });
    });
    resetTimer();
  }
  function resetTimer() {
    if (state.hideTimer) clearTimeout(state.hideTimer);
    state.hideTimer = setTimeout(function () { dismissCurrent(false); }, SHOW_MS);
  }
  function dismissCurrent(instant) {
    if (!state.showing) return;
    var node = state.showingNode;
    state.showing = null; state.showingNode = null;
    if (state.hideTimer) { clearTimeout(state.hideTimer); state.hideTimer = null; }
    if (node) {
      node.classList.remove('nb-in');
      node.classList.add('nb-out');
      setTimeout(function () { try { node.remove(); } catch (e) {} }, instant ? 0 : 260);
    }
    if (state.queue.length) setTimeout(showNext, instant ? 80 : 300);
  }

  /* ---------------- 跳进聊天 ---------------- */
  function currentActiveChatId() {
    try {
      var id = window.roleTimeSense && window.roleTimeSense._state && window.roleTimeSense._state.activeChatId;
      if (id != null && id !== '') return id;
    } catch (e) {}
    return null;
  }
  function openChat(chatId) {
    try {
      if (typeof window.showScreen !== 'function') return;
      var scr = el('chat-interface-screen');
      if (scr && scr.classList.contains('active') && String(currentActiveChatId()) === String(chatId)) return;
      window.showScreen('chat-list-screen');
      var tries = 0;
      var sel = '.chat-list-item[data-chat-id="' + String(chatId).replace(/"/g, '\\"') + '"]';
      (function seek() {
        var item = document.querySelector('#chat-list ' + sel) || document.querySelector(sel);
        if (item) {
          // 主脚本把打开会话的点击监听绑在 .info 上（不是整个 .chat-list-item）
          var target = item.querySelector('.info') || item;
          try { target.click(); } catch (e) {}
          scheduleClear(chatId);
          return;
        }
        if (++tries < 45) setTimeout(seek, 100);
        else fallbackClear(chatId);
      })();
    } catch (e) {}
  }
  // 点击通知条进入聊天后，若主脚本因内存未同步没清零未读，这里按 db 兜底清零
  function scheduleClear(chatId) {
    setTimeout(async function () {
      try {
        var scr = el('chat-interface-screen');
        if (!scr || !scr.classList.contains('active')) return;
        if (String(currentActiveChatId()) !== String(chatId)) return;
        if (!window.db || !window.db.chats) return;
        var all = await window.db.chats.toArray();
        var c = (all || []).filter(function (x) { return String(x.id) === String(chatId); })[0];
        if (c && c.unreadCount) {
          c.unreadCount = 0;
          await window.db.chats.put(c);
          tick();
        }
      } catch (e) {}
    }, 900);
  }
  async function fallbackClear(chatId) {
    try {
      if (!window.db || !window.db.chats) return;
      var all = await window.db.chats.toArray();
      var c = (all || []).filter(function (x) { return String(x.id) === String(chatId); })[0];
      if (c && c.unreadCount) { c.unreadCount = 0; await window.db.chats.put(c); }
      if (window.NotifyBar && typeof window.NotifyBar._tick === 'function') window.NotifyBar._tick();
    } catch (e) {}
  }

  /* ---------------- 轮询 db.chats：发现未读增加 → 弹通知；同步角标 ---------------- */
  function isViewing(chatId) {
    var scr = el('chat-interface-screen');
    if (!scr || !scr.classList.contains('active')) return false;
    if (document.visibilityState === 'hidden') return false;
    return String(currentActiveChatId()) === String(chatId);
  }
  function onIncoming(chat) {
    var id = String(chat.id);
    if (isViewing(id)) return;
    var name = chat.name || (chat.isGroup ? '群聊' : '新消息');
    var text = previewOf(chat);
    var last = lastVisibleMsg(chat);
    if (chat.isGroup && last && last.senderName && last.role !== 'user') text = last.senderName + '：' + text;
    enqueue({ chatId: id, name: name, avatar: avatarOf(chat), text: text, count: Math.max(1, Number(chat.unreadCount) || 1) });
  }
  function syncBadges(chats, map) {
    var total = 0;
    chats.forEach(function (c) { if (c && c.unreadCount > 0) total += Number(c.unreadCount) || 0; });
    // 1) 桌面「消息」图标总未读角标
    var icon = el('desktop-chat-icon');
    if (icon) {
      var b = el('nb-chat-badge');
      if (!b) { b = document.createElement('span'); b.id = 'nb-chat-badge'; b.className = 'nb-dot-badge'; icon.appendChild(b); }
      if (total > 0) {
        var txt = total > 99 ? '99+' : String(total);
        if (b.textContent !== txt) b.textContent = txt;
        if (b.style.display === 'none' || !b.style.display) b.style.display = 'inline-flex';
        if (state.lastTotal !== total) {
          b.classList.remove('nb-pop'); void b.offsetWidth; b.classList.add('nb-pop');
        }
      } else if (b.style.display !== 'none') {
        b.style.display = 'none';
      }
    }
    state.lastTotal = total;
    // 2) 聊天列表项未读角标：与 db 对齐（主脚本刷新不及时时兜底）
    try {
      var items = document.querySelectorAll('#chat-list .chat-list-item');
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var cid = it && it.dataset ? it.dataset.chatId : null;
        if (cid == null) continue;
        var c = map[String(cid)];
        if (!c) continue;
        var n = Math.max(0, Number(c.unreadCount) || 0);
        var uc = it.querySelector('.unread-count');
        if (!uc) continue;
        if (n > 0) {
          var t = n > 99 ? '99+' : String(n);
          if (uc.textContent !== t) uc.textContent = t;
          if (uc.style.display === 'none') uc.style.display = 'inline-flex';
        } else if (uc.style.display !== 'none') {
          uc.style.display = 'none';
        }
      }
    } catch (e) {}
  }
  async function tick() {
    try {
      if (!window.db || !window.db.chats) return;
      var chats = await window.db.chats.toArray();
      if (!Array.isArray(chats)) return;
      var map = {};
      chats.forEach(function (c) { if (c && c.id != null) map[String(c.id)] = c; });
      if (!state.ready) {
        state.ready = true;
        chats.forEach(function (c) { if (c && c.id != null) state.baselines[String(c.id)] = Math.max(0, Number(c.unreadCount) || 0); });
        syncBadges(chats, map);
        return;
      }
      chats.forEach(function (c) {
        if (!c || c.id == null) return;
        var id = String(c.id), cur = Math.max(0, Number(c.unreadCount) || 0);
        if (!(id in state.baselines)) { state.baselines[id] = cur; return; }
        var prev = state.baselines[id];
        if (cur > prev) {
          state.baselines[id] = cur;
          onIncoming(c);
        } else {
          state.baselines[id] = cur;
        }
      });
      syncBadges(chats, map);
    } catch (e) {}
  }

  function boot() {
    try { ensureStack(); } catch (e) {}
    tick();
    setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
    // 点击聊天列表项后，稍后同步一次角标（主脚本刚清零未读）
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.closest && t.closest('.chat-list-item')) setTimeout(tick, 350);
    }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 800); });
  else setTimeout(boot, 800);

  window.NotifyBar = { VERSION: V, openChat: openChat, _tick: tick, _preview: previewOf, _dismiss: dismissCurrent };
})();
