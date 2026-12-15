/* ==================================================================
 * avatar-upload-fix.js —— 主页头像/组件图片上传修复
 * v1.0 · 20261212v293
 *
 * 背景：主页的头像、横幅、桌面组件图片带 .editable-image，点击后由
 *       script.js 内的 _0x39a7b8 处理：先 await 一个"本地/URL"选择框，
 *       再在 async 之后 document.createElement('input file') 并 .click()。
 *       在很多真机 WebView / 严格浏览器里，await 之后已经丢失用户手势，
 *       input.click() 会被静默拒绝 —— 表现为"点了没反应、无法上传"。
 *
 * 做法：不动混淆主脚本。在捕获阶段拦截主页 .editable-image 的点击，
 *       用 <label><input type=file></label> 结构：用户点"从本地上传"时
 *       浏览器的 label→input 关联是原生手势，能可靠打开文件选择器。
 *       读取后写回 db.globalSettings.widgetData[id]，并把 src 立即更新；
 *       "使用网络URL"沿用一个内联输入框，同样落库。
 *
 * 与 avatar-initial.js 的关系：用户上传的是 data:/blob:/http 图，
 * avatar-initial.js 明确跳过，不会把它换回首字 SVG。
 * ================================================================== */
(function () {
  'use strict';

  var WRAP_ID = 'avatar-upload-fix-overlay';
  var MAX_BYTES = 4 * 1024 * 1024; // 4MB，超过提示压缩需求

  function toast(msg, kind) {
    if (typeof window.UIFeedback !== 'undefined' && window.UIFeedback && window.UIFeedback.ex) {
      window.UIFeedback.ex(msg, 2600, kind);
    } else if (typeof window.showToast === 'function') {
      window.showToast(msg);
    }
  }

  function close() {
    var el = document.getElementById(WRAP_ID);
    if (el) el.remove();
  }

  function ensureStyles() {
    if (document.getElementById('avatar-upload-fix-style')) return;
    var s = document.createElement('style');
    s.id = 'avatar-upload-fix-style';
    s.textContent = [
      '#' + WRAP_ID + '{position:fixed;inset:0;z-index:2147481000;display:flex;align-items:center;justify-content:center;',
      ' background:rgba(0,0,0,.45);padding:20px;}',
      '#' + WRAP_ID + ' .auf-card{background:#fff;border-radius:16px;width:min(340px,92vw);padding:20px;',
      ' box-shadow:0 16px 48px rgba(0,0,0,.25);font:14px/1.5 system-ui,-apple-system,"Microsoft YaHei",sans-serif;color:#333;}',
      '#' + WRAP_ID + ' .auf-title{font-size:16px;font-weight:600;margin-bottom:14px;text-align:center;}',
      '#' + WRAP_ID + ' .auf-btn{display:block;width:100%;padding:12px;margin-bottom:10px;border:1px solid #e2e5ea;',
      ' border-radius:10px;background:#f7f8fa;text-align:center;cursor:pointer;box-sizing:border-box;color:#333;}',
      '#' + WRAP_ID + ' .auf-btn.primary{background:#8f6472;color:#fff;border-color:#8f6472;}',
      '#' + WRAP_ID + ' .auf-btn:active{transform:scale(.98);}',
      '#' + WRAP_ID + ' .auf-url{width:100%;padding:10px;border:1px solid #d8dce4;border-radius:8px;box-sizing:border-box;font-size:13px;}',
      '#' + WRAP_ID + ' .auf-file{display:none;}',
      '#' + WRAP_ID + ' .auf-cancel{background:transparent;border:none;color:#888;width:100%;padding:8px;cursor:pointer;}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function dialog(img) {
    ensureStyles();
    close();
    var overlay = document.createElement('div');
    overlay.id = WRAP_ID;
    overlay.innerHTML =
      '<div class="auf-card">' +
      '  <div class="auf-title">更换图片</div>' +
      '  <label class="auf-btn primary">从本地上传<input type="file" accept="image/*" class="auf-file"></label>' +
      '  <div class="auf-btn" id="auf-url-btn">使用网络 URL</div>' +
      '  <div id="auf-url-row" style="display:none;margin-bottom:10px;">' +
      '    <input class="auf-url" id="auf-url-input" placeholder="https://... 或 data:image/..." value="' +
      (img.getAttribute('src') || '').replace(/"/g, '&quot;') + '">' +
      '    <button class="auf-btn primary" id="auf-url-ok" style="margin-top:8px;">确定</button>' +
      '  </div>' +
      '  <button class="auf-cancel">取消</button>' +
      '</div>';
    document.body.appendChild(overlay);

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) close();
      if (e.target.classList.contains('auf-cancel')) close();
      if (e.target.id === 'auf-url-btn') {
        document.getElementById('auf-url-row').style.display = 'block';
        var input = document.getElementById('auf-url-input');
        input.focus();
        input.select();
      }
      if (e.target.id === 'auf-url-ok') {
        var v = document.getElementById('auf-url-input').value.trim();
        if (v) { save(img, v); close(); }
      }
    });

    var file = overlay.querySelector('.auf-file');
    file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      if (!f) return;
      if (f.size > MAX_BYTES) {
        toast('图片超过 4MB，请先压缩后再上传', 'error');
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        save(img, String(reader.result));
        close();
      };
      reader.onerror = function () { toast('读取图片失败，请重试', 'error'); };
      reader.readAsDataURL(f);
    });
  }

  async function save(img, dataUrl) {
    var id = img.id;
    img.src = dataUrl;
    try {
      if (window.db && window.db.globalSettings) {
        var rows = await window.db.globalSettings.toArray();
        var row = rows && rows[0];
        if (!row) {
          row = { id: 'global' };
          await window.db.globalSettings.add(row);
        }
        if (!row.widgetData) row.widgetData = {};
        row.widgetData[id] = dataUrl;
        await window.db.globalSettings.put(row);
      }
      toast('图片已更新并保存', 'success');
    } catch (e) {
      console.error('[avatar-upload-fix] save failed', e);
      toast('图片已显示，但保存失败：' + (e && e.message || e), 'error');
    }
  }

  function init() {
    var home = document.getElementById('home-screen');
    if (!home) return;
    // 捕获阶段拦截，阻止主脚本的 await + click 链路
    home.addEventListener('click', function (e) {
      var el = e.target;
      if (!el || el.nodeType !== 1) return;
      if (!el.classList.contains('editable-image')) return;
      if (el.tagName !== 'IMG') return;
      e.stopImmediatePropagation();
      e.preventDefault();
      dialog(el);
    }, true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.avatarUploadFix = { open: dialog, save: save };
})();
