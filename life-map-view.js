/* ==================================================================
 * life-map-view.js —— 生活地图的「真实地图视图」（v1.0 · 20261212v294）
 *
 * 依赖：worldmap-data.js（内嵌世界地图路径）、life-map.js（数据 + 角色名）
 * 在 life-map 面板里加一个「地图」页签：
 *   · 真实世界地图底图（自然地球 110m，离线内嵌，不需联网）
 *   · 每个地点一个足迹图钉（头像 / 首字 / 图片缩略），带地点名
 *   · 顶部统计条：国家 / 城市 / 地点 / 图片 数量
 *   · 「足迹」「出行」页签切换；「全部足迹」「想去清单」「TA 打卡」按钮
 *   · 点图钉弹出详情卡：大图、📍地点、时间、文字描述、评论区
 * 地理编码：优先 wttr.in（已有能力）把「地区 + 地址」解析成经纬度；
 *           失败时用名称哈希把点稳定地散落在一个合理区域内，保证总是有图钉。
 * AI 生成地点时若带 lat/lon 则直接使用。
 * ================================================================== */
(function () {
  'use strict';

  var STORE_KEY = 'ephone-life-map-v1';
  var GEO_CACHE_KEY = 'ephone-life-map-geo-v1';
  var V = '20261212v294';

  var state = {
    panel: null,
    roleId: null,
    roleName: '',
    mapData: null,
    tab: 'foot',          // foot | trip
    filter: 'all',        // all | want | photo
    selected: null,       // place id
    geo: {},              // name -> {lat,lon,label}
    pins: []
  };

  /* ---------- 工具 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function uid() { return 'lm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7); }
  function deepClone(o) { return JSON.parse(JSON.stringify(o)); }
  function toast(msg, kind) {
    if (window.UIFeedback && window.UIFeedback.ex) window.UIFeedback.ex(msg, 2400, kind);
    else if (typeof window.showToast === 'function') window.showToast(msg);
  }

  function loadAll() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function getMap(id) { var a = loadAll(); return a[id] || null; }
  function putMap(id, data) {
    var a = loadAll();
    data.updatedAt = Date.now();
    a[id] = data;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(a)); }
    catch (e) { toast('保存失败：空间不足', 'error'); }
  }
  function loadGeo() {
    try { return JSON.parse(localStorage.getItem(GEO_CACHE_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveGeo(g) {
    try { localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(g)); } catch (e) { /* ignore */ }
  }

  /* ---------- 地理编码 ---------- */
  function hashCoord(name) {
    var h = 0, s = String(name || '');
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    var a = Math.abs(h);
    // 稳定散落在有人烟的纬度带：经度 -170..170，纬度 -50..65
    return { lon: (a % 340) - 170, lat: ((a >>> 8) % 115) - 50, approx: true };
  }

  async function geocode(text) {
    if (!text) return null;
    var key = String(text).trim().toLowerCase();
    var geo = loadGeo();
    if (geo[key]) return geo[key];
    // 优先用 wttr.in 的 j1（生活地图已在用），拿到真实经纬度
    try {
      var url = 'https://wttr.in/' + encodeURIComponent(text) + '?format=j1';
      var ctl = new AbortController();
      var t = setTimeout(function () { ctl.abort(); }, 6000);
      var res = await fetch(url, { signal: ctl.signal });
      clearTimeout(t);
      if (res.ok) {
        var j = await res.json();
        var area = (j.nearest_area && j.nearest_area[0]) || {};
        var lat = parseFloat(area.latitude), lon = parseFloat(area.longitude);
        if (!isNaN(lat) && !isNaN(lon)) {
          var label = ((area.areaName && area.areaName[0] && area.areaName[0].value) || text) +
            ((area.country && area.country[0] && area.country[0].value) ? ' · ' + area.country[0].value : '');
          var out = { lat: lat, lon: lon, label: label, approx: false };
          geo[key] = out; saveGeo(geo);
          return out;
        }
      }
    } catch (e) { /* 离线兜底 */ }
    var fb = hashCoord(text);
    fb.label = text;
    geo[key] = fb; saveGeo(geo);
    return fb;
  }

  /* ---------- 图钉数据：把地点 / 事件映射成地图上的足迹 ---------- */
  async function buildPins(m) {
    var out = [];
    var region = m.region || '';
    // 每个地点一个图钉
    for (var i = 0; i < (m.places || []).length; i++) {
      var p = m.places[i];
      var q = (p.address || p.name || region);
      var g = (typeof p.lat === 'number' && typeof p.lon === 'number')
        ? { lat: p.lat, lon: p.lon, label: p.address || p.name, approx: false }
        : await geocode(q);
      if (!g) g = hashCoord(p.name || q);
      out.push({
        id: p.id || uid(),
        kind: 'place',
        name: p.name || '地点',
        address: p.address || g.label || '',
        type: p.type || '',
        note: p.note || '',
        photo: p.photo || '',
        avatar: p.avatar || '',
        lat: g.lat, lon: g.lon, approx: !!g.approx,
        status: p.status || '已打卡',
        date: p.date || ''
      });
    }
    // 事件也落到地图上（用一个「计划」标记），让地图更丰富
    var evs = (m.events || []).filter(function (e) { return e.title; }).slice(0, 6);
    for (var j = 0; j < evs.length; j++) {
      var ev = evs[j];
      var g2 = await geocode((ev.location || region || ev.title));
      if (!g2) g2 = hashCoord(ev.title);
      out.push({
        id: ev.id || uid(),
        kind: 'event',
        name: ev.title,
        address: ev.location || g2.label || region || '',
        type: ev.type === 'long' ? '长期事件' : '短期事件',
        note: ev.description || '',
        photo: ev.photo || '',
        avatar: '',
        lat: g2.lat, lon: g2.lon, approx: !!g2.approx,
        probability: ev.probability,
        status: ev.status || '计划中',
        date: ev.date || ''
      });
    }
    return out;
  }

  /* ---------- 样式 ---------- */
  function ensureStyles() {
    if (document.getElementById('lmv-style')) return;
    var s = document.createElement('style');
    s.id = 'lmv-style';
    s.textContent = [
      '#lmv-wrap{position:absolute;inset:0;display:none;flex-direction:column;background:#eef2f5;overflow:hidden;}',
      '#lmv-wrap.active{display:flex;}',
      '#lmv-map{flex:1;position:relative;overflow:hidden;background:#dfe7ee;}',
      '#lmv-map svg.base{position:absolute;inset:0;width:100%;height:100%;}',
      '#lmv-toolbar{position:absolute;top:10px;left:10px;right:10px;display:flex;gap:8px;align-items:flex-start;justify-content:space-between;pointer-events:none;}',
      '#lmv-toolbar>*{pointer-events:auto;}',
      '.lmv-stats{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.94);border-radius:16px;padding:8px 12px;box-shadow:0 2px 10px rgba(0,0,0,.12);}',
      '.lmv-stats .lmv-ava{width:30px;height:30px;border-radius:50%;background:#8f6472;color:#fff;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:600;flex:0 0 auto;}',
      '.lmv-stats .lmv-nums{display:flex;gap:12px;}',
      '.lmv-stats .lmv-num{text-align:center;font-size:12px;color:#555;line-height:1.25;}',
      '.lmv-stats .lmv-num b{display:block;font-size:14px;color:#2b2f36;}',
      '.lmv-tabs{display:flex;background:rgba(255,255,255,.94);border-radius:16px;padding:3px;box-shadow:0 2px 10px rgba(0,0,0,.12);}',
      '.lmv-tabs button{border:0;background:transparent;padding:7px 14px;border-radius:13px;font-size:13px;color:#666;cursor:pointer;}',
      '.lmv-tabs button.on{background:#8f6472;color:#fff;}',
      '.lmv-pin{position:absolute;transform:translate(-50%,-100%);cursor:pointer;display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 2px 3px rgba(0,0,0,.25));}',
      '.lmv-pin .lmv-bubble{width:38px;height:38px;border-radius:50%;border:2px solid #fff;background:#fff;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:15px;color:#8f6472;font-weight:600;background-size:cover;background-position:center;}',
      '.lmv-pin .lmv-tail{width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:7px solid #fff;margin-top:-1px;}',
      '.lmv-pin .lmv-label{margin-top:2px;background:rgba(255,255,255,.95);border-radius:8px;padding:1px 6px;font-size:10px;color:#444;white-space:nowrap;max-width:120px;overflow:hidden;text-overflow:ellipsis;}',
      '.lmv-pin.event .lmv-bubble{background:#ff8a3d;color:#fff;border-color:#fff;}',
      '.lmv-bottom{position:absolute;left:10px;right:10px;bottom:10px;display:flex;align-items:flex-end;justify-content:space-between;pointer-events:none;}',
      '.lmv-bottom>*{pointer-events:auto;}',
      '.lmv-chips{display:flex;flex-direction:column;gap:8px;align-items:flex-start;}',
      '.lmv-chip{background:rgba(255,255,255,.95);border:0;border-radius:18px;padding:8px 14px;font-size:12px;color:#555;box-shadow:0 2px 8px rgba(0,0,0,.12);cursor:pointer;}',
      '.lmv-chip.on{background:#8f6472;color:#fff;}',
      '.lmv-cam{width:54px;height:54px;border-radius:50%;border:3px solid #fff;background:linear-gradient(135deg,#ff9a5a,#ff6a3d);color:#fff;font-size:22px;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(255,106,61,.5);cursor:pointer;}',
      '#lmv-detail{position:absolute;inset:0;background:rgba(0,0,0,.42);display:none;align-items:center;justify-content:center;padding:16px;z-index:4;}',
      '#lmv-detail.show{display:flex;}',
      '.lmv-card{background:#fff;border-radius:16px;width:min(420px,100%);max-height:86%;overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.28);}',
      '.lmv-card .lmv-photo{width:100%;height:190px;background:linear-gradient(135deg,#eef2f5,#dfe7ee);background-size:cover;background-position:center;display:flex;align-items:center;justify-content:center;font-size:46px;color:#b9c4cf;position:relative;}',
      '.lmv-card .lmv-close{position:absolute;top:8px;right:8px;width:28px;height:28px;border-radius:50%;border:0;background:rgba(0,0,0,.45);color:#fff;font-size:18px;cursor:pointer;}',
      '.lmv-card .lmv-info{padding:14px 16px;}',
      '.lmv-card .lmv-loc{font-size:15px;font-weight:600;color:#2b2f36;margin-bottom:4px;}',
      '.lmv-card .lmv-time{font-size:11px;color:#999;margin-bottom:10px;}',
      '.lmv-card .lmv-text{font-size:13px;color:#444;line-height:1.65;white-space:pre-wrap;}',
      '.lmv-card .lmv-meta{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;}',
      '.lmv-card .lmv-tag{font-size:11px;padding:2px 8px;border-radius:10px;background:#f3edf0;color:#8f6472;}',
      '.lmv-card .lmv-del{display:block;margin:14px auto 4px;border:0;background:none;color:#c0392b;font-size:12px;cursor:pointer;}',
      '.lmv-card .lmv-comments{border-top:1px solid #eef0f3;padding:12px 16px;}',
      '.lmv-card .lmv-comments h4{margin:0 0 8px;font-size:13px;color:#666;}',
      '.lmv-card .lmv-comment{font-size:12px;color:#555;padding:6px 0;border-bottom:1px dashed #eef0f3;}',
      '.lmv-card .lmv-comment b{color:#8f6472;}',
      '.lmv-card .lmv-reply{display:flex;gap:8px;margin-top:10px;}',
      '.lmv-card .lmv-reply input{flex:1;border:1px solid #dfe3ea;border-radius:16px;padding:8px 12px;font-size:12px;min-width:0;}',
      '.lmv-card .lmv-reply button{border:0;border-radius:16px;background:#8f6472;color:#fff;padding:0 14px;font-size:12px;cursor:pointer;}',
      '.lmv-empty{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#8a97a5;font-size:13px;text-align:center;padding:30px;}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ---------- 渲染 ---------- */
  function xy(lat, lon) {
    if (window.WORLDMAP && window.WORLDMAP.worldToXY) return window.WORLDMAP.worldToXY(lon, lat);
    return { x: (Number(lon) + 180) / 360 * 1000, y: (90 - Number(lat)) / 180 * 500 };
  }

  function countriesCount(pins) {
    var set = {};
    pins.forEach(function (p) {
      var a = String(p.address || '').trim();
      // "西班牙 · 马德里" / "西班牙 马德里" 取第一段作为地区/国家
      var c = a.split(/[·,，\s]+/).filter(Boolean)[0] || '';
      if (c) set[c] = 1;
    });
    return Object.keys(set).length || (pins.length ? 1 : 0);
  }

  async function render() {
    if (!state.panel) return;
    var wrap = state.panel.querySelector('#lmv-wrap');
    if (!wrap) return;
    var m = getMap(state.roleId) || {};
    var mapEl = wrap.querySelector('#lmv-map');

    // 统计
    var pins = state.pins;
    var photoN = pins.filter(function (p) { return !!p.photo; }).length;
    var cityN = {};
    pins.forEach(function (p) { if (p.address) cityN[p.address] = 1; });
    var nums = [
      ['国家', countriesCount(pins)],
      ['城市', Object.keys(cityN).length],
      ['地点', (m.places || []).length],
      ['图片', photoN]
    ];
    wrap.querySelector('.lmv-ava').textContent = (state.roleName || '我').trim().charAt(0) || '我';
    wrap.querySelector('.lmv-nums').innerHTML = nums.map(function (n) {
      return '<div class="lmv-num"><b>' + n[1] + '</b>' + n[0] + '</div>';
    }).join('');

    // 页签高亮
    wrap.querySelectorAll('.lmv-tabs button').forEach(function (b) {
      b.classList.toggle('on', b.dataset.tab === state.tab);
    });
    wrap.querySelectorAll('.lmv-chip').forEach(function (b) {
      b.classList.toggle('on', b.dataset.filter === state.filter);
    });

    // 底图
    var basePath = (window.WORLDMAP && window.WORLDMAP.land) || '';
    var land = basePath;
    var shown = pins.filter(function (p) {
      if (state.tab === 'trip' && p.kind !== 'event') return false;
      if (state.filter === 'want' && p.status !== '想去') return false;
      if (state.filter === 'photo' && !p.photo) return false;
      return true;
    });

    var pinHtml = shown.map(function (p, idx) {
      var pos = xy(p.lat, p.lon);
      // 同名/近邻地点加一点确定性偏移，避免图钉完全叠在一起
      var jx = ((idx % 3) - 1) * 1.6;
      var jy = ((idx % 2) ? 1 : -1) * 2.2;
      var x = Math.max(2, Math.min(98, pos.x / 1000 * 100 + jx));
      var y = Math.max(4, Math.min(96, pos.y / 500 * 100 + jy));
      var initial = String(p.name || '·').trim().charAt(0) || '·';
      var bubble = p.photo
        ? '<div class="lmv-bubble" style="background-image:url(\'' + String(p.photo).replace(/'/g, '%27') + '\')"></div>'
        : p.avatar
          ? '<div class="lmv-bubble" style="background-image:url(\'' + String(p.avatar).replace(/'/g, '%27') + '\')"></div>'
          : '<div class="lmv-bubble">' + esc(initial) + '</div>';
      return '<div class="lmv-pin ' + (p.kind === 'event' ? 'event' : '') + '" data-id="' + esc(p.id) + '" style="left:' + x + '%;top:' + y + '%;">' +
        bubble + '<div class="lmv-tail"></div><div class="lmv-label">' + esc(p.name) + '</div></div>';
    }).join('');

    mapEl.innerHTML =
      '<svg class="base" viewBox="0 0 1000 500" preserveAspectRatio="xMidYMid slice">' +
      '<rect width="1000" height="500" fill="#e8eef3"/>' +
      '<path d="' + land + '" fill="#d3dde6" stroke="#ffffff" stroke-width="0.6"/>' +
      '</svg>' +
      (shown.length ? pinHtml : '<div class="lmv-empty">还没有足迹。<br>在「清单」里添加地点，或让 AI 生成生活地图。</div>');

    mapEl.querySelectorAll('.lmv-pin').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        state.selected = el.getAttribute('data-id');
        showDetail();
      });
    });
  }

  function currentPin() {
    return state.pins.find(function (p) { return p.id === state.selected; }) || null;
  }

  function showDetail() {
    var p = currentPin();
    if (!p) return;
    var wrap = state.panel.querySelector('#lmv-wrap');
    var d = wrap.querySelector('#lmv-detail');
    var photo = p.photo
      ? 'style="background-image:url(\'' + String(p.photo).replace(/'/g, '%27') + '\')"'
      : '';
    var comments = (p.comments || []).map(function (c) {
      return '<div class="lmv-comment"><b>' + esc(c.author || '我') + '：</b>' + esc(c.text || c.content || '') + '</div>';
    }).join('') || '<div class="lmv-comment" style="color:#aaa;">还没有评论</div>';
    d.innerHTML =
      '<div class="lmv-card">' +
      ' <div class="lmv-photo" ' + photo + '>' + (p.photo ? '' : '📍') +
      '   <button class="lmv-close">×</button></div>' +
      ' <div class="lmv-info">' +
      '  <div class="lmv-loc">📍 ' + esc(p.name) + (p.address ? ' · ' + esc(p.address) : '') + '</div>' +
      '  <div class="lmv-time">' + esc(p.date || ('更新于 ' + new Date().toLocaleDateString())) +
      (p.approx ? ' · 位置为模拟落点' : '') + '</div>' +
      '  <div class="lmv-text">' + esc(p.note || '这个角色在这里留下了足迹。') + '</div>' +
      '  <div class="lmv-meta">' +
      (p.type ? '<span class="lmv-tag">' + esc(p.type) + '</span>' : '') +
      (p.status ? '<span class="lmv-tag">' + esc(p.status) + '</span>' : '') +
      (typeof p.probability === 'number' ? '<span class="lmv-tag">概率 ' + p.probability + '%</span>' : '') +
      '  </div>' +
      '  <button class="lmv-del">删除这条足迹</button>' +
      ' </div>' +
      ' <div class="lmv-comments"><h4>评论区</h4>' + comments +
      '  <div class="lmv-reply"><input placeholder="评论…"><button>发送</button></div>' +
      ' </div>' +
      '</div>';
    d.classList.add('show');
    d.querySelector('.lmv-close').addEventListener('click', function () { d.classList.remove('show'); });
    d.querySelector('.lmv-del').addEventListener('click', function () {
      var m = getMap(state.roleId) || {};
      if (p.kind === 'event') m.events = (m.events || []).filter(function (x) { return x.id !== p.id; });
      else m.places = (m.places || []).filter(function (x) { return x.id !== p.id; });
      putMap(state.roleId, m);
      d.classList.remove('show');
      rebuild();
      toast('已删除');
    });
    d.querySelector('.lmv-reply button').addEventListener('click', function () {
      var inp = d.querySelector('.lmv-reply input');
      var text = (inp.value || '').trim();
      if (!text) return;
      p.comments = p.comments || [];
      p.comments.push({ author: state.roleName || '我', text: text });
      showDetail();
      toast('评论已发送', 'success');
    });
  }

  /* ---------- 打卡：加一个带照片的足迹 ---------- */
  function checkIn() {
    var m = getMap(state.roleId) || {};
    var name = '新足迹 ' + new Date().toLocaleDateString();
    var p = {
      id: uid(), name: name, type: '打卡', address: m.region || '',
      note: '在这里留下一条足迹。', photo: '', avatar: '', status: '已打卡',
      date: new Date().toLocaleString(), comments: []
    };
    m.places = m.places || [];
    m.places.push(p);
    putMap(state.roleId, m);
    // 拍照入口：让用户选一张图片，写入 photo
    var input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*';
    input.style.display = 'none';
    document.body.appendChild(input);
    input.addEventListener('change', function () {
      var f = input.files && input.files[0];
      if (f) {
        var r = new FileReader();
        r.onload = function () {
          var mm = getMap(state.roleId) || {};
          var target = (mm.places || []).find(function (x) { return x.id === p.id; });
          if (target) { target.photo = String(r.result); target.name = name; putMap(state.roleId, mm); }
          input.remove(); rebuild(); toast('打卡成功', 'success');
        };
        r.readAsDataURL(f);
      } else { input.remove(); rebuild(); toast('已添加足迹（未选图片）'); }
    });
    input.click();
  }

  /* ---------- 构建 / 挂载 ---------- */
  async function rebuild() {
    var m = getMap(state.roleId) || {};
    state.pins = await buildPins(m);
    await render();
  }

  async function open(roleId, roleName) {
    state.roleId = roleId;
    state.roleName = roleName || '';
    state.selected = null;
    state.tab = 'foot';
    state.filter = 'all';
    ensureStyles();
    var host = document.getElementById('life-map-panel');
    if (!host) return;
    var mount = host.querySelector('#lmv-host') || host;
    var wrap = mount.querySelector('#lmv-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'lmv-wrap';
      wrap.innerHTML =
        '<div id="lmv-map"></div>' +
        '<div id="lmv-toolbar">' +
        ' <div class="lmv-stats"><div class="lmv-ava"></div><div class="lmv-nums"></div></div>' +
        ' <div class="lmv-tabs"><button data-tab="foot" class="on">足迹</button><button data-tab="trip">出行</button></div>' +
        '</div>' +
        '<div class="lmv-bottom">' +
        ' <div class="lmv-chips">' +
        '  <button class="lmv-chip on" data-filter="all">全部足迹</button>' +
        '  <button class="lmv-chip" data-filter="want">想去清单</button>' +
        ' </div>' +
        ' <div class="lmv-cam" title="TA 打卡">📷</div>' +
        '</div>' +
        '<div id="lmv-detail"></div>';
      mount.appendChild(wrap);
      // 页签 / 筛选 / 打卡
      wrap.querySelectorAll('.lmv-tabs button').forEach(function (b) {
        b.addEventListener('click', function () { state.tab = b.dataset.tab; render(); });
      });
      wrap.querySelectorAll('.lmv-chip').forEach(function (b) {
        b.addEventListener('click', function () { state.filter = b.dataset.filter; render(); });
      });
      wrap.querySelector('.lmv-cam').addEventListener('click', checkIn);
      wrap.querySelector('#lmv-detail').addEventListener('click', function (e) {
        if (e.target.id === 'lmv-detail') e.currentTarget.classList.remove('show');
      });
    }
    wrap.classList.add('active');
    await rebuild();
  }

  function close() {
    var host = document.getElementById('life-map-panel');
    var wrap = host && host.querySelector('#lmv-wrap');
    if (wrap) wrap.classList.remove('active');
    state.panel = null;
  }

  function setPanel(panel) { state.panel = panel; }

  window.LifeMapView = {
    open: open, close: close, setPanel: setPanel, rebuild: rebuild,
    VERSION: V
  };
})();
