/* ==================================================================
 * life-schedule.js —— 角色「日程 SCHEDULE」界面（v2.9.44）
 *
 * 参考图复刻：顶栏（家/日程/...）· CITY 灰白手绘地图 + 命名点位 + 头像图钉
 *   · 「全天日程 N 站 · 08:00—22:40」时间轴（含「此刻」标签）
 *   · 点位/时间轴点击 → 详情弹窗：在做什么 / 没说出口的 / 关闭 / 重新推演
 *
 * 头像行（v2.9.43）：
 *   · 群聊：第 1 个 =「群·全员」（所有人此刻的地理位置 + 各自此刻在做什么/想什么），
 *            从第 2 个起 = 群内每个 char 的地图 + 日程时间线（时间线倒序 22:40→08:00）
 *   · 单聊：第 1 个 = 我（可显示/隐藏），第 2 个 = 当前聊天角色（时间线倒序）
 *   · 「日程 SCHEDULE」标题行已移除（顶栏已有「日程」）
 *   · 地图支持 +/- 按钮、滚轮、双指捏合缩放，放大后可拖动平移
 *
 * 数据源：localStorage['ovo330_life_schedule_v1']
 *   { activeId, profiles: { [id]: { id,name,avatar,persona,stations,updatedAt,source } } }
 * 兼容：不改动 2MB 混淆主脚本；在生活地图按钮点击时拦截打开本界面（capture）。
 * ================================================================== */
