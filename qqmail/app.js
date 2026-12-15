/* QQ邮箱 · 高保真复刻版 (EPhone 内嵌 App) */
(function () {
  'use strict';
  var KEY = 'ovo330_qqmail_v1';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  var COLORS = ['#1478ff', '#7c5cff', '#ff7a45', '#12b8a6', '#e0457b', '#5b7083', '#f5a623', '#3f51b5'];
  function hcolor(s) { var h = 0; String(s).split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return COLORS[h % COLORS.length]; }

  var SEED = [
    { id: 'm1', folder: 'inbox', from: '微信支付', addr: 'notify@weixin.qq.com', subject: '微信支付账单提醒', body: '您的微信支付账户于今日完成一笔交易。\n\n交易金额：¥128.00\n商户：盒马鲜生\n\n如需查看详情，请登录微信支付。', time: '09:42', unread: true, star: false, attach: false },
    { id: 'm2', folder: 'inbox', from: 'GitHub', addr: 'noreply@github.com', subject: '[ovo330] Your pull request was merged', body: 'Hi there,\n\nYour pull request #42 has been merged into the main branch.\n\nThanks for your contribution!\n\n— The GitHub Team', time: '昨天', unread: true, star: true, attach: false },
    { id: 'm3', folder: 'inbox', from: '腾讯视频VIP', addr: 'vip@v.qq.com', subject: '您的会员即将到期，续费享 5 折', body: '尊敬的腾讯视频VIP用户：\n\n您的会员服务将于 3 天后到期。现在续费可享限时 5 折优惠，继续畅享海量高清影视内容。', time: '昨天', unread: false, star: false, attach: true },
    { id: 'm4', folder: 'inbox', from: '张三', addr: 'zhangsan@qq.com', subject: '周末聚餐，你来不来？', body: '嘿，好久不见！\n\n这周六晚上我们几个老同学约了个饭局，地点在国贸那边，你有空的话一起来啊。\n\n对了，能不能帮我把上次那份资料也带过来？多谢！\n\n— 张三', time: '周一', unread: false, star: true, attach: false },
    { id: 'm5', folder: 'inbox', from: '知乎', addr: 'daily@zhihu.com', subject: '知乎日报 · 今日精选', body: '今日精选：\n\n1. 为什么很多人觉得时间越过越快？\n2. 如何评价最近的科技新品发布？\n3. 有哪些提升幸福感的小习惯？\n\n点击阅读完整内容。', time: '周一', unread: false, star: false, attach: false },
    { id: 'm6', folder: 'inbox', from: '阿里云', addr: 'notice@aliyun.com', subject: '云服务器续费成功通知', body: '您的云服务器实例已成功续费。\n\n实例 ID：i-bp1xxxxx\n续费时长：12 个月\n到期时间：2027-12-15\n\n感谢您的使用。', time: '12-10', unread: false, star: false, attach: true },
    { id: 'm7', folder: 'sent', from: '我', addr: '1224551598@qq.com', subject: 'Re: 项目资料确认', body: '你好，资料已经收到，没问题。我这边会在本周五之前提交最终版本。\n\n谢谢！', time: '12-09', unread: false, star: false, attach: true },
    { id: 'm8', folder: 'sent', from: '我', addr: '1224551598@qq.com', subject: '会议纪要（12月8日）', body: '各位好：\n\n附件是昨天会议的纪要，请查收。如有遗漏请回复补充。\n\n— 我', time: '12-08', unread: false, star: false, attach: true },
    { id: 'm9', folder: 'draft', from: '我', addr: '1224551598@qq.com', subject: '（草稿）请假申请', body: '领导您好，我想申请下周三请假一天，原因是……', time: '12-07', unread: false, star: false, attach: false },
    { id: 'm10', folder: 'trash', from: '广告推广', addr: 'promo@spam.com', subject: '🎉 恭喜您中奖了！', body: '恭喜您获得一等奖！请点击链接领取您的奖金……（此邮件已归入垃圾箱）', time: '12-05', unread: false, star: false, attach: false }
  ];

  var state = load();
  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && Array.isArray(s.mails)) return s; } catch (e) {}
    return { mails: JSON.parse(JSON.stringify(SEED)) };
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  var FOLDERS = [
    { id: 'inbox', name: '收件箱', icon: '📥' }, { id: 'star', name: '星标', icon: '⭐' },
    { id: 'sent', name: '已发送', icon: '📤' }, { id: 'draft', name: '草稿箱', icon: '📝' },
    { id: 'trash', name: '垃圾箱', icon: '🗑️' }
  ];
  var curFolder = 'inbox', curMailId = null, stack = [];

  function toast(msg) { var t = $('qmToast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('show'); }, 1800); }
  function unreadCount() { return state.mails.filter(function (m) { return m.folder === 'inbox' && m.unread; }).length; }
  function folderMails(f) {
    if (f === 'star') return state.mails.filter(function (m) { return m.star && m.folder !== 'trash'; });
    return state.mails.filter(function (m) { return m.folder === f; });
  }

  function renderFolders() {
    $('qmFolders').innerHTML = FOLDERS.map(function (f) {
      var n = f.id === 'inbox' ? unreadCount() : 0;
      return '<div class="qm-folder ' + (f.id === curFolder ? 'on' : '') + '" onclick="QM.folder(\'' + f.id + '\')">' + f.icon + ' ' + f.name + (n ? ' <span class="n">' + n + '</span>' : '') + '</div>';
    }).join('');
  }

  function renderList() {
    var mails = folderMails(curFolder);
    if (!mails.length) { $('qmMailList').innerHTML = '<div class="qm-empty"><span class="e">📭</span>这里还没有邮件</div>'; renderFolders(); return; }
    $('qmMailList').innerHTML = mails.map(function (m) {
      return '<div class="qm-mail-item ' + (m.unread ? 'unread' : '') + '" onclick="QM.openMail(\'' + m.id + '\')">' +
        '<div class="qm-avatar" style="background:' + hcolor(m.from) + '">' + esc(m.from.charAt(0)) + '</div>' +
        '<div class="qm-mail-main"><div class="qm-mail-top"><span class="qm-mail-from">' + esc(m.from) + '</span><span class="qm-mail-time">' + esc(m.time) + '</span></div>' +
        '<div class="qm-mail-subj">' + (m.star ? '<span class="qm-star">⭐</span> ' : '') + esc(m.subject) + (m.attach ? ' <span class="qm-attach">📎</span>' : '') + '</div>' +
        '<div class="qm-mail-prev">' + esc(m.body.split('\n')[0].slice(0, 40)) + '</div></div>' +
        (m.unread ? '<span class="qm-unread-dot"></span>' : '') + '</div>';
    }).join('');
    renderFolders();
  }

  function renderDetail() {
    var m = state.mails.filter(function (x) { return x.id === curMailId; })[0]; if (!m) return;
    $('qmStarIco').textContent = m.star ? '🌟' : '⭐';
    $('qmDetailBody').innerHTML =
      '<div class="qm-detail-subj">' + esc(m.subject) + '</div>' +
      '<div class="qm-detail-meta"><div class="qm-avatar" style="background:' + hcolor(m.from) + '">' + esc(m.from.charAt(0)) + '</div>' +
      '<div class="qm-info"><div class="nm">' + esc(m.from) + '</div><div class="mail">' + esc(m.addr) + '</div></div><div class="tm">' + esc(m.time) + '</div></div>' +
      '<div class="qm-detail-body">' + esc(m.body).replace(/\n/g, '<br>') + '</div>';
  }

  function renderContacts() {
    var seen = {}, list = [];
    state.mails.forEach(function (m) { if (!seen[m.addr] && m.from !== '我') { seen[m.addr] = 1; list.push(m); } });
    $('qmContactList').innerHTML = list.map(function (m) {
      return '<div class="qm-contact" onclick="QM.composeTo(\'' + esc(m.addr) + '\')"><div class="qm-avatar" style="background:' + hcolor(m.from) + '">' + esc(m.from.charAt(0)) + '</div><div class="qm-info"><b>' + esc(m.from) + '</b><small>' + esc(m.addr) + '</small></div></div>';
    }).join('');
  }

  function show(page) {
    document.querySelectorAll('.qm-page').forEach(function (p) { p.classList.toggle('active', p.getAttribute('data-page') === page); });
    if (page === 'list') renderList();
    if (page === 'detail') renderDetail();
    if (page === 'contacts') renderContacts();
  }

  window.QM = {
    folder: function (f) { curFolder = f; show('list'); },
    openMail: function (id) {
      var m = state.mails.filter(function (x) { return x.id === id; })[0]; if (!m) return;
      curMailId = id;
      if (m.unread) { m.unread = false; save(); }
      stack.push('list');
      show('detail');
    },
    back: function () { var p = stack.pop() || 'list'; show(p); },
    go: function (p) { stack.push('list'); show(p); },
    toggleStar: function () { var m = state.mails.filter(function (x) { return x.id === curMailId; })[0]; if (m) { m.star = !m.star; save(); renderDetail(); toast(m.star ? '已加星标' : '已取消星标'); } },
    deleteCurrent: function () {
      var m = state.mails.filter(function (x) { return x.id === curMailId; })[0];
      if (m) { m.folder = 'trash'; save(); toast('已移至垃圾箱'); stack = []; show('list'); }
    },
    reply: function () {
      var m = state.mails.filter(function (x) { return x.id === curMailId; })[0]; if (!m) return;
      $('qmTo').value = m.addr; $('qmSubject').value = 'Re: ' + m.subject.replace(/^Re:\s*/, ''); $('qmBody').value = '\n\n---------- 原邮件 ----------\n' + m.body.split('\n')[0];
      stack.push('detail'); show('compose');
    },
    forward: function () {
      var m = state.mails.filter(function (x) { return x.id === curMailId; })[0]; if (!m) return;
      $('qmTo').value = ''; $('qmSubject').value = 'Fwd: ' + m.subject.replace(/^Fwd:\s*/, ''); $('qmBody').value = '\n\n---------- 转发邮件 ----------\n' + m.body;
      stack.push('detail'); show('compose');
    },
    composeTo: function (addr) { $('qmTo').value = addr; $('qmSubject').value = ''; $('qmBody').value = ''; stack.push('list'); show('compose'); },
    send: function () {
      var to = $('qmTo').value.trim(), subj = $('qmSubject').value.trim(), body = $('qmBody').value.trim();
      if (!to) { toast('请填写收件人'); return; }
      state.mails.unshift({ id: 'm' + Date.now(), folder: 'sent', from: '我', addr: '1224551598@qq.com', to: to, subject: subj || '(无主题)', body: body || '(无正文)', time: '刚刚', unread: false, star: false, attach: false });
      save(); toast('邮件已发送'); $('qmTo').value = ''; $('qmSubject').value = ''; $('qmBody').value = ''; stack = []; curFolder = 'sent'; show('list');
    },
    doSearch: function () {
      var kw = $('qmSearchInput').value.trim();
      var res = kw ? state.mails.filter(function (m) { return (m.from + m.subject + m.body + m.addr).indexOf(kw) >= 0; }) : [];
      $('qmSearchBody').innerHTML = res.length ? res.map(function (m) {
        return '<div class="qm-mail-item" onclick="QM.openMail(\'' + m.id + '\')"><div class="qm-avatar" style="background:' + hcolor(m.from) + '">' + esc(m.from.charAt(0)) + '</div><div class="qm-mail-main"><div class="qm-mail-top"><span class="qm-mail-from">' + esc(m.from) + '</span><span class="qm-mail-time">' + esc(m.time) + '</span></div><div class="qm-mail-subj">' + esc(m.subject) + '</div><div class="qm-mail-prev">' + esc(m.body.split('\n')[0].slice(0, 40)) + '</div></div></div>';
      }).join('') : (kw ? '<div class="qm-empty"><span class="e">🔍</span>没有找到相关邮件</div>' : '<div class="qm-empty"><span class="e">🔍</span>输入关键词搜索邮件</div>');
    },
    toast: toast
  };

  // 对外：由 QQ 动态邮箱入口调用（父页面 bridge 负责显示）
  window.qqmailRefresh = function () { renderList(); };

  function boot() {
    var acc = $('qmAccount'); if (acc) acc.textContent = '1224551598@qq.com';
    show('list');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
