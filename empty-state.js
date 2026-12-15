/* ============================================================
 * empty-state.js —— 统一的「空列表」提示
 *
 * 背景：应用里有一批列表容器在无数据时是「一整片纯白」，最多只有一行
 *   灰色小字（甚至什么都没有）。在桌面端尤其明显：900px 宽的内容栏
 *   里只有一句话，看起来像页面没渲染完。
 *
 * 做法：给每个已知容器配一套「图标 + 标题 + 说明」，容器变空时自动插入
 *   一个 .es-empty 块；一旦有内容就自动移除。只增删这一个块，
 *   不改动任何既有节点（`#chat-list` 里那行 <p> 提示会被替换掉）。
 *
 * 兼容：不依赖任何框架；容器不存在时静默跳过；可随时删除本文件回滚。
 * ============================================================ */
(function () {
    'use strict';

    var ICON = {
        chat: '<path d="M20 11.5a7.5 7.5 0 0 1-10.9 6.7L4 19.5l1.4-4.6A7.5 7.5 0 1 1 20 11.5z"/>',
        photo: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M4.5 17l4.2-4.2 3.1 3.1 2.6-2.6L19.5 17"/>',
        mail: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3.6 7.2 12 12.8l8.4-5.6"/>',
        check: '<rect x="4" y="4.5" width="16" height="15" rx="3"/><path d="M8 12.2l2.6 2.6L16 9.4"/>',
        bag: '<path d="M5.5 8h13l1.2 11.2a1.5 1.5 0 0 1-1.5 1.6H5.8a1.5 1.5 0 0 1-1.5-1.6z"/><path d="M9 8V6.6a3 3 0 0 1 6 0V8"/>',
        cart: '<circle cx="9.5" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/><path d="M3.5 4.5h2.2l2.3 10.2h10l2-7.4H6.4"/>',
        user: '<circle cx="12" cy="8.4" r="3.6"/><path d="M4.8 19.5a7.4 7.4 0 0 1 14.4 0"/>',
        book: '<path d="M4.5 5.2A2.2 2.2 0 0 1 6.7 3h12.8v16.2H6.7a2.2 2.2 0 0 0-2.2 2.2z"/><path d="M4.5 5.2v16.2"/>',
        pin: '<path d="M12 21s6.2-5.6 6.2-10.2A6.2 6.2 0 0 0 5.8 10.8C5.8 15.4 12 21 12 21z"/><circle cx="12" cy="10.6" r="2.3"/>',
        star: '<path d="M12 3.8l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.6 9.9l5.8-.8z"/>',
        folder: '<path d="M3.5 7.5A2 2 0 0 1 5.5 5.5h3.6l2 2.4h7.4a2 2 0 0 1 2 2v7.6a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'
    };

    /* [容器选择器, 图标, 标题, 说明, 是否允许替换容器内唯一的一行 <p> 提示] */
    var MAP = [
        ['#chat-list', 'chat', '还没有聊天', '点右上角「+」新建对话，或从角色页发起聊天', true],
        ['#char-chat-list', 'chat', '还没有聊天', 'TA 的消息会出现在这里', true],
        ['#album-grid-page', 'photo', '还没有相册', '点右上角「+」创建第一个相册', true],
        ['#email-list', 'mail', '收件箱是空的', '收到的邮件会出现在这里', true],
        ['#todo-list-container', 'check', '今天还没有待办', '点右下角「+」添加一件要做的事', true],
        ['#character-grid', 'user', '还没有角色', '点右上角「+」创建第一个角色', true],
        ['#world-book-content-container', 'book', '世界书还是空的', '点右上角「+」添加第一条设定', true],
        ['#douban-posts-list', 'chat', '还没有帖子', '点右上角刷新，看看大家都在聊什么', true],
        ['#char-amap-list', 'pin', '还没有足迹', '去过的地方会记录在这里', true],
        ['#favorites-list', 'star', '还没有收藏', '在动态或聊天里长按内容即可收藏', true],
        ['#npc-list', 'user', '还没有 NPC', '在角色设定里添加 NPC 后会显示在这里', true],
        ['#memories-list', 'folder', '还没有回忆', '对话积累到一定程度会自动生成回忆', true],
        ['#cart-items-list', 'cart', '购物车还是空的', '回商城挑几件喜欢的吧', true],
        // v2.9.0：这三个页面原来无数据时是整片空白（连提示都没有），
        // 看起来像「页面没渲染出来」。补上统一的空态提示。
        ['#rules-content-container', 'star', '还没有渲染规则', '点右上角「+」新建一条渲染规则', true],
        ['#memory-list-container', 'folder', '还没有长期记忆', '多聊几轮，或点右上角「总结」生成记忆', true],
        ['#preset-content-container', 'folder', '还没有预设', '点右上角「+」新建第一个预设', true]
    ];

    function svg(name) {
        return '<svg class="es-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
            'stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            (ICON[name] || ICON.chat) + '</svg>';
    }

    function build(icon, title, hint) {
        var box = document.createElement('div');
        box.className = 'es-empty';
        box.setAttribute('aria-live', 'polite');
        box.innerHTML =
            '<span class="es-badge">' + svg(icon) + '</span>' +
            '<p class="es-title">' + title + '</p>' +
            (hint ? '<p class="es-hint">' + hint + '</p>' : '');
        return box;
    }

    /* 判断是不是脚本写的那行占位提示：
       特征是「裸标签 + 行内 style + 一段短文本」（可能夹 <br>），
       没有 class、没有图片/按钮。真实列表项都带 class 或头像，不会误判。 */
    function isPlaceholderNode(node) {
        if (!node) return false;
        if (node.className) return false;
        if (node.querySelector && node.querySelector('img,svg,canvas,button,input,iframe,video')) return false;
        var text = (node.textContent || '').replace(/\s+/g, ' ').trim();
        if (!text) return true;
        return text.length <= 60;
    }

    function meaningfulChildren(el, allowReplaceP) {
        var kids = Array.prototype.slice.call(el.children).filter(function (c) {
            return !c.classList.contains('es-empty');
        });
        if (allowReplaceP && kids.length === 1 && isPlaceholderNode(kids[0])) return [];
        return kids;
    }

    function syncOne(entry) {
        var el = document.querySelector(entry[0]);
        if (!el) return;
        var existing = el.querySelector(':scope > .es-empty');
        var kids = meaningfulChildren(el, entry[4]);

        if (kids.length) {
            if (existing) existing.parentNode.removeChild(existing);
            el.classList.remove('es-empty-host');
            return;
        }

        // 清掉那行旧提示，避免「旧提示 + 新空态」重复
        if (entry[4]) {
            kids = Array.prototype.slice.call(el.children).filter(function (c) {
                return !c.classList.contains('es-empty');
            });
            if (kids.length === 1 && isPlaceholderNode(kids[0])) {
                el.removeChild(kids[0]);
            }
        }

        if (!existing) {
            el.classList.add('es-empty-host');
            el.appendChild(build(entry[1], entry[2], entry[3]));
        }
    }

    var timer = 0;
    function sync() {
        timer = 0;
        for (var i = 0; i < MAP.length; i++) {
            try { syncOne(MAP[i]); } catch (e) { /* 单个容器异常不影响其它 */ }
        }
    }

    function schedule() {
        if (timer) return;
        timer = setTimeout(sync, 120);
    }

    function boot() {
        sync();
        // 列表由脚本动态渲染：观察 DOM，节流后重新判定
        if (window.MutationObserver) {
            var mo = new MutationObserver(schedule);
            mo.observe(document.body, { childList: true, subtree: true });
        }
        // 切页时也同步一次（脚本可能整块重绘）
        var raw = window.showScreen;
        if (typeof raw === 'function' && !raw.__esWrapped) {
            var wrapped = function () {
                var ret = raw.apply(this, arguments);
                schedule();
                return ret;
            };
            wrapped.__esWrapped = true;
            window.showScreen = wrapped;
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }

    window.syncEmptyStates = sync;
})();
