/* memory-table.js — v2.9.62
 * 「长期记忆」页由卡片流改为记忆表格可视化展示。
 * 直接转换混淆 script.js 生成的 .favorite-item-card 为表格行，
 * 完整保留 .edit-memory-btn / .delete-memory-btn 及其 data-* 属性，
 * 因此原有编辑、删除、精炼、总结、滚动懒加载全部继续生效。
 */
(function () {
  var CONTAINER = 'memory-list-container';
  var WRAP = 'mt-wrap';
  var ui = { q: '', role: 'all', desc: true };
  var seen = 0;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function shortDate(str) {
    var m = String(str || '').match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/);
    if (!m) return String(str || '').slice(0, 16);
    return m[2] + '-' + m[3] + ' ' + m[4] + ':' + m[5];
  }

  function wrapEl() {
    var c = document.getElementById(CONTAINER);
    return c ? c.querySelector('#' + WRAP) : null;
  }

  function buildWrap() {
    var c = document.getElementById(CONTAINER);
    if (!c || wrapEl()) return wrapEl();
    var wrap = document.createElement('div');
    wrap.id = WRAP;
    wrap.className = 'mt-wrap';
    wrap.innerHTML =
      '<div class="mt-toolbar">' +
        '<div class="mt-heading"><span>记忆表格</span><span class="mt-count" id="mt-count">0 条</span></div>' +
        '<div class="mt-controls">' +
          '<input type="search" id="mt-search" class="mt-search" placeholder="搜索记忆内容…">' +
          '<select id="mt-role" class="mt-select" title="按角色筛选"><option value="all">全部角色</option></select>' +
          '<button type="button" id="mt-sort" class="mt-sort" title="切换时间排序">最新 ▾</button>' +
        '</div>' +
      '</div>' +
      '<div class="mt-scroll"><table class="mt-table">' +
        '<colgroup><col class="mt-col-role"><col class="mt-col-time"><col class="mt-col-content"><col class="mt-col-ops"></colgroup>' +
        '<thead><tr><th class="mt-col-role">角色</th><th class="mt-col-time">时间</th><th class="mt-col-content">记忆内容</th><th class="mt-col-ops">操作</th></tr></thead>' +
        '<tbody id="mt-tbody"></tbody>' +
      '</table></div>';
    c.appendChild(wrap);
    var search = wrap.querySelector('#mt-search');
    var role = wrap.querySelector('#mt-role');
    var sort = wrap.querySelector('#mt-sort');
    search.addEventListener('input', function () { ui.q = search.value.trim().toLowerCase(); applyFilter(); });
    role.addEventListener('change', function () { ui.role = role.value; applyFilter(); });
    sort.addEventListener('click', function () {
      ui.desc = !ui.desc;
      sort.textContent = ui.desc ? '最新 ▾' : '最早 ▴';
      sortRows();
    });
    return wrap;
  }

  function refreshRoleOptions() {
    var sel = document.getElementById('mt-role');
    if (!sel) return;
    var rows = Array.prototype.slice.call(document.querySelectorAll('#mt-tbody tr'));
    var names = [];
    rows.forEach(function (tr) {
      var n = tr.getAttribute('data-role') || '';
      if (n && names.indexOf(n) < 0) names.push(n);
    });
    var cur = ui.role;
    var html = '<option value="all">全部角色</option>';
    names.forEach(function (n) { html += '<option value="' + esc(n) + '">' + esc(n) + '</option>'; });
    sel.innerHTML = html;
    sel.value = names.indexOf(cur) >= 0 ? cur : 'all';
    ui.role = sel.value;
  }

  function applyFilter() {
    var rows = Array.prototype.slice.call(document.querySelectorAll('#mt-tbody tr.mt-row'));
    var shown = 0;
    rows.forEach(function (tr) {
      var text = (tr.getAttribute('data-text') || '').toLowerCase();
      var role = tr.getAttribute('data-role') || '';
      var ok = (!ui.q || text.indexOf(ui.q) >= 0) && (ui.role === 'all' || role === ui.role);
      tr.hidden = !ok;
      if (ok) shown++;
    });
    var cnt = document.getElementById('mt-count');
    if (cnt) cnt.textContent = shown + (shown === rows.length ? ' 条' : ' / ' + rows.length + ' 条');
    var empty = document.getElementById('mt-empty');
    if (empty) empty.hidden = shown > 0;
  }

  function sortRows() {
    var tbody = document.getElementById('mt-tbody');
    if (!tbody) return;
    var rows = Array.prototype.slice.call(tbody.querySelectorAll('tr.mt-row'));
    rows.sort(function (a, b) {
      var ta = Number(a.getAttribute('data-time')) || 0;
      var tb = Number(b.getAttribute('data-time')) || 0;
      return ui.desc ? tb - ta : ta - tb;
    });
    rows.forEach(function (tr) { tbody.appendChild(tr); });
    applyFilter();
  }

  function convertCard(card) {
    var tbody = document.getElementById('mt-tbody');
    if (!tbody) return;
    var head = card.querySelector('.fav-card-header');
    var avatar = head ? head.querySelector('img.avatar') : null;
    var nameEl = head ? head.querySelector('.name') : null;
    var sourceEl = head ? head.querySelector('.source') : null;
    var editBtn = card.querySelector('.edit-memory-btn');
    var delBtn = card.querySelector('.delete-memory-btn');
    var contentEl = card.querySelector('.fav-card-content');
    var name = nameEl ? nameEl.textContent.trim() : '未知用户';
    var date = sourceEl ? sourceEl.textContent.trim() : '';
    var contentHTML = contentEl ? contentEl.innerHTML : '';
    var contentText = contentEl ? (contentEl.innerText || contentEl.textContent || '').trim() : '';

    var tr = document.createElement('tr');
    tr.className = 'mt-row';
    tr.setAttribute('data-role', name);
    tr.setAttribute('data-time', String((editBtn && editBtn.getAttribute('data-memory-timestamp')) || (delBtn && delBtn.getAttribute('data-memory-timestamp')) || Date.parse(date.replace(' ', 'T')) || 0));
    tr.setAttribute('data-text', (name + ' ' + date + ' ' + contentText).toLowerCase());
    tr.setAttribute('data-seq', String(++seen));

    var tdRole = document.createElement('td');
    tdRole.className = 'mt-col-role';
    var roleCell = document.createElement('div');
    roleCell.className = 'mt-role-cell';
    if (avatar) {
      var img = document.createElement('img');
      img.className = 'mt-avatar';
      img.src = avatar.getAttribute('src') || '';
      img.alt = '';
      roleCell.appendChild(img);
    }
    var nm = document.createElement('span');
    nm.className = 'mt-role-name';
    nm.textContent = name;
    roleCell.appendChild(nm);
    tdRole.appendChild(roleCell);

    var tdTime = document.createElement('td');
    tdTime.className = 'mt-col-time';
    tdTime.textContent = shortDate(date);
    tdTime.title = date;

    var tdContent = document.createElement('td');
    tdContent.className = 'mt-col-content';
    tdContent.innerHTML = '<div class="mt-content">' + contentHTML + '</div>';

    var tdOps = document.createElement('td');
    tdOps.className = 'mt-col-ops';
    if (editBtn) tdOps.appendChild(editBtn);
    if (delBtn) tdOps.appendChild(delBtn);

    tr.appendChild(tdRole);
    tr.appendChild(tdTime);
    tr.appendChild(tdContent);
    tr.appendChild(tdOps);
    tbody.appendChild(tr);
    card.remove();
  }

  function process() {
    var c = document.getElementById(CONTAINER);
    if (!c) return;
    var cards = Array.prototype.slice.call(c.querySelectorAll(':scope > .favorite-item-card'));
    if (!wrapEl() && !cards.length) return;
    var wrap = buildWrap();
    if (!wrap) return;
    cards.forEach(convertCard);
    var tbody = document.getElementById('mt-tbody');
    var total = tbody ? tbody.querySelectorAll('tr.mt-row').length : 0;
    var empty = document.getElementById('mt-empty');
    if (!empty && tbody) {
      empty = document.createElement('tr');
      empty.id = 'mt-empty';
      empty.innerHTML = '<td colspan="4" class="mt-empty">还没有长期记忆，多聊几轮或点右上角「总结」生成记忆</td>';
      tbody.appendChild(empty);
    }
    if (empty) empty.hidden = total > 0;
    refreshRoleOptions();
    sortRows();
  }

  function boot() {
    var c = document.getElementById(CONTAINER);
    if (!c) return;
    process();
    var obs = new MutationObserver(function () { process(); });
    obs.observe(c, { childList: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.MemoryTable = { process: process, refresh: process };
})();
