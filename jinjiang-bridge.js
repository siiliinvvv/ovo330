/* 晋江文学城内嵌入口：iframe 复用 + 加载遮罩，仿 fanqie-bridge。 */
(function () {
    'use strict';
    function ensureOverlay() {
        var overlay = document.getElementById('jinjiang-board-overlay');
        if (overlay) return overlay;
        overlay = document.createElement('div');
        overlay.id = 'jinjiang-board-overlay';
        overlay.innerHTML =
            '<div class="jj-board-shell">' +
            '  <div class="jj-board-bar">' +
            '    <span class="jj-board-back" id="jinjiang-board-close" title="返回 EPhone">‹ 返回</span>' +
            '    <span class="jj-board-title">晋江文学城</span>' +
            '    <span class="jj-board-bar-end"></span>' +
            '  </div>' +
            '  <div class="jj-board-body">' +
            '    <iframe class="jj-board-frame" id="jinjiang-board-frame" src="jinjiang/index.html" title="晋江文学城"></iframe>' +
            '    <div class="jj-board-veil" id="jinjiang-board-veil">' +
            '      <span class="jj-board-spinner"></span>' +
            '      <span>正在打开晋江文学城…</span>' +
            '    </div>' +
            '  </div>' +
            '</div>';
        var host = document.getElementById('phone-screen') || document.body;
        host.appendChild(overlay);
        overlay.addEventListener('click', function (e) { if (e.target === overlay) window.closeJinjiangBoard(); });
        document.getElementById('jinjiang-board-close').addEventListener('click', window.closeJinjiangBoard);
        var frame = document.getElementById('jinjiang-board-frame'), veil = document.getElementById('jinjiang-board-veil'), revealed = false;
        function reveal() {
            if (revealed) return; revealed = true;
            frame.dataset.loaded = '1';
            requestAnimationFrame(function () { requestAnimationFrame(function () { if (veil) veil.classList.add('is-hidden'); }); });
        }
        frame.addEventListener('load', reveal);
        setTimeout(function () { if (frame.dataset.loaded !== '1') reveal(); }, 8000);
        return overlay;
    }
    function prewarm() { ensureOverlay(); }
    if (document.readyState === 'complete') setTimeout(prewarm, 700);
    else window.addEventListener('load', function () { setTimeout(prewarm, 700); });

    window.openJinjiangBoard = function () { ensureOverlay().classList.add('show'); };
    window.closeJinjiangBoard = function () { var o = document.getElementById('jinjiang-board-overlay'); if (o) o.classList.remove('show'); };
})();
