/* ============================================================
 * img-fallback.js —— 图片加载失败兜底
 * 背景：部分历史演示图托管在已失效的图床（postimg / imgur / catbox），
 *       一旦加载失败，界面上会出现浏览器默认的「裂图」图标，破坏整体观感。
 * 做法：捕获图片 error（capture 阶段），把失败的 <img> 换成同色调的
 *       本地占位图，保持原有尺寸与 object-fit，不影响任何布局。
 * 说明：只替换「加载失败」的图片；能正常加载的图片（含用户自己上传的）
 *       完全不受影响。可随时删除本文件与 index.html 中的引用回滚。
 * ============================================================ */
(function () {
  'use strict';
  // 以脚本自身位置为基准，主页与 fanqie 子页都能正确找到资源
  var BASE = (function () {
    var s = document.currentScript && document.currentScript.src;
    if (!s) return '';
    return s.replace(/[^/]*$/, '');
  })();

  var PLACEHOLDER = BASE + 'assets/demo/placeholder.svg';

  // 已知失效的图床：按用途映射到本地同风格资源，避免统一变成灰色占位
  var RULES = [
    { test: /default-cover/i, src: BASE + 'assets/demo/photo-window.svg' },
    { test: /(avatar|anime|portrait)/i, src: BASE + 'assets/demo/avatar-a.svg' }
  ];

  /* 好友动态（QQ 空间）的头像与背景：固定为同一张本地图，刷新不再变化。
     原逻辑把这两个 img 的 src 指向已失效的外部图床，加载失败后 pick() 再按
     「头像/封面」挑本地兜底；由于脚本改写 src 的时机随刷新而变，时而拿到
     外部图床、时而拿到兜底图，用户看到的就是「头像和背景每次刷新都换」。
     这里对这两个 id 直接返回固定图，彻底去掉随机性。 */
  var FIXED_QZONE_AVATAR = BASE + 'assets/demo/avatar-b.svg';
  var FIXED_QZONE_BANNER = BASE + 'assets/demo/photo-sea.svg';

  function pick(url, el) {
    // 先看元素用途：头像/封面用对应风格的本地图，观感更自然
    const hint = ((el && el.id ? el.id : '') + ' ' + (el && el.className ? el.className : '')).toLowerCase();
    if (/qzone-avatar-img/.test(hint)) return FIXED_QZONE_AVATAR;
    if (/qzone-banner-img/.test(hint)) return FIXED_QZONE_BANNER;
    if (/avatar|头像/.test(hint)) return BASE + 'assets/demo/avatar-a.svg';
    if (/cover|banner|封面/.test(hint)) return BASE + 'assets/demo/photo-window.svg';
    for (var i = 0; i < RULES.length; i++) {
      if (RULES[i].test.test(url)) return RULES[i].src;
    }
    return PLACEHOLDER;
  }

  function isImg(el) {
    return el && el.tagName === 'IMG';
  }

  function handle(el) {
    if (!isImg(el)) return;
    if (el.dataset && el.dataset.fallbackApplied === '1') return;
    // 用户明确清空 src 的情况不处理
    var src = el.getAttribute('src');
    if (!src) return;
    if (el.dataset) el.dataset.fallbackApplied = '1';
    el.classList.add('img-fallback');
    el.src = pick(src, el);
  }

  document.addEventListener('error', function (event) {
    handle(event.target);
  }, true);

  // 兜底：脚本晚于图片加载完成时，扫描一遍已失败的图片
  function sweep() {
    var imgs = document.images || [];
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) {
        handle(img);
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(sweep, 1500); });
  } else {
    setTimeout(sweep, 1500);
  }

  /* 追加：拦截把 CSS 渐变当作图片地址写入 <img> 的情况。
     背景：壁纸预览把 "linear-gradient(...)" 直接写进 img.src，
           浏览器会当成相对路径去请求，产生一条无意义的 404。
     处理：只忽略以渐变/url( 开头的赋值，其它地址完全照常。 */
  try {
    var desc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    if (desc && desc.set) {
      Object.defineProperty(HTMLImageElement.prototype, 'src', {
        configurable: true,
        enumerable: desc.enumerable,
        get: desc.get,
        set: function (value) {
          // 好友动态头像/背景：无论脚本写入什么地址（外部图床或兜底），
          // 一律固定为本地图，刷新后始终是同一张，不再随机变化。
          if (this && this.id === 'qzone-avatar-img') {
            return desc.set.call(this, FIXED_QZONE_AVATAR);
          }
          if (this && this.id === 'qzone-banner-img') {
            return desc.set.call(this, FIXED_QZONE_BANNER);
          }
          if (typeof value === 'string' && /^\s*(linear-gradient|radial-gradient|conic-gradient|url)\(/i.test(value)) {
            return;
          }
          return desc.set.call(this, value);
        }
      });
    }
  } catch (e) { /* 环境不支持时静默跳过，不影响原有兜底 */ }

  /* 再兜一层：混淆脚本可能用 setAttribute('src', ...) 写入外部图床，
     绕过上面的 .src setter。这里对两个固定 id 做属性级拦截。 */
  try {
    var origSetAttr = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (name, value) {
      if (this && this.id === 'qzone-avatar-img' && name === 'src') {
        return origSetAttr.call(this, name, FIXED_QZONE_AVATAR);
      }
      if (this && this.id === 'qzone-banner-img' && name === 'src') {
        return origSetAttr.call(this, name, FIXED_QZONE_BANNER);
      }
      return origSetAttr.call(this, name, value);
    };
  } catch (e) { /* 静默跳过 */ }

  /* 最后一层保险：DOM 就绪后定时把这两个 img 校正回固定图，
     覆盖「脚本晚于本文件、用 innerHTML 重建节点」等情况。 */
  function pinQzone() {
    var av = document.getElementById('qzone-avatar-img');
    var bn = document.getElementById('qzone-banner-img');
    if (av && av.getAttribute('src') !== FIXED_QZONE_AVATAR) av.setAttribute('src', FIXED_QZONE_AVATAR);
    if (bn && bn.getAttribute('src') !== FIXED_QZONE_BANNER) bn.setAttribute('src', FIXED_QZONE_BANNER);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      setTimeout(pinQzone, 300);
      setTimeout(pinQzone, 1500);
    });
  } else {
    setTimeout(pinQzone, 300);
    setTimeout(pinQzone, 1500);
  }
})();