(function () {
  'use strict';

  var KEY = 'ovo330_life_schedule_v1';
  var SHOW_ME_KEY = 'ovo330_ls_show_me';
  var HISTORY_KEY = 'ovo330_ls_history_v1'; // v2.9.49：昨天/往日日程总结归档
  var WEATHER_KEY = 'ovo330_ls_weather_v1'; // v2.9.51：城市天气缓存（30 分钟）
  var VERSION = '20261225d';
  var SCHEMA = 4; // v2.9.66：4 = 每天独立时间线（同一作息主线 + 按日期变化的时间/弹性站点/措辞/周末模式）
  var state = {
    panel: null, activeId: '', profiles: {}, selected: 0, busy: false,
    showMe: true, chat: null, group: null, menuOpen: false,
    zoom: 1, panX: 0, panY: 0, _setZoom: null, _applyZoom: null, viewStations: []
  };

  /* ---------- 工具 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function uid() { return 'ls' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function nowHM() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function ago(ts) {
    if (!ts) return '刚刚';
    var s = Math.max(0, (Date.now() - ts) / 1000);
    if (s < 60) return '刚刚';
    if (s < 3600) return Math.floor(s / 60) + ' 分钟前';
    if (s < 86400) return Math.floor(s / 3600) + ' 小时前';
    return Math.floor(s / 86400) + ' 天前';
  }
  function ls(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function setLs(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function toast(msg) {
    var t = state.panel && state.panel.querySelector('.ls-toast');
    if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._tm); t._tm = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  function load() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || '{}');
      return o && typeof o === 'object' ? o : {};
    } catch (e) { return {}; }
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ activeId: state.activeId, profiles: state.profiles }));
    } catch (e) { console.warn('[life-schedule] save failed', e); }
  }

  /* ---------- 历史归档（v2.9.49）：每天首次打开，把昨天的日程总结存起来 ----------
   * 结构：{ [YYYY-MM-DD]: [ { id, name, avatar, summary, places, span, count, archivedAt } ] }
   * 只存摘要不存整条时间线，体积极小；同一天同一角色只归档一次，可反复打开不重复。
   * ---------------------------------------------------------------------------- */
  function dayKey(ts) {
    var d = ts ? new Date(ts) : new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function shiftDay(key, delta) {
    var a = String(key || dayKey()).split('-'), d = new Date(Number(a[0]), Number(a[1]) - 1, Number(a[2]));
    d.setDate(d.getDate() + delta);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function loadHistory() {
    try { var h = JSON.parse(localStorage.getItem(HISTORY_KEY) || '{}'); return h && typeof h === 'object' ? h : {}; }
    catch (e) { return {}; }
  }
  function saveHistory(h) { try { localStorage.setItem(HISTORY_KEY, JSON.stringify(h)); } catch (e) {} }
  function summarizeStations(p, day) {
    var st = Array.isArray(p && p.stations) ? p.stations : [];
    var places = [], seen = {};
    st.forEach(function (s) {
      var k = String(s.place || '').split('·')[0].trim() || (s.map || '');
      if (k && !seen[k]) { seen[k] = 1; places.push(k); }
    });
    var times = st.map(function (s) { return String(s.time || ''); }).filter(Boolean).sort();
    var doings = st.map(function (s) { return String(s.doing || ''); }).filter(Boolean);
    var summary;
    if (!st.length) {
      summary = day + ' 没有留下日程记录。';
    } else {
      summary = day + '，' + (p.name || '他') + '共 ' + st.length + ' 站，' +
        (times.length ? times[0] + ' 出门，' + times[times.length - 1] + ' 收尾；' : '') +
        '到过 ' + (places.length ? places.slice(0, 4).join('、') + (places.length > 4 ? ' 等 ' + places.length + ' 处' : '。') : '若干熟悉的地方。') +
        (doings.length ? '这一天主要在：' + doings.slice(0, 2).join('；') + '。' : '');
    }
    return {
      id: p.id, name: p.name || '', avatar: p.avatar || '', day: day,
      summary: summary, places: places.slice(0, 8),
      span: times.length ? times[0] + '—' + times[times.length - 1] : '',
      count: st.length, archivedAt: Date.now()
    };
  }
  function archiveProfilesTo(day) {
    if (!day) return 0;
    var h = loadHistory(), list = h[day] || [], added = 0;
    Object.keys(state.profiles).forEach(function (id) {
      var p = state.profiles[id];
      if (!p || p.source === 'group' || !(Array.isArray(p.stations) && p.stations.length)) return;
      for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === id) return;
      list.push(summarizeStations(p, day)); added++;
    });
    if (added) {
      h[day] = list;
      // 只保留最近 120 天，避免 localStorage 无限增长
      var keys = Object.keys(h).sort().reverse();
      if (keys.length > 120) keys.slice(120).forEach(function (k) { delete h[k]; });
      saveHistory(h);
    }
    return added;
  }
  /* v2.9.66：归档单条角色旧的一天的日程摘要（同一天同角色只归档一次） */
  function archiveOne(p, day) {
    if (!p || !day || p.source === 'group' || !(Array.isArray(p.stations) && p.stations.length)) return 0;
    var h = loadHistory(), list = h[day] || [];
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === p.id) return 0;
    list.push(summarizeStations(p, day));
    h[day] = list;
    var keys = Object.keys(h).sort().reverse();
    if (keys.length > 120) keys.slice(120).forEach(function (k) { delete h[k]; });
    saveHistory(h);
    return 1;
  }
  /* v2.9.66：跨天后把角色日程滚到「今天」——先归档旧的一天，再按今天日期生成新时间线。
     以前只标记 p.day 却沿用旧站点，导致面板里每天看到的是同一张时间表。 */
  function rollToToday(p, today) {
    if (!p || p.source === 'group') return false;
    today = today || dayKey();
    if (!p.day || p.day >= today) return false;
    try { archiveOne(p, p.day); } catch (e) {}
    p.stations = offlineGenerate(p, today);
    p.updatedAt = Date.now(); p.source = 'offline'; p.gen = SCHEMA; p.day = today;
    return true;
  }
  function archiveYesterdayIfNeeded() {
    var today = dayKey(), h = loadHistory(), added = 0, marked = false;
    Object.keys(state.profiles).forEach(function (id) {
      var p = state.profiles[id];
      if (!p || p.source === 'group' || !p.day || p.day >= today) return;
      if (Array.isArray(p.stations) && p.stations.length) archiveOne(p, p.day);
      // 新的一天：按今天日期重排时间线（同一作息主线，具体站点/时间/措辞随日期变化）
      p.stations = offlineGenerate(p, today);
      p.updatedAt = Date.now(); p.source = 'offline'; p.gen = SCHEMA; p.day = today;
      marked = true;
    });
    if (marked) save();
    return added;
  }
  function seedFrom(s) {
    var h = 2166136261; s = String(s || '');
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () { h += 0x6D2B79F5; var t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function pick(rnd, arr) { return arr[Math.floor(rnd() * arr.length) % arr.length]; }

  /* ---------- 区域 / 城市坐标（v2.9.47） ---------------------------------
   * 角色生活地区写在 localStorage['ephone-life-map-v1']：
   *   { [roleId]: { homeCity: '惠城', realCity: '大连', region: '大连', ... } }
   * 这里把「虚构地区 → 现实城市 → 经纬度」解析出来，投影到一张大范围区域地图，
   * 于是甲在惠城(大连)、乙在流城(深圳)会在地图上拉开真实距离，并可标注公里数。
   * 纯本地经纬度表 + Haversine 算距离，不请求境外瓦片、不描绘真实国界。
   * ------------------------------------------------------------------ */
  var LM_KEY = 'ephone-life-map-v1';
  var CITY_GEO = {
    '北京':[39.90,116.41], '上海':[31.23,121.47], '广州':[23.13,113.26], '深圳':[22.54,114.06],
    '杭州':[30.27,120.15], '南京':[32.06,118.80], '成都':[30.57,104.07], '重庆':[29.56,106.55],
    '武汉':[30.59,114.30], '西安':[34.34,108.94], '大连':[38.91,121.61], '青岛':[36.07,120.38],
    '厦门':[24.48,118.09], '天津':[39.08,117.20], '苏州':[31.30,120.58], '长沙':[28.23,112.94],
    '哈尔滨':[45.80,126.53], '沈阳':[41.80,123.43], '长春':[43.82,125.32], '昆明':[25.04,102.71],
    '三亚':[18.25,109.51], '海口':[20.04,110.20], '福州':[26.07,119.30], '济南':[36.65,117.12],
    '郑州':[34.75,113.63], '合肥':[31.82,117.23], '南昌':[28.68,115.86], '太原':[37.87,112.55],
    '石家庄':[38.04,114.51], '兰州':[36.06,103.83], '贵阳':[26.65,106.63], '南宁':[22.82,108.32],
    '珠海':[22.27,113.58], '宁波':[29.87,121.55], '无锡':[31.49,120.31], '东莞':[23.02,113.75],
    '佛山':[23.02,113.12], '香港':[22.32,114.17], '台北':[25.03,121.57], '拉萨':[29.65,91.12],
    '乌鲁木齐':[43.83,87.62], '呼和浩特':[40.84,111.75], '银川':[38.49,106.23], '西宁':[36.62,101.78],
    '温州':[27.99,120.70], '泉州':[24.87,118.68], '烟台':[37.46,121.45], '威海':[37.51,122.12],
    '秦皇岛':[39.94,119.60], '洛阳':[34.62,112.45], '桂林':[25.27,110.29], '丽江':[26.87,100.23]
  };
  // 用户世界观里的虚构地区 → 现实城市参照（life-map 没填 realCity 时兜底）
  var FICTION_GEO = {
    '辉城':'大连', '惠城':'大连', '流城':'深圳', '星城':'长沙', '雾都':'重庆',
    '春城':'昆明', '羊城':'广州', '魔都':'上海', '帝都':'北京', '泉城':'济南'
  };
  function loadLifeMaps() {
    try { return JSON.parse(localStorage.getItem(LM_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  // 经纬度 → 地图百分比坐标（中国经度 73–135 / 纬度 18–54，留出边界内边距）
  function projectGeo(geo) {
    var lon = Number(geo && geo[1]) || 104, lat = Number(geo && geo[0]) || 35;
    var x = Math.max(0, Math.min(1, (lon - 73) / 62));
    var y = Math.max(0, Math.min(1, (54 - lat) / 36));
    return { x: Math.round((7 + x * 86) * 10) / 10, y: Math.round((8 + y * 82) * 10) / 10 };
  }
  // Haversine 球面距离（公里）
  function geoDistKm(a, b) {
    if (!a || !b) return 0;
    var R = 6371, rad = Math.PI / 180;
    var dLat = (b[0] - a[0]) * rad, dLon = (b[1] - a[1]) * rad;
    var la1 = a[0] * rad, la2 = b[0] * rad;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(h))));
  }
  function cityInfo(m, rec) {
    var all = loadLifeMaps(), d = null, ids = [];
    if (rec && rec.id != null) ids.push(rec.id);
    if (m) { ids.push(m.refId, m.id, m.name); }
    for (var i = 0; i < ids.length; i++) {
      if (ids[i] != null && all[ids[i]]) { d = all[ids[i]]; break; }
    }
    var persona = String((rec && recPersona(rec)) || (m && m.persona) || '');
    var home = (d && (d.homeCity || '')) || '';
    var real = (d && (d.realCity || d.region || '')) || '';
    if (!home && !real && persona) {
      var rk = Object.keys(CITY_GEO);
      for (var j = 0; j < rk.length; j++) { if (persona.indexOf(rk[j]) >= 0) { real = rk[j]; break; } }
      if (!real) {
        var fk = Object.keys(FICTION_GEO);
        for (var k = 0; k < fk.length; k++) { if (persona.indexOf(fk[k]) >= 0) { home = fk[k]; break; } }
      }
    }
    var realName = real || FICTION_GEO[home] || '';
    var geo = CITY_GEO[realName], known = !!geo;
    if (!geo) {
      // 未标注地区：按姓名稳定散列落在国土范围内，避免所有图钉挤在一点
      var rnd = seedFrom((m && m.name) || realName || '?');
      geo = [24 + rnd() * 18, 100 + rnd() * 28];
    }
    var pr = projectGeo(geo);
    return {
      home: home || '', real: realName || '', known: known, geo: geo, x: pr.x, y: pr.y,
      label: known ? ((home ? home + ' · ' : '') + realName) : (home || '未标注地区')
    };
  }

  /* ---------- 城市天气（v2.9.51）：Open-Meteo 免密钥 + 30 分钟本地缓存 ----------------
   * 用 cityInfo 解析出来的真实城市经纬度请求当前天气 + 当日预报；只取电流天气与
   * 最高/最低温，映射到 6 类地图特效：clear / cloudy / fog / rain / snow / thunder。
   * 跨域请求由 SW 放行（sw.js 里只拦截同源），失败时安静降级为无特效，不影响日程。
   * ---------------------------------------------------------------------------- */
  var WX_LABEL = {
    0: '晴', 1: '多云', 2: '多云', 3: '阴', 45: '雾', 48: '雾凇',
    51: '毛毛雨', 53: '毛毛雨', 55: '毛毛雨', 56: '冻雨', 57: '冻雨',
    61: '小雨', 63: '中雨', 65: '大雨', 66: '冻雨', 67: '冻雨',
    71: '小雪', 73: '中雪', 75: '大雪', 77: '米雪', 80: '阵雨', 81: '阵雨', 82: '暴雨',
    85: '阵雪', 86: '阵雪', 95: '雷雨', 96: '雷雨伴冰雹', 99: '雷雨伴冰雹'
  };
  function wxKind(code) {
    var c = Number(code);
    if (c === 0 || c === 1) return 'clear';
    if (c === 2 || c === 3) return 'cloudy';
    if (c === 45 || c === 48) return 'fog';
    if ((c >= 51 && c <= 57) || (c >= 80 && c <= 82)) return 'rain';
    if (c >= 61 && c <= 67) return 'rain';
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow';
    if (c >= 95) return 'thunder';
    return 'cloudy';
  }
  function loadWeather() {
    try { var o = JSON.parse(localStorage.getItem(WEATHER_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; }
    catch (e) { return {}; }
  }
  function saveWeather(o) { try { localStorage.setItem(WEATHER_KEY, JSON.stringify(o)); } catch (e) {} }
  function weatherCacheKey(city) { return String(city && (city.real || city.label) || '?'); }
  function cachedWeather(city) {
    var w = loadWeather()[weatherCacheKey(city)];
    if (w && w.ts && Date.now() - w.ts < 30 * 60 * 1000) return w;
    return null;
  }
  async function fetchWeather(city) {
    if (!city || !Array.isArray(city.geo)) return null;
    var lat = city.geo[0], lon = city.geo[1];
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon +
      '&current=weather_code,temperature_2m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min' +
      '&timezone=Asia%2FShanghai&forecast_days=1';
    try {
      var ctl = new AbortController();
      var tm = setTimeout(function () { ctl.abort(); }, 7000);
      var res = await fetch(url, { signal: ctl.signal });
      clearTimeout(tm);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var j = await res.json();
      var cur = j.current || {};
      var dly = j.daily || {};
      var code = cur.weather_code != null ? cur.weather_code : (dly.weather_code && dly.weather_code[0]);
      var w = {
        city: weatherCacheKey(city), code: code, kind: wxKind(code),
        label: WX_LABEL[code] || '天气', temp: Math.round(Number(cur.temperature_2m) || 0),
        isDay: cur.is_day !== 0,
        max: dly.temperature_2m_max ? Math.round(dly.temperature_2m_max[0]) : null,
        min: dly.temperature_2m_min ? Math.round(dly.temperature_2m_min[0]) : null,
        ts: Date.now()
      };
      var all = loadWeather(); all[w.city] = w; saveWeather(all);
      return w;
    } catch (e) { return null; }
  }
  function weatherForCity(city) { return cachedWeather(city) || null; }

  /* ---------- 头像解析（v2.9.46）：优先取角色/NPC 真实头像 ----------
   * 原实现只读 #chat-header-avatar（该节点并不存在），结果头像永远是空的，
   * 只能退化成首字母。这里把 db.chats / db.npcs / 聊天列表 DOM 都作为来源，
   * 并过滤掉 avatar-initial 生成的白底字母占位图与境外默认图床图。
   * ------------------------------------------------------------------ */
  var PLACEHOLDER_AV = /(^|\/)(o-o-1\.jpg|1\.jpg|avatar-[a-d]\.svg|placeholder\.svg)(\?|$)|VkQfgzGJ|PxZrFFFL/i;
  function cleanUrl(v) {
    var s = String(v == null ? '' : v).trim();
    if (!s) return '';
    var m = s.match(/url\(["']?([^"')]+)["']?\)/i);
    if (m) s = m[1].trim();
    if (!/^(data:|blob:|https?:|\/\/|assets\/|\.\/|\/)/i.test(s)) return '';
    if (PLACEHOLDER_AV.test(s)) return '';
    // avatar-initial 的白底字母 SVG 不是角色头像
    if (/^data:image\/svg\+xml/i.test(s) && /%23ffffff|avatar-initial/i.test(s)) return '';
    return s;
  }
  function firstUrl(list) {
    for (var i = 0; i < list.length; i++) {
      var u = cleanUrl(list[i]);
      if (u) return u;
    }
    return '';
  }
  function avatarFromDom(name) {
    var nodes = document.querySelectorAll('#chat-list .chat-list-item, #chat-stories .chat-story-avatar, .chat-story-avatar, .chat-list-item');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (name && String(el.textContent || '').indexOf(name) < 0) continue;
      var im = el.querySelector('img');
      if (im && !(im.classList && im.classList.contains('avatar-initial'))) {
        var u = cleanUrl(im.getAttribute('src') || im.style.backgroundImage);
        if (u) return u;
      }
      var bg = el.querySelector('[style*="background-image"]');
      if (bg) {
        var u2 = cleanUrl(bg.style.backgroundImage);
        if (u2) return u2;
      }
    }
    return '';
  }
  function fallbackAvatar(name) {
    var ch = String(name || '他').trim().charAt(0) || '他';
    ch = ch.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    var h = 0;
    for (var i = 0; i < ch.length; i++) h = (h * 31 + ch.charCodeAt(i)) % 360;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">' +
      '<rect width="96" height="96" rx="48" fill="hsl(' + h + ',34%,70%)"/>' +
      '<text x="48" y="65" text-anchor="middle" font-size="44" font-family="sans-serif" fill="#fff">' + ch + '</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function recById(rows, id) {
    if (id == null) return null;
    var k = String(id);
    for (var i = 0; i < rows.length; i++) if (String(rows[i].id) === k) return rows[i];
    return null;
  }
  function recByName(rows, name) {
    if (!name) return null;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (r.name === name || r.originalName === name || (r.settings && r.settings.name) === name) return r;
    }
    return null;
  }
  function recAvatar(r) {
    if (!r) return '';
    return firstUrl([
      r.settings && r.settings.avatar, r.settings && r.settings.aiAvatar,
      r.avatar, r.avatarUrl, r.avatarImage, r.photo, r.image
    ]);
  }
  function recPersona(r) {
    if (!r) return '';
    var st = r.settings || {};
    return String(st.aiPersona || st.persona || r.persona || r.aiPersona || r.description || r.profile || '');
  }
  /* v2.9.50：群聊成员的资料结构不统一——有的存 m.persona，有的只在 m.settings.aiPersona /
     description 里。之前只认 m.persona，抓不到就退化成「无人设」，多人撞同一条默认时间线。 */
  function memberPersona(m) {
    if (!m) return '';
    var st = m.settings || {};
    return String(m.persona || st.aiPersona || st.persona || m.aiPersona ||
      m.description || m.profile || m.characterCard || m.personaText || '').trim();
  }
  async function peopleIndex() {
    if (state._people) return state._people;
    var chats = [], npcs = [];
    try { if (window.db && window.db.chats) chats = await window.db.chats.toArray(); } catch (e) {}
    try { if (window.db && window.db.npcs) npcs = await window.db.npcs.toArray(); } catch (e) {}
    state._people = { chats: chats, npcs: npcs };
    return state._people;
  }
  async function enrichSource(src) {
    if (!src || src.source === 'group') return src;
    var idx = await peopleIndex();
    var rec = recById(idx.chats, src.refId) || recById(idx.npcs, src.refId) ||
      recByName(idx.chats, src.name) || recByName(idx.npcs, src.name);
    // src.avatar 可能只是同步阶段生成的首字母兜底，真实记录优先
    var av = firstUrl([recAvatar(rec), avatarFromDom(src.name), src.avatar]) || fallbackAvatar(src.name);
    var persona = src.persona || recPersona(rec);
    var out = {};
    for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) out[k] = src[k];
    out.avatar = av; out.persona = persona;
    try { out.city = cityInfo(src, rec); } catch (e) {}
    return out;
  }

  /* ---------- 角色来源：我 + 当前聊天角色 ---------- */
  function meInfo() {
    var name = ls('myNickname') || '我', avatar = ls('myAvatar') || '', persona = ls('myPersona') || '';
    try {
      if (window.qqProfileData) {
        var d = window.qqProfileData();
        var cur = (d.profiles || []).filter(function (p) { return p.id === d.activeId; })[0] ||
          (d.profiles || [])[0];
        if (cur) {
          if (name === '我') name = cur.name || cur.label || name;
          persona = persona || cur.persona || '';
          avatar = avatar || d.avatar || '';
        }
      }
    } catch (e) { /* ignore */ }
    return { id: 'ls_me', name: name || '我', avatar: avatar || fallbackAvatar(name || '我'), persona: persona, source: 'me' };
  }
  function chatInfoSync() {
    var name = ((document.getElementById('chat-header-title') || {}).textContent || '').trim();
    if (!name || name === '聊天对象') name = '聊天角色';
    return {
      id: 'ls_char:' + name, name: name,
      avatar: avatarFromDom(name) || fallbackAvatar(name),
      persona: '', source: 'chat'
    };
  }
  function memberName(m) {
    return String((m && (m.name || m.originalName || m.groupNickname)) || '').trim() || '群成员';
  }
  async function resolveContext() {
    var base = chatInfoSync();
    var chat = null, group = null;
    try {
      if (window.db && window.db.chats) {
        var rows = await window.db.chats.toArray();
        var wantName = String(base.name || '').trim();
        var f = rows.find(function (c) {
          return c && (String(c.name || '').trim() === wantName || String(c.originalName || '').trim() === wantName);
        });
        if (f) {
          if (f.isGroup) {
            var members = (Array.isArray(f.members) ? f.members : []).map(function (m, i) {
              if (!m) return null;
              var refId = m.id != null ? m.id : (m.npcId != null ? m.npcId : i);
              return {
                id: 'ls_gm:' + String(f.id) + ':' + String(refId),
                refId: refId,
                name: memberName(m),
                alias: String(m.originalName || m.name || '').trim(),
                avatar: cleanUrl(m.avatar) || '',
                persona: memberPersona(m),
                source: 'group-member'
              };
            }).filter(Boolean);
            group = {
              id: 'ls_group:' + String(f.id),
              name: f.name || base.name || '群聊',
              avatar: (f.settings && (f.settings.groupAvatar || f.settings.avatar)) || f.avatar || '',
              members: members,
              source: 'group'
            };
          } else {
            chat = {
              id: 'ls_char:' + String(f.id), refId: f.id,
              name: f.name || base.name, avatar: '', persona: '', source: 'chat'
            };
          }
        }
      }
    } catch (e) { /* ignore */ }
    var idx = await peopleIndex();
    if (group) {
      group.avatar = firstUrl([group.avatar, avatarFromDom(group.name)]) || fallbackAvatar(group.name);
      for (var i = 0; i < group.members.length; i++) {
        var m = group.members[i];
        var rec = recById(idx.chats, m.refId) || recById(idx.npcs, m.refId) ||
          recByName(idx.chats, m.name) || recByName(idx.npcs, m.name) ||
          recByName(idx.chats, m.alias) || recByName(idx.npcs, m.alias);
        m.avatar = firstUrl([m.avatar, recAvatar(rec), avatarFromDom(m.name)]) || fallbackAvatar(m.name);
        m.persona = m.persona || recPersona(rec);
        try { m.city = cityInfo(m, rec); } catch (e) {}
      }
    } else if (chat) {
      chat = await enrichSource(chat);
    }
    if (!group && !chat) chat = await enrichSource(base);
    return { chat: chat, group: group, name: base.name };
  }
  function sources() {
    if (state.group) {
      var arr = [{ id: state.group.id, name: state.group.name + ' · 全员', avatar: state.group.avatar, persona: '', source: 'group' }];
      state.group.members.forEach(function (m) { arr.push(m); });
      return arr;
    }
    var a = [];
    if (state.showMe) a.push(meInfo());
    if (state.chat) a.push(state.chat);
    return a.length ? a : [meInfo()];
  }
  function ensureProfiles(srcs) {
    var raw = load();
    state.profiles = raw.profiles && typeof raw.profiles === 'object' ? raw.profiles : {};
    var touched = false;
    srcs.forEach(function (s) {
      var p = state.profiles[s.id], personaChanged = false;
      if (!p) {
        p = { id: s.id, name: s.name, avatar: s.avatar || '', persona: s.persona || '', stations: [], updatedAt: 0, source: s.source, gen: 0 };
        state.profiles[s.id] = p; touched = true;
      } else {
        personaChanged = p.persona !== (s.persona || '');
        if (p.name !== s.name || personaChanged || p.avatar !== (s.avatar || '')) {
          p.name = s.name; p.persona = s.persona || ''; p.avatar = s.avatar || ''; touched = true;
        }
        // 老数据没有 day：按上次推演日期补记，明天打开时才会归档到正确的一天
        if (!p.day) {
          p.day = p.updatedAt ? dayKey(p.updatedAt) : dayKey();
          touched = true;
        }
      }
      // v2.9.66：跨天先归档旧的一天，再按今天日期重新推演（每天的时间线不再一模一样）
      var todayKey = dayKey();
      if (s.source !== 'group' && p.day && p.day < todayKey) {
        rollToToday(p, todayKey);
        touched = true;
      } else if (s.source !== 'group' && (
          // 人设 / 生活习性变了，或旧版统一模板 / 旧版重复日程生成的，都要重推，避免所有人雷同
          !p.stations || !p.stations.length ||
          ((p.gen || 0) < SCHEMA && p.source !== 'ai') ||
          (p.gen || 0) < 4 ||
          (personaChanged && p.source === 'offline')
        )) {
        p.stations = offlineGenerate(p, todayKey); p.updatedAt = Date.now(); p.source = 'offline'; p.gen = SCHEMA; p.day = todayKey; touched = true;
      }
    });
    var ids = srcs.map(function (s) { return s.id; });
    if (!state.activeId || ids.indexOf(state.activeId) < 0) {
      // 群聊默认选中「群·全员」；单聊默认选中当前聊天角色，没有则选我
      state.activeId = state.group ? state.group.id : (state.chat ? state.chat.id : ids[0]);
      touched = true;
    }
    if (touched) save();
  }
  function current() { return state.profiles[state.activeId] || null; }
  function isGroupAll() { return !!(state.group && state.activeId === state.group.id); }
  function isGroupMember() { return !!(state.group && state.activeId !== state.group.id); }
  function viewStations() {
    var p = current(); if (!p) return [];
    var now = nowHM();
    var st = (Array.isArray(p.stations) ? p.stations : []).filter(function (s) {
      return !!s && String(s.time || '') <= now; // v2.9.49：未来站点不显示
    });
    if (!isGroupAll()) st.reverse(); // 群成员 + 私聊（我 / 聊天角色）：统一倒序
    state.viewStations = st;
    return st;
  }
  function nowViewIndex(view, raw) {
    var now = nowHM(), ri = -1;
    (raw || []).forEach(function (s, i) { if (String(s.time) <= now) ri = i; });
    if (ri < 0) ri = 0;
    var target = (raw || [])[ri], vi = target ? view.indexOf(target) : 0;
    return vi < 0 ? 0 : vi;
  }
  function currentStation(p) {
    if (!p) return null;
    var st = Array.isArray(p.stations) ? p.stations : [], now = nowHM(), idx = -1;
    st.forEach(function (s, i) { if (String(s.time) <= now) idx = i; });
    if (idx < 0) return null; // 还没到今天的第一站：不展示未来站点
    return st[idx] || null;
  }

  /* v2.9.51：当前查看对象所在城市（群·全员取选中成员；单聊取当前角色；兜底按姓名散列） */
  function currentCity() {
    if (state.group) {
      var m = state.group.members[state.selected] || state.group.members[0];
      return (m && m.city) || cityInfo(m);
    }
    var srcs = sources();
    var s = srcs.filter(function (x) { return x.id === state.activeId; })[0] || srcs[0];
    if (s && s.city) return s.city;
    var p = current();
    return cityInfo(null, { id: state.activeId, name: p && p.name });
  }
  function wxIcon(kind) {
    return { clear: '☀', cloudy: '☁', fog: '🌫', rain: '🌧', snow: '❄', thunder: '⛈' }[kind] || '☁';
  }
  /* 地图天气特效层：粒子用确定性种子，避免每次 render 抖动位置。
   * rain/snow 用多层 CSS 动画（斜雨 / 飘雪），fog 用渐变雾，thunder 叠加闪电。 */
  function wxFx(wx) {
    if (!wx) return '';
    var kind = wx.kind, inner = '';
    var rnd = seedFrom('wx|' + wx.city + '|' + kind);
    var i, n;
    if (kind === 'rain' || kind === 'thunder') {
      // v2.9.52 性能：粒子数 46→18，配合加粗雨丝保持观感，动画 DOM 减少 60%
      n = 18;
      for (i = 0; i < n; i++) {
        var rx = (rnd() * 110 - 5).toFixed(1), rd = (0.5 + rnd() * 0.7).toFixed(2), rdel = (-rnd() * 1.6).toFixed(2);
        inner += '<i class="ls-rain" style="left:' + rx + '%;animation-duration:' + rd + 's;animation-delay:' + rdel + 's;opacity:' + (0.3 + rnd() * 0.5).toFixed(2) + '"></i>';
      }
    } else if (kind === 'snow') {
      // v2.9.52 性能：粒子数 34→14
      n = 14;
      for (i = 0; i < n; i++) {
        var sx = (rnd() * 104).toFixed(1), sd = (3 + rnd() * 4).toFixed(2), sdel = (-rnd() * 6).toFixed(2), ss = (2 + rnd() * 4).toFixed(0);
        inner += '<i class="ls-snow" style="left:' + sx + '%;animation-duration:' + sd + 's;animation-delay:' + sdel + 's;width:' + ss + 'px;height:' + ss + 'px;opacity:' + (0.5 + rnd() * 0.5).toFixed(2) + '"></i>';
      }
    } else if (kind === 'fog') {
      inner = '<i class="ls-fog a"></i><i class="ls-fog b"></i>';
    } else if (kind === 'clear') {
      inner = '<i class="ls-sun"></i>';
    }
    if (kind === 'thunder') inner += '<i class="ls-lightning"></i>';
    return '<div class="ls-wx-fx wx-' + kind + '" aria-hidden="true">' + inner + '</div>';
  }
  async function refreshWeatherInView() {
    if (!state.panel) return;
    var city = currentCity();
    if (!city || !Array.isArray(city.geo)) return;
    var w = await fetchWeather(city);
    if (w && state.panel) rerenderKeepScroll();
  }

  /* ---------- 离线推演引擎 ---------- */
  var PLACE_SETS = [
    {
      key: 'home', name: '家·卧室床边', map: '家',
      doing: [
        '抖抖长耳朵从被窝钻出来，把胡萝卜抱枕摆整齐',
        '蜷在床角翻了翻昨天的聊天记录，又把小毯子拉到下巴',
        '对着窗外的晨光发了会儿呆，顺手把耳朵捋顺',
        '抱着胡萝卜抱枕坐起来，慢慢回想今天要做的事'
      ],
      thought: [
        '「周四八八的冷空气好讨厌，要是知雀现在能摸摸我耳朵尖就好了。」',
        '「今天也要好好把日子过完，别让耳朵耷拉下来。」',
        '「被窝好暖，可再赖下去真的要迟到了。」',
        '「不知道今天会不会遇到让耳朵竖起来的好事。」'
      ]
    },
    {
      key: 'metro', name: '地铁站·站台', map: '地铁站',
      doing: [
        '攥着系统维护手册挤进早高峰车厢，踮脚看站牌',
        '跟着人流进站，耳朵在拥挤里小心翼翼地贴着头发',
        '在站台边等车，低头核对手机上的时刻表',
        '刷卡进站，找了个角落站稳，避免被挤到'
      ],
      thought: [
        '「人好多，耳朵差点被碰到，要缩紧一点。」',
        '「早高峰的每一分钟都很贵，别发呆。」',
        '「车来了，先上车再想今天的事。」',
        '「有人在看书，我也把手册翻开吧。」'
      ]
    },
    {
      key: 'company', name: '公司·系统后台工位', map: '公司',
      doing: [
        '竖起耳朵核对小手机的 API 接口和世界书缓存日志',
        '坐在工位上整理昨天的需求清单，逐条打勾',
        '打开后台监控，盯着几条缓慢的请求曲线皱眉',
        '把新版本配置重新过了一遍，确认无误才提交'
      ],
      thought: [
        '「这段逻辑再稳一点，晚上就能早点回家。」',
        '「耳朵不能走神，日志里藏着答案。」',
        '「世界书的缓存该清了，别让旧设定串戏。」',
        '「同事都好认真，我也不能落后。」'
      ]
    },
    {
      key: 'tea', name: '公司·茶水间', map: '茶水间',
      doing: [
        '小口啃着温热的甜胡萝卜条，顺便擦拭屏幕灰尘',
        '接了杯温水，站在茶水间窗边放松了一下耳朵',
        '给自己泡了杯热茶，顺手把杯壁的水渍擦掉',
        '和同事点点头，安静地靠在台边歇了几分钟'
      ],
      thought: [
        '「胡萝卜条还是温的，幸福感很具体。」',
        '「休息一下，耳朵才能继续竖着。」',
        '「茶水间的阳光很好，像被轻轻摸了一下。」',
        '「下午还有会，先把水喝完。」'
      ]
    },
    {
      key: 'cafe', name: '街角咖啡店·窗边', map: '街角咖啡店',
      doing: [
        '点了杯热拿铁，把耳朵贴在被阳光晒暖的窗玻璃上',
        '翻开随身小本子，把刚才想到的句子写下来',
        '看着街上来往的人，慢慢把咖啡喝到见底',
        '挑了靠窗的位置，给手机充上电，顺手记了几笔'
      ],
      thought: [
        '「要是知雀在，应该会笑我又发呆。」',
        '「这家的拿铁还是熟悉的味道。」',
        '「窗外的光把影子拉得好长，像另一个自己。」',
        '「把这一刻写进世界书，之后还能想起来。」'
      ]
    },
    {
      key: 'gym', name: '健身房', map: '健身房',
      doing: [
        '换了轻便的衣服，在跑步机上慢慢加快节奏',
        '做了几组拉伸，耳朵随着呼吸一颤一颤',
        '举着小哑铃数到二十，额头沁出薄汗',
        '在瑜伽垫上做平衡动作，努力不让耳朵晃'
      ],
      thought: [
        '「健身举铁·今天也要把身体照顾好。」',
        '「再坚持一组，就能回去洗个热水澡。」',
        '「出汗的感觉，让人确认自己真实地活着。」',
        '「耳朵有点热，应该是运动到了。」'
      ]
    },
    {
      key: 'park', name: '公园', map: '公园',
      doing: [
        '沿着湖边慢慢散步，尾巴随着步伐轻轻摆',
        '坐在长椅上看了一会儿落日和归鸟',
        '蹲在花坛边看了很久一只慢慢爬的蜗牛',
        '绕着公园走了一圈，把今天的事在心里过了一遍'
      ],
      thought: [
        '「公园散步的时间，是世界留给我的暂停键。」',
        '「风把耳朵吹得软软的，有点想被摸摸。」',
        '「今天辛苦了，给自己一点安静。」',
        '「天色晚了，该往回走了。」'
      ]
    },
    {
      key: 'market', name: '超市·生鲜区', map: '超市',
      doing: [
        '推着小购物车，认真比较两盒胡萝卜的新鲜程度',
        '挑了些水果和酸奶，顺便看了眼今天打折的标签',
        '在货架前犹豫了一下，还是拿了两根甜胡萝卜',
        '把东西装进袋子，仔细核对小票才离开'
      ],
      thought: [
        '「胡萝卜要挑最甜的那几根。」',
        '「家里的冰箱该补货了。」',
        '「别买太多，吃不完会坏掉。」',
        '「回家路上要小心别把袋子勒坏。」'
      ]
    },
    {
      key: 'home_eve', name: '家·客厅', map: '家',
      doing: [
        '窝在沙发里翻了几页书，耳朵随着困意慢慢垂下',
        '把今天拍的照片整理进相册，挑了一张设成壁纸',
        '边听轻音乐边收拾桌面，把小物件摆回原位',
        '靠在抱枕上发了会儿呆，给绿植浇了点水'
      ],
      thought: [
        '「一个人待着也没关系，安静很舒服。」',
        '「今天发生的事，慢慢写进日记里吧。」',
        '「有点想找人说说话，算了，先睡吧。」',
        '「世界今天对我挺温柔的。」'
      ]
    },
    {
      key: 'sleep', name: '家·卧室床边', map: '家',
      doing: [
        '钻进被窝，把胡萝卜抱枕抱紧，耳朵慢慢垂下来',
        '关掉床头灯，在黑暗里听了一会儿窗外的风声',
        '把手机调成静音，翻了个身，蜷成一团',
        '闭上眼睛，今天的世界终于在这一刻安静下来'
      ],
      thought: [
        '「今天的世界线就到这里，晚安。」',
        '「要是梦里有胡萝卜田就好了。」',
        '「希望明天，耳朵还能为小事竖起来。」',
        '「知雀，晚安。」'
      ]
    }
  ];
  var TIMES = ['08:00', '08:45', '09:30', '12:15', '14:30', '17:20', '18:30', '19:40', '21:30', '22:40'];
  var MAP_XY = [
    { x: 12, y: 74 }, { x: 30, y: 58 }, { x: 70, y: 30 }, { x: 56, y: 22 },
    { x: 44, y: 66 }, { x: 78, y: 52 }, { x: 26, y: 74 }, { x: 62, y: 70 },
    { x: 16, y: 28 }, { x: 12, y: 74 }
  ];

  /* ---------- v2.9.46：按人设 / 生活习性差异化的日程素材 ----------
   * 旧引擎给所有人排同一串地点，只随机换几句话，群聊里自然「全是同一条时间线」。
   * 现在先由人设关键词判定人设原型（学生/程序员/医生/创作者/健身…），
   * 原型决定地点顺序，爱好关键词再替换对应站点，最后用姓名+人设做种子微调措辞。
   * ------------------------------------------------------------------ */
  var SCENES = {
    home:    { name: '家·卧室床边', map: '家', x: 12, y: 74, doing: ['拉开窗帘让光进来，站在床边发了会儿呆', '把被子叠好，顺手把手机充上电'], thought: ['「今天也要按自己的节奏过。」', '「醒来的这几分钟，是一天里最安静的。」'] },
    home_eve:{ name: '家·客厅灯下', map: '家', x: 22, y: 64, doing: ['靠在抱枕上发了会儿呆，给绿植浇了点水', '把今天拍的照片整理进相册，挑了一张设成壁纸'], thought: ['「一个人待着也没关系，安静很舒服。」', '「世界今天对我挺温柔的。」'] },
    living:  { name: '家·客厅沙发', map: '家', x: 18, y: 68, doing: ['窝在沙发里翻了几页书，把抱枕垫到腰后', '边听轻音乐边收拾桌面，把小物件摆回原位'], thought: ['「热闹过后，还是喜欢这一点安静。」', '「把今天的事慢慢理清楚。」'] },
    desk:    { name: '家·书桌前', map: '家', x: 16, y: 28, doing: ['打开台灯，把想到的事一条条写进本子', '靠着椅背整理笔记，删掉写歪的那几行'], thought: ['「这件事再想两分钟，就先放下。」', '「夜深了，思路反而清楚。」'] },
    kitchen: { name: '家·小厨房', map: '家', x: 26, y: 74, doing: ['洗好米下锅，顺手把灶台擦干净', '切了点配菜，试着复刻昨天吃到的味道'], thought: ['「好好吃饭，是对自己最实在的照顾。」', '「盐好像放多了一点，下次少半勺。」'] },
    rooftop: { name: '家·天台', map: '天台', x: 34, y: 18, doing: ['端着杯子站在天台边，看楼下的车流', '把晾着的衣服收进来，叠得整整齐齐'], thought: ['「风把白天吹散了。」', '「城市这么大，今晚只占一小格。」'] },
    sleep:   { name: '家·卧室床边', map: '家', x: 12, y: 80, doing: ['关掉床头灯，在黑暗里听了一会儿窗外的风', '把手机调成静音，翻了个身蜷进被子里'], thought: ['「今天的世界线就到这里，晚安。」', '「希望明天的自己，还是愿意为小事高兴。」'] },
    metro:   { name: '地铁站·站台', map: '地铁站', x: 30, y: 58, doing: ['刷卡进站，找了个角落站稳避免被挤到', '在站台边等车，低头核对手机上的时刻表'], thought: ['「早高峰的每一分钟都很贵。」', '「人多也别急，车总会来的。」'] },
    bus:     { name: '公交站·站牌下', map: '公交站', x: 36, y: 62, doing: ['在站牌下等车，把耳机音量调小了一点', '上车后挑了靠窗的位置，看着街景发呆'], thought: ['「慢慢来，今天不必赶。」', '「窗外的招牌换了好几块，这条路却没变。」'] },
    office:  { name: '公司·工位', map: '公司', x: 70, y: 30, doing: ['坐在工位上把昨天的待办逐条打勾', '打开后台监控，盯着几条缓慢的曲线皱眉'], thought: ['「这段逻辑再稳一点，晚上就能早些回家。」', '「先把最要紧的那件事做完。」'] },
    campus:  { name: '校园·教学楼', map: '校园', x: 68, y: 26, doing: ['夹着课本进教室，挑了个靠窗的位子坐下', '课间把上一段笔记补完，顺手借同学的板书'], thought: ['「这节课的重点，应该就在这页。」', '「好像又听懂了一点。」'] },
    library: { name: '图书馆·自习区', map: '图书馆', x: 58, y: 20, doing: ['占好位置，把书摊开在台灯下慢慢读', '在书架间找了半天，终于抽到想借的那本'], thought: ['「书页翻过去的声音，让人安心。」', '「再多看二十分钟就回去。」'] },
    canteen: { name: '食堂·靠窗座', map: '食堂', x: 62, y: 44, doing: ['端着餐盘找位子，和熟人点了点头', '慢慢吃完一碗热饭，把餐盘放回原处'], thought: ['「热乎的饭，比什么都顶用。」', '「下午还有事，先别吃太撑。」'] },
    clinic:  { name: '诊所·诊室', map: '诊所', x: 76, y: 42, doing: ['翻着病历本核对上午的预约名单', '给最后一位来访者量完血压，收拾好台面'], thought: ['「慢一点说，对方才听得清。」', '「今天每个人都值得被认真对待。」'] },
    hospital:{ name: '医院·护士站', map: '医院', x: 78, y: 36, doing: ['核对完输液单，在走廊里快步走过', '交接班时把需要注意的几条重复了一遍'], thought: ['「再累也要把数字看准。」', '「下班后什么都不想，先睡一觉。」'] },
    studio:  { name: '工作室·窗边', map: '工作室', x: 84, y: 28, doing: ['把画纸铺开，对着窗外的光调了半天颜色', '反复听同一段旋律，终于把那句哼准了'], thought: ['「差一点，再试一次。」', '「做点什么的时候，时间过得特别快。」'] },
    bookstore:{ name: '独立书店', map: '书店', x: 52, y: 52, doing: ['在新书台前翻了半小时，挑了一本薄一点的', '把看中的书拿到收银台，顺手要了张书签'], thought: ['「这家店的书架，总是摆得很懂人。」', '「买回去不一定马上读，但先留着。」'] },
    cafe:    { name: '街角咖啡店·窗边', map: '咖啡店', x: 44, y: 66, doing: ['点了杯热拿铁，把耳朵贴在被晒暖的窗玻璃上', '翻开随身小本子，把刚才想到的句子写下来'], thought: ['「这家的拿铁还是熟悉的味道。」', '「把这一刻写下来，之后还能想起来。」'] },
    gym:     { name: '健身房', map: '健身房', x: 78, y: 52, doing: ['换了轻便衣服，在跑步机上慢慢加快节奏', '做了几组拉伸，额头沁出一层薄汗'], thought: ['「再坚持一组，就能回去洗个热水澡。」', '「出汗的感觉，让人确认自己真实地活着。」'] },
    park:    { name: '公园·湖边长椅', map: '公园', x: 26, y: 74, doing: ['沿着湖边慢慢散步，看了一会儿落日和归鸟', '坐在长椅上，把今天的事在心里过了一遍'], thought: ['「公园的时间，是世界留给我的暂停键。」', '「今天辛苦了，给自己一点安静。」'] },
    river:   { name: '河边步道', map: '河畔', x: 20, y: 44, doing: ['沿着河边走了两站路，拍了几张照片', '在栏杆边站了一会儿，看水面的光碎成一片'], thought: ['「换条路走，城市也会变个样子。」', '「风很大，但刚才那张照片拍到了。」'] },
    market:  { name: '超市·生鲜区', map: '超市', x: 62, y: 70, doing: ['推着小购物车，认真比较两盒菜的新鲜程度', '挑了水果和酸奶，顺便看了眼打折标签'], thought: ['「冰箱该补货了。」', '「回家路上要小心别把袋子勒坏。」'] },
    restaurant:{ name: '小馆子·角落桌', map: '餐厅', x: 56, y: 58, doing: ['点了常吃的那道菜，等的时候先把水喝了', '和朋友碰了下杯，听对方讲最近的麻烦事'], thought: ['「有人一起吃饭，味道会不一样。」', '「今天这顿，算是对自己的奖励。」'] },
    bar:     { name: '清吧·吧台边', map: '清吧', x: 86, y: 66, doing: ['靠在吧台边，慢慢把杯里的气泡喝完', '和熟人聊到半句，忽然笑出声来'], thought: ['「晚一点回去也没关系。」', '「有些话，只在夜里说得出口。」'] },
    cinema:  { name: '影院·后排', map: '影院', x: 88, y: 44, doing: ['买了靠后的位子，把手机调成静音', '灯暗下来之后，终于把脑子里的杂念放下'], thought: ['「这两个小时，只属于这部电影。」', '「散场以后再想别的。」'] },
    pet:     { name: '宠物店·橱窗前', map: '宠物店', x: 40, y: 76, doing: ['蹲在橱窗前看了半天那只打盹的小猫', '买了袋猫粮，顺手摸了摸店门口的狗'], thought: ['「它今天好像心情不错。」', '「回家该给自家那位加餐了。」'] },
    museum:  { name: '美术馆·展厅', map: '美术馆', x: 74, y: 16, doing: ['在一幅画前站了很久，把说明牌读了两遍', '顺着安静的展厅慢慢走，鞋底踩出轻响'], thought: ['「原来那一刻可以被画下来。」', '「安静看画，比拍照更要紧。」'] }
  };
  var ARCHETYPES = [
    { key: 'rabbit',   match: /兔|耳朵|胡萝卜|毛茸/, order: ['home','metro','company','tea','cafe','gym','park','market','home_eve','sleep'] },
    { key: 'student',  match: /学生|大学|高中|考研|上课|作业|考试|校园|学分/, order: ['home','metro','campus','canteen','library','campus','gym','market','desk','sleep'] },
    { key: 'teacher',  match: /老师|教师|班主任|备课|讲课|教书/, order: ['home','bus','campus','canteen','library','campus','park','market','desk','sleep'] },
    { key: 'coder',    match: /程序|代码|开发|工程师|程序员|运维|技术|产品|设计|API|互联网/, order: ['home','metro','office','cafe','office','gym','market','restaurant','desk','sleep'] },
    { key: 'medic',    match: /医生|护士|医院|诊所|病人|手术|护理|health/, order: ['home','bus','hospital','canteen','hospital','clinic','park','market','living','sleep'] },
    { key: 'creator',  match: /画|摄影|音乐|创作|写作|小说|艺术|歌手|手账|剪辑|博主/, order: ['home','cafe','studio','bookstore','studio','park','cafe','market','desk','sleep'] },
    { key: 'fitness',  match: /健身|运动|跑步|瑜伽|游泳|锻炼|肌肉|球类/, order: ['home','park','gym','canteen','office','gym','river','market','living','sleep'] },
    { key: 'foodie',   match: /美食|做饭|料理|烘焙|甜品|吃货|餐厅|咖啡/, order: ['home','market','kitchen','cafe','office','restaurant','market','kitchen','living','sleep'] },
    { key: 'homebody', match: /宅|游戏|动漫|二次元|追剧|漫画|电竞|独处|内向/, order: ['home','desk','living','cafe','desk','living','market','living','desk','sleep'] },
    { key: 'social',   match: /社交|朋友|聚会|派对|外向|热闹|销售|公关|主持/, order: ['home','cafe','office','restaurant','bar','park','market','restaurant','rooftop','sleep'] },
    { key: 'night',    match: /夜猫|熬夜|晚睡|夜班|凌晨|失眠/, order: ['home','cafe','office','canteen','office','cafe','gym','bar','desk','sleep'] },
    { key: 'office',   match: /上班|办公|公司|白领|文员|经理|财务|公务/, order: ['home','metro','office','cafe','office','office','gym','market','living','sleep'] },
    { key: 'elder',    match: /退休|老人|爷爷|奶奶|养生|遛弯/, order: ['home','park','market','home_eve','park','canteen','river','pet','living','sleep'] },
    { key: 'traveler', match: /旅行|出游|摄影|徒步|骑行|户外/, order: ['home','river','cafe','museum','park','river','restaurant','rooftop','desk','sleep'] },
    { key: 'default',  match: /(?:)/, order: ['home','metro','office','cafe','canteen','gym','market','living','desk','sleep'] }
  ];
  /* v2.9.50：备用日模板从 3 套扩到 8 套，没抓到人设 / 人设无关键词的成员不再几个人挤同一条 */
  var DEFAULT_ALT = [
    ['home','bus','campus','library','canteen','park','market','restaurant','desk','sleep'],
    ['home','metro','studio','cafe','museum','river','market','living','rooftop','sleep'],
    ['home','park','office','cafe','kitchen','gym','market','cinema','desk','sleep'],
    ['home','metro','office','canteen','library','river','restaurant','market','living','sleep'],
    ['home','bus','cafe','bookstore','market','park','kitchen','desk','rooftop','sleep'],
    ['home','metro','campus','canteen','studio','gym','restaurant','market','desk','sleep'],
    ['home','park','market','cafe','office','pet','river','restaurant','living','sleep'],
    ['home','bus','gym','cafe','library','park','kitchen','market','cinema','sleep']
  ];
  /* v2.9.50：弹性站点备选——同一原型（甚至同一套模板）的人，也会在非关键时段
     换成同类去处（咖啡店↔书店、健身房↔公园…），保留职业主线，又不会撞出同一张表。
     办公室 / 校园 / 医院 / 诊所 / 工作室 / 家 / 床 这些定义人设的站点不进备选池。 */
  var SCENE_ALTS = {
    metro: ['bus', 'cafe', 'river'],
    bus: ['metro', 'park', 'cafe'],
    cafe: ['bookstore', 'park', 'library', 'studio'],
    bookstore: ['library', 'cafe', 'museum'],
    library: ['bookstore', 'cafe', 'museum'],
    museum: ['bookstore', 'park', 'library'],
    gym: ['park', 'river'],
    park: ['river', 'rooftop', 'pet'],
    river: ['park', 'rooftop'],
    market: ['restaurant', 'cafe', 'pet'],
    restaurant: ['market', 'cafe', 'bar'],
    living: ['desk', 'rooftop', 'kitchen'],
    desk: ['living', 'rooftop'],
    rooftop: ['living', 'park'],
    cinema: ['living', 'desk'],
    canteen: ['cafe', 'restaurant', 'bookstore'],
    kitchen: ['market', 'restaurant', 'cafe'],
    pet: ['market', 'park'],
    bar: ['restaurant', 'living', 'rooftop']
  };
  var HABITS = [
    { re: /读书|阅读|看书|书/, scene: 'bookstore', thought: '「书翻到哪一页，就把今天停在哪里。」' },
    { re: /咖啡|拿铁|咖啡店/, scene: 'cafe', thought: '「这一杯喝完，就继续正事。」' },
    { re: /猫|狗|宠物|遛狗|铲屎/, scene: 'pet', thought: '「小家伙今天看起来精神不错。」' },
    { re: /跑步|健身|运动|瑜伽/, scene: 'gym', thought: '「再坚持一组，就回去冲澡。」' },
    { re: /做饭|料理|烘焙|下厨/, scene: 'kitchen', thought: '「自己做的，哪怕简单也踏实。」' },
    { re: /音乐|吉他|钢琴|唱歌|乐队/, scene: 'studio', thought: '「这段旋律，终于顺下来了。」' },
    { re: /摄影|拍照|胶片/, scene: 'river', thought: '「刚才那束光，值得多站一会儿。」' },
    { re: /游戏|电竞|打游戏|主机/, scene: 'desk', thought: '「再打一局就睡，真的。」' },
    { re: /电影|追剧|影院/, scene: 'cinema', thought: '「这两个小时先不理别的事。」' }
  ];
  function pickArchetype(persona, rnd) {
    var best = null, bestScore = 0;
    ARCHETYPES.forEach(function (a) {
      if (a.key === 'rabbit' || a.key === 'default') return;
      var m = String(persona).match(a.match);
      if (!m) return;
      var s = Math.min(4, m[0].length) + (a.key === 'office' ? -1 : 0);
      if (s > bestScore) { bestScore = s; best = a; }
    });
    return best || ARCHETYPES[ARCHETYPES.length - 1];
  }
  function shiftTime(t, minutes) {
    var p = t.split(':'), m = Number(p[0]) * 60 + Number(p[1]) + minutes;
    m = Math.max(0, Math.min(1439, m));
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  }
  /* v2.9.50：给每个人一张独立的时间表。
     以前所有人共用同一组 TIMES，群聊里 4 个人即使地点不同，时间也一字不差
     （08:00 / 08:45 / 09:30 …），看起来还是「同一条时间线」。
     现在按「身份」做种子在基准时刻上做 ±20 分钟的 5 分钟粒度浮动（首末站 ±10），
     并保证严格递增、间隔 ≥ 20 分钟、落在 06:00–23:50 之间。 */
  function jitterTimes(times, vary, early, night, weekend) {
    var mins = times.map(function (t, i) {
      var p = String(t).split(':');
      var m = (Number(p[0]) || 0) * 60 + (Number(p[1]) || 0);
      if (early && i < 4) m -= 30;
      if (night && i >= 7) m += 45;
      if (weekend) { if (i === 0) m += 70; else if (i <= 3) m += 40; }
      var span = (i === 0 || i === times.length - 1) ? 10 : 20;
      m += Math.round((vary() * 2 - 1) * span / 5) * 5;
      return Math.max(6 * 60, Math.min(23 * 60 + 50, m));
    });
    for (var i = 1; i < mins.length; i++) if (mins[i] < mins[i - 1] + 20) mins[i] = mins[i - 1] + 20;
    for (var k = mins.length - 1; k >= 0; k--) {
      var cap = k === mins.length - 1 ? 23 * 60 + 50 : mins[k + 1] - 20;
      if (mins[k] > cap) mins[k] = cap;
    }
    return mins.map(function (m) {
      return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    });
  }
  /* v2.9.66：星期与周末判定（让日程有「工作日/周末」的阶段性节奏） */
  function dayDow(dk) {
    var a = String(dk || dayKey()).split('-');
    if (a.length !== 3) return new Date().getDay();
    return new Date(Number(a[0]), Number(a[1]) - 1, Number(a[2])).getDay();
  }
  function isWeekendDay(dk) { var w = dayDow(dk); return w === 0 || w === 6; }

  var JOB_SCENES = { office: 1, company: 1, campus: 1, hospital: 1, clinic: 1, canteen: 1 };
  var WEEKEND_POOL = ['cafe', 'park', 'bookstore', 'museum', 'market', 'cinema', 'restaurant', 'pet', 'rooftop', 'living', 'river', 'gym', 'kitchen', 'studio', 'bookstore', 'cafe'];

  /* v2.9.66：按「日期种子」生成一天的时间线
     · 同一作息主线（家 → 通勤/工作或学习 → 吃饭/休息 → 回家 → 睡）保持不变，允许阶段性两点一线/三点一线；
     · 每天的时间抖动、弹性站点替换、doing/thought 措辞都随日期变化；
     · 周末换成休闲去处、起床更晚；并避免与上一天的时间线完全重复（profile.sig）。 */
  function buildDayStations(profile, daySalt) {
    var rnd = seedFrom((profile.name || '') + '|' + (profile.persona || '') + '|' + daySalt);
    // 独立于措辞的第二颗种子：只由身份 + 日期决定，用来错开时间与替换弹性站点
    var vary = seedFrom(String(profile.id || profile.name || '') + '|' + (profile.name || '') + '|vary|' + daySalt);
    var persona = String(profile.persona || '');
    var isRabbit = /兔|耳朵|胡萝卜|毛茸/.test(persona);
    var arch = isRabbit ? ARCHETYPES[0] : pickArchetype(persona, rnd);
    var order = arch.order.slice();
    if (arch.key === 'default') order = DEFAULT_ALT[Math.floor(vary() * DEFAULT_ALT.length) % DEFAULT_ALT.length].slice();

    var dk = /^\d{4}-\d{2}-\d{2}/.test(String(daySalt || '')) ? String(daySalt).slice(0, 10) : dayKey();
    var weekend = isWeekendDay(dk);

    var habits = HABITS.filter(function (h) { return h.re.test(persona); }).slice(0, 2);
    habits.forEach(function (h, k) {
      var at = k === 0 ? 4 : 7;
      // 当天已经去过这个场景就不再硬塞，避免同一地点在时间线里连着一串
      if (order.indexOf(h.scene) < 0 && order[at] !== h.scene && order[at - 1] !== h.scene && order[at + 1] !== h.scene) {
        order[at] = h.scene;
      }
    });

    if (arch.key !== 'rabbit') {
      if (weekend) {
        // 周末：保留首末站，把上班/上学类站点换成休闲去处；起床时间也整体后移
        var pool = WEEKEND_POOL.slice();
        // 用 vary 做 Fisher-Yates 洗牌（确定性：同一天稳定，不同天不同）
        for (var a = pool.length - 1; a > 0; a--) {
          var j = Math.floor(vary() * (a + 1)) % (a + 1);
          var tmp = pool[a]; pool[a] = pool[j]; pool[j] = tmp;
        }
        var pi = 0;
        for (var wi = 1; wi < order.length - 1; wi++) {
          if (!JOB_SCENES[order[wi]]) continue;
          for (var t = 0; t < pool.length; t++) {
            var cand = pool[(pi + t) % pool.length];
            if (cand && cand !== order[wi - 1] && cand !== order[wi + 1] && order.indexOf(cand) < 0) {
              order[wi] = cand; pi = (pi + t + 1) % pool.length; break;
            }
          }
        }
        // 有些周末干脆宅在附近（家 → 客厅/书桌/厨房…，中途出去一趟咖啡馆/公园/超市再回家）
        if (vary() < 0.32) {
          var outings = ['cafe', 'park', 'market', 'bookstore', 'pet', 'museum'];
          var outing = outings[Math.floor(vary() * outings.length) % outings.length];
          var homePool = ['living', 'desk', 'kitchen', 'home_eve', 'rooftop', 'living', 'desk'];
          var oi = 3 + (Math.floor(vary() * 3) % 3); // 出门点落在第 3~5 站
          for (var wj = 1; wj < order.length - 1; wj++) {
            if (wj === oi) { order[wj] = outing; continue; }
            var hk = homePool[(wj + Math.floor(vary() * 2)) % homePool.length];
            if (wj > 1 && hk === order[wj - 1]) hk = (hk === 'living' ? 'desk' : 'living');
            order[wj] = hk;
          }
          order[0] = 'home';
          order[order.length - 1] = 'sleep';
        }
      } else {
        // 工作日：弹性站点替换（不碰首末站，不碰人设主线场景）
        for (var si = 1; si < order.length - 1; si++) {
          var alts = SCENE_ALTS[order[si]];
          if (!alts || vary() >= 0.55) continue;
          var cur = order[si], prevK = order[si - 1], nextK = order[si + 1];
          var avail = alts.filter(function (x) {
            return x !== cur && x !== prevK && x !== nextK && order.indexOf(x) < 0;
          });
          if (avail.length) order[si] = avail[Math.floor(vary() * avail.length) % avail.length];
        }
        // 约 1/4 的工作日走「两点一线 / 三点一线」：家 → 通勤 → 上班/上学（中间吃顿午饭）→ 回家 → 睡
        if (vary() < 0.28 && order.length >= 8) {
          var jobKey = '';
          for (var q = 1; q < order.length - 1; q++) {
            if (JOB_SCENES[order[q]]) { jobKey = order[q]; break; }
          }
          if (!jobKey) {
            // 非坐班原型（画手/健身/夜猫…）：取当天出现最多的主线去处
            var kc = {}, bestN = 0;
            for (var qi = 1; qi < order.length - 1; qi++) {
              var kk = order[qi];
              if (kk === 'home' || kk === 'sleep') continue;
              kc[kk] = (kc[kk] || 0) + 1;
              if (kc[kk] > bestN) { bestN = kc[kk]; jobKey = kk; }
            }
            if (!jobKey) jobKey = arch.order[2] || 'office';
          }
          var isOfficeLike = /^(office|company|campus|hospital|clinic)$/.test(jobKey);
          // 通勤站：坐班原型保留地铁/公交；其它原型保留原来的第一站
          if (isOfficeLike) order[1] = (order[1] === 'bus' ? 'bus' : 'metro');
          for (var li = 2; li < order.length - 2; li++) order[li] = jobKey;
          // 中间插一顿午饭/咖啡（两点一线里的第三点）
          var lunchKey = isOfficeLike ? 'canteen' : (jobKey === 'studio' ? 'cafe' : 'cafe');
          order[Math.min(4, order.length - 4)] = lunchKey;
          order[order.length - 3] = 'home_eve';
          order[order.length - 2] = 'living';
          order[0] = 'home'; order[order.length - 1] = 'sleep';
        }
      }
    }

    var early = /早起|晨跑|早睡/.test(persona), night = /夜猫|熬夜|晚睡|夜班/.test(persona);
    var times = jitterTimes(TIMES, vary, early, night, weekend);

    return order.map(function (key, i) {
      var time = times[i];
      if (arch.key === 'rabbit') {
        var ps = PLACE_SETS[i] || PLACE_SETS[0];
        var posR = MAP_XY[i] || { x: 50, y: 50 };
        return { id: uid(), time: time, place: ps.name, map: ps.map,
          doing: pick(rnd, ps.doing), thought: pick(rnd, ps.thought), x: posR.x, y: posR.y };
      }
      var sc = SCENES[key] || SCENES.home;
      var doing = pick(rnd, sc.doing), thought = pick(rnd, sc.thought);
      var habit = habits.filter(function (h) { return h.scene === key; })[0];
      if (habit && rnd() > .4) thought = habit.thought;
      // 周末第一个「家」的站点：直接写成赖床/慢起身，贴合晚起的时刻
      if (weekend && i === 0 && key === 'home') {
        doing = (vary() < 0.5 ? '周末不用赶时间，赖了会儿床才慢慢起身拉开窗帘' : '睡到自然醒，靠在床头发了会儿呆才下床');
      }
      return { id: uid(), time: time, place: sc.name, map: sc.map,
        doing: doing, thought: thought, x: sc.x, y: sc.y };
    });
  }
  function stationSig(st) {
    return (st || []).map(function (s) {
      return String(s.time || '').replace(':', '') + '|' + String(s.place || '').split('·')[0] + '|' + String(s.doing || '').slice(0, 10);
    }).join(';');
  }
  function offlineGenerate(profile, salt) {
    var baseSalt = salt || dayKey();
    var prevSig = profile && profile.sig ? String(profile.sig) : '';
    var out = null, sig = '', tries = 0;
    while (tries < 5) {
      var attemptSalt = baseSalt + (tries ? '#' + tries : '');
      out = buildDayStations(profile || {}, attemptSalt);
      sig = stationSig(out);
      if (sig !== prevSig || (salt && tries > 0)) break;
      tries++;
    }
    if (profile && typeof profile === 'object') profile.sig = sig;
    return out;
  }

  /* ---------- AI 推演（可选） ---------- */
  async function readApiConfig() {
    var cfg = { proxyUrl: '', apiKey: '', model: '' };
    try {
      if (window.db && window.db.apiConfig) {
        var rows = await window.db.apiConfig.toArray();
        var r = rows[0];
        if (r) {
          cfg.proxyUrl = r.proxyUrl || r.apiProxyUrl || r.baseUrl || '';
          cfg.apiKey = r.apiKey || '';
          cfg.model = r.model || 'gpt-4o-mini';
        }
      }
    } catch (e) { /* ignore */ }
    if (!cfg.proxyUrl) cfg.proxyUrl = (document.getElementById('proxy-url') || {}).value || '';
    if (!cfg.apiKey) cfg.apiKey = (document.getElementById('api-key') || {}).value || '';
    return cfg;
  }
  function buildPrompt(p) {
    return [
      '依据角色人设与世界观，推演这个角色今天一天的真实生活日程。只输出 JSON，不要解释、不要代码块。',
      '角色：' + (p.name || '某人'),
      '人设：' + (p.persona || '普通现代都市人'),
      '',
      '要求：',
      '1) stations 恰好 10 条，time 从 08:00 到 22:40 递增（参考：08:00/08:45/09:30/12:15/14:30/17:20/18:30/19:40/21:30/22:40）。',
      '2) 每条含 place（地点）、map（地图短标签）、doing（此刻正在做什么，20 字内）、thought（没说出口的心里话，用「」包裹，30 字内）。',
      '2b) 必须结合这个人的职业、爱好与作息习惯来排地点和动作，不要套用统一的通勤/咖啡/健身房模板，要像一个真实的人过的一天。',
      '3) x/y 是地图坐标整数 8-92。',
      '4) JSON 形如：{"stations":[{"time":"08:00","place":"","map":"","doing":"","thought":"","x":12,"y":74}, ...]}'
    ].join('\n');
  }
  async function aiGenerate(p) {
    var cfg = await readApiConfig();
    if (!cfg.proxyUrl || !cfg.apiKey) return null;
    var base = cfg.proxyUrl.replace(/\/+$/, ''); if (!/\/v1$/.test(base)) base += '/v1';
    try {
      var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 60000);
      var res = await fetch(base + '/chat/completions', {
        method: 'POST', signal: ctl.signal,
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.apiKey },
        body: JSON.stringify({
          model: cfg.model || 'gpt-4o-mini', temperature: 0.85,
          messages: [
            { role: 'system', content: '你是严谨的 JSON 生成器，只输出合法 JSON。' },
            { role: 'user', content: buildPrompt(p) }
          ]
        })
      });
      clearTimeout(tm);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var j = await res.json();
      var text = (((j.choices || [])[0] || {}).message || {}).content || '';
      text = text.replace(/```(?:json)?/g, '').replace(/```/g, '').trim();
      var s = text.indexOf('{'), e = text.lastIndexOf('}');
      if (s < 0 || e < 0) throw new Error('AI 未返回 JSON');
      var obj = JSON.parse(text.slice(s, e + 1));
      var st = (obj.stations || []).filter(function (x) { return x && x.time; }).slice(0, 12);
      if (st.length < 5) throw new Error('日程条数不足');
      return st.map(function (x, i) {
        var pos = MAP_XY[i] || { x: 50, y: 50 };
        return {
          id: uid(), time: String(x.time || TIMES[i] || '08:00'), place: String(x.place || ''),
          map: String(x.map || ''), doing: String(x.doing || ''), thought: String(x.thought || ''),
          x: Math.max(6, Math.min(94, Number(x.x) || pos.x)), y: Math.max(6, Math.min(94, Number(x.y) || pos.y))
        };
      });
    } catch (err) {
      console.warn('[life-schedule] AI error', err);
      return null;
    }
  }

  /* ---------- 渲染 ---------- */
  function avatarStyle(avatar, name) {
    if (!avatar) return '';
    // style 属性本身用双引号包裹，url() 里必须改用单引号，否则属性会被提前截断，
    // 头像就变成空白（只剩首字母兜底）。
    var s = String(avatar).replace(/"/g, '%22').replace(/'/g, '%27');
    return "background-image:url('" + s + "')";
  }
  function avatarText(name) { return esc((name || '我').charAt(0)); }
  var EYE_ON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.6"/></svg>';
  var EYE_OFF = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 6.2A10.7 10.7 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.2 3.6M6.2 8.2C3.6 9.9 2 12 2 12s3.6 6 10 6c1.3 0 2.5-.2 3.6-.6"/></svg>';

  /* v2.9.71：大城市底图——密集路网 / 楼群 / 公园水系 / 路标地标
     纯装饰层（pointer-events:none，z-index 低于所有头像与站点图钉），
     不随角色变化，保证日程点位始终清晰可点。 */
  function cityMapInner() {
    var blocks = [
      // 第一排（顶环城路以北）
      [2, 2, 13, 10, 'b1'], [16, 2, 14, 10, 'b2'], [32, 2, 14, 10, 'tower'], [48, 2, 14, 10, 'b3'], [64, 2, 14, 10, 'b1'], [80, 2, 18, 10, 'b2'],
      // 第二排（15% ~ 28%）
      [2, 18, 13, 10, 'b3'], [16, 18, 14, 10, 'b1'], [32, 18, 14, 10, 'b2'], [48, 18, 14, 10, 'tower'], [64, 18, 14, 10, 'b3'], [80, 18, 18, 10, 'b1'],
      // 第三排（31% ~ 44%）
      [2, 34, 13, 10, 'b2'], [16, 34, 14, 10, 'tower'], [32, 34, 14, 10, 'b1'], [48, 34, 14, 10, 'b2'], [64, 34, 14, 10, 'b1'], [80, 34, 18, 10, 'tower'],
      // 第四排（50% ~ 60%）
      [2, 50, 13, 10, 'b1'], [16, 50, 14, 10, 'b3'], [32, 50, 14, 10, 'tower'], [48, 50, 14, 10, 'b1'], [64, 50, 14, 10, 'b2'], [80, 50, 18, 10, 'b3'],
      // 第五排（66% ~ 75%）
      [2, 66, 13, 9, 'b2'], [16, 66, 14, 9, 'b1'], [32, 66, 14, 9, 'b3'], [48, 66, 14, 9, 'b2'], [64, 66, 14, 9, 'tower'], [80, 66, 18, 9, 'b1'],
      // 第六排（82% ~ 89%）
      [2, 82, 13, 7, 'b3'], [16, 82, 14, 7, 'b2'], [32, 82, 14, 7, 'b1'], [48, 82, 14, 7, 'b3'],
      // 第七排（93% ~ 98%）
      [2, 93, 13, 5, 'b1'], [16, 93, 14, 5, 'b3'], [32, 93, 14, 5, 'b2'], [48, 93, 14, 5, 'b1'], [64, 93, 14, 5, 'b2'], [80, 93, 18, 5, 'b3']
    ];
    var blockHtml = blocks.map(function (b) {
      return '<div class="ls-city-b ' + b[4] + '" style="left:' + b[0] + '%;top:' + b[1] + '%;width:' + b[2] + '%;height:' + b[3] + '%"></div>';
    }).join('');
    var roads =
      '<div class="ls-city-rd h sub" style="top:15%"></div>' +
      '<div class="ls-city-rd h dash main" style="top:47%"></div>' +
      '<div class="ls-city-rd h sub" style="top:78%"></div>' +
      '<div class="ls-city-rd h lane" style="top:31%"></div>' +
      '<div class="ls-city-rd h lane" style="top:63%"></div>' +
      '<div class="ls-city-rd h lane" style="top:91%"></div>' +
      '<div class="ls-city-rd v sub" style="left:19%"></div>' +
      '<div class="ls-city-rd v dash main" style="left:50%"></div>' +
      '<div class="ls-city-rd v sub" style="left:81%"></div>' +
      '<div class="ls-city-rd v lane" style="left:35%"></div>' +
      '<div class="ls-city-rd v lane" style="left:65%"></div>' +
      '<div class="ls-city-rd v lane" style="left:94%"></div>' +
      '<div class="ls-city-rd v ring" style="left:3%"></div>';
    var parks =
      '<div class="ls-city-park" style="left:64%;top:18%;width:14%;height:10%"></div>' +
      '<div class="ls-city-park" style="left:2%;top:66%;width:13%;height:9%"></div>' +
      '<div class="ls-city-water" style="left:64%;top:82%;width:34%;height:14%"></div>' +
      '<div class="ls-city-plaza" style="left:32%;top:50%;width:14%;height:10%"></div>';
    var metro =
      '<div class="ls-city-metro" style="left:6%;top:57%;width:86%;"><i style="left:9%"></i><i style="left:33%"></i><i style="left:56%"></i><i style="left:79%"></i></div>';
    var signs =
      '<span class="ls-city-sign" style="left:4%;top:42%">中山大道</span>' +
      '<span class="ls-city-sign" style="left:51%;top:3%">建国路</span>' +
      '<span class="ls-city-sign" style="left:66%;top:73%">滨江路</span>' +
      '<span class="ls-city-sign" style="left:3%;top:20%">解放街</span>' +
      '<span class="ls-city-sign" style="left:70%;top:10%">人民路</span>' +
      '<span class="ls-city-sign" style="left:82%;top:55%">环城高架</span>';
    var landmarks =
      '<span class="ls-city-land" style="left:65%;top:21%">中央公园</span>' +
      '<span class="ls-city-land" style="left:33%;top:53%">市民广场</span>' +
      '<span class="ls-city-land" style="left:49%;top:21%">CBD金融区</span>' +
      '<span class="ls-city-land" style="left:3%;top:69%">滨河公园</span>' +
      '<span class="ls-city-land" style="left:81%;top:37%">大学城</span>' +
      '<span class="ls-city-land" style="left:17%;top:37%">中心医院</span>' +
      '<span class="ls-city-land" style="left:65%;top:69%">体育馆</span>' +
      '<span class="ls-city-land" style="left:17%;top:85%">老城区</span>' +
      '<span class="ls-city-land" style="left:81%;top:85%">科技园</span>' +
      '<span class="ls-city-land" style="left:49%;top:85%">火车站</span>';
    return '<div class="ls-city-layer">' + parks + blockHtml + roads + metro + landmarks + signs + '</div>';
  }

  function render() {
    if (!state.panel) return;
    var shell = state.panel.querySelector('.ls-shell');
    if (!shell) return;
    var srcs = sources();
    var p = current();
    if (!p) return;

    /* 头像行：群聊=「群·全员」+ 每位成员；单聊=我（可隐藏）+ 当前聊天角色 */
    var charsHtml = srcs.map(function (s) {
      var q = state.profiles[s.id] || s;
      var isMe = s.id === 'ls_me';
      var isAll = s.source === 'group';
      return '<button type="button" class="ls-char' + (s.id === state.activeId ? ' on' : '') + (isMe ? ' is-me' : '') + (isAll ? ' is-all' : '') + '" data-id="' + esc(s.id) + '" title="' + esc(q.name) + '">' +
        '<span class="ls-char-av' + (q.avatar ? '' : ' noimg') + '" style="' + avatarStyle(q.avatar, q.name) + '">' + (q.avatar ? '' : avatarText(q.name)) + '</span>' +
        '<span class="ls-char-name">' + (isAll ? '全员 · ' : (isMe ? '我 · ' : '')) + esc(isAll ? (state.group ? state.group.name : q.name) : q.name) + '</span></button>';
    }).join('');
    if (!state.group) {
      charsHtml += '<button type="button" class="ls-me-toggle" id="lsMeToggle" title="' + (state.showMe ? '隐藏我的头像' : '显示我的头像') + '">' +
        (state.showMe ? EYE_ON : EYE_OFF) + '<span>' + (state.showMe ? '隐藏我' : '显示我') + '</span></button>';
    }

    var headTitle = state.group
      ? (isGroupAll() ? '群·生活地图' : '群·' + (current() ? current().name : '成员'))
      : '日程';
    // 状态栏跟随全局设置：真实 #status-bar 被用户关闭时为 display:none，
    // 日程面板的模拟状态栏也必须隐藏（v2.9.48），不再无视「顶部状态栏」开关。
    var showStatusBar = true;
    try {
      var realSb = document.getElementById('status-bar');
      if (realSb) showStatusBar = window.getComputedStyle(realSb).display !== 'none';
    } catch (e) {}
    var statusTime = '';
    try { statusTime = (document.getElementById('status-bar-time') || {}).textContent || ''; } catch (e) {}
    if (!statusTime) statusTime = nowHM();
    var statusIcons =
      '<svg viewBox="0 0 24 14" width="17" height="11" fill="currentColor"><rect x="0" y="9" width="3" height="5" rx="1"/><rect x="5" y="6" width="3" height="8" rx="1"/><rect x="10" y="3" width="3" height="11" rx="1"/><rect x="15" y="0" width="3" height="14" rx="1"/></svg>' +
      '<svg viewBox="0 0 20 14" width="16" height="11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M1 4.5C5 1 15 1 19 4.5"/><path d="M4 7.5C7 5 13 5 16 7.5"/><path d="M7 10.5C9 9 11 9 13 10.5"/><circle cx="10" cy="13" r="0.7" fill="currentColor"/></svg>' +
      '<span class="ls-battery"><i></i></span>';
    var headHtml =
      '<div class="ls-topbar' + (showStatusBar ? '' : ' no-status') + '">' +
      (showStatusBar ? '  <div class="ls-statusbar"><span class="ls-status-time">' + esc(statusTime) + '</span><span class="ls-status-icons">' + statusIcons + '</span></div>' : '') +
      '  <div class="ls-navrow">' +
      '    <button type="button" class="ls-back" id="lsHome" title="返回">‹</button>' +
      '    <span class="ls-top-title">' + esc(headTitle) + '</span>' +
      '    <button type="button" class="ls-more" id="lsMore" title="更多"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button>' +
      '  </div>' +
      '  <div class="ls-menu" id="lsMenu">' +
      (state.group ? '' : '    <button type="button" data-act="toggle-me">' + EYE_ON + '<span>' + (state.showMe ? '隐藏「我」的头像' : '显示「我」的头像') + '</span></button>') +
      '    <button type="button" data-act="history">▤ 历史日程</button>' +
      '    <button type="button" data-act="rededuce">↻ ' + (isGroupAll() ? '重新推演全员' : '重新推演') + '</button>' +
      '    <button type="button" data-act="close">✕ 关闭日程</button>' +
      '  </div>' +
      '</div>';

    var wx = weatherForCity(currentCity());
    var wxChip = wx
      ? '<div class="ls-wx-chip wx-' + wx.kind + '" title="' + esc(wx.city + ' · 今日 ' + wx.label) + '">' +
        '<span class="ls-wx-ico">' + wxIcon(wx.kind) + '</span>' +
        '<span class="ls-wx-txt">' + esc(wx.city) + ' ' + esc(wx.temp) + '°' + (wx.max != null ? ' · ' + esc(wx.min) + '~' + esc(wx.max) + '°' : '') + '</span></div>'
      : '';
    var zoomHtml =
      '    <div class="ls-map-chip">CITY · ' + (isGroupAll() ? '全员此刻' : '全天') + '</div>' +
      wxChip +
      '    <div class="ls-compass"><b>N</b><span>↑</span></div>' +
      '    <div class="ls-zoom">' +
      '      <button type="button" id="lsZoomIn" title="放大">＋</button>' +
      '      <span id="lsZoomVal">' + Math.round(state.zoom * 100) + '%</span>' +
      '      <button type="button" id="lsZoomOut" title="缩小">－</button>' +
      '      <button type="button" id="lsZoomReset" title="重置">⟲</button>' +
      '    </div>' +
      '    <div class="ls-map-hint">点节点看详情 · 双指缩放</div>';

    var mapOpen = '<div class="ls-map" id="lsMap"><div class="ls-map-stage" id="lsMapStage" style="transform:translate(' + state.panX + 'px,' + state.panY + 'px) scale(' + state.zoom + ')">' +
      '<div class="ls-map-grid"></div>' + cityMapInner();
    var mapClose = '</div>' + wxFx(wx) + zoomHtml + '</div>';

    if (isGroupAll()) {
      /* ===== 群·全员视图：大范围区域地图，成员按 life-map 所在城市分布，标注彼此距离 ===== */
      var members = state.group.members;
      var spots = members.map(function (m, i) {
        var mp = state.profiles[m.id], st = currentStation(mp);
        var city = m.city || cityInfo(m);
        return { m: m, mp: mp, st: st, city: city, x: city.x, y: city.y, i: i };
      });
      state._spots = spots;
      // 同城成员聚在同一个城市锚点，围绕锚点做小范围偏移，避免图钉叠在一起
      var cityCount = {};
      spots.forEach(function (sp) {
        var key = sp.city.label || '?';
        var n = cityCount[key] || 0; cityCount[key] = n + 1;
        if (n > 0) {
          var ang = n * 2.4, r = 2.4 + Math.floor(n / 5) * 1.8;
          sp.x = Math.max(6, Math.min(94, sp.city.x + Math.cos(ang) * r));
          sp.y = Math.max(8, Math.min(92, sp.city.y + Math.sin(ang) * r));
        }
      });

      // 大范围区域底图：更宽更高的画布，示意性国土轮廓 + 水系 + 网格（不描绘真实国界）
      var regionInner =
        '<div class="ls-region-land"></div>' +
        '<div class="ls-region-river"></div>' +
        '<div class="ls-region-river b"></div>' +
        '<div class="ls-map-grid"></div>';

      // 城市锚点：一座城市一个标签（去重）
      var citySeen = {}, cityAnchors = '';
      spots.forEach(function (sp) {
        var key = sp.city.label || '?';
        if (citySeen[key]) return; citySeen[key] = 1;
        cityAnchors += '<div class="ls-city-anchor' + (sp.city.known ? '' : ' unknown') + '" style="left:' + sp.city.x + '%;top:' + sp.city.y + '%;">' +
          '<i></i><span>' + esc(sp.city.label) + '</span></div>';
      });

      // 成员之间的连线 + 距离标注：两两相连（人数多时只连所选成员，避免杂乱）
      var linkPairs = [];
      if (spots.length <= 6) {
        for (var a = 0; a < spots.length; a++) {
          for (var b = a + 1; b < spots.length; b++) linkPairs.push([a, b]);
        }
      } else {
        for (var c = 0; c < spots.length; c++) {
          if (c !== state.selected) linkPairs.push([state.selected, c]);
        }
      }
      var lines = '', lineLabels = '';
      linkPairs.forEach(function (pr) {
        var s1 = spots[pr[0]], s2 = spots[pr[1]];
        if (!s1 || !s2 || !s1.city.geo || !s2.city.geo) return;
        var km = geoDistKm(s1.city.geo, s2.city.geo);
        if (km <= 0) return;
        var mx = (s1.x + s2.x) / 2, my = (s1.y + s2.y) / 2;
        lines += '<line x1="' + s1.x + '%" y1="' + s1.y + '%" x2="' + s2.x + '%" y2="' + s2.y + '%" />';
        lineLabels += '<div class="ls-dist-label" style="left:' + mx + '%;top:' + my + '%;">' + km + ' km</div>';
      });

      var regionMap =
        '<div class="ls-map ls-region-map" id="lsMap"><div class="ls-map-stage" id="lsMapStage" style="transform:translate(' + state.panX + 'px,' + state.panY + 'px) scale(' + state.zoom + ')">' +
        regionInner +
        '<div class="ls-dist-lines">' + lines + '</div>' +
        cityAnchors +
        lineLabels +
        '<div class="ls-region-pins">' + spots.map(function (sp) {
          var av = sp.mp && sp.mp.avatar ? sp.mp.avatar : sp.m.avatar;
          return '<div class="ls-group-pin' + (sp.i === state.selected ? ' on' : '') + '" data-i="' + sp.i + '" style="left:' + sp.x + '%;top:' + sp.y + '%;">' +
            '<div class="ls-group-pin-av' + (av ? '' : ' noimg') + '" style="' + avatarStyle(av, sp.m.name) + '">' + (av ? '' : avatarText(sp.m.name)) + '</div>' +
            '<div class="ls-group-pin-name">' + esc(sp.m.name) + '</div></div>';
        }).join('') + '</div>' +
        '</div>' +
        wxFx(wx) +
        '<div class="ls-map-chip">区域图 · ' + Object.keys(cityCount).length + ' 座城市</div>' +
        '<div class="ls-compass"><b>N</b><span>↑</span></div>' +
        '<div class="ls-zoom">' +
        '  <button type="button" id="lsZoomIn" title="放大">＋</button>' +
        '  <span id="lsZoomVal">' + Math.round(state.zoom * 100) + '%</span>' +
        '  <button type="button" id="lsZoomOut" title="缩小">－</button>' +
        '  <button type="button" id="lsZoomReset" title="重置">⟲</button>' +
        '</div>' +
        '<div class="ls-map-hint">头像按所在城市分布 · 连线为直线距离</div>' +
        '</div>';

      /* v2.9.49：全员同地区时改回小城区图，头像按黄金角分散排布，不再堆在一点 */
      var cityKeys = {};
      spots.forEach(function (sp) { cityKeys[sp.city.real || sp.city.label || '未标注'] = 1; });
      var sameCity = Object.keys(cityKeys).length <= 1;
      state._sameCity = sameCity;
      if (sameCity && spots.length) {
        regionMap = mapOpen + spots.map(function (sp, si) {
          var ang = si * 2.39996, rad = 22 + (si % 3) * 12;
          var px = Math.max(12, Math.min(88, 50 + Math.cos(ang) * rad * 1.35));
          var py = Math.max(14, Math.min(86, 50 + Math.sin(ang) * rad));
          sp.x = px; sp.y = py; // 详情距离计算用得到
          var av = sp.mp && sp.mp.avatar ? sp.mp.avatar : sp.m.avatar;
          return '<div class="ls-group-pin' + (si === state.selected ? ' on' : '') + '" data-i="' + sp.i + '" style="left:' + px + '%;top:' + py + '%;">' +
            '<div class="ls-group-pin-av' + (av ? '' : ' noimg') + '" style="' + avatarStyle(av, sp.m.name) + '">' + (av ? '' : avatarText(sp.m.name)) + '</div>' +
            '<div class="ls-group-pin-name">' + esc(sp.m.name) + '</div></div>';
        }).join('') + mapClose;
      }

      var rows = spots.map(function (sp) {
        var st = sp.st || {};
        return '<div class="ls-group-row' + (sp.i === state.selected ? ' on' : '') + '" data-i="' + sp.i + '">' +
          '<span class="ls-group-row-av' + ((sp.mp && sp.mp.avatar) || sp.m.avatar ? '' : ' noimg') + '" style="' + avatarStyle((sp.mp && sp.mp.avatar) || sp.m.avatar, sp.m.name) + '">' + (((sp.mp && sp.mp.avatar) || sp.m.avatar) ? '' : avatarText(sp.m.name)) + '</span>' +
          '<span class="ls-group-row-body"><span class="ls-group-row-head"><b>' + esc(sp.m.name) + '</b>' +
          '<em class="ls-city-tag">' + esc(sp.city.label) + '</em>' +
          '<em>' + esc(st.time || '') + ' · ' + esc(st.place || '') + '</em></span>' +
          '<span class="ls-group-row-doing">' + esc(st.doing || '暂无推演') + '</span>' +
          '<span class="ls-group-row-thought">' + esc(st.thought || '') + '</span></span></div>';
      }).join('');

      shell.innerHTML = headHtml +
        '<div class="ls-fixed-top">' +
        '  <div class="ls-chars">' + charsHtml + '</div>' +
        regionMap +
        '</div>' +
        '<div class="ls-scroll" id="lsScroll">' +
        '  <div class="ls-section-head"><h2>群成员此刻</h2><span>' + members.length + ' 人 · ' + (sameCity ? '同在' + esc(spots[0] && spots[0].city.label || '同一地区') : '跨 ' + Object.keys(cityCount).length + ' 座城市') + '</span></div>' +
        '  <div class="ls-timeline ls-group-timeline">' + rows + '</div>' +
        '</div>' +
        '<div class="ls-footer"><span class="ls-footer-note">上次推演 ' + esc(ago(state.profiles[members[0] && members[0].id] ? state.profiles[members[0].id].updatedAt : 0)) + ' · 共 ' + members.length + ' 人</span>' +
        '  <button type="button" class="ls-rededuce" id="lsRededuce">' + (state.busy ? '推演中…' : '↻ 重新推演全员') + '</button></div>' +
        '<div class="ls-dim" id="lsDim"><div class="ls-dialog" id="lsDialog"></div></div>' +
        '<div class="ls-toast"></div>';
      bindUi();
      return;
    }

    /* ===== 单人视图（单聊角色 / 群内某个 char，群内时间线倒序） ===== */
    var stations = viewStations();
    var rawStations = Array.isArray(p.stations) ? p.stations : [];
    var updated = ago(p.updatedAt);
    var currentIdx = nowViewIndex(stations, rawStations);
    if (currentIdx < 0 && stations.length) currentIdx = 0;

    var seen = {}, pins = [];
    stations.forEach(function (s, i) {
      var label = s.map || (s.place || '').split('·')[0] || '地点';
      if (seen[label]) return;
      seen[label] = 1;
      pins.push({ label: label, sub: s.time + ' · ' + (s.doing || '').slice(0, 7), i: i, x: s.x, y: s.y });
    });
    pins = pins.slice(0, 6);
    var pinsHtml = pins.map(function (pin) {
      return '<div class="ls-pin' + (pin.i === state.selected ? ' on' : '') + '" data-i="' + pin.i + '" style="left:' + pin.x + '%;top:' + pin.y + '%;">' +
        '<div class="ls-pin-box"><div class="ls-pin-name">' + esc(pin.label) + '</div><div class="ls-pin-sub">' + esc(pin.sub) + '</div></div>' +
        '<div class="ls-pin-dot"></div></div>';
    }).join('');
    var cur = stations[state.selected] || stations[0] || { x: 12, y: 74 };

    shell.innerHTML = headHtml +
      '<div class="ls-fixed-top">' +
      '  <div class="ls-chars">' + charsHtml + '</div>' +
      mapOpen + pinsHtml +
      '      <div class="ls-me-pin' + (p.avatar ? '' : ' noimg') + '" id="lsMePin" style="left:' + cur.x + '%;top:' + cur.y + '%;' + avatarStyle(p.avatar, p.name) + '" title="' + esc(p.name) + '">' + (p.avatar ? '' : avatarText(p.name)) + '</div>' +
      mapClose +
      '</div>' +
      '<div class="ls-scroll" id="lsScroll">' +
      '  <div class="ls-section-head"><h2>' + (isGroupMember() ? '已过日程 · 倒序' : '已过日程') + '</h2><span>' + stations.length + ' 站' + (rawStations.length > stations.length ? ' · ' + (rawStations.length - stations.length) + ' 站未到时间' : '') + '</span></div>' +
      '  <div class="ls-timeline">' +
      (stations.length ? '' : '<div class="ls-empty-time">现在 ' + esc(nowHM()) + '，今天还没有到时间的日程。<br>已生成的站点会在到点后自动出现在这里。</div>') +
      stations.map(function (s, i) {
        var isNow = i === currentIdx;
        return '<div class="ls-row' + (i === state.selected ? ' on' : '') + '" data-i="' + i + '">' +
          '<div class="ls-row-time">' + esc(s.time) + '</div>' +
          '<div class="ls-row-dot"></div>' +
          '<div class="ls-row-body"><div class="ls-row-place">' + esc(s.place) + (isNow ? '<span class="ls-now-tag">此刻</span>' : '') + '</div>' +
          '<div class="ls-row-doing">' + esc(s.doing) + '</div></div></div>';
      }).join('') +
      '  </div>' +
      '</div>' +
      '<div class="ls-footer"><span class="ls-footer-note">上次推演 ' + esc(updated) + ' · 共 ' + stations.length + ' 站</span>' +
      '  <button type="button" class="ls-rededuce" id="lsRededuce">' + (state.busy ? '推演中…' : '↻ 重新推演') + '</button></div>' +
      '<div class="ls-dim" id="lsDim"><div class="ls-dialog" id="lsDialog"></div></div>' +
      '<div class="ls-toast"></div>';

    bindUi();
  }
  function rerenderKeepScroll() {
    var panel = state.panel; if (!panel) return;
    var sc = panel.querySelector('#lsScroll');
    var top = sc ? sc.scrollTop : 0;
    render();
    var sc2 = panel.querySelector('#lsScroll');
    if (sc2) sc2.scrollTop = top;
  }

  function bindUi() {
    var panel = state.panel;
    var home = panel.querySelector('#lsHome');
    if (home) home.onclick = close;
    var more = panel.querySelector('#lsMore');
    if (more) more.onclick = function (e) {
      e.stopPropagation();
      var m = panel.querySelector('#lsMenu');
      if (m) m.classList.toggle('show');
    };
    var menu = panel.querySelector('#lsMenu');
    if (menu) {
      menu.querySelectorAll('button').forEach(function (b) {
        b.onclick = function (e) {
          e.stopPropagation();
          menu.classList.remove('show');
          var act = b.getAttribute('data-act');
          if (act === 'toggle-me') toggleMe();
          else if (act === 'history') openHistory();
          else if (act === 'rededuce') rededuce();
          else if (act === 'close') close();
        };
      });
    }
    panel.querySelectorAll('.ls-char').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-id');
        if (!id || id === state.activeId) return;
        state.activeId = id; state.selected = 0; save(); rerenderKeepScroll();
      };
    });
    var mt = panel.querySelector('#lsMeToggle');
    if (mt) mt.onclick = toggleMe;
    panel.querySelectorAll('.ls-pin, .ls-row, #lsMePin').forEach(function (el) {
      el.onclick = function () {
        var i = Number(el.getAttribute('data-i'));
        if (!isNaN(i)) { state.selected = i; openDetail(i); renderSelectionOnly(); }
        else openDetail(state.selected);
      };
    });
    /* 群·全员：点头像图钉/成员行 → 详情弹窗展示该成员此刻在做什么/想什么 */
    panel.querySelectorAll('.ls-group-pin, .ls-group-row').forEach(function (el) {
      el.onclick = function () {
        var i = Number(el.getAttribute('data-i'));
        if (!isNaN(i)) { state.selected = i; openGroupMemberDetail(i); renderSelectionOnly(); }
      };
    });
    var rd = panel.querySelector('#lsRededuce');
    if (rd) rd.onclick = rededuce;

    /* 缩放控件 + 滚轮 + 双指 + 拖动平移 */
    var zi = panel.querySelector('#lsZoomIn'), zo = panel.querySelector('#lsZoomOut'), zr = panel.querySelector('#lsZoomReset');
    if (zi) zi.onclick = function (e) { e.stopPropagation(); state._setZoom && state._setZoom(state.zoom + 0.2); };
    if (zo) zo.onclick = function (e) { e.stopPropagation(); state._setZoom && state._setZoom(state.zoom - 0.2); };
    if (zr) zr.onclick = function (e) {
      e.stopPropagation(); state.zoom = 1; state.panX = 0; state.panY = 0; state._applyZoom && state._applyZoom();
    };
    bindMapGestures();

    var dim = panel.querySelector('#lsDim');
    if (dim) dim.onclick = function (e) { if (e.target === dim) closeDetail(); };
  }

  function bindMapGestures() {
    var panel = state.panel; if (!panel) return;
    var map = panel.querySelector('#lsMap'), stage = panel.querySelector('#lsMapStage');
    if (!map || !stage) return;
    function apply() {
      stage.style.transform = 'translate(' + state.panX + 'px,' + state.panY + 'px) scale(' + state.zoom + ')';
      var v = panel.querySelector('#lsZoomVal');
      if (v) v.textContent = Math.round(state.zoom * 100) + '%';
    }
    function panLimit() {
      return Math.round(Math.max(0, state.zoom - 1) * 220) + (state.zoom <= 1.001 ? 48 : 0);
    }
    function panTo(px, py) {
      var lim = panLimit();
      state.panX = Math.max(-lim, Math.min(lim, Math.round(px || 0)));
      state.panY = Math.max(-lim, Math.min(lim, Math.round(py || 0)));
      apply();
    }
    function setZoom(z) {
      var prev = state.zoom;
      state.zoom = Math.max(0.6, Math.min(2.6, Math.round(z * 100) / 100));
      if (prev > 1.001 && state.zoom <= 1.001) { state.panX = 0; state.panY = 0; }
      else panTo(state.panX, state.panY);
      apply();
    }
    state._applyZoom = apply; state._setZoom = setZoom; state._panTo = panTo; apply();

    function isControl(el) {
      return !!(el && el.closest && el.closest('.ls-zoom, .ls-compass, button'));
    }
    function dist(ts) {
      var dx = ts[0].clientX - ts[1].clientX, dy = ts[0].clientY - ts[1].clientY;
      return Math.sqrt(dx * dx + dy * dy) || 1;
    }
    var pinch = null, touchPan = null, mouseDrag = null, didDrag = false;
    // 拖动结束后紧随其来的 click 不应误打开站点详情
    map.addEventListener('click', function (e) {
      if (didDrag) { e.stopPropagation(); e.preventDefault(); didDrag = false; }
    }, true);

    // 滚轮缩放（桌面）
    map.addEventListener('wheel', function (e) {
      e.preventDefault();
      setZoom(state.zoom + (e.deltaY < 0 ? 0.14 : -0.14));
    }, { passive: false });

    // 触摸：双指缩放 + 单指拖动（touch-action:none 保证浏览器不抢走竖向手势）
    map.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2) {
        touchPan = null;
        pinch = { d: dist(e.touches), z: state.zoom };
      } else if (e.touches.length === 1) {
        pinch = null;
        if (isControl(e.target)) return;
        var t = e.touches[0];
        touchPan = { x: t.clientX, y: t.clientY, px: state.panX, py: state.panY };
      }
    }, { passive: true });
    map.addEventListener('touchmove', function (e) {
      if (e.touches.length === 2 && pinch) {
        e.preventDefault();
        setZoom(pinch.z * dist(e.touches) / pinch.d);
      } else if (e.touches.length === 1 && touchPan) {
        e.preventDefault();
        var t = e.touches[0];
        if (Math.abs(t.clientX - touchPan.x) + Math.abs(t.clientY - touchPan.y) > 5) didDrag = true;
        panTo(touchPan.px + (t.clientX - touchPan.x), touchPan.py + (t.clientY - touchPan.y));
      }
    }, { passive: false });
    function endTouch(e) {
      if (e.touches.length < 2) pinch = null;
      if (e.touches.length === 0) { touchPan = null; setTimeout(function () { didDrag = false; }, 120); }
    }
    map.addEventListener('touchend', endTouch, { passive: true });
    map.addEventListener('touchcancel', endTouch, { passive: true });

    // 鼠标拖拽（触摸由上面的 touch 事件处理，避免双份位移）
    map.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch' || isControl(e.target)) return;
      mouseDrag = { x: e.clientX, y: e.clientY, px: state.panX, py: state.panY, id: e.pointerId };
      stage.classList.add('ls-dragging');
      try { map.setPointerCapture(e.pointerId); } catch (err) {}
    });
    map.addEventListener('pointermove', function (e) {
      if (!mouseDrag || e.pointerId !== mouseDrag.id) return;
      if (Math.abs(e.clientX - mouseDrag.x) + Math.abs(e.clientY - mouseDrag.y) > 5) didDrag = true;
      panTo(mouseDrag.px + (e.clientX - mouseDrag.x), mouseDrag.py + (e.clientY - mouseDrag.y));
    });
    function endMouse(e) {
      if (mouseDrag && e.pointerId !== mouseDrag.id) return;
      mouseDrag = null;
      stage.classList.remove('ls-dragging');
      setTimeout(function () { didDrag = false; }, 120);
    }
    map.addEventListener('pointerup', endMouse);
    map.addEventListener('pointercancel', endMouse);
    map.addEventListener('lostpointercapture', function () { mouseDrag = null; stage.classList.remove('ls-dragging'); setTimeout(function () { didDrag = false; }, 120); });
  }

  function renderSelectionOnly() {
    var panel = state.panel; if (!panel) return;
    panel.querySelectorAll('.ls-pin, .ls-row, .ls-group-pin, .ls-group-row').forEach(function (el) {
      el.classList.toggle('on', Number(el.getAttribute('data-i')) === state.selected);
    });
  }
  function toggleMe() {
    state.showMe = !state.showMe;
    setLs(SHOW_ME_KEY, state.showMe ? '1' : '0');
    if (!state.showMe && state.activeId === 'ls_me') {
      state.activeId = state.chat ? state.chat.id : 'ls_me';
    }
    ensureProfiles(sources());
    rerenderKeepScroll();
    toast(state.showMe ? '已显示「我」的头像' : '已隐藏「我」的头像');
  }

  function openDetail(i) {
    var p = current(); if (!p) return;
    var view = state.viewStations && state.viewStations.length ? state.viewStations : (p.stations || []);
    var s = view[i]; if (!s) return;
    state.selected = i;
    var dlg = state.panel.querySelector('#lsDialog');
    var now = nowHM();
    var isNow = i === 0 && String(s.time) <= now; // 倒序视图：第一条即最近已过站点
    dlg.innerHTML =
      '<div class="ls-dlg-head">' +
      '  <div class="ls-dlg-av' + (p.avatar ? '' : ' noimg') + '" style="' + avatarStyle(p.avatar, p.name) + '">' + (p.avatar ? '' : avatarText(p.name)) + '</div>' +
      '  <div class="ls-dlg-name">' + esc(p.name) + (isNow ? '<span class="ls-now-tag">此刻</span>' : '') + '</div>' +
      '  <button type="button" class="ls-dlg-close" id="lsDlgClose" aria-label="关闭">×</button>' +
      '</div>' +
      '<div class="ls-dlg-place">' + esc(s.place) + ' · ' + esc(s.time) + '</div>' +
      '<div class="ls-dlg-label">在做什么</div>' +
      '<div class="ls-dlg-doing">' + esc(s.doing) + '</div>' +
      '<div class="ls-dlg-label">没说出口的</div>' +
      '<blockquote class="ls-dlg-quote">' + esc(s.thought) + '</blockquote>' +
      '<div class="ls-dlg-note">今日共 ' + (p.stations || []).length + ' 站 · 推演于 ' + esc(ago(p.updatedAt)) + '。依据「' + esc(p.name) + '」的人设、世界书与今天的日程生成，这次请求独立保存，不会写进聊天记录。</div>' +
      '<div class="ls-dlg-actions"><button type="button" class="ghost" id="lsDlgCancel">关闭</button>' +
      '  <button type="button" class="primary" id="lsDlgRedo">' + (state.busy ? '推演中…' : '重新推演') + '</button></div>';
    state.panel.querySelector('#lsDim').classList.add('show');
    dlg.querySelector('#lsDlgClose').onclick = closeDetail;
    dlg.querySelector('#lsDlgCancel').onclick = closeDetail;
    dlg.querySelector('#lsDlgRedo').onclick = function () { closeDetail(); rededuce(); };
  }
  function openGroupMemberDetail(i) {
    if (!state.group) return;
    var m = state.group.members[i]; if (!m) return;
    var mp = state.profiles[m.id], s = currentStation(mp);
    var av = (mp && mp.avatar) || m.avatar;
    var dlg = state.panel.querySelector('#lsDialog');
    var spot = (state._spots || [])[i], city = spot && spot.city;
    var distLine = '';
    if (city && city.known && state.group.members.length > 1) {
      var parts = [];
      (state._spots || []).forEach(function (o) {
        if (!o || o.i === i || !o.city || !o.city.known) return;
        var km = geoDistKm(city.geo, o.city.geo);
        if (km > 0) parts.push('距' + o.m.name + '约 ' + km + ' km');
      });
      if (parts.length) distLine = '<div class="ls-dlg-dist">📍 ' + esc(city.label) + ' · ' + esc(parts.slice(0, 4).join('，')) + '</div>';
    }
    dlg.innerHTML =
      '<div class="ls-dlg-head">' +
      '  <div class="ls-dlg-av' + (av ? '' : ' noimg') + '" style="' + avatarStyle(av, m.name) + '">' + (av ? '' : avatarText(m.name)) + '</div>' +
      '  <div class="ls-dlg-name">' + esc(m.name) + '<span class="ls-now-tag">此刻</span></div>' +
      '  <button type="button" class="ls-dlg-close" id="lsDlgClose" aria-label="关闭">×</button>' +
      '</div>' +
      distLine +
      '<div class="ls-dlg-place">' + esc((s && s.place) || '暂无推演') + ' · ' + esc((s && s.time) || nowHM()) + '</div>' +
      '<div class="ls-dlg-label">此刻在做什么</div>' +
      '<div class="ls-dlg-doing">' + esc((s && s.doing) || '暂时没有推演结果，点「重新推演全员」试试。') + '</div>' +
      '<div class="ls-dlg-label">没说出口的</div>' +
      '<blockquote class="ls-dlg-quote">' + esc((s && s.thought) || '……') + '</blockquote>' +
      '<div class="ls-dlg-note">群聊「' + esc(state.group.name) + '」内依据 ' + esc(m.name) + ' 的人设与世界书推演，独立保存，不写进聊天记录。</div>' +
      '<div class="ls-dlg-actions"><button type="button" class="ghost" id="lsDlgCancel">关闭</button>' +
      '  <button type="button" class="primary" id="lsDlgSingle">看 TA 的日程</button></div>';
    state.panel.querySelector('#lsDim').classList.add('show');
    dlg.querySelector('#lsDlgClose').onclick = closeDetail;
    dlg.querySelector('#lsDlgCancel').onclick = closeDetail;
    dlg.querySelector('#lsDlgSingle').onclick = function () {
      closeDetail(); state.activeId = m.id; state.selected = 0; save(); rerenderKeepScroll();
      toast('已切换到 ' + m.name + ' 的日程（倒序）');
    };
  }
  function openHistory() {
    var dlg = state.panel && state.panel.querySelector('#lsDialog');
    if (!dlg) return;
    // 打开历史前，先把昨天/更早仍未归档的日程补存一次
    archiveYesterdayIfNeeded();
    var h = loadHistory(), days = Object.keys(h).filter(function (k) {
      return Array.isArray(h[k]) && h[k].length;
    }).sort().reverse();
    var body = days.length ? days.map(function (day) {
      var items = h[day].map(function (r) {
        var av = r.avatar || fallbackAvatar(r.name || '他');
        return '<div class="ls-hist-item">' +
          '<span class="ls-hist-av' + (r.avatar ? '' : ' noimg') + '" style="' + avatarStyle(r.avatar, r.name) + '">' + (r.avatar ? '' : avatarText(r.name || '他')) + '</span>' +
          '<div class="ls-hist-body"><b>' + esc(r.name || '他') + '</b>' +
          '<span class="ls-hist-span">' + esc(r.span || '') + ' · ' + r.count + ' 站</span>' +
          '<p>' + esc(r.summary || '') + '</p>' +
          (r.places && r.places.length ? '<div class="ls-hist-places">' + r.places.map(function (pl) { return '<em>' + esc(pl) + '</em>'; }).join('') + '</div>' : '') +
          '</div></div>';
      }).join('');
      return '<section class="ls-hist-day"><h3>' + esc(day) + (day === shiftDay(dayKey(), -1) ? '<span>昨天</span>' : (day === dayKey() ? '<span>今天</span>' : '')) + '</h3>' + items + '</section>';
    }).join('') : '<div class="ls-hist-empty">还没有归档记录。<br>明早打开日程后，昨天的安排会自动总结存到这里。</div>';
    dlg.innerHTML =
      '<div class="ls-dlg-head"><div class="ls-dlg-name">历史日程</div>' +
      '  <button type="button" class="ls-dlg-close" id="lsHistClose" aria-label="关闭">×</button></div>' +
      '<div class="ls-hist-note">每天首次打开时自动把前一天的日程总结归档，按日期倒序保存；点开右上角「⋯」可随时查看。</div>' +
      '<div class="ls-hist-list">' + body + '</div>';
    var dim = state.panel.querySelector('#lsDim');
    if (dim) dim.classList.add('show');
    var x = dlg.querySelector('#lsHistClose');
    if (x) x.onclick = closeDetail;
  }
  function closeDetail() {
    var m = state.panel && state.panel.querySelector('#lsDim');
    if (m) m.classList.remove('show');
  }

  async function rededuce() {
    if (state.busy) { toast('正在推演中，请稍候…'); return; }
    var p = current(); if (!p) return;
    state.busy = true;
    var rd = state.panel && state.panel.querySelector('#lsRededuce');
    if (rd) { rd.textContent = '推演中…'; rd.disabled = true; }
    toast(isGroupAll() ? '正在为全员推演各自此刻…' : '正在依据人设与世界书推演…');
    var targets = isGroupAll() && state.group
      ? state.group.members.map(function (m) { return state.profiles[m.id]; }).filter(Boolean)
      : [p];
    var source = 'ai';
    for (var k = 0; k < targets.length; k++) {
      var tp = targets[k];
      var stations = await aiGenerate(tp);
      if (!stations) { stations = offlineGenerate(tp, 'redo_' + Date.now()); source = 'offline'; }
      tp.stations = stations; tp.updatedAt = Date.now(); tp.source = source; tp.gen = SCHEMA; tp.day = dayKey();
    }
    state.selected = 0; save();
    state.busy = false;
    rerenderKeepScroll();
    toast(isGroupAll() ? '全员的此刻已重新推演' : (source === 'ai' ? '日程已重新推演（AI）' : '日程已重新推演（离线）'));
  }

  /* ---------- 面板生命周期 ---------- */
  function ensureStyles() {
    if (document.getElementById('life-schedule-style')) return;
    var link = document.createElement('link');
    link.id = 'life-schedule-style'; link.rel = 'stylesheet';
    link.href = 'life-schedule.css?v=' + VERSION;
    document.head.appendChild(link);
  }
  function open() {
    ensureStyles();
    state.showMe = ls(SHOW_ME_KEY) !== '0';
    state.zoom = 1; state.panX = 0; state.panY = 0; state.menuOpen = false;
    state._people = null; // 每次打开重读 db.chats / db.npcs，头像与人设不会停留在旧值
    state.chat = chatInfoSync();
    state.group = null;
    state.activeId = '';
    ensureProfiles(sources());
    archiveYesterdayIfNeeded();
    close();
    var panel = document.createElement('div');
    panel.id = 'life-schedule-panel';
    panel.innerHTML = '<div class="ls-shell"></div>';
    document.body.appendChild(panel);
    state.panel = panel;
    render();
    // v2.9.51：天气未缓存时异步拉取，拿到后只重绘一次；并每 30 分钟刷新一次
    if (!weatherForCity(currentCity())) refreshWeatherInView();
    if (state.wxTimer) clearInterval(state.wxTimer);
    state.wxTimer = setInterval(function () {
      if (!state.panel) { clearInterval(state.wxTimer); state.wxTimer = null; return; }
      refreshWeatherInView();
    }, 30 * 60 * 1000);
    // 异步补全当前聊天上下文（单一数据源：db.chats）：群聊→全员+成员；单聊→当前角色
    resolveContext().then(function (ctx) {
      if (!state.panel || !ctx) return;
      var prevGroup = state.group;
      state.group = ctx.group;
      state.chat = ctx.chat || state.chat;
      if (ctx.group) {
        // 合并新成员到角色表（含头像/人设），并生成各自日程
        ensureProfiles(sources());
        if (!prevGroup || prevGroup.id !== ctx.group.id) {
          state.activeId = ctx.group.id; state.selected = 0;
        }
      } else {
        // 单聊也要走 ensureProfiles：人设补全后按新引擎重排日程
        ensureProfiles(sources());
        var p = state.profiles[state.chat.id];
        if (p && (p.name !== state.chat.name || p.avatar !== state.chat.avatar || p.persona !== state.chat.persona)) {
          p.name = state.chat.name; p.avatar = state.chat.avatar || ''; p.persona = state.chat.persona || '';
        }
      }
      save(); rerenderKeepScroll();
      if (!weatherForCity(currentCity())) refreshWeatherInView();
    });
  }
  function close() {
    if (state.panel) { state.panel.remove(); state.panel = null; }
    if (state.wxTimer) { clearInterval(state.wxTimer); state.wxTimer = null; }
    state.busy = false; state._setZoom = null; state._applyZoom = null;
    state.viewStations = [];
  }

  /* ---------- 入口：拦截生活地图按钮（capture，先于 life-map.js 的冒泡监听） ---------- */
  function hook() {
    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest && e.target.closest('#open-life-map-btn');
      if (!btn) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      open();
    }, true);
    // life-map.js 会在群聊时隐藏入口按钮；本模块支持群聊，需要强制显示（含标题变化后重判）
    function revealBtn() {
      try {
        var btn = document.getElementById('open-life-map-btn');
        if (btn && btn.style.display === 'none') btn.style.display = '';
      } catch (err) {}
    }
    var btnObserver = null;
    function watchBtn() {
      var btn = document.getElementById('open-life-map-btn');
      if (!btn || !window.MutationObserver) return;
      if (btnObserver) return;
      revealBtn();
      btnObserver = new MutationObserver(function () { revealBtn(); });
      btnObserver.observe(btn, { attributes: true, attributeFilter: ['style'] });
    }
    watchBtn();
    var t = setInterval(function () {
      watchBtn();
      if (document.getElementById('open-life-map-btn')) revealBtn();
    }, 400);
    setTimeout(function () { clearInterval(t); }, 20000);
    document.addEventListener('click', function () { setTimeout(revealBtn, 140); }, true);
  }

  /* ---------- v2.9.51：给 AI 的「自我日程感应」提示块 ----------------------------
   * 角色必须清楚自己今天的时间线，才能正确回答「你现在在做什么 / 几点在做什么」。
   * 这里从已保存的日程档案里取出当前聊天（含群成员）各自的站点，拼成一段高优先级
   * 提示，由 role-time-sense.js 的 fetch 钩子注入到 system 提示词最前面。
   * 若还没有推演过，则按人设即时离线生成一份并落盘，保证第一次问也有答案。
   * -------------------------------------------------------------------------- */
  function profilesForChat(chat) {
    if (!chat) return [];
    var raw = load(), profiles = raw.profiles || {}, out = [];
    if (chat.isGroup && Array.isArray(chat.members)) {
      chat.members.forEach(function (m, i) {
        if (!m) return;
        var refId = m.id != null ? m.id : (m.npcId != null ? m.npcId : i);
        var id = 'ls_gm:' + String(chat.id) + ':' + String(refId);
        var p = profiles[id];
        if (!p) {
          p = { id: id, name: memberName(m), persona: memberPersona(m), stations: offlineGenerate({ name: memberName(m), persona: memberPersona(m) }, dayKey()), updatedAt: Date.now(), source: 'offline', gen: SCHEMA, day: dayKey() };
          profiles[id] = p;
        } else if (rollToToday(p)) { /* 跨天：已归档旧日程并生成今天的新时间线 */ }
        out.push(p);
      });
    } else {
      var id = 'ls_char:' + String(chat.id);
      var p = profiles[id];
      if (!p && chat.name) p = profiles['ls_char:' + String(chat.name)];
      if (!p) {
        var persona = recPersona(chat) || (chat.settings && chat.settings.aiPersona) || '';
        var name = chat.name || chat.originalName || '角色';
        p = { id: id, name: name, persona: persona, stations: offlineGenerate({ name: name, persona: persona }, dayKey()), updatedAt: Date.now(), source: 'offline', gen: SCHEMA, day: dayKey() };
        profiles[id] = p;
      } else if (rollToToday(p)) { /* 跨天：已归档旧日程并生成今天的新时间线 */ }
      out.push(p);
    }
    // 落盘：直接写 localStorage（不能用 save()，面板未打开时 state.profiles 为空会冲掉档案）
    try { localStorage.setItem(KEY, JSON.stringify({ activeId: raw.activeId || '', profiles: profiles })); } catch (e) {}
    return out;
  }
  function senseBlock(chat) {
    try {
      var ps = profilesForChat(chat);
      if (!ps.length) return '';
      var d = nowHM();
      var lines = [];
      lines.push('');
      lines.push('# 【生活日程自我感应（实时注入，优先级高于旧记忆）】');
      lines.push('- 现实中的今天是 ' + dayKey() + '，当前时刻 ' + d + '。你清楚自己今天完整的时间线，也清楚此刻正在做什么。');
      lines.push('- 时间一直在往前走：现在已经是 ' + d + '，日程里早于此刻的站点都已经发生过了（是过去时），不要把它们当成「等会儿要做」或「刚刚做完」；回答时请以 ' + d + ' 这一刻为准，不要停留在几个小时前的状态。');
      lines.push('- 当用户问「你现在在做什么 / 现在在哪 / 今天几点的时候在做什么 / 上午或下午某时刻你在干嘛」时，必须严格按下表回答，不要说不知道，也不要编造与时间线矛盾的内容。');
      ps.forEach(function (p) {
        var st = Array.isArray(p.stations) ? p.stations : [];
        if (!st.length) return;
        lines.push('- 你扮演的「' + (p.name || '角色') + '」今天的时间线（HH:MM 地点：在做什么）——');
        st.forEach(function (s) {
          lines.push('  · ' + s.time + ' ' + (s.place || '') + '：' + (s.doing || '') + (s.thought ? '（心里想着：' + s.thought + '）' : ''));
        });
        var cur = currentStation(p);
        if (cur) lines.push('  → 按当前时刻 ' + d + '，' + (p.name || '你') + '此刻正在「' + (cur.place || '') + '」，' + (cur.doing || '') + '。');
      });
      lines.push('- 回答某时刻的事：取该时刻所在的那一段（若还没到该时刻，按时间线里最接近的后续安排温和说明）；群聊里扮演多名成员时，各成员只按自己的时间线回答，不要串台。');
      return lines.join('\n');
    } catch (e) { return ''; }
  }

  /* v2.9.68：聊天里说出实时位置后（ChatLiveSync 写入 live 站点），已打开的面板跟着重载 */
  function reloadFromStore() {
    if (!state.panel) return;
    try { ensureProfiles(sources()); rerenderKeepScroll(); } catch (e) {}
  }
  window.addEventListener('life-schedule:live', function () { setTimeout(reloadFromStore, 30); });

  window.LifeSchedule = {
    open: open, close: close, rededuce: rededuce,
    reloadFromStore: reloadFromStore,
    toggleMe: toggleMe, VERSION: VERSION,
    senseBlock: senseBlock, weatherForCity: weatherForCity, fetchWeather: fetchWeather,
    currentCity: currentCity, wxKind: wxKind,
    _offlineGenerate: offlineGenerate, _buildDayStations: buildDayStations
  };
  window.openLifeSchedule = open;
  window.closeLifeSchedule = close;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook);
  else hook();
})();
