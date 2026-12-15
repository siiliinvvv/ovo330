/* QQ频道 · 高保真复刻版 (EPhone 内嵌 App) */
(function () {
  'use strict';
  var KEY = 'ovo330_qqchannel_v1';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  var COLORS = ['#3b6cff', '#7c5cff', '#ff7a45', '#12b8a6', '#e0457b', '#f5a623', '#5b7083', '#00b8d9'];
  function hcolor(s) { var h = 0; String(s).split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return COLORS[h % COLORS.length]; }

  var CATS = ['推荐', '游戏', '动漫', '学习', '影视', '音乐', '运动', '生活'];

  var CHANNELS = [
    { id: 'c1', name: '原神玩家交流频道', cat: '游戏', emoji: '🎮', members: '128.6万', desc: '原神攻略、组队、同人创作，旅行者集合！', joined: true, unread: 5,
      subs: ['公告', '闲聊灌水', '攻略讨论', '同人创作'],
      posts: [
        { u: '旅行者A', title: '3.8版本新角色强度分析', text: '新角色培养和队伍搭配分享，欢迎讨论～', likes: 128, cmts: 34, time: '10分钟前' },
        { u: '风起地', title: '找个大佬带打周本', text: '萌新求带，世界等级8，在线时间晚上8-10点。', likes: 12, cmts: 20, time: '1小时前' },
        { u: '派蒙', title: '今日份 Emergency Food', text: '前面的区域以后再来探索吧！', likes: 256, cmts: 45, time: '3小时前' }
      ] },
    { id: 'c2', name: '考研互助频道', cat: '学习', emoji: '📚', members: '45.2万', desc: '考研资料、经验分享、打卡监督，一起上岸！', joined: true, unread: 2,
      subs: ['公告', '每日打卡', '资料分享', '经验交流'],
      posts: [
        { u: '上岸小组长', title: '冲刺阶段复习计划模板', text: '分享一份最后30天的复习计划，需要的同学自取。', likes: 89, cmts: 18, time: '30分钟前' },
        { u: '考研er', title: '今天也完成打卡啦！', text: '英语阅读2篇 + 数学真题一套，坚持就是胜利💪', likes: 45, cmts: 12, time: '2小时前' }
      ] },
    { id: 'c3', name: '动漫新番讨论', cat: '动漫', emoji: '🌸', members: '86.3万', desc: '新番吐槽、番剧推荐、漫展交友。', joined: true, unread: 0,
      subs: ['公告', '新番讨论', '番剧推荐', '漫展同好'],
      posts: [
        { u: '二次元', title: '本季度新番个人排名', text: '看完十几部新番，说说我最推荐的5部。', likes: 176, cmts: 52, time: '5小时前' },
        { u: '番剧控', title: '有人一起去看漫展吗？', text: '周末上海CP展，找个搭子一起逛～', likes: 33, cmts: 27, time: '昨天' }
      ] },
    { id: 'c4', name: '王者荣耀开黑', cat: '游戏', emoji: '⚔️', members: '203.1万', desc: '组队开黑、战绩分享、英雄攻略。', joined: false, unread: 0,
      subs: ['公告', '组队开黑', '攻略', '战绩秀'],
      posts: [{ u: '王者玩家', title: '新赛季上分技巧', text: '分享几个冷门但好用的上分英雄。', likes: 98, cmts: 41, time: '1小时前' }] },
    { id: 'c5', name: '影视资源共享', cat: '影视', emoji: '🎬', members: '67.8万', desc: '好片推荐、观影讨论、影视资讯。', joined: false, unread: 0,
      subs: ['公告', '好片推荐', '观影讨论'],
      posts: [{ u: '影迷', title: '近期值得去的院线电影', text: '这个月几部新片都不错，推荐一下。', likes: 64, cmts: 19, time: '3小时前' }] },
    { id: 'c6', name: '健身打卡频道', cat: '运动', emoji: '🏃', members: '32.4万', desc: '健身打卡、训练计划、饮食建议。', joined: false, unread: 0,
      subs: ['公告', '每日打卡', '训练计划'],
      posts: [{ u: '健身达人', title: '家庭健身入门计划', text: '无需器械，在家也能练出好身材。', likes: 211, cmts: 38, time: '昨天' }] },
    { id: 'c7', name: '夜聊音乐电台', cat: '音乐', emoji: '🎵', members: '18.9万', desc: '深夜歌单、音乐分享、听歌识曲。', joined: false, unread: 0,
      subs: ['公告', '歌单分享', '深夜点歌'],
      posts: [{ u: '电台主持人', title: '今晚的深夜歌单', text: '适合睡前听的十首歌，愿你有个好梦。', likes: 143, cmts: 26, time: '2小时前' }] },
    { id: 'c8', name: '生活好物分享', cat: '生活', emoji: '🛍️', members: '91.5万', desc: '好物测评、购物攻略、省钱技巧。', joined: false, unread: 0,
      subs: ['公告', '好物测评', '购物攻略'],
      posts: [{ u: '种草达人', title: '双十二必买清单', text: '整理了一份实用好物清单，仅供参考。', likes: 187, cmts: 63, time: '4小时前' }] }
  ];

  var state = load();
  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && Array.isArray(s.channels)) return s; } catch (e) {}
    return { channels: JSON.parse(JSON.stringify(CHANNELS)), myPosts: [] };
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function ch(id) { return state.channels.filter(function (c) { return c.id === id; })[0]; }

  var curChannelId = null, curCat = '推荐', stack = [];

  function toast(msg) { var t = $('qcToast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('show'); }, 1800); }
  function avatarHTML(name) { return '<div class="qc-post-avatar" style="background:' + hcolor(name) + '">' + esc(name.charAt(0)) + '</div>'; }

  function channelRowHTML(c, showJoin) {
    return '<div class="qc-channel-item" onclick="QC.openChannel(\'' + c.id + '\')">' +
      '<div class="qc-logo" style="background:' + hcolor(c.name) + '">' + c.emoji + '</div>' +
      '<div class="qc-channel-main"><b>' + esc(c.name) + '</b><small>' + esc(c.desc) + '</small></div>' +
      (c.unread ? '<span class="qc-unread">' + c.unread + '</span>' : '') +
      '<span class="qc-member">' + esc(c.members) + '人</span>' +
      (showJoin ? '<span class="qc-join ' + (c.joined ? 'joined' : '') + '" onclick="event.stopPropagation();QC.toggleJoin(\'' + c.id + '\')">' + (c.joined ? '已加入' : '加入') + '</span>' : '') +
      '</div>';
  }

  function renderMyChannels() {
    var mine = state.channels.filter(function (c) { return c.joined; });
    $('qcMyChannels').innerHTML = mine.length ? mine.map(function (c) { return channelRowHTML(c, false); }).join('') : '<div style="text-align:center;color:#aaa;padding:50px 0;font-size:13px">还没有加入频道，去发现看看吧～</div>';
  }

  function renderCats() {
    $('qcCats').innerHTML = CATS.map(function (c) { return '<div class="qc-chip ' + (c === curCat ? 'on' : '') + '" onclick="QC.cat(\'' + c + '\')">' + c + '</div>'; }).join('');
  }

  function renderDiscover() {
    var list = curCat === '推荐' ? state.channels : state.channels.filter(function (c) { return c.cat === curCat; });
    $('qcDiscoverList').innerHTML = list.length ? list.map(function (c) { return channelRowHTML(c, true); }).join('') : '<div style="text-align:center;color:#aaa;padding:40px 0;font-size:13px">该分类暂无频道</div>';
  }

  function renderChannel() {
    var c = ch(curChannelId); if (!c) return;
    $('qcHero').innerHTML = '<div class="qc-hero-row"><div class="qc-logo">' + c.emoji + '</div><div class="qc-hero-info"><b>' + esc(c.name) + '</b><small>' + esc(c.members) + ' 成员 · ' + esc(c.desc) + '</small></div><span class="qc-hero-btn" onclick="QC.toggleJoin(\'' + c.id + '\')">' + (c.joined ? '已加入 ✓' : '+ 加入频道') + '</span></div>';
    $('qcSubWrap').innerHTML = c.subs.map(function (s, i) { return '<span class="qc-sub ' + (i === 0 ? 'on' : '') + '" onclick="QC.sub(\'' + esc(s) + '\')">' + esc(s) + '</span>'; }).join('');
    var posts = c.posts.slice();
    (state.myPosts || []).filter(function (p) { return p.channelId === c.id; }).forEach(function (p) { posts.unshift(p); });
    $('qcPosts').innerHTML = posts.map(function (p) {
      return '<div class="qc-post" onclick="QC.toast(\'打开帖子详情\')"><div class="qc-post-head">' + avatarHTML(p.u) + '<div class="qc-post-user"><b>' + esc(p.u) + '</b><small>' + esc(p.time || '刚刚') + '</small></div></div>' +
        (p.title ? '<div class="qc-post-title">' + esc(p.title) + '</div>' : '') +
        '<div class="qc-post-text">' + esc(p.text) + '</div>' +
        '<div class="qc-post-foot"><span onclick="event.stopPropagation();QC.like(\'' + esc(p.title || p.text.slice(0,6)) + '\')">👍 ' + (p.likes || 0) + '</span><span>💬 ' + (p.cmts || 0) + '</span><span onclick="event.stopPropagation();QC.toast(\'已分享\')">分享</span></div></div>';
    }).join('');
  }

  function renderMessages() {
    var msgs = [
      { n: '原神玩家交流频道', t: '旅行者A：3.8版本新角色强度分析', unread: 5, emoji: '🎮' },
      { n: '考研互助频道', t: '上岸小组长：冲刺阶段复习计划', unread: 2, emoji: '📚' },
      { n: '系统通知', t: '欢迎使用QQ频道，发现你的兴趣圈', unread: 0, emoji: '🔔' }
    ];
    $('qcMessages').innerHTML = msgs.map(function (m) {
      return '<div class="qc-channel-item" onclick="QC.toast(\'打开消息\')"><div class="qc-logo" style="background:' + hcolor(m.n) + '">' + m.emoji + '</div><div class="qc-channel-main"><b>' + esc(m.n) + '</b><small>' + esc(m.t) + '</small></div>' + (m.unread ? '<span class="qc-unread">' + m.unread + '</span>' : '') + '</div>';
    }).join('');
  }

  function persona() {
    try {
      var p = JSON.parse(localStorage.getItem('ovo330_qq_profile_v1') || 'null');
      if (p && p.personas && p.personas.length) {
        var a = p.personas.filter(function (x) { return x.id === p.activeId; })[0] || p.personas[0];
        return { name: a.name || 'QQ用户', avatar: a.avatar || '', persona: a.persona || '' };
      }
    } catch (e) {}
    return { name: 'QQ用户', avatar: '', persona: '' };
  }
  function renderProfile() {
    var p = persona(), ch = (p.name || '频').trim().charAt(0) || '频';
    var av = $('qcMeAvatar'); if (av) { if (p.avatar) av.innerHTML = '<img src="' + esc(p.avatar) + '" alt="">'; else av.textContent = ch; }
    if ($('qcMeName')) $('qcMeName').textContent = p.name;
    if ($('qcMePersona')) $('qcMePersona').textContent = p.persona ? (String(p.persona).slice(0, 24) + (String(p.persona).length > 24 ? '…' : '')) : '点击关联 QQ 主页人设';
    var joined = state.channels.filter(function (c) { return c.joined; }).length;
    if ($('qcJoinedCount')) $('qcJoinedCount').textContent = joined;
    if ($('qcPostCount')) $('qcPostCount').textContent = (state.myPosts || []).length;
    if ($('qcMyCountExtra')) $('qcMyCountExtra').textContent = joined + ' 个 ›';
  }

  function show(page) {
    document.querySelectorAll('.qc-page').forEach(function (p) { p.classList.toggle('active', p.getAttribute('data-page') === page); });
    var isMain = ['mine-channels', 'discover', 'messages', 'profile'].indexOf(page) >= 0;
    $('qcTabbar').style.display = isMain ? '' : 'none';
    if (isMain) document.querySelectorAll('.qc-tab').forEach(function (t) { t.classList.toggle('on', t.getAttribute('data-tab') === page); });
    if (page === 'mine-channels') renderMyChannels();
    if (page === 'discover') { renderCats(); renderDiscover(); }
    if (page === 'channel') renderChannel();
    if (page === 'messages') renderMessages();
    if (page === 'profile') renderProfile();
  }

  window.QC = {
    tab: function (p) { stack = []; show(p); },
    go: function (p) { var a = document.querySelector('.qc-page.active'); stack.push(a ? a.getAttribute('data-page') : 'mine-channels'); show(p); },
    back: function () { var p = stack.pop() || 'mine-channels'; show(p); },
    toast: toast,
    cat: function (c) { curCat = c; renderCats(); renderDiscover(); },
    openChannel: function (id) { curChannelId = id; var c = ch(id); if (c && c.unread) { c.unread = 0; save(); } QC.go('channel'); },
    toggleJoin: function (id) {
      var c = ch(id); if (!c) return;
      c.joined = !c.joined; save(); toast(c.joined ? '已加入频道' : '已退出频道');
      renderMyChannels(); renderDiscover(); renderChannel();
    },
    sub: function (s) { document.querySelectorAll('#qcSubWrap .qc-sub').forEach(function (e) { e.classList.toggle('on', e.textContent === s); }); toast('切换到「' + s + '」'); },
    like: function (key) { toast('👍 已点赞'); },
    publish: function () {
      var title = $('qcPostTitle').value.trim(), body = $('qcPostBody').value.trim();
      if (!body) { toast('请输入内容'); return; }
      var p = persona();
      (state.myPosts = state.myPosts || []).unshift({ channelId: curChannelId, u: p.name, title: title, text: body, likes: 0, cmts: 0, time: '刚刚' });
      save(); $('qcPostTitle').value = ''; $('qcPostBody').value = ''; toast('帖子发布成功'); stack.pop(); show('channel');
    },
    createChannel: function () {
      var name = $('qcNewChannelName').value.trim(), desc = $('qcNewChannelDesc').value.trim();
      if (!name) { toast('请输入频道名称'); return; }
      var id = 'c' + Date.now();
      state.channels.unshift({ id: id, name: name, cat: '生活', emoji: '📢', members: '1', desc: desc || '新创建的频道', joined: true, unread: 0, subs: ['公告', '闲聊'], posts: [] });
      save(); $('qcNewChannelName').value = ''; $('qcNewChannelDesc').value = ''; toast('频道创建成功'); stack.pop(); show('mine-channels');
    }
  };

  window.qqchannelRefresh = function () { renderMyChannels(); };

  function boot() { show('mine-channels'); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
