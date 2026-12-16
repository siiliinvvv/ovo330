/* ==================================================================
 * life-map-view.js —— 角色「活跃生活区」地图 + 时间轴（v2.4 · 20261212v299）
 *
 * 设计目标：
 *   · 生活地图以「角色」为中心：角色生活地区（如 辉城）由用户自由设定，
 *     现实城市映射（如 大连）仅作可选地理/天气参考，可留空。
 *   · 上半屏：离线手绘城区地图；支持放大/缩小（按钮 / 滚轮 / 双指），
 *     地图区域固定，不随下方时间轴滑动而移动。
 *   · 下半屏：时间轴；点击时间点或图钉，头像标平滑移动到对应位置；
 *     支持自动播放一天。时间轴与时间线互相独立滚动。
 *
 * 合规：纯本地 SVG 手绘示意，无境外瓦片 / 无密钥 / 不描绘真实国界。
 * 依赖：life-map.js（数据 + 角色名/头像 + AI 生成）
 * ================================================================== */
(function () {
  'use strict';

  var STORE_KEY = 'ephone-life-map-v1';
  var V = '20261212v299';

  var state = {
    panel: null,
    roleId: null,
    roleName: '',
    avatar: '',
    data: null,
    selected: 0,
    playing: false,
    timer: null,
    zoom: 1,          // 地图缩放倍率 1 - 3
    panX: 0,          // 平移像素
    panY: 0,
    bound: false,     // 手势监听是否已绑定
    clockTimer: null, // 每分钟检查现实时间，推进时间线与进度条
    lastCount: -1,
    timelineOpen: false // 时间线浮窗：默认收起，点击侧边按钮才展开
  };

  var MIN_ZOOM = 1, MAX_ZOOM = 3, STEP = 0.25;

  /* ---------- 工具 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function toast(msg, kind) {
    if (window.UIFeedback && window.UIFeedback.ex) window.UIFeedback.ex(msg, 2400, kind);
    else if (typeof window.showToast === 'function') window.showToast(msg);
  }
  function clamp(n, lo, hi) { n = Number(n); return isNaN(n) ? lo : Math.max(lo, Math.min(hi, n)); }
  function loadAll() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function getMap(id) { var a = loadAll(); return a[id] || null; }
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

  /* ---------- 城市地理画像：用于手绘底图（真实城市可空） ---------- */
  var GAZETTEER = {
    '大连': { coastal: true }, '青岛': { coastal: true }, '厦门': { coastal: true },
    '上海': { coastal: true }, '深圳': { coastal: true }, '广州': { coastal: false },
    '北京': { coastal: false }, '成都': { coastal: false }, '杭州': { coastal: false },
    '重庆': { coastal: false }, '西安': { coastal: false }, '南京': { coastal: false },
    '武汉': { coastal: false }, '苏州': { coastal: false }
  };
  function geoProfile(realCity, homeCity) {
    var name = String(realCity || '').trim();
    if (name && GAZETTEER[name]) return GAZETTEER[name];
    if (/海|湾|岛|滨|港|青岛|厦门|大连|三亚|烟台|威海|宁波/.test(name)) return { coastal: true };
    // 虚构地区：依据名字里是否带"海/湾"做温和判断，默认内陆
    if (/海|湾|岛|滨/.test(String(homeCity || ''))) return { coastal: true };
    return { coastal: false };
  }

  /* ---------- 手绘城区底图（离线 SVG） ---------- */
  function buildBaseSvg(data, profile) {
    var rnd = seedFrom((data.homeCity || '') + '|' + (data.realCity || '') + '|' + state.roleName);
    var W = 1000, H = 620;
    var sea = profile.coastal;
    var out = [];

    out.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#eef1e9"/>');

    if (sea) {
      out.push('<path d="M0,' + H + ' L0,360 C120,352 190,420 300,430 C400,438 470,406 520,446 C560,478 540,' + H + ' 540,' + H + ' Z" fill="#c9dfe8"/>');
      out.push('<path d="M0,360 C120,352 190,420 300,430 C400,438 470,406 520,446" fill="none" stroke="#a9cbd9" stroke-width="3"/>');
      out.push('<path d="M0,372 C120,364 190,432 300,442 C400,450 470,418 520,458" fill="none" stroke="#e9ddbd" stroke-width="10" opacity=".7"/>');
    } else {
      out.push('<path d="M-20,180 C220,240 360,150 560,260 C740,360 840,300 1020,380 L1020,430 C840,350 740,410 560,310 C360,200 220,290 -20,230 Z" fill="#c9dfe8"/>');
      out.push('<path d="M-20,205 C220,265 360,175 560,285 C740,385 840,325 1020,405" fill="none" stroke="#a9cbd9" stroke-width="2"/>');
    }

    var cols = 13, rows = 8, bw = W / cols, bh = H / rows;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var x = c * bw + 4, y = r * bh + 4;
        var ww = bw - 8, hh = bh - 8;
        var cx = x + ww / 2, cy = y + hh / 2;
        if (sea && cy > 390 && cx < 540) continue;
        var base = ['#e3e8dd', '#e6e9e0', '#dfe5da', '#e8ebe3'][Math.floor(rnd() * 4)];
        out.push('<rect x="' + x.toFixed(0) + '" y="' + y.toFixed(0) + '" width="' + ww.toFixed(0) + '" height="' + hh.toFixed(0) + '" rx="4" fill="' + base + '" opacity=".9"/>');
      }
    }
    for (var cc = 1; cc < cols; cc++) {
      out.push('<line x1="' + (cc * bw).toFixed(0) + '" y1="0" x2="' + (cc * bw).toFixed(0) + '" y2="' + H + '" stroke="#fff" stroke-width="2.4" opacity=".85"/>');
    }
    for (var rr = 1; rr < rows; rr++) {
      out.push('<line x1="0" y1="' + (rr * bh).toFixed(0) + '" x2="' + W + '" y2="' + (rr * bh).toFixed(0) + '" stroke="#fff" stroke-width="2.4" opacity=".85"/>');
    }
    out.push('<path d="M0,300 C300,280 700,340 1000,300" fill="none" stroke="#fff" stroke-width="7" opacity=".95"/>');
    out.push('<path d="M460,0 C480,200 440,420 500,620" fill="none" stroke="#fff" stroke-width="6" opacity=".95"/>');

    var parkCount = 3 + Math.floor(rnd() * 2);
    for (var p = 0; p < parkCount; p++) {
      var px = 90 + rnd() * 820, py = 60 + rnd() * 300;
      if (sea && py > 360 && px < 540) py -= 140;
      out.push('<ellipse cx="' + px.toFixed(0) + '" cy="' + py.toFixed(0) + '" rx="' + (28 + rnd() * 26).toFixed(0) + '" ry="' + (20 + rnd() * 18).toFixed(0) + '" fill="#bcd6a8" opacity=".9"/>');
      for (var t = 0; t < 4; t++) {
        out.push('<circle cx="' + (px + (rnd() - 0.5) * 44).toFixed(0) + '" cy="' + (py + (rnd() - 0.5) * 30).toFixed(0) + '" r="3" fill="#7fa863" opacity=".8"/>');
      }
    }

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
      /* 地图区：全屏铺满，可缩放；时间轴改为浮窗不再占据布局空间 */
      '#lmv2-stage{position:absolute;inset:0;overflow:hidden;touch-action:none;}',
      '#lmv2-canvas{position:absolute;inset:0;transform-origin:center center;will-change:transform;}',
      '#lmv2-stage .lmv2-base{position:absolute;inset:0;width:100%;height:100%;}',
      '#lmv2-zone{position:absolute;pointer-events:none;transform:translate(-50%,-50%);border:2px dashed rgba(143,100,114,.55);border-radius:50%;background:rgba(143,100,114,.10);}',
      '#lmv2-zone .lmv2-zlabel{position:absolute;left:50%;top:-14px;transform:translateX(-50%);white-space:nowrap;background:rgba(255,255,255,.95);color:#8f6472;font-size:13px;font-weight:600;padding:3px 11px;border-radius:11px;box-shadow:0 1px 5px rgba(0,0,0,.14);}',
      '.lmv2-pin{position:absolute;transform:translate(-50%,-100%);cursor:pointer;display:flex;flex-direction:column;align-items:center;transition:left .7s cubic-bezier(.4,0,.2,1),top .7s cubic-bezier(.4,0,.2,1);}',
      '.lmv2-pin .bub{width:30px;height:30px;border-radius:50%;border:2px solid #fff;background:#8f6472;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:600;box-shadow:0 2px 6px rgba(0,0,0,.25);}',
      '.lmv2-pin .tail{width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:7px solid #8f6472;margin-top:-1px;}',
      '.lmv2-pin .lbl{margin-top:2px;background:rgba(255,255,255,.95);border-radius:8px;padding:1px 6px;font-size:10px;color:#444;white-space:nowrap;max-width:120px;overflow:hidden;text-overflow:ellipsis;}',
      '.lmv2-pin.on .bub{background:#c0392b;transform:scale(1.12);}',
      '.lmv2-pin.on .tail{border-top-color:#c0392b;}',
      '#lmv2-me{position:absolute;transform:translate(-50%,-100%);z-index:4;transition:left .7s cubic-bezier(.4,0,.2,1),top .7s cubic-bezier(.4,0,.2,1);pointer-events:none;}',
      '#lmv2-me .ring{position:absolute;left:50%;top:30px;transform:translate(-50%,-50%);width:72px;height:72px;border-radius:50%;background:rgba(192,57,43,.25);animation:lmv2pulse 1.8s ease-out infinite;}',
      '@keyframes lmv2pulse{0%{transform:translate(-50%,-50%) scale(.6);opacity:.8;}100%{transform:translate(-50%,-50%) scale(1.5);opacity:0;}}',
      '#lmv2-me .mebub{position:relative;width:56px;height:56px;border-radius:50%;border:3px solid #fff;background:#fff center/cover no-repeat;display:flex;align-items:center;justify-content:center;font-size:22px;color:#fff;font-weight:600;box-shadow:0 3px 10px rgba(0,0,0,.35);}',
      '#lmv2-me .mebub.noimg{background:#8f6472;color:#fff;}',
      '#lmv2-me .metail{position:relative;width:0;height:0;margin:-1px auto 0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:9px solid #fff;}',
      '#lmv2-me .mename{position:relative;margin-top:2px;background:#c0392b;color:#fff;font-size:10px;padding:1px 7px;border-radius:9px;white-space:nowrap;}',
      '#lmv2-topbar{position:absolute;top:10px;left:10px;right:10px;display:flex;align-items:center;justify-content:space-between;gap:8px;pointer-events:none;z-index:6;}',
      '#lmv2-topbar>*{pointer-events:auto;}',
      '.lmv2-chip{background:rgba(255,255,255,.95);border-radius:16px;padding:6px 12px;font-size:12px;color:#555;box-shadow:0 2px 8px rgba(0,0,0,.12);display:flex;align-items:center;gap:6px;}',
      '.lmv2-chip b{color:#8f6472;}',
      '#lmv2-tools{display:flex;align-items:center;gap:6px;}',
      '.lmv2-tool{border:0;background:rgba(255,255,255,.95);color:#8f6472;border-radius:9px;min-width:30px;height:30px;padding:0 8px;font-size:14px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.12);}',
      '.lmv2-zoomval{background:rgba(255,255,255,.95);border-radius:9px;padding:6px 8px;font-size:11px;color:#666;min-width:40px;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,.12);}',
      '.lmv2-play{border:0;background:#8f6472;color:#fff;border-radius:18px;padding:7px 14px;font-size:12px;cursor:pointer;box-shadow:0 2px 8px rgba(143,100,114,.4);}',
      '#lmv2-empty{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;color:#8a97a5;font-size:13px;padding:30px;line-height:1.8;}',
      /* 时间轴浮窗：默认收起，点击侧边按钮滑入 */
      '#lmv2-time{position:absolute;left:0;right:0;bottom:0;height:min(62%,460px);min-height:210px;background:#fff;border-top:1px solid #eceff3;border-radius:16px 16px 0 0;box-shadow:0 -8px 26px rgba(0,0,0,.16);display:flex;flex-direction:column;z-index:7;transform:translateY(105%);transition:transform .32s cubic-bezier(.4,0,.2,1);pointer-events:none;}',
      '#lmv2-time.open{transform:translateY(0);pointer-events:auto;}',
      '#lmv2-time .ttl{display:flex;align-items:center;justify-content:space-between;padding:10px 14px 6px;font-size:13px;color:#666;}',
      '#lmv2-time .ttl b{color:#8f6472;}',
      '#lmv2-time .ttl .area-desc{font-size:11px;color:#999;font-weight:400;max-width:52%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      /* 侧边时间线开关：贴在地图右缘，点击展开/收起浮窗 */
      '#lmv2-tltoggle{position:absolute;right:0;top:50%;transform:translateY(-50%);z-index:8;background:rgba(255,255,255,.96);color:#8f6472;border:0;border-radius:10px 0 0 10px;padding:12px 7px;font-size:12px;font-weight:600;line-height:1.25;letter-spacing:1px;cursor:pointer;box-shadow:-2px 2px 9px rgba(0,0,0,.14);writing-mode:vertical-rl;text-orientation:upright;}',
      '#lmv2-tltoggle.on{background:#8f6472;color:#fff;}',
      '#lmv2-tlgrab{position:absolute;left:0;right:0;top:-14px;height:16px;display:flex;align-items:flex-start;justify-content:center;}',
      '#lmv2-tlgrab i{width:44px;height:4px;border-radius:4px;background:#d7dce3;display:block;}',
      /* 时间轴独立滚动，且不把滚动传给地图 */
      '#lmv2-list{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:2px 12px 14px;}',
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
      '#lmv2-note{font-size:11px;color:#aaa;padding:0 14px 10px;}',
      /* 人生事件进度：随时间/日期推进 */
      '#lmv2-events{flex:0 0 auto;padding:8px 14px 4px;border-bottom:1px solid #f1f3f6;}',
      '.lmv2-ev{display:flex;align-items:center;gap:8px;margin-bottom:6px;}',
      '.lmv2-ev-n{flex:0 0 112px;font-size:11px;color:#444;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.lmv2-ev-track{flex:1;height:6px;border-radius:6px;background:#eef0f4;overflow:hidden;}',
      '.lmv2-ev-fill{display:block;height:100%;border-radius:6px;background:linear-gradient(90deg,#8f6472,#b98a96);transition:width .6s ease;}',
      '.lmv2-ev-p{flex:0 0 36px;text-align:right;font-size:11px;color:#8f6472;font-weight:600;}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ---------- 现实时间过滤：还没到的时间点不进入时间线 ---------- */
  function nowHHMM() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function normTime(s) {
    var m = String(s == null ? '' : s).trim().match(/^(\d{1,2}):(\d{2})/);
    if (!m) return '';
    return String(Number(m[1])).padStart(2, '0') + ':' + m[2];
  }

  /* ---------- 渲染 ---------- */
  function timeline(data) {
    var t = data && data.timeline;
    if (!Array.isArray(t)) return [];
    var now = nowHHMM();
    return t.filter(function (x) {
      var tt = normTime(x.time);
      return !!tt && tt <= now;   // 例如下午 13:00 时不显示 15:00
    }).sort(function (a, b) {
      // 倒序呈现：最新（最接近当前时刻）的时间点排在最前
      return normTime(b.time).localeCompare(normTime(a.time));
    });
  }

  /* ---------- 人生事件进度：随日期推进 ---------- */
  function parseDay(s) {
    if (!s) return null;
    var t = Date.parse(String(s).replace(/年/g, '-').replace(/月/g, '-')
      .replace(/日/g, '').replace(/\//g, '-'));
    return isNaN(t) ? null : t;
  }
  function eventProgress(ev) {
    if (!ev) return 0;
    var start = parseDay(ev.startDate);
    var end = parseDay(ev.targetDate || ev.date);
    if (start && end && end > start) {
      return Math.max(0, Math.min(100, Math.round((Date.now() - start) / (end - start) * 100)));
    }
    var p = Number(ev.progress);
    return isNaN(p) ? 0 : Math.max(0, Math.min(100, Math.round(p)));
  }
  function renderEvents(data, timePane) {
    var box = timePane && timePane.querySelector('#lmv2-events');
    if (!box) return;
    var evs = (data && data.events) || [];
    if (!Array.isArray(evs) || !evs.length) {
      box.innerHTML = '';
      box.style.display = 'none';
      return;
    }
    box.style.display = '';
    var top = evs.slice().sort(function (a, b) {
      return eventProgress(b) - eventProgress(a);
    }).slice(0, 3);
    box.innerHTML = top.map(function (ev) {
      var p = eventProgress(ev);
      var title = ev.title || '未命名事件';
      return '<div class="lmv2-ev" title="' + esc(title) + '">' +
        '<span class="lmv2-ev-n">' + esc(title) + '</span>' +
        '<span class="lmv2-ev-track"><i class="lmv2-ev-fill" style="width:' + p + '%"></i></span>' +
        '<span class="lmv2-ev-p">' + p + '%</span></div>';
    }).join('');
  }

  function applyZoom() {
    var canvas = state.panel && state.panel.querySelector('#lmv2-canvas');
    if (!canvas) return;
    canvas.style.transform = 'translate(' + state.panX + 'px,' + state.panY + 'px) scale(' + state.zoom + ')';
    var val = state.panel.querySelector('#lmv2-zoomval');
    if (val) val.textContent = Math.round(state.zoom * 100) + '%';
  }

  function setZoom(z, panX, panY) {
    state.zoom = clamp(z, MIN_ZOOM, MAX_ZOOM);
    if (state.zoom === 1) { state.panX = 0; state.panY = 0; }
    else {
      state.panX = clamp(panX == null ? state.panX : panX, -220, 220);
      state.panY = clamp(panY == null ? state.panY : panY, -160, 160);
    }
    applyZoom();
  }

  function zoomBy(delta) { setZoom(Math.round((state.zoom + delta) * 100) / 100); }

  function render() {
    if (!state.panel) return;
    var wrap = state.panel.querySelector('#lmv2-wrap');
    if (!wrap) return;
    var data = state.data || getMap(state.roleId) || {};
    var list = timeline(data);
    var profile = geoProfile(data.realCity, data.homeCity);
    var stage = wrap.querySelector('#lmv2-stage');
    var timePane = wrap.querySelector('#lmv2-time');

    var cityName = data.homeCity || '生活区';
    var realNote = data.realCity ? ('现实参照 · ' + data.realCity) : '';
    var cityHtml = '<b>' + esc(cityName) + '</b>' + (realNote ? ' <span style="color:#999;font-weight:400;">' + esc(realNote) + '</span>' : '');

    var toolsHtml =
      '<div id="lmv2-tools">' +
      ' <button class="lmv2-tool" id="lmv2-zoomout" title="缩小">−</button>' +
      ' <span class="lmv2-zoomval" id="lmv2-zoomval">' + Math.round(state.zoom * 100) + '%</span>' +
      ' <button class="lmv2-tool" id="lmv2-zoomin" title="放大">＋</button>' +
      ' <button class="lmv2-tool" id="lmv2-zoomreset" title="复位">⟲</button>' +
      ' <button class="lmv2-play" id="lmv2-play">' + (state.playing ? '⏸ 暂停' : '▶ 播放一天') + '</button>' +
      '</div>';

    if (!list.length) {
      var hasPlanned = Array.isArray(data.timeline) && data.timeline.length > 0;
      var emptyTip = hasPlanned
        ? ('今天的生活还没走到这一步。<br>现在是 ' + nowHHMM() + '，后面的 ' + data.timeline.length +
          ' 条安排会在对应时间自动出现。')
        : '还没有生活轨迹。<br>点击右上角「AI 生成」让角色活起来，<br>或在「清单」里手动添加时间点。';
      stage.innerHTML = '<div id="lmv2-canvas">' + buildBaseSvg(data, profile) +
        '<div id="lmv2-empty">' + emptyTip + '</div></div>' +
        '<div id="lmv2-topbar"><div class="lmv2-chip">' + cityHtml + '</div>' + toolsHtml + '</div>';
      timePane.querySelector('#lmv2-list').innerHTML = '<div style="padding:18px;color:#aaa;font-size:12px;text-align:center;">' +
        (hasPlanned ? '现在 ' + nowHHMM() + ' · 后续轨迹尚未到时间' : '暂无时间轴') + '</div>';
      timePane.querySelector('#lmv2-area').textContent = '';
      renderEvents(data, timePane);
      bindStageTools(stage);
      applyZoom();
      return;
    }

    if (state.selected < 0 || state.selected >= list.length) state.selected = 0;
    var cur = list[state.selected];

    var xs = list.map(function (x) { return clamp(x.x, 4, 96); });
    var ys = list.map(function (x) { return clamp(x.y, 4, 96); });
    var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
    var minY = Math.min.apply(null, ys), maxY = Math.max.apply(null, ys);
    var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    // 活跃生活区圈放大：更大的最小半径与边距，让"生活区"一眼可见
    var rw = Math.max(24, (maxX - minX) / 2 + 16), rh = Math.max(20, (maxY - minY) / 2 + 14);
    // 圈不能越出地图可视范围
    rw = Math.min(rw, Math.min(cx, 100 - cx) + 2);
    rh = Math.min(rh, Math.min(cy, 100 - cy) + 2);
    rw = Math.max(rw, 18); rh = Math.max(rh, 15);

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
      '<div id="lmv2-canvas">' +
      buildBaseSvg(data, profile) +
      '<div id="lmv2-zone" style="left:' + cx + '%;top:' + cy + '%;width:' + (rw * 2) + '%;height:' + (rh * 2) + '%;"><div class="lmv2-zlabel">' + esc((data.area && data.area.name) || '活跃生活区') + '</div></div>' +
      pinsHtml + meHtml +
      '</div>' +
      '<div id="lmv2-topbar"><div class="lmv2-chip" id="lmv2-cityname">' + cityHtml + '</div>' + toolsHtml + '</div>';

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
    renderEvents(data, timePane);

    stage.querySelectorAll('.lmv2-pin').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        selectAt(Number(el.getAttribute('data-i')));
      });
    });
    timePane.querySelectorAll('.lmv2-row').forEach(function (el) {
      el.addEventListener('click', function () { selectAt(Number(el.getAttribute('data-i'))); });
    });
    bindStageTools(stage);
    applyZoom();
  }

  function bindStageTools(stage) {
    var zi = stage.querySelector('#lmv2-zoomin');
    var zo = stage.querySelector('#lmv2-zoomout');
    var zr = stage.querySelector('#lmv2-zoomreset');
    var play = stage.querySelector('#lmv2-play');
    if (zi) zi.addEventListener('click', function (e) { e.stopPropagation(); zoomBy(STEP); });
    if (zo) zo.addEventListener('click', function (e) { e.stopPropagation(); zoomBy(-STEP); });
    if (zr) zr.addEventListener('click', function (e) { e.stopPropagation(); setZoom(1); });
    if (play) play.addEventListener('click', function (e) { e.stopPropagation(); togglePlay(); });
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

  /* ---------- 时间线浮窗开关 ---------- */
  function bindTimelineToggle(wrap) {
    var btn = wrap.querySelector('#lmv2-tltoggle');
    var tp = wrap.querySelector('#lmv2-time');
    if (!btn || !tp || btn._lmBound) return;
    btn._lmBound = true;
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      setTimelineOpen(!state.timelineOpen);
    });
    // 点浮窗顶部的拖条/把手也可收起
    var grab = tp.querySelector('#lmv2-tlgrab');
    if (grab) grab.addEventListener('click', function (e) {
      e.stopPropagation();
      setTimelineOpen(false);
    });
  }
  function setTimelineOpen(openIt) {
    state.timelineOpen = !!openIt;
    if (!state.panel) return;
    var wrap = state.panel.querySelector('#lmv2-wrap');
    if (!wrap) return;
    var tp = wrap.querySelector('#lmv2-time');
    var btn = wrap.querySelector('#lmv2-tltoggle');
    if (tp) tp.classList.toggle('open', state.timelineOpen);
    if (btn) {
      btn.classList.toggle('on', state.timelineOpen);
      btn.textContent = state.timelineOpen ? '收起' : '时间线';
    }
  }

  /* ---------- 手势：双指缩放 / 滚轮缩放 / 单指拖动（放大时） ---------- */
  function bindGestures() {
    if (state.bound) return;
    state.bound = true;
    var stage = null;
    function stageEl() { return state.panel && state.panel.querySelector('#lmv2-stage'); }

    // 滚轮缩放（桌面）
    document.addEventListener('wheel', function (e) {
      var st = stageEl();
      if (!st || !state.panel) return;
      var r = st.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? STEP : -STEP);
    }, { passive: false });

    // 触摸：双指缩放 + 单指拖动
    var startDist = 0, startZoom = 1, startX = 0, startY = 0, startPanX = 0, startPanY = 0, multi = false;
    function dist(t) {
      var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY;
      return Math.sqrt(dx * dx + dy * dy);
    }
    document.addEventListener('touchstart', function (e) {
      var st = stageEl();
      if (!st || !e.target || !e.target.closest || !e.target.closest('#lmv2-stage')) return;
      if (e.touches.length === 2) {
        multi = true;
        startDist = dist(e.touches);
        startZoom = state.zoom;
      } else if (e.touches.length === 1) {
        multi = false;
        startX = e.touches[0].clientX; startY = e.touches[0].clientY;
        startPanX = state.panX; startPanY = state.panY;
      }
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      var st = stageEl();
      if (!st || !e.target || !e.target.closest || !e.target.closest('#lmv2-stage')) return;
      if (e.touches.length === 2 && startDist > 0) {
        e.preventDefault();
        setZoom(startZoom * (dist(e.touches) / startDist));
      } else if (e.touches.length === 1 && !multi && state.zoom > 1) {
        e.preventDefault();
        setZoom(state.zoom, startPanX + (e.touches[0].clientX - startX), startPanY + (e.touches[0].clientY - startY));
      }
    }, { passive: false });
    document.addEventListener('touchend', function (e) {
      if (e.touches.length < 2) { multi = false; startDist = 0; }
    }, { passive: true });
  }

  /* ---------- 构建 / 挂载 ---------- */
  function rebuild() {
    state.data = getMap(state.roleId) || {};
    render();
  }
  function refreshData() {
    state.data = getMap(state.roleId) || {};
    state.selected = 0;
    state.zoom = 1; state.panX = 0; state.panY = 0;
    render();
  }

  function open(roleId, roleName, avatar) {
    state.roleId = roleId;
    state.roleName = roleName || '';
    state.avatar = avatar || '';
    state.selected = 0;
    state.playing = false;
    state.zoom = 1; state.panX = 0; state.panY = 0;
    state.timelineOpen = false; // 每次打开默认收起时间线，地图全屏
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
        '<button id="lmv2-tltoggle" title="展开/收起时间线">时间线</button>' +
        '<div id="lmv2-time">' +
        ' <div id="lmv2-tlgrab"><i></i></div>' +
        ' <div class="ttl"><span>生活轨迹 · <b>按时间倒序</b></span><span class="area-desc" id="lmv2-area"></span></div>' +
        ' <div id="lmv2-events"></div>' +
        ' <div id="lmv2-list"></div>' +
        ' <div id="lmv2-note">按时间倒序呈现 · 点时间点或图钉，头像标会移到当时位置</div>' +
        '</div>';
      mount.appendChild(wrap);
    }
    bindTimelineToggle(wrap);
    bindGestures();
    rebuild();
    // 强制同步为收起态（wrap 可能被复用）
    var _tp = wrap.querySelector('#lmv2-time');
    var _btn = wrap.querySelector('#lmv2-tltoggle');
    if (_tp) _tp.classList.remove('open');
    if (_btn) { _btn.classList.remove('on'); _btn.textContent = '时间线'; }
    startClock();
  }

  /* 每分钟推进：新时间点到达时刷新时间线，否则只刷新事件进度 */
  function startClock() {
    if (state.clockTimer) return;
    state.clockTimer = setInterval(function () {
      if (!state.panel) return;
      var d = state.data || getMap(state.roleId) || {};
      var n = timeline(d).length;
      if (n !== state.lastCount) {
        state.lastCount = n;
        if (state.selected >= n) state.selected = 0;
        render();
      } else {
        var tp = state.panel.querySelector('#lmv2-time');
        if (tp) renderEvents(d, tp);
      }
    }, 60000);
    state.lastCount = timeline(state.data || {}).length;
  }

  function close() {
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    if (state.clockTimer) { clearInterval(state.clockTimer); state.clockTimer = null; }
    state.playing = false;
    state.panel = null;
  }
  function setPanel(panel) { state.panel = panel; }

  window.LifeMapView = {
    open: open, close: close, setPanel: setPanel, rebuild: rebuild, refreshData: refreshData,
    zoomIn: function () { zoomBy(STEP); }, zoomOut: function () { zoomBy(-STEP); },
    VERSION: V
  };
})();
