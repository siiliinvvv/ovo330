/* ============================================================
 * 番茄小说真实首页逻辑（参考官方 App 首页）
 * 负责：榜单渲染、书荒广场、搜索、分类、短剧入口
 * 复用：fanqie_postsByGenre / fanqie_bookshelf / fanqieShowPostDetail
 * 注入时机：DOMContentLoaded 后 init；不修改任何现有函数
 * ============================================================ */
(function () {
  'use strict';

  // ---------- 内置示例书籍（无用户数据时展示，贴合真实番茄榜单氛围） ----------
  var FQ_DEMO_BOOKS = [
    { title: '小老板猫嫌狗厌', author: '金满堂', heat: '9259万', color: 'linear-gradient(150deg,#ff9d3d,#e8512f)' },
    { title: '上交系统后，我躺赢了', author: '爱吃鱼的猫', heat: '8632万', color: 'linear-gradient(150deg,#ff8fb1,#ff5c8a)' },
    { title: '邱秘书的婚事', author: '月下独酌', heat: '8097万', color: 'linear-gradient(150deg,#6a8fd8,#3b5aa8)' },
    { title: '全家都来宠我', author: '甜心柚子', heat: '7621万', color: 'linear-gradient(150deg,#ffb26b,#ff7a45)' },
    { title: '重生九零俏佳人', author: '南山忆', heat: '6980万', color: 'linear-gradient(150deg,#c39be8,#8e5fc7)' },
    { title: '我的室友是大佬', author: '北岛', heat: '6311万', color: 'linear-gradient(150deg,#f2c14e,#d99a1f)' }
  ];

  var FQ_RESCUE = [
    { title: '女主是真千金，家人喜欢假千金', meta: '拯救了13.4万人', icon: '👑' },
    { title: '历年番茄排行榜前10种书', meta: '拯救了236.3万人', icon: '📖' },
    { title: '女主养婴儿幼崽，很细致', meta: '拯救了21万人', icon: '🍼' }
  ];

  var CATEGORIES = [
    { name: '都市', icon: 'fas fa-city' }, { name: '校园', icon: 'fas fa-school' },
    { name: '古代', icon: 'fas fa-landmark' }, { name: '玄幻', icon: 'fas fa-dragon' },
    { name: '悬疑', icon: 'fas fa-user-secret' }, { name: '科幻', icon: 'fas fa-rocket' },
    { name: '历史', icon: 'fas fa-scroll' }, { name: '军事', icon: 'fas fa-shield-alt' },
    { name: '游戏', icon: 'fas fa-gamepad' }, { name: '体育', icon: 'fas fa-futbol' },
    { name: '娱乐', icon: 'fas fa-microphone' }, { name: '同人', icon: 'fas fa-feather-alt' }
  ];

  // ---------- 工具：把用户创作/书架内容转成榜单书数组 ----------
  function collectBooks() {
    var books = [];
    try {
      if (typeof fanqie_postsByGenre !== 'undefined') {
        Object.keys(fanqie_postsByGenre).forEach(function (g) {
          (fanqie_postsByGenre[g] || []).forEach(function (p) {
            books.push({
              title: p.title || '未命名',
              author: (p.author && p.author.name) || '佚名',
              heat: null,
              color: 'linear-gradient(150deg,#ff6b35,#c9411f)',
              postId: p.id,
              cover: p.author && p.author.avatarImage
            });
          });
        });
      }
    } catch (e) {}
    return books;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function heatText(book, idx) {
    if (book.heat) return book.heat + '热度';
    // 用户创作：用稳定伪热度
    var seed = (book.title || '').length * 137 + idx * 911;
    return ((seed % 9000) + 100) + '万热度';
  }

  // ---------- 当前榜单数据 ----------
  var currentBoard = 'recommend';
  function booksForBoard(board) {
    var user = collectBooks();
    var demo = FQ_DEMO_BOOKS.slice();
    var arr;
    switch (board) {
      case 'finished': arr = demo.slice().reverse().concat(user); break;
      case 'peak': arr = demo.slice(2).concat(demo.slice(0, 2), user); break;
      case 'hot': arr = demo.slice().sort(function () { return Math.random() - 0.5; }).concat(user); break;
      default: arr = demo.concat(user); // recommend
    }
    return arr.slice(0, 12);
  }

  function renderBoard(board) {
    currentBoard = board || currentBoard;
    var list = document.getElementById('fq-board-list');
    if (!list) return;
    var books = booksForBoard(currentBoard);
    list.innerHTML = books.map(function (b, i) {
      var coverStyle = b.cover ? "background-image:url('" + esc(b.cover) + "');background-size:cover;" : ('background:' + b.color + ';');
      return '<div class="fq-book" data-idx="' + i + '">' +
        '<div class="fq-book-cover" style="' + coverStyle + '">' +
          '<span class="fq-book-rank">' + (i + 1) + '</span>' +
          '<span>' + esc(b.title) + '</span>' +
        '</div>' +
        '<div class="fq-book-title">' + esc(b.title) + '</div>' +
        '<div class="fq-book-heat">' + heatText(b, i) + '</div>' +
      '</div>';
    }).join('');

    list.querySelectorAll('.fq-book').forEach(function (el) {
      el.addEventListener('click', function () {
        var idx = parseInt(el.getAttribute('data-idx'), 10);
        openBook(books[idx]);
      });
    });
  }

  function openBook(book) {
    if (!book) return;
    if (book.postId && typeof fanqieShowPostDetail === 'function') {
      fanqieShowPostDetail(book.postId);
      return;
    }
    showBookSheet(book);
  }

  // ---------- 书籍速览浮层 ----------
  function showBookSheet(book) {
    var overlay = document.getElementById('fq-common-overlay');
    var sheet = document.getElementById('fq-common-sheet');
    if (!overlay || !sheet) return;
    sheet.innerHTML =
      '<div class="fq-sheet-title"><span>' + esc(book.title) + '</span><i class="fas fa-times fq-sheet-close" onclick="fanqieRealCloseSheet()"></i></div>' +
      '<div class="fq-result-item">' +
        '<div class="fq-result-cover">' + esc(book.title.slice(0, 4)) + '</div>' +
        '<div class="fq-result-info">' +
          '<div class="fq-result-title">' + esc(book.title) + '</div>' +
          '<div class="fq-result-meta">作者：' + esc(book.author) + '　' + heatText(book, 0) + '</div>' +
        '</div>' +
      '</div>' +
      '<div style="font-size:12px;color:#888;line-height:1.6;margin-top:12px;">这是为你推荐的热门作品。点击下方按钮可前往书架查看收藏，或在「发布」中用你喜欢的角色创作同人小说。</div>' +
      '<div style="display:flex;gap:10px;margin-top:16px;">' +
        '<button class="fq-plaza-btn" onclick="fanqieRealCloseSheet();fanqieRealOpenBooksheet()">去书架</button>' +
        '<button class="fq-plaza-btn" onclick="fanqieRealCloseSheet();fanqieRealGoPublish()">写同人</button>' +
      '</div>';
    overlay.classList.add('show');
  }

  // ---------- 书荒广场小卡 ----------
  function renderRescue() {
    var el = document.getElementById('fq-rescue-list');
    if (!el) return;
    el.innerHTML = FQ_RESCUE.map(function (r, i) {
      return '<div class="fq-mini-item" data-i="' + i + '">' +
        '<div class="fq-mini-thumb">' + r.icon + '</div>' +
        '<div class="fq-mini-info">' +
          '<div class="fq-mini-title">' + esc(r.title) + '</div>' +
          '<div class="fq-mini-meta">' + esc(r.meta) + '</div>' +
        '</div>' +
      '</div>';
    }).join('');
    el.querySelectorAll('.fq-mini-item').forEach(function (item) {
      item.addEventListener('click', function () {
        var i = parseInt(item.getAttribute('data-i'), 10);
        var overlay = document.getElementById('fq-common-overlay');
        var sheet = document.getElementById('fq-common-sheet');
        if (!overlay || !sheet) return;
        sheet.innerHTML =
          '<div class="fq-sheet-title"><span>书荒广场</span><i class="fas fa-times fq-sheet-close" onclick="fanqieRealCloseSheet()"></i></div>' +
          '<div style="font-size:15px;font-weight:700;color:#333;margin-bottom:6px;">' + esc(FQ_RESCUE[i].title) + '</div>' +
          '<div style="font-size:12px;color:#ff7a45;margin-bottom:14px;">' + esc(FQ_RESCUE[i].meta) + '</div>' +
          '<div style="font-size:12px;color:#888;line-height:1.6;">这里整理了大量同题材高分好书，帮你快速找到下一本心头好。想看更多完整榜单，可点击「完整榜单」。</div>' +
          '<button class="fq-plaza-btn" style="margin-top:16px;" onclick="fanqieRealCloseSheet();fanqieRealOpenFullRanking()">查看完整榜单</button>';
        overlay.classList.add('show');
      });
    });
  }

  // ---------- 精选大图卡的书籍（跟随榜单轮换） ----------
  function renderFeature() {
    var books = booksForBoard('recommend');
    var b = books[2] || FQ_DEMO_BOOKS[2];
    var titleEl = document.getElementById('fq-feature-title');
    var coverTextEl = document.getElementById('fq-feature-cover-text');
    var descEl = document.getElementById('fq-feature-desc');
    var metaEl = document.getElementById('fq-feature-meta');
    var scoreEl = document.getElementById('fq-feature-score');
    if (titleEl) titleEl.textContent = b.title;
    if (coverTextEl) coverTextEl.textContent = b.title;
    if (descEl) descEl.textContent = (b.author ? '作者' + b.author + ' · ' : '') + '荣国夫人王珐为了守住这座城，殚精竭虑卧病而卧，却仍心系百姓…';
    if (metaEl) metaEl.innerHTML = '<i class="fas fa-user"></i> <span>28个老书虫在看</span>';
    if (scoreEl) scoreEl.textContent = '9.6分';
  }

  // ---------- 搜索 ----------
  window.fanqieRealSearch = function () {
    var input = document.getElementById('fq-search-input');
    var kw = (input && input.value || '').trim();
    if (!kw) { alert('请输入要搜索的书名或关键词'); return; }
    var all = booksForBoard('recommend').concat(collectBooks());
    var seen = {}, res = [];
    all.forEach(function (b) {
      var key = b.title;
      if (seen[key]) return;
      if (b.title.indexOf(kw) >= 0 || (b.author && b.author.indexOf(kw) >= 0)) { seen[key] = 1; res.push(b); }
    });
    var overlay = document.getElementById('fq-common-overlay');
    var sheet = document.getElementById('fq-common-sheet');
    if (!overlay || !sheet) return;
    var html = '<div class="fq-sheet-title"><span>“' + esc(kw) + '”的搜索结果</span><i class="fas fa-times fq-sheet-close" onclick="fanqieRealCloseSheet()"></i></div>';
    if (!res.length) html += '<div class="fq-empty">没有找到相关书籍，试试别的关键词</div>';
    else html += res.map(function (b, i) {
      return '<div class="fq-result-item" data-i="' + i + '">' +
        '<div class="fq-result-cover">' + esc(b.title.slice(0, 4)) + '</div>' +
        '<div class="fq-result-info"><div class="fq-result-title">' + esc(b.title) + '</div>' +
        '<div class="fq-result-meta">作者：' + esc(b.author) + '　' + heatText(b, i) + '</div></div></div>';
    }).join('');
    sheet.innerHTML = html;
    sheet.querySelectorAll('.fq-result-item').forEach(function (item) {
      item.addEventListener('click', function () { openBook(res[parseInt(item.getAttribute('data-i'), 10)]); });
    });
    overlay.classList.add('show');
  };

  window.fanqieRealClearSearch = function () {
    var input = document.getElementById('fq-search-input');
    var clear = document.querySelector('#fanqieApp .fq-search-clear');
    if (input) { input.value = ''; input.focus(); }
    if (clear) clear.classList.remove('show');
  };

  // ---------- 分类浮层：跟随顶部栏原有题材分类 ----------
  function categoryIcon(name) {
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].name === name) return CATEGORIES[i].icon;
    }
    var iconMap = {
      '推荐': 'fas fa-star', '磕CP': 'fas fa-heart', '都市': 'fas fa-city',
      '校园': 'fas fa-school', '末世': 'fas fa-biohazard', 'ABO': 'fas fa-dna',
      '年代': 'fas fa-hourglass-half', '无限流': 'fas fa-infinity', 'R18': 'fas fa-fire'
    };
    return iconMap[name] || 'fas fa-book';
  }

  function topTagCategories() {
    var out = [];
    var tags = document.querySelectorAll('#fanqieApp .top-nav-content .tag-item');
    for (var i = 0; i < tags.length; i++) {
      var name = tags[i].getAttribute('data-category') || (tags[i].textContent || '').trim();
      if (name && out.indexOf(name) < 0) out.push(name);
    }
    return out;
  }

  window.fanqieRealOpenCategories = function () {
    var overlay = document.getElementById('fq-common-overlay');
    var sheet = document.getElementById('fq-common-sheet');
    if (!overlay || !sheet) return;
    var cats = topTagCategories();
    if (!cats.length) cats = CATEGORIES.map(function (c) { return c.name; });
    sheet.innerHTML =
      '<div class="fq-sheet-title"><span>分类</span><i class="fas fa-times fq-sheet-close" onclick="fanqieRealCloseSheet()"></i></div>' +
      '<div class="fq-cat-grid">' + cats.map(function (name) {
        return '<div class="fq-cat-item" data-name="' + esc(name) + '"><i class="' + categoryIcon(name) + '"></i>' + esc(name) + '</div>';
      }).join('') + '</div>' +
      '<div style="margin-top:16px;border-top:1px solid #f2f2f2;padding-top:14px;">' +
        '<div class="fq-cat-item" data-name="__mine" style="background:#fff3ea;color:#ff7a45;"><i class="fas fa-feather-alt" style="color:#ff7a45;"></i>我的创作</div>' +
      '</div>';
    sheet.querySelectorAll('.fq-cat-item').forEach(function (item) {
      item.addEventListener('click', function () {
        var name = item.getAttribute('data-name');
        fanqieRealCloseSheet();
        if (name === '__mine') { fanqieRealOpenMyWorks(); return; }
        // 题材分类：切到首页题材标签（若存在），否则搜索该题材
        var tag = document.querySelector('#fanqieApp .tag-item[data-category="' + name + '"]');
        if (tag) { tag.click(); return; }
        var input = document.getElementById('fq-search-input');
        if (input) { input.value = name; fanqieRealSearch(); }
      });
    });
    overlay.classList.add('show');
  };

  window.fanqieRealCloseSheet = function () {
    var overlay = document.getElementById('fq-common-overlay');
    if (overlay) overlay.classList.remove('show');
  };

  // ---------- 各入口 ----------
  window.fanqieRealOpenFullRanking = function () {
    if (typeof fanqieNavigateToPage === 'function') fanqieNavigateToPage('ranking-page');
  };
  window.fanqieRealOpenRanking = function () {
    if (typeof fanqieNavigateToPage === 'function') fanqieNavigateToPage('ranking-page');
  };
  window.fanqieRealOpenBooksheet = function () {
    if (typeof fanqieNavigateToPage === 'function') fanqieNavigateToPage('bookshelf-page');
  };
  window.fanqieRealGoPublish = function () {
    if (typeof fanqieNavigateToPage === 'function') fanqieNavigateToPage('publish-page');
  };
  window.fanqieRealOpenFeature = function () {
    var b = booksForBoard('recommend')[2] || FQ_DEMO_BOOKS[2];
    openBook(b);
  };
  window.fanqieRealOpenMyWorks = function () {
    // 显示原来的题材创作时间线
    var home = document.getElementById('fq-real-home');
    var legacy = document.getElementById('fanqie-timelines-wrapper');
    if (home) home.classList.add('hidden');
    if (legacy) legacy.style.display = 'block';
    if (typeof fanqieRenderGenreTimeline === 'function') fanqieRenderGenreTimeline('推荐');
    document.querySelectorAll('#fanqieApp .fanqie-timeline-container').forEach(function (container) {
      container.classList.toggle('active', container.id === 'timeline-推荐');
    });
    // 顶部标签切回"推荐"并提示
    var backBtn = document.getElementById('fq-back-to-home');
    if (backBtn) backBtn.style.display = 'inline-flex';
  };
  window.fanqieRealBackToHome = function () {
    var home = document.getElementById('fq-real-home');
    var legacy = document.getElementById('fanqie-timelines-wrapper');
    if (home) home.classList.remove('hidden');
    if (legacy) legacy.style.display = 'none';
    var backBtn = document.getElementById('fq-back-to-home');
    if (backBtn) backBtn.style.display = 'none';
  };
  window.fanqieRealOpenShortDrama = function (e) {
    // 短剧暂未单独实现，弹出说明浮层，保留入口
    if (e) { e.preventDefault(); e.stopPropagation(); }
    var overlay = document.getElementById('fq-common-overlay');
    var sheet = document.getElementById('fq-common-sheet');
    if (!overlay || !sheet) return;
    sheet.innerHTML =
      '<div class="fq-sheet-title"><span>短剧</span><i class="fas fa-times fq-sheet-close" onclick="fanqieRealCloseSheet()"></i></div>' +
      '<div style="font-size:12px;color:#888;line-height:1.6;">短剧内容敬请期待。你也可以在「书城」里浏览小说榜单，或用「发布」创作自己的同人故事。</div>' +
      '<button class="fq-plaza-btn" style="margin-top:16px;" onclick="fanqieRealCloseSheet()">知道了</button>';
    overlay.classList.add('show');
  };

  // ---------- 标签切换：原题材分类恢复原功能，真实频道仍展示榜单 ----------
  function hookTagSwitch() {
    var nav = document.querySelector('#fanqieApp .top-nav-content');
    if (!nav || nav.dataset.realhomeHooked) return;
    nav.dataset.realhomeHooked = '1';
    nav.addEventListener('click', function (e) {
      // 点击自定义版块的删除按钮时，不触发分类切换
      if (e.target.closest && e.target.closest('.delete-tag-btn')) return;
      var tag = e.target.closest('.tag-item');
      if (!tag) return;
      var cat = tag.getAttribute('data-category');
      var home = document.getElementById('fq-real-home');
      var legacy = document.getElementById('fanqie-timelines-wrapper');
      var backBtn = document.getElementById('fq-back-to-home');

      // 兼容分类浮层里可能存在的真实番茄频道（小说/经典/知识/听书/看剧/视频）
      var realChannels = ['小说', '经典', '知识', '听书', '看剧', '视频'];
      if (realChannels.indexOf(cat) >= 0) {
        if (home) home.classList.remove('hidden');
        if (legacy) legacy.style.display = 'none';
        if (backBtn) backBtn.style.display = 'none';
        var board = cat === '小说' ? 'finished' : (cat === '经典' ? 'peak' : 'hot');
        var tabsBox = document.getElementById('fq-board-tabs');
        if (tabsBox) {
          tabsBox.querySelectorAll('.fq-board-tab').forEach(function (t) {
            t.classList.toggle('active', t.getAttribute('data-board') === board);
          });
        }
        renderBoard(board);
        renderFeature();
        return;
      }

      // 原顶部栏题材分类（推荐/磕CP/都市/校园/末世/ABO/年代/无限流/R18/自定义）
      // 完整恢复原来的创作时间线、题材筛选、CP 刷新与管理功能
      if (home) home.classList.add('hidden');
      if (legacy) legacy.style.display = 'block';
      if (backBtn) backBtn.style.display = 'inline-flex';
      if (typeof fanqieRenderGenreTimeline === 'function') fanqieRenderGenreTimeline(cat);
      document.querySelectorAll('#fanqieApp .fanqie-timeline-container').forEach(function (container) {
        container.classList.toggle('active', container.id === 'timeline-' + cat);
      });
    }, true);
  }

  // ---------- 初始化 ----------
  function init() {
    // 榜单 tab 点击
    var tabs = document.getElementById('fq-board-tabs');
    if (tabs) {
      tabs.addEventListener('click', function (e) {
        var tab = e.target.closest('.fq-board-tab');
        if (!tab) return;
        tabs.querySelectorAll('.fq-board-tab').forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
        renderBoard(tab.getAttribute('data-board'));
      });
    }
    renderBoard('recommend');
    renderRescue();
    renderFeature();
    hookTagSwitch();

    // 搜索框输入时显示/隐藏清除按钮
    var input = document.getElementById('fq-search-input');
    if (input) {
      input.addEventListener('input', function () {
        var clear = document.querySelector('#fanqieApp .fq-search-clear');
        if (clear) clear.classList.toggle('show', !!input.value);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 300); });
  } else {
    setTimeout(init, 300);
  }
})();
