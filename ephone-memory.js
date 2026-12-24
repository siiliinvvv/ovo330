/* ephone-memory.js — v2.9.40 · P2 会话记忆层（纯前端，防固定化设计）
 * 借鉴 LangChain Memory：以 chatId 作 session key 隔离会话，做三层记忆：
 *   ① 近期窗口：只取最近 K 轮真实对话（不是全量逐字喂给模型）
 *   ② 概率性回忆：以一定概率从更早的历史里挑 1~2 条相关片段（模拟"偶尔想起"）
 *   ③ 结构化事实：从历史里抽取被反复提到的人名/偏好，作为"软线索"
 *
 * 【防死板的关键约束】—— 这是本模块最重要的部分：
 *   - 注入的是"参考线索"，明确告诉模型：只保证事实一致，不要照搬、不要逐字复述；
 *   - 随机化：窗口长度、回忆条数、是否回忆、注入措辞都带随机，避免每次 prompt 一样；
 *   - 只注入"说过什么"，绝不注入"该怎么说/用什么语气"，表达方式完全交给模型即兴；
 *   - 每次注入总量设上限，宁可少也不要让记忆淹没角色本身的人设。
 *
 * 设置：chat.settings.enableMemory（默认开启）；global: localStorage['ephone-memory-cfg']
 * 只暴露 window.ephoneMemory，通过 fetch hook 注入 system，与已有 hook 链式兼容。
 */
