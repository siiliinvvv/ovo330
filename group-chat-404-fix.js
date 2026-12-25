/* group-chat-404-fix.js — v2.9.63
 * 群聊 404 自愈与诊断（纯前端旁路，不动混淆 script.js）
 *
 * 现象：同一套主 API 配置下，私聊正常，群聊返回 404（"File not found" / 模型或路径不存在）。
 * 根因面：群聊请求体 = 多角色人设 + 群聊规则 + 世界观 + 长期记忆 + 事实卡 + 状态注入，
 *         体积常为私聊数倍，容易触发中转/反代的大小或路径限制；反代地址多写 /v1 也会 404。
 *
 * 三层处理（只作用于群聊，私聊零改动）：
 *   ① 前置瘦身：群聊 system 超过阈值时保留头尾与记忆要点、去重重复注入块；
 *   ② 路径规范化：修正 /v1/v1、/chat/completions/v1、末尾缺 /chat/completions；
 *   ③ 404 降级重试：按最小上下文（≤5000 字 system + 最近 6 条消息）重试一次，
 *      成功则静默返回，失败则保留原 404 并记录完整诊断（不含 API Key）。
 *
 * 存储：localStorage['ephone-group404-diag']（ephone- 前缀，自动纳入云备份）。
 */
(function () {
  'use strict';
  if (window.__g404FixLoaded) return;
  window.__g404FixLoaded = true;

  var DIAG_KEY = 'ephone-group404-diag';
  var CFG_KEY = 'ephone-group404-cfg';
  var CFG = { maxSysChars: 16000, maxMessages: 24, retrySysChars: 5000, retryMessages: 6, enabled: true };
  try {
    var saved = JSON.parse(localStorage.getItem(CFG_KEY) || '{}');
    if (saved && typeof saved === 'object') Object.assign(CFG, saved);
  } catch (e) {}

  var groupCache = { at: 0, map: null };
  var transport = null;   // 可选传输层覆盖（仅诊断/测试用；默认 null 走完整 hook 链）

  function now() { return Date.now(); }
  function esc(s) { return String(s == null ? '' : s); }
  function record(entry) {
    try {
      var list = JSON.parse(localStorage.getItem(DIAG_KEY) || '[]');
      if (!Array.isArray(list)) list = [];
      list.unshift(Object.assign({ at: now() }, entry));
      localStorage.setItem(DIAG_KEY, JSON.stringify(list.slice(0, 16)));
    } catch (e) {}
  }
  function diag() {
    try { return JSON.parse(localStorage.getItem(DIAG_KEY) || '[]'); } catch (e) { return []; }
  }
  function lastFailure() {
    var d = diag();
    for (var i = 0; i < d.length; i++) if (d[i].status === 404 && !d[i].recovered) return d[i];
    return null;
  }

  /* ---------- 群聊判定 ---------- */
  function groupTitleMap() {
    if (groupCache.map && now() - groupCache.at < 2000) return groupCache.map;
    var map = {};
    try {
      var chatEl = document.getElementById('chat-interface-screen');
      var titleEl = document.getElementById('chat-header-title');
      if (chatEl && chatEl.classList.contains('active') && titleEl && window.db && window.db.chats) {
        var title = String(titleEl.textContent || '').trim();
        window.db.chats.toArray().then(function (rows) {
          (rows || []).forEach(function (c) {
            if (c && c.isGroup && (c.name === title || c.originalName === title)) map[title] = true;
          });
          groupCache = { at: now(), map: map };
        }).catch(function () {});
      }
    } catch (e) {}
    return groupCache.map || map;
  }

  var GROUP_MARKERS = [
    '群聊规则', '群成员', '【群聊】', '统一世界观设定', '你的互动对象（用户和其他角色）',
    '群聊中的用户', '继续这场群聊', '群视频通话', '群内成员', '群聊消息'
  ];
  function isGroupPrompt(sysText, payload) {
    var s = String(sysText || '');
    for (var i = 0; i < GROUP_MARKERS.length; i++) {
      if (s.indexOf(GROUP_MARKERS[i]) >= 0) return true;
    }
    // 群聊 UI 标题兜底
    var title = (document.getElementById('chat-header-title') || {}).textContent || '';
    if (title && groupTitleMap()[String(title).trim()]) return true;
    // 群聊批量发言的 user 消息特征
    var msgs = payload && payload.messages;
    if (Array.isArray(msgs) && msgs.length) {
      var u = msgs[msgs.length - 1];
      if (u && u.role === 'user' && /请所有AI角色|分别扮演每一个群成员|继续这场群聊/.test(String(u.content || ''))) return true;
    }
    return false;
  }

  /* ---------- URL 规范化 ---------- */
  function normalizeUrl(url) {
    var u = String(url || '');
    if (!/^https?:\/\//i.test(u)) return u;
    var changed = u;
    // /chat/completions/v1 这种倒序拼法
    changed = changed.replace(/\/chat\/completions\/v1(\/|$)/g, '/v1/chat/completions$1');
    // 末尾停在 /v1：补 /chat/completions
    if (/\/v1\/?$/.test(changed)) changed = changed.replace(/\/v1\/?$/, '') + '/v1/chat/completions';
    // 重复 /v1（放在最后，兜住前面规则产生的新重复）
    changed = changed.replace(/\/v1\/v1(\/|$)/g, '/v1$1');
    return changed;
  }

  /* ---------- system 瘦身 ---------- */
  function trimSystem(text, maxChars) {
    var s = String(text || '');
    if (s.length <= maxChars) return s;
    var headLen = Math.floor(maxChars * 0.42);
    var tailLen = Math.floor(maxChars * 0.33);
    var midBudget = maxChars - headLen - tailLen - 60;
    var head = s.slice(0, headLen);
    var tail = s.slice(-tailLen);
    var mid = s.slice(headLen, s.length - tailLen);
    // 中间段优先保留记忆/状态/事实线索类要点，避免丢失剧情设定
    var keep = [];
    var lines = mid.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i];
      if (/长期记忆|事实线索|状态面板|心声|约定|好感|金钱|位置|体力|重要/.test(ln)) {
        keep.push(ln.slice(0, 240));
        if (keep.join('\n').length > midBudget) { keep.pop(); break; }
      }
    }
    var midOut = keep.length ? keep.join('\n').slice(0, midBudget) : '';
    return head + '\n\n[群聊上下文已自动精简以适配接口限制]\n' + midOut + '\n\n' + tail;
  }

  function shrinkPayload(payload, sysLimit, msgLimit) {
    var copy = JSON.parse(JSON.stringify(payload));
    if (Array.isArray(copy.messages)) {
      var idx = copy.messages.findIndex(function (m) { return m && m.role === 'system'; });
      if (idx >= 0) {
        copy.messages[idx] = Object.assign({}, copy.messages[idx], {
          content: trimSystem(esc(copy.messages[idx].content), sysLimit)
        });
      }
      var rest = copy.messages.filter(function (m, i) { return i !== idx; });
      if (rest.length > msgLimit) rest = rest.slice(-msgLimit);
      copy.messages = idx >= 0 ? [copy.messages[idx]].concat(rest) : rest;
    } else if (copy.system_instruction && copy.system_instruction.parts) {
      copy.system_instruction.parts[0].text = trimSystem(esc(copy.system_instruction.parts[0].text), sysLimit);
    }
    // 去掉可能触发上游 404 的非必需可选字段
    delete copy.tools; delete copy.functions; delete copy.tool_choice; delete copy.function_call;
    delete copy.response_format; delete copy.n; delete copy.logprobs; delete copy.top_logprobs;
    return copy;
  }

  function makeInit(init, payload) {
    return Object.assign({}, init || {}, { body: JSON.stringify(payload) });
  }

  function sysOf(payload) {
    if (!payload) return '';
    if (Array.isArray(payload.messages)) {
      var s = payload.messages.find(function (m) { return m && m.role === 'system'; });
      return s ? String(s.content || '') : '';
    }
    if (payload.system_instruction && payload.system_instruction.parts) return String(payload.system_instruction.parts[0].text || '');
    return '';
  }

  function parseBody(init) {
    var b = init && init.body;
    if (typeof b !== 'string' || !/messages|contents|system_instruction/.test(b)) return null;
    try { return JSON.parse(b); } catch (e) { return null; }
  }

  function isAICall(url, payload) {
    var u = String(url || '');
    if (/\/models(?:[?#/]|$)/i.test(u)) return false;
    return /chat\/completions|generateContent|deepseek|openai/i.test(u) || !!(payload && payload.model && (payload.messages || payload.contents));
  }

  function toast(msg) {
    try { window.showToast && window.showToast(msg); } catch (e) {}
  }

  /* ---------- fetch 守卫 ---------- */
  function installHook() {
    var orig = window.fetch;
    if (typeof orig !== 'function' || orig.__g404Fix) return;
    function hooked(input, init) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      var payload = parseBody(init);
      if (!CFG.enabled || !isAICall(url, payload)) return orig.apply(this, arguments);

      var sys = sysOf(payload);
      var group = isGroupPrompt(sys, payload);
      var normUrl = normalizeUrl(url);
      var workInit = init;

      // ① 前置瘦身 + ② 路径规范化（仅群聊）
      if (group && payload) {
        var needShrink = sys.length > CFG.maxSysChars || (Array.isArray(payload.messages) && payload.messages.length > CFG.maxMessages + 4);
        var shrunk = needShrink ? shrinkPayload(payload, CFG.maxSysChars, CFG.maxMessages) : payload;
        if (needShrink || normUrl !== url) {
          workInit = makeInit(init, shrunk);
          if (normUrl !== url) input = normUrl;
        }
      }

      var call = transport || orig;
      var p;
      try { p = call.apply(this, [input, workInit]); } catch (e) { return call.apply(this, arguments); }
      if (!p || typeof p.then !== 'function') return p;

      var ctx = {
        url: normUrl, model: (payload && payload.model) || '', isGroup: group,
        bodyLen: (workInit && workInit.body) ? String(workInit.body).length : 0,
        sysLen: sysOf(parseBody(workInit)).length,
        shortened: workInit !== init
      };
      return p.then(function (res) {
        if (res && res.status === 404 && group && payload) {
          // ③ 404 最小上下文降级重试一次（保证比原请求更轻，避免无意义重放）
          var sysLen = sysOf(payload).length;
          var msgCount = Array.isArray(payload.messages) ? payload.messages.length : 0;
          var retrySys = Math.max(120, Math.min(CFG.retrySysChars, Math.floor(sysLen * 0.6)));
          var retryMsg = Math.max(1, Math.min(CFG.retryMessages, Math.floor(msgCount * 0.6)));
          var retryPayload = shrinkPayload(payload, retrySys, retryMsg);
          var retryInit = makeInit(init, retryPayload);
          var retryUrl = normUrl;
          try {
            return call.call(null, retryUrl, retryInit).then(function (retryRes) {
              if (retryRes && retryRes.ok) {
                record(Object.assign({}, ctx, { status: 404, recovered: true, retryBodyLen: String(retryInit.body).length, retryStatus: retryRes.status }));
                toast('群聊请求已自动精简并恢复');
                return retryRes;
              }
              var rStatus = retryRes ? retryRes.status : 0;
              record(Object.assign({}, ctx, { status: 404, recovered: false, retryStatus: rStatus, retryBodyLen: String(retryInit.body).length }));
              return res;
            }).catch(function () {
              record(Object.assign({}, ctx, { status: 404, recovered: false, retryStatus: 0 }));
              return res;
            });
          } catch (e) {
            record(Object.assign({}, ctx, { status: 404, recovered: false, retryStatus: 0 }));
            return res;
          }
        }
        if (res && res.status >= 400) {
          record(Object.assign({}, ctx, { status: res.status, recovered: false }));
        }
        return res;
      });
    }
    hooked.__g404Fix = true;
    window.fetch = hooked;
  }

  /* ---------- 在 API 自检弹窗中展示诊断 ---------- */
  function injectDoctorPanel() {
    var modal = document.getElementById('api-doctor-modal');
    if (!modal || !modal.classList.contains('open') || document.getElementById('g404-diag-box')) return;
    var host = document.getElementById('ad-history') || modal.querySelector('.stf-modal-box');
    if (!host) return;
    var list = diag().slice(0, 5);
    var box = document.createElement('div');
    box.id = 'g404-diag-box';
    box.style.cssText = 'margin-top:10px;padding-top:8px;border-top:1px solid #eee;font-size:11px;line-height:1.6;color:#555;';
    box.innerHTML = '<div style="font-weight:600;color:#333;">群聊 404 诊断（不含密钥）</div>' +
      (list.length ? list.map(function (d) {
        return '<div>' + esc(new Date(d.at).toLocaleTimeString()) + ' · ' +
          (d.isGroup ? '<b>群聊</b>' : '私聊') + ' · HTTP ' + esc(d.status) +
          (d.recovered ? ' · <span style="color:#2f855a">已自动精简恢复</span>' : '') +
          ' · model ' + esc(d.model || '?') + ' · body ' + Math.round((d.bodyLen || 0) / 1024) + 'KB' +
          (d.shortened ? '（已瘦身）' : '') + '</div>';
      }).join('') : '<div>暂无失败记录；群聊请求会在 404 时自动精简重试一次。</div>');
    host.appendChild(box);
  }

  function init() {
    installHook();
    var obs = new MutationObserver(function () { injectDoctorPanel(); });
    try { obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); } catch (e) {}
  }

  window.GroupChat404Fix = {
    diag: diag,
    lastFailure: lastFailure,
    normalizeUrl: normalizeUrl,
    trimSystem: trimSystem,
    shrinkPayload: shrinkPayload,
    setTransport: function (fn) { transport = typeof fn === 'function' ? fn : null; },
    config: function (patch) { if (patch) { Object.assign(CFG, patch); localStorage.setItem(CFG_KEY, JSON.stringify(CFG)); } return Object.assign({}, CFG); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else setTimeout(init, 0);
})();
