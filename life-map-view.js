/* ==================================================================
 * life-map-view.js —— 角色「活跃生活区」地图 + 时间轴（v2.0 · 20261212v295）
 *
 * 设计目标（用户 v2.9.5 需求）：
 *   · 生活地图以「角色」为中心：虚构城市（如 辉城）映射真实城市（如 大连），
 *     AI 依据真实城市地理 + 角色人设生成一片符合人设的活跃生活区。
 *   · 上半屏：离线手绘风格城区地图（街区/道路/水系/公园/分区名），
 *     上面有角色的头像标（随时间轴在当前位置移动）+ 各时间点的活动图钉。
 *   · 下半屏：时间轴；每个时间点显示「几点·在哪里·做什么·心情」；
 *     点击时间点 → 头像标平滑移动到地图对应位置；支持自动播放一天。
 *
 * 合规：不接入任何境外瓦片 / 不内嵌密钥；地图为纯本地 SVG 手绘示意，
 *       分区名使用虚构城市名，不描绘真实国界，完全离线可用。
 * 依赖：life-map.js（数据 + 角色名/头像 + AI 生成）
 * ================================================================== */
(function () {
  'use strict';

  var STORE_KEY = 'ephone-life-map-v1';
  var GEO_CACHE_KEY = 'ephone-life-map-geo-v1';
  var V = '20261212v295';

  var state = {
    panel: null,
    roleId: null,
    roleName: '',
    avatar: '',
    data: null,
    selected: 0,
    playing: false,
    timer: null
  };

  /* ---------- 工具 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/<g/g, '&lt;')
      .replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function uid() { return 't_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6); }
  function toast(msg, kind) {
    if (window.UIFeedback && window.UIFeedback.ex) window.UIFeedback.ex(msg, 2400, kind);
    else if (typeof window.showToast === 'function') window.showToast(msg);
  }
  function clamp(n, lo, hi) { n = Number(n); return isNaN(n) ? lo : Math.max(lo, Math.min(hi, n)); }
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
  function seedFrom(s) {
    var h = 2166136261;
    s = String(s || '');
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () { h += 0x6D2B79F5; var t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function emojiMood(m) {
    var s = String(m || '');
    if (/开心|愉快|清爽|轻松|惬意|兴奋|满足|幸福|雀跃/.test(s)) return '😊';
    if (/平静|放松|专注|安心|从容|沉浸/.test(s)) return '😌';
    if (/疲惫|累|倦|困/.test(s)) return '😴';
    if (/焦虑|紧张|压力|烦躁|不安/.test(s)) return '😟';
    if (/难过|失落|孤独|低落|委屈/.test(s)) return '😢';
    if (/生气|愤怒|恼/.test(s)) return '😠';
    if (/期待|好奇|新鲜|惊喜/.test(s)) return '🤩';
    if (/馋|美味|好吃|饱/.test(s)) return '😋';
    return '🙂';
  }

  /* ---------- 城市地理画像：用于手绘底图 + AI 提示 ---------- */
  var GAZETTEER = {
    '大连': { lat: 38.9140, lon: 121.6147, coastal: true, features: ['海岸线', '海湾', '丘陵', '港口', '滨海路'] },
    '青岛': { lat: 36.0671, lon: 120.3826, coastal: true, features: ['海岸线', '海湾', '八大关', '啤酒'] },
    '厦门': { lat: 24.4798, lon: 118.0894, coastal: true, features: ['海岛', '鼓浪屿', '骑楼', '海湾'] },
    '上海': { lat: 31.2304, lon: 121.4737, coastal: true, features: ['黄浦江', '外滩', '弄堂', '都市商圈'] },
    '深圳': { lat: 22.5431, lon: 114.0579, coastal: true, features: ['海湾', '科技园', '山地', '公园'] },
    '广州': { lat: 23.1291, lon: 113.2644, coastal: false, features: ['珠江', '骑楼', '早茶', '老城区'] },
    '北京': { lat: 39.9042, lon: 116.4074, coastal: false, features: ['胡同', '环路', '公园', '高校'] },
    '成都': { lat: 30.5728, lon: 104.0668, coastal: false, features: ['茶馆', '平原', '小吃街', '公园'] },
    '杭州': { lat: 30.2741, lon: 120.1551, coastal: false, features: ['西湖', '运河', '茶园', '老街'] },
    '重庆': { lat: 29.5630, lon: 106.5516, coastal: false, features: ['山地', '两江', '阶梯街巷', '火锅'] },
    '西安': { lat: 34.3416, lon: 108.9398, coastal: false, features: ['古城墙', '钟楼', '回民街', '高校'] },
    '南京': { lat: 32.0603, lon: 118.7969, coastal: false, features: ['秦淮河', '梧桐', '高校', '老城'] },
    '武汉': { lat: 30.5928, lon: 114.3055, coastal: false, features: ['长江', '东湖', '过早', '高校'] },
    '苏州': { lat: 31.2989, lon: 120.5853, coastal: false, features: ['园林', '运河', '老街', '水系'] }
  };
  function geoProfile(realCity) {
    var name = String(realCity || '').trim();
    if (GAZETTEER[name]) return GAZETTEER[name];
    // 常见关键词推断
    if (/海|湾|岛|滨|港|青岛|厦门|大连|三亚|烟台|威海|宁波/.test(name)) {
      return { lat: 30, lon: 120, coastal: true, features: ['海岸线', '海湾', '港口', '滨海步道'] };
    }
    return { lat: 31, lon: 114, coastal: false, features: ['老城区', '商业街', '公园', '高校', '水系'] };
  }

  /* ---------- 手绘城区底图（离线 SVG） ---------- */
  function buildBaseSvg(w, h, data, profile) {
    var rnd = seedFrom((data.homeCity || '') + '|' + (data.realCity || '') + '|' + state.roleName);
    var W = 1000, H = 620;
    var sea = profile.coastal;
    var out = [];

    // 背景陆地
    out.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#eef1e9"/>');

    // 水系：沿海则左下角一片海 + 海湾曲线；内陆则一条穿城河流
    if (sea) {
      out.push('<path d="M0,' + H + ' L0,360 C120,352 190,420 300,430 C400,438 470,406 520,446 C560,478 540,' + H + ' 540,' + H + ' Z" fill="#c9dfe8"/>');
      out.push('<path d="M0,360 C120,352 190,420 300,430 C400,438 470,406 520,446" fill="none" stroke="#a9cbd9" stroke-width="3"/>');
      // 沙滩
      out.push('<path d="M0,372 C120,364 190,432 300,442 C400,450 470,418 520,458" fill="none" stroke="#e9ddbd" stroke-width="10" opacity=".7"/>');
    } else {
      // 斜穿的河流
      out.push('<path d="M-20,180 C220,240 360,150 560,260 C740,360 840,300 1020,380 L1020,430 C840,350 740,410 560,310 C360,200 220,290 -20,230 Z" fill="#c9dfe8"/>');
      out.push('<path d="M-20,205 C220,265 360,175 560,285 C740,385 840,325 1020,405" fill="none" stroke="#a9cbd9" stroke-width="2"/>');
    }

    // 街区网格（圆角小块，带轻微色差）——营造城市肌理
    var cols = 13, rows = 8, bw = W / cols, bh = H / rows;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var x = c * bw + 4, y = r * bh + 4;
        var ww = bw - 8, hh = bh - 8;
        // 水面上的街区跳过
        var cx = x + ww / 2, cy = y + hh / 2;
        if (sea && cy > 390 && cx < 540) continue;
        var base = ['#e3e8dd', '#e6e9e0', '#dfe5da', '#e8ebe3'][Math.floor(rnd() * 4)];
        out.push('<rect x="' + x.toFixed(0) + '" y="' + y.toFixed(0) + '" width="' + ww.toFixed(0) + '" height="' + hh.toFixed(0) + '" rx="4" fill="' + base + '" opacity=".9"/>');
      }
    }
    // 道路（网格线）
    for (var cc = 1; cc < cols; cc++) {
      out.push('<line x1="' + (cc * bw).toFixed(0) + '" y1="0" x2="' + (cc * bw).toFixed(0) + '" y2="' + H + '" stroke="#fff" stroke-width="2.4" opacity=".85"/>');
    }
    for (var rr = 1; rr < rows; rr++) {
      out.push('<line x1="0" y1="' + (rr * bh).toFixed(0) + '" x2="' + W + '" y2="' + (rr * bh).toFixed(0) + '" stroke="#fff" stroke-width="2.4" opacity=".85"/>');
    }
    // 主干道（两条粗一些）
    out.push('<path d="M0,300 C300,280 700,340 1000,300" fill="none" stroke="#fff" stroke-width="7" opacity=".95"/>');
    out.push('<path d="M460,0 C480,200 440,420 500,620" fill="none" stroke="#fff" stroke-width="6" opacity=".95"/>');

    // 公园绿地
    var parkCount = 3 + Math.floor(rnd() * 2);
    for (var p = 0; p < parkCount; p++) {
      var px = 90 + rnd() * 820, py = 60 + rnd() * 300;
      if (sea && py > 360 && px < 540) py -= 140;
      out.push('<ellipse cx="' + px.toFixed(0) + '" cy="' + py.toFixed(0) + '" rx="' + (28 + rnd() * 26).toFixed(0) + '" ry="' + (20 + rnd() * 18).toFixed(0) + '" fill="#bcd6a8" opacity=".9"/>');
      for (var t = 0; t < 4; t++) {
        out.push('<circle cx="' + (px + (rnd() - 0.5) * 44).toFixed(0) + '" cy="' + (py + (rnd() - 0.5) * 30).toFixed(0) + '" r="3" fill="#7fa863" opacity=".8"/>');
      }
    }

    // 分区名（虚构城区，避免真实敏感地名）
    var districts = ['北苑', '学院路', '中央区', '老街', '滨江', '南港', '西山', '东关'];
    var labels = data.area && data.area.districts && data.area.districts.length ? data.area.districts : districts.slice(0, 6);
    labels.slice(0, 8).forEach(function (d, i) {
      var lx = 120 + (i % 4) * 220 + (rnd() - 0.5) * 40;
      var ly = 90 + Math.floor(i / 4) * 200 + (rnd() - 0.5) * 30;
      out.push('<text x="' + lx.toFixed(0) + '" y="' + ly.toFixed(0) + '" font-size="18" fill="#9aa79a" opacity=".7" text-anchor="middle">' + esc(typeof d === 'string' ? d : (d.name || '')) + '</text>');
    });

    return '<svg class="lmv2-base" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid slice">' + out.join('') + '</svg>';
  }

  /* ---------- 样式 ---------- */
  function ensureStyles() {
    if (document.getElementById('lmv2-style')) return;
    var s = document.createElement('style');
    s.id = 'lmv2-style';
    s.textContent = [
      '#lmv2-wrap{position:absolute;inset:0;display:flex;flex-direction:column;background:#eef1e9;overflow:hidden;}',
      '#lmv2-stage{position:relative;flex:1 1 58%;min-height:0;overflow:hidden;}',
      '#lmv2-stage .lmv2-base{position:absolute;inset:0;width:100%;height:100%;}',
      '#lmv2-zone{position:absolute;pointer-events:none;transform:translate(-50%,-50%);border:2px dashed rgba(143,100,114,.55);border-radius:50%;background:rgba(143,100,114,.10);}',
      '#lmv2-zone .lmv2-zlabel{position:absolute;left:50%;top:-12px;transform:translateX(-50%);white-space:nowrap;background:rgba(255,255,255,.9);color:#8f6472;font-size:11px;padding:2px 8px;border-radius:10px;box-shadow:0 1px 4px rgba(0,0,0,.1);}',
      '.lmv2-pin{position:absolute;transform:translate(-50%,-100%);cursor:pointer;display:flex;flex-direction:column;align-items:center;transition:left .7s cubic-bezier(.4,0,.2,1),top .7s cubic-bezier(.4,0,.2,1);}',
      '.lmv2-pin .bub{width:30px;height:30px;border-radius:50%;border:2px solid #fff;background:#8f6472;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:600;box-shadow:0 2px 6px rgba(0,0,0,.25);}',
      '.lmv2-pin .tail{width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:7px solid #8f6472;margin-top:-1px;}',
      '.lmv2-pin .lbl{margin-top:2px;background:rgba(255,255,255,.95);border-radius:8px;padding:1px 6px;font-size:10px;color:#444;white-space:nowrap;max-width:120px;overflow:hidden;text-overflow:ellipsis;}',
      '.lmv2-pin.on .bub{background:#c0392b;transform:scale(1.12);}',
      '.lmv2-pin.on .tail{border-top-color:#c0392b;}',
      '#lmv2-me{position:absolute;transform:translate(-50%,-100%);z-index:4;transition:left .7s cubic-bezier(.4,0,.2,1),top .7s cubic-bezier(.4,0,.2,1);pointer-events:none;}',
      '#lmv2-me .ring{position:absolute;left:50%;top:24px;transform:translate(-50%,-50%);width:56px;height:56px;border-radius:50%;background:rgba(192,57,43,.25);animation:lmv2pulse 1.8s ease-out infinite;}',
      '@keyframes lmv2pulse{0%{transform:translate(-50%,-50%) scale(.6);opacity:.8;}100%{transform:translate(-50%,-50%) scale(1.5);opacity:0;}}',
      '#lmv2-me .mebub{position:relative;width:42px;height:42px;border-radius:50%;border:3px solid #fff;background:#fff center/cover no-repeat;display:flex;align-items:center;justify-content:center;font-size:18px;color:#fff;font-weight:600;box-shadow:0 3px 10px rgba(0,0,0,.35);}',
      '#lmv2-me .mebub.noimg{background:#8f6472;color:#fff;}',
      '#lmv2-me .metail{position:relative;width:0;height:0;margin:-1px auto 0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:9px solid #fff;}',
      '#lmv2-me .mename{position:relative;margin-top:2px;background:#c0392b;color:#fff;font-size:10px;padding:1px 7px;border-radius:9px;white-space:nowrap;}',
      '#lmv2-topbar{position:absolute;top:10px;left:10px;right:10px;display:flex;align-items:center;justify-content:space-between;gap:8px;pointer-events:none;}',
      '#lmv2-topbar>*{pointer-events:auto;}',
      '.lmv2-chip{background:rgba(255,255,255,.95);border-radius:16px;padding:6px 12px;font-size:12px;color:#555;box-shadow:0 2px 8px rgba(0,0,0,.12);display:flex;align-items:center;gap:6px;}',
      '.lmv2-chip b{color:#8f6472;}',
      '.lmv2-play{border:0;background:#8f6472;color:#fff;border-radius:18px;padding:7px 14px;font-size:12px;cursor:pointer;box-shadow:0 2px 8px rgba(143,100,114,.4);}',
      '#lmv2-empty{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;color:#8a97a5;font-size:13px;padding:30px;line-height:1.8;}',
      '#lmv2-time{flex:0 0 auto;height:44%;min-height:190px;background:#fff;border-top:1px solid #eceff3;display:flex;flex-direction:column;}',
      '#lmv2-time .ttl{display:flex;align-items:center;justify-content:space-between;padding:10px 14px 6px;font-size:13px;color:#666;}',
      '#lmv2-time .ttl b{color:#8f6472;}',
      '#lmv2-time .ttl .area-desc{font-size:11px;color:#999;font-weight:400;max-width:62%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '#lmv2-list{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:2px 12px 14px;}',
      '.lmv2-row{display:flex;gap:10px;padding:9px 4px;border-bottom:1px dashed #eef0f3;cursor:pointer;align-items:flex-start;}',
      '.lmv2-row.on{background:#fbf6f8;border-radius:8px;}',
      '.lmv2-row .hh{width:46px;flex:0 0 46px;color:#8f6472;font-weight:600;font-size:13px;padding-top:1px;}',
      '.lmv2-row .dot{width:12px;flex:0 0 12px;display:flex;justify-content:center;padding-top:4px;}',
      '.lmv2-row .dot i{width:9px;height:9px;border-radius:50%;background:#d7c3ca;display:block;border:2px solid #fff;box-shadow:0 0 0 1px #d7c3ca;}',
      '.lmv2-row.on .dot i{background:#c0392b;box-shadow:0 0 0 1px #c0392b;}',
      '.lmv2-row .cc{flex:1;min-width:0;}',
      '.lmv2-row .pl{font-size:13px;color:#2b2f36;font-weight:600;}',
      '.lmv2-row .ac{font-size:12px;color:#555;margin-top:2px;}',
      '.lmv2-row .mo{font-size:11px;color:#999;margin-top:2px;}',
      '.lmv2-edit{border:0;background:none;color:#8f6472;font-size:11px;cursor:pointer;padding:4px;}',
      '#lmv2-note{font-size:11px;color:#aaa;padding:0 14px 10px;}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ---------- 渲染 ---------- */
  function timeline(data) {
    var t = data.timeline;
    if (!Array.isArray(t)) return [];
    return t.slice().sort(function (a, b) { return String(a.time || '').localeCompare(String(b.time || '')); });
  }

  function render() {
    if (!state.panel) return;
    var wrap = state.panel.querySelector('#lmv2-wrap');
    if (!wrap) return;
    var data = state.data || getMap(state.roleId) || {};
    var list = timeline(data);
    var profile = geoProfile(data.realCity);
    var stage = wrap.querySelector('#lmv2-stage');
    var timePane = wrap.querySelector('#lmv2-time');

    // 顶栏信息
    var cityName = data.homeCity || (data.region || '生活区');
    var realNote = data.realCity ? ('参照 · ' + data.realCity) : '';
    var cityHtml = '<b>' + esc(cityName) + '</b>' + (realNote ? ' <span style="color:#999;font-weight:400;">' + esc(realNote) + '</span>' : '');

    if (!list.length) {
      stage.innerHTML = buildBaseSvg(1000, 620, data, profile) +
        '<div id="lmv2-empty">还没有生活轨迹。<br>点击右上角「AI 生成」让角色活起来，<br>或在「清单」里手动添加时间点。</div>' +
        '<div id="lmv2-topbar"><div class="lmv2-chip">' + cityHtml + '</div></div>';
      timePane.querySelector('#lmv2-list').innerHTML = '<div style="padding:18px;color:#aaa;font-size:12px;text-align:center;">暂无时间轴</div>';
      timePane.querySelector('#lmv2-area').textContent = '';
      return;
    }

    // 当前时间点
    if (state.selected < 0 || state.selected >= list.length) state.selected = 0;
    var cur = list[state.selected];

    // 活跃生活区椭圆（包住所有点）
    var xs = list.map(function (x) { return clamp(x.x, 4, 96); });
    var ys = list.map(function (x) { return clamp(x.y, 4, 96); });
    var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
    var minY = Math.min.apply(null, ys), maxY = Math.max.apply(null, ys);
    var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    var rw = Math.max(14, (maxX - minX) / 2 + 10), rh = Math.max(12, (maxY - minY) / 2 + 9);

    var pinsHtml = list.map(function (it, i) {
      var x = clamp(it.x, 4, 96), y = clamp(it.y, 5, 92);
      return '<div class="lmv2-pin' + (i === state.selected ? ' on' : '') + '" data-i="' + i + '" style="left:' + x + '%;top:' + y + '%;" title="' + esc(it.place) + '">' +
        '<div class="bub">' + (i + 1) + '</div><div class="tail"></div><div class="lbl">' + esc(it.place || '地点') + '</div></div>';
    }).join('');

    var meHtml = '<div id="lmv2-me" style="left:' + clamp(cur.x, 4, 96) + '%;top:' + clamp(cur.y, 5, 92) + '%;">' +
      '<div class="ring"></div>' +
      '<div class="mebub' + (state.avatar ? '' : ' noimg') + '"' + (state.avatar ? ' style="background-image:url(\'' + String(state.avatar).replace(/'/g, '%27') + '\')"' : '') + '>' + (state.avatar ? '' : esc((state.roleName || '我').charAt(0))) + '</div>' +
      '<div class="metail"></div><div class="mename">' + esc(state.roleName || '我') + '</div></div>';

    stage.innerHTML =
      buildBaseSvg(1000, 620, data, profile) +
      '<div id="lmv2-zone" style="left:' + cx + '%;top:' + cy + '%;width:' + (rw * 2) + '%;height:' + (rh * 2) + '%;"><div class="lmv2-zlabel">' + esc((data.area && data.area.name) || '活跃生活区') + '</div></div>' +
      pinsHtml + meHtml +
      '<div id="lmv2-topbar">' +
      ' <div class="lmv2-chip" id="lmv2-cityname"></div>' +
      ' <button class="lmv2-play" id="lmv2-play">' + (state.playing ? '⏸ 暂停' : '▶ 播放一天') + '</button>' +
      '</div>';

    // 顶栏城市名（重新注入，因 innerHTML 覆盖）
    var cnEl = stage.querySelector('#lmv2-cityname');
    if (cnEl) cnEl.innerHTML = cityHtml;

    // 时间轴列表
    var rows = list.map(function (it, i) {
      return '<div class="lmv2-row' + (i === state.selected ? ' on' : '') + '" data-i="' + i + '">' +
        '<div class="hh">' + esc(it.time || '--:--') + '</div>' +
        '<div class="dot"><i></i></div>' +
        '<div class="cc"><div class="pl">📍 ' + esc(it.place || '未知地点') + '</div>' +
        '<div class="ac">' + esc(it.activity || '') + (it.note ? ' · ' + esc(it.note) : '') + '</div>' +
        (it.mood ? '<div class="mo">' + emojiMood(it.mood) + ' 心情：' + esc(it.mood) + '</div>' : '') +
        '</div></div>';
    }).join('');
    timePane.querySelector('#lmv2-list').innerHTML = rows;
    timePane.querySelector('#lmv2-area').textContent = (data.area && data.area.description) || '';

    // 绑定：地图图钉 / 时间行点击
    stage.querySelectorAll('.lmv2-pin').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        selectAt(Number(el.getAttribute('data-i')));
      });
    });
    timePane.querySelectorAll('.lmv2-row').forEach(function (el) {
      el.addEventListener('click', function () { selectAt(Number(el.getAttribute('data-i'))); });
    });
    wrap.querySelector('#lmv2-play').addEventListener('click', togglePlay);
  }

  function selectAt(i) {
    var data = state.data || getMap(state.roleId) || {};
    var list = timeline(data);
    if (!list.length) return;
    state.selected = ((i % list.length) + list.length) % list.length;
    render();
    var row = state.panel && state.panel.querySelector('.lmv2-row.on');
    if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function togglePlay() {
    state.playing = !state.playing;
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    if (state.playing) {
      var data = state.data || getMap(state.roleId) || {};
      var n = timeline(data).length;
      if (n <= 1) { state.playing = false; render(); return; }
      state.timer = setInterval(function () {
        if (!state.panel) { togglePlay(); return; }
        selectAt(state.selected + 1);
      }, 1900);
      toast('开始播放这一天的生活轨迹');
    }
    render();
  }

  /* ---------- 构建 / 挂载 ---------- */
  function rebuild() {
    state.data = getMap(state.roleId) || {};
    render();
  }
  function refreshData() {
    state.data = getMap(state.roleId) || {};
    state.selected = 0;
    render();
  }

  function open(roleId, roleName, avatar) {
    state.roleId = roleId;
    state.roleName = roleName || '';
    state.avatar = avatar || '';
    state.selected = 0;
    state.playing = false;
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    ensureStyles();
    var host = document.getElementById('life-map-panel');
    if (!host) return;
    var mount = host.querySelector('#lmv-host') || host;
    var wrap = mount.querySelector('#lmv2-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'lmv2-wrap';
      wrap.innerHTML =
        '<div id="lmv2-stage"></div>' +
        '<div id="lmv2-time">' +
        ' <div class="ttl"><span>生活轨迹 · <b>按时间推移</b></span><span class="area-desc" id="lmv2-area"></span></div>' +
        ' <div id="lmv2-list"></div>' +
        ' <div id="lmv2-note">点击时间点或图钉，头像标会移动到角色当时的位置</div>' +
        '</div>';
      mount.appendChild(wrap);
    }
    rebuild();
  }

  function close() {
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    state.playing = false;
    state.panel = null;
  }
  function setPanel(panel) { state.panel = panel; }

  window.LifeMapView = {
    open: open, close: close, setPanel: setPanel, rebuild: rebuild, refreshData: refreshData,
    VERSION: V
  };
})();
