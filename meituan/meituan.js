/* ==========================================================================
 * meituan.js —— 美团外卖模块（330小手机）
 * 覆盖黑市入口 openAuctionScreen()，一比一复刻外卖 / 优惠券 / 订单机制
 * 依赖：全局 showScreen()（EPHONE 主程序）；数据存 localStorage
 * ========================================================================== */
(function () {
  'use strict';

  /* ---------------- 数据 ---------------- */
  function D(id, name, emoji, desc, price, sales) {
    return { id: id, name: name, emoji: emoji, desc: desc, price: price, sales: sales };
  }
  function C(name, dishes) { return { name: name, dishes: dishes }; }

  var SHOPS = [
    {
      id: 's1', name: '蜜雪冰城（望京店）', emoji: '🧋',
      bg: 'linear-gradient(135deg,#ff8fb1,#ff4d6d)', score: '4.8', sales: '月售3000+',
      time: '25分钟', dist: '0.8km', fee: 2, min: 15,
      promos: [{ t: '满20减5' }, { t: '满35减10' }, { t: '新客立减4', n: 1 }],
      notice: '欢迎光临！下单即赠小料一份，好评返现2元～',
      cats: [
        C('🔥 热销榜', [
          D('s1a', '珍珠奶茶（大杯）', '🧋', '经典珍珠 Q弹爽滑 大杯700ml', 9, '月售1200+'),
          D('s1b', '冰鲜柠檬水', '🍋', '新鲜柠檬 清爽解腻 大杯', 7, '月售980+'),
          D('s1c', '摩天脆脆冰淇淋', '🍦', '香脆蛋筒 奶香浓郁', 6, '月售760+')
        ]),
        C('🥤 奶茶专区', [
          D('s1d', '杨枝甘露', '🥭', '芒果+西柚+椰浆 招牌', 12, '月售540+'),
          D('s1e', ' black糖珍珠鲜奶', '🥛', '黑糖挂壁 鲜奶现煮', 11, '月售430+'),
          D('s1f', '茉莉奶绿', '🍵', '茉莉花香 清爽不腻', 9, '月售380+')
        ]),
        C('🍧 冰品甜点', [
          D('s1g', '圣代（巧克力）', '🍨', '浓郁巧克力酱 加坚果碎', 8, '月售290+'),
          D('s1h', '摇摇奶昔（草莓）', '🍓', '草莓果粒 奶香绵密', 10, '月售210+')
        ])
      ]
    },
    {
      id: 's2', name: '麦当劳麦乐送（望京店）', emoji: '🍔',
      bg: 'linear-gradient(135deg,#ffcf33,#ff8a00)', score: '4.9', sales: '月售5000+',
      time: '30分钟', dist: '1.2km', fee: 3, min: 20,
      promos: [{ t: '满50减12' }, { t: '满80减20' }, { t: '免配送费', n: 1 }],
      notice: '麦乐送专送，热乎乎送到家。会员下单再享9折！',
      cats: [
        C('🔥 超值套餐', [
          D('s2a', '巨无霸套餐', '🍔', '巨无霸+中薯+中可乐', 39.9, '月售1600+'),
          D('s2b', '麦辣鸡腿堡套餐', '🍗', '麦辣鸡腿堡+小薯+雪碧', 32.9, '月售1300+'),
          D('s2c', '板烧鸡腿堡套餐', '🍔', '板烧堡+中薯+中可乐', 36.9, '月售890+')
        ]),
        C('🍟 单点美味', [
          D('s2d', '巨无霸汉堡', '🍔', '双层牛肉 经典滋味', 24, '月售2100+'),
          D('s2e', '麦辣鸡腿堡', '🍗', '香辣酥脆 鸡腿肉', 21, '月售1800+'),
          D('s2f', '中份薯条', '🍟', '现炸薯条 外酥里嫩', 12, '月售2600+'),
          D('s2g', '麦乐鸡（5块）', '🍗', '配甜酸酱 鸡块', 15, '月售1100+')
        ]),
        C('🥤 饮品甜品', [
          D('s2h', '中杯可乐', '🥤', '冰爽可口', 9, '月售3000+'),
          D('s2i', '草莓圣代', '🍨', '草莓果酱 奶油绵密', 11, '月售620+')
        ])
      ]
    },
    {
      id: 's3', name: '兰州牛肉面（阜通店）', emoji: '🍜',
      bg: 'linear-gradient(135deg,#f5b97a,#e07a3f)', score: '4.7', sales: '月售2000+',
      time: '20分钟', dist: '0.5km', fee: 1, min: 12,
      promos: [{ t: '满25减6' }, { t: '满40减12' }],
      notice: '一清二白三红四绿，手工拉面，汤头每天现熬。',
      cats: [
        C('🔥 招牌面食', [
          D('s3a', '招牌牛肉面', '🍜', '清汤牛肉 手工拉面 加香菜蒜苗', 18, '月售1500+'),
          D('s3b', '红烧牛肉面', '🍲', '浓香红烧 牛肉软烂', 24, '月售900+'),
          D('s3c', '番茄鸡蛋面', '🍅', '酸甜开胃 鸡蛋滑嫩', 16, '月售680+')
        ]),
        C('🥟 小吃凉菜', [
          D('s3d', '牛肉馅饼', '🥮', '现烤酥皮 牛肉馅足', 8, '月售730+'),
          D('s3e', '凉拌黄瓜', '🥒', '爽口开胃', 6, '月售520+'),
          D('s3f', '卤蛋', '🥚', '入味卤香', 3, '月售880+')
        ])
      ]
    },
    {
      id: 's4', name: '沙县小吃（花家地店）', emoji: '🥟',
      bg: 'linear-gradient(135deg,#a8d8a0,#5fa862)', score: '4.6', sales: '月售1800+',
      time: '28分钟', dist: '1.5km', fee: 2, min: 15,
      promos: [{ t: '满30减8' }, { t: '新客立减5', n: 1 }],
      notice: '正宗沙县口味，经济实惠，量大管饱。',
      cats: [
        C('🔥 招牌必点', [
          D('s4a', '蒸饺（10只）', '🥟', '皮薄馅大 现蒸热乎', 15, '月售1100+'),
          D('s4b', '拌面', '🍜', '花生酱香浓 拌匀更好吃', 8, '月售1500+'),
          D('s4c', '炖罐（土鸡）', '🍲', '慢炖3小时 汤鲜味美', 18, '月售760+')
        ]),
        C('🍚 盖饭套餐', [
          D('s4d', '卤肉饭', '🍛', '卤肉软烂 配上小菜', 17, '月售890+'),
          D('s4e', '鸡腿饭', '🍗', '大鸡腿+青菜+卤蛋', 19, '月售670+')
        ])
      ]
    },
    {
      id: 's5', name: '瑞幸咖啡（望京SOHO店）', emoji: '☕',
      bg: 'linear-gradient(135deg,#7aa5ff,#3457d5)', score: '4.8', sales: '月售2600+',
      time: '18分钟', dist: '0.3km', fee: 0, min: 18,
      promos: [{ t: '满30减10' }, { t: '免配送费' }, { t: '新客9.9', n: 1 }],
      notice: '专业咖啡新鲜式，下单现磨，最快18分钟送达。',
      cats: [
        C('🔥 人气推荐', [
          D('s5a', '生椰拿铁', '🥥', '椰香浓郁 咖啡醇厚', 18, '月售1800+'),
          D('s5b', '丝绒拿铁', '☕', '绵密奶泡 丝滑口感', 19, '月售1200+'),
          D('s5c', '橙C美式', '🍊', '鲜橙+美式 清爽提神', 17, '月售980+')
        ]),
        C('☕ 经典咖啡', [
          D('s5d', '美式（冰）', '🧊', '浓缩咖啡+冰水', 12, '月售1400+'),
          D('s5e', '拿铁（热）', '☕', '香浓牛奶+浓缩', 15, '月售760+')
        ])
      ]
    },
    {
      id: 's6', name: '华莱士·全鸡汉堡（望京店）', emoji: '🍗',
      bg: 'linear-gradient(135deg,#ff9c6a,#e8452f)', score: '4.5', sales: '月售1400+',
      time: '35分钟', dist: '2.1km', fee: 3, min: 18,
      promos: [{ t: '满40减15' }, { t: '满70减25' }],
      notice: '炸鸡汉堡专家，量大实惠，多人聚餐首选。',
      cats: [
        C('🔥 超值套餐', [
          D('s6a', '全鸡套餐', '🍗', '整只炸鸡+薯条+饮料', 45, '月售620+'),
          D('s6b', '双层汉堡套餐', '🍔', '双层堡+薯条+可乐', 29, '月售810+')
        ]),
        C('🍗 单点', [
          D('s6c', '香辣鸡腿堡', '🍔', '酥脆鸡腿肉', 16, '月售1100+'),
          D('s6d', '炸鸡块（6块）', '🍗', '外酥里嫩', 18, '月售730+'),
          D('s6e', '薯条（大）', '🍟', '现炸香脆', 11, '月售890+')
        ])
      ]
    },
    {
      id: 's7', name: '袁记云饺（望京店）', emoji: '🥟',
      bg: 'linear-gradient(135deg,#f3d8a8,#c9974f)', score: '4.7', sales: '月售1600+',
      time: '26分钟', dist: '1.0km', fee: 2, min: 16,
      promos: [{ t: '满35减8' }, { t: '满60减18' }],
      notice: '手工现包云饺，皮薄馅足，每日新鲜。',
      cats: [
        C('🔥 招牌云饺', [
          D('s7a', '鲜虾蟹籽云吞', '🥟', '整颗鲜虾+蟹籽 招牌', 26, '月售920+'),
          D('s7b', '玉米猪肉饺', '🌽', '甜玉米+猪肉 清甜', 20, '月售780+'),
          D('s7c', '韭菜鸡蛋饺', '🥬', '素馅鲜香', 18, '月售540+')
        ]),
        C('🍲 汤品', [
          D('s7d', '紫菜蛋花汤', '🍜', '清爽解腻', 5, '月售680+')
        ])
      ]
    },
    {
      id: 's8', name: '便利蜂（望京SOHO店）', emoji: '🏪',
      bg: 'linear-gradient(135deg,#7ed6b0,#2fa06e)', score: '4.9', sales: '月售4000+',
      time: '15分钟', dist: '0.2km', fee: 0, min: 10,
      promos: [{ t: '满20减4' }, { t: '满50减12' }, { t: '免配送费' }],
      notice: '24小时便利店，应急好物最快15分钟送达。',
      cats: [
        C('🔥 即时所需', [
          D('s8a', '现磨咖啡', '☕', '便利蜂现磨 美式', 9, '月售1600+'),
          D('s8b', '三明治（火腿）', '🥪', '新鲜现做 火腿芝士', 12, '月售890+'),
          D('s8c', '饭团（金枪鱼）', '🍙', '日式饭团 馅料足', 9, '月售760+')
        ]),
        C('🧃 饮料零食', [
          D('s8d', '冰可乐 330ml', '🥤', '冰爽畅快', 4, '月售2400+'),
          D('s8e', '薯片（原味）', '🍟', '酥脆零食', 8, '月售680+')
        ])
      ]
    }
  ];

  var COUPON_POOL = [
    { id: 'k1', title: '新人专享券', amt: 15, min: 30, scope: '平台通用', type: 'platform', days: 30 },
    { id: 'k2', title: '满减优惠券', amt: 8, min: 50, scope: '平台通用', type: 'platform', days: 7 },
    { id: 'k3', title: '奶茶店铺券', amt: 5, min: 20, scope: '蜜雪冰城（望京店）', type: 'shop', shopId: 's1', days: 14 },
    { id: 'k4', title: '麦乐送专享券', amt: 12, min: 60, scope: '麦当劳麦乐送', type: 'shop', shopId: 's2', days: 14 },
    { id: 'k5', title: '咖啡优惠券', amt: 6, min: 25, scope: '瑞幸咖啡', type: 'shop', shopId: 's5', days: 10 },
    { id: 'k6', title: '通用满减券', amt: 20, min: 80, scope: '平台通用', type: 'platform', days: 3 },
    { id: 'k7', title: '新店开业券', amt: 10, min: 35, scope: '平台通用', type: 'platform', days: 5 },
    { id: 'k8', title: '面食专享券', amt: 4, min: 18, scope: '兰州牛肉面', type: 'shop', shopId: 's3', days: 20 }
  ];

  var ADDRESSES = [
    { name: '李小明', phone: '138****6688', detail: '望京SOHO T1 1808室', tag: '公司' },
    { name: '李小明', phone: '138****6688', detail: '阜通东大街6号院 3号楼 502', tag: '家' }
  ];

  var STAGES = [
    { t: '商家已接单', sub: '商家正在确认你的订单' },
    { t: '商家制作中', sub: '后厨已经忙起来了，请稍等' },
    { t: '骑手已取餐', sub: '骑手已到店取餐，准备出发' },
    { t: '配送中', sub: '骑手正在飞奔，马上就到' },
    { t: '已送达', sub: '祝你用餐愉快，记得评价哦' }
  ];
  var STAGE_MS = 8000; // 每 8 秒推进一步（模拟真实配送节奏）

  /* ---------------- 状态存储 ---------------- */
  var KEY = 'mt_waimai_state_v2';
  var state = { claimed: {}, used: {}, cartShop: null, cart: {}, orders: [], addrIdx: 0, ratings: {} };

  function loadState() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          state = Object.assign(state, parsed);
        }
      }
    } catch (e) { /* 首次使用或数据损坏，用默认 */ }
    if (!state.claimed || !Object.keys(state.claimed).length) {
      // 新用户默认送两张券，方便体验优惠机制
      state.claimed = { k1: Date.now() + 30 * 864e5, k3: Date.now() + 14 * 864e5 };
    }
    state.cart = state.cart || {};
    state.used = state.used || {};
    state.orders = state.orders || [];
    state.ratings = state.ratings || {};
  }
  function saveState() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { }
  }

  /* ---------------- 工具 ---------------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) { return (Math.round(Number(n) * 100) / 100).toFixed(2).replace(/\.00$/, ''); }
  function shopById(id) {
    for (var i = 0; i < SHOPS.length; i++) if (SHOPS[i].id === id) return SHOPS[i];
    return null;
  }
  function couponById(id) {
    for (var i = 0; i < COUPON_POOL.length; i++) if (COUPON_POOL[i].id === id) return COUPON_POOL[i];
    return null;
  }
  function dishById(shop, id) {
    for (var i = 0; i < shop.cats.length; i++) {
      var ds = shop.cats[i].dishes;
      for (var j = 0; j < ds.length; j++) if (ds[j].id === id) return ds[j];
    }
    return null;
  }
  function qty(shopId, dishId) {
    var c = state.cart[shopId];
    return c && c[dishId] ? c[dishId] : 0;
  }
  function cartCount(shopId) {
    var c = state.cart[shopId], n = 0;
    if (c) Object.keys(c).forEach(function (k) { n += c[k]; });
    return n;
  }
  function cartSubtotal(shopId) {
    var shop = shopById(shopId), c = state.cart[shopId], sum = 0;
    if (!shop || !c) return 0;
    Object.keys(c).forEach(function (dishId) {
      var d = dishById(shop, dishId);
      if (d) sum += d.price * c[dishId];
    });
    return sum;
  }
  function toast(msg) {
    var t = $('mtToast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('show'); }, 1800);
  }

  /* ---------------- 视图切换 ---------------- */
  var currentView = 'home';
  var viewHistory = [];
  function showView(name, push) {
    if (push !== false && currentView !== name) viewHistory.push(currentView);
    currentView = name;
    document.querySelectorAll('.mt-view').forEach(function (v) {
      v.classList.toggle('active', v.getAttribute('data-view') === name);
    });
    var scroll = document.querySelector('.mt-view.active .mt-scroll');
    if (scroll) scroll.scrollTop = 0;
  }
  function mtBack() {
    var prev = viewHistory.pop();
    if (prev) showView(prev, false);
    else if (typeof window.showScreen === 'function') window.showScreen('home-screen');
  }

  /* ---------------- 内部状态（UI 用） ---------------- */
  var ui = {
    keyword: '', filter: 'default',
    shopId: null, catIdx: 0,
    checkoutCoupon: 'auto', payMethod: 'wechat',
    couponTab: 'center', orderTab: 'ongoing', rateOrder: null, rateScore: 5
  };

  /* ---------------- 首页 ---------------- */
  function renderHome() {
    var html = '';
    // 金刚区
    var kk = [
      ['🍔', '美食'], ['🧁', '甜点饮品'], ['🛒', '超市便利'], ['🥬', '生鲜果蔬'],
      ['💐', '鲜花蛋糕'], ['🛵', '跑腿代购'], ['💊', '药品健康'], ['📦', '全部品类']
    ];
    html += '<div class="mt-kingkong">';
    kk.forEach(function (x, i) {
      html += '<div class="mt-kk-item" onclick="mtCategory(' + i + ')"><div class="mt-kk-icon">' + x[0] + '</div><div>' + x[1] + '</div></div>';
    });
    html += '</div>';
    // 活动横幅
    html += '<div class="mt-banner"><div><div class="mt-banner-title">新人专享 · 满30减15</div>' +
      '<div class="mt-banner-sub">限时领券，外卖更划算</div></div>' +
      '<div class="mt-banner-btn" onclick="mtGoCoupons()">领券中心 ›</div></div>';
    // 筛选栏
    html += '<div class="mt-filter">' +
      '<span class="mt-filter-item ' + (ui.filter === 'default' ? 'on' : '') + '" onclick="mtSetFilter(\'default\')">综合排序</span>' +
      '<span class="mt-filter-item ' + (ui.filter === 'sales' ? 'on' : '') + '" onclick="mtSetFilter(\'sales\')">销量优先</span>' +
      '<span class="mt-filter-item ' + (ui.filter === 'distance' ? 'on' : '') + '" onclick="mtSetFilter(\'distance\')">距离最近</span>' +
      '<span class="mt-filter-item ' + (ui.filter === 'free' ? 'on' : '') + '" onclick="mtSetFilter(\'free\')">免配送费<span class="mt-caret">▾</span></span>' +
      '</div>';
    // 商家列表
    var shops = SHOPS.slice();
    if (ui.keyword) {
      var kw = ui.keyword.toLowerCase();
      shops = shops.filter(function (s) {
        if (s.name.toLowerCase().indexOf(kw) >= 0) return true;
        return s.cats.some(function (c) {
          return c.dishes.some(function (d) { return d.name.toLowerCase().indexOf(kw) >= 0; });
        });
      });
    }
    if (ui.filter === 'sales') {
      shops.sort(function (a, b) { return parseInt(b.sales.replace(/\D/g, '')) - parseInt(a.sales.replace(/\D/g, '')); });
    } else if (ui.filter === 'distance') {
      shops.sort(function (a, b) { return parseFloat(a.dist) - parseFloat(b.dist); });
    } else if (ui.filter === 'free') {
      shops = shops.filter(function (s) { return s.fee === 0; });
    }
    html += '<div class="mt-shop-list">';
    if (!shops.length) {
      html += '<div class="mt-empty"><span class="mt-empty-icon">🔍</span>没有找到相关商家<br>换个关键词试试吧</div>';
    }
    shops.forEach(function (s) {
      html += '<div class="mt-shop-card" onclick="mtOpenShop(\'' + s.id + '\')">' +
        '<div class="mt-shop-logo" style="background:' + s.bg + '">' + s.emoji + '</div>' +
        '<div class="mt-shop-info">' +
        '<div class="mt-shop-name">' + esc(s.name) + (s.score >= 4.8 ? '<span class="mt-brand">品牌</span>' : '') + '</div>' +
        '<div class="mt-shop-meta"><span class="mt-score">⭐ ' + s.score + '</span><span>' + s.sales + '</span><span>' + s.time + '</span><span>' + s.dist + '</span></div>' +
        '<div class="mt-shop-delivery">起送 ¥' + s.min + ' · 配送 ' + (s.fee === 0 ? '<span style="color:#2fa06e">免配送费</span>' : '¥' + s.fee) + '</div>' +
        '<div class="mt-shop-promos">' + s.promos.map(function (p) {
          return '<span class="mt-promo' + (p.n ? ' mt-new' : '') + '">' + p.t + '</span>';
        }).join('') + '</div>' +
        '</div><div class="mt-shop-arrow">›</div></div>';
    });
    html += '</div>';
    $('mtHomeScroll').innerHTML = html;
  }

  /* ---------------- 商家详情 ---------------- */
  function renderShopHero() {
    var s = shopById(ui.shopId);
    if (!s) return;
    var html =
      '<div class="mt-shop-hero">' +
      '<div class="mt-navbar"><span class="mt-back" onclick="mtBack()">‹</span>' +
      '<span class="mt-title">' + esc(s.name) + '</span>' +
      '<span class="mt-nav-act" onclick="mtToast(\'已收藏该店铺\')">☆</span></div>' +
      '<div class="mt-shop-card-top">' +
      '<div class="mt-shop-logo" style="background:' + s.bg + '">' + s.emoji + '</div>' +
      '<div class="mt-info"><h2>' + esc(s.name) + '</h2>' +
      '<div class="mt-line">⭐ ' + s.score + ' · ' + s.sales + ' · ' + s.time + '送达</div>' +
      '<div class="mt-line">公告：' + esc(s.notice) + '</div></div></div>' +
      '<div class="mt-shop-tabs"><span class="on">点菜</span><span onclick="mtToast(\'商家评价功能敬请期待\')">评价</span><span onclick="mtToast(\'商家信息：' + esc(s.name) + '\')">商家</span></div>' +
      '</div>';
    $('mtShopHero').innerHTML = html;
    renderCouponStrip();
  }
  function renderCouponStrip() {
    var s = shopById(ui.shopId);
    if (!s) return;
    var html = '<div class="mt-cs-label">优惠</div><div class="mt-cs-list">';
    // 平台券 + 本店券，展示前几张可领/已领
    COUPON_POOL.filter(function (c) {
      return c.type === 'platform' || c.shopId === s.id;
    }).slice(0, 4).forEach(function (c) {
      var got = !!state.claimed[c.id];
      html += '<span class="mt-cs-item' + (got ? ' got' : '') + '" onclick="mtQuickClaim(\'' + c.id + '\')">' +
        (got ? '已领' : '领') + ' <b>¥' + c.amt + '</b> · 满' + c.min + '</span>';
    });
    html += '</div>';
    $('mtCouponStrip').innerHTML = html;
  }
  function renderMenu() {
    var s = shopById(ui.shopId);
    if (!s) return;
    var catHtml = '', dishHtml = '';
    s.cats.forEach(function (cat, i) {
      catHtml += '<div class="mt-cat-item' + (i === ui.catIdx ? ' on' : '') + '" onclick="mtSelectCat(' + i + ')">' + esc(cat.name) + '</div>';
    });
    var cat = s.cats[ui.catIdx] || s.cats[0];
    dishHtml += '<div class="mt-dish-cat-title">' + esc(cat.name) + '</div>';
    cat.dishes.forEach(function (d) {
      var n = qty(s.id, d.id);
      dishHtml += '<div class="mt-dish">' +
        '<div class="mt-dish-img" style="background:' + s.bg + '33">' + d.emoji + '</div>' +
        '<div class="mt-dish-info"><div class="mt-dish-name">' + esc(d.name) + '</div>' +
        '<div class="mt-dish-desc">' + esc(d.desc) + '</div>' +
        '<div class="mt-dish-sales">' + d.sales + '</div>' +
        '<div class="mt-dish-bottom"><span class="mt-dish-price"><small>¥</small>' + money(d.price) + '</span>' +
        '<div class="mt-stepper">' +
        (n ? '<button class="minus" onclick="mtChange(\'' + d.id + '\',-1)">−</button><span class="num">' + n + '</span>' : '') +
        '<button class="plus" onclick="mtChange(\'' + d.id + '\',1)">+</button>' +
        '</div></div></div></div>';
    });
    $('mtCatList').innerHTML = catHtml;
    $('mtDishList').innerHTML = dishHtml;
    renderCartBar();
  }
  function renderCartBar() {
    var s = shopById(ui.shopId);
    if (!s) return;
    var count = cartCount(s.id), sub = cartSubtotal(s.id);
    var icon = $('mtCartIcon'), badge = $('mtCartCount'), total = $('mtCartTotalPrice');
    var fee = $('mtCartFee'), btn = $('mtCartCheckout');
    icon.classList.toggle('on', count > 0);
    badge.textContent = count > 0 ? count : '';
    badge.style.display = count > 0 ? 'block' : 'none';
    total.innerHTML = '<small>¥</small>' + money(sub);
    fee.textContent = count ? '另需配送费 ¥' + s.fee + (sub < s.min ? ' · 差¥' + money(s.min - sub) + '起送' : '') : '¥' + s.min + '起送';
    btn.textContent = sub >= s.min && count ? '去结算' : (count ? '差¥' + money(s.min - sub) : '去结算');
    btn.classList.toggle('empty', !(sub >= s.min && count));
  }
  function renderCartSheet() {
    var s = shopById(state.cartShop);
    var html = '';
    if (!s) { html = '<div class="mt-empty">购物车还是空的</div>'; }
    else {
      html += '<div class="mt-sheet-head"><b>购物车</b><span class="mt-clear" onclick="mtClearCart()">🗑 清空</span></div><div class="mt-sheet-body">';
      Object.keys(state.cart[s.id]).forEach(function (dishId) {
        var d = dishById(s, dishId), n = state.cart[s.id][dishId];
        if (!d) return;
        html += '<div class="mt-cart-line"><span class="mt-cl-name">' + d.emoji + ' ' + esc(d.name) + '</span>' +
          '<span class="mt-cl-price">¥' + money(d.price * n) + '</span>' +
          '<div class="mt-stepper"><button class="minus" onclick="mtChange(\'' + d.id + '\',-1)">−</button>' +
          '<span class="num">' + n + '</span><button class="plus" onclick="mtChange(\'' + d.id + '\',1)">+</button></div></div>';
      });
      html += '</div>';
    }
    $('mtCartSheet').innerHTML = html;
  }

  /* ---------------- 优惠券计算 ---------------- */
  function availableCoupons(shopId, subtotal) {
    return COUPON_POOL.filter(function (c) {
      if (!state.claimed[c.id] || state.used[c.id]) return false;
      if (state.claimed[c.id] < Date.now()) return false;
      if (subtotal < c.min) return false;
      if (c.type === 'shop' && c.shopId !== shopId) return false;
      return true;
    });
  }
  function bestCoupon(shopId, subtotal) {
    var list = availableCoupons(shopId, subtotal);
    list.sort(function (a, b) { return b.amt - a.amt; });
    return list[0] || null;
  }
  function selectedCoupon(shopId, subtotal) {
    if (ui.checkoutCoupon === 'none') return null;
    if (ui.checkoutCoupon === 'auto' || !ui.checkoutCoupon) return bestCoupon(shopId, subtotal);
    var c = couponById(ui.checkoutCoupon);
    return c && availableCoupons(shopId, subtotal).some(function (x) { return x.id === c.id; }) ? c : null;
  }

  /* ---------------- 结算页 ---------------- */
  function renderCheckout() {
    var s = shopById(state.cartShop);
    if (!s) { toast('购物车是空的'); showView('shop', false); return; }
    var sub = cartSubtotal(s.id);
    var coupon = selectedCoupon(s.id, sub);
    var discount = coupon ? coupon.amt : 0;
    var total = Math.max(0, sub + s.fee - discount);
    var addr = ADDRESSES[state.addrIdx];
    var html = '';
    // 地址
    html += '<div class="mt-ck-section"><div class="mt-ck-addr" onclick="mtSwitchAddr()">' +
      '<span class="mt-addr-icon">📍</span><div class="mt-addr-main">' +
      '<div class="mt-addr-name">' + esc(addr.name) + ' ' + esc(addr.phone) + ' <span style="font-size:10px;color:#ff8f00;border:1px solid #ffcc80;border-radius:2px;padding:0 3px">' + esc(addr.tag) + '</span></div>' +
      '<div class="mt-addr-detail">' + esc(addr.detail) + '</div></div><span class="mt-arrow">›</span></div></div>';
    // 配送时间 + 备注
    html += '<div class="mt-ck-section">' +
      '<div class="mt-ck-row"><span class="mt-ck-label">送达时间</span><span class="mt-ck-value">立即送出 · 约' + s.time + ' ›</span></div>' +
      '<div class="mt-ck-row"><span class="mt-ck-label">订单备注</span><input id="mtRemark" placeholder="口味、餐具等要求" maxlength="50"></div>' +
      '</div>';
    // 商品
    html += '<div class="mt-ck-section"><div style="font-size:14px;font-weight:700;margin-bottom:6px">' + esc(s.name) + '</div>';
    Object.keys(state.cart[s.id]).forEach(function (dishId) {
      var d = dishById(s, dishId), n = state.cart[s.id][dishId];
      if (!d) return;
      html += '<div class="mt-ck-goods"><span class="mt-goods-emoji">' + d.emoji + '</span>' +
        '<span class="mt-goods-name">' + esc(d.name) + '</span>' +
        '<span class="mt-goods-qty">×' + n + '</span>' +
        '<span class="mt-goods-price">¥' + money(d.price * n) + '</span></div>';
    });
    html += '</div>';
    // 优惠 + 费用
    html += '<div class="mt-ck-section">' +
      '<div class="mt-ck-row" onclick="mtOpenCouponSheet()"><span class="mt-ck-label">优惠券</span>' +
      '<span class="mt-ck-value ' + (coupon ? 'mt-orange' : '') + '">' +
      (coupon ? '-¥' + money(discount) + ' · ' + esc(coupon.title) : (availableCoupons(s.id, sub).length ? '有可用券 ›' : '暂无可用券')) + '</span></div>' +
      '<div class="mt-ck-fee"><span>商品小计</span><span>¥' + money(sub) + '</span></div>' +
      '<div class="mt-ck-fee"><span>配送费</span><span>¥' + money(s.fee) + '</span></div>' +
      (coupon ? '<div class="mt-ck-fee"><span>优惠券减免</span><span class="mt-discount">-¥' + money(discount) + '</span></div>' : '') +
      '<div class="mt-ck-total">共 ' + cartCount(s.id) + ' 件 · 实付 <b>¥' + money(total) + '</b></div>' +
      '</div>';
    // 支付方式
    html += '<div class="mt-ck-section"><div style="font-size:14px;font-weight:700;margin-bottom:4px">支付方式</div><div class="mt-pay-methods">';
    [['wechat', '💬', '微信支付'], ['alipay', '🅰️', '支付宝'], ['balance', '💰', '余额支付']].forEach(function (p) {
      html += '<div class="mt-pay-row" onclick="mtSetPay(\'' + p[0] + '\')"><span class="mt-radio ' + (ui.payMethod === p[0] ? 'on' : '') + '">✓</span>' +
        '<span>' + p[1] + '</span><span>' + p[2] + '</span></div>';
    });
    html += '</div></div>';
    $('mtCheckoutScroll').innerHTML = html;
    $('mtCheckoutTotal').innerHTML = '<small>¥</small>' + money(total);
  }
  function renderCouponSheet() {
    var s = shopById(state.cartShop), sub = s ? cartSubtotal(s.id) : 0;
    var list = availableCoupons(s ? s.id : null, sub);
    var cur = selectedCoupon(s ? s.id : null, sub);
    var html = '<div class="mt-sheet-head"><b>选择优惠券</b><span class="mt-clear" onclick="mtCloseCouponSheet()">关闭</span></div><div class="mt-coupon-list">';
    html += '<div class="mt-coupon-card' + (!cur ? ' selected' : '') + '" onclick="mtSelectCoupon(\'none\')">' +
      '<div class="mt-cc-left" style="color:#999"><div class="mt-cc-amt">不使用</div></div>' +
      '<div class="mt-cc-right"><div class="mt-cc-title">不使用优惠券</div><div class="mt-cc-scope">实付 ¥' + money(sub + (s ? s.fee : 0)) + '</div></div>' +
      (cur ? '' : '<span class="mt-cc-check">✓</span>') + '</div>';
    if (!list.length) {
      html += '<div class="mt-empty">暂无可用优惠券<br><span style="font-size:11px">去领券中心看看～</span></div>';
    }
    list.forEach(function (c) {
      var on = cur && cur.id === c.id;
      html += '<div class="mt-coupon-card' + (on ? ' selected' : '') + '" onclick="mtSelectCoupon(\'' + c.id + '\')">' +
        '<div class="mt-cc-left"><div class="mt-cc-amt"><small>¥</small>' + c.amt + '</div><div class="mt-cc-cond">满' + c.min + '可用</div></div>' +
        '<div class="mt-cc-right"><div class="mt-cc-title">' + esc(c.title) + '</div>' +
        '<div class="mt-cc-scope">限定：' + esc(c.scope) + '</div>' +
        '<div class="mt-cc-expire">' + new Date(state.claimed[c.id]).toLocaleDateString() + ' 前有效</div></div>' +
        '<span class="mt-cc-check">' + (on ? '✓' : '') + '</span></div>';
    });
    html += '</div>';
    $('mtCouponSheet').innerHTML = html;
  }

  /* ---------------- 订单 ---------------- */
  function applyStageAdvance() {
    var changed = false;
    state.orders.forEach(function (o) {
      if (o.stage < 4 && Date.now() - (o.stageAt || o.createdAt) >= STAGE_MS) {
        o.stage++;
        o.stageAt = Date.now();
        changed = true;
      }
    });
    if (changed) {
      saveState();
      if (currentView === 'tracking') renderTracking();
      if (currentView === 'orders') renderOrders();
    }
  }
  function orderById(id) {
    for (var i = 0; i < state.orders.length; i++) if (state.orders[i].id === id) return state.orders[i];
    return null;
  }
  function renderTracking() {
    var o = orderById(ui.trackOrderId);
    if (!o) { toast('订单不存在'); showView('orders'); return; }
    var st = STAGES[o.stage];
    var labels = ['已接单', '制作中', '已取餐', '配送中', '已送达'];
    var html = '<div class="mt-track-hero">' +
      '<div class="mt-navbar"><span class="mt-back" onclick="mtBack()">‹</span><span class="mt-title">订单详情</span></div>' +
      '<div class="mt-track-status">' + st.t + '</div><div class="mt-track-eta">' + st.sub + ' · 订单号 ' + o.id + '</div>' +
      '<div class="mt-track-steps">';
    labels.forEach(function (lb, i) {
      html += '<div class="mt-track-step ' + (i < o.stage ? 'done' : (i === o.stage ? 'current' : '')) + '">' +
        '<span class="mt-dot">' + (i < o.stage ? '✓' : i + 1) + '</span><span class="mt-step-label">' + lb + '</span></div>';
    });
    html += '</div></div>';
    html += '<div class="mt-rider-card"><div class="mt-rider-avatar">🛵</div>' +
      '<div class="mt-rider-info"><div class="mt-rider-name">' + (o.stage >= 2 ? esc(o.rider.name) : '骑手正在赶来') + '</div>' +
      '<div class="mt-rider-sub">' + (o.stage >= 3 ? '距离你约 1.2km · 预计 8 分钟' : '接单后将显示骑手信息') + '</div></div>' +
      '<div class="mt-rider-call" onclick="mtToast(\'模拟呼叫：' + esc(o.rider.phone) + '\')">📞 联系</div></div>';
    html += '<div class="mt-order-card"><div class="mt-oc-head"><span class="mt-oc-shop">' + esc(o.shopName) + '</span>' +
      '<span class="mt-oc-status' + (o.stage >= 4 ? ' done' : '') + '">' + st.t + '</span></div>' +
      '<div class="mt-oc-goods">' + o.items.map(function (it) {
        return it.emoji + ' ' + esc(it.name) + ' ×' + it.qty;
      }).join('<br>') + '</div>' +
      '<div class="mt-oc-foot"><span>' + new Date(o.createdAt).toLocaleString() + ' 下单</span>' +
      '<span class="mt-oc-total">实付 <b>¥' + money(o.total) + '</b></span></div></div>';
    html += '<div class="mt-order-card"><div style="font-size:12px;color:#888;line-height:1.9">' +
      '配送地址：' + esc(o.addr) + '<br>商品小计：¥' + money(o.subtotal) + '<br>配送费：¥' + money(o.fee) +
      (o.discount ? '<br>优惠券减免：-¥' + money(o.discount) : '') + '</div></div>';
    if (o.stage >= 4 && !state.ratings[o.id]) {
      html += '<div style="padding:4px 12px 24px"><button class="mt-oc-btn primary" style="width:100%;padding:11px" onclick="mtRate(\'' + o.id + '\')">⭐ 评价这份订单</button></div>';
    } else if (state.ratings[o.id]) {
      html += '<div style="text-align:center;color:#999;padding:16px;font-size:12px">已评价 ' + state.ratings[o.id] + ' 星 · 感谢反馈</div>';
    }
    $('mtTrackingScroll').innerHTML = html;
  }
  function orderCard(o) {
    var done = o.stage >= 4;
    var html = '<div class="mt-order-card" onclick="mtTrackOrder(\'' + o.id + '\')">' +
      '<div class="mt-oc-head"><span class="mt-oc-shop">' + esc(o.shopName) + ' ›</span>' +
      '<span class="mt-oc-status' + (done ? ' done' : '') + '">' + STAGES[o.stage].t + '</span></div>' +
      '<div class="mt-oc-goods">' + o.items.map(function (it) {
        return it.emoji + ' ' + esc(it.name) + ' ×' + it.qty;
      }).join('、') + '</div>' +
      '<div class="mt-oc-foot"><span>' + new Date(o.createdAt).toLocaleString() + '</span>' +
      '<span class="mt-oc-total">实付 <b>¥' + money(o.total) + '</b></span></div>' +
      '<div style="text-align:right;margin-top:8px">' +
      '<button class="mt-oc-btn" onclick="event.stopPropagation();mtRepeatOrder(\'' + o.id + '\')">再来一单</button>' +
      (done && !state.ratings[o.id] ? '<button class="mt-oc-btn primary" onclick="event.stopPropagation();mtRate(\'' + o.id + '\')">评价</button>' : '') +
      '</div></div>';
    return html;
  }
  function renderOrders() {
    var ongoing = state.orders.filter(function (o) { return o.stage < 4; });
    var history = state.orders.filter(function (o) { return o.stage >= 4; });
    var list = ui.orderTab === 'ongoing' ? ongoing : history;
    var html = '<div class="mt-coupon-tabs"><span class="mt-ctab ' + (ui.orderTab === 'ongoing' ? 'on' : '') + '" onclick="mtOrderTab(\'ongoing\')">进行中 (' + ongoing.length + ')</span>' +
      '<span class="mt-ctab ' + (ui.orderTab === 'history' ? 'on' : '') + '" onclick="mtOrderTab(\'history\')">历史订单 (' + history.length + ')</span></div>';
    if (!list.length) {
      html += '<div class="mt-empty"><span class="mt-empty-icon">🛵</span>' +
        (ui.orderTab === 'ongoing' ? '暂无进行中的订单<br>快去点一份好吃的吧' : '还没有历史订单') + '</div>';
    } else {
      list.forEach(function (o) { html += orderCard(o); });
    }
    $('mtOrdersScroll').innerHTML = html;
  }

  /* ---------------- 我的 / 领券中心 ---------------- */
  function renderProfile() {
    var usable = 0;
    Object.keys(state.claimed).forEach(function (id) {
      if (!state.used[id] && state.claimed[id] > Date.now()) usable++;
    });
    $('mtProfileScroll').innerHTML =
      '<div class="mt-profile-header"><div class="mt-ph-name">李小明</div><div class="mt-ph-sub">美团会员 · 已省 ¥' + (state.orders.reduce(function (a, o) { return a + o.discount; }, 0)) + '</div></div>' +
      '<div class="mt-profile-grid">' +
      '<div class="mt-pg-item" onclick="mtGoCoupons()"><span class="mt-pg-icon">🎫</span>优惠券</div>' +
      '<div class="mt-pg-item" onclick="mtGoOrders()"><span class="mt-pg-icon">📋</span>我的订单</div>' +
      '<div class="mt-pg-item" onclick="mtToast(\'收藏的商家：' + Object.keys(state.cart).filter(function (k) { return cartCount(k); }).length + ' 家\')"><span class="mt-pg-icon">⭐</span>我的收藏</div>' +
      '<div class="mt-pg-item" onclick="mtToast(\'客服小美：您好，有什么可以帮您？\')"><span class="mt-pg-icon">🎧</span>联系客服</div>' +
      '</div>' +
      '<div class="mt-list-section">' +
      '<div class="mt-list-row" onclick="mtSwitchAddr()"><span class="mt-lr-icon">📍</span><span class="mt-lr-text">我的收货地址</span><span class="mt-lr-extra">' + ADDRESSES.length + ' 个</span><span class="mt-lr-arrow">›</span></div>' +
      '<div class="mt-list-row" onclick="mtGoCoupons()"><span class="mt-lr-icon">🎫</span><span class="mt-lr-text">红包 / 优惠券</span><span class="mt-lr-extra">' + usable + ' 张可用</span><span class="mt-lr-arrow">›</span></div>' +
      '<div class="mt-list-row" onclick="mtToast(\'会员中心敬请期待\')"><span class="mt-lr-icon">👑</span><span class="mt-lr-text">美团会员</span><span class="mt-lr-extra">普通会员</span><span class="mt-lr-arrow">›</span></div>' +
      '</div>' +
      '<div class="mt-list-section">' +
      '<div class="mt-list-row" onclick="mtToast(\'外卖小助手 · 版本 1.0\')"><span class="mt-lr-icon">⚙️</span><span class="mt-lr-text">设置</span><span class="mt-lr-arrow">›</span></div>' +
      '</div>';
  }
  function renderCouponCenter() {
    var center = ui.couponTab === 'center';
    var html = '<div class="mt-coupon-tabs"><span class="mt-ctab ' + (center ? 'on' : '') + '" onclick="mtCouponTab(\'center\')">领券中心</span>' +
      '<span class="mt-ctab ' + (!center ? 'on' : '') + '" onclick="mtCouponTab(\'mine\')">我的券包</span></div><div style="padding:10px 12px 24px">';
    COUPON_POOL.forEach(function (c) {
      if (center) {
        var got = !!state.claimed[c.id];
        var used = !!state.used[c.id];
        var expired = got && state.claimed[c.id] < Date.now();
        html += '<div class="mt-coupon-card' + ((got && !used && !expired) ? ' disabled' : '') + '">' +
          '<div class="mt-cc-left"><div class="mt-cc-amt"><small>¥</small>' + c.amt + '</div><div class="mt-cc-cond">满' + c.min + '可用</div></div>' +
          '<div class="mt-cc-right"><div class="mt-cc-title">' + esc(c.title) + '</div>' +
          '<div class="mt-cc-scope">' + esc(c.scope) + ' · 领取后' + c.days + '天有效</div></div>' +
          '<button class="mt-claim-btn' + (got ? ' got' : '') + '" onclick="mtClaimCoupon(\'' + c.id + '\')">' +
          (got ? (expired ? '已过期' : used ? '已使用' : '已领取') : '立即领取') + '</button></div>';
      } else {
        if (!state.claimed[c.id]) return;
        var over = state.claimed[c.id] < Date.now() || state.used[c.id];
        html += '<div class="mt-coupon-card' + (over ? ' disabled' : '') + '">' +
          '<div class="mt-cc-left"><div class="mt-cc-amt"><small>¥</small>' + c.amt + '</div><div class="mt-cc-cond">满' + c.min + '可用</div></div>' +
          '<div class="mt-cc-right"><div class="mt-cc-title">' + esc(c.title) + '</div>' +
          '<div class="mt-cc-scope">' + esc(c.scope) + '</div>' +
          '<div class="mt-cc-expire">' + (state.used[c.id] ? '已使用' : (state.claimed[c.id] < Date.now() ? '已过期' : new Date(state.claimed[c.id]).toLocaleDateString() + ' 前有效')) + '</div></div>' +
          (over ? '' : '<button class="mt-claim-btn use" onclick="mtToast(\'下单时自动为你选最优优惠券\');mtGoOrders()">去使用</button>') +
          '</div>';
      }
    });
    html += '</div>';
    $('mtCouponsScroll').innerHTML = html;
  }

  /* ---------------- 构建屏幕 DOM ---------------- */
  function buildScreen() {
    if ($('mt-screen')) return;
    var el = document.createElement('div');
    el.id = 'mt-screen';
    el.className = 'screen mt-screen';
    el.innerHTML =
      // 首页
      '<div class="mt-view active" data-view="home">' +
      '<div class="mt-header"><div class="mt-header-loc"><span>📍 望京SOHO T1</span><span class="mt-loc-arrow">▾</span>' +
      '<span class="mt-loc-right"><span onclick="mtGoCoupons()">🎫<i class="mt-badge">3</i></span><span onclick="mtToast(\'消息中心：暂无新消息\')">✉️</span></span></div>' +
      '<div class="mt-search"><span>🔍</span><input id="mtSearchInput" placeholder="搜索商家、商品" oninput="mtSearch(this.value)">' +
      '<span class="mt-search-btn" onclick="mtToast(\'搜索：\' + (document.getElementById(\'mtSearchInput\').value || \'全部\'))">搜索</span></div></div>' +
      '<div class="mt-scroll" id="mtHomeScroll"></div>' +
      '<div class="mt-tabbar"><div class="mt-tab on" data-tab="home"><span class="mt-tab-icon">🏠</span>首页</div>' +
      '<div class="mt-tab" data-tab="orders" onclick="mtGoOrders()"><span class="mt-tab-icon">📋</span>订单</div>' +
      '<div class="mt-tab" data-tab="profile" onclick="mtGoProfile()"><span class="mt-tab-icon">👤</span>我的</div></div>' +
      '</div>' +
      // 商家详情
      '<div class="mt-view" data-view="shop">' +
      '<div id="mtShopHero"></div><div id="mtCouponStrip"></div>' +
      '<div class="mt-menu-wrap"><div class="mt-cat-list" id="mtCatList"></div><div class="mt-dish-list" id="mtDishList"></div></div>' +
      '<div class="mt-cart-bar"><div class="mt-cart-icon-wrap" onclick="mtToggleCart()">' +
      '<div class="mt-cart-icon" id="mtCartIcon">🛒</div><div class="mt-cart-count" id="mtCartCount" style="display:none"></div></div>' +
      '<div class="mt-cart-total"><div class="mt-ct-price" id="mtCartTotalPrice"><small>¥</small>0</div><div class="mt-ct-fee" id="mtCartFee"></div></div>' +
      '<div class="mt-cart-checkout empty" id="mtCartCheckout" onclick="mtGoCheckout()">去结算</div></div>' +
      '</div>' +
      // 结算
      '<div class="mt-view" data-view="checkout">' +
      '<div class="mt-shop-hero" style="padding:10px 14px"><div class="mt-navbar"><span class="mt-back" onclick="mtBack()">‹</span><span class="mt-title">确认订单</span></div></div>' +
      '<div class="mt-scroll mt-checkout-scroll" id="mtCheckoutScroll"></div>' +
      '<div class="mt-ck-footer"><div class="mt-ckf-info">合计 <b id="mtCheckoutTotal"><small>¥</small>0</b></div>' +
      '<div class="mt-ck-submit" onclick="mtSubmitOrder()">提交订单</div></div>' +
      '</div>' +
      // 订单追踪
      '<div class="mt-view" data-view="tracking"><div class="mt-scroll mt-tracking-scroll" id="mtTrackingScroll"></div></div>' +
      // 订单列表
      '<div class="mt-view" data-view="orders">' +
      '<div class="mt-shop-hero" style="padding:10px 14px"><div class="mt-navbar"><span class="mt-back" onclick="mtBack()">‹</span><span class="mt-title">我的订单</span></div></div>' +
      '<div class="mt-scroll" id="mtOrdersScroll"></div>' +
      '<div class="mt-tabbar"><div class="mt-tab" onclick="mtGoHome()"><span class="mt-tab-icon">🏠</span>首页</div>' +
      '<div class="mt-tab on"><span class="mt-tab-icon">📋</span>订单</div>' +
      '<div class="mt-tab" onclick="mtGoProfile()"><span class="mt-tab-icon">👤</span>我的</div></div>' +
      '</div>' +
      // 我的
      '<div class="mt-view" data-view="profile">' +
      '<div class="mt-shop-hero" style="padding:10px 14px"><div class="mt-navbar"><span class="mt-back" onclick="mtBack()">‹</span><span class="mt-title">我的</span></div></div>' +
      '<div class="mt-scroll" id="mtProfileScroll"></div>' +
      '<div class="mt-tabbar"><div class="mt-tab" onclick="mtGoHome()"><span class="mt-tab-icon">🏠</span>首页</div>' +
      '<div class="mt-tab" onclick="mtGoOrders()"><span class="mt-tab-icon">📋</span>订单</div>' +
      '<div class="mt-tab on"><span class="mt-tab-icon">👤</span>我的</div></div>' +
      '</div>' +
      // 领券中心
      '<div class="mt-view" data-view="coupons">' +
      '<div class="mt-shop-hero" style="padding:10px 14px"><div class="mt-navbar"><span class="mt-back" onclick="mtBack()">‹</span><span class="mt-title">红包 / 优惠券</span></div></div>' +
      '<div class="mt-scroll" id="mtCouponsScroll"></div>' +
      '</div>' +
      // 弹窗
      '<div class="mt-modal-mask" id="mtCartMask" onclick="if(event.target===this)mtToggleCart()"><div class="mt-cart-sheet" id="mtCartSheet"></div></div>' +
      '<div class="mt-modal-mask" id="mtCouponMask" onclick="if(event.target===this)mtCloseCouponSheet()"><div class="mt-coupon-sheet" id="mtCouponSheet"></div></div>' +
      '<div class="mt-modal-mask" id="mtRateMask"><div class="mt-rate-sheet">' +
      '<h3>为这份订单评分</h3><div class="mt-stars" id="mtStars"></div>' +
      '<button class="mt-rate-submit" onclick="mtSubmitRate()">提交评价</button></div></div>' +
      '<div class="mt-toast" id="mtToast"></div>';
    // 插到手机屏幕内，位于 status-bar 之后（screen 为 absolute，跟随容器）
    var host = $('phone-screen') || document.body;
    host.appendChild(el);
  }

  /* ---------------- 全局交互函数 ---------------- */
  window.mtToast = toast;
  window.mtGoHome = function () { viewHistory = []; showView('home', false); renderHome(); };
  window.mtSearch = function (v) { ui.keyword = String(v || '').trim(); renderHome(); };
  window.mtSetFilter = function (f) { ui.filter = f; renderHome(); };
  window.mtCategory = function (i) {
    // 金刚区：甜点/咖啡/便利蜂等映射到相关店铺，其它进入全部商家
    var map = { 0: 's2', 1: 's1', 2: 's8', 4: 's1' };
    if (map[i]) window.mtOpenShop(map[i]);
    else { ui.keyword = ''; ui.filter = i === 3 ? 'free' : 'default'; mtGoHome(); renderHome(); toast('已为你筛选相关商家'); }
  };
  window.mtOpenShop = function (id) {
    ui.shopId = id; ui.catIdx = 0;
    if (state.cartShop !== id) state.cartShop = id;
    renderShopHero(); renderMenu(); showView('shop');
  };
  window.mtSelectCat = function (i) { ui.catIdx = i; renderMenu(); };
  window.mtChange = function (dishId, delta) {
    if (!ui.shopId) return;
    if (!state.cart[ui.shopId]) state.cart[ui.shopId] = {};
    var n = (state.cart[ui.shopId][dishId] || 0) + delta;
    if (n <= 0) delete state.cart[ui.shopId][dishId];
    else state.cart[ui.shopId][dishId] = n;
    state.cartShop = ui.shopId;
    saveState();
    renderMenu();
    if ($('mtCartMask').classList.contains('show')) renderCartSheet();
  };
  window.mtToggleCart = function () {
    var m = $('mtCartMask');
    if (m.classList.contains('show')) m.classList.remove('show');
    else { renderCartSheet(); m.classList.add('show'); }
  };
  window.mtClearCart = function () {
    if (!state.cartShop) return;
    state.cart[state.cartShop] = {};
    saveState(); renderMenu(); renderCartSheet(); toast('购物车已清空');
  };
  window.mtCloseCart = function () { $('mtCartMask').classList.remove('show'); };
  window.mtQuickClaim = function (id) {
    if (state.claimed[id]) { toast('这张券已经在你的券包里了'); return; }
    var c = couponById(id);
    state.claimed[id] = Date.now() + (c ? c.days : 7) * 864e5;
    saveState(); renderCouponStrip(); toast('领取成功，下单自动抵扣～');
  };
  window.mtGoCheckout = function () {
    var s = shopById(state.cartShop);
    if (!s || !cartCount(s.id)) { toast('请先选择商品'); return; }
    if (cartSubtotal(s.id) < s.min) { toast('还差 ¥' + money(s.min - cartSubtotal(s.id)) + ' 起送'); return; }
    ui.checkoutCoupon = 'auto';
    $('mtCartMask').classList.remove('show');
    renderCheckout(); showView('checkout');
  };
  window.mtSwitchAddr = function () {
    state.addrIdx = (state.addrIdx + 1) % ADDRESSES.length;
    saveState();
    toast('已切换地址：' + ADDRESSES[state.addrIdx].detail);
    if (currentView === 'checkout') renderCheckout();
    if (currentView === 'profile') renderProfile();
  };
  window.mtSetPay = function (p) { ui.payMethod = p; renderCheckout(); };
  window.mtOpenCouponSheet = function () { renderCouponSheet(); $('mtCouponMask').classList.add('show'); };
  window.mtCloseCouponSheet = function () { $('mtCouponMask').classList.remove('show'); };
  window.mtSelectCoupon = function (id) {
    ui.checkoutCoupon = id;
    $('mtCouponMask').classList.remove('show');
    renderCheckout(); toast(id === 'none' ? '已取消使用优惠券' : '优惠券已选择');
  };
  window.mtSubmitOrder = function () {
    var s = shopById(state.cartShop);
    if (!s || !cartCount(s.id)) { toast('购物车是空的'); return; }
    var sub = cartSubtotal(s.id);
    if (sub < s.min) { toast('还差 ¥' + money(s.min - sub) + ' 起送'); return; }
    var coupon = selectedCoupon(s.id, sub);
    var discount = coupon ? coupon.amt : 0;
    var total = Math.max(0, sub + s.fee - discount);
    var items = [];
    Object.keys(state.cart[s.id]).forEach(function (dishId) {
      var d = dishById(s, dishId);
      if (d) items.push({ id: d.id, name: d.name, emoji: d.emoji, price: d.price, qty: state.cart[s.id][dishId] });
    });
    var o = {
      id: 'MT' + String(Date.now()).slice(-10),
      shopId: s.id, shopName: s.name, items: items,
      subtotal: sub, fee: s.fee, discount: discount, total: total,
      couponId: coupon ? coupon.id : null,
      stage: 0, stageAt: Date.now(), createdAt: Date.now(),
      addr: ADDRESSES[state.addrIdx].detail,
      rider: { name: '王师傅', phone: '138****1234' }
    };
    state.orders.unshift(o);
    if (coupon) state.used[coupon.id] = Date.now();
    state.cart[s.id] = {};
    saveState();
    ui.trackOrderId = o.id;
    renderTracking(); showView('tracking');
    toast('下单成功！商家正在接单');
  };
  window.mtGoOrders = function () { renderOrders(); showView('orders'); };
  window.mtOrderTab = function (t) { ui.orderTab = t; renderOrders(); };
  window.mtTrackOrder = function (id) { ui.trackOrderId = id; renderTracking(); showView('tracking'); };
  window.mtGoProfile = function () { renderProfile(); showView('profile'); };
  window.mtGoCoupons = function () { renderCouponCenter(); showView('coupons'); };
  window.mtCouponTab = function (t) { ui.couponTab = t; renderCouponCenter(); };
  window.mtClaimCoupon = function (id) {
    if (state.claimed[id]) { toast('已经在券包里了'); return; }
    var c = couponById(id);
    state.claimed[id] = Date.now() + (c ? c.days : 7) * 864e5;
    saveState(); renderCouponCenter(); toast('领取成功！');
  };
  window.mtRepeatOrder = function (id) {
    var o = orderById(id);
    if (!o) return;
    state.cart[o.shopId] = {};
    o.items.forEach(function (it) { state.cart[o.shopId][it.id] = it.qty; });
    state.cartShop = o.shopId;
    ui.shopId = o.shopId; ui.catIdx = 0;
    saveState(); renderShopHero(); renderMenu(); showView('shop');
    toast('已把上次点的加入购物车');
  };
  window.mtRate = function (id) {
    ui.rateOrder = id; ui.rateScore = 5;
    renderStars(); $('mtRateMask').classList.add('show');
  };
  function renderStars() {
    var html = '';
    for (var i = 1; i <= 5; i++) html += '<span class="' + (i <= ui.rateScore ? 'on' : '') + '" onclick="mtSetStar(' + i + ')">★</span>';
    $('mtStars').innerHTML = html;
  }
  window.mtSetStar = function (n) { ui.rateScore = n; renderStars(); };
  window.mtSubmitRate = function () {
    if (!ui.rateOrder) return;
    state.ratings[ui.rateOrder] = ui.rateScore;
    saveState();
    $('mtRateMask').classList.remove('show');
    if (currentView === 'tracking') renderTracking();
    if (currentView === 'orders') renderOrders();
    toast('评价成功，感谢反馈！');
  };

  /* ---------------- 覆盖黑市入口，改为美团外卖 ---------------- */
  window.openAuctionScreen = function () {
    if (typeof window.showScreen === 'function') window.showScreen('mt-screen');
    var screen = $('mt-screen');
    if (screen) screen.classList.add('active');
    viewHistory = [];
    showView('home', false);
    renderHome();
  };
  window.mtOpen = window.openAuctionScreen;

  /* ---------------- 启动 ---------------- */
  loadState();
  function boot() {
    buildScreen();
    renderHome();
    applyStageAdvance();
    setInterval(applyStageAdvance, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
