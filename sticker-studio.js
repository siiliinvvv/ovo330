/* sticker-studio.js — 独立表情包管理与模型表情触发（v2.9.73）
 *
 * 目标：让 330 拥有真正独立、可管理的「表情包」板块。
 *  1. 本地 Blob 存储：图片二进制存 IndexedDB(OVO330_StickerDB.blobs)，
 *     元数据存 meta；不写 base64 大字符串，显著省配额；聊天内容用 ovo-sticker://<id> 协议，
 *     渲染时自动换成当次会话的 blob: URL。
 *  2. 独立表情包页 #sticker-studio-screen：导入（单张/批量 + 非 GIF 自动压缩）、
 *     分组（新建/重命名/删除/移动）、角色绑定（按聊天角色勾选）、搜索、编辑、删除。
 *  3. 聊天输入框表情面板：点原有笑脸按钮打开，直接点表情发送；「管理表情包」进独立页。
 *  4. 提示词注入：按当前聊天角色列出可用表情名，声明 [表情:名称] 语法。
 *  5. 模型输出 [表情:xxx] 自动转成主脚本可识别的 {"type":"sticker","meaning":"xxx"} 指令，
 *     同时包装全局 findBestStickerMatch，让新表情无需刷新即可生效。
 */
(function () {
  'use strict';
  if (window.__stickerStudioLoaded) return;
  window.__stickerStudioLoaded = true;

  var DB_NAME = 'OVO330_StickerDB';
  var DB_VER = 1;
  var PROTO = 'ovo-sticker://';
  var META_KEY = 'ovo330_sticker_meta_v1';
  var CAPTION_MARK = '【表情包指令】';

  var db = null;
  var meta = [];                 // [{id,name,meaning,group,roles:[],builtin,size,mime,createdAt}]
  var urls = {};                 // id -> objectURL
  var ui = { group: '__all__', search: '', quickGroup: '__all__', editingId: null, modal: null };
  var el = {};                   // 缓存 DOM

  /* ---------------- 工具 ---------------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function uid() { return 'ss_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8); }
  function toast(msg) {
    try { if (typeof window.showToast === 'function') { window.showToast(msg, 2400); return; } } catch (e) {}
    try { if (typeof window.toast === 'function') window.toast(msg); } catch (e2) {}
  }
  function fmtSize(n) {
    n = Number(n) || 0;
    return n < 1024 ? n + ' B' : (n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB');
  }
  function norm(s) { return String(s || '').replace(/\s+/g, '').trim(); }
  function groups() {
    var out = [];
    meta.forEach(function (m) { if (m.group && out.indexOf(m.group) < 0) out.push(m.group); });
    return out;
  }

  /* ---------------- IndexedDB（Blob） ---------------- */
  function openDB() {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = function () {
        var d = req.result;
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('blobs')) d.createObjectStore('blobs', { keyPath: 'id' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }
  function idbAll(store) {
    return new Promise(function (resolve) {
      try {
        var tx = db.transaction([store], 'readonly');
        var q = tx.objectStore(store).getAll();
        q.onsuccess = function () { resolve(q.result || []); };
        q.onerror = function () { resolve([]); };
      } catch (e) { resolve([]); }
    });
  }
  function idbPut(store, val) {
    return new Promise(function (resolve, reject) {
      try {
        var tx = db.transaction([store], 'readwrite');
        tx.objectStore(store).put(val);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      } catch (e) { reject(e); }
    });
  }
  function idbDel(store, key) {
    return new Promise(function (resolve) {
      try {
        var tx = db.transaction([store], 'readwrite');
        tx.objectStore(store).delete(key);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      } catch (e) { resolve(); }
    });
  }

  function revokeAll() {
    Object.keys(urls).forEach(function (id) {
      try { URL.revokeObjectURL(urls[id]); } catch (e) {}
    });
    urls = {};
  }
  async function buildUrls() {
    revokeAll();
    var blobs = await idbAll('blobs');
    blobs.forEach(function (b) {
      if (b && b.id && b.blob) {
        try { urls[b.id] = URL.createObjectURL(b.blob); } catch (e) {}
      }
    });
  }
  function urlOf(id) { return urls[id] || ''; }

  function saveMetaCache() {
    try { localStorage.setItem(META_KEY, JSON.stringify(meta.slice(0, 400))); } catch (e) {}
  }
  function loadMetaCache() {
    try { var a = JSON.parse(localStorage.getItem(META_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }

  /* ---------------- 内置示例表情（纯 SVG Blob，零外链） ---------------- */
  function svgBlob(emoji, bg1, bg2, label) {
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + bg1 + '"/><stop offset="1" stop-color="' + bg2 + '"/></linearGradient></defs>' +
      '<rect width="160" height="160" rx="34" fill="url(#g)"/>' +
      '<text x="80" y="104" font-size="76" text-anchor="middle" font-family="Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif">' + emoji + '</text>' +
      '<text x="80" y="140" font-size="16" font-weight="700" text-anchor="middle" fill="#ffffff" opacity=".92" font-family="PingFang SC,Microsoft YaHei,sans-serif">' + label + '</text>' +
      '</svg>';
    return new Blob([svg], { type: 'image/svg+xml' });
  }
  var BUILTIN = [
    { key: 'good', name: '好耶', meaning: '好耶,太好了,开心,赞', group: '日常', emoji: '😆', bg: ['#ffb86c', '#ff6b4a'] },
    { key: 'hug', name: '抱抱', meaning: '抱抱,贴贴,想抱,安慰', group: '撒娇', emoji: '🤗', bg: ['#ff9ab8', '#ff6b9a'] },
    { key: 'pout', name: '委屈', meaning: '委屈,难过,不开心,嘟嘴', group: '撒娇', emoji: '🥺', bg: ['#a9c9ff', '#7aa8f8'] },
    { key: 'love', name: '喜欢你', meaning: '喜欢你,爱你,心动,贴贴', group: '撒娇', emoji: '😍', bg: ['#ff8fa3', '#ff4d6d'] },
    { key: 'ok', name: '收到', meaning: '收到,好的,明白,遵命', group: '日常', emoji: '👌', bg: ['#8fe3c4', '#36b98b'] },
    { key: 'shy', name: '害羞', meaning: '害羞,脸红,不好意思', group: '撒娇', emoji: '😳', bg: ['#ffc8dd', '#ff8fb1'] },
    { key: 'sleep', name: '困了', meaning: '困了,想睡,晚安,打盹', group: '日常', emoji: '😴', bg: ['#b8b8ff', '#7b7ee8'] },
    { key: 'angry', name: '生气', meaning: '生气,不高兴,哼,闹别扭', group: '日常', emoji: '😤', bg: ['#ffab76', '#f2684c'] }
  ];
  async function seedBuiltin() {
    for (var i = 0; i < BUILTIN.length; i++) {
      var b = BUILTIN[i];
      var id = 'ss_builtin_' + b.key;
      var blob = svgBlob(b.emoji, b.bg[0], b.bg[1], b.name);
      await idbPut('blobs', { id: id, blob: blob });
      await idbPut('meta', {
        id: id, name: b.name, meaning: b.meaning, group: b.group,
        roles: [], builtin: true, size: blob.size, mime: 'image/svg+xml', createdAt: Date.now()
      });
    }
  }

  /* ---------------- 同步到主应用（Dexie userStickers + findBestStickerMatch） ---------------- */
  async function syncToMain() {
    try {
      if (!window.db || !window.db.userStickers) return;
      var tbl = window.db.userStickers;
      var rows = await tbl.toArray();
      for (var i = 0; i < rows.length; i++) {
        if (rows[i] && String(rows[i].id || '').indexOf('ss_') === 0) {
          try { await tbl.delete(rows[i].id); } catch (e) {}
        }
      }
      for (var j = 0; j < meta.length; j++) {
        var m = meta[j];
        await tbl.put({
          id: m.id, name: m.name, meaning: m.meaning,
          url: PROTO + m.id, category: m.group, roles: m.roles || [],
          isCustom: true
        });
      }
    } catch (e) {}
  }

  function matchOur(meaning) {
    var t = norm(meaning);
    if (!t) return null;
    var exact = null, partial = null;
    for (var i = 0; i < meta.length; i++) {
      var m = meta[i];
      var names = [m.name].concat(String(m.meaning || '').split(/[,，、;；|]/)).map(norm).filter(Boolean);
      for (var j = 0; j < names.length; j++) {
        if (names[j] === t) return m;
        if (names[j].indexOf(t) >= 0 || t.indexOf(names[j]) >= 0) {
          if (!exact && names[j].length >= 2) exact = m;
          else if (!partial) partial = m;
        }
      }
    }
    return exact || partial;
  }

  function installGlobalBridge() {
    if (window.__ssBridgeInstalled) return;
    window.__ssBridgeInstalled = true;
    var orig = window.findBestStickerMatch;
    window.findBestStickerMatch = function (meaning, list) {
      var hit = matchOur(meaning);
      if (hit) {
        return { id: hit.id, name: hit.name, meaning: hit.name, url: PROTO + hit.id };
      }
      return typeof orig === 'function' ? orig.apply(this, arguments) : null;
    };
  }

  /* 渲染时把 ovo-sticker://id 替换成当前会话 blob: URL */
  function patchImg(img) {
    try {
      var src = img.getAttribute('src') || '';
      if (src.indexOf(PROTO) !== 0) return;
      var u = urlOf(src.slice(PROTO.length));
      if (u) img.setAttribute('src', u);
    } catch (e) {}
  }
  function patchDom(root) {
    try {
      var imgs = (root || document).querySelectorAll('img[src^="' + PROTO + '"]');
      for (var i = 0; i < imgs.length; i++) patchImg(imgs[i]);
    } catch (e) {}
  }
  function installDomObserver() {
    if (window.__ssDomObserver) return;
    try {
      var ob = new MutationObserver(function (records) {
        for (var i = 0; i < records.length; i++) {
          var r = records[i];
          if (r.type === 'attributes') {
            if (r.target && r.target.tagName === 'IMG') patchImg(r.target);
          } else if (r.addedNodes && r.addedNodes.length) {
            for (var j = 0; j < r.addedNodes.length; j++) {
              var n = r.addedNodes[j];
              if (n && n.nodeType === 1) {
                if (n.tagName === 'IMG') patchImg(n);
                else patchDom(n);
              }
            }
          }
        }
      });
      ob.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
      window.__ssDomObserver = ob;
    } catch (e) {}
  }

  /* ---------------- 图片导入（压缩非 GIF，省配额） ---------------- */
  function compressImage(file) {
    return new Promise(function (resolve) {
      if (file.type === 'image/gif' || file.type === 'image/svg+xml' || file.size < 120 * 1024) {
        resolve(file); return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          try {
            var max = 320, w = img.width, h = img.height;
            var scale = Math.min(1, max / Math.max(w, h));
            var c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(w * scale));
            c.height = Math.max(1, Math.round(h * scale));
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            c.toBlob(function (blob) { resolve(blob || file); }, 'image/webp', 0.82);
          } catch (e) { resolve(file); }
        };
        img.onerror = function () { resolve(file); };
        img.src = reader.result;
      };
      reader.onerror = function () { resolve(file); };
      reader.readAsDataURL(file);
    });
  }
  async function importFiles(files, group) {
    var list = Array.prototype.slice.call(files || []).filter(function (f) { return /^image\//.test(f.type || ''); });
    if (!list.length) { toast('请选择图片文件'); return 0; }
    var added = 0;
    for (var i = 0; i < list.length; i++) {
      var file = list[i];
      var blob = await compressImage(file);
      var id = uid();
      var name = String(file.name || '表情').replace(/\.[^.]+$/, '').slice(0, 16) || '表情';
      var rec = {
        id: id, name: name, meaning: name, group: group || '未分类',
        roles: [], builtin: false, size: blob.size, mime: blob.type || 'image/png', createdAt: Date.now()
      };
      await idbPut('blobs', { id: id, blob: blob });
      await idbPut('meta', rec);
      meta.push(rec);
      urls[id] = URL.createObjectURL(blob);
      added++;
    }
    if (added) {
      saveMetaCache();
      await syncToMain();
      renderStudio();
      renderQuickPanel();
    }
    return added;
  }

  /* ---------------- 角色列表 ---------------- */
  async function roleOptions() {
    var out = [];
    try {
      if (window.db && window.db.chats) {
        var chats = await window.db.chats.toArray();
        (chats || []).forEach(function (c) {
          if (!c) return;
          var nm = String(c.name || c.originalName || '').trim();
          if (nm && out.indexOf(nm) < 0) out.push(nm);
          if (Array.isArray(c.members)) {
            c.members.forEach(function (m) {
              var mn = String((m && (m.name || m.originalName || m.groupNickname)) || '').trim();
              if (mn && out.indexOf(mn) < 0) out.push(mn);
            });
          }
        });
      }
    } catch (e) {}
    return out;
  }
  function chatNames(chat) {
    var out = [];
    if (!chat) return out;
    ['name', 'originalName'].forEach(function (k) {
      var v = String(chat[k] || '').trim(); if (v && out.indexOf(v) < 0) out.push(v);
    });
    if (Array.isArray(chat.members)) {
      chat.members.forEach(function (m) {
        ['name', 'originalName', 'groupNickname'].forEach(function (k) {
          var v = String((m && m[k]) || '').trim(); if (v && out.indexOf(v) < 0) out.push(v);
        });
      });
    }
    return out;
  }
  function availableForChat(chat) {
    var names = chatNames(chat);
    return meta.filter(function (m) {
      var roles = m.roles || [];
      if (!roles.length) return true;
      for (var i = 0; i < roles.length; i++) {
        if (roles[i] === '__all__' || names.indexOf(roles[i]) >= 0) return true;
      }
      return false;
    });
  }

  /* ---------------- 独立表情包页 ---------------- */
  function ensureStudioScreen() {
    if ($('sticker-studio-screen')) return;
    var host = $('phone-screen') || document.body;
    var box = document.createElement('div');
    box.innerHTML =
      '<div id="sticker-studio-screen" class="screen">' +
        '<div class="ss-header">' +
          '<button type="button" class="ss-back" id="ss-back-btn" title="返回">‹</button>' +
          '<div class="ss-title">表情包</div>' +
          '<button type="button" class="ss-header-btn" id="ss-import-btn">＋ 导入</button>' +
        '</div>' +
        '<div class="ss-body" id="ss-body">' +
          '<div class="ss-stats"><div class="ss-stat"><b id="ss-stat-count">0</b><span>张表情</span></div>' +
            '<div class="ss-stat"><b id="ss-stat-groups">0</b><span>个分组</span></div>' +
            '<div class="ss-stat"><b id="ss-stat-size">0 B</b><span>Blob 占用</span></div></div>' +
          '<div class="ss-tip">图片以 Blob 存在本机，省配额；点表情可改名、换分组、绑定角色。模型回复里带 <b>[表情:名称]</b> 会自动发出对应表情。</div>' +
          '<div class="ss-toolbar">' +
            '<button type="button" class="ss-btn primary" id="ss-upload-btn">＋ 导入图片</button>' +
            '<button type="button" class="ss-btn" id="ss-new-group-btn">＋ 新建分组</button>' +
            '<button type="button" class="ss-btn" id="ss-manage-group-btn">管理分组</button>' +
          '</div>' +
          '<div class="ss-search"><input type="text" id="ss-search-input" placeholder="搜索表情名称 / 含义…"></div>' +
          '<div class="ss-groups" id="ss-groups"></div>' +
          '<div class="ss-grid" id="ss-grid"></div>' +
        '</div>' +
        '<div class="ss-modal-mask" id="ss-modal-mask"><div class="ss-modal" id="ss-modal"></div></div>' +
        '<input type="file" id="ss-file-input" accept="image/*" multiple hidden>' +
      '</div>';
    host.appendChild(box.firstElementChild);
    el.screen = $('sticker-studio-screen');
    el.grid = $('ss-grid');
    el.groups = $('ss-groups');
    el.modalMask = $('ss-modal-mask');
    el.modal = $('ss-modal');

    $('ss-back-btn').addEventListener('click', backFromStudio);
    $('ss-import-btn').addEventListener('click', function () { $('ss-file-input').click(); });
    $('ss-upload-btn').addEventListener('click', function () { $('ss-file-input').click(); });
    $('ss-file-input').addEventListener('change', async function (e) {
      var n = await importFiles(e.target.files, ui.group === '__all__' ? '未分类' : ui.group);
      e.target.value = '';
      if (n) toast('已导入 ' + n + ' 张表情（Blob 本地存储）');
    });
    $('ss-search-input').addEventListener('input', function (e) { ui.search = e.target.value.trim().toLowerCase(); renderStudio(); });
    $('ss-new-group-btn').addEventListener('click', openNewGroupModal);
    $('ss-manage-group-btn').addEventListener('click', openManageGroupsModal);
    el.groups.addEventListener('click', function (e) {
      var c = e.target.closest ? e.target.closest('.ss-group-chip') : null;
      if (!c) return;
      ui.group = c.getAttribute('data-group');
      renderStudio();
    });
    el.grid.addEventListener('click', function (e) {
      var item = e.target.closest ? e.target.closest('.ss-item') : null;
      if (!item) return;
      openEditModal(item.getAttribute('data-id'));
    });
    el.modalMask.addEventListener('click', function (e) { if (e.target === el.modalMask) closeModal(); });
  }

  var studioReturnScreen = 'home-screen';
  function openStudio(from) {
    ensureStudioScreen();
    studioReturnScreen = from || 'home-screen';
    renderStudio();
    if (typeof window.showScreen === 'function') window.showScreen('sticker-studio-screen');
    else el.screen.classList.add('active');
  }
  function backFromStudio() {
    closeModal();
    if (typeof window.showScreen === 'function') window.showScreen(studioReturnScreen);
    else { el.screen.classList.remove('active'); var h = $(studioReturnScreen); if (h) h.classList.add('active'); }
  }

  function renderStudio() {
    if (!el.grid) return;
    var gs = groups();
    $('ss-stat-count').textContent = String(meta.length);
    $('ss-stat-groups').textContent = String(gs.length);
    $('ss-stat-size').textContent = fmtSize(meta.reduce(function (a, m) { return a + (Number(m.size) || 0); }, 0));

    var chips = ['<div class="ss-group-chip' + (ui.group === '__all__' ? ' active' : '') + '" data-group="__all__">全部</div>'];
    gs.forEach(function (g) {
      chips.push('<div class="ss-group-chip' + (ui.group === g ? ' active' : '') + '" data-group="' + esc(g) + '">' + esc(g) + '</div>');
    });
    el.groups.innerHTML = chips.join('');

    var list = meta.filter(function (m) {
      if (ui.group !== '__all__' && m.group !== ui.group) return false;
      if (ui.search) {
        var hay = (m.name + ' ' + m.meaning + ' ' + m.group).toLowerCase();
        if (hay.indexOf(ui.search) < 0) return false;
      }
      return true;
    });
    if (!list.length) {
      el.grid.innerHTML = '<div class="ss-empty">这里还没有表情<br>点上方「导入图片」添加，或先切到「全部」看看</div>';
      return;
    }
    el.grid.innerHTML = list.map(function (m) {
      var u = urlOf(m.id);
      var roleTxt = (m.roles && m.roles.length) ? (m.roles.indexOf('__all__') >= 0 ? '全角色' : '绑定 ' + m.roles.length + ' 角色') : '仅自己';
      return '<div class="ss-item" data-id="' + esc(m.id) + '">' +
        '<img class="ss-item-img" src="' + esc(u) + '" alt="' + esc(m.name) + '">' +
        '<div class="ss-item-name">' + esc(m.name) + '</div>' +
        '<div class="ss-item-meta">' + esc(m.group || '未分类') + ' · ' + roleTxt + '</div>' +
      '</div>';
    }).join('');
  }

  function showModal(html) { el.modal.innerHTML = html; el.modalMask.classList.add('show'); }
  function closeModal() { if (el.modalMask) el.modalMask.classList.remove('show'); ui.editingId = null; }

  function openNewGroupModal() {
    showModal('<h3>新建分组</h3>' +
      '<div class="ss-field"><label>分组名称</label><input type="text" id="ss-new-group-name" placeholder="例如：撒娇 / 日常 / 表情包"></div>' +
      '<div class="ss-modal-btns"><button class="cancel" id="ss-modal-cancel">取消</button><button class="save" id="ss-modal-save">创建</button></div>');
    $('ss-modal-cancel').onclick = closeModal;
    $('ss-modal-save').onclick = async function () {
      var name = ($('ss-new-group-name').value || '').trim().slice(0, 12);
      if (!name) return toast('请输入分组名');
      if (groups().indexOf(name) >= 0) return toast('该分组已存在');
      // 分组通过给表情赋值体现，先建一个空占位不算表情；直接切到该分组并允许导入
      ui.group = name;
      closeModal();
      renderStudio();
      toast('已切换到新分组「' + name + '」，导入图片即归入该组');
    };
  }

  function openManageGroupsModal() {
    var gs = groups();
    showModal('<h3>管理分组</h3>' +
      (gs.length ? gs.map(function (g) {
        return '<div class="ss-group-row"><b>' + esc(g) + '</b>' +
          '<button data-rename="' + esc(g) + '">改名</button><button data-del="' + esc(g) + '">删除</button></div>';
      }).join('') : '<div style="font-size:12px;color:var(--ss-sub)">还没有分组，导入时会自动创建</div>') +
      '<div class="ss-modal-btns"><button class="cancel" id="ss-modal-cancel">完成</button></div>');
    $('ss-modal-cancel').onclick = closeModal;
    el.modal.querySelectorAll('[data-rename]').forEach(function (b) {
      b.onclick = function () {
        var old = b.getAttribute('data-rename');
        var nv = window.prompt('把分组「' + old + '」改名为：', old);
        if (!nv || nv.trim() === old) return;
        nv = nv.trim().slice(0, 12);
        meta.forEach(function (m) { if (m.group === old) m.group = nv; });
        saveMetaCache(); syncToMain(); renderStudio(); openManageGroupsModal();
      };
    });
    el.modal.querySelectorAll('[data-del]').forEach(function (b) {
      b.onclick = function () {
        var g = b.getAttribute('data-del');
        if (!window.confirm('删除分组「' + g + '」？组内表情会移到「未分类」，不会删除表情本身。')) return;
        meta.forEach(function (m) { if (m.group === g) m.group = '未分类'; });
        if (ui.group === g) ui.group = '__all__';
        saveMetaCache(); syncToMain(); renderStudio(); openManageGroupsModal();
      };
    });
  }

  async function openEditModal(id) {
    var m = meta.filter(function (x) { return x.id === id; })[0];
    if (!m) return;
    ui.editingId = id;
    var roles = await roleOptions();
    var selected = m.roles || [];
    var gs = groups();
    var roleChips = [{ k: '__all__', label: '全部角色' }].concat(roles.map(function (r) { return { k: r, label: r }; }));
    showModal('<h3>编辑表情 · ' + esc(m.name) + '</h3>' +
      '<div class="ss-field"><label>表情名称（模型用 [表情:名称] 触发）</label><input type="text" id="ss-e-name" value="' + esc(m.name) + '" maxlength="16"></div>' +
      '<div class="ss-field"><label>同义称呼 / 含义（逗号分隔，便于模型匹配）</label><input type="text" id="ss-e-meaning" value="' + esc(m.meaning || '') + '"></div>' +
      '<div class="ss-field"><label>所属分组</label><select id="ss-e-group">' +
        gs.map(function (g) { return '<option' + (g === m.group ? ' selected' : '') + '>' + esc(g) + '</option>'; }).join('') +
        '<option' + (m.group && gs.indexOf(m.group) < 0 ? ' selected' : '') + '>' + esc(m.group || '未分类') + '</option>' +
      '</select></div>' +
      '<div class="ss-field"><label>绑定角色（不勾=仅自己可用；勾「全部角色」=所有角色可用）</label>' +
        '<div class="ss-role-list" id="ss-e-roles">' + roleChips.map(function (c) {
          return '<div class="ss-role-chip' + (selected.indexOf(c.k) >= 0 ? ' on' : '') + '" data-role="' + esc(c.k) + '">' + esc(c.label) + '</div>';
        }).join('') + '</div></div>' +
      '<div class="ss-modal-btns"><button class="danger" id="ss-e-del">删除表情</button>' +
        '<button class="cancel" id="ss-modal-cancel">取消</button><button class="save" id="ss-e-save">保存</button></div>');
    el.modal.querySelectorAll('.ss-role-chip').forEach(function (c) {
      c.onclick = function () { c.classList.toggle('on'); };
    });
    $('ss-modal-cancel').onclick = closeModal;
    $('ss-e-del').onclick = async function () {
      if (!window.confirm('删除表情「' + m.name + '」？')) return;
      meta = meta.filter(function (x) { return x.id !== id; });
      await idbDel('meta', id);
      await idbDel('blobs', id);
      if (urls[id]) { try { URL.revokeObjectURL(urls[id]); } catch (e) {} delete urls[id]; }
      saveMetaCache(); await syncToMain(); closeModal(); renderStudio(); renderQuickPanel();
      toast('已删除表情');
    };
    $('ss-e-save').onclick = async function () {
      var nm = ($('ss-e-name').value || '').trim().slice(0, 16);
      if (!nm) return toast('表情名称不能为空');
      m.name = nm;
      var mean = ($('ss-e-meaning').value || '').trim();
      m.meaning = mean ? mean : nm;
      m.group = ($('ss-e-group').value || '未分类').trim();
      m.roles = Array.prototype.slice.call(el.modal.querySelectorAll('.ss-role-chip.on')).map(function (c) {
        return c.getAttribute('data-role');
      });
      await idbPut('meta', m);
      saveMetaCache(); await syncToMain(); closeModal(); renderStudio(); renderQuickPanel();
      toast('表情已保存');
    };
  }

  /* ---------------- 聊天输入框表情面板 ---------------- */
  function ensureQuickPanel() {
    var oldPanel = $('sticker-panel');
    if (!oldPanel || $('ss-quick-host')) return;
    // 隐藏旧面板内容，保留容器及其显示/隐藏逻辑
    Array.prototype.forEach.call(oldPanel.children, function (c) {
      if (c.id !== 'ss-quick-host') c.style.display = 'none';
    });
    var host = document.createElement('div');
    host.id = 'ss-quick-host';
    host.style.cssText = 'display:flex;flex-direction:column;flex:1;min-height:0;';
    host.innerHTML =
      '<div class="ss-quick-head" id="ss-quick-tabs"></div>' +
      '<div class="ss-quick-grid" id="ss-quick-grid"></div>';
    oldPanel.appendChild(host);
    $('ss-quick-tabs').addEventListener('click', function (e) {
      var c = e.target.closest ? e.target.closest('.ss-quick-chip') : null;
      if (c) { ui.quickGroup = c.getAttribute('data-group'); renderQuickPanel(); return; }
      var mg = e.target.closest ? e.target.closest('.ss-quick-manage') : null;
      if (mg) openStudio('chat-interface-screen');
    });
    // 捕获阶段接管点击，避免旧面板的闭包处理冲突
    $('ss-quick-grid').addEventListener('click', function (e) {
      var it = e.target.closest ? e.target.closest('.ss-quick-item') : null;
      if (!it) return;
      e.preventDefault(); e.stopPropagation();
      sendSticker(it.getAttribute('data-id'));
    }, true);
  }

  function renderQuickPanel() {
    if (!$('ss-quick-grid')) return;
    var gs = groups();
    var tabs = ['<div class="ss-quick-chip' + (ui.quickGroup === '__all__' ? ' active' : '') + '" data-group="__all__">全部</div>'];
    gs.forEach(function (g) {
      tabs.push('<div class="ss-quick-chip' + (ui.quickGroup === g ? ' active' : '') + '" data-group="' + esc(g) + '">' + esc(g) + '</div>');
    });
    tabs.push('<button type="button" class="ss-quick-manage">管理表情包</button>');
    $('ss-quick-tabs').innerHTML = tabs.join('');
    var list = meta.filter(function (m) { return ui.quickGroup === '__all__' || m.group === ui.quickGroup; });
    $('ss-quick-grid').innerHTML = list.length ? list.map(function (m) {
      return '<div class="ss-quick-item" data-id="' + esc(m.id) + '">' +
        '<img src="' + esc(urlOf(m.id)) + '" alt="' + esc(m.name) + '">' +
        '<span>' + esc(m.name) + '</span></div>';
    }).join('') : '<div class="ss-quick-empty">还没有表情，点「管理表情包」导入吧</div>';
  }

  async function currentChat() {
    try {
      if (!window.db || !window.db.chats) return null;
      var title = ($('chat-header-title') && $('chat-header-title').textContent || '').trim();
      var list = await window.db.chats.toArray();
      if (title) {
        for (var i = 0; i < list.length; i++) {
          var c = list[i];
          if (c && (String(c.name || '').trim() === title || String(c.originalName || '').trim() === title)) return c;
        }
      }
      return list[0] || null;
    } catch (e) { return null; }
  }

  async function sendSticker(id) {
    var m = meta.filter(function (x) { return x.id === id; })[0];
    if (!m) return toast('表情不存在');
    var chat = await currentChat();
    if (!chat) return toast('请先打开一个聊天');
    var ts = Date.now();
    var msg = { role: 'user', content: PROTO + id, meaning: m.name, timestamp: ts };
    if (!Array.isArray(chat.history)) chat.history = [];
    chat.history.push(msg);
    try { await window.db.chats.put(chat); } catch (e) {}
    appendBubble(msg);
    var panel = $('sticker-panel');
    if (panel) panel.classList.remove('visible');
    patchDom();
  }

  function appendBubble(msg) {
    var box = $('chat-messages');
    if (!box) return;
    var wrap = document.createElement('div');
    wrap.className = 'message-wrapper user';
    wrap.setAttribute('data-timestamp', String(msg.timestamp));
    var bubble = document.createElement('div');
    bubble.className = 'message-bubble user is-sticker';
    bubble.setAttribute('data-timestamp', String(msg.timestamp));
    var content = document.createElement('div');
    content.className = 'content';
    var img = document.createElement('img');
    img.className = 'sticker-image';
    img.src = PROTO + (msg.content || '').slice(PROTO.length);
    img.alt = msg.meaning || '表情';
    content.appendChild(img);
    bubble.appendChild(content);
    wrap.appendChild(bubble);
    box.appendChild(wrap);
    box.scrollTop = box.scrollHeight;
    patchImg(img);
  }

  /* ---------------- 提示词注入 + 模型 [表情:xxx] 响应改写 ---------------- */
  function getSystemRef(json) {
    var msgs = json && json.messages;
    if (Array.isArray(msgs) && msgs.length && msgs[0] && msgs[0].role === 'system' && typeof msgs[0].content === 'string') {
      return { kind: 'oai', obj: msgs[0], text: msgs[0].content };
    }
    var cs = json && json.contents;
    if (Array.isArray(cs) && cs.length && cs[0] && Array.isArray(cs[0].parts) && cs[0].parts[0] && typeof cs[0].parts[0].text === 'string') {
      return { kind: 'gem', obj: cs[0].parts[0], text: cs[0].parts[0].text };
    }
    return null;
  }
  function sigOf(t, n) { return String(t || '').replace(/\s+/g, '').slice(0, n || 28); }
  function chatMatches(chat, sysNorm) {
    var s = chat.settings || {};
    var sigs = [];
    function add(t, n) { var g = sigOf(t, n); if (g && g.length >= 3) sigs.push(g); }
    add(s.aiPersona, 28); add(s.originalName, 8); add(chat.originalName, 8);
    if (Array.isArray(chat.members)) {
      chat.members.forEach(function (m) {
        if (!m) return;
        add(m.persona, 28); add(m.settings && m.settings.aiPersona, 28);
        add(m.name, 8); add(m.originalName, 8); add(m.groupNickname, 8);
      });
    }
    for (var i = 0; i < sigs.length; i++) if (sysNorm.indexOf(sigs[i]) >= 0) return true;
    return false;
  }
  async function findChatForSystem(sysText) {
    var norm = String(sysText || '').replace(/\s+/g, '');
    if (!norm || !window.db || !window.db.chats) return null;
    var list = await window.db.chats.toArray();
    for (var i = 0; i < list.length; i++) if (chatMatches(list[i], norm)) return list[i];
    return null;
  }
  function buildPromptBlock(chat) {
    var avail = availableForChat(chat);
    if (!avail.length) return '';
    var names = avail.map(function (m) { return m.name; }).slice(0, 40);
    return '\n' + CAPTION_MARK + '\n' +
      '你可以发送以下表情包（只能用列表里的名字）：' + names.join('、') + '。\n' +
      '想发表情时，在回复中写 [表情:名称]，例如：[表情:' + names[0] + '] 我陪你呀。\n' +
      '不要编造列表外的表情名；一次回复最多用 2 个表情；也可以只用文字回复。';
  }

  function extractText(json) {
    try {
      if (json && Array.isArray(json.choices) && json.choices[0]) {
        var c = json.choices[0].message || json.choices[0].delta;
        if (c && typeof c.content === 'string') return { kind: 'oai', obj: c, text: c.content };
      }
      if (json && Array.isArray(json.candidates) && json.candidates[0]) {
        var p = json.candidates[0].content && json.candidates[0].content.parts && json.candidates[0].content.parts[0];
        if (p && typeof p.text === 'string') return { kind: 'gem', obj: p, text: p.text };
      }
    } catch (e) {}
    return null;
  }
  function rewriteResponseText(text) {
    if (!text || !/[\[【]\s*表情\s*[:：]/.test(text)) return null;
    var cmds = [];
    var buf = '';
    var re = /[\[【]\s*表情\s*[:：]\s*([^\]】\n]{1,24})\s*[\]】]/g;
    var last = 0, m, hits = 0;
    while ((m = re.exec(text)) !== null) {
      buf += text.slice(last, m.index);
      last = re.lastIndex;
      var st = matchOur(m[1].trim());
      if (st && hits < 3) {
        if (buf.trim()) { cmds.push({ type: 'text', content: buf.trim() }); buf = ''; }
        cmds.push({ type: 'sticker', meaning: st.name });
        hits++;
      } else {
        buf += m[0];
      }
    }
    buf += text.slice(last);
    if (buf.trim()) cmds.push({ type: 'text', content: buf.trim() });
    return hits ? JSON.stringify(cmds) : null;
  }
  function installFetchHook() {
    if (window.__ssFetchHooked) return;
    window.__ssFetchHooked = true;
    var origFetch = window.fetch;
    window.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : ((input && input.url) || '');
      var isOAI = url.indexOf('/chat/completions') !== -1;
      var isGem = !isOAI && url.indexOf(':generateContent') !== -1;
      if (!isOAI && !isGem) return origFetch.apply(this, arguments);
      var bodyStr = init && typeof init.body === 'string' && init.body.charAt(0) === '{' ? init.body : '';
      var nextInit = init;
      // 同步注入：按当前聊天角色名筛选可用表情，零异步、不改变 fetch 时序
      try {
        if (bodyStr && meta.length) {
          var j2 = JSON.parse(bodyStr);
          var r2 = getSystemRef(j2);
          if (r2 && r2.text.indexOf(CAPTION_MARK) === -1) {
            var names = (window.__ssChatNames || []).slice();
            var avail2 = meta.filter(function (m) {
              var rs = m.roles || [];
              if (!rs.length || rs.indexOf('__all__') >= 0) return true;
              for (var i = 0; i < rs.length; i++) if (names.indexOf(rs[i]) >= 0) return true;
              return false;
            });
            if (avail2.length) {
              var block2 = '\n' + CAPTION_MARK + '\n' +
                '你可以发送以下表情包（只能用列表里的名字）：' + avail2.map(function (m) { return m.name; }).slice(0, 40).join('、') + '。\n' +
                '想发表情时，在回复中写 [表情:名称]，例如：[表情:' + avail2[0].name + '] 我陪你呀。\n' +
                '不要编造列表外的表情名；一次回复最多用 2 个表情；也可以只用文字回复。';
              if (r2.kind === 'oai') r2.obj.content = r2.text + block2;
              else r2.obj.text = r2.text + block2;
              var ni2 = {};
              for (var k2 in init) if (Object.prototype.hasOwnProperty.call(init, k2)) ni2[k2] = init[k2];
              ni2.body = JSON.stringify(j2);
              nextInit = ni2;
            }
          }
        }
      } catch (e) {}

      var res = origFetch.call(this, input, nextInit);
      if (!res || typeof res.then !== 'function') return res;
      return res.then(function (response) {
        try {
          var ct = response.headers && response.headers.get && response.headers.get('content-type') || '';
          if (ct.indexOf('application/json') < 0) return response;
          return response.clone().text().then(function (txt) {
            var j = null; try { j = JSON.parse(txt); } catch (e) { return response; }
            var ref3 = extractText(j);
            if (!ref3) return response;
            var rewritten = rewriteResponseText(ref3.text);
            if (!rewritten) return response;
            ref3.obj.content = rewritten;
            return new Response(JSON.stringify(j), {
              status: response.status, statusText: response.statusText, headers: response.headers
            });
          }).catch(function () { return response; });
        } catch (e) { return response; }
      });
    };
  }

  async function refreshChatNames() {
    try {
      var chat = await currentChat();
      window.__ssChatNames = chatNames(chat);
    } catch (e) { window.__ssChatNames = []; }
  }

  /* ---------------- 启动 ---------------- */
  async function boot() {
    try {
      db = await openDB();
      var stored = await idbAll('meta');
      if (!stored.length) {
        await seedBuiltin();
        stored = await idbAll('meta');
      }
      meta = stored;
      await buildUrls();
      saveMetaCache();
      await syncToMain();
      installGlobalBridge();
      installDomObserver();
      installFetchHook();
      ensureStudioScreen();
      ensureQuickPanel();
      renderStudio();
      renderQuickPanel();
      await refreshChatNames();
      setInterval(refreshChatNames, 3000);
      patchDom();
      // 聊天打开/切换时刷新面板与角色名
      var obs = new MutationObserver(function () {
        var active = document.querySelector('.screen.active');
        if (active && active.id === 'chat-interface-screen') refreshChatNames();
      });
      obs.observe(document.body, { subtree: false, attributes: true, attributeFilter: ['class'] });
    } catch (e) {
      try { console.warn('[sticker-studio] boot failed:', e && e.message); } catch (e2) {}
      meta = loadMetaCache();
    }
  }

  window.StickerStudio = {
    open: openStudio,
    state: function () { return meta.slice(); },
    addFiles: importFiles,
    promptBlock: buildPromptBlock,
    availableForChat: availableForChat,
    send: sendSticker,
    refreshChatNames: refreshChatNames
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
