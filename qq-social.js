/* ==================================================================
   qq-social.js —— QQ「动态」门户 + 社区
   v1.0 · 20261214

   · 点底部「动态」进入门户页：两个入口「动态」「社区」
   · 动态入口 → 原好友动态（#qzone-screen 原内容，完全不动）
   · 社区入口 → 小范围交际场景（校园墙/表白墙/小区二手群/职场圈等）
     由 AI 根据所选角色的生活环境设计创建，数据持久化 + 可走 GitHub 备份
   ================================================================== */
(function () {
  'use strict';

  var KEY = 'ovo330_qq_community_v1';

  var state = null;      // { version, activeRoleKey, roles:{ [key]: {name, persona, home, communities:[]} } }
  var roles = [];        // [{key,name,persona,home}] —— 仅角色(NPC)，不含用户本人
  var userName = '我';   // 用户本人（user）的显示名，仅用于发帖/评论身份，不作为社区设计依据
  var curRoleKey = '';
  var curCommunityId = '';
  var portalMode = 'hub'; // hub | feed | community

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid() { return 'q_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7); }
  function nowText() {
    var d = new Date();
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' +
      String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function toast(msg) {
    if (typeof window.showToast === 'function') window.showToast(msg);
    else if (typeof window.showAlert === 'function') window.showAlert(msg);
    else console.log('[qq-social] ' + msg);
  }
  function hashColor(name) {
    var h = 0;
    String(name || '?').split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) >>> 0; });
    // 中性灰阶：用明度区分不同发帖人，不使用彩色
    var light = 42 + (h % 5) * 9; // 42%~78% 之间分 5 档
    return 'hsl(220 6% ' + light + '%)';
  }
  function firstChar(name) { return (String(name || '?').trim().charAt(0) || '?'); }

  /* ---------------- 持久化 ---------------- */
  function defaultState() {
    return { version: 1, activeRoleKey: '', roles: {} };
  }
  function load() {
    var s = defaultState();
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var p = JSON.parse(raw);
        if (p && p.roles && typeof p.roles === 'object') {
          s.activeRoleKey = p.activeRoleKey || '';
          s.roles = p.roles;
        }
      }
    } catch (e) { /* 坏数据重建 */ }
    return s;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }
  function roleBucket(key) {
    key = key || curRoleKey;
    if (!state.roles[key]) {
      state.roles[key] = { name: '', persona: '', home: '', communities: [] };
    }
    var b = state.roles[key];
    if (!Array.isArray(b.communities)) b.communities = [];
    return b;
  }

  /* ---------------- 角色数据（仅角色/NPC，来自 db.chats；用户本人 user 只用于发帖身份） ---------------- */
  function readLifeHome(chat) {
    try {
      var raw = localStorage.getItem('ephone-life-map-v1');
      if (!raw) return '';
      var all = JSON.parse(raw);
      var id = chat && chat.id;
      var m = all && (all[id] || (id && all['chat:' + id]));
      if (m && m.homeCity) return m.homeCity;
      if (all && all.homeCity) return all.homeCity;
    } catch (e) { /* ignore */ }
    return '';
  }
  // 读取用户本人（user）的显示名，仅用于发帖/评论署名，不作为社区设计依据
  function readUserName() {
    var n = '';
    try {
      var prof = JSON.parse(localStorage.getItem('ovo330_qq_profile_v1') || 'null');
      var active = prof && prof.personas && prof.personas.filter(function (p) { return p.id === prof.activeId; })[0];
      if (active && active.name) n = active.name;
    } catch (e) { /* ignore */ }
    if (!n) {
      try { n = localStorage.getItem('myNickname') || ''; } catch (e) { /* ignore */ }
    }
    return n || '我';
  }
  async function discoverRoles() {
    var list = [];
    userName = readUserName();

    // 角色（NPC）：只从 db.chats 读取，用户本人不作为设计依据
    try {
      if (window.db && window.db.chats) {
        var rows = await window.db.chats.toArray();
        (rows || []).forEach(function (c) {
          var settings = c.settings || {};
          var persona = settings.aiPersona || c.persona || '';
          var name = c.name || c.nickname || c.characterName || '角色';
          list.push({
            key: String(c.id || name),
            name: name,
            persona: typeof persona === 'string' ? persona : '',
            home: readLifeHome(c) || (settings.homeCity || '')
          });
        });
      }
    } catch (e) { /* ignore */ }
    return list;
  }

  /* ---------------- AI：读取 API 配置 ---------------- */
  async function readApiConfig() {
    var cfg = { proxyUrl: '', apiKey: '', model: '' };
    try {
      if (window.db && window.db.apiConfig) {
        var rows = await window.db.apiConfig.toArray();
        var r = rows && rows[0];
        if (r) {
          cfg.proxyUrl = r.proxyUrl || r.apiProxyUrl || '';
          cfg.apiKey = r.apiKey || '';
          cfg.model = r.model || r.modelId || '';
        }
      }
    } catch (e) { /* ignore */ }
    cfg.proxyUrl = cfg.proxyUrl || (document.getElementById('proxy-url') || {}).value || '';
    cfg.apiKey = cfg.apiKey || (document.getElementById('api-key') || {}).value || '';
    var sel = document.getElementById('model-select');
    cfg.model = cfg.model || (sel && sel.value) || '';
    return cfg;
  }
  function buildPrompt(role, extra) {
    var persona = role.persona ? ('角色人设：' + role.persona) : '角色人设：（未填写，请按角色名字合理设定一个普通人的日常）';
    var home = role.home || '一座普通城市';
    return [
      '你是社交场景设定助手。请为角色「' + role.name + '」设计小范围的交际场景（社区）。',
      persona,
      '角色的生活地区：' + home,
      extra || '',
      '',
      '要求：社区必须是范围很小、真实感强的交际圈，例如：某大学表白墙 / 校园二手群 / 某写字楼午休摸鱼群 / 某小区业主二手群 / 兴趣同好小群 / 老乡群 / 家长群等，要贴合角色的年龄、职业、生活环境。',
      '只输出 JSON，格式如下（不要代码块、不要解释）：',
      '{"communities":[',
      '{"name":"社区名称","type":"类型标签(如 校园/职场/小区/兴趣)","emoji":"一个emoji","desc":"一句话简介","members":成员数,',
      '"posts":[{"author":"成员昵称","text":"发言内容","likes":点赞数,"comments":[{"author":"昵称","text":"回复内容"}]}]}',
      ']}',
      '',
      '硬性要求：生成 3-5 个社区；每个社区 2-3 条 posts，每条 0-2 条 comments；文字用简短自然的中文口语；只输出合法 JSON。'
    ].join('\n');
  }
  async function callAI(prompt) {
    var cfg = await readApiConfig();
    if (!cfg.proxyUrl || !cfg.apiKey) return null; // 交由调用方走本地兜底
    var base = cfg.proxyUrl.replace(/\/+$/, '');
    if (!/\/v1$/.test(base)) base += '/v1';
    try {
      var ctl = new AbortController();
      var t = setTimeout(function () { ctl.abort(); }, 60000);
      var res = await fetch(base + '/chat/completions', {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.apiKey },
        body: JSON.stringify({
          model: cfg.model || 'gpt-4o-mini',
          messages: [
            { role: 'system', content: '你是严谨的 JSON 生成器，只输出合法 JSON，不要任何解释文字。' },
            { role: 'user', content: prompt }
          ],
          temperature: 0.9
        })
      });
      clearTimeout(t);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var j = await res.json();
      var text = ((j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '');
      text = text.replace(/```(?:json)?/g, '').replace(/```/g, '').trim();
      var s = text.indexOf('{'), e = text.lastIndexOf('}');
      if (s < 0 || e < 0) throw new Error('AI 未返回 JSON');
      return JSON.parse(text.slice(s, e + 1));
    } catch (err) {
      console.error('[qq-social] AI error', err);
      return null;
    }
  }
  function normalizeCommunities(obj, role) {
    var arr = (obj && Array.isArray(obj.communities)) ? obj.communities : [];
    return arr.slice(0, 6).map(function (c) {
      return {
        id: uid(),
        name: String(c.name || '新社区').slice(0, 40),
        type: String(c.type || '其他').slice(0, 12),
        emoji: String(c.emoji || '💬').slice(0, 4),
        desc: String(c.desc || '').slice(0, 120),
        members: Math.max(1, Number(c.members) || 12),
        createdAt: Date.now(),
        posts: (Array.isArray(c.posts) ? c.posts : []).slice(0, 8).map(function (p) {
          return {
            id: uid(),
            author: String(p.author || '成员').slice(0, 24),
            text: String(p.text || '').slice(0, 500),
            time: nowText(),
            likes: Math.max(0, Number(p.likes) || 0),
            liked: false,
            mine: false,
            comments: (Array.isArray(p.comments) ? p.comments : []).slice(0, 6).map(function (cm) {
              return { id: uid(), author: String(cm.author || '成员').slice(0, 24), text: String(cm.text || '').slice(0, 200), time: nowText() };
            })
          };
        })
      };
    }).filter(function (c) { return c.name; });
  }
  function localTemplate(role) {
    var isStu = /学生|大学|高中|初中|校园|老师|教师|教授|同学|毕业/i.test(role.persona || '');
    var isWork = /公司|职场|上班|程序员|工程师|经理|员工|白领|老板|设计|运营/i.test(role.persona || '');
    var home = role.home || '这座城';
    var base = isStu ? [
      { name: home + '大学表白墙', type: '校园', emoji: '💌', desc: '匿名表白、失物招领、找课友', members: 3200,
        posts: [{ author: '树洞君', text: '今天图书馆三楼捡到一副耳机，失主快来认领～', likes: 26, comments: [{ author: '同学A', text: '是我的！谢谢楼主！' }] }] },
      { name: '校园二手教材群', type: '校园', emoji: '📚', desc: '教材、宿舍神器、考研资料互通有无', members: 860,
        posts: [{ author: '学长', text: '高数上下册九成新，打包出，自提优惠', likes: 8, comments: [] }] },
      { name: '食堂搭子小分队', type: '兴趣', emoji: '🍜', desc: '一个人吃饭太孤单？来找个饭搭子', members: 150,
        posts: [{ author: '干饭人', text: '中午南区三食堂，有没有一起的？', likes: 12, comments: [{ author: '小透明', text: '+1' }] }] }
    ] : isWork ? [
      { name: home + '写字楼摸鱼群', type: '职场', emoji: '🐟', desc: '午休吐槽、奶茶拼单、下班约饭', members: 240,
        posts: [{ author: '隔壁工位', text: '下午三点奶茶拼单，有要的扣1', likes: 18, comments: [{ author: '打工人', text: '1' }] }] },
      { name: '行业交流小圈子', type: '职场', emoji: '💼', desc: '同行互助、内推信息、经验分享', members: 520,
        posts: [{ author: '老张', text: '整理了份入门资料，需要的私我', likes: 33, comments: [] }] },
      { name: home + '小区业主二手群', type: '小区', emoji: '🏠', desc: '闲置转让、邻里互助、团购接龙', members: 680,
        posts: [{ author: '3栋502', text: '闲置折叠自行车，50自提', likes: 6, comments: [{ author: '1栋101', text: '还在吗？' }] }] }
    ] : [
      { name: home + '同城交友群', type: '兴趣', emoji: '🌆', desc: '认识新朋友，周末一起探店', members: 430,
        posts: [{ author: '热心的邻居', text: '周末有人去新开的咖啡店吗？', likes: 14, comments: [] }] },
      { name: home + '小区二手闲置群', type: '小区', emoji: '📦', desc: '闲置换钱，邻里优先', members: 760,
        posts: [{ author: '邻居小李', text: '出一台空气炸锅，几乎全新', likes: 9, comments: [] }] },
      { name: '同城徒步搭子', type: '兴趣', emoji: '🥾', desc: '周末爬山、citywalk 约伴', members: 210,
        posts: [{ author: '领队', text: '本周六郊外轻徒步，新手友好', likes: 21, comments: [{ author: '阿May', text: '报名！' }] }] }
    ];
    return normalizeCommunities({ communities: base }, role);
  }

  /* ---------------- 视图切换 ---------------- */
  function setMode(mode) {
    portalMode = mode;
    var hub = $('qq-social-hub');
    var feed = $('qq-social-feed');
    var community = $('qq-social-community');
    var detail = $('qq-social-detail');
    if (hub) hub.style.display = mode === 'hub' ? '' : 'none';
    if (feed) feed.style.display = mode === 'feed' ? '' : 'none';
    if (community) community.style.display = mode === 'community' ? '' : 'none';
    if (detail) detail.style.display = mode === 'detail' ? '' : 'none';
    if (mode === 'community') renderCommunityList();
    if (mode === 'hub') renderHub();
    if (mode === 'detail') renderCommunityDetail();
  }

  /* ---------------- 渲染：入口页 ---------------- */
  function renderHub() {
    var role = roles.filter(function (r) { return r.key === curRoleKey; })[0];
    var nameEl = $('qq-social-hub-role');
    var cnt = $('qq-social-hub-count');
    if (!role) {
      if (nameEl) nameEl.textContent = '还没有角色，请先在聊天里创建角色';
      if (cnt) cnt.textContent = '暂无角色';
      return;
    }
    var b = roleBucket(curRoleKey);
    if (nameEl) nameEl.textContent = '为角色「' + role.name + '」设计';
    if (cnt) cnt.textContent = b.communities.length ? (b.communities.length + ' 个社区') : '还没有社区';
  }

  /* ---------------- 渲染：角色选择 ---------------- */
  function renderRoleChips() {
    var box = $('qq-community-roles');
    if (!box) return;
    if (!roles.length) {
      box.innerHTML = '<span class="qq-com-role">暂无角色，请先在聊天里创建角色</span>';
      return;
    }
    box.innerHTML = roles.map(function (r) {
      return '<span class="qq-com-role' + (r.key === curRoleKey ? ' active' : '') + '" data-role-key="' + esc(r.key) + '">' +
        esc(r.name) + '</span>';
    }).join('');
  }

  /* ---------------- 渲染：社区列表 ---------------- */
  function renderCommunityList() {
    var b = roleBucket(curRoleKey);
    renderRoleChips();
    var grid = $('qq-community-grid');
    if (!grid) return;
    if (!b.communities.length) {
      grid.innerHTML = '<div class="qq-com-empty"><div class="qq-com-empty-icon">🏘️</div>' +
        '<div>还没有为「' + esc(b.name || '这个角色') + '」创建社区</div>' +
        '<div class="qq-com-empty-sub">点上方「AI 设计社区」，按角色的生活环境自动生成</div></div>';
      return;
    }
    grid.innerHTML = b.communities.map(function (c) {
      var last = c.posts && c.posts[0];
      return '<div class="qq-com-card" data-com-id="' + esc(c.id) + '">' +
        '<div class="qq-com-card-top">' +
          '<div class="qq-com-emoji">' + esc(c.emoji || '💬') + '</div>' +
          '<div class="qq-com-card-main">' +
            '<div class="qq-com-card-name">' + esc(c.name) + '</div>' +
            '<div class="qq-com-card-desc">' + esc(c.desc) + '</div>' +
          '</div>' +
          '<span class="qq-com-type">' + esc(c.type || '社区') + '</span>' +
        '</div>' +
        '<div class="qq-com-card-foot">' +
          '<span>👥 ' + c.members + ' 人</span>' +
          '<span>💬 ' + (c.posts ? c.posts.length : 0) + ' 条动态</span>' +
          '<button class="qq-com-del" data-del-id="' + esc(c.id) + '" title="删除社区">×</button>' +
        '</div>' +
        (last ? '<div class="qq-com-preview">' + esc(last.author) + '：' + esc(last.text) + '</div>' : '') +
        '</div>';
    }).join('');
  }

  /* ---------------- 渲染：社区详情 ---------------- */
  function renderCommunityDetail() {
    var b = roleBucket(curRoleKey);
    var c = b.communities.filter(function (x) { return x.id === curCommunityId; })[0];
    if (!c) { setMode('community'); return; }
    var title = $('qq-com-detail-title');
    if (title) title.textContent = c.name;
    var meta = $('qq-com-detail-meta');
    if (meta) meta.textContent = (c.emoji || '💬') + ' ' + (c.type || '社区') + ' · ' + c.members + ' 人 · ' + esc(c.desc);
    var list = $('qq-com-posts');
    if (!list) return;
    if (!c.posts.length) {
      list.innerHTML = '<div class="qq-com-empty"><div>还没有动态，来发第一条吧</div></div>';
      return;
    }
    list.innerHTML = c.posts.map(function (p) {
      return '<div class="qq-com-post" data-post-id="' + esc(p.id) + '">' +
        '<div class="qq-com-post-head">' +
          '<div class="qq-com-post-avatar" style="background:' + hashColor(p.author) + '">' + esc(firstChar(p.author)) + '</div>' +
          '<div class="qq-com-post-who"><b>' + esc(p.author) + '</b><span>' + esc(p.time) + '</span></div>' +
        '</div>' +
        '<div class="qq-com-post-text">' + esc(p.text) + '</div>' +
        '<div class="qq-com-post-actions">' +
          '<span class="qq-com-like' + (p.liked ? ' liked' : '') + '" data-like-id="' + esc(p.id) + '">❤️ ' + p.likes + '</span>' +
          '<span class="qq-com-comment-btn" data-comment-id="' + esc(p.id) + '">💬 ' + p.comments.length + '</span>' +
        '</div>' +
        (p.comments.length ? '<div class="qq-com-comments">' + p.comments.map(function (cm) {
          return '<div class="qq-com-comment"><b>' + esc(cm.author) + '：</b>' + esc(cm.text) + '</div>';
        }).join('') + '</div>' : '') +
        '</div>';
    }).join('');
  }

  /* ---------------- AI 生成社区 ---------------- */
  async function generateCommunities() {
    var role = roles.filter(function (r) { return r.key === curRoleKey; })[0];
    if (!role) { toast('还没有角色，请先在聊天里创建角色后再设计社区'); return; }
    var btn = $('qq-com-gen-btn');
    if (btn) { btn.disabled = true; btn.textContent = 'AI 设计中…'; }
    var obj = await callAI(buildPrompt(role, ''));
    var list = obj ? normalizeCommunities(obj, role) : [];
    var usedAI = list.length > 0;
    if (!usedAI) list = localTemplate(role);
    var b = roleBucket(curRoleKey);
    b.name = role.name; b.persona = role.persona; b.home = role.home;
    b.communities = list.concat(b.communities).slice(0, 12);
    save();
    renderCommunityList();
    if (btn) { btn.disabled = false; btn.textContent = '✨ AI 设计社区'; }
    toast(usedAI ? ('已按「' + role.name + '」的生活环境生成 ' + list.length + ' 个社区') : ('已生成 ' + list.length + ' 个示例社区（配置 API 后可让 AI 按人设定制）'));
  }

  /* ---------------- 交互 ---------------- */
  function switchRole(key) {
    curRoleKey = key;
    state.activeRoleKey = key;
    save();
    var role = roles.filter(function (r) { return r.key === key; })[0];
    var b = roleBucket(key);
    if (role) { b.name = role.name; b.persona = role.persona; b.home = role.home; save(); }
    renderCommunityList();
  }
  function openCommunity(id) {
    curCommunityId = id;
    setMode('detail');
  }
  function publishPost() {
    var input = $('qq-com-post-input');
    if (!input) return;
    var text = input.value.trim();
    if (!text) { toast('写点什么再发布吧'); return; }
    var b = roleBucket(curRoleKey);
    var c = b.communities.filter(function (x) { return x.id === curCommunityId; })[0];
    if (!c) return;
    // 发帖身份是用户本人（user），不是当前查看的角色
    c.posts.unshift({ id: uid(), author: userName || '我', text: text, time: nowText(), likes: 0, liked: false, mine: true, comments: [] });
    save();
    input.value = '';
    renderCommunityDetail();
    toast('已发布到「' + c.name + '」');
  }
  function likePost(id) {
    var b = roleBucket(curRoleKey);
    var c = b.communities.filter(function (x) { return x.id === curCommunityId; })[0];
    if (!c) return;
    var p = c.posts.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    p.liked = !p.liked;
    p.likes = Math.max(0, (p.likes || 0) + (p.liked ? 1 : -1));
    save();
    renderCommunityDetail();
  }
  function addComment(id) {
    var b = roleBucket(curRoleKey);
    var c = b.communities.filter(function (x) { return x.id === curCommunityId; })[0];
    if (!c) return;
    var p = c.posts.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    var text = window.prompt && window.prompt('回复 ' + p.author + '：');
    if (!text || !text.trim()) return;
    // 评论身份是用户本人（user）
    p.comments.push({ id: uid(), author: userName || '我', text: text.trim().slice(0, 200), time: nowText() });
    save();
    renderCommunityDetail();
    toast('已回复');
  }

  function bind() {
    // 入口页两个按钮
    var toFeed = $('qq-social-to-feed');
    if (toFeed) toFeed.addEventListener('click', function () { setMode('feed'); });
    var toCom = $('qq-social-to-community');
    if (toCom) toCom.addEventListener('click', function () { reloadRoles().then(function () { setMode('community'); }); });
    // 社区按钮下方的邮箱入口：复用原邮箱界面与逻辑
    var toMail = $('qq-social-to-mail');
    if (toMail) toMail.addEventListener('click', function () {
      try { sessionStorage.setItem('ovo330_mail_from_qq', '1'); } catch (e) { /* ignore */ }
      if (typeof window.openEmailApp === 'function') window.openEmailApp();
      else if (typeof window.showScreen === 'function') window.showScreen('email-screen');
    });
    // 从 QQ 动态进入邮箱时，返回键回到动态门户；从主屏进入时仍回主屏
    window.backFromEmail = function () {
      var fromQQ = false;
      try { fromQQ = sessionStorage.getItem('ovo330_mail_from_qq') === '1'; sessionStorage.removeItem('ovo330_mail_from_qq'); } catch (e) { /* ignore */ }
      if (!fromQQ || typeof window.showScreen !== 'function') { window.showScreen('home-screen'); return; }
      window.showScreen('chat-list-screen');
      setTimeout(function () {
        var nav = document.querySelector('#chat-list-bottom-nav .nav-item[data-view="qzone-screen"]');
        if (nav && typeof nav.click === 'function') nav.click();
        else if (window.qqSocial && typeof window.qqSocial.setMode === 'function') window.qqSocial.setMode('hub');
      }, 40);
    };
    // 入口页 / 社区页返回
    var hubBack = $('qq-social-hub-back');
    if (hubBack) hubBack.addEventListener('click', function () {
      if (typeof window.showScreen === 'function') window.showScreen('home-screen');
    });
    var comBack = $('qq-community-back');
    if (comBack) comBack.addEventListener('click', function () {
      if (portalMode === 'detail') { setMode('community'); }
      else { setMode('hub'); }
    });
    var detailBack = $('qq-com-detail-back');
    if (detailBack) detailBack.addEventListener('click', function () { setMode('community'); });

    // 角色切换
    var rolesBox = $('qq-community-roles');
    if (rolesBox) rolesBox.addEventListener('click', function (e) {
      var el = e.target.closest('.qq-com-role');
      if (el) switchRole(el.getAttribute('data-role-key'));
    });
    var gen = $('qq-com-gen-btn');
    if (gen) gen.addEventListener('click', generateCommunities);

    // 社区卡片 / 删除
    var grid = $('qq-community-grid');
    if (grid) grid.addEventListener('click', function (e) {
      var del = e.target.closest('[data-del-id]');
      if (del) {
        e.stopPropagation();
        var id = del.getAttribute('data-del-id');
        var ok = window.confirm ? window.confirm('删除这个社区？') : true;
        if (!ok) return;
        var b = roleBucket(curRoleKey);
        b.communities = b.communities.filter(function (x) { return x.id !== id; });
        save();
        renderCommunityList();
        toast('社区已删除');
        return;
      }
      var card = e.target.closest('.qq-com-card');
      if (card) openCommunity(card.getAttribute('data-com-id'));
    });

    // 发帖 / 点赞 / 评论
    var pub = $('qq-com-post-publish');
    if (pub) pub.addEventListener('click', publishPost);
    var input = $('qq-com-post-input');
    if (input) input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) publishPost();
    });
    var posts = $('qq-com-posts');
    if (posts) posts.addEventListener('click', function (e) {
      var like = e.target.closest('[data-like-id]');
      if (like) { likePost(like.getAttribute('data-like-id')); return; }
      var cm = e.target.closest('[data-comment-id]');
      if (cm) { addComment(cm.getAttribute('data-comment-id')); return; }
    });

    // 每次点底部「动态」→ 回到门户页
    document.querySelectorAll('#chat-list-bottom-nav .nav-item[data-view="qzone-screen"]').forEach(function (nav) {
      // v2.9.21：角色可能在聊天里新建/删除，进入门户时重新发现，避免社区一直提示"请先创建角色"
      nav.addEventListener('click', function () {
        setTimeout(function () { reloadRoles().then(function () { setMode('hub'); }); }, 40);
      });
    });
  }

  // v2.9.21：把"重新发现角色 + 选中 + 同步桶 + 落盘 + 重绘"收敛成一处
  // init、进入门户、对外 reloadRoles 都走这里，避免角色增删后显示过期状态
  async function reloadRoles() {
    roles = await discoverRoles();
    userName = readUserName();
    if (!roles.some(function (r) { return r.key === curRoleKey; })) {
      curRoleKey = roles.length ? roles[0].key : '';
    }
    roles.forEach(function (r) {
      var b = roleBucket(r.key);
      b.name = r.name; b.persona = r.persona; b.home = r.home;
    });
    state.activeRoleKey = curRoleKey;
    save();
    if (portalMode === 'community') renderCommunityList();
    else if (portalMode === 'detail') renderCommunityDetail();
    else renderHub();
    return roles;
  }

  async function init() {
    state = load();
    curRoleKey = state.activeRoleKey;
    await reloadRoles();
    bind();
    setMode('hub');
  }

  // 对外接口（供验证脚本调用）
  window.qqSocial = {
    getMode: function () { return portalMode; },
    setMode: setMode,
    render: function () { if (portalMode === 'community') renderCommunityList(); else if (portalMode === 'detail') renderCommunityDetail(); else renderHub(); },
    getState: function () { return state; },
    getRoles: function () { return roles; },
    reloadRoles: function () { return reloadRoles(); },
    generate: generateCommunities,
    getCommunities: function (key) { return roleBucket(key || curRoleKey).communities; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
