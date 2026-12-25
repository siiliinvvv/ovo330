/* memory-table.js — v2.9.65
 * 「长期记忆」页：结构化记忆表格 + 每会话/角色专属板块。
 *  1. 每个记忆归属角色（私聊=该会话角色，群聊=各成员）一个独立板块，板块头显示头像/名字/条数/最近更新；
 *  2. 每条记忆拆成五列展示：人物 / 地点 / 事情 / 收获 / 心情（外加 时间、操作）；
 *  3. 本地规则即时解析；若配置了主 API，后台用 AI 精修五列（结果缓存本机，可一键开关）；
 *  4. 直接转换混淆 script.js 生成的 .favorite-item-card，完整保留 .edit-memory-btn /
 *     .delete-memory-btn 与 data-* 属性，编辑、删除、精炼、总结、滚动懒加载继续生效。
 */
(function () {
  var CONTAINER = 'memory-list-container';
  var WRAP = 'mt-wrap';
  var CACHE_KEY = 'ovo330_mem_struct_v3';
  var PREF_KEY = 'ovo330_mem_ai_pref';
  var MAX_CACHE = 4000;

  var ui = { q: '', desc: true };
  var seq = 0;
  var cache = loadCache();
  var castCache = [];
  var castLoading = false;
  var ai = {
    on: loadPref(),
    running: false,
    queue: [],
    done: 0,
    fails: 0,
    unavailable: false,
    cfg: null,
    cfgTried: false
  };

  /* ---------------- 基础工具 ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/\r/g, '')
      .replace(/\u00a0/g, ' ')
      .replace(/[ \t\u3000]+/g, ' ')
      .replace(/^\s*(?:[-*•·]|\d+[.、)）])\s*/gm, '')
      .trim();
  }
  function stripPunct(s) {
    return String(s == null ? '' : s).replace(/^[\s，,。；;、：:]+|[\s，,。；;、：:]+$/g, '');
  }
  function uniq(arr) {
    var out = [], seen = {};
    (arr || []).forEach(function (x) {
      x = String(x == null ? '' : x).trim();
      if (x && !seen[x]) { seen[x] = 1; out.push(x); }
    });
    return out;
  }
  function truncate(s, n) {
    s = String(s == null ? '' : s);
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }
  function shortDate(str) {
    var m = String(str || '').match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/);
    if (!m) return String(str || '').slice(0, 16);
    return m[2] + '-' + m[3] + ' ' + m[4] + ':' + m[5];
  }
  function hashStr(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }
  function structKey(authorId, ts, raw) {
    return String(authorId || '') + '|' + String(ts || '') + '|' + hashStr(String(raw || ''));
  }

  /* ---------------- 本地缓存 / 偏好 ---------------- */
  function loadCache() {
    try {
      var o = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
      return o && typeof o === 'object' ? o : {};
    } catch (e) { return {}; }
  }
  function saveCache(key, val) {
    cache[key] = val;
    try {
      var keys = Object.keys(cache);
      if (keys.length > MAX_CACHE) {
        // 超出上限时丢弃最早写入的一批
        keys.slice(0, keys.length - MAX_CACHE + 500).forEach(function (k) { delete cache[k]; });
      }
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch (e) {}
  }
  function dropCache(key) {
    delete cache[key];
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch (e) {}
  }
  function loadPref() {
    try {
      var v = localStorage.getItem(PREF_KEY);
      return v === null ? true : v === '1';
    } catch (e) { return true; }
  }

  /* ---------------- 五维解析：本地规则 ---------------- */
  var MOOD_WORDS = [
    '开心', '高兴', '快乐', '愉快', '兴奋', '激动', '感动', '幸福', '甜蜜', '满足', '满意', '安心', '放心',
    '放松', '舒服', '温暖', '惊喜', '期待', '好奇', '骄傲', '害羞', '羞涩', '心动', '难过', '伤心', '悲伤',
    '委屈', '失落', '沮丧', '低落', '孤独', '寂寞', '生气', '愤怒', '恼火', '烦躁', '郁闷', '焦虑', '紧张',
    '害怕', '恐惧', '担心', '不安', '尴尬', '无奈', '疲惫', '好累', '很累', '无聊', '后悔', '愧疚', '心疼',
    '崩溃', '震惊', '惊讶', '吃醋', '嫉妒', '担忧', '欣慰', '踏实', '治愈', '雀跃', '心酸', '不舍', '怀念',
    '感激', '感谢', '平静', '轻松', '惬意', '愉悦', '复杂', '慌乱', '心安', '甜美', '酸涩', '苦涩', '欣喜',
    '雀跃', '惊慌', '惶恐', '庆幸', '释然', '愧疚', '自责', '得意', '满足感', '幸福感', '心跳加速', '脸红',
    '成就感', '安全感', '归属感', '挫败感', '失落感', '疲惫感', '困惑', '迷茫', '忐忑', '慌张', '无语', '心累',
    '动容', '痛快', '爽快', '自在', '温馨', '暖意', '欣慰', '庆幸', '心疼', '甜滋滋', '美滋滋', '乐滋滋'
  ];
  var MOOD_RE = new RegExp(MOOD_WORDS.join('|'));
  var MOOD_EXTRA_RE = /被(?:嫌|骂|凶|误会|冤枉|批评|夸|表扬|感谢|拒绝|放鸽子|忽略|冷落)/;

  var GAIN_RE = /(得到|获得|收到|拿到|学会|学到|买[到了]?|拥有|收获|赚[到了]?|送[给了]?|赠|奖励|表扬|夸奖|认可|答应|承诺|约定|建议|提醒|启示|教训|明白|意识到|发现|决定|记下|知道了|祝福|礼物|红包|升职|加薪|通过|考了|借到|换到|领到|奖|获赠|受赠|救|帮了|发了?(?:夜宵|红包|工资|奖金|福利|零食|奶茶|礼物|奖品|纪念品|水果|衣服|装备|花|书|糖))/;

  var PLACE_LIST = [
    '公司', '办公室', '工作室', '家里', '家中', '老家', '家乡', '房间', '卧室', '客厅', '厨房', '阳台', '卫生间',
    '浴室', '学校', '教室', '操场', '宿舍', '图书馆', '咖啡馆', '咖啡厅', '餐厅', '饭店', '食堂', '商场', '超市',
    '便利店', '书店', '公园', '游乐场', '动物园', '海边', '沙滩', '山顶', '山上', '电影院', '影院', '医院', '诊所',
    '健身房', '地铁站', '车站', '公交站', '机场', '酒店', '宾馆', '酒吧', '网吧', 'KTV', '实验室', '会议室', '走廊',
    '楼下', '楼上', '小区', '街道', '街上', '路上', '店里', '城市', '小镇', '村庄', '教学楼', '宿舍楼', '河边', '湖边',
    '江边', '广场', '天台', '屋顶', '花园', '院子', '车库', '停车场', '游乐园', '博物馆', '美术馆', '展览馆', '体育馆',
    '游泳馆', '球场', '奶茶店', '甜品店', '面包店', '花店', '药店', '银行', '邮局', '理发店', '美容院', '夜市', '集市',
    '菜市场', '农场', '牧场', '森林', '树林', '草地', '山坡', '田野', '舞台', '后台', '大厅', '前台', '码头', '车站',
    '画室', '琴房', '舞蹈室', '练习室', '排练室', '录音棚', '摄影棚', '咖啡店', '茶馆', '茶楼', '火锅店', '烧烤店',
    '小吃店', '面馆', '早餐店', '书吧', '网咖', '电玩城', '桌游店', '宠物店', '礼堂', '教堂', '寺庙', '古镇', '港口',
    '高铁站', '火车站', '汽车站', '楼梯间', '电梯', '阁楼', '地下室', '仓库', '工厂', '车间', '工地', '片场', '化妆间',
    '更衣室', '休息室', '茶水间', '自习室', '阅览室', '机房', '画廊', '展厅', '猫咖', '狗咖', '楼顶', '沙滩', '海岛'
  ];
  var BAD_PLACE = { '大家': 1, '国家': 1, '专家': 1, '画家': 1, '作家': 1, '玩家': 1, '商家': 1, '店家': 1, '人家': 1, '家伙': 1, '家人': 1, '家庭': 1, '家族': 1, '家具': 1, '家长': 1, '家乡': 1, '家电': 1, '家装': 1, '家务': 1, '老家': 0 };
  var PLACE_SUFFIX = PLACE_LIST.concat(['家']).filter(function (x, i, a) { return a.indexOf(x) === i; }).sort(function (a, b) { return b.length - a.length; }).join('|');
  var PLACE_RE = new RegExp('(?:在|去|到|回|来到|回到|路过|待在|住在|留在|走进|坐在|前往|抵达|离开|位于)([\\u4e00-\\u9fa5A-Za-z0-9]{0,7}?(?:' + PLACE_SUFFIX + '))', 'g');
  var BARE_PLACE_RE = new RegExp('(' + PLACE_LIST.slice().sort(function (a, b) { return b.length - a.length; }).join('|') + ')', 'g');

  var PERSON_WORDS = [
    '用户', '对方', '妈妈', '爸爸', '母亲', '父亲', '哥哥', '姐姐', '弟弟', '妹妹', '爷爷', '奶奶', '外婆', '外公',
    '朋友', '闺蜜', '兄弟', '同学', '同事', '老板', '上司', '老师', '室友', '邻居', '男朋友', '女朋友', '男友',
    '女友', '恋人', '老公', '老婆', '前任', '家人', '父母', '孩子', '儿子', '女儿', '客人', '顾客', '店员', '医生',
    '护士', '司机', '粉丝', '偶像', '学长', '学姐', '学妹', '学弟', '队长', '同桌', '搭档', '伙伴', '陌生人', '网友',
    '群友', '助理', '秘书', '教练', '师父', '师傅', '徒弟', '学生', '家长'
  ];
  var PERSON_LEAD_RE = /(?:和|跟|与|同|对|向|给|被|让|找|约|陪|帮|邀请|遇见|遇到|认识|见到|见了|抱着|牵着|拉着|亲了|救了)([\u4e00-\u9fa5]{2,3})(?=一起|说|聊|去|吃|看|玩|见面|约会|吵架|和好|打|送|买|回家|散步|喝|逛|笑|哭|问|答|道|点头|摇头|打电话|发消息|分享|告别|拥抱|牵|亲|坐下|站|走|跑|帮|做|写|读|唱|跳|睡|醒|等|要|想|觉得)/g;
  var NAME_STOP_CHAR = /[我你他她它们的地得了着过是在有没不很太就都也又还会能要想觉得感到因为所以但是如果然后现在今天昨天明天刚才已经正在这那哪谁什么怎么为什么里上下中前后内外大小多少几]/;

  function isLikelyName(n) {
    if (!n || n.length < 2 || n.length > 3) return false;
    if (PERSON_WORDS.indexOf(n) >= 0) return false;
    if (NAME_STOP_CHAR.test(n)) return false;
    return true;
  }

  function cleanPlace(p) {
    p = String(p || '').trim();
    p = p.replace(/^(?:的|了|一趟|趟|一个|个|一家|一间|间|一座|座|一条|条|一次|次|一片|片|一|这|那|某)/, '');
    var s = p.replace(/(?:里|中|内)$/, '');
    if (s === '家') return '家';
    if (s.length >= 2) p = s;
    else if (p.length < 2) return '';
    if (BAD_PLACE[p]) return '';
    return p;
  }

  function extractPlaces(c) {
    var out = [], m;
    PLACE_RE.lastIndex = 0;
    while ((m = PLACE_RE.exec(c)) !== null) {
      var p = cleanPlace(m[1]);
      if (p) out.push(p);
    }
    BARE_PLACE_RE.lastIndex = 0;
    while ((m = BARE_PLACE_RE.exec(c)) !== null) {
      var b = cleanPlace(m[1]);
      if (b) out.push(b);
    }
    return out;
  }

  function getCast(owner) {
    var arr = (castCache || []).concat([owner]);
    return uniq(arr).filter(function (n) { return n && n.length >= 2 && n !== '用户' && n !== '我'; });
  }

  function extractPersons(c, cast) {
    var out = [];
    (cast || []).forEach(function (n) { if (n && c.indexOf(n) >= 0) out.push(n); });
    PERSON_WORDS.forEach(function (w) { if (c.indexOf(w) >= 0) out.push(w); });
    var m;
    PERSON_LEAD_RE.lastIndex = 0;
    while ((m = PERSON_LEAD_RE.exec(c)) !== null) {
      if (isLikelyName(m[1])) out.push(m[1]);
    }
    return out;
  }

  function cleanSubject(s) {
    return String(s || '').replace(/^(?:我|用户|他|她|对方|TA|ta|这让我|让我感到|让我|使得|使|令|让)\s*/, '').trim();
  }
  function cleanMood(s) {
    var t = stripPunct(cleanSubject(s)).replace(/^(?:觉得|感到|感觉|心里|内心|有些|有点|很|非常|特别|稍微|略|最)\s*/, '');
    var found = MOOD_WORDS.filter(function (w) { return t.indexOf(w) >= 0; })
      .sort(function (a, b) { return b.length - a.length; });
    var out = [], seen = {};
    found.forEach(function (w) {
      if (seen[w]) return;
      // 跳过已被更长情绪词包含的短词（如「安全感」与「安心」无包含，但「开心」与「心」不冲突）
      for (var i = 0; i < out.length; i++) if (out[i].indexOf(w) >= 0) return;
      seen[w] = 1; out.push(w);
    });
    if (out.length) return out.join('、');
    return truncate(t, 12) || s;
  }
  function cleanGain(s) {
    var t = cleanSubject(s).replace(/^(?:还|又|也|并且|最后|于是|然后|同时|另外)\s*/, '');
    return t || s;
  }

  function heuristic(raw, owner) {
    var text = norm(raw);
    var out = { who: [], where: [], what: [], gain: [], mood: [] };
    if (!text) return { who: [], where: [], what: '', gain: [], mood: [] };
    var cast = getCast(owner);
    var clauses = text.split(/[。！？!?；;\n]+/).reduce(function (acc, sent) {
      sent.split(/[，,]+/).forEach(function (c) { c = stripPunct(c); if (c) acc.push(c); });
      return acc;
    }, []);

    clauses.forEach(function (c) {
      // 地点：任何分句都尝试抽取
      var places = extractPlaces(c);
      places.forEach(function (p) { out.where.push(p); });
      // 人物
      extractPersons(c, cast).forEach(function (p) { out.who.push(p); });

      // 心情
      if (MOOD_RE.test(c) || MOOD_EXTRA_RE.test(c)) {
        out.mood.push(cleanMood(c));
        // 同时含明显动作的长分句，也保留为「事情」
        if (c.length > 10 && /[去到了见吃买送说聊玩做看听写打跑走开回给拿找带学住坐站笑哭抱亲牵拍发收遇约陪帮]/.test(c)) {
          out.what.push(c);
        }
        return;
      }
      // 收获
      if (GAIN_RE.test(c)) {
        out.gain.push(cleanGain(c));
        return;
      }
      // 纯地点分句（去掉地点后没有别的动作）
      var rest = c;
      places.forEach(function (p) {
        rest = rest.replace(new RegExp('(?:在|去|到|回|来到|回到|路过|待在|住在|留在|走进|坐在|前往|抵达|离开|位于)?[\\u4e00-\\u9fa5]{0,4}?' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:里|中|内|了)?'), '');
      });
      rest = stripPunct(rest.replace(/^(?:我|用户|他|她|对方|TA|ta|和|与|跟|同)+/, '').replace(/(?:一起|见面|碰面|约会|待着|呆着|玩|逛|休息|等)+$/, ''));
      if (places.length && rest.length < 2) return;
      out.what.push(c);
    });

    var res = {
      who: uniq(out.who),
      where: uniq(out.where.map(cleanPlace).filter(Boolean)),
      what: uniq(out.what).join('，'),
      gain: uniq(out.gain),
      mood: uniq(out.mood)
    };
    if (!res.who.length) {
      res.who = [/用户|对方|[他她]/.test(text) ? '用户' : owner].filter(Boolean);
    }
    if (!res.what) res.what = text;
    return res;
  }

  /* ---------------- 五维渲染 ---------------- */
  function toArr(v) {
    if (Array.isArray(v)) return uniq(v.map(stripPunct).filter(Boolean));
    var s = stripPunct(String(v == null ? '' : v));
    if (!s || s === '—' || s === '-' || s === '无' || s === '暂无' || s === '未知') return [];
    return uniq(s.split(/[、,，;；\/|]+/).map(stripPunct).filter(Boolean));
  }
  function fillChips(td, arr) {
    var body = td.querySelector('.mt-cell-body');
    if (!body) return;
    if (!arr.length) {
      body.innerHTML = '<span class="mt-dash">—</span>';
      return;
    }
    body.innerHTML = arr.map(function (x) {
      return '<span class="mt-chip" title="' + esc(x) + '">' + esc(truncate(x, 14)) + '</span>';
    }).join('');
  }
  /* 表格内「事情」概括：保留完整事件句，最多 24 字（超出截断加省略号）；
     完整内容保留在浮窗里（tr._whatFull / tr._raw） */
  function briefWhat(what, raw) {
    var t = stripPunct(norm(what || raw || '')).replace(/[“”"「」『』]/g, '');
    if (!t) return '';
    var first = t.split(/[；;。！？!?\n]/)[0] || t;
    first = stripPunct(first);
    var chars = Array.from(first);
    if (chars.length > 24) chars = chars.slice(0, 23).concat('…');
    return chars.join('');
  }

  function renderStruct(tr, s, raw, owner) {
    s = s || {};
    tr._s = s;
    var who = toArr(s.who), where = toArr(s.where), gain = toArr(s.gain), mood = toArr(s.mood);
    var what = stripPunct(String(s.what || ''));
    if (what === '—' || what === '-') what = '';
    if (!what) what = raw;

    var tdWho = tr.querySelector('.mt-c-who');
    var tdWhere = tr.querySelector('.mt-c-where');
    var tdWhat = tr.querySelector('.mt-c-what');
    var tdGain = tr.querySelector('.mt-c-gain');
    var tdMood = tr.querySelector('.mt-c-mood');
    if (tdWho) fillChips(tdWho, who);
    if (tdWhere) fillChips(tdWhere, where);
    if (tdGain) fillChips(tdGain, gain);
    if (tdMood) fillChips(tdMood, mood);
    if (tdWhat) {
      var w = tdWhat.querySelector('.mt-what');
      if (w) {
        // v2.9.66：表格里只放概括性的短句，完整内容点开浮窗查看
        w.textContent = briefWhat(what, raw);
        w.title = '点击查看完整记忆';
      }
      tr._whatFull = what;
      tr._raw = raw;
    }
    var date = tr.getAttribute('data-date') || '';
    tr.setAttribute('data-text', [who.join(' '), where.join(' '), what, gain.join(' '), mood.join(' '), raw, owner, date].join(' ').toLowerCase());
  }

  /* ---------------- 记忆详情浮窗（点击「事情」查看完整内容） ---------------- */
  var detailEl = null;
  function closeDetail() {
    if (detailEl && detailEl.parentNode) detailEl.parentNode.removeChild(detailEl);
    detailEl = null;
  }
  function detailRow(label, cls, vals, emptyText) {
    var arr = vals || [];
    var body;
    if (!arr.length) {
      body = '<span class="mt-detail-dash">' + esc(emptyText || '—') + '</span>';
    } else if (cls === 'what') {
      body = '<div class="mt-detail-what">' + esc(arr[0]) + '</div>';
    } else {
      body = '<div class="mt-detail-chips">' + arr.map(function (x) {
        return '<span class="mt-detail-chip ' + esc(cls) + '">' + esc(x) + '</span>';
      }).join('') + '</div>';
    }
    return '<div class="mt-detail-row"><div class="mt-detail-k">' + esc(label) + '</div><div class="mt-detail-v">' + body + '</div></div>';
  }
  function openDetail(tr) {
    if (!tr) return;
    closeDetail();
    var owner = tr.getAttribute('data-owner') || tr._owner || '角色';
    var date = tr.getAttribute('data-date') || '';
    var raw = tr._raw || tr.getAttribute('data-raw') || '';
    var s = tr._s;
    if (!s) { try { s = heuristic(raw, owner); } catch (e) { s = {}; } }
    s = s || {};
    var who = toArr(s.who), where = toArr(s.where), gain = toArr(s.gain), mood = toArr(s.mood);
    var whatFull = stripPunct(String(s.what || ''));
    if (!whatFull || whatFull === '—' || whatFull === '-') whatFull = raw;
    if (!whatFull) whatFull = tr._whatFull || '';

    var mask = document.createElement('div');
    mask.className = 'mt-detail-mask';
    mask.setAttribute('role', 'presentation');
    mask.innerHTML =
      '<div class="mt-detail" role="dialog" aria-modal="true" aria-label="记忆详情">' +
        '<div class="mt-detail-head">' +
          '<div class="mt-detail-title"><span class="mt-detail-owner">' + esc(owner) + '</span><span class="mt-detail-tag">记忆详情</span></div>' +
          '<button type="button" class="mt-detail-close" aria-label="关闭">×</button>' +
        '</div>' +
        (date ? '<div class="mt-detail-time">' + esc(date) + '</div>' : '') +
        '<div class="mt-detail-sec">' +
          '<div class="mt-detail-sec-t">完整记忆</div>' +
          '<div class="mt-detail-raw">' + esc(raw || whatFull) + '</div>' +
        '</div>' +
        '<div class="mt-detail-sec">' +
          '<div class="mt-detail-sec-t">五维结构</div>' +
          '<div class="mt-detail-grid">' +
            detailRow('人物', 'who', who) +
            detailRow('地点', 'where', where) +
            detailRow('事情', 'what', whatFull ? [whatFull] : []) +
            detailRow('收获', 'gain', gain) +
            detailRow('心情', 'mood', mood) +
          '</div>' +
        '</div>' +
        '<div class="mt-detail-foot"><button type="button" class="mt-reparse-btn">↻ 重新解析这条记忆</button></div>' +
      '</div>';
    document.body.appendChild(mask);
    detailEl = mask;
    var reparseBtn = mask.querySelector('.mt-reparse-btn');
    if (reparseBtn) reparseBtn.addEventListener('click', function () {
      try { dropCache(tr._key); } catch (e) {}
      ai.on = true; ai.unavailable = false; ai.fails = 0; ai.cfgTried = false; ai.cfg = null;
      try { localStorage.setItem(PREF_KEY, '1'); } catch (e) {}
      tr.setAttribute('data-ai', '0');
      renderStruct(tr, heuristic(raw, owner), raw, owner);
      enqueueRow(tr);
      updateAIStatus();
      closeDetail();
      applyFilter();
    });
    var closeBtn = mask.querySelector('.mt-detail-close');
    if (closeBtn) closeBtn.addEventListener('click', closeDetail);
    mask.addEventListener('click', function (e) { if (e.target === mask) closeDetail(); });
    var keyHandler = function (e) {
      if (e.key === 'Escape') { closeDetail(); document.removeEventListener('keydown', keyHandler); }
    };
    document.addEventListener('keydown', keyHandler);
  }
  function installDetailEvents() {
    if (window.__mtDetailBound) return;
    window.__mtDetailBound = true;
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.classList && t.classList.contains('mt-detail-close')) { closeDetail(); return; }
      if (t === detailEl) { closeDetail(); return; }
      if (!t || typeof t.closest !== 'function') return;
      var cell = t.closest('#mt-boards td.mt-c-what');
      if (!cell) return;
      if (t.closest('.memory-action-btn')) return;
      var row = cell.closest('tr.mt-row');
      if (row) openDetail(row);
    }, true);
  }

  /* ---------------- 板块与表格骨架 ---------------- */
  function wrapEl() {
    var c = document.getElementById(CONTAINER);
    return c ? c.querySelector('#' + WRAP) : null;
  }
  function boardsEl() {
    var w = wrapEl();
    return w ? w.querySelector('#mt-boards') : null;
  }
  function findBoard(key) {
    var boards = boardsEl();
    if (!boards) return null;
    var list = boards.querySelectorAll(':scope > .mt-board');
    for (var i = 0; i < list.length; i++) {
      if (list[i].getAttribute('data-author-key') === key) return list[i];
    }
    return null;
  }

  function buildWrap() {
    var c = document.getElementById(CONTAINER);
    if (!c) return null;
    var exist = wrapEl();
    if (exist) return exist;
    var wrap = document.createElement('div');
    wrap.id = WRAP;
    wrap.className = 'mt-wrap';
    wrap.innerHTML =
      '<div class="mt-toolbar">' +
        '<div class="mt-heading"><span class="mt-title">记忆表格</span><span class="mt-count" id="mt-count">0 条</span></div>' +
        '<div class="mt-controls">' +
          '<input type="search" id="mt-search" class="mt-search" placeholder="搜索人物 / 地点 / 事情 / 收获 / 心情…">' +
          '<button type="button" id="mt-sort" class="mt-sort" title="切换时间排序">最新 ▾</button>' +
          '<button type="button" id="mt-ai-btn" class="mt-ai-btn" title="用主 API 把每条记忆拆成 人物/地点/事情/收获/心情 五列（结果缓存在本机，可随时关闭）">AI 精修 开</button>' +
        '</div>' +
        '<div class="mt-hint">每个会话 / 角色一个专属板块 · 每行按「人物 · 地点 · 事情 · 收获 · 心情」结构化展示 · 点「事情」看完整记忆</div>' +
      '</div>' +
      '<div class="mt-boards" id="mt-boards"></div>';
    c.appendChild(wrap);

    var search = wrap.querySelector('#mt-search');
    var sort = wrap.querySelector('#mt-sort');
    var aiBtn = wrap.querySelector('#mt-ai-btn');
    search.addEventListener('input', function () { ui.q = search.value.trim().toLowerCase(); applyFilter(); });
    sort.addEventListener('click', function () {
      ui.desc = !ui.desc;
      sort.textContent = ui.desc ? '最新 ▾' : '最早 ▴';
      sortAll();
      applyFilter();
    });
    aiBtn.addEventListener('click', function () {
      ai.on = !ai.on;
      try { localStorage.setItem(PREF_KEY, ai.on ? '1' : '0'); } catch (e) {}
      if (ai.on) {
        ai.unavailable = false;
        ai.fails = 0;
        ai.cfgTried = false;
        ai.cfg = null;
        enqueueAll();
      }
      updateAIStatus();
    });
    updateAIStatus();
    return wrap;
  }

  function ensureBoard(author) {
    var found = findBoard(author.key);
    if (found) return found;
    var boards = boardsEl();
    if (!boards) return null;
    var sec = document.createElement('section');
    sec.className = 'mt-board';
    sec.setAttribute('data-author-key', author.key);
    sec.setAttribute('data-author', author.name);
    sec.innerHTML =
      '<header class="mt-board-head" role="button" tabindex="0" aria-label="折叠或展开板块">' +
        (author.avatar ? '<img class="mt-board-avatar" src="' + esc(author.avatar) + '" alt="">' : '<span class="mt-board-avatar mt-board-avatar-ph">' + esc((author.name || '?').slice(0, 1)) + '</span>') +
        '<div class="mt-board-title">' +
          '<div class="mt-board-name"><span class="mt-board-nm">' + esc(author.name) + '</span><span class="mt-board-tag">专属记忆板块</span></div>' +
          '<div class="mt-board-sub"><span class="mt-board-count">0 条</span> · 最近更新 <span class="mt-board-latest">—</span></div>' +
        '</div>' +
        '<button type="button" class="mt-board-toggle" aria-label="折叠/展开">▾</button>' +
      '</header>' +
      '<div class="mt-scroll">' +
        '<table class="mt-table">' +
          '<colgroup>' +
            '<col class="mt-c-who"><col class="mt-c-where"><col class="mt-c-what"><col class="mt-c-gain"><col class="mt-c-mood"><col class="mt-c-time"><col class="mt-c-ops">' +
          '</colgroup>' +
          '<thead><tr>' +
            '<th class="mt-c-who">人物</th><th class="mt-c-where">地点</th><th class="mt-c-what">事情</th>' +
            '<th class="mt-c-gain">收获</th><th class="mt-c-mood">心情</th><th class="mt-c-time">时间</th><th class="mt-c-ops">操作</th>' +
          '</tr></thead>' +
          '<tbody></tbody>' +
        '</table>' +
      '</div>';
    var head = sec.querySelector('.mt-board-head');
    function toggle() { sec.classList.toggle('collapsed'); }
    head.addEventListener('click', toggle);
    head.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    boards.appendChild(sec);
    return sec;
  }

  /* ---------------- 卡片 -> 表格行 ---------------- */
  function convertCard(card) {
    var boards = boardsEl();
    if (!boards) return;
    var head = card.querySelector('.fav-card-header');
    var avatarEl = head ? head.querySelector('img.avatar') : null;
    var nameEl = head ? head.querySelector('.name') : null;
    var sourceEl = head ? head.querySelector('.source') : null;
    var editBtn = card.querySelector('.edit-memory-btn');
    var delBtn = card.querySelector('.delete-memory-btn');
    var contentEl = card.querySelector('.fav-card-content');

    var name = nameEl ? nameEl.textContent.trim() : '未知角色';
    var date = sourceEl ? sourceEl.textContent.trim() : '';
    var avatar = avatarEl ? (avatarEl.getAttribute('src') || '') : '';
    var authorId = (editBtn && editBtn.getAttribute('data-author-id')) || (delBtn && delBtn.getAttribute('data-author-id')) || name;
    var ts = String((editBtn && editBtn.getAttribute('data-memory-timestamp')) || (delBtn && delBtn.getAttribute('data-memory-timestamp')) || Date.parse(date.replace(' ', 'T')) || 0);
    var raw = norm(contentEl ? (contentEl.innerText || contentEl.textContent || '') : '');

    var board = ensureBoard({ key: String(authorId), name: name, avatar: avatar });
    if (!board) return;
    var tbody = board.querySelector('tbody');

    var tr = document.createElement('tr');
    tr.className = 'mt-row';
    tr.setAttribute('data-author', String(authorId));
    tr.setAttribute('data-owner', name);
    tr.setAttribute('data-time', ts);
    tr.setAttribute('data-date', shortDate(date));
    tr.setAttribute('data-raw', raw);
    tr.setAttribute('data-seq', String(++seq));
    tr.setAttribute('data-ai', '0');
    tr._raw = raw;
    tr._owner = name;
    tr._key = structKey(authorId, ts, raw);

    tr.innerHTML =
      '<td class="mt-c-who"><div class="mt-cell-body"></div></td>' +
      '<td class="mt-c-where"><div class="mt-cell-body"></div></td>' +
      '<td class="mt-c-what"><div class="mt-what"></div><div class="mt-time-inline"></div></td>' +
      '<td class="mt-c-gain"><div class="mt-cell-body"></div></td>' +
      '<td class="mt-c-mood"><div class="mt-cell-body"></div></td>' +
      '<td class="mt-c-time"></td>' +
      '<td class="mt-c-ops"></td>';

    var tdTime = tr.querySelector('.mt-c-time');
    tdTime.textContent = shortDate(date);
    tdTime.title = date;
    var tdTimeInline = tr.querySelector('.mt-time-inline');
    if (tdTimeInline) { tdTimeInline.textContent = shortDate(date); tdTimeInline.title = date; }
    var tdOps = tr.querySelector('.mt-c-ops');
    if (editBtn) tdOps.appendChild(editBtn);
    if (delBtn) tdOps.appendChild(delBtn);

    tbody.appendChild(tr);
    card.remove();

    var cached = cache[tr._key];
    if (cached && validWhat(cached.what, raw, cached)) {
      tr.setAttribute('data-ai', '1');
      renderStruct(tr, cached, raw, name);
    } else {
      if (cached) dropCache(tr._key);
      renderStruct(tr, heuristic(raw, name), raw, name);
      enqueueRow(tr);
    }
  }

  /* ---------------- 排序 / 过滤 / 统计 ---------------- */
  function updateBoardMeta(board) {
    var rows = board.querySelectorAll('tbody tr.mt-row');
    var latest = 0;
    rows.forEach(function (tr) {
      var t = Number(tr.getAttribute('data-time')) || 0;
      if (t > latest) latest = t;
    });
    board.setAttribute('data-latest', String(latest));
    var sub = board.querySelector('.mt-board-latest');
    if (sub) {
      sub.textContent = latest ? shortDate(fmtTs(latest)) : '—';
    }
  }
  function fmtTs(ts) {
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    function p(n) { return String(n).padStart(2, '0'); }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function sortAll() {
    var boards = boardsEl();
    if (!boards) return;
    var list = Array.prototype.slice.call(boards.querySelectorAll(':scope > .mt-board'));
    list.forEach(function (b) {
      var tb = b.querySelector('tbody');
      var rows = Array.prototype.slice.call(tb.querySelectorAll('tr.mt-row'));
      rows.sort(function (x, y) {
        var a = Number(x.getAttribute('data-time')) || 0;
        var c = Number(y.getAttribute('data-time')) || 0;
        return ui.desc ? c - a : a - c;
      });
      rows.forEach(function (r) { tb.appendChild(r); });
      updateBoardMeta(b);
    });
    list.sort(function (x, y) {
      return (Number(y.getAttribute('data-latest')) || 0) - (Number(x.getAttribute('data-latest')) || 0);
    });
    list.forEach(function (b) { boards.appendChild(b); });
  }

  function applyFilter() {
    var boards = boardsEl();
    if (!boards) return;
    var total = 0, shown = 0;
    var list = boards.querySelectorAll(':scope > .mt-board');
    list.forEach(function (b) {
      var rows = b.querySelectorAll('tbody tr.mt-row');
      var vis = 0;
      rows.forEach(function (tr) {
        var text = tr.getAttribute('data-text') || '';
        var ok = !ui.q || text.indexOf(ui.q) >= 0;
        tr.hidden = !ok;
        if (ok) vis++;
      });
      total += rows.length;
      shown += vis;
      b.hidden = ui.q && vis === 0;
      var cnt = b.querySelector('.mt-board-count');
      if (cnt) cnt.textContent = (ui.q && vis !== rows.length) ? (vis + ' / ' + rows.length + ' 条') : (rows.length + ' 条');
    });
    var cntEl = document.getElementById('mt-count');
    if (cntEl) cntEl.textContent = shown + (shown === total ? ' 条' : ' / ' + total + ' 条');
    var empty = document.getElementById('mt-empty');
    if (empty) {
      empty.hidden = shown > 0;
      empty.textContent = (total > 0 && shown === 0)
        ? '没有匹配的记忆，换个关键词试试'
        : '还没有长期记忆，多聊几轮或点右上角「总结」生成记忆';
    }
  }

  function finalize() {
    var boards = boardsEl();
    if (!boards) return;
    sortAll();
    if (!document.getElementById('mt-empty')) {
      var tip = document.createElement('div');
      tip.id = 'mt-empty';
      tip.className = 'mt-empty';
      tip.textContent = '还没有长期记忆，多聊几轮或点右上角「总结」生成记忆';
      boards.appendChild(tip);
    }
    applyFilter();
    updateAIStatus();
  }

  /* ---------------- 角色名单（用于识别人物列） ---------------- */
  function loadCast() {
    if (castCache.length || castLoading) return;
    castLoading = true;
    try {
      if (window.db && window.db.chats && window.db.chats.toArray) {
        window.db.chats.toArray().then(function (list) {
          var names = [];
          (list || []).forEach(function (c) {
            if (!c) return;
            if (c.name) names.push(c.name);
            if (c.isGroup && Array.isArray(c.members)) {
              c.members.forEach(function (m) { if (m && m.groupNickname) names.push(m.groupNickname); });
            }
          });
          castCache = uniq(names).filter(function (n) {
            return n && n.length >= 2 && n !== '用户' && n !== '我' && n !== 'AI' && n !== '助手' && n !== '系统' && n !== '群聊';
          });
          // 名单到位后，刷新仍由本地规则解析的行
          var rows = document.querySelectorAll('#mt-boards tr.mt-row[data-ai="0"]');
          rows.forEach(function (tr) {
            renderStruct(tr, heuristic(tr._raw, tr._owner), tr._raw, tr._owner);
          });
          applyFilter();
        }).catch(function () {});
      }
    } catch (e) {}
  }

  /* ---------------- AI 精修（XHR 直连，绕开 fetch 钩子链） ---------------- */
  var SYS_PROMPT = '你是长期记忆结构化助手。把每条记忆拆成五列：\n' +
    '- who：涉及的人（多人用顿号分隔，没有就填"—"）\n' +
    '- where：地点（多个用顿号分隔，没有就填"—"）\n' +
    '- what：用一句完整、通顺的话概括这条记忆里「实际发生了什么事」，必须保留谁做了什么/发生了什么，长度 10~24 字；严禁压缩成「互相催睡」这类残缺或生造的短语，严禁把心情或收获当成事情，严禁编造原文没有的情节，也不要整段复述原文\n' +
    '- gain：得到了什么（物品、礼物、承诺、帮助、认知、教训等，没有就填"—"）\n' +
    '- mood：感受 / 心情词（多个用顿号分隔，只填情绪词本身，如「担心、无奈」，不要填整句话；没有就填"—"）\n' +
    '要求：忠于原文，不要编造；每条都要输出。只输出 JSON 数组，不要任何解释或代码块标记。\n' +
    '格式：[{"i":0,"who":"","where":"","what":"","gain":"","mood":""}]';

  /* v2.9.71：校验 AI 生成的「事情」，失真时回退本地规则解析 */
  function validWhat(what, raw, s) {
    if (!what) return false;
    var len = Array.from(what).length;
    if (len < 10 || len > 40) return false;
    var gain = toArr(s.gain), mood = toArr(s.mood);
    if (gain.indexOf(what) >= 0 || mood.indexOf(what) >= 0) return false;
    // 纯情绪短语不能当事件
    var rest = what;
    MOOD_WORDS.forEach(function (w) { rest = rest.split(w).join(''); });
    rest = rest.replace(/[的得了吗呢吧啊呀又和与被把让给向对很太挺最、，。！？\s]/g, '');
    if (Array.from(rest).length < 3) return false;
    // 检查是否有明显凭空捏造：至少 75% 汉字能在原文找到
    var base = String(raw || '').replace(/[^\u4e00-\u9fa5]/g, '');
    var chars = Array.from(what).filter(function (ch) { return /[\u4e00-\u9fa5]/.test(ch); });
    if (chars.length >= 6 && base) {
      var hit = 0;
      chars.forEach(function (ch) { if (base.indexOf(ch) >= 0) hit++; });
      if (hit / chars.length < 0.75) return false;
    }
    return true;
  }

  function buildURL(base) {
    base = String(base || '').replace(/\/+$/, '');
    if (/\/chat\/completions$/.test(base)) return base;
    if (/\/v1$/.test(base)) return base + '/chat/completions';
    return base + '/v1/chat/completions';
  }
  function normCfg(r) {
    if (!r) return null;
    var url = r.proxyUrl || r.apiProxyUrl || r.baseUrl || r.url || '';
    var key = r.apiKey || r.key || '';
    var model = r.model || '';
    if (!url || !key) return null;
    return { url: url, key: key, model: model || 'gpt-4o-mini' };
  }
  function domCfg() {
    var u = (document.getElementById('proxy-url') || {}).value || '';
    var k = (document.getElementById('api-key') || {}).value || '';
    var m = (document.getElementById('api-model') || {}).value || '';
    return normCfg({ proxyUrl: u, apiKey: k, model: m });
  }
  function loadApiConfig(cb) {
    if (ai.cfgTried) return cb(ai.cfg);
    ai.cfgTried = true;
    try {
      if (window.db && window.db.apiConfig && window.db.apiConfig.toArray) {
        window.db.apiConfig.toArray().then(function (rows) {
          rows = rows || [];
          var main = null;
          for (var i = 0; i < rows.length; i++) {
            var r = rows[i];
            if (r && (r.id === 'main' || r.name === 'main' || r.type === 'main')) { main = r; break; }
          }
          if (!main) main = rows[0];
          ai.cfg = normCfg(main) || domCfg();
          cb(ai.cfg);
        }).catch(function () { ai.cfg = domCfg(); cb(ai.cfg); });
        return;
      }
    } catch (e) {}
    ai.cfg = domCfg();
    cb(ai.cfg);
  }

  function xhrChat(cfg, messages, cb) {
    var xhr = new XMLHttpRequest();
    try {
      xhr.open('POST', buildURL(cfg.url), true);
      xhr.timeout = 40000;
      xhr.setRequestHeader('Content-Type', 'application/json');
      if (cfg.key) xhr.setRequestHeader('Authorization', 'Bearer ' + cfg.key);
      xhr.onload = function () {
        if (xhr.status < 200 || xhr.status >= 300) return cb(new Error('HTTP ' + xhr.status));
        try {
          var d = JSON.parse(xhr.responseText);
          var content = ((((d.choices || [])[0] || {}).message || {}).content) || '';
          cb(null, content);
        } catch (e) { cb(e); }
      };
      xhr.onerror = function () { cb(new Error('网络错误')); };
      xhr.ontimeout = function () { cb(new Error('请求超时')); };
      xhr.send(JSON.stringify({ model: cfg.model, temperature: 0.2, stream: false, messages: messages }));
    } catch (e) { cb(e); }
  }

  function parseAIArray(content) {
    var t = String(content || '').replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
    var a = t.indexOf('['), b = t.lastIndexOf(']');
    if (a < 0 || b <= a) return null;
    try {
      var arr = JSON.parse(t.slice(a, b + 1));
      return Array.isArray(arr) ? arr : null;
    } catch (e) { return null; }
  }
  function cleanCell(v) {
    var s = stripPunct(String(v == null ? '' : v));
    if (!s || s === '—' || s === '-' || s === '无' || s === '暂无' || s === '未知' || s === 'null' || s === 'N/A') return '';
    return s;
  }

  function updateAIStatus() {
    var btn = document.getElementById('mt-ai-btn');
    if (!btn) return;
    var txt, cls = 'mt-ai-btn';
    if (!ai.on) { txt = 'AI 精修 关'; cls += ' off'; }
    else if (ai.unavailable) { txt = 'AI 不可用'; cls += ' warn'; }
    else if (ai.running || ai.queue.length) { txt = 'AI 精修中…'; cls += ' busy'; }
    else { txt = 'AI 精修 开'; cls += ' on'; }
    btn.textContent = txt;
    btn.className = cls;
  }

  function enqueueRow(tr) {
    if (!ai.on || ai.unavailable) return;
    if (tr.getAttribute('data-ai') !== '0') return;
    tr.setAttribute('data-ai', 'queued');
    ai.queue.push(tr);
    scheduleAI();
  }
  function enqueueAll() {
    var rows = document.querySelectorAll('#mt-boards tr.mt-row');
    rows.forEach(function (tr) {
      if (tr.getAttribute('data-ai') === '1') return;
      tr.setAttribute('data-ai', '0');
      enqueueRow(tr);
    });
  }
  function scheduleAI() {
    if (ai.running || !ai.queue.length) { updateAIStatus(); return; }
    ai.running = true;
    updateAIStatus();
    setTimeout(pumpAI, 150);
  }
  function pumpAI() {
    while (ai.queue.length && !document.body.contains(ai.queue[0])) ai.queue.shift();
    if (!ai.queue.length) { ai.running = false; updateAIStatus(); return; }
    var batch = ai.queue.splice(0, 6);
    loadApiConfig(function (cfg) {
      if (!cfg) {
        ai.unavailable = true;
        ai.running = false;
        batch.forEach(function (tr) { if (tr.getAttribute('data-ai') === 'queued') tr.setAttribute('data-ai', '0'); });
        updateAIStatus();
        return;
      }
      var items = batch.map(function (tr, i) {
        return { i: i, owner: tr.getAttribute('data-owner') || '', text: String(tr._raw || '').slice(0, 500) };
      });
      var messages = [
        { role: 'system', content: SYS_PROMPT },
        { role: 'user', content: JSON.stringify(items) }
      ];
      xhrChat(cfg, messages, function (err, content) {
        var arr = err ? null : parseAIArray(content);
        if (!arr) {
          ai.fails++;
          batch.forEach(function (tr) { if (tr.getAttribute('data-ai') === 'queued') tr.setAttribute('data-ai', 'err'); });
          if (ai.fails >= 2) ai.unavailable = true;
          ai.running = false;
          updateAIStatus();
          if (!ai.unavailable) setTimeout(pumpAI, 600);
          return;
        }
        ai.fails = 0;
        var byI = {};
        arr.forEach(function (it) {
          if (it && it.i !== undefined && it.i !== null) byI[Number(it.i)] = it;
        });
        batch.forEach(function (tr, i) {
          var it = byI[i];
          if (!it || !document.body.contains(tr)) {
            if (tr.getAttribute('data-ai') === 'queued') tr.setAttribute('data-ai', '0');
            return;
          }
          var s = {
            who: cleanCell(it.who), where: cleanCell(it.where), what: cleanCell(it.what),
            gain: cleanCell(it.gain), mood: cleanCell(it.mood)
          };
          if (!validWhat(s.what, tr._raw, s)) {
            var fb = heuristic(tr._raw, tr._owner || tr.getAttribute('data-owner') || '');
            s.what = fb.what || String(tr._raw || '').slice(0, 40);
          }
          tr._ai = s;
          tr.setAttribute('data-ai', '1');
          saveCache(tr._key, s);
          renderStruct(tr, s, tr._raw, tr._owner);
          ai.done++;
        });
        applyFilter();
        ai.running = false;
        updateAIStatus();
        scheduleAI();
      });
    });
  }

  /* ---------------- 主流程 ---------------- */
  function process() {
    var c = document.getElementById(CONTAINER);
    if (!c) return;
    var cards = Array.prototype.slice.call(c.querySelectorAll(':scope > .favorite-item-card'));
    if (!cards.length) return;
    var wrap = buildWrap();
    if (!wrap) return;
    cards.forEach(convertCard);
    finalize();
    loadCast();
  }

  function boot() {
    var c = document.getElementById(CONTAINER);
    if (!c) return;
    installDetailEvents();
    process();
    var obs = new MutationObserver(function () { process(); });
    obs.observe(c, { childList: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.MemoryTable = {
    process: process,
    refresh: process,
    parse: heuristic,
    clearAICache: function () { cache = {}; try { localStorage.removeItem(CACHE_KEY); } catch (e) {} }
  };
})();
