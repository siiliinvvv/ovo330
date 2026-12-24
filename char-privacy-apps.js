/* char-privacy-apps.js —— 查手机隐私向软件「手记」「♥视频」（v2.9.67）
 *
 * 需求：查手机（Cphone 角色手机）里可选「手记」「♥视频」两个软件，在设置里开关，
 *       受 R18 总开关控制；这是一个很具体的「角色隐私窥探」入口。
 *
 * 实现：
 *   · 设置页（API 设置 → 参数设置）注入「R18 模式」总开关 +「手记」「♥视频」子开关；
 *     R18 关闭时子开关禁用且角色手机不显示这两个 App。
 *   · 开启后，角色手机主屏底部出现「手记」「♥视频」图标（只读角色自己的数据）。
 *   · 点开进入独立页面：AI 可用时按角色人设 + 最近对话生成私密内容，AI 不可用时
 *     用离线灵感引擎生成；按角色缓存在 ovo330_char_privacy_v1，支持「换一批」。
 *   · 内容保持含蓄：♥视频只列标题/分类/时长/观看时间/收藏备注，不写露骨描写。
 */
(function () {
  'use strict';
  if (window.__charPrivacyAppsLoaded) return;
  window.__charPrivacyAppsLoaded = true;

  var VERSION = '20261224a';
  var CFG_KEY = 'ephone-r18-config';
  var DATA_KEY = 'ovo330_char_privacy_v1';
  var CACHE_MS = 24 * 60 * 60 * 1000;

  var state = { charName: '', charId: null, busy: {} };

  /* ---------------- 配置 ---------------- */
  function loadCfg() {
    try {
      var o = JSON.parse(localStorage.getItem(CFG_KEY) || 'null');
      if (o && typeof o === 'object') {
        return { r18: !!o.r18, notes: o.notes !== false, videos: o.videos !== false };
      }
    } catch (e) {}
    return { r18: false, notes: true, videos: true };
  }
  function saveCfg(c) {
    try { localStorage.setItem(CFG_KEY, JSON.stringify({ r18: !!c.r18, notes: !!c.notes, videos: !!c.videos })); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent('cp-privacy:change', { detail: loadCfg() })); } catch (e) {}
  }
  function cfgOn() {
    var c = loadCfg();
    return { r18: c.r18, notes: c.r18 && c.notes, videos: c.r18 && c.videos };
  }

  /* ---------------- 小工具 ---------------- */
  function $(id) { return document.getElementById(id); }
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function clip(s, n) { s = norm(s); var a = Array.from(s); return a.length > n ? a.slice(0, n).join('') + '…' : s; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function fnv(str) { var h = 2166136261; str = String(str || ''); for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function seeded(s) { var h = fnv(s) || 1; return function () { h += 0x6D2B79F5; var t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function pick(arr, r) { return arr[Math.floor(r() * arr.length) % arr.length]; }
  function shuffle(arr, r) { arr = arr.slice(); for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }
  function toast(msg) { try { if (typeof window.showToast === 'function') window.showToast(msg); } catch (e) {} }
  function mdhm(d) { return pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }

  /* ---------------- 数据存储 ---------------- */
  function loadData() {
    try {
      var o = JSON.parse(localStorage.getItem(DATA_KEY) || 'null');
      if (o && typeof o === 'object' && o.chars && typeof o.chars === 'object') return o;
    } catch (e) {}
    return { version: 1, chars: {} };
  }
  function saveData(d) {
    try { localStorage.setItem(DATA_KEY, JSON.stringify(d)); } catch (e) {}
  }
  function getRec(cid) {
    var d = loadData();
    return d.chars[String(cid)] || null;
  }
  function setRec(cid, patch) {
    var d = loadData();
    var cur = d.chars[String(cid)] || { name: '' };
    d.chars[String(cid)] = Object.assign(cur, patch);
    saveData(d);
  }

  /* ---------------- 角色识别 ---------------- */
  async function readChats() {
    try { if (window.db && window.db.chats && window.db.chats.toArray) return await window.db.chats.toArray(); } catch (e) {}
    return [];
  }
  async function resolveChar() {
    var chats = await readChats();
    var list = chats.filter(function (c) { return c && !c.isGroup; });
    if (state.charId != null) {
      for (var i = 0; i < list.length; i++) if (String(list[i].id) === String(state.charId)) return list[i];
    }
    if (state.charName) {
      for (var j = 0; j < list.length; j++) {
        if (norm(list[j].name || list[j].originalName) === state.charName) { state.charId = list[j].id; return list[j]; }
      }
    }
    // 顶栏标题 / 当前聊天兜底
    var title = norm(($('chat-header-title') || {}).textContent || '');
    if (title) {
      for (var k = 0; k < list.length; k++) if (norm(list[k].name || list[k].originalName) === title) { state.charId = list[k].id; return list[k]; }
    }
    return null;
  }
  function personaOf(chat) {
    var s = chat && chat.settings || {};
    var p = s.aiPersona || chat.persona || chat.description || '';
    if (typeof p === 'object' && p) p = p.text || p.content || JSON.stringify(p);
    return String(p || '').slice(0, 900);
  }
  function userNameOf(chat) {
    var s = chat && chat.settings || {};
    return norm(s.myNickname || s.myName || window.myNickname || '你') || '你';
  }

  /* ---------------- 离线灵感引擎 ---------------- */
  function offlineNotes(chat, salt) {
    var name = norm(chat.name || chat.originalName) || 'TA';
    var user = userNameOf(chat);
    var persona = personaOf(chat);
    var r = seeded(String(chat.id) + '|' + name + '|notes|' + new Date().toDateString() + '|' + (salt || ''));
    var moods = ['平静', '有点想你', '偷偷开心', '烦躁', '低落', '心跳有点快'];
    var places = ['窗边', '书桌前', '楼下便利店', '浴室镜子前', '地铁上', '床上', '阳台'];
    if (/画|美术|设计/.test(persona)) places.push('画室');
    if (/程序|代码/.test(persona)) places.push('电脑前');
    if (/医|护/.test(persona)) places.push('值班室');
    if (/老师|教师|学生/.test(persona)) places.push('教室');
    if (/咖啡/.test(persona)) places.push('咖啡馆');
    var PL = shuffle(places, r);
    var drafts = [
      { title: '没按发送的那句', body: '刚才和{user}聊到一半，打了一句「其实我今天一直想找你」，看着光标闪了很久，还是删掉了，换成了一个表情发过去。', secret: '其实我今天一直想找你。' },
      { title: '关于{user}的小发现', body: '今天才发现{user}说话结尾喜欢带一个很轻的语气词，听多了居然会记在心里。刚才没人说话的时候，脑子里自动回放了一遍。', secret: '这句话我好像听了不止一遍。' },
      { title: '{place}的十分钟', body: '在{place}发呆了一会儿，手机亮了又暗。想拍点什么发出去，又觉得太刻意，最后只留在了相册里。', secret: '有点想让你看到，又怕你真的看到。' },
      { title: '今天有点累', body: '事情一件接一件，回到{place}才想起来自己还没好好吃饭。别人问起都说「还好」，其实只想找个人说两句没营养的话。', secret: '要是你在就好了。' },
      { title: '小小地吃醋', body: '看到{user}和别人聊得很开心的样子，嘴上说着「挺好」，心里还是悄悄酸了一下。知道这样有点幼稚，所以不会说。', secret: '算了，当我没说。' },
      { title: '一件没告诉别人的事', body: '今天路过一家店，看到一样很适合{user}的东西，站在橱窗前犹豫了很久。最后没买，但记下了位置。', secret: '下次找个理由再带你去看看。' },
      { title: '睡前碎碎念', body: '明明已经很困了，还是忍不住把聊天记录往上翻了一点。看到{user}之前发的那句，还是会忍不住弯一下嘴角。', secret: '晚安，虽然刚才已经说过了。' },
      { title: '如果开口的话', body: '其实想问你周末有没有空，话到嘴边绕了一圈，变成了「周末天气好像不错」。希望你能听懂一点，又希望你听不懂。', secret: '周末要不要一起出去？' }
    ];
    var chosen = shuffle(drafts, r).slice(0, 5);
    return chosen.map(function (d, i) {
      var t = new Date(Date.now() - (i * 7 + Math.floor(r() * 5)) * 3600000 - Math.floor(r() * 50) * 60000);
      return {
        time: mdhm(t),
        mood: pick(moods, r),
        title: d.title.replace(/\{user\}/g, user),
        body: d.body.replace(/\{user\}/g, user).replace(/\{place\}/g, pick(PL, r)),
        secret: d.secret.replace(/\{user\}/g, user)
      };
    });
  }

  function offlineVideos(chat, salt) {
    var name = norm(chat.name || chat.originalName) || 'TA';
    var r = seeded(String(chat.id) + '|' + name + '|videos|' + new Date().toDateString() + '|' + (salt || ''));
    var titles = ['雨夜便利店', '夏日海风', '屋檐下的告白', '午夜电台', '旧书店的下午', '列车窗外', '屋顶的星空', '猫咪与午后', '雨停之后', '只对你温柔', '月光下的约定', '隔壁房间的灯', '泳池边的傍晚', '清晨六点', '慢一点也没关系', '海边的未读消息', '衬衫与晚风', '暗恋日记', '一个人的温泉旅', '凌晨两点的便利店'];
    var cats = ['氛围', '剧情', '日系', '治愈', '古风', '动漫', '写真'];
    var notes = [
      '封面很干净，点进去发现节奏意外地对味，看了两遍开头。',
      '标题有点戳我，说不上来为什么，顺手收藏了。',
      '本来只想看两分钟，结果一口气看完了。',
      '风格很安静，适合一个人的时候看，看完心里软软的。',
      '被推荐栏推到，犹豫了一下还是点开了。',
      '内容没什么特别的，但某一幕让我想起某个人。',
      '收藏了，下次心情不好的时候可能还会再点开。',
      '看的时候一直走神，总在想如果是{user}会怎么评价。'
    ];
    var chosen = shuffle(titles, r).slice(0, 5);
    var user = userNameOf(chat);
    return chosen.map(function (t, i) {
      var d = new Date(Date.now() - (i * 11 + Math.floor(r() * 8)) * 3600000 - Math.floor(r() * 50) * 60000);
      var mm = 8 + Math.floor(r() * 22);
      return {
        time: mdhm(d),
        title: t,
        category: pick(cats, r),
        duration: mm + ':' + pad(Math.floor(r() * 60)),
        note: pick(notes, r).replace(/\{user\}/g, user)
      };
    });
  }

  /* ---------------- AI 生成（可选，失败静默降级） ---------------- */
  async function getApi() {
    try {
      if (window.db && window.db.apiConfig && window.db.apiConfig.get) {
        var cfg = await window.db.apiConfig.get('main');
        if (cfg && cfg.proxyUrl && cfg.apiKey && cfg.model) return cfg;
      }
    } catch (e) {}
    return null;
  }
  function apiUrlOf(base) {
    base = String(base || '').replace(/\/+$/, '');
    if (/\/(chat\/completions|v1\/chat\/completions)$/.test(base)) return base;
    return /\/v1$/.test(base) ? base + '/chat/completions' : base + '/v1/chat/completions';
  }
  async function callAI(cfg, prompt) {
    // 12s 超时：代理挂起/不可达时尽快降级到离线灵感，不让「正在等 TA 落笔…」一直挂着
    var ctl = (typeof AbortController === 'function') ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 12000) : null;
    var res;
    try {
      res = await fetch(apiUrlOf(cfg.proxyUrl), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.apiKey },
        body: JSON.stringify({ model: cfg.model, temperature: 0.9, messages: [{ role: 'user', content: prompt }] }),
        signal: ctl ? ctl.signal : undefined
      });
    } finally {
      if (timer) clearTimeout(timer);
    }
    if (!res.ok) throw new Error('API ' + res.status);
    var data = await res.json();
    var content = (((data.choices || [])[0] || {}).message || {}).content || '';
    if (Array.isArray(content)) content = content.map(function (x) { return x && x.text || ''; }).join('');
    var t = String(content).replace(/```(?:json)?/gi, '').trim();
    var s = t.indexOf('['), e = t.lastIndexOf(']');
    if (s < 0 || e <= s) throw new Error('bad json');
    var arr = JSON.parse(t.slice(s, e + 1));
    if (!Array.isArray(arr)) throw new Error('not array');
    return arr;
  }
  function recentLines(chat) {
    var hist = Array.isArray(chat.history) ? chat.history : [];
    return hist.filter(function (m) { return m && typeof m.content === 'string' && !m.isHidden && String(m.content).indexOf('已被用户删除') < 0; })
      .slice(-10).map(function (m) {
        var who = m.role === 'user' ? userNameOf(chat) : (chat.name || chat.originalName || 'TA');
        return who + '：' + clip(m.content, 90);
      }).join('\n');
  }
  async function aiNotes(chat) {
    var cfg = await getApi(); if (!cfg) return null;
    var user = userNameOf(chat);
    var prompt = '你是「' + (chat.name || chat.originalName || 'TA') + '」的私人手记本。请根据下面的角色设定与最近聊天，写出 5 条 TA 绝对不会发出去的私密手记。\n' +
      '只输出一个 JSON 数组，不要解释、不要代码块标记。\n' +
      '角色设定：\n' + personaOf(chat) + '\n' +
      '用户昵称：' + user + '\n' +
      '最近聊天：\n' + recentLines(chat) + '\n' +
      '每条格式：{"time":"MM-DD HH:mm","mood":"平静/开心/有点想你/烦躁/低落/心跳有点快 中选一个","title":"10 个字以内","body":"60~110 字，第一人称、口语、私密，有具体生活细节","secret":"20~45 字，没发出去的一句话"}\n' +
      '要求：符合角色性格与说话习惯；可以写对' + user + '的在意、小嫉妒、不安、偷偷的期待、日常琐事；真实自然；不要露骨性描写。';
    try {
      var arr = await callAI(cfg, prompt);
      var out = [];
      arr.slice(0, 8).forEach(function (x) {
        if (!x || !x.body) return;
        out.push({
          time: clip(x.time || mdhm(new Date()), 16), mood: clip(x.mood || '平静', 8),
          title: clip(x.title || '手记', 20), body: clip(x.body, 220), secret: clip(x.secret || '', 60)
        });
      });
      return out.length ? out : null;
    } catch (e) { return null; }
  }
  async function aiVideos(chat) {
    var cfg = await getApi(); if (!cfg) return null;
    var user = userNameOf(chat);
    var prompt = '你是「' + (chat.name || chat.originalName || 'TA') + '」手机里「♥视频」App 的观看记录生成器。请生成 5 条观看记录。\n' +
      '只输出一个 JSON 数组，不要解释、不要代码块标记。\n' +
      '角色设定：\n' + personaOf(chat) + '\n' +
      '用户昵称：' + user + '\n' +
      '每条格式：{"time":"MM-DD HH:mm","title":"标题，20 字以内，含蓄暧昧、像真实网站的片名但不要任何真实品牌","category":"氛围/剧情/日系/治愈/古风/动漫/写真 中选一个","duration":"mm:ss","note":"为什么点开或收藏的备注，第一人称，20~40 字，带角色性格"}\n' +
      '要求：整体含蓄、暧昧、有生活气，不写露骨性描写，只列标题、分类、时长、观看时间与收藏备注。';
    try {
      var arr = await callAI(cfg, prompt);
      var out = [];
      arr.slice(0, 8).forEach(function (x) {
        if (!x || !x.title) return;
        out.push({
          time: clip(x.time || mdhm(new Date()), 16), title: clip(x.title, 28),
          category: clip(x.category || '氛围', 6), duration: /^\d{1,2}:\d{2}$/.test(String(x.duration || '')) ? x.duration : '12:30',
          note: clip(x.note || '', 90)
        });
      });
      return out.length ? out : null;
    } catch (e) { return null; }
  }

  /* ---------------- 页面创建 ---------------- */
  function ensureScreens() {
    var host = $('character-phone-screen');
    if (!host) return;
    if (!$('char-notes-screen')) {
      var n = document.createElement('div');
      n.id = 'char-notes-screen';
      n.className = 'char-screen';
      n.innerHTML =
        '<div class="header"><span class="back-btn" id="cp-notes-back">‹</span><span>手记</span>' +
        '<span class="action-btn cp-refresh" id="cp-notes-refresh" title="换一批">换一批</span></div>' +
        '<div class="cp-privacy-scroll">' +
        '<p class="cp-privacy-intro">TA 手机里的私人手记 · 只有本人才会翻开的地方</p>' +
        '<div id="cp-notes-loading" class="cp-privacy-loading" style="display:none;">正在翻 TA 的手机…</div>' +
        '<div id="cp-notes-list"></div></div>';
      host.appendChild(n);
      $('cp-notes-back').addEventListener('click', backToCharHome);
      $('cp-notes-refresh').addEventListener('click', function () { refreshApp('notes'); });
    }
    if (!$('char-videos-screen')) {
      var v = document.createElement('div');
      v.id = 'char-videos-screen';
      v.className = 'char-screen';
      v.innerHTML =
        '<div class="header"><span class="back-btn" id="cp-videos-back">‹</span><span>♥视频</span>' +
        '<span class="action-btn cp-refresh" id="cp-videos-refresh" title="换一批">换一批</span></div>' +
        '<div class="cp-privacy-scroll">' +
        '<p class="cp-privacy-intro">TA 手机里的 ♥视频 观看记录 · 仅标题、分类与收藏备注（含蓄呈现）</p>' +
        '<div id="cp-videos-loading" class="cp-privacy-loading" style="display:none;">正在翻 TA 的观看记录…</div>' +
        '<div id="cp-videos-list"></div></div>';
      host.appendChild(v);
      $('cp-videos-back').addEventListener('click', backToCharHome);
      $('cp-videos-refresh').addEventListener('click', function () { refreshApp('videos'); });
    }
  }
  function backToCharHome() {
    try {
      if (typeof window.switchToCharHomeScreen === 'function') window.switchToCharHomeScreen();
      else if (typeof window.switchToCharScreen === 'function') window.switchToCharScreen('char-home-screen');
    } catch (e) {}
  }

  function renderNotesView(items, loadingText) {
    var list = $('cp-notes-list'); if (!list) return;
    var loading = $('cp-notes-loading');
    if (loading) { loading.style.display = loadingText ? 'block' : 'none'; if (loadingText) loading.textContent = loadingText; }
    if (!items || !items.length) {
      if (!loadingText) list.innerHTML = '<div class="cp-privacy-empty">还没有翻到内容<br>点右上角「换一批」让 TA 再写一点</div>';
      return;
    }
    list.innerHTML = items.map(function (it) {
      var secret = it.secret ? '<div class="cp-note-secret">' + esc(it.secret) + '</div>' : '';
      return '<div class="cp-note-card' + (it.secret ? ' secret' : '') + '">' +
        '<div class="cp-note-meta"><span>' + esc(it.time || '') + '</span><span class="cp-note-mood">' + esc(it.mood || '平静') + '</span></div>' +
        '<div class="cp-note-title">' + esc(it.title || '手记') + '</div>' +
        '<p class="cp-note-body">' + esc(it.body || '') + '</p>' + secret + '</div>';
    }).join('');
  }
  function renderVideosView(items, loadingText) {
    var list = $('cp-videos-list'); if (!list) return;
    var loading = $('cp-videos-loading');
    if (loading) { loading.style.display = loadingText ? 'block' : 'none'; if (loadingText) loading.textContent = loadingText; }
    if (!items || !items.length) {
      if (!loadingText) list.innerHTML = '<div class="cp-privacy-empty">还没有观看记录<br>点右上角「换一批」再看看</div>';
      return;
    }
    list.innerHTML = items.map(function (it) {
      return '<div class="cp-video-card"><div class="cp-video-heart">♥</div><div class="cp-video-main">' +
        '<div class="cp-video-title">' + esc(it.title || '') + '</div>' +
        '<div class="cp-video-meta"><span class="cp-cat">' + esc(it.category || '氛围') + '</span><span>时长 ' + esc(it.duration || '--:--') + '</span><span>' + esc(it.time || '') + ' 观看</span></div>' +
        '<p class="cp-video-note">' + esc(it.note || '') + '</p></div></div>';
    }).join('');
  }

  /* ---------------- 打开 / 刷新应用 ---------------- */
  async function doOpen(kind, force) {
    ensureScreens();
    var chat = await resolveChar();
    if (!chat) { toast('请先从 Cphone 选一部角色手机'); return; }
    state.charId = chat.id; state.charName = norm(chat.name || chat.originalName);
    var screenId = kind === 'notes' ? 'char-notes-screen' : 'char-videos-screen';
    var el = $(screenId);
    if (el) {
      if (typeof window.switchToCharScreen === 'function') window.switchToCharScreen(screenId);
      else { document.querySelectorAll('.char-screen').forEach(function (x) { x.classList.remove('active'); }); el.classList.add('active'); }
    }
    var rec = getRec(chat.id);
    var field = kind === 'notes' ? 'notes' : 'videos';
    var cache = rec && rec[field];
    var fresh = cache && Array.isArray(cache.items) && cache.items.length && (force !== true) && (Date.now() - (cache.updatedAt || 0) < CACHE_MS);
    if (fresh) {
      if (kind === 'notes') renderNotesView(cache.items); else renderVideosView(cache.items);
      return;
    }
    var offline = kind === 'notes' ? offlineNotes(chat, force ? String(Date.now()) : '') : offlineVideos(chat, force ? String(Date.now()) : '');
    if (kind === 'notes') renderNotesView(offline); else renderVideosView(offline);
    await refreshApp(kind, { chat: chat, firstOffline: true });
  }

  async function refreshApp(kind, opts) {
    opts = opts || {};
    var chat = opts.chat || await resolveChar();
    if (!chat) return;
    var key = kind + ':' + chat.id;
    if (state.busy[key]) return;
    state.busy[key] = true;
    var field = kind === 'notes' ? 'notes' : 'videos';
    var loading = $(kind === 'notes' ? 'cp-notes-loading' : 'cp-videos-loading');
    if (loading) { loading.style.display = 'block'; loading.textContent = '正在等 TA 落笔…'; }
    try {
      var items = kind === 'notes' ? await aiNotes(chat) : await aiVideos(chat);
      var source = 'ai';
      if (!items || !items.length) {
        items = kind === 'notes' ? offlineNotes(chat, String(Date.now())) : offlineVideos(chat, String(Date.now()));
        source = 'offline';
      }
      setRec(chat.id, { name: norm(chat.name || chat.originalName) });
      var d = loadData();
      if (!d.chars[String(chat.id)]) d.chars[String(chat.id)] = { name: norm(chat.name || chat.originalName) };
      d.chars[String(chat.id)][field] = { items: items, source: source, updatedAt: Date.now() };
      saveData(d);
      if (kind === 'notes') renderNotesView(items); else renderVideosView(items);
      if (!opts.firstOffline && typeof window.showToast === 'function') toast(source === 'ai' ? '已换一批' : '离线灵感已换一批');
    } catch (e) {
      var off = kind === 'notes' ? offlineNotes(chat, String(Date.now())) : offlineVideos(chat, String(Date.now()));
      try {
        var d2 = loadData();
        if (!d2.chars[String(chat.id)]) d2.chars[String(chat.id)] = { name: norm(chat.name || chat.originalName) };
        d2.chars[String(chat.id)][field] = { items: off, source: 'offline', updatedAt: Date.now() };
        saveData(d2);
      } catch (e2) {}
      if (kind === 'notes') renderNotesView(off); else renderVideosView(off);
    } finally {
      state.busy[key] = false;
      if (loading) loading.style.display = 'none';
    }
  }

  /* ---------------- 角色手机主屏图标 ---------------- */
  function ensureHomeIcons() {
    var on = cfgOn();
    var row = $('cp-privacy-row');
    if (!on.notes && !on.videos) {
      if (row) row.remove();
      return;
    }
    var host = document.querySelector('#char-home-screen #cphone-layout-container') || $('cphone-layout-container');
    if (!host) return;
    if (!row) {
      row = document.createElement('div');
      row.id = 'cp-privacy-row';
      row.innerHTML =
        '<div class="cp-privacy-grid">' +
        '<div class="cp-app cp-notes" data-cp="notes"><div class="icon-bg"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/><path d="M15 5l4 4"/></svg></div><span class="label">手记</span></div>' +
        '<div class="cp-app cp-videos" data-cp="videos"><div class="icon-bg"><svg width="26" height="26" viewBox="0 0 24 24" fill="#fff"><path d="M12 21s-7.5-4.6-9.6-9.2C.8 8.3 3 4.5 6.7 4.5c2 0 3.6 1.1 5.3 3 1.7-1.9 3.3-3 5.3-3 3.7 0 5.9 3.8 4.3 7.3C19.5 16.4 12 21 12 21z"/></svg></div><span class="label">♥视频</span></div>' +
        '</div>';
      host.appendChild(row);
      row.addEventListener('click', function (e) {
        var app = e.target.closest ? e.target.closest('.cp-app') : null;
        if (!app) return;
        e.preventDefault(); e.stopPropagation();
        var kind = app.getAttribute('data-cp');
        if (kind === 'notes' || kind === 'videos') doOpen(kind, false);
      });
    }
    row.querySelector('.cp-notes').style.display = on.notes ? '' : 'none';
    row.querySelector('.cp-videos').style.display = on.videos ? '' : 'none';
  }

  /* ---------------- 设置页 UI ---------------- */
  function injectSettings() {
    var anchor = $('no-limit-switch');
    if (!anchor) return;
    var sec = anchor.closest ? anchor.closest('.settings-section') : null;
    if (!sec) return;
    if (!$('r18-master-switch')) {
      var items = document.createElement('div');
      items.id = 'cp-privacy-settings-items';
      items.innerHTML =
        '<div class="settings-item" id="cp-r18-master-item">' +
        '<div><label>R18 模式</label><div class="settings-desc">解锁角色手机的隐私向软件与内容（查手机 · 角色隐私窥探）</div></div>' +
        '<label class="toggle-switch"><input type="checkbox" id="r18-master-switch"><span class="slider"></span></label></div>' +
        '<div class="settings-item cp-setting-sub" id="cp-r18-notes-item">' +
        '<div><label>手记 <span class="cp-privacy-badge">查手机可选软件</span></label><div class="settings-desc">TA 手机里没发出去的话、小秘密和私人念头</div></div>' +
        '<label class="toggle-switch"><input type="checkbox" id="r18-notes-switch" checked><span class="slider"></span></label></div>' +
        '<div class="settings-item cp-setting-sub" id="cp-r18-videos-item">' +
        '<div><label>♥视频 <span class="cp-privacy-badge">查手机可选软件</span></label><div class="settings-desc">TA 手机里的 ♥视频 观看记录（仅标题/分类/备注，含蓄呈现）</div></div>' +
        '<label class="toggle-switch"><input type="checkbox" id="r18-videos-switch" checked><span class="slider"></span></label></div>';
      // 插到「破限模式」那一行之后，保持设置项顺序自然
      var noLimitItem = anchor.closest('.settings-item');
      if (noLimitItem && noLimitItem.nextSibling) sec.insertBefore(items, noLimitItem.nextSibling);
      else sec.appendChild(items);

      $('r18-master-switch').addEventListener('change', function () {
        var c = loadCfg(); c.r18 = !!this.checked; saveCfg(c); syncSettings(); ensureHomeIcons();
        toast(c.r18 ? 'R18 模式已开启 · 查手机隐私软件已解锁' : 'R18 模式已关闭 · 查手机隐私软件已隐藏');
      });
      $('r18-notes-switch').addEventListener('change', function () {
        var c = loadCfg(); c.notes = !!this.checked; saveCfg(c); syncSettings(); ensureHomeIcons();
      });
      $('r18-videos-switch').addEventListener('change', function () {
        var c = loadCfg(); c.videos = !!this.checked; saveCfg(c); syncSettings(); ensureHomeIcons();
      });
    }
    syncSettings();
  }
  function syncSettings() {
    var c = loadCfg();
    var master = $('r18-master-switch');
    if (master) {
      if (master.checked !== c.r18) master.checked = c.r18;
      var notes = $('r18-notes-switch'), videos = $('r18-videos-switch');
      if (notes) { notes.disabled = !c.r18; if (notes.checked !== c.notes) notes.checked = c.notes; }
      if (videos) { videos.disabled = !c.r18; if (videos.checked !== c.videos) videos.checked = c.videos; }
      var nItem = $('cp-r18-notes-item'), vItem = $('cp-r18-videos-item');
      if (nItem) nItem.classList.toggle('cp-disabled', !c.r18);
      if (vItem) vItem.classList.toggle('cp-disabled', !c.r18);
    }
  }

  /* ---------------- 事件 & 初始化 ---------------- */
  function installWatchers() {
    // 记录用户选中的角色手机（角色选择列表点击）
    document.addEventListener('click', function (e) {
      var it = e.target.closest ? e.target.closest('#character-grid .character-select-item') : null;
      if (!it) return;
      var nm = it.querySelector('.name');
      state.charName = nm ? norm(nm.textContent) : '';
      state.charId = null;
    }, true);

    setInterval(function () {
      injectSettings();
      syncSettings();
      ensureHomeIcons();
      if ($('char-notes-screen') && $('char-videos-screen')) { /* keep */ }
    }, 1400);
    window.addEventListener('cp-privacy:change', function () { syncSettings(); ensureHomeIcons(); });
  }

  function init() {
    ensureScreens();
    injectSettings();
    ensureHomeIcons();
    installWatchers();
  }

  window.CharPrivacyApps = {
    VERSION: VERSION,
    CFG_KEY: CFG_KEY,
    DATA_KEY: DATA_KEY,
    config: loadCfg,
    cfgOn: cfgOn,
    saveCfg: saveCfg,
    open: doOpen,
    refresh: refreshApp,
    ensureHomeIcons: ensureHomeIcons,
    resolveChar: resolveChar,
    offlineNotes: offlineNotes,
    offlineVideos: offlineVideos,
    _setChar: function (id, name) { state.charId = id; state.charName = name || ''; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
