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

  /* 好友动态（QQ 空间）的头像与背景默认图。
     注意：这里只作为「图片加载失败时的兜底」使用，绝不拦截正常赋值。
     用户可以自行上传头像/背景（写入 data:/blob: 地址），必须原样放行，
     否则自定义图片会被覆盖，表现为「头像/背景无法更换」。 */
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
          // 只忽略以渐变/url( 开头的赋值，其它地址（含用户上传的 data: 图片）完全照常。
          if (typeof value === 'string' && /^\s*(linear-gradient|radial-gradient|conic-gradient|url)\(/i.test(value)) {
            return;
          }
          return desc.set.call(this, value);
        }
      });
    }
  } catch (e) { /* 环境不支持时静默跳过，不影响原有兜底 */ }

  /* 同上：有些旧代码用 setAttribute('src', 'linear-gradient(...)') 写渐变，
     浏览器会把它当相对路径请求、产生一条无意义的 404。这里同样忽略。 */
  try {
    var rawSetAttr = HTMLImageElement.prototype.setAttribute;
    if (rawSetAttr) {
      HTMLImageElement.prototype.setAttribute = function (name, value) {
        if (String(name).toLowerCase() === 'src' && typeof value === 'string' &&
            /^\s*(linear-gradient|radial-gradient|conic-gradient|url)\(/i.test(value)) {
          return;
        }
        return rawSetAttr.apply(this, arguments);
      };
    }
  } catch (e) { /* 环境不支持时静默跳过 */ }

  /* setAttribute / 定时校正的强制锁已移除：
     它们会把用户上传的头像/背景（data: 图片）也一并改回默认图，
     导致「无法自定义更换」。现在仅在图片真正加载失败时由 pick() 兜底。 */
})();
