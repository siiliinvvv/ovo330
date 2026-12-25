/* api-model-fetch.js —— 修复「拉取模型」在非标准 /models 返回下报
 * `undefined is not an object (evaluating 'list.forEach')` 的崩溃 v2.9.69
 *
 * 主脚本 _0xaf3c9e 的逻辑：
 *   1) 只认 OpenAI 的 { data: [...] }（Gemini 原生只认 { models: [...] }）；
 *   2) 反代地址固定拼 '/v1/models'，填了带 /v1 或完整 .../chat/completions 的地址会拼错；
 *   3) 副 API 的「反代地址 / API Key 留空使用主 API」提示只是占位符，代码里没做回退；
 *   4) 非 2xx 只提示「无法获取模型列表」，接口自己返回的报错信息（key 无效/余额不足）看不到。
 *
 * 这里在捕获阶段接管两个「拉取」按钮（拦掉主脚本的 click 监听），自己实现：
 *   - 副 API 留空自动回退主 API 的地址/Key；
 *   - URL 规范化（/v1、/chat/completions、Gemini 原生 /v1beta、/openai 兼容入口）；
 *   - 兼容多种模型列表返回：根数组、{data}、{models}、{list}/{items}/{result}/{models_list}、
 *     {data:{models}}；条目支持 id/model/name/model_name/value（Gemini 的 models/ 前缀会去掉）；
 *   - 失败时给出 HTTP 状态 + 接口报错 message（或返回片段），不再抛出混淆堆栈；
 *   - 成功后重填 <select> 并保留原来选中的模型。
 */
