/* ==================================================================
 * life-map.js —— 角色生活地图（v1.0 · 20261212v293）
 *
 * 每个单聊角色拥有的"生活圈"规划：地点场所 / 作息 / 人际关系 /
 * 重大事件（含蝴蝶效应概率）/ 真实地区天气映射。
 * 群聊不显示入口。数据按角色 id 存 localStorage（独立于混淆主脚本），
 * 支持手动编辑与 AI 生成。
 *
 * 顶部栏：在「长期记忆」按钮 #open-memory-screen-btn 左侧插入
 *         #open-life-map-btn（地图图标）。
 * ================================================================== */
(function () {
  'use strict';

  var VER = '20261212v294';
  var STORE_KEY = 'ephone-life-map-v1';
  var panel = null;
  var currentRoleId = null;
  var currentRoleName = '';

  /* ---------- 工具 ---------- */
  function toast(msg, kind) {
    if (window.UIFeedback && window.UIFeedback.ex) window.UIFeedback.ex(msg, 2600, kind);
    else if (typeof window.showToast === 'function') window.showToast(msg);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function uid() {
    return 'lm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function deepClone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ---------- 数据层：localStorage 按角色隔离 ---------- */
  function loadAll() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function saveAll(obj) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(obj)); }
    catch (e) { console.error('[life-map] save failed', e); toast('保存失败：存储空间不足', 'error'); }
  }
  function getMap(id) {
    var all = loadAll();
    return all[id] || null;
  }
  function putMap(id, data) {
    var all = loadAll();
    data.updatedAt = Date.now();
    all[id] = data;
    saveAll(all);
  }

  function emptyMap(name) {
    return {
      roleName: name || '',
      region: '',            // 所处地区（映射到真实地区天气）
      places: [],            // {id,name,type,address,note}
      schedule: [],          // {id,time,day,activity,note}
      relations: [],         // {id,name,relation,note}
      events: [],            // {id,title,date,type:'short'|'long',probability,description,status}
      updatedAt: Date.now()
    };
  }

  /* ---------- 当前角色识别：从顶部栏标题 + db.chats ---------- */
  async function resolveRole() {
    var title = (document.getElementById('chat-header-title') || {}).textContent || '';
    var name = title.trim();
    var isGroup = false;
    var id = '';
    try {
      if (window.db && window.db.chats) {
        var rows = await window.db.chats.toArray();
        // 群聊：名字匹配且 isGroup=true
        var found = rows.find(function (c) { return c.name === name; });
        if (found) {
          isGroup = !!found.isGroup;
          id = String(found.id);
        }
      }
    } catch (e) { /* ignore */ }
    // 没有 db 时用名字当 id（去重仍可用）
    if (!id) id = 'name:' + name;
    return { id: id, name: name, isGroup: isGroup };
  }

  /* ---------- 真实天气映射（wttr.in 免密钥） ---------- */
  async function fetchWeather(region) {
    if (!region) return null;
    try {
      var url = 'https://wttr.in/' + encodeURIComponent(region) + '?format=j1';
      var ctl = new AbortController();
      var t = setTimeout(function () { ctl.abort(); }, 6000);
      var res = await fetch(url, { signal: ctl.signal });
      clearTimeout(t);
      if (!res.ok) return null;
      var j = await res.json();
      var cur = j.current_condition && j.current_condition[0];
      if (!cur) return null;
      var desc = (cur.weatherDesc && cur.weatherDesc[0] && cur.weatherDesc[0].value) || '';
      var area = (j.nearest_area && j.nearest_area[0]) || {};
      var areaName = (area.areaName && area.areaName[0] && area.areaName[0].value) || region;
      var country = (area.country && area.country[0] && area.country[0].value) || '';
      return {
        text: desc,
        tempC: cur.temp_C,
        feelsLike: cur.FeelsLikeC,
        humidity: cur.humidity,
        wind: cur.windspeedKmph,
        area: areaName + (country ? ', ' + country : ''),
        updated: Date.now()
      };
    } catch (e) { return null; }
  }

  /* ---------- AI 生成：复用项目 API 配置 ---------- */
  async function readApiConfig() {
    var cfg = { proxyUrl: '', apiKey: '', model: '' };
    try {
      if (window.db && window.db.apiConfig) {
        var rows = await window.db.apiConfig.toArray();
        var r = rows && rows[0];
        if (r) {
          cfg.proxyUrl = r.proxyUrl || r.apiProxyUrl || '';
          cfg.apiKey = r.apiKey || '';
          cfg.model = r.model || r.modelId || '';
        }
      }
    } catch (e) { /* ignore */ }
    // DOM 兜底
    cfg.proxyUrl = cfg.proxyUrl || (document.getElementById('proxy-url') || {}).value || '';
    cfg.apiKey = cfg.apiKey || (document.getElementById('api-key') || {}).value || '';
    var sel = document.getElementById('model-select');
    cfg.model = cfg.model || (sel && sel.value) || '';
    return cfg;
  }

  function aiPrompt(roleName, map) {
    return [
      '你是角色设定与世界观构建助手。请为角色「' + roleName + '」设计一份真实可信的生活圈规划。',
      '要求：一切以真实生活为准，细节具体、符合普通人的日常逻辑，不要奇幻或过度夸张。',
      '所处地区：' + (map.region || '（未指定，请设定一个真实城市）'),
      '',
      '严格输出一个 JSON 对象（不要 markdown 代码块），结构如下：',
      '{',
      '  "region":"真实地区名，如 上海市 徐汇区",',
      '  "places":[{"name":"","type":"家/公司/常去场所","address":"","note":""}],',
      '  "schedule":[{"time":"07:30","day":"每日|周一|周末","activity":"","note":""}],',
      '  "relations":[{"name":"","relation":"","note":""}],',
      '  "events":[{"title":"","date":"YYYY-MM-DD或近期","type":"short|long","probability":0-100,"description":"","status":"计划中"}]',
      '}',
      '至少：3 个地点、6 条作息、3 个关系、4 个事件（短长期各半，含概率）。只输出 JSON。'
    ].join('\n');
  }

  async function callAI(map) {
    var cfg = await readApiConfig();
    if (!cfg.proxyUrl || !cfg.apiKey) {
      toast('请先在「API 设置」里配置反代地址和密钥', 'error');
      return null;
    }
    var base = cfg.proxyUrl.replace(/\/+$/, '');
    if (!/\/v1$/.test(base)) base += '/v1';
    var url = base + '/chat/completions';
    try {
      var ctl = new AbortController();
      var timer = setTimeout(function () { ctl.abort(); }, 60000);
      var res = await fetch(url, {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.apiKey },
        body: JSON.stringify({
          model: cfg.model || 'gpt-4o-mini',
          messages: [
            { role: 'system', content: '你是严谨的 JSON 生成器，只输出合法 JSON，不要任何解释文字。' },
            { role: 'user', content: aiPrompt(currentRoleName, map) }
          ],
          temperature: 0.8
        })
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var j = await res.json();
      var text = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content || '';
      text = text.replace(/```(?:json)?/g, '').replace(/```/g, '').trim();
      var s = text.indexOf('{'), e = text.lastIndexOf('}');
      if (s < 0 || e < 0) throw new Error('AI 未返回 JSON');
      var obj = JSON.parse(text.slice(s, e + 1));
      return normalizeGenerated(obj);
    } catch (err) {
      console.error('[life-map] AI error', err);
      toast('AI 生成失败：' + (err.message || err), 'error');
      return null;
    }
  }

  function normalizeGenerated(obj) {
    function arr(v) { return Array.isArray(v) ? v : []; }
    return {
      roleName: currentRoleName,
      region: obj.region || '',
      places: arr(obj.places).map(function (x) {
        return { id: uid(), name: x.name || '', type: x.type || '', address: x.address || '', note: x.note || '' };
      }),
      schedule: arr(obj.schedule).map(function (x) {
        return { id: uid(), time: x.time || '', day: x.day || '每日', activity: x.activity || '', note: x.note || '' };
      }),
      relations: arr(obj.relations).map(function (x) {
        return { id: uid(), name: x.name || '', relation: x.relation || '', note: x.note || '' };
      }),
      events: arr(obj.events).map(function (x) {
        var p = Number(x.probability);
        return {
          id: uid(), title: x.title || '', date: x.date || '',
          type: x.type === 'long' ? 'long' : 'short',
          probability: isNaN(p) ? 50 : Math.max(0, Math.min(100, p)),
          description: x.description || '', status: x.status || '计划中'
        };
      }),
      updatedAt: Date.now()
    };
  }

  /* ---------- UI ---------- */
  function ensureStyles() {
    if (document.getElementById('life-map-style')) return;
    var s = document.createElement('style');
    s.id = 'life-map-style';
    s.textContent = [
      '#life-map-panel{position:fixed;inset:0;z-index:2147481500;background:#f0f2f5;display:flex;flex-direction:column;font:14px/1.5 system-ui,-apple-system,"Microsoft YaHei",sans-serif;color:#333;}',
      '#life-map-panel .lm-head{flex:0 0 auto;display:flex;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top,0px) + 12px) 14px 12px;background:#fff;border-bottom:1px solid #e8ebf0;}',
      '#life-map-panel .lm-back{font-size:26px;cursor:pointer;line-height:1;color:#666;min-width:30px;}',
      '#life-map-panel .lm-title{flex:1;text-align:center;font-size:17px;font-weight:600;}',
      '#life-map-panel .lm-head-btn{padding:6px 10px;border:none;border-radius:8px;background:#8f6472;color:#fff;font-size:12px;cursor:pointer;}',
      '#life-map-panel .lm-head-btn.ghost{background:#eef0f4;color:#555;}',
      '#life-map-panel .lm-viewtabs{flex:0 0 auto;display:flex;gap:0;padding:0 12px;background:#fff;border-bottom:1px solid #e8ebf0;}',
      '#life-map-panel .lm-viewtabs button{flex:1;border:0;background:transparent;padding:11px 0;font-size:14px;color:#888;cursor:pointer;position:relative;}',
      '#life-map-panel .lm-viewtabs button.on{color:#8f6472;font-weight:600;}',
      '#life-map-panel .lm-viewtabs button.on::after{content:"";position:absolute;left:24%;right:24%;bottom:0;height:2px;background:#8f6472;border-radius:2px;}',
      '#life-map-panel .lm-host{display:block;position:relative;flex:1;min-height:0;overflow:hidden;}',
      '#life-map-panel .lm-body{display:none;}',
      '#life-map-panel.list-mode .lm-host{display:none;}',
      '#life-map-panel.list-mode .lm-body{display:flex;flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:12px;flex-direction:column;gap:12px;}',
      '#life-map-panel .lm-card{background:#fff;border-radius:12px;padding:14px;box-shadow:0 1px 3px rgba(0,0,0,.05);}',
      '#life-map-panel .lm-card h3{margin:0 0 10px;font-size:15px;display:flex;align-items:center;justify-content:space-between;}',
      '#life-map-panel .lm-weather{display:flex;align-items:center;gap:12px;flex-wrap:wrap;}',
      '#life-map-panel .lm-weather .lm-temp{font-size:28px;font-weight:600;color:#8f6472;}',
      '#life-map-panel .lm-weather .lm-meta{font-size:12px;color:#888;}',
      '#life-map-panel .lm-input{width:100%;padding:9px 10px;border:1px solid #dfe3ea;border-radius:8px;box-sizing:border-box;font-size:13px;margin-bottom:8px;}',
      '#life-map-panel textarea.lm-input{min-height:70px;resize:vertical;}',
      '#life-map-panel .lm-row{display:flex;gap:8px;align-items:center;padding:8px 0;border-bottom:1px dashed #eef0f4;}',
      '#life-map-panel .lm-row:last-child{border-bottom:none;}',
      '#life-map-panel .lm-row .lm-grow{flex:1;min-width:0;}',
      '#life-map-panel .lm-row .lm-main{font-size:13px;}',
      '#life-map-panel .lm-row .lm-sub{font-size:11px;color:#999;margin-top:2px;}',
      '#life-map-panel .lm-mini{padding:4px 8px;border:1px solid #e2e5ea;border-radius:6px;background:#fafbfc;cursor:pointer;font-size:12px;color:#666;}',
      '#life-map-panel .lm-add{width:100%;padding:9px;border:1px dashed #cfd4dc;border-radius:8px;background:#fafbfc;color:#8f6472;cursor:pointer;margin-top:6px;}',
      '#life-map-panel .lm-empty{color:#aaa;text-align:center;padding:14px 0;font-size:12px;}',
      '#life-map-panel .lm-prob{display:inline-block;padding:1px 7px;border-radius:10px;background:#f3edf0;color:#8f6472;font-size:11px;}',
      '#life-map-panel .lm-edit-mask{position:fixed;inset:0;z-index:5;background:rgba(0,0,0,.4);display:flex;align-items:flex-end;justify-content:center;}',
      '#life-map-panel .lm-edit-box{background:#fff;width:100%;max-width:480px;border-radius:16px 16px 0 0;padding:18px;max-height:82vh;overflow-y:auto;}',
      '#life-map-panel .lm-edit-box h4{margin:0 0 12px;font-size:16px;}',
      '#life-map-panel .lm-edit-actions{display:flex;gap:10px;margin-top:10px;}',
      '#life-map-panel .lm-edit-actions button{flex:1;padding:10px;border:none;border-radius:8px;cursor:pointer;}',
      '#life-map-panel .lm-edit-actions .ok{background:#8f6472;color:#fff;}',
      '#life-map-panel .lm-edit-actions .cancel{background:#eef0f4;color:#555;}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function render() {
    if (!panel) return;
    var body = panel.querySelector('#lm-list-body') || panel.querySelector('.lm-body');
    var m = getMap(currentRoleId) || emptyMap(currentRoleName);
    var weatherHtml = m.weather || (m.region ? '<span class="lm-meta">正在获取天气…</span>' : '<span class="lm-meta">填写地区后自动显示真实天气</span>');

    var places = m.places.length ? m.places.map(function (p) {
      return '<div class="lm-row"><div class="lm-grow"><div class="lm-main">' + esc(p.name) +
        (p.type ? ' <span class="lm-sub">· ' + esc(p.type) + '</span>' : '') + '</div>' +
        (p.address || p.note ? '<div class="lm-sub">' + esc(p.address || p.note) + '</div>' : '') +
        '</div><button class="lm-mini" data-act="edit-place" data-id="' + p.id + '">编辑</button>' +
        '<button class="lm-mini" data-act="del-place" data-id="' + p.id + '">删</button></div>';
    }).join('') : '<div class="lm-empty">还没有地点，点下方添加</div>';

    var sched = m.schedule.slice().sort(function (a, b) {
      return String(a.time).localeCompare(String(b.time));
    }).map(function (x) {
      return '<div class="lm-row"><div style="width:52px;color:#8f6472;font-weight:600;">' + esc(x.time) + '</div>' +
        '<div class="lm-grow"><div class="lm-main">' + esc(x.activity) + '</div>' +
        '<div class="lm-sub">' + esc(x.day || '每日') + (x.note ? ' · ' + esc(x.note) : '') + '</div></div>' +
        '<button class="lm-mini" data-act="edit-sched" data-id="' + x.id + '">编辑</button>' +
        '<button class="lm-mini" data-act="del-sched" data-id="' + x.id + '">删</button></div>';
    }).join('') || '<div class="lm-empty">还没有作息安排</div>';

    var rels = m.relations.map(function (r) {
      return '<div class="lm-row"><div class="lm-grow"><div class="lm-main">' + esc(r.name) +
        ' <span class="lm-sub">· ' + esc(r.relation) + '</span></div>' +
        (r.note ? '<div class="lm-sub">' + esc(r.note) + '</div>' : '') + '</div>' +
        '<button class="lm-mini" data-act="edit-rel" data-id="' + r.id + '">编辑</button>' +
        '<button class="lm-mini" data-act="del-rel" data-id="' + r.id + '">删</button></div>';
    }).join('') || '<div class="lm-empty">还没有人际关系</div>';

    var evs = m.events.map(function (v) {
      return '<div class="lm-row"><div class="lm-grow"><div class="lm-main">' + esc(v.title) +
        ' <span class="lm-prob">' + (v.type === 'long' ? '长期' : '短期') + ' · ' + v.probability + '%</span></div>' +
        '<div class="lm-sub">' + esc(v.date || '') + (v.status ? ' · ' + esc(v.status) : '') + '</div>' +
        (v.description ? '<div class="lm-sub">' + esc(v.description).slice(0, 120) + '</div>' : '') + '</div>' +
        '<button class="lm-mini" data-act="edit-ev" data-id="' + v.id + '">编辑</button>' +
        '<button class="lm-mini" data-act="del-ev" data-id="' + v.id + '">删</button></div>';
    }).join('') || '<div class="lm-empty">还没有人生事件</div>';

    body.innerHTML =
      '<div class="lm-card"><h3>所处地区与真实天气</h3>' +
      '  <input class="lm-input" id="lm-region" placeholder="输入真实地区，如 上海市 徐汇区" value="' + esc(m.region) + '">' +
      '  <div class="lm-weather" id="lm-weather">' + weatherHtml + '</div>' +
      '</div>' +
      '<div class="lm-card"><h3>地点 / 场所 <button class="lm-mini" data-act="add-place">+ 添加</button></h3>' + places + '</div>' +
      '<div class="lm-card"><h3>模拟真实作息 <button class="lm-mini" data-act="add-sched">+ 添加</button></h3>' + sched + '</div>' +
      '<div class="lm-card"><h3>人际关系网 <button class="lm-mini" data-act="add-rel">+ 添加</button></h3>' + rels + '</div>' +
      '<div class="lm-card"><h3>人生事件（含蝴蝶效应概率） <button class="lm-mini" data-act="add-ev">+ 添加</button></h3>' + evs + '</div>' +
      '<div style="height:20px;"></div>';

    var regionInput = body.querySelector('#lm-region');
    regionInput.addEventListener('change', function () {
      var mm = getMap(currentRoleId) || emptyMap(currentRoleName);
      mm.region = regionInput.value.trim();
      putMap(currentRoleId, mm);
      refreshWeather(mm.region);
    });
  }

  async function refreshWeather(region) {
    var box = panel && panel.querySelector('#lm-weather');
    if (!box || !region) return;
    box.innerHTML = '<span class="lm-meta">正在获取 ' + esc(region) + ' 的天气…</span>';
    var w = await fetchWeather(region);
    if (!panel) return;
    var m = getMap(currentRoleId) || emptyMap(currentRoleName);
    if (w) {
      m.weather = '<span class="lm-temp">' + esc(w.tempC) + '°C</span>' +
        '<div><div class="lm-main">' + esc(w.text) + ' · 体感 ' + esc(w.feelsLike) + '°C</div>' +
        '<div class="lm-meta">' + esc(w.area) + ' · 湿度 ' + esc(w.humidity) + '% · 风速 ' + esc(w.wind) + ' km/h</div></div>';
      putMap(currentRoleId, m);
    } else {
      m.weather = '<span class="lm-meta">天气获取失败（可能无网络），请稍后重试</span>';
    }
    var nb = panel.querySelector('#lm-weather');
    if (nb) nb.innerHTML = m.weather;
  }

  /* ---------- 条目编辑 ---------- */
  var EDIT_SCHEMA = {
    place: { title: '地点 / 场所', fields: [
      { k: 'name', label: '名称' }, { k: 'type', label: '类型（家/公司/常去场所）' },
      { k: 'address', label: '地址' }, { k: 'note', label: '备注' }
    ] },
    sched: { title: '作息安排', fields: [
      { k: 'time', label: '时间（如 07:30）' }, { k: 'day', label: '周期（每日/周一/周末）' },
      { k: 'activity', label: '做什么' }, { k: 'note', label: '备注' }
    ] },
    rel: { title: '人际关系', fields: [
      { k: 'name', label: '姓名' }, { k: 'relation', label: '关系' }, { k: 'note', label: '备注' }
    ] },
    ev: { title: '人生事件', fields: [
      { k: 'title', label: '事件' }, { k: 'date', label: '日期 / 时间' },
      { k: 'type', label: '类型（short 短期 / long 长期）' },
      { k: 'probability', label: '发生概率（0-100）' },
      { k: 'status', label: '状态' }, { k: 'description', label: '描述' }
    ] }
  };

  var LIST_KEY = { place: 'places', sched: 'schedule', rel: 'relations', ev: 'events' };

  function editItem(kind, id) {
    var m = getMap(currentRoleId) || emptyMap(currentRoleName);
    var list = m[LIST_KEY[kind]];
    var item = id ? list.find(function (x) { return x.id === id; }) : null;
    var isNew = !item;
    if (!item) {
      item = { id: uid() };
      if (kind === 'sched') item.day = '每日';
      if (kind === 'ev') { item.type = 'short'; item.probability = 50; item.status = '计划中'; }
    }
    var schema = EDIT_SCHEMA[kind];
    var mask = document.createElement('div');
    mask.className = 'lm-edit-mask';
    mask.innerHTML = '<div class="lm-edit-box"><h4>' + (isNew ? '添加' : '编辑') + esc(schema.title) + '</h4>' +
      schema.fields.map(function (f) {
        return '<input class="lm-input" data-k="' + f.k + '" placeholder="' + esc(f.label) + '" value="' + esc(item[f.k] == null ? '' : item[f.k]) + '">';
      }).join('') +
      '<div class="lm-edit-actions"><button class="cancel">取消</button><button class="ok">保存</button></div>' +
      (isNew ? '' : '<button class="lm-mini" style="margin-top:10px;width:100%;color:#c0392b;" id="lm-del-one">删除此项</button>') +
      '</div>';
    panel.appendChild(mask);
    mask.addEventListener('click', function (e) {
      if (e.target === mask || e.target.classList.contains('cancel')) { mask.remove(); return; }
      if (e.target.classList.contains('ok')) {
        schema.fields.forEach(function (f) {
          var el = mask.querySelector('[data-k="' + f.k + '"]');
          if (el) item[f.k] = el.value.trim();
        });
        if (kind === 'ev') {
          var p = Number(item.probability);
          item.probability = isNaN(p) ? 50 : Math.max(0, Math.min(100, p));
        }
        if (isNew) list.push(item);
        putMap(currentRoleId, m);
        mask.remove();
        render();
        toast('已保存', 'success');
      }
      if (e.target.id === 'lm-del-one') {
        var idx = list.findIndex(function (x) { return x.id === item.id; });
        if (idx >= 0) list.splice(idx, 1);
        putMap(currentRoleId, m);
        mask.remove();
        render();
        toast('已删除');
      }
    });
  }

  function onPanelClick(e) {
    var btn = e.target.closest('[data-act]');
    if (!btn) return;
    var act = btn.dataset.act, id = btn.dataset.id;
    if (act === 'add-place') return editItem('place', null);
    if (act === 'add-sched') return editItem('sched', null);
    if (act === 'add-rel') return editItem('rel', null);
    if (act === 'add-ev') return editItem('ev', null);
    if (act.indexOf('edit-') === 0) return editItem(act.slice(5), id);
    if (act.indexOf('del-') === 0) {
      var m = getMap(currentRoleId) || emptyMap(currentRoleName);
      var key = LIST_KEY[act.slice(4)];
      if (key && m[key]) {
        m[key] = m[key].filter(function (x) { return x.id !== id; });
        putMap(currentRoleId, m);
        render();
        toast('已删除');
      }
    }
  }

  /* ---------- 打开 / 关闭 ---------- */
  async function open() {
    var role = await resolveRole();
    currentRoleId = role.id;
    currentRoleName = role.name;
    if (role.isGroup) {
      toast('群聊没有独立的生活地图', 'error');
      return;
    }
    if (!currentRoleName) {
      toast('请先进入一个角色的聊天', 'error');
      return;
    }
    ensureStyles();
    close();
    panel = document.createElement('div');
    panel.id = 'life-map-panel';
    panel.innerHTML =
      '<div class="lm-head">' +
      '  <span class="lm-back" id="lm-close">‹</span>' +
      '  <span class="lm-title">' + esc(currentRoleName) + ' · 生活地图</span>' +
      '  <button class="lm-head-btn ghost" id="lm-ai">AI 生成</button>' +
      '</div>' +
      '<div class="lm-viewtabs" id="lm-viewtabs">' +
      '  <button data-view="map" class="on">🗺️ 地图</button>' +
      '  <button data-view="list">📋 清单</button>' +
      '</div>' +
      '<div class="lm-host" id="lmv-host"></div>' +
      '<div class="lm-body" id="lm-list-body"></div>';
    document.body.appendChild(panel);
    panel.querySelector('#lm-close').addEventListener('click', close);
    panel.querySelector('#lm-ai').addEventListener('click', async function () {
      var b = this;
      b.textContent = '生成中…';
      b.disabled = true;
      var m = getMap(currentRoleId) || emptyMap(currentRoleName);
      var gen = await callAI(m);
      b.textContent = 'AI 生成';
      b.disabled = false;
      if (gen) {
        putMap(currentRoleId, gen);
        render();
        if (gen.region) refreshWeather(gen.region);
        // 同步刷新地图视图
        if (window.LifeMapView) window.LifeMapView.rebuild();
        toast('生活地图已生成', 'success');
      }
    });
    panel.querySelector('#lm-list-body').addEventListener('click', onPanelClick);
    // 视图切换
    var vtabs = panel.querySelector('#lm-viewtabs');
    vtabs.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-view]');
      if (!btn) return;
      var view = btn.dataset.view;
      vtabs.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === btn); });
      panel.classList.toggle('list-mode', view === 'list');
    });
    // render() 里的 body 选择器要跟着改
    panel.querySelector('#lm-list-body').id = 'lm-list-body';
    render();
    if (window.LifeMapView) {
      window.LifeMapView.setPanel(panel);
      window.LifeMapView.open(currentRoleId, currentRoleName);
    }
    var m0 = getMap(currentRoleId);
    if (m0 && m0.region) refreshWeather(m0.region);
  }

  function close() {
    if (panel) { panel.remove(); panel = null; }
    if (window.LifeMapView) window.LifeMapView.close();
  }

  /* ---------- 顶部栏按钮注入 ---------- */
  function injectButton() {
    if (document.getElementById('open-life-map-btn')) return;
    var anchor = document.getElementById('open-memory-screen-btn');
    if (!anchor) return;
    var btn = document.createElement('span');
    btn.className = 'action-btn';
    btn.id = 'open-life-map-btn';
    btn.title = '生活地图';
    btn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21 3 6"></polygon>' +
      '<line x1="9" y1="3" x2="9" y2="18"></line><line x1="15" y1="6" x2="15" y2="21"></line></svg>';
    btn.addEventListener('click', function (e) { e.stopPropagation(); open(); });
    anchor.parentNode.insertBefore(btn, anchor);
  }

  /* ---------- 群聊时隐藏按钮 ---------- */
  async function syncVisibility() {
    var btn = document.getElementById('open-life-map-btn');
    if (!btn) return;
    var title = (document.getElementById('chat-header-title') || {}).textContent || '';
    var hide = false;
    try {
      if (window.db && window.db.chats) {
        var rows = await window.db.chats.toArray();
        var found = rows.find(function (c) { return c.name === title.trim(); });
        hide = !!(found && found.isGroup);
      }
    } catch (e) { /* ignore */ }
    btn.style.display = hide ? 'none' : '';
  }

  function init() {
    injectButton();
    syncVisibility();
    // 聊天标题变化时重新判定群聊
    var title = document.getElementById('chat-header-title');
    if (title) {
      var mo = new MutationObserver(function () { syncVisibility(); });
      mo.observe(title, { childList: true, subtree: true, characterData: true });
    }
    // 进入聊天页时也刷一次
    document.addEventListener('click', function () { setTimeout(syncVisibility, 120); }, true);
  }

  window.LifeMap = { open: open, close: close, render: render, refreshWeather: refreshWeather };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
