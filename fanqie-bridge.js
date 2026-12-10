(function () {
    'use strict';

    /* 番茄（同人论坛）内嵌入口
     * ------------------------------------------------------------
     * 打开时不再「白屏 → 逐块绘制 → 内容」连续闪几下：
     *   1) iframe 只创建一次，之后复用（不再每次打开都重新加载）；
     *   2) 首次加载期间盖一层不透明遮罩 + 转圈，内容 ready 后淡出，
     *      任何中间态都在遮罩下面，用户看到的是「加载 → 内容」；
     *   3) shell / iframe 做图层提升，避免 iOS 在圆角裁剪的 iframe
     *      上反复重绘导致闪屏。
     * ------------------------------------------------------------ */

    function ensureOverlay() {
        var overlay = document.getElementById('fanqie-board-overlay');
        if (overlay) return overlay;

        overlay = document.createElement('div');
        overlay.id = 'fanqie-board-overlay';
        overlay.innerHTML =
            '<div class="fanqie-board-shell">' +
            '  <div class="fanqie-board-bar">' +
            '    <span class="fanqie-board-title">同人论坛</span>' +
            '    <span class="fanqie-board-close" id="fanqie-board-close" title="关闭">✕</span>' +
            '  </div>' +
            '  <div class="fanqie-board-body">' +
            '    <iframe class="fanqie-board-frame" id="fanqie-board-frame" src="fanqie/index.html" title="同人论坛"></iframe>' +
            '    <div class="fanqie-board-veil" id="fanqie-board-veil">' +
            '      <span class="fanqie-board-spinner"></span>' +
            '      <span class="fanqie-board-veil-text">正在打开同人论坛…</span>' +
            '    </div>' +
            '  </div>' +
            '</div>';
        document.body.appendChild(overlay);

        overlay.addEventListener('click', function (event) {
            if (event.target === overlay) window.closeFanqieBoard();
        });
        document.getElementById('fanqie-board-close').addEventListener('click', window.closeFanqieBoard);

        var frame = document.getElementById('fanqie-board-frame');
        var veil = document.getElementById('fanqie-board-veil');
        var revealed = false;

        function reveal() {
            if (revealed) return;
            revealed = true;
            frame.dataset.loaded = '1';
            // 让浏览器先画完一帧再撤遮罩，避免「遮罩消失的瞬间露出空白」
            requestAnimationFrame(function () {
                requestAnimationFrame(function () {
                    if (veil) veil.classList.add('is-hidden');
                });
            });
        }

        frame.addEventListener('load', reveal);
        // 兜底：某些环境下 load 事件可能被 SW 接管后延迟，8 秒后强制揭开
        setTimeout(function () {
            if (frame.dataset.loaded !== '1') reveal();
        }, 8000);

        return overlay;
    }

    window.openFanqieBoard = function () {
        var overlay = ensureOverlay();
        var veil = document.getElementById('fanqie-board-veil');
        var frame = document.getElementById('fanqie-board-frame');
        // 首次打开（还没 load 完）才显示遮罩；之后复用已有内容，直接显示
        if (veil && frame && frame.dataset.loaded !== '1') {
            veil.classList.remove('is-hidden');
        }
        overlay.classList.add('show');
    };

    window.closeFanqieBoard = function () {
        var overlay = document.getElementById('fanqie-board-overlay');
        if (overlay) overlay.classList.remove('show');
    };
})();
