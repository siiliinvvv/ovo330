(function () {
    'use strict';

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
            '  <iframe class="fanqie-board-frame" id="fanqie-board-frame" src="fanqie/index.html" title="同人论坛"></iframe>' +
            '</div>';
        document.body.appendChild(overlay);

        overlay.addEventListener('click', function (event) {
            if (event.target === overlay) window.closeFanqieBoard();
        });
        document.getElementById('fanqie-board-close').addEventListener('click', window.closeFanqieBoard);
        return overlay;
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
