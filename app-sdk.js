/* app-sdk.js — 330 小手机自定义应用 SDK + 角色自然语言现搓 App（v2.9.73）
 *
 * 1. window.OVOApp：给自定义 App 提供 ui / data / ai / chat / router 能力，
 *    单屏 .screen 运行，CSS 自动限定作用域，JS 在受控函数体内执行。
 * 2. 用户可在「应用商店 → 我的应用 → ＋ 新建应用」用 HTML/CSS/JS 写自己的小应用，
 *    保存即安装到桌面；也可让角色用一句话生成并安装。
 * 3. 聊天输入「帮我做个签到打卡小应用」等自然语言，或点输入框的 ✦ 按钮，
 *    调用主 API 生成应用定义，自动安装、打开并在聊天里回一句。
 */
(function () {
  'use strict';
  if (window.__ovoAppSdkLoaded) return;
  window.__ovoAppSdkLoaded = true;

  var KEY = 'ovo330_custom_apps_v1';
  var VERSION = '1.0.0';
  var APPGEN_MARK = '【330应用生成】';
  var running = {};

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function toast(msg) {
    try { if (typeof window.showToast === 'function') { window.showToast(msg, 2600); return; } } catch (e) {}
    try { if (typeof window.toast === 'function') window.toast(msg); } catch (e2) {}
  }
  function clamp(s, n) { return String(s == null ? '' : s).slice(0, n); }

  /* ---------------- 持久化 ---------------- */
  function all() {
    try {
      var a = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  }
  function saveAll(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 40))); return true; }
    catch (e) { toast('自定义应用存储空间不足，请删掉几个旧应用'); return false; }
  }
  function get(id) { return all().filter(function (a) { return a.id === id; })[0] || null; }
  function normalize(def) {
    var name = clamp((def.name || '我的应用').trim(), 12) || '我的应用';
    var rawId = String(def.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    var id = rawId || ('ovo_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5));
    if (id.indexOf('ovo_') !== 0) id = 'ovo_' + id;
    return {
      id: id,
      name: name,
      icon: clamp(def.icon || '✨', 4),
      color: /^#[0-9a-fA-F]{3,8}$/.test(def.color || '') ? def.color : '#7c3aed',
      desc: clamp(def.desc || '自定义小应用', 60),
      html: clamp(def.html || '', 16000),
      css: clamp(def.css || '', 8000),
      js: clamp(def.js || '', 8000),
      createdAt: def.createdAt || Date.now()
    };
  }
  function register(def) {
    var d = normalize(def);
    var list = all();
    var i = -1;
    for (var k = 0; k < list.length; k++) if (list[k].id === d.id) { i = k; break; }
    if (i >= 0) list[i] = d; else list.push(d);
    if (!saveAll(list)) return null;
    removeScreen(d.id);
    if (window.AppStore && typeof window.AppStore.registerExternal === 'function') window.AppStore.registerExternal(d);
    return d;
  }
  function unregister(id) {
    saveAll(all().filter(function (a) { return a.id !== id; }));
    removeScreen(id);
    if (window.AppStore && typeof window.AppStore.unregisterExternal === 'function') window.AppStore.unregisterExternal(id);
  }

  /* ---------------- CSS 作用域 ---------------- */
  function scopeCss(css, rootSel) {
    if (!css) return '';
    // 粗略但稳定的作用域限定：逐块给选择器加前缀，跳过 @media/@keyframes 声明头
    return String(css).replace(/([^{}]+)\{([^{}]*)\}/g, function (_, sel, body) {
      var s = sel.trim();
      if (!s || /^@(?:keyframes|font-face|import|charset)/i.test(s)) return sel + '{' + body + '}';
      if (/^@media/i.test(s)) {
        var inner = scopeCss(body, rootSel);
        return s + '{' + inner + '}';
      }
      var scoped = s.split(',').map(function (one) {
        one = one.trim();
        if (!one) return '';
        if (/^(?:html|body)\b/i.test(one)) return rootSel;
        if (one.indexOf(rootSel) === 0) return one;
        return rootSel + ' ' + one;
      }).filter(Boolean).join(',');
      return scoped + '{' + body + '}';
    });
  }
  function removeScreen(id) {
    var sid = 'ovo-custom-' + id;
    var prev = $(sid);
    if (prev && prev.parentNode) prev.parentNode.removeChild(prev);
    var st = $('ovo-style-' + id);
    if (st && st.parentNode) st.parentNode.removeChild(st);
    delete running[id];
  }

  /* ---------------- 主 API 调用 ---------------- */
  function mainConfig() {
    return new Promise(function (resolve) {
      try {
        var req = indexedDB.open('GeminiChatDB');
        req.onsuccess = function () {
          var db = req.result;
          try {
            var tx = db.transaction(['apiConfig'], 'readonly');
            var q = tx.objectStore('apiConfig').get('main');
            q.onsuccess = function () { resolve(q.result || null); db.close(); };
            q.onerror = function () { resolve(null); db.close(); };
          } catch (e) { resolve(null); db.close(); }
        };
        req.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
  }
  async function callAI(messages, opts) {
    var cfg = await mainConfig();
    if (!cfg || !cfg.proxyUrl || !cfg.apiKey || !cfg.model) {
      if (opts && opts.quiet) return null;
      toast('未配置主 API，先在「设置 → API 设置」填好再试');
      return null;
    }
    var base = String(cfg.proxyUrl).replace(/\/+$/, '');
    var url = /\/chat\/completions$/.test(base) ? base : (base + '/chat/completions');
    try {
      var res = await window.fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.apiKey },
        body: JSON.stringify({
          model: cfg.model,
          messages: messages,
          temperature: (opts && opts.temperature != null) ? opts.temperature : 0.85,
          stream: false
        })
      });
      if (!res.ok) {
        if (!opts || !opts.quiet) toast('API 请求失败（HTTP ' + res.status + '）');
        return null;
      }
      var j = await res.json();
      var txt = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      return typeof txt === 'string' ? txt : null;
    } catch (e) {
      if (!opts || !opts.quiet) toast('无法连接主 API：' + (e && e.message || '网络错误'));
      return null;
    }
  }

  /* ---------------- 当前聊天辅助 ---------------- */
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
  async function appendChatMessage(text, role) {
    var chat = await currentChat();
    if (!chat) return false;
    var msg = { role: role || 'user', content: text, timestamp: Date.now() };
    if (!Array.isArray(chat.history)) chat.history = [];
    chat.history.push(msg);
    try { await window.db.chats.put(chat); } catch (e) {}
    var box = $('chat-messages');
    if (box) {
      var wrap = document.createElement('div');
      wrap.className = 'message-wrapper ' + (msg.role === 'user' ? 'user' : 'ai');
      wrap.setAttribute('data-timestamp', String(msg.timestamp));
      var bubble = document.createElement('div');
      bubble.className = 'message-bubble ' + (msg.role === 'user' ? 'user' : 'ai');
      bubble.setAttribute('data-timestamp', String(msg.timestamp));
      var content = document.createElement('div');
      content.className = 'content';
      content.textContent = text;
      bubble.appendChild(content); wrap.appendChild(bubble); box.appendChild(wrap);
      box.scrollTop = box.scrollHeight;
    }
    return true;
  }

  /* ---------------- 自定义 App 运行时 ---------------- */
  function appApi(appId, root) {
    var ns = 'ovo_app_' + appId + '_';
    return {
      appId: appId,
      root: root,
      toast: toast,
      el: function (id) { return root ? root.querySelector('#' + id) : $(id); },
      html: function (markup) { if (root) root.innerHTML = markup; },
      text: function (id, v) {
        var n = root ? root.querySelector('#' + id) : $(id);
        if (n) { if (v == null) return n.textContent; n.textContent = v; }
        return null;
      },
      val: function (id) {
        var n = root ? root.querySelector('#' + id) : $(id);
        return n ? n.value : '';
      },
      on: function (id, evt, fn) {
        var n = root ? root.querySelector('#' + id) : $(id);
        if (n) n.addEventListener(evt, fn);
      },
      data: {
        get: function (k, def) {
          try { var v = localStorage.getItem(ns + k); return v == null ? def : JSON.parse(v); }
          catch (e) { return def; }
        },
        set: function (k, v) { try { localStorage.setItem(ns + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
        del: function (k) { try { localStorage.removeItem(ns + k); } catch (e) {} },
        keys: function () {
          var out = [];
          try {
            for (var i = 0; i < localStorage.length; i++) {
              var k = localStorage.key(i);
              if (k && k.indexOf(ns) === 0) out.push(k.slice(ns.length));
            }
          } catch (e) {}
          return out;
        }
      },
      ai: function (prompt, opts) {
        return callAI([
          { role: 'system', content: '你是 330 小手机里的小应用助手，回答简洁、自然、贴合语境。' },
          { role: 'user', content: String(prompt || '') }
        ], opts);
      },
      chat: {
        send: function (text) { return appendChatMessage(text, 'user'); },
        title: function () { return ($('chat-header-title') && $('chat-header-title').textContent || '').trim(); }
      },
      router: {
        back: function () { if (window.showScreen) window.showScreen('home-screen'); },
        open: function (id) { if (window.appStoreLaunch) window.appStoreLaunch(id); }
      }
    };
  }

  function buildScreen(def) {
    removeScreen(def.id);
    var sid = 'ovo-custom-' + def.id;
    var host = $('phone-screen') || document.body;
    var scr = document.createElement('div');
    scr.id = sid;
    scr.className = 'screen ovo-custom-screen';
    scr.innerHTML =
      '<div class="ovo-custom-header" style="background:linear-gradient(90deg,' + def.color + ',' + def.color + 'dd)">' +
        '<button type="button" class="ovo-custom-back">‹</button>' +
        '<div class="ovo-custom-title">' + esc(def.name) + '</div>' +
        '<span class="ovo-custom-badge">自制应用</span>' +
      '</div>' +
      '<div class="ovo-custom-body" id="ovo-body-' + def.id + '">' + def.html + '</div>';
    host.appendChild(scr);
    scr.querySelector('.ovo-custom-back').addEventListener('click', function () {
      if (window.showScreen) window.showScreen('home-screen');
    });
    var st = document.createElement('style');
    st.id = 'ovo-style-' + def.id;
    st.textContent = scopeCss(def.css, '#' + sid);
    document.head.appendChild(st);
    return scr;
  }

  function run(def) {
    var scr = buildScreen(def);
    var body = scr.querySelector('.ovo-custom-body');
    var api = appApi(def.id, body);
    running[def.id] = api;
    if (def.js && def.js.trim()) {
      try {
        var fn = new Function('OVOApp', 'api', 'root', '"use strict";\n' + def.js);
        fn(window.OVOApp, api, body);
      } catch (e) {
        var box = document.createElement('div');
        box.className = 'ovo-custom-err';
        box.textContent = '应用脚本报错：' + (e && e.message || e);
        body.insertBefore(box, body.firstChild);
      }
    }
    if (window.showScreen) window.showScreen(scr.id);
    return api;
  }

  /* ---------------- 自然语言生成小应用 ---------------- */
  function extractJson(text) {
    if (!text) return null;
    var t = String(text).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    var m = t.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try { return JSON.parse(m[0]); } catch (e) { return null; }
  }
  function appPrompt(userReq, persona) {
    return APPGEN_MARK + '\n' +
      '你是 330 小手机的应用生成器。根据用户的一句话需求，直接现搓一个单屏小应用。' +
      (persona ? '\n当前角色人设（请用 TA 的口吻在应用文案里体现个性）：' + clamp(persona, 600) : '') +
      '\n只输出一个合法 JSON 对象，不要任何解释或代码块：\n' +
      '{"name":"≤6字应用名","icon":"1个emoji","color":"#十六进制主题色","desc":"≤30字描述",' +
      '"html":"单屏HTML片段，用<div class=\\"og-\\">包起来","css":"仅作用于本应用内部的CSS","js":"用传入的 api / root 写交互，不要引入外部资源"}\n' +
      '规则：\n' +
      '1. 用 api.html / api.on / api.text / api.data.get/set / api.ai / api.toast 等 SDK 能力；JS 参数已注入 OVOApp, api, root。\n' +
      '2. 不要 fetch 外部网址、不要 window.open、不要 alert；按钮交互完整可用。\n' +
      '3. html 里元素 id 用 og- 前缀，避免和主应用冲突；内容健康、有趣、像真手机里的 App。\n' +
      '4. css 控制在 30 行内，js 控制在 40 行内，保证一次生成成功。\n' +
      '用户需求：' + String(userReq || '').slice(0, 300);
  }
  async function generate(userReq, opts) {
    opts = opts || {};
    var persona = opts.persona || '';
    if (!persona) {
      var chat = await currentChat();
      if (chat) {
        persona = String((chat.settings && chat.settings.aiPersona) || chat.persona || '').slice(0, 600);
      }
    }
    var raw = await callAI([
      { role: 'system', content: '你是严格的 JSON 生成器，只输出符合要求的 JSON 对象。' },
      { role: 'user', content: appPrompt(userReq, persona) }
    ], { temperature: 0.7, quiet: !!opts.quiet });
    var obj = extractJson(raw);
    if (!obj || !obj.name) {
      if (!opts.quiet) toast('角色这次没写出完整应用，换个说法再试一次～');
      return null;
    }
    var def = register({
      id: opts.id || ('ovo_ai_' + Date.now().toString(36)),
      name: obj.name, icon: obj.icon, color: obj.color, desc: obj.desc,
      html: obj.html, css: obj.css, js: obj.js
    });
    if (!def) return null;
    if (window.AppStore && !window.AppStore.isInstalled(def.id)) window.AppStore.install(def.id);
    if (opts.open !== false) run(def);
    return def;
  }
  function isAppIntent(text) {
    var t = String(text || '').trim();
    return /^(?:帮我|给我|麻烦|请|让\s*(?:ta|TA|他|她))?(?:做|搓|写|生成|建|造|弄)(?:一个|个|一款)?(?:小)?(?:应用|app|APP|工具|小程序|小游戏|软件)/i.test(t)
      || /(?:做个|搓个|写一个|生成一个)(?:小)?(?:应用|app|APP|工具|小程序|小游戏)/i.test(t);
  }

  /* ---------------- 聊天入口与弹窗 ---------------- */
  function ensureChatButton() {
    var top = $('chat-input-actions-top');
    if (!top || $('chat-ai-app-btn')) return;
    var b = document.createElement('button');
    b.id = 'chat-ai-app-btn';
    b.className = 'chat-action-icon-btn action-button';
    b.title = '让 TA 现搓一个应用';
    b.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M12 3l1.9 5.8L20 10.9l-5.9 1.9L12 18.7l-1.9-5.9L4 10.9l5.9-2.1L12 3z"/>' +
      '<path d="M19 15l.9 2.6L22.5 18.5l-2.6.9L19 22l-.9-2.6-2.6-.9 2.6-.9L19 15z"/></svg>';
    top.appendChild(b);
    b.addEventListener('click', openAppGenModal);
  }
  function ensureAppGenModal() {
    if ($('ovo-appgen-modal')) return;
    var box = document.createElement('div');
    box.id = 'ovo-appgen-modal';
    box.innerHTML =
      '<div class="og-box">' +
        '<h3>✦ 让 TA 现搓一个小应用</h3>' +
        '<div class="og-sub">用一句话说想要什么，角色会通过主 API 生成 HTML/CSS/JS，自动装进应用商店与桌面。</div>' +
        '<div class="og-presets" id="og-presets">' +
          '<div class="og-preset" data-p="做一个今日心情打卡小应用">今日心情打卡</div>' +
          '<div class="og-preset" data-p="做一个我们俩的恋爱纪念日历">恋爱纪念日历</div>' +
          '<div class="og-preset" data-p="做一个随机决定吃什么的小转盘">吃什么转盘</div>' +
          '<div class="og-preset" data-p="做一个睡前晚安签语小应用">睡前晚安签</div>' +
        '</div>' +
        '<textarea id="og-input" placeholder="例如：帮我做个记录今天喝了几次水的小应用，语气软一点…"></textarea>' +
        '<div class="og-status" id="og-status"></div>' +
        '<div class="og-btns"><button class="cancel" id="og-cancel">取消</button><button class="go" id="og-go">✦ 现搓一个</button></div>' +
      '</div>';
    ($('phone-screen') || document.body).appendChild(box);
    $('og-cancel').onclick = function () { box.classList.remove('show'); };
    box.addEventListener('click', function (e) { if (e.target === box) box.classList.remove('show'); });
    $('og-presets').addEventListener('click', function (e) {
      var p = e.target.closest ? e.target.closest('.og-preset') : null;
      if (p) $('og-input').value = p.getAttribute('data-p');
    });
    $('og-go').onclick = async function () {
      var req = ($('og-input').value || '').trim();
      if (!req) return toast('先说说想要什么小应用吧');
      var btn = $('og-go'), st = $('og-status');
      btn.disabled = true; btn.textContent = '✦ 正在搓…'; st.textContent = '正在让 TA 写 HTML / CSS / JS…';
      var def = await generate(req);
      btn.disabled = false; btn.textContent = '✦ 现搓一个';
      if (def) {
        st.textContent = '「' + def.name + '」已装好，正在打开…';
        box.classList.remove('show');
        await appendChatMessage('给你现搓了一个「' + def.name + '」，桌面点开就能用啦～', 'ai');
        toast('「' + def.name + '」已生成并安装');
      } else {
        st.textContent = '生成失败，换个说法再试一次～';
      }
    };
  }
  function openAppGenModal() {
    ensureAppGenModal();
    $('ovo-appgen-modal').classList.add('show');
    setTimeout(function () { try { $('og-input').focus(); } catch (e) {} }, 120);
  }
  function installIntentHook() {
    if (window.__ovoIntentHooked) return;
    window.__ovoIntentHooked = true;
    var row = $('chat-input-main-row');
    if (!row) return;
    row.addEventListener('click', async function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('#send-btn') : null;
      if (!btn) return;
      var input = $('chat-input');
      var text = input ? String(input.value || '').trim() : '';
      if (!isAppIntent(text)) return;
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      input.value = '';
      toast('检测到应用创作请求，让 TA 现搓中…');
      var def = await generate(text);
      if (def) {
        await appendChatMessage('给你现搓了一个「' + def.name + '」，桌面点开就能用啦～', 'ai');
        toast('「' + def.name + '」已生成并安装');
      }
    }, true);
  }

  /* ---------------- AI 回复里带 {"ovoApp":{...}} 时自动安装 ---------------- */
  function installResponseHook() {
    if (window.__ovoAppRespHook) return;
    window.__ovoAppRespHook = true;
    var origFetch = window.fetch;
    window.fetch = function (input, init) {
      var res = origFetch.apply(this, arguments);
      if (!res || typeof res.then !== 'function') return res;
      return res.then(function (response) {
        try {
          var ct = (response.headers && response.headers.get && response.headers.get('content-type')) || '';
          if (ct.indexOf('application/json') < 0) return response;
          return response.clone().text().then(function (txt) {
            if (txt.indexOf('"ovoApp"') < 0 && txt.indexOf('\\"ovoApp\\"') < 0) return response;
            var unesc = txt.replace(/\\"/g, '"');
            var o = extractJson(unesc);
            var app = o && (o.ovoApp || (o.choices && o.choices[0] && o.choices[0].message && o.choices[0].message.content && extractJson(o.choices[0].message.content) || {}).ovoApp);
            if (app && app.name) {
              var def = register({
                id: 'ovo_ai_' + Date.now().toString(36),
                name: app.name, icon: app.icon, color: app.color, desc: app.desc,
                html: app.html, css: app.css, js: app.js
              });
              if (def && window.AppStore && !window.AppStore.isInstalled(def.id)) {
                window.AppStore.install(def.id);
                toast('角色给你做了个「' + def.name + '」，已装到桌面');
              }
            }
            return response;
          }).catch(function () { return response; });
        } catch (e) { return response; }
      });
    };
  }

  window.OVOApp = {
    VERSION: VERSION,
    STORAGE_KEY: KEY,
    all: all,
    get: get,
    register: register,
    unregister: unregister,
    run: run,
    api: appApi,
    ai: callAI,
    generate: generate,
    isAppIntent: isAppIntent,
    openAppGenModal: openAppGenModal,
    scopeCss: scopeCss
  };

  function boot() {
    ensureChatButton();
    ensureAppGenModal();
    installIntentHook();
    installResponseHook();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
