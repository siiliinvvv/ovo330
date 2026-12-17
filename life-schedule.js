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
 *   · 单聊：第 1 个 = 我（可显示/隐藏），第 2 个 = 当前聊天角色（时间线正序）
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
  var VERSION = '20261217d';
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
  function seedFrom(s) {
    var h = 2166136261; s = String(s || '');
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () { h += 0x6D2B79F5; var t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function pick(rnd, arr) { return arr[Math.floor(rnd() * arr.length) % arr.length]; }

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
    return { id: 'ls_me', name: name || '我', avatar: avatar, persona: persona, source: 'me' };
  }
  function chatInfoSync() {
    var name = ((document.getElementById('chat-header-title') || {}).textContent || '').trim();
    if (!name || name === '聊天对象') name = '聊天角色';
    var avatar = '';
    var img = document.querySelector('#chat-header-avatar img, .chat-header-avatar img, #chat-header-avatar, .chat-avatar img');
    if (img) avatar = img.getAttribute('src') || '';
    return { id: 'ls_char:' + name, name: name, avatar: avatar, persona: '', source: 'chat' };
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
        var f = rows.find(function (c) { return c.name === base.name; });
        if (f) {
          if (f.isGroup) {
            var members = (Array.isArray(f.members) ? f.members : []).map(function (m, i) {
              if (!m) return null;
              return {
                id: 'ls_gm:' + String(f.id) + ':' + (m.id != null ? m.id : i),
                name: memberName(m),
                avatar: m.avatar || '',
                persona: m.persona || '',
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
              id: 'ls_char:' + String(f.id),
              name: f.name || base.name,
              avatar: (f.settings && (f.settings.aiAvatar || f.settings.avatar)) ||
                f.avatar || f.avatarUrl || f.avatarImage || base.avatar || '',
              persona: (f.settings && f.settings.aiPersona) || f.persona || f.description || ''
            };
          }
        }
      }
    } catch (e) { /* ignore */ }
    if (!group && !chat) chat = base;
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
      var p = state.profiles[s.id];
      if (!p) {
        p = { id: s.id, name: s.name, avatar: s.avatar || '', persona: s.persona || '', stations: [], updatedAt: 0, source: s.source };
        state.profiles[s.id] = p; touched = true;
      } else {
        if (p.name !== s.name || p.persona !== (s.persona || '') || p.avatar !== (s.avatar || '')) {
          p.name = s.name; p.persona = s.persona || ''; p.avatar = s.avatar || ''; touched = true;
        }
      }
      if (s.source !== 'group' && (!p.stations || !p.stations.length)) {
        p.stations = offlineGenerate(p); p.updatedAt = Date.now(); p.source = 'offline'; touched = true;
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
    var st = Array.isArray(p.stations) ? p.stations.slice() : [];
    if (isGroupMember()) st.reverse(); // 群聊单个 char：时间线倒序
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
    if (idx < 0) idx = 0;
    return st[idx] || null;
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

  function offlineGenerate(profile, salt) {
    var rnd = seedFrom((profile.name || '') + '|' + (profile.persona || '') + '|' + (salt || 'day'));
    var persona = String(profile.persona || '');
    var isRabbit = /兔|耳朵|胡萝卜|毛茸/.test(persona);
    var order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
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
      '2) 每条含 place（地点）、map（地图短标签）、doing（此刻正在做什么，20 字内）、thought（没说出口的心里话，用「」包裹，30 字内）。',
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
    return avatar ? 'background-image:url("' + String(avatar).replace(/"/g, '%22') + '")' : '';
  }
  function avatarText(name) { return esc((name || '我').charAt(0)); }
  var EYE_ON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.6"/></svg>';
  var EYE_OFF = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 6.2A10.7 10.7 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.2 3.6M6.2 8.2C3.6 9.9 2 12 2 12s3.6 6 10 6c1.3 0 2.5-.2 3.6-.6"/></svg>';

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
    var statusTime = '';
    try { statusTime = (document.getElementById('status-bar-time') || {}).textContent || ''; } catch (e) {}
    if (!statusTime) statusTime = nowHM();
    var statusIcons =
      '<svg viewBox="0 0 24 14" width="17" height="11" fill="currentColor"><rect x="0" y="9" width="3" height="5" rx="1"/><rect x="5" y="6" width="3" height="8" rx="1"/><rect x="10" y="3" width="3" height="11" rx="1"/><rect x="15" y="0" width="3" height="14" rx="1"/></svg>' +
      '<svg viewBox="0 0 20 14" width="16" height="11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M1 4.5C5 1 15 1 19 4.5"/><path d="M4 7.5C7 5 13 5 16 7.5"/><path d="M7 10.5C9 9 11 9 13 10.5"/><circle cx="10" cy="13" r="0.7" fill="currentColor"/></svg>' +
      '<span class="ls-battery"><i></i></span>';
    var headHtml =
      '<div class="ls-topbar">' +
      '  <div class="ls-statusbar"><span class="ls-status-time">' + esc(statusTime) + '</span><span class="ls-status-icons">' + statusIcons + '</span></div>' +
      '  <div class="ls-navrow">' +
      '    <button type="button" class="ls-back" id="lsHome" title="返回">‹</button>' +
      '    <span class="ls-top-title">' + esc(headTitle) + '</span>' +
      '    <button type="button" class="ls-more" id="lsMore" title="更多"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button>' +
      '  </div>' +
      '  <div class="ls-menu" id="lsMenu">' +
      (state.group ? '' : '    <button type="button" data-act="toggle-me">' + EYE_ON + '<span>' + (state.showMe ? '隐藏「我」的头像' : '显示「我」的头像') + '</span></button>') +
      '    <button type="button" data-act="rededuce">↻ ' + (isGroupAll() ? '重新推演全员' : '重新推演') + '</button>' +
      '    <button type="button" data-act="close">✕ 关闭日程</button>' +
      '  </div>' +
      '</div>';

    var zoomHtml =
      '    <div class="ls-map-chip">CITY · ' + (isGroupAll() ? '全员此刻' : '全天') + '</div>' +
      '    <div class="ls-compass"><b>N</b><span>↑</span></div>' +
      '    <div class="ls-zoom">' +
      '      <button type="button" id="lsZoomIn" title="放大">＋</button>' +
      '      <span id="lsZoomVal">' + Math.round(state.zoom * 100) + '%</span>' +
      '      <button type="button" id="lsZoomOut" title="缩小">－</button>' +
      '      <button type="button" id="lsZoomReset" title="重置">⟲</button>' +
      '    </div>' +
      '    <div class="ls-map-hint">点节点看详情 · 双指缩放</div>';

    var mapOpen = '<div class="ls-map" id="lsMap"><div class="ls-map-stage" id="lsMapStage" style="transform:translate(' + state.panX + 'px,' + state.panY + 'px) scale(' + state.zoom + ')">' +
      '<div class="ls-map-grid"></div>' +
      '<div class="ls-map-block" style="left:6%;top:14%;width:32%;height:24%"></div>' +
      '<div class="ls-map-block" style="left:56%;top:8%;width:36%;height:28%"></div>' +
      '<div class="ls-map-block" style="left:14%;top:60%;width:30%;height:30%"></div>' +
      '<div class="ls-map-block" style="left:60%;top:62%;width:32%;height:28%"></div>' +
      '<div class="ls-road h"></div><div class="ls-road v"></div>';
    var mapClose = '</div>' + zoomHtml + '</div>';

    if (isGroupAll()) {
      /* ===== 群·全员视图：地图显示所有人此刻位置，时间线显示各自此刻在做什么/想什么 ===== */
      // 顶栏标题在 render 前已生成，群成员视图改为「群·成员名」，这里对全员保持原样
      var members = state.group.members;
      var spots = members.map(function (m, i) {
        var mp = state.profiles[m.id], st = currentStation(mp);
        var x = st && st.x != null ? st.x : 12 + (i * 17) % 76;
        var y = st && st.y != null ? st.y : 22 + (i * 23) % 60;
        return { m: m, mp: mp, st: st, x: x, y: y, i: i };
      });
      var avatarPins = spots.map(function (sp) {
        var av = sp.mp && sp.mp.avatar ? sp.mp.avatar : sp.m.avatar;
        return '<div class="ls-group-pin' + (sp.i === state.selected ? ' on' : '') + '" data-i="' + sp.i + '" style="left:' + sp.x + '%;top:' + sp.y + '%;">' +
          '<div class="ls-group-pin-av' + (av ? '' : ' noimg') + '" style="' + avatarStyle(av, sp.m.name) + '">' + (av ? '' : avatarText(sp.m.name)) + '</div>' +
          '<div class="ls-group-pin-name">' + esc(sp.m.name) + '</div></div>';
      }).join('');

      var rows = spots.map(function (sp) {
        var st = sp.st || {};
        return '<div class="ls-group-row' + (sp.i === state.selected ? ' on' : '') + '" data-i="' + sp.i + '">' +
          '<span class="ls-group-row-av' + ((sp.mp && sp.mp.avatar) || sp.m.avatar ? '' : ' noimg') + '" style="' + avatarStyle((sp.mp && sp.mp.avatar) || sp.m.avatar, sp.m.name) + '">' + (((sp.mp && sp.mp.avatar) || sp.m.avatar) ? '' : avatarText(sp.m.name)) + '</span>' +
          '<span class="ls-group-row-body"><span class="ls-group-row-head"><b>' + esc(sp.m.name) + '</b><em>' + esc(st.time || '') + ' · ' + esc(st.place || '') + '</em></span>' +
          '<span class="ls-group-row-doing">' + esc(st.doing || '暂无推演') + '</span>' +
          '<span class="ls-group-row-thought">' + esc(st.thought || '') + '</span></span></div>';
      }).join('');

      shell.innerHTML = headHtml +
        '<div class="ls-scroll" id="lsScroll">' +
        '  <div class="ls-chars">' + charsHtml + '</div>' +
        mapOpen + avatarPins + mapClose +
        '  <div class="ls-section-head"><h2>群成员此刻</h2><span>' + members.length + ' 人 · 各自在做什么 / 想什么</span></div>' +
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
      '<div class="ls-scroll" id="lsScroll">' +
      '  <div class="ls-chars">' + charsHtml + '</div>' +
      mapOpen + pinsHtml +
      '      <div class="ls-me-pin' + (p.avatar ? '' : ' noimg') + '" id="lsMePin" style="left:' + cur.x + '%;top:' + cur.y + '%;' + avatarStyle(p.avatar, p.name) + '" title="' + esc(p.name) + '">' + (p.avatar ? '' : avatarText(p.name)) + '</div>' +
      mapClose +
      '  <div class="ls-section-head"><h2>' + (isGroupMember() ? '全天日程 · 倒序' : '全天日程') + '</h2><span>' + stations.length + ' 站 · ' + (stations[0] ? stations[0].time : '--:--') + '—' + (stations[stations.length - 1] ? stations[stations.length - 1].time : '--:--') + '</span></div>' +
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
    function setZoom(z) {
      state.zoom = Math.max(0.6, Math.min(2.6, Math.round(z * 100) / 100));
      if (state.zoom <= 1.001) { state.panX = 0; state.panY = 0; }
      apply();
    }
    state._applyZoom = apply; state._setZoom = setZoom; apply();

    map.onwheel = function (e) {
      e.preventDefault();
      setZoom(state.zoom + (e.deltaY < 0 ? 0.14 : -0.14));
    };
    function dist(ts) {
      var dx = ts[0].clientX - ts[1].clientX, dy = ts[0].clientY - ts[1].clientY;
      return Math.sqrt(dx * dx + dy * dy) || 1;
    }
    var pinch = null;
    map.ontouchstart = function (e) {
      if (e.touches.length === 2) pinch = { d: dist(e.touches), z: state.zoom };
    };
    map.ontouchmove = function (e) {
      if (pinch && e.touches.length === 2) { e.preventDefault(); setZoom(pinch.z * dist(e.touches) / pinch.d); }
    };
    map.ontouchend = function (e) { if (e.touches.length < 2) pinch = null; };

    var drag = null;
    stage.onpointerdown = function (e) {
      if (state.zoom <= 1.001) return;
      if (e.target.closest && e.target.closest('.ls-pin, .ls-me-pin')) return;
      drag = { x: e.clientX, y: e.clientY, px: state.panX, py: state.panY };
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
    };
    stage.onpointermove = function (e) {
      if (!drag) return;
      var lim = Math.round((state.zoom - 1) * 180);
      state.panX = Math.max(-lim, Math.min(lim, drag.px + e.clientX - drag.x));
      state.panY = Math.max(-lim, Math.min(lim, drag.py + e.clientY - drag.y));
      apply();
    };
    stage.onpointerup = function () { drag = null; };
    stage.onpointercancel = function () { drag = null; };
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
    var isNow = String(s.time) <= now && (i === view.length - 1 || String(view[i + 1].time) > now);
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
    dlg.innerHTML =
      '<div class="ls-dlg-head">' +
      '  <div class="ls-dlg-av' + (av ? '' : ' noimg') + '" style="' + avatarStyle(av, m.name) + '">' + (av ? '' : avatarText(m.name)) + '</div>' +
      '  <div class="ls-dlg-name">' + esc(m.name) + '<span class="ls-now-tag">此刻</span></div>' +
      '  <button type="button" class="ls-dlg-close" id="lsDlgClose" aria-label="关闭">×</button>' +
      '</div>' +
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
      tp.stations = stations; tp.updatedAt = Date.now(); tp.source = source;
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
    state.chat = chatInfoSync();
    state.group = null;
    state.activeId = '';
    ensureProfiles(sources());
    close();
    var panel = document.createElement('div');
    panel.id = 'life-schedule-panel';
    panel.innerHTML = '<div class="ls-shell"></div>';
    document.body.appendChild(panel);
    state.panel = panel;
    render();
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
        var p = state.profiles[state.chat.id];
        if (p && (p.name !== state.chat.name || p.avatar !== state.chat.avatar || p.persona !== state.chat.persona)) {
          p.name = state.chat.name; p.avatar = state.chat.avatar || ''; p.persona = state.chat.persona || '';
        }
      }
      save(); rerenderKeepScroll();
    });
  }
  function close() {
    if (state.panel) { state.panel.remove(); state.panel = null; }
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

  window.LifeSchedule = {
    open: open, close: close, rededuce: rededuce,
    toggleMe: toggleMe, VERSION: VERSION
  };
  window.openLifeSchedule = open;
  window.closeLifeSchedule = close;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook);
  else hook();
})();
