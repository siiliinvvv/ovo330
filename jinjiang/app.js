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
  function grad(i) { if (i < 0) i = 0; var p = PALETTES[i % PALETTES.length]; return 'linear-gradient(135deg,' + p[0] + ',' + p[1] + ')'; }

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
    var def = { shelf: { b1: 1, b3: 2 }, progress: { b1: 40, b3: 65 }, night: false, fontSize: 18, works: [], drafts: [], writeSettings: { url: '', key: '', model: '' } };
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && typeof s === 'object') {
        for (var k in def) if (!(k in s)) s[k] = def[k];
        if (!Array.isArray(s.works)) s.works = [];
        if (!Array.isArray(s.drafts)) s.drafts = [];
        if (!s.writeSettings) s.writeSettings = def.writeSettings;
        return s;
      }
    } catch (e) {}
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
    var custom = b.chapterTexts && b.chapterTexts[readIdx];
    var body;
    if (custom) {
      body = '<h2>' + esc(b.chapters[readIdx]) + '</h2>' + String(custom).split(/\n+/).filter(Boolean).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
    } else {
      body = '<h2>' + esc(b.chapters[readIdx]) + '</h2>' + paras.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '<p>' + esc(paras[0]) + '</p><p>' + esc(paras[3]) + '</p>';
    }
    $('jjReaderBody').innerHTML = body;
    $('jjReaderBody').scrollTop = 0;
    $('jjCatalog').innerHTML = b.chapters.map(function (c, i) { return '<div class="jj-chapter-row" onclick="JJ.gotoChapter(' + i + ')"><span>' + esc(c) + '</span></div>'; }).join('');
    if (b.id) { state.progress[b.id] = Math.max(state.progress[b.id] || 0, Math.round((readIdx + 1) / b.chapters.length * 100)); save(); }
  }

  /* ==================== 创作中心（复刻番茄创作流程 · 晋江风格） ==================== */
  var WRITE_GENRES = ['古言', '现言', '幻言', '纯爱', '悬疑', '科幻', '同人', '轻小说'];
  var TROPE_PRESETS = ['先婚后爱', '破镜重圆', '追妻火葬场', '穿书', '暗恋成真', '强取豪夺', '种田', '无限流'];
  var writeCfg = { mode: 'free', genre: '古言', trope: '', count: 2, wtab: 'works' };
  var lastResults = [];

  function renderWriteSetup() {
    var g = $('jjWriteGenres');
    if (g) g.innerHTML = WRITE_GENRES.map(function (x) {
      return '<span class="' + (x === writeCfg.genre ? 'on' : '') + '" onclick="JJ.writeGenre(\'' + x + '\')">' + esc(x) + '</span>';
    }).join('');
    var tp = $('jjWriteTropePresets');
    if (tp) tp.innerHTML = TROPE_PRESETS.map(function (x) {
      return '<span onclick="JJ.writeTropePreset(\'' + x + '\')">' + esc(x) + '</span>';
    }).join('');
    var c = $('jjWriteCount');
    if (c) { c.value = writeCfg.count; var v = $('jjWriteCountVal'); if (v) v.textContent = writeCfg.count; }
  }

  function renderWriteList() {
    var el = $('jjWriteList'); if (!el) return;
    var list = writeCfg.wtab === 'drafts' ? state.drafts : state.works;
    if (!list.length) {
      el.innerHTML = '<div class="jj-w-empty"><span class="e">📝</span>' +
        (writeCfg.wtab === 'drafts' ? '草稿箱还是空的<br>创作中的作品会自动存到这里' : '还没有作品<br>点下方按钮开始你的第一部作品') + '</div>';
      return;
    }
    el.innerHTML = list.map(function (w, i) {
      var isDraft = writeCfg.wtab === 'drafts';
      return '<div class="jj-work"><div class="jj-work-cover" style="background:' + grad(i) + '">' + esc((w.title || '作').charAt(0)) + '</div>' +
        '<div class="jj-work-main"><b>' + esc(w.title || '未命名作品') + '</b>' +
        '<div class="meta">' + esc(w.genre || '未知频道') + ' · ' + esc(w.author || persona().name) + ' · ' + esc(w.status || '连载中') + '</div>' +
        '<div class="syn">' + esc(w.synopsis || '暂无文案') + '</div>' +
        '<div class="jj-work-acts">' +
        '<span onclick="JJ.readWork(' + i + ')">阅读</span>' +
        (isDraft ? '<span onclick="JJ.publishDraft(' + i + ')">发布</span>' : '<span onclick="JJ.updateWork(' + i + ')">续写更新</span>') +
        '<span class="del" onclick="JJ.deleteWork(' + i + ')">删除</span>' +
        '</div></div></div>';
    }).join('');
  }

  function renderWriteSettings() {
    var s = state.writeSettings || {};
    if ($('jjSetUrl')) $('jjSetUrl').value = s.url || '';
    if ($('jjSetKey')) $('jjSetKey').value = s.key || '';
    if ($('jjSetModel')) $('jjSetModel').value = s.model || '';
  }

  // 内置离线灵感引擎：无网络/未配置 API 时也能生成像样的作品
  function offlineGenerate(cfg) {
    var theTrope = cfg.trope || '命运交错的重逢';
    var titles = ['《' + cfg.genre + '·' +theTrope.slice(0, 4) + '》', '《一遇' + cfg.genre + '误终身》', '《' + cfg.genre + '手札》', '《此间' + cfg.genre + '》', '《风月无边》', '《长夜将明》'];
    var openers = [
      '那一年，春日的雨下得格外绵长。她站在廊下，看他踏雨而来，衣角微湿，眉眼却亮得像藏了整片星河。',
      '所有人都说这段缘分不该开始，可他偏要在这满城风雨里，替她撑起一把伞。',
      '命运的齿轮从那一天悄然转动。她以为只是擦肩，却不曾想，这一别便是半生牵挂。',
      '他记得她最爱这句诗——山有木兮木有枝，心悦君兮君不知。如今，他终于敢让她知晓。'
    ];
    var results = [];
    for (var i = 0; i < cfg.count; i++) {
      var body = [openers[i % openers.length], openers[(i + 1) % openers.length], openers[(i + 2) % openers.length],
        '“若早知今日，我一定会更早遇见你。”他低声说，声音里是藏在岁月里的温柔。',
        '她没有回答，只是轻轻握住他的手。有些答案，不必说出口，彼此都懂。',
        '窗外月色正好，人间烟火温柔。这一刻，仿佛所有的等待都有了归处。'].join('\n');
      results.push({
        id: 'jw_' + Date.now() + '_' + i,
        title: titles[i % titles.length],
        author: persona().name || '晋江作者',
        genre: cfg.genre,
        trope:theTrope,
        synopsis: cfg.genre + ' · ' +theTrope + '。\n一段关于相遇与守护的故事，甜虐交织，HE。\n排雷：无',
        fulltext: body,
        author_words: '第一次写这个题材，希望大家喜欢~ 欢迎在评论区和我互动，你们的催更就是我码字的动力！',
        tags: [cfg.genre, theTrope.slice(0, 4), 'HE', '成长'],
        status: '连载中',
        chapters: ['第一章 初见', '第二章 心动'],
        chapterTexts: { 0: body, 1: '第二日的阳光透过窗棂洒落。他早已等在旧时的路口，手里还提着她爱吃的那家糕点。\n\n“走吧。”他说，“这一次，我们不再分开。”' }
      });
    }
    return results;
  }

  function buildWritePrompt(cfg) {
    var p = persona();
    var charLine = cfg.mode === 'role'
      ? '主角人设参考：' + (p.name || '读者') + '，' + (p.persona || '性格温和的普通人') + '。'
      : '请原创角色，不要使用任何已有现实人物。';
    return '你是晋江文学城的人气作者。请创作 ' + cfg.count + ' 篇彼此独立的短篇言情小说，题材为「' + cfg.genre + '」。\n' +
      charLine + '\n核心设定：' + (cfg.trope || '自由构思一个新颖的设定') + '。\n' +
      '要求：内容健康、情节完整、文笔细腻、甜虐得当、结局指向 HE。每篇包含：吸引人的标题、简介（含看点/梗概/排雷）、600字以上正文、作者有话说、3-4个标签。\n' +
      '只返回一个 JSON 数组，每个对象字段：title, synopsis, fulltext, author_words, tags（字符串数组）。不要输出其它文字。';
  }

  function parseAIWorks(text, cfg) {
    var m = String(text).match(/\[[\s\S]*\]/);
    if (!m) throw new Error('AI 未返回有效 JSON');
    var arr = JSON.parse(m[0]);
    if (!Array.isArray(arr) || !arr.length) throw new Error('AI 返回列表为空');
    return arr.slice(0, cfg.count).map(function (o, i) {
      var fulltext = String(o.fulltext || '暂无正文。');
      return {
        id: 'jw_' + Date.now() + '_' + i,
        title: String(o.title || ('《' + cfg.genre + '新作' + (i + 1) + '》')),
        author: persona().name || '晋江作者',
        genre: cfg.genre,
        trope: cfg.trope || '',
        synopsis: String(o.synopsis || '暂无文案'),
        fulltext: fulltext,
        author_words: String(o.author_words || ''),
        tags: Array.isArray(o.tags) ? o.tags.map(String) : [cfg.genre],
        status: '连载中',
        chapters: ['第一章 初见', '第二章 续章'],
        chapterTexts: { 0: fulltext, 1: '（待续写）' }
      };
    });
  }

  function renderWriteResult(html) {
    var el = $('jjWriteResult');
    if (!el) return;
    el.innerHTML = html;
  }

  function showGenStatus(html) { var el = $('jjWriteResult'); if (el) el.innerHTML = html; }

  function addWorks(list, asDraft) {
    list.forEach(function (w) { (asDraft ? state.drafts : state.works).unshift(w); });
    save();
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
    if (page === 'writeCenter') { renderWriteList(); }
    if (page === 'writeNew') renderWriteSetup();
    if (page === 'writeSettings') renderWriteSettings();
    if (page === 'writeResult') { if (!lastResults.length) renderWriteResult('<div class="jj-gen-status">暂无创作结果</div>'); }
  }

  // 把作品（works/drafts）临时包装成 book 结构，复用详情页与阅读器
  function workAsBook(w) {
    return {
      id: w.id, name: w.title, author: w.author, tags: (w.tags || []).join('·'),
      score: '—', emoji: ((w.title || '作').replace(/[《》]/g, '').charAt(0) || '作'),
      cat: w.genre || '原创', desc: w.synopsis || '', chapters: w.chapters || ['第一章'],
      chapterTexts: w.chapterTexts || {}, _work: true
    };
  }
  function findWork(i) {
    var list = writeCfg.wtab === 'drafts' ? state.drafts : state.works;
    return list[i];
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
    doSearch: function () { renderSearchResults(($('jjSearchInput') || {}).value || ''); },

    /* ---------- 创作中心 ---------- */
    writeTab: function (t) {
      writeCfg.wtab = t;
      document.querySelectorAll('.jj-w-tab').forEach(function (el) { el.classList.toggle('on', el.getAttribute('data-wtab') === t); });
      renderWriteList();
    },
    writeMode: function (m) {
      writeCfg.mode = m;
      document.querySelectorAll('#jjWriteMode .jj-mode-btn').forEach(function (el) { el.classList.toggle('on', el.getAttribute('data-mode') === m); });
    },
    writeGenre: function (g) {
      writeCfg.genre = g;
      document.querySelectorAll('#jjWriteGenres span').forEach(function (el) { el.classList.toggle('on', el.textContent === g); });
    },
    writeTropePreset: function (t) { writeCfg.trope = t; if ($('jjWriteTrope')) $('jjWriteTrope').value = t; },
    saveWriteSettings: function () {
      state.writeSettings = {
        url: ($('jjSetUrl') || {}).value || '',
        key: ($('jjSetKey') || {}).value || '',
        model: ($('jjSetModel') || {}).value || ''
      };
      save(); toast('创作设置已保存'); JJ.back();
    },
    startWrite: function () {
      var cfg = {
        mode: writeCfg.mode,
        genre: writeCfg.genre,
        trope: (($('jjWriteTrope') || {}).value || '').trim(),
        count: Math.max(1, Math.min(6, parseInt(($('jjWriteCount') || {}).value, 10) || 2))
      };
      writeCfg.count = cfg.count;
      JJ.go('writeResult');
      showGenStatus('<div class="jj-gen-status"><div class="spin"></div>AI 正在构思《' + esc(cfg.genre) + '》题材的 ' + cfg.count + ' 篇作品…</div>');
      var s = state.writeSettings || {};
      var doOffline = function (reason) {
        if (reason && reason.indexOf('离线') < 0) toast('AI 接口未就绪，已用内置灵感引擎创作');
        var res = offlineGenerate(cfg);
        addWorks(res, false);
        lastResults = res;
        renderWriteResult(res.map(function (w, i) {
          return '<div class="jj-result-card"><h3>' + (i + 1) + '. ' + esc(w.title) + '</h3>' +
            '<p>' + esc(w.synopsis) + '</p><p style="color:#aaa;font-size:11px">已加入「我的作品」· ' + esc(w.genre) + ' · 作者：' + esc(w.author) + '</p>' +
            '<div class="tags">' + w.tags.map(function (t) { return '<span class="jj-tag">' + esc(t) + '</span>'; }).join('') + '</div></div>';
        }).join('') + '<button class="jj-fab" onclick="JJ.go(\'writeCenter\')">查看我的作品</button>');
      };
      if (!s.url || !s.key) { setTimeout(function () { doOffline(''); }, 600); return; }
      var timer = setTimeout(function () { if (!lastResults.length) doOffline(''); }, 12000);
      fetch(String(s.url).replace(/\/$/, '') + '/chat/completions', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + s.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: s.model || 'gpt-4o-mini', messages: [{ role: 'user', content: buildWritePrompt(cfg) }], temperature: 0.9 })
      }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (data) {
          clearTimeout(timer);
          var text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
          var res = parseAIWorks(text, cfg);
          addWorks(res, false);
          lastResults = res;
          renderWriteResult(res.map(function (w, i) {
            return '<div class="jj-result-card"><h3>' + (i + 1) + '. ' + esc(w.title) + '</h3><p>' + esc(w.synopsis) + '</p>' +
              '<div class="tags">' + w.tags.map(function (t) { return '<span class="jj-tag">' + esc(t) + '</span>'; }).join('') + '</div></div>';
          }).join('') + '<button class="jj-fab" onclick="JJ.go(\'writeCenter\')">查看我的作品</button>');
          toast('创作完成，共 ' + res.length + ' 篇');
        })
        .catch(function (e) { clearTimeout(timer); doOffline(e.message); });
    },
    readWork: function (i) {
      var w = findWork(i); if (!w) return;
      curBook = workAsBook(w); readIdx = 0;
      $('jjShelfBtn').style.display = 'none';
      JJ.go('detail');
    },
    updateWork: function (i) {
      var w = state.works[i]; if (!w) return;
      var next = (w.chapters || []).length + 1;
      var title = next === 2 ? '第二章 续章' : ('第' + next + '章 新篇');
      w.chapters = w.chapters || [];
      w.chapterTexts = w.chapterTexts || {};
      w.chapterTexts[w.chapters.length] = '夜色渐深，故事仍在继续。\n\n他握着她的手，走过一程又一程的风景。前路尚有未知，但只要并肩，便无所畏惧。\n\n“这一章就写到这里。”他在心里默默说道，抬头望向远方渐亮的天光。';
      w.chapters.push(title);
      w.status = '连载中';
      save(); toast('已更新章节：' + title); renderWriteList();
    },
    publishDraft: function (i) {
      var d = state.drafts[i]; if (!d) return;
      d.status = '已发布'; state.works.unshift(d); state.drafts.splice(i, 1);
      save(); toast('草稿已发布'); renderWriteList();
    },
    deleteWork: function (i) {
      var isDraft = writeCfg.wtab === 'drafts';
      var list = isDraft ? state.drafts : state.works;
      if (!list[i]) return;
      list.splice(i, 1); save(); toast('已删除'); renderWriteList();
    }
  };

  function boot() {
    renderBanner(); renderKing(); renderHome(); renderCategory(); renderSearchResults(''); renderPersona();
    show('store');
    window.addEventListener('qq-profile-change', renderPersona);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
