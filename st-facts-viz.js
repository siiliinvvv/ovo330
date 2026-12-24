/* st-facts-viz.js — v2.9.60 · 结构化记忆可视化套件
 * 依赖 st-facts.js（先加载）与 st-facts-ui.js。
 *   ① 记忆图谱与时间线：#stf-viz-screen（主体—关系—客体节点图 / event 时间线 / 体检）
 *   ② 角色状态面板：#stf-state-widget（手机桌面小组件）+ #stf-chat-state-bar（聊天页状态条）
 *   ③ 消息级溯源：AI 回复下方可展开「本轮引用了哪些事实卡」，并识别 [[状态:键=值]] 自动更新状态
 * 全部数据复用 localStorage['ephone-st-facts-v1']，自动纳入现有云备份。
 */
(function () {
  'use strict';
  if (window.__stFactsVizLoaded) return;
  window.__stFactsVizLoaded = true;

  var ROOT = 'stf-viz-screen';
  var ui = { tab: 'graph', roleName: '', type: 'all', node: '' };
  var lastAttachedAt = 0;

  function toast(msg) {
    try { if (typeof window.showToast === 'function') window.showToast(msg); }
    catch (e) { console.log('[st-facts-viz]', msg); }
  }
  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[\s，。！？、；：,.!?;:'"“”‘’()（）\[\]【】\-_~·]+/g, '');
  }
  function short(s, n) {
    var t = String(s == null ? '' : s).trim();
    return t.length > (n || 6) ? t.slice(0, n || 6) + '…' : t;
  }
  function dayKey(ts) {
    var d = new Date(ts || Date.now());
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function fmtTime(ts) {
    if (!ts) return '';
    try { return new Date(ts).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return ''; }
  }
  function activeRole() {
    var st = window.StFacts && window.StFacts._state;
    var c = st && st.activeChat;
    var nm = c ? (c.name || c.originalName || '') : '';
    if (!nm) {
      var chat = document.getElementById('chat-interface-screen');
      var t = document.getElementById('chat-header-title');
      if (chat && chat.classList.contains('active') && t) nm = (t.textContent || '').trim();
    }
    return nm;
  }
  function roles() {
    var list = window.StFacts ? window.StFacts.roleNamesSync() : [];
    var cur = activeRole();
    if (cur && list.indexOf(cur) < 0) list.unshift(cur);
    return list;
  }
  function factHtml(f) {
    var F = window.StFacts;
    return '<b>' + escHtml(f.subject) + '</b>' +
      (f.predicate && f.predicate !== '相关' ? '<span class="stfv-rel">' + escHtml(f.predicate) + '</span>' : ' ') +
      '<b>' + escHtml(f.object) + '</b>' +
      '<div class="stfv-hint">' + escHtml(F.TYPES[f.type] || f.type) + ' · ' +
      escHtml(F.SCOPES[f.scope] || f.scope) + ' · ' + fmtTime(f.createdAt) + '</div>';
  }

  /* ---------------- ① 图谱 / 时间线 / 体检屏幕 ---------------- */

  function buildDOM() {
    if (document.getElementById(ROOT)) return;
    var s = document.createElement('div');
    s.id = ROOT;
    s.className = 'screen';
    s.innerHTML =
      '<div class="header">' +
        '<span class="back-btn" id="stfv-back-btn">‹</span>' +
        '<span>记忆图谱与时间线</span>' +
        '<div class="header-actions"></div>' +
      '</div>' +
      '<div class="stfv-wrap">' +
        '<div class="stfv-tabs" id="stfv-tabs">' +
          '<button class="stfv-tab on" data-tab="graph">关系图谱</button>' +
          '<button class="stfv-tab" data-tab="timeline">事件时间线</button>' +
          '<button class="stfv-tab" data-tab="audit">记忆体检</button>' +
        '</div>' +
        '<div class="stfv-filters" id="stfv-filters">' +
          '<select id="stfv-role"></select>' +
          '<select id="stfv-type"></select>' +
        '</div>' +
        '<div id="stfv-body"></div>' +
      '</div>';
    document.body.appendChild(s);

    // 在结构化记忆页工具栏加一个入口按钮
    var actions = document.querySelector('#st-facts-screen .stf-actions');
    if (actions && !document.getElementById('stfv-entry-btn')) {
      var btn = document.createElement('button');
      btn.className = 'stf-btn';
      btn.id = 'stfv-entry-btn';
      btn.textContent = '图谱与时间线';
      btn.addEventListener('click', function () { open('graph'); });
      actions.insertBefore(btn, actions.firstChild);
    }
  }

  function renderFilters() {
    var rSel = document.getElementById('stfv-role');
    var tSel = document.getElementById('stfv-type');
    if (!rSel || !tSel) return;
    var rs = roles();
    if (ui.roleName && rs.indexOf(ui.roleName) < 0) rs.unshift(ui.roleName);
    rSel.innerHTML = '<option value="">全部角色</option>' + rs.map(function (r) {
      return '<option value="' + escHtml(r) + '"' + (ui.roleName === r ? ' selected' : '') + '>' + escHtml(r) + '</option>';
    }).join('');
    var F = window.StFacts;
    var types = [['all', '全部类型']].concat(Object.keys(F.TYPES).map(function (k) { return [k, F.TYPES[k]]; }));
    tSel.innerHTML = types.map(function (x) {
      return '<option value="' + x[0] + '"' + (ui.type === x[0] ? ' selected' : '') + '>' + x[1] + '</option>';
    }).join('');
  }

  function filteredFacts(opts) {
    opts = opts || {};
    var F = window.StFacts;
    var q = { status: 'active' };
    if (ui.roleName) q.roleName = ui.roleName;
    if (!opts.ignoreType && ui.type !== 'all') q.type = ui.type;
    return F.list(q);
  }

  function renderGraph() {
    var body = document.getElementById('stfv-body');
    var facts = filteredFacts();
    if (!facts.length) {
      body.innerHTML = '<div class="stfv-card stfv-empty">还没有生效的事实卡。<br>先在「结构化记忆」里添加或抽取事实，这里就会长出图谱。</div>';
      return;
    }
    // 统计节点频次，选中心
    var freq = {};
    facts.forEach(function (f) {
      freq[f.subject] = (freq[f.subject] || 0) + 1;
      freq[f.object] = (freq[f.object] || 0) + 1;
    });
    var center = ui.roleName || activeRole() ||
      Object.keys(freq).sort(function (a, b) { return freq[b] - freq[a]; })[0] || facts[0].subject;
    var nodes = {};
    nodes[center] = { label: center, center: true };
    facts.forEach(function (f) {
      [f.subject, f.object].forEach(function (x) {
        if (x && !nodes[x]) nodes[x] = { label: x, center: false };
      });
    });
    var outer = Object.keys(nodes).filter(function (k) { return k !== center; }).slice(0, 12);
    var pos = {};
    pos[center] = { x: 160, y: 160 };
    outer.forEach(function (k, i) {
      var ang = -Math.PI / 2 + (Math.PI * 2 * i) / Math.max(1, outer.length);
      pos[k] = { x: Math.round(160 + Math.cos(ang) * 112), y: Math.round(160 + Math.sin(ang) * 112) };
    });
    var edges = facts.slice(0, 26).filter(function (f) {
      return pos[f.subject] && pos[f.object] && norm(f.subject) !== norm(f.object);
    });
    var svg = '<svg viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="事实关系图谱">';
    edges.forEach(function (f) {
      var a = pos[f.subject], b = pos[f.object];
      svg += '<line class="stfv-edge" x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '"/>';
      if (f.predicate && f.predicate !== '相关') {
        var mx = Math.round((a.x + b.x) / 2), my = Math.round((a.y + b.y) / 2);
        svg += '<text class="stfv-elabel" x="' + mx + '" y="' + my + '" text-anchor="middle">' + escHtml(short(f.predicate, 4)) + '</text>';
      }
    });
    outer.forEach(function (k) {
      var p = pos[k], sel = norm(ui.node) === norm(k) ? ' selected' : '';
      svg += '<g class="stfv-node' + sel + '" data-node="' + escHtml(k) + '">' +
        '<circle cx="' + p.x + '" cy="' + p.y + '" r="25"/>' +
        '<text x="' + p.x + '" y="' + p.y + '" dominant-baseline="central">' + escHtml(short(k, 3)) + '</text></g>';
    });
    svg += '<g class="stfv-node center" data-node="' + escHtml(center) + '">' +
      '<circle cx="160" cy="160" r="30"/>' +
      '<text x="160" y="160" dominant-baseline="central">' + escHtml(short(center, 3)) + '</text></g>';
    svg += '</svg>';

    var target = ui.node || center;
    var related = facts.filter(function (f) {
      return norm(f.subject) === norm(target) || norm(f.object) === norm(target);
    });
    var detail = '<div class="stfv-detail">' +
      '<div class="stfv-hint">点击节点查看相关事实（' + escHtml(target) + ' · ' + related.length + ' 条）</div>' +
      related.slice(0, 30).map(function (f) {
        return '<div class="stfv-item">' + factHtml(f) +
          '<div class="stfv-ops">' +
            '<button class="stfv-op" data-goto="' + f.id + '">跳到会话</button>' +
            '<button class="stfv-op" data-edit="' + f.id + '">编辑</button>' +
            '<button class="stfv-op" data-del="' + f.id + '">删除</button>' +
          '</div></div>';
      }).join('') + '</div>';
    body.innerHTML = '<div class="stfv-card">' +
      '<div class="stfv-svg-wrap">' + svg + '</div>' +
      '<div class="stfv-hint">中心为当前角色；连线为「主体 — 关系 — 客体」，点节点可筛选并跳转会话。</div>' +
      detail + '</div>';
  }

  function scheduleFor(day, roleName) {
    try {
      var h = JSON.parse(localStorage.getItem('ovo330_ls_history_v1') || '{}');
      var arr = h && h[day];
      if (!Array.isArray(arr) || !arr.length) return '';
      var hit = (roleName && arr.filter(function (x) { return x && norm(x.name) === norm(roleName); })[0]) || arr[0];
      if (!hit) return '';
      var st = Array.isArray(hit.stations) ? hit.stations : [];
      var txt = st.map(function (x) {
        return (x.time || '') + ' ' + (x.name || x.title || x.action || '');
      }).filter(Boolean).join(' → ').slice(0, 180);
      return txt ? '当日日程（' + (hit.name || '角色') + '）：' + txt : '';
    } catch (e) { return ''; }
  }

  function renderTimeline() {
    var body = document.getElementById('stfv-body');
    var F = window.StFacts;
    var q = { status: 'active' };
    if (ui.roleName) q.roleName = ui.roleName;
    var all = F.list(q).filter(function (f) { return f.type === 'event' || f.type === 'promise'; });
    all.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    if (!all.length) {
      body.innerHTML = '<div class="stfv-card stfv-empty">还没有事件或约定类事实卡。<br>在「抽取事实」里从聊天记录抽取，或手动添加 type 为「事件 / 约定」的卡片。</div>';
      return;
    }
    var groups = {}, order = [];
    all.forEach(function (f) {
      var d = dayKey(f.createdAt);
      if (!groups[d]) { groups[d] = []; order.push(d); }
      groups[d].push(f);
    });
    var html = '<div class="stfv-hint">按记录日期排序，与生活日程归档并列展示；点「回到那一天」跳回对应会话。</div>';
    order.forEach(function (d) {
      var role = ui.roleName || activeRole() || (groups[d][0].roleName || '');
      var sched = scheduleFor(d, role);
      html += '<div class="stfv-day">' + d + ' · ' + groups[d].length + ' 条</div>';
      if (sched) html += '<div class="stfv-schedule">' + escHtml(sched) + '</div>';
      groups[d].forEach(function (f) {
        html += '<div class="stfv-card stfv-item">' +
          '<div class="stfv-item-head"><div>' + factHtml(f) + '</div>' +
          '<span class="stfv-hint">' + fmtTime(f.createdAt) + '</span></div>' +
          '<div class="stfv-ops">' +
            '<button class="stfv-op" data-goto="' + f.id + '">回到那一天</button>' +
            '<button class="stfv-op" data-edit="' + f.id + '">编辑</button>' +
          '</div></div>';
      });
    });
    body.innerHTML = html;
  }

  function renderAudit() {
    var body = document.getElementById('stfv-body');
    var F = window.StFacts;
    var q = { status: 'active' };
    if (ui.roleName) q.roleName = ui.roleName;
    var all = F.list(q), t = Date.now();
    var issues = { dup: [], low: [], expired: [], zombie: [], scopeconflict: [] };
    var byKey = {}, byScope = {};
    all.forEach(function (f) {
      var k = norm(f.subject) + '|' + norm(f.predicate);
      (byKey[k] = byKey[k] || []).push(f);
      (byScope[k] = byScope[k] || []).push(f);
      if ((f.confidence || 0.8) < 0.6) issues.low.push(f);
      if (f.validUntil && f.validUntil < t) issues.expired.push(f);
      var hit = F.hitInfo(f.id);
      var ageDays = (t - (f.createdAt || t)) / 86400000;
      if (hit.count === 0 && ageDays > 7) issues.zombie.push(f);
      else if (hit.lastAt && (t - hit.lastAt) / 86400000 > 30) issues.zombie.push(f);
    });
    Object.keys(byKey).forEach(function (k) {
      var arr = byKey[k];
      if (arr.length > 1) {
        issues.dup.push(arr[0]);
        var scopes = {};
        arr.forEach(function (f) { scopes[f.scope] = 1; });
        var objs = {};
        arr.forEach(function (f) { objs[norm(f.object)] = 1; });
        if (Object.keys(scopes).length > 1 && Object.keys(objs).length > 1) issues.scopeconflict.push(arr[0]);
      }
    });
    var titles = {
      dup: '重复 / 同主体同关系多条生效',
      scopeconflict: '作用域说法冲突（chat / role / world）',
      low: '低置信度（< 0.6）',
      expired: '已过期但仍生效',
      zombie: '僵尸卡（长期零命中）'
    };
    var html = '<div class="stfv-audit-summary">' +
      Object.keys(titles).map(function (k) {
        return '<span class="stfv-badge' + (issues[k].length ? ' warn' : '') + '">' +
          titles[k].split('（')[0] + ' ' + issues[k].length + '</span>';
      }).join('') + '</div>';
    var any = false;
    Object.keys(titles).forEach(function (k) {
      if (!issues[k].length) return;
      any = true;
      html += '<div class="stfv-group-title">' + titles[k] + '</div>';
      issues[k].slice(0, 20).forEach(function (f) {
        var hit = F.hitInfo(f.id);
        html += '<div class="stfv-card stfv-item">' + factHtml(f) +
          '<div class="stfv-hint">命中 ' + hit.count + ' 次' +
          (f.validUntil ? ' · 有效期至 ' + dayKey(f.validUntil) : '') + '</div>' +
          '<div class="stfv-ops">' +
            '<button class="stfv-op" data-edit="' + f.id + '">编辑</button>' +
            '<button class="stfv-op" data-pin="' + f.id + '">' + (f.pinned ? '取消置顶' : '置顶') + '</button>' +
            '<button class="stfv-op" data-del="' + f.id + '">删除</button>' +
          '</div></div>';
      });
    });
    if (!any) html += '<div class="stfv-card stfv-empty">体检通过：没有发现重复、低置信、过期、僵尸卡或作用域冲突。</div>';
    body.innerHTML = html;
  }

  function render() {
    if (!document.getElementById(ROOT)) return;
    document.querySelectorAll('#stfv-tabs .stfv-tab').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === ui.tab);
    });
    renderFilters();
    if (ui.tab === 'graph') renderGraph();
    else if (ui.tab === 'timeline') renderTimeline();
    else renderAudit();
  }

  function open(tab) {
    if (!window.StFacts) { toast('结构化记忆引擎未加载'); return; }
    buildDOM();
    if (tab) ui.tab = tab;
    if (!ui.roleName) ui.roleName = activeRole();
    if (typeof window.StFacts.roleNames === 'function') {
      window.StFacts.roleNames().then(function () { if (document.getElementById(ROOT)) renderFilters(); });
    }
    render();
    if (typeof window.showScreen === 'function') window.showScreen(ROOT);
    var s = document.getElementById(ROOT);
    if (s && !s.classList.contains('active')) {
      document.querySelectorAll('.screen.active').forEach(function (x) { if (x !== s) x.classList.remove('active'); });
      s.classList.add('active');
    }
  }

  function gotoDay(id) {
    var F = window.StFacts;
    var f = F.get(id);
    if (!f) return;
    var day = dayKey(f.createdAt);
    var cid = f.chatId;
    var item = cid ? document.querySelector('.chat-list-item[data-chat-id="' + String(cid).replace(/"/g, '') + '"]') : null;
    if (item) {
      item.click();
      F.setActiveChat(cid);
    } else if (cid) {
      F.setActiveChat(cid);
    }
    if (typeof window.showScreen === 'function') window.showScreen('chat-interface-screen');
    setTimeout(function () {
      var needle = norm(String(f.object || '').slice(0, 6));
      var wrappers = document.querySelectorAll('#chat-messages .message-wrapper');
      var hit = null;
      for (var i = wrappers.length - 1; i >= 0; i--) {
        if (needle && norm(wrappers[i].textContent).indexOf(needle) >= 0) { hit = wrappers[i]; break; }
      }
      if (hit) {
        hit.scrollIntoView({ block: 'center', behavior: 'smooth' });
        hit.classList.add('stfv-flash');
        setTimeout(function () { hit.classList.remove('stfv-flash'); }, 2200);
      }
      toast('已回到 ' + day + (hit ? '，并定位到相关消息' : ' 的会话'));
    }, 450);
  }

  function bind() {
    document.getElementById('stfv-back-btn').addEventListener('click', function () {
      if (typeof window.showScreen === 'function') window.showScreen('st-facts-screen');
    });
    document.getElementById('stfv-tabs').addEventListener('click', function (e) {
      var b = e.target.closest('[data-tab]');
      if (!b) return;
      ui.tab = b.getAttribute('data-tab');
      ui.node = '';
      render();
    });
    document.getElementById('stfv-role').addEventListener('change', function (e) {
      ui.roleName = e.target.value; ui.node = ''; render();
    });
    document.getElementById('stfv-type').addEventListener('change', function (e) {
      ui.type = e.target.value; render();
    });
    document.getElementById('stfv-body').addEventListener('click', function (e) {
      var t = e.target;
      var node = t.closest('[data-node]');
      if (node) { ui.node = node.getAttribute('data-node'); render(); return; }
      var go = t.closest('[data-goto]');
      if (go) { gotoDay(go.getAttribute('data-goto')); return; }
      var ed = t.closest('[data-edit]');
      if (ed) {
        var f = window.StFacts.get(ed.getAttribute('data-edit'));
        if (f && typeof window.StFactsUI === 'object') {
          if (typeof window.stFactsOpen === 'function') window.stFactsOpen();
          toast('已打开事实卡管理，请编辑对应卡片');
        }
        return;
      }
      var del = t.closest('[data-del]');
      if (del) {
        if (window.StFacts.remove(del.getAttribute('data-del'))) { toast('已删除事实卡'); render(); }
        return;
      }
      var pin = t.closest('[data-pin]');
      if (pin) {
        var cf = window.StFacts.get(pin.getAttribute('data-pin'));
        if (cf) { window.StFacts.update(cf.id, { pinned: !cf.pinned }); render(); }
      }
    });
  }

  /* ---------------- ② 角色状态面板 ---------------- */

  function editState(key, value, roleName) {
    var nv = window.prompt('修改状态「' + key + '」的新值：', String(value == null ? '' : value));
    if (nv == null) return;
    var r = window.StFacts.setVar(key, nv.trim(), { roleName: roleName });
    toast(r.ok ? (key + ' 已更新为 ' + nv.trim()) : (r.error || '更新失败'));
    renderStateWidgets();
  }

  function stateChips(roleName, cls) {
    var states = window.StFacts.getStates(roleName || '');
    if (!states.length) return '<span class="stfw-chat-empty">暂无状态卡</span>';
    return states.map(function (x) {
      return '<span class="' + cls + '" data-key="' + escHtml(x.key) + '" data-role="' + escHtml(x.roleName || roleName || '') + '">' +
        escHtml(x.key) + ' <b>' + escHtml(x.value) + '</b></span>';
    }).join('');
  }

  function renderStateWidgets() {
    if (!window.StFacts) return;
    var role = activeRole();
    var col = document.getElementById('desktop-widget-column');
    if (col) {
      var w = document.getElementById('stf-state-widget');
      if (!w) {
        w = document.createElement('div');
        w.id = 'stf-state-widget';
        w.className = 'desktop-widget';
        col.insertBefore(w, col.firstChild);
      }
      var states = window.StFacts.getStates(role);
      w.innerHTML =
        '<div class="stfw-head"><span>角色状态</span><span class="stfw-role">' + escHtml(role || '全部角色') + '</span></div>' +
        '<div class="stfw-list">' +
          (states.length ? states.map(function (x) {
            return '<span class="stfw-chip" data-key="' + escHtml(x.key) + '" data-role="' + escHtml(role) + '">' +
              escHtml(x.key) + ' <b>' + escHtml(x.value) + '</b></span>';
          }).join('') : '<span class="stfw-chat-empty">暂无状态事实卡（如「好感度=80」）</span>') +
        '</div>' +
        '<div class="stfw-foot" id="stfw-manage-btn">管理状态卡 ›</div>';
    }
    var chat = document.getElementById('chat-interface-screen');
    if (chat) {
      var bar = document.getElementById('stf-chat-state-bar');
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'stf-chat-state-bar';
        var msgs = document.getElementById('chat-messages');
        if (msgs) chat.insertBefore(bar, msgs);
        else chat.appendChild(bar);
      }
      var st = window.StFacts.getStates(role);
      var show = !!(role && st.length);
      bar.hidden = !show;
      var msgs = document.getElementById('chat-messages');
      if (msgs) msgs.classList.toggle('stf-has-state-bar', show);
      bar.innerHTML = show
        ? '<span class="stfw-chat-empty">' + escHtml(short(role, 5)) + '</span>' + stateChips(role, 'stfw-chat-chip')
        : '';
    }
  }

  function bindStateWidgets() {
    document.addEventListener('click', function (e) {
      var chip = e.target.closest('#stf-state-widget .stfw-chip, #stf-chat-state-bar .stfw-chat-chip');
      if (chip) {
        var key = chip.getAttribute('data-key');
        var role = chip.getAttribute('data-role') || activeRole();
        var hit = window.StFacts.getStates(role).filter(function (x) { return x.key === key; })[0];
        if (hit) editState(key, hit.value, role);
        return;
      }
      if (e.target.closest('#stfw-manage-btn')) {
        if (typeof window.stFactsOpen === 'function') window.stFactsOpen();
      }
    });
  }

  /* ---------------- ③ 消息级溯源 + 状态指令 ---------------- */

  function traceHtml(facts) {
    return '<div class="stf-trace"><span class="stf-trace-btn">引用 ' + facts.length + ' 条记忆 ▸</span>' +
      '<div class="stf-trace-body" hidden>' +
      facts.map(function (f) {
        return '<div>' + escHtml(f.subject) + '<span class="stf-trace-tag">' +
          escHtml(f.predicate && f.predicate !== '相关' ? f.predicate : '') + '</span>' + escHtml(f.object) +
          '<span class="stf-trace-tag">[' + escHtml(window.StFacts.TYPES[f.type] || f.type) + ']</span></div>';
      }).join('') + '</div></div>';
  }

  function attachTraces() {
    var box = document.getElementById('chat-messages');
    if (!box || !window.StFacts) return;
    var inj = window.StFacts.lastInjected();
    var wrappers = box.querySelectorAll('.message-wrapper.ai');
    var lastWrapper = wrappers[wrappers.length - 1];
    for (var i = 0; i < wrappers.length; i++) {
      var w = wrappers[i];
      if (w.getAttribute('data-stf-trace') === '1') continue;
      w.setAttribute('data-stf-trace', '1');
      var text = w.textContent || '';
      // 剧情里的显式状态指令：[[状态:好感度=85]] 或 [[状态:位置=咖啡馆]]
      var re = /\[\[状态[:：]\s*([\u4e00-\u9fa5A-Za-z0-9_]{1,16})\s*[=＝:：]\s*([^\]]{1,40})\]\]/g;
      var m;
      while ((m = re.exec(text)) !== null) {
        var r = window.StFacts.setVar(m[1], m[2].trim(), { source: 'chat' });
        if (r.ok) renderStateWidgets();
      }
      // 溯源：仅在本次请求确实注入过、且尚未挂到别的消息时挂载
      if (w === lastWrapper && inj && inj.at !== lastAttachedAt && Date.now() - inj.at < 15000 && inj.facts && inj.facts.length) {
        var host = w.querySelector('.message-bubble.ai .content') || w.querySelector('.message-bubble.ai');
        if (host) {
          host.insertAdjacentHTML('beforeend', traceHtml(inj.facts));
          lastAttachedAt = inj.at;
        }
      }
    }
  }

  function installTraceObserver() {
    var box = document.getElementById('chat-messages');
    if (!box) return;
    var obs = new MutationObserver(function () { attachTraces(); });
    obs.observe(box, { childList: true, subtree: true });
    attachTraces();
  }

  /* ---------------- 初始化 ---------------- */

  function init() {
    buildDOM();
    bind();
    bindStateWidgets();
    renderStateWidgets();
    installTraceObserver();
    window.addEventListener('stf:changed', function () {
      renderStateWidgets();
      if (document.getElementById(ROOT) && document.getElementById(ROOT).classList.contains('active')) render();
    });
    document.addEventListener('click', function () {
      setTimeout(renderStateWidgets, 150);
    }, true);
  }

  window.StFactsViz = { open: open, render: render, renderStateWidgets: renderStateWidgets, attachTraces: attachTraces };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
