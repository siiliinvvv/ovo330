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
    // 搜索页和主页共用同一条顶部导航栏（搜索框已移除，靠导航栏撑起顶部高度）
    if (navBar) navBar.style.display = (tab === 'home' || tab === 'search') ? 'flex' : 'none';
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

  // 无 AI 配置时的本地兜底：用现有角色 + 世界观生成真实感帖子，
  // 保证「刷新」按钮永远有内容、有反馈，不再因为没配 API 就静默失败。
  function generatePostsLocal(kind, count) {
    const chars = activeCharacters();
    const wv = (function () {
      const id = (S().settings.worldviewIds || {})[kind];
      return (S().worldviews || []).find(function (w) { return w.id === id; }) || null;
    })();
    const names = chars.length ? chars.map(function (c) { return { name: c.name, id: c.id, avatar: c.avatar || '' }; })
      : ['橘子汽水', '今晚不下雨', '小陈同学', '阿May', '巷口那家', '三点半', '路过的风', '不吃香菜'].map(function (n) {
        return { name: n, id: '', avatar: '' };
      });
    const pool = {
      recommended: [
        '今天路过{v}那家店，排队排到隔壁街，终于吃到那口了，值。',
        '把周末过成了三天，睡到自然醒再慢慢吃顿早饭，这才是生活。',
        '谁懂啊，刚洗完头就变天，这天气是不是针对我。',
        '{v}附近新开的小店，人均不高但味道很能打，先码住。',
        '记录一下今天的好天气，光洒在桌上那一块特别好看。'
      ],
      following: [
        '和{v}约了很久终于见上了，聊到忘了时间。',
        '今天又和同事吐槽了一整天，下班一起吃了碗面，舒服多了。',
        '说好早睡的，结果又聊到一点，明天肯定起不来。',
        '收到朋友寄来的小东西，拆开那一下真的有被治愈到。'
      ],
      gossip: [
        '刚在{v}看到那一幕，当事人估计自己都不知道被拍了。',
        '群里已经吵翻了，我搬好板凳慢慢看。',
        '这瓜有点反转，前面骂得最凶的现在都不说话了。',
        '本来不想传的，但实在太巧了，还是忍不住说一句。'
      ]
    }[kind] || [];
    const place = wv ? wv.name : (chars.length ? chars[0].name : '');
    const n = count || 5;
    const out = [];
    for (let i = 0; i < n; i++) {
      const who = names[i % names.length];
      const tpl = pool[i % pool.length];
      out.push({
        id: 'p_' + window.generateUniqueId(),
        authorId: who.id || '',
        authorName: who.name,
        authorAvatar: who.avatar || '',
        content: tpl.replace(/\{v\}/g, place || '街角'),
        tag: kind === 'gossip' ? '围观' : kind === 'following' ? '日常' : '生活',
        category: kind,
        timestamp: Date.now() - rand(1000 * 60 * 60 * 8) - i * 60000,
        likes: rand(900) + 12,
        views: rand(9000) + 300,
        liked: false,
        comments: []
      });
    }
    return out;
  }

  async function refreshXhsTimeline() {
    const kind = S().settings.subTab || 'recommended';
    const label = ({ recommended: '推荐', following: '关注', gossip: '八卦' }[kind] || '');
    const btn = document.getElementById('refreshXhsBtn');
    if (btn) { btn.style.opacity = '.4'; btn.classList.add('loading'); }
    if (window.UIFeedback && window.UIFeedback.toast) window.UIFeedback.toast('正在刷新' + label + '…', 20000, 'loading');
    else toast('正在刷新' + label + '…');
    let posts = null;
    let offline = false;
    try {
      // 有 AI 配置走 AI；没配置就本地生成，保证按钮永远可用
      posts = await generatePosts(kind);
    } catch (e) {
      console.warn('[xhs] AI 生成不可用，改用本地内容', e && e.message);
      offline = true;
      posts = generatePostsLocal(kind);
    }
    try {
      // 同一世界观（板块 kind）再次刷新：把新帖「追加」进去，而不是覆盖旧帖。
      // 去重：正文相同的不再重复追加；新帖按最新时间排在最前，方便看到刷新结果。
      var existing = S().posts || [];
      var seen = {};
      existing.forEach(function (p) {
        var key = String(p.content || '').replace(/\s+/g, '').slice(0, 60);
        if (key) seen[key] = true;
      });
      var now = Date.now();
      var fresh = [];
      posts.forEach(function (p, i) {
        var key = String(p.content || '').replace(/\s+/g, '').slice(0, 60);
        if (key && seen[key]) return;   // 与已有帖重复，跳过
        if (key) seen[key] = true;
        p.timestamp = now - i * 1000;   // 新帖排在同板块最前
        fresh.push(p);
      });
      S().posts = existing.concat(fresh);
      S().lastRefresh = Date.now();
      await persist();
      renderTimeline(true);
      var msg = fresh.length
        ? ('已追加 ' + fresh.length + ' 条' + label + '内容')
        : ('没有新内容，' + label + '还是这些');
      toast(msg + (offline ? '（本地）' : ''));
    } catch (e) {
      console.error('[xhs] 刷新失败', e);
      toast('刷新失败：' + (e && e.message ? e.message : '未知错误'));
    } finally {
      if (btn) { btn.style.opacity = '1'; btn.classList.remove('loading'); }
      if (window.UIFeedback && window.UIFeedback.done && btn) window.UIFeedback.done(btn);
    }
  }

  // 顶部导航栏的刷新按钮：搜索页刷热搜榜，其它页面刷时间线
  function xhsTopRefresh(btn) {
    // 旋转反馈：让"刷新"这个动作可见，避免点了像没反应
    const icon = (btn && btn.querySelector) ? btn.querySelector('svg') : null;
    if (icon) {
      icon.style.transition = 'transform .6s ease';
      icon.style.transform = 'rotate(360deg)';
      setTimeout(function () { icon.style.transition = ''; icon.style.transform = ''; }, 620);
    }
    const searchView = document.getElementById('xhsSearchView');
    if (searchView && searchView.classList.contains('active')) return refreshTrends();
    return refreshXhsTimeline();
  }
  window.xhsTopRefresh = xhsTopRefresh;

  // 顶部标题：回到推荐首页并滚动到顶
  function xhsTitleHome() {
    if (typeof switchXhsTab === 'function') switchXhsTab('home');
    if (typeof switchXhsSubTab === 'function') {
      const tabs = document.querySelectorAll('#xhsHomeView .trends-tab');
      let rec = null;
      tabs.forEach(function (t) { if ((t.textContent || '').trim() === '推荐') rec = t; });
      switchXhsSubTab('recommended', rec);
    }
    const scroller = document.getElementById('xhsHomeView');
    if (scroller) scroller.scrollTop = 0;
    toast('已回到首页');
  }
  window.xhsTitleHome = xhsTitleHome;

  function postActionsHtml(post) {
    const liked = !!post.liked;
    return '' +
      '<div class="post-actions">' +
        '<span class="post-action-btn" onclick="event.stopPropagation();openXhsDetailView(\'' + post.id + '\')">' +
          '<i class="ri-chat-1-line" style="font-size:19px;transform:scaleX(-1);"></i>' +
          '<span>' + fmtNum((post.comments || []).length || post.replyCount || 0) + '</span>' +
        '</span>' +
        '<span class="post-action-btn" title="转发" onclick="event.stopPropagation();repostPost(event,\'' + post.id + '\')">' +
          '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor"><path d="M23.77 15.67c-.292-.293-.767-.293-1.06 0l-2.22 2.22V7.65c0-2.068-1.683-3.75-3.75-3.75h-5.85c-.414 0-.75.336-.75.75s.336.75.75.75h5.85c1.24 0 2.25 1.01 2.25 2.25v10.24l-2.22-2.22c-.293-.293-.768-.293-1.06 0s-.294.768 0 1.06l3.5 3.5c.145.147.337.22.53.22s.383-.072.53-.22l3.5-3.5c.294-.292.294-.767 0-1.06zM.23 8.33c.292.293.767.293 1.06 0l2.22-2.22V16.35c0 2.068 1.683 3.75 3.75 3.75h5.85c.414 0 .75-.336.75-.75s-.336-.75-.75-.75h-5.85c-1.24 0-2.25-1.01-2.25-2.25V6.11l2.22 2.22c.293.293.768.293 1.06 0s.294-.768 0-1.06l-3.5-3.5c-.145-.147-.337-.22-.53-.22s-.383.072-.53.22l-3.5 3.5c-.294.292-.294.767 0 1.06z"></path></svg>' +
          '<span id="reposts-count-' + post.id + '">' + fmtNum(post.reposts != null ? post.reposts : stableNum(post.id, 60)) + '</span>' +
        '</span>' +
        '<span class="post-action-btn" onclick="event.stopPropagation();toggleLikePost(event,\'' + post.id + '\')">' +
          '<i class="' + (liked ? 'ri-heart-3-fill' : 'ri-heart-3-line') + '" style="font-size:19px;' + (liked ? 'color:#ff2442;' : '') + '"></i>' +
          '<span id="likes-count-' + post.id + '" style="' + (liked ? 'color:#ff2442;' : '') + '">' + fmtNum(post.likes) + '</span>' +
        '</span>' +
        '<span class="post-action-btn" title="数据" onclick="event.stopPropagation();openPostStats(event,\'' + post.id + '\')">' +
          '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor"><path d="M8.75 21V3h2v18h-2zM18 21V8.5h2V21h-2zM4 21l.004-6h2v6h-2.004zM13.25 21l.004-11h2v11h-2.004z"></path></svg>' +
          '<span>' + fmtNum(post.views) + '</span>' +
        '</span>' +
        '<span class="post-action-btn" onclick="event.stopPropagation();toggleBookmarkPost(event,\'' + post.id + '\')">' +
          '<i class="' + (post.bookmarked ? 'ri-bookmark-fill' : 'ri-bookmark-line') + '" style="font-size:19px;' + (post.bookmarked ? 'color:#ff2442;' : '') + '"></i>' +
        '</span>' +
        '<span class="post-action-btn" title="分享" onclick="event.stopPropagation();openSharePostModal(event,\'' + post.id + '\')">' +
          '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor"><path d="M12 2.59l5.7 5.7-1.41 1.42L13 6.41V16h-2V6.41l-3.3 3.3-1.41-1.42L12 2.59zM21 15l-.02 3.51c0 1.38-1.12 2.49-2.5 2.49H5.5C4.11 21 3 19.88 3 18.5V15h2v3.5c0 .28.22.5.5.5h12.98c.28 0 .5-.22.5-.5L19 15h2z"></path></svg>' +
        '</span>' +
      '</div>';
  }

  function createPostEl(post) {
    const item = document.createElement('div');
    item.dataset.postId = post.id;
    item.className = 'post-item' + (post.isWorldEvent ? ' post-world-event' : '');
    if (post.isWorldEvent) {
      item.setAttribute('data-world-event', '1');
      item.title = '世界事件运转 · 由世界自动生成';
    }
    item.onclick = function () {
      // 世界事件卡指向它所属的热点：能顺着时间线看到这条事怎么演变的
      if (post.isWorldEvent && post.topicId) { openTrendDetailView(post.tag || '', post.topicId); return; }
      openXhsDetailView(post.id);
    };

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
        (post.tag ? '<div class="post-tag" style="margin-top:8px;color:#ff2442;font-size:13px;">#' + esc(post.tag) + '#</div>' : '') +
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
      // 关注 tab：只显示已关注的发帖人 + char 的帖子（不看 category）
      const posts = (kind === 'following' ? postsForFollowingTab() : S().posts.filter(function (p) { return p.category === kind; }))
        .sort(function (a, b) { return b.timestamp - a.timestamp; });

      const ids = posts.map(function (p) { return p.id; });
      const sig = ids.join(',');
      if (sig === box.dataset.sig && box.dataset.rendered === '1') return;   // 没变化就不动 DOM

      if (!posts.length) {
        if (box.dataset.sig !== '' || box.dataset.rendered !== '1') {
          const meta = {
            recommended: ['推荐里还没有内容', '让角色们先发几条，看看他们会聊些什么'],
            following: ['还没有关注的发帖人', '在帖子详情页点「关注」，关注的人与 char 的笔记会出现在这里'],
            gossip: ['暂时没有八卦', '让角色们聊聊最近的小道消息']
          }[kind] || ['还没有内容', '点下面的按钮试试'];
          box.innerHTML = '<div class="xhs-empty">' +
            '<div class="xhs-empty-ic"><i class="ri-compass-3-line"></i></div>' +
            '<div class="xhs-empty-t">' + meta[0] + '</div>' +
            '<div class="xhs-empty-d">' + meta[1] + '</div>' +
            '<button class="xhs-empty-btn" type="button" onclick="refreshXhsTimeline()">生成内容</button>' +
            '</div>';
        }
        box.dataset.sig = '';
        box.dataset.rendered = '1';
        return;
      }

      // 增量渲染：已有节点复用，只补新增/删掉过期，避免世界每推进一次就整屏闪一下
      const old = {};
      Array.prototype.forEach.call(box.children, function (n) {
        const pid = n.dataset && n.dataset.postId;
        if (pid) old[pid] = n;
      });
      if (box.querySelector('.xhs-empty')) box.innerHTML = '';

      try {
        posts.forEach(function (p) {
          const el = old[p.id] || createPostEl(p);
          const reused = !!old[p.id];
          delete old[p.id];
          // 复用的卡片顺手刷一下数字（点赞/评论），不用整张重画
          if (reused) {
            const actions = el.querySelector('.post-actions');
            if (actions) actions.outerHTML = postActionsHtml(p);
          }
          box.appendChild(el);      // 老节点会被移到末尾，最终顺序即 posts 顺序
        });
        Object.keys(old).forEach(function (pid) { if (old[pid].parentNode) old[pid].parentNode.removeChild(old[pid]); });
      } catch (e) {
        console.warn('[xhs] 时间线增量渲染失败，退回全量', e);
        box.innerHTML = '';
        posts.forEach(function (p) { box.appendChild(createPostEl(p)); });
      }
      box.dataset.sig = sig;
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

  /* ---- 通用操作面板：一个标题 + 若干带回调的按钮项（复用 .modal 样式） ---- */
  function openActionSheet(title, items) {
    const app = document.getElementById('xhs-app') || document.body;
    const mask = document.createElement('div');
    mask.className = 'modal show';
    mask.style.zIndex = '100001';
    const rows = (items || []).map(function (it, i) {
      return '<button class="modal-btn modal-btn-cancel" data-i="' + i + '" style="width:100%;margin:0 0 8px;padding:12px;' +
        'background:' + (it.primary ? '#ff2442' : '#f2f3f5') + ';color:' + (it.primary ? '#fff' : '#333') + ';' +
        'border:none;border-radius:10px;font-size:14px;cursor:pointer;">' + esc(it.label) + '</button>';
    }).join('');
    mask.innerHTML =
      '<div class="modal-content" style="max-width:380px;">' +
        '<div class="modal-title">' + esc(title || '操作') + '</div>' +
        '<div style="display:flex;flex-direction:column;">' + rows + '</div>' +
        '<button class="modal-btn modal-btn-cancel" data-i="-1" style="width:100%;margin-top:4px;padding:11px;background:transparent;border:none;color:#888;font-size:13px;cursor:pointer;">取消</button>' +
      '</div>';
    app.appendChild(mask);
    const close = function () { mask.remove(); };
    mask.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-i]');
      if (!btn) { if (e.target === mask) close(); return; }
      const i = Number(btn.getAttribute('data-i'));
      close();
      if (i >= 0 && items[i] && typeof items[i].run === 'function') items[i].run();
    });
  }

  function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { toast('已复制到剪贴板'); }, function () { fallbackCopy(text); });
      } else fallbackCopy(text);
    } catch (e) { fallbackCopy(text); }
  }
  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      toast('已复制到剪贴板');
    } catch (e) { toast('复制失败，请手动复制'); }
  }

  /* ---- 转发：转发数 +1，记入我主页的转发，持久化 ---- */
  function repostPost(ev, id) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    const p = findPost(id);
    if (!p) return;
    openActionSheet('转发这条帖子', [
      { label: '转发到我的主页', primary: true, run: function () {
        p.reposts = (Number(p.reposts) || 0) + 1;
        p.reposted = true;
        persist();
        const c = document.getElementById('reposts-count-' + id);
        if (c) c.textContent = fmtNum(p.reposts);
        toast('已转发到我的主页');
      } },
      { label: '复制转发文案', run: function () {
        copyText('转发自 @' + (p.author || '网友') + '：' + (p.content || ''));
      } }
    ]);
  }

  /* ---- 数据：展示帖子的浏览/互动统计 ---- */
  function openPostStats(ev, id) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    const p = findPost(id);
    if (!p) return;
    const views = Number(p.views) || 0;
    const likes = Number(p.likes) || 0;
    const comments = (p.comments || []).length || Number(p.replyCount) || 0;
    const reposts = Number(p.reposts) != null ? Number(p.reposts) : stableNum(p.id, 60);
    const rate = views ? ((likes + comments + reposts) / views * 100).toFixed(1) : '0.0';
    window.showAlert(
      '帖子数据\n\n' +
      '👁 浏览：' + fmtNum(views) + '\n' +
      '❤️ 点赞：' + fmtNum(likes) + '\n' +
      '💬 评论：' + fmtNum(comments) + '\n' +
      '🔁 转发：' + fmtNum(reposts) + '\n' +
      '📈 互动率：' + rate + '%'
    );
  }

  function openSharePostModal(ev, id) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    const p = findPost(id);
    if (!p) return;
    openActionSheet('分享这条帖子', [
      { label: '复制帖子文案', primary: true, run: function () {
        copyText('@' + (p.author || '网友') + '：' + (p.content || ''));
      } },
      { label: '复制帖子链接', run: function () {
        copyText(location.href.split('#')[0] + '#post-' + id);
      } },
      { label: '分享给私信角色', run: function () {
        if (typeof switchXhsTab === 'function') switchXhsTab('messages');
        toast('请选择要分享的会话');
      } }
    ]);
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
    toast('正在刷新评论…');
    post.comments = [];
    await generatePostComments(postId);
    // generatePostComments 失败时会自行在列表里画出错误，这里补一条明确的成功提示
    if (currentPostId === postId && post.comments && post.comments.length) toast('评论已刷新（' + post.comments.length + ' 条）');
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
            (isMe ? '' : '<button class="xhs-follow-btn' + (isFollowingAuthor(name) ? ' followed' : '') + '" data-author="' + esc(name) + '" onclick="toggleFollowAuthor(event,\'' + esc(name).replace(/'/g, "\\'") + '\')">' + (isFollowingAuthor(name) ? '已关注' : '关注') + '</button>') +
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

  // 搜索页顶部分类：每个标签都是真实筛选，不再只是装饰
  const SEARCH_TREND_TABS = {
    all: { label: '为你推荐', match: function () { return true; } },
    trending: { label: '当前趋势', match: function () { return true; } },
    news: { label: '新闻', match: function (t) { return /新闻|突发|社会|民生|消费|科技|校园|职场|时事|资讯/.test(t.category || ''); } },
    sports: { label: '体育', match: function (t) { return /体育|运动|赛事|球|奥运|竞技/.test((t.category || '') + (t.keyword || '')); } },
    entertainment: { label: '娱乐', match: function (t) { return /娱乐|影视|综艺|明星|八卦|音乐|动漫|电影|剧/.test((t.category || '') + (t.keyword || '')); } }
  };

  function parseTrendHeat(t) {
    if (typeof t.heatValue === 'number') return t.heatValue;
    const m = String(t.heat || '').match(/[\d.]+/);
    return m ? parseFloat(m[0]) : 0;
  }

  function switchXhsTrendTab(tab, el) {
    if (!SEARCH_TREND_TABS[tab]) tab = 'all';
    S().settings.searchTrendTab = tab;
    persist();
    document.querySelectorAll('#xhsSearchView .trends-tab').forEach(function (t) { t.classList.remove('active'); });
    if (el) el.classList.add('active');
    else {
      const target = document.querySelector('#xhsSearchView .trends-tab[data-trend-tab="' + tab + '"]');
      if (target) target.classList.add('active');
    }
    renderTrends();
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

    // 同步顶部标签的选中态（从底部导航切过来时也会走到这里）
    const activeTab = SEARCH_TREND_TABS[S().settings.searchTrendTab] ? S().settings.searchTrendTab : 'all';
    document.querySelectorAll('#xhsSearchView .trends-tab').forEach(function (t) {
      t.classList.toggle('active', t.getAttribute('data-trend-tab') === activeTab);
    });

    const allTrends = S().trends || [];
    let trends = allTrends.filter(SEARCH_TREND_TABS[activeTab].match);
    if (activeTab === 'trending') {
      trends = trends.slice().sort(function (a, b) { return parseTrendHeat(b) - parseTrendHeat(a); });
    }

    if (!allTrends.length) {
      box.innerHTML = '<div style="text-align:center;padding:50px 20px;color:#888;font-size:13px;line-height:1.9;">' +
        '热搜榜还没有内容<br>' +
        (S().settings.worldEvent
          ? '世界正在运转，等一会儿就会有话题冒出来'
          : '打开侧边栏「世界事件运转」，让世界自己转起来') + '</div>';
      return;
    }
    if (!trends.length) {
      box.innerHTML = '<div style="text-align:center;padding:50px 20px;color:#888;font-size:13px;line-height:1.9;">' +
        '「' + SEARCH_TREND_TABS[activeTab].label + '」暂时没有话题<br>' +
        '<span style="display:inline-block;margin-top:12px;padding:8px 16px;border-radius:999px;background:#ff2442;color:#fff;cursor:pointer;" onclick="switchXhsTrendTab(\'all\')">看看全部热搜</span></div>';
      return;
    }

    const badge = function (t) {
      return t.badge ? '<span class="trend-badge">' + esc(t.badge) + '</span>' : '';
    };
    const openAttr = function (t) {
      return 'openTrendDetailView(\'' + esc(t.keyword).replace(/'/g, '') + '\',\'' + esc(t.topicId || '') + '\')';
    };

    const head = trends[0];
    const rest = trends.slice(1);
    box.innerHTML =
      '<div class="featured-trend-item" onclick="' + openAttr(head) + '">' +
        '<div class="featured-trend-overlay">' +
          '<div class="trend-category">' + badge(head) + esc(head.category) + ' · 热门</div>' +
          '<div class="trend-keyword">' + esc(head.keyword) + '</div>' +
          '<div class="trend-heat">' + esc(head.heat) + ' 讨论</div>' +
        '</div>' +
      '</div>' +
      rest.map(function (t, i) {
        return '<div class="trend-item" onclick="' + openAttr(t) + '">' +
          '<div class="trend-info">' +
            '<div class="trend-category">' + (i + 2) + ' · ' + badge(t) + esc(t.category) + '</div>' +
            '<div class="trend-keyword">' + esc(t.keyword) + '</div>' +
            '<div class="trend-heat">' + esc(t.heat) + ' 讨论</div>' +
          '</div>' +
          '<div class="trend-more-icon"><i class="ri-more-2-fill"></i></div>' +
        '</div>';
      }).join('');
  }

  async function refreshTrends() {
    // 搜索页的独立刷新按钮已移除，改由顶部导航栏的刷新按钮触发，两个 id 都兼容
    const btn = document.getElementById('refreshTrendsBtn') || document.getElementById('refreshXhsBtn');
    if (btn) btn.style.opacity = '.4';
    // 世界在运转时，榜单属于世界：不重新瞎编，只按当前存活热点刷新
    if (S().settings.worldEvent && activeTopics().length) {
      syncTrends();
      renderTrends();
      if (btn) btn.style.opacity = '1';
      toast('热搜已按当前世界刷新');
      return;
    }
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

  const WAVE_KIND_NAME = { rumor: '爆料', scene: '现场', response: '回应', official: '通报', reversal: '反转', meme: '梗化', aftermath: '余波' };

  function findTopicByKeyword(keyword, topicId) {
    if (topicId) {
      const t = topicById(topicId);
      if (t) return t;
    }
    const kw = String(keyword || '').trim();
    if (!kw) return null;
    const list = S().worldTopics || [];
    return list.find(function (t) { return t.title === kw; }) ||
      list.find(function (t) { return kw.indexOf(t.title) === 0 || t.title.indexOf(kw) === 0; }) ||
      null;
  }

  // 世界热点详情：这条事是怎么一步步走到今天的
  function topicWaveList(h) {
    return (h.waves || []).slice().sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
  }

  function formatClock(ts) {
    const d = new Date(ts || Date.now());
    if (isNaN(d.getTime())) return '';
    const now = new Date();
    const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    return sameDay ? hm : ((d.getMonth() + 1) + '月' + d.getDate() + '日 ' + hm);
  }

  function formatDuration(ms) {
    const total = Math.max(0, Math.round((ms || 0) / 60000));
    if (total < 1) return '不到 1 分钟';
    if (total < 60) return total + ' 分钟';
    const h = Math.floor(total / 60);
    const m = total % 60;
    if (h < 24) return h + ' 小时' + (m ? ' ' + m + ' 分钟' : '');
    const d = Math.floor(h / 24);
    const rest = h % 24;
    return d + ' 天' + (rest ? ' ' + rest + ' 小时' : '');
  }

  function topicArcState(h) {
    const waves = topicWaveList(h);
    const last = waves[waves.length - 1];
    if (h.stage === 'ended') {
      return {
        key: 'ended',
        label: '已收尾',
        text: '事件已经收尾，热度回落，讨论基本停止。' + (last && last.kind !== 'aftermath' ? '没有等到更明确的最终说法。' : '')
      };
    }
    if (last && last.kind === 'aftermath') {
      return { key: 'open', label: '暂无下文', text: '余波之后没有新的进展，事情暂时停在这里，后续是否还有下文并不确定。' };
    }
    return { key: 'open', label: '暂无下文', text: '事情暂时停在这里，还没有最终结果，后续仍可能继续发酵。' };
  }

  function topicArcSummary(h) {
    if (h.arcSummary) return h.arcSummary;
    const waves = topicWaveList(h);
    const state = topicArcState(h);
    const stage = WORLD_STAGE_LABEL[h.stage] || h.stage;
    if (!waves.length) return (h.summary || '这条热点还没有留下可追溯的进展。') + ' ' + state.text;
    const flow = [];
    waves.forEach(function (w) {
      const n = WAVE_KIND_NAME[w.kind] || '进展';
      if (flow.indexOf(n) < 0) flow.push(n);
    });
    const first = waves[0];
    const last = waves[waves.length - 1];
    let text = '从「' + first.text + '」开始';
    if (flow.length > 1) text += '，随后经历 ' + flow.join(' → ');
    if (last && last !== first) text += '，最新一步是「' + last.text + '」';
    text += '。';
    if (state.key === 'open') text += '目前仍在' + stage + '阶段，' + state.text;
    else text += state.text;
    return text;
  }

  function renderWorldTopicDetail(h) {
    const box = document.getElementById('trendDetailContent');
    if (!box) return;
    const related = (S().posts || []).filter(function (p) { return p.topicId === h.id; })
      .sort(function (a, b) { return b.timestamp - a.timestamp; });
    const heat = Math.round(h.heat);
    const waves = topicWaveList(h);
    const state = topicArcState(h);
    const start = h.bornAt || (waves[0] && waves[0].ts) || h.updatedAt || Date.now();
    const end = h.endedAt || h.updatedAt || (waves[waves.length - 1] && waves[waves.length - 1].ts) || start;

    const steps = waves.map(function (w, i) {
      const latest = i === waves.length - 1;
      return '<div class="we-step we-kind-' + esc(w.kind || 'scene') + (latest ? ' is-latest' : '') + '">' +
          '<div class="we-step-rail"><span class="we-dot"></span></div>' +
          '<div class="we-step-body">' +
            '<div class="we-step-head">' +
              '<span class="we-kind">' + esc(WAVE_KIND_NAME[w.kind] || '进展') + '</span>' +
              '<span class="we-time">' + formatClock(w.ts) + '</span>' +
              (latest ? '<span class="we-now">最新</span>' : '') +
            '</div>' +
            '<div class="we-text">' + esc(w.text) + '</div>' +
          '</div>' +
        '</div>';
    }).join('');

    const tail = '<div class="we-step we-step-tail ' + state.key + '">' +
        '<div class="we-step-rail"><span class="we-dot"></span></div>' +
        '<div class="we-step-body">' +
          '<div class="we-tail-title">' + state.label + '</div>' +
          '<div class="we-text">' + state.text + '</div>' +
        '</div>' +
      '</div>';

    box.innerHTML =
      '<div class="we-card">' +
        '<div class="we-head">' +
          '<span class="we-cat">' + esc(h.category) + '</span>' +
          '<span class="we-stage">' + esc(WORLD_STAGE_LABEL[h.stage] || h.stage) + '</span>' +
          '<span class="we-heat">热度 ' + heat + '</span>' +
        '</div>' +
        '<div class="we-title">' + esc(h.title) + '</div>' +
        (h.summary ? '<div class="we-summary">' + esc(h.summary) + '</div>' : '') +
        '<div class="we-bar"><i style="width:' + heat + '%"></i></div>' +
      '</div>' +
      '<div class="we-arc">' +
        '<div class="we-arc-head">' +
          '<span class="we-arc-title">事件脉络</span>' +
          '<span class="we-arc-state ' + state.key + '">' + state.label + '</span>' +
        '</div>' +
        '<p class="we-arc-text">' + esc(topicArcSummary(h)) + '</p>' +
        '<div class="we-arc-meta">' +
          '<span>开始 ' + formatClock(start) + '</span>' +
          '<span>持续 ' + formatDuration(end - start) + '</span>' +
          '<span>' + waves.length + ' 个节点</span>' +
        '</div>' +
      '</div>' +
      '<div class="we-sub">事件进展 <span class="we-sub-hint">从早到晚</span></div>' +
      '<div class="we-timeline">' + steps + tail + '</div>' +
      '<div class="we-sub">大家在讨论' + (related.length ? '（' + related.length + '）' : '') + '</div>' +
      '<div id="weRelatedPosts"></div>';

    const holder = document.getElementById('weRelatedPosts');
    if (!holder) return;
    if (!related.length) {
      holder.innerHTML = '<div class="we-empty">还没有人发帖，让角色们说两句？' +
        '<button class="xhs-empty-btn" type="button" onclick="generateTopicDiscussion(\'' + h.id + '\')">生成讨论</button></div>';
      return;
    }
    related.slice(0, 30).forEach(function (p) {
      try { holder.appendChild(createPostEl(p)); } catch (e) { /* 单条渲染失败不影响其它 */ }
    });
  }

  function openWorldTopicArchive() {
    const modal = document.getElementById('worldArchiveModal');
    const box = document.getElementById('worldArchiveList');
    if (!modal || !box) return;
    closeXhsSideMenu();
    const list = (S().worldTopics || []).slice().sort(function (a, b) {
      return (b.updatedAt || b.bornAt || 0) - (a.updatedAt || a.bornAt || 0);
    });
    if (!list.length) {
      box.innerHTML = '<div class="we-empty">还没有世界事件。<br>打开「世界事件运转」，让世界先转起来。</div>';
    } else {
      box.innerHTML = list.map(function (h) {
        const state = topicArcState(h);
        const waves = topicWaveList(h);
        const start = h.bornAt || (waves[0] && waves[0].ts) || h.updatedAt || Date.now();
        const end = h.endedAt || h.updatedAt || (waves[waves.length - 1] && waves[waves.length - 1].ts) || start;
        return '<div class="we-archive-item" onclick="openWorldTopicFromArchive(\'' + esc(h.id) + '\')">' +
          '<div class="we-archive-top">' +
            '<span class="we-archive-title">' + esc(h.title) + '</span>' +
            '<span class="we-arc-state ' + state.key + '">' + state.label + '</span>' +
          '</div>' +
          '<div class="we-archive-meta">' +
            esc(h.category) + ' · ' + formatClock(start) + ' → ' + (h.stage === 'ended' ? formatClock(end) : '至今') +
            ' · 持续 ' + formatDuration(end - start) + ' · ' + waves.length + ' 个节点' +
          '</div>' +
          '<div class="we-archive-text">' + esc(topicArcSummary(h)) + '</div>' +
        '</div>';
      }).join('');
    }
    modal.classList.add('show');
  }

  function closeWorldTopicArchive() {
    const modal = document.getElementById('worldArchiveModal');
    if (modal) modal.classList.remove('show');
  }

  function openWorldTopicFromArchive(id) {
    const h = topicById(id);
    closeWorldTopicArchive();
    closeXhsSideMenu();
    if (!h) { toast('这条世界事件已经不在档案里了'); return; }
    showScreen('xhs-app');
    openTrendDetailView(h.title, h.id);
  }

  async function generateTopicDiscussion(topicId) {
    const h = topicById(topicId);
    if (!h) return;
    const box = document.getElementById('weRelatedPosts');
    if (box) box.innerHTML = '<div class="we-empty">正在生成讨论…</div>';
    try {
      let list = null;
      if (window.XHS.apiReady) {
        try { list = await aiPostsForTopic(h, 4); } catch (e) { list = null; }
      }
      if (!list || !list.length) list = localPostsForTopic(h, 4);
      attachPosts(h, list);
      await persist();
      renderTimeline(true);
      renderWorldTopicDetail(h);
    } catch (e) {
      if (box) box.innerHTML = '<div class="we-empty">生成失败：' + esc(e.message) + '</div>';
    }
  }

  async function openTrendDetailView(keyword, topicId) {
    window.setActivePage('xhsTrendDetailView');
    const title = document.getElementById('trendDetailTitle');
    if (title) title.textContent = '#' + keyword;
    const box = document.getElementById('trendDetailContent');

    // 榜单上的词条如果是世界运转产生的热点，直接展示它自己的演化时间线
    const topic = findTopicByKeyword(keyword, topicId);
    if (topic) { renderWorldTopicDetail(topic); return; }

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
  /* ---------- 通知类型与跳转（v2.9.27）----------
     通知数据：{ id, type, from, avatar, text, postId, charId, dmId, timestamp, read }
     旧数据只有 from/avatar/text/postId，读的时候现推 type，保证兼容。 */
  function notiType(n) {
    if (n.type) return n.type;
    const t = String(n.text || '');
    if (n.dmId || t.indexOf('私信') >= 0) return 'dm';
    if (t.indexOf('关注') >= 0) return 'follow';
    if (t.indexOf('评论') >= 0) return 'comment';
    if (t.indexOf('赞') >= 0 || t.indexOf('喜欢') >= 0) return 'like';
    if (n.postId) return 'post';
    return 'system';
  }

  function notiTypeLabel(type) {
    const map = { like: '赞', comment: '评论', follow: '关注', dm: '私信', post: '新帖', system: '系统' };
    return map[type] || '通知';
  }

  function notiTypeIcon(type) {
    const map = {
      like: 'ri-heart-fill',
      comment: 'ri-chat-3-fill',
      follow: 'ri-user-add-fill',
      dm: 'ri-mail-fill',
      post: 'ri-file-text-fill',
      system: 'ri-notification-3-fill'
    };
    return map[type] || 'ri-notification-3-fill';
  }

  function findCharacterForNoti(n) {
    const list = S().characters || [];
    let ch = n.charId ? list.find(function (c) { return c.id === n.charId; }) : null;
    if (!ch && n.from) ch = list.find(function (c) { return c.name === n.from; });
    return ch || null;
  }

  function findDmForNoti(n) {
    const list = S().dms || [];
    let dm = n.dmId ? list.find(function (d) { return d.id === n.dmId; }) : null;
    if (!dm && n.from) {
      const same = list.filter(function (d) { return d.name === n.from; });
      // 优先普通私信（好友/陌生人），其次商务合作
      dm = same.find(function (d) { return d.type !== 'business'; }) || same[0] || null;
    }
    return dm || null;
  }

  function findPostForNoti(n) {
    if (n.postId) {
      const p = findPost(n.postId);
      if (p) return p;
    }
    const ps = S().posts || [];
    // 1) 通知文案里的「帖子摘要…」→ 按开头匹配
    const m = String(n.text || '').match(/「([^」]{2,})/);
    if (m) {
      const ex = m[1].replace(/[…\.]+$/g, '').replace(/\s+/g, '');
      if (ex.length >= 2) {
        const hit = ps.find(function (p) {
          return String(p.content || '').replace(/\s+/g, '').indexOf(ex) === 0;
        });
        if (hit) return hit;
      }
    }
    // 2) 新帖通知：按发布人取最近一条
    if (notiType(n) === 'post' && n.from) {
      const mine = ps.filter(function (p) { return p.authorName === n.from; })
        .sort(function (a, b) { return (b.timestamp || 0) - (a.timestamp || 0); });
      if (mine.length) return mine[0];
    }
    // 3) 赞/评论「你的帖子」：退回到我最近的一条帖子
    const type = notiType(n);
    if ((type === 'like' || type === 'comment') && String(n.text || '').indexOf('你的帖子') >= 0) {
      const mine = ps.filter(function (p) { return p.authorId === 'me' || p.authorName === (myProfile().name || '我'); })
        .sort(function (a, b) { return (b.timestamp || 0) - (a.timestamp || 0); });
      if (mine.length) return mine[0];
    }
    return null;
  }

  function xhsUnreadNotiCount() {
    return (S().notifications || []).filter(function (n) { return !n.read; }).length;
  }

  // 底栏「通知」图标上的未读小红点（纯 CSS 伪元素，无未读时自动消失）
  function updateXhsUnreadBadge() {
    const tab = document.querySelector('#xhs-app .xhs-bottom-nav .xhs-tab[onclick*="notifications"]');
    if (tab) tab.classList.toggle('has-unread', xhsUnreadNotiCount() > 0);
  }

  function renderXhsNotifications() {
    const box = document.getElementById('xhsNotificationsView');
    if (!box) return;
    const list = S().notifications || [];
    const unread = xhsUnreadNotiCount();
    const items = list.map(function (n) {
      const type = notiType(n);
      return '<div class="post-item xhs-noti-item' + (n.read ? '' : ' unread') + '" data-noti-id="' + esc(n.id) + '" data-noti-type="' + esc(type) + '" onclick="openXhsNotification(\'' + esc(n.id) + '\')">' +
        '<div class="xhs-noti-avatar-wrap">' +
          avatarHtml(n.from, n.avatar) +
          '<span class="xhs-noti-kind xhs-noti-kind-' + esc(type) + '"><i class="' + notiTypeIcon(type) + '"></i></span>' +
        '</div>' +
        '<div class="post-content-area">' +
          '<div class="xhs-noti-text"><strong>' + esc(n.from || '系统') + '</strong> ' + esc(n.text || '') + '</div>' +
          '<div class="xhs-noti-meta"><span class="xhs-noti-kind-label">' + notiTypeLabel(type) + '</span><span>' + timeSince(n.timestamp) + '</span></div>' +
        '</div>' +
        '<i class="ri-arrow-right-s-line xhs-noti-arrow"></i>' +
      '</div>';
    }).join('');
    box.innerHTML =
      '<div class="nav-bar xhs-noti-bar" style="position:relative;">' +
        '<div style="width:64px"></div><div class="nav-title">通知</div>' +
        (unread
          ? '<button type="button" class="nav-btn xhs-noti-readall" onclick="markAllXhsNotificationsRead(event)">全部已读</button>'
          : '<div style="width:64px"></div>') +
      '</div>' +
      (items || '<div class="xhs-empty"><div class="xhs-empty-ic"><i class="ri-notification-off-line"></i></div><div class="xhs-empty-t">还没有新通知</div><div class="xhs-empty-d">点赞、评论、关注和私信会出现在这里</div></div>');
    updateXhsUnreadBadge();
  }

  function markAllXhsNotificationsRead(e) {
    if (e && e.stopPropagation) e.stopPropagation();
    const list = S().notifications || [];
    let changed = false;
    list.forEach(function (n) { if (!n.read) { n.read = true; changed = true; } });
    if (!changed) return;
    persist();
    renderXhsNotifications();
    toast('已全部标为已读');
  }

  // 点击一条通知：先标已读并落盘，再按类型跳到真实页面
  function openXhsNotification(id) {
    const n = (S().notifications || []).find(function (x) { return x.id === id; });
    if (!n) return;
    const type = notiType(n);
    if (!n.read) {
      n.read = true;
      persist();
    }
    updateXhsUnreadBadge();

    if (type === 'dm') {
      const dm = findDmForNoti(n);
      if (dm) {
        window.setActivePage('xhsScreen');
        dmTab = dm.type === 'friend' ? 'friend' : (dm.type === 'business' ? 'business' : 'stranger');
        switchDMTypeTab(dmTab);
        openXhsDMDetail(dm.id);
        return;
      }
      renderXhsNotifications();
      toast('这条私信通知对应的会话已不存在');
      return;
    }

    if (type === 'follow') {
      const ch = findCharacterForNoti(n);
      window.setActivePage('xhsScreen');
      openXhsCharacterProfile(ch ? ch.id : (n.charId || ''), (ch && ch.name) || n.from || '发布人', (ch && ch.avatar) || n.avatar || '', n.postId || '');
      return;
    }

    const post = findPostForNoti(n);
    if (post) {
      window.setActivePage('xhsScreen');
      openXhsDetailView(post.id);
      return;
    }

    // 找不到目标（帖子被删 / 旧数据没有指向）：不静默失败，刷新已读态并说明
    renderXhsNotifications();
    toast('这条通知暂时没有可打开的内容');
  }

  function backToNotifications() { switchXhsTab('notifications'); }

  function pushNotification(from, avatar, text, postId, opt) {
    opt = opt && typeof opt === 'object' ? opt : {};
    if (!S().notifications) S().notifications = [];
    const item = {
      id: 'n_' + window.generateUniqueId(),
      type: opt.type || '',
      from: from || '系统', avatar: avatar || '', text: text || '',
      postId: postId || '',
      charId: opt.charId || '',
      dmId: opt.dmId || '',
      timestamp: Date.now(), read: false
    };
    item.type = opt.type || notiType(item);
    S().notifications.unshift(item);
    if (S().notifications.length > 40) S().notifications.length = 40;
    updateXhsUnreadBadge();
  }

  /* ============================ 关注发帖人 ============================ */
  /* 关注列表存的是「发帖人昵称」集合（存 name，头像/charId 用时从帖子或角色现查）。
   * 关注界面只展示这些人 + char 发的帖子；他们发新帖时推一条「更新」通知。 */
  function followingAuthors() {
    if (!Array.isArray(S().followingAuthors)) S().followingAuthors = [];
    return S().followingAuthors;
  }
  function authorKey(name) { return String(name || '').trim(); }
  function isFollowingAuthor(name) {
    const k = authorKey(name);
    if (!k) return false;
    return followingAuthors().some(function (a) { return authorKey(a) === k || authorKey(a.name) === k; });
  }
  function findCharByName(name) {
    const k = authorKey(name);
    return (S().characters || []).find(function (c) { return authorKey(c.name) === k; }) || null;
  }
  // 判断某发帖人是否属于「char」（EPHONE 角色，非群聊、非“我”）
  function isCharAuthor(name) {
    return !!findCharByName(name) && authorKey(name) !== authorKey(myProfile().name);
  }
  function authorAvatar(name) {
    const ch = findCharByName(name);
    if (ch && ch.avatar) return ch.avatar;
    const p = (S().posts || []).find(function (x) { return authorKey(x.authorName) === authorKey(name) && x.authorAvatar; });
    return p ? p.authorAvatar : '';
  }
  function toggleFollowAuthor(e, name) {
    if (e && e.stopPropagation) e.stopPropagation();
    const k = authorKey(name);
    if (!k) return;
    const list = followingAuthors();
    const idx = list.findIndex(function (a) { return authorKey(a) === k || authorKey(a.name) === k; });
    const btn = e && e.currentTarget;
    if (idx >= 0) {
      list.splice(idx, 1);
      toast('已取消关注 ' + k);
      if (btn) { btn.classList.remove('followed'); btn.textContent = '关注'; }
    } else {
      const ch = findCharByName(k);
      list.push({ name: k, avatar: authorAvatar(k), charId: ch ? ch.id : '' });
      toast('已关注 ' + k + '，TA 更新时会提醒你');
      if (btn) { btn.classList.add('followed'); btn.textContent = '已关注'; }
    }
    persist();
  }
  // 某发帖人发布新帖时调用：若被关注则推一条更新提醒（每次发帖最多一条）
  function notifyFollowedAuthorUpdate(post) {
    if (!post) return;
    const name = authorKey(post.authorName);
    if (!name || !isFollowingAuthor(name)) return;
    // char 自己发的帖子也算；给一条统一的「更新了新笔记」提醒
    pushNotification(name, post.authorAvatar || authorAvatar(name), '发布了新笔记：' + String(post.content || '').slice(0, 24), post.id, { type: 'post' });
    persist();
  }
  // 关注 tab 的帖子：只保留「已关注发帖人」或「char」发的
  function postsForFollowingTab() {
    const chars = (S().characters || []).map(function (c) { return authorKey(c.name); });
    return (S().posts || []).filter(function (p) {
      const n = authorKey(p.authorName);
      if (!n) return false;
      // 排除「我」自己
      if (n === authorKey(myProfile().name) || p.authorId === 'me') return false;
      return isFollowingAuthor(n) || chars.indexOf(n) >= 0;
    });
  }

  /* ============================ 私信 ============================ */
  let currentDmId = null;
  let dmTab = 'stranger';
  let dmManageMode = false;
  let dmSelected = {}; // { [dmId]: true }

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
    const manageBtn = document.getElementById('xhsDmManageBtn');
    if (manageBtn) {
      manageBtn.innerHTML = dmManageMode
        ? '<i class="ri-checkbox-circle-line" style="color:#000;font-size:20px;"></i>'
        : '<i class="ri-delete-bin-line" style="color:#000;font-size:20px;"></i>';
      manageBtn.title = dmManageMode ? '完成管理' : '管理私信';
    }

    const list = (S().dms || []).filter(function (d) { return (d.type || 'stranger') === dmTab; });
    if (!list.length) {
      const label = dmTab === 'friend' ? '好友' : (dmTab === 'business' ? '商务合作' : '陌生人');
      box.innerHTML = '<div style="text-align:center;padding:60px 20px;color:#888;font-size:13px;line-height:1.9;">' +
        '还没有' + label + '会话<br>' +
        (dmTab === 'business' ? '点右上角公文包新建合作，或点 ↻ 生成' : '点右上角 ↻ 生成') + '</div>' + dmManageBarHtml();
      return;
    }
    box.innerHTML = '<div class="friend-list">' + list.map(function (d) {
      const last = (d.messages && d.messages.length) ? d.messages[d.messages.length - 1].content : '';
      const bizTag = d.type === 'business' ? '<span class="dm-business-tag">商务</span>' : '';
      const checked = !!dmSelected[d.id];
      const checkHtml = dmManageMode
        ? '<label class="dm-del-check" onclick="event.stopPropagation();"><input type="checkbox" ' + (checked ? 'checked' : '') + ' onchange="toggleDmSelected(\'' + d.id + '\',this.checked)"></label>'
        : '';
      const onClick = dmManageMode ? '' : ' onclick="openXhsDMDetail(\'' + d.id + '\')"';
      return '<div class="dm-list-item' + (dmManageMode ? ' manage' : '') + '"' + onClick + '>' +
        checkHtml +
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
        (dmManageMode ? '<button class="dm-del-one" onclick="event.stopPropagation();deleteSingleDm(\'' + d.id + '\')" title="删除">✕</button>' : '') +
      '</div>';
    }).join('') + '</div>' + dmManageBarHtml();
  }

  function dmManageBarHtml() {
    if (!dmManageMode) return '';
    const count = Object.keys(dmSelected).filter(function (k) { return dmSelected[k]; }).length;
    return '<div class="dm-manage-bar">' +
      '<button onclick="toggleSelectAllDm()">' + (count ? '取消全选' : '全选本类') + '</button>' +
      '<button class="danger" onclick="deleteSelectedDms()"' + (count ? '' : ' disabled') + '>删除选中' + (count ? ' (' + count + ')' : '') + '</button>' +
      '<button class="danger" onclick="deleteAllDms()">全部删除</button>' +
      '</div>';
  }

  /* ---------- 私信删除：单条 / 批量 / 全部 ---------- */
  function toggleDmManageMode() {
    dmManageMode = !dmManageMode;
    dmSelected = {};
    renderXhsDMList();
    toast(dmManageMode ? '已进入管理：勾选后可批量删除' : '已退出管理');
  }
  function toggleDmSelected(id, checked) {
    if (checked) dmSelected[id] = true; else delete dmSelected[id];
    // 只更新底部条，避免整列表重绘导致勾选框失焦
    const box = document.getElementById('dmRealListContent');
    if (!box) return;
    const oldBar = box.querySelector('.dm-manage-bar');
    if (oldBar) oldBar.outerHTML = dmManageBarHtml();
  }
  function toggleSelectAllDm() {
    const list = (S().dms || []).filter(function (d) { return (d.type || 'stranger') === dmTab; });
    const allChecked = list.length > 0 && list.every(function (d) { return dmSelected[d.id]; });
    dmSelected = {};
    if (!allChecked) list.forEach(function (d) { dmSelected[d.id] = true; });
    renderXhsDMList();
  }
  function deleteSingleDm(id) {
    const dm = (S().dms || []).find(function (d) { return d.id === id; });
    if (!dm) return;
    window.showConfirm('确定删除与「' + dm.name + '」的会话吗？', function (yes) {
      if (!yes) return;
      S().dms = (S().dms || []).filter(function (d) { return d.id !== id; });
      delete dmSelected[id];
      persist();
      renderXhsDMList();
      toast('会话已删除');
    });
  }
  function deleteSelectedDms() {
    const ids = Object.keys(dmSelected).filter(function (k) { return dmSelected[k]; });
    if (!ids.length) return;
    window.showConfirm('确定删除选中的 ' + ids.length + ' 个会话吗？', function (yes) {
      if (!yes) return;
      S().dms = (S().dms || []).filter(function (d) { return ids.indexOf(d.id) < 0; });
      dmSelected = {};
      persist();
      renderXhsDMList();
      toast('已删除 ' + ids.length + ' 个会话');
    });
  }
  function deleteAllDms() {
    const all = S().dms || [];
    if (!all.length) return;
    window.showConfirm('确定删除全部 ' + all.length + ' 个私信会话吗？此操作不可恢复。', function (yes) {
      if (!yes) return;
      S().dms = [];
      dmSelected = {};
      persist();
      renderXhsDMList();
      toast('已删除全部会话');
    });
  }

  function switchDMTypeTab(type) {
    dmTab = type;
    dmSelected = {};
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
      // 来源帖子是「发帖主（dm.name，也就是 AI 扮演的人）」自己发的；用户只是刷到帖子后来私信。
      // 提示词里必须写清归属，否则模型会把「你发的帖子」误解为用户发的，回复时反过来以为帖子是用户的。
      const sourceHint = src
        ? '\n【来源帖子】' + dm.name + '（也就是你）发过一条帖子：「' + postExcerpt(src, 90) + '」。用户是刷到' + dm.name + '的这条帖子后，点进' + dm.name + '的主页来私信你的。\n' +
          '【重要】这条帖子是「' + dm.name + '」自己发的，不是用户发的；回复时可以自然提起自己发的这条帖子（例如“谢谢你喜欢我发的那篇帖子”），但绝对不要误以为帖子是用户发的，也不要说“你发的帖子”。\n'
        : '';
      const prompt = '私信对话模拟。\n\n' + (ctx || '') + '\n\n【你扮演】' + dm.name + '（' + role + '，发帖主本人）' + extra + sourceHint + '\n' +
        '【最近对话】（“我”=用户，“' + dm.name + '”=你）\n' + history + '\n\n请以「' + dm.name + '」的身份回一条私信，15～50 字，口语化，符合身份。只输出回复正文。';
      const text = await window.XHS.ai(prompt, { temperature: 1 });
      dm.messages.push({ isMe: false, content: text.replace(/^["「]|["」]$/g, ''), time: Date.now() });
      dm.lastTime = Date.now();
      dm.unread = true;
      pushNotification(dm.name, dm.avatar, '给你发了一条私信', '', {
        type: 'dm', dmId: dm.id, charId: (findCharacterForNoti({ from: dm.name }) || {}).id || ''
      });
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
    syncWorldIntervalSelect();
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
      notifyFollowedAuthorUpdate(posts[0]); // 被关注的人发新帖 → 提醒
      await persist();
      renderTimeline(true);
    } catch (e) {
      console.warn('[xhs] 自动发帖失败', e);
    } finally {
      XHS._autoPosting = false;
    }
  }

  /* ---------------- 世界运转引擎 ----------------
     让世界像现实世界一样自己转，而不是每隔几分钟丢一条随机句子。

     参考的现实规律（也是这里的实现准则）：
     1) 热点不是凭空来的：从世界观里长出来，类型分布贴近真实信息流
        （突发 / 民生 / 消费维权 / 娱乐八卦 / 校园职场 / 科技新品 / 影视综艺 / 体育）
     2) 生命周期：爆料 → 发酵 → 峰值 → 回落 → 收尾。
        突发类起量快、掉得也快；民生类热度中等但拖得久；娱乐类容易爆、寿命短。
     3) 演变动力：当事人回应、官方通报、反转辟谣、梗化，是热度二次上涨的主要来源，
        其中「通报」会让舆论从情绪转向追问细节，「反转」会让前面站队的人集体改口。
     4) 讨论是概率事件：热度越高，越可能有角色/网友发帖；立场必须分化
        （围观 / 共情 / 质疑 / 理性 / 玩梗 / 当事人 / 本地人 / 行业内）。
     5) 热搜榜由存活的热点实时驱动，热度会涨会掉，过气就掉榜。
  */
  const WORLD_TICK_DEFAULT = 120;             // 默认每 2 分钟推进一步
  const WORLD_TICK_MIN = 30;                  // 最快 30 秒
  const WORLD_TICK_MAX = 1800;                // 最慢 30 分钟
  const WORLD_MAX_ACTIVE = 5;                 // 同时存活的热点上限
  const WORLD_STAGE_LABEL = { breaking: '突发', rising: '发酵', peak: '峰值', cooling: '回落', ended: '收尾' };
  const WORLD_INTERVAL_OPTIONS = [
    { value: 30, label: '30 秒' },
    { value: 60, label: '1 分钟' },
    { value: 120, label: '2 分钟' },
    { value: 300, label: '5 分钟' },
    { value: 600, label: '10 分钟' },
    { value: 900, label: '15 分钟' }
  ];

  let worldTimer = null;

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function chance(p) { return Math.random() < p; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function worldIntervalSec() {
    const n = Number(S().settings.worldIntervalSec);
    return clamp(Number.isFinite(n) ? Math.round(n) : WORLD_TICK_DEFAULT, WORLD_TICK_MIN, WORLD_TICK_MAX);
  }

  function worldIntervalLabel(sec) {
    const item = WORLD_INTERVAL_OPTIONS.find(function (o) { return o.value === sec; });
    if (item) return item.label;
    if (sec < 60) return sec + ' 秒';
    if (sec % 60 === 0) return Math.round(sec / 60) + ' 分钟';
    return Math.floor(sec / 60) + ' 分 ' + (sec % 60) + ' 秒';
  }

  function syncWorldIntervalSelect() {
    const sel = document.getElementById('xhsWorldInterval');
    if (sel) sel.value = String(worldIntervalSec());
  }

  function setWorldEventInterval(value) {
    const sec = clamp(parseInt(value, 10) || WORLD_TICK_DEFAULT, WORLD_TICK_MIN, WORLD_TICK_MAX);
    S().settings.worldIntervalSec = sec;
    S().settings.worldTickAt = Date.now();
    persist();
    setupWorldEvent();
    syncWorldIntervalSelect();
    toast('世界每 ' + worldIntervalLabel(sec) + ' 推进一次');
  }

  function ensureWorldState() {
    if (!Array.isArray(S().worldTopics)) S().worldTopics = [];
    if (!S().settings.worldTickAt) S().settings.worldTickAt = 0;
  }

  function activeTopics() {
    return (S().worldTopics || []).filter(function (t) { return t.stage !== 'ended' && t.heat > 6; });
  }

  function topicById(id) {
    return (S().worldTopics || []).find(function (t) { return t.id === id; }) || null;
  }

  // 世界观 / 角色 / 规则 —— 世界运转的统一上下文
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
    if (chars.length) parts.push('参与角色：' + chars.slice(0, 8).map(function (c) { return c.name; }).filter(Boolean).join('、'));
    const rules = S().rules || [];
    if (rules.length) {
      parts.push('世界规则：' + rules.slice(0, 5).map(function (r) { return r.name ? (r.name + (r.description ? '：' + r.description : '')) : (r.title || r.content || r); }).join('；'));
    }
    // 最近发生过什么，也是「世界现在什么样」的一部分
    const recent = (S().worldTopics || []).slice(0, 3).map(function (t) {
      return '近期热点：' + t.title + '（' + (WORLD_STAGE_LABEL[t.stage] || t.stage) + '）';
    });
    if (recent.length) parts.push(recent.join('\n'));
    return parts.join('\n');
  }

  // 世界观里能用的「世界名词」：给本地兜底文案生根，免得一千个世界都长一个样
  // 地名和人物分开取：地名不能塞角色名，否则会写出「小柯一条街」这种句子
  function worldNouns() {
    const places = [];
    const persons = [];
    const wvs = S().worldviews || [];
    Object.keys(S().settings.worldviewIds || {}).forEach(function (k) {
      const w = wvs.find(function (x) { return x.id === S().settings.worldviewIds[k]; });
      if (!w) return;
      // 只用世界观名当地名：从描述里切词容易切出「街道窄」「消息传播极快」这种半句话
      const name = String(w.name || '').trim();
      if (name.length >= 2 && name.length <= 8) places.push(name);
    });
    (S().characters || []).forEach(function (c) { if (c && c.name) persons.push(c.name); });
    return { places: places, persons: persons };
  }

  const PLACES = ['老城区', '城南', '地铁口', '商场负一层', '学校后门', '小区门口', '产业园', '菜市场', '江边', '医院门口', '夜市', '写字楼'];

  const TOPIC_SEEDS = {
    '社会': [
      ['{P}一段监控视频流出，事情和最初说的不太一样', '视频先在本地群里转，随后被截图搬到了公开平台。'],
      ['{P}发生一起纠纷，双方各执一词，围观者越聚越多', '现场只有半段手机拍摄的画面，谁先动手说不清。'],
      ['{P}深夜施工扰民被投诉，回复让居民更来气', '连续几晚的噪音之后，投诉得到了一句很官方的答复。'],
      ['{P}一名老人在雨中走失，寻人启事在本地群刷屏', '家属留了三个电话，转发的人比真正见过的多得多。']
    ],
    '民生': [
      ['{P}附近的水压突然变低，住户排队接水', '没有任何提前通知，晚上做饭时间最难熬。'],
      ['{P}菜价一周涨了两成，摊主也说不清原因', '有人开始囤，越囤越贵。'],
      ['{P}公交线路调整，上班族通勤时间多出半小时', '公告贴在站牌背面，很多人是迟到了才知道。'],
      ['{P}的物业费涨价通知贴出来，业主群炸了', '通知只有一页纸，没有任何明细。']
    ],
    '消费': [
      ['{P}一家店被指称重不准，店员当场翻脸', '视频里那台秤反复被拍，评论区开始自发验算。'],
      ['{P}一家网红小店排队两小时，出餐后网友说"不值"', '差评集中在一句话：拍照好看，吃着一般。'],
      ['{P}同一件商品线上便宜三成，线下店员给不出解释', '差价被截图对比后，门店电话被打爆。']
    ],
    '娱乐': [
      ['{N}被拍到深夜现身{P}，同行者身份成谜', '照片只有背影，但足够让话题冲上榜单。'],
      ['{N}突然清空社交主页，粉丝开始各种猜测', '没有一句解释，反而让讨论更热。'],
      ['{N}在直播里说漏嘴，随后匆忙下播', '截屏比直播回放传得还快。'],
      ['{N}与老搭档被传不和，双方团队都没回应', '同一个活动上两人全程没有同框。']
    ],
    '科技': [
      ['一款新设备被曝续航虚标，实测数据流出', '测试视频里，电量掉得比宣传快一倍。'],
      ['某应用更新后强制弹窗，用户集体吐槽', '关不掉的弹窗成了新的社交货币。'],
      ['{P}出现大规模断网，运营商称正在排查', '断网两小时，社交平台上全是截图。']
    ],
    '校园职场': [
      ['{P}一所学校的通知引发争议，家长要求给个说法', '通知里那句话被反复截图放大。'],
      ['{P}的规则临时改动，参与者要求给个说法', '改动发生在截止前一小时。'],
      ['{P}一段录音流出，涉及的内容相当敏感', '录音只有几十秒，但足够点燃讨论。']
    ],
    '影视综艺': [
      ['一部新剧开播即被吐槽，评分两极分化', '有人说是年度最佳，有人说看了十分钟就关。'],
      ['综艺片段被剪出事，节目组连夜回应', '被剪掉的那段反而成了最大的话题。'],
      ['某剧结局引发集体不满，弹幕刷屏', '评论区第一条是：把时间还给我。']
    ],
    '体育': [
      ['一场比赛出现争议判罚，双方球迷吵翻', '慢放看了十几遍，依然各说各话。'],
      ['选手赛后被拍到情绪失控，引发讨论', '有人心疼，有人说职业素养不够。']
    ]
  };

  const CATEGORY_LIST = Object.keys(TOPIC_SEEDS);

  function localTopicSeed() {
    // 连续几条都是同一类会显得很假，先避开最近出现过的分类
    const recentCats = (S().worldTopics || []).slice(0, 2).map(function (t) { return t.category; });
    let pool = CATEGORY_LIST.filter(function (c) { return recentCats.indexOf(c) < 0; });
    if (!pool.length) pool = CATEGORY_LIST;
    const cat = pick(pool);
    const seed = pick(TOPIC_SEEDS[cat]);
    const nouns = worldNouns();
    let title = seed[0];
    if (title.indexOf('{N}') >= 0) {
      title = title.replace('{N}', nouns.persons.length ? pick(nouns.persons) : pick(['一位博主', '某位新人', '一个老面孔']));
    }
    // 地名优先从世界观里取，这个世界才会是「这个」世界
    while (title.indexOf('{P}') >= 0) {
      const useNoun = nouns.places.length && chance(0.5);
      title = title.replace('{P}', useNoun ? pick(nouns.places) : pick(PLACES));
    }
    title = title.replace(/\s+/g, '');
    const scopeBase = { '娱乐': 62, '社会': 70, '民生': 52, '消费': 45, '科技': 55, '校园职场': 48, '影视综艺': 58, '体育': 50 }[cat] || 55;
    return {
      title: title.slice(0, 40),
      summary: seed[1],
      category: cat,
      scope: clamp(scopeBase + Math.round(Math.random() * 16 - 8), 28, 92)
    };
  }

  async function aiTopicSeed() {
    const ctx = buildWorldEventContext();
    const prompt =
      '你是这个虚构世界的信息流引擎。请基于下面的世界设定，想 1 件「此刻正在这个世界的社交平台上发酵」的事。\n\n' +
      ctx + '\n\n' +
      '【要求】\n' +
      '1. 必须符合世界观（时代、地点、规则、人物关系），不能出现世界观之外的东西。\n' +
      '2. 要具体、有画面，像真实新闻标题，12~24 字，不要抽象概念。\n' +
      '3. 类型参考现实社交平台：突发社会、民生小事、消费维权、娱乐八卦、校园职场、科技新品、影视综艺、体育赛事。\n' +
      '4. scope 是影响面：全城关注 78~92，圈层关注 50~75，小范围 30~48。\n' +
      '5. 涉及角色时用「参与角色」里的名字。\n\n' +
      '【输出】只输出 JSON：{"title":"...","summary":"一句话背景，20~40字","category":"社会|民生|消费|娱乐|科技|校园职场|影视综艺|体育","scope":60}';
    const r = await window.XHS.ai(prompt, { json: true, temperature: 1 });
    const obj = Array.isArray(r) ? r[0] : r;
    if (!obj || !obj.title) throw new Error('空话题');
    return {
      title: String(obj.title).trim().slice(0, 40),
      summary: String(obj.summary || '').trim().slice(0, 80),
      category: String(obj.category || '社会').trim(),
      scope: clamp(Number(obj.scope) || 55, 25, 95)
    };
  }

  function spawnTopic(seed) {
    ensureWorldState();
    const now = Date.now();
    // 同一条事不会同时出现两次：标题撞了就换一个
    const dup = function (s) {
      return (S().worldTopics || []).some(function (t) { return t.title === s.title; });
    };
    for (let i = 0; i < 4 && dup(seed); i++) seed = localTopicSeed();
    if (dup(seed)) return null;
    const t = {
      id: 'wt_' + window.generateUniqueId(),
      title: seed.title,
      summary: seed.summary,
      category: seed.category,
      scope: seed.scope,
      heat: 12 + Math.round(Math.random() * 10),
      stage: 'breaking',
      bornAt: now,
      updatedAt: now,
      peakTicks: 0,
      life: 16,   // 下面按类型/影响面重算：民生拖得久，娱乐凉得快
      waves: [{ ts: now, kind: 'rumor', text: seed.summary || ('有人在群里发了关于「' + seed.title + '」的第一条消息，还没人当回事。') }],
      keywords: [],
      postIds: []
    };
    S().worldTopics.unshift(t);
    t.life = lifeTicks(t, t);
    S().worldTopics = S().worldTopics.filter(function (x, i) { return i < 30; });
    return t;
  }

  /* ---- 演化：热度与阶段 ---- */

  function lifeTicks(t, h) {
    const scope = h.scope || 55;
    if (h.category === '民生') return 26 + Math.round(scope / 4);   // 民生拖得久
    if (h.category === '娱乐' || h.category === '影视综艺') return 12 + Math.round(scope / 6); // 娱乐爆得快凉得也快
    if (h.category === '社会') return 16 + Math.round(scope / 5);
    return 14 + Math.round(scope / 5);
  }

  function advanceHeat(h) {
    h.age = (h.age || 0) + 1;
    const life = h.life || 16;
    // 天花板由影响面决定：一件小事再吵也吵不成全城新闻
    const cap = clamp((h.scope || 55) + 10, 30, 99);
    if (h.stage === 'breaking') {
      h.heat += 9 + Math.random() * 11;
      if (h.heat >= 52 || h.age >= 2) h.stage = 'rising';
    } else if (h.stage === 'rising') {
      h.heat += 3 + Math.random() * 7;
      if (h.heat >= cap - 5) { h.stage = 'peak'; h.peakTicks = 0; }
      if (h.age > life * 0.55) h.stage = 'cooling';
    } else if (h.stage === 'peak') {
      h.peakTicks = (h.peakTicks || 0) + 1;
      h.heat += Math.random() * 4 - 2;
      if (h.peakTicks >= 3) h.stage = 'cooling';
    } else if (h.stage === 'cooling') {
      h.heat -= 4 + Math.random() * 6;
      if (h.heat <= 10) { h.heat = Math.max(3, h.heat); h.stage = 'ended'; if (!h.endedAt) h.endedAt = Date.now(); }
    }
    h.heat = clamp(h.heat, 3, cap);
    return h.stage;
  }

  const WAVE_KINDS = ['scene', 'response', 'official', 'reversal', 'meme', 'aftermath'];
  const WAVE_LOCAL = {
    scene: ['有目击者补充了现场细节，和最早的描述对不太上。', '第二段视频流出来了，拍摄角度不一样，评论区开始逐帧分析。', '附近的人说当时围了很多人，但没人拍到关键的那几秒。'],
    response: ['涉事方终于出声，只说了一句「正在核实」，评论区并不买账。', '当事人发了一条很短的朋友圈，随后删除，但已经被截图了。', '有关方回应称「情况不属实」，但没有拿出任何证据。'],
    official: ['官方通报出来了，时间线很清楚，但最关键的那一点没有解释。', '一份加盖公章的说明被贴出来，措辞很谨慎，网友只关心赔偿和追责。', '通报说已介入调查，评论区第一条问的是：多久能有结果。'],
    reversal: ['事情反转了——最早那条爆料被指是拼接的，风向一下子变了。', '有人翻出更早的记录，证明之前的说法站不住脚，之前骂得最凶的开始删评论。', '出现关键证据，先前被指的一方其实一直在处理，只是没公开。'],
    meme: ['这件事已经被做成梗图，在群里传得比事件本身快。', '表情包一夜之间铺满评论区，很多人已经忘了最初在讨论什么。', '冒出一堆模仿账号，热度被二次拉高。'],
    aftermath: ['热度开始往下走，只剩少数人还在追问后续。', '没有新的进展，讨论慢慢从愤怒变成了疲惫。', '榜单上已经掉到十几名，但真正受影响的人还在等结果。']
  };

  async function aiWave(h) {
    const ctx = buildWorldEventContext();
    const history = (h.waves || []).slice(-4).map(function (w, i) {
      return (i + 1) + '. [' + w.kind + '] ' + w.text;
    }).join('\n');
    const prompt =
      '你在推演这个虚构世界的舆论演化。\n\n' + ctx + '\n\n' +
      '【当前热点】' + h.title + '（' + h.category + '，热度 ' + Math.round(h.heat) + '/100，阶段 ' + (WORLD_STAGE_LABEL[h.stage] || h.stage) + '）\n' +
      '【背景】' + (h.summary || '') + '\n' +
      '【已有的进展】\n' + (history || '（还没有更多进展）') + '\n\n' +
      '【任务】写「下一步」的新进展，20~50 字。要求：\n' +
      '1. 必须严格按现实舆论的节奏推进，不能重复上面已经发生的情节。\n' +
      '2. kind 从这些里选最合适的：scene(现场补充) response(涉事方回应) official(官方通报) reversal(反转/辟谣) meme(梗化) aftermath(余波)。\n' +
      '3. 通报、反转、梗化、余波各只会出现一次，已经出现过的不要再选。\n' +
      '4. 语气像新闻快讯或目击转述，具体、有细节，不要总结、不要评论。\n' +
      '5. 不要出现「剧情」「设定」「舆论」这种元词。\n\n' +
      '【输出】只输出 JSON：{"kind":"...","text":"..."}';
    const r = await window.XHS.ai(prompt, { json: true, temperature: 0.95 });
    const obj = Array.isArray(r) ? r[0] : r;
    if (!obj || !obj.text) throw new Error('空进展');
    let kind = WAVE_KINDS.indexOf(obj.kind) >= 0 ? obj.kind : 'scene';
    if (!waveAllowed(h, kind)) kind = localWave(h).kind;
    return { kind: kind, text: String(obj.text).trim().slice(0, 120) };
  }

  // 现实里通报/反转/梗化各自只会出现一次，现场和回应可以有多轮
  const WAVE_ONCE = { official: true, reversal: true, meme: true, aftermath: true };

  function waveAllowed(h, kind) {
    const used = (h.waves || []).filter(function (w) { return w.kind === kind; }).length;
    if (WAVE_ONCE[kind]) return used === 0;
    return used < 2;
  }

  function localWave(h) {
    let prefs;
    if (h.stage === 'breaking') prefs = ['scene', 'response', 'scene'];
    else if (h.stage === 'rising') prefs = ['scene', 'response', 'response'];
    else if (h.stage === 'peak') prefs = ['official', 'reversal', 'meme', 'response'];
    else prefs = ['aftermath', 'meme', 'official'];
    const ok = prefs.filter(function (k) { return waveAllowed(h, k); });
    const kind = ok.length ? pick(ok) : 'scene';
    const pool = (WAVE_LOCAL[kind] || []).filter(function (t) {
      return !(h.waves || []).some(function (w) { return w.text === t; });
    });
    return { kind: kind, text: pick(pool.length ? pool : WAVE_LOCAL[kind]) };
  }

  // 让热搜（词条）跟着事件走：主词条 + 有进展时冒出的衍生词条
  function topicKeywords(h) {
    const base = h.title;
    const keyWave = (h.waves || []).slice().reverse().find(function (w) {
      return w.kind === 'official' || w.kind === 'reversal' || w.kind === 'meme';
    });
    if (!keyWave || h.heat < 45 || !chance(0.55)) return [base];
    const suffix = { official: ' 官方回应', reversal: ' 反转', meme: ' 梗' }[keyWave.kind];
    return [base, base + suffix];
  }

  /* ---- 讨论：围绕热点生成的帖子 ---- */

  const STANCE_LOCAL = {
    bystander: ['刚刷到{T}，评论区已经吵起来了，我先搬个凳子。', '一晚上都在刷{T}，比追剧还上头。', '早上起来发现{T}已经刷屏了，我错过了什么？'],
    empathy: ['看到{T}真的有点难受，换成谁都受不了吧。', '{T}里最让人无语的是，明明可以好好解决。', '不敢想当事人现在什么心情，{T}这种事落到谁身上都难。'],
    doubt: ['{T}这个说法我是不太信的，细节对不上，等一个解释。', '又来？{T}这种事每次都是先骂再说，最后打脸的有几个。', '只有一张截图就敢下结论，{T}的评论区真是越来越离谱。'],
    rational: ['关于{T}，别急着站队，现在流出来的东西都只有一面。', '{T}真正该问的是流程为什么能出这种问题，而不是骂某个人。', '看了半天{T}，事实部分其实只有几句话，剩下全是情绪。'],
    meme: ['{T}已经被做成表情包了，传得比事情本身快多了。', '笑死，{T}的梗图比事件本身有信息量。', '现在群里发{T}的表情包已经不用解释了。'],
    insider: ['作为{T}的当事人之一，我只想说一句：不是你们想的那样。', '就住在那附近，{T}之后整条街都在议论。', '做这行的说一句，{T}背后的问题比表面复杂得多。']
  };
  const STANCE_NAME = { bystander: '围观', empathy: '共情', doubt: '质疑', rational: '理性', meme: '玩梗', insider: '当事人' };

  function stancePool(h) {
    const pool = ['bystander', 'bystander', 'empathy', 'doubt', 'rational', 'meme'];
    if (h.stage === 'breaking') pool.push('doubt', 'bystander');
    if (h.stage === 'peak') pool.push('empathy', 'doubt', 'meme');
    if (h.stage === 'cooling') pool.push('rational', 'meme');
    if (chance(0.35)) pool.push('insider');
    return pool;
  }

  // 帖子里提到事件时用「核心那半句」：整句标题塞进句子中间会读着别扭
  function shortTopic(title) {
    const t = String(title || '').replace(/[「」"“”]/g, '').split(/[，,。；;（(]/)[0].trim();
    return t.length > 16 ? t.slice(0, 16) : t;
  }

  async function aiPostsForTopic(h, n) {
    const ctx = buildWorldEventContext();
    const chars = activeCharacters();
    const wave = (h.waves[h.waves.length - 1] || {}).text || '';
    const prompt =
      '社交平台内容模拟。\n\n' + ctx + '\n\n' +
      '【当前热点】' + h.title + '（' + h.category + '）\n背景：' + (h.summary || '') + '\n最新进展：' + wave + '\n\n' +
      '【任务】生成 ' + n + ' 条围绕这个热点的帖子。要求：\n' +
      '1. 立场必须分散，从这些里选：围观、共情、质疑、理性分析、玩梗、当事人视角、本地人、行业内。\n' +
      '2. 每条 25~90 字，口语化，像真人随手发的，要有具体细节。\n' +
      '3. 作者优先用「参与角色」里的名字，不够就用普通网友昵称。\n' +
      '4. 不要每条都在复述事件，要有人只是在吐槽、有人只关心某个细节。\n\n' +
      '【输出】只输出 JSON 数组：[{"author":"昵称","content":"正文","stance":"围观|共情|质疑|理性|玩梗|当事人|本地人|行业内"}]';
    const arr = await window.XHS.ai(prompt, { json: true, temperature: 1 });
    if (!Array.isArray(arr)) throw new Error('格式不对');
    return arr.slice(0, n).map(function (it) {
      const name = String(it.author || pick(['网友', '路过的人', '一个旁观者'])).trim();
      const ch = (S().characters || []).find(function (c) { return c.name === name; });
      return {
        authorId: ch ? ch.id : '',
        authorName: name,
        authorAvatar: ch ? (ch.avatar || '') : '',
        content: String(it.content || '').trim(),
        stance: it.stance || ''
      };
    }).filter(function (p) { return p.content; });
  }

  function localPostsForTopic(h, n) {
    const chars = activeCharacters();
    const out = [];
    const pool = stancePool(h);
    for (let i = 0; i < n; i++) {
      const stance = pick(pool);
      const tpl = pick(STANCE_LOCAL[stance]);
      const useChar = chars.length && chance(0.55);
      const ch = useChar ? pick(chars) : null;
      const name = ch ? ch.name : pick(['橘子汽水', '今晚不下雨', '小陈同学', '阿May', '巷口那家', '三点半', '路过的风', '不吃香菜']);
      out.push({
        authorId: ch ? ch.id : '',
        authorName: name,
        authorAvatar: ch ? (ch.avatar || '') : '',
        content: tpl.replace(/\{T\}/g, shortTopic(h.title)),
        stance: STANCE_NAME[stance] || ''
      });
    }
    return out;
  }

  function attachPosts(h, list) {
    const now = Date.now();
    list.forEach(function (p, i) {
      const cat = (h.category === '娱乐' || h.category === '影视综艺')
        ? (chance(0.6) ? 'gossip' : 'recommended')
        : 'recommended';
      const post = {
        id: 'p_' + window.generateUniqueId(),
        authorId: p.authorId || '',
        authorName: p.authorName,
        authorAvatar: p.authorAvatar || '',
        content: p.content,
        tag: shortTopic(h.title) || h.title,
        topicId: h.id,
        category: cat,
        stance: p.stance || '',
        timestamp: now - i * 1000 * 30,
        likes: Math.round((h.heat / 100) * (200 + Math.random() * 800)) + 5,
        views: Math.round((h.heat / 100) * (4000 + Math.random() * 12000)) + 200,
        liked: false,
        comments: []
      };
      S().posts.unshift(post);
      h.postIds.push(post.id);
      // 同一话题的帖子也被塞进热搜详情页
    });
    // 帖子过多时砍掉最旧的，避免 localStorage 撑爆
    if (S().posts.length > 320) S().posts.length = 320;
  }

  // 事件卡：新话题诞生、或出现反转这种关键节点才发，避免整屏都是「世界事件」
  function publishTopicCard(h, wave, isNew) {
    if (!h) return;
    if (!isNew && (!wave || wave.kind !== 'reversal')) return;
    const text = isNew
      ? ('【' + h.category + '】' + h.title + (h.summary ? '\n' + h.summary : ''))
      : ('【' + (WORLD_STAGE_LABEL[h.stage] || '进展') + '】' + shortTopic(h.title) + '：' + wave.text);
    S().posts.unshift({
      id: 'we_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      authorName: '世界事件',
      authorAvatar: '',
      isWorldEvent: true,
      topicId: h.id,
      content: text,
      tag: shortTopic(h.title) || h.title,
      category: 'recommended',
      timestamp: Date.now(),
      likes: 0, comments: [], shares: 0
    });
    if (S().posts.length > 320) S().posts.length = 320;
  }

  /* ---- 热搜榜：由存活热点驱动 ---- */

  function stageBadge(h) {
    if (h.stage === 'breaking') return '新';
    if (h.heat >= 92) return '爆';
    if (h.heat >= 82) return '沸';
    if (h.heat >= 66) return '热';
    if (h.stage === 'cooling') return '落';
    return '荐';
  }

  function syncTrends() {
    const list = activeTopics().slice().sort(function (a, b) { return b.heat - a.heat; });
    const out = [];
    list.forEach(function (h) {
      const badge = stageBadge(h);
      topicKeywords(h).forEach(function (kw, i) {
        const heatVal = i === 0 ? h.heat : h.heat * (0.35 + Math.random() * 0.25);
        out.push({
          id: 't_' + window.generateUniqueId(),
          category: h.category,
          keyword: kw,
          heat: (heatVal * 1.6).toFixed(1) + ' 万',
          heatValue: heatVal,
          topicId: h.id,
          badge: i === 0 ? badge : '荐'
        });
      });
    });
    S().trends = out.sort(function (a, b) { return b.heatValue - a.heatValue; }).slice(0, 12);
  }

  /* ---- 主循环 ---- */

  function setupWorldEvent() {
    if (worldTimer) { clearTimeout(worldTimer); worldTimer = null; }
    if (!S().settings.worldEvent) return;
    worldTimer = setTimeout(function loop() {
      worldTimer = setTimeout(loop, worldIntervalSec() * 1000);
      worldTick(false);
    }, worldIntervalSec() * 1000);
  }

  async function worldTick(manual) {
    if (!manual && !S().settings.worldEvent) return;
    if (!manual && document.visibilityState && document.visibilityState !== 'visible') return;
    if (XHS._worldEventing) {
      if (manual) toast('世界正在推进中，请稍候…');
      return;
    }
    // 手动推进要给即时反馈：按钮进入「推进中」态，避免 AI / 持久化等待期间像没反应
    const tickBtn = document.getElementById('xhsWorldTickBtn');
    const setTickBtn = function (busy) {
      if (!tickBtn) return;
      tickBtn.disabled = !!busy;
      tickBtn.textContent = busy ? '推进中…' : '推进一次';
      tickBtn.style.opacity = busy ? '0.6' : '1';
    };
    if (manual) { setTickBtn(true); toast('世界正在推进…'); }
    XHS._worldEventing = true;
    let hadWorld = false;

    try {
      ensureWorldState();
      hadWorld = !!worldviewFor('recommended') || !!worldviewFor('gossip') || !!worldviewFor('following');
      S().settings.worldTickAt = Date.now();
      let aiCalls = 0;
      const active = activeTopics();

      // 1) 现有热点演化：先把热度推进一格，再决定要不要长出新进展
      active.forEach(function (h) { advanceHeat(h); });
      const evolving = active.filter(function (h) { return h.stage !== 'ended'; })
        .sort(function (a, b) { return b.heat - a.heat; })[0];

      if (evolving) {
        const growProb = { breaking: 0.55, rising: 0.8, peak: 0.75, cooling: 0.3 }[evolving.stage] || 0.3;
        if (chance(growProb)) {
          let wave = null;
          if (window.XHS.apiReady && aiCalls < 1 && chance(0.62)) {
            try { wave = await aiWave(evolving); aiCalls++; } catch (e) { wave = null; }
          }
          if (!wave) wave = localWave(evolving);
          wave.ts = Date.now();
          evolving.waves.push(wave);
          if (evolving.waves.length > 12) evolving.waves.shift();
          evolving.updatedAt = wave.ts;
          // 现实里反转和通报会把热度顶回去（但顶不过这件事件的影响力上限）
          const cap = clamp((evolving.scope || 55) + 10, 30, 99);
          if (wave.kind === 'reversal') { evolving.heat = clamp(evolving.heat + 18, 20, cap); evolving.stage = 'rising'; evolving.peakTicks = 0; }
          if (wave.kind === 'official') { evolving.heat = clamp(evolving.heat + 7, 20, cap); }
          if (wave.kind === 'meme') { evolving.heat = clamp(evolving.heat + 4, 10, cap); }
          publishTopicCard(evolving, wave, false);
        }
      }

      // 2) 孵化新热点：世界空闲时更容易冒出新事
      const alive = activeTopics().length;
      const spawnProb = alive === 0 ? 1 : (alive < 3 ? 0.55 : (alive < WORLD_MAX_ACTIVE ? 0.28 : 0.08));
      if (alive < WORLD_MAX_ACTIVE && chance(spawnProb)) {
        let seed = null;
        if (window.XHS.apiReady && aiCalls < 2 && chance(0.7)) {
          try { seed = await aiTopicSeed(); aiCalls++; } catch (e) { seed = null; }
        }
        if (!seed) seed = localTopicSeed();
        const h = spawnTopic(seed);
        publishTopicCard(h, null, true);
      }
      // 3) 围绕热点讨论：热度越高越可能有人发帖，立场分散
      const hot = activeTopics().sort(function (a, b) { return b.heat - a.heat; }).slice(0, 3);
      if (hot.length) {
        const weights = hot.map(function (h) { return h.heat; });
        const total = weights.reduce(function (a, b) { return a + b; }, 0);
        let r = Math.random() * total, idx = 0;
        for (let i = 0; i < hot.length; i++) { r -= weights[i]; if (r <= 0) { idx = i; break; } }
        const target = hot[idx];
        const discussProb = { breaking: 0.5, rising: 0.85, peak: 1, cooling: 0.4 }[target.stage] || 0.4;
        if (chance(discussProb)) {
          const n = target.stage === 'peak' ? 2 + (chance(0.5) ? 1 : 0) : (1 + (chance(0.45) ? 1 : 0));
          let list = null;
          if (window.XHS.apiReady && aiCalls < 2 && chance(0.75)) {
            try { list = await aiPostsForTopic(target, n); aiCalls++; } catch (e) { list = null; }
          }
          if (!list || !list.length) list = localPostsForTopic(target, n);
          attachPosts(target, list);
        }
      }

      // 4) 收尾清理 + 榜单同步
      S().worldTopics = (S().worldTopics || []).filter(function (t, i) { return i < 30; });
      syncTrends();
      await persist();
      renderTimeline(true);
      renderTrends();
      if (manual) {
        const t = activeTopics()[0];
        toast(hadWorld ? (t ? '世界推进了一格：' + t.title : '世界推进了一格') : '还没有设置世界观，先用默认现代都市推演');
      }
    } catch (e) {
      console.warn('[xhs] 世界运转失败', e);
      if (manual) toast('世界推进失败，请稍后再试');
    } finally {
      XHS._worldEventing = false;
      if (manual) setTickBtn(false);
    }
  }

  // 离线补齐：关掉页面这段时间世界也在变（只算热度衰减，不花钱调 AI）
  function catchUpWorld() {
    ensureWorldState();
    const last = S().settings.worldTickAt || 0;
    if (!last || !S().settings.worldEvent) { S().settings.worldTickAt = Date.now(); return 0; }
    const ticks = Math.min(12, Math.floor((Date.now() - last) / (worldIntervalSec() * 1000)));
    if (ticks <= 0) return 0;
    const active = activeTopics();
    for (let i = 0; i < ticks; i++) {
      active.forEach(function (h) { advanceHeat(h); });
    }
    // 世界不会停在原地：回来时如果热搜全空了，就让一件新事开始
    if (!activeTopics().length) {
      const h = spawnTopic(localTopicSeed());
      if (h) publishTopicCard(h, null, true);
    }
    S().settings.worldTickAt = Date.now();
    syncTrends();
    return ticks;
  }

  async function toggleWorldEventEngine() {
    const t = document.getElementById('xhsWorldEventToggle');
    S().settings.worldEvent = !!(t && t.checked);
    ensureWorldState();
    if (S().settings.worldEvent && !worldviewFor('recommended') && !worldviewFor('gossip') && !worldviewFor('following')) {
      toast('还没有选择世界观，世界会按默认现代都市运转');
    }
    S().settings.worldTickAt = Date.now();
    await persist();
    setupWorldEvent();
    toast(S().settings.worldEvent ? ('世界开始运转：每 ' + worldIntervalLabel(worldIntervalSec()) + ' 自动推进一次') : '已停止世界运转');
    if (S().settings.worldEvent && !activeTopics().length) {
      setTimeout(function () { worldTick(true); }, 500);
    }
  }

  function worldTickNow() { worldTick(true); }
  function resetWorld() {
    S().worldTopics = [];
    S().trends = [];
    persist();
    renderTrends();
    renderTimeline(true);
    toast('已清空世界热点');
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

    // 世界在页面关着的时候也在走：先按离线时长补齐衰减，再同步榜单
    ensureWorldState();
    if (S().settings.worldEvent) {
      const ticks = catchUpWorld();
      if (ticks > 0) syncTrends();
      // 刚打开还没有任何在跑的热点：立刻推一步，别让用户等两分钟看空榜
      if (!activeTopics().length) setTimeout(function () { worldTick(true); }, 900);
    } else if (activeTopics().length) {
      syncTrends();
    }

    renderTimeline(true);
    renderTrends();
    bindProfileTabs();
    renderXhsNavAvatar();
    setupAutoPost();
    setupWorldEvent();
    updateXhsUnreadBadge();

    // 自动让首页有点内容（仅在 AI 已配置时静默生成，避免一进来就弹错误框）
    if (!S().posts.length && window.XHS.apiReady) {
      setTimeout(function () { refreshXhsTimeline(); }, 600);
    }
  }

  /* ============================ 导出到 window ============================ */
  Object.assign(window, {
    xhsTitleHome: xhsTitleHome,
    switchXhsTab: switchXhsTab,
    switchXhsSubTab: switchXhsSubTab,
    switchXhsTrendTab: switchXhsTrendTab,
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
    repostPost: repostPost,
    openPostStats: openPostStats,
    openActionSheet: openActionSheet,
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
    openXhsNotification: openXhsNotification,
    markAllXhsNotificationsRead: markAllXhsNotificationsRead,
    pushNotification: pushNotification,
    updateXhsUnreadBadge: updateXhsUnreadBadge,
    backToNotifications: backToNotifications,
    toggleFollowAuthor: toggleFollowAuthor,
    isFollowingAuthor: isFollowingAuthor,
    notifyFollowedAuthorUpdate: notifyFollowedAuthorUpdate,
    postsForFollowingTab: postsForFollowingTab,
    renderXhsDMList: renderXhsDMList,
    generateXhsDMs: generateXhsDMs,
    refreshXhsDMs: refreshXhsDMs,
    switchDMTypeTab: switchDMTypeTab,
    toggleDmManageMode: toggleDmManageMode,
    toggleDmSelected: toggleDmSelected,
    toggleSelectAllDm: toggleSelectAllDm,
    deleteSingleDm: deleteSingleDm,
    deleteSelectedDms: deleteSelectedDms,
    deleteAllDms: deleteAllDms,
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
    setWorldEventInterval: setWorldEventInterval,
    worldTickNow: worldTickNow,
    resetWorld: resetWorld,
    generateTopicDiscussion: generateTopicDiscussion,
    renderWorldTopicDetail: renderWorldTopicDetail,
    openWorldTopicArchive: openWorldTopicArchive,
    closeWorldTopicArchive: closeWorldTopicArchive,
    openWorldTopicFromArchive: openWorldTopicFromArchive,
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
