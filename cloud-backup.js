/* ================================================================== */
/* cloud-backup.js —— GitHub 云端备份 / 恢复 / 一键同步（增强版）        */
/* v2.0 · 20261224（v2.9.67）                                          */
/*                                                                    */
/* 为什么独立文件：原脚本 script.js 是 2MB 混淆产物，其中的备份/恢复     */
/* 逻辑有几个致命问题：                                                 */
/*   1) 恢复前先 clear() 本地所有表，网络一断数据就没了；                */
/*   2) 重新上传已存在的分片时没带 sha（把 contents 响应当成文件内容     */
/*      解析，sha 被丢掉）→ GitHub 422 "sha wasn't supplied"；          */
/*   3) 只同步少量 localStorage，桌面端/移动端大量设置对不上。           */
/*                                                                    */
/* 本版新增：                                                           */
/*   · 修复 sha 获取（直接读 contents 元数据，不再误解码 base64 内容）；  */
/*     PUT 遇到 409/422 时自动重取 sha 再试一次                          */
/*   · localStorage 同步扩大到 ephone- / ovo330_ / ovoii_ / mt_ / xhs_  */
/*   · 一键同步：比对本地/云端内容指纹，自动决定上传或下载；两边都有      */
/*     改动时弹窗让用户选择；自动同步只做静默上传，不会打断当前操作       */
/*   · 接管主脚本的「上传/恢复」按钮与自动备份定时器（capture 拦截）      */
/* ================================================================== */
(function () {
  'use strict';

  var V = 9;
  var LS_BUNDLE_KEY = '__localStorage__';   // 分片里的保留表名，不会写进 IndexedDB
  var PARTBytes = 8 * 1024 * 1024;          // 每片原始 JSON 上限
  var TIMEOUT = 45000;                      // 单次请求超时
  var RETRY = 3;
  var CONCURRENCY = 3;

  var SYNC_HASH_KEY = 'github-last-push-hash';  // 上次同步成功时本地/云端一致的内容指纹
  var SYNC_AT_KEY = 'github-last-sync-at';      // 上次同步成功的时间戳
  var AUTO_KEY = 'ovo330_auto_sync';            // 自动同步开关（主脚本的 github-auto-backup 会被压成 false，避免它跑旧上传器）

  var LS_KEYS = [
    'ephone-life-map-v1', 'ephone-builtin-theme', 'xhs_state_v1',
    'ovoii_chat_group_mode', 'ovoii_chat_group_collapsed', 'ovoii_chat_stories',
    'ovo330_qq_profile_v1', 'ovo330_qq_community_v1'
  ];
  var LS_PREFIXES = ['ephone-', 'ovo330_', 'ovoii_', 'mt_', 'xhs_'];

  var modal = null;
  var statusEl = null;
  var busy = false;
  var background = false;   // 后台模式：隐藏弹窗后在右下角浮动显示进度
  var quietMode = false;    // 自动同步：不弹窗也不显示浮动条
  var mini = null;          // 浮动进度条
  var lastProgress = { text: '', pct: 0 };

  /* ---------------- 基础工具 ---------------- */

  function cfg() {
    return {
      enabled: localStorage.getItem('github-enabled') === 'true',
      user: (localStorage.getItem('github-username') || '').trim(),
      repo: (localStorage.getItem('github-repo') || '').trim(),
      token: (localStorage.getItem('github-token') || '').trim(),
      proxyOn: localStorage.getItem('github-proxy-enabled') === 'true',
      proxy: (localStorage.getItem('github-proxy-url') || '').trim(),
      auto: localStorage.getItem(AUTO_KEY) === 'true'
    };
  }

  function checkConfig(c) {
    if (!c.enabled) throw new Error('请先在「API 设置 → GitHub 云备份」里开启功能');
    if (!c.user || !c.repo || !c.token) {
      throw new Error('缺少配置：用户名 / 仓库名 / Token 必须全部填写并保存');
    }
  }

  function apiBase(c) {
    return 'https://api.github.com/repos/' + encodeURIComponent(c.user) + '/' + encodeURIComponent(c.repo) + '/contents/';
  }

  function apiUrl(c, path, cacheBust) {
    var api = apiBase(c) + path.split('/').map(encodeURIComponent).join('/');
    if (c.proxyOn && c.proxy) {
      var p = c.proxy.replace(/\/+$/, '');
      // 兼容常见的三种 Worker 形式；带 query 的代理改用 url= 参数
      if (p.indexOf('?') >= 0) return p + '&url=' + encodeURIComponent(api) + (cacheBust ? '&t=' + Date.now() : '');
      return p + api.replace('https://api.github.com', '') + (cacheBust ? '?t=' + Date.now() : '');
    }
    return api + (cacheBust ? '?t=' + Date.now() : '');
  }

  function utf8ToBase64(str) {
    var bytes = new TextEncoder().encode(str);
    var out = [], size = 0x8000;
    for (var i = 0; i < bytes.length; i += size) {
      out.push(String.fromCharCode.apply(null, bytes.subarray(i, i + size)));
    }
    return btoa(out.join(''));
  }

  function base64ToUtf64(str) {
    var bin = atob(String(str).replace(/\s/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function explainHttp(res) {
    var map = {
      401: 'Token 无效或已过期',
      403: '没有权限（Token 需 repo 权限；或触发限流）',
      404: '仓库/路径不存在，或 Token 无权访问该私有仓库',
      409: '冲突：文件 SHA 已变化，请重试',
      422: '请求被拒绝（文件已存在但缺少 SHA，或内容/体积超限）',
      429: 'GitHub 限流，请稍后再试'
    };
    return map[res.status] || ('HTTP ' + res.status + ' ' + (res.statusText || ''));
  }

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ---------------- 带超时 / 重试的请求 ---------------- */

  async function ghFetch(c, path, options) {
    options = options || {};
    var lastErr;
    for (var attempt = 1; attempt <= RETRY; attempt++) {
      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, TIMEOUT);
      try {
        var headers = {
          'Authorization': 'token ' + c.token,
          'Accept': options.raw ? 'application/vnd.github.v3.raw' : 'application/vnd.github.v3+json'
        };
        var init = { method: options.method || 'GET', headers: headers, signal: ctrl.signal };
        if (options.body) {
          headers['Content-Type'] = 'application/json';
          init.body = JSON.stringify(options.body);
        }
        var res = await fetch(apiUrl(c, path, !!options.cacheBust), init);
        clearTimeout(timer);
        if (res.ok) return res;
        var msg = explainHttp(res);
        var err = new Error(msg + '（HTTP ' + res.status + '）');
        err.status = res.status;
        // 这些状态码重试没有意义
        if ([400, 401, 403, 404, 409, 422].indexOf(res.status) >= 0) throw err;
        lastErr = err;
      } catch (e) {
        clearTimeout(timer);
        if (e && e.status) {
          if ([400, 401, 403, 404, 409, 422].indexOf(e.status) >= 0) throw e;
        }
        if (e && e.name === 'AbortError') lastErr = new Error('请求超时（' + Math.round(TIMEOUT / 1000) + 's），可能是网络慢或代理不稳定');
        else if (e && e.name === 'TypeError') lastErr = new Error('网络/CORS 失败：请检查代理地址是否支持跨域');
        else lastErr = e;
      }
      if (attempt < RETRY) {
        setProgress('请求失败，' + attempt + '/' + RETRY + ' 次重试：' + lastErr.message);
        await sleep(600 * attempt);
      }
    }
    throw lastErr || new Error('请求失败');
  }

  /* ---------------- 响应解析：兼容 raw / contents / data ---------------- */

  async function readText(res) {
    var text = await res.text();
    var t = text.trim();
    if (!t) return '';
    if (t.charAt(0) === '{' || t.charAt(0) === '[') {
      var obj;
      try { obj = JSON.parse(t); } catch (e) { return text; }
      // contents API 的 base64 形式（代理忽略 Accept 时常见）
      if (obj && obj.content && obj.encoding === 'base64') {
        try { return base64ToUtf64(obj.content); } catch (e) { return text; }
      }
      if (obj && typeof obj.content === 'string' && obj.type === 'file') return obj.content;
    }
    return text;
  }

  async function readJson(res) {
    var text = await readText(res);
    var t = text.trim();
    if (!t) return null;
    try { return JSON.parse(t); } catch (e) {
      // 整段 base64（老备份格式）
      try { return JSON.parse(base64ToUtf64(t)); } catch (e2) {
        throw new Error('备份内容不是有效 JSON');
      }
    }
  }

  async function listDir(c, path) {
    var res = await ghFetch(c, path, {});
    var data = await readJson(res);
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.data)) return data.data;
    return [];
  }

  async function readFile(c, path) {
    var res = await ghFetch(c, path, { raw: true });
    var data = await readJson(res);
    if (data && data.data && typeof data.data === 'object' && !Array.isArray(data.data)) return data.data;
    return data;
  }

  /* 只取文件元数据里的 sha（关键修复：不能走 readJson/readText，否则会把
     base64 内容解码成文件正文，顶层 sha 字段就丢了 → PUT 时报
     "sha wasn't supplied"）。 */
  async function getMetaSha(c, path) {
    try {
      var res = await ghFetch(c, path, { cacheBust: true });
      var text = await res.text();
      var obj = null;
      try { obj = JSON.parse(text); } catch (e) { obj = null; }
      if (obj && typeof obj.sha === 'string' && obj.sha) return obj.sha;
      if (obj && obj.data && typeof obj.data.sha === 'string') return obj.data.sha;
    } catch (e) { /* 新文件 404 属正常 */ }
    return null;
  }

  async function putFile(c, path, obj) {
    var content = utf8ToBase64(JSON.stringify(obj));
    var message = 'EPhone backup ' + new Date().toISOString().slice(0, 19).replace('T', ' ') + ' - ' + path.split('/').pop();
    var sha = await getMetaSha(c, path);
    // 409 / 422 多为 SHA 过期（多设备并发、自动同步与手动同步撞车、
    // GitHub 边缘节点元数据延迟）。指数退避 + 重取 SHA 最多重试 4 次。
    var maxShaTries = 4;
    for (var i = 0; i <= maxShaTries; i++) {
      var body = { message: message, content: content };
      if (sha) body.sha = sha;
      try {
        return await ghFetch(c, path, { method: 'PUT', body: body });
      } catch (e) {
        var st = e && e.status;
        if ((st === 409 || st === 422) && i < maxShaTries) {
          await sleep(350 * (i + 1));
          sha = await getMetaSha(c, path);
          continue;
        }
        throw e;
      }
    }
  }

  /* ---------------- IndexedDB（原生 API，不依赖 Dexie 作用域） ---------------- */

  function openDB() {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open('GeminiChatDB');
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('打开本地数据库失败')); };
    });
  }

  function readTable(db, name) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(name, 'readonly');
      var req = tx.objectStore(name).getAll();
      req.onsuccess = function () { resolve(req.result || []); };
      req.onerror = function () { reject(req.error); };
    });
  }

  /* ---------------- localStorage 快照（随 Dexie 一起走 GitHub） ---------------- */

  function shouldSyncKey(key) {
    if (!key) return false;
    if (key.indexOf('github-') === 0) return false;          // 设备本地配置与 Token 不跨设备
    if (LS_KEYS.indexOf(key) >= 0) return true;
    for (var i = 0; i < LS_PREFIXES.length; i++) {
      if (key.indexOf(LS_PREFIXES[i]) === 0) return true;
    }
    return false;
  }

  function snapshotLocalStorage() {
    var rows = [];
    var seen = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (!shouldSyncKey(key) || seen[key]) continue;
        var val = localStorage.getItem(key);
        if (val != null) { rows.push({ k: key, v: val }); seen[key] = true; }
      }
    } catch (e) { /* ignore */ }
    rows.sort(function (a, b) { return a.k < b.k ? -1 : a.k > b.k ? 1 : 0; });
    return rows;
  }

  function restoreLocalStorage(rows) {
    var n = 0;
    (rows || []).forEach(function (r) {
      if (!r || !r.k || r.v == null) return;
      if (r.k.indexOf('github-') === 0) return;             // 不允许备份覆盖本机 GitHub 配置
      try { localStorage.setItem(r.k, r.v); n++; } catch (e) { /* 配额满则跳过 */ }
    });
    return n;
  }

  function writeTables(db, payload) {
    return new Promise(function (resolve, reject) {
      var names = Object.keys(payload).filter(function (n) {
        return db.objectStoreNames.contains(n) && Array.isArray(payload[n]) && payload[n].length;
      });
      if (!names.length) { resolve(0); return; }
      var tx = db.transaction(names, 'readwrite');
      names.forEach(function (n) {
        var os = tx.objectStore(n);
        payload[n].forEach(function (row) { try { os.put(row); } catch (e) { /* 脏数据跳过 */ } });
      });
      var written = 0;
      tx.oncomplete = function () {
        names.forEach(function (n) { written += payload[n].length; });
        resolve(written);
      };
      tx.onerror = function () { reject(tx.error || new Error('写入本地数据库失败')); };
      tx.onabort = function () { reject(tx.error || new Error('写入被中止')); };
    });
  }

  /* ---------------- 内容指纹（用于判断本地/云端是否一致） ---------------- */

  function fnv(h, s) {
    s = String(s);
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return h >>> 0;
  }

  function rowSample(s) {
    s = String(s);
    if (s.length <= 160) return s;
    return s.length + '|' + s.slice(0, 80) + '|' + s.slice(-80);
  }

  /* 与上传共用同一套遍历，顺便产出一致的指纹 */
  async function collectSnapshot() {
    var db = await openDB();
    var names = Array.prototype.slice.call(db.objectStoreNames);
    var parts = [];
    var current = {}, size = 0, n = 1;
    var totalRows = 0;
    var h = 2166136261;
    for (var i = 0; i < names.length; i++) {
      var table = names[i];
      var rows = await readTable(db, table);
      if (!rows.length) continue;
      totalRows += rows.length;
      h = fnv(h, table + ':' + rows.length);
      for (var ri = 0; ri < rows.length; ri++) {
        var rowStr = JSON.stringify(rows[ri]) || '';
        var rowSize = rowStr.length + table.length + 4;
        if (size + rowSize > PARTBytes && Object.keys(current).length) {
          parts.push({ n: n, data: current });
          current = {}; size = 0; n++;
        }
        if (!current[table]) current[table] = [];
        current[table].push(rows[ri]);
        size += rowSize;
        h = fnv(h, table + '|' + rowSample(rowStr));
      }
    }
    // 把 localStorage 快照作为一个「虚拟表」塞进分片，随 Dexie 一起上传
    var lsRows = snapshotLocalStorage();
    if (lsRows.length) {
      var lsSize = 0;
      lsRows.forEach(function (r) { lsSize += r.k.length + r.v.length + 10; });
      if (size + lsSize > PARTBytes && Object.keys(current).length) {
        parts.push({ n: n, data: current });
        current = {}; size = 0; n++;
      }
      current[LS_BUNDLE_KEY] = lsRows;
      size += lsSize;
      h = fnv(h, 'ls:' + lsRows.length);
      lsRows.forEach(function (r) { h = fnv(h, r.k + '=' + rowSample(r.v)); });
    }
    if (Object.keys(current).length) parts.push({ n: n, data: current });
    var hash = ('0000000' + (h >>> 0).toString(16)).slice(-8);
    return { parts: parts, totalRows: totalRows, tables: names.length, lsRows: lsRows.length, hash: hash };
  }

  /* ---------------- 进度 UI ---------------- */

  function ensureModal() {
    if (modal) return modal;
    var css = document.createElement('style');
    css.id = 'gh-cloud-style';
    css.textContent = [
      '#gh-cloud-backdrop{position:fixed;inset:0;background:rgba(24,26,32,.48);z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px;}',
      '#gh-cloud-panel{background:#fff;border-radius:16px;width:min(460px,100%);box-shadow:0 20px 60px rgba(0,0,0,.22);overflow:hidden;font-family:system-ui,-apple-system,"Microsoft YaHei",sans-serif;}',
      '#gh-cloud-panel h3{margin:0;padding:18px 20px 12px;font-size:16px;color:#2b2f36;border-bottom:1px solid #eef0f3;}',
      '#gh-cloud-body{padding:18px 20px;min-height:96px;max-height:52vh;overflow:auto;font-size:13px;color:#4b5563;line-height:1.7;}',
      '#gh-cloud-body .gh-spinner{width:26px;height:26px;border:3px solid #e6e8ec;border-top-color:#8f6472;border-radius:50%;animation:ghspin .8s linear infinite;margin:0 auto 12px;}',
      '@keyframes ghspin{to{transform:rotate(360deg)}}',
      '#gh-cloud-bar{height:4px;background:#eef0f3;border-radius:4px;overflow:hidden;margin-top:12px;}',
      '#gh-cloud-bar>i{display:block;height:100%;width:10%;background:#8f6472;transition:width .25s;}',
      '#gh-cloud-actions{padding:12px 20px 18px;display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;}',
      '#gh-cloud-actions button{border:0;border-radius:9px;padding:9px 16px;font-size:13px;cursor:pointer;background:#8f6472;color:#fff;}',
      '#gh-cloud-actions button.ghost{background:#f1f2f5;color:#4b5563;}',
      '#github-cloud-status{font-size:12px;line-height:1.6;color:#7c8089;margin-top:8px;}',
      '#github-cloud-status b{color:#4b5563;}',
      /* 冲突选择弹层 */
      '#gh-sync-choice{position:fixed;inset:0;background:rgba(24,26,32,.5);z-index:2147483100;display:flex;align-items:center;justify-content:center;padding:20px;font-family:system-ui,-apple-system,"Microsoft YaHei",sans-serif;}',
      '#gh-sync-choice .gsc-card{background:#fff;border-radius:16px;width:min(400px,100%);padding:20px;box-shadow:0 20px 60px rgba(0,0,0,.25);}',
      '#gh-sync-choice h4{margin:0 0 8px;font-size:15px;color:#2b2f36;}',
      '#gh-sync-choice p{margin:0 0 14px;font-size:13px;color:#5b6470;line-height:1.7;}',
      '#gh-sync-choice .gsc-btns{display:flex;flex-direction:column;gap:8px;}',
      '#gh-sync-choice button{border:0;border-radius:10px;padding:11px 12px;font-size:13px;cursor:pointer;text-align:left;background:#f3f4f7;color:#2b2f36;}',
      '#gh-sync-choice button.primary{background:#8f6472;color:#fff;}',
      '#gh-sync-choice button small{display:block;font-size:11px;opacity:.7;margin-top:2px;}',
      /* 后台浮动进度条 */
      '#gh-cloud-mini{position:fixed;right:16px;bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:2147482900;' +
      'background:#2b2f36;color:#fff;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.28);' +
      'padding:10px 12px;min-width:210px;max-width:min(320px,80vw);cursor:pointer;' +
      'font-family:system-ui,-apple-system,"Microsoft YaHei",sans-serif;font-size:12px;display:none;}',
      '#gh-cloud-mini .gh-mini-hd{display:flex;align-items:center;gap:8px;}',
      '#gh-cloud-mini .gh-mini-ic{width:14px;height:14px;border:2px solid rgba(255,255,255,.35);border-top-color:#e7b8c6;border-radius:50%;animation:ghspin .8s linear infinite;flex:none;}',
      '#gh-cloud-mini.done .gh-mini-ic{border:none;width:auto;height:auto;animation:none;font-size:14px;}',
      '#gh-cloud-mini .gh-mini-txt{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '#gh-cloud-mini .gh-mini-x{color:#9aa0aa;padding:0 2px;}',
      '#gh-cloud-mini .gh-mini-bar{height:3px;background:rgba(255,255,255,.18);border-radius:3px;margin-top:8px;overflow:hidden;}',
      '#gh-cloud-mini .gh-mini-bar>i{display:block;height:100%;background:#e7b8c6;transition:width .25s;}'
    ].join('\n');
    document.head.appendChild(css);

    modal = document.createElement('div');
    modal.id = 'gh-cloud-backdrop';
    modal.innerHTML =
      '<div id="gh-cloud-panel">' +
      '<h3 id="gh-cloud-title">GitHub 云备份</h3>' +
      '<div id="gh-cloud-body"></div>' +
      '<div id="gh-cloud-actions">' +
      ' <button id="gh-cloud-bg" class="ghost" style="display:none;">后台运行</button>' +
      ' <button id="gh-cloud-close" class="ghost">关闭</button>' +
      '</div>' +
      '</div>';
    document.body.appendChild(modal);
    modal.style.display = 'none';
    document.getElementById('gh-cloud-close').addEventListener('click', hideModal);
    document.getElementById('gh-cloud-bg').addEventListener('click', minimize);
    // 后台浮动进度条
    mini = document.createElement('div');
    mini.id = 'gh-cloud-mini';
    mini.innerHTML =
      '<div class="gh-mini-hd"><span class="gh-mini-ic"></span>' +
      '<span class="gh-mini-txt">后台处理中…</span><span class="gh-mini-x">✕</span></div>' +
      '<div class="gh-mini-bar"><i style="width:10%;"></i></div>';
    document.body.appendChild(mini);
    mini.querySelector('.gh-mini-txt').addEventListener('click', restoreModal);
    mini.querySelector('.gh-mini-x').addEventListener('click', function (e) {
      e.stopPropagation();
      mini.style.display = 'none';
    });
    return modal;
  }

  function minimize() {
    background = true;
    if (modal) modal.style.display = 'none';
    updateMini(lastProgress.text, lastProgress.pct, false);
    if (mini) mini.style.display = 'block';
  }

  function restoreModal() {
    background = false;
    if (mini) mini.style.display = 'none';
    if (modal) modal.style.display = 'flex';
  }

  function updateMini(text, pct, done) {
    if (!mini) return;
    mini.classList.toggle('done', !!done);
    var ic = mini.querySelector('.gh-mini-ic');
    if (done) ic.textContent = pct === 0 ? '⚠️' : '✅';
    else ic.textContent = '';
    var t = mini.querySelector('.gh-mini-txt');
    if (t) t.textContent = String(text || '后台处理中…').replace(/<[^>]*>/g, '').slice(0, 60);
    var bar = mini.querySelector('.gh-mini-bar>i');
    if (bar) bar.style.width = Math.max(4, Math.min(100, Number(pct) || 0)) + '%';
  }

  /* 任务结束：后台模式下浮动条显示完成态，几秒后自动收起 */
  function finishMini(text, ok) {
    if (quietMode) return;
    if (!background || !mini) return;
    updateMini(text, ok ? 100 : 0, true);
    mini.style.display = 'block';
    clearTimeout(mini._t);
    mini._t = setTimeout(function () {
      if (mini && mini.classList.contains('done')) mini.style.display = 'none';
    }, 5000);
  }

  function showModal(title, html) {
    if (quietMode) return;
    ensureModal();
    background = false;
    if (mini) mini.style.display = 'none';
    document.getElementById('gh-cloud-title').textContent = title;
    document.getElementById('gh-cloud-body').innerHTML = html;
    var bgBtn = document.getElementById('gh-cloud-bg');
    if (bgBtn) bgBtn.style.display = busy ? '' : 'none';
    modal.style.display = 'flex';
  }

  function hideModal() {
    if (!modal) return;
    if (busy) { minimize(); return; } // 进行中关闭 = 转后台，不中断任务
    modal.style.display = 'none';
  }

  function setProgress(text, pct) {
    if (quietMode) { lastProgress = { text: String(text || ''), pct: typeof pct === 'number' ? pct : lastProgress.pct }; return; }
    ensureModal(); // 配置缺失等早期错误也要有可见结果，不能静默失败
    lastProgress = { text: String(text || ''), pct: typeof pct === 'number' ? pct : lastProgress.pct };
    if (background) { updateMini(lastProgress.text, lastProgress.pct, false); return; }
    modal.style.display = 'flex';
    var body = document.getElementById('gh-cloud-body');
    if (!body) return;
    var msg = body.querySelector('.gh-msg');
    if (!msg) {
      body.innerHTML = '<div class="gh-spinner"></div><div class="gh-msg"></div><div id="gh-cloud-bar"><i></i></div>';
      msg = body.querySelector('.gh-msg');
    }
    msg.textContent = text;
    var bar = body.querySelector('#gh-cloud-bar>i');
    if (bar && typeof pct === 'number') bar.style.width = Math.max(4, Math.min(100, pct)) + '%';
  }

  function setStatus(text, ok) {
    // 设置面板可能被主脚本重新渲染，这里每次按 id 重新取，避免写到已脱离 DOM 的旧节点
    var el = document.getElementById('github-cloud-status');
    if (!el) { buildStatus(); el = document.getElementById('github-cloud-status'); }
    if (!el) return;
    statusEl = el;
    el.innerHTML = '<b>' + (ok ? '✅' : '⚠️') + '</b> ' + String(text || '');
    el.style.color = ok ? '#4b8b62' : '#b4614b';
  }

  function notify(msg) {
    if (quietMode) return;
    if (typeof window.showToast === 'function') window.showToast(msg);
    else console.log('[cloud-backup]', msg);
  }

  /* ---------------- 同步元信息 ---------------- */

  function getSyncHash() {
    try { return localStorage.getItem(SYNC_HASH_KEY) || ''; } catch (e) { return ''; }
  }
  function getLastSyncAt() {
    try { return parseInt(localStorage.getItem(SYNC_AT_KEY) || '0', 10) || 0; } catch (e) { return 0; }
  }
  function setSyncMeta(hash, ts) {
    try {
      if (hash) localStorage.setItem(SYNC_HASH_KEY, hash);
      localStorage.setItem(SYNC_AT_KEY, String(ts || Date.now()));
    } catch (e) {}
  }

  /* ---------------- 上传（内部实现，调用方负责 busy 状态） ---------------- */

  async function doUpload(c, snap, silent) {
    if (!snap) snap = await collectSnapshot();
    if (!snap.parts.length) throw new Error('本地没有可备份的数据');
    background = !!silent;
    if (!silent) showModal('☁️ 上传备份', '<div class="gh-spinner"></div><div class="gh-msg">正在读取本地数据…</div><div id="gh-cloud-bar"><i></i></div>');
    setProgress('共 ' + snap.totalRows + ' 条记录 / ' + snap.parts.length + ' 个分片，开始上传…', 5);

    var date = new Date().toISOString().slice(0, 10);
    var prefix = 'backups/' + date + '/' + (localStorage.getItem('github-filename') || 'ephone_backup').replace(/\.json$/i, '');
    var parts = snap.parts;
    var queue = [], running = 0, errors = [];
    var done = 0;
    function pump() {
      return new Promise(function (resolve) {
        function next() {
          while (running < CONCURRENCY && queue.length && !errors.length) {
            var task = queue.shift();
            running++;
            task().then(function () {
              running--; done++;
              setProgress('已上传 ' + done + '/' + parts.length + ' 片', 5 + Math.round(done / parts.length * 88));
              next();
            }).catch(function (e) { running--; errors.push(e.message); next(); });
          }
          if (!running && (!queue.length || errors.length)) resolve();
        }
        next();
      });
    }
    parts.forEach(function (p) {
      queue.push(function () {
        return putFile(c, prefix + '_part' + p.n + '.json', {
          version: V, type: 'slice', timestamp: Date.now(), part: p.n, total: parts.length, data: p.data
        });
      });
    });
    await pump();
    if (errors.length) throw new Error('上传中断：' + errors[0]);

    // 清单 + 最新指针（先写清单，最后写指针，避免指向半套备份）
    var manifest = {
      version: V, date: date, parts: parts.length, rows: snap.totalRows,
      tables: snap.tables, localStorageKeys: snap.lsRows,
      createdAt: Date.now(), prefix: prefix, bundleHash: snap.hash
    };
    setProgress('写入备份清单…', 96);
    await putFile(c, prefix + '_manifest.json', manifest);
    await putFile(c, 'cloud-backup-latest.json', {
      version: V, date: date, parts: parts.length, rows: snap.totalRows,
      localStorageKeys: snap.lsRows, prefix: prefix, updatedAt: Date.now(),
      bundleHash: snap.hash, device: String(navigator.userAgent || '').slice(0, 80)
    });
    setSyncMeta(snap.hash, Date.now());
    setProgress('备份完成：' + snap.totalRows + ' 条记录，' + parts.length + ' 个分片', 100);
    setStatus('最近上传：' + date + '（' + snap.totalRows + ' 条 / ' + parts.length + ' 片）', true);
    notify('云端备份完成');
    finishMini('上传完成 · ' + snap.totalRows + ' 条记录', true);
    return snap;
  }

  /* ---------------- 下载 / 恢复（内部实现） ---------------- */

  async function discover(c) {
    // 1) 先读 latest 指针
    try {
      var latest = await readFile(c, 'cloud-backup-latest.json');
      if (latest && latest.prefix && latest.parts) return latest;
    } catch (e) { /* 老版本备份没有指针 */ }

    // 2) 退回目录扫描
    var dirs = await listDir(c, 'backups');
    var folders = dirs.filter(function (x) { return x && x.type === 'dir'; })
      .sort(function (a, b) { return String(b.name).localeCompare(String(a.name)); });
    if (!folders.length) throw new Error('仓库里没有找到 backups/ 目录或任何备份');
    var path = folders[0].path;
    var files = await listDir(c, path);
    var groups = {};
    files.forEach(function (f) {
      if (!f || f.type !== 'file') return;
      var m = String(f.name).match(/^(.*)_part(\d+)\.json$/);
      if (!m) return;
      (groups[m[1]] = groups[m[1]] || []).push({ num: parseInt(m[2], 10), path: f.path });
    });
    var keys = Object.keys(groups);
    if (!keys.length) throw new Error('该日期目录下没有找到分片文件');
    // 取分片数最多的那套（旧备份可能残留半套）
    keys.sort(function (a, b) { return groups[b].length - groups[a].length; });
    var chosen = keys[0];
    groups[chosen].sort(function (a, b) { return a.num - b.num; });
    return {
      prefix: path + '/' + chosen,
      parts: groups[chosen].length,
      partPaths: groups[chosen].map(function (x) { return x.path; }),
      date: folders[0].name
    };
  }

  async function doDownload(c, silent) {
    background = !!silent;
    if (!silent) showModal('📥 恢复备份', '<div class="gh-spinner"></div><div class="gh-msg">正在查找云端备份…</div><div id="gh-cloud-bar"><i></i></div>');
    else setProgress('正在查找云端备份…', 5);
    var info = await discover(c);
    var paths = info.partPaths;
    if (!paths && info.prefix) {
      paths = [];
      for (var i = 1; i <= info.parts; i++) paths.push(info.prefix + '_part' + i + '.json');
    }
    setProgress('找到 ' + info.parts + ' 个分片，正在下载并校验…', 8);

    var payload = {};
    var lsSnapshot = [];
    var rows = 0;
    for (var j = 0; j < paths.length; j++) {
      var part = await readFile(c, paths[j]);
      var data = part && part.data ? part.data : part;
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error('第 ' + (j + 1) + ' 片格式无法识别，恢复已中止（本地数据未改动）');
      }
      Object.keys(data).forEach(function (table) {
        if (!Array.isArray(data[table])) return;
        if (table === LS_BUNDLE_KEY) { lsSnapshot = lsSnapshot.concat(data[table]); return; }
        if (!payload[table]) payload[table] = [];
        payload[table] = payload[table].concat(data[table]);
        rows += data[table].length;
      });
      setProgress('已下载并校验 ' + (j + 1) + '/' + paths.length + ' 片', 8 + Math.round((j + 1) / paths.length * 78));
    }
    if (!Object.keys(payload).length && !lsSnapshot.length) throw new Error('备份里没有可恢复的数据表');

    setProgress('校验通过，共 ' + rows + ' 条记录，写入本地…', 90);
    var db = await openDB();
    // 只在事务内清空备份涉及的表，然后写入；任何一步失败整体回滚
    var written = await new Promise(function (resolve, reject) {
      var names = Object.keys(payload).filter(function (n) { return db.objectStoreNames.contains(n); });
      if (!names.length) { resolve(0); return; }
      var tx = db.transaction(names, 'readwrite');
      names.forEach(function (n) {
        var os = tx.objectStore(n);
        os.clear();
        payload[n].forEach(function (row) { try { os.put(row); } catch (e) { /* 跳过脏数据 */ } });
      });
      tx.oncomplete = function () {
        var cnt = 0;
        names.forEach(function (n) { cnt += payload[n].length; });
        resolve(cnt);
      };
      tx.onerror = function () { reject(tx.error || new Error('写入失败')); };
      tx.onabort = function () { reject(tx.error || new Error('写入被中止')); };
    });
    var lsRestored = restoreLocalStorage(lsSnapshot);
    // 恢复后本地内容 = 云端内容，记下指纹与时间，避免下次同步又互相覆盖
    setSyncMeta(info.bundleHash || '', Date.now());
    setProgress('✅ 恢复完成：' + written + ' 条记录 + ' + lsRestored + ' 项本地设置已写入', 100);
    setStatus('最近恢复：' + (info.date || '云端') + '（' + written + ' 条 / ' + lsRestored + ' 项设置）', true);
    notify('云端数据已恢复，正在刷新页面…');
    finishMini('恢复完成 · ' + written + ' 条记录', true);
    return { written: written, lsRestored: lsRestored };
  }

  /* ---------------- 冲突选择弹层 ---------------- */

  function askConflict(remote) {
    return new Promise(function (resolve) {
      var old = document.getElementById('gh-sync-choice');
      if (old) old.remove();
      var box = document.createElement('div');
      box.id = 'gh-sync-choice';
      var remoteTime = remote && remote.updatedAt ? new Date(remote.updatedAt).toLocaleString() : '未知时间';
      box.innerHTML =
        '<div class="gsc-card">' +
        '<h4>本地与云端都有新改动</h4>' +
        '<p>云端备份时间：' + remoteTime + '<br>请选择要保留的一方（另一方会被覆盖）：</p>' +
        '<div class="gsc-btns">' +
        '<button class="primary" data-act="upload">用本机数据覆盖云端<small>当前设备 → 云端（其他设备下次同步会拿到这份）</small></button>' +
        '<button data-act="download">用云端数据覆盖本机<small>云端 → 当前设备（页面会自动刷新）</small></button>' +
        '<button data-act="cancel">先不处理</button>' +
        '</div></div>';
      document.body.appendChild(box);
      box.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('button[data-act]') : null;
        if (!btn) { if (e.target === box) { box.remove(); resolve(null); } return; }
        var act = btn.getAttribute('data-act');
        box.remove();
        resolve(act === 'cancel' ? null : act);
      });
    });
  }

  /* ---------------- 对外：上传 / 恢复 / 一键同步 ---------------- */

  async function upload() {
    if (busy) return;
    busy = true;
    quietMode = false;
    var c = cfg();
    try {
      checkConfig(c);
      ensureModal();
      showModal('☁️ 上传备份', '<div class="gh-spinner"></div><div class="gh-msg">正在读取本地数据…</div><div id="gh-cloud-bar"><i></i></div>');
      setProgress('正在读取本地数据…', 4);
      var snap = await collectSnapshot();
      await doUpload(c, snap, false);
    } catch (e) {
      console.error('[cloud-backup] upload failed', e);
      setProgress('❌ ' + (e && e.message ? e.message : String(e)));
      setStatus('上传失败：' + (e && e.message ? e.message : String(e)), false);
      notify('备份失败：' + (e && e.message ? e.message : String(e)));
      finishMini('上传失败', false);
    } finally {
      busy = false;
      background = false;
      var bbg = document.getElementById('gh-cloud-bg');
      if (bbg) bbg.style.display = 'none';
    }
  }

  async function download() {
    if (busy) return;
    busy = true;
    quietMode = false;
    var c = cfg();
    try {
      checkConfig(c);
      ensureModal();
      showModal('📥 恢复备份', '<div class="gh-spinner"></div><div class="gh-msg">正在查找云端备份…</div><div id="gh-cloud-bar"><i></i></div>');
      await doDownload(c, false);
      setTimeout(function () { window.location.reload(); }, 1200);
    } catch (e) {
      console.error('[cloud-backup] restore failed', e);
      // 关键：失败时本地数据保持原样
      setProgress('❌ ' + (e && e.message ? e.message : String(e)) + '<br><small>本地数据未被修改。</small>');
      setStatus('恢复失败：' + (e && e.message ? e.message : String(e)), false);
      notify('恢复失败：' + (e && e.message ? e.message : String(e)));
      finishMini('恢复失败', false);
    } finally {
      busy = false;
      background = false;
      var bbg = document.getElementById('gh-cloud-bg');
      if (bbg) bbg.style.display = 'none';
    }
  }

  /* 一键同步：静默模式（自动同步）时只自动上传；下载/冲突提示留给手动点击 */
  async function sync(silent) {
    if (busy) return { action: 'busy' };
    busy = true;
    quietMode = !!silent;
    var c = cfg();
    var result = { action: 'none' };
    try {
      checkConfig(c);
      ensureModal();
      if (!silent) showModal('🔄 一键同步', '<div class="gh-spinner"></div><div class="gh-msg">正在比对本地与云端…</div><div id="gh-cloud-bar"><i></i></div>');
      else background = true;

      var remote = null;
      try { remote = await readFile(c, 'cloud-backup-latest.json'); } catch (e) { remote = null; }
      var snap = await collectSnapshot();
      var localHash = getSyncHash();
      var lastSync = getLastSyncAt();
      var remoteHash = (remote && remote.bundleHash) || '';

      if (remote && remoteHash && remoteHash === snap.hash) {
        setSyncMeta(snap.hash, Date.now());
        setStatus('已是最新（本地与云端一致）', true);
        if (!silent) setProgress('✅ 已是最新：本地与云端一致，无需上传下载', 100);
        finishMini('已是最新', true);
        result.action = 'none';
        return result;
      }

      var action = '';
      if (!remote) {
        action = 'upload';                                   // 云端还没有备份
      } else if (!localHash) {
        // 本机从未同步过（新设备/新浏览器）：云端有备份就拉下来
        action = remoteHash && remoteHash !== snap.hash ? 'download' : 'upload';
      } else {
        var localDirty = snap.hash !== localHash;
        var remoteChanged = !!remoteHash && remoteHash !== localHash;
        if (localDirty && remoteChanged) action = 'conflict';
        else if (localDirty) action = 'upload';
        else if (remoteChanged) action = 'download';
        else action = 'upload';
      }

      if (action === 'conflict') {
        if (silent) {
          setStatus('本地与云端都有新改动，请打开「API 设置 → GitHub 云备份」点「一键同步」选择保留哪一方', false);
          result.action = 'conflict';
          return result;
        }
        var pick = await askConflict(remote);
        if (!pick) {
          setProgress('已取消同步（本地与云端均未改动）', 100);
          result.action = 'cancel';
          return result;
        }
        action = pick;
      }

      if (action === 'download') {
        if (silent) {
          // 自动同步不擅自覆盖本机并刷新页面，只在状态里提示
          setStatus('云端有更新（' + (remote && remote.updatedAt ? new Date(remote.updatedAt).toLocaleString() : '未知时间') + '），点「一键同步」拉取到本机', false);
          result.action = 'remote-newer';
          return result;
        }
        result.action = 'download';
        await doDownload(c, false);
        setTimeout(function () { window.location.reload(); }, 1200);
        return result;
      }

      result.action = 'upload';
      var silentUpload = !!silent;
      setProgress('正在上传 ' + snap.totalRows + ' 条记录 / ' + snap.parts.length + ' 个分片…', 5);
      await doUpload(c, snap, silentUpload);
      if (!silent) setProgress('✅ 同步完成：本机数据已上传，云端与本地一致', 100);
      return result;
    } catch (e) {
      console.error('[cloud-backup] sync failed', e);
      setProgress('❌ ' + (e && e.message ? e.message : String(e)));
      setStatus('同步失败：' + (e && e.message ? e.message : String(e)), false);
      if (!silent) notify('同步失败：' + (e && e.message ? e.message : String(e)));
      finishMini('同步失败', false);
      result.action = 'error';
      result.error = String((e && e.message) || e);
      return result;
    } finally {
      busy = false;
      quietMode = false;
      background = false;
      var bbg = document.getElementById('gh-cloud-bg');
      if (bbg) bbg.style.display = 'none';
    }
  }

  /* ---------------- 连接测试 ---------------- */

  async function test() {
    if (busy) return;
    busy = true;
    quietMode = false;
    var c = cfg();
    try {
      checkConfig(c);
      ensureModal();
      showModal('🔌 连接测试', '<div class="gh-spinner"></div><div class="gh-msg">正在连接 GitHub…</div><div id="gh-cloud-bar"><i></i></div>');
      var res = await ghFetch(c, '', {});
      var data = await readJson(res);
      var n = Array.isArray(data) ? data.length : 0;
      setProgress('✅ 连接成功：' + c.user + '/' + c.repo + '，根目录 ' + n + ' 项', 100);
      setStatus('连接正常（' + c.user + '/' + c.repo + '）', true);
    } catch (e) {
      setProgress('❌ ' + (e && e.message ? e.message : String(e)));
      setStatus('连接失败：' + (e && e.message ? e.message : String(e)), false);
    } finally {
      busy = false;
      var bbg = document.getElementById('gh-cloud-bg');
      if (bbg) bbg.style.display = 'none';
    }
  }

  /* ---------------- 自动同步定时器（接管主脚本自动备份） ---------------- */

  function autoEnabled() {
    try { return localStorage.getItem(AUTO_KEY) === 'true'; } catch (e) { return false; }
  }
  function setAuto(on) {
    try { localStorage.setItem(AUTO_KEY, on ? 'true' : 'false'); } catch (e) {}
  }
  function autoIntervalMs() {
    var m = parseInt(localStorage.getItem('github-backup-interval') || '30', 10);
    if (!m || m < 1) m = 30;
    return m * 60000;
  }
  var autoLastTry = 0;
  async function autoTick(force) {
    if (busy || !autoEnabled()) return;
    var c = cfg();
    if (!c.enabled || !c.user || !c.repo || !c.token) return;
    if (!force && Date.now() - autoLastTry < autoIntervalMs()) return;
    autoLastTry = Date.now();
    await sync(true);
  }
  function startAutoTimer() {
    setInterval(function () { autoTick(false); }, 30000);
    setTimeout(function () { autoTick(true); }, 12000);
    // 切回前台时检查一次（手机上从后台回来时云端可能已被桌面端更新）
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') autoTick(false);
    });
    window.addEventListener('online', function () { autoTick(false); });
  }

  /* 主脚本的自动备份定时器读 `github-auto-backup`，我们要让它永远不触发 */
  function neutralizeMainAutoFlag() {
    try {
      var raw = localStorage.getItem('github-auto-backup');
      if (raw === 'true' && !localStorage.getItem(AUTO_KEY)) setAuto(true); // 旧版本迁移
      if (raw !== 'false') localStorage.setItem('github-auto-backup', 'false');
    } catch (e) {}
  }

  /* ---------------- 接管按钮 + 注入 UI ---------------- */

  function buildStatus() {
    var btn = document.getElementById('github-download-btn');
    if (!btn || document.getElementById('github-cloud-status')) return;
    var row = btn.parentNode;
    if (!row || !row.parentNode) return;
    var wrap = document.createElement('div');
    wrap.id = 'github-cloud-status-wrap';
    wrap.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 12px 10px;flex-wrap:wrap;';
    wrap.innerHTML =
      '<div id="github-cloud-status">未进行过云端操作</div>' +
      '<button id="github-cloud-test-btn" class="settings-mini-btn" style="flex-shrink:0;">🔌 测试连接</button>';
    row.parentNode.insertBefore(wrap, row.nextSibling);
    document.getElementById('github-cloud-test-btn').addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation(); test();
    });
    var last = getLastSyncAt();
    if (last) {
      var el = document.getElementById('github-cloud-status');
      if (el) el.innerHTML = '<b>🕘</b> 上次同步：' + new Date(last).toLocaleString();
    }
  }

  function injectSyncButton() {
    var up = document.getElementById('github-upload-btn');
    var row = up && up.parentNode;
    if (!row || document.getElementById('github-sync-btn')) return;
    var b = document.createElement('button');
    b.id = 'github-sync-btn';
    b.className = 'settings-mini-btn';
    b.textContent = '🔄 一键同步';
    b.style.cssText = 'background:#8f6472;color:#fff;border:0;';
    row.insertBefore(b, up);
    // 让三个按钮在小屏也能排开
    row.style.flexWrap = 'wrap';
    row.style.gap = '8px';
  }

  function syncAutoUi() {
    neutralizeMainAutoFlag();
    var sw = document.getElementById('github-auto-backup-switch');
    if (sw && !sw.__ghBound) {
      sw.__ghBound = true;
      sw.addEventListener('change', function () {
        setAuto(!!sw.checked);
        setTimeout(neutralizeMainAutoFlag, 0);
      });
    }
    if (sw && document.getElementById('api-settings-screen') && document.getElementById('api-settings-screen').classList.contains('active')) {
      var want = autoEnabled();
      if (sw.checked !== want) sw.checked = want;
    }
    // 文案更新（只改一次）
    try {
      var item = sw && sw.closest ? sw.closest('.settings-item') : null;
      var lab = item && item.querySelector('label');
      if (lab && lab.textContent.indexOf('自动') >= 0 && lab.textContent.indexOf('同步') < 0) {
        lab.textContent = '自动同步 (分钟)';
      }
    } catch (e) {}
  }

  function installHooks() {
    // capture 阶段拦截：保证主脚本 2MB 里绑定的旧上传/恢复处理器不会执行
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('#github-upload-btn,#github-download-btn,#github-sync-btn') : null;
      if (!t) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      if (t.id === 'github-upload-btn') upload();
      else if (t.id === 'github-download-btn') download();
      else if (t.id === 'github-sync-btn') sync(false);
    }, true);

    // 保存 API 设置时：同步我们的自动同步开关，并把主脚本的自动备份标志压回 false
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('#save-api-settings-btn') : null;
      if (!t) return;
      var sw = document.getElementById('github-auto-backup-switch');
      if (sw) setAuto(!!sw.checked);
      setTimeout(neutralizeMainAutoFlag, 0);
      setTimeout(neutralizeMainAutoFlag, 300);
      setTimeout(syncAutoUi, 600);
    }, true);
  }

  function init() {
    ensureModal(); // 提前建好弹窗与后台浮动条，供后台任务随时使用
    neutralizeMainAutoFlag();
    installHooks();
    injectSyncButton();
    buildStatus();
    syncAutoUi();
    startAutoTimer();
    setInterval(syncAutoUi, 1500);
  }

  window.cloudBackup = {
    upload: upload, download: download, test: test, sync: sync,
    // 供外部查询/触发后台任务
    status: function () { return { busy: busy, background: background, progress: lastProgress, auto: autoEnabled(), lastSyncAt: getLastSyncAt(), lastHash: getSyncHash() }; },
    minimize: minimize, restore: restoreModal,
    AUTO_KEY: AUTO_KEY, SYNC_AT_KEY: SYNC_AT_KEY, SYNC_HASH_KEY: SYNC_HASH_KEY
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
