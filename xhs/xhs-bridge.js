/* ==========================================================================
 * xhs-bridge.js —— 小红书模块适配层
 * 作用：把从 03-OVOii 迁移过来的小红书界面，接到 EPHONE 的运行时上。
 *   - 状态与持久化：localStorage 单一命名空间（不污染 EPHONE 的 Dexie 表）
 *   - AI 通道：自动读取 EPHONE 的 apiConfig（proxyUrl/apiKey/model）
 *   - UI 工具：toast / alert / confirm / 页面栈
 *   - 安全与健壮性：API Key 不落盘、存储配额自动恢复、IndexedDB 超时兜底
 * ========================================================================== */
(function () {
  'use strict';

  const STORE_KEY = 'xhs_state_v1';
  const SAVE_DEBOUNCE = 260;
  const IDB_TIMEOUT = 6000;

  /* ---------------- 默认状态 ---------------- */
  function defaultState() {
    return {
      schema: 2,
      profile: {
        name: '我',
        handle: '@me',
        bio: '记录生活里的小碎片。',
        following: 128,
        followers: '1.2万',
        joined: '2023年5月',
        avatar: '',
        cover: ''
      },
      settings: {
        apiUrl: '',
        apiKey: '', // 仅内存使用，永不写入 localStorage（见 storageSnapshot）
        model: '',
        autoPost: false,
        worldEvent: false,
        worldIntervalSec: 120,
        anonymous: false,
        minPosts: 8,
        maxPosts: 14,
        subTab: 'recommended',
        worldviewIds: { recommended: '', gossip: '', following: '' },
        activeAiIds: []
      },
      worldviews: [],
      rules: [],
      characters: [],
      posts: [],
      trends: [],
      dms: [],
      notifications: [],
      followingAuthors: [],   // 已关注的发帖人 [{name,avatar,charId}] —— 关注 tab 只显示这些人 + char 的帖子
      lastRefresh: 0
    };
  }

  const XHS = {
    state: defaultState(),
    apiReady: false,
    apiSource: 'none',
    pageStack: ['xhsScreen'],
    saveError: ''
  };
  window.XHS = XHS;

  /* ---------------- 持久化 ---------------- */
  function deepMerge(base, patch) {
    const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    if (!patch || typeof patch !== 'object') return out;
    Object.keys(patch).forEach(function (k) {
      const v = patch[k];
      if (v && typeof v === 'object' && !Array.isArray(v) && base && typeof base[k] === 'object' && !Array.isArray(base[k])) {
        out[k] = deepMerge(base[k], v);
      } else {
        out[k] = v;
      }
    });
    return out;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        XHS.state = deepMerge(defaultState(), parsed);
        // 兼容旧版本：早期把 apiKey 明文写进了 localStorage，这里迁移到内存并抹掉
        if (parsed && parsed.settings && parsed.settings.apiKey) {
          XHS._apiKey = parsed.settings.apiKey;
          XHS.state.settings.apiKey = '';
          scheduleSave();
        }
      }
    } catch (e) {
      console.warn('[xhs] 读取本地数据失败，使用默认状态', e);
    }
    return XHS.state;
  }

  /**
   * 生成"可落盘"的状态快照：
   * apiKey 只保留在内存（XHS.state.settings.apiKey），永远不进入 localStorage。
   */
  function storageSnapshot() {
    const copy = JSON.parse(JSON.stringify(XHS.state));
    if (copy.settings) copy.settings.apiKey = '';
    return copy;
  }

  function isQuotaError(e) {
    if (!e) return false;
    return e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      e.code === 22 || e.code === 1014;
  }

  /** 把 dataURL 图片等比缩到 maxSide 以内并转 JPEG，用于配额兜底 */
  function shrinkDataUrl(dataUrl, maxSide, quality) {
    return new Promise(function (resolve) {
      if (typeof dataUrl !== 'string' || dataUrl.indexOf('data:image/') !== 0) return resolve(dataUrl);
      if (/^data:image\/svg/i.test(dataUrl)) return resolve(dataUrl);
      const img = new Image();
      img.onload = function () {
        try {
          const w0 = img.naturalWidth || img.width;
          const h0 = img.naturalHeight || img.height;
          if (!w0 || !h0) return resolve(dataUrl);
          const scale = Math.min(1, maxSide / Math.max(w0, h0));
          const w = Math.max(1, Math.round(w0 * scale));
          const h = Math.max(1, Math.round(h0 * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const out = canvas.toDataURL('image/jpeg', quality || 0.72);
          resolve(out.length < dataUrl.length ? out : dataUrl);
        } catch (e) { resolve(dataUrl); }
      };
      img.onerror = function () { resolve(dataUrl); };
      img.src = dataUrl;
    });
  }

  function collectImages() {
    const st = XHS.state;
    const refs = [];
    if (st.profile) {
      if (st.profile.avatar) refs.push({ obj: st.profile, key: 'avatar' });
      if (st.profile.cover) refs.push({ obj: st.profile, key: 'cover' });
    }
    (st.posts || []).forEach(function (p) { if (p.image) refs.push({ obj: p, key: 'image' }); });
    return refs.filter(function (r) { return typeof r.obj[r.key] === 'string' && r.obj[r.key].length > 40000; });
  }

  /** 配额不足时的恢复：先压缩大图，仍不够再逐条丢弃最旧帖子的配图 */
  async function recoverQuota() {
    if (XHS._recovering) return false;
    XHS._recovering = true;
    try {
      const refs = collectImages();
      for (let i = 0; i < refs.length; i++) {
        const r = refs[i];
        r.obj[r.key] = await shrinkDataUrl(r.obj[r.key], 640, 0.7);
        if (tryWrite()) {
          XHS.saveError = 'image-compressed';
          window.showToast('图片较大，已自动压缩后保存');
          return true;
        }
      }
      // 仍然写不进去：从最旧的帖子开始丢配图（保留文字内容）
      const withImg = (XHS.state.posts || [])
        .filter(function (p) { return p.image; })
        .sort(function (a, b) { return (a.timestamp || 0) - (b.timestamp || 0); });
      for (let i = 0; i < withImg.length; i++) {
        withImg[i].image = '';
        if (tryWrite()) {
          XHS.saveError = 'image-dropped';
          window.showToast('本地存储空间不足，已移除最旧帖子的配图');
          return true;
        }
      }
      XHS.saveError = 'quota';
      if (!XHS._quotaWarned) {
        XHS._quotaWarned = true;
        window.showToast('本地存储已满，新的内容可能无法保存');
      }
      return false;
    } finally {
      XHS._recovering = false;
    }
  }

  function tryWrite() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(storageSnapshot()));
      XHS.saveError = '';
      return true;
    } catch (e) {
      if (isQuotaError(e)) return false;
      console.warn('[xhs] 保存失败', e);
      XHS.saveError = 'unknown';
      return false;
    }
  }

  let saveTimer = null;
  function flushSave() {
    if (tryWrite()) return;
    recoverQuota();
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, SAVE_DEBOUNCE);
  }

  function saveState(immediate) {
    if (immediate) {
      clearTimeout(saveTimer);
      flushSave();
      return Promise.resolve(XHS.saveError === '');
    }
    scheduleSave();
    return Promise.resolve(true);
  }

  // 页面隐藏/关闭前落盘，避免 debounce 期间丢数据
  window.addEventListener('pagehide', function () {
    clearTimeout(saveTimer);
    flushSave();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      clearTimeout(saveTimer);
      flushSave();
    }
  });

  /* ---------------- 全局兼容符号 ---------------- */
  window.saveData = function () { return saveState(); };
  window.loadData = function () { return Promise.resolve(loadState()); };

  window.generateUniqueId = function () {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  };

  window.escapeHtml = function (str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  /* ---------------- 页面切换 ---------------- */
  window.setActivePage = function (pageId) {
    const root = document.getElementById('xhs-app');
    const target = document.getElementById(pageId);
    // 只管理小红书自己的 .page，避免影响 EPHONE 的其他页面
    const scope = root || document;
    Array.prototype.forEach.call(scope.querySelectorAll('.page'), function (p) {
      p.classList.remove('active');
    });
    if (target) target.classList.add('active');

    // 返回栈
    if (XHS.pageStack[XHS.pageStack.length - 1] !== pageId) {
      XHS.pageStack.push(pageId);
      if (XHS.pageStack.length > 20) XHS.pageStack.shift();
    }
    if (typeof window.updateXhsStatusBar === 'function') window.updateXhsStatusBar(pageId);
  };

  window.goHome = function () {
    if (typeof window.showScreen === 'function') {
      window.showScreen('home-screen');
    } else {
      const home = document.getElementById('home-screen');
      if (home) {
        document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
        home.classList.add('active');
      }
    }
  };

  /* ---------------- 轻量 UI 工具 ---------------- */
  window.showToast = function (message, duration) {
    let el = document.getElementById('xhs-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'xhs-toast';
      el.style.cssText = 'position:absolute;left:50%;bottom:110px;transform:translateX(-50%);' +
        'background:rgba(0,0,0,.82);color:#fff;padding:10px 18px;border-radius:10px;font-size:13px;' +
        'z-index:99999;opacity:0;transition:opacity .25s, bottom .25s;max-width:80%;text-align:center;line-height:1.5;' +
        'pointer-events:none;';
      const host = document.getElementById('xhs-app') || document.body;
      host.appendChild(el);
    }
    el.textContent = message;
    const raf = window.requestAnimationFrame || function (fn) { return setTimeout(fn, 16); };
    raf(function () { el.style.opacity = '1'; el.style.bottom = '120px'; });
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.style.opacity = '0'; el.style.bottom = '110px'; }, duration || 2200);
  };

  window.showAlert = function (message) {
    return xhsDialog({ title: '提示', message: message, ok: '知道了' });
  };

  window.showConfirm = function (message, onConfirm) {
    xhsDialog({
      title: '确认',
      message: message,
      ok: '确定',
      cancel: '取消'
    }).then(function (yes) {
      if (typeof onConfirm === 'function') onConfirm(yes);
    });
  };

  function xhsDialog(opt) {
    return new Promise(function (resolve) {
      const mask = document.createElement('div');
      mask.className = 'modal show';
      mask.style.zIndex = '100000';
      mask.innerHTML =
        '<div class="modal-content">' +
          '<div class="modal-title">' + window.escapeHtml(opt.title || '提示') + '</div>' +
          '<div style="font-size:14px;line-height:1.7;color:#333;white-space:pre-wrap;margin-bottom:16px;">' +
            window.escapeHtml(opt.message || '') + '</div>' +
          '<div class="modal-buttons">' +
            (opt.cancel ? '<button class="modal-btn modal-btn-cancel" data-act="no">' + opt.cancel + '</button>' : '') +
            '<button class="modal-btn modal-btn-confirm" data-act="yes">' + (opt.ok || '确定') + '</button>' +
          '</div>' +
        '</div>';
      // 对话框挂在 #xhs-app 内以命中 scoped 样式
      (document.getElementById('xhs-app') || document.body).appendChild(mask);
      const close = function (yes) {
        mask.remove();
        resolve(yes);
      };
      mask.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-act]');
        if (!btn) return;
        close(btn.dataset.act === 'yes');
      });
      // 点遮罩关闭 = 取消
      mask.addEventListener('click', function (e) {
        if (e.target === mask) close(false);
      });
    });
  }

  /* ---------------- AI 通道 ---------------- */
  function withTimeout(promise, ms, fallback) {
    return new Promise(function (resolve) {
      let done = false;
      const timer = setTimeout(function () {
        if (done) return;
        done = true;
        resolve(fallback);
      }, ms);
      promise.then(function (v) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(v);
      }, function () {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(fallback);
      });
    });
  }

  // EPHONE 把 API 配置存在 Dexie 的 apiConfig 表（id='main'）里；
  // 库名被混淆，这里遍历 IndexedDB 找到含该表的库。
  // 注意：数据库被其他标签页占用时 open 会 blocked，必须有兜底，否则会永久 pending。
  function readApiConfigFromIDB() {
    const job = new Promise(function (resolve) {
      if (!window.indexedDB || !indexedDB.databases) return resolve(null);
      indexedDB.databases().then(function (dbs) {
        const names = (dbs || []).map(function (d) { return d.name; }).filter(Boolean);
        let idx = 0;
        (function next() {
          if (idx >= names.length) return resolve(null);
          const name = names[idx++];
          let req;
          try { req = indexedDB.open(name); } catch (e) { return next(); }
          let settled = false;
          const moveOn = function () {
            if (settled) return;
            settled = true;
            next();
          };
          req.onerror = moveOn;
          req.onblocked = moveOn;
          req.onupgradeneeded = function () {
            // 库不存在时会新建，立刻关掉，避免留下空库
            try { req.transaction.abort(); } catch (e) { /* noop */ }
            moveOn();
          };
          req.onsuccess = function () {
            const db = req.result;
            if (!db.objectStoreNames.contains('apiConfig')) {
              db.close(); return moveOn();
            }
            try {
              const tx = db.transaction('apiConfig', 'readonly');
              const q = tx.objectStore('apiConfig').get('main');
              q.onsuccess = function () {
                const rec = q.result;
                db.close();
                if (settled) return;
                if (rec && (rec.proxyUrl || rec.apiUrl)) {
                  settled = true;
                  resolve(rec);
                } else {
                  moveOn();
                }
              };
              q.onerror = function () { db.close(); moveOn(); };
            } catch (e) { db.close(); moveOn(); }
          };
        })();
      }).catch(function () { resolve(null); });
    });
    return withTimeout(job, IDB_TIMEOUT, null);
  }

  XHS.initApi = async function (force) {
    if (XHS.apiReady && !force) return XHS.state.settings;
    const s = XHS.state.settings;
    if (s.apiUrl && (s.apiKey || XHS._apiKey)) {
      if (!s.apiKey) s.apiKey = XHS._apiKey || '';
      XHS.apiReady = true;
      XHS.apiSource = XHS.apiSource === 'none' ? 'saved' : XHS.apiSource;
      return s;
    }

    const rec = await readApiConfigFromIDB();
    if (rec) {
      const base = String(rec.proxyUrl || rec.apiUrl || '').replace(/\/+$/, '');
      s.apiUrl = /\/v\d+$/.test(base) ? base : base + '/v1';
      s.apiKey = rec.apiKey || '';
      XHS._apiKey = s.apiKey;
      s.model = rec.model || '';
      XHS.apiReady = !!s.apiKey;
      XHS.apiSource = 'ephone';
      // 这里只落盘 apiUrl / model，apiKey 由 storageSnapshot 剔除
      await saveState(true);
    } else {
      XHS.apiSource = 'none';
    }
    return s;
  };

  /**
   * 统一 AI 调用
   * @param {string} prompt
   * @param {{json?:boolean, temperature?:number, system?:string}} opt
   */
  XHS.ai = async function (prompt, opt) {
    opt = opt || {};
    const s = await XHS.initApi();
    const key = s.apiKey || XHS._apiKey;
    if (!s.apiUrl || !key || !s.model) {
      throw new Error('未读取到 AI 配置，请先在 EPHONE 的「设置 → API」里配置好接口');
    }
    const messages = [];
    if (opt.system) messages.push({ role: 'system', content: opt.system });
    messages.push({ role: 'user', content: prompt });

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(function () { controller.abort(); }, 60000) : null;
    let res;
    try {
      res = await fetch(s.apiUrl + '/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
        body: JSON.stringify({
          model: s.model,
          messages: messages,
          temperature: typeof opt.temperature === 'number' ? opt.temperature : 0.9
        }),
        signal: controller ? controller.signal : undefined
      });
    } catch (e) {
      throw new Error(e && e.name === 'AbortError' ? 'AI 请求超时，请稍后重试' : 'AI 请求失败：网络异常');
    } finally {
      if (timer) clearTimeout(timer);
    }
    if (!res.ok) throw new Error('API 请求失败：' + res.status);
    const data = await res.json();
    const text = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
    if (!opt.json) return text.trim();

    const m = text.match(/\[[\s\S]*\]/) || text.match(/\{[\s\S]*\}/);
    if (!m) throw new Error('AI 没有返回可解析的 JSON');
    return JSON.parse(m[0]);
  };

  /* ---------------- 图片压缩（发帖/头像/封面统一入口） ---------------- */
  /**
   * 把用户选择的图片压到可存储的尺寸，返回 dataURL。
   * 优先用 browser-image-compression（已本地化到 vendor/），失败则退回 canvas。
   */
  XHS.compressImageFile = async function (file, opt) {
    opt = opt || {};
    const maxSide = opt.maxSide || 1280;
    const maxSizeMB = opt.maxSizeMB || 0.4;
    if (window.imageCompression) {
      try {
        const out = await window.imageCompression(file, {
          maxWidthOrHeight: maxSide,
          maxSizeMB: maxSizeMB,
          useWebWorker: false,
          initialQuality: 0.82
        });
        return await blobToDataUrl(out);
      } catch (e) {
        console.warn('[xhs] 图片压缩库失败，改用 canvas', e);
      }
    }
    const raw = await blobToDataUrl(file);
    return await shrinkDataUrl(raw, maxSide, 0.8);
  };

  function blobToDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      const r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(new Error('读取图片失败')); };
      r.readAsDataURL(blob);
    });
  }

  /* ---------------- EPHONE 角色读取（角色选择用） ---------------- */
  XHS.loadEphoneCharacters = async function () {
    const cached = XHS.state.characters;
    if (cached && cached.length) return cached;

    const job = new Promise(function (resolve) {
      if (!window.indexedDB || !indexedDB.databases) return resolve([]);
      indexedDB.databases().then(function (dbs) {
        const names = (dbs || []).map(function (d) { return d.name; }).filter(Boolean);
        let idx = 0;
        (function next() {
          if (idx >= names.length) return resolve([]);
          let req;
          try { req = indexedDB.open(names[idx++]); } catch (e) { return next(); }
          let settled = false;
          const moveOn = function () { if (settled) return; settled = true; next(); };
          req.onerror = moveOn;
          req.onblocked = moveOn;
          req.onupgradeneeded = function () {
            try { req.transaction.abort(); } catch (e) { /* noop */ }
            moveOn();
          };
          req.onsuccess = function () {
            const db = req.result;
            if (!db.objectStoreNames.contains('chats')) { db.close(); return moveOn(); }
            try {
              const tx = db.transaction('chats', 'readonly');
              const q = tx.objectStore('chats').getAll();
              q.onsuccess = function () {
                db.close();
                if (settled) return;
                settled = true;
                resolve(q.result || []);
              };
              q.onerror = function () { db.close(); moveOn(); };
            } catch (e) { db.close(); moveOn(); }
          };
        })();
      }).catch(function () { resolve([]); });
    });

    const rows = await withTimeout(job, IDB_TIMEOUT, []);

    const list = (rows || []).map(function (r) {
      return {
        id: String(r.id || r.chatId || ''),
        name: r.name || r.title || r.characterName || '未命名角色',
        avatar: r.avatar || r.avatarUrl || r.avatarImage || '',
        role: r.role || r.persona || r.description || ''
      };
    }).filter(function (c) { return c.id && c.name; });

    XHS.state.characters = list;
    return list;
  };

  /* ---------------- 启动 ---------------- */
  XHS.boot = async function () {
    loadState();
    try { await XHS.initApi(); } catch (e) { console.warn('[xhs] 读取 API 配置失败', e); }
  };

  // 供 core 使用
  XHS.defaultState = defaultState;
  XHS.saveState = saveState;
  XHS.saveNow = function () { return saveState(true); };
  XHS.xhsDialog = xhsDialog;
  XHS.shrinkDataUrl = shrinkDataUrl;
})();
