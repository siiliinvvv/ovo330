/* st-facts.js — v2.9.58 · 结构化事实卡记忆（纯前端，兼容 SillyTavern 记忆玩法）
 * ----------------------------------------------------------------------------
 * 设计目标：把 330 原来全量平铺的 chat.longTermMemory 升级为「结构化事实卡」，
 * 解决三个痛点：记混、记矛盾、提示词越滚越长。
 *
 * ① 事实卡结构：
 *      { id, subject, predicate, object, raw, type, scope, chatId, roleName,
 *        confidence, status, pinned, source, sourceMsgId, createdAt, updatedAt,
 *        supersededBy, validUntil }
 *    type: preference | relationship | identity | promise | event | state | other
 *    scope: chat（当前会话）| role（跨会话跟随角色）| world（全局共享）| user（用户本人）
 *    status: active | superseded | pending
 *
 * ② 冲突消解：相同 subject + predicate 且 object 变化 → 旧卡标 superseded 并指向新卡；
 *    被置顶（pinned）的旧卡不自动覆盖，新卡标注 conflictNote 交用户裁决。
 *
 * ③ 注入：fetch hook 按「当前会话 + 角色 + 世界 + 用户」作用域召回，按
 *    置顶 / 相关性 / 置信度 / 时间衰减打分，裁剪到预算后以「事实线索」措辞注入
 *    system（延续 ephone-memory.js 的防死板原则，只约束事实、不约束表达）。
 *
 * ④ 双轨兼容：不修改混淆的 script.js 与 GeminiChatDB 表结构；旧 longTermMemory
 *    保留原样，通过 migrateLegacy() 一次性迁移成事实卡。
 *
 * ⑤ 存储：localStorage['ephone-st-facts-v1'] —— 以 ephone- 前缀自动纳入
 *    cloud-backup.js 的 GitHub 备份/恢复，无需改动云备份脚本。
 */
