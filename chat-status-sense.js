/* ==================================================================
 * chat-status-sense.js —— 私聊顶栏状态「实时跟随日程 + 聊天内容」v2.9.68
 *
 * 需求：
 *   1. 私聊顶部栏角色名字下的状态栏（#chat-header-status .status-text）
 *      要根据实际情况（日程、聊天内容等）及时更新，且**不能长于 15 个字**；
 *   2. 「心声」(chat.heartfeltVoice) 不能长于 150 个字；
 *   3. 群聊仍隐藏状态栏，不处理。
 *
 * 做法：
 *   · 状态来源优先级：
 *       a) AI 通过 update_status 指令刚更新过的短状态（25 分钟内，chat.status.text）——反映聊天内容；
 *       b) 当前时刻的生活日程站点（LifeSchedule 档案）压缩成一句 ≤15 字的短状态（如「在画室忙创作」）；
 *       c) 兜底保留原状态并裁到 15 字。
 *   · 及时刷新：监听消息列表新增 / 状态文字变化 / 切会话 / 标题变化，15 秒定时 tick。
 *   · 心声上限：拦截 db.chats.put / bulkPut / update，写入前把 heartfeltVoice 与
 *     thoughtsHistory[].heartfeltVoice 截到 ≤150 字；并守护档案页的 #profile-heartfelt-voice 显示。
 *   · 提示词约束：fetch 拦截里给含 update_thoughts 的 system 提示追加「状态 ≤15 字 / 心声 ≤150 字」。
 * ================================================================== */