(function () {
  'use strict';
  var VERSION = '20261224a';
  var TIMEOUT_MS = 20000;
  var BANNED = ['api521.pro', 'api520.pro'];
  if (window.__apiModelFetchInstalled) return;
  window.__apiModelFetchInstalled = true;

  function trimSlash(u) { return String(u || '').trim().replace(/\/+$/, ''); }

  function pickKey(raw) {
    var k = String(raw || '').trim();
    if (!k) return '';
    var parts = k.split(/[,\n，]+/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (!parts.length) return k;
    return parts[Math.floor(Math.random() * parts.length)];
  }

  function buildUrl(base, key) {
    base = trimSlash(base);
    var enc = encodeURIComponent(key || '');
    var gemHost = /generativelanguage\.googleapis\.com/i.test(base);
    if (/\/openai$/i.test(base)) return { url: base + '/models', gemini: false };
    if (gemHost) {
      if (/\/models\/?$/i.test(base)) return { url: base.replace(/\/+$/, '') + '?key=' + enc, gemini: true };
      if (/\/v\d+(?:beta|alpha)?\d*$/i.test(base)) return { url: base + '/models?key=' + enc, gemini: true };
      return { url: base + '/v1beta/models?key=' + enc, gemini: true };
    }
    if (/\/models$/i.test(base)) return { url: base, gemini: false };
    if (/\/chat\/completions$/i.test(base)) return { url: base.replace(/\/chat\/completions$/i, '/models'), gemini: false };
    if (/\/v\d+(?:beta|alpha)?(?:\.\d+)?$/i.test(base)) return { url: base + '/models', gemini: false };
    return { url: base + '/v1/models', gemini: false };
  }

  function pickArray(j) {
    if (!j) return [];
    if (Array.isArray(j)) return j;
    if (typeof j === 'string') {
      // 少数反代把 JSON 再包一层字符串
      try { return pickArray(JSON.parse(j)); } catch (e) { return []; }
    }
    if (typeof j !== 'object') return [];
    var keys = ['data', 'models', 'list', 'items', 'result', 'results', 'model_list', 'modelList', 'available_models', 'availableModels'];
    for (var i = 0; i < keys.length; i++) {
      var v = j[keys[i]];
      if (Array.isArray(v)) return v;
      if (v && typeof v === 'object') {
        var nk = ['data', 'models', 'list', 'items', 'result', 'results', 'model_list'];
        for (var t = 0; t < nk.length; t++) {
          if (Array.isArray(v[nk[t]])) return v[nk[t]];
        }
      }
    }
    // { models: { 'gpt-4o': {...}, ... } } 这种 map 形态
    if (j.models && typeof j.models === 'object') {
      var mapKeys = Object.keys(j.models);
      if (mapKeys.length) return mapKeys;
    }
    return [];
  }

  function idOf(item) {
    if (typeof item === 'string') return item.trim();
    if (!item || typeof item !== 'object') return '';
    var id = item.id || item.model || item.modelName || item.model_name || item.name || item.slug || item.value;
    if (typeof id !== 'string') return '';
    id = id.trim();
    if (id.indexOf('models/') === 0) id = id.slice(7);
    return id;
  }

  function normalizeModels(j) {
    var raw = pickArray(j);
    var out = [], seen = {};
    for (var i = 0; i < raw.length; i++) {
      var id = idOf(raw[i]);
      if (!id || seen[id]) continue;
      seen[id] = 1;
      out.push(id);
    }
    return out;
  }

  function errMessage(j, text) {
    try {
      if (j && typeof j === 'object') {
        var e = j.error || j;
        if (typeof e === 'string') return e;
        if (e && typeof e === 'object') {
          if (typeof e.message === 'string' && e.message) return e.message;
          if (typeof e.msg === 'string' && e.msg) return e.msg;
          if (typeof e.detail === 'string' && e.detail) return e.detail;
          if (e.error && typeof e.error === 'object' && e.error.message) return String(e.error.message);
        }
        if (typeof j.message === 'string' && j.message) return j.message;
        if (typeof j.msg === 'string' && j.msg) return j.msg;
        if (typeof j.detail === 'string' && j.detail) return j.detail;
      }
      if (typeof j === 'string' && j.trim()) return j.trim().slice(0, 160);
    } catch (e2) {}
    return String(text || '').replace(/\s+/g, ' ').trim().slice(0, 160);
  }

  function flatten(text) { return String(text || '').replace(/\s+/g, ' ').trim(); }

  function fillSelect(selectId, models) {
    var sel = document.getElementById(selectId);
    if (!sel) return 0;
    var prev = '';
    try { prev = sel.value || ''; } catch (e) {}
    sel.innerHTML = '';
    for (var i = 0; i < models.length; i++) {
      var opt = document.createElement('option');
      opt.value = models[i];
      opt.textContent = models[i];
      if (models[i] === prev) opt.selected = true;
      sel.appendChild(opt);
    }
    return models.length;
  }

  function readInput(id) {
    var el = document.getElementById(id);
    return el && typeof el.value === 'string' ? el.value.trim() : '';
  }

  function jobOf(which) {
    if (which === 'secondary') {
      var secProxy = readInput('secondary-proxy-url');
      var secKey = readInput('secondary-api-key');
      var mainProxy = readInput('proxy-url');
      var mainKey = readInput('api-key');
      return {
        proxy: secProxy || mainProxy,
        key: secKey || mainKey,
        selectId: 'secondary-model-select',
        label: '副 API'
      };
    }
    return {
      proxy: readInput('proxy-url'),
      key: readInput('api-key'),
      selectId: 'model-select',
      label: '主 API'
    };
  }

  function alertFail(msg) {
    try { alert('拉取模型失败: ' + msg); } catch (e) {}
  }

  function runFetch(job, btn) {
    if (!job.proxy) return alertFail((job.label === '副 API' ? '副 API 与主 API 的' : '') + '反代地址未填写');
    if (!job.key) return alertFail((job.label === '副 API' ? '副 API 与主 API 的 ' : '') + 'API Key 未填写');
    for (var b = 0; b < BANNED.length; b++) {
      if (job.proxy.indexOf(BANNED[b]) >= 0) {
        alert('无法连接：该 API 域名已被系统屏蔽。');
        return;
      }
    }
    if (btn && btn.getAttribute('data-busy') === '1') return;
    if (btn) { btn.setAttribute('data-busy', '1'); btn.disabled = true; }

    var key = pickKey(job.key);
    var built = buildUrl(job.proxy, key);
    var url = built.url;
    var headers = {};
    if (!built.gemini) headers['Authorization'] = 'Bearer ' + key;

    var ctl = (typeof AbortController === 'function') ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { try { ctl.abort(); } catch (e) {} }, TIMEOUT_MS) : null;
    var opts = { method: 'GET', headers: headers };
    if (ctl) opts.signal = ctl.signal;

    fetch(url, opts).then(function (res) {
      return res.text().then(function (text) {
        return { res: res, text: text };
      });
    }).then(function (r) {
      if (timer) clearTimeout(timer);
      var res = r.res, text = r.text || '';
      var json = null;
      try { json = text ? JSON.parse(text) : null; } catch (e) { json = null; }

      if (!res.ok) {
        var detail = errMessage(json, text);
        alertFail('HTTP ' + res.status + (detail ? ' · ' + detail : '') + '（' + url + '）');
        return;
      }
      if (json === null) {
        var snippet = flatten(text).slice(0, 140);
        alertFail('返回的不是 JSON（' + url + '）' + (snippet ? '：' + snippet : '（空响应）'));
        return;
      }
      var models = normalizeModels(json);
      if (!models.length) {
        var snip = flatten(text).slice(0, 160);
        if (json && (json.choices || json.candidates)) {
          alertFail('该地址返回的是对话响应而不是模型列表（离线兜底或反代未转发 /models）｜' + url + (snip ? '｜返回片段: ' + snip : ''));
          return;
        }
        var err = errMessage(json, '');
        alertFail('接口返回中没有找到模型列表（' + url + '）' + (err ? '｜接口报错: ' + err : (snip ? '｜返回片段: ' + snip : '')));
        return;
      }
      var n = fillSelect(job.selectId, models);
      alert('模型列表已更新（共 ' + n + ' 个）');
    }).catch(function (err) {
      if (timer) clearTimeout(timer);
      var msg = (err && err.message) ? err.message : String(err);
      if (/abort/i.test(msg)) msg = '请求超时（' + Math.round(TIMEOUT_MS / 1000) + ' 秒），请检查反代地址或网络';
      else if (/load failed|failed to fetch|networkerror|network request failed/i.test(msg)) msg = '网络请求失败（反代地址不可达或跨域被拒）: ' + msg;
      alertFail(msg + '（' + url + '）');
    }).then(function () {
      if (btn) { btn.removeAttribute('data-busy'); btn.disabled = false; }
    });
  }

  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('#fetch-models-btn, #fetch-secondary-models-btn') : null;
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    var which = t.id === 'fetch-secondary-models-btn' ? 'secondary' : 'main';
    try { runFetch(jobOf(which), t); } catch (err) { alertFail(err && err.message ? err.message : String(err)); }
  }, true);

  window.ApiModelFetch = {
    VERSION: VERSION,
    buildUrl: buildUrl,
    normalizeModels: normalizeModels,
    runFetch: function (which) { runFetch(jobOf(which || 'main'), null); }
  };
})();
