/* QQ邮箱内嵌入口：iframe 复用 + 加载遮罩。覆盖旧 openEmailApp / backFromEmail。 */
(function () {
    'use strict';
    function ensureOverlay() {
        var overlay = document.getElementById('qqmail-board-overlay');
        if (overlay) return overlay;
        overlay = document.createElement('div');
        overlay.id = 'qqmail-board-overlay';
        overlay.innerHTML =
            '<div class="qm-board-shell">' +
            '  <div class="qm-board-bar">' +
            '    <span class="qm-board-back" id="qqmail-board-close" title="返回动态">‹ 返回动态</span>' +
            '    <span class="qm-board-title">QQ邮箱</span>' +
            '    <span class="qm-board-exit" id="qqmail-board-exit" title="退出邮箱">✕ 退出</span>' +
            '  </div>' +
            '  <div class="qm-board-body">' +
            '    <iframe class="qm-board-frame" id="qqmail-board-frame" src="qqmail/index.html" title="QQ邮箱"></iframe>' +
            '    <div class="qm-board-veil" id="qqmail-board-veil">' +
            '      <span class="qm-board-spinner"></span><span>正在打开QQ邮箱…</span>' +
            '    </div>' +
            '  </div>' +
            '</div>';
        var host = document.getElementById('phone-screen') || document.body;
        host.appendChild(overlay);
        document.getElementById('qqmail-board-close').addEventListener('click', closeMail);
        document.getElementById('qqmail-board-exit').addEventListener('click', closeMail);
        var frame = document.getElementById('qqmail-board-frame'), veil = document.getElementById('qqmail-board-veil'), revealed = false;
        function reveal() { if (revealed) return; revealed = true; frame.dataset.loaded = '1'; requestAnimationFrame(function () { requestAnimationFrame(function () { if (veil) veil.classList.add('is-hidden'); }); }); }
        frame.addEventListener('load', reveal);
        setTimeout(function () { if (frame.dataset.loaded !== '1') reveal(); }, 8000);
        return overlay;
    }
    function openMail() { ensureOverlay().classList.add('show'); }
    function closeMail() {
        var o = document.getElementById('qqmail-board-overlay');
        if (o) o.classList.remove('show');
        // 返回动态门户
        if (typeof window.showScreen === 'function') window.showScreen('chat-list-screen');
        setTimeout(function () {
            var nav = document.querySelector('#chat-list-bottom-nav .nav-item[data-view="qzone-screen"]');
            if (nav && typeof nav.click === 'function') nav.click();
            else if (window.qqSocial && typeof window.qqSocial.setMode === 'function') window.qqSocial.setMode('hub');
        }, 40);
    }
    function prewarm() { ensureOverlay(); }
    if (document.readyState === 'complete') setTimeout(prewarm, 800);
    else window.addEventListener('load', function () { setTimeout(prewarm, 800); });

    // 覆盖混淆脚本中的旧邮箱函数：现在统一打开新 QQ邮箱 App。
    // script.js 随后会把 openEmailApp 重新指向空白的 email-screen，
    // 因此额外暴露专属入口 qqmailOpenPanel，并在 load 后再次抢占全局函数。
    window.qqmailOpenPanel = openMail;
    window.openEmailApp = openMail;
    window.backFromEmail = closeMail;
    window.openQQMail = openMail;
    window.closeQQMail = closeMail;
    function reclaim() {
        window.openEmailApp = openMail;
        window.backFromEmail = closeMail;
    }
    window.addEventListener('load', function () {
        setTimeout(reclaim, 0);
        setTimeout(reclaim, 800);
    });
    setTimeout(reclaim, 2200);
})();
