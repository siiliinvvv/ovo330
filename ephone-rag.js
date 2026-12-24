/* ephone-rag.js — v2.9.40 · P2 本地检索增强（纯前端，防固定化设计）
 * 借鉴 LangChain Retrieval / RAG：把角色人设 + NPC 资料切片，做轻量本地检索，
 * 命中片段注入 system，减少"记不住设定"的幻觉。全程在浏览器内，无向量库、无后端。
 *
 * 【防死板的关键约束】：
 *   - 检索命中是"概率 + 随机打散"的：同样的问题不会每次命中同一条、同一顺序；
 *   - 只取 Top-1~2 个最相关片段，注入量极小，绝不把整份人设糊上去；
 *   - 明确告诉模型"这是背景设定，不是台词"：只约束事实（是谁、什么关系），
 *     不约束表达（怎么说、什么语气），给 char 充分即兴空间；
 *   - 一定比例的请求不注入任何 RAG（让聊天有"没被检索打扰"的自然时刻）。
 *
 * 设置：localStorage['ephone-rag-cfg']；默认开启、低注入。
 * 只暴露 window.ephoneRag，通过 fetch hook 注入 system。
 */
(function () {
  'use strict';
  if (window.__ephoneRagLoaded) return;
  window.__ephoneRagLoaded = true;

  var MARK = '设定参考';
  var CFG_KEY = 'ephone-rag-cfg';
  var CFG = {
    enabled: true,
    skipChance: 0.35,    // 35% 的请求完全跳过注入 → 避免每次都带背景、显得机械
    maxChunks: 2,        // 最多注入 2 个片段
    maxChars: 420        // 注入总量上限
  };
  try {
    var saved = JSON.parse(localStorage.getItem(CFG_KEY) || 'null');
    if (saved && typeof saved === 'object') Object.assign(CFG, saved);
  } catch (e) {}
  // 破限模式：解除 RAG 片段数/字符/跳过概率的上限
  if (window.NoLimit) {
    CFG.maxChunks = window.NoLimit.get('ragMaxChunks', CFG.maxChunks);
    CFG.maxChars = window.NoLimit.get('ragMaxChars', CFG.maxChars);
    CFG.skipChance = window.NoLimit.get('ragSkipChance', CFG.skipChance);
  }

  var state = { activeChatId: null };
  var chatCache = { at: 0, list: null };
  var npcCache = { at: 0, list: null };

  function normId(id) { return id == null ? '' : String(id); }
  function sameId(a, b) { return normId(a) === normId(b) && normId(a) !== ''; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function esc(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

  function cfg() { return CFG; }
  function setCfg(patch) {
    if (patch && typeof patch === 'object') {
      Object.assign(CFG, patch);
      try { localStorage.setItem(CFG_KEY, JSON.stringify(CFG)); } catch (e) {}
    }
    return Object.assign({}, CFG);
  }

  async function table(name) {
    try { if (window.db && window.db[name]) return await window.db[name].toArray(); } catch (e) {}
    return [];
  }
  async function allChats(force) {
    var now = Date.now();
    if (!force && chatCache.list && now - chatCache.at < 1500) return chatCache.list;
    chatCache.list = await table('chats'); chatCache.at = now; return chatCache.list;
  }
  async function allNpcs() {
    var now = Date.now();
    if (npcCache.list && now - npcCache.at < 3000) return npcCache.list;
    npcCache.list = await table('npcs'); npcCache.at = now; return npcCache.list;
  }

  /* 把人设/NPC 资料切成句子级片段 */
  function chunkText(text, maxLen) {
    maxLen = maxLen || 90;
    var hardCap = window.NoLimit && window.NoLimit.enabled() ? 2000 : 200;
    var parts = String(text || '').split(/(?<=[。！？；\n])|(?<=[.!?;])\s/).filter(function (s) { return esc(s).length >= 4; });
    var out = [];
    parts.forEach(function (p) {
      p = esc(p);
      if (p.length <= maxLen) out.push(p);
      else {
        for (var i = 0; i < p.length && out.length < hardCap; i += maxLen) out.push(p.slice(i, i + maxLen));
      }
    });
    return out.slice(0, hardCap);
  }

  /* 极简中文/英文关键词打分：按字/词交集覆盖度，够用且零依赖 */
  function score(query, chunk) {
    var q = String(query || '').toLowerCase();
    var c = String(chunk || '').toLowerCase();
    if (!q || !c) return 0;
    var chars = {};
    for (var i = 0; i < q.length; i++) {
      var ch = q.charAt(i);
      if (/[\u4e00-\u9fa5a-z0-9]/.test(ch)) chars[ch] = (chars[ch] || 0) + 1;
    }
    var hit = 0;
    Object.keys(chars).forEach(function (k) { if (c.indexOf(k) >= 0) hit += chars[k]; });
    return hit / (Object.keys(chars).length || 1);
  }

  /* 从最近的用户发言里取检索 query */
  function lastUserText(payload) {
    var msgs = payload && payload.messages;
    if (Array.isArray(msgs)) {
      for (var i = msgs.length - 1; i >= 0; i--) {
        if (msgs[i] && msgs[i].role === 'user') return String(msgs[i].content || '');
      }
    }
    if (payload && Array.isArray(payload.contents)) {
      for (var j = payload.contents.length - 1; j >= 0; j--) {
        var p = payload.contents[j];
        if (p && p.role === 'user' && p.parts && p.parts[0]) return String(p.parts[0].text || '');
      }
    }
    return '';
  }

  function buildRagBlock(chat, query) {
    if (!CFG.enabled || !chat || chat.isGroup) return '';
    if (Math.random() < CFG.skipChance) return ''; // 概率跳过 → 自然感
    var npcs = [];
    allNpcs().then(function (l) { npcs = l || []; }); // 预热（异步，本次可能未就绪，下次命中）

    var persona = (chat.settings && (chat.settings.aiPersona || chat.settings.aiPersonaText)) || chat.persona || chat.description || '';
    if (!persona && chat.settings) {
      persona = chat.settings.systemPrompt || chat.settings.persona || '';
    }
    var sources = [];
    if (persona) chunkText(persona).forEach(function (c) { sources.push({ t: c, tag: '人设' }); });
    (npcs || []).forEach(function (n) {
      var nm = n.name || n.title || '';
      var desc = n.persona || n.description || n.desc || '';
      if (nm) chunkText(nm + '：' + desc).slice(0, 4).forEach(function (c) { sources.push({ t: c, tag: '关系' }); });
    });
    if (!sources.length) return '';

    var ranked = sources.map(function (s) { return { s: s, v: score(query, s.t) + Math.random() * 0.08 }; })
      .sort(function (a, b) { return b.v - a.v; });
    var top = ranked.slice(0, CFG.maxChunks).filter(function (x) { return x.v > 0; });
    if (!top.length) return '';
    var picked = shuffle(top).slice(0, CFG.maxChunks); // 打散顺序 → 不固定
    var body = picked.map(function (x) { return '- [' + x.s.tag + '] ' + x.s.t; }).join('\n');
    if (body.length > CFG.maxChars) body = body.slice(0, CFG.maxChars) + '…';

    var openers = [
      '【' + MARK + '】背景设定片段（仅供你确认事实，不必说出口）：',
      '【' + MARK + '】关于你和他的几条设定，心里有数即可：'
    ];
    return pickOne(openers) + '\n' + body +
      '\n这些是设定底线（比如你是谁、彼此什么关系），不是要你说的话；怎么表达、说不说、用什么语气，全部由你当下决定。';
  }
  function pickOne(a) { return a[Math.floor(Math.random() * a.length)]; }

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

  async function adjustFetch(origFetch, input, init) {
    try {
      var body = init && init.body;
      if (typeof body !== 'string' || !/messages|contents|system_instruction/.test(body)) return null;
      var payload = JSON.parse(body);
      var sysText = '', setSys = null;
      if (Array.isArray(payload.messages)) {
        var idx = payload.messages.findIndex(function (m) { return m && m.role === 'system'; });
        if (idx >= 0) { sysText = payload.messages[idx].content || ''; setSys = function (v) { payload.messages[idx].content = v; }; }
        else { setSys = function (v) { payload.messages.unshift({ role: 'system', content: v }); }; }
      } else if (payload.contents || payload.system_instruction) {
        if (payload.system_instruction && payload.system_instruction.parts) sysText = (payload.system_instruction.parts[0] || {}).text || '';
        setSys = function (v) { payload.system_instruction = { parts: [{ text: v }] }; };
      } else return null;

      if (String(sysText).indexOf(MARK) >= 0) return null;
      var query = lastUserText(payload);
      if (!query) return null;
      var chat = await resolveChat(String(sysText));
      var block = buildRagBlock(chat, query);
      if (!block) return null;
      setSys((sysText ? sysText + '\n\n' : '') + block);
      return [input, Object.assign({}, init || {}, { body: JSON.stringify(payload) })];
    } catch (e) { return null; }
  }

  function installHook() {
    if (window.__ephoneRagHooked) return;
    var orig = window.fetch;
    if (typeof orig !== 'function') return;
    window.__ephoneRagHooked = true;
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

  document.addEventListener('click', function (e) {
    try {
      var t = e.target;
      if (!t || typeof t.closest !== 'function') return;
      var item = t.closest('.chat-list-item[data-chat-id]');
      if (item) { var cid = item.getAttribute('data-chat-id'); if (cid) { state.activeChatId = cid; chatCache.at = 0; } }
    } catch (e2) {}
  }, true);

  installHook();

  window.ephoneRag = {
    cfg: cfg, setCfg: setCfg,
    reindex: function () { chatCache.at = 0; npcCache.at = 0; allNpcs(); allChats(true); },
    setActiveChat: function (id) { state.activeChatId = id; chatCache.at = 0; },
    _state: state
  };
})();
