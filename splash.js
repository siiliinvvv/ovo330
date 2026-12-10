(function () {
    'use strict';

    // ovoii 开屏文案与状态提示（移植自 ovoii / js/00-core-state.js）
    var texts = ['在写 ovoii...', '把名字写好啦', '准备进入'];
    var textIndex = 0;
    var charIndex = 0;

    function typeText() {
        var typingElement = document.getElementById('typingText');
        if (textIndex < texts.length && typingElement) {
            if (charIndex < texts[textIndex].length) {
                typingElement.textContent += texts[textIndex].charAt(charIndex);
                charIndex++;
                setTimeout(typeText, 80);
            } else {
                setTimeout(function () {
                    if (typingElement) typingElement.textContent = '';
                    charIndex = 0;
                    textIndex++;
                    if (textIndex < texts.length) setTimeout(typeText, 200);
                }, 600);
            }
        }
    }

    var hints = ['一笔一画慢慢写', '歪歪扭扭也没关系', '写好啦，出发！'];
    var hintIndex = 0;

    function showHint() {
        var hintsContainer = document.getElementById('hints');
        if (hintIndex < hints.length && hintsContainer) {
            hintsContainer.innerHTML = '<div class="hint active">' + hints[hintIndex] + '</div>';
            hintIndex++;
            setTimeout(showHint, 1000);
        }
    }

    function finish() {
        var percentageElement = document.getElementById('percentage');
        var progressBar = document.getElementById('progressBar');
        var ecgDot = document.getElementById('ecgDot');
        if (percentageElement) percentageElement.textContent = '100%';
        if (progressBar) progressBar.style.clipPath = 'inset(0 0% 0 0)';
        if (ecgDot) ecgDot.style.left = '100%';
        if (typeof window.ovoiiDismissSplash === 'function') window.ovoiiDismissSplash();
    }

    document.addEventListener('DOMContentLoaded', function () {
        setTimeout(typeText, 0);
        setTimeout(showHint, 0);

        // 心电图进度动画（移植自 ovoii / js/03-transfer-simphone.js）
        var percentageElement = document.getElementById('percentage');
        var progressBar = document.getElementById('progressBar');
        var ecgDot = document.getElementById('ecgDot');
        var progress = 0;
        var animationDuration = 420;
        var startTime = null;

        function animate(currentTime) {
            if (!startTime) startTime = currentTime;
            var elapsedTime = currentTime - startTime;
            progress = Math.min(99, (elapsedTime / animationDuration) * 99);

            if (percentageElement) percentageElement.textContent = Math.round(progress) + '%';
            if (progressBar) progressBar.style.clipPath = 'inset(0 ' + (100 - progress) + '% 0 0)';
            if (ecgDot) ecgDot.style.left = progress + '%';

            if (elapsedTime < animationDuration) {
                requestAnimationFrame(animate);
            } else {
                finish();
            }
        }
        requestAnimationFrame(animate);
    });
})();
