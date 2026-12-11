/* ==========================================================================
 * xhs-core.js —— 小红书模块业务逻辑
 * 界面结构来自 03-OVOii，数据/AI 走 EPHONE 运行时（见 xhs-bridge.js）
 * ========================================================================== */
(function () {
  'use strict';

  const S = function () { return window.XHS.state; };
  const persist = function () { return window.XHS.saveState(); };
  const esc = function (s) { return window.escapeHtml(s); };

  /* ============================ 小工具 ============================ */
  const COLORS = ['#1da1f2', '#ff2442', '#7856ff', '#00ba7c', '#ff7a00', '#536471', '#e0245e', '#17bf63'];

  function hashColor(str) {
    let h = 0;
    str = String(str || '');
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    return COLORS[Math.abs(h) % COLORS.length];
  }
  function fmtNum(n) {
    n = Number(n) || 0;
    if (n >= 100000000) return (n / 100000000).toFixed(1) + '亿';
    if (n >= 10000) return (n / 10000).toFixed(1) + '万';
    return String(n);
  }
  function timeSince(ts) {
    const diff = Date.now() - (Number(ts) || Date.now());
    const m = Math.floor(diff / 60000);
    if (m < 1) return '刚刚';
    if (m < 60) return m + '分钟';
    const h = Math.floor(m / 60);
    if (h < 24) return h + '小时';
    const d = Math.floor(h / 24);
    if (d < 30) return d + '天';
    return Math.floor(d / 30) + '个月';
  }
  function rand(n) { return Math.floor(Math.random() * n); }

  // 由字符串派生的稳定数字：同一 id 每次渲染结果一致，避免数字乱跳
  function stableNum(str, max) {
    let h = 0;
    str = String(str || '');
    for (let i = 0; i < str.length; i++) h = (h * 33 + str.charCodeAt(i)) | 0;
    return Math.abs(h) % (max || 1);
  }

  // 头像：有图用图，无图用首字
  function avatarHtml(name, url, extraStyle) {
    const st = extraStyle || '';
    if (url) return '<div class="post-avatar" style="background-image:url(\'' + url + '\');' + st + '"></div>';
    const ch = (name || '?').trim().charAt(0) || '?';
    return '<div class="post-avatar" style="background-color:' + hashColor(name) + ';color:#fff;' + st + '">' + esc(ch) + '</div>';
  }

  function myProfile() { return S().profile; }
  function myAvatar() { return S().profile.avatar || ''; }

  function findPost(id) {
    return S().posts.find(function (p) { return p.id === id; }) || null;
  }

  /* ============================ 提示气泡 ============================ */
  function toast(msg) { window.showToast(msg); }

  /* ============================ 页面切换 ============================ */
  // 顶部安全区：EPHONE 的状态栏只在部分页面显示，这里按实际高度让位
  function applyTopOffset() {
    const app = document.getElementById('xhs-app');
    if (!app) return;
    const sb = document.getElementById('status-bar');
    let h = 0;
    if (sb && sb.offsetHeight && window.getComputedStyle(sb).display !== 'none') h = sb.offsetHeight;
    // 只写入状态栏高度，系统安全区与呼吸位由 CSS 组合计算
    app.style.setProperty('--xhs-status-h', h + 'px');
  }
  window.updateXhsStatusBar = applyTopOffset;

  function switchXhsTab(tab, el) {
    document.querySelectorAll('#xhs-app .xhs-content-view').forEach(function (v) { v.classList.remove('active'); });
    document.querySelectorAll('#xhs-app .xhs-bottom-nav .xhs-tab').forEach(function (t) { t.classList.remove('active'); });
    const view = document.getElementById('xhs' + tab.charAt(0).toUpperCase() + tab.slice(1) + 'View');
    if (view) view.classList.add('active');
    if (el) el.classList.add('active');
    else {
      const t = document.querySelector('.xhs-bottom-nav .xhs-tab[onclick*="\'' + tab + '\'"]');
      if (t) t.classList.add('active');
    }

    const navBar = document.getElementById('xhsTopNavBar');
    const fab = document.getElementById('newPostFab');
    if (navBar) navBar.style.display = (tab === 'home') ? 'flex' : 'none';
    if (fab) fab.style.display = (tab === 'home') ? 'flex' : 'none';

    // 顶部安全区随状态栏高度自适应
    applyTopOffset();

    if (tab === 'me') renderXhsProfile();
    if (tab === 'notifications') renderXhsNotifications();
    if (tab === 'messages') renderXhsDMList();
    if (tab === 'search') renderTrends();
    if (tab === 'home') { renderXhsNavAvatar(); }
  }

  function switchXhsSubTab(tab, el) {
    S().settings.subTab = tab;
    persist();
    document.querySelectorAll('#xhsHomeView .trends-tab').forEach(function (t) { t.classList.remove('active'); });
    if (el) el.classList.add('active');
    document.querySelectorAll('#xhs-app .xhs-timeline-container').forEach(function (c) { c.classList.remove('active'); });
    const box = document.getElementById(tab + 'Timeline');
    if (box) box.classList.add('active');

    if (!document.querySelectorAll('#' + tab + 'Timeline .post-item').length) {
      renderTimeline(true);
    }
  }

  /* ============================ 时间线 ============================ */
  function activeCharacters() {
    const ids = S().settings.activeAiIds || [];
    const chars = S().characters || [];
    if (!ids.length) return chars.slice(0, 6);
    return chars.filter(function (c) { return ids.indexOf(c.id) >= 0; });
  }

  function worldviewFor(kind) {
    const id = (S().settings.worldviewIds || {})[kind];
    return S().worldviews.find(function (w) { return w.id === id; }) || null;
  }

  function buildContext(kind) {
    const wv = worldviewFor(kind);
    const chars = activeCharacters();
    const rules = S().rules || [];
    return [
      wv ? '【世界观】' + wv.name + '：' + wv.description : '',
      chars.length ? '【参与角色】\n' + chars.map(function (c) { return '- ' + c.name + (c.role ? '（' + c.role + '）' : ''); }).join('\n') : '',
      rules.length ? '【社区规则】\n' + rules.map(function (r) { return '- ' + r.name + '：' + r.description; }).join('\n') : ''
    ].filter(Boolean).join('\n\n');
  }

  async function generatePosts(kind, count) {
    const ctx = buildContext(kind);
    const n = count || (4 + rand(4));
    const prompt =
      '你是一个社交媒体内容模拟器，要为虚构世界的「小红书」(类似 Twitter/微博) 生成真实感极强的帖子。\n\n' +
      (ctx || '【设定】现代都市日常，角色都是普通年轻人的朋友关系。') + '\n\n' +
      '【板块】' + ({ recommended: '推荐（生活分享、种草、吐槽）', following: '关注（朋友之间的日常互动）', gossip: '八卦（小道消息、围观、争议）' }[kind] || '推荐') + '\n\n' +
      '【要求】\n' +
      '1. 生成 ' + n + ' 条帖子，每条正文 25～110 字，口语化，有具体细节和情绪，像真人随手发的。\n' +
      '2. 作者用上面「参与角色」里的名字；如果没有角色就编造普通网友昵称。\n' +
      '3. 不要出现「根据设定」「作为AI」这类元叙述，不要用 Markdown。\n' +
      '4. 帖子之间要有差异：不同话题、不同语气。\n\n' +
      '【输出】只输出 JSON 数组，格式：[{"author":"作者名","content":"正文","tag":"话题标签"}]';

    const arr = await window.XHS.ai(prompt, { json: true, temperature: 1 });
    if (!Array.isArray(arr)) throw new Error('返回格式不正确');
    return arr.slice(0, n).map(function (it) {
      const name = String(it.author || '路人').trim();
      const char = (S().characters || []).find(function (c) { return c.name === name; });
      return {
        id: 'p_' + window.generateUniqueId(),
        authorId: char ? char.id : '',
        authorName: name,
        authorAvatar: char ? (char.avatar || '') : '',
        content: String(it.content || '').trim(),
        tag: it.tag || '',
        category: kind,
        timestamp: Date.now() - rand(1000 * 60 * 60 * 8),
        likes: rand(900) + 12,
        views: rand(9000) + 300,
        liked: false,
        comments: []
      };
    }).filter(function (p) { return p.content; });
  }

  async function refreshXhsTimeline() {
    const kind = S().settings.subTab || 'recommended';
    const btn = document.getElementById('refreshXhsBtn');
    if (btn) btn.style.opacity = '.4';
    toast('正在生成 ' + ({ recommended: '推荐', following: '关注', gossip: '八卦' }[kind] || '') + ' 内容…');
    try {
      const posts = await generatePosts(kind);
      S().posts = S().posts.filter(function (p) { return p.category !== kind; }).concat(posts);
      S().lastRefresh = Date.now();
      await persist();
      renderTimeline(true);
      toast('已更新 ' + posts.length + ' 条内容');
    } catch (e) {
      console.error('[xhs] 生成失败', e);
      window.showAlert('生成失败：' + e.message + '\n\n如果还没配置 AI，请先在 EPHONE 的「设置 → API」里填写接口。');
    } finally {
      if (btn) btn.style.opacity = '1';
    }
  }

  function postActionsHtml(post) {
    const liked = !!post.liked;
    return '' +
      '<div class="post-actions">' +
        '<span class="post-action-btn" onclick="event.stopPropagation();openXhsDetailView(\'' + post.id + '\')">' +
          '<i class="ri-chat-1-line" style="font-size:19px;transform:scaleX(-1);"></i>' +
          '<span>' + fmtNum((post.comments || []).length || post.replyCount || 0) + '</span>' +
        '</span>' +
        '<span class="post-action-btn">' +
          '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor"><path d="M23.77 15.67c-.292-.293-.767-.293-1.06 0l-2.22 2.22V7.65c0-2.068-1.683-3.75-3.75-3.75h-5.85c-.414 0-.75.336-.75.75s.336.75.75.75h5.85c1.24 0 2.25 1.01 2.25 2.25v10.24l-2.22-2.22c-.293-.293-.768-.293-1.06 0s-.294.768 0 1.06l3.5 3.5c.145.147.337.22.53.22s.383-.072.53-.22l3.5-3.5c.294-.292.294-.767 0-1.06zM.23 8.33c.292.293.767.293 1.06 0l2.22-2.22V16.35c0 2.068 1.683 3.75 3.75 3.75h5.85c.414 0 .75-.336.75-.75s-.336-.75-.75-.75h-5.85c-1.24 0-2.25-1.01-2.25-2.25V6.11l2.22 2.22c.293.293.768.293 1.06 0s.294-.768 0-1.06l-3.5-3.5c-.145-.147-.337-.22-.53-.22s-.383.072-.53.22l-3.5 3.5c-.294.292-.294.767 0 1.06z"></path></svg>' +
          '<span>' + fmtNum(post.reposts != null ? post.reposts : stableNum(post.id, 60)) + '</span>' +
        '</span>' +
        '<span class="post-action-btn" onclick="event.stopPropagation();toggleLikePost(event,\'' + post.id + '\')">' +
          '<i class="' + (liked ? 'ri-heart-3-fill' : 'ri-heart-3-line') + '" style="font-size:19px;' + (liked ? 'color:#ff2442;' : '') + '"></i>' +
          '<span id="likes-count-' + post.id + '" style="' + (liked ? 'color:#ff2442;' : '') + '">' + fmtNum(post.likes) + '</span>' +
        '</span>' +
        '<span class="post-action-btn">' +
          '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor"><path d="M8.75 21V3h2v18h-2zM18 21V8.5h2V21h-2zM4 21l.004-6h2v6h-2.004zM13.25 21l.004-11h2v11h-2.004z"></path></svg>' +
          '<span>' + fmtNum(post.views) + '</span>' +
        '</span>' +
        '<span class="post-action-btn" onclick="event.stopPropagation();toggleBookmarkPost(event,\'' + post.id + '\')">' +
          '<i class="' + (post.bookmarked ? 'ri-bookmark-fill' : 'ri-bookmark-line') + '" style="font-size:19px;' + (post.bookmarked ? 'color:#ff2442;' : '') + '"></i>' +
        '</span>' +
        '<span class="post-action-btn" onclick="event.stopPropagation();openSharePostModal(event,\'' + post.id + '\')">' +
          '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor"><path d="M12 2.59l5.7 5.7-1.41 1.42L13 6.41V16h-2V6.41l-3.3 3.3-1.41-1.42L12 2.59zM21 15l-.02 3.51c0 1.38-1.12 2.49-2.5 2.49H5.5C4.11 21 3 19.88 3 18.5V15h2v3.5c0 .28.22.5.5.5h12.98c.28 0 .5-.22.5-.5L19 15h2z"></path></svg>' +
        '</span>' +
      '</div>';
  }

  function createPostEl(post) {
    const item = document.createElement('div');
    item.className = 'post-item' + (post.isWorldEvent ? ' post-world-event' : '');
    if (post.isWorldEvent) {
      item.setAttribute('data-world-event', '1');
      item.title = '世界事件运转 · 由世界自动生成';
    }
    item.onclick = function () { openXhsDetailView(post.id); };

    const isMe = post.authorId === 'me';
    const name = isMe ? myProfile().name : post.authorName;
    const avatar = isMe ? myAvatar() : post.authorAvatar;

    item.innerHTML =
      avatarHtml(name, avatar) +
      '<div class="post-content-area" style="position:relative;">' +
        '<div class="post-header">' +
          '<div class="post-author-info">' +
            '<span class="post-author-name">' + esc(name) + '</span>' +
            '<span class="post-handle">@' + esc(String(name).replace(/\s+/g, '')) + ' · ' + timeSince(post.timestamp) + '</span>' +
          '</div>' +
          '<div class="post-more-options">' +
            '<div class="post-more-btn" onclick="event.stopPropagation();togglePostMenu(event,\'' + post.id + '\')">' +
              '<svg viewBox="0 0 24 24"><g><path d="M3 12c0-1.1.9-2 2-2s2 .9 2 2-.9 2-2 2-2-.9-2-2zm9 2c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm7 0c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2z"></path></g></svg>' +
            '</div>' +
            '<div class="post-options-menu" id="post-menu-' + post.id + '">' +
              '<div class="post-options-item danger" onclick="event.stopPropagation();deleteXhsPost(event,\'' + post.id + '\')">删除</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="post-text">' + esc(post.content).replace(/\n/g, '<br>') + '</div>' +
        (post.image ? '<div style="margin-top:10px;max-width:220px;"><img src="' + post.image + '" style="width:100%;border-radius:12px;"></div>' : '') +
        (post.tag ? '<div style="margin-top:8px;color:#ff2442;font-size:13px;">#' + esc(post.tag) + '#</div>' : '') +
        postActionsHtml(post) +
      '</div>';

    // 发布人可点：头像 / 昵称进入其主页（带上来源帖子），不触发帖子详情
    bindAuthorLink(item, name, avatar, function () {
      if (post.authorId === 'me') {
        window.setActivePage('xhsScreen');
        switchXhsTab('me');
        return;
      }
      openXhsCharacterProfile(post.authorId, name, avatar, post.id);
    });
    return item;
  }

  /** 给帖子里的头像和昵称挂上「进入发布人主页」的点击行为 */
  function bindAuthorLink(root, name, avatar, onClick) {
    if (!root) return;
    ['.post-avatar', '.post-author-name'].forEach(function (sel) {
      const el = root.querySelector(sel);
      if (!el) return;
      el.style.cursor = 'pointer';
      el.title = '查看 ' + (name || '发布人') + ' 的主页';
      el.addEventListener('click', function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        onClick();
      });
    });
  }

  function renderTimeline(force) {
    const kinds = ['recommended', 'following', 'gossip'];
    kinds.forEach(function (kind) {
      const box = document.getElementById(kind + 'Timeline');
      if (!box) return;
      if (!force && box.dataset.rendered === '1') return;
      const posts = S().posts.filter(function (p) { return p.category === kind; })
        .sort(function (a, b) { return b.timestamp - a.timestamp; });
      box.innerHTML = '';
      if (!posts.length) {
        const meta = {
          recommended: ['推荐里还没有内容', '让角色们先发几条，看看他们会聊些什么'],
          following: ['关注的人还没发帖', '去「推荐」逛逛，或者让角色们发点内容'],
          gossip: ['暂时没有八卦', '让角色们聊聊最近的小道消息']
        }[kind] || ['还没有内容', '点下面的按钮试试'];
        box.innerHTML = '<div class="xhs-empty">' +
          '<div class="xhs-empty-ic"><i class="ri-compass-3-line"></i></div>' +
          '<div class="xhs-empty-t">' + meta[0] + '</div>' +
          '<div class="xhs-empty-d">' + meta[1] + '</div>' +
          '<button class="xhs-empty-btn" type="button" onclick="refreshXhsTimeline()">生成内容</button>' +
          '</div>';
      } else {
        posts.forEach(function (p) { box.appendChild(createPostEl(p)); });
      }
      box.dataset.rendered = '1';
    });
    renderXhsNavAvatar();
  }

  function renderXhsNavAvatar() {
    const el = document.getElementById('xhsNavAvatar');
    if (!el) return;
    const a = myAvatar();
    el.style.backgroundImage = a ? 'url(' + a + ')' : '';
    el.style.backgroundColor = a ? '' : hashColor(myProfile().name);
    if (!a) el.textContent = (myProfile().name || '我').charAt(0);
  }

  function togglePostMenu(ev, id) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    const m = document.getElementById('post-menu-' + id);
    if (!m) return;
    const opening = !m.classList.contains('show');
    document.querySelectorAll('#xhs-app .post-options-menu').forEach(function (x) { x.classList.remove('show'); });
    if (opening) m.classList.add('show');
  }
  document.addEventListener('click', function () {
    document.querySelectorAll('#xhs-app .post-options-menu').forEach(function (x) { x.classList.remove('show'); });
  });

  async function deleteXhsPost(ev, id) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    window.showConfirm('确定删除这条帖子吗？', function (yes) {
      if (!yes) return;
      S().posts = S().posts.filter(function (p) { return p.id !== id; });
      persist(); renderTimeline(true); toast('已删除');
    });
  }

  function toggleLikePost(ev, id) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    const p = findPost(id);
    if (!p) return;
    p.liked = !p.liked;
    p.likes = Math.max(0, (Number(p.likes) || 0) + (p.liked ? 1 : -1));
    const c = document.getElementById('likes-count-' + id);
    if (c) {
      c.textContent = fmtNum(p.likes);
      c.style.color = p.liked ? '#ff2442' : '';
    }
    persist();
  }

  function toggleBookmarkPost(ev, id) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    const p = findPost(id);
    if (!p) return;
    p.bookmarked = !p.bookmarked;
    persist();
    renderTimeline(true);
    if (profileTab === 'likes') renderProfileTimeline();
    toast(p.bookmarked ? '已收藏' : '已取消收藏');
  }

  function openSharePostModal(ev, id) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    toast('已复制帖子链接');
  }

  /* ============================ 帖子详情 ============================ */
  let currentPostId = null;

  /* 评论层级：一条评论带 parentId 即为某条主评论的回复。
     未带 parentId 的历史数据一律视作主评论，保证旧数据可读。 */
  const REPLY_PREVIEW = 1;                 // 默认只显示第一条回复，其余折叠
  const expandedReplies = new Set();       // 展开过的父评论 id（跨渲染保留）
  const COMMENT_LOCATIONS = ['河北', '马来西亚', '北京', '上海', '广东', '浙江', '四川', '江苏', '山东', '福建'];

  function commentDateLabel(ts) {
    const d = new Date(Number(ts) || Date.now());
    return String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function commentLocation(c) {
    return c.location || COMMENT_LOCATIONS[stableNum(c.id || c.authorName, COMMENT_LOCATIONS.length)];
  }
  // 把某条评论归到最顶层父评论：回复的回复也只挂在同一层，避免无限缩进
  function rootCommentId(comments, id) {
    const byId = {};
    (comments || []).forEach(function (c) { byId[c.id] = c; });
    let cur = byId[id];
    let guard = 0;
    while (cur && cur.parentId && byId[cur.parentId] && guard++ < 10) cur = byId[cur.parentId];
    return cur ? cur.id : id;
  }
  // 旧数据迁移：没有任何层级标记时，把第 2、3 条评论挂到第 1 条下面，
  // 这样已有帖子打开后也能立刻看到层级，而不是一片平铺。
  function migrateCommentsToHierarchy(post) {
    const list = post.comments || [];
    if (list.length < 4 || list.some(function (c) { return c.parentId; })) return false;
    [1, 2].forEach(function (i) {
      if (!list[i]) return;
      list[i].parentId = list[0].id;
      list[i].replyToName = list[0].authorName;
    });
    return true;
  }

  async function openXhsDetailView(id) {
    const post = findPost(id);
    if (!post) return;
    currentPostId = id;
    if (migrateCommentsToHierarchy(post)) persist();
    window.setActivePage('xhsDetailView');
    renderXhsDetailView(post);

    if (!post.comments || !post.comments.length) {
      generatePostComments(id);
    }
  }

  function backToXhsTimeline() { window.setActivePage('xhsScreen'); }
  function backFromXhsDetail() { window.setActivePage('xhsScreen'); }

  async function generatePostComments(postId) {
    const post = findPost(postId);
    if (!post) return;
    const box = document.querySelector('#xhsDetailContent .replies-container');
    if (box) box.innerHTML = '<div style="text-align:center;padding:30px;color:#888;font-size:13px;">正在加载评论…</div>';
    try {
      const ctx = buildContext(post.category);
      const prompt =
        '为一个虚构社交平台的帖子生成评论区。\n\n' + (ctx || '') + '\n\n' +
        '【帖子作者】' + post.authorName + '\n【帖子内容】' + post.content + '\n\n' +
        '【要求】生成 5～8 条主评论，语气真实（有赞同、有调侃、有抬杠），每条 8～40 字，不要用 Markdown。' +
        '其中前 2 条主评论各带 1～3 条回复，回复作者可以是帖子作者本人（此时 author 就写帖子作者名）。' +
        '作者名可以是参与角色，也可以是普通网友昵称。\n' +
        '【输出】只输出 JSON 数组：[{"author":"昵称","content":"评论内容","location":"省市","replies":[{"author":"回复者","content":"回复内容"}]}]';
      const arr = await window.XHS.ai(prompt, { json: true, temperature: 1 });
      const list = [];
      (Array.isArray(arr) ? arr : []).slice(0, 8).forEach(function (c, index) {
        const parentId = 'c_' + window.generateUniqueId();
        list.push({
          id: parentId,
          authorName: String(c.author || '网友'),
          authorAvatar: '',
          content: String(c.content || ''),
          location: String(c.location || ''),
          timestamp: Date.now() - rand(3600000) - index * 60000
        });
        if (index < 2) {
          (Array.isArray(c.replies) ? c.replies : []).slice(0, 3).forEach(function (r, ri) {
            list.push({
              id: 'c_' + window.generateUniqueId(),
              parentId: parentId,
              replyToName: '',
              authorName: String(r.author || '网友'),
              authorAvatar: '',
              content: String(r.content || ''),
              timestamp: Date.now() - rand(1800000) + ri * 60000
            });
          });
        }
      });
      post.comments = list;
      await persist();
      if (currentPostId === postId) renderXhsDetailView(post);
    } catch (e) {
      console.error('[xhs] 评论生成失败', e);
      if (box) box.innerHTML = '<div style="text-align:center;padding:30px;color:#888;font-size:13px;">评论加载失败：' + esc(e.message) + '</div>';
    }
  }

  async function refreshPostComments(postId) {
    if (currentPostId !== postId) return;
    const post = findPost(postId);
    if (!post) return;
    post.comments = [];
    await generatePostComments(postId);
  }

  function replyActionHtml(post, c) {
    const author = esc(c.authorName).replace(/'/g, '');
    return '<span class="post-action-btn" onclick="prepareReplyToComment(event,\'' + post.id + '\',\'' + c.id + '\',\'' + author + '\')">' +
      '<i class="ri-chat-1-line" style="font-size:17px;transform:scaleX(-1);"></i><span>回复</span></span>';
  }

  function renderHierReply(post, r, parent, hidden) {
    const mention = r.replyToName && r.replyToName !== parent.authorName
      ? '<span class="reply-mention">回复 @' + esc(r.replyToName) + '</span>' : '';
    const isAuthor = !!(r.isAuthor || r.authorName === post.authorName);
    return '<div class="reply-item' + (hidden ? ' is-hidden' : '') + '" data-parent-id="' + parent.id + '">' +
      avatarHtml(r.authorName, r.authorAvatar, 'width:28px;height:28px;font-size:12px;') +
      '<div class="reply-content">' +
        '<div class="reply-author-line">' +
          '<span class="reply-author-name">' + esc(r.authorName) + '</span>' +
          (isAuthor ? '<span class="reply-author-badge">作者</span>' : '') +
        '</div>' +
        mention +
        '<div class="reply-text">' + esc(r.content) + '</div>' +
        '<div class="reply-meta">' +
          '<span>' + commentDateLabel(r.timestamp) + ' ' + esc(commentLocation(r)) + '</span>' +
          replyActionHtml(post, r) +
          '<span class="post-action-btn reply-like"><i class="ri-heart-3-line" style="font-size:16px;"></i><span>' + fmtNum(stableNum(r.id, 40)) + '</span></span>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function renderHierComment(post, c, index, allComments) {
    const replies = (allComments || []).filter(function (x) { return x.parentId === c.id; });
    const expanded = expandedReplies.has(c.id);
    const hiddenFrom = expanded ? replies.length : REPLY_PREVIEW;
    const replyThread = replies.length
      ? '<div class="reply-thread" data-parent-id="' + c.id + '" data-total="' + replies.length + '">' +
          replies.map(function (r, i) { return renderHierReply(post, r, c, i >= hiddenFrom); }).join('') +
          (replies.length > REPLY_PREVIEW
            ? '<button type="button" class="expand-replies-btn" data-parent-id="' + c.id + '" onclick="toggleXhsReplies(event,\'' + c.id + '\')">' +
                (expanded ? '收起回复' : '展开 ' + (replies.length - REPLY_PREVIEW) + ' 条回复') + '</button>'
            : '') +
        '</div>'
      : '';
    return '<div class="comment-thread-item" data-comment-id="' + c.id + '">' +
      '<div class="comment-avatar-container">' + avatarHtml(c.authorName, c.authorAvatar) + '<div class="thread-line"></div></div>' +
      '<div class="comment-content-container">' +
        '<div class="post-header">' +
          '<span class="post-author-name">' + esc(c.authorName) + '</span>' +
          (index === 0 ? '<span class="comment-badge-first">首评</span>' : '') +
        '</div>' +
        '<div class="post-text">' + esc(c.content) + '</div>' +
        '<div class="comment-meta-line">' +
          '<span>' + commentDateLabel(c.timestamp) + ' ' + esc(commentLocation(c)) + '</span>' +
          replyActionHtml(post, c) +
          '<span class="post-action-btn comment-like"><i class="ri-heart-3-line" style="font-size:18px;"></i><span>' + fmtNum(stableNum(c.id, 40)) + '</span></span>' +
        '</div>' +
        replyThread +
      '</div>' +
    '</div>';
  }

  function toggleXhsReplies(ev, parentId) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    if (expandedReplies.has(parentId)) expandedReplies.delete(parentId);
    else expandedReplies.add(parentId);
    const expanded = expandedReplies.has(parentId);
    document.querySelectorAll('#xhs-app .reply-thread').forEach(function (thread) {
      if (thread.dataset.parentId !== parentId) return;
      thread.querySelectorAll('.reply-item').forEach(function (item, i) {
        item.classList.toggle('is-hidden', !expanded && i >= REPLY_PREVIEW);
      });
      const btn = thread.querySelector('.expand-replies-btn');
      const total = Number(thread.dataset.total || 0);
      if (btn) btn.textContent = expanded ? '收起回复' : '展开 ' + Math.max(0, total - REPLY_PREVIEW) + ' 条回复';
    });
  }

  function renderXhsDetailView(post) {
    const page = document.getElementById('xhsDetailView');
    if (!page) return;
    const isMe = post.authorId === 'me';
    const name = isMe ? myProfile().name : post.authorName;
    const avatar = isMe ? myAvatar() : post.authorAvatar;
    const allComments = post.comments || [];
    const topComments = allComments.filter(function (c) { return !c.parentId; });

    const commentsHtml = topComments.map(function (c, i) {
      return renderHierComment(post, c, i, allComments);
    }).join('') || '<div style="text-align:center;padding:30px;color:#888;font-size:13px;">还没有评论</div>';

    page.innerHTML =
      '<div class="nav-bar">' +
        '<button class="nav-btn" onclick="backToXhsTimeline()"><i class="ri-arrow-left-s-line"></i></button>' +
        '<div class="nav-title">帖子</div>' +
        '<button class="nav-btn" onclick="refreshPostComments(\'' + post.id + '\')"><i class="ri-refresh-line"></i></button>' +
      '</div>' +
      '<div class="qq-content" id="xhsDetailContent" style="top:0;position:relative;flex:1;overflow-y:auto;padding-bottom:70px;">' +
        '<div class="xhs-detail-main-post">' +
          '<div class="post-header" style="justify-content:space-between;align-items:center;">' +
            '<div style="display:flex;align-items:center;">' + avatarHtml(name, avatar) +
              '<div class="post-author-info" style="flex-direction:column;align-items:flex-start;margin-left:0;">' +
                '<span class="post-author-name">' + esc(name) + '</span>' +
                '<span class="post-handle">@' + esc(String(name).replace(/\s+/g, '')) + '</span>' +
              '</div>' +
            '</div>' +
            '<button class="xhs-follow-btn">关注</button>' +
          '</div>' +
          '<div class="post-text" style="font-size:15px;line-height:1.6;margin:15px 0;white-space:pre-wrap;">' + esc(post.content).replace(/\n/g, '<br>') + '</div>' +
          (post.image ? '<img src="' + post.image + '" style="width:100%;border-radius:12px;margin-bottom:10px;">' : '') +
          '<div class="post-stats-bar"><span>' + new Date(post.timestamp).toLocaleString() + ' · <strong style="color:#000;">' + fmtNum(post.views) + '</strong> 次查看</span></div>' +
          postActionsHtml(post) +
        '</div>' +
        '<div class="replies-header">' +
          '<span>共 ' + allComments.length + ' 条评论</span>' +
          '<i class="ri-menu-3-line comment-sort-icon" title="按时间"></i>' +
        '</div>' +
        '<div class="replies-container">' + commentsHtml + '</div>' +
      '</div>' +
      '<div class="bottom-reply-bar">' +
        (function () {
          const av = myAvatar();
          const me = myProfile().name || '我';
          const style = av
            ? 'background-image:url(\'' + av + '\')'
            : 'background-color:' + hashColor(me) + ';color:#fff;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:600;';
          return '<div class="reply-bar-avatar" style="' + style + '">' + (av ? '' : esc(me.charAt(0))) + '</div>';
        })() +
        '<input type="text" id="xhsReplyInput" class="reply-bar-input" placeholder="发布你的回复">' +
        '<button id="xhsReplySendBtn" style="display:none;">发送</button>' +
      '</div>';

    const input = document.getElementById('xhsReplyInput');
    const send = document.getElementById('xhsReplySendBtn');
    if (input && send) {
      input.addEventListener('input', function () {
        send.style.display = input.value.trim() ? 'block' : 'none';
      });
      send.addEventListener('click', postXhsReply);
      input.addEventListener('keypress', function (e) {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); postXhsReply(); }
      });
    }

    // 详情页同样可点发布人进入主页，并记住是从哪条帖子过来的
    const main = page.querySelector('.xhs-detail-main-post');
    bindAuthorLink(main, name, avatar, function () {
      if (post.authorId === 'me') {
        window.setActivePage('xhsScreen');
        switchXhsTab('me');
        return;
      }
      openXhsCharacterProfile(post.authorId, name, avatar, post.id);
    });
  }

  let replyTarget = null;
  function prepareReplyToComment(ev, postId, commentId, authorName) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    const post = findPost(postId);
    const comments = post ? (post.comments || []) : [];
    const clicked = comments.find(function (c) { return c.id === commentId; });
    const parentId = rootCommentId(comments, commentId);
    // 点的是主评论 → 不显示「回复 @」；点的是别人的回复 → 保留称呼
    const mention = clicked && clicked.parentId ? authorName : '';
    replyTarget = { postId: postId, commentId: commentId, parentId: parentId, authorName: authorName, mention: mention };
    const input = document.getElementById('xhsReplyInput');
    if (input) {
      input.placeholder = '回复 @' + authorName;
      input.focus();
    }
  }

  async function postXhsReply() {
    const input = document.getElementById('xhsReplyInput');
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;
    const post = findPost(currentPostId);
    if (!post) return;
    if (!post.comments) post.comments = [];
    const myCommentId = 'c_' + window.generateUniqueId();
    const target = replyTarget && replyTarget.postId === post.id ? replyTarget : null;
    post.comments.push({
      id: myCommentId,
      parentId: target ? target.parentId : null,
      replyToName: target ? target.mention : '',
      authorName: myProfile().name,
      authorAvatar: myAvatar(),
      content: text,
      timestamp: Date.now()
    });
    if (target) expandedReplies.add(target.parentId); // 自己刚发的回复默认展开，立即可见
    replyTarget = null;
    input.value = '';
    input.placeholder = '发布你的回复';
    const send = document.getElementById('xhsReplySendBtn');
    if (send) send.style.display = 'none';
    await persist();
    renderXhsDetailView(post);

    // 让 AI 角色回一句，挂在同一层级的回复下面
    setTimeout(function () { aiReplyToMyComment(post, myCommentId); }, 700);
  }

  async function aiReplyToMyComment(post, myCommentId) {
    try {
      const mine = post.comments.find(function (c) { return c.id === myCommentId; }) ||
        post.comments[post.comments.length - 1];
      if (!mine) return;
      const ctx = buildContext(post.category);
      const prompt = '社交平台帖子评论区。\n\n' + (ctx || '') + '\n\n帖子：' + post.content +
        '\n我的评论：' + mine.content +
        '\n\n请让一位角色（或网友）回复我的评论，20～50 字，自然口语。只输出回复正文，不要引号。';
      const text = await window.XHS.ai(prompt, { temperature: 1 });
      const parentId = rootCommentId(post.comments, myCommentId);
      post.comments.push({
        id: 'c_' + window.generateUniqueId(),
        parentId: parentId,
        replyToName: parentId === myCommentId ? '' : myProfile().name,
        authorName: activeCharacters()[0] ? activeCharacters()[0].name : '网友',
        authorAvatar: activeCharacters()[0] ? (activeCharacters()[0].avatar || '') : '',
        content: text.replace(/^["「]|["」]$/g, ''),
        timestamp: Date.now()
      });
      expandedReplies.add(parentId);
      await persist();
      if (currentPostId === post.id) renderXhsDetailView(post);
    } catch (e) { console.warn('[xhs] 回复生成失败', e); }
  }

  /* ============================ 搜索 / 热搜 ============================ */
  async function generateTrendsFromAI() {
    const ctx = buildContext('recommended');
    const prompt =
      '你是一个社交媒体热搜榜策划。\n\n' + (ctx || '【设定】现代都市日常。') + '\n\n' +
      '【任务】生成 10 条热搜词条，贴合上面的世界观和角色，覆盖社会/娱乐/生活/科技等不同领域，词条要简短、有悬念。\n' +
      '【输出】只输出 JSON 数组：[{"category":"分类","keyword":"热搜词条","heat":"123.4 万"}]';
    const arr = await window.XHS.ai(prompt, { json: true, temperature: 0.95 });
    return (Array.isArray(arr) ? arr : []).slice(0, 10).map(function (t) {
      return {
        id: 't_' + window.generateUniqueId(),
        category: t.category || '热搜',
        keyword: String(t.keyword || '').trim(),
        heat: t.heat || (rand(500) + 50) + '.0 万'
      };
    }).filter(function (t) { return t.keyword; });
  }

  function renderTrends() {
    const box = document.getElementById('trendsListContainer');
    if (!box) return;
    const avatar = document.getElementById('trendsAvatar');
    if (avatar) {
      const a = myAvatar();
      avatar.style.backgroundImage = a ? 'url(' + a + ')' : '';
      avatar.style.backgroundColor = a ? '' : hashColor(myProfile().name);
      if (!a) avatar.textContent = (myProfile().name || '我').charAt(0);
    }

    const trends = S().trends || [];
    if (!trends.length) {
      box.innerHTML = '<div style="text-align:center;padding:50px 20px;color:#888;font-size:13px;line-height:1.9;">' +
        '还没有热搜<br>点右上角 ↻ 生成当前世界的热门话题</div>';
      return;
    }

    const head = trends[0];
    const rest = trends.slice(1);
    box.innerHTML =
      '<div class="featured-trend-item" onclick="openTrendDetailView(\'' + esc(head.keyword).replace(/'/g, '') + '\')">' +
        '<div class="featured-trend-overlay">' +
          '<div class="trend-category">' + esc(head.category) + ' · 热门</div>' +
          '<div class="trend-keyword">' + esc(head.keyword) + '</div>' +
          '<div class="trend-heat">' + esc(head.heat) + ' 讨论</div>' +
        '</div>' +
      '</div>' +
      rest.map(function (t, i) {
        return '<div class="trend-item" onclick="openTrendDetailView(\'' + esc(t.keyword).replace(/'/g, '') + '\')">' +
          '<div class="trend-info">' +
            '<div class="trend-category">' + (i + 2) + ' · ' + esc(t.category) + '</div>' +
            '<div class="trend-keyword">' + esc(t.keyword) + '</div>' +
            '<div class="trend-heat">' + esc(t.heat) + ' 讨论</div>' +
          '</div>' +
          '<div class="trend-more-icon"><i class="ri-more-2-fill"></i></div>' +
        '</div>';
      }).join('');
  }

  async function refreshTrends() {
    const btn = document.getElementById('refreshTrendsBtn');
    if (btn) btn.style.opacity = '.4';
    toast('正在生成热搜…');
    try {
      S().trends = await generateTrendsFromAI();
      await persist();
      renderTrends();
      toast('热搜已更新');
    } catch (e) {
      window.showAlert('生成热搜失败：' + e.message);
    } finally {
      if (btn) btn.style.opacity = '1';
    }
  }

  async function openTrendDetailView(keyword) {
    window.setActivePage('xhsTrendDetailView');
    const title = document.getElementById('trendDetailTitle');
    if (title) title.textContent = '#' + keyword;
    const box = document.getElementById('trendDetailContent');
    if (box) box.innerHTML = '<div style="text-align:center;padding:40px;color:#888;font-size:13px;">正在生成相关讨论…</div>';

    try {
      const ctx = buildContext('recommended');
      const prompt = '社交平台热搜「' + keyword + '」的相关帖子。\n\n' + (ctx || '') + '\n\n' +
        '【任务】生成 4～6 条与这个热搜相关的帖子，作者有不同立场（当事人、围观者、杠精、路人）。每条 20～90 字。\n' +
        '【输出】只输出 JSON 数组：[{"author":"昵称","content":"内容"}]';
      const arr = await window.XHS.ai(prompt, { json: true, temperature: 1 });
      const posts = (Array.isArray(arr) ? arr : []).map(function (it) {
        return {
          id: 'p_' + window.generateUniqueId(),
          authorId: '', authorName: String(it.author || '网友'), authorAvatar: '',
          content: String(it.content || ''), tag: keyword, category: 'trend',
          timestamp: Date.now() - rand(7200000),
          likes: rand(600), views: rand(6000) + 200, liked: false, comments: []
        };
      });
      if (!posts.length) throw new Error('没有生成内容');
      // 临时存入 posts 以便复用详情页
      posts.forEach(function (p) { S().posts.push(p); });
      await persist();
      if (box) {
        box.innerHTML = '';
        posts.forEach(function (p) {
          const el = createPostEl(p);
          box.appendChild(el);
        });
      }
    } catch (e) {
      if (box) box.innerHTML = '<div style="text-align:center;padding:40px;color:#888;font-size:13px;">生成失败：' + esc(e.message) + '</div>';
    }
  }

  /* ============================ 通知 ============================ */
  function renderXhsNotifications() {
    const box = document.getElementById('xhsNotificationsView');
    if (!box) return;
    const list = S().notifications || [];
    const items = list.map(function (n) {
      return '<div class="post-item" style="align-items:center;" onclick="openXhsDetailView(\'' + n.postId + '\')">' +
        avatarHtml(n.from, n.avatar) +
        '<div class="post-content-area">' +
          '<div class="post-text" style="font-size:14px;"><strong>' + esc(n.from) + '</strong> ' + esc(n.text) + '</div>' +
          '<div class="post-handle" style="font-size:12px;color:#888;margin-top:4px;">' + timeSince(n.timestamp) + '</div>' +
        '</div>' +
      '</div>';
    }).join('');
    box.innerHTML =
      '<div class="nav-bar" style="position:relative;">' +
        '<div style="width:34px"></div><div class="nav-title">通知</div><div style="width:34px"></div>' +
      '</div>' +
      (items || '<div style="text-align:center;padding:60px 20px;color:#888;font-size:13px;">还没有新通知</div>');
  }

  function backToNotifications() { switchXhsTab('notifications'); }

  function pushNotification(from, avatar, text, postId) {
    if (!S().notifications) S().notifications = [];
    S().notifications.unshift({
      id: 'n_' + window.generateUniqueId(),
      from: from, avatar: avatar || '', text: text, postId: postId || '',
      timestamp: Date.now(), read: false
    });
    if (S().notifications.length > 40) S().notifications.length = 40;
  }

  /* ============================ 私信 ============================ */
  let currentDmId = null;
  let dmTab = 'stranger';

  function renderXhsDMList() {
    const box = document.getElementById('dmRealListContent');
    if (!box) return;
    const avatar = document.getElementById('xhsDmAvatar');
    if (avatar) {
      const a = myAvatar();
      avatar.style.backgroundImage = a ? 'url(' + a + ')' : '';
      avatar.style.backgroundColor = a ? '' : hashColor(myProfile().name);
      if (!a) avatar.textContent = (myProfile().name || '我').charAt(0);
    }

    const list = (S().dms || []).filter(function (d) { return (d.type || 'stranger') === dmTab; });
    if (!list.length) {
      const label = dmTab === 'friend' ? '好友' : (dmTab === 'business' ? '商务合作' : '陌生人');
      box.innerHTML = '<div style="text-align:center;padding:60px 20px;color:#888;font-size:13px;line-height:1.9;">' +
        '还没有' + label + '会话<br>' +
        (dmTab === 'business' ? '点右上角公文包新建合作，或点 ↻ 生成' : '点右上角 ↻ 生成') + '</div>';
      return;
    }
    box.innerHTML = '<div class="friend-list">' + list.map(function (d) {
      const last = (d.messages && d.messages.length) ? d.messages[d.messages.length - 1].content : '';
      const bizTag = d.type === 'business' ? '<span class="dm-business-tag">商务</span>' : '';
      return '<div class="dm-list-item" onclick="openXhsDMDetail(\'' + d.id + '\')">' +
        '<div class="dm-avatar' + (d.type === 'business' ? ' business' : '') + '" style="' + (d.avatar ? 'background-image:url(\'' + d.avatar + '\')' : 'background-color:' + (d.type === 'business' ? '#ff2442' : hashColor(d.name))) + '">' +
          (d.avatar ? '' : (d.type === 'business' ? '商' : esc((d.name || '?').charAt(0)))) +
        '</div>' +
        '<div class="dm-content">' +
          '<div class="dm-header">' +
            '<div class="dm-name">' + esc(d.name) + bizTag + '</div>' +
            '<div class="dm-date">' + timeSince(d.lastTime || Date.now()) + '</div>' +
          '</div>' +
          '<div class="dm-handle">' + esc(d.handle || '@' + String(d.name).replace(/\s+/g, '')) + '</div>' +
          '<div class="dm-preview' + (d.unread ? ' unread' : '') + '">' + esc(String(last).slice(0, 40)) + '</div>' +
        '</div>' +
      '</div>';
    }).join('') + '</div>';
  }

  function switchDMTypeTab(type) {
    dmTab = type;
    document.querySelectorAll('#xhs-app .dm-type-btn').forEach(function (b) { b.classList.remove('active'); });
    const map = { stranger: 0, friend: 1, business: 2 };
    const btns = document.querySelectorAll('#xhs-app .dm-type-btn');
    if (btns[map[type]]) btns[map[type]].classList.add('active');
    renderXhsDMList();
  }

  async function generateXhsDMs(isRefresh, kind) {
    const business = kind === 'business';
    toast(business ? '正在生成商务合作…' : '正在生成私信…');
    try {
      const ctx = buildContext('following');
      const prompt = business
        ? '为社交平台生成商务合作私信会话。\n\n' + (ctx || '【设定】现代都市日常。') + '\n\n' +
          '【任务】生成 3 条品牌/商家发来的商务合作邀约，每条包含品牌名、合作类型、预算范围、联系方式、一句补充说明，以及 2～4 条对话历史（对方发的为主）。\n' +
          '【要求】语气专业但口语，内容简短，真实感强，不要 Markdown。\n' +
          '【输出】只输出 JSON 数组：\n' +
          '[{"name":"品牌商务","handle":"@brand","messages":[{"isMe":false,"content":"..."}],"business":{"type":"内容植入","budget":"5k-1w","contact":"微信xxx","note":"..."}}]'
        : '为社交平台生成私信列表。\n\n' + (ctx || '【设定】现代都市日常。') + '\n\n' +
          '【任务】生成 5 条私信会话，混合"陌生人"和"好友"两类。每条包含对方昵称、一句最后消息、以及 2～5 条对话历史（对方发的为主，偶尔我回的）。\n' +
          '【要求】内容简短口语，30 字以内一条，真实感强。\n' +
          '【输出】只输出 JSON 数组：\n' +
          '[{"name":"昵称","type":"stranger 或 friend","handle":"@xxx","messages":[{"isMe":false,"content":"..."}]}]';
      const arr = await window.XHS.ai(prompt, { json: true, temperature: 1 });
      const dms = (Array.isArray(arr) ? arr : []).map(function (d) {
        const msgs = (d.messages || []).map(function (m) {
          return { isMe: !!m.isMe, content: String(m.content || ''), time: Date.now() - rand(3600000) };
        });
        const char = (S().characters || []).find(function (c) { return c.name === d.name; });
        return {
          id: 'd_' + window.generateUniqueId(),
          name: String(d.name || (business ? '品牌商务' : '陌生人')),
          handle: d.handle || ('@' + String(d.name || '').replace(/\s+/g, '')),
          avatar: char ? (char.avatar || '') : '',
          type: business ? 'business' : (d.type === 'friend' ? 'friend' : 'stranger'),
          business: business ? {
            type: String((d.business && d.business.type) || '商务合作'),
            budget: String((d.business && d.business.budget) || '面议'),
            contact: String((d.business && d.business.contact) || ''),
            note: String((d.business && d.business.note) || '')
          } : null,
          messages: msgs,
          unread: Math.random() > 0.5,
          lastTime: Date.now() - rand(3600000)
        };
      });
      if (!dms.length) throw new Error('没有生成内容');
      // 刷新某类会话时保留另一类（尤其不能把手动新建的商务会话冲掉）
      const keep = isRefresh
        ? (S().dms || []).filter(function (d) { return business ? d.type !== 'business' : d.type === 'business'; })
        : (S().dms || []);
      S().dms = keep.concat(dms);
      await persist();
      renderXhsDMList();
      toast(business ? '商务合作已更新' : '私信已更新');
    } catch (e) {
      window.showAlert('生成失败：' + e.message);
    }
  }

  function refreshXhsDMs() {
    return generateXhsDMs(true, dmTab === 'business' ? 'business' : 'social');
  }

  function openXhsDMDetail(id) {
    const dm = (S().dms || []).find(function (d) { return d.id === id; });
    if (!dm) return;
    currentDmId = id;
    dm.unread = false;
    window.setActivePage('xhsDMDetailView');
    const title = document.getElementById('dmDetailTitle');
    if (title) title.textContent = dm.name;
    const subtitle = document.getElementById('dmDetailSubtitle');
    const src = dm.sourcePostId ? findPost(dm.sourcePostId) : null;
    if (subtitle) subtitle.textContent = dm.type === 'business'
      ? '商务合作 · ' + ((dm.business && dm.business.type) || '待联系')
      : (src ? '私信 · 来自帖子' : '私信');
    const av = document.getElementById('dmDetailHeaderAvatar');
    if (av) {
      av.style.backgroundImage = dm.avatar ? 'url(' + dm.avatar + ')' : '';
      av.style.backgroundColor = dm.avatar ? '' : hashColor(dm.name);
      av.textContent = dm.avatar ? '' : (dm.name || '?').charAt(0);
    }
    const input = document.getElementById('xhsDMInput');
    if (input) input.placeholder = dm.type === 'business' ? '回复商务合作…' : '发送私信给 ' + dm.name;
    renderDmQuickReplies(dm);
    renderXhsDMBubbles(dm);
    persist();
  }

  function renderDmQuickReplies(dm) {
    const bar = document.getElementById('dmQuickReplies');
    if (!bar) return;
    if (!dm || dm.type !== 'business') {
      bar.style.display = 'none';
      bar.innerHTML = '';
      return;
    }
    const phrases = ['报价明细', '安排排期', '留个邮箱'];
    bar.style.display = 'flex';
    bar.innerHTML = phrases.map(function (p) {
      return '<button type="button" class="dm-quick-btn" onclick="fillDmQuickReply(\'' + p + '\')">' + p + '</button>';
    }).join('');
  }

  function fillDmQuickReply(text) {
    const input = document.getElementById('xhsDMInput');
    if (!input) return;
    input.value = text;
    input.focus();
  }

  function postExcerpt(post, max) {
    if (!post) return '';
    const text = String(post.content || '').replace(/\s+/g, ' ').trim();
    const n = max || 46;
    return text.length > n ? text.slice(0, n) + '…' : text;
  }

  function renderXhsDMBubbles(dm) {
    const box = document.getElementById('xhsDMDetailContent');
    if (!box) return;
    const biz = dm.type === 'business' && dm.business
      ? '<div class="dm-biz-card">' +
          '<div class="dm-biz-title"><i class="ri-briefcase-line"></i> 商务合作信息</div>' +
          '<div><span>合作类型</span>' + esc(dm.business.type || '—') + '</div>' +
          '<div><span>预算范围</span>' + esc(dm.business.budget || '面议') + '</div>' +
          (dm.business.contact ? '<div><span>联系方式</span>' + esc(dm.business.contact) + '</div>' : '') +
          (dm.business.note ? '<div><span>补充说明</span>' + esc(dm.business.note) + '</div>' : '') +
        '</div>'
      : '';
    // 来源帖子卡片：对方一眼能看到「你是从哪条帖子找过来的」
    const src = dm.sourcePostId ? findPost(dm.sourcePostId) : null;
    const sourceCard = src
      ? '<div class="dm-source-card">' +
          '<div class="dm-source-head"><i class="ri-arrow-right-up-line"></i> 来源帖子 · @' + esc(src.authorName || '发布人') + '</div>' +
          '<div class="dm-source-text">' + esc(postExcerpt(src)) + '</div>' +
          '<div class="dm-source-open" onclick="openXhsDetailView(\'' + src.id + '\')">查看这条帖子 ›</div>' +
        '</div>'
      : '';
    box.innerHTML = sourceCard + biz + (dm.messages || []).map(function (m) {
        return '<div class="dm-bubble-row ' + (m.isMe ? 'sent' : 'received') + '">' +
          '<div class="dm-bubble-wrap">' +
            '<div class="dm-bubble ' + (m.isMe ? 'sent' : 'received') + '">' + esc(m.content).replace(/\n/g, '<br>') + '</div>' +
            (m.sourcePostId ? '<div class="dm-source-tag">来自帖子</div>' : '') +
          '</div>' +
        '</div>';
      }).join('') +
      '<div style="height:8px;"></div>';
    setTimeout(function () { box.scrollTop = box.scrollHeight; }, 60);
  }

  async function handleDMSendClick() {
    const input = document.getElementById('xhsDMInput');
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;
    const dm = (S().dms || []).find(function (d) { return d.id === currentDmId; });
    if (!dm) return;
    dm.messages.push({
      isMe: true,
      content: text,
      time: Date.now(),
      sourcePostId: dm.sourcePostId || ''
    });
    dm.lastTime = Date.now();
    input.value = '';
    renderXhsDMBubbles(dm);
    persist();
    await aiDmReply(dm, text);
  }

  function handleDMInputKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleDMSendClick(); }
  }

  async function aiDmReply(dm, myText) {
    const box = document.getElementById('xhsDMDetailContent');
    if (box) {
      const loading = document.createElement('div');
      loading.className = 'dm-loading-bubble';
      loading.innerHTML = '<span></span><span></span><span></span>';
      box.appendChild(loading);
      box.scrollTop = box.scrollHeight;
    }
    try {
      const ctx = buildContext('following');
      const history = dm.messages.slice(-6).map(function (m) { return (m.isMe ? '我' : dm.name) + '：' + m.content; }).join('\n');
      const role = dm.type === 'business' ? '品牌商务负责人（正在谈合作，关注报价、排期、权益与联系方式）'
        : (dm.type === 'friend' ? '好友' : '陌生人');
      const extra = dm.type === 'business' && dm.business
        ? '\n【合作资料】类型：' + (dm.business.type || '—') + '；预算：' + (dm.business.budget || '面议') + '；联系：' + (dm.business.contact || '未留') + '\n'
        : '';
      const src = dm.sourcePostId ? findPost(dm.sourcePostId) : null;
      const sourceHint = src
        ? '\n【来信来源】对方是从你发的帖子「' + postExcerpt(src, 90) + '」找过来私信你的，回复时请自然提起这条帖子。\n'
        : '';
      const prompt = '私信对话模拟。\n\n' + (ctx || '') + '\n\n【对方】' + dm.name + '（' + role + '）' + extra + sourceHint + '\n' +
        '【最近对话】\n' + history + '\n\n请以「' + dm.name + '」的身份回一条私信，15～50 字，口语化，符合身份。只输出回复正文。';
      const text = await window.XHS.ai(prompt, { temperature: 1 });
      dm.messages.push({ isMe: false, content: text.replace(/^["「]|["」]$/g, ''), time: Date.now() });
      dm.lastTime = Date.now();
      pushNotification(dm.name, dm.avatar, '给你发了一条私信', '');
      renderXhsDMBubbles(dm);
      persist();
    } catch (e) {
      console.warn('[xhs] 私信回复失败', e);
      const l = document.querySelector('#xhs-app .dm-loading-bubble');
      if (l) l.remove();
    }
  }

  async function triggerDMReceive() {
    const dm = (S().dms || []).find(function (d) { return d.id === currentDmId; });
    if (!dm) return;
    await aiDmReply(dm, '');
  }

  function backToXhsMessages() { window.setActivePage('xhsScreen'); switchXhsTab('messages'); }

  /* ---------- 商务联系 / 合作 ---------- */
  function openXhsBusinessModal() {
    const modal = document.getElementById('xhsBusinessModal');
    if (!modal) return;
    ['bizBrand', 'bizBudget', 'bizContact', 'bizNote'].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    const sel = document.getElementById('bizType');
    if (sel) sel.selectedIndex = 0;
    modal.classList.add('show');
    // 某些页面清理逻辑会给 .modal 写 inline display:none，这里显式覆盖
    modal.style.display = 'flex';
    setTimeout(function () {
      const brand = document.getElementById('bizBrand');
      if (brand) brand.focus();
    }, 50);
  }

  function closeXhsBusinessModal() {
    const modal = document.getElementById('xhsBusinessModal');
    if (modal) {
      modal.classList.remove('show');
      modal.style.display = 'none';
    }
  }

  function submitXhsBusinessContact() {
    const val = function (id) {
      const el = document.getElementById(id);
      return el ? String(el.value || '').trim() : '';
    };
    const brand = val('bizBrand');
    if (!brand) { toast('请填写品牌 / 公司名称'); return; }
    const biz = {
      type: val('bizType') || '品牌推广',
      budget: val('bizBudget') || '面议',
      contact: val('bizContact'),
      note: val('bizNote')
    };
    const message = '【商务合作邀约】\n' +
      '品牌 / 公司：' + brand + '\n' +
      '合作类型：' + biz.type + '\n' +
      '预算范围：' + biz.budget + '\n' +
      (biz.contact ? '联系方式：' + biz.contact + '\n' : '') +
      (biz.note ? '补充说明：' + biz.note : '');
    const dm = {
      id: 'd_' + window.generateUniqueId(),
      name: brand,
      handle: '@商务合作',
      avatar: '',
      type: 'business',
      business: biz,
      messages: [{ isMe: true, content: message, time: Date.now() }],
      unread: false,
      lastTime: Date.now()
    };
    if (!S().dms) S().dms = [];
    S().dms.push(dm);
    closeXhsBusinessModal();
    persist();
    switchDMTypeTab('business');
    openXhsDMDetail(dm.id);
    toast('商务合作会话已创建');
    setTimeout(function () { aiDmReply(dm, message); }, 800);
  }

  /* ============================ 我的主页 ============================ */
  let profileTab = 'posts';

  function renderXhsProfile() {
    const p = myProfile();
    const set = function (id, val) { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('xhsProfileName', p.name || '我');
    set('xhsProfileHandle', p.handle || '@me');
    set('xhsProfileBio', p.bio || '');
    set('xhsProfileFollowing', p.following || 0);
    set('xhsProfileFollowers', p.followers || 0);
    set('xhsProfileJoined', p.joined ? '加入于 ' + p.joined : '');

    const av = document.getElementById('xhsProfileAvatar');
    if (av) {
      av.style.backgroundImage = p.avatar ? 'url(' + p.avatar + ')' : '';
      av.style.backgroundColor = p.avatar ? '' : hashColor(p.name);
      av.textContent = p.avatar ? '' : (p.name || '我').charAt(0);
    }
    const cover = document.getElementById('xhsCoverHeader');
    if (cover) {
      if (p.cover) {
        cover.style.backgroundImage = 'url(' + p.cover + ')';
        cover.style.backgroundColor = '';
      } else {
        // 未设置封面时用柔和渐变，避免整块高饱和纯色破坏整体调性
        cover.style.backgroundImage = 'linear-gradient(135deg, #E9D9CB 0%, #F6EAD9 45%, #D5E3EC 100%)';
        cover.style.backgroundColor = '';
      }
    }

    // 侧滑菜单同步
    const mAv = document.getElementById('xhsMenuAvatar');
    if (mAv) {
      mAv.style.backgroundImage = p.avatar ? 'url(' + p.avatar + ')' : '';
      mAv.style.backgroundColor = p.avatar ? '' : hashColor(p.name);
      mAv.textContent = p.avatar ? '' : (p.name || '我').charAt(0);
    }
    set('xhsMenuName', p.name || '我');
    set('xhsMenuHandle', p.handle || '@me');
    set('xhsMenuFollowing', p.following || 0);
    set('xhsMenuFollowers', p.followers || 0);

    renderProfileTimeline();
  }

  function renderProfileTimeline() {
    const box = document.getElementById('xhsProfileTimeline');
    if (!box) return;
    let list = [];
    if (profileTab === 'posts') {
      list = S().posts.filter(function (p) { return p.authorId === 'me'; });
    } else if (profileTab === 'likes') {
      list = S().posts.filter(function (p) { return p.liked; });
    } else {
      // 回复：我评论过的帖子
      list = S().posts.filter(function (p) {
        return (p.comments || []).some(function (c) { return c.authorName === myProfile().name; });
      });
    }
    box.innerHTML = '';
    if (!list.length) {
      box.innerHTML = '<div style="text-align:center;padding:50px 20px;color:#888;font-size:13px;">暂无内容</div>';
      return;
    }
    list.sort(function (a, b) { return b.timestamp - a.timestamp; })
      .forEach(function (p) { box.appendChild(createPostEl(p)); });
  }

  function bindProfileTabs() {
    document.querySelectorAll('#xhsMeView .xhs-profile-tab').forEach(function (t) {
      t.addEventListener('click', function () {
        document.querySelectorAll('#xhsMeView .xhs-profile-tab').forEach(function (x) { x.classList.remove('active'); });
        t.classList.add('active');
        profileTab = t.dataset.tab || 'posts';
        renderProfileTimeline();
      });
    });
  }

  function openXhsEditProfileModal() {
    const p = myProfile();
    const setv = function (id, v) { const el = document.getElementById(id); if (el) el.value = v || ''; };
    setv('xhsEditName', p.name);
    setv('xhsEditHandle', p.handle);
    setv('xhsEditBio', p.bio);
    setv('xhsEditFollowing', p.following);
    setv('xhsEditFollowers', p.followers);
    setv('xhsEditJoined', p.joined);
    document.getElementById('xhsEditProfileModal').classList.add('show');
  }
  function closeXhsEditProfileModal() {
    document.getElementById('xhsEditProfileModal').classList.remove('show');
  }

  async function saveXhsProfile() {
    const g = function (id) { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
    if (!g('xhsEditName') || !g('xhsEditHandle')) return window.showAlert('昵称和 Handle 不能为空');
    const p = myProfile();
    p.name = g('xhsEditName');
    p.handle = g('xhsEditHandle');
    p.bio = g('xhsEditBio');
    p.following = g('xhsEditFollowing') || 0;
    p.followers = g('xhsEditFollowers');
    p.joined = g('xhsEditJoined');
    await persist();
    closeXhsEditProfileModal();
    renderXhsProfile();
    toast('资料已保存');
  }

  function pickImage(cb, opt) {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.onchange = async function () {
      const f = inp.files && inp.files[0];
      if (!f) return;
      try {
        // 先压缩再落盘：localStorage 只有约 5MB，原图直存会静默丢数据
        const data = await window.XHS.compressImageFile(f, opt || {});
        cb(data);
      } catch (e) {
        window.showAlert('图片处理失败：' + e.message);
      }
    };
    inp.click();
  }

  function handleXhsAvatarUpload() {
    pickImage(async function (data) {
      myProfile().avatar = data;
      await persist();
      renderXhsProfile();
      renderXhsNavAvatar();
      toast('头像已更新');
    }, { maxSide: 480, maxSizeMB: 0.15 });
  }

  function handleXhsCoverUpload() {
    pickImage(async function (data) {
      myProfile().cover = data;
      await persist();
      renderXhsProfile();
      toast('封面已更新');
    }, { maxSide: 1280, maxSizeMB: 0.35 });
  }

  /* ============================ 发帖 ============================ */
  let newPostImage = '';

  function openNewPostModal() {
    newPostImage = '';
    const t = document.getElementById('newPostContentInput');
    if (t) t.value = '';
    const box = document.getElementById('newPostImagePreviewBox');
    if (box) box.style.display = 'none';
    document.getElementById('newPostModal').classList.add('show');
  }
  function closeNewPostModal() {
    document.getElementById('newPostModal').classList.remove('show');
  }
  async function handleNewPostImage(e) {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    try {
      newPostImage = await window.XHS.compressImageFile(f, { maxSide: 1280, maxSizeMB: 0.35 });
      const img = document.getElementById('newPostImagePreview');
      const box = document.getElementById('newPostImagePreviewBox');
      if (img) img.src = newPostImage;
      if (box) box.style.display = 'block';
    } catch (err) {
      window.showAlert('图片处理失败：' + err.message);
    }
  }
  function clearNewPostImage() {
    newPostImage = '';
    const box = document.getElementById('newPostImagePreviewBox');
    if (box) box.style.display = 'none';
    const inp = document.getElementById('newPostImageInput');
    if (inp) inp.value = '';
  }

  async function postXhsMessage() {
    const t = document.getElementById('newPostContentInput');
    const text = t ? t.value.trim() : '';
    if (!text) return window.showAlert('说点什么再发布吧');
    const anon = !!S().settings.anonymous;
    S().posts.unshift({
      id: 'p_' + window.generateUniqueId(),
      authorId: anon ? 'anon' : 'me',
      authorName: anon ? '匿名用户' : myProfile().name,
      authorAvatar: anon ? '' : myAvatar(),
      content: text,
      image: newPostImage || '',
      tag: '',
      category: S().settings.subTab || 'recommended',
      timestamp: Date.now(),
      likes: 0, views: 1, liked: false, bookmarked: false, comments: [], replyCount: 0
    });
    await persist();
    closeNewPostModal();
    renderTimeline(true);
    toast(anon ? '已匿名发布' : '已发布');
  }

  /* ============================ 侧滑菜单 ============================ */
  function openXhsSideMenu() {
    renderXhsProfile();
    const menu = document.getElementById('xhsSideMenu');
    const overlay = document.getElementById('xhsMenuOverlay');
    const anon = document.getElementById('xhsAnonymousToggle');
    const auto = document.getElementById('xhsAutoPostToggle');
    const worldEvt = document.getElementById('xhsWorldEventToggle');
    if (anon) anon.checked = !!S().settings.anonymous;
    if (auto) auto.checked = !!S().settings.autoPost;
    if (worldEvt) worldEvt.checked = !!S().settings.worldEvent;
    if (menu) menu.classList.add('show');
    if (overlay) overlay.classList.add('show');
  }
  function closeXhsSideMenu() {
    const menu = document.getElementById('xhsSideMenu');
    const overlay = document.getElementById('xhsMenuOverlay');
    if (menu) menu.classList.remove('show');
    if (overlay) overlay.classList.remove('show');
  }
  function toggleXhsAnonymity() {
    S().settings.anonymous = !!document.getElementById('xhsAnonymousToggle').checked;
    persist(); toast(S().settings.anonymous ? '已开启匿名模式，发帖不会显示你的昵称' : '已关闭匿名模式');
  }
  function toggleXhsAutoPost() {
    S().settings.autoPost = !!document.getElementById('xhsAutoPostToggle').checked;
    persist();
    setupAutoPost();
    toast(S().settings.autoPost ? '角色会自动发帖（每 5 分钟一条）' : '已关闭自动发帖');
  }

  /* ---------------- 自动发帖 ---------------- */
  // 开关打开后，只要停留在小红书页面，就每隔 5 分钟让角色自然发一条。
  let autoPostTimer = null;
  const AUTO_POST_INTERVAL = 5 * 60 * 1000;

  function setupAutoPost() {
    if (autoPostTimer) { clearInterval(autoPostTimer); autoPostTimer = null; }
    if (!S().settings.autoPost) return;
    autoPostTimer = setInterval(runAutoPost, AUTO_POST_INTERVAL);
  }

  async function runAutoPost() {
    if (!S().settings.autoPost) return;
    if (document.visibilityState && document.visibilityState !== 'visible') return;
    const app = document.getElementById('xhs-app');
    if (!app || !app.classList.contains('active')) return;
    if (XHS._autoPosting) return;
    XHS._autoPosting = true;
    try {
      const kind = S().settings.subTab || 'recommended';
      const posts = await generatePosts(kind, 1);
      if (!posts.length) return;
      posts[0].timestamp = Date.now();
      S().posts.unshift(posts[0]);
      await persist();
      renderTimeline(true);
    } catch (e) {
      console.warn('[xhs] 自动发帖失败', e);
    } finally {
      XHS._autoPosting = false;
    }
  }

  /* ---------------- 世界事件运转 ----------------
     开关打开后，世界会「自己运转」：每隔一段时间自动推进一条世界事件——
     从世界观 / 角色 / 规则里取材，让 AI 生成一条「世界里刚刚发生的事」，
     以系统事件卡的形式插入时间线顶部。点开侧栏开关即可随时开/关。 */
  let worldEventTimer = null;
  const WORLD_EVENT_INTERVAL = 2 * 60 * 1000; // 每 2 分钟推进一次

  function setupWorldEvent() {
    if (worldEventTimer) { clearInterval(worldEventTimer); worldEventTimer = null; }
    if (!S().settings.worldEvent) return;
    worldEventTimer = setInterval(runWorldEvent, WORLD_EVENT_INTERVAL);
  }

  function buildWorldEventContext() {
    const parts = [];
    const wvIds = (S().settings.worldviewIds) || {};
    const wvs = S().worldviews || [];
    const used = {};
    Object.keys(wvIds).forEach(function (k) {
      const id = wvIds[k];
      if (id && !used[id]) {
        const w = wvs.find(function (x) { return x.id === id; });
        if (w) { parts.push('世界观：' + w.name + (w.description ? '（' + w.description + '）' : '')); used[id] = 1; }
      }
    });
    const chars = S().characters || [];
    if (chars.length) parts.push('在场角色：' + chars.slice(0, 8).map(function (c) { return c.name; }).filter(Boolean).join('、'));
    const rules = S().rules || [];
    if (rules.length) parts.push('世界规则：' + rules.slice(0, 5).map(function (r) { return r.title || r.content || r; }).join('；'));
    return parts.join('\n');
  }

  async function runWorldEvent(manual) {
    if (!manual && !S().settings.worldEvent) return;
    if (!manual && document.visibilityState && document.visibilityState !== 'visible') return;
    if (XHS._worldEventing) return;
    XHS._worldEventing = true;
    try {
      const ctx = buildWorldEventContext();
      const prompt = '你是「世界事件运转引擎」。请基于下面的世界设定，写一条「这个世界里刚刚发生的事」，' +
        '像一条突发新闻/目击播报，具体、有画面感、能推动剧情，20~60 字，只输出事件正文，不要标题、不要解释。\n\n' +
        (ctx || '（一个当代都市世界，人物众多，关系复杂）');
      let text = '';
      try {
        if (window.XHS.apiReady) {
          const res = await window.XHS.ai(prompt + '\n【输出】只输出事件正文这段中文，不要 JSON、不要引号。', { temperature: 0.9 });
          if (typeof res === 'string') text = res;
          else if (res && typeof res.content === 'string') text = res.content;
          else if (res && typeof res.text === 'string') text = res.text;
        }
      } catch (e) { /* 用下面的本地兜底 */ }
      if (!text) {
        const fallback = [
          '就在刚才，圈子里传出一条消息，几个当事人陆续开始回应，气氛一下子热闹起来。',
          '有人在某处撞见了一幕意外场景，照片还没发出来，讨论已经先炸开了锅。',
          '一条新线索浮出水面，原本不相干的几个人，似乎都被卷了进来。',
          '夜里的一点动静惊动了周围的人，第二天一早，说法已经传得五花八门。'
        ];
        text = fallback[Math.floor(Math.random() * fallback.length)];
      }
      text = String(text).replace(/^[\s"“”]+|[\s"“”]+$/g, '').slice(0, 200);
      S().posts.unshift({
        id: 'we_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
        authorName: '世界事件',
        authorAvatar: '',
        isWorldEvent: true,
        content: text,
        category: 'recommended',
        timestamp: Date.now(),
        likes: 0, comments: [], shares: 0
      });
      await persist();
      renderTimeline(true);
      if (manual) toast('世界事件已推进');
    } catch (e) {
      console.warn('[xhs] 世界事件推进失败', e);
      if (manual) toast('世界事件推进失败，请稍后再试');
    } finally {
      XHS._worldEventing = false;
    }
  }

  function toggleWorldEventEngine() {
    const t = document.getElementById('xhsWorldEventToggle');
    S().settings.worldEvent = !!(t && t.checked);
    persist();
    setupWorldEvent();
    toast(S().settings.worldEvent ? '世界事件已开始自动运转' : '已停止世界事件运转');
    if (S().settings.worldEvent && !S().posts.some(function (p) { return p.isWorldEvent; })) {
      setTimeout(function () { runWorldEvent(true); }, 500);
    }
  }

  /* ============================ 世界观 / 规则 / 角色 ============================ */
  let wvScope = 'recommended';
  let editingWvId = null;

  function openXhsSettingsModal() {
    updateCurrentWorldviewDisplay();
    document.getElementById('xhsSettingsModal').classList.add('show');
  }
  function closeXhsSettingsModal() {
    document.getElementById('xhsSettingsModal').classList.remove('show');
  }
  async function saveXhsWorldviewSettings() { await persist(); closeXhsSettingsModal(); toast('设置已保存'); }

  function updateCurrentWorldviewDisplay() {
    const map = { recommended: 'currentRecommendedWorldview', gossip: 'currentGossipWorldview', following: 'currentFollowingWorldview' };
    Object.keys(map).forEach(function (k) {
      const el = document.getElementById(map[k]);
      if (!el) return;
      const wv = worldviewFor(k);
      el.textContent = wv ? wv.name : '未选择（点击选择）';
      el.style.color = wv ? '#000' : '#999';
    });
  }

  function openWorldviewModalFor(scope) {
    wvScope = scope;
    renderWorldviewList();
    document.getElementById('worldviewModal').classList.add('show');
  }
  function closeWorldviewModal() {
    document.getElementById('worldviewModal').classList.remove('show');
  }

  function renderWorldviewList() {
    const box = document.getElementById('worldviewList');
    if (!box) return;
    const list = S().worldviews || [];
    const cur = (S().settings.worldviewIds || {})[wvScope] || '';
    box.innerHTML = (list.map(function (w) {
      return '<div class="friend-item" style="padding:12px 14px;border-bottom:1px solid #f2f2f2;cursor:pointer;' + (w.id === cur ? 'background:#f7f9fa;' : '') + '"' +
        ' onclick="selectWorldview(\'' + w.id + '\')">' +
        '<div style="font-weight:600;font-size:14px;">' + esc(w.name) + '</div>' +
        '<div style="font-size:12px;color:#888;margin-top:4px;line-height:1.5;">' + esc(String(w.description || '').slice(0, 60)) + '</div>' +
        '<div style="margin-top:6px;font-size:12px;">' +
          '<span style="color:#ff2442;margin-right:14px;" onclick="event.stopPropagation();openWorldviewEditor(\'' + w.id + '\')">编辑</span>' +
          '<span style="color:#e0245e;" onclick="event.stopPropagation();deleteWorldview(\'' + w.id + '\')">删除</span>' +
        '</div>' +
      '</div>';
    }).join('') || '<div style="padding:30px;text-align:center;color:#999;font-size:13px;">还没有世界观，点右上角 + 新建</div>');
  }

  async function selectWorldview(id) {
    if (!S().settings.worldviewIds) S().settings.worldviewIds = {};
    S().settings.worldviewIds[wvScope] = id;
    await persist();
    renderWorldviewList();
    updateCurrentWorldviewDisplay();
    closeWorldviewModal();
    toast('已选择世界观');
  }

  function openWorldviewEditor(id) {
    editingWvId = id || null;
    const title = document.getElementById('worldviewEditorTitle');
    if (title) title.textContent = id ? '编辑世界观' : '新建世界观';
    const w = id ? (S().worldviews || []).find(function (x) { return x.id === id; }) : null;
    const n = document.getElementById('worldviewNameInput');
    const d = document.getElementById('worldviewDescInput');
    if (n) n.value = w ? w.name : '';
    if (d) d.value = w ? w.description : '';
    document.getElementById('worldviewEditorModal').classList.add('show');
  }
  function closeWorldviewEditor() {
    document.getElementById('worldviewEditorModal').classList.remove('show');
  }

  async function saveWorldview() {
    const n = document.getElementById('worldviewNameInput');
    const d = document.getElementById('worldviewDescInput');
    const name = n ? n.value.trim() : '';
    const desc = d ? d.value.trim() : '';
    if (!name || !desc) return window.showAlert('名称和描述不能为空');
    if (!S().worldviews) S().worldviews = [];
    if (editingWvId) {
      const w = S().worldviews.find(function (x) { return x.id === editingWvId; });
      if (w) { w.name = name; w.description = desc; }
    } else {
      const w = { id: 'w_' + window.generateUniqueId(), name: name, description: desc };
      S().worldviews.push(w);
      if (!S().settings.worldviewIds[wvScope]) S().settings.worldviewIds[wvScope] = w.id;
    }
    await persist();
    closeWorldviewEditor();
    renderWorldviewList();
    updateCurrentWorldviewDisplay();
    toast('世界观已保存');
  }

  async function deleteWorldview(id) {
    window.showConfirm('确定删除这个世界观吗？', async function (yes) {
      if (!yes) return;
      S().worldviews = (S().worldviews || []).filter(function (w) { return w.id !== id; });
      Object.keys(S().settings.worldviewIds || {}).forEach(function (k) {
        if (S().settings.worldviewIds[k] === id) S().settings.worldviewIds[k] = '';
      });
      await persist(); renderWorldviewList(); updateCurrentWorldviewDisplay();
    });
  }

  /* ---- 角色选择 ---- */
  async function openXhsCharacterSelect() {
    closeXhsSideMenu();
    const box = document.getElementById('xhsCharacterSelectList');
    if (box) box.innerHTML = '<div style="padding:24px;text-align:center;color:#999;font-size:13px;">正在读取角色…</div>';
    document.getElementById('xhsCharacterSelectModal').classList.add('show');
    const chars = await window.XHS.loadEphoneCharacters();
    if (!box) return;
    if (!chars.length) {
      box.innerHTML = '<div style="padding:24px;text-align:center;color:#999;font-size:13px;line-height:1.8;">没有读取到 EPHONE 里的角色<br>可以先去聊天列表创建角色</div>';
      return;
    }
    const sel = S().settings.activeAiIds || [];
    box.innerHTML = chars.map(function (c) {
      return '<label class="multi-select-item" style="display:flex;align-items:center;gap:10px;padding:10px 4px;">' +
        '<input type="checkbox" value="' + c.id + '"' + (sel.indexOf(c.id) >= 0 ? ' checked' : '') + '>' +
        '<span style="font-size:14px;">' + esc(c.name) + '</span>' +
      '</label>';
    }).join('');
  }
  function closeXhsCharacterSelect() {
    document.getElementById('xhsCharacterSelectModal').classList.remove('show');
  }
  async function saveXhsCharacterSelect() {
    const ids = [];
    document.querySelectorAll('#xhsCharacterSelectList input[type=checkbox]').forEach(function (i) {
      if (i.checked) ids.push(i.value);
    });
    S().settings.activeAiIds = ids;
    await persist();
    closeXhsCharacterSelect();
    toast('已保存，共选中 ' + ids.length + ' 个角色');
  }

  /* ---- 规则 ---- */
  let editingRuleId = null;

  function openXhsRules() {
    closeXhsSideMenu();
    renderXhsRulesList();
    document.getElementById('xhsRulesModal').classList.add('show');
  }
  function closeXhsRulesModal() {
    document.getElementById('xhsRulesModal').classList.remove('show');
  }
  function renderXhsRulesList() {
    const box = document.getElementById('xhsRulesList');
    if (!box) return;
    const list = S().rules || [];
    box.innerHTML = list.map(function (r) {
      return '<div class="friend-item" style="padding:12px 14px;border-bottom:1px solid #f2f2f2;">' +
        '<div style="font-weight:600;font-size:14px;">' + esc(r.name) + '</div>' +
        '<div style="font-size:12px;color:#888;margin-top:4px;line-height:1.5;">' + esc(r.description) + '</div>' +
        '<div style="margin-top:6px;font-size:12px;">' +
          '<span style="color:#ff2442;margin-right:14px;" onclick="openXhsRuleEditor(\'' + r.id + '\')">编辑</span>' +
          '<span style="color:#e0245e;" onclick="deleteXhsRule(\'' + r.id + '\')">删除</span>' +
        '</div>' +
      '</div>';
    }).join('') || '<div style="padding:26px;text-align:center;color:#999;font-size:13px;">还没有规则</div>';
  }
  function openXhsRuleEditor(id) {
    editingRuleId = id || null;
    const r = id ? (S().rules || []).find(function (x) { return x.id === id; }) : null;
    const t = document.getElementById('xhsRuleEditorTitle');
    if (t) t.textContent = id ? '编辑规则' : '新建规则';
    const n = document.getElementById('xhsRuleNameInput');
    const d = document.getElementById('xhsRuleDescInput');
    if (n) n.value = r ? r.name : '';
    if (d) d.value = r ? r.description : '';
    document.getElementById('xhsRuleEditorModal').classList.add('show');
  }
  function closeXhsRuleEditor() {
    document.getElementById('xhsRuleEditorModal').classList.remove('show');
  }
  async function saveXhsRule() {
    const n = document.getElementById('xhsRuleNameInput');
    const d = document.getElementById('xhsRuleDescInput');
    const name = n ? n.value.trim() : '';
    const desc = d ? d.value.trim() : '';
    if (!name || !desc) return window.showAlert('规则名称和内容不能为空');
    if (!S().rules) S().rules = [];
    if (editingRuleId) {
      const r = S().rules.find(function (x) { return x.id === editingRuleId; });
      if (r) { r.name = name; r.description = desc; }
    } else {
      S().rules.push({ id: 'r_' + window.generateUniqueId(), name: name, description: desc });
    }
    await persist();
    closeXhsRuleEditor();
    renderXhsRulesList();
    toast('规则已保存');
  }
  async function deleteXhsRule(id) {
    window.showConfirm('确定要删除这条规则吗？', async function (yes) {
      if (!yes) return;
      S().rules = (S().rules || []).filter(function (r) { return r.id !== id; });
      await persist(); renderXhsRulesList();
    });
  }

  /* ============================ 发布人 / 角色主页 ============================ */
  let charProfileName = '';
  let charProfileId = '';
  let charProfileAvatar = '';
  let charProfileSourcePostId = '';

  function openXhsCharacterProfile(id, name, avatar, sourcePostId) {
    charProfileId = id || '';
    charProfileName = name || '';
    charProfileAvatar = avatar || '';
    charProfileSourcePostId = sourcePostId || '';
    const ch = (S().characters || []).find(function (c) { return c.id === charProfileId || c.name === charProfileName; });
    const coverUrl = ch && ch.cover ? ch.cover : '';

    const t = document.getElementById('charProfileNavTitle');
    if (t) t.textContent = name || '发布人主页';
    const el = function (i) { return document.getElementById(i); };
    if (el('charProfileName')) el('charProfileName').textContent = name || '';
    if (el('charProfileHandle')) el('charProfileHandle').textContent = '@' + String(name || '').replace(/\s+/g, '');
    if (el('charProfileBio')) el('charProfileBio').textContent = (ch && (ch.role || ch.description)) || '';
    if (el('charProfileJoined')) el('charProfileJoined').textContent = ch && ch.joined ? '加入于 ' + ch.joined : '';
    if (el('charProfileFollowing')) el('charProfileFollowing').textContent = ch ? (128 + stableNum(ch.id || name, 300)) : 128;
    if (el('charProfileFollowers')) el('charProfileFollowers').textContent = ch ? fmtNum(500 + stableNum(ch.id || name, 80000)) : '1.2万';
    const cover = el('charProfileCoverHeader');
    if (cover) {
      cover.style.backgroundImage = coverUrl || avatar
        ? 'linear-gradient(135deg, rgba(255,255,255,.06), rgba(0,0,0,.12)), url(' + (coverUrl || avatar) + ')'
        : 'linear-gradient(135deg, #E9D9CB 0%, #F6EAD9 45%, #D5E3EC 100%)';
      cover.style.backgroundSize = 'cover';
      cover.style.backgroundPosition = 'center';
    }
    const av = el('charProfileAvatar');
    if (av) {
      av.style.backgroundImage = avatar ? 'url(' + avatar + ')' : '';
      av.style.backgroundColor = avatar ? '' : hashColor(name);
      av.textContent = avatar ? '' : String(name || '?').charAt(0);
    }
    // 来源帖子提示：从谁的哪条帖子点进来的，一眼可见
    const source = el('charProfileSource');
    const src = sourcePostId ? findPost(sourcePostId) : null;
    if (source) {
      source.style.display = src ? 'flex' : 'none';
      source.innerHTML = src
        ? '<i class="ri-arrow-right-up-line"></i><span>来自帖子「' + esc(postExcerpt(src, 40)) + '」</span>'
        : '';
    }
    const box = el('charProfileTimeline');
    if (box) {
      const list = S().posts.filter(function (p) { return p.authorName === name; })
        .sort(function (a, b) { return b.timestamp - a.timestamp; });
      box.innerHTML = '';
      list.forEach(function (p) { box.appendChild(createPostEl(p)); });
      if (!list.length) box.innerHTML = '<div style="text-align:center;padding:50px;color:#888;font-size:13px;">暂无帖子</div>';
    }
    window.setActivePage('xhsCharacterProfileView');
  }

  /** 从发布人主页发起私信：自动带上来源帖子，对方能看到是从哪条帖子来的 */
  function dmCharacterFromProfile() {
    const name = charProfileName;
    if (!name) return;
    const src = charProfileSourcePostId ? findPost(charProfileSourcePostId) : null;
    let dm = (S().dms || []).find(function (d) { return d.name === name && d.type !== 'business'; });
    if (!dm) {
      const ch = (S().characters || []).find(function (c) { return c.id === charProfileId || c.name === name; });
      dm = {
        id: 'd_' + window.generateUniqueId(),
        name: name,
        handle: '@' + String(name).replace(/\s+/g, ''),
        avatar: charProfileAvatar || (ch ? (ch.avatar || '') : ''),
        type: ch ? 'friend' : 'stranger',
        messages: [],
        unread: false,
        lastTime: Date.now()
      };
      if (!S().dms) S().dms = [];
      S().dms.push(dm);
    }
    dm.sourcePostId = src ? src.id : '';
    switchDMTypeTab(dm.type || 'stranger');
    openXhsDMDetail(dm.id);
    const input = document.getElementById('xhsDMInput');
    if (input && src) {
      input.value = '你好，我是从你发的「' + postExcerpt(src, 24) + '」这篇帖子过来的～';
      input.focus();
    }
    toast(src ? '已带上来源帖子，发送后对方可见' : '已打开与 ' + name + ' 的私信');
  }

  function backFromCharProfile() { window.setActivePage('xhsScreen'); }
  function openCharacterProfileSettings() { window.showAlert('角色主页的设置暂未开放'); }

  function handleXhsAvatarClick(ev, id, name, url) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    openXhsCharacterProfile(id, name, url);
  }

  function getAuthorById(id) {
    return (S().characters || []).find(function (c) { return c.id === id; }) || { id: id, name: '角色', avatar: '' };
  }

  /* ============================ 事件绑定 ============================ */
  function bindEvents() {
    const on = function (id, ev, fn) {
      const el = document.getElementById(id);
      if (el) el.addEventListener(ev, fn);
    };

    on('refreshTrendsBtn', 'click', refreshTrends);
    on('xhsNavAvatar', 'click', openXhsSideMenu);
    on('trendDetailBackBtn', 'click', function () { window.setActivePage('xhsScreen'); });
    on('refreshCharProfileBtn', 'click', function () {
      if (charProfileName) openXhsCharacterProfile(charProfileId, charProfileName, charProfileAvatar, charProfileSourcePostId);
    });

    // 点击遮罩关闭弹窗
    document.querySelectorAll('#xhs-app .modal').forEach(function (m) {
      m.addEventListener('click', function (e) {
        if (e.target === m) m.classList.remove('show');
      });
    });

    // 详情页返回：汉堡按钮已内联绑定，这里补 ESC 退出
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      const open = document.querySelector('#xhs-app .modal.show');
      if (open) { open.classList.remove('show'); return; }
      closeXhsSideMenu();
    });

    // 状态栏显隐 / 尺寸变化时重新计算顶部安全区
    window.addEventListener('resize', applyTopOffset);
    const sb = document.getElementById('status-bar');
    if (sb) {
      new MutationObserver(applyTopOffset)
        .observe(sb, { attributes: true, attributeFilter: ['style', 'class'] });
    }
    const ps = document.getElementById('phone-screen');
    if (ps) {
      new MutationObserver(applyTopOffset)
        .observe(ps, { attributes: true, attributeFilter: ['class'] });
    }
  }

  /* ============================ 初始化 ============================ */
  async function boot() {
    await window.XHS.boot();
    bindEvents();
    if (!S().worldviews) S().worldviews = [];
    if (!S().rules) S().rules = [];

    // 首次进入给几条默认规则，方便 AI 生成
    if (!S().rules.length) {
      S().rules.push(
        { id: 'r_default1', name: '不越界', description: '角色之间保持各自的人设和关系，不要替用户说话。' },
        { id: 'r_default2', name: '口语化', description: '内容要像真人随手发的，避免书面语和总结腔。' }
      );
      await persist();
    }

    renderTimeline(true);
    renderTrends();
    bindProfileTabs();
    renderXhsNavAvatar();
    setupAutoPost();
    setupWorldEvent();

    // 自动让首页有点内容（仅在 AI 已配置时静默生成，避免一进来就弹错误框）
    if (!S().posts.length && window.XHS.apiReady) {
      setTimeout(function () { refreshXhsTimeline(); }, 600);
    }
  }

  /* ============================ 导出到 window ============================ */
  Object.assign(window, {
    switchXhsTab: switchXhsTab,
    switchXhsSubTab: switchXhsSubTab,
    refreshXhsTimeline: refreshXhsTimeline,
    renderXhsTimeline: renderTimeline,
    openXhsDetailView: openXhsDetailView,
    backToXhsTimeline: backToXhsTimeline,
    backFromXhsDetail: backFromXhsDetail,
    refreshPostComments: refreshPostComments,
    prepareReplyToComment: prepareReplyToComment,
    postXhsReply: postXhsReply,
    toggleXhsReplies: toggleXhsReplies,
    toggleLikePost: toggleLikePost,
    toggleBookmarkPost: toggleBookmarkPost,
    togglePostMenu: togglePostMenu,
    deleteXhsPost: deleteXhsPost,
    openSharePostModal: openSharePostModal,
    handleXhsAvatarClick: handleXhsAvatarClick,
    getAuthorById: getAuthorById,
    openXhsCharacterProfile: openXhsCharacterProfile,
    dmCharacterFromProfile: dmCharacterFromProfile,
    backFromCharProfile: backFromCharProfile,
    openCharacterProfileSettings: openCharacterProfileSettings,
    renderTrends: renderTrends,
    refreshTrends: refreshTrends,
    openTrendDetailView: openTrendDetailView,
    renderXhsNotifications: renderXhsNotifications,
    backToNotifications: backToNotifications,
    renderXhsDMList: renderXhsDMList,
    generateXhsDMs: generateXhsDMs,
    refreshXhsDMs: refreshXhsDMs,
    switchDMTypeTab: switchDMTypeTab,
    openXhsBusinessModal: openXhsBusinessModal,
    closeXhsBusinessModal: closeXhsBusinessModal,
    submitXhsBusinessContact: submitXhsBusinessContact,
    fillDmQuickReply: fillDmQuickReply,
    openXhsDMDetail: openXhsDMDetail,
    backToXhsMessages: backToXhsMessages,
    handleDMSendClick: handleDMSendClick,
    handleDMInputKey: handleDMInputKey,
    triggerDMReceive: triggerDMReceive,
    renderXhsProfile: renderXhsProfile,
    openXhsEditProfileModal: openXhsEditProfileModal,
    closeXhsEditProfileModal: closeXhsEditProfileModal,
    saveXhsProfile: saveXhsProfile,
    handleXhsAvatarUpload: handleXhsAvatarUpload,
    handleXhsCoverUpload: handleXhsCoverUpload,
    openNewPostModal: openNewPostModal,
    closeNewPostModal: closeNewPostModal,
    handleNewPostImage: handleNewPostImage,
    clearNewPostImage: clearNewPostImage,
    postXhsMessage: postXhsMessage,
    openXhsSideMenu: openXhsSideMenu,
    closeXhsSideMenu: closeXhsSideMenu,
    toggleXhsAnonymity: toggleXhsAnonymity,
    toggleXhsAutoPost: toggleXhsAutoPost,
    toggleWorldEventEngine: toggleWorldEventEngine,
    openXhsSettingsModal: openXhsSettingsModal,
    closeXhsSettingsModal: closeXhsSettingsModal,
    saveXhsWorldviewSettings: saveXhsWorldviewSettings,
    openWorldviewModalFor: openWorldviewModalFor,
    closeWorldviewModal: closeWorldviewModal,
    selectWorldview: selectWorldview,
    openWorldviewEditor: openWorldviewEditor,
    closeWorldviewEditor: closeWorldviewEditor,
    saveWorldview: saveWorldview,
    deleteWorldview: deleteWorldview,
    openXhsCharacterSelect: openXhsCharacterSelect,
    closeXhsCharacterSelect: closeXhsCharacterSelect,
    saveXhsCharacterSelect: saveXhsCharacterSelect,
    openXhsRules: openXhsRules,
    closeXhsRulesModal: closeXhsRulesModal,
    openXhsRuleEditor: openXhsRuleEditor,
    closeXhsRuleEditor: closeXhsRuleEditor,
    saveXhsRule: saveXhsRule,
    deleteXhsRule: deleteXhsRule
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
