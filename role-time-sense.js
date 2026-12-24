/* role-time-sense.js — v2.9.27
 * QQ / 聊天：每个角色（每个聊天）单独开关「实际日期感应」。
 * 开启后：
 *   1. 聊天详情（chat-settings-screen）里多出「实际日期感应」区块：开关 + TA 的出生年份 + “我”的出生年份
 *      （出生年份留空会自动从人设里的「XXXX年出生 / 生于XXXX年 / XX岁」识别）；
 *   2. 该角色发往 AI 的请求（OpenAI 兼容 /v1/chat/completions 与 Gemini :generateContent）
 *      会在 system 提示里追加一段「现实日期与年龄感应」：今天的真实年月日、星期、时刻，
 *      以及按出生年份换算出的「TA 今年几岁」和「我今年几岁」，并声明以它为准。
 * 设置保存在 chat.settings.enableRealDateAwareness / realDateCharBirthYear / realDateMyBirthYear。
 */
(function () {
  'use strict';
  if (window.__roleTimeSenseLoaded) return;
  window.__roleTimeSenseLoaded = true;

  var MARK = '现实日期与年龄感应';
  var SCHED_MARK = '生活日程自我感应';
  var FLOW_MARK = '对话时间流逝感应';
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
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function normalizeYear(v) {
    if (v == null || v === '') return null;
    var n = parseInt(String(v).replace(/[^\d]/g, ''), 10);
    if (!isFinite(n)) return null;
    if (n < 1900 || n > 2100) return null;
    return n;
  }

  function getSettings(chat) { return (chat && chat.settings) || {}; }

  function getRds(chat) {
    var s = getSettings(chat);
    return {
      enabled: !!s.enableRealDateAwareness,
      charBirthYear: normalizeYear(s.realDateCharBirthYear),
      myBirthYear: normalizeYear(s.realDateMyBirthYear)
    };
  }

  function setRds(chat, data) {
    if (!chat) return;
    if (!chat.settings) chat.settings = {};
    chat.settings.enableRealDateAwareness = !!data.enabled;
    chat.settings.realDateCharBirthYear = normalizeYear(data.charBirthYear) || null;
    chat.settings.realDateMyBirthYear = normalizeYear(data.myBirthYear) || null;
  }

  /* 从人设文字里识别出生年份：优先「2003年出生 / 生于2003年 / 出生于2003年 / born in 2003」，
   * 没有明写时退而用「XX岁」按今年反推。 */
  function parseBirthYear(text) {
    if (!text) return null;
    var t = String(text).replace(/\s+/g, ' ');
    var m = t.match(/(?:出生于?|生于|出生年份?|birth\s*year)\s*[:：是为]?\s*((?:19|20)\d{2})/);
    if (!m) m = t.match(/((?:19|20)\d{2})\s*年?\s*(?:出生|生人|生的|生(?=[，,。.;；、\s)）]|$))/);
    if (!m) m = t.match(/born\s+(?:in\s+)?((?:19|20)\d{2})/i);
    var y = m && normalizeYear(m[1]);
    if (y) return y;
    var nowY = new Date().getFullYear();
    var a = t.match(/(?:今年|年龄\s*[:：]?|年纪\s*[:：]?)?\s*(\d{1,2})\s*岁/);
    if (a) {
      var age = parseInt(a[1], 10);
      if (age >= 1 && age <= 100) {
        var by = nowY - age;
        if (by >= 1900 && by <= 2100) return by;
      }
    }
    return null;
  }

  /* 现实日期（按聊天设置的时区，没有设置就用设备本地时区） */
  function nowDateInfo(tz) {
    var now = new Date();
    var out = {
      y: now.getFullYear(),
      m: now.getMonth() + 1,
      d: now.getDate(),
      wd: '星期' + '日一二三四五六'.charAt(now.getDay()),
      hh: pad2(now.getHours()),
      mm: pad2(now.getMinutes())
    };
    if (tz) {
      try {
        var parts = new Intl.DateTimeFormat('zh-CN', {
          timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
          weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
        }).formatToParts(now);
        var map = {};
        parts.forEach(function (p) { map[p.type] = p.value; });
        var y = parseInt(map.year, 10), mo = parseInt(map.month, 10), da = parseInt(map.day, 10);
        if (y && mo && da) {
          out.y = y; out.m = mo; out.d = da;
          if (map.weekday) out.wd = String(map.weekday).replace(/^周/, '星期');
          if (map.hour) out.hh = map.hour;
          if (map.minute) out.mm = map.minute;
        }
      } catch (e) { /* 时区非法时退回本地时间 */ }
    }
    return out;
  }

  /* ---------------- 提示词块 ---------------- */
  function memberDisplayName(m) {
    if (!m) return '';
    return String(m.name || m.originalName || m.groupNickname || '').trim();
  }

  function buildBlock(chat, tz) {
    if (!chat) return '';
    var s = getSettings(chat);
    var d = nowDateInfo(tz);
    var lines = [];
    lines.push('');
    lines.push('---');
    lines.push('# 【' + MARK + '（实时注入，优先级高于旧设定）】');
    lines.push('- 现实中的今天是 **' + d.y + '年' + d.m + '月' + d.d + '日 ' + d.wd + '**（当前时刻 ' + d.hh + ':' + d.mm + '）。');

    if (!chat.isGroup) {
      var charYear = normalizeYear(s.realDateCharBirthYear) || parseBirthYear(s.aiPersona);
      var who = (chat.originalName || chat.name || '角色').trim();
      if (charYear) {
        lines.push('- 你（' + who + '）出生于 ' + charYear + ' 年，按现实年份换算，你今年 **' + (d.y - charYear) + ' 岁**（' + d.y + ' − ' + charYear + ' = ' + (d.y - charYear) + '）。');
      } else {
        lines.push('- 你的人设里没有写明出生年份：请结合人设内容推算出你今年几岁，不要编造与设定矛盾的年龄。');
      }
    } else {
      var members = Array.isArray(chat.members) ? chat.members : [];
      var known = [], unknown = [];
      members.forEach(function (m) {
        if (!m) return;
        var nm = memberDisplayName(m);
        if (!nm) return;
        var by = parseBirthYear(m.persona) || normalizeYear(m.birthYear);
        if (by) known.push('- 群成员「' + nm + '」出生于 ' + by + ' 年，今年 **' + (d.y - by) + ' 岁**。');
        else unknown.push(nm);
      });
      if (known.length) {
        lines.push('- 你在群聊中扮演所有成员；各成员按现实年份换算后的年龄：');
        known.forEach(function (l) { lines.push(l); });
      } else {
        lines.push('- 请结合各成员的人设，推算每位成员今年几岁，不要编造与设定矛盾的年龄。');
      }
      if (unknown.length) {
        lines.push('- 未写明出生年份的成员（' + unknown.join('、') + '）：请按人设自行判断年龄，不要编造具体数字。');
      }
    }

    var myYear = normalizeYear(s.realDateMyBirthYear) || parseBirthYear(s.myPersona);
    if (myYear) {
      lines.push('- 用户（“我”）出生于 ' + myYear + ' 年，按现实年份换算，“我”今年 **' + (d.y - myYear) + ' 岁**（' + d.y + ' − ' + myYear + ' = ' + (d.y - myYear) + '）。');
    } else {
      lines.push('- “我”的人设里没有写明出生年份：请结合“我”的人设，自行判断“我”今年几岁，不要编造具体数字。');
    }

    lines.push('- 请始终以这里的现实日期和换算出的年龄为准：你清楚现在是哪一年、自己今年多大，也知道“我”今年多大；若人设、记忆、旧对话或他人的说法里出现不一致的年龄或年份，一律以本条为准，也不要把自己的年龄和“我”的年龄弄混。');
    return lines.join('\n');
  }

  /* v2.9.64：对话时间流逝感应块
   * 角色对「时间流逝」不敏感的根因：提示词里只有「现在几点」和日程表，没有任何消息的时间戳，
   * 模型不知道上一条消息是几分钟前还是几小时前，于是把隔了 4 小时的对话当成刚聊完。
   * 这里读取该会话 history 的时间戳，算出「上一条消息 → 现在」的真实间隔，并明确要求
   * 角色意识到空白时间、按当前日程站行动，不要沿用上一次对话时的时间点与活动。 */
  function flowPad2(n) { return (n < 10 ? '0' : '') + n; }
  function flowDayStart(ts) { var d = new Date(ts); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
  function flowClock(ts) { var d = new Date(ts); return flowPad2(d.getHours()) + ':' + flowPad2(d.getMinutes()); }
  function flowWhen(ts, now) {
    var dayDiff = Math.round((flowDayStart(now) - flowDayStart(ts)) / 86400000);
    if (dayDiff <= 0) return '今天 ' + flowClock(ts);
    if (dayDiff === 1) return '昨天 ' + flowClock(ts);
    var d = new Date(ts);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + flowClock(ts);
  }
  function flowGap(ms) {
    if (ms < 0) ms = 0;
    var sec = Math.round(ms / 1000);
    if (sec < 60) return sec + ' 秒';
    var mins = Math.round(ms / 60000);
    if (mins < 60) return mins + ' 分钟';
    var h = Math.floor(mins / 60), m = mins % 60;
    if (h < 24) return h + ' 小时' + (m ? ' ' + m + ' 分钟' : '');
    var days = Math.floor(h / 24), rh = h % 24;
    return days + ' 天' + (rh ? ' ' + rh + ' 小时' : '');
  }
  function flowSpeaker(chat, m) {
    if (!m) return '';
    if (m.role === 'user') return '我（用户）';
    if (chat && chat.isGroup) return String(m.senderName || m.sender || chat.name || '角色').trim() || '角色';
    return String((chat && (chat.originalName || chat.name)) || m.senderName || '角色').trim() || '角色';
  }
  function flowSnippet(m) {
    var s = String((m && m.content) == null ? '' : m.content).replace(/\s+/g, ' ').trim();
    if (s.length > 20) s = s.slice(0, 20) + '…';
    return s;
  }
  function buildFlowBlock(chat) {
    if (!chat) return '';
    try {
      var now = Date.now();
      var raw = Array.isArray(chat.history) ? chat.history : [];
      var hist = raw.filter(function (m) {
        return m && m.timestamp && !m.isHidden && (m.role === 'user' || m.role === 'assistant');
      });
      var lines = [];
      lines.push('');
      lines.push('---');
      lines.push('# 【' + FLOW_MARK + '（实时注入，优先级高于旧设定）】');
      var d = nowDateInfo(getSettings(chat).timeZone);
      lines.push('- 现在是 ' + d.y + '年' + d.m + '月' + d.d + '日 ' + d.wd + ' ' + d.hh + ':' + d.mm + '。');

      var prev = null, recent = [];
      if (hist.length) {
        var last = hist[hist.length - 1];
        var lastIsTrigger = (now - last.timestamp) < 20000 && last.role === 'user';
        if (lastIsTrigger && hist.length >= 2) {
          prev = hist[hist.length - 2];
          recent = hist.slice(Math.max(0, hist.length - 5), hist.length - 1);
        } else {
          prev = last;
          recent = hist.slice(Math.max(0, hist.length - 4));
        }
      }

      if (prev) {
        var gap = now - prev.timestamp;
        var prevName = flowSpeaker(chat, prev);
        var prevWhen = flowWhen(prev.timestamp, now);
        lines.push('- 上一条消息是「' + prevName + '」在 ' + prevWhen + ' 发的（' + flowSnippet(prev) + '），距现在已经过去 **' + flowGap(gap) + '**。');
        if (recent.length) {
          lines.push('- 最近几条消息的真实时间：' + recent.map(function (m) {
            return flowClock(m.timestamp) + ' ' + flowSpeaker(chat, m) + '：' + flowSnippet(m);
          }).join(' ｜ '));
        }
        var dayDiff = Math.round((flowDayStart(now) - flowDayStart(prev.timestamp)) / 86400000);
        if (dayDiff >= 1) {
          lines.push('- 这已经是' + (dayDiff === 1 ? '第二天' : ' ' + dayDiff + ' 天之后') + '了：上一次对话是' + (dayDiff === 1 ? '昨天' : '之前') + '的事，已经过去 **' + flowGap(gap) + '**。绝不要把上一次对话当成刚刚发生，也不要说「刚才」「刚刚」来指代那时候的事。');
        } else if (gap >= 2 * 3600 * 1000) {
          lines.push('- 时间已经过去很久了（' + flowGap(gap) + '）：绝不要把对话当成刚刚还在继续，也不要用「刚才」「刚刚」来指代上一次对话。你要清楚地意识到这段空白，并结合上面的生活日程（你此刻在哪、在做什么）自然反应——可以问对方这段时间去哪了/怎么现在才出现，可以提到自己刚忙完什么或等了多久；你的状态和心情应按现在的时刻来写。');
        } else if (gap >= 30 * 60 * 1000) {
          lines.push('- 距离上一条消息已经过去 ' + flowGap(gap) + '：对话不是连续的，请在回复里自然体现这段时间的间隔（例如问对方刚才去忙什么了、说说自己这半小时在做什么），不要当成秒回。');
        } else if (gap >= 5 * 60 * 1000) {
          lines.push('- 距离上一条消息已过去 ' + flowGap(gap) + '，注意对话不是秒回，按当前时刻衔接即可。');
        }
      }

      lines.push('- 你对时间的流逝保持敏感：每条消息发生在不同时刻，你的位置、活动、状态和心情会随现实时间推进而变化；回复时始终以「现在」的时刻为准来理解「今天 / 刚才 / 等会儿」等说法，不要停留在上一次对话的时点，也不要重复已经过去的日程站。');
      return lines.join('\n');
    } catch (e) { return ''; }
  }

  /* ---------------- 找当前请求对应的聊天 ---------------- */
  function sigOf(text, n) {
    return String(text || '').replace(/\s+/g, '').slice(0, n || 28);
  }

  function chatMatchesSystem(chat, sysNorm) {
    var s = getSettings(chat);
    var sigs = [];
    function add(t, n) { var g = sigOf(t, n); if (g && g.length >= 3) sigs.push(g); }
    add(s.aiPersona, 28);
    add(s.originalName, 8);
    add(chat.originalName, 8);
    if (Array.isArray(chat.members)) {
      chat.members.forEach(function (m) {
        if (!m) return;
        add(m.persona, 28);
        add(m.settings && m.settings.aiPersona, 28); // v2.9.51：群成员人设常存这里
        add(m.name, 8);
        add(m.originalName, 8);
        add(m.groupNickname, 8);
      });
    }
    for (var i = 0; i < sigs.length; i++) {
      if (sysNorm.indexOf(sigs[i]) !== -1) return true;
    }
    return false;
  }

  async function getChatById(id) {
    try {
      if (id == null || !(window.db && window.db.chats)) return null;
      var tbl = window.db.chats;
      var c = await tbl.get(id);
      if (c) return c;
      var s = String(id);
      if (/^-?\d+$/.test(s)) { c = await tbl.get(Number(s)); if (c) return c; }
      if (typeof id !== 'string') { c = await tbl.get(s); if (c) return c; }
      return null;
    } catch (e) { return null; }
  }

  async function allChats(force) {
    var now = Date.now();
    if (!force && chatCache.list && now - chatCache.at < 5000) return chatCache.list;
    var list = [];
    try { if (window.db && window.db.chats) list = await window.db.chats.toArray(); } catch (e) { list = []; }
    chatCache = { at: now, list: list || [] };
    return chatCache.list;
  }

  /* v2.9.51：日程自我感应块——不依赖「实际日期感应」开关，所有角色默认注入 */
  function buildScheduleBlock(chat) {
    if (!chat) return '';
    try {
      if (window.LifeSchedule && typeof window.LifeSchedule.senseBlock === 'function') {
        return window.LifeSchedule.senseBlock(chat) || '';
      }
    } catch (e) {}
    return '';
  }

  async function pickChat(sysText, requireEnabled) {
    var sysNorm = String(sysText || '').replace(/\s+/g, '');
    if (!sysNorm) return null;
    if (state.activeChatId != null) {
      var ac = await getChatById(state.activeChatId);
      if (ac && (!requireEnabled || getRds(ac).enabled) && chatMatchesSystem(ac, sysNorm)) return ac;
    }
    var list = await allChats();
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (!c || (requireEnabled && !getRds(c).enabled)) continue;
      if (chatMatchesSystem(c, sysNorm)) {
        state.activeChatId = c.id;
        return c;
      }
    }
    return null;
  }

  /* ---------------- fetch 拦截：改写发往 AI 的 system 提示 ---------------- */
  async function adjustAndFetch(origFetch, input, init, isOAI, isGem) {
    var nextInit = init;
    try {
      var json = JSON.parse(init.body);
      var ref = null, sysText = '';
      if (isOAI) {
        var m0 = Array.isArray(json.messages) ? json.messages[0] : null;
        if (m0 && m0.role === 'system' && typeof m0.content === 'string') {
          sysText = m0.content; ref = { kind: 'oai', obj: m0 };
        }
      } else if (isGem) {
        var c0 = Array.isArray(json.contents) ? json.contents[0] : null;
        var p0 = c0 && Array.isArray(c0.parts) ? c0.parts[0] : null;
        if (p0 && typeof p0.text === 'string' && (!c0.role || c0.role === 'user')) {
          sysText = p0.text; ref = { kind: 'gem', obj: p0 };
        }
      }
      if (ref && sysText) {
        var needDate = sysText.indexOf(MARK) === -1;
        var needSched = sysText.indexOf(SCHED_MARK) === -1;
        var needFlow = sysText.indexOf(FLOW_MARK) === -1;
        if (needDate || needSched || needFlow) {
          // 日程块与时间流逝块对所有角色注入；日期/年龄块只对开了「实际日期感应」的角色注入
          var chat = await pickChat(sysText, needDate && !needSched && !needFlow);
          if (chat) {
            var block = '';
            if (needDate && getRds(chat).enabled) block += buildBlock(chat, getSettings(chat).timeZone);
            if (needSched) block += buildScheduleBlock(chat);
            if (needFlow) block += buildFlowBlock(chat);
            if (block) {
              if (ref.kind === 'oai') ref.obj.content = sysText + block;
              else ref.obj.text = sysText + block;
              nextInit = {};
              for (var k in init) {
                if (Object.prototype.hasOwnProperty.call(init, k)) nextInit[k] = init[k];
              }
              nextInit.body = JSON.stringify(json);
            }
          }
        }
      }
    } catch (e) {
      try { console.warn('[role-time-sense] adjust failed:', e && e.message); } catch (e2) {}
    }
    if (nextInit === init) return origFetch.call(window, input, init);
    return origFetch.call(window, input, nextInit);
  }

  function installFetchHook() {
    if (window.__rdsFetchHooked) return;
    var origFetch = window.fetch;
    if (typeof origFetch !== 'function') return;
    window.__rdsFetchHooked = true;
    window.fetch = function (input, init) {
      try {
        var url = typeof input === 'string' ? input : ((input && input.url) || '');
        if (url && init && typeof init.body === 'string' && init.body.charAt(0) === '{') {
          var isOAI = url.indexOf('/chat/completions') !== -1;
          var isGem = !isOAI && url.indexOf(':generateContent') !== -1;
          if (isOAI || isGem) {
            return adjustAndFetch(origFetch, input, init, isOAI, isGem);
          }
        }
      } catch (e) {
        try { console.warn('[role-time-sense] fetch hook error:', e && e.message); } catch (e2) {}
      }
      return origFetch.apply(this, arguments);
    };
  }

  /* ---------------- 聊天详情 UI ---------------- */
  function injectStyle() {
    if (document.getElementById('rds-style')) return;
    var st = document.createElement('style');
    st.id = 'rds-style';
    st.textContent = [
      '#real-date-sense-group{padding-top:12px;padding-bottom:12px;}',
      '#real-date-sense-options{padding:2px 16px 14px;border-top:1px dashed rgba(128,128,128,.22);}',
      '#real-date-sense-options .rds-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:10px;}',
      '#real-date-sense-options .rds-label{font-size:13px;opacity:.82;flex:1;min-width:0;}',
      '#real-date-sense-options .rds-year{width:126px !important;max-width:126px !important;min-height:34px !important;height:34px !important;font-size:14px !important;line-height:34px;padding:0 8px !important;border-radius:10px !important;text-align:center !important;box-sizing:border-box;flex-shrink:0;}',
      '#real-date-sense-options .rds-year::placeholder{opacity:.6;}',
      '#phone-screen.dark-mode #real-date-sense-options .rds-year::placeholder{color:#b9bdc7;opacity:.85;}',
      '#real-date-sense-options #real-date-sense-preview{margin:10px 0 0;line-height:1.5;}',
      '#phone-screen.dark-mode #real-date-sense-options .rds-label{color:#d4d7de;}',
      '#phone-screen.dark-mode #real-date-sense-options #real-date-sense-preview{color:#a9adb8;}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  function el(id) { return document.getElementById(id); }

  function injectUI() {
    if (el('real-date-sense-group')) return true;
    var anchor = el('time-zone-group');
    if (!anchor || !anchor.parentNode) return false;
    var frag = document.createDocumentFragment();

    var group = document.createElement('div');
    group.className = 'settings-item';
    group.id = 'real-date-sense-group';
    group.innerHTML =
      '<div style="flex:1;min-width:0;padding-right:10px;">' +
        '<label style="margin-bottom:2px;display:block;">实际日期感应</label>' +
        '<div class="settings-desc">开启后，TA 会知道现实中今天是哪年哪月哪日，并按出生年份知道自己和“我”今年几岁（仅对当前角色生效）</div>' +
      '</div>' +
      '<label class="toggle-switch" style="margin:0;flex-shrink:0;">' +
        '<input type="checkbox" id="real-date-sense-toggle"><span class="slider"></span>' +
      '</label>';

    var opts = document.createElement('div');
    opts.className = 'settings-item-block';
    opts.id = 'real-date-sense-options';
    opts.style.display = 'none';
    opts.innerHTML =
      '<label>出生年份（用于计算年龄）</label>' +
      '<div class="rds-row" id="real-date-char-row">' +
        '<span class="rds-label" id="real-date-char-label">TA 的出生年份</span>' +
        '<input type="number" id="real-date-char-year" class="settings-num-input rds-year" placeholder="自动识别" min="1900" max="2100" step="1" inputmode="numeric">' +
      '</div>' +
      '<div class="rds-row">' +
        '<span class="rds-label">“我”的出生年份</span>' +
        '<input type="number" id="real-date-my-year" class="settings-num-input rds-year" placeholder="自动识别" min="1900" max="2100" step="1" inputmode="numeric">' +
      '</div>' +
      '<div class="settings-desc" id="real-date-sense-preview">留空时会自动从人设里的“XXXX年出生 / 生于XXXX年 / XX岁”识别。</div>';

    frag.appendChild(group);
    frag.appendChild(opts);
    anchor.parentNode.insertBefore(frag, anchor.nextSibling);

    var tg = el('real-date-sense-toggle');
    if (tg) tg.addEventListener('change', function () {
      var o = el('real-date-sense-options');
      if (o) o.style.display = tg.checked ? 'block' : 'none';
      updatePreview(state.editingChatObj || null);
    });
    ['real-date-char-year', 'real-date-my-year'].forEach(function (id) {
      var inp = el(id);
      if (inp) inp.addEventListener('input', function () { updatePreview(state.editingChatObj || null); });
    });
    return true;
  }

  function updatePreview(chat) {
    var pv = el('real-date-sense-preview');
    var tg = el('real-date-sense-toggle');
    if (!pv || !tg) return;
    if (!chat) { pv.textContent = '留空时会自动从人设里的“XXXX年出生 / 生于XXXX年 / XX岁”识别。'; return; }
    var s = getSettings(chat);
    var d = nowDateInfo(s.timeZone || '');
    if (!tg.checked) {
      pv.textContent = '留空时会自动从人设里的“XXXX年出生 / 生于XXXX年 / XX岁”识别。';
      return;
    }
    var parts = ['今天是 ' + d.y + '年' + d.m + '月' + d.d + '日（' + d.wd + '）'];
    if (chat.isGroup) {
      var ages = [];
      (chat.members || []).forEach(function (m) {
        if (!m) return;
        var b = parseBirthYear(m.persona) || normalizeYear(m.birthYear);
        if (b) ages.push((memberDisplayName(m) || '成员') + ' ' + (d.y - b) + ' 岁');
      });
      parts.push(ages.length ? ('群成员：' + ages.join('、')) : '群成员年龄将从各自人设识别');
    } else {
      var cy = normalizeYear((el('real-date-char-year') || {}).value) || parseBirthYear(s.aiPersona);
      parts.push(cy ? ('TA 今年 ' + (d.y - cy) + ' 岁') : 'TA 的年龄将从人设推断');
    }
    var my = normalizeYear((el('real-date-my-year') || {}).value) || parseBirthYear(s.myPersona);
    parts.push(my ? ('“我”今年 ' + (d.y - my) + ' 岁') : '“我”的年龄将从人设推断');
    pv.textContent = '开启后 TA 会知道：' + parts.join('，') + '。';
  }

  function syncUiFromChat(chat) {
    state.editingChatObj = chat || null;
    if (!injectUI()) return;
    var tg = el('real-date-sense-toggle');
    var opts = el('real-date-sense-options');
    var charRow = el('real-date-char-row');
    var charYear = el('real-date-char-year');
    var myYear = el('real-date-my-year');
    if (!tg) return;
    if (!chat) {
      tg.checked = false;
      if (opts) opts.style.display = 'none';
      updatePreview(null);
      return;
    }
    var s = getSettings(chat);
    var rds = getRds(chat);
    tg.checked = rds.enabled;
    if (opts) opts.style.display = rds.enabled ? 'block' : 'none';
    var charAuto = !chat.isGroup ? parseBirthYear(s.aiPersona) : null;
    var myAuto = parseBirthYear(s.myPersona);
    if (charYear) {
      charYear.value = (!chat.isGroup && rds.charBirthYear) ? String(rds.charBirthYear) : '';
      charYear.placeholder = charAuto ? ('自动 ' + charAuto) : '自动识别';
    }
    if (myYear) {
      myYear.value = rds.myBirthYear ? String(rds.myBirthYear) : '';
      myYear.placeholder = myAuto ? ('自动 ' + myAuto) : '自动识别';
    }
    if (charRow) charRow.style.display = chat.isGroup ? 'none' : '';
    var cb = el('real-date-char-label');
    if (cb) cb.textContent = chat.isGroup ? '' : 'TA 的出生年份';
    updatePreview(chat);
  }

  /* ---------- 由聊天详情页当前回填的输入框，反查正在编辑的聊天 ---------- */
  function screenFields() {
    var nameEl = el('chat-name-input');
    var origEl = el('ai-original-name-input');
    var personaEl = el('ai-persona');
    var myEl = el('my-persona');
    return {
      name: nameEl && nameEl.value ? nameEl.value.trim() : '',
      orig: origEl && origEl.value ? origEl.value.trim() : '',
      persona: personaEl && personaEl.value ? personaEl.value : '',
      myp: myEl && myEl.value ? myEl.value : ''
    };
  }

  function scoreChat(chat, f) {
    if (!chat) return 0;
    var s = chat.settings || {};
    var score = 0;
    if (f.persona && s.aiPersona === f.persona) score += 4;
    if (f.orig && chat.originalName === f.orig) score += 2;
    if (f.name && chat.name === f.name) score += 2;
    if (f.myp && s.myPersona === f.myp) score += 1;
    return score;
  }

  function matchScreenChat(chats) {
    var f = screenFields();
    var best = null;
    (chats || []).forEach(function (c) {
      if (!c) return;
      var sc = scoreChat(c, f);
      if (!best || sc > best.score) best = { chat: c, score: sc };
    });
    return best || null;
  }

  async function refreshEditingFromDom() {
    var chats = await allChats(true);
    var f = screenFields();
    var m = matchScreenChat(chats);
    var active = null;
    if (state.activeChatId != null) {
      for (var i = 0; i < chats.length; i++) {
        if (sameId(chats[i].id, state.activeChatId)) { active = chats[i]; break; }
      }
    }
    var chat = null;
    if (active) {
      // 点进聊天时记录的 activeChatId 可靠：只要页面上回填的字段至少有一项（备注名/本名/人设）和它对得上
      if (scoreChat(active, f) >= 2) chat = active;
      else if (m && m.score >= 2) chat = m.chat;
      else chat = active;
    } else if (m && m.score >= 2) {
      chat = m.chat;
    }
    if (chat) {
      state.editingChatId = chat.id;
      if (scoreChat(chat, f) >= 2 || !active) state.activeChatId = chat.id;
    } else {
      state.editingChatId = null;
    }
    syncUiFromChat(chat);
    return chat;
  }

  function onSettingsOpen() {
    injectStyle();
    injectUI();
    installDbHook();
    var tries = 0;
    (function attempt() {
      tries++;
      refreshEditingFromDom().then(function (chat) {
        if (!chat && tries < 3) setTimeout(attempt, 160);
      });
    })();
  }

  function captureSave() {
    var tg = el('real-date-sense-toggle');
    if (!tg) return;
    var chatId = state.editingChatId;
    if (chatId == null) {
      try {
        var chats = (chatCache.list || []);
        var m = matchScreenChat(chats);
        if (m && m.score >= 2) chatId = m.chat.id;
      } catch (e) {}
    }
    if (chatId == null) return;
    var data = {
      enabled: !!tg.checked,
      charBirthYear: (state.editingChatObj && state.editingChatObj.isGroup) ? null : normalizeYear((el('real-date-char-year') || {}).value),
      myBirthYear: normalizeYear((el('real-date-my-year') || {}).value)
    };
    var token = ++state.saveSeq;
    state.pending = { chatId: chatId, data: data, token: token };
    chatCache.at = 0;
    setTimeout(function () {
      if (state.pending && state.pending.token === token) state.pending = null;
    }, 2500);
  }

  /* 拦截 db.chats.put：原「完成」按钮调用 put(chat) 时把我们的设置一并写入，
   * 和原逻辑写的是同一个 chat 对象，避免两个 put 互相覆盖。 */
  function installDbHook() {
    try {
      var tbl = window.db && window.db.chats;
      if (!tbl) return false;
      if (tbl.__rdsHooked) return true;
      var origPut = tbl.put;
      if (typeof origPut !== 'function') return false;
      tbl.put = function (obj) {
        try {
          if (obj && state.pending && sameId(obj.id, state.pending.chatId)) {
            var p = state.pending;
            state.pending = null;
            setRds(obj, p.data);
            state.editingChatId = obj.id;
            state.activeChatId = obj.id;
            chatCache.at = 0;
          }
        } catch (e) {
          try { console.warn('[role-time-sense] put hook failed:', e && e.message); } catch (e2) {}
        }
        return origPut.apply(this, arguments);
      };
      tbl.__rdsHooked = true;
      return true;
    } catch (e) { return false; }
  }

  function installDomHooks() {
    injectStyle();
    injectUI();
    installDbHook();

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
      if (item) {
        var cid = item.getAttribute('data-chat-id');
        if (cid) { state.activeChatId = cid; state.editingChatId = null; chatCache.at = 0; }
        return;
      }
      var save = t.closest('#save-chat-settings-btn');
      if (save) captureSave();
    }, true);
  }

  /* ---------------- 启动 ---------------- */
  installFetchHook();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', installDomHooks);
  } else {
    installDomHooks();
  }

  /* 供调试 / 探针使用 */
  window.roleTimeSense = {
    parseBirthYear: parseBirthYear,
    buildBlock: buildBlock,
    buildScheduleBlock: buildScheduleBlock,
    buildFlowBlock: buildFlowBlock,
    nowDateInfo: nowDateInfo,
    _state: state,
    refreshEditingFromDom: refreshEditingFromDom
  };
})();
