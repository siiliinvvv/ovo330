/* st-facts-ui.js — v2.9.58 · 结构化记忆管理界面
 * 依赖 st-facts.js（先加载）。动态注入 #st-facts-screen 与 API 设置页入口，
 * 不改动 334KB 的 index.html 主体结构，沿用 .header 顶栏骨架与现有主题变量。
 */
(function () {
  'use strict';
  if (window.__stFactsUILoaded) return;
  window.__stFactsUILoaded = true;

  var ROOT = 'st-facts-screen';
  var ui = { scope: 'all', type: 'all', status: 'active', q: '', debug: false, editId: null, role: '__current__' };
  var pendingCandidates = [];

  function toast(msg) {
    try { if (typeof window.showToast === 'function') window.showToast(msg); }
    catch (e) { console.log('[st-facts]', msg); }
  }
  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function fmtTime(ts) {
    if (!ts) return '';
    try { return new Date(ts).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return ''; }
  }
  function activeChatInfo() {
    try {
      var st = window.StFacts && window.StFacts._state;
      if (st && st.activeChat) return st.activeChat;
      if (st && st.activeChatId && window.db && window.db.chats && window.db.chats.toArray) {
        window.db.chats.toArray().then(function (list) {
          st.activeChat = (list || []).filter(function (c) { return String(c.id) === String(st.activeChatId); })[0] || null;
          if (document.getElementById(ROOT) && document.getElementById(ROOT).classList.contains('active')) render();
        });
      }
    } catch (e) {}
    return null;
  }

  function buildDOM() {
    if (document.getElementById(ROOT)) return;
    var screen = document.createElement('div');
    screen.id = ROOT;
    screen.className = 'screen';
    screen.innerHTML =
      '<div class="header">' +
        '<span class="back-btn" id="stf-back-btn">‹</span>' +
        '<span>结构化记忆</span>' +
        '<div class="header-actions">' +
          '<span class="action-btn" id="stf-auto-btn" title="从聊天记录与心声自动整理">整理</span>' +
        '</div>' +
      '</div>' +
      '<div class="stf-wrap">' +
        '<div class="stf-toolbar">' +
          '<input type="search" class="stf-search" id="stf-search" placeholder="搜索主体 / 关系 / 内容…">' +
          '<select id="stf-role-select" class="stf-search" style="flex: 0 1 130px;"></select>' +
          '<div class="stf-chip-row" id="stf-scope-chips"></div>' +
        '</div>' +
        '<div class="stf-chip-row" id="stf-status-chips"></div>' +
        '<div class="stf-actions">' +
          '<button class="stf-btn primary" id="stf-extract-btn">AI 精细整理</button>' +
          '<button class="stf-btn" id="stf-migrate-btn">迁移旧记忆</button>' +
          '<button class="stf-btn" id="stf-debug-btn">查看注入</button>' +
          '<button class="stf-btn" id="stf-export-btn">导出</button>' +
          '<button class="stf-btn" id="stf-import-btn">导入</button>' +
        '</div>' +
        '<div class="stf-stats" id="stf-stats"></div>' +
        '<div class="stf-debug" id="stf-debug" hidden></div>' +
        '<div class="stf-list" id="stf-list"></div>' +
        '<div class="stf-setting-row"><span>启用结构化记忆注入</span><label class="toggle-switch"><input type="checkbox" id="stf-cfg-enabled"><span class="slider"></span></label></div>' +
        '<div class="stf-setting-row"><span>最多注入事实数</span><input type="number" id="stf-cfg-maxfacts" min="1" max="60"></div>' +
        '<div class="stf-setting-row"><span>注入字数上限</span><input type="number" id="stf-cfg-maxchars" min="120" max="12000" step="100"></div>' +
      '</div>';
    document.body.appendChild(screen);

    var editor = document.createElement('div');
    editor.id = 'stf-editor-modal';
    editor.className = 'stf-modal';
    editor.innerHTML =
      '<div class="stf-modal-box">' +
        '<div class="stf-modal-title"><span id="stf-editor-title">新增事实卡</span><span class="stf-x" data-close="1">×</span></div>' +
        '<div class="stf-field"><label>主体（谁）</label><input id="stf-f-subject" placeholder="例如：林夏"></div>' +
        '<div class="stf-row2">' +
          '<div class="stf-field"><label>关系 / 属性</label><input id="stf-f-predicate" placeholder="例如：喜欢 / 是 / 约好"></div>' +
          '<div class="stf-field"><label>类型</label><select id="stf-f-type"></select></div>' +
        '</div>' +
        '<div class="stf-field"><label>客体（什么）</label><input id="stf-f-object" placeholder="例如：手冲咖啡"></div>' +
        '<div class="stf-row2">' +
          '<div class="stf-field"><label>作用域</label><select id="stf-f-scope"></select></div>' +
          '<div class="stf-field"><label>置信度（0.1~1）</label><input id="stf-f-confidence" type="number" min="0.1" max="1" step="0.05" value="0.9"></div>' +
        '</div>' +
        '<div class="stf-field"><label>归属角色（role 作用域跨会话跟随）</label><input id="stf-f-role" placeholder="例如：林夏"></div>' +
        '<div class="stf-field"><label>原文 / 备注（可选）</label><textarea id="stf-f-raw" placeholder="记录这句话的原文或出处"></textarea></div>' +
        '<div class="stf-stats" id="stf-conflict-hint"></div>' +
        '<div class="stf-modal-foot">' +
          '<button class="stf-btn" data-close="1">取消</button>' +
          '<button class="stf-btn primary" id="stf-save-btn">保存</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(editor);

    var extract = document.createElement('div');
    extract.id = 'stf-extract-modal';
    extract.className = 'stf-modal';
    extract.innerHTML =
      '<div class="stf-modal-box">' +
        '<div class="stf-modal-title"><span>从文本抽取事实</span><span class="stf-x" data-close="1">×</span></div>' +
        '<div class="stf-field"><label>粘贴聊天内容或角色设定</label><textarea id="stf-extract-text" placeholder="例如：林夏很喜欢手冲咖啡。我们约好下周六一起去看展。"></textarea></div>' +
        '<div class="stf-actions">' +
          '<button class="stf-btn primary" id="stf-rule-extract-btn">离线规则抽取</button>' +
          '<button class="stf-btn" id="stf-ai-extract-btn">AI 抽取（需已配置 API）</button>' +
        '</div>' +
        '<div class="stf-stats" id="stf-extract-tip">抽取结果会先进入「待确认」，采纳后才注入对话。</div>' +
        '<div class="stf-list" id="stf-cand-list"></div>' +
        '<div class="stf-modal-foot"><button class="stf-btn" data-close="1">关闭</button></div>' +
      '</div>';
    document.body.appendChild(extract);

    var imp = document.createElement('div');
    imp.id = 'stf-import-modal';
    imp.className = 'stf-modal';
    imp.innerHTML =
      '<div class="stf-modal-box">' +
        '<div class="stf-modal-title"><span>导入结构化记忆 JSON</span><span class="stf-x" data-close="1">×</span></div>' +
        '<div class="stf-field"><label>粘贴导出的 JSON 内容</label><textarea id="stf-import-text" placeholder="{ &quot;app&quot;: &quot;ovo330-st-facts&quot;, ... }"></textarea></div>' +
        '<div class="stf-modal-foot"><button class="stf-btn" data-close="1">取消</button><button class="stf-btn primary" id="stf-import-ok">导入</button></div>' +
      '</div>';
    document.body.appendChild(imp);

    // 填充枚举下拉
    var tSel = document.getElementById('stf-f-type');
    var sSel = document.getElementById('stf-f-scope');
    Object.keys(window.StFacts.TYPES).forEach(function (k) {
      var o = document.createElement('option'); o.value = k; o.textContent = window.StFacts.TYPES[k]; tSel.appendChild(o);
    });
    Object.keys(window.StFacts.SCOPES).forEach(function (k) {
      var o = document.createElement('option'); o.value = k; o.textContent = window.StFacts.SCOPES[k]; sSel.appendChild(o);
    });
  }

  function injectSettingEntry() {
    var anchor = document.getElementById('no-limit-switch');
    if (!anchor) return;
    var row = anchor.closest('.settings-item');
    if (!row || !row.parentNode) return;
    if (document.getElementById('stf-entry-btn')) return;
    var item = document.createElement('div');
    item.className = 'settings-item';
    item.innerHTML =
      '<div><label>结构化记忆</label><div class="settings-desc">事实卡、冲突消解与按需召回（SillyTavern 风格）</div></div>' +
      '<button class="settings-mini-btn" id="stf-entry-btn">管理事实卡</button>';
    row.parentNode.insertBefore(item, row.nextSibling);
    var entry = document.getElementById('stf-entry-btn');
    if (entry) entry.addEventListener('click', open);
  }

  // 在「长期记忆」页顶部放一个显眼入口，避免设置页入口埋得太深
  function injectMemoryBanner() {
    var host = document.getElementById('long-term-memory-screen');
    var list = document.getElementById('memory-list-container');
    if (!host || !list || document.getElementById('stf-memory-banner')) return;
    var banner = document.createElement('div');
    banner.id = 'stf-memory-banner';
    banner.setAttribute('role', 'button');
    banner.setAttribute('tabindex', '0');
    banner.innerHTML =
      '<div class="stf-banner-text">' +
        '<div class="stf-banner-title">结构化记忆 · 事实卡 <span class="stf-banner-badge" id="stf-banner-count"></span></div>' +
        '<div class="stf-banner-desc">由聊天记录与心声自动整理 · 角色「心声记录」内可编辑</div>' +
      '</div>' +
      '<span class="stf-banner-arrow">›</span>';
    host.insertBefore(banner, list);
    banner.addEventListener('click', open);
    banner.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    });
    updateMemoryBanner();
  }

  function updateMemoryBanner() {
    var badge = document.getElementById('stf-banner-count');
    if (!badge || !window.StFacts) return;
    var n = window.StFacts.list({ status: 'active' }).length;
    badge.textContent = n ? n + ' 条生效' : '未添加';
  }

  function renderChips() {
    var sc = document.getElementById('stf-scope-chips');
    var st = document.getElementById('stf-status-chips');
    var scopeOpts = [['all', '全部作用域'], ['chat', '当前会话'], ['role', '角色'], ['world', '世界'], ['user', '用户']];
    var statusOpts = [['active', '生效中'], ['pending', '待确认'], ['superseded', '已被覆盖'], ['all', '全部状态']];
    sc.innerHTML = scopeOpts.map(function (x) {
      return '<button class="stf-chip' + (ui.scope === x[0] ? ' on' : '') + '" data-scope="' + x[0] + '">' + x[1] + '</button>';
    }).join('');
    st.innerHTML = statusOpts.map(function (x) {
      return '<button class="stf-chip' + (ui.status === x[0] ? ' on' : '') + '" data-status="' + x[0] + '">' + x[1] + '</button>';
    }).join('');
  }

  function render() {
    var F = window.StFacts;
    if (!F) return;
    renderChips();
    var cfg = F.cfg();
    var all = F.list({});
    var active = all.filter(function (f) { return f.status === 'active'; });
    var pending = all.filter(function (f) { return f.status === 'pending'; });
    var superseded = all.filter(function (f) { return f.status === 'superseded'; });
    var c = activeChatInfo();
    var curRole = c ? (c.name || c.originalName || '') : '';
    var rs = F.roleNamesSync();
    if (curRole && rs.indexOf(curRole) < 0) rs.unshift(curRole);
    var roleSel = document.getElementById('stf-role-select');
    if (roleSel) {
      var roleOpts = [['__current__', curRole ? '当前角色：' + curRole : '当前角色'], ['__all__', '全部角色']].concat(
        rs.map(function (r) { return [r, r]; })
      );
      roleSel.innerHTML = roleOpts.map(function (x) {
        return '<option value="' + escHtml(x[0]) + '"' + (ui.role === x[0] ? ' selected' : '') + '>' + escHtml(x[1]) + '</option>';
      }).join('');
    }
    var roleFilter = ui.role === '__all__' ? '' : (ui.role === '__current__' ? curRole : ui.role);
    var opts = { status: ui.status === 'all' ? null : ui.status, q: ui.q };
    if (roleFilter) opts.roleName = roleFilter;
    if (ui.scope === 'chat') {
      opts.scope = 'chat';
      if (c) opts.chatId = c.id;
      else opts.chatId = '__none__';
    } else if (ui.scope !== 'all') opts.scope = ui.scope;
    var rows = F.list(opts);
    document.getElementById('stf-stats').textContent =
      '生效 ' + active.length + ' · 待确认 ' + pending.length + ' · 已覆盖 ' + superseded.length +
      '　|　当前注入：' + (cfg.enabled && cfg.inject ? '开' : '关') + '，最多 ' + cfg.maxFacts + ' 条 / ' + cfg.maxChars + ' 字' +
      (roleFilter ? '　|　角色：' + roleFilter : '　|　全部角色');

    var listEl = document.getElementById('stf-list');
    if (!rows.length) {
      listEl.innerHTML = '<div class="stf-empty">这里还没有符合条件的事实卡。<br>点右上角「+」手动添加，或用「抽取事实」从文本自动生成。</div>';
    } else {
      listEl.innerHTML = rows.map(function (f) {
        var cls = 'stf-card' + (f.pinned ? ' is-pinned' : '') +
          (f.status === 'superseded' ? ' is-superseded' : f.status === 'pending' ? ' is-pending' : '');
        var text = '<div class="stf-fact-text"><b>' + escHtml(f.subject) + '</b>' +
          (f.predicate && f.predicate !== '相关' ? '<span class="stf-rel">' + escHtml(f.predicate) + '</span>' : ' ') +
          '<b>' + escHtml(f.object) + '</b></div>';
        var meta = '来源：' + escHtml(F.TYPES[f.type] || f.type) + ' · ' + escHtml(F.SCOPES[f.scope] || f.scope) +
          ' · 置信 ' + Number(f.confidence || 0.8).toFixed(2) + ' · ' + escHtml(f.source || '') +
          (f.updatedAt ? ' · ' + fmtTime(f.updatedAt) : '');
        var ops = '';
        if (f.status === 'pending') {
          ops += '<button class="stf-op" data-act="adopt" data-id="' + f.id + '">采纳</button>';
        }
        if (f.status === 'superseded' && f.supersededBy) {
          ops += '<button class="stf-op" data-act="restore" data-id="' + f.id + '">恢复</button>';
        }
        ops += '<button class="stf-op" data-act="pin" data-id="' + f.id + '">' + (f.pinned ? '取消置顶' : '置顶') + '</button>';
        ops += '<button class="stf-op" data-act="edit" data-id="' + f.id + '">编辑</button>';
        ops += '<button class="stf-op danger" data-act="del" data-id="' + f.id + '">删除</button>';
        return '<div class="' + cls + '">' +
          '<div class="stf-card-top">' +
            '<span class="stf-tag type">' + escHtml(F.TYPES[f.type] || f.type) + '</span>' +
            '<span class="stf-tag">' + escHtml(F.SCOPES[f.scope] || f.scope) + '</span>' +
            (f.pinned ? '<span class="stf-tag">置顶</span>' : '') +
            (f.status === 'superseded' ? '<span class="stf-tag">已被新事实覆盖</span>' : '') +
            (f.status === 'pending' ? '<span class="stf-tag">待确认</span>' : '') +
          '</div>' + text +
          (f.raw && f.raw !== (f.subject + f.predicate + f.object) ? '<div class="stf-meta">原文：' + escHtml(f.raw) + '</div>' : '') +
          (f.conflictNote ? '<div class="stf-note">' + escHtml(f.conflictNote) + '</div>' : '') +
          '<div class="stf-meta">' + meta + '</div>' +
          '<div class="stf-card-ops">' + ops + '</div>' +
        '</div>';
      }).join('');
    }

    updateMemoryBanner();

    var elEn = document.getElementById('stf-cfg-enabled');
    var elMax = document.getElementById('stf-cfg-maxfacts');
    var elChars = document.getElementById('stf-cfg-maxchars');
    if (elEn) elEn.checked = !!cfg.enabled;
    if (elMax) elMax.value = cfg.maxFacts;
    if (elChars) elChars.value = cfg.maxChars;

    if (ui.debug) renderDebug();
  }

  function renderDebug() {
    var F = window.StFacts;
    var box = document.getElementById('stf-debug');
    if (!box) return;
    box.hidden = false;
    var c = activeChatInfo();
    var block = F.buildBlock('', '', c || null);
    box.textContent = '【本轮将注入的 system 片段】\n' + (block || '（当前无可注入的事实卡）') +
      '\n\n字数：' + (block ? block.length : 0);
  }

  function openModal(id) {
    var m = document.getElementById(id);
    if (m) m.classList.add('open');
  }
  function closeModal(id) {
    var m = document.getElementById(id);
    if (m) m.classList.remove('open');
  }
  function closeAllModals() {
    ['stf-editor-modal', 'stf-extract-modal', 'stf-import-modal'].forEach(closeModal);
  }

  function openEditor(fact) {
    ui.editId = fact ? fact.id : null;
    document.getElementById('stf-editor-title').textContent = fact ? '编辑事实卡' : '新增事实卡';
    document.getElementById('stf-f-subject').value = fact ? fact.subject : '';
    document.getElementById('stf-f-predicate').value = fact ? fact.predicate : '';
    document.getElementById('stf-f-object').value = fact ? fact.object : '';
    document.getElementById('stf-f-type').value = fact ? fact.type : 'preference';
    document.getElementById('stf-f-confidence').value = fact ? fact.confidence : 0.9;
    var curRole = activeChatInfo();
    var roleName = curRole ? (curRole.name || curRole.originalName || '') : '';
    document.getElementById('stf-f-role').value = fact ? (fact.roleName || roleName) : roleName;
    document.getElementById('stf-f-scope').value = fact ? fact.scope : (roleName ? 'role' : 'chat');
    document.getElementById('stf-f-raw').value = fact ? (fact.raw || '') : '';
    document.getElementById('stf-conflict-hint').textContent = '';
    openModal('stf-editor-modal');
  }

  function saveEditor() {
    var F = window.StFacts;
    var data = {
      subject: document.getElementById('stf-f-subject').value,
      predicate: document.getElementById('stf-f-predicate').value,
      object: document.getElementById('stf-f-object').value,
      type: document.getElementById('stf-f-type').value,
      scope: document.getElementById('stf-f-scope').value,
      roleName: document.getElementById('stf-f-role').value.trim(),
      confidence: parseFloat(document.getElementById('stf-f-confidence').value) || 0.9,
      raw: document.getElementById('stf-f-raw').value,
      status: 'active'
    };
    if (!data.subject.trim() || !data.object.trim()) {
      document.getElementById('stf-conflict-hint').textContent = '主体和客体不能为空';
      return;
    }
    var r = ui.editId ? F.update(ui.editId, data) : F.add(data);
    if (!r.ok) {
      document.getElementById('stf-conflict-hint').textContent = r.error || '保存失败';
      return;
    }
    closeModal('stf-editor-modal');
    render();
    if (r.conflicts && r.conflicts.length) {
      toast('已保存，并自动覆盖 ' + r.conflicts.length + ' 条旧事实（可恢复）');
    } else if (r.blockedByPin && r.blockedByPin.length) {
      toast('已保存；检测到与置顶事实冲突，请在卡片中裁决');
    } else {
      toast('事实卡已保存');
    }
  }

  function renderCandidates() {
    var box = document.getElementById('stf-cand-list');
    if (!box) return;
    if (!pendingCandidates.length) {
      box.innerHTML = '<div class="stf-stats">没有抽取到候选事实。</div>';
      return;
    }
    box.innerHTML = pendingCandidates.map(function (x, i) {
      return '<div class="stf-cand"><span>' + escHtml(x.subject) + ' <b>' + escHtml(x.predicate) +
        '</b> ' + escHtml(x.object) + '</span><button class="stf-btn primary" data-adopt="' + i + '">采纳</button></div>';
    }).join('');
  }

  function bind() {
    var d = document;
    d.getElementById('stf-back-btn').addEventListener('click', function () {
      if (typeof window.showScreen === 'function') window.showScreen('api-settings-screen');
    });
    d.getElementById('stf-auto-btn').addEventListener('click', async function () {
      var role = (activeChatInfo() && (activeChatInfo().name || activeChatInfo().originalName)) || '';
      try {
        var r = await window.StFacts.autoCollectForRole(role, { ai: false });
        toast('自动整理完成：新增 ' + r.added + ' 条（扫描 ' + r.scanned + ' 段聊天/心声）');
        render();
      } catch (e) { toast('整理失败：' + e.message); }
    });
    d.getElementById('stf-search').addEventListener('input', function (e) { ui.q = e.target.value; render(); });
    d.getElementById('stf-role-select').addEventListener('change', function (e) { ui.role = e.target.value; render(); });
    d.getElementById('stf-scope-chips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-scope]');
      if (b) { ui.scope = b.getAttribute('data-scope'); render(); }
    });
    d.getElementById('stf-status-chips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-status]');
      if (b) { ui.status = b.getAttribute('data-status'); render(); }
    });
    d.getElementById('stf-list').addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var F = window.StFacts;
      var id = b.getAttribute('data-id');
      var act = b.getAttribute('data-act');
      var f = F.get(id);
      if (!f) return;
      if (act === 'edit') openEditor(f);
      else if (act === 'del') {
        if (F.remove(id)) { toast('已删除事实卡'); render(); }
      } else if (act === 'pin') {
        F.update(id, { pinned: !f.pinned });
        render();
      } else if (act === 'adopt') {
        F.update(id, { status: 'active' });
        toast('已采纳为生效事实');
        render();
      } else if (act === 'restore') {
        var r = F.update(id, { status: 'active', supersededBy: null });
        toast(r.blockedByPin && r.blockedByPin.length ? '已恢复，但与现有事实冲突' : '已恢复该事实');
        render();
      }
    });
    d.getElementById('stf-extract-btn').addEventListener('click', async function () {
      var c = activeChatInfo();
      var role = c ? (c.name || c.originalName || '') : '';
      try {
        var r = await window.StFacts.autoCollectForRole(role, { ai: true });
        toast(r.ai ? 'AI 整理完成：新增 ' + r.added + ' 条' : '主 API 不可用，已降级为离线规则整理：新增 ' + r.added + ' 条');
        render();
      } catch (e) { toast('整理失败：' + e.message); }
    });
    d.getElementById('stf-migrate-btn').addEventListener('click', async function () {
      try {
        var r = await window.StFacts.migrateLegacy();
        toast('迁移完成：新增 ' + r.migrated + ' 条，处理冲突 ' + r.conflicts + ' 条');
        render();
      } catch (e) { toast('迁移失败：' + e.message); }
    });
    d.getElementById('stf-debug-btn').addEventListener('click', function () {
      ui.debug = !ui.debug;
      document.getElementById('stf-debug').hidden = !ui.debug;
      if (ui.debug) renderDebug();
    });
    d.getElementById('stf-export-btn').addEventListener('click', function () {
      var txt = window.StFacts.exportJSON();
      try {
        var blob = new Blob([txt], { type: 'application/json' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'ovo330-st-facts-' + new Date().toISOString().slice(0, 10) + '.json';
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
        toast('已导出 ' + window.StFacts.list({}).length + ' 条事实卡');
      } catch (e) {
        prompt('复制下方 JSON 保存：', txt);
      }
    });
    d.getElementById('stf-import-btn').addEventListener('click', function () {
      document.getElementById('stf-import-text').value = '';
      openModal('stf-import-modal');
    });
    d.getElementById('stf-import-ok').addEventListener('click', function () {
      try {
        var r = window.StFacts.importJSON(document.getElementById('stf-import-text').value);
        closeModal('stf-import-modal');
        toast('导入完成：新增 ' + r.added + ' 条，跳过 ' + r.skipped + ' 条');
        render();
      } catch (e) { toast('导入失败：' + (e && e.message)); }
    });
    d.getElementById('stf-rule-extract-btn').addEventListener('click', function () {
      var txt = document.getElementById('stf-extract-text').value;
      var c = activeChatInfo();
      var cands = window.StFacts.extractRules(txt, {
        chatId: c ? c.id : window.StFacts._state.activeChatId,
        roleName: c ? (c.name || c.originalName || '') : '',
        scope: c ? 'role' : 'chat'
      });
      pendingCandidates = [];
      cands.forEach(function (x) {
        var r = window.StFacts.add(x);
        if (r.ok && !r.duplicate) pendingCandidates.push(r.fact);
      });
      renderCandidates();
      render();
      toast('规则抽取：' + pendingCandidates.length + ' 条待确认');
    });
    d.getElementById('stf-ai-extract-btn').addEventListener('click', async function () {
      var btn = document.getElementById('stf-ai-extract-btn');
      var txt = document.getElementById('stf-extract-text').value;
      if (!txt.trim()) { toast('请先粘贴文本'); return; }
      btn.disabled = true;
      try {
        var c = activeChatInfo();
        var cands = await window.StFacts.extractAI(txt, {
          chatId: c ? c.id : window.StFacts._state.activeChatId,
          roleName: c ? (c.name || c.originalName || '') : '',
          scope: c ? 'role' : 'chat'
        });
        pendingCandidates = [];
        cands.forEach(function (x) {
          var r = window.StFacts.add(x);
          if (r.ok && !r.duplicate) pendingCandidates.push(r.fact);
        });
        renderCandidates();
        render();
        toast('AI 抽取：' + pendingCandidates.length + ' 条待确认');
      } catch (e) { toast('AI 抽取失败：' + (e && e.message)); }
      finally { btn.disabled = false; }
    });
    d.getElementById('stf-cand-list').addEventListener('click', function (e) {
      var b = e.target.closest('[data-adopt]');
      if (!b) return;
      var i = Number(b.getAttribute('data-adopt'));
      var f = pendingCandidates[i];
      if (!f) return;
      var r = window.StFacts.update(f.id, { status: 'active' });
      pendingCandidates.splice(i, 1);
      renderCandidates();
      render();
      toast(r.blockedByPin && r.blockedByPin.length ? '已采纳，但与置顶事实冲突' : '已采纳');
    });
    d.getElementById('stf-save-btn').addEventListener('click', saveEditor);
    d.getElementById('stf-cfg-enabled').addEventListener('change', function (e) {
      window.StFacts.setCfg({ enabled: e.target.checked });
      render();
    });
    d.getElementById('stf-cfg-maxfacts').addEventListener('change', function (e) {
      window.StFacts.setCfg({ maxFacts: parseInt(e.target.value, 10) || 12 });
      render();
    });
    d.getElementById('stf-cfg-maxchars').addEventListener('change', function (e) {
      window.StFacts.setCfg({ maxChars: parseInt(e.target.value, 10) || 600 });
      render();
    });
    document.querySelectorAll('.stf-modal').forEach(function (m) {
      m.addEventListener('click', function (e) {
        if (e.target === m || e.target.closest('[data-close]')) closeModal(m.id);
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeAllModals();
    });
    // 设置页或长期记忆页若延迟重建 DOM，观察一次并在插入后断开
    if (!d.getElementById('stf-entry-btn') || !d.getElementById('stf-memory-banner')) {
      var obs = new MutationObserver(function () {
        injectSettingEntry();
        injectMemoryBanner();
        if (d.getElementById('stf-entry-btn') && d.getElementById('stf-memory-banner')) obs.disconnect();
      });
      try { obs.observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    }
  }

  function open() {
    if (!window.StFacts) { toast('结构化记忆引擎未加载'); return; }
    injectSettingEntry();
    render();
    if (typeof window.showScreen === 'function') window.showScreen(ROOT);
    // 兜底：即使主应用的 showScreen 在启动早期被其它模块覆盖，也保证本屏可见
    var s = document.getElementById(ROOT);
    if (s && !s.classList.contains('active')) {
      document.querySelectorAll('.screen.active').forEach(function (x) {
        if (x !== s) x.classList.remove('active');
      });
      s.classList.add('active');
    }
  }

  window.StFactsUI = { open: open, render: render, openEditor: openEditor };
  window.stFactsOpen = open;

  function init() {
    buildDOM();
    bind();
    injectSettingEntry();
    injectMemoryBanner();
    render();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
