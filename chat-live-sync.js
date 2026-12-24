/* ==================================================================
 * chat-live-sync.js —— 让「顶部状态 / 生活日程」跟着聊天里角色说出口的实时地点走 v2.9.68
 *
 * 痛点：角色在聊天里说「在超市，补个冰箱」，顶栏状态却来自日程（在小馆子吃饭），
 *       日程页此刻也还是 19:55 小馆子 —— 三处说法互相打架。
 *
 * 做法：
 *   1. 监听聊天保存（包装 db.chats.put / bulkPut / add）+ 每 3.5 秒兜底轮询当前会话；
 *   2. 从最近 10 分钟内的 assistant 消息里提取「在 + 地点 + 在做什么」「刚到家」等实时位置；
 *   3. 写入本地实时状态 ovo330_chat_live_state_v1（55 分钟内有效）：
 *        · chat-status-sense.js 的 statusInfo() 优先读它 → 顶栏立刻变成「在超市，补个冰箱」（≤15 字）；
 *        · 同时把 ovo330_life_schedule_v1 里这个角色的「最新已过站点」替换成
 *          「超市·生鲜区 / 补个冰箱」（标记 __live），并广播 life-schedule:live 让打开中的日程面板重绘；
 *        · 日程的 senseBlock 也随之更新 → 之后 AI 自己也知道此刻在超市，不会再答「在小馆子」。
 *   4. 角色之后说到别的地点会覆盖旧 live 站点；跨天 / 用户重新推演过的新日程不强行覆盖。
 * ================================================================== */
