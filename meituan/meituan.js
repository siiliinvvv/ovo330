/* ==========================================================================
 * meituan.js —— 美团 App（330小手机）· 高保真复刻版
 * 一比一复刻：首页 / 外卖商家 / 点菜购物车 / 结算(满减+券+配送) / 订单追踪
 *             / 订单列表 / 领券中心 / 地址管理 / 评价 / 客服 / 会员
 * 所有样式以 .mt- 前缀隔离；数据存 localStorage。
 * 入口：window.mtOpen()（桌面图标）/ 覆盖旧 openAuctionScreen()（兼容）
 * ========================================================================== */
(function () {
  'use strict';

  /* ---------------- 数据构造 ---------------- */
  function D(id, name, emoji, desc, price, sales) {
    return { id: id, name: name, emoji: emoji, desc: desc, price: price, sales: sales };
  }
  function C(name, dishes) { return { name: name, dishes: dishes }; }

  var SHOPS = [
    {
      id: 's1', name: '蜜雪冰城（望京店）', emoji: '🧋',
      bg: 'linear-gradient(135deg,#ff8fb1,#ff4d6d)', score: '4.8', sales: '月售3000+',
      time: '25分钟', dist: '0.8km', fee: 2, min: 15, brand: true,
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
          D('s1e', '黑糖珍珠鲜奶', '🥛', '黑糖挂壁 鲜奶现煮', 11, '月售430+'),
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
      time: '30分钟', dist: '1.2km', fee: 3, min: 20, brand: true,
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
      time: '18分钟', dist: '0.3km', fee: 0, min: 18, brand: true,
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
      time: '15分钟', dist: '0.2km', fee: 0, min: 10, brand: true,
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

  var DEFAULT_ADDRESSES = [
    { id: 'a1', name: '李小明', phone: '138****6688', detail: '望京SOHO T1 1808室', tag: '公司' },
    { id: 'a2', name: '李小明', phone: '138****6688', detail: '阜通东大街6号院 3号楼 502', tag: '家' }
  ];

  var STAGES = [
    { t: '商家已接单', sub: '商家正在确认你的订单' },
    { t: '商家制作中', sub: '后厨已经忙起来了，请稍等' },
    { t: '骑手已取餐', sub: '骑手已到店取餐，准备出发' },
    { t: '配送中', sub: '骑手正在飞奔，马上就到' },
    { t: '已送达', sub: '祝你用餐愉快，记得评价哦' }
  ];
  var STAGE_MS = 8000;

  var BANNERS = [
    { title: '新人专享 · 满30减15', sub: '限时领券 外卖更划算', btn: '立即领取', bg: 'linear-gradient(110deg,#ff7a3d,#ff3d57)', act: 'coupon' },
    { title: '品质外卖节', sub: '大牌美食 低至5折起', btn: '去逛逛', bg: 'linear-gradient(110deg,#ffb300,#ff7a00)', act: 'shop' },
    { title: '咖啡奶茶 第二杯半价', sub: '夏季清凉特惠', btn: '马上抢', bg: 'linear-gradient(110deg,#7b5cff,#4a7bff)', act: 'category1' }
  ];

  var REVIEWS = [
    { u: '小*鱼', av: '🐱', star: 5, text: '味道很棒，配送也快，包装得很好没有洒！下次还点～', time: '2天前', tags: ['味道赞', '送达快'] },
    { u: '吃货*本', av: '🐻', star: 5, text: '分量足，性价比高，商家还送了小零食，感动！', time: '4天前', tags: ['分量足'] },
    { u: '路过的*', av: '🦊', star: 4, text: '整体不错，就是等了稍微久了一点点，能接受。', time: '1周前', tags: ['味道赞'] }
  ];

  /* ---------------- 状态存储 ---------------- */
  var KEY = 'mt_waimai_state_v3';
  var state = {
    claimed: {}, used: {}, cartShop: null, cart: {}, orders: [],
    addrIdx: 0, addresses: null, ratings: {}, favorites: {}, searchHistory: []
  };

  function loadState() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') state = Object.assign(state, parsed);
      }
    } catch (e) { /* 首次使用 */ }
    if (!state.claimed || !Object.keys(state.claimed).length) {
      state.claimed = { k1: Date.now() + 30 * 864e5, k3: Date.now() + 14 * 864e5 };
    }
    state.cart = state.cart || {};
    state.used = state.used || {};
    state.orders = state.orders || [];
    state.ratings = state.ratings || {};
    state.favorites = state.favorites || {};
    state.searchHistory = state.searchHistory || [];
    state.addresses = state.addresses || JSON.parse(JSON.stringify(DEFAULT_ADDRESSES));
  }
  function saveState() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { }
  }

  /* ---------------- QQ 主页人设关联 ---------------- */
  // 单一数据源：QQ 主页（qq-profile.js）的 ovo330_qq_profile_v1；
  // 这里只读 + 通过 window.qqProfileSetActive 切换，避免人设分叉。
  function qqProfileData() {
    if (typeof window.qqProfileData === 'function') {
      try { var d = window.qqProfileData(); if (d && Array.isArray(d.personas)) return d; } catch (e) { }
    }
    try {
      var raw = localStorage.getItem('ovo330_qq_profile_v1');
      if (raw) {
        var s = JSON.parse(raw);
        if (s && Array.isArray(s.personas)) return s;
      }
    } catch (e) { }
    var nm = '', av = '';
    try { nm = localStorage.getItem('myNickname') || ''; av = localStorage.getItem('myAvatar') || ''; } catch (e) { }
    return { avatar: av, activeId: '', personas: [{ id: '', label: '日常的我', name: nm || '我', persona: '' }] };
  }
  function linkedPersona() {
    var s = qqProfileData();
    var list = s.personas || [];
    var cur = list.filter(function (p) { return p.id === s.activeId; })[0] || list[0] || { name: '我' };
    return { name: cur.name || '我', avatar: s.avatar || '', persona: cur.persona || '',
      label: cur.label || cur.name || '我', gender: cur.gender || '', age: cur.age || '', job: cur.job || '',
      id: cur.id || '' };
  }
  function avatarHtml(p, cls) {
    cls = cls || 'mt-ph-avatar';
    if (p.avatar) {
      return '<div class="' + cls + '" style="background-image:url(&quot;' + esc(p.avatar).replace(/&quot;/g, '%22') + '&quot;);background-size:cover;background-position:center;color:transparent"></div>';
    }
    return '<div class="' + cls + '">' + esc((p.name || '我').charAt(0)) + '</div>';
  }
  window.mtLinkedPersona = linkedPersona;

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
  function starStr(n) {
    var s = '';
    for (var i = 1; i <= 5; i++) s += (i <= n ? '★' : '☆');
    return s;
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
    updateTabBar();
  }
  function updateTabBar() {
    var map = {
      home: ui.activeTab || 'home', waimai: 'waimai', orders: 'orders', profile: 'profile',
      shop: 'waimai', checkout: 'waimai', tracking: 'orders'
    };
    var activeTab = map[currentView];
    document.querySelectorAll('.mt-tabbar .mt-tab').forEach(function (t) {
      t.classList.toggle('on', t.getAttribute('data-tab') === activeTab);
    });
  }
  function mtBack() {
    var prev = viewHistory.pop();
    if (prev) showView(prev, false);
    else window.mtGoHome();
  }
  window.mtBack = mtBack;

  /* ---------------- 内部 UI 状态 ---------------- */
  var ui = {
    keyword: '', filter: 'default', shopId: null, catIdx: 0, shopTab: 'menu',
    checkoutCoupon: 'auto', payMethod: 'wechat', tableware: 1,
    couponTab: 'center', orderTab: 'ongoing', rateOrder: null, rateScore: 5,
    bannerIdx: 0, addrEditId: null, serviceMsgs: []
  };

  /* ---------------- 首页 ---------------- */
  function renderHome() {
    var html = '';
    // Banner 轮播
    html += '<div class="mt-banner-wrap"><div class="mt-banner-track" id="mtBannerTrack">';
    BANNERS.forEach(function (b) {
      html += '<div class="mt-banner" style="background:' + b.bg + '">' +
        '<div><div class="mt-banner-title">' + b.title + '</div>' +
        '<div class="mt-banner-sub">' + b.sub + '</div></div>' +
        '<div class="mt-banner-btn" onclick="mtBannerAct(\'' + b.act + '\')">' + b.btn + '</div></div>';
    });
    html += '</div><div class="mt-banner-dots" id="mtBannerDots">';
    BANNERS.forEach(function (_, i) {
      html += '<span class="' + (i === ui.bannerIdx ? 'on' : '') + '"></span>';
    });
    html += '</div></div>';
    // 金刚区
    var kk = [
      ['🍔', '美食'], ['🧋', '甜点饮品'], ['🛒', '超市便利'], ['🥬', '生鲜果蔬'],
      ['💐', '鲜花蛋糕'], ['🛵', '跑腿代购'], ['💊', '药品健康'], ['🎬', '电影演出'],
      ['🏨', '酒店住宿'], ['🎫', '全部品类']
    ];
    html += '<div class="mt-kingkong">';
    kk.forEach(function (x, i) {
      html += '<div class="mt-kk-item" onclick="mtCategory(' + i + ')"><div class="mt-kk-icon">' + x[0] + '</div><div>' + x[1] + '</div></div>';
    });
    html += '</div>';
    // 猜你喜欢 / 附近商家
    html += '<div class="mt-section-title"><b>附近好店</b><span>品质商家 · 快速送达</span></div>';
    html += renderFilterBar();
    html += '<div class="mt-shop-list" id="mtShopList"></div>';
    $('mtHomeScroll').innerHTML = html;
    renderShopList();
  }
  function renderFilterBar() {
    return '<div class="mt-filter">' +
      '<span class="mt-filter-item ' + (ui.filter === 'default' ? 'on' : '') + '" onclick="mtSetFilter(\'default\')">综合排序</span>' +
      '<span class="mt-filter-item ' + (ui.filter === 'sales' ? 'on' : '') + '" onclick="mtSetFilter(\'sales\')">销量优先</span>' +
      '<span class="mt-filter-item ' + (ui.filter === 'distance' ? 'on' : '') + '" onclick="mtSetFilter(\'distance\')">距离最近</span>' +
      '<span class="mt-filter-item ' + (ui.filter === 'free' ? 'on' : '') + '" onclick="mtSetFilter(\'free\')">免配送费<span class="mt-caret">▾</span></span>' +
      '</div>';
  }
  function renderShopList() {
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
    var html = '';
    if (!shops.length) {
      html = '<div class="mt-empty"><span class="mt-empty-icon">🔍</span>没有找到相关商家<br>换个关键词试试吧</div>';
    }
    shops.forEach(function (s) {
      var fav = state.favorites[s.id];
      html += '<div class="mt-shop-card" onclick="mtOpenShop(\'' + s.id + '\')">' +
        '<div class="mt-shop-logo" style="background:' + s.bg + '">' + s.emoji + '</div>' +
        '<div class="mt-shop-info">' +
        '<div class="mt-shop-name">' + esc(s.name) + (s.score >= 4.8 ? '<span class="mt-brand">品牌</span>' : '') + '</div>' +
        '<div class="mt-shop-meta"><span class="mt-score">⭐ ' + s.score + '</span><span>' + s.sales + '</span><span>' + s.time + '</span><span>' + s.dist + '</span></div>' +
        '<div class="mt-shop-delivery">起送 ¥' + s.min + ' · 配送 ' + (s.fee === 0 ? '<span style="color:#2fa06e">免配送费</span>' : '¥' + s.fee) + ' · ' + s.promos.length + '个优惠</div>' +
        '<div class="mt-shop-promos">' + s.promos.map(function (p) {
          return '<span class="mt-promo' + (p.n ? ' mt-new' : '') + '">' + p.t + '</span>';
        }).join('') + '</div>' +
        '</div><div class="mt-shop-arrow">›</div></div>';
    });
    var host = $('mtShopList');
    if (host) host.innerHTML = html;
  }

  /* ---------------- 搜索页 ---------------- */
  var HOT_WORDS = ['奶茶', '汉堡', '咖啡', '牛肉面', '炸鸡', '云吞'];
  function renderSearch() {
    var hist = state.searchHistory.length
      ? '<div class="mt-section-title"><b>搜索历史</b><span onclick="mtClearHistory()">清空</span></div><div class="mt-history-chips">' +
        state.searchHistory.map(function (w) { return '<span onclick="mtDoSearch(\'' + esc(w) + '\')">' + esc(w) + '</span>'; }).join('') + '</div>'
      : '';
    $('mtSearchScroll').innerHTML =
      '<div class="mt-search-page-input"><span>🔍</span><input id="mtSearchPageInput" placeholder="搜索商家、商品" oninput="mtSearchInputChange(this.value)" onkeydown="if(event.key===\'Enter\')mtDoSearch(this.value)"><span onclick="mtDoSearch(document.getElementById(\'mtSearchPageInput\').value)">搜索</span></div>' +
      '<div class="mt-section-title"><b>热门搜索</b></div><div class="mt-history-chips">' +
      HOT_WORDS.map(function (w) { return '<span class="hot" onclick="mtDoSearch(\'' + w + '\')">' + w + '</span>'; }).join('') + '</div>' + hist +
      '<div id="mtSearchResults"></div>';
  }
  function mtSearchInputChange(v) {
    // 输入即实时过滤（轻量）
    ui.keyword = String(v || '').trim();
    if (ui.keyword) renderSearchResults(ui.keyword);
    else { var r = $('mtSearchResults'); if (r) r.innerHTML = ''; }
  }
  function renderSearchResults(kw) {
    var lower = kw.toLowerCase();
    var shops = SHOPS.filter(function (s) {
      if (s.name.toLowerCase().indexOf(lower) >= 0) return true;
      return s.cats.some(function (c) { return c.dishes.some(function (d) { return d.name.toLowerCase().indexOf(lower) >= 0; }); });
    });
    var html = '<div class="mt-section-title"><b>“' + esc(kw) + '” 的搜索结果</b></div>';
    if (!shops.length) html += '<div class="mt-empty"><span class="mt-empty-icon">🔍</span>没有找到相关结果</div>';
    shops.forEach(function (s) {
      html += '<div class="mt-shop-card" onclick="mtOpenShop(\'' + s.id + '\')">' +
        '<div class="mt-shop-logo" style="background:' + s.bg + '">' + s.emoji + '</div>' +
        '<div class="mt-shop-info"><div class="mt-shop-name">' + esc(s.name) + '</div>' +
        '<div class="mt-shop-meta"><span class="mt-score">⭐ ' + s.score + '</span><span>' + s.sales + '</span><span>' + s.time + '</span></div></div>' +
        '<div class="mt-shop-arrow">›</div></div>';
    });
    var r = $('mtSearchResults'); if (r) r.innerHTML = html;
  }

  /* ---------------- 商家详情 ---------------- */
  function renderShopHero() {
    var s = shopById(ui.shopId);
    if (!s) return;
    var fav = state.favorites[s.id];
    var html =
      '<div class="mt-shop-hero">' +
      '<div class="mt-navbar"><span class="mt-back" onclick="mtBack()"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></span>' +
      '<span class="mt-title">' + esc(s.name) + '</span>' +
      '<span class="mt-nav-act" onclick="mtToggleFav(\'' + s.id + '\')">' + (fav ? '★' : '☆') + '</span></div>' +
      '<div class="mt-shop-card-top">' +
      '<div class="mt-shop-logo" style="background:' + s.bg + '">' + s.emoji + '</div>' +
      '<div class="mt-info"><h2>' + esc(s.name) + '</h2>' +
      '<div class="mt-line">⭐ ' + s.score + ' · ' + s.sales + ' · ' + s.time + '送达</div>' +
      '<div class="mt-line">公告：' + esc(s.notice) + '</div></div></div>' +
      '<div class="mt-shop-tabs">' +
      '<span class="' + (ui.shopTab === 'menu' ? 'on' : '') + '" onclick="mtShopTab(\'menu\')">点菜</span>' +
      '<span class="' + (ui.shopTab === 'reviews' ? 'on' : '') + '" onclick="mtShopTab(\'reviews\')">评价</span>' +
      '<span class="' + (ui.shopTab === 'info' ? 'on' : '') + '" onclick="mtShopTab(\'info\')">商家</span>' +
      '</div></div>';
    $('mtShopHero').innerHTML = html;
    if (ui.shopTab === 'menu') renderCouponStrip();
  }
  function renderCouponStrip() {
    var s = shopById(ui.shopId);
    if (!s) return;
    var html = '<div class="mt-cs-label">优惠</div><div class="mt-cs-list">';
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
  function renderReviews() {
    var s = shopById(ui.shopId);
    if (!s) return;
    var html = '<div class="mt-reviews-head"><div class="mt-rh-score">' + s.score + '</div>' +
      '<div><div class="mt-rh-stars">' + starStr(5) + '</div><div class="mt-rh-sub">口味很棒 · 环境不错 · 服务周到</div></div></div>';
    REVIEWS.forEach(function (r) {
      html += '<div class="mt-review"><div class="mt-r-avatar">' + r.av + '</div><div class="mt-r-body">' +
        '<div class="mt-r-top"><span>' + r.u + '</span><span class="mt-r-time">' + r.time + '</span></div>' +
        '<div class="mt-r-stars">' + starStr(r.star) + '</div>' +
        '<div class="mt-r-text">' + r.text + '</div>' +
        '<div class="mt-r-tags">' + r.tags.map(function (t) { return '<span>' + t + '</span>'; }).join('') + '</div>' +
        '</div></div>';
    });
    $('mtDishList').innerHTML = html;
    $('mtCatList').innerHTML = '';
    $('mtCartBar').classList.add('mt-hidden');
  }
  function renderShopInfo() {
    var s = shopById(ui.shopId);
    if (!s) return;
    var html = '<div class="mt-info-card">' +
      '<div class="mt-info-logo" style="background:' + s.bg + '">' + s.emoji + '</div>' +
      '<h3>' + esc(s.name) + '</h3>' +
      '<div class="mt-info-line"><span>评分</span><b>' + s.score + ' 分</b></div>' +
      '<div class="mt-info-line"><span>月售</span><b>' + s.sales + '</b></div>' +
      '<div class="mt-info-line"><span>配送</span><b>' + s.time + ' · ' + s.dist + '</b></div>' +
      '<div class="mt-info-line"><span>起送价</span><b>¥' + s.min + '</b></div>' +
      '<div class="mt-info-line"><span>配送费</span><b>' + (s.fee === 0 ? '免配送费' : '¥' + s.fee) + '</b></div>' +
      '<div class="mt-info-notice"><b>商家公告</b><p>' + esc(s.notice) + '</p></div>' +
      '<div class="mt-info-notice"><b>优惠活动</b>' + s.promos.map(function (p) {
        return '<p>' + p.t + '</p>';
      }).join('') + '</div>' +
      '</div>';
    $('mtDishList').innerHTML = html;
    $('mtCatList').innerHTML = '';
    $('mtCartBar').classList.add('mt-hidden');
  }
  function renderCartBar() {
    var s = shopById(ui.shopId);
    if (!s) return;
    $('mtCartBar').classList.remove('mt-hidden');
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

  /* ---------------- 优惠计算（满减 + 券） ---------------- */
  function shopManjian(shopId, subtotal) {
    var s = shopById(shopId);
    if (!s) return 0;
    var best = 0;
    s.promos.forEach(function (p) {
      var m = /满(\d+)减(\d+)/.exec(p.t);
      if (m && subtotal >= Number(m[1])) best = Math.max(best, Number(m[2]));
    });
    return best;
  }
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
  function calcTotal(s, coupon, manjian) {
    var sub = cartSubtotal(s.id);
    return { sub: sub, manjian: manjian, coupon: coupon, discount: (coupon ? coupon.amt : 0),
      fee: s.fee, total: Math.max(0, sub + s.fee - manjian - (coupon ? coupon.amt : 0)) };
  }

  /* ---------------- 结算页 ---------------- */
  function renderCheckout() {
    var s = shopById(state.cartShop);
    if (!s) { toast('购物车是空的'); mtGoHome(); return; }
    var sub = cartSubtotal(s.id);
    var mj = shopManjian(s.id, sub);
    var coupon = selectedCoupon(s.id, sub - mj);
    var c = calcTotal(s, coupon, mj);
    var addr = state.addresses[state.addrIdx] || state.addresses[0];
    var html = '';
    html += '<div class="mt-ck-section"><div class="mt-ck-addr" onclick="mtGoAddresses()">' +
      '<span class="mt-addr-icon">📍</span><div class="mt-addr-main">' +
      '<div class="mt-addr-name">' + esc(addr.name) + ' ' + esc(addr.phone) + ' <span style="font-size:10px;color:#ff8f00;border:1px solid #ffcc80;border-radius:2px;padding:0 3px">' + esc(addr.tag) + '</span></div>' +
      '<div class="mt-addr-detail">' + esc(addr.detail) + '</div></div><span class="mt-arrow">›</span></div></div>';
    html += '<div class="mt-ck-section">' +
      '<div class="mt-ck-row"><span class="mt-ck-label">送达时间</span><span class="mt-ck-value">' + ui.deliveryTime + ' · 约' + s.time + ' ›</span></div>' +
      '<div class="mt-ck-row" onclick="mtSetDeliveryTime()"><span class="mt-ck-label">配送方式</span><span class="mt-ck-value mt-orange">立即送出 ›</span></div>' +
      '<div class="mt-ck-row"><span class="mt-ck-label">餐具数量</span><span class="mt-ck-value">' +
      '<span class="mt-mini-btn" onclick="mtTableware(-1)">−</span> ' + ui.tableware + ' 份 <span class="mt-mini-btn" onclick="mtTableware(1)">+</span></span></div>' +
      '<div class="mt-ck-row"><span class="mt-ck-label">订单备注</span><input id="mtRemark" placeholder="口味、餐具等要求" maxlength="50"></div>' +
      '</div>';
    html += '<div class="mt-ck-section"><div style="font-size:14px;font-weight:700;margin-bottom:6px">' + esc(s.name) + ' ›</div>';
    Object.keys(state.cart[s.id]).forEach(function (dishId) {
      var d = dishById(s, dishId), n = state.cart[s.id][dishId];
      if (!d) return;
      html += '<div class="mt-ck-goods"><span class="mt-goods-emoji">' + d.emoji + '</span>' +
        '<span class="mt-goods-name">' + esc(d.name) + '</span>' +
        '<span class="mt-goods-qty">×' + n + '</span>' +
        '<span class="mt-goods-price">¥' + money(d.price * n) + '</span></div>';
    });
    html += '</div>';
    html += '<div class="mt-ck-section">' +
      '<div class="mt-ck-row" onclick="mtOpenCouponSheet()"><span class="mt-ck-label">优惠券</span>' +
      '<span class="mt-ck-value ' + (coupon ? 'mt-orange' : '') + '">' +
      (coupon ? '-¥' + money(coupon.amt) + ' · ' + esc(coupon.title) : (availableCoupons(s.id, sub - mj).length ? '有可用券 ›' : '暂无可用券')) + '</span></div>' +
      '<div class="mt-ck-fee"><span>商品小计</span><span>¥' + money(sub) + '</span></div>' +
      '<div class="mt-ck-fee"><span>配送费</span><span>¥' + money(s.fee) + '</span></div>' +
      (mj ? '<div class="mt-ck-fee"><span class="mt-discount">店铺满减</span><span class="mt-discount">-¥' + money(mj) + '</span></div>' : '') +
      (coupon ? '<div class="mt-ck-fee"><span>优惠券减免</span><span class="mt-discount">-¥' + money(coupon.amt) + '</span></div>' : '') +
      '<div class="mt-ck-total">共 ' + cartCount(s.id) + ' 件 · 实付 <b>¥' + money(c.total) + '</b></div>' +
      '</div>';
    html += '<div class="mt-ck-section"><div style="font-size:14px;font-weight:700;margin-bottom:4px">支付方式</div><div class="mt-pay-methods">';
    [['wechat', '💬', '微信支付'], ['alipay', '🅰️', '支付宝'], ['balance', '💰', '余额支付']].forEach(function (p) {
      html += '<div class="mt-pay-row" onclick="mtSetPay(\'' + p[0] + '\')"><span class="mt-radio ' + (ui.payMethod === p[0] ? 'on' : '') + '">✓</span>' +
        '<span>' + p[1] + '</span><span>' + p[2] + '</span></div>';
    });
    html += '</div></div>';
    $('mtCheckoutScroll').innerHTML = html;
    $('mtCheckoutTotal').innerHTML = '<small>¥</small>' + money(c.total);
  }
  function renderCouponSheet() {
    var s = shopById(state.cartShop), sub = s ? cartSubtotal(s.id) : 0;
    var mj = s ? shopManjian(s.id, sub) : 0;
    var list = availableCoupons(s ? s.id : null, sub - mj);
    var cur = selectedCoupon(s ? s.id : null, sub - mj);
    var html = '<div class="mt-sheet-head"><b>选择优惠券</b><span class="mt-clear" onclick="mtCloseCouponSheet()">关闭</span></div><div class="mt-coupon-list">';
    html += '<div class="mt-coupon-card' + (!cur ? ' selected' : '') + '" onclick="mtSelectCoupon(\'none\')">' +
      '<div class="mt-cc-left" style="color:#999"><div class="mt-cc-amt">不使用</div></div>' +
      '<div class="mt-cc-right"><div class="mt-cc-title">不使用优惠券</div><div class="mt-cc-scope">实付 ¥' + money(sub + (s ? s.fee : 0) - mj) + '</div></div>' +
      (cur ? '' : '<span class="mt-cc-check">✓</span>') + '</div>';
    if (!list.length) html += '<div class="mt-empty">暂无可用优惠券<br><span style="font-size:11px">去领券中心看看～</span></div>';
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
  /* 订单追踪：5 段状态文案（对齐「订单进度」参考图，给出每一步的具体说明） */
  var TRACK_STAGES = [
    { t: '商家已接单', sub: '商家已收到你的订单' },
    { t: '备餐中', sub: '后厨正在制作，请稍候' },
    { t: '骑手赶往商家', sub: '骑手正赶往商家取餐' },
    { t: '取餐等待', sub: '骑手到店，等待出餐' },
    { t: '骑手已取餐', sub: '骑手已取餐，正在赶来' }
  ];
  function renderTracking() {
    var o = orderById(ui.trackOrderId);
    if (!o) { toast('订单不存在'); mtGoOrders(); return; }
    var st = TRACK_STAGES[Math.min(o.stage, TRACK_STAGES.length - 1)];
    var html = '<div class="mt-page-nav mt-track-nav"><div class="mt-navbar">' +
      '<span class="mt-back" onclick="mtBack()"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></span>' +
      '<span class="mt-title">订单进度</span>' +
      '<span class="mt-nav-act" onclick="mtGoHome()"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V21h13V9.5"/></svg></span>' +
      '</div></div>';

    /* 顶部状态区：浅灰圆形购物车图标 + 状态文案 */
    html += '<div class="mt-track2-hero">' +
      '<div class="mt-track2-badge"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#9aa1a9" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M3 4h2.4l2.3 11h10.6l2.1-8H6.2"/></svg></div>' +
      '<div class="mt-track2-title">' + st.t + '</div>' +
      '<div class="mt-track2-sub">' + st.sub + '</div>' +
      '<div class="mt-track2-meta">' + esc(o.shopName) + ' · 实付¥' + money(o.total) + ' · ' + (o.payLabel || '银行卡支付') + '</div>' +
      '</div>';

    /* 路线卡片：骑手距商家 + 折线路线 + 送达时间 */
    html += '<div class="mt-track2-map">' +
      '<div class="mt-track2-mapchip">骑手距商家 0.7 km</div>' +
      '<svg class="mt-track2-route" viewBox="0 0 340 96" preserveAspectRatio="none">' +
      '<rect width="340" height="96" fill="none"/>' +
      '<path d="M18 62 H120 V36 H246 V22 H318" fill="none" stroke="#2f3237" stroke-width="3" stroke-linejoin="round"/>' +
      '<circle cx="318" cy="22" r="9" fill="#2f3237"/>' +
      '<text x="318" y="26" text-anchor="middle" font-size="10" fill="#fff">家</text>' +
      '</svg>' +
      '<div class="mt-track2-times"><span>约 48 分钟送达</span><span>全程约 48 分钟</span></div>' +
      '</div>';

    /* 纵向步骤时间轴 */
    html += '<div class="mt-track2-timeline">';
    TRACK_STAGES.forEach(function (s, i) {
      var cls = i < o.stage ? 'done' : (i === o.stage ? 'current' : '');
      html += '<div class="mt-track2-step ' + cls + '">' +
        '<div class="mt-track2-rail"><span class="mt-track2-dot">' + (i < o.stage ? '✓' : i + 1) + '</span></div>' +
        '<div class="mt-track2-body"><div class="mt-track2-step-title">' + s.t + '</div>' +
        '<div class="mt-track2-step-sub">' + s.sub + (i === 0 ? ' · 约 0 分钟' : '') + '</div></div></div>';
    });
    html += '</div>';

    /* 订单信息：商品与费用明细（保留完整功能） */
    html += '<div class="mt-order-card mt-track2-info"><div class="mt-oc-head"><span class="mt-oc-shop">' + esc(o.shopName) + '</span>' +
      '<span class="mt-oc-status' + (o.stage >= 4 ? ' done' : '') + '">' + st.t + '</span></div>' +
      '<div class="mt-oc-goods">' + o.items.map(function (it) {
        return it.emoji + ' ' + esc(it.name) + ' ×' + it.qty;
      }).join('<br>') + '</div>' +
      '<div class="mt-oc-foot"><span>' + new Date(o.createdAt).toLocaleString() + ' 下单</span>' +
      '<span class="mt-oc-total">实付 <b>¥' + money(o.total) + '</b></span></div></div>';
    html += '<div class="mt-order-card mt-track2-info"><div style="font-size:12px;color:#888;line-height:1.9">' +
      '配送地址：' + esc(o.addr) + '<br>商品小计：¥' + money(o.subtotal) + '<br>配送费：¥' + money(o.fee) +
      (o.manjian ? '<br>店铺满减：-¥' + money(o.manjian) : '') +
      (o.discount ? '<br>优惠券减免：-¥' + money(o.discount) : '') +
      '<br>支付方式：' + (o.payLabel || '银行卡支付') + '<br>订单号：' + o.id + '</div></div>';
    if (o.stage >= 4 && !state.ratings[o.id]) {
      html += '<div style="padding:4px 12px 24px"><button class="mt-oc-btn primary" style="width:100%;padding:11px" onclick="mtRate(\'' + o.id + '\')">评价这份订单</button></div>';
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

  /* ---------------- 我的 / 领券 / 地址 / 客服 / 会员 ---------------- */
  function renderProfile() {
    var usable = 0;
    Object.keys(state.claimed).forEach(function (id) {
      if (!state.used[id] && state.claimed[id] > Date.now()) usable++;
    });
    var saved = state.orders.reduce(function (a, o) { return a + o.discount + (o.manjian || 0); }, 0);
    var me = linkedPersona();
    $('mtProfileScroll').innerHTML =
      '<div class="mt-profile-header" onclick="mtOpenPersonas()" title="关联QQ主页人设">' + avatarHtml(me) +
      '<div class="mt-ph-main"><div class="mt-ph-name">' + esc(me.name) + '<span class="mt-ph-link">关联QQ主页人设 ›</span></div>' +
      '<div class="mt-ph-sub">美团会员 · 已省 ¥' + saved + '</div>' +
      (me.persona ? '<div class="mt-ph-persona">' + esc(me.persona) + '</div>' : '') + '</div></div>' +
      '<div class="mt-member-card" onclick="mtToast(\'会员中心：黑卡会员享专属折扣\')"><div><b>👑 美团会员</b><span>开通黑卡，每月领大额红包</span></div><span class="mt-member-btn">立即查看 ›</span></div>' +
      '<div class="mt-profile-grid">' +
      '<div class="mt-pg-item" onclick="mtGoCoupons()"><span class="mt-pg-icon">🎫</span>优惠券<span class="mt-pg-num">' + usable + '</span></div>' +
      '<div class="mt-pg-item" onclick="mtGoOrders()"><span class="mt-pg-icon">📋</span>我的订单</div>' +
      '<div class="mt-pg-item" onclick="mtToast(\'我的收藏：' + Object.keys(state.favorites).filter(function (k) { return state.favorites[k]; }).length + ' 家店铺\')"><span class="mt-pg-icon">⭐</span>我的收藏</div>' +
      '<div class="mt-pg-item" onclick="mtGoService()"><span class="mt-pg-icon">🎧</span>联系客服</div>' +
      '</div>' +
      '<div class="mt-list-section">' +
      '<div class="mt-list-row" onclick="mtGoAddresses()"><span class="mt-lr-icon">📍</span><span class="mt-lr-text">我的收货地址</span><span class="mt-lr-extra">' + state.addresses.length + ' 个</span><span class="mt-lr-arrow">›</span></div>' +
      '<div class="mt-list-row" onclick="mtGoCoupons()"><span class="mt-lr-icon">🧧</span><span class="mt-lr-text">红包 / 优惠券</span><span class="mt-lr-extra">' + usable + ' 张可用</span><span class="mt-lr-arrow">›</span></div>' +
      '<div class="mt-list-row" onclick="mtToast(\'会员中心：黑卡会员享专属折扣\')"><span class="mt-lr-icon">👑</span><span class="mt-lr-text">美团会员</span><span class="mt-lr-extra">普通会员</span><span class="mt-lr-arrow">›</span></div>' +
      '</div>' +
      '<div class="mt-list-section">' +
      '<div class="mt-list-row" onclick="mtOpenPersonas()"><span class="mt-lr-icon">👤</span><span class="mt-lr-text">关联QQ主页人设</span><span class="mt-lr-extra">' + esc(me.label) + '</span><span class="mt-lr-arrow">›</span></div>' +
      '<div class="mt-list-row" onclick="mtToast(\'美团外卖 · 高保真复刻版 v3.1\')"><span class="mt-lr-icon">⚙️</span><span class="mt-lr-text">关于美团外卖</span><span class="mt-lr-arrow">›</span></div>' +
      '</div>';
  }
  function renderPersonas() {
    var s = qqProfileData();
    var cur = linkedPersona();
    var html = '<div class="mt-persona-tip">选择一套 QQ 主页人设关联到美团外卖，昵称、头像与人设会同步显示在这里；切换不会修改人设本身。</div>';
    html += '<div class="mt-persona-list">';
    (s.personas || []).forEach(function (p) {
      var on = p.id === s.activeId || (!s.activeId && (p.name === cur.name));
      html += '<div class="mt-persona-item' + (on ? ' on' : '') + '" onclick="mtUsePersona(\'' + esc(p.id || '') + '\')">' +
        avatarHtml({ name: p.name || '我', avatar: s.avatar || '' }, 'mt-pi-avatar') +
        '<div class="mt-pi-main"><div class="mt-pi-name">' + esc(p.label || p.name || '未命名') + (on ? '<span class="mt-pi-current">使用中</span>' : '') + '</div>' +
        '<div class="mt-pi-sub">' + esc(p.name || '') + (p.job ? ' · ' + esc(p.job) : '') + '</div>' +
        (p.persona ? '<div class="mt-pi-desc">' + esc(p.persona) + '</div>' : '') + '</div>' +
        '<span class="mt-pi-check">' + (on ? '✓' : '') + '</span></div>';
    });
    html += '</div>';
    html += '<div class="mt-persona-foot"><button class="mt-add-addr" onclick="mtGoQQHome()">去 QQ 主页编辑 / 新增人设</button></div>';
    $('mtPersonasScroll').innerHTML = html;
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
          (over ? '' : '<button class="mt-claim-btn use" onclick="mtGoHome()">去使用</button>') +
          '</div>';
      }
    });
    html += '</div>';
    $('mtCouponsScroll').innerHTML = html;
  }
  function renderAddresses() {
    var html = '';
    state.addresses.forEach(function (a, i) {
      var selected = i === state.addrIdx;
      html += '<div class="mt-addr-card' + (selected ? ' selected' : '') + '" onclick="mtSelectAddr(' + i + ')">' +
        '<div class="mt-ac-main"><div class="mt-ac-name">' + esc(a.name) + ' <span>' + esc(a.phone) + '</span> <b>' + esc(a.tag) + '</b></div>' +
        '<div class="mt-ac-detail">' + esc(a.detail) + '</div></div>' +
        '<span class="mt-ac-check">' + (selected ? '✓' : '') + '</span>' +
        '<div class="mt-ac-edit" onclick="event.stopPropagation();mtEditAddr(' + i + ')">编辑</div></div>';
    });
    html += '<div style="padding:14px"><button class="mt-add-addr" onclick="mtEditAddr(-1)">+ 新增收货地址</button></div>';
    $('mtAddressesScroll').innerHTML = html;
  }
  function renderAddrEdit() {
    var a = ui.addrEditId != null ? state.addresses[ui.addrEditId] : { name: '', phone: '', detail: '', tag: '家' };
    if (!a) a = { name: '', phone: '', detail: '', tag: '家' };
    $('mtAddrEditScroll').innerHTML =
      '<div class="mt-ck-section">' +
      '<div class="mt-ck-row"><span class="mt-ck-label">收货人</span><input id="mtAeName" value="' + esc(a.name) + '" placeholder="姓名"></div>' +
      '<div class="mt-ck-row"><span class="mt-ck-label">手机号</span><input id="mtAePhone" value="' + esc(a.phone) + '" placeholder="手机号"></div>' +
      '<div class="mt-ck-row"><span class="mt-ck-label">详细地址</span><input id="mtAeDetail" value="' + esc(a.detail) + '" placeholder="街道、门牌号"></div>' +
      '<div class="mt-ck-row"><span class="mt-ck-label">标签</span><span class="mt-ck-value">' +
      ['家', '公司', '学校'].map(function (t) { return '<span class="mt-tag-btn ' + (a.tag === t ? 'on' : '') + '" onclick="mtAeTag=this.textContent;document.querySelectorAll(\'.mt-tag-btn\').forEach(function(x){x.classList.remove(\'on\')});this.classList.add(\'on\')">' + t + '</span>'; }).join('') +
      '</span></div></div>' +
      '<div style="padding:14px"><button class="mt-add-addr" onclick="mtSaveAddr()">保存地址</button></div>';
    window.mtAeTag = a.tag;
  }
  function renderService() {
    var msgs = ui.serviceMsgs.length ? ui.serviceMsgs : [
      { who: 'bot', text: '您好，我是美团外卖智能客服小美～有什么可以帮您？' }
    ];
    var html = '<div class="mt-service-chat">';
    var me = linkedPersona();
    msgs.forEach(function (m) {
      var av = m.who === 'me'
        ? (me.avatar ? '<img class="mt-cm-avatar-img" src="' + esc(me.avatar) + '" alt="">' : esc(me.name.charAt(0)))
        : '🎧';
      html += '<div class="mt-chat-msg ' + (m.who === 'me' ? 'me' : '') + '"><div class="mt-cm-avatar">' + av + '</div><div class="mt-cm-bubble">' + esc(m.text) + '</div></div>';
    });
    html += '</div>';
    $('mtServiceScroll').innerHTML = html;
    var quick = $('mtServiceQuick');
    if (quick) quick.innerHTML =
      ['如何申请退款', '优惠券如何使用', '配送超时怎么办', '联系人工客服'].map(function (q) {
        return '<span onclick="mtServiceAsk(\'' + q + '\')">' + q + '</span>';
      }).join('');
  }

  /* ---------------- 构建屏幕 DOM ---------------- */
  // 统一线性图标（与小红书/聊天底栏同一套视觉语言），替代原来的 emoji
  var NT_ICONS = {
    home: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.7 12 3l9 7.7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.5 20v-6h5v6"/></svg>',
    waimai: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h13v10H3z"/><path d="M16 10h2.5l2.5 3v4h-5z"/><circle cx="7" cy="19" r="2"/><circle cx="17.5" cy="19" r="2"/></svg>',
    orders: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>',
    profile: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4.5 20c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5"/></svg>'
  };
  function tabbarHtml(active) {
    var tabs = [['home', '首页'], ['waimai', '外卖'], ['orders', '订单'], ['profile', '我的']];
    return '<div class="mt-tabbar">' + tabs.map(function (t) {
      return '<div class="mt-tab' + (t[0] === active ? ' on' : '') + '" data-tab="' + t[0] + '" onclick="mtGoTab(\'' + t[0] + '\')">' +
        '<span class="mt-tab-icon">' + NT_ICONS[t[0]] + '</span><span class="mt-tab-label">' + t[1] + '</span></div>';
    }).join('') + '</div>';
  }
  function navBar(title) {
    return '<div class="mt-page-nav"><div class="mt-navbar">' +
      '<span class="mt-back" onclick="mtBack()"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></span>' +
      '<span class="mt-title">' + title + '</span>' +
      '<span class="mt-nav-act"></span></div></div>';
  }
  /* 订单进度页底栏：参考图 3 tab（首页 / 订单 / 我的） */
  function trackTabbarHtml() {
    var tabs = [['home', '首页', 'home'], ['orders', '订单', 'orders'], ['profile', '我的', 'profile']];
    var HOME_ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2h-4v-6H9v6H5a2 2 0 0 1-2-2z"/></svg>';
    var ORDER_ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>';
    var ME_ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>';
    var map = { home: HOME_ICO, orders: ORDER_ICO, profile: ME_ICO };
    return '<div class="mt-tabbar mt-track-tabbar">' + tabs.map(function (t) {
      return '<div class="mt-tab' + (t[1] === '订单' ? ' on' : '') + '" data-tab="' + t[0] + '" onclick="mtGoTab(\'' + t[0] + '\')">' +
        '<span class="mt-tab-icon">' + map[t[0]] + '</span><span class="mt-tab-label">' + t[1] + '</span></div>';
    }).join('') + '</div>';
  }

  function buildScreen() {
    if ($('mt-screen')) return;
    var el = document.createElement('div');
    el.id = 'mt-screen';
    el.className = 'screen mt-screen';
    el.innerHTML =
      // 首页
      '<div class="mt-view active" data-view="home">' +
      '<div class="mt-header"><div class="mt-header-loc" onclick="mtToast(\'当前定位：望京SOHO T1 · 点击可切换\')"><span>📍 望京SOHO T1</span><span class="mt-loc-arrow">▾</span>' +
      '<span class="mt-loc-right"><span onclick="mtGoCoupons()">🎫<i class="mt-badge">3</i></span><span onclick="mtGoService()">✉️</span></span></div>' +
      '<div class="mt-home-search-row"><span class="mt-home-back" onclick="mtHomeBack()" title="返回桌面"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg></span>' +
      '<div class="mt-search" onclick="mtGoSearch()"><span>🔍</span><span class="mt-search-ph">搜索商家、商品</span><span class="mt-search-btn">搜索</span></div></div></div>' +
      '<div class="mt-scroll" id="mtHomeScroll"></div>' + tabbarHtml('home') +
      '</div>' +
      // 搜索页
      '<div class="mt-view" data-view="search">' + navBar('搜索') +
      '<div class="mt-scroll" id="mtSearchScroll"></div></div>' +
      // 商家详情
      '<div class="mt-view" data-view="shop">' +
      '<div id="mtShopHero"></div><div id="mtCouponStrip"></div>' +
      '<div class="mt-menu-wrap"><div class="mt-cat-list" id="mtCatList"></div><div class="mt-dish-list" id="mtDishList"></div></div>' +
      '<div class="mt-cart-bar" id="mtCartBar"><div class="mt-cart-icon-wrap" onclick="mtToggleCart()">' +
      '<div class="mt-cart-icon" id="mtCartIcon">🛒</div><div class="mt-cart-count" id="mtCartCount" style="display:none"></div></div>' +
      '<div class="mt-cart-total"><div class="mt-ct-price" id="mtCartTotalPrice"><small>¥</small>0</div><div class="mt-ct-fee" id="mtCartFee"></div></div>' +
      '<div class="mt-cart-checkout empty" id="mtCartCheckout" onclick="mtGoCheckout()">去结算</div></div>' +
      '</div>' +
      // 结算
      '<div class="mt-view" data-view="checkout">' + navBar('确认订单') +
      '<div class="mt-scroll mt-checkout-scroll" id="mtCheckoutScroll"></div>' +
      '<div class="mt-ck-footer"><div class="mt-ckf-info">合计 <b id="mtCheckoutTotal"><small>¥</small>0</b></div>' +
      '<div class="mt-ck-submit" onclick="mtSubmitOrder()">提交订单</div></div>' +
      '</div>' +
      // 订单追踪
      '<div class="mt-view" data-view="tracking"><div class="mt-scroll mt-tracking-scroll" id="mtTrackingScroll"></div>' + trackTabbarHtml() + '</div>' +
      // 订单列表
      '<div class="mt-view" data-view="orders">' + navBar('我的订单') +
      '<div class="mt-scroll" id="mtOrdersScroll"></div>' + tabbarHtml('orders') + '</div>' +
      // 我的
      '<div class="mt-view" data-view="profile">' + navBar('我的') +
      '<div class="mt-scroll" id="mtProfileScroll"></div>' + tabbarHtml('profile') + '</div>' +
      // 领券中心
      '<div class="mt-view" data-view="coupons">' + navBar('红包 / 优惠券') +
      '<div class="mt-scroll" id="mtCouponsScroll"></div></div>' +
      // 地址管理
      '<div class="mt-view" data-view="addresses">' + navBar('我的收货地址') +
      '<div class="mt-scroll" id="mtAddressesScroll"></div></div>' +
      // 地址编辑
      '<div class="mt-view" data-view="addressedit">' + navBar('编辑收货地址') +
      '<div class="mt-scroll" id="mtAddrEditScroll"></div></div>' +
      // 客服
      '<div class="mt-view" data-view="service">' + navBar('联系客服') +
      '<div class="mt-scroll" id="mtServiceScroll"></div>' +
      '<div class="mt-service-quick" id="mtServiceQuick"></div></div>' +
      // QQ 主页人设关联
      '<div class="mt-view" data-view="personas">' + navBar('关联QQ主页人设') +
      '<div class="mt-scroll" id="mtPersonasScroll"></div></div>' +
      // 弹窗
      '<div class="mt-modal-mask" id="mtCartMask" onclick="if(event.target===this)mtToggleCart()"><div class="mt-cart-sheet" id="mtCartSheet"></div></div>' +
      '<div class="mt-modal-mask" id="mtCouponMask" onclick="if(event.target===this)mtCloseCouponSheet()"><div class="mt-coupon-sheet" id="mtCouponSheet"></div></div>' +
      '<div class="mt-modal-mask" id="mtRateMask"><div class="mt-rate-sheet">' +
      '<h3>为这份订单评分</h3><div class="mt-stars" id="mtStars"></div>' +
      '<button class="mt-rate-submit" onclick="mtSubmitRate()">提交评价</button></div></div>' +
      '<div class="mt-toast" id="mtToast"></div>';
    var host = $('phone-screen') || document.body;
    host.appendChild(el);
  }

  /* ---------------- 全局交互函数 ---------------- */
  ui.deliveryTime = '立即送出';
  ui.activeTab = 'home';
  window.mtToast = toast;
  window.mtGoHome = function () { viewHistory = []; ui.keyword = ''; ui.filter = 'default'; ui.activeTab = 'home'; showView('home', false); renderHome(); };
  window.mtGoTab = function (tab) {
    viewHistory = [];
    ui.activeTab = tab;
    if (tab === 'home') window.mtGoHome();
    else if (tab === 'waimai') { ui.keyword = ''; ui.filter = 'default'; renderHome(); showView('home', false); updateTabBar(); }
    else if (tab === 'orders') window.mtGoOrders();
    else if (tab === 'profile') window.mtGoProfile();
  };
  window.mtGoSearch = function () { renderSearch(); showView('search'); };
  window.mtClearHistory = function () { state.searchHistory = []; saveState(); renderSearch(); };
  window.mtDoSearch = function (v) {
    v = String(v || '').trim();
    if (!v) return;
    ui.keyword = v;
    state.searchHistory = [v].concat(state.searchHistory.filter(function (x) { return x !== v; })).slice(0, 8);
    saveState();
    renderSearch();
    var input = $('mtSearchPageInput'); if (input) input.value = v;
    renderSearchResults(v);
  };
  window.mtSearchInputChange = mtSearchInputChange;
  window.mtSetFilter = function (f) { ui.filter = f; renderShopList(); };
  window.mtBannerAct = function (act) {
    if (act === 'coupon') mtGoCoupons();
    else if (act === 'shop') { ui.filter = 'sales'; mtGoHome(); renderShopList(); }
    else if (act === 'category1') window.mtCategory(1);
  };
  window.mtCategory = function (i) {
    var map = { 0: 's2', 1: 's1', 2: 's8', 4: 's1', 7: 's5' };
    if (map[i]) window.mtOpenShop(map[i]);
    else if (i === 9) { ui.keyword = ''; ui.filter = 'default'; mtGoHome(); }
    else { ui.keyword = ''; ui.filter = i === 3 ? 'free' : 'default'; mtGoHome(); renderShopList(); toast('已为你筛选相关商家'); }
  };
  window.mtCycleBanner = function () {
    ui.bannerIdx = (ui.bannerIdx + 1) % BANNERS.length;
    var track = $('mtBannerTrack');
    if (track) track.style.transform = 'translateX(-' + (ui.bannerIdx * 100) + '%)';
    var dots = $('mtBannerDots');
    if (dots) Array.prototype.forEach.call(dots.children, function (d, i) { d.classList.toggle('on', i === ui.bannerIdx); });
  };
  window.mtOpenShop = function (id) {
    ui.shopId = id; ui.catIdx = 0; ui.shopTab = 'menu';
    if (state.cartShop !== id) state.cartShop = id;
    renderShopHero(); renderMenu(); showView('shop');
  };
  window.mtShopTab = function (tab) {
    ui.shopTab = tab;
    renderShopHero();
    if (tab === 'menu') { renderMenu(); $('mtCouponStrip').classList.remove('mt-hidden'); }
    else if (tab === 'reviews') { renderReviews(); $('mtCouponStrip').classList.add('mt-hidden'); }
    else { renderShopInfo(); $('mtCouponStrip').classList.add('mt-hidden'); }
  };
  window.mtToggleFav = function (id) {
    state.favorites[id] = !state.favorites[id];
    saveState(); renderShopHero();
    toast(state.favorites[id] ? '已收藏该店铺' : '已取消收藏');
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
    if (ui.shopTab === 'menu') renderMenu();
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
    ui.checkoutCoupon = 'auto'; ui.tableware = 1;
    $('mtCartMask').classList.remove('show');
    renderCheckout(); showView('checkout');
  };
  window.mtTableware = function (d) { ui.tableware = Math.max(0, Math.min(10, ui.tableware + d)); renderCheckout(); };
  window.mtSetDeliveryTime = function () {
    var opts = ['立即送出', '30分钟后', '1小时后'];
    var i = opts.indexOf(ui.deliveryTime);
    ui.deliveryTime = opts[(i + 1) % opts.length];
    renderCheckout(); toast('配送时间：' + ui.deliveryTime);
  };
  window.mtGoAddresses = function () { renderAddresses(); showView('addresses'); };
  window.mtSelectAddr = function (i) { state.addrIdx = i; saveState(); renderAddresses(); toast('已设为默认地址'); };
  window.mtEditAddr = function (i) { ui.addrEditId = i < 0 ? null : i; renderAddrEdit(); showView('addressedit'); };
  window.mtSaveAddr = function () {
    var name = ($('mtAeName') || {}).value || '';
    var phone = ($('mtAePhone') || {}).value || '';
    var detail = ($('mtAeDetail') || {}).value || '';
    if (!name.trim() || !detail.trim()) { toast('请填写收货人和详细地址'); return; }
    var a = { name: name.trim(), phone: phone.trim() || '138****0000', detail: detail.trim(), tag: window.mtAeTag || '家' };
    if (ui.addrEditId == null) { state.addresses.push(a); state.addrIdx = state.addresses.length - 1; }
    else { state.addresses[ui.addrEditId] = a; }
    saveState(); mtBack(); toast('地址已保存');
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
    var mj = shopManjian(s.id, sub);
    var coupon = selectedCoupon(s.id, sub - mj);
    var c = calcTotal(s, coupon, mj);
    var items = [];
    Object.keys(state.cart[s.id]).forEach(function (dishId) {
      var d = dishById(s, dishId);
      if (d) items.push({ id: d.id, name: d.name, emoji: d.emoji, price: d.price, qty: state.cart[s.id][dishId] });
    });
    var payLabels = { wechat: '微信支付', alipay: '支付宝', balance: '余额支付' };
    var o = {
      id: 'MT' + String(Date.now()).slice(-10),
      shopId: s.id, shopName: s.name, items: items,
      subtotal: sub, manjian: mj, fee: s.fee, discount: (coupon ? coupon.amt : 0), total: c.total,
      couponId: coupon ? coupon.id : null, payLabel: payLabels[ui.payMethod] || '微信支付',
      tableware: ui.tableware, deliveryTime: ui.deliveryTime,
      remark: ($('mtRemark') || {}).value || '',
      stage: 0, stageAt: Date.now(), createdAt: Date.now(),
      addr: (state.addresses[state.addrIdx] || state.addresses[0]).detail,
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
  window.mtOpenPersonas = function () { renderPersonas(); showView('personas'); };
  window.mtUsePersona = function (id) {
    var ok = false;
    if (typeof window.qqProfileSetActive === 'function') ok = window.qqProfileSetActive(id);
    if (!ok) {
      try {
        var s = qqProfileData();
        s.activeId = id;
        localStorage.setItem('ovo330_qq_profile_v1', JSON.stringify(s));
        var p = (s.personas || []).filter(function (x) { return x.id === id; })[0];
        if (p) {
          localStorage.setItem('myNickname', p.name || '我');
          localStorage.setItem('myPersona', p.persona || '');
        }
        ok = true;
      } catch (e) { ok = false; }
    }
    renderPersonas();
    toast(ok ? '已关联 QQ 主页人设：' + linkedPersona().label : '关联失败，请稍后重试');
  };
  window.mtGoQQHome = function () {
    if (typeof window.showScreen === 'function') window.showScreen('chat-list-screen');
    setTimeout(function () {
      var nav = document.querySelector('#chat-list-bottom-nav .nav-item[data-view="npc-list-view"]');
      if (nav) nav.click();
      if (window.qqProfileRender) window.qqProfileRender();
    }, 60);
  };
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
    ui.shopId = o.shopId; ui.catIdx = 0; ui.shopTab = 'menu';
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
  function serviceReply(q) {
    if (/退款/.test(q)) return '退款申请可在「我的订单」中选择订单并点击「申请退款」，审核通过后原路退回。';
    if (/优惠券|红包/.test(q)) return '优惠券在下单结算页自动为你选择最优券，也可手动切换；领券中心每日可领取新券哦～';
    if (/超时|配送/.test(q)) return '若配送超时，可在订单详情页联系骑手，或在「我的订单」申请超时赔付。';
    if (/人工/.test(q)) return '人工客服正在忙线，小美先为你服务～ 你的问题已记录，我们会尽快回复。';
    return '收到你的问题啦～ 美团外卖致力于为你提供快速、贴心的一站式服务，如有订单问题可在订单详情页查看。';
  }
  window.mtServiceAsk = function (q) {
    ui.serviceMsgs.push({ who: 'me', text: q });
    renderService();
    setTimeout(function () {
      ui.serviceMsgs.push({ who: 'bot', text: serviceReply(q) });
      renderService();
    }, 500);
  };
  window.mtGoService = function () {
    ui.serviceMsgs = [{ who: 'bot', text: '您好，我是美团外卖智能客服小美～有什么可以帮您？' }];
    renderService(); showView('service');
  };

  /* ---------------- 入口：替换旧黑市 ---------------- */
  window.mtOpen = function () {
    if (typeof window.showScreen === 'function') window.showScreen('mt-screen');
    var screen = $('mt-screen');
    if (screen) screen.classList.add('active');
    viewHistory = []; ui.keyword = ''; ui.filter = 'default'; ui.activeTab = 'home';
    showView('home', false); renderHome();
  };
  // 首页返回桌面：与搜索框同行的返回键
  window.mtHomeBack = function () {
    var screen = $('mt-screen');
    if (screen) screen.classList.remove('active');
    if (typeof window.showScreen === 'function') window.showScreen('home-screen');
  };
  window.openAuctionScreen = window.mtOpen; // 兼容旧引用，实际已无黑市入口

  /* ---------------- 启动 ---------------- */
  loadState();
  function boot() {
    buildScreen();
    renderHome();
    applyStageAdvance();
    setInterval(applyStageAdvance, 1500);
    setInterval(function () { if (currentView === 'home') window.mtCycleBanner(); }, 3500);
    // QQ 主页人设切换后，美团页面实时跟随（单一数据源）
    window.addEventListener('qq-profile-change', function () {
      if (currentView === 'profile') renderProfile();
      else if (currentView === 'personas') renderPersonas();
      else if (currentView === 'service') renderService();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