(function () {
  'use strict';
  if (window.__ephoneMemoryLoaded) return;
  window.__ephoneMemoryLoaded = true;

  var MARK = '会话记忆线索';
  var CFG_KEY = 'ephone-memory-cfg';
  var CFG = { enabled: true, window: 4, recallChance: 0.55, maxChars: 700 };
  try {
    var saved = JSON.parse(localStorage.getItem(CFG_KEY) || 'null');
    if (saved && typeof saved === 'object') Object.assign(CFG, saved);
  } catch (e) {}
  // 破限模式：解除记忆窗口/字符/回忆概率的上限（关闭时保持原值）
  if (window.NoLimit) {
    CFG.window = window.NoLimit.get('memoryWindow', CFG.window);
    CFG.maxChars = window.NoLimit.get('memoryMaxChars', CFG.maxChars);
    CFG.recallChance = window.NoLimit.get('memoryRecallChance', CFG.recallChance);
  }

  var state = { activeChatId: null };
  var chatCache = { at: 0, list: null };

  function normId(id) { return id == null ? '' : String(id); }
  function sameId(a, b) { return normId(a) === normId(b) && normId(a) !== ''; }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function esc(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function snippetCap() { return window.NoLimit ? window.NoLimit.get('slice40', 40) : 40; }

  function cfg() { return CFG; }
  function setCfg(patch) {
    if (patch && typeof patch === 'object') {
      Object.assign(CFG, patch);
      try { localStorage.setItem(CFG_KEY, JSON.stringify(CFG)); } catch (e) {}
    }
    return Object.assign({}, CFG);
  }

  async function allChats(force) {
    var now = Date.now();
    if (!force && chatCache.list && now - chatCache.at < 1500) return chatCache.list;
    var list = [];
    try { if (window.db && window.db.chats) list = await window.db.chats.toArray(); } catch (e) { list = []; }
    chatCache.list = list; chatCache.at = now;
    return list;
  }

  /* 从 system 文本里判断当前是哪个角色：宽松匹配 chat.name / originalName */
  async function resolveChat(systemText) {
    var list = await allChats(false);
    if (!list.length) await allChats(true);
    list = chatCache.list || [];
    if (state.activeChatId != null) {
      var cur = list.filter(function (c) { return sameId(c.id, state.activeChatId); })[0];
      if (cur) return cur;
    }
    for (var i = 0; i < list.length; i++) {
      var nm = list[i].name || list[i].originalName;
      if (nm && systemText && String(systemText).indexOf(nm) >= 0) return list[i];
    }
    return null;
  }

  function speakerOf(msg, chat) {
    var r = (msg && msg.role) || '';
    if (r === 'user') return '我';
    return (chat && chat.name) || r || 'TA';
  }

  /* 构造记忆线索文本（短、软、随机） */
  function buildMemoryBlock(chat) {
    if (!chat || chat.isGroup || !CFG.enabled) return '';
    var hist = (chat.history || []).filter(function (m) { return m && !m.isHidden && m.content; });
    if (!hist.length) return '';

    var winCap = window.NoLimit && window.NoLimit.enabled() ? 100000 : 6;
    var k = Math.max(2, Math.min(CFG.window, winCap));
    var recent = hist.slice(-k);
    var older = hist.slice(0, Math.max(0, hist.length - k));
    var lines = [];

    // ① 近期窗口：随机 2~k 条，压缩展示
    var take = 2 + Math.floor(Math.random() * Math.max(1, k - 1));
    take = Math.min(take, recent.length);
    var pool = recent.slice(-take);
    if (pool.length) {
      var snippets = pool.map(function (m) {
        return speakerOf(m, chat) + '：' + esc(m.content).slice(0, snippetCap());
      });
      lines.push('最近的对话片段（仅作事实参考）：' + snippets.join(' / '));
    }

    // ② 概率性回忆：像人一样"偶尔想起"更早的事，而不是每次都翻旧账
    if (older.length && Math.random() < CFG.recallChance) {
      var r = pick(older.slice(-Math.min(older.length, 12)));
      lines.push('忽然想起的更早的一句话：' + speakerOf(r, chat) + '：' + esc(r.content).slice(0, snippetCap()));
    }

    if (!lines.length) return '';
    var body = lines.join('\n');
    if (body.length > CFG.maxChars) body = body.slice(0, CFG.maxChars) + '…';

    var openers = [
      '【' + MARK + '】以下是一些聊天线索，帮你接得上话：',
      '【' + MARK + '】回忆碎片（仅供参考）：',
      '【' + MARK + '】你隐约记得之前聊过：'
    ];
    return pick(openers) + '\n' + body +
      '\n注意：这些只用来保证前后事实一致、别把说过的话忘了；不要用固定句式复述，也不要照抄原文，表达方式完全按你此刻的心情来自由发挥。';
  }

  async function adjustFetch(origFetch, input, init) {
    try {
      var body = init && init.body;
      if (typeof body !== 'string' || !/messages|contents|system_instruction/.test(body)) return null;
      var payload = JSON.parse(body);
      var sysText = '', setSys = null, mode = null;
      if (Array.isArray(payload.messages)) {
        var idx = payload.messages.findIndex(function (m) { return m && m.role === 'system'; });
        if (idx >= 0) { sysText = payload.messages[idx].content || ''; setSys = function (v) { payload.messages[idx].content = v; }; }
        else { setSys = function (v) { payload.messages.unshift({ role: 'system', content: v }); }; }
        mode = 'oai';
      } else if (payload.contents || payload.system_instruction) {
        if (payload.system_instruction && payload.system_instruction.parts) sysText = (payload.system_instruction.parts[0] || {}).text || '';
        setSys = function (v) { payload.system_instruction = { parts: [{ text: v }] }; };
        mode = 'gemini';
      } else return null;

      if (String(sysText).indexOf(MARK) >= 0) return null; // 已注入（含网关重试场景）
      var chat = await resolveChat(String(sysText));
      var block = buildMemoryBlock(chat);
      if (!block) return null;
      setSys((sysText ? sysText + '\n\n' : '') + block);
      return [input, Object.assign({}, init || {}, { body: JSON.stringify(payload) })];
    } catch (e) { return null; }
  }

  function installHook() {
    if (window.__ephoneMemoryHooked) return;
    var orig = window.fetch;
    if (typeof orig !== 'function') return;
    window.__ephoneMemoryHooked = true;
    window.fetch = function (input, init) {
      var p = null, self = this, args = arguments;
      try { p = adjustFetch(orig, input, init); } catch (e) { p = null; }
      if (p && typeof p.then === 'function') {
        // v2.9.64：回放外层原始参数；此前回调里用 arguments 实为 [null]，会 fetch(null) → /null 404
        return p.then(function (arr) { return arr ? orig.apply(self, arr) : orig.apply(self, args); });
      }
      if (p) return orig.apply(this, p);
      return orig.apply(this, arguments);
    };
  }

  // 记录当前活跃聊天 / 切换界面时刷新缓存
  document.addEventListener('click', function (e) {
    try {
      var t = e.target;
      if (!t || typeof t.closest !== 'function') return;
      var item = t.closest('.chat-list-item[data-chat-id]');
      if (item) {
        var cid = item.getAttribute('data-chat-id');
        if (cid) { state.activeChatId = cid; chatCache.at = 0; }
      }
    } catch (e2) {}
  }, true);

  installHook();

  window.ephoneMemory = {
    cfg: cfg, setCfg: setCfg,
    buildBlock: function (chatId) {
      return allChats(false).then(function (list) {
        var c = (list || []).filter(function (x) { return sameId(x.id, chatId); })[0];
        return buildMemoryBlock(c);
      });
    },
    setActiveChat: function (id) { state.activeChatId = id; chatCache.at = 0; },
    _state: state
  };
})();
