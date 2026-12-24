/* fanqie-native.js — 番茄小说原生板块（330 小手机主应用内，非 iframe）
 * 移植自 jrsy-web「同人论坛」板块的功能结构：分类信息流、帖子详情与评论、
 * 书架/批量管理、书籍目录与章节阅读、发布作品、排行榜、个人主页、CP 管理、
 * 自定义标签与弹窗。数据独立存于 localStorage，不依赖主应用全局变量。
 */
(function () {
  'use strict';
  if (window.__fqNativeLoaded) return;
  window.__fqNativeLoaded = true;

  var KEY = 'ovo330_fanqie_v1';
  var CATS = ['推荐', '磕CP', '都市', '校园', '甜宠', '末世', 'ABO', '年代', '无限流', '悬疑'];
  var ROOT = 'fanqie-screen';
  var state = null;
  var ui = { cat: '推荐', page: 'home', history: [], rank: 'heat', manage: false, selected: {}, detailBook: null, detailPost: null, readChapter: null, publishCat: '都市', publishTags: [] };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function $(id) { return document.getElementById(id); }
  function q(sel) { return document.querySelector('#' + ROOT + ' ' + sel); }
  function qa(sel) { return Array.prototype.slice.call(document.querySelectorAll('#' + ROOT + ' ' + sel)); }
  function nowText() { return '刚刚'; }
  function uid() { return 'fq' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  /* ---------- 内置示例数据（番茄小说风格） ---------- */
  function seed() {
    return {
      profile: { name: '番茄书虫', id: '12345678', heat: '1.2M', fans: '35.6k', following: '128', avatar: '' },
      cats: CATS.slice(),
      tropes: ['甜宠', '破镜重圆', '先婚后爱', '青梅竹马', '双向奔赴', '追妻火葬场'],
      cps: [
        { id: 'cp1', left: '顾魏', leftBio: '外科医生，克制温柔', right: '林之校', rightBio: '热血明媚的少女' }
      ],
      posts: [
        {
          id: 'p1', category: '都市', title: '【原创】星河之约 第一章',
          author: '梦幻写手', avatar: '梦', time: '2小时前',
          text: '夜幕降临，繁星点点。他站在天台上，等待着那个约定的身影。城市的霓虹在脚下流淌，而他的心却只为一人跳动……',
          full: '夜幕降临，繁星点点。他站在天台上，等待着那个约定的身影。\n\n城市的霓虹在脚下流淌，晚风把远处的车流声吹得很轻。他低头看了一眼手机，屏幕亮起又暗下，那条消息依旧停在三小时前。\n\n「我到了。」\n\n身后传来熟悉的声音，他回过头，恰好对上那双带笑的眼睛。所有的等待，忽然都有了答案。',
          authorWords: '谢谢追更，第二章今天晚上发～',
          tags: ['#原创', '#都市', '#甜文'], likes: 328, comments: 56, stars: 128,
          liked: false, starred: false, chapters: [
            { title: '第一章：初遇', content: '夜幕降临，繁星点点。他站在天台上，等待着那个约定的身影。\n\n城市的霓虹在脚下流淌，晚风把远处的车流声吹得很轻。他低头看了一眼手机，屏幕亮起又暗下，那条消息依旧停在三小时前。\n\n「我到了。」\n\n身后传来熟悉的声音，他回过头，恰好对上那双带笑的眼睛。所有的等待，忽然都有了答案。' },
            { title: '第二章：晚风', content: '他们并肩靠在栏杆上，谁都没有先开口。\n\n楼下便利店的灯亮着，暖黄的光落在她肩头。他忽然觉得，这座城市从来没有这么安静过。\n\n「下次别让我等太久。」他说。\n\n她笑起来：「那下次，换我先看向你。」' }
          ],
          commentList: [
            { user: '橘子汽水', text: '这个开头好有画面感，蹲更新！', time: '1小时前' },
            { user: '晚风集', text: '「换我先看向你」这句太戳了🥺', time: '35分钟前' }
          ]
        },
        {
          id: 'p2', category: '校园', title: '【ABO】注定的命运',
          author: '二次元爱好者', avatar: '二', time: '5小时前',
          text: 'Alpha的信息素在空气中弥漫，少年不由自主地顿住脚步。这是命运的安排，还是一场蓄谋已久的相遇……',
          full: 'Alpha的信息素在空气中弥漫，少年不由自主地顿住脚步。\n\n走廊尽头的窗把午后的光切成一格一格，他抬眼，正好撞进对方沉静的目光里。\n\n这是命运的安排，还是一场蓄谋已久的相遇？\n\n后来他才知道，那天的风，从一开始就是朝自己吹来的。',
          authorWords: '校园ABO，HE保证～',
          tags: ['#ABO', '#校园', '#HE'], likes: 562, comments: 89, stars: 245,
          liked: true, starred: false, chapters: [
            { title: '第一章：信息素', content: 'Alpha的信息素在空气中弥漫，少年不由自主地顿住脚步。\n\n走廊尽头的窗把午后的光切成一格一格，他抬眼，正好撞进对方沉静的目光里。\n\n这是命运的安排，还是一场蓄谋已久的相遇？' }
          ],
          commentList: [
            { user: '小满', text: '设定好带感，催更！', time: '3小时前' }
          ]
        },
        {
          id: 'p3', category: '甜宠', title: '【年代】七十年代的那些事',
          author: '时光写手', avatar: '时', time: '昨天',
          text: '供销社门口排着长队，她攥着两张糖票，远远看见他推着自行车过来，车筐里放着一小袋白面馒头……',
          full: '供销社门口排着长队，她攥着两张糖票，远远看见他推着自行车过来，车筐里放着一小袋白面馒头。\n\n「给孩子的。」他声音很低，耳根却红了。\n\n她把糖票塞进他口袋，笑着说：「那我请他吃块糖。」',
          authorWords: '慢热年代文，日常向',
          tags: ['#年代', '#知青', '#甜宠'], likes: 891, comments: 132, stars: 402,
          liked: false, starred: true, chapters: [
            { title: '第一章：糖票', content: '供销社门口排着长队，她攥着两张糖票，远远看见他推着自行车过来，车筐里放着一小袋白面馒头。\n\n「给孩子的。」他声音很低，耳根却红了。' }
          ],
          commentList: [
            { user: '麦香', text: '年代感拉满了，好暖', time: '20小时前' }
          ]
        },
        {
          id: 'p4', category: '悬疑', title: '【无限流】第七个便利店',
          author: '夜航船', avatar: '夜', time: '2天前',
          text: '凌晨两点，街角那家便利店亮着灯。规则写着：不要买第七排货架上的任何东西，也不要回头……',
          full: '凌晨两点，街角那家便利店亮着灯。\n\n玻璃门上贴着一张泛黄的纸：不要买第七排货架上的任何东西，不要回头，不要接待没有影子的客人。\n\n他推门进去，收银台后空无一人，而货架尽头，恰好传来轻轻的脚步声。',
          authorWords: '副本流，脑洞向',
          tags: ['#无限流', '#悬疑', '#规则怪谈'], likes: 1240, comments: 210, stars: 688,
          liked: false, starred: false, chapters: [
            { title: '第一章：规则', content: '凌晨两点，街角那家便利店亮着灯。\n\n玻璃门上贴着一张泛黄的纸：不要买第七排货架上的任何东西，不要回头，不要接待没有影子的客人。' }
          ],
          commentList: [
            { user: '推理控', text: '氛围感绝了，快更！', time: '1天前' }
          ]
        },
        {
          id: 'p5', category: '磕CP', title: '【磕CP】顾魏 × 林之校 · 婚后日常',
          author: '磕学家007', avatar: '磕', time: '3天前',
          text: '「今天值班，晚点回。」「嗯，粥在锅里温着。」短短两句，却把一整个家都写满了。',
          full: '「今天值班，晚点回。」\n\n「嗯，粥在锅里温着。」\n\n短短两句，却把一整个家都写满了。窗外下着细雨，厨房的灯留了一盏，桌上的碗还冒着一点热气。',
          authorWords: '纯糖，放心食用',
          tags: ['#磕CP', '#婚后', '#甜'], likes: 734, comments: 98, stars: 311,
          liked: false, starred: false, chapters: [
            { title: '第一章：温着的粥', content: '「今天值班，晚点回。」\n\n「嗯，粥在锅里温着。」\n\n短短两句，却把一整个家都写满了。' }
          ],
          commentList: []
        }
      ],
      shelf: ['p1', 'p3'],
      myPosts: []
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var d = JSON.parse(raw);
        if (d && Array.isArray(d.posts)) {
          state = d;
          if (!Array.isArray(state.cats)) state.cats = CATS.slice();
          if (!Array.isArray(state.tropes)) state.tropes = seed().tropes;
          if (!Array.isArray(state.cps)) state.cps = [];
          if (!Array.isArray(state.shelf)) state.shelf = [];
          if (!state.profile) state.profile = seed().profile;
          return;
        }
      }
    } catch (e) {}
    state = seed();
    save();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }
  function allPosts() { return state.myPosts.concat(state.posts); }
  function findPost(id) { return allPosts().filter(function (p) { return p.id === id; })[0]; }

  function toast(msg) {
    var el = q('.fq-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('show'); }, 1800);
  }

  /* ---------- 页面导航 ---------- */
  function go(page, push) {
    if (push !== false && ui.page !== page) ui.history.push(ui.page);
    ui.page = page;
    qa('.fq-page').forEach(function (el) {
      el.classList.toggle('active', el.getAttribute('data-page') === page);
    });
    var active = q('.fq-page.active');
    if (active) active.scrollTop = 0;
    var mainNav = ['home', 'bookshelf', 'ranking', 'my'];
    qa('.fq-nav-item').forEach(function (el) {
      el.classList.toggle('active', el.getAttribute('data-nav') === page ||
        (el.getAttribute('data-nav') === 'home' && (page === 'post-detail' || page === 'novel-detail' || page === 'chapter' || page === 'cp-list' || page === 'cp-edit' || page === 'my-posts')));
    });
    qa('.fq-tabs').forEach(function (el) {
      el.style.display = (mainNav.indexOf(page) >= 0 && page === 'home') ? 'flex' : 'none';
    });
    if (page === 'home') renderHome();
    else if (page === 'bookshelf') renderShelf();
    else if (page === 'ranking') renderRanking();
    else if (page === 'my') renderMy();
    else if (page === 'my-posts') renderMyPosts();
    else if (page === 'cp-list') renderCpList();
    else if (page === 'novel-detail') renderNovelDetail();
    else if (page === 'chapter') renderChapter();
    else if (page === 'post-detail') renderPostDetail();
    if (page !== 'publish') save();
  }
  function back() {
    var prev = ui.history.pop() || 'home';
    go(prev, false);
  }

  /* ---------- 首页 ---------- */
  function renderTabs() {
    var box = q('.fq-tabs');
    if (!box) return;
    box.innerHTML = state.cats.map(function (c) {
      return '<div class="fq-tab' + (ui.cat === c ? ' active' : '') + '" data-cat="' + esc(c) + '">' + esc(c) + '</div>';
    }).join('') + '<button class="fq-tab-manage" data-act="manage-tags">管理</button>';
  }
  function renderHome() {
    renderTabs();
    var list = allPosts();
    if (ui.cat !== '推荐') {
      list = list.filter(function (p) {
        return p.category === ui.cat || (p.tags || []).some(function (t) { return t.indexOf(ui.cat) >= 0; });
      });
    }
    var wrap = q('#fq-home-list');
    if (!wrap) return;
    if (!list.length) {
      wrap.innerHTML = '<div style="text-align:center;color:#a4a9b2;font-size:12px;padding:36px 0;">这个分类还没有作品，去「发布」写第一篇吧～</div>';
      return;
    }
    wrap.innerHTML = list.map(function (p) {
      var av = p.avatarImg ? '<img src="' + esc(p.avatarImg) + '" alt="">' : esc(p.avatar || p.author.slice(0, 1));
      return '<div class="fq-post-card" data-open-post="' + esc(p.id) + '">' +
        '<div class="fq-post-head"><div class="fq-avatar">' + av + '</div>' +
        '<div class="fq-post-user"><div class="fq-post-name">' + esc(p.author) + '</div>' +
        '<div class="fq-post-time">' + esc(p.time || nowText()) + '</div></div></div>' +
        '<div class="fq-post-title">' + esc(p.title) + '</div>' +
        '<div class="fq-post-text">' + esc(p.text) + '</div>' +
        '<div class="fq-tags">' + (p.tags || []).map(function (t) { return '<span class="fq-tag">' + esc(t) + '</span>'; }).join('') + '</div>' +
        '<div class="fq-post-actions">' +
        '<span class="fq-action' + (p.liked ? ' on' : '') + '" data-act="like" data-id="' + esc(p.id) + '">♥ ' + (p.likes || 0) + '</span>' +
        '<span class="fq-action" data-act="comment" data-id="' + esc(p.id) + '">💬 ' + ((p.commentList || []).length || p.comments || 0) + '</span>' +
        '<span class="fq-action' + (p.starred ? ' on' : '') + '" data-act="star" data-id="' + esc(p.id) + '">★ ' + (p.stars || 0) + '</span>' +
        '</div></div>';
    }).join('');
  }

  /* ---------- 帖子详情 ---------- */
  function renderPostDetail() {
    var p = findPost(ui.detailPost);
    if (!p) return back();
    q('#fq-detail-title').textContent = p.title;
    q('#fq-detail-text').textContent = p.full || p.text;
    q('#fq-detail-tags').innerHTML = (p.tags || []).map(function (t) { return '<span class="fq-tag">' + esc(t) + '</span>'; }).join('') +
      (p.authorWords ? '<span class="fq-tag">作者有话说：' + esc(p.authorWords) + '</span>' : '');
    var acts = '<div class="fq-post-actions">' +
      '<span class="fq-action' + (p.liked ? ' on' : '') + '" data-act="like" data-id="' + esc(p.id) + '">♥ ' + (p.likes || 0) + '</span>' +
      '<span class="fq-action' + (p.starred ? ' on' : '') + '" data-act="star" data-id="' + esc(p.id) + '">★ ' + (p.stars || 0) + '</span>' +
      '<span class="fq-action" data-act="shelf" data-id="' + esc(p.id) + '">' + (state.shelf.indexOf(p.id) >= 0 ? '✓ 已在书架' : '＋ 加入书架') + '</span>' +
      (p.chapters && p.chapters.length ? '<span class="fq-action" data-act="read-book" data-id="' + esc(p.id) + '">📖 开始阅读</span>' : '') +
      '</div>';
    q('#fq-detail-actions').innerHTML = acts;
    renderComments('#fq-detail-comments', p);
  }
  function renderComments(sel, p) {
    var box = q(sel);
    if (!box) return;
    var list = p.commentList || [];
    box.innerHTML = list.length ? list.map(function (c) {
      return '<div class="fq-comment"><b>' + esc(c.user) + '</b>：' + esc(c.text) + '<span>' + esc(c.time) + '</span></div>';
    }).join('') : '<div style="font-size:12px;color:#a4a9b2;">还没有评论，来抢沙发吧～</div>';
  }
  function addComment(inputSel, target, listSel) {
    var inp = q(inputSel);
    if (!inp) return;
    var txt = inp.value.trim();
    if (!txt) return toast('先写点什么吧');
    if (!target.commentList) target.commentList = [];
    target.commentList.push({ user: state.profile.name, text: txt, time: nowText() });
    target.comments = (target.comments || 0) + 1;
    inp.value = '';
    save();
    if (listSel) renderComments(listSel, target);
    else renderPostDetail();
    toast('评论已发布');
  }

  /* ---------- 书架 ---------- */
  function renderShelf() {
    var grid = q('#fq-bookshelf-grid');
    if (!grid) return;
    grid.classList.toggle('manage', ui.manage);
    q('#fq-batch-bar').classList.toggle('show', ui.manage);
    var list = state.shelf.map(findPost).filter(Boolean);
    if (!list.length) {
      grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:#a4a9b2;font-size:12px;padding:40px 0;">书架还是空的，去首页挑本喜欢的书吧～</div>';
    } else {
      grid.innerHTML = list.map(function (p) {
        return '<div class="fq-book-item' + (ui.selected[p.id] ? ' selected' : '') + '" data-book="' + esc(p.id) + '">' +
          '<div class="fq-book-cover">' + esc(p.title.replace(/^【[^】]+】/, '')) + '</div>' +
          '<div class="fq-check">' + (ui.selected[p.id] ? '✓' : '') + '</div>' +
          '<div class="fq-book-name">' + esc(p.title) + '</div>' +
          '<div class="fq-book-meta">' + esc(p.author) + ' · ' + ((p.chapters || []).length) + '章</div></div>';
      }).join('');
    }
    var n = Object.keys(ui.selected).filter(function (k) { return ui.selected[k]; }).length;
    q('#fq-selected-count').textContent = n;
  }
  function toggleShelf(id) {
    var i = state.shelf.indexOf(id);
    if (i >= 0) { state.shelf.splice(i, 1); toast('已从书架移除'); }
    else { state.shelf.push(id); toast('已加入书架'); }
    save();
    renderShelf();
    if (ui.page === 'post-detail') renderPostDetail();
  }

  /* ---------- 书籍详情与章节阅读 ---------- */
  function renderNovelDetail() {
    var p = findPost(ui.detailBook);
    if (!p) return back();
    q('#fq-novel-cover').textContent = p.title.replace(/^【[^】]+】/, '');
    q('#fq-novel-title').textContent = p.title;
    q('#fq-novel-author').textContent = '作者：' + p.author + ' · ' + (p.category || '都市');
    q('#fq-novel-status').textContent = state.shelf.indexOf(p.id) >= 0 ? '已在书架 · 连载中' : '连载中';
    q('#fq-novel-shelf-btn').textContent = state.shelf.indexOf(p.id) >= 0 ? '✓ 已在书架' : '＋ 加入书架';
    var chs = p.chapters && p.chapters.length ? p.chapters : [{ title: '第一章', content: p.full || p.text }];
    q('#fq-chapters-list').innerHTML = chs.map(function (c, i) {
      return '<div class="fq-chapter-row" data-read="' + esc(p.id) + '" data-idx="' + i + '"><span>' + esc(c.title) + '</span><span style="color:#a4a9b2">›</span></div>';
    }).join('');
  }
  function renderChapter() {
    var p = findPost(ui.detailBook);
    if (!p) return back();
    var chs = p.chapters && p.chapters.length ? p.chapters : [{ title: '第一章', content: p.full || p.text }];
    var idx = ui.readChapter || 0;
    var ch = chs[idx] || chs[0];
    q('#fq-chapter-title').textContent = ch.title;
    q('#fq-reader-body').textContent = ch.content;
    q('#fq-chapter-comments').innerHTML = '<div style="font-size:12px;color:#a4a9b2;">章评功能与作品评论同步</div>';
    q('#fq-chapter-input').value = '';
    save();
  }

  /* ---------- 排行榜 ---------- */
  function renderRanking() {
    qa('.fq-rank-tab').forEach(function (el) {
      el.classList.toggle('active', el.getAttribute('data-rank') === ui.rank);
    });
    var list = allPosts().slice();
    if (ui.rank === 'new') list.reverse();
    else if (ui.rank === 'collection') list.sort(function (a, b) { return (b.stars || 0) - (a.stars || 0); });
    else list.sort(function (a, b) { return (b.likes || 0) - (a.likes || 0); });
    q('#fq-rank-list').innerHTML = list.map(function (p, i) {
      return '<div class="fq-rank-row" data-open-post="' + esc(p.id) + '">' +
        '<div class="fq-rank-num' + (i < 3 ? ' top' + (i + 1) : '') + '">' + (i + 1) + '</div>' +
        '<div class="fq-rank-info"><div class="fq-rank-title">' + esc(p.title) + '</div>' +
        '<div class="fq-rank-meta">' + esc(p.author) + ' · 热度 ' + (p.likes || 0) + ' · 收藏 ' + (p.stars || 0) + '</div></div>' +
        '<span style="color:#a4a9b2">›</span></div>';
    }).join('');
  }

  /* ---------- 我的 / 我发布的 / CP ---------- */
  function renderMy() {
    q('#fq-profile-name').textContent = state.profile.name;
    q('#fq-profile-id').textContent = 'ID: ' + state.profile.id;
    q('#fq-profile-avatar').innerHTML = state.profile.avatar ? '<img src="' + esc(state.profile.avatar) + '" alt="">' : esc(state.profile.name.slice(0, 1));
    q('#fq-stat-heat').textContent = state.profile.heat;
    q('#fq-stat-fans').textContent = state.profile.fans;
    q('#fq-stat-following').textContent = state.profile.following;
  }
  function renderMyPosts() {
    var list = state.myPosts;
    q('#fq-my-posts-list').innerHTML = list.length ? list.map(function (p) {
      return '<div class="fq-post-card" data-open-post="' + esc(p.id) + '">' +
        '<div class="fq-post-title">' + esc(p.title) + '</div>' +
        '<div class="fq-post-text">' + esc(p.text) + '</div>' +
        '<div class="fq-tags"><span class="fq-tag">' + esc(p.category) + '</span><span class="fq-tag">' + esc(p.time) + '</span></div></div>';
    }).join('') : '<div style="text-align:center;color:#a4a9b2;font-size:12px;padding:36px 0;">还没有发布过作品</div>';
  }
  function renderCpList() {
    q('#fq-cp-list').innerHTML = state.cps.length ? state.cps.map(function (c) {
      return '<div class="fq-cp-card"><div class="fq-cp-pair">' + esc(c.left) + ' × ' + esc(c.right) +
        '<small>' + esc(c.leftBio || '') + ' / ' + esc(c.rightBio || '') + '</small></div>' +
        '<button class="fq-cp-del" data-cp-del="' + esc(c.id) + '">删除</button></div>';
    }).join('') : '<div style="text-align:center;color:#a4a9b2;font-size:12px;padding:36px 0;">还没有添加 CP</div>';
  }

  /* ---------- 发布 ---------- */
  function renderPublishPicker() {
    q('#fq-publish-cats').innerHTML = state.cats.filter(function (c) { return c !== '推荐'; }).map(function (c) {
      return '<div class="fq-cat-chip' + (ui.publishCat === c ? ' active' : '') + '" data-pub-cat="' + esc(c) + '">' + esc(c) + '</div>';
    }).join('');
    q('#fq-publish-tags').innerHTML = ui.publishTags.map(function (t) {
      return '<span class="fq-tag" style="margin-right:5px;">' + esc(t) + ' <b data-pub-tag-del="' + esc(t) + '" style="cursor:pointer;">×</b></span>';
    }).join('');
  }
  function submitPost() {
    var title = q('#fq-publish-title').value.trim();
    var text = q('#fq-publish-content').value.trim();
    var words = q('#fq-publish-author-words').value.trim();
    if (!title || !text) return toast('标题和正文都不能为空');
    var tags = ui.publishTags.map(function (t) { return '#' + t; });
    if (tags.indexOf('#' + ui.publishCat) < 0) tags.unshift('#' + ui.publishCat);
    var p = {
      id: uid(), category: ui.publishCat, title: title,
      author: state.profile.name, avatar: state.profile.name.slice(0, 1),
      time: nowText(), text: text.slice(0, 120), full: text,
      authorWords: words, tags: tags, likes: 0, comments: 0, stars: 0,
      liked: false, starred: false,
      chapters: [{ title: '第一章', content: text }],
      commentList: []
    };
    state.myPosts.unshift(p);
    state.shelf.unshift(p.id);
    save();
    q('#fq-publish-title').value = '';
    q('#fq-publish-content').value = '';
    q('#fq-publish-author-words').value = '';
    q('#fq-publish-word-count').textContent = '0 字';
    ui.publishTags = [];
    renderPublishPicker();
    toast('发布成功，已加入书架');
    go('home', false);
  }

  /* ---------- 弹窗 ---------- */
  function showModal(id) { var el = q('#' + id); if (el) el.classList.add('show'); }
  function hideModal(id) { var el = q('#' + id); if (el) el.classList.remove('show'); }
  function openTagModal() {
    q('#fq-tag-input').value = '';
    q('#fq-tag-list').innerHTML = state.cats.filter(function (c) { return c !== '推荐'; }).map(function (c) {
      return '<span class="fq-tag" style="font-size:12px;padding:5px 10px;margin:3px;">' + esc(c) +
        (CATS.indexOf(c) < 0 ? ' <b data-del-cat="' + esc(c) + '" style="cursor:pointer;">×</b>' : '') + '</span>';
    }).join('');
    showModal('fq-modal-tags');
  }
  function openProfileModal() {
    q('#fq-edit-name').value = state.profile.name;
    q('#fq-edit-id').value = state.profile.id;
    showModal('fq-modal-profile');
  }
  function openCpModal() {
    q('#fq-cp-left').value = '';
    q('#fq-cp-right').value = '';
    showModal('fq-modal-cp');
  }
  function openFilterModal() {
    q('#fq-trope-list').innerHTML = state.tropes.map(function (t) {
      return '<div class="fq-cat-chip" data-trope="' + esc(t) + '">' + esc(t) + '</div>';
    }).join('');
    showModal('fq-modal-filter');
  }

  /* ---------- 事件绑定 ---------- */
  function bind() {
    var root = $(ROOT);
    if (!root || root.__fqBound) return;
    root.__fqBound = true;

    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-cat],[data-act],[data-open-post],[data-nav],[data-book],[data-read],[data-rank],[data-pub-cat],[data-pub-tag-del],[data-cp-del],[data-del-cat],[data-trope],[data-modal],[data-close]');
      if (!t) return;
      var d = t.dataset;

      if (d.close !== undefined) { hideModal(d.close); return; }
      if (d.modal) {
        if (d.modal === 'tags') openTagModal();
        else if (d.modal === 'profile') openProfileModal();
        else if (d.modal === 'cp') openCpModal();
        else if (d.modal === 'filter') openFilterModal();
        else showModal(d.modal);
        return;
      }
      if (d.nav) {
        if (d.nav === 'publish') { renderPublishPicker(); go('publish'); }
        else go(d.nav);
        return;
      }
      if (d.cat) { ui.cat = d.cat; renderHome(); return; }
      if (d.rank) { ui.rank = d.rank; renderRanking(); return; }
      if (d.pubCat) { ui.publishCat = d.pubCat; renderPublishPicker(); return; }
      if (d.pubTagDel) { ui.publishTags = ui.publishTags.filter(function (x) { return x !== d.pubTagDel; }); renderPublishPicker(); return; }
      if (d.delCat) {
        state.cats = state.cats.filter(function (c) { return c !== d.delCat; });
        save(); openTagModal(); renderTabs(); toast('已删除分类'); return;
      }
      if (d.trope) { toast('已选同人梗：' + d.trope); hideModal('fq-modal-filter'); return; }
      if (d.cpDel) {
        state.cps = state.cps.filter(function (c) { return c.id !== d.cpDel; });
        save(); renderCpList(); toast('已删除 CP'); return;
      }
      if (d.book) {
        if (ui.manage) {
          ui.selected[d.book] = !ui.selected[d.book];
          renderShelf();
        } else {
          ui.detailBook = d.book; ui.readChapter = 0; go('novel-detail');
        }
        return;
      }
      if (d.read) { ui.detailBook = d.read; ui.readChapter = parseInt(d.idx, 10) || 0; go('chapter'); return; }
      if (d.openPost) {
        ui.detailPost = d.openPost;
        if (e.target.closest('[data-act]')) return;
        go('post-detail');
        return;
      }
      if (d.act) {
        var id = d.id || (t.closest('[data-open-post]') || {}).dataset?.openPost;
        var p = findPost(id);
        if (!p) return;
        if (d.act === 'like') {
          p.liked = !p.liked; p.likes = (p.likes || 0) + (p.liked ? 1 : -1);
          save(); if (ui.page === 'home') renderHome(); else renderPostDetail();
        } else if (d.act === 'star') {
          p.starred = !p.starred; p.stars = (p.stars || 0) + (p.starred ? 1 : -1);
          save(); if (ui.page === 'home') renderHome(); else renderPostDetail();
        } else if (d.act === 'comment') {
          ui.detailPost = id; go('post-detail');
          setTimeout(function () { var c = q('#fq-detail-input'); if (c) c.focus(); }, 80);
        } else if (d.act === 'shelf') {
          toggleShelf(id);
        } else if (d.act === 'read-book') {
          ui.detailBook = id; ui.readChapter = 0; go('novel-detail');
        } else if (d.act === 'manage-tags') {
          openTagModal();
        }
        return;
      }
    });

    // 顶部栏
    q('.fq-back').addEventListener('click', function () {
      if (window.showScreen) window.showScreen('home-screen');
    });
    q('#fq-top-search').addEventListener('click', openFilterModal);
    q('#fq-top-refresh').addEventListener('click', function () {
      state.posts.reverse(); save(); renderHome(); toast('已为你刷新推荐');
    });
    // 子页返回
    qa('.fq-sub-back').forEach(function (b) { b.addEventListener('click', back); });
    // 书架管理 / 批量
    q('#fq-shelf-manage').addEventListener('click', function () {
      ui.manage = !ui.manage; ui.selected = {};
      q('#fq-shelf-manage').textContent = ui.manage ? '完成' : '☰';
      renderShelf();
    });
    q('#fq-select-all').addEventListener('click', function () {
      state.shelf.forEach(function (id) { ui.selected[id] = true; }); renderShelf();
    });
    q('#fq-delete-selected').addEventListener('click', function () {
      var ids = Object.keys(ui.selected).filter(function (k) { return ui.selected[k]; });
      state.shelf = state.shelf.filter(function (id) { return ids.indexOf(id) < 0; });
      ui.selected = {}; save(); renderShelf(); toast('已删除 ' + ids.length + ' 本');
    });
    // 书籍详情加入书架
    q('#fq-novel-shelf-btn').addEventListener('click', function () { toggleShelf(ui.detailBook); renderNovelDetail(); });
    // 评论提交
    q('#fq-detail-send').addEventListener('click', function () { addComment('#fq-detail-input', findPost(ui.detailPost), '#fq-detail-comments'); });
    q('#fq-chapter-send').addEventListener('click', function () { addComment('#fq-chapter-input', findPost(ui.detailBook), '#fq-chapter-comments'); });
    // 发布
    q('#fq-publish-submit').addEventListener('click', submitPost);
    q('#fq-publish-tag-input').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        var v = this.value.trim().replace(/^#/, '');
        if (v && ui.publishTags.indexOf(v) < 0) ui.publishTags.push(v);
        this.value = '';
        renderPublishPicker();
      }
    });
    q('#fq-publish-content').addEventListener('input', function () {
      q('#fq-publish-word-count').textContent = this.value.length + ' 字';
    });
    // 弹窗确认
    q('#fq-modal-tags-confirm').addEventListener('click', function () {
      var v = q('#fq-tag-input').value.trim().replace(/^#/, '');
      if (v && state.cats.indexOf(v) < 0) { state.cats.push(v); toast('已添加分类：' + v); }
      save(); renderTabs(); hideModal('fq-modal-tags');
    });
    q('#fq-modal-profile-confirm').addEventListener('click', function () {
      state.profile.name = q('#fq-edit-name').value.trim() || '番茄书虫';
      state.profile.id = q('#fq-edit-id').value.trim() || '12345678';
      save(); renderMy(); hideModal('fq-modal-profile'); toast('资料已更新');
    });
    q('#fq-modal-cp-confirm').addEventListener('click', function () {
      var l = q('#fq-cp-left').value.trim(), r = q('#fq-cp-right').value.trim();
      if (!l || !r) return toast('请填写双方昵称');
      state.cps.push({ id: uid(), left: l, right: r, leftBio: '', rightBio: '' });
      save(); renderCpList(); hideModal('fq-modal-cp'); toast('CP 已添加');
    });
    // 弹窗遮罩点击关闭
    qa('.fq-modal-mask').forEach(function (m) {
      m.addEventListener('click', function (e) { if (e.target === m) m.classList.remove('show'); });
    });
  }

  function init() {
    if (!$(ROOT)) return;
    load();
    bind();
    renderHome();
    renderMy();
    renderCpList();
    renderPublishPicker();
  }

  window.FanqieNative = {
    init: init,
    open: function () { if (window.showScreen) window.showScreen(ROOT); },
    go: go,
    back: back,
    state: function () { return state; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