(function () {
  'use strict';
  if (window.__chatLiveSyncLoaded) return;
  window.__chatLiveSyncLoaded = true;

  var V = '20261224a';
  var STORE_KEY = 'ovo330_chat_live_state_v1';
  var LIFE_KEY = 'ovo330_life_schedule_v1';
  var LIVE_MS = 55 * 60 * 1000;      // 实时状态有效期：55 分钟
  var SCAN_AGE_MS = 10 * 60 * 1000;  // 只认 10 分钟内的角色消息
  var MAX_SCAN = 14;
  var MAX_STATUS = 15;
  var POLL_MS = 3500;

  var state = { map: {}, hooked: false, busy: false };

  function now() { return Date.now(); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function hm(ts) { var d = new Date(ts || now()); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function dayKey(ts) { var d = new Date(ts || now()); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function clean(s) { return String(s == null ? '' : s).replace(/\u200b/g, '').replace(/[ \t]+/g, ' ').trim(); }
  function charLen(s) { return Array.from(String(s == null ? '' : s)).length; }
  function clip(s, max) {
    var a = Array.from(clean(s));
    if (a.length <= max) return a.join('');
    return a.slice(0, Math.max(0, max - 1)).join('').replace(/[，,。.、；;：:\s]+$/g, '') + '…';
  }
  function fnv(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return h >>> 0;
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------------- 地点词表 ---------------- */
  var PLACES = [
    '购物中心', '菜市场', '便利店', '咖啡馆', '咖啡店', '奶茶店', '甜品店', '面包店', '蛋糕店', '烧烤店', '火锅店',
    '小馆子', '图书馆', '自习室', '健身房', '体育馆', '游泳馆', '美术馆', '展览馆', '博物馆', '电影院', '电玩城',
    '工作室', '办公室', '会议室', '实验室', '教学楼', '宿舍楼', '办公楼', '停车场', '快递站', '火车站', '地铁站',
    '公交站', '飞机场', '洗手间', '卫生间', '洗漱间', '小卖部', '水果店', '理发店', '洗衣店', '照相馆', '花店',
    '动物园', '植物园', '游乐场', '篮球场', '足球场', '羽毛球场', '台球厅', '剧本杀', '桌游店', '按摩店', '足浴店',
    '茶馆', '茶楼', '小饭馆', '面馆', '饭馆', '酒馆', '拉面馆', '饺子馆', '包子铺', '早餐店', '小吃店', '药店',
    '药房', '医院', '诊所', '银行', '邮局', '派出所', '社区', '养老院', '幼儿园', '书店', '商场', '商店', '超市',
    '画室', '教室', '学校', '校园', '公司', '工厂', '车间', '食堂', '餐厅', '饭店', '影院', '剧院', '琴房',
    '宿舍', '卧室', '客厅', '书房', '厨房', '阳台', '浴室', '洗手台', '厕所', '厕所里', '老家', '酒店', '宾馆',
    '民宿', '网吧', '酒吧', '夜市', '集市', '广场', '公园', '操场', '球场', '泳池', '海滩', '沙滩', '海边', '湖边',
    '山上', '山顶', '田野', '乡村', '村里', '菜地', '果园', '农场', '车库', '地下室', '楼梯间', '走廊', '天台',
    '花园', '后院', '院子', '小区', '楼下', '楼上', '门口', '屋里', '家里', '店里', '学校', '医院', '机场',
    '车站', '码头', '地铁上', '公交上', '车上', '车里', '地铁', '公交', '出租车', '路上', '街上', '街上', '户外',
    '外面', '室内', '商场里', '家里', '房间', '大厅', '办公厅', '传达室', '保安亭', '加油站', '服务区', '候车室',
    '家具店', '家居店', '家居城', '杂货店', '五金店', '文具店', '眼镜店', '服装店', '鞋店', '干洗店', '宠物店',
    '宠物医院', '母婴店', '化妆品店', '美甲店', '健身房', '舞蹈室', '排练室', '录音棚', '摄影棚', '陶艺店',
    '家', '店', '院', '馆'
  ];
  var PLACE_SET = {}, PLACES_SORTED = [];
  (function () {
    for (var i = 0; i < PLACES.length; i++) { var p = PLACES[i]; if (p && !PLACE_SET[p]) { PLACE_SET[p] = 1; PLACES_SORTED.push(p); } }
    PLACES_SORTED.sort(function (a, b) { return b.length - a.length; });
  })();
  var STOP_GENERIC = {
    '这家店': 1, '那家店': 1, '哪家店': 1, '一家店': 1, '每家店': 1, '这个店': 1, '那个店': 1, '小店': 1,
    '店里': 1, '馆里': 1, '这家': 1, '那家': 1, '哪家': 1, '一家': 1, '整个店': 1, '整个场': 1,
    '广场舞': 1, '菜市': 1, '集市上': 1
  };
  var NORM_PLACE = {
    '家里': '家', '屋里': '家', '家中': '家', '房间里': '房间',
    '咖啡店': '咖啡馆', '小饭馆': '小馆子', '饭馆': '小馆子',
    '小卖部': '便利店', '杂货店': '便利店',
    '洗手间': '洗手间', '卫生间': '洗手间', '厕所里': '洗手间', '厕所': '洗手间', '洗漱间': '洗手间'
  };

  function matchPlacePrefix(rest, allowGeneric) {
    if (!rest) return null;
    for (var i = 0; i < PLACES_SORTED.length; i++) {
      var p = PLACES_SORTED[i];
      if (p.length < 2) continue; // 单字地名（家）单独判断
      if (rest.indexOf(p) !== 0) continue;
      // 「楼下便利店 / 楼上咖啡店」这类说法：让后半段店名一起成为地点，而不是只认「楼下」
      if ((p === '楼下' || p === '楼上') && /^(?:楼下|楼上)(?:的)?(?:便利店|超市|小店|咖啡|奶茶|花店|药店|书店|面包店|早餐店|水果店|商场|商店)/.test(rest)) continue;
      return { place: p, len: p.length };
    }
    if (rest.charAt(0) === '家') {
      var nx = rest.charAt(1);
      if (!nx || !/^[具政人族属常电务长教乡用装庭]/.test(nx)) return { place: '家', len: 1 };
    }
    if (!allowGeneric) return null;
    var m = rest.match(/^([\u4e00-\u9fa5]{1,4}(?:店|馆|室|场|院|房|楼|站|园|厅|市|司|校|区|吧|台|间|舍|堂|池|桥|湾|岛|港|滩|厂|局|所|亭|棚|苑))/);
    if (!m) return null;
    var cand = m[1];
    if (/的/.test(cand)) return null;
    if (STOP_GENERIC[cand]) return null;
    if (/^(这家|那家|哪家|一家|每家|每个|整个|这个|那个|哪个)/.test(cand)) return null;
    return { place: cand, len: cand.length };
  }

  function normPlace(p) {
    p = String(p || '');
    return NORM_PLACE[p] || p;
  }

  function looksQuestion(cl, punct) {
    if (punct && /[？?]/.test(punct)) return true;
    if (/(?:吗|么|呢吗|没有?)\s*$/.test(cl) && /吗|么/.test(cl)) return true;
    if (/(干嘛|干什么|做什么|去哪|在哪|哪儿|哪里|谁在|谁呀|谁啊|怎么了|怎么说)/.test(cl)) return true;
    return false;
  }
  function hasFuture(cl) {
    return /(明天|明早|明晚|后天|下周|下次|改天|等会|等下|待会|待会儿|一会儿|一会|回头|晚点|稍后|之后|过后|打算|准备|计划|想去|要去|想要去|要不要|如果|要是|万一|说不定|可能会|应该会|可能去|快到了?$)/.test(cl);
  }

  /* 在句子里找一个「在 + 地点」/「刚到家」匹配，返回 { place, rest, kind, noRest } */
  function findInClause(cl) {
    if (!cl) return null;
    for (var i = 0; i < cl.length; i++) {
      if (cl.charAt(i) !== '在') continue;
      if (i > 0) {
        var prev = cl.charAt(i - 1);
        if ('不没别未丢放落忘留搁停挂摆写记藏锁存储搁'.indexOf(prev) >= 0) continue;
      }
      var rest = cl.slice(i + 1).replace(/^\s+/, '');
      if (!rest) continue;
      // 「在回家的路上」固定说法
      var lm = rest.match(/^((?:回家|回去|上班|下班|去学校|去公司|回宿舍|出门|出去|赶路)的?路上)/);
      if (lm) return { place: '路上', rest: '', kind: 'zai', alias: lm[1] };
      var mp = matchPlacePrefix(rest, true);
      if (!mp) continue;
      return { place: mp.place, rest: rest.slice(mp.len), kind: 'zai' };
    }
    // 到达类：刚到家 / 到了超市了
    var am = cl.match(/(?:刚|刚刚|才|已经|总算)\s*(?:回到了?|到了?|来到了?|去了?|赶到)/);
    if (am) {
      var r = cl.slice(am.index + am[0].length).replace(/^\s+/, '');
      var ap = matchPlacePrefix(r, false);
      if (ap) return { place: ap.place, rest: '', kind: 'arrive', noRest: true };
    }
    var am2 = cl.match(/(?:回到了?|到了?|来到了?|去了?)/);
    if (am2) {
      var r2 = cl.slice(am2.index + am2[0].length).replace(/^\s+/, '');
      var ap2 = matchPlacePrefix(r2, false);
      if (ap2 && /^(?:了|啦|呢|哟|哦|呀|门口|外面|里面|里面了|了啦|$)/.test(r2.slice(ap2.len))) {
        return { place: ap2.place, rest: '', kind: 'arrive', noRest: true };
      }
    }
    return null;
  }

  function cleanDoing(rest) {
    var d = String(rest == null ? '' : rest).replace(/^[\s，,、:：~～…\-—]+/, '');
    d = d.replace(/^(里面|里|上面|上|边上|旁边|门口|这里|这儿|那边|那儿|呢|啦|啊|呀|了|嘛|哦|哟|的|着|已经|正在)+/, '');
    d = d.replace(/^[，,、\s]+/, '');
    if (!d) return '';
    d = d.split(/[。.!！?？~～…；;\n]/)[0].trim();
    d = d.replace(/(?:呢|啦|啊|呀|哦|哟|哈|嘛|吧|了)+$/g, '').trim();
    if (/^(?:吗|么|呢|啊|吧|哦|嘛)/.test(d)) return '';
    if (/^(?:去了|来了|到了)/.test(d)) return '';
    if (charLen(d) > 24) d = clip(d, 24);
    return d;
  }

  function areaFor(place, doing) {
    if (!/超市|便利店|菜市场|菜场|小卖部|商店|集市|水果店|商店/.test(place)) return '';
    if (/零食|薯片|糖|饼干|饮料|可乐|冰棍|雪糕/.test(doing)) return '零食区';
    if (/纸|洗衣|清洁|日用|牙膏|洗发|沐浴|垃圾袋|纸巾/.test(doing)) return '日用区';
    if (/菜|生鲜|水果|肉|鸡蛋|蛋|奶|鱼|虾|冰箱|补货|囤|买点东西|采购/.test(doing)) return '生鲜区';
    return '';
  }

  function buildLive(placeRaw, doing) {
    var place = normPlace(placeRaw);
    var d = clean(doing || '');
    var area = areaFor(place, d);
    var stationPlace = place + (area ? '·' + area : '');
    var mapLabel = place === '房间' ? '家' : place;
    var stationDoing = d || ('在' + place + '待着');
    var text = d ? ('在' + place + '，' + d) : ('在' + place);
    text = clip(text, MAX_STATUS);
    return { place: place, area: area, stationPlace: stationPlace, mapLabel: mapLabel, doing: d, stationDoing: stationDoing, text: text };
  }

  /* ---------------- 从一段文字里提取实时位置 ---------------- */
  function extractLive(text) {
    var raw = String(text == null ? '' : text);
    if (!raw || raw.length < 2) return null;
    if (raw.indexOf('在') < 0 && !/(刚|到了|回到家|回来了|到店|到家)/.test(raw)) return null;
    var s = raw.replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, ' ').replace(/[*_#>]+/g, '');
    // 去掉「名字：」这样的说话人前缀
    s = s.replace(/^[\s"'“”「」]*([\u4e00-\u9fa5A-Za-z0-9]{1,8})[：:]\s*/, function (m0, n) {
      return (/[在到去来回家]/.test(n) || /^我/.test(n)) ? m0 : '';
    });
    var parts = s.split(/([。！？!?\n；;]+)/);
    var best = null;
    for (var pi = 0; pi < parts.length; pi += 2) {
      var sent = clean(parts[pi]);
      var punct = parts[pi + 1] || '';
      if (!sent) continue;
      var clauses = sent.split(/[，,、]/);
      for (var ci = 0; ci < clauses.length; ci++) {
        var cl = clean(clauses[ci]);
        if (!cl) continue;
        if (looksQuestion(cl, punct)) continue;
        if (hasFuture(cl)) continue;
        var m = findInClause(cl);
        if (!m) continue;
        var doing = cleanDoing(m.rest);
        if (!doing && m.kind === 'zai' && !m.noRest && ci + 1 < clauses.length) {
          var nx = clean(clauses[ci + 1]);
          if (nx && !looksQuestion(nx, '') && !hasFuture(nx) && !findInClause(nx) &&
              !/[回去到来在]/.test(nx) && !/^(?:然后|接着|再|就|才|但是|不过|可是|只是)/.test(nx)) {
            doing = cleanDoing(nx);
          }
        }
        var live = buildLive(m.place, doing);
        if (m.alias) { live.stationDoing = m.alias; live.text = clip('在' + live.place, MAX_STATUS); }
        live.clause = cl;
        live.alias = m.alias || '';
        best = live;
      }
    }
    return best;
  }

  /* ---------------- 存取实时状态 ---------------- */
  function loadMap() {
    try { var o = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; }
  }
  function saveMap() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state.map)); } catch (e) {}
  }
  function get(chatId) {
    var e = state.map[String(chatId)];
    if (!e || !e.expireAt || now() > Number(e.expireAt)) return null;
    return e;
  }
  state.map = loadMap();

  /* 把 live 站点写进日程档案（替换最新已过站点；保留更早的历史与接下来的站点） */
  function applyLiveToSchedule(chat, entry, skipIfNewer) {
    if (!chat || chat.isGroup) return false;
    var raw;
    try { raw = JSON.parse(localStorage.getItem(LIFE_KEY) || '{}'); } catch (e) { return false; }
    if (!raw || typeof raw !== 'object' || !raw.profiles) return false;
    var profiles = raw.profiles;
    var p = profiles['ls_char:' + String(chat.id)] || (chat.name ? profiles['ls_char:' + chat.name] : null);
    if (!p || !Array.isArray(p.stations) || !p.stations.length) return false;
    var today = dayKey();
    if (p.day && p.day !== today) return false;
    if (p.__liveTag === entry.tag) return false;
    // 用户在消息之后重新推演过：尊重新日程（首次从未成功写入过时，晚生成的档案仍要补上）
    if (skipIfNewer !== false && p.updatedAt && Number(p.updatedAt) > Number(entry.at) + 800) return false;

    var nowT = hm();
    var liveTime = entry.time || hm(entry.at);
    if (liveTime > nowT) liveTime = nowT;

    var st = p.stations.slice();
    var oldLive = null, hadLive = false;
    st = st.filter(function (s) {
      if (s && s.__live) { hadLive = true; oldLive = oldLive || s; return false; }
      return true;
    });
    var base = null;
    if (hadLive) {
      // 之前已经用实时位置替代过：这次只替换旧 live，不再继续吃掉历史站点；
      // 但旧 live 之后若有普通站点已经到点，它同样被实时位置覆盖
      var oldT = (oldLive && oldLive.time) ? String(oldLive.time) : liveTime;
      st = st.filter(function (s) {
        var t = String((s && s.time) || '');
        return !(t > oldT && t <= nowT);
      });
      base = oldLive;
    } else {
      // 第一次替代：把最新已过的普通站点（例如「19:55 小馆子」）换成此刻的「超市」
      var lastIdx = -1;
      st.forEach(function (s, i) { if (s && String(s.time || '') <= nowT) lastIdx = i; });
      base = lastIdx >= 0 ? st.splice(lastIdx, 1)[0] : null;
    }

    var x, y;
    if (base && typeof base.x === 'number' && typeof base.y === 'number') {
      var h = fnv(entry.place + '|' + entry.tag);
      x = clamp(base.x + ((h % 9) - 4), 8, 92);
      y = clamp(base.y + (((h >> 4) % 9) - 4), 10, 90);
    } else {
      var h2 = fnv(entry.place || 'x');
      x = 16 + (h2 % 64);
      y = 24 + ((h2 >> 5) % 50);
    }
    var ns = {
      id: 'ls_live_' + now().toString(36) + Math.floor(Math.random() * 1e4).toString(36),
      time: liveTime,
      place: entry.stationPlace,
      map: entry.mapLabel,
      doing: entry.stationDoing,
      thought: '',
      x: Math.round(x),
      y: Math.round(y),
      __live: true,
      __tag: entry.tag
    };
    st.push(ns);
    st.sort(function (a, b) { return String((a && a.time) || '').localeCompare(String((b && b.time) || '')); });
    p.stations = st;
    p.__liveTag = entry.tag;
    try { localStorage.setItem(LIFE_KEY, JSON.stringify(raw)); } catch (e) { return false; }
    try { window.dispatchEvent(new CustomEvent('life-schedule:live', { detail: { chatId: entry.chatId, tag: entry.tag } })); } catch (e2) {}
    return true;
  }

  function refreshStatusSoon() {
    var run = function () {
      try {
        if (window.chatStatusSense) {
          if (typeof window.chatStatusSense.invalidate === 'function') window.chatStatusSense.invalidate();
          if (typeof window.chatStatusSense.refresh === 'function') window.chatStatusSense.refresh();
        }
      } catch (e) {}
    };
    setTimeout(run, 90);
    setTimeout(run, 700);
  }

  function applyLive(chat, info, meta) {
    if (!chat || chat.isGroup) return false;
    var id = String(chat.id);
    var prev = state.map[id];
    if (prev && prev.msgKey && meta && meta.key && prev.msgKey === meta.key) return false;
    var at = now();
    var effTs = meta && meta.effTs ? Number(meta.effTs) : 0;
    var entry = {
      chatId: id, name: chat.name || '',
      place: info.place, area: info.area,
      stationPlace: info.stationPlace, mapLabel: info.mapLabel,
      doing: info.doing, stationDoing: info.stationDoing,
      text: info.text,
      at: at, expireAt: at + LIVE_MS,
      time: hm(effTs || at),
      msgTs: effTs || at, msgKey: (meta && meta.key) || ''
    };
    entry.tag = 'live_' + at.toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    state.map[id] = entry;
    saveMap();
    try {
      if (applyLiveToSchedule(chat, entry, true)) { entry.applied = true; saveMap(); }
    } catch (e) {}
    refreshStatusSoon();
    try { window.dispatchEvent(new CustomEvent('chat-live-sync', { detail: { chatId: id, entry: entry } })); } catch (e2) {}
    return true;
  }

  /* ---------------- 扫描一条聊天里的新消息 ---------------- */
  function inspectChat(chat) {
    try {
      if (!chat || chat.isGroup) return false;
      var hist = Array.isArray(chat.history) ? chat.history : [];
      if (!hist.length) return false;
      var id = String(chat.id);
      var prev = state.map[id];
      var prevKey = prev && prev.msgKey ? String(prev.msgKey) : '';
      var prevTs = prev && prev.msgTs ? Number(prev.msgTs) : 0;
      var cutoff = now() - SCAN_AGE_MS;
      var scanned = 0;
      for (var i = hist.length - 1; i >= 0 && scanned < MAX_SCAN; i--) {
        var m = hist[i];
        if (!m) continue;
        var ts = Number(m.timestamp || 0);
        var effTs = ts > 1e12 ? ts : 0;
        var content = typeof m.content === 'string' ? m.content : '';
        if (!effTs) {
          // 没有可靠时间戳时只认最后 4 条，避免把很久以前的话当成此刻
          if (i < hist.length - 4) break;
        } else if (effTs < cutoff) {
          break;
        }
        var key = effTs ? ('t' + effTs + '_' + fnv(content.slice(0, 40))) : ('p' + i + '_' + fnv(content.slice(0, 60)));
        if (prevKey && key === prevKey) break;
        if (effTs && prevTs && effTs <= prevTs && prevKey) break;
        if (m.role !== 'assistant') continue;
        if (!content || content.length < 2) continue;
        if (m.isHidden) continue;
        scanned++;
        var info = extractLive(content);
        if (info) {
          if (prevKey && key === prevKey) return false;
          return applyLive(chat, info, { key: key, effTs: effTs });
        }
      }
      return false;
    } catch (e) { return false; }
  }

  /* ---------------- 让日程档案在晚生成时也补上实时站点 ---------------- */
  function ensureSchedules() {
    var liveList = [];
    Object.keys(state.map).forEach(function (id) {
      var e = state.map[id];
      if (e && e.expireAt && now() <= Number(e.expireAt)) liveList.push(e);
      else if (e) { delete state.map[id]; }
    });
    if (!liveList.length) return;
    liveList.forEach(function (e) {
      try {
        if (applyLiveToSchedule({ id: e.chatId, name: e.name, isGroup: false }, e, !!e.applied)) {
          e.applied = true; saveMap();
        }
      } catch (err) {}
    });
  }

  function activeChatId() {
    try {
      var id = window.roleTimeSense && window.roleTimeSense._state && window.roleTimeSense._state.activeChatId;
      if (id != null && id !== '') return id;
    } catch (e) {}
    return null;
  }

  function poll() {
    if (state.busy) return;
    state.busy = true;
    var done = function () { state.busy = false; };
    try {
      ensureSchedules();
      if (!window.db || !window.db.chats) { done(); return; }
      var id = activeChatId();
      if (id == null) { done(); return; }
      var p = window.db.chats.get(id);
      Promise.resolve(p).then(function (c) {
        if (!c) {
          return window.db.chats.toArray().then(function (all) {
            var hit = (all || []).filter(function (x) { return String(x.id) === String(id); })[0];
            if (hit) inspectChat(hit);
          });
        }
        inspectChat(c);
      }).catch(function () {}).then(done, done);
    } catch (e) { done(); }
  }

  function hookDb() {
    try {
      var db = window.db;
      if (!db || !db.chats) return false;
      var tbl = db.chats;
      if (tbl.__clsHooked) return true;
      ['put', 'bulkPut', 'add'].forEach(function (fn) {
        var orig = tbl[fn];
        if (typeof orig !== 'function') return;
        tbl[fn] = function (data) {
          var ret = orig.apply(this, arguments);
          try {
            if (fn === 'bulkPut') {
              if (Array.isArray(data)) data.forEach(function (c) { inspectChat(c); });
              else if (data) inspectChat(data);
            } else if (data) {
              inspectChat(data);
            }
          } catch (e) {}
          return ret;
        };
      });
      tbl.__clsHooked = true;
      return true;
    } catch (e) { return false; }
  }

  function boot() {
    hookDb();
    setTimeout(poll, 500);
    setInterval(function () {
      try { if (!hookDb()) return; } catch (e) {}
      poll();
    }, POLL_MS);
    // 标题变化（切会话）时尽快扫一次
    try {
      var title = document.getElementById('chat-header-title');
      if (title && window.MutationObserver) {
        new MutationObserver(function () { setTimeout(poll, 350); }).observe(title, { childList: true, characterData: true, subtree: true });
      }
    } catch (e) {}
    document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(poll, 300); });
  }

  // 钩子越早越好（不等 DOMContentLoaded）
  var hookedNow = hookDb();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  if (!hookedNow) setTimeout(function () { hookDb(); }, 1200);

  window.ChatLiveSync = {
    VERSION: V,
    STORE_KEY: STORE_KEY,
    LIFE_KEY: LIFE_KEY,
    LIVE_MS: LIVE_MS,
    get: get,
    extract: extractLive,
    inspectChat: inspectChat,
    applyLive: applyLive,
    poll: poll,
    _state: state,
    _ensure: ensureSchedules
  };
})();
