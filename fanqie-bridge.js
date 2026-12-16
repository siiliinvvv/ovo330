(function () {
    'use strict';

    /* 番茄小说内嵌入口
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
            '    <span class="fanqie-board-back" id="fanqie-board-close" title="返回 EPhone">‹ 返回</span>' +
            '    <span class="fanqie-board-title">番茄小说</span>' +
            '    <span class="fanqie-board-bar-end"></span>' +
            '  </div>' +
            '  <div class="fanqie-board-body">' +
            '    <iframe class="fanqie-board-frame" id="fanqie-board-frame" src="fanqie/index.html" title="番茄小说"></iframe>' +
            '    <div class="fanqie-board-veil" id="fanqie-board-veil">' +
            '      <span class="fanqie-board-spinner"></span>' +
            '      <span class="fanqie-board-veil-text">正在打开番茄小说…</span>' +
            '    </div>' +
            '  </div>' +
            '</div>';
        // 必须挂到 #phone-screen 内：它才是应用的 100vh 屏幕容器。
        // 挂到 body 时，在移动浏览器「视口高度 < 100vh」的设备上，
        // overlay 只覆盖视口，底部会漏出主界面的 Dock 标签。
        var host = document.getElementById('phone-screen') || document.body;
        host.appendChild(overlay);

        overlay.addEventListener('click', function (event) {
            if (event.target === overlay) window.closeFanqieBoard();
        });
        document.getElementById('fanqie-board-close').addEventListener('click', window.closeFanqieBoard);

        var frame = document.getElementById('fanqie-board-frame');
        var veil = document.getElementById('fanqie-board-veil');
        var revealed = false;

        // 遮罩默认可见（display:flex），先挡住 iframe 绘制前的白屏。
        // 只有确认 iframe 里真的渲染出内容后才淡出，避免「load 了但仍是白板」。
        function frameHasContent() {
            try {
                var d = frame.contentDocument;
                if (!d || !d.body) return false;
                // 有可见文本或可见子元素即认为内容已就绪
                if ((d.body.innerText || '').replace(/\s+/g, '').length > 0) return true;
                return d.body.children.length > 0;
            } catch (e) {
                // 跨域等取不到 contentDocument 时，load 本身即视为就绪
                return true;
            }
        }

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

        function onFrameLoad() {
            // load 触发后再等内容真正出现；若尚未出现，短轮询等待，期间遮罩保持
            if (frameHasContent()) { reveal(); return; }
            var tries = 0;
            var timer = setInterval(function () {
                tries++;
                if (frameHasContent() || tries >= 20) { clearInterval(timer); reveal(); }
            }, 150);
        }

        frame.addEventListener('load', onFrameLoad);
        // 预热时若 iframe 早已加载完（缓存命中、load 不再触发），直接揭幕
        setTimeout(function () {
            if (frame.dataset.loaded !== '1' && frameHasContent()) reveal();
        }, 300);
        // 兜底：某些环境下 load 事件可能被 SW 接管后延迟，8 秒后强制揭开
        setTimeout(function () {
            if (frame.dataset.loaded !== '1') reveal();
        }, 8000);

        return overlay;
    }

    /* 后台预创建：页面空闲时就 iframe 预热，点开时内容已就绪、直接显示，
       消除「点开 -> 白屏/转圈 -> 内容」的多余加载等待。
       用 requestIdleCallback（无则 setTimeout）避免在首屏渲染期抢资源。 */
    function prewarm() {
        ensureOverlay();
    }
    if (document.readyState === 'complete') {
        setTimeout(prewarm, 600);
    } else {
        window.addEventListener('load', function () { setTimeout(prewarm, 600); });
    }

    window.openFanqieBoard = function () {
        var overlay = ensureOverlay();
        overlay.classList.add('show');
    };

    window.closeFanqieBoard = function () {
        var overlay = document.getElementById('fanqie-board-overlay');
        if (overlay) overlay.classList.remove('show');
    };
})();
