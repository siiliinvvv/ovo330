/* 晋江文学城 · 高保真复刻版 (EPhone 内嵌 App) */
(function () {
  'use strict';
  var KEY = 'ovo330_jinjiang_v1';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  var PALETTES = [
    ['#ff8a65', '#f4511e'], ['#7986cb', '#3f51b5'], ['#4db6ac', '#00897b'], ['#ba68c8', '#8e24aa'],
    ['#f06292', '#d81b60'], ['#ffb74d', '#f57c00'], ['#4fc3f7', '#0288d1'], ['#aed581', '#558b2f']
  ];
  function grad(i) { var p = PALETTES[i % PALETTES.length]; return 'linear-gradient(135deg,' + p[0] + ',' + p[1] + ')'; }

  // 书籍数据（复刻晋江真实风格：古言/现言/幻言/同人/纯爱）
  var BOOKS = [
    { id: 'b1', name: '《山河枕》', author: '墨书白', tags: '古言·权谋', score: '9.7', emoji: '🏯', cat: '古言', desc: '长公主之女与少年将军，在朝堂与边疆之间书写一段荡气回肠的家国情怀。权谋与深情并重，晋江古言代表作。', chapters: ['楔子 风起青萍', '第一章 归来', '第二章 旧事', '第三章 刃雪', '第四章 山河'] },
    { id: 'b2', name: '《偷偷藏不住》', author: '竹已', tags: '现言·甜宠', score: '9.6', emoji: '🍬', cat: '现言', desc: '从校园到职场，从暗恋到相守。桑稚与段嘉衍的故事，是无数读者心中的白月光。', chapters: ['第一章 初见', '第二章 秘密', '第三章 心动', '第四章 告白', '第五章 后来'] },
    { id: 'b3', name: '《天官赐福》', author: '墨香铜臭', tags: '纯爱·仙侠', score: '9.9', emoji: '🏮', cat: '纯爱', desc: '谢怜与花城，八百年浮沉，仙侠世界里最动人的信仰与守护。', chapters: ['楔子', '第一章 血雨探花', '第二章 仙乐太子', '第三章 与君同归', '第四章 神武大街'] },
    { id: 'b4', name: '《你是我的荣耀》', author: '顾漫', tags: '现言·都市', score: '9.5', emoji: '🌌', cat: '现言', desc: '航天设计师与当红女明星的重逢，成年人的爱情既有烟火也有星河。', chapters: ['第一章 重逢', '第二章 往事', '第三章 心动', '第四章 荣耀', '第五章 星河'] },
    { id: 'b5', name: '《知否知否应是绿肥红瘦》', author: '关心则乱', tags: '古言·宅斗', score: '9.8', emoji: '🏡', cat: '古言', desc: '盛明兰从闺阁到侯府的成长史，古代女子在家族与时代中的智慧与突围。', chapters: ['第一章 归来', '第二章 闺阁', '第三章 婚事', '第四章 侯府', '第五章 当家'] },
    { id: 'b6', name: '《魔道祖师》', author: '墨香铜臭', tags: '纯爱·仙侠', score: '9.9', emoji: '⚔️', cat: '纯爱', desc: '魏无羡与蓝忘机，云深不知处的相遇，十六年后重归故里。', chapters: ['楔子 乱葬岗', '第一章 云梦', '第二章 莲花坞', '第三章 射日', '第四章 归来'] },
    { id: 'b7', name: '《何以笙箫默》', author: '顾漫', tags: '现言·破镜重圆', score: '9.4', emoji: '🎹', cat: '现言', desc: '何以琛与赵默笙，七年的等待与重逢，经典都市言情。', chapters: ['第一章 重逢', '第二章 回忆', '第三章 误会', '第四章 真相', '第五章 圆满'] },
    { id: 'b8', name: '《宠妃》', author: '尤四姐', tags: '古言·宫廷', score: '9.3', emoji: '👑', cat: '古言', desc: ' deep宫之中，步步为营。帝王与妃嫔之间的权谋与情爱。', chapters: ['第一章 入宫', '第二章 承宠', '第三章 风波', '第四章 较量', '第五章 母仪'] },
    { id: 'b9', name: '《快穿之逆袭手册》', author: '晋江作者', tags: '幻言·系统', score: '9.1', emoji: '🌀', cat: '幻言', desc: '现代女孩获得神秘系统，穿梭于各个世界完成任务，收获成长与爱情。', chapters: ['第一章 系统', '第二章 任务', '第三章 逆袭', '第四章 心动', '第五章 归途'] },
    { id: 'b10', name: '《撒野》', author: '巫哲', tags: '纯爱·校园', score: '9.7', emoji: '🏀', cat: '纯爱', desc: '蒋丞与顾飞，两个少年的相互救赎。钢厂的故事，青春最真实的模样。', chapters: ['第一章 钢厂', '第二章 同桌', '第三章 篮球', '第四章 家', '第五章 未来'] },
    { id: 'b11', name: '《三棱镜》', author: '晋江作者', tags: '悬疑·推理', score: '9.2', emoji: '🔍', cat: '悬疑', desc: '一桩离奇案件，牵出尘封多年的往事。真相藏在每个人话语的缝隙里。', chapters: ['第一章 案件', '第二章 嫌疑人', '第三章 线索', '第四章 反转', '第五章 真相'] },
    { id: 'b12', name: '《满级绿茶穿成小儿媳》', author: '晋江作者', tags: '古言·穿越', score: '9.5', emoji: '🍵', cat: '古言', desc: '满级绿茶一朝穿越，成为古代世家小儿媳，凭借高情商在深宅中步步生莲。', chapters: ['第一章 穿越', '第二章 新妇', '第三章 立威', '第四章 经营', '第五章 翻身'] }
  ];

  var CATS = [
    { name: '古言', e: '🏯', sub: '古代言情' }, { name: '现言', e: '💐', sub: '现代言情' },
    { name: '幻言', e: '✨', sub: '幻想言情' }, { name: '纯爱', e: '💞', sub: '纯爱天地' },
    { name: '悬疑', e: '🔍', sub: '悬疑推理' }, { name: '同人', e: '🎭', sub: '衍生同人' },
    { name: '科幻', e: '🚀', sub: '科幻未来' }, { name: '轻小说', e: '📖', sub: '轻小说' },
    { name: '完结', e: '✅', sub: '完结作品' }, { name: '新书', e: '🆕', sub: '新书上架' },
    { name: '出版', e: '📚', sub: '出版图书' }, { name: '排行', e: '🏆', sub: '风云榜单' }
  ];

  var BANNERS = [
    { t: '818 晋江书迷节', s: '万部好书 限时免费读', e: '📚' },
    { t: '古言精选', s: '山河为聘，许你一世长安', e: '🏯' },
    { t: '纯爱巅峰榜', s: '那些年，我们一起追过的神作', e: '🏮' }
  ];

  var state = loadState();
  function loadState() {
    var def = { shelf: { b1: 1, b3: 2 }, progress: { b1: 40, b3: 65 }, night: false, fontSize: 18 };
    try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && typeof s === 'object') { for (var k in def) if (!(k in s)) s[k] = def[k]; return s; } } catch (e) {}
    return def;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function book(id) { return BOOKS.filter(function (b) { return b.id === id; })[0]; }

  function toast(msg) { var t = $('jjToast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('show'); }, 1800); }

  // QQ 人设（与 QQ 主页 / 美团 共用单一数据源）
  function persona() {
    try {
      var p = JSON.parse(localStorage.getItem('ovo330_qq_profile_v1') || 'null');
      if (p && p.personas && p.personas.length) {
        var a = p.personas.filter(function (x) { return x.id === p.activeId; })[0] || p.personas[0];
        return { name: a.name || '晋江书友', avatar: a.avatar || '', persona: a.persona || '' };
      }
    } catch (e) {}
    return { name: '晋江书友', avatar: '', persona: '' };
  }
  function renderPersona() {
    var p = persona();
    var ch = (p.name || '晋').trim().charAt(0) || '晋';
    ['jjMeAvatar', 'jjShelfAvatar'].forEach(function (id) {
      var el = $(id); if (!el) return;
      if (p.avatar) el.innerHTML = '<img src="' + esc(p.avatar) + '" alt="">';
      else el.textContent = ch;
    });
    if ($('jjMeName')) $('jjMeName').textContent = p.name;
    if ($('jjMePersona')) $('jjMePersona').textContent = p.persona ? (String(p.persona).slice(0, 24) + (String(p.persona).length > 24 ? '…' : '')) : '点击关联 QQ 主页人设';
  }

  function coverHTML(b, cls) {
    return '<div class="' + (cls || 'jj-rank-cover') + '" style="background:' + grad(BOOKS.indexOf(b)) + '">' + esc(b.emoji) + '<span style="font-size:0">' + esc(b.name) + '</span></div>';
  }

  function renderBanner() {
    var track = $('jjBannerTrack'), dots = $('jjBannerDots');
    track.innerHTML = BANNERS.map(function (b) {
      return '<div class="jj-banner-item"><div class="jj-banner-txt"><b>' + esc(b.t) + '</b><span>' + esc(b.s) + '</span></div><div class="jj-banner-emoji">' + b.e + '</div></div>';
    }).join('');
    dots.innerHTML = BANNERS.map(function (_, i) { return '<i class="' + (i === 0 ? 'on' : '') + '"></i>'; }).join('');
    var idx = 0;
    setInterval(function () {
      idx = (idx + 1) % BANNERS.length;
      track.style.transform = 'translateX(-' + (idx * 100) + '%)';
      Array.prototype.forEach.call(dots.children, function (d, i) { d.classList.toggle('on', i === idx); });
    }, 3500);
  }

  function renderKing() {
    $('jjKing').innerHTML = CATS.slice(0, 8).map(function (c) {
      return '<div class="jj-king-item" onclick="JJ.category(\'' + c.name + '\')"><div class="jj-king-ico">' + c.e + '</div>' + c.name + '</div>';
    }).join('');
  }

  function bookCardHTML(b) {
    return '<div class="jj-book" onclick="JJ.openBook(\'' + b.id + '\')"><div class="jj-cover" style="background:' + grad(BOOKS.indexOf(b)) + '"><span>' + esc(b.name.replace(/[《》]/g, '')) + '</span><small>' + esc(b.author) + '</small></div><div class="jj-book-name">' + esc(b.name) + '</div><div class="jj-book-meta">' + esc(b.score) + '分 · ' + esc(b.tags) + '</div></div>';
  }
  function rankRowHTML(b, i) {
    return '<div class="jj-rank-row" onclick="JJ.openBook(\'' + b.id + '\')"><span class="jj-rank-no">' + (i + 1) + '</span>' + coverHTML(b) + '<div class="jj-rank-main"><b>' + esc(b.name) + '</b><small><span class="jj-tag">' + esc(b.tags) + '</span>' + esc(b.author) + '</small></div><span class="jj-rank-score">' + esc(b.score) + '</span></div>';
  }

  function renderHome() {
    $('jjRecBooks').innerHTML = [BOOKS[2], BOOKS[0], BOOKS[9], BOOKS[4], BOOKS[5]].map(bookCardHTML).join('');
    $('jjNewBooks').innerHTML = [BOOKS[7], BOOKS[11], BOOKS[8], BOOKS[10], BOOKS[1]].map(bookCardHTML).join('');
    var top = BOOKS.slice().sort(function (a, b) { return parseFloat(b.score) - parseFloat(a.score); }).slice(0, 6);
    $('jjRankList').innerHTML = top.slice(0, 4).map(rankRowHTML).join('');
    $('jjRankFull').innerHTML = top.concat(BOOKS.slice(0, 6)).slice(0, 12).map(rankRowHTML).join('');
  }

  function renderCategory() {
    $('jjCatGrid').innerHTML = CATS.map(function (c) {
      return '<div class="jj-cat-card" onclick="JJ.category(\'' + c.name + '\')"><div class="e">' + c.e + '</div><b>' + c.name + '</b><small>' + c.sub + '</small></div>';
    }).join('');
  }

  function renderShelf() {
    var ids = Object.keys(state.shelf);
    $('jjShelfCount').textContent = ids.length;
    $('jjReadCount').textContent = ids.filter(function (id) { return (state.progress[id] || 0) > 0 && (state.progress[id] || 0) < 100; }).length;
    $('jjFinishedCount').textContent = ids.filter(function (id) { return (state.progress[id] || 0) >= 100; }).length;
    if (!ids.length) { $('jjShelfList').innerHTML = '<div style="text-align:center;color:#aaa;padding:50px 0;font-size:13px">书架还是空的，去书城看看吧～</div>'; return; }
    $('jjShelfList').innerHTML = ids.map(function (id) {
      var b = book(id); if (!b) return '';
      var pct = state.progress[id] || 0;
      return '<div class="jj-shelf-item" onclick="JJ.openBook(\'' + id + '\')">' + coverHTML(b) + '<div class="jj-shelf-main"><b>' + esc(b.name) + '</b><small>' + esc(b.author) + ' · ' + esc(b.tags) + '</small><div class="jj-progress"><i style="width:' + pct + '%"></i></div><span class="pct">已读 ' + pct + '%</span></div></div>';
    }).join('');
  }

  var curBook = null;
  function renderDetail() {
    var b = curBook; if (!b) return;
    var inShelf = !!state.shelf[b.id];
    $('jjShelfBtn').textContent = inShelf ? '已在书架' : '加入书架';
    var chapters = b.chapters.map(function (c, i) {
      return '<div class="jj-chapter-row" onclick="JJ.startRead(' + i + ')"><span>' + esc(c) + '</span><small>' + (i % 2 === 0 ? '免费' : 'VIP') + '</small></div>';
    }).join('');
    var comments = [
      { u: '书迷小王', t: '追了好久，终于等到完结，太好看了！' },
      { u: '月亮', t: '文笔细腻，人物刻画很到位，强烈推荐。' }
    ].map(function (c) {
      return '<div class="jj-comment"><div class="jj-avatar">' + esc(c.u.charAt(0)) + '</div><div class="jj-comment-body"><b>' + esc(c.u) + '</b><p>' + esc(c.t) + '</p></div></div>';
    }).join('');
    $('jjDetailBody').innerHTML =
      '<div class="jj-detail-hero">' + coverHTML(b, 'jj-rank-cover') + '<div class="jj-detail-info"><h2>' + esc(b.name) + '</h2><div class="author">作者：' + esc(b.author) + '</div><div class="score">★ ' + esc(b.score) + ' 分　<span style="font-size:11px;color:#999">' + esc(b.tags) + '</span></div><div class="meta">已完结 · 共 ' + b.chapters.length + ' 章<br>字数：52.8 万字 · 收藏 12.6 万</div></div></div>' +
      '<div class="jj-detail-section"><h3>作品文案</h3><p>' + esc(b.desc) + '</p></div>' +
      '<div class="jj-detail-section"><h3>作品目录</h3>' + chapters + '</div>' +
      '<div class="jj-detail-section"><h3>书评区</h3>' + comments + '</div>';
  }

  function renderSearchResults(kw) {
    if (!kw) { $('jjSearchBody').innerHTML = '<div class="jj-sec"><b>热门搜索</b></div><div class="jj-chips">' + ['偷偷藏不住', '天官赐福', '山河枕', '顾漫', '古言', '纯爱'].map(function (w, i) { return '<span class="' + (i < 3 ? 'hot' : '') + '" onclick="JJ.searchWord(\'' + w + '\')">' + esc(w) + '</span>'; }).join('') + '</div>'; return; }
    var res = BOOKS.filter(function (b) { return (b.name + b.author + b.tags).indexOf(kw) >= 0; });
    $('jjSearchBody').innerHTML = res.length ? '<div class="jj-rank" style="margin-top:12px">' + res.map(rankRowHTML).join('') + '</div>' : '<div style="text-align:center;color:#aaa;padding:50px 0;font-size:13px">没有找到相关作品</div>';
  }

  // 阅读器
  var readIdx = 0;
  function applyReaderTheme() {
    var r = $('jjReader');
    r.classList.toggle('night', !!state.night); r.classList.toggle('day', !state.night);
    $('jjReaderBody').style.fontSize = (state.fontSize || 18) + 'px';
    $('jjCatalog').classList.toggle('dark', !!state.night);
  }
  function renderReader() {
    var b = curBook; if (!b) return;
    applyReaderTheme();
    $('jjReaderTitle').textContent = b.name + ' · ' + b.chapters[readIdx];
    var paras = [
      '夜色渐深，远处的灯火一盏盏亮起，像散落人间的星辰。',
      '他站在窗前，望着这片熟悉的土地，心中万千思绪翻涌。',
      '“你来了。”她转过身，嘴角带着浅浅的笑意，仿佛早已等候多时。',
      '风穿过长廊，带来远处花木的清香。这一刻，时间仿佛静止。',
      '他知道，从这一刻起，一切都将不同。命运的齿轮，已然开始转动。',
      '“有些相遇，是命中注定；有些等待，终会开花结果。”',
      '她轻轻点头，眼底有光，那是希望的颜色。'
    ];
    var body = '<h2>' + esc(b.chapters[readIdx]) + '</h2>' + paras.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '<p>' + esc(paras[0]) + '</p><p>' + esc(paras[3]) + '</p>';
    $('jjReaderBody').innerHTML = body;
    $('jjReaderBody').scrollTop = 0;
    $('jjCatalog').innerHTML = b.chapters.map(function (c, i) { return '<div class="jj-chapter-row" onclick="JJ.gotoChapter(' + i + ')"><span>' + esc(c) + '</span></div>'; }).join('');
    if (b.id) { state.progress[b.id] = Math.max(state.progress[b.id] || 0, Math.round((readIdx + 1) / b.chapters.length * 100)); save(); }
  }

  var stack = [];
  function show(page) {
    document.querySelectorAll('.jj-page').forEach(function (p) { p.classList.toggle('active', p.getAttribute('data-page') === page); });
    var isMain = ['store', 'category', 'shelf', 'mine'].indexOf(page) >= 0;
    $('jjTabbar').style.display = isMain ? '' : 'none';
    if (isMain) document.querySelectorAll('.jj-tab').forEach(function (t) { t.classList.toggle('on', t.getAttribute('data-tab') === page); });
    if (page === 'shelf') renderShelf();
    if (page === 'detail') renderDetail();
    if (page === 'search') renderSearchResults(($('jjSearchInput') || {}).value || '');
  }

  window.JJ = {
    tab: function (p) { stack = []; show(p); },
    go: function (p) { stack.push(document.querySelector('.jj-page.active') ? document.querySelector('.jj-page.active').getAttribute('data-page') : 'store'); show(p); },
    back: function () { var p = stack.pop(); show(p || 'store'); },
    toast: toast,
    category: function (name) {
      var res = BOOKS.filter(function (b) { return b.cat === name || (name === '完结' || name === '新书' || name === '排行'); });
      if (!res.length) res = BOOKS;
      toast(name + ' · 共 ' + res.length + ' 部作品');
      $('jjDetailBody').innerHTML = '<div class="jj-rank" style="margin:12px 0">' + res.map(rankRowHTML).join('') + '</div>';
      $('jjShelfBtn').style.display = 'none';
      JJ.go('detail');
    },
    openBook: function (id) { curBook = book(id); $('jjShelfBtn').style.display = ''; JJ.go('detail'); },
    toggleShelf: function () {
      if (!curBook) return;
      if (state.shelf[curBook.id]) { delete state.shelf[curBook.id]; toast('已从书架移除'); } else { state.shelf[curBook.id] = 1; toast('已加入书架'); }
      save(); renderDetail();
    },
    startRead: function (idx) { if (!curBook) return; readIdx = idx || 0; $('jjReader').classList.add('show'); renderReader(); },
    closeReader: function () { $('jjReader').classList.remove('show'); $('jjCatalog').classList.remove('show'); renderShelf(); },
    prevChapter: function () { if (readIdx > 0) { readIdx--; renderReader(); } else toast('已是第一章'); },
    nextChapter: function () { if (curBook && readIdx < curBook.chapters.length - 1) { readIdx++; renderReader(); } else toast('已是最新章节'); },
    gotoChapter: function (i) { readIdx = i; $('jjCatalog').classList.remove('show'); renderReader(); },
    toggleCatalog: function () { $('jjCatalog').classList.toggle('show'); },
    toggleNight: function () { state.night = !state.night; save(); applyReaderTheme(); toast(state.night ? '已切换夜间模式' : '已切换日间模式'); },
    readSetting: function () { state.fontSize = state.fontSize >= 24 ? 16 : state.fontSize + 2; save(); applyReaderTheme(); toast('字号：' + state.fontSize + 'px'); },
    searchWord: function (w) { var inp = $('jjSearchInput'); if (inp) inp.value = w; renderSearchResults(w); },
    doSearch: function () { renderSearchResults(($('jjSearchInput') || {}).value || ''); }
  };

  function boot() {
    renderBanner(); renderKing(); renderHome(); renderCategory(); renderSearchResults(''); renderPersona();
    show('store');
    window.addEventListener('qq-profile-change', renderPersona);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
