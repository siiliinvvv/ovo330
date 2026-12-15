/* QQ频道内嵌入口：覆盖 QQ动态→社区 入口（现为频道），打开 QQ频道 App。 */
(function () {
    'use strict';
    function ensureOverlay() {
        var overlay = document.getElementById('qqchannel-board-overlay');
        if (overlay) return overlay;
        overlay = document.createElement('div');
        overlay.id = 'qqchannel-board-overlay';
        overlay.innerHTML =
            '<div class="qc-board-shell">' +
            '  <div class="qc-board-bar">' +
            '    <span class="qc-board-back" id="qqchannel-board-close" title="返回">‹ 返回</span>' +
            '    <span class="qc-board-title">QQ频道</span>' +
            '    <span class="qc-board-bar-end"></span>' +
            '  </div>' +
            '  <div class="qc-board-body">' +
            '    <iframe class="qc-board-frame" id="qqchannel-board-frame" src="qqchannel/index.html" title="QQ频道"></iframe>' +
            '    <div class="qc-board-veil" id="qqchannel-board-veil">' +
            '      <span class="qc-board-spinner"></span><span>正在打开QQ频道…</span>' +
            '    </div>' +
            '  </div>' +
            '</div>';
        var host = document.getElementById('phone-screen') || document.body;
        host.appendChild(overlay);
        document.getElementById('qqchannel-board-close').addEventListener('click', closeChannel);
        var frame = document.getElementById('qqchannel-board-frame'), veil = document.getElementById('qqchannel-board-veil'), revealed = false;
        function reveal() { if (revealed) return; revealed = true; frame.dataset.loaded = '1'; requestAnimationFrame(function () { requestAnimationFrame(function () { if (veil) veil.classList.add('is-hidden'); }); }); }
        frame.addEventListener('load', reveal);
        setTimeout(function () { if (frame.dataset.loaded !== '1') reveal(); }, 8000);
        return overlay;
    }
    function openChannel() { ensureOverlay().classList.add('show'); }
    function closeChannel() {
        var o = document.getElementById('qqchannel-board-overlay');
        if (o) o.classList.remove('show');
        if (typeof window.showScreen === 'function') window.showScreen('chat-list-screen');
        setTimeout(function () {
            var nav = document.querySelector('#chat-list-bottom-nav .nav-item[data-view="qzone-screen"]');
            if (nav && typeof nav.click === 'function') nav.click();
            else if (window.qqSocial && typeof window.qqSocial.setMode === 'function') window.qqSocial.setMode('hub');
        }, 40);
    }
    function prewarm() { ensureOverlay(); }
    if (document.readyState === 'complete') setTimeout(prewarm, 850);
    else window.addEventListener('load', function () { setTimeout(prewarm, 850); });

    window.openQQChannel = openChannel;
    window.closeQQChannel = closeChannel;

    // 拦截 QQ动态→频道 入口：qq-social.js 绑定了 click 调用 setMode('community')，
    // 这里在捕获阶段抢先处理，阻止其继续进入旧社区面板。
    function bindEntry() {
        var entry = document.getElementById('qq-social-to-community');
        if (!entry) return;
        entry.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            openChannel();
        }, true); // 捕获阶段，先于 qq-social.js 的冒泡监听
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindEntry);
    else bindEntry();
})();
