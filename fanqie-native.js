/* fanqie-native.js — 番茄小说原生板块（330 小手机主应用内，非 iframe）
 * 移植自 jrsy-web「同人论坛」板块的功能结构：分类信息流、帖子详情与评论、
 * 书架/批量管理、书籍目录与章节阅读、发布作品、排行榜、个人主页、CP 管理、
 * 自定义标签与弹窗。数据独立存于 localStorage，不依赖主应用全局变量。
 */
(function () {
  'use strict';
  if (window.__fqNativeLoaded) return;
  window.__fqNativeLoaded = true;

  var KEY = 'ovo330_fanqie_v1';
  var CATS = ['推荐', '磕CP', '都市', '校园', '甜宠', '末世', 'ABO', '年代', '无限流', '悬疑'];
  var ROOT = 'fanqie-screen';
  var state = null;
  var ui = { cat: '推荐', page: 'home', history: [], rank: 'heat', manage: false, selected: {}, detailBook: null, detailPost: null, readChapter: null, publishCat: '都市', publishTags: [], trope: '', shelfCols: 3 };
  var busy = false;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function $(id) { return document.getElementById(id); }
  function q(sel) { return document.querySelector('#' + ROOT + ' ' + sel); }
  function qa(sel) { return Array.prototype.slice.call(document.querySelectorAll('#' + ROOT + ' ' + sel)); }
  function nowText() { return '刚刚'; }
  function uid() { return 'fq' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  /* ---------- 内置示例数据（番茄小说风格） ---------- */
  function seed() {
    var d = {
      profile: { name: '番茄书虫', id: '12345678', heat: '1.2M', fans: '35.6k', following: '128', avatar: '' },
      cats: CATS.slice(),
      tropes: ['甜宠', '破镜重圆', '先婚后爱', '青梅竹马', '双向奔赴', '追妻火葬场'],
      cps: [
        { id: 'cp1', left: '顾魏', leftBio: '外科医生，克制温柔', right: '林之校', rightBio: '热血明媚的少女' }
      ],
      posts: [
        {
          id: 'p1', category: '都市', title: '【原创】星河之约 第一章',
          author: '梦幻写手', avatar: '梦', time: '2小时前',
          text: '夜幕降临，繁星点点。他站在天台上，等待着那个约定的身影。城市的霓虹在脚下流淌，而他的心却只为一人跳动……',
          full: '夜幕降临，繁星点点。他站在天台上，等待着那个约定的身影。\n\n城市的霓虹在脚下流淌，晚风把远处的车流声吹得很轻。他低头看了一眼手机，屏幕亮起又暗下，那条消息依旧停在三小时前。\n\n「我到了。」\n\n身后传来熟悉的声音，他回过头，恰好对上那双带笑的眼睛。所有的等待，忽然都有了答案。',
          authorWords: '谢谢追更，第二章今天晚上发～',
          tags: ['#原创', '#都市', '#甜文'], likes: 328, comments: 56, stars: 128,
          liked: false, starred: false, chapters: [
            { title: '第一章：初遇', content: '夜幕降临，繁星点点。他站在天台上，等待着那个约定的身影。\n\n城市的霓虹在脚下流淌，晚风把远处的车流声吹得很轻。他低头看了一眼手机，屏幕亮起又暗下，那条消息依旧停在三小时前。\n\n「我到了。」\n\n身后传来熟悉的声音，他回过头，恰好对上那双带笑的眼睛。所有的等待，忽然都有了答案。' },
            { title: '第二章：晚风', content: '他们并肩靠在栏杆上，谁都没有先开口。\n\n楼下便利店的灯亮着，暖黄的光落在她肩头。他忽然觉得，这座城市从来没有这么安静过。\n\n「下次别让我等太久。」他说。\n\n她笑起来：「那下次，换我先看向你。」' }
          ],
          commentList: [
            { user: '橘子汽水', text: '这个开头好有画面感，蹲更新！', time: '1小时前' },
            { user: '晚风集', text: '「换我先看向你」这句太戳了🥺', time: '35分钟前' }
          ]
        },
        {
          id: 'p2', category: '校园', title: '【ABO】注定的命运',
          author: '二次元爱好者', avatar: '二', time: '5小时前',
          text: 'Alpha的信息素在空气中弥漫，少年不由自主地顿住脚步。这是命运的安排，还是一场蓄谋已久的相遇……',
          full: 'Alpha的信息素在空气中弥漫，少年不由自主地顿住脚步。\n\n走廊尽头的窗把午后的光切成一格一格，他抬眼，正好撞进对方沉静的目光里。\n\n这是命运的安排，还是一场蓄谋已久的相遇？\n\n后来他才知道，那天的风，从一开始就是朝自己吹来的。',
          authorWords: '校园ABO，HE保证～',
          tags: ['#ABO', '#校园', '#HE'], likes: 562, comments: 89, stars: 245,
          liked: true, starred: false, chapters: [
            { title: '第一章：信息素', content: 'Alpha的信息素在空气中弥漫，少年不由自主地顿住脚步。\n\n走廊尽头的窗把午后的光切成一格一格，他抬眼，正好撞进对方沉静的目光里。\n\n这是命运的安排，还是一场蓄谋已久的相遇？' }
          ],
          commentList: [
            { user: '小满', text: '设定好带感，催更！', time: '3小时前' }
          ]
        },
        {
          id: 'p3', category: '甜宠', title: '【年代】七十年代的那些事',
          author: '时光写手', avatar: '时', time: '昨天',
          text: '供销社门口排着长队，她攥着两张糖票，远远看见他推着自行车过来，车筐里放着一小袋白面馒头……',
          full: '供销社门口排着长队，她攥着两张糖票，远远看见他推着自行车过来，车筐里放着一小袋白面馒头。\n\n「给孩子的。」他声音很低，耳根却红了。\n\n她把糖票塞进他口袋，笑着说：「那我请他吃块糖。」',
          authorWords: '慢热年代文，日常向',
          tags: ['#年代', '#知青', '#甜宠'], likes: 891, comments: 132, stars: 402,
          liked: false, starred: true, chapters: [
            { title: '第一章：糖票', content: '供销社门口排着长队，她攥着两张糖票，远远看见他推着自行车过来，车筐里放着一小袋白面馒头。\n\n「给孩子的。」他声音很低，耳根却红了。' }
          ],
          commentList: [
            { user: '麦香', text: '年代感拉满了，好暖', time: '20小时前' }
          ]
        },
        {
          id: 'p4', category: '悬疑', title: '【无限流】第七个便利店',
          author: '夜航船', avatar: '夜', time: '2天前',
          text: '凌晨两点，街角那家便利店亮着灯。规则写着：不要买第七排货架上的任何东西，也不要回头……',
          full: '凌晨两点，街角那家便利店亮着灯。\n\n玻璃门上贴着一张泛黄的纸：不要买第七排货架上的任何东西，不要回头，不要接待没有影子的客人。\n\n他推门进去，收银台后空无一人，而货架尽头，恰好传来轻轻的脚步声。',
          authorWords: '副本流，脑洞向',
          tags: ['#无限流', '#悬疑', '#规则怪谈'], likes: 1240, comments: 210, stars: 688,
          liked: false, starred: false, chapters: [
            { title: '第一章：规则', content: '凌晨两点，街角那家便利店亮着灯。\n\n玻璃门上贴着一张泛黄的纸：不要买第七排货架上的任何东西，不要回头，不要接待没有影子的客人。' }
          ],
          commentList: [
            { user: '推理控', text: '氛围感绝了，快更！', time: '1天前' }
          ]
        },
        {
          id: 'p5', category: '磕CP', title: '【磕CP】顾魏 × 林之校 · 婚后日常',
          author: '磕学家007', avatar: '磕', time: '3天前',
          text: '「今天值班，晚点回。」「嗯，粥在锅里温着。」短短两句，却把一整个家都写满了。',
          full: '「今天值班，晚点回。」\n\n「嗯，粥在锅里温着。」\n\n短短两句，却把一整个家都写满了。窗外下着细雨，厨房的灯留了一盏，桌上的碗还冒着一点热气。',
          authorWords: '纯糖，放心食用',
          tags: ['#磕CP', '#婚后', '#甜'], likes: 734, comments: 98, stars: 311,
          liked: false, starred: false, chapters: [
            { title: '第一章：温着的粥', content: '「今天值班，晚点回。」\n\n「嗯，粥在锅里温着。」\n\n短短两句，却把一整个家都写满了。' }
          ],
          commentList: []
        }
      ],
      shelf: ['p1', 'p3'],
      myPosts: []
    };
    // v2.9.71：内置示例也改成完整长篇章节，避免「篇幅太短」
    d.posts.forEach(seedLong);
    return d;
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var d = JSON.parse(raw);
        if (d && Array.isArray(d.posts)) {
          state = d;
          if (!Array.isArray(state.cats)) state.cats = CATS.slice();
          if (!Array.isArray(state.tropes)) state.tropes = seed().tropes;
          if (!Array.isArray(state.cps)) state.cps = [];
          if (!Array.isArray(state.shelf)) state.shelf = [];
          if (!state.profile) state.profile = seed().profile;
          if (!Array.isArray(state.myPosts)) state.myPosts = [];
          ui.trope = state.activeTrope || '';
          ui.shelfCols = state.shelfCols === 4 ? 4 : 3;
          state.posts.forEach(seedLong);
          state.myPosts.forEach(function (p) { seedLong(p, -1, true); });
          save();
          return;
        }
      }
    } catch (e) {}
    state = seed();
    save();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }
  function allPosts() { return state.myPosts.concat(state.posts); }
  function findPost(id) { return allPosts().filter(function (p) { return p.id === id; })[0]; }

  /* ---------- v2.9.71：长篇同人文生成（主 API + 离线长篇兜底） ---------- */
  var CN_NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十'];
  var SCENES = {
    '都市': { place: '写字楼下那条种满梧桐的街', time: '傍晚六点半', item: '还冒着热气的纸袋', sound: '车流与红灯倒计时的滴答声' },
    '校园': { place: '教学楼三楼靠窗的走廊', time: '下午最后一节课后', item: '夹着便签的练习册', sound: '操场上传来的哨声与笑声' },
    '甜宠': { place: '楼下亮着暖灯的小饭馆', time: '下过雨的晚上', item: '一碗特意留着的热汤', sound: '屋檐滴水和碗筷轻碰的声音' },
    '末世': { place: '临时营地外侧的瞭望台', time: '风声渐紧的黄昏', item: '清点过两遍的物资箱', sound: '铁皮被风掀动的轻响' },
    'ABO': { place: '安静得能听见钟摆的休息室', time: '午后', item: '一枚搁在桌角的文件标记', sound: '走廊尽头压低的脚步声' },
    '年代': { place: '供销社门口那棵老槐树下', time: '飘着细雪的清早', item: '用报纸包好的糖票与馒头', sound: '自行车铃与远处广播声' },
    '无限流': { place: '街角那家永远亮灯的便利店', time: '凌晨两点', item: '一张边角泛黄的规则纸', sound: '冷柜压缩机低低的嗡鸣' },
    '悬疑': { place: '旧楼四层的档案室', time: '雨夜', item: '一页被折过角的旧记录', sound: '窗外雨点敲在铁皮雨棚上' },
    '磕CP': { place: '家里那盏没关的厨房灯下', time: '加完班的深夜', item: '温在锅里的粥', sound: '挂钟秒针不紧不慢的走动声' },
    '推荐': { place: '城市天台被晚风拂过的角落', time: '华灯初上时', item: '一条迟迟没发出去的消息', sound: '远处霓虹与车流汇成的低鸣' }
  };
  function pick(arr, seed) { return arr[Math.abs(seed) % arr.length]; }
  function pairNames(p) {
    var cp = ((state && state.cps) || []).filter(function (c) { return c && c.left && c.right; })[0];
    if (cp) return [cp.left, cp.right];
    var t = String(p && p.title || '').replace(/^【[^】]+】/, '');
    var m = t.match(/([\u4e00-\u9fa5]{2,3})\s*[×xX和]\s*([\u4e00-\u9fa5]{2,3})/);
    return m ? [m[1], m[2]] : ['他', '她'];
  }
  function composeLongChapter(p, num, trope) {
    var sc = SCENES[p.category] || SCENES['推荐'];
    var nm = pairNames(p);
    var A = nm[0], B = nm[1];
    var seed = String(p.id || 'fq').length * 17 + (num || 1) * 31 + String(p.title || '').length;
    var tp = trope || pick((state && state.tropes) || ['双向奔赴'], seed);
    var title = '第' + (CN_NUM[(num || 1) - 1] || (num || 1)) + '章：' + pick([
      '没说出口的半句话', '晚风经过时', '那件还留着温度的事', '再靠近一点', '灯火之下', '未完的约定'
    ], seed + 3);
    var paras = [
      sc.time + '，' + sc.place + '比平时安静一些。' + sc.sound + '混在一起，像一层薄薄的幕布，把外面的世界隔得很远。' + A + '站在原地，指尖无意识地摩挲着' + sc.item + '，明明只是一桩再寻常不过的小事，却怎么也迈不出下一步。',
      '这段时间发生了太多事，多到连回忆都需要挑一个顺序。' + A + '想起第一次见到' + B + '的时候，谁都没有多说一句话，可有些东西就在那一刻悄悄落了根，后来无论怎么绕路，都会重新回到同一个地方。',
      '「你又站在这里发呆。」' + B + '的声音从身后传来，不高，却刚好把' + A + '从思绪里捞了回来。' + B + '把手里的伞收好，水珠顺着伞骨落在地砖上，一点一点洇开，「我猜你还在想昨天那件事。」',
      A + '回过头，先是愣了一下，才低声笑出来：「你怎么每次都猜得这么准。」话是这么说，眼神却往旁边避了避，像是怕被看得太清楚。' + B + '没有追问，只是把' + sc.item + '往' + A + '手边推了推，动作自然得仿佛已经做过很多次。',
      '关于「' + tp + '」这回事，两个人谁都没有正式提过。可那些没说出口的默契，早藏进了每一次多等的三分钟、每一句欲言又止的「算了」里。' + A + '忽然觉得，与其急着把一切摊开，不如先让这一刻多停一会儿。',
      '风从街口转了个弯，卷起几片落叶。' + B + '侧过身挡了一下，肩膀离' + A + '不过半步，近到能看清对方睫毛上沾着的一点水光。' + B + '轻声说：「我不是来问你答案的，我只是想确认，你还在。」',
      A + '喉结动了动，原本备好的几句轻松话全卡在喉咙里。过了好一会儿，才慢慢开口：「我一直在。」停了停，又补上一句，「只是有些事，我还没想好该怎么跟你讲。」',
      '就在这时，手机屏幕亮了一下。一条新消息跳出来，发件人没有备注，内容却只有短短一行，看得出对方打得急，连标点都漏了。' + A + '的指尖顿在半空，方才松弛下来的肩膀不知不觉又绷紧了。',
      '「怎么了？」' + B + '立刻察觉到不对，没有伸手去拿手机，只是安静地站在旁边，把选择权完完整整留给' + A + '。这个细小的动作让' + A + '心里一软——原来被人信任，是这种不必解释也能被接住的感觉。',
      '两人并肩往街灯更亮的地方走了几步。' + A + '把事情一点一点说出来，从起因到那个始终没被解开的疑点，声音起初有些发涩，说到后来反倒稳了。' + B + '始终没有打断，只在关键处轻轻应一声，像在告诉' + A + '：我听懂了，也记得住。',
      '「那就别一个人扛了。」' + B + '终于开口，语气平得像在说今天吃什么，却比任何承诺都更有分量，「不管是明天去问清楚，还是先等一等，我都跟你一起。」' + A + '抬起眼，路灯把' + B + '的轮廓勾得很柔，一时竟分不清到底是灯光，还是别的什么让胸口发烫。',
      '正要回答，街角忽然传来一阵熟悉的脚步声，急促、规律，像是有人一路小跑着找来。' + A + '下意识握紧了手里那' + sc.item + '，抬头看向拐角——灯光扫过的一瞬，来人的脸让' + A + '所有到嘴边的话都停住了。',
      '「……怎么会是你？」' + B + '先一步开了口，声音压得很低。风忽然停了，整条街安静得只剩那人的呼吸声，以及' + A + '尚未发出、却已经沉甸甸压在心口的下一句。'
    ];
    // 章节较长时追加一段承上启下的场景，避免连续章节雷同
    if ((num || 1) > 1) {
      paras.splice(4, 0, '上一章留下的那点余温还没散尽，' + A + '却已经察觉到，有些细节和' + B + '当初说的不太一样。' + sc.item + '被重新翻出来，边角那道不起眼的折痕，忽然有了另一层意思。');
    }
    return { title: title, fulltext: paras.join('\n\n'), author_words: '这一章写得很慢，想让两个人都再靠近一点点。下一章就揭晓拐角那个人啦～' };
  }
  function seedLong(p, idx, onlyExpand) {
    if (!p) return;
    if (!Array.isArray(p.chapters) || !p.chapters.length) {
      p.chapters = [{ title: '第一章', content: p.full || p.text || '' }];
    }
    p.chapters.forEach(function (ch, ci) {
      var body = String(ch.content || '').trim();
      if (Array.from(body).length < 500) {
        var extra = composeLongChapter(p, ci + 1, ci === 0 ? (p.tags || []).join('、') : '');
        body = (body ? body + '\n\n' : '') + extra.fulltext.split('\n\n').slice(body ? 1 : 0).join('\n\n');
        ch.content = body;
      }
    });
    if (!onlyExpand && p.chapters.length < 2) {
      var c2 = composeLongChapter(p, 2);
      p.chapters.push({ title: c2.title, content: c2.fulltext, author_words: c2.author_words });
    }
    p.full = p.chapters[0].content;
    p.text = p.full.slice(0, 120);
  }
  function normCfg(r) {
    if (!r) return null;
    var url = r.proxyUrl || r.apiProxyUrl || r.baseUrl || r.url || '';
    var key = r.apiKey || r.key || '';
    var model = r.model || r.apiModel || '';
    if (!url || !key) return null;
    return { url: url, key: key, model: model || 'gpt-4o-mini' };
  }
  function buildApiURL(base) {
    base = String(base || '').replace(/\/+$/, '');
    if (/\/chat\/completions$/.test(base)) return base;
    if (/\/v1$/.test(base)) return base + '/chat/completions';
    return base + '/v1/chat/completions';
  }
  function loadApiCfg(cb) {
    try {
      if (window.db && window.db.apiConfig && window.db.apiConfig.toArray) {
        window.db.apiConfig.toArray().then(function (rows) {
          rows = rows || [];
          var main = null;
          for (var i = 0; i < rows.length; i++) {
            if (rows[i] && (rows[i].id === 'main' || rows[i].name === 'main' || rows[i].type === 'main')) { main = rows[i]; break; }
          }
          cb(normCfg(main || rows[0]));
        }).catch(function () { cb(null); });
        return;
      }
    } catch (e) {}
    cb(null);
  }
  function aiChat(cfg, prompt, cb) {
    try {
      var xhr = new XMLHttpRequest();
      xhr.open('POST', buildApiURL(cfg.url), true);
      xhr.timeout = 90000;
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.setRequestHeader('Authorization', 'Bearer ' + cfg.key);
      xhr.onload = function () {
        if (xhr.status < 200 || xhr.status >= 300) return cb(new Error('HTTP ' + xhr.status));
        try {
          var d = JSON.parse(xhr.responseText);
          var content = ((((d.choices || [])[0] || {}).message || {}).content) || '';
          cb(null, content);
        } catch (e) { cb(e); }
      };
      xhr.onerror = function () { cb(new Error('网络不可用')); };
      xhr.ontimeout = function () { cb(new Error('生成超时')); };
      xhr.send(JSON.stringify({ model: cfg.model, temperature: 0.9, stream: false, messages: [{ role: 'user', content: prompt }] }));
    } catch (e) { cb(e); }
  }
  function parseObj(text) {
    var t = String(text || '').replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
    var a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a >= 0 && b > a) {
      try { var o = JSON.parse(t.slice(a, b + 1)); if (o && typeof o === 'object') return o; } catch (e) {}
    }
    return null;
  }
  function ensureLong(text, fallback) {
    var t = String(text || '').trim();
    if (Array.from(t).length >= 600) return t;
    var extra = fallback.fulltext.split('\n\n').slice(t ? 1 : 0).join('\n\n');
    return (t ? t + '\n\n' : '') + extra;
  }
  function setBusy(on, btn, label) {
    busy = on;
    if (btn) {
      btn.disabled = on;
      if (btn.id === 'fq-banner-gen') {
        if (on) btn.textContent = '✍ 码字中…';
        else btn.textContent = label || '↻ 生成同人文';
      } else {
        btn.classList.toggle('busy', !!on);
      }
    }
  }
  /* 横幅「一键生成」与顶栏「↻ 刷新创作」共用同一条生成链：
     均按当前板块 + 已选同人梗（未选则随机）生成长篇开篇，不自动加入书架。 */
  function bannerGenerate(trigger) {
    if (busy) return toast('正在生成，请稍等…');
    var isRefresh = trigger === 'refresh';
    var btn = q(isRefresh ? '#fq-top-refresh' : '#fq-banner-gen');
    var cats = (state.cats || []).filter(function (c) { return c !== '推荐'; });
    var cat = ui.cat === '推荐' ? pick(cats.length ? cats : ['都市'], Date.now()) : ui.cat;
    var trope = ui.trope || pick(state.tropes || ['双向奔赴'], Date.now() + 7);
    var cp = ((state && state.cps) || []).filter(function (c) { return c && c.left && c.right; })[0];
    var cpText = cp ? (cp.left + ' × ' + cp.right) : '两位虚构主角（自创人设，保持性格一致）';
    var avoid = allPosts().slice(0, 8).map(function (x) { return x.title; }).join(' / ');
    var prompt =
      '你是一位擅长番茄/晋江风格的中文网络小说作者。请为「' + cat + '」板块创作一篇同人文的开篇（第一章），可结合同人梗「' + trope + '」，人物参考：' + cpText + '。\n' +
      '硬性要求：\n' +
      '1. 正文 fulltext 必须是完整、连贯、有画面感的第三人称中文小说，至少 1500 字，用 \\n\\n 分段，包含环境、动作、对话、心理与情绪递进；严禁只写一小段或写大纲。\n' +
      '2. 标题 title 要有文学美感（如《于凛冬中吻你》），不要「XX和XX的故事」；结尾在关键处留悬念，让人想看下一章。\n' +
      '3. 附 60 字以内简介 synopsis、一句作者有话说 author_words、3~4 个标签 tags 数组。\n' +
      '4. 内容健康向，严禁露骨色情、未成年人不当内容或违法情节，严禁引用任何私密聊天记录。\n' +
      '5. 避免与已有标题重复：' + (avoid || '无') + '。\n' +
      '6. 只输出一个纯净 JSON 对象，不要解释或代码块：{"title":"","synopsis":"","fulltext":"","author_words":"","tags":[]}';
    setBusy(true, btn);
    q('#fq-banner-sub').textContent = '正在为「' + cat + '」创作「' + trope + '」长篇同人文…';
    toast('正在为「' + cat + '」按「' + trope + '」生成同人文…');
    function finish(obj, fromAI) {
      var title = String((obj && obj.title) || '').trim() || ('【' + cat + '】未完的约定');
      var fallback = composeLongChapter({ id: title + Date.now(), category: cat, title: title }, 1, trope);
      var full = ensureLong(obj && obj.fulltext, fallback);
      var p = {
        id: uid(), category: cat, title: title,
        author: fromAI ? (state.profile.name || '番茄写手') : '番茄AI码字机',
        avatar: '番', time: nowText(),
        text: full.slice(0, 120),
        synopsis: String((obj && obj.synopsis) || '').trim() || ('【' + cat + '】' + trope + ' · 连载开篇'),
        full: full,
        authorWords: String((obj && obj.author_words) || '').trim() || fallback.author_words,
        tags: (Array.isArray(obj && obj.tags) && obj.tags.length ? obj.tags : ['#' + cat, '#' + trope, '#连载']).map(function (t) { return '#' + String(t).replace(/^#/, ''); }),
        likes: 12, comments: 2, stars: 3,
        liked: false, starred: false,
        chapters: [{ title: '第一章：' + title.replace(/^第[^章]*章[:：]?\s*/, ''), content: full, author_words: fallback.author_words }],
        commentList: [{ user: '番茄书虫', text: '开篇就有画面感了，收藏追更！', time: nowText() }]
      };
      state.myPosts.unshift(p);
      save();
      ui.cat = cat;
      if (ui.page !== 'home') go('home', false);
      else renderHome();
      setBusy(false, btn, '↻ 生成同人文');
      toast('已生成《' + title + '》· ' + Array.from(full).length + ' 字，可手动加入书架');
    }
    loadApiCfg(function (cfg) {
      if (!cfg) return finish(null, false);
      aiChat(cfg, prompt, function (err, content) {
        var obj = err ? null : parseObj(content);
        if (!obj || !obj.fulltext || !String(obj.fulltext).trim()) return finish(obj, false);
        finish(obj, true);
      });
    });
  }
  function generateNextChapter(postId) {
    if (busy) return toast('作者正在码字中，请稍等…');
    var p = findPost(postId);
    if (!p) return;
    if (state.shelf.indexOf(p.id) < 0) return toast('先「加入书架 / 收藏」后再催更生成下一章');
    var chs = (p.chapters && p.chapters.length) ? p.chapters : [{ title: '第一章', content: p.full || p.text }];
    if (!p.chapters) p.chapters = chs;
    var num = chs.length + 1;
    var fallback = composeLongChapter(p, num);
    var btn = q('#fq-chapter-next-btn') || q('#fq-novel-next-btn');
    setBusy(true, btn);
    toast('正在为《' + p.title.replace(/^【[^】]+】/, '') + '》码第 ' + num + ' 章…');
    var prev = chs.slice(-2).map(function (c, i) {
      return '【' + c.title + '】\n' + String(c.content || '').slice(-2600);
    }).join('\n\n');
    var prompt =
      '你是一位顶级中文网络小说作者。请为下面这部连载作品续写第 ' + num + ' 章，必须与前文紧密衔接，人物性格不OOC。\n' +
      '【作品信息】标题：《' + p.title + '》；分类：' + (p.category || '都市') + '；标签：' + (p.tags || []).join('、') + '；简介：' + (p.synopsis || '无') + '\n' +
      '【前情提要】\n' + (prev || (p.full || p.text || '')) + '\n\n' +
      '硬性要求：\n' +
      '1. 正文 fulltext 至少 1500 字，第三人称，分段自然（用 \\n\\n），有环境、动作、对话、心理与情绪递进；严禁只写几句话或写大纲，严禁重复前文情节。\n' +
      '2. 标题 title 简短有美感，不要带「第几章」前缀；附一句作者有话说 author_words。\n' +
      '3. 内容健康向，严禁露骨色情、未成年人不当内容或违法情节。\n' +
      '4. 只输出一个纯净 JSON 对象：{"title":"","fulltext":"","author_words":""}';
    function finish(obj, fromAI) {
      var rawTitle = String((obj && obj.title) || '').trim().replace(/^第\S+章[:：]\s*/, '');
      var title = '第' + (CN_NUM[num - 1] || num) + '章：' + (rawTitle || fallback.title.split('：')[1] || '新的线索');
      var content = ensureLong(obj && obj.fulltext, fallback);
      p.chapters.push({
        title: title, content: content,
        author_words: String((obj && obj.author_words) || '').trim() || fallback.author_words
      });
      p.text = String(p.chapters[0].content || content).slice(0, 120);
      p.full = p.chapters[0].content || content;
      save();
      setBusy(false, btn);
      if (fromAI) toast('第 ' + num + ' 章已生成 · ' + Array.from(content).length + ' 字');
      else toast('第 ' + num + ' 章已续写（离线长篇）· ' + Array.from(content).length + ' 字');
      if (ui.page === 'chapter') {
        ui.readChapter = p.chapters.length - 1;
        renderChapter();
      } else if (ui.page === 'novel-detail') {
        renderNovelDetail();
      } else if (ui.page === 'post-detail') {
        renderPostDetail();
      }
    }
    loadApiCfg(function (cfg) {
      if (!cfg) return finish(null, false);
      aiChat(cfg, prompt, function (err, content) {
        var obj = err ? null : parseObj(content);
        if (!obj || !obj.fulltext || !String(obj.fulltext).trim()) return finish(obj, false);
        finish(obj, true);
      });
    });
  }

  function toast(msg) {
    var el = q('.fq-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('show'); }, 1800);
  }

  /* ---------- 页面导航 ---------- */
  function go(page, push) {
    if (push !== false && ui.page !== page) ui.history.push(ui.page);
    ui.page = page;
    qa('.fq-page').forEach(function (el) {
      el.classList.toggle('active', el.getAttribute('data-page') === page);
    });
    var active = q('.fq-page.active');
    if (active) active.scrollTop = 0;
    var mainNav = ['home', 'bookshelf', 'ranking', 'my'];
    qa('.fq-nav-item').forEach(function (el) {
      el.classList.toggle('active', el.getAttribute('data-nav') === page ||
        (el.getAttribute('data-nav') === 'home' && (page === 'post-detail' || page === 'novel-detail' || page === 'chapter' || page === 'cp-list' || page === 'cp-edit' || page === 'my-posts')));
    });
    qa('.fq-tabs').forEach(function (el) {
      el.style.display = (mainNav.indexOf(page) >= 0 && page === 'home') ? 'flex' : 'none';
    });
    if (page === 'home') renderHome();
    else if (page === 'bookshelf') renderShelf();
    else if (page === 'ranking') renderRanking();
    else if (page === 'my') renderMy();
    else if (page === 'my-posts') renderMyPosts();
    else if (page === 'cp-list') renderCpList();
    else if (page === 'novel-detail') renderNovelDetail();
    else if (page === 'chapter') renderChapter();
    else if (page === 'post-detail') renderPostDetail();
    if (page !== 'publish') save();
  }
  function back() {
    var prev = ui.history.pop() || 'home';
    go(prev, false);
  }

  /* ---------- 首页 ---------- */
  function renderTabs() {
    var box = q('.fq-tabs');
    if (!box) return;
    box.innerHTML = state.cats.map(function (c) {
      return '<div class="fq-tab' + (ui.cat === c ? ' active' : '') + '" data-cat="' + esc(c) + '">' + esc(c) + '</div>';
    }).join('') + '<button class="fq-tab-manage" data-act="manage-tags">管理</button>';
  }
  function updateBannerSub() {
    var sub = q('#fq-banner-sub');
    if (sub) sub.textContent = '当前：' + ui.cat + ' · 同人梗：' + (ui.trope || '随机') + ' · 一键生成';
    var searchBtn = q('#fq-top-search');
    if (searchBtn) searchBtn.classList.toggle('has-trope', !!ui.trope);
  }
  function renderHome() {
    renderTabs();
    updateBannerSub();
    var sec = q('#fq-home-section');
    if (sec) sec.innerHTML = esc(ui.cat === '推荐' ? '精选推荐' : ui.cat + '板块') + ' <small id="fq-home-count"></small>';
    var list = allPosts();
    if (ui.cat !== '推荐') {
      list = list.filter(function (p) {
        return p.category === ui.cat || (p.tags || []).some(function (t) { return t.indexOf(ui.cat) >= 0; });
      });
    }
    var wrap = q('#fq-home-list');
    if (!wrap) return;
    if (!list.length) {
      wrap.innerHTML = '<div style="text-align:center;color:#a4a9b2;font-size:12px;padding:36px 0;">这个分类还没有作品，去「发布」写第一篇吧～</div>';
      return;
    }
    wrap.innerHTML = list.map(function (p) {
      var av = p.avatarImg ? '<img src="' + esc(p.avatarImg) + '" alt="">' : esc(p.avatar || p.author.slice(0, 1));
      return '<div class="fq-post-card" data-open-post="' + esc(p.id) + '">' +
        '<div class="fq-post-head"><div class="fq-avatar">' + av + '</div>' +
        '<div class="fq-post-user"><div class="fq-post-name">' + esc(p.author) + '</div>' +
        '<div class="fq-post-time">' + esc(p.time || nowText()) + '</div></div></div>' +
        '<div class="fq-post-title">' + esc(p.title) + '</div>' +
        '<div class="fq-post-text">' + esc(p.text) + '</div>' +
        '<div class="fq-tags">' + (p.tags || []).map(function (t) { return '<span class="fq-tag">' + esc(t) + '</span>'; }).join('') + '</div>' +
        '<div class="fq-post-actions">' +
        '<span class="fq-action' + (p.liked ? ' on' : '') + '" data-act="like" data-id="' + esc(p.id) + '">♥ ' + (p.likes || 0) + '</span>' +
        '<span class="fq-action" data-act="comment" data-id="' + esc(p.id) + '">💬 ' + ((p.commentList || []).length || p.comments || 0) + '</span>' +
        '<span class="fq-action' + (p.starred ? ' on' : '') + '" data-act="star" data-id="' + esc(p.id) + '">★ ' + (p.stars || 0) + '</span>' +
        '<span class="fq-action' + (state.shelf.indexOf(p.id) >= 0 ? ' on' : '') + '" data-act="shelf" data-id="' + esc(p.id) + '">' + (state.shelf.indexOf(p.id) >= 0 ? '✓ 已在书架' : '＋ 加入书架') + '</span>' +
        '</div></div>';
    }).join('');
  }

  /* ---------- 帖子详情 ---------- */
  function renderPostDetail() {
    var p = findPost(ui.detailPost);
    if (!p) return back();
    q('#fq-detail-title').textContent = p.title;
    q('#fq-detail-text').textContent = p.full || p.text;
    q('#fq-detail-tags').innerHTML = (p.tags || []).map(function (t) { return '<span class="fq-tag">' + esc(t) + '</span>'; }).join('') +
      (p.authorWords ? '<span class="fq-tag">作者有话说：' + esc(p.authorWords) + '</span>' : '');
    var acts = '<div class="fq-post-actions">' +
      '<span class="fq-action' + (p.liked ? ' on' : '') + '" data-act="like" data-id="' + esc(p.id) + '">♥ ' + (p.likes || 0) + '</span>' +
      '<span class="fq-action' + (p.starred ? ' on' : '') + '" data-act="star" data-id="' + esc(p.id) + '">★ ' + (p.stars || 0) + '</span>' +
      '<span class="fq-action" data-act="shelf" data-id="' + esc(p.id) + '">' + (state.shelf.indexOf(p.id) >= 0 ? '✓ 已在书架' : '＋ 加入书架') + '</span>' +
      (p.chapters && p.chapters.length ? '<span class="fq-action" data-act="read-book" data-id="' + esc(p.id) + '">📖 开始阅读</span>' : '') +
      (state.shelf.indexOf(p.id) >= 0 ? '<span class="fq-action fq-gen-next" data-act="gen-next" data-id="' + esc(p.id) + '">✍ 生成下一章</span>' : '') +
      '</div>';
    q('#fq-detail-actions').innerHTML = acts;
    renderComments('#fq-detail-comments', p);
  }
  function renderComments(sel, p) {
    var box = q(sel);
    if (!box) return;
    var list = p.commentList || [];
    box.innerHTML = list.length ? list.map(function (c) {
      return '<div class="fq-comment"><b>' + esc(c.user) + '</b>：' + esc(c.text) + '<span>' + esc(c.time) + '</span></div>';
    }).join('') : '<div style="font-size:12px;color:#a4a9b2;">还没有评论，来抢沙发吧～</div>';
  }
  function addComment(inputSel, target, listSel) {
    var inp = q(inputSel);
    if (!inp) return;
    var txt = inp.value.trim();
    if (!txt) return toast('先写点什么吧');
    if (!target.commentList) target.commentList = [];
    target.commentList.push({ user: state.profile.name, text: txt, time: nowText() });
    target.comments = (target.comments || 0) + 1;
    inp.value = '';
    save();
    if (listSel) renderComments(listSel, target);
    else renderPostDetail();
    toast('评论已发布');
  }

  /* ---------- 书架 ---------- */
  function renderShelf() {
    var grid = q('#fq-bookshelf-grid');
    if (!grid) return;
    grid.classList.toggle('manage', ui.manage);
    grid.classList.toggle('cols-3', ui.shelfCols !== 4);
    grid.classList.toggle('cols-4', ui.shelfCols === 4);
    qa('#fq-cols-switch button').forEach(function (b) {
      b.classList.toggle('active', parseInt(b.dataset.cols, 10) === ui.shelfCols);
    });
    q('#fq-batch-bar').classList.toggle('show', ui.manage);
    var list = state.shelf.map(findPost).filter(Boolean);
    if (!list.length) {
      grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:#a4a9b2;font-size:12px;padding:40px 0;">书架还是空的，去首页挑本喜欢的书吧～</div>';
    } else {
      grid.innerHTML = list.map(function (p) {
        return '<div class="fq-book-item' + (ui.selected[p.id] ? ' selected' : '') + '" data-book="' + esc(p.id) + '">' +
          '<div class="fq-book-cover">' + esc(p.title.replace(/^【[^】]+】/, '')) + '</div>' +
          '<div class="fq-check">' + (ui.selected[p.id] ? '✓' : '') + '</div>' +
          '<div class="fq-book-name">' + esc(p.title) + '</div>' +
          '<div class="fq-book-meta">' + esc(p.author) + ' · ' + ((p.chapters || []).length) + '章</div></div>';
      }).join('');
    }
    var n = Object.keys(ui.selected).filter(function (k) { return ui.selected[k]; }).length;
    q('#fq-selected-count').textContent = n;
  }
  function toggleShelf(id) {
    var i = state.shelf.indexOf(id);
    if (i >= 0) { state.shelf.splice(i, 1); toast('已从书架移除'); }
    else { state.shelf.push(id); toast('已加入书架，点「生成下一章」可续写'); }
    save();
    renderShelf();
    if (ui.page === 'post-detail') renderPostDetail();
    else if (ui.page === 'novel-detail') renderNovelDetail();
    else if (ui.page === 'chapter') renderChapter();
  }

  /* ---------- 书籍详情与章节阅读 ---------- */
  function renderNovelDetail() {
    var p = findPost(ui.detailBook);
    if (!p) return back();
    q('#fq-novel-cover').textContent = p.title.replace(/^【[^】]+】/, '');
    q('#fq-novel-title').textContent = p.title;
    q('#fq-novel-author').textContent = '作者：' + p.author + ' · ' + (p.category || '都市');
    var inShelf = state.shelf.indexOf(p.id) >= 0;
    q('#fq-novel-status').textContent = inShelf ? '已在书架 · 连载中' : '连载中';
    q('#fq-novel-shelf-btn').textContent = inShelf ? '✓ 已在书架' : '＋ 加入书架';
    var nextBtn = q('#fq-novel-next-btn');
    if (nextBtn) nextBtn.style.display = inShelf ? '' : 'none';
    var chs = p.chapters && p.chapters.length ? p.chapters : [{ title: '第一章', content: p.full || p.text }];
    var cnt = q('#fq-chapter-count');
    if (cnt) cnt.textContent = '共 ' + chs.length + ' 章';
    q('#fq-chapters-list').innerHTML = chs.map(function (c, i) {
      return '<div class="fq-chapter-row" data-read="' + esc(p.id) + '" data-idx="' + i + '"><span>' + esc(c.title) + '</span><span style="color:#a4a9b2">' + Array.from(c.content || '').length + ' 字 ›</span></div>';
    }).join('');
  }
  function renderChapter() {
    var p = findPost(ui.detailBook);
    if (!p) return back();
    var chs = p.chapters && p.chapters.length ? p.chapters : [{ title: '第一章', content: p.full || p.text }];
    var idx = ui.readChapter || 0;
    var ch = chs[idx] || chs[0];
    q('#fq-chapter-title').textContent = ch.title;
    q('#fq-reader-body').textContent = ch.content;
    var cbtn = q('#fq-chapter-next-btn');
    if (cbtn) cbtn.style.display = (state.shelf.indexOf(p.id) >= 0) ? '' : 'none';
    q('#fq-chapter-comments').innerHTML = '<div style="font-size:12px;color:#a4a9b2;">本章 ' + Array.from(ch.content || '').length + ' 字 · ' +
      (state.shelf.indexOf(p.id) >= 0 ? '点右下「✍ 下章」可继续生成' : '加入书架后可生成下一章') + '</div>';
    q('#fq-chapter-input').value = '';
    save();
  }

  /* ---------- 排行榜 ---------- */
  function renderRanking() {
    qa('.fq-rank-tab').forEach(function (el) {
      el.classList.toggle('active', el.getAttribute('data-rank') === ui.rank);
    });
    var list = allPosts().slice();
    if (ui.rank === 'new') list.reverse();
    else if (ui.rank === 'collection') list.sort(function (a, b) { return (b.stars || 0) - (a.stars || 0); });
    else list.sort(function (a, b) { return (b.likes || 0) - (a.likes || 0); });
    q('#fq-rank-list').innerHTML = list.map(function (p, i) {
      return '<div class="fq-rank-row" data-open-post="' + esc(p.id) + '">' +
        '<div class="fq-rank-num' + (i < 3 ? ' top' + (i + 1) : '') + '">' + (i + 1) + '</div>' +
        '<div class="fq-rank-info"><div class="fq-rank-title">' + esc(p.title) + '</div>' +
        '<div class="fq-rank-meta">' + esc(p.author) + ' · 热度 ' + (p.likes || 0) + ' · 收藏 ' + (p.stars || 0) + '</div></div>' +
        '<span style="color:#a4a9b2">›</span></div>';
    }).join('');
  }

  /* ---------- 我的 / 我发布的 / CP ---------- */
  function renderMy() {
    q('#fq-profile-name').textContent = state.profile.name;
    q('#fq-profile-id').textContent = 'ID: ' + state.profile.id;
    q('#fq-profile-avatar').innerHTML = state.profile.avatar ? '<img src="' + esc(state.profile.avatar) + '" alt="">' : esc(state.profile.name.slice(0, 1));
    q('#fq-stat-heat').textContent = state.profile.heat;
    q('#fq-stat-fans').textContent = state.profile.fans;
    q('#fq-stat-following').textContent = state.profile.following;
  }
  function renderMyPosts() {
    var list = state.myPosts;
    q('#fq-my-posts-list').innerHTML = list.length ? list.map(function (p) {
      return '<div class="fq-post-card" data-open-post="' + esc(p.id) + '">' +
        '<div class="fq-post-title">' + esc(p.title) + '</div>' +
        '<div class="fq-post-text">' + esc(p.text) + '</div>' +
        '<div class="fq-tags"><span class="fq-tag">' + esc(p.category) + '</span><span class="fq-tag">' + esc(p.time) + '</span></div></div>';
    }).join('') : '<div style="text-align:center;color:#a4a9b2;font-size:12px;padding:36px 0;">还没有发布过作品</div>';
  }
  function renderCpList() {
    q('#fq-cp-list').innerHTML = state.cps.length ? state.cps.map(function (c) {
      return '<div class="fq-cp-card"><div class="fq-cp-pair">' + esc(c.left) + ' × ' + esc(c.right) +
        '<small>' + esc(c.leftBio || '') + ' / ' + esc(c.rightBio || '') + '</small></div>' +
        '<button class="fq-cp-del" data-cp-del="' + esc(c.id) + '">删除</button></div>';
    }).join('') : '<div style="text-align:center;color:#a4a9b2;font-size:12px;padding:36px 0;">还没有添加 CP</div>';
  }

  /* ---------- 发布 ---------- */
  function renderPublishPicker() {
    q('#fq-publish-cats').innerHTML = state.cats.filter(function (c) { return c !== '推荐'; }).map(function (c) {
      return '<div class="fq-cat-chip' + (ui.publishCat === c ? ' active' : '') + '" data-pub-cat="' + esc(c) + '">' + esc(c) + '</div>';
    }).join('');
    q('#fq-publish-tags').innerHTML = ui.publishTags.map(function (t) {
      return '<span class="fq-tag" style="margin-right:5px;">' + esc(t) + ' <b data-pub-tag-del="' + esc(t) + '" style="cursor:pointer;">×</b></span>';
    }).join('');
  }
  function submitPost() {
    var title = q('#fq-publish-title').value.trim();
    var text = q('#fq-publish-content').value.trim();
    var words = q('#fq-publish-author-words').value.trim();
    if (!title || !text) return toast('标题和正文都不能为空');
    var tags = ui.publishTags.map(function (t) { return '#' + t; });
    if (tags.indexOf('#' + ui.publishCat) < 0) tags.unshift('#' + ui.publishCat);
    var p = {
      id: uid(), category: ui.publishCat, title: title,
      author: state.profile.name, avatar: state.profile.name.slice(0, 1),
      time: nowText(), text: text.slice(0, 120), full: text,
      authorWords: words, tags: tags, likes: 0, comments: 0, stars: 0,
      liked: false, starred: false,
      chapters: [{ title: '第一章', content: text }],
      commentList: []
    };
    state.myPosts.unshift(p);
    save();
    q('#fq-publish-title').value = '';
    q('#fq-publish-content').value = '';
    q('#fq-publish-author-words').value = '';
    q('#fq-publish-word-count').textContent = '0 字';
    ui.publishTags = [];
    renderPublishPicker();
    toast('发布成功，可手动加入书架');
    go('home', false);
  }

  /* ---------- 弹窗 ---------- */
  function showModal(id) { var el = q('#' + id); if (el) el.classList.add('show'); }
  function hideModal(id) { var el = q('#' + id); if (el) el.classList.remove('show'); }
  function openTagModal() {
    q('#fq-tag-input').value = '';
    q('#fq-tag-list').innerHTML = state.cats.filter(function (c) { return c !== '推荐'; }).map(function (c) {
      return '<span class="fq-tag" style="font-size:12px;padding:5px 10px;margin:3px;">' + esc(c) +
        (CATS.indexOf(c) < 0 ? ' <b data-del-cat="' + esc(c) + '" style="cursor:pointer;">×</b>' : '') + '</span>';
    }).join('');
    showModal('fq-modal-tags');
  }
  function openProfileModal() {
    q('#fq-edit-name').value = state.profile.name;
    q('#fq-edit-id').value = state.profile.id;
    showModal('fq-modal-profile');
  }
  function openCpModal() {
    q('#fq-cp-left').value = '';
    q('#fq-cp-right').value = '';
    showModal('fq-modal-cp');
  }
  function openFilterModal() {
    q('#fq-trope-list').innerHTML = '<div class="fq-cat-chip' + (!ui.trope ? ' active' : '') + '" data-trope="__none__">不限（随机）</div>' +
      state.tropes.map(function (t) {
        return '<div class="fq-cat-chip' + (ui.trope === t ? ' active' : '') + '" data-trope="' + esc(t) + '">' + esc(t) + '</div>';
      }).join('');
    q('#fq-trope-input').value = '';
    showModal('fq-modal-filter');
  }
  function selectTrope(t) {
    ui.trope = (t && t !== '__none__') ? t : '';
    state.activeTrope = ui.trope;
    save();
    updateBannerSub();
    toast(ui.trope ? '已选同人梗「' + ui.trope + '」，点顶部 ↻ 按此梗刷新创作' : '已设为随机同人梗');
  }

  /* ---------- 事件绑定 ---------- */
  function bind() {
    var root = $(ROOT);
    if (!root || root.__fqBound) return;
    root.__fqBound = true;

    root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-cat],[data-act],[data-open-post],[data-nav],[data-book],[data-read],[data-rank],[data-pub-cat],[data-pub-tag-del],[data-cp-del],[data-del-cat],[data-trope],[data-modal],[data-close]');
      if (!t) return;
      var d = t.dataset;

      if (d.close !== undefined) { hideModal(d.close); return; }
      if (d.modal) {
        if (d.modal === 'tags') openTagModal();
        else if (d.modal === 'profile') openProfileModal();
        else if (d.modal === 'cp') openCpModal();
        else if (d.modal === 'filter') openFilterModal();
        else showModal(d.modal);
        return;
      }
      if (d.nav) {
        if (d.nav === 'publish') { renderPublishPicker(); go('publish'); }
        else go(d.nav);
        return;
      }
      if (d.cat) { ui.cat = d.cat; renderHome(); return; }
      if (d.rank) { ui.rank = d.rank; renderRanking(); return; }
      if (d.pubCat) { ui.publishCat = d.pubCat; renderPublishPicker(); return; }
      if (d.pubTagDel) { ui.publishTags = ui.publishTags.filter(function (x) { return x !== d.pubTagDel; }); renderPublishPicker(); return; }
      if (d.delCat) {
        state.cats = state.cats.filter(function (c) { return c !== d.delCat; });
        save(); openTagModal(); renderTabs(); toast('已删除分类'); return;
      }
      if (d.trope) { selectTrope(d.trope); hideModal('fq-modal-filter'); return; }
      if (d.cpDel) {
        state.cps = state.cps.filter(function (c) { return c.id !== d.cpDel; });
        save(); renderCpList(); toast('已删除 CP'); return;
      }
      if (d.book) {
        if (ui.manage) {
          ui.selected[d.book] = !ui.selected[d.book];
          renderShelf();
        } else {
          ui.detailBook = d.book; ui.readChapter = 0; go('novel-detail');
        }
        return;
      }
      if (d.read) { ui.detailBook = d.read; ui.readChapter = parseInt(d.idx, 10) || 0; go('chapter'); return; }
      if (d.openPost) {
        ui.detailPost = d.openPost;
        if (e.target.closest('[data-act]')) return;
        go('post-detail');
        return;
      }
      if (d.act) {
        var id = d.id || (t.closest('[data-open-post]') || {}).dataset?.openPost;
        var p = findPost(id);
        if (!p) return;
        if (d.act === 'like') {
          p.liked = !p.liked; p.likes = (p.likes || 0) + (p.liked ? 1 : -1);
          save(); if (ui.page === 'home') renderHome(); else renderPostDetail();
        } else if (d.act === 'star') {
          p.starred = !p.starred; p.stars = (p.stars || 0) + (p.starred ? 1 : -1);
          save(); if (ui.page === 'home') renderHome(); else renderPostDetail();
        } else if (d.act === 'comment') {
          ui.detailPost = id; go('post-detail');
          setTimeout(function () { var c = q('#fq-detail-input'); if (c) c.focus(); }, 80);
        } else if (d.act === 'shelf') {
          toggleShelf(id);
        } else if (d.act === 'read-book') {
          ui.detailBook = id; ui.readChapter = 0; go('novel-detail');
        } else if (d.act === 'manage-tags') {
          openTagModal();
        } else if (d.act === 'gen-next') {
          generateNextChapter(id);
        }
        return;
      }
    });

    // 顶部栏
    q('.fq-back').addEventListener('click', function () {
      if (window.showScreen) window.showScreen('home-screen');
    });
    q('#fq-top-search').addEventListener('click', openFilterModal);
    q('#fq-top-refresh').addEventListener('click', function () { bannerGenerate('refresh'); });
    q('#fq-banner-gen').addEventListener('click', function () { bannerGenerate('banner'); });
    q('#fq-cols-switch').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cols]');
      if (!b) return;
      ui.shelfCols = parseInt(b.dataset.cols, 10) === 4 ? 4 : 3;
      state.shelfCols = ui.shelfCols;
      save(); renderShelf();
      toast('书架已切换为每行 ' + ui.shelfCols + ' 本');
    });
    q('#fq-trope-add').addEventListener('click', function () {
      var v = q('#fq-trope-input').value.trim().replace(/^#/, '');
      if (!v) return toast('请输入同人梗名称');
      if (state.tropes.indexOf(v) < 0) { state.tropes.push(v); save(); }
      selectTrope(v);
      hideModal('fq-modal-filter');
    });
    q('#fq-novel-next-btn').addEventListener('click', function () { generateNextChapter(ui.detailBook); });
    q('#fq-chapter-next-btn').addEventListener('click', function () { generateNextChapter(ui.detailBook); });
    // 子页返回
    qa('.fq-sub-back').forEach(function (b) { b.addEventListener('click', back); });
    // 书架管理 / 批量
    q('#fq-shelf-manage').addEventListener('click', function () {
      ui.manage = !ui.manage; ui.selected = {};
      q('#fq-shelf-manage').textContent = ui.manage ? '完成' : '☰';
      renderShelf();
    });
    q('#fq-select-all').addEventListener('click', function () {
      state.shelf.forEach(function (id) { ui.selected[id] = true; }); renderShelf();
    });
    q('#fq-delete-selected').addEventListener('click', function () {
      var ids = Object.keys(ui.selected).filter(function (k) { return ui.selected[k]; });
      state.shelf = state.shelf.filter(function (id) { return ids.indexOf(id) < 0; });
      ui.selected = {}; save(); renderShelf(); toast('已删除 ' + ids.length + ' 本');
    });
    // 书籍详情加入书架
    q('#fq-novel-shelf-btn').addEventListener('click', function () { toggleShelf(ui.detailBook); renderNovelDetail(); });
    // 评论提交
    q('#fq-detail-send').addEventListener('click', function () { addComment('#fq-detail-input', findPost(ui.detailPost), '#fq-detail-comments'); });
    q('#fq-chapter-send').addEventListener('click', function () { addComment('#fq-chapter-input', findPost(ui.detailBook), '#fq-chapter-comments'); });
    // 发布
    q('#fq-publish-submit').addEventListener('click', submitPost);
    q('#fq-publish-tag-input').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        var v = this.value.trim().replace(/^#/, '');
        if (v && ui.publishTags.indexOf(v) < 0) ui.publishTags.push(v);
        this.value = '';
        renderPublishPicker();
      }
    });
    q('#fq-publish-content').addEventListener('input', function () {
      q('#fq-publish-word-count').textContent = this.value.length + ' 字';
    });
    // 弹窗确认
    q('#fq-modal-tags-confirm').addEventListener('click', function () {
      var v = q('#fq-tag-input').value.trim().replace(/^#/, '');
      if (v && state.cats.indexOf(v) < 0) { state.cats.push(v); toast('已添加分类：' + v); }
      save(); renderTabs(); hideModal('fq-modal-tags');
    });
    q('#fq-modal-profile-confirm').addEventListener('click', function () {
      state.profile.name = q('#fq-edit-name').value.trim() || '番茄书虫';
      state.profile.id = q('#fq-edit-id').value.trim() || '12345678';
      save(); renderMy(); hideModal('fq-modal-profile'); toast('资料已更新');
    });
    q('#fq-modal-cp-confirm').addEventListener('click', function () {
      var l = q('#fq-cp-left').value.trim(), r = q('#fq-cp-right').value.trim();
      if (!l || !r) return toast('请填写双方昵称');
      state.cps.push({ id: uid(), left: l, right: r, leftBio: '', rightBio: '' });
      save(); renderCpList(); hideModal('fq-modal-cp'); toast('CP 已添加');
    });
    // 弹窗遮罩点击关闭
    qa('.fq-modal-mask').forEach(function (m) {
      m.addEventListener('click', function (e) { if (e.target === m) m.classList.remove('show'); });
    });
  }

  function init() {
    if (!$(ROOT)) return;
    load();
    bind();
    renderHome();
    renderMy();
    renderCpList();
    renderPublishPicker();
  }

  window.FanqieNative = {
    init: init,
    open: function () { if (window.showScreen) window.showScreen(ROOT); },
    go: go,
    back: back,
    generate: function () { bannerGenerate('banner'); },
    refresh: function () { bannerGenerate('refresh'); },
    selectTrope: selectTrope,
    generateNext: generateNextChapter,
    state: function () { return state; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
