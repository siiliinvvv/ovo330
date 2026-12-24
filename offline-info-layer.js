/* offline-info-layer.js —— 离线信息层（v2.9.67）
 * 目标：让角色拥有大量「背景生活细节」，但不在每一轮对话里把手机消息、朋友圈动态、
 *       备忘录、日记、浏览足迹等整段塞进主模型上下文。
 *
 * 做法：
 *   1) 离线整理（零 token）：把角色手机里的动态/备忘录/日记/浏览记录/使用记录 + 每天
 *      按人设确定性生成的「背景生活细节」写入本地离线信息层（ovo330_offline_info_v1）。
 *   2) 对话时只注入两层极小内容：
 *        · 离线信息层索引：最近 8 条细节的标题（≤500 字），告诉模型「你有这些日常」；
 *        · 相关细节：按用户本轮发言的关键词命中最多 3 条全文（≤600 字）。
 *   3) 不相关的细节永远不进入主上下文，因此细节总量可以很多，预算基本恒定。
 *
 * 旁路模块：只包装 window.fetch 向 system 追加一段文本，不改动 2MB 主脚本。
 */
(function () {
  'use strict';
  if (window.__offlineInfoLayerLoaded) return;
  window.__offlineInfoLayerLoaded = true;

  var VERSION = '20261224a';
  var INFO_KEY = 'ovo330_offline_info_v1';
  var ENABLE_KEY = 'ovo330_offline_layer_enabled';
  var MARK = '【离线信息层·背景生活细节】';
  var MAX_ENTRIES_PER_CHAR = 90;
  var INDEX_LINES = 8;
  var MATCH_LINES = 3;
  var MAX_BLOCK = 1400;
  var REFRESH_MS = 6 * 60 * 60 * 1000;

  /* ---------------- 工具 ---------------- */
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function clip(s, n) { s = norm(s); var a = Array.from(s); return a.length > n ? a.slice(0, n).join('') + '…' : s; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function fmtMD(d) { return pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fmtHM(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function tsOf(v, fallback) {
    if (typeof v === 'number' && isFinite(v)) return v;
    if (v) { var t = new Date(v).getTime(); if (isFinite(t)) return t; }
    return fallback || Date.now();
  }
  function fnv(str) { var h = 2166136261; str = String(str || ''); for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function seeded(seedStr) {
    var h = fnv(seedStr) || 1;
    return function () {
      h += 0x6D2B79F5; var t = h;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function pick(arr, r) { return arr[Math.floor(r() * arr.length) % arr.length]; }
  function todayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  function isEnabled() {
    try { return localStorage.getItem(ENABLE_KEY) !== 'false'; } catch (e) { return true; }
  }
  function setEnabled(on) {
    try { localStorage.setItem(ENABLE_KEY, on ? 'true' : 'false'); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent('offline-info-layer:change', { detail: { enabled: !!on } })); } catch (e) {}
  }

  /* ---------------- 存储 ---------------- */
  function loadStore() {
    try {
      var o = JSON.parse(localStorage.getItem(INFO_KEY) || 'null');
      if (o && typeof o === 'object' && o.chars && typeof o.chars === 'object') return o;
    } catch (e) {}
    return { version: 1, chars: {} };
  }
  var saveTimer = null;
  function saveStoreLazy(store) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        var s = JSON.stringify(store);
        // 超大时裁剪每个角色的条目数，保留最近
        if (s.length > 2200000) {
          Object.keys(store.chars).forEach(function (id) {
            var c = store.chars[id];
            if (c && Array.isArray(c.entries) && c.entries.length > 45) c.entries = c.entries.slice(0, 45);
          });
          s = JSON.stringify(store);
        }
        localStorage.setItem(INFO_KEY, s);
      } catch (e) { /* 配额满则放弃，下次重建 */ }
    }, 400);
  }
  function saveStoreNow(store) {
    clearTimeout(saveTimer);
    try { localStorage.setItem(INFO_KEY, JSON.stringify(store)); } catch (e) {}
  }

  /* ---------------- 从真实数据提取 ---------------- */
  function postText(p) {
    if (!p) return '';
    if (typeof p.content === 'string' && p.content.trim()) return p.content;
    if (typeof p.publicText === 'string' && p.publicText.trim()) return p.publicText;
    if (typeof p.hiddenContent === 'string' && p.hiddenContent.trim()) return p.hiddenContent;
    if (typeof p.imageDescription === 'string' && p.imageDescription.trim()) return '[图片] ' + p.imageDescription;
    if (Array.isArray(p.content)) return p.content.map(function (x) { return typeof x === 'string' ? x : (x && (x.text || x.content)) || ''; }).join(' ');
    return '';
  }

  function extractFromChat(chat, posts) {
    var out = [];
    var cid = chat && chat.id != null ? String(chat.id) : '';
    var cname = norm(chat && (chat.name || chat.originalName)) || 'TA';
    var now = Date.now();

    // 1) 动态 / 朋友圈
    (posts || []).forEach(function (p) {
      if (!p) return;
      if (String(p.authorId) !== cid) return;
      var txt = postText(p);
      if (!txt) return;
      var t = tsOf(p.timestamp, now);
      out.push({ id: 'm' + t + '_' + fnv(txt).toString(36), t: t, kind: '动态', title: '发了一条动态：' + clip(txt, 22), text: clip(txt, 160), tags: ['动态', '朋友圈', '帖子'] });
    });

    // 2) 手机备忘录
    (Array.isArray(chat && chat.memos) ? chat.memos : []).forEach(function (m, i) {
      if (!m) return;
      var txt = typeof m === 'string' ? m : (m.content || m.text || m.title || '');
      if (!txt) return;
      var t = tsOf(m.timestamp || m.date || m.time, now - i * 3600000);
      out.push({ id: 'n' + t + '_' + i, t: t, kind: '备忘录', title: '手机备忘录：' + clip((m.title ? m.title + ' · ' : '') + txt, 22), text: clip(txt, 160), tags: ['备忘录', '手机', cname] });
    });

    // 3) 角色日记
    (Array.isArray(chat && chat.diary) ? chat.diary : []).forEach(function (d, i) {
      if (!d) return;
      var txt = typeof d === 'string' ? d : (d.content || d.text || '');
      if (!txt) return;
      var t = tsOf(d.timestamp || d.date || d.time, now - i * 7200000);
      out.push({ id: 'd' + t + '_' + i, t: t, kind: '日记', title: '日记：' + clip(d.title ? d.title + ' · ' + txt : txt, 22), text: clip(txt, 160), tags: ['日记', '手记', cname] });
    });

    // 4) 浏览器足迹
    (Array.isArray(chat && chat.simulatedBrowserHistory) ? chat.simulatedBrowserHistory : []).forEach(function (b, i) {
      if (!b) return;
      var txt = typeof b === 'string' ? b : (b.title || b.query || b.url || '');
      if (!txt) return;
      var t = tsOf(b.timestamp || b.time, now - i * 1800000);
      out.push({ id: 'w' + t + '_' + i, t: t, kind: '足迹', title: '搜过：' + clip(txt, 22), text: clip(txt, 80), tags: ['浏览器', '搜索', '足迹'] });
    });

    // 5) 模拟聊天（TA 和别人的消息）
    var convs = Array.isArray(chat && chat.simulatedConversations) ? chat.simulatedConversations : [];
    convs.forEach(function (conv, i) {
      if (!conv) return;
      var who = norm(conv.name || conv.friendName || conv.title || '朋友');
      var msgs = Array.isArray(conv.messages) ? conv.messages : (Array.isArray(conv.history) ? conv.history : []);
      var last = msgs.length ? msgs[msgs.length - 1] : null;
      var txt = last ? norm(last.content || last.text || '') : '';
      if (!txt) return;
      var t = tsOf(last && last.timestamp, now - i * 5400000);
      out.push({ id: 'c' + t + '_' + i, t: t, kind: '消息', title: '和「' + clip(who, 8) + '」聊过：' + clip(txt, 16), text: clip(who + '：' + txt, 120), tags: ['聊天', '消息', who] });
    });

    // 6) 手机 App 使用记录
    var apps = Array.isArray(chat && chat.simulatedAppUsage) ? chat.simulatedAppUsage : (Array.isArray(chat && chat.appUsageLog) ? chat.appUsageLog : []);
    apps.slice(-8).forEach(function (a, i) {
      if (!a) return;
      var name = norm(a.appName || a.name || a.app || '');
      if (!name) return;
      var t = tsOf(a.timestamp || a.time, now - (i + 1) * 2700000);
      var extra = a.duration || a.minutes || a.count ? '（' + (a.duration || a.minutes || a.count) + (a.minutes || a.duration ? '分钟' : '次') + '）' : '';
      out.push({ id: 'a' + t + '_' + i, t: t, kind: '手机', title: '打开过 ' + clip(name, 14) + extra, text: '手机上用过「' + name + '」' + extra, tags: ['手机', 'App', name] });
    });

    return out;
  }

  /* ---------------- 离线生成「背景生活细节」（零 token，确定性） ---------------- */
  function traitsOf(chat) {
    var p = [(chat && chat.settings && (chat.settings.aiPersona || chat.settings.persona)) || (chat && chat.persona) || ''].join(' ');
    var tags = [];
    var rules = [
      [/画|美术|设计|插画|速写/, '画室'], [/程序|代码|开发|前端|后端|it|工程师/i, '公司'],
      [/护士|医生|医院|医学/, '医院'], [/老师|教师|学生|校园|大学|读书/, '学校'],
      [/咖啡|拿铁|手冲/, '咖啡馆'], [/猫|狗|宠物/, '宠物'],
      [/健身|跑步|瑜伽|运动/, '健身房'], [/音乐|钢琴|吉他|歌手|乐队/, '琴房'],
      [/摄影|相机|拍照/, '街角'], [/厨|做饭|美食|烘焙/, '厨房'],
      [/书|阅读|文学|小说|作家/, '书店'], [/游戏|电竞/, '电脑前'],
      [/夜猫|失眠|熬夜/, '窗边'], [/旅行|旅游|摄影/, '车站']
    ];
    rules.forEach(function (r) { if (r[0].test(p)) tags.push(r[1]); });
    if (!tags.length) tags.push('街区', '公司/学校');
    return tags;
  }

  function offlineLifeEntries(chat) {
    var cid = String(chat && chat.id);
    var cname = norm(chat && (chat.name || chat.originalName)) || 'TA';
    var out = [];
    var today = new Date();
    var places = traitsOf(chat);
    var seedBase = cid + '|' + cname + '|' + ((chat && chat.settings && chat.settings.aiPersona) || '').slice(0, 60);
    // 最近 3 天，每天 8 条：路遇 / 店员 / 耳机 / 刷到 / 没发出去的话 / 小消费 / 天气 / 小决定
    var T = [
      { kind: '生活', title: '路上的小见闻', tags: ['路上', '看见', '街上', '出门'], tpl: [
        '在{PLACE}那边等红灯时，看见一只橘猫蹲在店门口晒太阳，谁路过都不躲。',
        '{PLACE}附近新开了一家小店，门口挂着暖黄色的小灯，路过时多看了两眼。',
        '去{PLACE}的路上闻到一阵烤面包的香味，差点没忍住拐进去。',
        '路边的树开始掉叶子了，踩上去咯吱咯吱的，心情莫名好了一点。'
      ] },
      { kind: '生活', title: '店员/路人说的话', tags: ['店员', '朋友', '聊天', '说'], tpl: [
        '买咖啡时店员说「今天第二杯半价」，愣了一下还是只买了一杯。',
        '排队时前面的阿姨回头问现在几点，顺手帮她也看了下天气。',
        '一个很久没联系的同学突然发消息问近况，回了句「还行，你呢」。',
        '{PLACE}的阿姨记住了我不加糖，今天没等开口就说了「老样子对吧」。'
      ] },
      { kind: '生活', title: '耳机里循环的歌', tags: ['歌', '音乐', '耳机', '听'], tpl: [
        '耳机里单曲循环一首很旧的歌，听到副歌还是会被戳一下。',
        '随机播到一首高中的歌，前奏一响整个人都回去了几秒。',
        '把歌单里一首歌删了又加回来，反复三次，最后留着。'
      ] },
      { kind: '生活', title: '刷到的内容', tags: ['刷到', '视频', '帖子', '看到'], tpl: [
        '刷到一条教做简单晚饭的短视频，收藏了，大概率不会做。',
        '看到一个讲如何整理房间的帖子，顺手转到仅自己可见。',
        '刷到一个旅行 vlog，暂停下来看了一眼那个城市的房价。',
        '看到一个讨论「成年人的崩溃瞬间」的帖子，看了评论区很久没说话。'
      ] },
      { kind: '生活', title: '没发出去的话', tags: ['没说', '消息', '想问', '犹豫'], tpl: [
        '在聊天框里打了一行字，看着光标闪了几下，又一个字一个字删掉了。',
        '原本想问你今天累不累，最后发过去变成了「早点睡」。',
        '拍了一张{PLACE}的照片，翻来覆去还是没发出去。',
        '想约人周末出去走走，编辑好了又退出了群聊界面。'
      ] },
      { kind: '生活', title: '随手买的小东西', tags: ['买', '便利店', '花钱', '小东西'], tpl: [
        '在便利店顺手买了一瓶温热的饮料，握在手心暖了一路。',
        '结账时多拿了一包糖，告诉自己「今天值得」。',
        '买了一支新笔，回家试了半天颜色，其实旧的还能用。',
        '路过花店带了一小束满天星，插在{PLACE}的瓶子里。'
      ] },
      { kind: '生活', title: '天气和身体', tags: ['天气', '下雨', '风', '困', '累'], tpl: [
        '傍晚起了风，穿少了点，缩着肩膀走回来的。',
        '下午突然困得厉害，趴着眯了十分钟，醒来脖子有点酸。',
        '外面下了一阵很小的雨，地刚打湿就停了。',
        '今天肩膀有点僵，洗完澡才觉得整个人松下来。'
      ] },
      { kind: '生活', title: '一个小小的决定', tags: ['决定', '打算', '周末', '计划'], tpl: [
        '决定这周末不点外卖了，把冰箱里剩下的东西解决掉。',
        '突然想把房间重新收拾一遍，先扔掉了三样一直没用的东西。',
        '打算早睡一次，结果又拖到了快一点。',
        '决定下次去{PLACE}的时候，换一条没走过的路。'
      ] }
    ];
    var dayOffsets = [0, 1, 2];
    for (var di = 0; di < dayOffsets.length; di++) {
      var d = new Date(today.getTime() - dayOffsets[di] * 86400000);
      var dayKey = todayKey(d);
      var r = seeded(seedBase + '|' + dayKey);
      var slotTimes = [8, 10, 12, 15, 17, 19, 21, 23];
      for (var i = 0; i < T.length; i++) {
        var g = T[i];
        var tpl = pick(g.tpl, r);
        var place = pick(places, r);
        var txt = tpl.replace(/\{PLACE\}/g, place);
        var dt = new Date(d); dt.setHours(slotTimes[i], Math.floor(r() * 50) + 3, 0, 0);
        out.push({
          id: 'l' + dayKey + '_' + i,
          t: dt.getTime(),
          kind: g.kind,
          title: g.title + '：' + clip(txt, 20),
          text: clip(txt, 130),
          tags: g.tags.concat([place]).slice(0, 8),
          life: true
        });
      }
    }
    // 节日/周末一点变化：周末两条换成「睡到自然醒 / 逛了逛」
    var dow = today.getDay();
    if (dow === 0 || dow === 6) {
      out.push({
        id: 'lw' + todayKey(today) + '_' + dow,
        t: Date.now() - 2 * 3600000, kind: '生活', title: '周末：睡到快中午才起',
        text: '周末一觉睡到快中午，醒来第一反应是摸手机看有没有人找。',
        tags: ['周末', '起床', '睡懒觉'], life: true
      });
    }
    return out;
  }

  /* ---------------- 构建单个角色的离线信息层 ---------------- */
  async function readAllPosts() {
    try { if (window.db && window.db.qzonePosts && window.db.qzonePosts.toArray) return await window.db.qzonePosts.toArray(); } catch (e) {}
    return [];
  }
  async function readChats() {
    try { if (window.db && window.db.chats && window.db.chats.toArray) return await window.db.chats.toArray(); } catch (e) {}
    return [];
  }

  function mergeEntries(real, life) {
    var map = {};
    var out = [];
    function add(e) {
      if (!e || !e.text) return;
      var key = e.id || (e.kind + '|' + fnv(e.text));
      if (map[key]) return;
      map[key] = 1; out.push(e);
    }
    // 真实条目（动态/备忘录/日记…）优先，题目保留；离线生活细节补足体量
    (real || []).forEach(add);
    (life || []).forEach(add);
    out.sort(function (a, b) { return (b.t || 0) - (a.t || 0); });
    return out.slice(0, MAX_ENTRIES_PER_CHAR);
  }

  async function rebuildForChat(chat, posts) {
    if (!chat || chat.isGroup) return null;
    var cid = String(chat.id);
    var store = loadStore();
    var prev = store.chars[cid] || {};
    var real = extractFromChat(chat, posts || (await readAllPosts()));
    var life = offlineLifeEntries(chat);
    var entries = mergeEntries(real, life);
    var rec = {
      id: cid,
      name: norm(chat.name || chat.originalName) || 'TA',
      updatedAt: Date.now(),
      day: todayKey(),
      realCount: real.length,
      lifeCount: life.length,
      entries: entries
    };
    store.chars[cid] = rec;
    saveStoreLazy(store);
    return rec;
  }

  function ensureForChat(chat, posts) {
    var store = loadStore();
    var rec = store.chars[String(chat.id)];
    var stale = !rec || !Array.isArray(rec.entries) || !rec.entries.length ||
      rec.day !== todayKey() || (Date.now() - (rec.updatedAt || 0) > REFRESH_MS) ||
      (rec.name || '') !== (norm(chat.name || chat.originalName) || 'TA');
    if (!stale) return Promise.resolve(rec);
    return rebuildForChat(chat, posts);
  }

  async function rebuildAll() {
    var chats = await readChats();
    var posts = await readAllPosts();
    var store = loadStore();
    var n = 0;
    for (var i = 0; i < chats.length; i++) {
      var c = chats[i];
      if (!c || c.isGroup) continue;
      await rebuildForChat(c, posts);
      n++;
    }
    saveStoreNow(store);
    return n;
  }

  function entriesFor(chatId) {
    var store = loadStore();
    var rec = store.chars[String(chatId)];
    return (rec && Array.isArray(rec.entries)) ? rec.entries : [];
  }

  /* ---------------- 关键词匹配 ---------------- */
  var STOP = { '我们': 1, '你们': 1, '他们': 1, '这个': 1, '那个': 1, '什么': 1, '怎么': 1, '今天': 1, '昨天': 1, '现在': 1, '可以': 1, '一下': 1, '不是': 1, '没有': 1, '就是': 1, '知道': 1, '觉得': 1, '还是': 1, '真的': 1, '一个': 1, '因为': 1, '所以': 1, '但是': 1, '如果': 1, '然后': 1, '已经': 1, '自己': 1, '有点': 1 };

  function tokensOf(text) {
    text = norm(text);
    // 去掉系统指令尾巴/引用
    var arr = [];
    var lower = text.toLowerCase();
    var words = lower.match(/[a-z0-9]{2,}/g) || [];
    words.forEach(function (w) { if (w.length >= 2) arr.push(w); });
    var cjk = text.match(/[\u4e00-\u9fa5]{2,}/g) || [];
    cjk.forEach(function (seq) {
      var chars = Array.from(seq);
      for (var i = 0; i < chars.length - 1; i++) {
        var bg = chars[i] + chars[i + 1];
        if (!STOP[bg]) arr.push(bg);
      }
    });
    // 去重
    var seen = {}; return arr.filter(function (x) { if (seen[x]) return false; seen[x] = 1; return true; });
  }

  function scoreEntry(e, tokens, userText) {
    if (!tokens.length) return 0;
    var hay = (e.title || '') + ' ' + (e.text || '') + ' ' + (e.tags || []).join(' ');
    var sc = 0;
    // 标签直接出现在用户原话里（如「周末」「猫」「咖啡」）→ 强命中
    if (userText && (e.tags || []).some(function (tag) { return tag && String(tag).length >= 1 && userText.indexOf(tag) >= 0; })) sc += 3;
    for (var i = 0; i < tokens.length; i++) {
      var tk = tokens[i];
      if (tk.length < 2) continue;
      if ((e.tags || []).some(function (tag) { return tag && (tag.indexOf(tk) >= 0 || tk.indexOf(tag) >= 0); })) sc += 3;
      else if (hay.indexOf(tk) >= 0) sc += 1;
    }
    // 时间词加权：「昨天/周末/早上/晚上」之类优先最近条目
    if (/(昨天|昨晚|前天)/.test(userText) && e.t && (Date.now() - e.t) < 3 * 86400000 && (Date.now() - e.t) > 12 * 3600000) sc += 1;
    return sc;
  }

  function buildBlockFromEntries(entries, userText, cname) {
    if (!entries || !entries.length) return '';
    var idx = entries.slice(0, INDEX_LINES);
    var lines = [];
    lines.push('# ' + MARK);
    lines.push('> 这是「' + cname + '」没有带进主对话的日常碎片（动态/手机记录/生活细节），不必主动逐条提起；只有用户聊到相关话题，或你想让回答更有生活气时，才自然带出其中 1~2 个细节，不要罗列。');
    lines.push('日常索引：');
    idx.forEach(function (e) {
      var d = new Date(e.t || Date.now());
      lines.push('- ' + fmtMD(d) + ' ' + fmtHM(d) + '｜' + e.kind + '｜' + clip(e.title || e.text, 26));
    });
    // 关键词命中
    var tokens = tokensOf(userText || '');
    var matched = [];
    if (tokens.length) {
      entries.forEach(function (e) {
        var sc = scoreEntry(e, tokens, userText || '');
        if (sc >= 3) matched.push({ e: e, sc: sc });
      });
      matched.sort(function (a, b) { return b.sc - a.sc || (b.e.t || 0) - (a.e.t || 0); });
    }
    if (matched.length) {
      lines.push('此刻联想到的细节（自然带出即可）：');
      matched.slice(0, MATCH_LINES).forEach(function (m) {
        var e = m.e, d = new Date(e.t || Date.now());
        lines.push('- [' + fmtMD(d) + ' ' + fmtHM(d) + '｜' + e.kind + '] ' + clip(e.text, 110));
      });
    }
    var out = lines.join('\n');
    if (out.length > MAX_BLOCK) out = out.slice(0, MAX_BLOCK) + '…';
    return out;
  }

  /* ---------------- 会话识别 ---------------- */
  function idEq(a, b) { return a != null && b != null && String(a) === String(b); }
  function sigOf(s, n) { s = String(s || '').replace(/\s+/g, ''); return s.slice(0, n || 24); }

  function matchChat(sysText, chats) {
    var sysNorm = String(sysText || '').replace(/\s+/g, '');
    var activeId = null;
    try { activeId = window.roleTimeSense && window.roleTimeSense._state && window.roleTimeSense._state.activeChatId; } catch (e) {}
    var title = norm((document.getElementById('chat-header-title') || {}).textContent || '');
    var best = null, bestScore = 0;
    (chats || []).forEach(function (c) {
      if (!c || c.isGroup) return;
      var sc = 0, st = c.settings || {};
      var sig = sigOf(st.aiPersona || c.persona || '', 22);
      if (sig && sig.length >= 6 && sysNorm.indexOf(sig) >= 0) sc += 3;
      var nm = String(c.name || '').replace(/\s+/g, '');
      if (nm && sysNorm.indexOf('你扮演「' + nm + '」') >= 0) sc += 2;
      if (nm && sysNorm.indexOf('角色“' + nm + '”') >= 0) sc += 2;
      if (title && (title === c.name || title === c.originalName)) sc += 2;
      if (activeId != null && idEq(c.id, activeId)) sc += 1;
      if (sc > bestScore) { bestScore = sc; best = c; }
    });
    return (best && bestScore >= 2) ? best : null;
  }

  /* 取请求里的 system 与最后一条 user 文本（兼容 OpenAI / Gemini） */
  function locate(json) {
    var sys = '', sysRef = null, userText = '';
    if (Array.isArray(json.messages)) {
      json.messages.forEach(function (m) {
        if (!m) return;
        if (m.role === 'system' && typeof m.content === 'string' && m.content.length > sys.length) { sys = m.content; sysRef = m; }
        if (m.role === 'user' && typeof m.content === 'string') {
          if (!/^\s*\[系统指令：用户按下了/.test(m.content)) userText = m.content;
        }
      });
      if (!sysRef) {
        // 有些代理把 system 放在顶层
        if (typeof json.system === 'string' && json.system.length) { sys = json.system; }
      }
    }
    if (!sys && json.systemInstruction && Array.isArray(json.systemInstruction.parts)) {
      sys = json.systemInstruction.parts.map(function (p) { return p && p.text || ''; }).join('\n');
    }
    if (!sys && Array.isArray(json.contents)) {
      json.contents.forEach(function (c) {
        if (!c || !Array.isArray(c.parts)) return;
        var t = c.parts.map(function (p) { return p && p.text || ''; }).join('');
        if (c.role === 'system' || c.role === 'user') {
          if (c.role === 'system' && t.length > sys.length) sys = t;
          if (c.role === 'user' && t && !/^\s*\[系统指令：用户按下了/.test(t)) userText = t;
        }
      });
    }
    return { sys: sys, sysRef: sysRef, userText: userText };
  }

  async function buildBlock(sysText, chats, userText) {
    if (!isEnabled()) return '';
    var chat = matchChat(sysText, chats);
    if (!chat) return '';
    var rec = await ensureForChat(chat);
    if (!rec || !Array.isArray(rec.entries) || !rec.entries.length) return '';
    return buildBlockFromEntries(rec.entries, userText, rec.name || chat.name || 'TA');
  }

  /* ---------------- fetch 钩子 ---------------- */
  var AI_RE = /\/(chat\/completions|messages|generateContent)\b/i;

  function appendToTarget(json, loc, block) {
    if (loc.sysRef) { loc.sysRef.content = String(loc.sysRef.content || '') + '\n\n' + block; return true; }
    if (Array.isArray(json.messages)) {
      var sysMsg = null;
      for (var i = 0; i < json.messages.length; i++) { if (json.messages[i] && json.messages[i].role === 'system') { sysMsg = json.messages[i]; break; } }
      if (sysMsg) { sysMsg.content = String(sysMsg.content || '') + '\n\n' + block; return true; }
      json.messages.unshift({ role: 'system', content: block });
      return true;
    }
    if (typeof json.system === 'string') { json.system = json.system + '\n\n' + block; return true; }
    if (json.systemInstruction && Array.isArray(json.systemInstruction.parts)) {
      json.systemInstruction.parts.push({ text: block }); return true;
    }
    if (Array.isArray(json.contents) && json.contents.length) {
      var first = json.contents[0];
      if (first && Array.isArray(first.parts)) { first.parts.unshift({ text: block }); return true; }
    }
    return false;
  }

  function installFetchHook() {
    if (window.__oilFetchHooked) return;
    window.__oilFetchHooked = true;
    var orig = window.fetch;
    if (typeof orig !== 'function') return;

    window.fetch = function (input, init) {
      var args = arguments;
      try {
        var url = typeof input === 'string' ? input : ((input && input.url) || String(input));
        var bodyText = init && typeof init.body === 'string' ? init.body : null;
        if (bodyText && bodyText.charAt(0) === '{' && AI_RE.test(url) && isEnabled()) {
          var json;
          try { json = JSON.parse(bodyText); } catch (e) { json = null; }
          if (json) {
            var loc = locate(json);
            if (loc.sys && loc.sys.indexOf(MARK) < 0) {
              var self = this;
              return readChats().then(function (chats) {
                return buildBlock(loc.sys, chats, loc.userText);
              }).then(function (block) {
                if (block && appendToTarget(json, loc, block)) {
                  var nextInit = {};
                  for (var k in init) { if (Object.prototype.hasOwnProperty.call(init, k)) nextInit[k] = init[k]; }
                  nextInit.body = JSON.stringify(json);
                  try { return orig.call(self, input, nextInit); }
                  catch (e2) { return orig.apply(self, args); }
                }
                return orig.apply(self, args);
              }).catch(function () { return orig.apply(self, args); });
            }
          }
        }
      } catch (e) {}
      return orig.apply(this, args);
    };
  }

  /* ---------------- 设置页入口 ---------------- */
  function injectSettingsUi() {
    if (document.getElementById('offline-layer-setting')) return;
    var anchor = document.getElementById('no-limit-switch');
    if (!anchor) return;
    var section = anchor.closest ? anchor.closest('.settings-section') : null;
    if (!section) return;
    var item = document.createElement('div');
    item.className = 'settings-item';
    item.id = 'offline-layer-setting';
    item.innerHTML =
      '<div><label>离线信息层</label>' +
      '<div class="settings-desc">把手机动态/备忘录/足迹等背景生活细节离线留存，对话时只注入极小的索引与命中细节，不挤占主模型预算</div></div>' +
      '<div style="display:flex;align-items:center;gap:8px;flex:none;">' +
      '<button id="offline-layer-rebuild-btn" class="settings-mini-btn" style="width:auto;padding:5px 10px;font-size:11px;">重建</button>' +
      '<label class="toggle-switch"><input type="checkbox" id="offline-layer-switch" checked><span class="slider"></span></label>' +
      '</div>';
    section.appendChild(item);
    var sw = item.querySelector('#offline-layer-switch');
    sw.checked = isEnabled();
    sw.addEventListener('change', function () {
      setEnabled(sw.checked);
      if (typeof window.showToast === 'function') window.showToast(sw.checked ? '离线信息层已开启' : '离线信息层已关闭');
    });
    item.querySelector('#offline-layer-rebuild-btn').addEventListener('click', function (e) {
      e.preventDefault();
      rebuildAll().then(function (n) {
        if (typeof window.showToast === 'function') window.showToast('离线信息层已重建：' + n + ' 位角色');
      });
    });
  }

  function installUiWatch() {
    injectSettingsUi();
    setInterval(function () {
      injectSettingsUi();
      var sw = document.getElementById('offline-layer-switch');
      if (sw && sw.checked !== isEnabled()) sw.checked = isEnabled();
    }, 1800);
    window.addEventListener('offline-info-layer:change', function () {
      var sw = document.getElementById('offline-layer-switch');
      if (sw) sw.checked = isEnabled();
    });
  }

  installFetchHook();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', installUiWatch);
  else installUiWatch();

  window.OfflineInfoLayer = {
    VERSION: VERSION,
    MARK: MARK,
    INFO_KEY: INFO_KEY,
    ENABLE_KEY: ENABLE_KEY,
    isEnabled: isEnabled,
    setEnabled: setEnabled,
    buildBlock: buildBlock,
    buildBlockFromEntries: buildBlockFromEntries,
    rebuildForChat: rebuildForChat,
    rebuildAll: rebuildAll,
    entriesFor: entriesFor,
    tokensOf: tokensOf,
    _matchChat: matchChat,
    _locate: locate,
    _inject: function () { return !!window.__oilFetchHooked; },
    stats: function () {
      var store = loadStore();
      var chars = store.chars || {};
      return Object.keys(chars).map(function (id) {
        var c = chars[id];
        return { id: id, name: c.name, entries: (c.entries || []).length, real: c.realCount || 0, life: c.lifeCount || 0, day: c.day, updatedAt: c.updatedAt };
      });
    }
  };
})();
