/* ==================================================================
 * life-schedule.js —— 角色「日程 SCHEDULE」界面（v2.9.41）
 *
 * 参考图复刻：顶栏（家/日程/...）· 标题「日程 SCHEDULE · 上次推演 刚刚」
 *   · 角色头像切换行 · CITY 灰白手绘地图 + 命名点位 + 头像图钉 + 指北针
 *   · 「全天日程 N 站 · 08:00—22:30」时间轴（含「此刻」标签）
 *   · 底部「上次推演 … · 共 N 站」+ 重新推演
 *   · 点位/时间轴点击 → 详情弹窗：在做什么 / 没说出口的 / 关闭 / 重新推演
 *
 * 数据源：localStorage['ovo330_life_schedule_v1']
 *   { activeId, profiles: { [id]: { id,name,avatar,persona,stations,updatedAt,source } } }
 * 角色来源：QQ 主页人设（ovo330_qq_profile_v1）/ 生活地图人设 / 默认示例角色。
 * AI：若配置了 OpenAI 兼容反代则调用生成；否则内置离线推演引擎（含世界观/人设/语气三层）。
 * 兼容：不改动 2MB 混淆主脚本；在生活地图按钮点击时拦截打开本界面（capture）。
 * ================================================================== */
(function () {
  'use strict';

  var KEY = 'ovo330_life_schedule_v1';
  var VERSION = '20261217a';
  var state = { panel: null, activeId: '', profiles: {}, selected: 0, busy: false };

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
  function seedFrom(s) {
    var h = 2166136261; s = String(s || '');
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () { h += 0x6D2B79F5; var t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function pick(rnd, arr) { return arr[Math.floor(rnd() * arr.length) % arr.length]; }

  /* ---------- 角色来源 ---------- */
  function readProfiles() {
    var list = [];
    try {
      if (window.qqProfileData) {
        var d = window.qqProfileData();
        (d.profiles || []).forEach(function (p) {
          list.push({ id: 'q_' + p.id, name: p.name || p.label || '我', avatar: d.avatar || '', persona: p.persona || '', source: 'qq' });
        });
      }
    } catch (e) { /* ignore */ }
    if (!list.length) {
      list.push({ id: 'demo_xy', name: '小焦糖', avatar: '', persona: '温柔内向的兔子，长着长耳朵，喜欢胡萝卜，说话带点小 numb 的怯意，在意知雀。', source: 'demo' });
      list.push({ id: 'demo_lc', name: '陆岑', avatar: '', persona: '冷静理性，做事有条理，习惯观察世界并写进日志。', source: 'demo' });
    }
    return list;
  }
  function ensureProfiles() {
    var raw = load();
    state.profiles = raw.profiles && typeof raw.profiles === 'object' ? raw.profiles : {};
    var sources = readProfiles();
    var touched = false;
    sources.forEach(function (s) {
      var p = state.profiles[s.id];
      if (!p) {
        p = { id: s.id, name: s.name, avatar: s.avatar || '', persona: s.persona || '', stations: [], updatedAt: 0, source: s.source };
        state.profiles[s.id] = p; touched = true;
      } else {
        // 人设/头像跟随单一数据源
        if (p.persona !== (s.persona || '') || p.avatar !== (s.avatar || '')) {
          p.persona = s.persona || ''; p.avatar = s.avatar || ''; touched = true;
        }
      }
    });
    var ids = sources.map(function (s) { return s.id; });
    state.activeId = raw.activeId && state.profiles[raw.activeId] ? raw.activeId : ids[0];
    if (!stateProfilesHasStations()) {
      Object.keys(state.profiles).forEach(function (id) {
        if (!state.profiles[id].stations || !state.profiles[id].stations.length) {
          state.profiles[id].stations = offlineGenerate(state.profiles[id]);
          state.profiles[id].updatedAt = Date.now();
          state.profiles[id].source = 'offline';
        }
      });
      touched = true;
    }
    if (touched) save();
  }
  function stateProfilesHasStations() {
    var has = false;
    Object.keys(state.profiles).forEach(function (id) {
      if (state.profiles[id].stations && state.profiles[id].stations.length) has = true;
    });
    return has;
  }
  function current() { return state.profiles[state.activeId] || null; }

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

  function offlineGenerate(profile, salt) {
    var rnd = seedFrom((profile.name || '') + '|' + (profile.persona || '') + '|' + (salt || 'day'));
    var persona = String(profile.persona || '');
    var isRabbit = /兔|耳朵|胡萝卜|毛茸/.test(persona);
    // 依据人设挑选场景顺序：固定一天的自然节奏，细节由人设与随机种子决定
    var order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    if (!isRabbit) {
      // 非兔角色把「胡萝卜」行为替换为更通用的措辞
    }
    return order.map(function (idx, i) {
      var ps = PLACE_SETS[idx];
      var doing = pick(rnd, ps.doing), thought = pick(rnd, ps.thought);
      if (!isRabbit) {
        doing = doing.replace(/耳朵|长耳朵|胡萝卜条|胡萝卜抱枕|尾巴/g, function (m) {
          return ({ '耳朵': '神情', '长耳朵': '头发', '胡萝卜条': '小点心', '胡萝卜抱枕': '靠枕', '尾巴': '步伐' })[m] || m;
        });
        thought = thought.replace(/耳朵尖|耳朵|胡萝卜田|胡萝卜/g, function (m) {
          return ({ '耳朵尖': '发梢', '耳朵': '心情', '胡萝卜田': '田野', '胡萝卜': '点心' })[m] || m;
        });
      }
      var pos = MAP_XY[i] || { x: 50, y: 50 };
      return {
        id: uid(), time: TIMES[i], place: ps.name, map: ps.map,
        doing: doing, thought: thought, x: pos.x, y: pos.y
      };
    });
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
      '2) 每条含 place（地点，如 家·卧室床边 / 地铁站·站台 / 公司·系统后台工位）、map（地图短标签，如 家/公司/地铁站/公园）、doing（此刻正在做什么，具体动作，20 字内）、thought（没说出口的心里话，用「」包裹，30 字内，贴合人设语气）。',
      '3) x/y 是地图坐标整数 8-92，同类地点靠近、通勤合理。',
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
    return avatar
      ? 'background-image:url("' + String(avatar).replace(/"/g, '%22') + '")'
      : '';
  }
  function avatarText(name) { return esc((name || '我').charAt(0)); }

  function render() {
    if (!state.panel) return;
    var p = current();
    if (!p) return;
    var shell = state.panel.querySelector('.ls-shell');
    if (!shell) return;
    var stations = Array.isArray(p.stations) ? p.stations : [];
    var updated = ago(p.updatedAt);
    var now = nowHM();
    var currentIdx = -1;
    stations.forEach(function (s, i) { if (String(s.time) <= now) currentIdx = i; });
    if (currentIdx < 0 && stations.length) currentIdx = 0;

    /* 角色切换行 */
    var ids = Object.keys(state.profiles);
    var charsHtml = ids.map(function (id) {
      var q = state.profiles[id];
      return '<button class="ls-char' + (id === state.activeId ? ' on' : '') + '" data-id="' + esc(id) + '">' +
        '<span class="ls-char-av" style="' + avatarStyle(q.avatar, q.name) + '">' + (q.avatar ? '' : avatarText(q.name)) + '</span>' +
        '<span class="ls-char-name">' + esc(q.name) + '</span></button>';
    }).join('');

    /* 地图点位：取不同 map 标签，最多 6 个 */
    var seen = {}, pins = [];
    stations.forEach(function (s, i) {
      var label = s.map || (s.place || '').split('·')[0] || '地点';
      if (seen[label]) { seen[label].last = i; return; }
      var pin = { label: label, sub: s.time + ' · ' + (s.doing || '').slice(0, 7), i: i, x: s.x, y: s.y, last: i };
      seen[label] = pin; pins.push(pin);
    });
    pins = pins.slice(0, 6);
    var pinsHtml = pins.map(function (pin) {
      return '<div class="ls-pin' + (pin.i === state.selected ? ' on' : '') + '" data-i="' + pin.i + '" style="left:' + pin.x + '%;top:' + pin.y + '%;">' +
        '<div class="ls-pin-box"><div class="ls-pin-name">' + esc(pin.label) + '</div><div class="ls-pin-sub">' + esc(pin.sub) + '</div></div>' +
        '<div class="ls-pin-dot"></div></div>';
    }).join('');
    var cur = stations[state.selected] || stations[0] || { x: 12, y: 74 };

    shell.innerHTML =
      '<div class="ls-topbar">' +
      '  <button class="ls-top-btn" id="lsHome" title="返回"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2h-4v-6H9v6H5a2 2 0 0 1-2-2z"/></svg></button>' +
      '  <span class="ls-top-title">日程</span>' +
      '  <button class="ls-top-btn" id="lsMore" title="更多">···</button>' +
      '</div>' +
      '<div class="ls-scroll" id="lsScroll">' +
      '  <div class="ls-heading"><h1>日程<small>SCHEDULE</small></h1><span class="ls-updated">上次推演 ' + esc(updated) + '</span></div>' +
      '  <div class="ls-chars">' + charsHtml + '</div>' +
      '  <div class="ls-map">' +
      '    <div class="ls-map-grid"></div>' +
      '    <div class="ls-map-block" style="left:6%;top:14%;width:32%;height:24%"></div>' +
      '    <div class="ls-map-block" style="left:56%;top:8%;width:36%;height:28%"></div>' +
      '    <div class="ls-map-block" style="left:14%;top:60%;width:30%;height:30%"></div>' +
      '    <div class="ls-map-block" style="left:60%;top:62%;width:32%;height:28%"></div>' +
      '    <div class="ls-road h"></div><div class="ls-road v"></div>' +
      '    <div class="ls-map-chip">CITY · 全天</div>' +
      '    <div class="ls-compass"><b>N</b><span>↑</span></div>' +
      '    <div class="ls-map-hint">点节点看详情</div>' +
      pinsHtml +
      '    <div class="ls-me-pin' + (p.avatar ? '' : ' noimg') + '" id="lsMePin" style="left:' + cur.x + '%;top:' + cur.y + '%;' + avatarStyle(p.avatar, p.name) + '" title="' + esc(p.name) + '">' + (p.avatar ? '' : avatarText(p.name)) + '</div>' +
      '  </div>' +
      '  <div class="ls-section-head"><h2>全天日程</h2><span>' + stations.length + ' 站 · ' + (stations[0] ? stations[0].time : '--:--') + '—' + (stations[stations.length - 1] ? stations[stations.length - 1].time : '--:--') + '</span></div>' +
      '  <div class="ls-timeline">' +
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
      '  <button class="ls-rededuce" id="lsRededuce">' + (state.busy ? '推演中…' : '↻ 重新推演') + '</button></div>' +
      '<div class="ls-mask" id="lsMask"><div class="ls-dialog" id="lsDialog"></div></div>' +
      '<div class="ls-toast"></div>';

    bindUi();
  }

  function bindUi() {
    var panel = state.panel;
    var home = panel.querySelector('#lsHome');
    if (home) home.onclick = close;
    var more = panel.querySelector('#lsMore');
    if (more) more.onclick = function () { toast('日程会依据人设与世界观自动推演'); };
    panel.querySelectorAll('.ls-char').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-id');
        if (!id || id === state.activeId) return;
        state.activeId = id; state.selected = 0; save(); render();
      };
    });
    panel.querySelectorAll('.ls-pin, .ls-row, #lsMePin').forEach(function (el) {
      el.onclick = function () {
        var i = Number(el.getAttribute('data-i'));
        if (!isNaN(i)) { state.selected = i; openDetail(i); renderSelectionOnly(); }
        else openDetail(state.selected);
      };
    });
    var rd = panel.querySelector('#lsRededuce');
    if (rd) rd.onclick = rededuce;
    var mask = panel.querySelector('#lsMask');
    if (mask) mask.onclick = function (e) { if (e.target === mask) closeDetail(); };
  }
  function renderSelectionOnly() {
    var panel = state.panel; if (!panel) return;
    panel.querySelectorAll('.ls-pin, .ls-row').forEach(function (el) {
      el.classList.toggle('on', Number(el.getAttribute('data-i')) === state.selected);
    });
  }

  function openDetail(i) {
    var p = current(); if (!p) return;
    var s = (p.stations || [])[i]; if (!s) return;
    state.selected = i;
    var dlg = state.panel.querySelector('#lsDialog');
    var now = nowHM();
    var isNow = String(s.time) <= now && (i === (p.stations || []).length - 1 || String(p.stations[i + 1].time) > now);
    dlg.innerHTML =
      '<div class="ls-dlg-head">' +
      '  <div class="ls-dlg-av" style="' + avatarStyle(p.avatar, p.name) + '">' + (p.avatar ? '' : avatarText(p.name)) + '</div>' +
      '  <div class="ls-dlg-name">' + esc(p.name) + (isNow ? '<span class="ls-now-tag">此刻</span>' : '') + '</div>' +
      '  <button class="ls-dlg-close" id="lsDlgClose" aria-label="关闭">×</button>' +
      '</div>' +
      '<div class="ls-dlg-place">' + esc(s.place) + ' · ' + esc(s.time) + '</div>' +
      '<div class="ls-dlg-label">在做什么</div>' +
      '<div class="ls-dlg-doing">' + esc(s.doing) + '</div>' +
      '<div class="ls-dlg-label">没说出口的</div>' +
      '<blockquote class="ls-dlg-quote">' + esc(s.thought) + '</blockquote>' +
      '<div class="ls-dlg-note">今日共 ' + (p.stations || []).length + ' 站 · 推演于 ' + esc(ago(p.updatedAt)) + '。依据「' + esc(p.name) + '」的人设、世界书与今天的日程生成，这次请求独立保存，不会写进聊天记录。</div>' +
      '<div class="ls-dlg-actions"><button class="ghost" id="lsDlgCancel">关闭</button>' +
      '  <button class="primary" id="lsDlgRedo">' + (state.busy ? '推演中…' : '重新推演') + '</button></div>';
    state.panel.querySelector('#lsMask').classList.add('show');
    dlg.querySelector('#lsDlgClose').onclick = closeDetail;
    dlg.querySelector('#lsDlgCancel').onclick = closeDetail;
    dlg.querySelector('#lsDlgRedo').onclick = function () { closeDetail(); rededuce(); };
  }
  function closeDetail() {
    var m = state.panel && state.panel.querySelector('#lsMask');
    if (m) m.classList.remove('show');
  }

  async function rededuce() {
    if (state.busy) { toast('正在推演中，请稍候…'); return; }
    var p = current(); if (!p) return;
    state.busy = true;
    var rd = state.panel && state.panel.querySelector('#lsRededuce');
    if (rd) { rd.textContent = '推演中…'; rd.disabled = true; }
    toast('正在依据人设与世界书推演…');
    var stations = await aiGenerate(p);
    var source = 'ai';
    if (!stations) { stations = offlineGenerate(p, 'redo_' + Date.now()); source = 'offline'; }
    p.stations = stations; p.updatedAt = Date.now(); p.source = source;
    state.selected = 0; save();
    state.busy = false;
    render();
    toast(source === 'ai' ? '日程已重新推演（AI）' : '日程已重新推演（离线）');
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
    ensureProfiles();
    close();
    var panel = document.createElement('div');
    panel.id = 'life-schedule-panel';
    panel.innerHTML = '<div class="ls-shell"></div>';
    document.body.appendChild(panel);
    state.panel = panel;
    render();
  }
  function close() {
    if (state.panel) { state.panel.remove(); state.panel = null; }
    state.busy = false;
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
  }

  window.LifeSchedule = {
    open: open, close: close, rededuce: rededuce,
    VERSION: VERSION
  };
  window.openLifeSchedule = open;
  window.closeLifeSchedule = close;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook);
  else hook();
})();
