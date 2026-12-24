/* ==================================================================
 * linked-memory-bridge.js — v2.9.66
 * 「挂载其他聊天记忆」跨会话记忆互通
 *
 * 问题：主脚本挂载的「参考记忆」只贴了另一场聊天的流水，没有点明：
 *   · 私聊挂载群聊时，自己在群里说过/做过什么（容易把「群里的自己」当成别人）；
 *   · 群聊挂载私聊时，各成员在私聊里说过/做过什么、有什么共同记忆。
 *
 * 做法：在 fetch 发出前，找到 system 提示里含「# 参考记忆」的那条消息，在末尾追加
 *   「【记忆互通·跨会话自我认知】」块：
 *     - 私聊 → 挂载的群聊：按成员身份找到该角色在群里的发言/行动 + 群聊长期记忆；
 *     - 群聊 → 挂载的私聊：按成员匹配对应私聊，列出该成员在私聊里对用户说过/做过的话
 *       （含用户的话）与私聊长期记忆，并明确「群聊里扮演 X 时这就是 X 本人的经历」。
 * 只读 db.chats，不改主脚本、不改数据；请求失败/找不到数据时原样放行。
 * ================================================================== */
(function () {
  'use strict';
  if (window.__linkedMemoryBridgeLoaded) return;
  window.__linkedMemoryBridgeLoaded = true;

  var V = '20261224b';
  var MARK = '【记忆互通·跨会话自我认知】';
  var MAX_SELF_MSGS = 26;   // 私聊看到自己在群里的消息上限
  var MAX_PRIV_MSGS = 22;   // 群聊看到每个成员私聊消息上限
  var MAX_MEM = 10;         // 长期记忆条数上限
  var MAX_LINE = 130;       // 单条消息摘要上限

  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function low(s) { return norm(s).toLowerCase(); }
  function sig(s, n) { return norm(s).replace(/\s+/g, '').slice(0, n || 28); }
  function snip(s, n) {
    var arr = Array.from(String(s == null ? '' : s).replace(/\s+/g, ' ').trim());
    return arr.length > n ? arr.slice(0, n).join('') + '…' : arr.join('');
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtTs(ts) {
    var n = Number(ts);
    if (!n || !isFinite(n)) return '';
    var d = new Date(n);
    if (isNaN(d.getTime())) return '';
    return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function uniq(arr) {
    var out = [], seen = {};
    (arr || []).forEach(function (x) {
      x = norm(x);
      if (x && !seen[x.toLowerCase()]) { seen[x.toLowerCase()] = 1; out.push(x); }
    });
    return out;
  }
  function idEq(a, b) { return a != null && b != null && String(a) === String(b); }

  function memberAliases(m) {
    if (!m) return [];
    return uniq([m.name, m.originalName, m.groupNickname, m.nickname, m.displayName].filter(Boolean));
  }
  function chatAliases(c) {
    if (!c) return [];
    var s = c.settings || {};
    return uniq([c.name, c.originalName, c.nickname, s.remarkName, s.charName].filter(Boolean));
  }
  function memberIdList(m) {
    if (!m) return [];
    return [m.id, m.npcId, m.refId, m.chatId, m.uid].filter(function (x) { return x != null && x !== ''; });
  }
  function chatIdList(c) {
    if (!c) return [];
    return [c.id, c.npcId, c.refId, c.uid].filter(function (x) { return x != null && x !== ''; });
  }
  function overlaps(a, b) {
    var sb = {};
    (b || []).forEach(function (x) { sb[low(x)] = 1; });
    return (a || []).some(function (x) { return !!sb[low(x)]; });
  }

  /* 消息是否由某个成员发送 */
  function isFromMember(msg, m) {
    if (!msg) return false;
    if (msg.senderId != null) {
      var ids = memberIdList(m);
      for (var i = 0; i < ids.length; i++) if (idEq(msg.senderId, ids[i])) return true;
    }
    var sn = low(msg.senderName || msg.sender || '');
    if (sn && memberAliases(m).some(function (n) { return low(n) === sn; })) return true;
    return false;
  }
  function isFromSelf(msg, chat, member) {
    if (member && isFromMember(msg, member)) return true;
    if (!chat) return false;
    var sn = low(msg.senderName || msg.sender || '');
    if (sn && chatAliases(chat).some(function (n) { return low(n) === sn; })) return true;
    return false;
  }

  function msgBody(msg) {
    if (!msg) return '';
    var c = msg.content != null ? msg.content : (msg.text != null ? msg.text : msg.message);
    if (Array.isArray(c)) return '[图片]';
    var t = String(msg.type || 'text');
    if (t === 'ai_image' || t === 'user_photo' || t === 'image') return '[发了一张图片：' + snip(c, 50) + ']';
    if (t === 'voice_message') return '[语音：' + snip(c, 80) + ']';
    if (t === 'sticker') return '[表情：' + snip(msg.meaning || c || '表情', 16) + ']';
    if (t === 'transfer') return '[转账 ' + (msg.amount != null ? msg.amount : '') + ' 元' + (msg.note ? '，' + snip(msg.note, 20) : '') + ']';
    return snip(c, MAX_LINE);
  }
  function msgLine(msg) {
    var ts = fmtTs(msg.timestamp);
    var body = msgBody(msg);
    if (!body) return '';
    return (ts ? '[' + ts + '] ' : '') + body;
  }
  function validMsg(msg) {
    if (!msg) return false;
    if (msg.isHidden) return false;
    var c = String(msg.content == null ? '' : msg.content);
    if (c.indexOf('已被用户删除') >= 0) return false;
    return true;
  }

  /* 找出正在请求的会话：以 system 提示内容匹配为主（人设/角色名/群名/成员/群昵称），
     顶栏标题与当前激活会话仅作辅助（发私聊时标题会变成「对方正在输入...」）。 */
  async function resolveCurrentChat(sysText, chats) {
    var activeId = null;
    try { activeId = window.roleTimeSense && window.roleTimeSense._state && window.roleTimeSense._state.activeChatId; } catch (e) {}
    var title = norm((document.getElementById('chat-header-title') || {}).textContent || '');
    var sysNorm = String(sysText || '').replace(/\s+/g, '');
    function flat(s) { return String(s == null ? '' : s).replace(/\s+/g, ''); }
    function score(c) {
      if (!c) return 0;
      var sc = 0, s = c.settings || {};
      var isActive = activeId != null && idEq(c.id, activeId);
      var names = uniq([c.name, c.originalName]).filter(Boolean);
      var nFlat = names.map(flat).filter(function (x) { return !!x; });
      if (title && nFlat.indexOf(flat(title)) >= 0) sc += 2;
      if (c.isGroup) {
        if (nFlat.some(function (n) { return n.length >= 2 && sysNorm.indexOf(n) >= 0; })) sc += 3;
        var hit = 0;
        (Array.isArray(c.members) ? c.members : []).forEach(function (m) {
          if (!m) return;
          var ma = uniq([m.name, m.originalName, m.groupNickname]).map(flat).filter(Boolean);
          if (ma.some(function (x) { return x.length >= 2 && sysNorm.indexOf(x) >= 0; })) hit++;
        });
        if (hit >= 2) sc += 2; else if (hit === 1) sc += 1;
        if (isActive) sc += 2;
      } else {
        var ai = flat(s.aiPersona);
        if (ai && ai.length >= 8 && sysNorm.indexOf(ai.slice(0, 40)) >= 0) sc += 4;
        if (nFlat.some(function (n) {
          if (n.length < 2) return false;
          return sysNorm.indexOf('扮演「' + n + '」') >= 0 || sysNorm.indexOf('角色“' + n + '”') >= 0 ||
            sysNorm.indexOf('你扮演' + n) >= 0 || sysNorm.indexOf('名字是' + n) >= 0;
        })) sc += 3;
        if (isActive) sc += 2;
      }
      return sc;
    }
    var best = null, bestScore = 0;
    (chats || []).forEach(function (c) {
      var sc = score(c);
      if (sc > bestScore) { bestScore = sc; best = c; }
    });
    if (best && bestScore >= 3) return best;
    return null;
  }

  function findMemberOfChat(group, priv) {
    if (!group || !priv || !Array.isArray(group.members)) return null;
    var pa = chatAliases(priv), pi = chatIdList(priv);
    for (var i = 0; i < group.members.length; i++) {
      var m = group.members[i];
      if (!m) continue;
      var mi = memberIdList(m);
      for (var a = 0; a < mi.length; a++) for (var b = 0; b < pi.length; b++) if (idEq(mi[a], pi[b])) return m;
      if (overlaps(memberAliases(m), pa)) return m;
    }
    return null;
  }
  function findSelfMember(group, priv) {
    return findMemberOfChat(group, priv);
  }

  function memoriesOf(chat, nameHint) {
    var arr = [];
    try {
      var mem = Array.isArray(chat && chat.longTermMemory) ? chat.longTermMemory : [];
      mem.forEach(function (x) {
        if (!x) return;
        var c = norm(x.content || x.text || (typeof x === 'string' ? x : ''));
        if (!c) return;
        arr.push((x.timestamp ? '[' + fmtTs(x.timestamp) + '] ' : '') + snip(c, MAX_LINE));
      });
    } catch (e) {}
    if (nameHint) {
      var only = arr.filter(function (l) { return l.indexOf(nameHint) >= 0; });
      if (only.length) arr = only.concat(arr.filter(function (l) { return only.indexOf(l) < 0; }));
    }
    return arr.slice(-MAX_MEM);
  }

  /* 私聊视角：挂载的群聊里，「我」做过什么、说过什么 */
  function buildPrivateSelfBlocks(cur, links, chatMap) {
    var out = [];
    var selfNames = chatAliases(cur);
    links.forEach(function (L) {
      if (!L || !L.isGroup) return;
      var self = findSelfMember(L, cur);
      var selfIds = self ? memberIdList(self) : chatIdList(cur);
      var selfDisp = self ? (memberAliases(self)[0] || cur.name) : (cur.name || cur.originalName || '你');
      var msgs = [];
      (Array.isArray(L.history) ? L.history : []).forEach(function (m) {
        if (!validMsg(m)) return;
        var own = self ? isFromMember(m, self) : isFromSelf(m, cur, null);
        if (!own) return;
        var line = msgLine(m);
        if (line) msgs.push(line);
      });
      msgs = msgs.slice(-MAX_SELF_MSGS);
      var mems = memoriesOf(L, selfDisp);
      if (!msgs.length && !mems.length) return;
      var part = ['\n## 你在群聊「' + norm(L.name) + '」里的亲身经历（这是你自己，不是别人）'];
      part.push('- 你在群里是成员「' + selfDisp + '」' + (self && self.originalName && norm(self.originalName) !== norm(selfDisp) ? '（本名：' + norm(self.originalName) + '）' : '') + '。下面这些发言与行动都是你本人做过的：');
      if (msgs.length) {
        part.push('### 你在群里说过 / 做过（最近 ' + msgs.length + ' 条，按时间顺序）');
        msgs.forEach(function (l) { part.push('- ' + l); });
      } else {
        part.push('- （最近群里没有你本人的发言记录，但你是这个群的成员，群里的记忆仍然属于你。）');
      }
      if (mems.length) {
        part.push('### 群聊「' + norm(L.name) + '」的长期记忆');
        mems.forEach(function (l) { part.push('- ' + l); });
      }
      var otherNames = [];
      if (Array.isArray(L.members)) L.members.forEach(function (m) {
        if (!m) return;
        if (self && (idEq(m.id, self.id) || overlaps(memberAliases(m), memberAliases(self)))) return;
        var nm = norm(m.groupNickname || m.name || m.originalName);
        if (nm && otherNames.indexOf(nm) < 0) otherNames.push(nm);
      });
      otherNames = otherNames.slice(0, 4);
      part.push('- 记忆要求：群聊里的「' + selfDisp + '」就是现在的你——同一段人生、同一个身份。在私聊中提到群里发生的事、群里的其他成员' +
        (otherNames.length ? '（' + otherNames.join('、') + '）' : '') +
        '或群里的约定时，要像亲历者一样自然接上，不要当成别人的事，也不要表现得不知道。');
      out.push(part.join('\n'));
    });

    // 私聊挂载了另一场同角色私聊（少见）：把「另一个私聊里的自己」也串起来
    links.forEach(function (L) {
      if (!L || L.isGroup) return;
      if (!overlaps(chatAliases(L), selfNames)) return;
      var msgs = [];
      (Array.isArray(L.history) ? L.history : []).forEach(function (m) {
        if (!validMsg(m)) return;
        if (m.role === 'user') return; // 用户的话属于用户，不当作自己的发言
        if (m.role && m.role !== 'assistant' && !isFromSelf(m, L, null)) return;
        var line = msgLine(m);
        if (line) msgs.push(line);
      });
      msgs = msgs.slice(-MAX_SELF_MSGS);
      var mems = memoriesOf(L, null);
      if (!msgs.length && !mems.length) return;
      var part = ['\n## 你在另一场私聊「' + norm(L.name || '私聊') + '」里的亲身经历（同一个你）'];
      if (msgs.length) {
        part.push('### 你在那场私聊里说过 / 做过（最近 ' + msgs.length + ' 条）');
        msgs.forEach(function (l) { part.push('- ' + l); });
      }
      if (mems.length) {
        part.push('### 那场私聊的长期记忆');
        mems.forEach(function (l) { part.push('- ' + l); });
      }
      part.push('- 记忆要求：这两场私聊是同一个你与同一位用户的不同对话，请自然衔接共同发生过的事。');
      out.push(part.join('\n'));
    });
    return out;
  }

  /* 群聊视角：挂载的私聊里，各成员（由你扮演）与用户的经历 */
  function buildGroupMemberBlocks(cur, links, chatMap) {
    var out = [];
    links.forEach(function (P) {
      if (!P || P.isGroup) return;
      var member = findMemberOfChat(cur, P);
      var disp = member ? (memberAliases(member)[0] || norm(P.name)) : norm(P.name || P.originalName || '某成员');
      var lines = [];
      var msgs = [];
      (Array.isArray(P.history) ? P.history : []).forEach(function (m) {
        if (!validMsg(m)) return;
        var who = '';
        if (m.role === 'user') {
          who = '用户';
        } else if (m.role === 'assistant' || isFromSelf(m, P, null)) {
          who = '你（' + disp + '）';
        } else {
          return;
        }
        var body = msgBody(m);
        if (!body) return;
        var ts = fmtTs(m.timestamp);
        msgs.push((ts ? '[' + ts + '] ' : '') + who + '：' + body);
      });
      msgs = msgs.slice(-MAX_PRIV_MSGS);
      var mems = memoriesOf(P, disp);
      if (!msgs.length && !mems.length) return;
      var part = ['\n## 成员「' + disp + '」与用户的私聊「' + norm(P.name || P.originalName || disp) + '」（属于 ' + disp + ' 本人的亲身经历）'];
      if (!member) {
        part.push('- 备注：在群成员列表中未精确匹配到「' + disp + '」，若群里有同名/同人设成员，以下经历归属于该成员。');
      }
      if (msgs.length) {
        part.push('### 私聊里说过 / 做过的事（最近 ' + msgs.length + ' 条，用户的话也一并保留）');
        msgs.forEach(function (l) { part.push('- ' + l); });
      }
      if (mems.length) {
        part.push('### 私聊长期记忆（' + disp + ' 与用户）');
        mems.forEach(function (l) { part.push('- ' + l); });
      }
      part.push('- 记忆要求：群聊里扮演「' + disp + '」时，这就是你本人在另一场私聊里的亲身经历——你私聊里对用户说过的话、答应的事、知道的秘密和心情，你都要记得；不要把它当成别的成员的经历，也不要在被问起时说自己不知道。');
      out.push(part.join('\n'));
    });
    return out;
  }

  async function buildBlock(sysText) {
    try {
      if (!window.db || !window.db.chats || typeof window.db.chats.toArray !== 'function') return '';
      var chats = await window.db.chats.toArray();
      chats = (chats || []).filter(Boolean);
      if (!chats.length) return '';
      var chatMap = {};
      chats.forEach(function (c) { chatMap[String(c.id)] = c; });
      var cur = await resolveCurrentChat(sysText, chats);
      if (!cur) return '';
      var s = cur.settings || {};
      var linkIds = Array.isArray(s.linkedMemoryChatIds) ? s.linkedMemoryChatIds : [];
      if (!linkIds.length) return '';
      var seen = {}, links = [];
      linkIds.forEach(function (id) {
        if (id == null) return;
        var k = String(id);
        if (k === String(cur.id) || seen[k]) return;
        var c = chatMap[k];
        if (c) { seen[k] = 1; links.push(c); }
      });
      if (!links.length) return '';
      var parts = [];
      if (cur.isGroup) parts = buildGroupMemberBlocks(cur, links, chatMap);
      else parts = buildPrivateSelfBlocks(cur, links, chatMap);
      if (!parts.length) return '';
      var head = '\n\n# ' + MARK + '\n' +
        '> 说明：以下是你（以及你扮演的成员）在其它会话里的亲身经历，和当前对话属于同一个人、同一段人生。请把它们当作自己的记忆自然使用。';
      var block = head + '\n' + parts.join('\n');
      if (block.length > 6000) block = block.slice(0, 6000) + '\n- （其余跨会话记忆已省略）';
      return block;
    } catch (e) {
      try { console.warn('[linked-memory-bridge] build failed:', e && e.message); } catch (e2) {}
      return '';
    }
  }

  /* 找到需要追加互通块的 system 提示位置（不要求主脚本已拼「参考记忆」：
     群聊的剧本请求原本根本没有拼接挂载记忆，这里直接补上） */
  function findPromptTarget(json) {
    if (Array.isArray(json.messages)) {
      var best = null, bestLen = 0;
      for (var i = 0; i < json.messages.length; i++) {
        var m = json.messages[i];
        if (!m || typeof m.content !== 'string') continue;
        var isSys = m.role === 'system';
        if (!isSys) continue;
        if (m.content.length > bestLen) { best = { obj: m, field: 'content', text: m.content }; bestLen = m.content.length; }
      }
      if (best) return best;
    }
    if (typeof json.system === 'string' && json.system) {
      return { obj: json, field: 'system', text: json.system };
    }
    if (json.systemInstruction && Array.isArray(json.systemInstruction.parts)) {
      for (var s = 0; s < json.systemInstruction.parts.length; s++) {
        var sp = json.systemInstruction.parts[s];
        if (sp && typeof sp.text === 'string') return { obj: sp, field: 'text', text: sp.text };
      }
    }
    if (Array.isArray(json.contents)) {
      for (var a = 0; a < json.contents.length; a++) {
        var c = json.contents[a];
        if (!c || !Array.isArray(c.parts)) continue;
        for (var b = 0; b < c.parts.length; b++) {
          var p = c.parts[b];
          if (p && typeof p.text === 'string' && p.text.indexOf('# 参考记忆') !== -1) {
            return { obj: p, field: 'text', text: p.text };
          }
        }
      }
    }
    return null;
  }

  function installFetchHook() {
    if (window.__lmbFetchHooked) return;
    var orig = window.fetch;
    if (typeof orig !== 'function') return;
    window.__lmbFetchHooked = true;
    window.fetch = function (input, init) {
      var args = arguments;
      try {
        var url = typeof input === 'string' ? input : ((input && input.url) || '');
        var isAI = url && (url.indexOf('/chat/completions') !== -1 || url.indexOf(':generateContent') !== -1);
        if (isAI && init && typeof init.body === 'string' && init.body.charAt(0) === '{') {
          var json = JSON.parse(init.body);
          var ref = findPromptTarget(json);
          if (ref && ref.text.indexOf(MARK) === -1) {
            return buildBlock(ref.text).then(function (block) {
              if (!block) return orig.call(window, input, init);
              ref.obj[ref.field] = ref.text + block;
              var next = {};
              for (var k in init) if (Object.prototype.hasOwnProperty.call(init, k)) next[k] = init[k];
              next.body = JSON.stringify(json);
              return orig.call(window, input, next);
            }).catch(function () {
              return orig.call(window, input, init);
            });
          }
        }
      } catch (e) {}
      return orig.apply(this, args);
    };
  }

  installFetchHook();
  window.linkedMemoryBridge = { VERSION: V, buildBlock: buildBlock, MARK: MARK, _resolve: resolveCurrentChat };
})();