(function () {
  'use strict';
  if (window.__stFactsLoaded) return;
  window.__stFactsLoaded = true;

  var MARK = '结构化记忆';
  var STORAGE_KEY = 'ephone-st-facts-v1';
  var CFG_KEY = 'ephone-st-facts-cfg';

  var DEFAULT_CFG = {
    enabled: true,
    inject: true,
    maxFacts: 12,
    maxChars: 600
  };

  var TYPES = {
    preference: '偏好',
    relationship: '关系',
    identity: '身份',
    promise: '约定',
    event: '事件',
    state: '状态',
    other: '其他'
  };
  var SCOPES = {
    chat: '当前会话',
    role: '角色跨会话',
    world: '世界共享',
    user: '用户本人'
  };

  var store = { v: 1, cfg: Object.assign({}, DEFAULT_CFG), facts: [], migrated: {}, hits: {}, lastAuto: null };
  var state = { activeChatId: null, activeChat: null, lastInjected: null };
  var chatCache = { at: 0, list: null };
  var hookInstalled = false;

  /* ---------------- 基础工具 ---------------- */

  function uid() {
    return 'stf_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }
  function clamp(n, lo, hi) {
    n = Number(n);
    if (!isFinite(n)) return lo;
    return Math.max(lo, Math.min(hi, n));
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  }
  function norm(s) {
    return esc(s).toLowerCase()
      .replace(/[\s，。！？、；：,.!?;:'"“”‘’()（）\[\]【】\-_~·]+/g, '');
  }
  function normId(id) { return id == null ? '' : String(id); }
  function sameId(a, b) { return normId(a) !== '' && normId(a) === normId(b); }
  function now() { return Date.now(); }
  function charSet(s) {
    var out = {};
    var str = String(s || '').toLowerCase();
    for (var i = 0; i < str.length; i++) {
      var ch = str.charAt(i);
      if (/[\u4e00-\u9fa5a-z0-9]/.test(ch)) out[ch] = (out[ch] || 0) + 1;
    }
    return out;
  }
  function overlap(q, text) {
    var a = charSet(q), b = charSet(text), hit = 0, total = 0;
    Object.keys(a).forEach(function (k) {
      total += a[k];
      if (b[k]) hit += Math.min(a[k], b[k]);
    });
    return total ? hit / total : 0;
  }
  function isNegation(s) {
    return /(?:不|没|别|无|非|不再|已经不|再也不)/.test(String(s || ''));
  }
  function canonicalPredicate(pred) {
    var p = norm(pred);
    if (/^(?:喜欢|很喜欢|最爱|爱吃|爱喝|偏爱|喜爱|中意|爱好|爱)$/.test(p)) return '偏好:正';
    if (/^(?:不喜欢|讨厌|不爱|厌恶|反感|最讨厌|不喜欢吃|不喜欢喝)$/.test(p)) return '偏好:负';
    if (/^(?:是|叫|身为|身份是|职业是|本名是|名叫)$/.test(p)) return '身份';
    if (/^(?:和|跟|与).*(?:是|为).*$/.test(p)) return '关系';
    return p;
  }
  function labelOf(type) { return TYPES[type] || TYPES.other; }
  function scopeOf(scope) { return SCOPES[scope] || SCOPES.chat; }

  /* ---------------- 持久化 ---------------- */

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object') {
        store.v = 1;
        store.facts = Array.isArray(parsed.facts) ? parsed.facts : [];
        store.migrated = parsed.migrated && typeof parsed.migrated === 'object' ? parsed.migrated : {};
        store.hits = parsed.hits && typeof parsed.hits === 'object' ? parsed.hits : {};
        store.lastAuto = parsed.lastAuto && typeof parsed.lastAuto === 'object' ? parsed.lastAuto : null;
        store.cfg = Object.assign({}, DEFAULT_CFG, parsed.cfg || {});
      }
    } catch (e) {
      store.facts = [];
      store.migrated = {};
      store.hits = {};
      store.cfg = Object.assign({}, DEFAULT_CFG);
    }
    try {
      var c = JSON.parse(localStorage.getItem(CFG_KEY) || 'null');
      if (c && typeof c === 'object') Object.assign(store.cfg, c);
    } catch (e2) {}
    // 破限模式：解除事实条数/字符上限（关闭模式保持原值）
    if (window.NoLimit && window.NoLimit.enabled && window.NoLimit.enabled()) {
      store.cfg.maxFacts = window.NoLimit.get('stFactsMax', store.cfg.maxFacts);
      store.cfg.maxChars = window.NoLimit.get('stFactsChars', store.cfg.maxChars);
    }
    return store;
  }

  function emitChange() {
    try { if (window.dispatchEvent) window.dispatchEvent(new CustomEvent('stf:changed')); } catch (e) {}
  }

  var saveTimer = null;
  function save() {
    try {
      emitChange();
      clearTimeout(saveTimer);
      saveTimer = setTimeout(function () {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({
            v: 1, cfg: store.cfg, facts: store.facts, migrated: store.migrated, hits: store.hits, lastAuto: store.lastAuto
          }));
        } catch (e) {
          // 配额紧张时裁剪已废弃条目后重试一次
          prune(true);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
              v: 1, cfg: store.cfg, facts: store.facts, migrated: store.migrated, hits: store.hits, lastAuto: store.lastAuto
            }));
          } catch (e2) { console.warn('[st-facts] 保存失败', e2); }
        }
      }, 60);
    } catch (e) {}
  }
  function saveNow() {
    emitChange();
    clearTimeout(saveTimer);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        v: 1, cfg: store.cfg, facts: store.facts, migrated: store.migrated, hits: store.hits, lastAuto: store.lastAuto
      }));
    } catch (e) {
      prune(true);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          v: 1, cfg: store.cfg, facts: store.facts, migrated: store.migrated, hits: store.hits, lastAuto: store.lastAuto
        }));
      } catch (e2) {}
    }
  }

  function prune(aggressive) {
    var max = aggressive ? 400 : 800;
    var active = store.facts.filter(function (f) { return f && f.status === 'active'; });
    var dead = store.facts.filter(function (f) { return f && f.status !== 'active'; });
    if (store.facts.length <= max) return;
    // 优先淘汰最旧的已废弃条目，仍超限时淘汰最旧的非置顶生效条目
    dead.sort(function (a, b) { return (a.updatedAt || 0) - (b.updatedAt || 0); });
    var allowDead = aggressive ? 40 : 160;
    if (dead.length > allowDead) dead = dead.slice(dead.length - allowDead);
    active.sort(function (a, b) {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
    if (active.length + dead.length > max) active = active.slice(0, Math.max(0, max - dead.length));
    store.facts = active.concat(dead);
  }

  /* ---------------- 冲突消解 ---------------- */

  function sameScope(f, candidate) {
    if (!f || !candidate || f.scope !== candidate.scope) return false;
    if (candidate.scope === 'chat' && !sameId(f.chatId, candidate.chatId)) return false;
    if (candidate.scope === 'role' && norm(f.roleName || '') !== norm(candidate.roleName || '')) return false;
    return true;
  }

  function findConflicts(candidate) {
    if (candidate.type === 'state') {
      var ck = norm(stateKeyOf(candidate));
      var cv = norm(stateValueOf(candidate));
      if (!ck || !cv) return [];
      return store.facts.filter(function (f) {
        if (!f || f.status !== 'active' || f.type !== 'state') return false;
        if (!sameScope(f, candidate)) return false;
        if (norm(stateKeyOf(f)) !== ck) return false;
        return norm(stateValueOf(f)) !== cv;
      });
    }
    var cp = canonicalPredicate(candidate.predicate);
    var cs = norm(candidate.subject);
    var co = norm(candidate.object);
    if (!cs || !cp || !co) return [];
    return store.facts.filter(function (f) {
      if (!f || f.status !== 'active') return false;
      if (!sameScope(f, candidate)) return false;
      if (f.type === 'event' || f.type === 'promise') return false;
      if (norm(f.subject) !== cs) return false;
      if (canonicalPredicate(f.predicate) !== cp) return false;
      return norm(f.object) !== co;
    });
  }

  function resolveConflicts(candidate, conflicts) {
    var blockedByPin = [];
    conflicts.forEach(function (old) {
      if (old.pinned) {
        blockedByPin.push(old);
        candidate.conflictNote = '与已置顶事实冲突：' + (old.subject || '') + ' ' +
          (old.predicate || '') + ' ' + (old.object || '');
      } else {
        old.status = 'superseded';
        old.supersededBy = candidate.id;
        old.updatedAt = now();
      }
    });
    return blockedByPin;
  }

  /* ---------------- CRUD ---------------- */

  function normalizeFact(input, existing) {
    var t = now();
    var f = Object.assign({
      id: uid(),
      subject: '',
      predicate: '',
      object: '',
      raw: '',
      type: 'other',
      scope: 'chat',
      chatId: state.activeChatId || null,
      roleName: '',
      confidence: 0.85,
      status: 'active',
      pinned: false,
      source: 'manual',
      sourceMsgId: null,
      createdAt: t,
      updatedAt: t,
      supersededBy: null,
      validUntil: null,
      conflictNote: ''
    }, existing || {}, input || {});
    f.subject = esc(f.subject).slice(0, 60);
    f.predicate = esc(f.predicate || '相关').slice(0, 40);
    f.object = esc(f.object).slice(0, 240);
    f.raw = esc(f.raw || (f.subject + ' ' + f.predicate + ' ' + f.object)).slice(0, 320);
    f.type = TYPES[f.type] ? f.type : 'other';
    f.scope = SCOPES[f.scope] ? f.scope : 'chat';
    f.confidence = clamp(f.confidence, 0.1, 1);
    f.status = ['active', 'superseded', 'pending'].indexOf(f.status) >= 0 ? f.status : 'active';
    if (f.validUntil) {
      var ts = Date.parse(f.validUntil);
      f.validUntil = isFinite(ts) ? ts : null;
    }
    if (!f.subject || !f.object) return null;
    return f;
  }

  function add(input, opts) {
    opts = opts || {};
    var fact = normalizeFact(input);
    if (!fact) return { ok: false, error: '主体和客体不能为空' };
    // 去重：完全相同的事实直接返回既有条目
    var dup = store.facts.filter(function (f) {
      return f.status === 'active' &&
        norm(f.subject) === norm(fact.subject) &&
        canonicalPredicate(f.predicate) === canonicalPredicate(fact.predicate) &&
        norm(f.object) === norm(fact.object) &&
        (f.scope !== 'chat' || sameId(f.chatId, fact.chatId));
    })[0];
    if (dup) {
      if (opts.promote && dup.status === 'pending') {
        dup.status = 'active';
        dup.updatedAt = now();
        save();
      }
      return { ok: true, fact: dup, duplicate: true, conflicts: [], blockedByPin: [] };
    }
    var conflicts = fact.status === 'active' ? findConflicts(fact) : [];
    var blocked = fact.status === 'active' ? resolveConflicts(fact, conflicts) : [];
    store.facts.unshift(fact);
    prune(false);
    save();
    return { ok: true, fact: fact, conflicts: conflicts, blockedByPin: blocked };
  }

  function update(id, patch) {
    var idx = -1;
    for (var i = 0; i < store.facts.length; i++) {
      if (store.facts[i].id === id) { idx = i; break; }
    }
    if (idx < 0) return { ok: false, error: '未找到该事实卡' };
    var merged = normalizeFact(patch, store.facts[idx]);
    if (!merged) return { ok: false, error: '主体和客体不能为空' };
    merged.id = id;
    merged.updatedAt = now();
    var conflicts = merged.status === 'active' ? findConflicts(merged).filter(function (c) { return c.id !== id; }) : [];
    var blocked = merged.status === 'active' ? resolveConflicts(merged, conflicts) : [];
    store.facts[idx] = merged;
    save();
    return { ok: true, fact: merged, conflicts: conflicts, blockedByPin: blocked };
  }

  function remove(id) {
    var before = store.facts.length;
    store.facts = store.facts.filter(function (f) {
      if (f.id === id) return false;
      if (f.supersededBy === id) { f.supersededBy = null; f.status = 'active'; }
      return true;
    });
    var changed = before !== store.facts.length;
    if (changed) save();
    return changed;
  }

  function setStatus(id, status) {
    return update(id, { status: status });
  }

  function get(id) {
    return store.facts.filter(function (f) { return f.id === id; })[0] || null;
  }

  function chatRoleOf(chatId) {
    if (chatId == null || !Array.isArray(chatCache.list)) return '';
    var c = chatCache.list.filter(function (x) { return sameId(x.id, chatId); })[0];
    return c ? (c.name || c.originalName || '') : '';
  }

  function roleNamesSync() {
    var set = {};
    (chatCache.list || []).forEach(function (c) {
      var nm = c && (c.name || c.originalName);
      if (nm) set[norm(nm)] = nm;
    });
    store.facts.forEach(function (f) {
      if (f && f.roleName) set[norm(f.roleName)] = f.roleName;
    });
    return Object.keys(set).map(function (k) { return set[k]; }).sort(function (a, b) {
      return a.localeCompare(b, 'zh-CN');
    });
  }

  async function roleNames() {
    await allChats(true);
    return roleNamesSync();
  }

  function list(opts) {
    opts = opts || {};
    var out = store.facts.filter(function (f) {
      if (opts.status && f.status !== opts.status) return false;
      if (opts.type && f.type !== opts.type) return false;
      if (opts.scope && f.scope !== opts.scope) return false;
      if (opts.chatId && f.scope === 'chat' && !sameId(f.chatId, opts.chatId)) return false;
      if (opts.roleName) {
        var rn = norm(opts.roleName);
        var own = f.roleName || chatRoleOf(f.chatId);
        if (!own || norm(own) !== rn) return false;
        if (opts.onlyRole && f.scope !== 'role' &&
            !(f.scope === 'chat' && norm(chatRoleOf(f.chatId)) === rn)) return false;
      }
      if (opts.q) {
        var hay = [f.subject, f.predicate, f.object, f.raw, labelOf(f.type)].join(' ').toLowerCase();
        if (hay.indexOf(String(opts.q).toLowerCase()) < 0) return false;
      }
      return true;
    });
    out.sort(function (a, b) {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      if (a.status !== b.status) {
        var rank = { active: 0, pending: 1, superseded: 2 };
        return (rank[a.status] == null ? 3 : rank[a.status]) - (rank[b.status] == null ? 3 : rank[b.status]);
      }
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
    return out;
  }

  /* ---------------- 会话解析与召回 ---------------- */

  async function allChats(force) {
    var t = Date.now();
    if (!force && chatCache.list && t - chatCache.at < 1500) return chatCache.list;
    var arr = [];
    try { if (window.db && window.db.chats) arr = await window.db.chats.toArray(); } catch (e) { arr = []; }
    chatCache.list = arr;
    chatCache.at = t;
    return arr;
  }

  async function resolveChat(systemText) {
    var list = await allChats(false);
    if (!list.length) { await allChats(true); list = chatCache.list || []; }
    var found = null;
    if (state.activeChatId != null) {
      var cur = list.filter(function (c) { return sameId(c.id, state.activeChatId); })[0];
      if (cur) found = cur;
    }
    if (!found) {
      for (var i = 0; i < list.length; i++) {
        var nm = list[i].name || list[i].originalName;
        if (nm && systemText && String(systemText).indexOf(nm) >= 0) { found = list[i]; break; }
      }
    }
    if (found) {
      state.activeChat = found;
      if (state.activeChatId == null) state.activeChatId = normId(found.id);
    }
    return found;
  }

  function eligible(chat, query) {
    var chatName = chat ? (chat.name || chat.originalName || '') : '';
    var t = now();
    var q = query || chatName;
    return store.facts.filter(function (f) {
      if (!f || f.status !== 'active') return false;
      if (f.validUntil && f.validUntil < t) return false;
      if (f.scope === 'chat') return !!chat && sameId(f.chatId, chat.id);
      if (f.scope === 'role') {
        if (!chatName || !f.roleName) return false;
        return norm(f.roleName) === norm(chatName) || norm(chatName).indexOf(norm(f.roleName)) >= 0;
      }
      return true; // world / user
    }).map(function (f) {
      var text = [f.subject, f.predicate, f.object, f.raw].join(' ');
      var rel = q ? overlap(q, text) : 0;
      var ageDays = Math.max(0, (t - (f.updatedAt || f.createdAt || t)) / 86400000);
      var recency = Math.max(0, 1 - ageDays / 60) * 0.25;
      var score = (f.pinned ? 10 : 0) + rel * 3 + (f.confidence || 0.8) + recency;
      return { f: f, score: score };
    }).sort(function (a, b) { return b.score - a.score; });
  }

  function buildBlock(systemText, query, chat, opts) {
    if (!store.cfg.enabled || !store.cfg.inject) return '';
    opts = opts || {};
    var ranked = eligible(chat, query || systemText || '');
    if (!ranked.length) return '';
    var maxFacts = clamp(store.cfg.maxFacts, 1, 60);
    var maxChars = clamp(store.cfg.maxChars, 120, 12000);
    var lines = [], chars = 0;
    for (var i = 0; i < ranked.length && lines.length < maxFacts; i++) {
      var f = ranked[i].f;
      var line = '- ' + f.subject + ' ' + (f.predicate === '相关' ? '' : f.predicate + ' ') + f.object +
        '（' + labelOf(f.type) + '）';
      if (line.length + chars > maxChars) break;
      lines.push(line);
      chars += line.length;
    }
    if (!lines.length) return '';
    if (opts.record) {
      var used = [];
      for (var j = 0; j < lines.length; j++) {
        var id = ranked[j].f.id;
        used.push(ranked[j].f);
        var h = store.hits[id] || { count: 0, lastAt: 0 };
        h.count = (h.count || 0) + 1;
        h.lastAt = now();
        store.hits[id] = h;
      }
      state.lastInjected = {
        ids: used.map(function (x) { return x.id; }),
        facts: used,
        at: now(),
        chatId: chat ? normId(chat.id) : null,
        roleName: chat ? (chat.name || chat.originalName || '') : ''
      };
      save();
    }
    return '【' + MARK + '】以下是已确认的事实线索，只用来保证前后设定一致：\n' +
      lines.join('\n') +
      '\n注意：这些是事实底线，不是要你说的话；怎么表达、说不说、用什么语气，完全由你此刻决定。';
  }

  async function adjustFetch(origFetch, input, init) {
    try {
      var body = init && init.body;
      if (typeof body !== 'string' || !/messages|contents|system_instruction/.test(body)) return null;
      var payload = JSON.parse(body);
      var sysText = '', setSys = null;
      if (Array.isArray(payload.messages)) {
        var idx = payload.messages.findIndex(function (m) { return m && m.role === 'system'; });
        if (idx >= 0) {
          sysText = payload.messages[idx].content || '';
          setSys = function (v) { payload.messages[idx].content = v; };
        } else {
          setSys = function (v) { payload.messages.unshift({ role: 'system', content: v }); };
        }
      } else if (payload.contents || payload.system_instruction) {
        if (payload.system_instruction && payload.system_instruction.parts) {
          sysText = (payload.system_instruction.parts[0] || {}).text || '';
        }
        setSys = function (v) { payload.system_instruction = { parts: [{ text: v }] }; };
      } else return null;
      if (String(sysText).indexOf(MARK) >= 0) return null;
      if (!store.facts.some(function (f) { return f && f.status === 'active'; })) { state.lastInjected = null; return null; }
      state.lastInjected = null;
      var chat = await resolveChat(String(sysText));
      var query = lastUserText(payload) || (chat && (chat.name || chat.originalName)) || '';
      var block = buildBlock(String(sysText), query, chat, { record: true });
      if (!block) return null;
      setSys((sysText ? sysText + '\n\n' : '') + block);
      return [input, Object.assign({}, init || {}, { body: JSON.stringify(payload) })];
    } catch (e) { return null; }
  }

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

  function installHook() {
    if (hookInstalled) return;
    var orig = window.fetch;
    if (typeof orig !== 'function') return;
    hookInstalled = true;
    window.fetch = function (input, init) {
      var p = null;
      try { p = adjustFetch(orig, input, init); } catch (e) { p = null; }
      if (p && typeof p.then === 'function') {
        var self = this, args = arguments;
        return p.then(function (arr) { return arr ? orig.apply(self, arr) : orig.apply(self, args); });
      }
      return p ? orig.apply(this, p) : orig.apply(this, arguments);
    };
  }

  /* ---------------- 规则化抽取（离线可用）与 AI 抽取（可选） ---------------- */

  function inferType(predicate, object) {
    var p = canonicalPredicate(predicate);
    if (p === '偏好:正' || p === '偏好:负') return 'preference';
    if (p === '身份') return 'identity';
    if (/朋友|恋人|男友|女友|伴侣|同事|同学|姐妹|兄弟|家人|妈妈|爸爸|老师|上司|对手/.test(object)) return 'relationship';
    if (/约好|约定|答应|说好|下次|明天|周末/.test(predicate + object)) return 'promise';
    if (/今天|昨天|上周|刚才|一起去了|发生了/.test(predicate + object)) return 'event';
    if (/现在|目前|最近|正在|状态/.test(predicate)) return 'state';
    return 'other';
  }

  function extractRules(text, ctx) {
    ctx = ctx || {};
    var src = String(text || '');
    var out = [];
    var seen = {};
    var roleName = ctx.roleName || '';
    var userName = ctx.userName || '我';

    function push(subject, predicate, object, type, confidence) {
      subject = esc(subject).slice(0, 40);
      predicate = esc(predicate).slice(0, 30);
      object = esc(object).slice(0, 120);
      var key = norm(subject) + '|' + canonicalPredicate(predicate) + '|' + norm(object);
      if (!subject || !object || seen[key]) return;
      seen[key] = 1;
      out.push({
        subject: subject,
        predicate: predicate,
        object: object,
        raw: subject + predicate + object,
        type: type || inferType(predicate, object),
        scope: ctx.scope || 'chat',
        chatId: ctx.chatId || state.activeChatId || null,
        roleName: roleName,
        confidence: confidence || 0.85,
        status: 'pending',
        source: 'extract'
      });
    }

    // 显式记忆指令：记住：xxx / [[记忆:xxx]] / 请记住 xxx
    var explicit = src.match(/(?:记住|请记住|记一下|\[\[记忆[：:]])\s*[:：]?\s*([^\n。！？；]+)/g) || [];
    explicit.forEach(function (m) {
      var body = m.replace(/^(?:记住|请记住|记一下|\[\[记忆[：:]])\s*[:：]?\s*/, '').replace(/\]\]$/, '');
      push(roleName || userName, '记得', body, 'event', 0.95);
    });

    // 偏好：XX 喜欢 / 很喜欢 / 最爱 / 不喜欢 / 讨厌 YY
    var prefRe = /([\u4e00-\u9fa5A-Za-z0-9]{1,10})(?:很|最|特别|非常)?(喜欢|最爱|爱吃|爱喝|偏爱|喜爱|不喜欢|不爱|讨厌|厌恶|最讨厌)([\u4e00-\u9fa5A-Za-z0-9]{1,24})/g;
    var m;
    while ((m = prefRe.exec(src)) !== null) {
      push(m[1], m[2], m[3], 'preference', 0.9);
    }

    // 身份：我叫 X / 我是 X / 你是 X
    var idRe = /(我|你|[\u4e00-\u9fa5A-Za-z0-9]{1,8})(叫|是|本名是|职业是|身份是)([\u4e00-\u9fa5A-Za-z0-9]{1,18})/g;
    while ((m = idRe.exec(src)) !== null) {
      // 排除「她老是 / 我总是 / 他就是」这类副词误判为身份
      if (/^(?:她|他|我|你|它)(?:老|总|就|还|也|都|又|只)$/.test(m[1])) continue;
      var who = m[1] === '我' ? userName : (m[1] === '你' ? (roleName || 'TA') : m[1]);
      push(who, m[2], m[3], 'identity', 0.85);
    }

    // 约定：我们约好 / 约定 / 说好 XXX
    var promiseRe = /(?:我们|咱俩|我和你)(约好|约定|说好|答应)([^\n。！？；]{2,60})/g;
    while ((m = promiseRe.exec(src)) !== null) {
      push(userName + '与' + (roleName || 'TA'), m[1], m[2], 'promise', 0.92);
    }

    // 关系：XX 和 YY 是 ZZ
    var relRe = /([\u4e00-\u9fa5A-Za-z0-9]{1,8})(?:和|跟|与)([\u4e00-\u9fa5A-Za-z0-9]{1,8})是([\u4e00-\u9fa5A-Za-z0-9]{1,16})/g;
    while ((m = relRe.exec(src)) !== null) {
      push(m[1] + '与' + m[2], '关系', m[3], 'relationship', 0.88);
    }

    return out.slice(0, 30);
  }

  function aiConfig() {
    try {
      if (window.db && window.db.apiConfig && window.db.apiConfig.get) {
        return window.db.apiConfig.get('main');
      }
    } catch (e) {}
    return null;
  }

  async function extractAI(text, ctx) {
    var cfg = aiConfig();
    if (!cfg || !cfg.proxyUrl || !cfg.apiKey || !cfg.model) {
      throw new Error('请先在「API 设置」里填写主 API 配置');
    }
    ctx = ctx || {};
    var prompt = '从下面的角色扮演文本中抽取【长期有效的事实】，只输出 JSON 数组，不要任何解释。\n' +
      '每项格式：{"subject":"主体","predicate":"关系或属性","object":"客体","type":"preference|relationship|identity|promise|event|state|other","confidence":0.0~1.0}\n' +
      '规则：只抽长期事实（偏好、身份、关系、约定、已发生的重要事件），不要抽临时动作或台词；同一事实合并。\n' +
      '文本：\n' + String(text || '').slice(0, 6000);
    var base = String(cfg.proxyUrl || '').replace(/\/+$/, '');
    var url = base;
    if (!/\/(chat\/completions|v1\/chat\/completions)$/.test(base)) {
      url = /\/v1$/.test(base) ? base + '/chat/completions' : base + '/v1/chat/completions';
    }
    var res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.apiKey },
      body: JSON.stringify({ model: cfg.model, temperature: 0, messages: [{ role: 'user', content: prompt }] })
    });
    if (!res.ok) throw new Error('API 返回 ' + res.status);
    var data = await res.json();
    var content = (((data.choices || [])[0] || {}).message || {}).content || '';
    var jsonText = String(content).replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    var start = jsonText.indexOf('['), end = jsonText.lastIndexOf(']');
    if (start < 0 || end <= start) return [];
    var arr = JSON.parse(jsonText.slice(start, end + 1));
    if (!Array.isArray(arr)) return [];
    return arr.slice(0, 30).map(function (x) {
      return {
        subject: esc(x.subject), predicate: esc(x.predicate || '相关'), object: esc(x.object),
        type: TYPES[x.type] ? x.type : inferType(x.predicate, x.object),
        confidence: clamp(x.confidence, 0.3, 1),
        scope: ctx.scope || 'chat',
        chatId: ctx.chatId || state.activeChatId || null,
        roleName: ctx.roleName || '',
        status: ctx.status || 'pending',
        source: 'ai'
      };
    }).filter(function (x) { return x.subject && x.object; });
  }

  /* ---------------- 按角色自动整理（聊天记录 + 心声） ---------------- */

  async function readChats() {
    try {
      if (window.db && window.db.chats && window.db.chats.toArray) return await window.db.chats.toArray();
    } catch (e) {}
    return [];
  }

  function collectSources(chats, roleName) {
    var texts = [];
    chats.forEach(function (c) {
      var cid = c && c.id != null ? String(c.id) : null;
      var cn = c && (c.name || c.originalName || '') || '';
      // 心声历史（心声 + 散记）
      var hist = Array.isArray(c && c.thoughtsHistory) ? c.thoughtsHistory : [];
      hist.slice(-60).forEach(function (h) {
        if (h && esc(h.heartfeltVoice)) texts.push({ text: esc(h.heartfeltVoice), source: 'heartfelt', chatId: cid, ts: h.timestamp });
        if (h && esc(h.randomJottings)) texts.push({ text: esc(h.randomJottings), source: 'heartfelt', chatId: cid, ts: h.timestamp });
      });
      if (c && esc(c.heartfeltVoice)) texts.push({ text: esc(c.heartfeltVoice), source: 'heartfelt', chatId: cid });
      if (c && esc(c.randomJottings)) texts.push({ text: esc(c.randomJottings), source: 'heartfelt', chatId: cid });
      // 聊天记录（最近 120 条）
      var msgs = Array.isArray(c && c.messages) ? c.messages : [];
      msgs.slice(-120).forEach(function (m) {
        var t = m && (m.content || m.text);
        if (t && esc(t)) texts.push({ text: esc(t), source: 'chat', chatId: cid });
      });
      // 旧长期记忆（首次自动接管）
      var mems = Array.isArray(c && c.longTermMemory) ? c.longTermMemory : [];
      mems.forEach(function (m) {
        if (m && esc(m.content)) texts.push({ text: esc(m.content), source: 'migrate', chatId: cid });
      });
    });
    return texts;
  }

  // 面向心声/聊天文本补足的离线规则
  function extractVoiceRules(text, ctx) {
    var out = extractRules(text, ctx);
    var roleName = ctx.roleName || '';
    var src = String(text || '');
    var seen = {};
    out.forEach(function (f) { seen[norm(f.subject) + '|' + canonicalPredicate(f.predicate) + '|' + norm(f.object)] = 1; });
    function push(subject, predicate, object, type, confidence) {
      subject = esc(subject).slice(0, 40); predicate = esc(predicate).slice(0, 30); object = esc(object).slice(0, 120);
      var k = norm(subject) + '|' + canonicalPredicate(predicate) + '|' + norm(object);
      if (!subject || !object || seen[k]) return;
      seen[k] = 1;
      out.push({
        subject: subject, predicate: predicate, object: object, raw: subject + predicate + object,
        type: type, scope: ctx.scope || 'role', chatId: ctx.chatId || null,
        roleName: roleName, confidence: confidence, status: ctx.status || 'active', source: ctx.source || 'chat'
      });
    }
    var m, re;
    // 「方亦楷说要去追剧然后午休」「她说要去公司」
    re = /([\u4e00-\u9fa5A-Za-z0-9]{1,8})(?:说|表示|打算|准备|计划)?(?:要|想去|准备去|打算去)([\u4e00-\u9fa5A-Za-z0-9，、]{2,40})/g;
    while ((m = re.exec(src)) !== null) push(m[1], '计划', m[2], 'event', 0.82);
    // 「我们一起去了…」「上周三去看了电影」
    re = /(?:我和|我们|上次|昨天|今天|上周[一二三四五六日天]?)(?:一起)?(去了|看了|吃了|买了|约了|参加了)([\u4e00-\u9fa5A-Za-z0-9，、]{2,40})/g;
    while ((m = re.exec(src)) !== null) push(roleName || '我', m[1], m[2], 'event', 0.8);
    return out.slice(0, 20);
  }

  async function autoCollectForRole(roleName, opts) {
    opts = opts || {};
    var chats = await readChats();
    var target = roleName || (state.activeChat && (state.activeChat.name || state.activeChat.originalName)) || '';
    var matched = target
      ? chats.filter(function (c) { return (c && (c.name || c.originalName || '')) === target; })
      : chats;
    if (!matched.length) matched = chats;
    var texts = collectSources(matched, target);
    if (!texts.length) return { added: 0, conflicts: 0, scanned: 0, roleName: target, ai: false };

    var candidates = [];
    texts.forEach(function (item) {
      var rules = extractVoiceRules(item.text, {
        roleName: target, scope: 'role', chatId: item.chatId,
        status: 'active', source: item.source
      });
      rules.forEach(function (r) {
        r.status = 'active';
        r.source = item.source === 'heartfelt' ? 'heartfelt' : (item.source === 'migrate' ? 'migrate' : 'chat');
        if (item.source === 'heartfelt') r.confidence = clamp((r.confidence || 0.85) + 0.04, 0, 0.99);
        candidates.push(r);
      });
    });

    var aiUsed = false;
    if (opts.ai !== false && aiConfig()) {
      try {
        var joined = texts.slice(-40).map(function (t) {
          return (t.source === 'heartfelt' ? '[心声] ' : '[聊天] ') + t.text;
        }).join('\n').slice(0, 6000);
        if (joined) {
          var aiCands = await extractAI(joined, { roleName: target, scope: 'role', status: 'active' });
          aiCands.forEach(function (c) { c.source = 'auto-ai'; candidates.push(c); });
          aiUsed = true;
        }
      } catch (e) { /* 离线规则兜底，API 不可用时静默降级 */ }
    }

    var added = 0, conflicts = 0;
    candidates.forEach(function (c) {
      var r = add(c, { promote: true });
      if (r.ok && !r.duplicate) added++;
      if (r.conflicts) conflicts += r.conflicts.length;
    });
    store.lastAuto = { roleName: target, at: now(), added: added, conflicts: conflicts, scanned: texts.length, ai: aiUsed };
    saveNow();
    emitChange();
    return { added: added, conflicts: conflicts, scanned: texts.length, roleName: target, ai: aiUsed };
  }

  function autoCollectInfo() { return store.lastAuto || null; }
  function shouldAutoCollect(roleName, ttlMs) {
    var la = store.lastAuto;
    if (!la || la.roleName !== roleName) return true;
    return Date.now() - (la.at || 0) > (ttlMs || 5 * 60 * 1000);
  }

  /* ---------------- 旧 longTermMemory 一次性迁移 ---------------- */

  function guessFromLegacy(content, chatName) {
    var s = String(content || '').trim();
    var m = s.match(/^([\u4e00-\u9fa5A-Za-z0-9]{1,10})(?:很|最|特别|非常)?(喜欢|最爱|爱吃|爱喝|偏爱|喜爱|不喜欢|不爱|讨厌|厌恶)([\u4e00-\u9fa5A-Za-z0-9]{1,24})/);
    if (m) return { subject: m[1], predicate: m[2], object: m[3], type: 'preference' };
    m = s.match(/^([\u4e00-\u9fa5A-Za-z0-9]{1,10})(?:和|跟|与)([\u4e00-\u9fa5A-Za-z0-9]{1,10})是([\u4e00-\u9fa5A-Za-z0-9]{1,16})/);
    if (m) return { subject: m[1] + '与' + m[2], predicate: '关系', object: m[3], type: 'relationship' };
    m = s.match(/^(?:我们|我和你)?(约好|约定|说好|答应)(.+)$/);
    if (m) return { subject: '我' + (chatName ? '与' + chatName : ''), predicate: m[1], object: m[2], type: 'promise' };
    return { subject: chatName || '我', predicate: '记得', object: s.slice(0, 120), type: 'event' };
  }

  async function migrateLegacy() {
    var chats = await allChats(true);
    var migrated = 0, conflicts = 0;
    for (var i = 0; i < chats.length; i++) {
      var c = chats[i];
      var cid = normId(c.id);
      if (!cid || store.migrated[cid]) continue;
      var mems = Array.isArray(c.longTermMemory) ? c.longTermMemory : [];
      if (!mems.length) { store.migrated[cid] = true; continue; }
      for (var j = 0; j < mems.length; j++) {
        var content = esc(mems[j] && mems[j].content);
        if (!content) continue;
        var g = guessFromLegacy(content, c.name || c.originalName || '');
        var r = add({
          subject: g.subject, predicate: g.predicate, object: g.object,
          raw: content, type: g.type, scope: 'chat', chatId: c.id,
          confidence: mems[j].source === 'manual' ? 0.95 : 0.8,
          status: 'active', source: 'migrate',
          createdAt: mems[j].timestamp || now(), updatedAt: mems[j].timestamp || now()
        });
        if (r.ok && !r.duplicate) migrated++;
        if (r.conflicts && r.conflicts.length) conflicts += r.conflicts.length;
      }
      store.migrated[cid] = true;
    }
    saveNow();
    return { migrated: migrated, conflicts: conflicts };
  }

  /* ---------------- 导入导出与配置 ---------------- */

  function exportJSON() {
    saveNow();
    return JSON.stringify({ app: 'ovo330-st-facts', v: 1, exportedAt: now(), facts: store.facts, hits: store.hits, cfg: store.cfg }, null, 2);
  }

  function importJSON(text) {
    var data = JSON.parse(String(text || ''));
    var arr = Array.isArray(data) ? data : (data && data.facts);
    if (!Array.isArray(arr)) throw new Error('不是有效的结构化记忆导出文件');
    var added = 0, skipped = 0;
    arr.forEach(function (x) {
      if (!x || !x.subject || !x.object) { skipped++; return; }
      var r = add(Object.assign({}, x, { id: uid(), source: 'import', status: 'active' }));
      if (r.ok && !r.duplicate) added++; else skipped++;
    });
    saveNow();
    return { added: added, skipped: skipped };
  }

  /* ---------------- 状态变量（供桌面小组件与未来 {{setvar}} 联动） ---------------- */

  function stateKeyOf(f) {
    var p = String(f.predicate || '');
    if (/^状态[:：]/.test(p)) return p.replace(/^状态[:：]/, '').trim();
    var m = String(f.object || '').match(/^([\u4e00-\u9fa5A-Za-z0-9_]{1,16})\s*[=＝:：]/);
    if (m) return m[1];
    return p && p !== '相关' ? p : f.subject;
  }

  function stateValueOf(f) {
    var obj = String(f.object || '').trim();
    var m = obj.match(/^(?:[\u4e00-\u9fa5A-Za-z0-9_]{1,16}\s*[=＝:：]\s*)?(.+)$/);
    var v = m ? m[1].trim() : obj;
    return /^-?\d+(?:\.\d+)?$/.test(v) ? Number(v) : v;
  }

  function getStates(roleName) {
    var opts = { status: 'active', type: 'state' };
    if (roleName) opts.roleName = roleName;
    var seen = {};
    return list(opts).filter(function (f) {
      var k = norm(stateKeyOf(f));
      if (!k || seen[k]) return false;
      seen[k] = 1;
      return true;
    }).map(function (f) {
      return { key: stateKeyOf(f), value: stateValueOf(f), fact: f, roleName: f.roleName || chatRoleOf(f.chatId) };
    }).sort(function (a, b) { return a.key.localeCompare(b.key, 'zh-CN'); });
  }

  function setVar(key, value, ctx) {
    ctx = ctx || {};
    var k = esc(key).slice(0, 20);
    if (!k) return { ok: false, error: '状态名不能为空' };
    var roleName = ctx.roleName || (state.activeChat && (state.activeChat.name || state.activeChat.originalName)) || '';
    var r = add({
      subject: ctx.subject || roleName || '我',
      predicate: '状态',
      object: k + '=' + esc(String(value)).slice(0, 120),
      type: 'state',
      scope: ctx.scope || (roleName ? 'role' : 'chat'),
      chatId: ctx.chatId || state.activeChatId || null,
      roleName: roleName,
      confidence: 0.98,
      source: ctx.source || 'state',
      status: 'active'
    });
    return r;
  }

  function hitInfo(id) {
    var h = store.hits && store.hits[id];
    return h ? { count: Number(h.count) || 0, lastAt: Number(h.lastAt) || 0 } : { count: 0, lastAt: 0 };
  }

  function cfg() { return Object.assign({}, store.cfg); }
  function setCfg(patch) {
    if (patch && typeof patch === 'object') Object.assign(store.cfg, patch);
    try { localStorage.setItem(CFG_KEY, JSON.stringify(store.cfg)); } catch (e) {}
    save();
    return cfg();
  }

  /* ---------------- 初始化 ---------------- */

  load();
  installHook();

  document.addEventListener('click', function (e) {
    try {
      var t = e.target;
      if (!t || typeof t.closest !== 'function') return;
      var item = t.closest('.chat-list-item[data-chat-id]');
      if (item) {
        var cid = item.getAttribute('data-chat-id');
        if (cid) {
          state.activeChatId = cid;
          chatCache.at = 0;
          var cached = (chatCache.list || []).filter(function (c) { return sameId(c.id, cid); })[0];
          state.activeChat = cached || null;
          emitChange();
          allChats(true).then(function (list) {
            state.activeChat = (list || []).filter(function (c) { return sameId(c.id, cid); })[0] || null;
            emitChange();
          });
        }
      }
    } catch (e2) {}
  }, true);

  window.StFacts = {
    STORAGE_KEY: STORAGE_KEY,
    MARK: MARK,
    TYPES: TYPES,
    SCOPES: SCOPES,
    cfg: cfg,
    setCfg: setCfg,
    add: add,
    update: update,
    remove: remove,
    setStatus: setStatus,
    get: get,
    list: list,
    roleNames: roleNames,
    roleNamesSync: roleNamesSync,
    getStates: getStates,
    setVar: setVar,
    hitInfo: hitInfo,
    lastInjected: function () { return state.lastInjected; },
    emitChange: emitChange,
    eligible: eligible,
    buildBlock: buildBlock,
    extractRules: extractRules,
    extractAI: extractAI,
    autoCollectForRole: autoCollectForRole,
    autoCollectInfo: autoCollectInfo,
    shouldAutoCollect: shouldAutoCollect,
    migrateLegacy: migrateLegacy,
    exportJSON: exportJSON,
    importJSON: importJSON,
    setActiveChat: function (id) {
      state.activeChatId = id == null ? null : String(id);
      chatCache.at = 0;
      if (id == null) { state.activeChat = null; return; }
      var cached = (chatCache.list || []).filter(function (c) { return sameId(c.id, id); })[0];
      state.activeChat = cached || state.activeChat || null;
      allChats(true).then(function (list) {
        var found = (list || []).filter(function (c) { return sameId(c.id, id); })[0];
        if (found) state.activeChat = found;
      });
    },
    _adjustFetch: adjustFetch,
    _state: state,
    _store: store,
    _saveNow: saveNow
  };
})();
