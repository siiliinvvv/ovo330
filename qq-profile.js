/* ==================================================================
   qq-profile.js —— QQ「主页」逻辑
   v1.0 · 20261214

   · 替换原 QQ 板块 NPC 入口：#npc-list-view 现在同时是「主页」
   · 本人资料：头像 / 名称 / 性别 / 年龄 / 职业 / 人设
   · 人设可切换：多套身份独立保存，切换后同步给全应用
   · 原 NPC 列表（#npc-list / #add-npc-btn）完整保留在主页内
   ================================================================== */
(function () {
  'use strict';

  var KEY = 'ovo330_qq_profile_v1';
  var K_NAME = 'myNickname';
  var K_AVATAR = 'myAvatar';
  var K_PERSONA = 'myPersona';

  var state = null;
  var editingId = null;
  var isNewPersona = false;

  function uid() {
    return 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function ls(k) {
    try { return localStorage.getItem(k) || ''; } catch (e) { return ''; }
  }
  function setLs(k, v) {
    try { localStorage.setItem(k, v); } catch (e) { /* 隐私模式 / 配额 */ }
  }

  function defaultState() {
    return {
      avatar: '',
      activeId: '',
      personas: [],
      lastSyncedName: '',
      lastSyncedAvatar: '',
      lastSyncedPersona: ''
    };
  }

  function load() {
    var s = defaultState();
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.personas)) {
          s.avatar = typeof parsed.avatar === 'string' ? parsed.avatar : '';
          s.personas = parsed.personas.filter(function (p) { return p && typeof p === 'object'; });
          s.activeId = parsed.activeId || '';
          s.lastSyncedName = parsed.lastSyncedName || '';
          s.lastSyncedAvatar = parsed.lastSyncedAvatar || '';
          s.lastSyncedPersona = parsed.lastSyncedPersona || '';
        }
      }
    } catch (e) { /* 坏数据则重建 */ }

    // 首次：吸收应用里已有的昵称 / 头像 / 人设
    var created = false;
    if (!s.personas.length) {
      s.personas.push({
        id: uid(),
        label: '日常的我',
        name: ls(K_NAME) || '我',
        gender: '',
        age: '',
        job: '',
        persona: ls(K_PERSONA) || ''
      });
      s.activeId = s.personas[0].id;
      s.avatar = ls(K_AVATAR) || '';
      s.lastSyncedName = ls(K_NAME);
      s.lastSyncedAvatar = s.avatar;
      s.lastSyncedPersona = ls(K_PERSONA);
      created = true;
    }

    // 外部（设置页等）改过昵称/头像/人设时，覆盖当前人设，保持单一数据源
    var externalName = ls(K_NAME);
    var externalAvatar = ls(K_AVATAR);
    var externalPersona = ls(K_PERSONA);
    var cur = current(s);
    var dirty = false;
    if (cur && externalName && externalName !== s.lastSyncedName) {
      cur.name = externalName; dirty = true;
    }
    if (externalAvatar !== s.lastSyncedAvatar) {
      s.avatar = externalAvatar; dirty = true;
    }
    if (cur && externalPersona !== s.lastSyncedPersona) {
      cur.persona = externalPersona; dirty = true;
    }
    if (!cur || !s.activeId || !s.personas.some(function (p) { return p.id === s.activeId; })) {
      s.activeId = s.personas[0].id; dirty = true;
    }
    // 首次创建必须立刻落盘，否则每次读取都会重建一套人设
    if (created || dirty) save(s);
    return s;
  }

  function save(s) {
    s = s || state;
    state = s;
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
  }

  function current(s) {
    s = s || state;
    if (!s || !s.personas.length) return null;
    return s.personas.filter(function (p) { return p.id === s.activeId; })[0] || s.personas[0];
  }

  function syncOut() {
    var cur = current();
    if (!cur) return;
    setLs(K_NAME, cur.name || '我');
    setLs(K_AVATAR, state.avatar || '');
    setLs(K_PERSONA, cur.persona || '');
    state.lastSyncedName = ls(K_NAME);
    state.lastSyncedAvatar = ls(K_AVATAR);
    state.lastSyncedPersona = ls(K_PERSONA);
    save(state);
    try {
      window.dispatchEvent(new CustomEvent('qq-profile-change', {
        detail: { name: cur.name, avatar: state.avatar, persona: cur.persona, personaId: cur.id }
      }));
    } catch (e) { /* 老浏览器 */ }
  }

  function toast(msg) {
    if (typeof window.showToast === 'function') window.showToast(msg);
    else if (typeof window.showAlert === 'function') window.showAlert(msg);
    else console.log('[qq-profile] ' + msg);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function hashColor(name) {
    var h = 0;
    String(name || '我').split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) >>> 0; });
    // 中性灰阶：用明度区分，不使用彩色
    var light = 44 + (h % 5) * 8;
    return 'hsl(220 6% ' + light + '%)';
  }

  function $(id) { return document.getElementById(id); }

  function render() {
    state = load();
    var cur = current();
    if (!cur) return;

    var avatarEl = $('qq-home-avatar');
    if (avatarEl) {
      if (state.avatar) {
        avatarEl.style.backgroundImage = 'url("' + state.avatar.replace(/"/g, '%22') + '")';
        avatarEl.textContent = '';
      } else {
        avatarEl.style.backgroundImage = '';
        avatarEl.style.backgroundColor = hashColor(cur.name);
        avatarEl.textContent = (cur.name || '我').charAt(0);
      }
    }

    var nameEl = $('qq-home-name');
    if (nameEl) nameEl.textContent = cur.name || '我';

    var tags = [cur.gender, cur.age ? cur.age + ' 岁' : '', cur.job].filter(Boolean);
    var tagsEl = $('qq-home-tags');
    if (tagsEl) {
      tagsEl.innerHTML = tags.length
        ? tags.map(function (t) { return '<span class="qq-home-tag">' + esc(t) + '</span>'; }).join('')
        : '<span class="qq-home-tag">还没有填写资料</span>';
    }

    var personaEl = $('qq-home-persona');
    if (personaEl) personaEl.textContent = cur.persona || '还没有写人设，点右上角「✎」补充一下吧。';

    var info = {
      'qq-home-info-name': cur.name || '—',
      'qq-home-info-gender': cur.gender || '—',
      'qq-home-info-age': cur.age ? cur.age + ' 岁' : '—',
      'qq-home-info-job': cur.job || '—'
    };
    Object.keys(info).forEach(function (id) {
      var el = $(id);
      if (el) el.textContent = info[id];
    });

    var list = $('qq-home-persona-list');
    if (list) {
      list.innerHTML = state.personas.map(function (p) {
        var active = p.id === state.activeId;
        return '<div class="qq-home-persona-item' + (active ? ' active' : '') + '" data-persona-id="' + esc(p.id) + '">' +
          '<span data-act="switch">' + esc(p.label || p.name || '未命名人设') + '</span>' +
          '<span class="qq-home-persona-edit" data-act="edit" title="编辑这套人设">✎</span>' +
          '</div>';
      }).join('');
    }
  }

  function switchTab(tab) {
    document.querySelectorAll('#npc-list-view .qq-home-tab').forEach(function (t) {
      t.classList.toggle('active', t.getAttribute('data-qq-home-tab') === tab);
    });
    var profilePanel = $('qq-home-profile-panel');
    var npcPanel = $('qq-home-npc-panel');
    if (profilePanel) profilePanel.classList.toggle('active', tab === 'profile');
    if (npcPanel) npcPanel.classList.toggle('active', tab === 'npc');
    var addBtn = $('add-npc-btn');
    if (addBtn) addBtn.style.visibility = tab === 'npc' ? 'visible' : 'hidden';
  }

  function openModal(personaId, forceNew) {
    state = load();
    var p = forceNew ? null : (state.personas.filter(function (x) { return x.id === personaId; })[0] || current());
    editingId = forceNew ? null : (p ? p.id : null);
    isNewPersona = !!forceNew;

    $('qq-profile-modal-title').textContent = forceNew ? '新增人设' : '编辑我的资料';
    $('qq-profile-label').value = forceNew ? '' : (p ? p.label || '' : '');
    $('qq-profile-name').value = forceNew ? (ls(K_NAME) || '') : (p ? p.name || '' : '');
    $('qq-profile-gender').value = forceNew ? '' : (p ? p.gender || '' : '');
    $('qq-profile-age').value = forceNew ? '' : (p ? p.age || '' : '');
    $('qq-profile-job').value = forceNew ? '' : (p ? p.job || '' : '');
    $('qq-profile-persona').value = forceNew ? '' : (p ? p.persona || '' : '');

    var preview = $('qq-profile-avatar-preview');
    if (preview) preview.src = state.avatar || 'assets/demo/avatar-b.svg';

    var del = $('qq-profile-delete-btn');
    if (del) del.style.display = forceNew || state.personas.length <= 1 ? 'none' : '';

    $('qq-profile-modal').classList.add('visible');
  }

  function closeModal() {
    var m = $('qq-profile-modal');
    if (m) m.classList.remove('visible');
  }

  function compressImage(file, cb) {
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        try {
          var max = 512;
          var scale = Math.min(1, max / Math.max(img.width, img.height));
          var canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          cb(canvas.toDataURL('image/jpeg', 0.84));
        } catch (e) {
          cb(reader.result);
        }
      };
      img.onerror = function () { cb(reader.result); };
      img.src = reader.result;
    };
    reader.onerror = function () { cb(''); };
    reader.readAsDataURL(file);
  }

  function handleAvatarFile(input, applyImmediately) {
    var file = input && input.files && input.files[0];
    if (!file) return;
    compressImage(file, function (dataUrl) {
      if (!dataUrl) return;
      state = load();
      state.avatar = dataUrl;
      save(state);
      syncOut();
      render();
      var preview = $('qq-profile-avatar-preview');
      if (preview) preview.src = dataUrl;
      input.value = '';
      toast('头像已更新');
    });
  }

  function saveProfile() {
    state = load();
    var label = $('qq-profile-label').value.trim();
    var name = $('qq-profile-name').value.trim();
    var gender = $('qq-profile-gender').value;
    var age = $('qq-profile-age').value.trim();
    var job = $('qq-profile-job').value.trim();
    var persona = $('qq-profile-persona').value.trim();

    if (!name) { toast('请填写名称'); return; }
    if (!label) label = name;

    if (isNewPersona || !editingId) {
      var p = { id: uid(), label: label, name: name, gender: gender, age: age, job: job, persona: persona };
      state.personas.push(p);
      state.activeId = p.id;
    } else {
      var target = state.personas.filter(function (x) { return x.id === editingId; })[0];
      if (!target) { toast('人设不存在，请重试'); return; }
      target.label = label;
      target.name = name;
      target.gender = gender;
      target.age = age;
      target.job = job;
      target.persona = persona;
      state.activeId = target.id;
    }

    save(state);
    syncOut();
    render();
    closeModal();
    toast('资料已保存');
  }

  function deleteProfile() {
    if (isNewPersona || !editingId) return;
    state = load();
    if (state.personas.length <= 1) { toast('至少保留一套人设'); return; }
    var confirmed = typeof window.confirm === 'function'
      ? window.confirm('确定删除这套人设吗？')
      : true;
    if (!confirmed) return;
    state.personas = state.personas.filter(function (x) { return x.id !== editingId; });
    state.activeId = state.personas[0].id;
    save(state);
    syncOut();
    render();
    closeModal();
    toast('人设已删除');
  }

  // 老脚本会按 data-view 把导航文字写回「NPC」，这里强制锁成「主页」
  function lockNavLabel() {
    document.querySelectorAll('#chat-list-bottom-nav .nav-item[data-view="npc-list-view"]').forEach(function (nav) {
      var span = nav.querySelector('span') || nav;
      if (span.textContent !== '主页') span.textContent = '主页';
      if (span.__qqLabelLocked) return;
      span.__qqLabelLocked = true;
      try {
        var ob = new MutationObserver(function () {
          if (span.textContent !== '主页') span.textContent = '主页';
        });
        ob.observe(span, { childList: true, characterData: true, subtree: true });
      } catch (e) { /* 老浏览器忽略 */ }
    });
  }

  function bind() {
    lockNavLabel();
    var avatar = $('qq-home-avatar');
    if (avatar) avatar.addEventListener('click', function () {
      var input = $('qq-home-avatar-input');
      if (input) input.click();
    });

    var avatarInput = $('qq-home-avatar-input');
    if (avatarInput) avatarInput.addEventListener('change', function () { handleAvatarFile(this, true); });

    var editBtn = $('qq-home-edit-btn');
    if (editBtn) editBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      openModal(state && state.activeId, false);
    });

    document.querySelectorAll('#npc-list-view .qq-home-tab').forEach(function (t) {
      t.addEventListener('click', function () { switchTab(t.getAttribute('data-qq-home-tab')); });
    });

    var personaList = $('qq-home-persona-list');
    if (personaList) personaList.addEventListener('click', function (e) {
      var item = e.target.closest('.qq-home-persona-item');
      if (!item) return;
      var id = item.getAttribute('data-persona-id');
      var actEl = e.target.closest('[data-act]');
      var act = actEl ? actEl.getAttribute('data-act') : 'switch';
      if (act === 'edit') {
        openModal(id, false);
        return;
      }
      state = load();
      state.activeId = id;
      save(state);
      syncOut();
      render();
      toast('已切换人设：' + ((current() && current().label) || '我'));
    });

    var addPersona = $('qq-home-add-persona-btn');
    if (addPersona) addPersona.addEventListener('click', function () { openModal(null, true); });

    var modalAvatarInput = $('qq-profile-avatar-input');
    if (modalAvatarInput) modalAvatarInput.addEventListener('change', function () { handleAvatarFile(this, false); });

    var saveBtn = $('qq-profile-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', saveProfile);
    var delBtn = $('qq-profile-delete-btn');
    if (delBtn) delBtn.addEventListener('click', deleteProfile);
    var cancelBtn = $('qq-profile-cancel-btn');
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
    var closeBtn = $('qq-profile-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);

    document.querySelectorAll('#chat-list-bottom-nav .nav-item[data-view="npc-list-view"]').forEach(function (nav) {
      nav.addEventListener('click', function () {
        setTimeout(function () { render(); switchTab('profile'); }, 30);
      });
    });
  }

  function init() {
    state = load();
    syncOut();
    render();
    bind();
  }

  window.qqProfileOpen = function () { openModal(state && state.activeId, false); };
  window.qqProfileRender = render;
  // 供其它模块（如美团）读取/关联 QQ 主页人设：单一数据源，切换仍走 syncOut 全端同步
  window.qqProfileData = function () { return JSON.parse(JSON.stringify(load())); };
  window.qqProfileSetActive = function (id) {
    state = load();
    if (!state.personas.some(function (p) { return p.id === id; })) return false;
    state.activeId = id;
    save(state);
    syncOut();
    render();
    toast('已切换人设：' + ((current() && current().label) || '我'));
    return true;
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