(function () {
  'use strict';
  if (window.__chatStatusSenseLoaded) return;
  window.__chatStatusSenseLoaded = true;

  var V = '20261224b';
  var LIMIT_STATUS = 15;
  var LIMIT_HEART = 150;
  var key = 'ovo330_life_schedule_v1';
  var state = {
    chatId: null, name: '', timer: null, last: '',
    _chatCache: null, _chatCacheId: null, _chatCacheAt: 0,
    _allCache: null, _allCacheRaw: null, _allCacheAt: 0,
    _lastRun: 0, _throttleT: null, _chatT: null
  };
  var CHAT_TTL = 1500, ALL_TTL = 4000, THROTTLE_MS = 700, TICK_MS = 15000;
  var STATUS_FRESH_MS = 25 * 60 * 1000;

  function el(id) { return document.getElementById(id); }
  function nowHM() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function clean(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function charLen(s) { return Array.from(String(s == null ? '' : s)).length; }
  /* 按字符数截断（把代理对当 1 个字），超长时留 「…」 仍不超过 max */
  function clipChars(s, max) {
    var a = Array.from(String(s == null ? '' : s).replace(/\s+/g, ' ').trim());
    if (a.length <= max) return a.join('');
    return a.slice(0, Math.max(0, max - 1)).join('').replace(/[，,。；;、\s]+$/g, '') + '…';
  }

  /* ---------------- 当前会话 ---------------- */
  async function currentChat() {
    var id = null;
    try { id = window.roleTimeSense && window.roleTimeSense._state && window.roleTimeSense._state.activeChatId; } catch (e) {}
    var name = clean((el('chat-header-title') || {}).textContent || '');
    var k = (id != null ? 'id:' + id : 'name:' + name);
    var now = Date.now();
    if (state._chatCache && state._chatCacheId === k && (now - state._chatCacheAt) < CHAT_TTL) {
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
    state._chatCacheId = k;
    state._chatCacheAt = now;
    return state._chatCache;
  }
  function invalidateChat() {
    state._chatCache = null;
    state._chatCacheId = null;
    state._chatCacheAt = 0;
  }

  function loadAll() {
    var raw = localStorage.getItem(key) || '{}';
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

  function stationAt(p) {
    var st = Array.isArray(p && p.stations) ? p.stations : [], now = nowHM(), cur = null;
    st.forEach(function (s) { if (String(s.time || '') <= now) cur = s; });
    return cur;
  }

  /* 把日程站点压成一句 ≤15 字的短状态 */
  function actionWord(doing, time, place) {
    var t = String(doing || '');
    if (/睡|被窝|床头灯|被子|打盹|午休|眯了/.test(t)) return time < '11:00' ? '刚醒' : '准备睡';
    if (/地铁|公交|站台|等车|刷卡|通勤|车厢|路上/.test(t)) return '通勤路上';
    if (/跑步|健身|拉伸|哑铃|瑜伽|游泳|运动|薄汗|举铁|锻炼/.test(t)) return '运动健身';
    if (/咖啡|拿铁|喝茶|茶水间|泡了杯|热茶/.test(t)) return '喝点东西';
    if (/吃|餐|饭|碗|外卖|夜宵|菜|面|火锅|烧烤|早餐|午餐|晚餐|啃|热汤|小馆/.test(t)) return '吃饭';
    if (/画|稿|设计|旋律|编曲|录音|摄影|画纸|颜料|习题|写生/.test(t)) return '忙创作';
    if (/课|讲义|笔记|作业|复习|考试|板书|自习|教室/.test(t)) return '学习';
    if (/工位|代码|接口|开会|会议|报表|待办|需求|后台|监控|办公|方案|客户/.test(t)) return '忙工作';
    if (/书|阅读|翻书|杂志/.test(t)) return '看书';
    if (/猫|狗|宠物|遛狗|铲屎/.test(t)) return '陪宠物';
    if (/散步|湖边|长椅|走走|花坛|归鸟/.test(t)) return '散步';
    if (/电影|影院|追剧|放映/.test(t)) return '看电影';
    if (/游戏|电玩|主机|开黑/.test(t)) return '打游戏';
    if (/买|逛|超市|货架|市场|挑|生鲜|购物/.test(t)) return '逛超市';
    return '';
  }
  function stationStatus(st) {
    if (!st) return '';
    var place = String(st.place || '').split('·')[0].trim();
    var time = String(st.time || '12:00');
    var act = actionWord(st.doing, time, place);
    if (!place) return act || '';
    if (/^家$/.test(place)) {
      if (act === '刚醒' || act === '准备睡') return clipChars(act, LIMIT_STATUS);
      return clipChars('在家' + (act || '歇着'), LIMIT_STATUS);
    }
    return clipChars('在' + place + (act || ''), LIMIT_STATUS);
  }

  /* 返回 { text, busy } */
  function statusInfo(chat) {
    if (!chat || chat.isGroup) return { text: '', busy: false };
    // v2.9.68：角色刚在聊天里说出的实时位置（ChatLiveSync，55 分钟内有效）最优先，
    // 避免「聊天说在超市、顶栏却显示日程里的小馆子」这种打架
    try {
      if (window.ChatLiveSync && typeof window.ChatLiveSync.get === 'function') {
        var live = window.ChatLiveSync.get(chat.id);
        if (live && live.text) return { text: clipChars(live.text, LIMIT_STATUS), busy: false };
      }
    } catch (e) {}
    var st = chat.status || {};
    var aiText = clean(st.text || '');
    var fresh = !!(st.lastUpdate && (Date.now() - Number(st.lastUpdate) < STATUS_FRESH_MS));
    var generic = !aiText || /^(在线|离线|未知)$/.test(aiText);
    if (fresh && !generic) {
      return { text: clipChars(aiText, LIMIT_STATUS), busy: !!st.isBusy };
    }
    // 日程优先（此刻在做什么）
    try {
      if (window.LifeSchedule) {
        var all = loadAll();
        var pid = 'ls_char:' + String(chat.id);
        var p = all[pid] || (chat.name ? all['ls_char:' + chat.name] : null);
        if (!p && chat.name) {
          // 还没生成日程：借 senseBlock 即时生成一份并落盘
          try {
            if (typeof window.LifeSchedule.senseBlock === 'function') {
              window.LifeSchedule.senseBlock(chat);
              invalidateAll();
              all = loadAll();
              p = all[pid] || all['ls_char:' + chat.name];
            }
          } catch (e2) {}
        }
        if (p) {
          var cur = stationAt(p);
          var t = stationStatus(cur);
          if (t) return { text: t, busy: false };
        }
      }
    } catch (e) {}
    if (aiText) return { text: clipChars(aiText, LIMIT_STATUS), busy: !!st.isBusy };
    return { text: '在线', busy: false };
  }

  function statusText(chat) {
    return statusInfo(chat).text;
  }

  async function refresh() {
    var scr = el('chat-interface-screen');
    if (!scr || !scr.classList.contains('active')) return;
    var box = el('chat-header-status');
    if (!box) return;
    var txtEl = box.querySelector('.status-text');
    if (!txtEl) return;
    var chat = await currentChat();
    if (!chat || chat.isGroup) return;
    var info = statusInfo(chat);
    var txt = info.text;
    if (!txt) return;
    if (txt !== state.last || txtEl.textContent !== txt) {
      txtEl.textContent = txt;
      txtEl.title = txt;
      state.last = txt;
    }
    box.style.pointerEvents = 'none';
    txtEl.style.pointerEvents = 'none';
    // 原来固定移除 busy 会让「正在忙/输入」动画消失：按状态同步
    box.classList.toggle('busy', !!info.busy);
  }

  function throttled(delay) {
    var now = Date.now();
    var wait = (delay != null ? delay : THROTTLE_MS) - (now - state._lastRun);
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
  function soonRefresh(ms) {
    if (state._chatT) clearTimeout(state._chatT);
    state._chatT = setTimeout(function () {
      state._chatT = null;
      invalidateChat();
      throttled(0);
    }, ms == null ? 350 : ms);
  }

  /* ---------------- 心声 ≤150 字 ---------------- */
  function capHeart(s) {
    if (typeof s !== 'string') return s;
    if (charLen(s) <= LIMIT_HEART) return s;
    return clipChars(s, LIMIT_HEART);
  }
  function capChat(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    try {
      if (typeof obj.heartfeltVoice === 'string') obj.heartfeltVoice = capHeart(obj.heartfeltVoice);
      if (Array.isArray(obj.thoughtsHistory)) {
        for (var i = 0; i < obj.thoughtsHistory.length; i++) {
          var h = obj.thoughtsHistory[i];
          if (h && typeof h.heartfeltVoice === 'string') h.heartfeltVoice = capHeart(h.heartfeltVoice);
        }
      }
    } catch (e) {}
    return obj;
  }
  function hookDb() {
    try {
      var db = window.db;
      if (!db || !db.chats) return false;
      var tbl = db.chats;
      if (tbl.__csHeartHooked) return true;
      ['put', 'bulkPut', 'add', 'update'].forEach(function (fn) {
        var orig = tbl[fn];
        if (typeof orig !== 'function') return;
        tbl[fn] = function (a, b) {
          try {
            if (fn === 'bulkPut' || fn === 'add') {
              if (Array.isArray(a)) a.forEach(capChat); else capChat(a);
            } else if (fn === 'update') {
              if (typeof a === 'object' && a) capChat(a);
              if (b && typeof b === 'object') capChat(b);
            } else {
              capChat(a);
            }
          } catch (e) {}
          return orig.apply(this, arguments);
        };
      });
      tbl.__csHeartHooked = true;
      return true;
    } catch (e) { return false; }
  }
  function guardHeartDom() {
    var node = el('profile-heartfelt-voice');
    if (!node) return;
    var fix = function () {
      var t = node.textContent || '';
      if (charLen(t) > LIMIT_HEART) node.textContent = capHeart(t);
    };
    fix();
    try {
      if (window.MutationObserver && !node.__csHObs) {
        var mo = new MutationObserver(fix);
        mo.observe(node, { childList: true, characterData: true, subtree: true });
        node.__csHObs = true;
      }
    } catch (e) {}
  }

  /* ---------------- 提示词约束（状态 ≤15 字 / 心声 ≤150 字） ---------------- */
  var INJECT_MARK = '【系统附加约束·状态与心声】';
  var INJECT_TEXT = '\n\n# ' + INJECT_MARK + '（必须遵守，优先级高于其它写法要求）\n' +
    '- `update_status`：当你正在做的事、所在状态或心情有变化时就及时更新；`status_text` 必须简短自然，**不超过 15 个字**（例如「在画室改稿」「刚洗完澡」「通勤路上」），绝对不要写长句。\n' +
    '- `update_thoughts`：`heartfelt_voice`（心声）**不超过 150 个字**，一句话写此刻最核心、最私密的想法；`random_jottings`（散记）保持 50～150 字。\n';
  function enhanceBody(json) {
    var changed = false;
    try {
      if (Array.isArray(json.messages)) {
        json.messages.forEach(function (m) {
          if (!m || typeof m.content !== 'string') return;
          if (m.content.indexOf('update_thoughts') === -1 && m.content.indexOf('update_status') === -1) return;
          if (m.content.indexOf(INJECT_MARK) !== -1) return;
          m.content += INJECT_TEXT;
          changed = true;
        });
      }
      if (Array.isArray(json.contents)) {
        json.contents.forEach(function (c) {
          if (!c || !Array.isArray(c.parts)) return;
          c.parts.forEach(function (p) {
            if (!p || typeof p.text !== 'string') return;
            if (p.text.indexOf('update_thoughts') === -1 && p.text.indexOf('update_status') === -1) return;
            if (p.text.indexOf(INJECT_MARK) !== -1) return;
            p.text += INJECT_TEXT;
            changed = true;
          });
        });
      }
      if (typeof json.system === 'string' && json.system && json.system.indexOf(INJECT_MARK) === -1 &&
          (json.system.indexOf('update_thoughts') !== -1 || json.system.indexOf('update_status') !== -1)) {
        json.system += INJECT_TEXT;
        changed = true;
      }
      if (json.systemInstruction && typeof json.systemInstruction === 'object') {
        var sp = json.systemInstruction.parts;
        if (Array.isArray(sp)) sp.forEach(function (p) {
          if (!p || typeof p.text !== 'string' || p.text.indexOf(INJECT_MARK) !== -1) return;
          if (p.text.indexOf('update_thoughts') === -1 && p.text.indexOf('update_status') === -1) return;
          p.text += INJECT_TEXT;
          changed = true;
        });
      }
    } catch (e) {}
    return changed;
  }
  function installFetchHook() {
    if (window.__csFetchHooked) return;
    var orig = window.fetch;
    if (typeof orig !== 'function') return;
    window.__csFetchHooked = true;
    window.fetch = function (input, init) {
      var args = arguments;
      try {
        var url = typeof input === 'string' ? input : ((input && input.url) || '');
        var isAI = url && (url.indexOf('/chat/completions') !== -1 || url.indexOf(':generateContent') !== -1 || url.indexOf('/messages') !== -1);
        if (isAI && init && typeof init.body === 'string' && init.body.charAt(0) === '{') {
          var json = JSON.parse(init.body);
          if (enhanceBody(json)) {
            var next = {};
            for (var k in init) if (Object.prototype.hasOwnProperty.call(init, k)) next[k] = init[k];
            next.body = JSON.stringify(json);
            return orig.call(window, input, next);
          }
        }
      } catch (e) {}
      return orig.apply(this, args);
    };
  }

  /* ---------------- 事件与定时刷新 ---------------- */
  function install() {
    if (state.timer) return;
    state.timer = setInterval(function () { invalidateAll(); throttled(0); }, TICK_MS);
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || typeof t.closest !== 'function') return;
      if (t.closest('.chat-list-item') || t.closest('#back-to-list-btn') || t.closest('.ls-char')) {
        invalidateChat();
        soonRefresh(260);
      }
    }, true);
    var title = el('chat-header-title');
    if (title && window.MutationObserver) {
      var mo = new MutationObserver(function () { invalidateChat(); throttled(300); });
      mo.observe(title, { childList: true, characterData: true, subtree: true });
    }
    // 状态文字被主脚本（update_status）改写时，立刻用最新 chat.status 重新裁剪刷新
    var box = el('chat-header-status');
    var txtEl = box ? box.querySelector('.status-text') : null;
    if (txtEl && window.MutationObserver) {
      var mo2 = new MutationObserver(function () {
        if ((txtEl.textContent || '') === state.last) return;
        soonRefresh(220);
      });
      mo2.observe(txtEl, { childList: true, characterData: true, subtree: true });
    }
    // 新消息到达 → 刷新状态（可能是聊天内容改变了当前状态）
    var msgs = el('chat-messages');
    if (msgs && window.MutationObserver) {
      var mo3 = new MutationObserver(function () { invalidateChat(); soonRefresh(420); });
      mo3.observe(msgs, { childList: true });
    }
    // 定时兜底检查 db 钩子 / 心声 DOM 守护（脚本可能晚于 db 初始化）
    var ensureT = setInterval(function () {
      hookDb();
      guardHeartDom();
    }, 1500);
    setTimeout(function () { clearInterval(ensureT); }, 30000);
    refresh();
  }

  // fetch 钩子和 db 守护越早越好（不等 DOMContentLoaded）
  installFetchHook();
  hookDb();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { install(); hookDb(); guardHeartDom(); });
  } else {
    install();
    guardHeartDom();
  }

  window.chatStatusSense = {
    refresh: refresh,
    invalidate: function () { invalidateChat(); invalidateAll(); },
    VERSION: V,
    statusText: statusText,
    statusInfo: statusInfo,
    clip: clipChars,
    capHeart: capHeart,
    LIMIT_STATUS: LIMIT_STATUS,
    LIMIT_HEART: LIMIT_HEART
  };
})();
