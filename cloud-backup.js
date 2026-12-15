/* ================================================================== */
/* cloud-backup.js —— GitHub 云端备份 / 恢复（增强版）                  */
/* v1.0 · 20261212v291                                                 */
/*                                                                    */
/* 为什么要独立文件：                                                   */
/*   原脚本 script.js 是 2MB 混淆产物，其中的恢复逻辑有两个致命问题：     */
/*   1) 先把本地所有表 clear()，再逐片下载 —— 网络一断数据就没了；       */
/*   2) 只认 raw 响应；代理忽略 Accept 头时拿到 contents JSON，           */
/*      JSON.parse 成功但结构不对，于是一片都没恢复，还提示"成功"。       */
/* 这里用 cloneNode 摘掉旧按钮监听，换成下面的实现，不动主脚本。          */
/*                                                                    */
/* 增强点：                                                             */
/*   · 下载全部完成后才在同一个 IndexedDB 事务里写入，失败不动本地数据    */
/*   · 兼容 raw / contents(base64) / {"data":...} 三种响应               */
/*   · 统一超时、重试、错误码中文提示                                     */
/*   · 上传写入 _manifest.json + latest 指针，避免旧分片混入              */
/*   · 显式进度、连接测试、最后结果状态                                   */
/* ================================================================== */
(function () {
  'use strict';

  var V = 8;
  // 需要一起走 GitHub 的 localStorage 数据（生活地图/美化/小红书/消息分组等）
  // 这些原本只在本地，不进 Dexie，旧的云备份根本带不走。
  var LS_KEYS = [
    'ephone-life-map-v1', 'ephone-builtin-theme', 'xhs_state_v1',
    'ovoii_chat_group_mode', 'ovoii_chat_group_collapsed', 'ovoii_chat_stories',
    'ovo330_qq_profile_v1', 'ovo330_qq_community_v1'
  ];
  var LS_BUNDLE_KEY = '__localStorage__';   // 分片里的保留表名，不会写进 IndexedDB
  var PARTBytes = 8 * 1024 * 1024;      // 每片原始 JSON 上限
  var TIMEOUT = 45000;                 // 单次请求超时
  var RETRY = 3;
  var CONCURRENCY = 3;

  var modal = null;
  var statusEl = null;
  var busy = false;
  var background = false;   // 后台模式：隐藏弹窗后在右下角浮动显示进度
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
      proxy: (localStorage.getItem('github-proxy-url') || '').trim()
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
      422: '内容不合法或文件过大',
      429: 'GitHub 限流，请稍后再试'
    };
    return map[res.status] || ('HTTP ' + res.status + ' ' + (res.statusText || ''));
  }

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
        // 这些状态码重试没有意义
        if ([400, 401, 403, 404, 422].indexOf(res.status) >= 0) throw new Error(msg);
        lastErr = new Error(msg);
      } catch (e) {
        clearTimeout(timer);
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

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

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

  async function putFile(c, path, obj) {
    var content = utf8ToBase64(JSON.stringify(obj));
    // 先取 sha（新文件 404 属正常）
    var sha = null;
    try {
      var res = await ghFetch(c, path, { cacheBust: true });
      if (res.ok) {
        var meta = await readJson(res);
        if (meta && meta.sha) sha = meta.sha;
      }
    } catch (e) { /* 新文件 */ }
    var body = {
      message: 'EPhone backup ' + new Date().toISOString().slice(0, 10) + ' - ' + path.split('/').pop(),
      content: content
    };
    if (sha) body.sha = sha;
    await ghFetch(c, path, { method: 'PUT', body: body });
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
      var req = db.transaction(name, 'readonly').objectStore(name).getAll();
      req.onsuccess = function () { resolve(req.result || []); };
      req.onerror = function () { reject(req.error); };
    });
  }

  /* ---------------- localStorage 快照（随 Dexie 一起走 GitHub） ---------------- */
  function snapshotLocalStorage() {
    var rows = [];
    LS_KEYS.forEach(function (k) {
      var v = localStorage.getItem(k);
      if (v != null) rows.push({ k: k, v: v });
    });
    // 补充所有 ephone-* 前缀的自定义数据，避免新增功能漏备份
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (!key || key.indexOf('ephone-') !== 0) continue;
        if (rows.some(function (r) { return r.k === key; })) continue;
        var val = localStorage.getItem(key);
        if (val != null) rows.push({ k: key, v: val });
      }
    } catch (e) { /* ignore */ }
    return rows;
  }

  function restoreLocalStorage(rows) {
    var n = 0;
    (rows || []).forEach(function (r) {
      if (!r || !r.k || r.v == null) return;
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
      '#gh-cloud-actions{padding:12px 20px 18px;display:flex;justify-content:flex-end;gap:8px;}',
      '#gh-cloud-actions button{border:0;border-radius:9px;padding:9px 16px;font-size:13px;cursor:pointer;background:#8f6472;color:#fff;}',
      '#gh-cloud-actions button.ghost{background:#f1f2f5;color:#4b5563;}',
      '#github-cloud-status{font-size:12px;line-height:1.6;color:#7c8089;margin-top:8px;}',
      '#github-cloud-status b{color:#4b5563;}',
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
    if (!background || !mini) return;
    updateMini(text, ok ? 100 : 0, true);
    mini.style.display = 'block';
    clearTimeout(mini._t);
    mini._t = setTimeout(function () {
      if (mini && mini.classList.contains('done')) mini.style.display = 'none';
    }, 5000);
  }

  function showModal(title, html) {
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
    ensureModal(); // 配置缺失等早期错误也要有可见结果，不能静默失败
    lastProgress = { text: String(text || ''), pct: typeof pct === 'number' ? pct : lastProgress.pct };
    if (background) { updateMini(lastProgress.text, lastProgress.pct, false); return; }
    modal.style.display = 'flex';
    var body = document.getElementById('gh-cloud-body');
    if (!body) return;
    var spinner = body.querySelector('.gh-spinner');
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
    var el = document.getElementById('github-cloud-status') || statusEl;
    if (!el) return;
    statusEl = el;
    el.innerHTML = '<b>' + (ok ? '✅' : '⚠️') + '</b> ' + text;
    el.style.color = ok ? '#4b8b62' : '#b4614b';
  }

  function notify(msg) {
    if (typeof window.showToast === 'function') window.showToast(msg);
    else console.log('[cloud-backup]', msg);
  }

  /* ---------------- 上传 ---------------- */

  async function upload() {
    if (busy) return;
    busy = true;
    var c = cfg();
    try {
      checkConfig(c);
      showModal('☁️ 上传备份', '<div class="gh-spinner"></div><div class="gh-msg">正在读取本地数据…</div><div id="gh-cloud-bar"><i></i></div>');
      var db = await openDB();
      var names = Array.prototype.slice.call(db.objectStoreNames);
      var parts = [];
      var current = {}, size = 0, n = 1;
      var totalRows = 0;
      for (var i = 0; i < names.length; i++) {
        var table = names[i];
        var rows = await readTable(db, table);
        if (!rows.length) continue;
        totalRows += rows.length;
        for (var ri = 0; ri < rows.length; ri++) {
          var rowSize = JSON.stringify(rows[ri]).length + table.length + 4;
          if (size + rowSize > PARTBytes && Object.keys(current).length) {
            parts.push({ n: n, data: current });
            current = {}; size = 0; n++;
          }
          if (!current[table]) current[table] = [];
          current[table].push(rows[ri]);
          size += rowSize;
        }
      }
      // 把 localStorage 快照作为一个「虚拟表」塞进分片，随 Dexie 一起上传
      var lsRows = snapshotLocalStorage();
      if (lsRows.length) {
        var lsSize = JSON.stringify(lsRows).length;
        if (size + lsSize > PARTBytes && Object.keys(current).length) {
          parts.push({ n: n, data: current });
          current = {}; size = 0; n++;
        }
        current[LS_BUNDLE_KEY] = lsRows;
        size += lsSize;
      }
      if (Object.keys(current).length) parts.push({ n: n, data: current });
      if (!parts.length) throw new Error('本地没有可备份的数据');

      var date = new Date().toISOString().slice(0, 10);
      var prefix = 'backups/' + date + '/' + (localStorage.getItem('github-filename') || 'ephone_backup').replace(/\.json$/i, '');
      setProgress('共 ' + totalRows + ' 条记录 / ' + parts.length + ' 个分片，开始上传…', 5);

      var queue = [], running = 0, errors = [];
      function pump() {
        return new Promise(function (resolve) {
          function next() {
            while (running < CONCURRENCY && queue.length && !errors.length) {
              var task = queue.shift();
              running++;
              task().then(function () { running--; setProgress('已上传 ' + done + '/' + parts.length + ' 片', 5 + Math.round(done / parts.length * 88)); next(); })
                .catch(function (e) { running--; errors.push(e.message); next(); });
            }
            if (!running && (!queue.length || errors.length)) resolve();
          }
          next();
        });
      }
      var done = 0;
      parts.forEach(function (p) {
        queue.push(function () {
          return putFile(c, prefix + '_part' + p.n + '.json', {
            version: V, type: 'slice', timestamp: Date.now(), part: p.n, total: parts.length, data: p.data
          }).then(function () { done++; });
        });
      });
      await pump();
      if (errors.length) throw new Error('上传中断：' + errors[0]);

      // 清单 + 最新指针（先写清单，最后写指针，避免指向半套备份）
      var manifest = {
        version: V, date: date, parts: parts.length, rows: totalRows,
        tables: names.length, localStorageKeys: lsRows.length,
        createdAt: Date.now(), prefix: prefix
      };
      setProgress('写入备份清单…', 96);
      await putFile(c, prefix + '_manifest.json', manifest);
      await putFile(c, 'cloud-backup-latest.json', {
        version: V, date: date, parts: parts.length, rows: totalRows,
        localStorageKeys: lsRows.length, prefix: prefix, updatedAt: Date.now()
      });
      setProgress('备份完成：' + totalRows + ' 条记录，' + parts.length + ' 个分片', 100);
      setStatus('最近上传：' + date + '（' + totalRows + ' 条 / ' + parts.length + ' 片）', true);
      notify('云端备份完成');
      finishMini('上传完成 · ' + totalRows + ' 条记录', true);
    } catch (e) {
      console.error('[cloud-backup] upload failed', e);
      setProgress('❌ ' + (e && e.message ? e.message : String(e)));
      setStatus('上传失败：' + (e && e.message ? e.message : String(e)), false);
      notify('备份失败：' + (e && e.message ? e.message : String(e)));
      finishMini('上传失败', false);
    } finally {
      busy = false;
      var bbg = document.getElementById('gh-cloud-bg');
      if (bbg) bbg.style.display = 'none';
    }
  }

  /* ---------------- 下载 / 恢复 ---------------- */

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

  async function download() {
    if (busy) return;
    busy = true;
    var c = cfg();
    try {
      checkConfig(c);
      showModal('📥 恢复备份', '<div class="gh-spinner"></div><div class="gh-msg">正在查找云端备份…</div><div id="gh-cloud-bar"><i></i></div>');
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
      setProgress('✅ 恢复完成：' + written + ' 条记录 + ' + lsRestored + ' 项本地设置已写入', 100);
      setStatus('最近恢复：' + (info.date || '云端') + '（' + written + ' 条 / ' + lsRestored + ' 项设置）', true);
      notify('云端数据已恢复，正在刷新页面…');
      finishMini('恢复完成 · ' + written + ' 条记录', true);
      setTimeout(function () { window.location.reload(); }, background ? 3000 : 1200);
    } catch (e) {
      console.error('[cloud-backup] restore failed', e);
      // 关键：失败时本地数据保持原样
      setProgress('❌ ' + (e && e.message ? e.message : String(e)) + '<br><small>本地数据未被修改。</small>');
      setStatus('恢复失败：' + (e && e.message ? e.message : String(e)), false);
      notify('恢复失败：' + (e && e.message ? e.message : String(e)));
      finishMini('恢复失败', false);
    } finally {
      busy = false;
      var bbg = document.getElementById('gh-cloud-bg');
      if (bbg) bbg.style.display = 'none';
    }
  }

  /* ---------------- 连接测试 ---------------- */

  async function test() {
    if (busy) return;
    busy = true;
    var c = cfg();
    try {
      checkConfig(c);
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

  /* ---------------- 替换旧按钮 + 注入状态 ---------------- */

  function replaceButton(id, handler) {
    var old = document.getElementById(id);
    if (!old) return;
    var fresh = old.cloneNode(true);
    old.parentNode.replaceChild(fresh, old);
    fresh.addEventListener('click', handler);
  }

  function buildStatus() {
    var btn = document.getElementById('github-download-btn');
    if (!btn || document.getElementById('github-cloud-status')) return;
    var row = btn.parentNode;
    if (!row || !row.parentNode) return;
    var wrap = document.createElement('div');
    wrap.id = 'github-cloud-status-wrap';
    wrap.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 12px 10px;';
    wrap.innerHTML =
      '<div id="github-cloud-status">未进行过云端操作</div>' +
      '<button id="github-cloud-test-btn" class="settings-mini-btn" style="flex-shrink:0;">🔌 测试连接</button>';
    row.parentNode.insertBefore(wrap, row.nextSibling);
    document.getElementById('github-cloud-test-btn').addEventListener('click', test);
  }

  function init() {
    ensureModal(); // 提前建好弹窗与后台浮动条，供后台任务随时使用
    replaceButton('github-upload-btn', upload);
    replaceButton('github-download-btn', download);
    buildStatus();
  }

  window.cloudBackup = {
    upload: upload, download: download, test: test,
    // 供外部查询/触发后台任务
    status: function () { return { busy: busy, background: background, progress: lastProgress }; },
    minimize: minimize, restore: restoreModal
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
