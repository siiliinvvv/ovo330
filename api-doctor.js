/* api-doctor.js — v2.9.61
 * API 连通性自检：定位群聊推进 404 / 401 / CORS 的真实原因。
 * 只读监听 fetch 响应（不改写请求），不保存任何 API Key。
 */
(function () {
  'use strict';
  if (window.__apiDoctorLoaded) return;
  window.__apiDoctorLoaded = true;

  var LOG_KEY = 'ephone-api-doctor-last';
  var BAD_DEEPSEEK = { 'deepseek-chat': 1, 'deepseek-reasoner': 1, 'deepseek-flash': 1, 'deepseek-v3': 1, 'deepseek-r1': 1 };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function tipFor(status, url, model, msg) {
    var text = String(msg || '');
    if (status === 404) {
      if (/\/v1\/v1|\/chat\/completions\/v1/.test(url)) return '反代地址重复拼接了 /v1 或 /chat/completions，请把反代地址填成根地址，如 https://api.deepseek.com。';
      if (/file not found|cannot post|not found/i.test(text)) {
        return '服务端返回「File not found」：反代地址路径不对或未转发 /v1/chat/completions（不是模型名问题）。请把反代地址填成根地址，或确认中转支持 OpenAI 兼容路径。';
      }
      if (BAD_DEEPSEEK[model]) {
        return 'DeepSeek 已下线旧模型名（deepseek-chat / deepseek-reasoner），请在 API 设置把模型改为 deepseek-v4-flash（或 deepseek-v4-pro）。';
      }
      return '请求路径或模型不存在（404）：检查反代地址末尾是否多写了 /v1/chat/completions，以及模型名是否正确。';
    }
    if (status === 401 || status === 403) return 'API Key 无效或无权访问该模型：请确认密钥未过期、账号有余额，改完密钥后点「保存」，并确认群聊使用主 API 的密钥。';
    if (status === 429) return '请求过于频繁或额度用尽，请稍后重试。';
    if (status === 0) return '网络/CORS 失败：浏览器无法直连该端点，请确认反代允许跨域，或检查网络。';
    if (/supported (?:api )?model names|invalid model|model .* (?:not found|does not exist)/i.test(text)) {
      return '模型名与当前反代不匹配：请点「拉取模型」获取该端点真实支持的模型列表，选中并保存后再试。服务端提示：' + text.slice(0, 140);
    }
    return text ? '服务端返回：' + text.slice(0, 160) : '请检查 API 配置。';
  }

  function installPassiveHook() {
    var orig = window.fetch;
    if (typeof orig !== 'function' || orig.__apiDoctor) return;
    function hooked(input, init) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      var model = '';
      try {
        var body = init && init.body;
        if (body && typeof body === 'string') model = (JSON.parse(body).model || '');
      } catch (e) {}
      var p = orig.apply(this, arguments);
      if (p && typeof p.then === 'function') {
        return p.then(function (res) {
          if (res && res.status >= 400 && /chat\/completions|generativelanguage|embeddings/i.test(url)) {
            try {
              res.clone().json().then(function (j) {
                var msg = (j && j.error && (j.error.message || j.error.type)) || res.statusText || '';
                record({ url: url, model: model, status: res.status, msg: msg, at: Date.now() });
              }).catch(function () {
                record({ url: url, model: model, status: res.status, msg: res.statusText || '', at: Date.now() });
              });
            } catch (e) {}
          }
          return res;
        });
      }
      return p;
    }
    hooked.__apiDoctor = true;
    window.fetch = hooked;
  }
  function record(entry) {
    try {
      var list = JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
      if (!Array.isArray(list)) list = [];
      list.unshift(entry);
      localStorage.setItem(LOG_KEY, JSON.stringify(list.slice(0, 12)));
    } catch (e) {}
  }
  function failures() {
    try { return JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); } catch (e) { return []; }
  }

  async function readConfigs() {
    var out = [];
    try {
      if (window.db && window.db.apiConfig && window.db.apiConfig.toArray) {
        var rows = await window.db.apiConfig.toArray();
        (rows || []).forEach(function (r) {
          out.push({
            id: r.id || 'main',
            proxyUrl: r.proxyUrl || r.apiProxyUrl || r.baseUrl || '',
            apiKey: r.apiKey || '',
            model: r.model || ''
          });
        });
      }
    } catch (e) {}
    if (!out.length) {
      var u = (document.getElementById('proxy-url') || {}).value || '';
      var k = (document.getElementById('api-key') || {}).value || '';
      var m = (document.getElementById('api-model') || {}).value || '';
      if (u || k) out.push({ id: 'main', proxyUrl: u, apiKey: k, model: m });
    }
    return out;
  }

  function buildURL(base) {
    base = String(base || '').replace(/\/+$/, '');
    if (/\/chat\/completions$/.test(base)) return base;
    if (/\/v1$/.test(base)) return base + '/chat/completions';
    return base + '/v1/chat/completions';
  }

  async function testConfig(cfg) {
    var url = buildURL(cfg.proxyUrl);
    if (!cfg.proxyUrl || !cfg.apiKey) return { id: cfg.id, url: url, model: cfg.model, status: -1, msg: '未填写反代地址或 API Key', tip: '请先到「API 设置」填写主 API。' };
    if (!cfg.model) return { id: cfg.id, url: url, model: '(空)', status: -1, msg: '未选择模型', tip: '模型为空时自检会误报 401/400：请先点「拉取模型」并选中一个模型，再点「保存」后重新自检。' };
    try {
      var res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.apiKey },
        body: JSON.stringify({ model: cfg.model, messages: [{ role: 'user', content: 'hi' }], max_tokens: 4, stream: false })
      });
      var detail = '';
      try { var j = await res.json(); detail = (j.error && (j.error.message || j.error.type)) || ''; } catch (e) {}
      return { id: cfg.id, url: url, model: cfg.model, status: res.status, msg: detail || res.statusText, tip: tipFor(res.status, url, cfg.model, detail) };
    } catch (e) {
      return { id: cfg.id, url: url, model: cfg.model, status: 0, msg: String(e && e.message || e), tip: tipFor(0, url, cfg.model, '') };
    }
  }

  async function run() {
    var configs = await readConfigs();
    var results = [];
    for (var i = 0; i < configs.length; i++) results.push(await testConfig(configs[i]));
    return results;
  }

  function buildModal() {
    if (document.getElementById('api-doctor-modal')) return;
    var m = document.createElement('div');
    m.id = 'api-doctor-modal';
    m.className = 'stf-modal';
    m.innerHTML =
      '<div class="stf-modal-box" style="max-height:82vh;overflow:auto;">' +
        '<div class="stf-modal-title"><span>API 连通性自检</span><span class="stf-x" data-close="1">×</span></div>' +
        '<div class="stf-stats" id="ad-summary">正在检测主 API…</div>' +
        '<div id="ad-results"></div>' +
        '<div class="stf-stats" id="ad-history"></div>' +
        '<div class="stf-modal-foot">' +
          '<button class="stf-btn" id="ad-fix-ds" style="display:none">一键修正 DeepSeek 模型名</button>' +
          '<button class="stf-btn primary" data-close="1">关闭</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(m);
    m.addEventListener('click', async function (e) {
      if (e.target.closest('[data-close]')) { m.classList.remove('open'); return; }
      if (e.target.id === 'ad-fix-ds') {
        var configs = await readConfigs();
        var fixed = 0;
        for (var i = 0; i < configs.length; i++) {
          if (BAD_DEEPSEEK[configs[i].model] && window.db && window.db.apiConfig && window.db.apiConfig.update) {
            await window.db.apiConfig.update(configs[i].id, { model: 'deepseek-v4-flash' });
            fixed++;
          }
        }
        window.showToast && window.showToast(fixed ? '已修正 ' + fixed + ' 项模型名，请重新检测' : '无需修正');
        if (fixed) open();
      }
    });
  }

  async function open() {
    buildModal();
    var m = document.getElementById('api-doctor-modal');
    m.classList.add('open');
    var sum = document.getElementById('ad-summary');
    var box = document.getElementById('ad-results');
    var hist = document.getElementById('ad-history');
    var fixBtn = document.getElementById('ad-fix-ds');
    sum.textContent = '正在发送最小测试请求…';
    box.innerHTML = '';
    fixBtn.style.display = 'none';
    var results = await run();
    var ok = results.filter(function (r) { return r.status === 200; }).length;
    sum.textContent = results.length
      ? '检测 ' + results.length + ' 项配置 · 正常 ' + ok + ' 项 · 异常 ' + (results.length - ok) + ' 项'
      : '未读取到主 API 配置，请先到「API 设置」填写反代地址、Key 与模型名。';
    box.innerHTML = results.map(function (r) {
      return '<div class="stf-cand" style="display:block;line-height:1.7;margin-bottom:8px;">' +
        '<div><b>' + esc(r.id) + '</b> · model: <code>' + esc(r.model || '(空)') + '</code> · HTTP ' + esc(r.status) + '</div>' +
        '<div style="font-size:11px;color:#999;word-break:break-all;">' + esc(r.url) + '</div>' +
        (r.msg ? '<div style="font-size:11px;color:#c05621;">' + esc(String(r.msg).slice(0, 180)) + '</div>' : '') +
        '<div style="font-size:12px;color:#333;">' + esc(r.tip) + '</div>' +
      '</div>';
    }).join('');
    var canFix = results.some(function (r) { return BAD_DEEPSEEK[r.model]; });
    fixBtn.style.display = canFix ? '' : 'none';
    var fails = failures();
    hist.innerHTML = fails.length
      ? '<div style="font-weight:600;margin-top:8px;">最近记录的失败请求（不含密钥）</div>' +
        fails.slice(0, 5).map(function (f) {
          return '<div style="font-size:11px;line-height:1.6;color:#888;">' + esc(new Date(f.at).toLocaleTimeString()) +
            ' · HTTP ' + esc(f.status) + ' · model ' + esc(f.model || '?') + ' · ' + esc(String(f.msg || '').slice(0, 80)) + '</div>';
        }).join('')
      : '';
  }

  function injectEntry() {
    var anchor = document.getElementById('stf-entry-btn');
    if (!anchor || document.getElementById('ad-entry-btn')) return;
    var row = anchor.closest('.settings-item');
    if (!row || !row.parentNode) return;
    var item = document.createElement('div');
    item.className = 'settings-item';
    item.innerHTML =
      '<div><label>API 连通性自检</label><div class="settings-desc">定位群聊推进 404 / 模型名失效</div></div>' +
      '<button class="settings-mini-btn" id="ad-entry-btn">立即检测</button>';
    row.parentNode.insertBefore(item, row.nextSibling);
    item.querySelector('#ad-entry-btn').addEventListener('click', open);
  }

  function init() {
    installPassiveHook();
    injectEntry();
    var obs = new MutationObserver(function () {
      if (document.getElementById('stf-entry-btn')) { injectEntry(); if (document.getElementById('ad-entry-btn')) obs.disconnect(); }
    });
    try { obs.observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else setTimeout(init, 0);

  window.ApiDoctor = { open: open, run: run, failures: failures, _tipFor: tipFor };
})();
