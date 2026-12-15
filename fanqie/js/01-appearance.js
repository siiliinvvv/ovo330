function getRandomColor() {
    const colors = ['#f56a00', '#7265e6', '#ffbf00', '#00a2ae', '#ff7a45', '#ff5722', '#1890ff'];
    return colors[Math.floor(Math.random() * colors.length)];
}

        



/**
 * [V10 - 带历史记录版] 打开心声面板
 */
function openHeartsVoiceModal() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;

    const modal = document.getElementById('heartsVoiceModal');
    const modalContent = modal.querySelector('.modal-content');

    modalContent.className = 'modal-content'; // 重置样式

    // 读取当前数据
    const heartsVoiceData = friend.heartsVoice || { 
        emoji: '( ´• ω •` )', 
        favorability: '...',
        dressing: '...', 
        action: '...', 
        thought: '...' 
    };
    
    modalContent.innerHTML = `
        <div id="heartsVoiceHeader" style="display: flex; align-items: center; justify-content: center; gap: 5px; margin-bottom: 10px; padding-top: 5px;">
            <div id="heartsVoiceAvatar" class="friend-avatar" style="width: 40px; height: 40px; border-radius: 6px; background-image: url(${friend.avatarImage || ''});">${friend.avatarImage ? '' : (friend.avatar || friend.name[0])}</div>
            <div id="heartsVoiceName" style="font-size: 16px; font-weight: bold;">${friend.name}</div>
        </div>
        <div id="heartsVoiceEmoji" style="font-size: 48px; margin: 10px 0; line-height: 1.2;">${heartsVoiceData.emoji}</div>
        <div id="heartsVoiceThought" style="min-height: 140px; text-align: left; margin-top: 15px;">
            <div><strong>好感度：</strong><span>${heartsVoiceData.favorability}</span></div>
            <div><strong>着装：</strong><span>${heartsVoiceData.dressing}</span></div>
            <div><strong>动作：</strong><span>${heartsVoiceData.action}</span></div>
            <div><strong>心声：</strong><span>${heartsVoiceData.thought}</span></div>
        </div>
        
        <!-- 【新增】查看历史记录按钮 -->
        <button class="view-history-btn" onclick="openHeartsVoiceHistory()">
            <i class="ri-history-line"></i> 查看心声记录
        </button>
    `;

    modal.classList.add('show');
    // 绑定点击外部关闭
    modal.onclick = (e) => {
        if (e.target === modal) closeHeartsVoiceModal();
    };
}

function closeHeartsVoiceModal() {
    const modal = document.getElementById('heartsVoiceModal');
    modal.classList.remove('show');
    // 核心修复：确保在关闭时，能正确地移除事件监听器
    modal.removeEventListener('click', closeHeartsVoiceModalOnClickOutside);
}

/**
 * [V2 - 修复版] 当点击心声面板外部时，关闭面板
 */
function closeHeartsVoiceModalOnClickOutside(event) {
    // 核心修复：
    // 我们将原来的 event.target.id === 'heartsVoiceModal' 判断，
    // 更换为更可靠的 event.target === event.currentTarget 判断。
    // 这能确保只有当用户确实点击在半透明的背景上，而不是内容卡片上时，才会关闭弹窗。
    if (event.target === event.currentTarget) {
        closeHeartsVoiceModal();
    }
}

        function showToast(message, duration = 3000) {
            let toast = document.getElementById('toast-notification');
            if (!toast) {
                toast = document.createElement('div');
                toast.id = 'toast-notification';
                toast.style.cssText = 'position:fixed; bottom:80px; left:50%; transform:translateX(-50%); background:rgba(0,0,0,0.7); color:white; padding:10px 20px; border-radius:8px; z-index:10000; transition: opacity 0.5s, bottom 0.5s; opacity: 0;';
                document.body.appendChild(toast);
            }
            toast.textContent = message;
            setTimeout(() => {
                toast.style.opacity = '1';
                toast.style.bottom = '90px';
            }, 10);
            setTimeout(() => {
                toast.style.opacity = '0';
                toast.style.bottom = '80px';
            }, duration);
        }

        function showAlert(message) {
            document.getElementById('alertMessage').innerHTML = message.replace(/\n/g, '<br>');
            document.getElementById('alertModal').classList.add('show');
        }

        function closeAlertModal() {
            document.getElementById('alertModal').classList.remove('show');
        }
        
        // NEW: Image Description Modal Functions
        function showImageDescription(description ) {
            document.getElementById('imageDescriptionContent').textContent = description;
            document.getElementById('imageDescriptionModal').classList.add('show');
        }

        function closeImageDescriptionModal() {
            document.getElementById('imageDescriptionModal').classList.remove('show');
        }

        function showConfirm(message, onConfirm) {
            confirmCallback = onConfirm;
            document.getElementById('confirmMessage').textContent = message;
            document.getElementById('confirmModal').classList.add('show');
        }

        function closeConfirmModal() {
            document.getElementById('confirmModal').classList.remove('show');
            confirmCallback = null;
        }

        function generateUniqueId() {
            return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
        }

        document.addEventListener('touchstart', (event) => (event.touches.length > 1) && event.preventDefault(), { passive: false});
        
        // ↓↓↓ 请用这个【最终修复版】，完整替换旧的 updateBubblePreview 函数 ↓↓↓

/**
 * 【修改后】更新气泡预览区域 (V3 - 实时读取滑块)
 */
function updateBubblePreview() {
    const previewStyleTag = document.getElementById('customBubblePreviewStyle');
    if (!previewStyleTag) return;

    const selectedId = document.getElementById('characterAppearanceSelect').value;
    const settings = getAppearanceSettingsForCharacter(selectedId);
    
    // --- 【【【核心修改 1：从滑块实时读取数值】】】 ---
    const frameSize = document.getElementById('avatarFrameSizeSlider').value;
    const frameOffsetX = document.getElementById('avatarFrameOffsetXSlider').value;
    const frameOffsetY = document.getElementById('avatarFrameOffsetYSlider').value;
    const target = document.getElementById('avatarFrameTargetSelect').value;
    // --- 【【【修改结束】】】 ---
    
    // 读取其他UI控件的值 (这部分不变)
    const tempSentColor = document.getElementById('sentBubbleColorInput').value;
    const tempReceivedColor = document.getElementById('receivedBubbleColorInput').value;
    const tempBubbleCSS = document.getElementById('bubbleCustomCSS').value;
    const tempInterfaceCSS = document.getElementById('chatInterfaceCSSInput').value;
    
    let finalPreviewCss = '';
    try {
        const fullCssText = tempBubbleCSS + "\n" + tempInterfaceCSS;
        finalPreviewCss = fullCssText.replace(/([^{}]+)({)/g, (match, selector, brace) => {
            const trimmedSelector = selector.trim();
            if (trimmedSelector.startsWith('@')) return match;
            const prefixedSelectors = trimmedSelector.split(',').map(s => `.bubble-preview-area ${s.trim()}`).join(', ');
            return `${prefixedSelectors} ${brace}`;
        });
    } catch (e) { console.error("预览CSS时出错:", e); }

    // --- 【【【核心修改 2：构建用于预览的实时设置】】】 ---
    // 先准备好双方已保存的设置
    let sentSettingsForPreview = {
        size: settings.sentAvatarFrameSize,
        offsetX: settings.sentAvatarFrameOffsetX,
        offsetY: settings.sentAvatarFrameOffsetY,
        url: settings.sentAvatarFrameUrl
    };
    let receivedSettingsForPreview = {
        size: settings.receivedAvatarFrameSize,
        offsetX: settings.receivedAvatarFrameOffsetX,
        offsetY: settings.receivedAvatarFrameOffsetY,
        url: settings.receivedAvatarFrameUrl
    };

    // 根据当前操作目标，用滑块的实时值覆盖对应的设置
    if (target === 'sent' || target === 'both') {
        sentSettingsForPreview.size = frameSize;
        sentSettingsForPreview.offsetX = frameOffsetX;
        sentSettingsForPreview.offsetY = frameOffsetY;
    }
    if (target === 'received' || target === 'both') {
        receivedSettingsForPreview.size = frameSize;
        receivedSettingsForPreview.offsetX = frameOffsetX;
        receivedSettingsForPreview.offsetY = frameOffsetY;
    }
    // --- 【【【修改结束】】】 ---

    // 使用我们刚刚准备好的实时预览设置来生成CSS
    finalPreviewCss += `
        .bubble-preview-area .message .chat-avatar {
            --chat-avatar-size: ${document.getElementById('avatarSizeSlider').value}px;
            --chat-avatar-radius: ${document.getElementById('avatarRadiusSlider').value}px;
        }
        
        .bubble-preview-area .message.sent .chat-avatar::after {
            --sent-chat-avatar-frame-offset: ${-parseInt(sentSettingsForPreview.size)}px;
            --sent-chat-avatar-frame-url: ${sentSettingsForPreview.url ? `url(${sentSettingsForPreview.url})` : 'none'};
            --sent-chat-avatar-frame-offset-x: ${sentSettingsForPreview.offsetX}px;
            --sent-chat-avatar-frame-offset-y: ${sentSettingsForPreview.offsetY}px;
        }
        .bubble-preview-area .message.received .chat-avatar::after {
             --received-chat-avatar-frame-offset: ${-parseInt(receivedSettingsForPreview.size)}px;
            --received-chat-avatar-frame-url: ${receivedSettingsForPreview.url ? `url(${receivedSettingsForPreview.url})` : 'none'};
            --received-chat-avatar-frame-offset-x: ${receivedSettingsForPreview.offsetX}px;
            --received-chat-avatar-frame-offset-y: ${receivedSettingsForPreview.offsetY}px;
        }
    `;
    
    previewStyleTag.textContent = `
        .bubble-preview-area .message.sent .message-content { background-color: ${tempSentColor}; }
        .bubble-preview-area .message.received .message-content { background-color: ${tempReceivedColor}; }
        ${finalPreviewCss}
    `;
}

// ↑↑↑ 请在这里结束替换 ↑↑↑


                // 【【【修改后】】】
function openBubbleSettings() {
    setActivePage('bubbleSettingsScreen');

    // 1. 填充角色选择下拉框
    const select = document.getElementById('characterAppearanceSelect');
    select.innerHTML = '<option value="global">全局设置</option>'; // 添加全局选项
    friends.forEach(friend => {
        const option = document.createElement('option');
        option.value = friend.id;
        option.textContent = friend.remark || friend.name;
        select.appendChild(option);
    });
    
    // 2. 加载当前选定角色的设置到UI上
    loadAppearanceSettingsForSelectedCharacter();
    
    // 3. 更新预览区域 (这部分逻辑不变)
    updateBubblePreview();
}

/**
 * 【修改后】根据下拉框的选择，加载对应的设置到UI控件中 (V2)
 */
function loadAppearanceSettingsForSelectedCharacter() {
    const selectedId = document.getElementById('characterAppearanceSelect').value;
    const settings = getAppearanceSettingsForCharacter(selectedId);
    
    // 【新增】获取当前操作的目标是 "both", "sent", 还是 "received"
    const target = document.getElementById('avatarFrameTargetSelect').value;
    
    // 【新增】根据目标，决定从哪一套设置中读取数据来填充UI
    const sourceSettings = (target === 'received') ? {
        frameUrl: settings.receivedAvatarFrameUrl,
        frameSize: settings.receivedAvatarFrameSize,
        frameOffsetX: settings.receivedAvatarFrameOffsetX,
        frameOffsetY: settings.receivedAvatarFrameOffsetY,
    } : { // 默认和 "sent" 都读取 sent 的设置
        frameUrl: settings.sentAvatarFrameUrl,
        frameSize: settings.sentAvatarFrameSize,
        frameOffsetX: settings.sentAvatarFrameOffsetX,
        frameOffsetY: settings.sentAvatarFrameOffsetY,
    };

    // 将获取到的设置填充到页面的各个输入框和滑块中 (这部分逻辑不变)
    document.getElementById('sentBubbleColorPicker').value = settings.sentBubbleColor;
    document.getElementById('sentBubbleColorInput').value = settings.sentBubbleColor;
    document.getElementById('receivedBubbleColorPicker').value = settings.receivedBubbleColor;
    document.getElementById('receivedBubbleColorInput').value = settings.receivedBubbleColor;
    document.getElementById('bubbleCustomCSS').value = settings.customBubbleCSS;
    document.getElementById('chatInterfaceCSSInput').value = settings.chatInterfaceCSS;
    
    document.getElementById('avatarSizeSlider').value = settings.avatarSize;
    document.getElementById('avatarSizeValue').textContent = `${settings.avatarSize}px`;
    document.getElementById('avatarRadiusSlider').value = settings.avatarRadius;
    document.getElementById('avatarRadiusValue').textContent = `${settings.avatarRadius}px`;

    // 【修改】使用从 sourceSettings 中读取的数据来填充头像框相关UI
    document.getElementById('avatarFrameSizeSlider').value = sourceSettings.frameSize;
    document.getElementById('avatarFrameSizeValue').textContent = `${sourceSettings.frameSize}px`;
    document.getElementById('avatarFrameOffsetXSlider').value = sourceSettings.frameOffsetX;
    document.getElementById('avatarFrameOffsetXValue').textContent = `${sourceSettings.frameOffsetX}px`;
    document.getElementById('avatarFrameOffsetYSlider').value = sourceSettings.frameOffsetY;
    document.getElementById('avatarFrameOffsetYValue').textContent = `${sourceSettings.frameOffsetY}px`;
    
    // 【新增】更新下拉框的选中状态
    document.getElementById('avatarFrameTargetSelect').value = settings.avatarFrameMode;

switchAvatarFrameTarget();

    // 实时更新预览
    updateBubblePreview();
}

        function updateSentBubbleColor(color) {
            document.getElementById('sentBubbleColorInput').value = color;
            updateBubblePreview();
        }

        function updateSentBubbleColorFromInput(color) {
            if (/^#[0-9A-F]{6}$/i.test(color )) document.getElementById('sentBubbleColorPicker').value = color;
            updateBubblePreview();
        }

        function updateReceivedBubbleColor(color) {
            document.getElementById('receivedBubbleColorInput').value = color;
            updateBubblePreview();
        }

        function updateReceivedBubbleColorFromInput(color) {
            if (/^#[0-9A-F]{6}$/i.test(color)) document.getElementById('receivedBubbleColorPicker').value = color;
            updateBubblePreview();
        }

        function applyBubbleColors(settings) {
    document.documentElement.style.setProperty('--message-sent-bg', settings.sentBubbleColor);
    document.documentElement.style.setProperty('--message-received-bg', settings.receivedBubbleColor);
}

        function calculateBorderColor(hex, isDark) {
            // Simple darken/lighten function for the border
            let color = hex.startsWith('#') ? hex.slice(1) : hex;
            let r = parseInt(color.substring(0, 2), 16);
            let g = parseInt(color.substring(2, 4), 16);
            let b = parseInt(color.substring(4, 6), 16);
            
            // If dark mode is on for the user bubble, we need to lighten it
            // Otherwise, we darken
            const amount = isDark ? 40 : -40;

            r = Math.max(0, Math.min(255, r + amount));
            g = Math.max(0, Math.min(255, g + amount));
            b = Math.max(0, Math.min(255, b + amount));
            
            return `#${(r).toString(16).padStart(2, '0')}${(g).toString(16).padStart(2, '0')}${(b).toString(16).padStart(2, '0')}`;
        }


                        /**
 * [V4 最终完美版] 应用自定义气泡CSS (提升优先级版)
 * 这是最稳定、最推荐的解决方案。它不再使用 !important，
 * 而是通过为用户的每个CSS选择器添加 .phone 前缀来提高其优先级。
 * 这种方法对 @keyframes 等 @-rules 完全免疫，能确保所有类型的CSS都能正确应用。
 */
function applyCustomBubbleCSS(css) {
    let styleTag = document.getElementById('customBubbleStyle');
    if (!styleTag) return;

    // 1. 创建一个新变量来存放我们处理后的CSS
    let prefixedCss = '';

    try {
        // 2. 使用正则表达式来安全地为每个选择器添加前缀
        // 这个正则表达式会找到所有不在 @keyframes 或其他 @-rule 内部的选择器
        prefixedCss = css.replace(/([^{}]+)({)/g, (match, selector, brace) => {
            const trimmedSelector = selector.trim();
            
            // 3. 如果是 @-rule (如 @keyframes, @media), 则保持原样，不做任何修改
            if (trimmedSelector.startsWith('@')) {
                return match;
            }

            // 4. 如果是普通的选择器，就给它加上 .phone 前缀来提升优先级
            const prefixedSelectors = trimmedSelector
                .split(',') // 处理像 h1, h2 这样的多重选择器
                .map(s => `.phone ${s.trim()}`) // 为每一部分添加前缀
                .join(', '); // 再用逗号把它们连接起来

            return `${prefixedSelectors} ${brace}`;
        });

    } catch (e) {
        console.error("处理自定义CSS时发生错误:", e);
        // 如果处理失败，就使用原始CSS作为备用，避免页面崩溃
        prefixedCss = css; 
    }
    
    // 5. 将这段处理好的、高优先级的CSS应用到页面上
    styleTag.textContent = prefixedCss;
    
    // 6. 更新预览区域
    updateBubblePreview();
}

        /**
 * 【修改后】保存气泡和头像框设置 (V3 - 支持双方独立)
 */
async function saveBubbleSettings() {
    const selectedId = document.getElementById('characterAppearanceSelect').value;

    if (!characterAppearanceSettings[selectedId]) {
        characterAppearanceSettings[selectedId] = {};
    }

    // 从UI读取通用设置
    const currentSettings = {
        sentBubbleColor: document.getElementById('sentBubbleColorInput').value,
        receivedBubbleColor: document.getElementById('receivedBubbleColorInput').value,
        customBubbleCSS: document.getElementById('bubbleCustomCSS').value,
        chatInterfaceCSS: document.getElementById('chatInterfaceCSSInput').value,
        avatarSize: document.getElementById('avatarSizeSlider').value,
        avatarRadius: document.getElementById('avatarRadiusSlider').value,
        avatarFrameMode: document.getElementById('avatarFrameTargetSelect').value, // 保存当前模式
    };
    
    // 【核心修改】根据当前模式，决定将头像框设置保存到哪里
    const target = currentSettings.avatarFrameMode;
    const frameSettings = {
        Size: document.getElementById('avatarFrameSizeSlider').value,
        OffsetX: document.getElementById('avatarFrameOffsetXSlider').value,
        OffsetY: document.getElementById('avatarFrameOffsetYSlider').value,
    };
    
    if (target === 'sent') {
        currentSettings.sentAvatarFrameSize = frameSettings.Size;
        currentSettings.sentAvatarFrameOffsetX = frameSettings.OffsetX;
        currentSettings.sentAvatarFrameOffsetY = frameSettings.OffsetY;
    } else if (target === 'received') {
        currentSettings.receivedAvatarFrameSize = frameSettings.Size;
        currentSettings.receivedAvatarFrameOffsetX = frameSettings.OffsetX;
        currentSettings.receivedAvatarFrameOffsetY = frameSettings.OffsetY;
    } else { // 'both'
        currentSettings.sentAvatarFrameSize = frameSettings.Size;
        currentSettings.sentAvatarFrameOffsetX = frameSettings.OffsetX;
        currentSettings.sentAvatarFrameOffsetY = frameSettings.OffsetY;
        currentSettings.receivedAvatarFrameSize = frameSettings.Size;
        currentSettings.receivedAvatarFrameOffsetX = frameSettings.OffsetX;
        currentSettings.receivedAvatarFrameOffsetY = frameSettings.OffsetY;
    }

    // 将所有设置合并到总设置对象中
    Object.assign(characterAppearanceSettings[selectedId], currentSettings);
    
    await saveData();
    showAlert('外观设置已保存！');

    if (currentChatFriendId) {
        applyAppearanceForChat(currentChatFriendId);
    }
    backToTheme();
}

        function getFontFormatFromUrl(url) {
            if (!url) return null;
            const extension = url.split('.').pop().toLowerCase().split('?')[0];
            return { 'ttf': 'truetype', 'otf': 'opentype', 'woff': 'woff', 'woff2': 'woff2' }[extension] || null;
        }

        function applyCustomFont(url) {
            customFontUrl = url;
            let existingLink = document.getElementById('customFontLink');
            if (existingLink) existingLink.remove();
            let existingStyle = document.getElementById('customFontStyle');
            if (existingStyle) existingStyle.remove();
            if (url.trim()) {
                const fontFormat = getFontFormatFromUrl(url);
                if (fontFormat) {
                    const style = document.createElement('style');
                    style.id = 'customFontStyle';
                    const fontName = 'UserCustomFont';
                    style.textContent = `@font-face { font-family: '${fontName}'; src: url('${url}') format('${fontFormat}'); }`;
                    document.head.appendChild(style);
                    if (selectedFont === 'custom') document.documentElement.style.setProperty('--custom-font-family', `'${fontName}'`);
                } else if (url.includes('googleapis.com/css')) {
                    const link = document.createElement('link');
                    link.id = 'customFontLink';
                    link.rel = 'stylesheet';
                    link.href = url;
                    document.head.appendChild(link);
                    try {
                        const family = new URL(url).searchParams.get('family');
                        if (family) {
                            const fontFamily = family.split(':')[0].replace(/\+/g, ' ');
                            if (selectedFont === 'custom') document.documentElement.style.setProperty('--custom-font-family', `'${fontFamily}'`);
                        }
                    } catch (e) { console.error("Could not parse Google Font URL", e); }
                }
            }
            applyFont();
        }
        
        function updateFontColor(color) {
            selectedFontColor = color;
            document.getElementById('fontColorInput').value = color;
            applyFont();
        }

        function updateFontColorFromInput(color) {
            if (/^#[0-9A-F]{6}$/i.test(color)) {
                selectedFontColor = color;
                document.getElementById('fontColorPicker').value = color;
                applyFont();
            }
        }

function updateAppLabelColor(color) {
    selectedAppLabelColor = color;
    document.getElementById('appLabelColorInput').value = color;
    applyAppLabelColor();
}

function updateAppLabelColorFromInput(color) {
    if (/^#[0-9A-F]{6}$/i.test(color)) {
        selectedAppLabelColor = color;
        document.getElementById('appLabelColorPicker').value = color;
        applyAppLabelColor();
    }
}

        async function toggleDarkMode() {
            darkModeEnabled = document.getElementById('darkModeToggle').checked;
            applyDarkMode();
            await saveData();
        }

        function applyDarkMode() {
            const toggle = document.getElementById('darkModeToggle');
            if (toggle) toggle.checked = darkModeEnabled;
            document.body.classList.toggle('qq-dark-mode', darkModeEnabled);
            document.querySelector('.phone').classList.toggle('qq-dark-mode', darkModeEnabled);
        }

        async function toggleRoundedCorners() {
            roundedCornersEnabled = document.getElementById('roundedToggle').checked;
            applyRoundedCorners();
            await saveData();
        }

        function applyRoundedCorners() {
            const toggle = document.getElementById('roundedToggle');
            if (toggle) toggle.checked = roundedCornersEnabled;
            document.querySelector('.phone').classList.toggle('qq-rounded', roundedCornersEnabled);
        }

        function startMultiSelect() {
            multiSelectMode = true;
            selectedMessages.clear();
            const chatMessages = document.getElementById('chatMessages');
            const toolbar = document.getElementById('multiSelectToolbar');
            chatMessages.classList.add('multi-select-mode');
            toolbar.classList.add('show');
            chatMessages.querySelectorAll('.message:not(.recall-message)').forEach(msg => {
                if (!msg.querySelector('.message-checkbox')) {
                    const checkbox = document.createElement('div');
                    checkbox.className = 'message-checkbox';
                    checkbox.onclick = (e) => { e.stopPropagation(); toggleMessageSelection(msg); };
                    msg.prepend(checkbox);
                }
            });
            updateMultiSelectCount();
            hideMessageMenu();
        }

        function toggleMessageSelection(messageElement) {
            const messageId = messageElement.getAttribute('data-message-id');
            if (selectedMessages.has(messageId)) {
                selectedMessages.delete(messageId); 
                messageElement.classList.remove('selected');
            } else {
                selectedMessages.add(messageId);
                messageElement.classList.add('selected');
            }
            updateMultiSelectCount();
        }

        function updateMultiSelectCount() {
            document.getElementById('multiSelectCount').textContent = `已选择 ${selectedMessages.size} 条消息`;
        }

        function deleteSelectedMessages() {
            if (selectedMessages.size === 0) return showAlert('请先选择要删除的消息');
            showConfirm(`确定要删除 ${selectedMessages.size} 条消息吗？`, async (confirmed) => {
                if (!confirmed) return;
                const history = chatHistories[currentChatFriendId] || [];
                chatHistories[currentChatFriendId] = history.filter(msg => !selectedMessages.has(String(msg.id)));
                selectedMessages.forEach(id => document.querySelector(`[data-message-id="${id}"]`)?.remove());
                await saveData();
                exitMultiSelectMode();
            });
        }

        function exitMultiSelectMode() {
            multiSelectMode = false;
            selectedMessages.clear();
            const chatMessages = document.getElementById('chatMessages');
            chatMessages.classList.remove('multi-select-mode');
            document.getElementById('multiSelectToolbar').classList.remove('show');
            chatMessages.querySelectorAll('.message-checkbox').forEach(cb => cb.remove());
            chatMessages.querySelectorAll('.message.selected').forEach(msg => msg.classList.remove('selected'));
        }
        
        function showRecalledMessage(messageId) {
            const msg = (chatHistories[currentChatFriendId] || []).find(m => String(m.id) === messageId);
            if (msg && msg.recalledContent) {
                document.getElementById('recalledMessageContent').textContent = msg.recalledContent;
                document.getElementById('recalledMessagePopup').classList.add('show');
            }
        }

        function closeRecalledMessagePopup() {
            document.getElementById('recalledMessagePopup').classList.remove('show');
        }

        // --- 【这是修正后的代码，请用它完整替换旧函数】 ---
async function saveProfileData() {
    try {
        // 1. 获取数据库中已有的设置，这就像拿到一个旧的档案袋
        const settings = await dbManager.get('appSettings', 'settings') || {};
        settings.id = 'settings';

        // 2. 将内存中最新的数据（包括你刚换的头像）放进档案袋
        settings.userProfile = userProfile;
        settings.homeWidgetData = homeWidgetData;
        
        // 3. 【【【核心修复！！！】】】
        //    把内存中最新的 userPersonas 数组也放进档案袋。这是之前遗漏的关键一步！
        settings.userPersonas = userPersonas; 
        
        // 4. 将装有全部最新数据的档案袋存回数据库
        await dbManager.set('appSettings', settings);
        console.log("Profile data saved successfully.");
    } catch (e) {
        console.error("保存个人信息时出错:", e);
        showAlert(`保存个人信息失败: ${e.message}`);
    }
}
        // --- [REFACTORED] Data Saving Logic ---
        async function saveData() {
            try {
                // 并行保存所有数据到各自的表中
                const savePromises = [];

                // 1. 保存所有好友信息
                friends.forEach(friend => {
                    savePromises.push(dbManager.set('friends', friend));
                });

                // 2. 保存所有聊天记录
                Object.keys(chatHistories).forEach(friendId => {
                    savePromises.push(dbManager.set('chatHistories', { friendId, messages: chatHistories[friendId] }));
                });

                // 3. 保存其他列表数据
                diaries.forEach(d => savePromises.push(dbManager.set('diaries', d)));
                worldBooks.forEach(wb => savePromises.push(dbManager.set('worldBooks', wb)));
                worldBookFolders.forEach(f => savePromises.push(dbManager.set('worldBookFolders', f)));
                favorites.forEach(f => savePromises.push(dbManager.set('favorites', f)));
                moments.forEach(m => savePromises.push(dbManager.set('moments', m)));
                customEmojis.forEach(e => savePromises.push(dbManager.set('customEmojis', e))); // 假设 customEmojis 有 id
                
                (xhsPosts || []).forEach(post => savePromises.push(dbManager.set('xhsPosts', post))); // <<<<<<< 新增这一行
// ...

(xhsRules || []).forEach(rule => savePromises.push(dbManager.set('xhsRules', rule)));

(fontPresets || []).forEach(preset => savePromises.push(dbManager.set('fontPresets', preset)));

                // 4. 处理播放列表（隔离 File 对象）
                const serializablePlaylist = await Promise.all(playlist.map(async (song) => {
                    if (song.file instanceof File) {
                        return { ...song, file: await fileToSerializable(song.file) };
                    }
                    return song;
                }));
                // 清空旧表，然后写入新数据
                await dbManager.clear('playlist');
                serializablePlaylist.forEach(song => savePromises.push(dbManager.set('playlist', song)));

                // 这是修正后的代码
const appSettings = {
    id: 'settings',
    autoSummaryEnabled: autoSummaryEnabled,
    beautificationSettings: beautificationSettings,
    userPersonas: userPersonas,
    userProfile,
    homeWidgetData,
    isStatusBarVisible: isStatusBarVisible,
    selectedGlobalChatBg, customGlobalChatBgImage, selectedFont, selectedFontSize,
    selectedFontColor, customFontUrl, selectedWallpaper, customWallpaperImage,
    customWidgetBackgroundImage, roundedCornersEnabled, darkModeEnabled,
    // 【核心修改】下面这一行已经被删除
    // sentBubbleColor, selectedAppLabelColor, receivedBubbleColor, customBubbleCSS, chatInterfaceCSS: chatInterfaceCSS,
    selectedAppLabelColor, // 保留这个，因为它不属于气泡设置
    customIcons, recalledMessages: Array.from(recalledMessages.entries()),
    customListenBg, persistentVinylCover, profileWidgetTransparent,
    smallWidgetTransparent, simPhoneContentCache,
    memoryGenerationTurns: memoryGenerationTurns,
    characterAppearanceSettings: characterAppearanceSettings, // 新的、正确的设置对象
    qqAppGlobalBgImage,
    // 【核心修改】下面这些行也全部被删除
    // chatAvatarSize, chatAvatarRadius, chatAvatarFrameUrl, chatAvatarFrameSize,
    // chatAvatarFrameOffsetX, chatAvatarFrameOffsetY,
    offlineModeSettings,
    proactiveMessagingSettings: proactiveMessagingSettings,
    xhsProfileData: xhsProfileData,
    isXhsAnonymous: isXhsAnonymous,
    worldviews: worldviews,
    xhsRules: xhsRules,
    xhsSettings: xhsSettings,
    currentXhsPosts: currentXhsPosts,
    currentGossipPosts: currentGossipPosts, 
    currentFollowingPosts: currentFollowingPosts,
    currentXhsTrends: currentXhsTrends,
    shoppingProducts: productsData,
    pendingItems: pendingItems,
    collectedItems: collectedItems,
    currentOfflineMode: currentOfflineMode, 
    globalStickerGroupIds: globalStickerGroupIds, 
    desktopPage2Data: desktopPage2Data,
    fanqie_selectedChars: fanqie_selectedChars,
    fanqie_ficCount: fanqie_ficCount,
    fanqie_selectedTropeId: fanqie_selectedTropeId,
    fanqie_createMode: fanqie_createMode,
    fanqie_postsByGenre: fanqie_postsByGenre,
    fanqie_customTags: fanqie_customTags,
    fanqie_userProfile: fanqie_userProfile,
    fanqie_tropes: fanqie_tropes,
    fanqie_bookshelf: fanqie_bookshelf,
    fanqie_rankingData: fanqie_rankingData,
   stickerLibraryBindings: stickerLibraryBindings,
sharedBooks: sharedBooks,      
readerSettings: readerSettings,

tdCustomPrompt: tdCustomPrompt,

momentGroups: momentGroups, 

currentMomentGroupId: currentMomentGroupId,

momentsSettings: momentsSettings,

soundSettings: soundSettings, 

fanqie_MOCK_CPS: fanqie_MOCK_CPS,
    fanqie_cpRunConfig: fanqie_cpRunConfig, 
    simPhoneGlobalWallpaper: simPhoneGlobalWallpaper, 

storeCartItems: storeCartItems,

xhsDMs: currentXhsDMs,

globalQQProfileBg: globalQQProfileBg,

loversTransactions: loversTransactions, // 保存情侣账本数据

storePendingShipmentItems: storePendingShipmentItems,

isBackgroundKeepAliveEnabled: isBackgroundKeepAliveEnabled,

currentLiveRecommendations: currentLiveRecommendations, // <--- 添加这一行

currentLiveFollowingList: currentLiveFollowingList, 

liveWorldviews: liveWorldviews, // 新增
    livePrompts: livePrompts,       // 新增
    liveSettings: liveSettings,     // 新增

liveUserProfile: liveUserProfile, 

diaryGlobalSettings: diaryGlobalSettings, // <--- 新增这一行
    diaryStylesLibrary: diaryStylesLibrary,  

summaryGlobalSettings: summaryGlobalSettings,

globalLoversBackground, 

};
                savePromises.push(dbManager.set('appSettings', appSettings));
                
      
(summaryPrompts || []).forEach(item => savePromises.push(dbManager.set('summaryPrompts', item)));       
                
                (openingStatements || []).forEach(item => savePromises.push(dbManager.set('openingStatements', item)));
                
                (writingStyles || []).forEach(item => savePromises.push(dbManager.set('writingStyles', item)));
                (skits || []).forEach(item => savePromises.push(dbManager.set('skits', item))); // <--- 新增这一行

(apiPresets || []).forEach(preset => savePromises.push(dbManager.set('apiPresets', preset)));

(stickerGroups || []).forEach(g => savePromises.push(dbManager.set('stickerGroups', g)));

                await Promise.all(savePromises);

            } catch (e) {
                console.error("保存数据时出错:", e);
                if (e.name === 'QuotaExceededError') {
                    showAlert("保存数据失败：存储空间已满！\n\n请尝试导出并清理数据。");
                } else {
                    showAlert(`保存数据失败: ${e.message}`);
                }
            }
        }

        // Helper functions for file serialization
        function fileToSerializable(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => {
                    resolve({
                        name: file.name,
                        type: file.type,
                        size: file.size,
                        lastModified: file.lastModified,
                        data: reader.result // This will be a Base64 string
                    });
                };
                reader.onerror = error => reject(error);
                reader.readAsDataURL(file);
            });
        }

        function serializableToFile(serializable) {
            const byteString = atob(serializable.data.split(',')[1]);
            const mimeString = serializable.data.split(',')[0].split(':')[1].split(';')[0];
            const ab = new ArrayBuffer(byteString.length);
            const ia = new Uint8Array(ab);
            for (let i = 0; i < byteString.length; i++) {
                ia[i] = byteString.charCodeAt(i);
            }
            return new File([ab], serializable.name, { type: mimeString, lastModified: serializable.lastModified });
        }


        // --- [REFACTORED] Data Loading Logic ---
        async function loadData() {
            try {
                // 并行加载所有数据
                const [
                    loadedFriends, loadedChatHistories, loadedDiaries, loadedWorldBooks, 
                    loadedWorldBookFolders, loadedFavorites, loadedMoments, loadedPlaylist, 
                    loadedAppSettings, loadedApiSettings, loadedCustomEmojis, loadedMemories, loadedOpeningStatements, loadedWritingStyles, loadedSkits, loadedXhsPosts, loadedXhsRules, loadedXhsLikes, loadedBubblePresets, loadedInterfacePresets, loadedApiPresets, loadedCloneApiSettings, loadedFontPresets , loadedOfflinePresets, loadedGameApiSettings, loadedStickerGroups, loadedOfflineContentPresets, loadedSummaryPrompts
                ] = await Promise.all([
                    dbManager.getAll('friends'), dbManager.getAll('chatHistories'), dbManager.getAll('diaries'),
                    dbManager.getAll('worldBooks'), dbManager.getAll('worldBookFolders'), dbManager.getAll('favorites'),
                    dbManager.getAll('moments'), dbManager.getAll('playlist'), dbManager.get('appSettings', 'settings'),
                    dbManager.get('apiSettings', 'settings'), dbManager.getAll('customEmojis'),
dbManager.getAll('memories'),// <-- 新增

dbManager.getAll('openingStatements') ,

dbManager.getAll('writingStyles') ,

dbManager.getAll('skits'),

dbManager.getAll('xhsPosts') ,

dbManager.getAll('xhsRules'),

dbManager.getAll('xhsLikes'),

dbManager.getAll('bubbleCssPresets'),
dbManager.getAll('interfaceCssPresets'),

dbManager.getAll('apiPresets') ,

dbManager.get('cloneApiSettings', 'settings'),

dbManager.getAll('fontPresets'),

dbManager.getAll('offlineCssPresets'),

dbManager.get('gameApiSettings', 'settings'),

dbManager.getAll('stickerGroups'),

dbManager.getAll('offlineContentPresets'),

dbManager.getAll('summaryPrompts')

                ]);
                
                if (!loadedAppSettings) {
                     console.log("No app settings found, initializing default data.");
                     await initDefaultData();
                     return;
                }
                if (loadedCloneApiSettings) {
    isVoiceCloneEnabled = loadedCloneApiSettings.enabled || false;
    cloneApiSettings = {
        groupId: loadedCloneApiSettings.groupId || '',
        apiKey: loadedCloneApiSettings.apiKey || ''
    };
}
                
                // 整理加载的记忆数据
characterMemories = {};
(loadedMemories || []).forEach(memory => {
    if (!characterMemories[memory.friendId]) {
        characterMemories[memory.friendId] = [];
    }
    characterMemories[memory.friendId].push(memory);
});

customEmojis = (loadedCustomEmojis || []).reverse();

                // 2. 恢复分组数据
                stickerGroups = loadedStickerGroups || [];
                // 如果没有分组（旧数据），初始化一个默认的
                if (stickerGroups.length === 0) {
                    stickerGroups = [{ id: 'default', name: '未分组' }];
                }

                // 3. 【关键兼容性修复】：遍历所有表情，如果没有 groupId，强制设为 'default'
                // 这样旧的表情包就会自动归类到“未分组”，不会消失
                customEmojis.forEach(e => {
                    if (!e.groupId) e.groupId = 'default';
                });

                // 恢复好友数据
                friends = loadedFriends || [];
                                // 【【【新增代码：为旧数据兼容时间戳】】】
                friends.forEach(friend => {
                    if (!friend.lastMessageTimestamp) { // 如果这个好友没有时间戳
                        const history = chatHistories[friend.id] || [];
                        if (history.length > 0) {
                            // 就找到他/她聊天记录里的最后一条消息，把那条消息的时间补上
                            friend.lastMessageTimestamp = history[history.length - 1].timestamp;
                        }
                    }
                });
                // 确保所有好友（包括旧数据）都有轮数计数器

                // 确保所有好友（包括旧数据）都有轮数计数器和线下设置
(loadedFriends || []).forEach(friend => {
    if (friend.turnCountSinceLastMemory === undefined) {
        friend.turnCountSinceLastMemory = 0;
    }
    
    if (!friend.shoppingRecordsCache) { // <-- 添加这个 if 代码块
        friend.shoppingRecordsCache = {};
    }
    // 【【【新增代码：为旧好友补上独立的线下模式设置】】】
    if (!friend.offlineSettings) {
        friend.offlineSettings = {
            charCount: 1000,
            openingStatementId: null,
            writingStyleId: null,
            skitId: null
        };
    }
    // 【【【这就是修复问题的核心代码】】】
// 检查这个旧角色是否缺少“消息债务”属性
if (friend.proactiveMessageDebt === undefined) {
    // 如果缺少，就给他补上，并设置为0
    friend.proactiveMessageDebt = 0;
}
if (friend.isGroup && friend.memorySharingEnabled === undefined) {
    friend.memorySharingEnabled = false;
}
});
friends = loadedFriends || [];

                friends.forEach(f => { 
                    if (!f.chatBackground) f.chatBackground = { type: 'default', customImage: '' }; 
                    if (!f.worldBookIds) f.worldBookIds = [];
                    if (f.diaryWritingUrge === undefined) f.diaryWritingUrge = 0;
                    if (f.balance === undefined) f.balance = Infinity;
                    if (f.patAction === undefined) f.patAction = `拍了拍 "${f.name}"`;
                    if (f.heartsVoice === undefined) f.heartsVoice = { emoji: '( ´• ω •` )', thought: '...', dressing: '...', action: '...', favorability: '...' };
                });

                // 恢复聊天记录
                chatHistories = {};
                (loadedChatHistories || []).forEach(record => {
                    chatHistories[record.friendId] = record.messages;
                });

                // 恢复其他列表数据
                diaries = loadedDiaries || [];
                worldBooks = loadedWorldBooks || [];
                worldBookFolders = loadedWorldBookFolders || [];
                favorites = loadedFavorites || [];
                // 这是【修改后】的代码
moments = (loadedMoments || []).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
                // 加一个 .reverse()，让最新的排在最前面
customEmojis = (loadedCustomEmojis || []).reverse();
                xhsPosts = (loadedXhsPosts || []).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)); // <<<<<<< 新增这一行

                // 恢复播放列表
                playlist = (loadedPlaylist || []).map(song => {
                    if (song.file && song.file.data) {
                        const file = serializableToFile(song.file);
                        return { ...song, file };
                    }
                    return song;
                });

               
// 恢复应用设置
const settings = loadedAppSettings;

summaryPrompts = loadedSummaryPrompts || [];
summaryGlobalSettings = settings.summaryGlobalSettings || { selectedPromptId: null };

// (在 const settings = loadedAppSettings; 的下一行)

// ...紧跟在 const settings = loadedAppSettings; 之后

desktopPage2Data = settings.desktopPage2Data || { image1: '', image2: '', image3: '' };


productsData = settings.shoppingProducts || productsData; // 如果数据库有，就用数据库的，否则用默认的
pendingItems = settings.pendingItems || []; // 如果数据库有，就用数据库的，否则用空数组
collectedItems = settings.collectedItems || []; //

// 【核心修改】加载购物App商品数据
if (settings && settings.shoppingProducts) {
    productsData = settings.shoppingProducts;
    console.log("已从数据库加载购物App商品数据。");
} else {
    console.log("未在数据库中找到商品数据，使用默认值。");
    // 如果数据库没数据，则保留let productsData的默认值
}

// --- 【【【核心修复：数据迁移补丁】】】 ---
        // 检查新的设置对象是否存在。如果不存在，说明是旧数据，需要迁移。
        if (settings && !settings.characterAppearanceSettings) {
            console.log("检测到旧版外观数据，正在执行一次性迁移...");
            
            // 1. 创建新的文件夹结构
            settings.characterAppearanceSettings = {};
            settings.characterAppearanceSettings['global'] = {
                // 2. 从旧位置读取数据，并存入新位置。如果旧数据不存在，则使用默认值。
                avatarSize: settings.chatAvatarSize || 45,
                avatarRadius: settings.chatAvatarRadius || 8,
                avatarFrameUrl: settings.chatAvatarFrameUrl || '',
                avatarFrameSize: settings.chatAvatarFrameSize || 3,
                avatarFrameOffsetX: settings.chatAvatarFrameOffsetX || 0,
                avatarFrameOffsetY: settings.chatAvatarFrameOffsetY || 0,
                sentBubbleColor: settings.sentBubbleColor || '#FFEEF6',
                receivedBubbleColor: settings.receivedBubbleColor || '#E6F2FF',
                customBubbleCSS: settings.customBubbleCSS || '',
                chatInterfaceCSS: settings.chatInterfaceCSS || ''
            };
            console.log("数据迁移完成！新的设置结构已创建。");
        }
        // --- 【【【补丁结束】】】 ---

// ...加载 settings 之后...
worldviews = settings.worldviews || [];

xhsRules = loadedXhsRules || []; 

if (settings) {
    isBackgroundKeepAliveEnabled = settings.isBackgroundKeepAliveEnabled || false;
    const bgToggle = document.getElementById('backgroundKeepAliveToggle');
    if (bgToggle) bgToggle.checked = isBackgroundKeepAliveEnabled;
}

if (settings && settings.liveUserProfile) {
    liveUserProfile = settings.liveUserProfile;
} else {
    // 如果是旧数据没有这个字段，初始化默认值
    liveUserProfile = {
        name: "直播萌新",
        avatarImage: "",
        id: Math.floor(Math.random() * 90000000 + 10000000).toString(),
        following: 0, fans: 0, likes: 0
    };
}

// --- ↓↓↓ 在 loadData 函数中，用这段代码替换 xhsSettings 的加载逻辑 ↓↓↓ ---

// 在 loadData 函数内，找到 xhsSettings 初始化的地方，修改为：
xhsSettings = settings.xhsSettings || { 
    recommendedWorldviewId: 'default_modern_city', 
    gossipWorldviewId: 'default_modern_city', 
    followingWorldviewId: 'default_modern_city', 
    activeAiIds: [],
    selectedRuleId: null,
    autoPostEnabled: false // <--- 新增这一行，默认关闭
};

// 兼容旧数据，如果只存在 worldviewId，就把它赋值给三个新版块
if (settings.xhsSettings && settings.xhsSettings.worldviewId && !settings.xhsSettings.recommendedWorldviewId) {
    xhsSettings.recommendedWorldviewId = settings.xhsSettings.worldviewId;
    xhsSettings.gossipWorldviewId = settings.xhsSettings.worldviewId;
    xhsSettings.followingWorldviewId = settings.xhsSettings.worldviewId;
}

currentXhsPosts = settings.currentXhsPosts || [];

currentGossipPosts = settings.currentGossipPosts || []; 

currentFollowingPosts = settings.currentFollowingPosts || []; 

currentLiveRecommendations = settings.currentLiveRecommendations || []; // <--- 添加这一行

currentLiveFollowingList = settings.currentLiveFollowingList || []; 

currentXhsTrends = settings.currentXhsTrends || []; // <--- 新增这一行

// 【修改后】添加一个更通用的默认世界观，防止初次使用时为空
if (worldviews.length === 0) {
    worldviews.push({
        id: 'default_modern_city', // 使用了新的、更清晰的ID
        name: '默认现代都市',     // 新的名称
        description: '这是一个繁华与机遇并存的现代都市。形形色色的人在这里追逐梦想、应对生活、建立情感联系。故事可以发生在任何地方：高耸的写字楼、温馨的咖啡馆、热闹的商业街、宁静的公园，甚至是深夜的居酒屋。小红书上充满了关于职场竞争、都市恋情、个人成长和日常生活的喜怒哀乐。'
    });
}

xhsProfileData = settings.xhsProfileData || xhsProfileData; 

isXhsAnonymous = settings.isXhsAnonymous || false;

tdCustomPrompt = settings.tdCustomPrompt || "";

// ↓↓↓ 请用这个修正后的完整代码块，替换原来的 proactiveMessagingSettings 赋值语句 ↓↓↓
proactiveMessagingSettings = settings.proactiveMessagingSettings || {
    enabled: false,
    interval: 360,
    enabledTimestamp: null,
    proactiveRoles: [] // 核心修复：在这里补上这个空的数组
};
// ↑↑↑ 替换到这里结束 ↑↑↑

// ...紧跟在上面那段代码之后

// ↓↓↓ 这是新增的“数据兼容补丁”，请将它粘贴到上面代码块的下一行 ↓↓↓
if (!proactiveMessagingSettings.proactiveRoles) {
    proactiveMessagingSettings.proactiveRoles = [];
}
// ↑↑↑ 补丁代码结束 ↑↑↑

// 恢复线下模式设置和开场白
offlineModeSettings = settings.offlineModeSettings || { charCount: 8000, style: 'default', openingStatementId: null };
openingStatements = loadedOpeningStatements || [];

writingStyles = loadedWritingStyles || []; // <-- 【新增这一行】

globalQQProfileBg = settings.globalQQProfileBg || '';

skits = loadedSkits || [];

xhsRules = loadedXhsRules || [];

xhsLikes = loadedXhsLikes || []; 

offlineCssPresets = loadedOfflinePresets || [];

offlineContentPresets = loadedOfflineContentPresets || [];

// 在 loadData 函数内部，settings 赋值之后添加：
currentXhsDMs = settings.xhsDMs || []; // 读取保存的私信，如果没有则为空数组

// 在 loadData 函数里，settings 变量赋值的下方添加
chatAvatarSize = settings.chatAvatarSize || 45;
chatAvatarRadius = settings.chatAvatarRadius || 8;
chatAvatarFrameUrl = settings.chatAvatarFrameUrl || '';
chatAvatarFrameSize = settings.chatAvatarFrameSize || 3;

// 在 loadData 函数里，settings 变量赋值的下方添加
chatAvatarFrameOffsetX = settings.chatAvatarFrameOffsetX || 0;
chatAvatarFrameOffsetY = settings.chatAvatarFrameOffsetY || 0;

if (settings.userPersonas && settings.userPersonas.length > 0) {
            // 新数据处理方式
            userPersonas = settings.userPersonas;
            userProfile = userPersonas.find(p => p.id === 'default_user') || userPersonas[0];
       
} else {
    userProfile = settings.userProfile || { id: 'default_user', name: '可点击编辑', avatar: '', avatarImage: '', personality: '一个普通人', background: '', signature: '可点击编辑', location: '可点击编辑', momentsCover: '', balance: 50000, patAction: '拍了拍' };

    userProfile.id = 'default_user'; 
    userPersonas = [userProfile];
}

                homeWidgetData = settings.homeWidgetData || homeWidgetData;
                // 【【【第三步 C：在 loadData 函数中添加这一行】】】
beautificationSettings = settings.beautificationSettings || {};

autoSummaryEnabled = settings.autoSummaryEnabled || false; // <-- 【【【新增的就是这一行！！！】】】

                selectedGlobalChatBg = settings.selectedGlobalChatBg || 'default';
                customGlobalChatBgImage = settings.customGlobalChatBgImage || '';
                selectedFont = settings.selectedFont || 'system';
                selectedFontSize = settings.selectedFontSize || 14;
                selectedFontColor = settings.selectedFontColor || '#000000';
                customFontUrl = settings.customFontUrl || '';      
                applyCustomFont(customFontUrl);                      
                selectedWallpaper = settings.selectedWallpaper || 'default';
                customWallpaperImage = settings.customWallpaperImage || '';
                customWidgetBackgroundImage = settings.customWidgetBackgroundImage || '';
                roundedCornersEnabled = settings.roundedCornersEnabled || false;
                darkModeEnabled = settings.darkModeEnabled || false;
                sentBubbleColor = settings.sentBubbleColor || '#FFEEF6';
                selectedAppLabelColor = settings.selectedAppLabelColor || '#333333';
                receivedBubbleColor = settings.receivedBubbleColor || '#E6F2FF';
                customBubbleCSS = settings.customBubbleCSS || '';
                chatInterfaceCSS = settings.chatInterfaceCSS || ''; 
                customIcons = settings.customIcons || {};
                recalledMessages = new Map(settings.recalledMessages || []);
                customListenBg = settings.customListenBg || '';
                persistentVinylCover = settings.persistentVinylCover || '';
                profileWidgetTransparent = settings.profileWidgetTransparent || false;
                smallWidgetTransparent = settings.smallWidgetTransparent || false;
                qqAppGlobalBgImage = settings.qqAppGlobalBgImage || '';
                simPhoneContentCache = settings.simPhoneContentCache || {};
memoryGenerationTurns = settings.memoryGenerationTurns || 20; // <-- 新增：加载记忆轮数设置

// 在恢复应用设置的部分添加：

liveWorldviews = settings.liveWorldviews || [];
livePrompts = settings.livePrompts || [];

// --- ▼▼▼ 替换开始 ▼▼▼ ---

liveSettings = settings.liveSettings || { 
    recommendWorldviewId: null, 
    followingWorldviewId: null, 
    promptId: null,             
    activeAiIds: [],
    // --- 新增配置 ---
    duration: 60,           // 默认60秒
    danmuDensity: 'normal'  // 默认密度 normal (low, normal, high)
};

// 2. 数据迁移（兼容旧版本）：如果旧数据有 worldviewId，把它赋给 recommendWorldviewId
if (settings.liveSettings && settings.liveSettings.worldviewId && !liveSettings.recommendWorldviewId) {
    liveSettings.recommendWorldviewId = settings.liveSettings.worldviewId;
}

// 3. 确保数组存在
if (!liveSettings.activeAiIds) {
    liveSettings.activeAiIds = [];
}
// --- ▲▲▲ 替换结束 ▲▲▲ ---

// 在 loadData 函数恢复 appSettings 后添加：
diaryGlobalSettings = settings.diaryGlobalSettings || { autoWrite: false, selectedStyleId: null };
diaryStylesLibrary = settings.diaryStylesLibrary || [];

bubbleCssPresets = loadedBubblePresets || [];
interfaceCssPresets = loadedInterfacePresets || [];

apiPresets = loadedApiPresets || []; 

characterAppearanceSettings = settings.characterAppearanceSettings || {};

fanqie_selectedChars = settings.fanqie_selectedChars || []; 

fanqie_ficCount = settings.fanqie_ficCount || 3;
fanqie_selectedTropeId = settings.fanqie_selectedTropeId || null;
fanqie_createMode = settings.fanqie_createMode === 'free' ? 'free' : 'role';

fanqie_postsByGenre = settings.fanqie_postsByGenre || {};

fanqie_customTags = settings.fanqie_customTags || [];

fanqie_tropes = settings.fanqie_tropes || [];

isStatusBarVisible = settings.isStatusBarVisible !== false;

fanqie_userProfile = settings.fanqie_userProfile || fanqie_userProfile;

fanqie_bookshelf = settings.fanqie_bookshelf || [];

momentGroups = settings.momentGroups || [];
currentMomentGroupId = settings.currentMomentGroupId || 'default';

globalLoversBackground = settings.globalLoversBackground || ''; 

diaryGlobalSettings = settings.diaryGlobalSettings || { autoWrite: false, selectedStyleId: null, noteFontUrl: '' }; // 确保有 noteFontUrl 字段
// 立即应用保存的字体
applyDiaryNoteFont();

// 【新增】读取排行榜数据，如果读取不到（或者旧数据是数组），就初始化为默认对象结构
if (settings.fanqie_rankingData && !Array.isArray(settings.fanqie_rankingData)) {
    fanqie_rankingData = settings.fanqie_rankingData;
} else {
    fanqie_rankingData = { heat: [], new: [], collection: [] };
}

stickerLibraryBindings = settings.stickerLibraryBindings || [];

// ▼▼▼【粘贴这段代码】恢复线下模式状态 ▼▼▼
if (settings) {
    // 1. 恢复模式变量 (默认为 'none')
    currentOfflineMode = settings.currentOfflineMode || 'none';
    
    // 2. 恢复激活状态标记
    if (currentOfflineMode !== 'none') {
        isOfflineModeActive = true;
    }
    
    // 3. 如果是悬浮球模式，且当前不在任何聊天中（刚刷新），
    //    虽然我们不在聊天界面，但为了保险，先隐藏球。
    //    (球的显示逻辑现在已经由 openChat 接管了，只要变量恢复了，
    //    你点进好友聊天时，球就会自动出现)
    document.getElementById('offlineFloatBall').style.display = 'none';
}
// ▲▲▲ 粘贴结束 ▲▲▲

globalStickerGroupIds = settings.globalStickerGroupIds || [];

// 确保每个好友都有 enabledStickerGroupIds 字段
friends.forEach(f => {
    if (!f.enabledStickerGroupIds) {
        f.enabledStickerGroupIds = [];
    }
});

// 在 const settings = loadedAppSettings; 之后添加：

storePendingShipmentItems = settings.storePendingShipmentItems || [];

storeCartItems = settings.storeCartItems || [];

// 恢复情侣账本数据
loversTransactions = settings.loversTransactions || [];

// 恢复书架数据
sharedBooks = settings.sharedBooks || []; 

// 【新增】恢复CP列表数据
fanqie_MOCK_CPS = settings.fanqie_MOCK_CPS || [];

// 【新增】恢复CP设定配置
fanqie_cpRunConfig = settings.fanqie_cpRunConfig || { cpId: null, tropeId: null };

// 在 loadData 函数内部
momentsSettings = settings.momentsSettings || {
    autoCommentUser: false,
    autoPostAi: false,
    autoCommentAi: false
};

fontPresets = loadedFontPresets || [];

// 恢复提示音设置
if (settings.soundSettings) {
    soundSettings = settings.soundSettings;
}

simPhoneGlobalWallpaper = settings.simPhoneGlobalWallpaper || '';

// 恢复阅读器设置
if (settings.readerSettings) {
    readerSettings = settings.readerSettings;
    // 顺便应用一下保存的背景和字号，防止打开时闪烁
    const contentEl = document.getElementById('readerContent');
    if (contentEl) {
        contentEl.style.fontSize = `${readerSettings.fontSize}px`;
        contentEl.style.color = readerSettings.fontColor || '#333333';
        if (readerSettings.customBgImage) {
            contentEl.style.backgroundImage = `url(${readerSettings.customBgImage})`;
            contentEl.style.backgroundSize = 'cover';
        } else {
            contentEl.style.backgroundColor = readerSettings.bgColor;
        }
    }
}

if (loadedGameApiSettings) {
    gameApiSettings = loadedGameApiSettings;
    // 如果数据库里有悬浮球设置，就用数据库的，否则保持默认为 true
    if (loadedGameApiSettings.floatBallEnabled !== undefined) {
        isGameFloatBallEnabled = loadedGameApiSettings.floatBallEnabled;
    }
}

               
               
                
                // 恢复API设置
                if (loadedApiSettings) {
                    document.getElementById('apiUrl').value = loadedApiSettings.apiUrl || '';
                    document.getElementById('apiKey').value = loadedApiSettings.apiKey || '';
                    document.getElementById('modelName').value = loadedApiSettings.modelName || '';
                                        document.getElementById('memoryMessagesCount').value = loadedApiSettings.memoryMessagesCount || 20;
                    document.getElementById('apiTemperature').value = loadedApiSettings.apiTemperature || 0.9;
                    aiTimePerceptionEnabled = loadedApiSettings.aiTimePerceptionEnabled !== false;
                    document.getElementById('aiTimePerceptionToggle').checked = aiTimePerceptionEnabled;
                   
                }
               

                    } catch (e) {
            console.error('加载数据失败，这是一个严重错误:', e);
            // 只弹窗报错，不再自动清空数据！
            showAlert(`加载本地数据时发生严重错误，为防止数据丢失，请先导出数据备份。\n\n错误详情: ${e.message}`);
            // 我们不再调用 initDefaultData()，从而打破了恶性循环
            // await initDefaultData(); // 注释掉或删除这一行
        }

            // 加载完成后应用所有设置
            applyAllSettings();
            updateHomeWidget();
        }

        
        async function initDefaultData() {
            // 清空所有表
            await Promise.all(dbManager.stores.map(storeName => dbManager.clear(storeName)));
            
            // 设置默认值并保存
            friends = [];
userProfile = { id: 'default_user', name: '可点击编辑', avatar: '', avatarImage: '', personality: '一个普通人', background: '', signature: '可点击编辑', location: '可点击编辑', momentsCover: '', balance: 50000, patAction: '拍了拍' };
userPersonas = [userProfile];
            worldBooks = [];
            worldBookFolders = [];
            chatHistories = {};
            customEmojis = [];
            moments = [];
            playlist = [];
            simPhoneContentCache = {};
            stickerGroups = [{ id: 'default', name: '未分组' }];
    await dbManager.set('stickerGroups', stickerGroups[0]);
            await saveData();
        }

        function updateProfileDisplay() {
    document.getElementById('profileName').textContent = userProfile.name;
    const avatarElements = [document.getElementById('profileAvatar'), document.getElementById('widgetAvatar')];
    
    avatarElements.forEach(el => {
        if (!el) return; // 安全检查

        if (userProfile.avatarImage) {
            // --- 如果有自定义头像 ---
            // 1. 设置背景图片
            el.style.backgroundImage = `url(${userProfile.avatarImage})`;
            
            // 2. 为了覆盖CSS中的默认渐变背景，我们再次用图片来设置background属性
            el.style.background = `url(${userProfile.avatarImage})`; 
            el.style.backgroundSize = 'cover'; 
            el.style.backgroundPosition = 'center';

            // 3. 【【【核心修复】】】移除边框
            el.style.border = 'none'; // 或者 '0px'
            
            // 4. 清空文字
            el.textContent = '';
        } else {
            // --- 如果没有自定义头像 ---
            // 1. 移除背景图片
            el.style.backgroundImage = '';
            
            // 2. 恢复CSS中定义的默认样式（包括渐变背景和边框）
            el.style.background = ''; 
            el.style.border = ''; // 👈 这行会恢复CSS中定义的 `border: 3px solid rgba(0,0,0,0.1);`

            // 3. 显示文字
            el.textContent = userProfile.name ? userProfile.name.substring(0, 1) : '我';
        }
    });

    updateQqTopAvatar();

    // 更新其他信息（保持不变）
    document.getElementById('widgetName').textContent = userProfile.name;
    document.getElementById('widgetSignature').textContent = userProfile.signature;
    document.getElementById('widgetLocation').textContent = userProfile.location;
}
        
        function updateHomeWidget() {
            document.getElementById('widgetHeaderText').textContent = homeWidgetData.headerText;
            document.getElementById('widgetImage1').src = homeWidgetData.image1;
            document.getElementById('widgetText1').textContent = homeWidgetData.text1;
            document.getElementById('widgetImage2').src = homeWidgetData.image2;
            document.getElementById('widgetText2').textContent = homeWidgetData.text2;
        }

        function editWidgetText(elementId, element) {
            currentEditingTextElement = element;
            const modal = document.getElementById('textEditModal');
            modal.querySelector('#textEditTitle').textContent = '编辑文字';
            const input = modal.querySelector('#newTextInput');
            input.value = element.textContent;
            modal.classList.add('show');
        }

        function closeTextEditModal() {
            document.getElementById('textEditModal').classList.remove('show');
            currentEditingTextElement = null;
        }
        
                async function confirmTextEdit() {
    if (currentEditingTextElement) {
        const newText = document.getElementById('newTextInput').value;
        const elementId = currentEditingTextElement.id;
        
        // 这一整段检查长度的 if 语句被删掉了！

        // --- 核心修复在这里 ---
        if (elementId === 'widgetHeaderText') {
            homeWidgetData.headerText = newText; // 直接使用正确的属性名
        } else {
            const key = elementId.replace('widget', '').toLowerCase();
            homeWidgetData[key] = newText;
        }
        // --- 修复结束 ---

        currentEditingTextElement.textContent = newText; // 这行要移到保存逻辑之后或之前都可以，但要保留
        await saveProfileData(); // 使用专用的保存函数，更稳定
    }
    closeTextEditModal();
}


        function editWidgetImage(imageId) {
            currentEditingWidgetImageId = imageId;
            document.getElementById('widgetImageInput').click();
        }

        function handleWidgetImageUpload(event) {
            const file = event.target.files[0];
            if (file && currentEditingWidgetImageId) {
                const reader = new FileReader();
                reader.onload = async (e) => {
                    const imageUrl = e.target.result;
                    document.getElementById(currentEditingWidgetImageId).src = imageUrl;
                    // Save data
                    const key = currentEditingWidgetImageId.replace('widget', '').toLowerCase(); // e.g., 'image1'
                    homeWidgetData[key] = imageUrl;
                    await saveData();
                    currentEditingWidgetImageId = null;
                };
                reader.readAsDataURL(file);
            }
            // Reset file input to allow re-uploading the same file
            event.target.value = '';
        }

        function applyWallpaper() {

            const homeScreen = document.querySelector('.home-screen');
            if (!homeScreen) return;
            homeScreen.style.backgroundImage = (selectedWallpaper === 'custom' && customWallpaperImage) ? `url(${customWallpaperImage})` : 'none';
            homeScreen.style.backgroundColor = (selectedWallpaper === 'default' && !customWallpaperImage) ? 'var(--theme-bg, #f7f7f7)' : 'transparent';
        }

        function applyWidgetBackground() {}

        function openWallpaperSettings() {
            setActivePage('wallpaperSettingsScreen');
            const selector = selectedWallpaper === 'custom' ? '.custom' : `.${selectedWallpaper}`;
            document.querySelectorAll('#wallpaperGrid .background-option').forEach(opt => opt.classList.remove('selected'));
            const currentBg = document.querySelector(`#wallpaperGrid .background-option${selector}`);
            if (currentBg) currentBg.classList.add('selected');
        }

        function selectWallpaper(bgType) {
            selectedWallpaper = bgType;
            const selector = bgType === 'custom' ? '.custom' : `.${bgType}`;
            document.querySelectorAll('#wallpaperGrid .background-option').forEach(opt => opt.classList.remove ('selected'));
        }

        function handleWallpaperUpload(event) {
            const file = event.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    customWallpaperImage = e.target.result;
                    selectedWallpaper = 'custom';
                    document.querySelectorAll('#wallpaperGrid .background-option').forEach(opt => opt.classList.remove('selected'));
                    let customOption = document.querySelector('#wallpaperGrid .background-option.custom');
                    if (!customOption) {
                        const grid = document.getElementById('wallpaperGrid'), uploadOption = grid. children[1];
                        customOption = document.createElement('div');
                        customOption.className = 'background-option custom';
                        customOption.onclick = () => selectWallpaper('custom');
                        grid.insertBefore(customOption, uploadOption.nextSibling);
                    }
                    customOption.style.backgroundImage = `url(${e.target.result})`;
                    customOption.classList.add('selected');
                    customOption.textContent = '';
                };
                reader.readAsDataURL(file);
            }
        }

        async function saveWallpaper() {
            applyWallpaper();
            await saveData();
            showAlert('壁纸已保存');
            backToTheme();
        }

        function changeLocation() { document.getElementById('locationModal').classList.add('show'); document.getElementById('newLocationInput').value = userProfile.location; }
        function closeLocationModal() { document.getElementById('locationModal').classList.remove('show'); document.getElementById('sendLocationModal').classList.remove('show'); }
        async function confirmChangeLocation() { userProfile.location = document.getElementById('newLocationInput').value.trim() || '可点击编辑'; updateProfileDisplay(); await saveData(); closeLocationModal(); }
        function changeSignature() { document.getElementById('signatureModal').classList.add('show'); document.getElementById('newSignatureInput').value = userProfile.signature; }
        function closeSignatureModal() { document.getElementById('signatureModal').classList.remove('show'); }
        async function confirmChangeSignature() { userProfile.signature = document.getElementById('newSignatureInput').value.trim() || '可点击编辑'; updateProfileDisplay(); await saveData(); closeSignatureModal(); }
        function changeName() { document.getElementById('nameModal').classList.add('show'); document.getElementById('newNameInput').value = userProfile.name; }
        function closeNameModal() { document.getElementById('nameModal').classList.remove('show'); }
        async function confirmChangeName() { const newName = document.getElementById('newNameInput').value.trim(); if (newName) { userProfile.name = newName; updateProfileDisplay(); await saveData(); closeNameModal(); } }
        
        function updateTime() { document.getElementById('currentTime').textContent = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }); }
        setInterval(updateTime , 1000);
        
        function updateStatusBar(pageId) {
            const phoneDiv = document.querySelector('.phone');
            phoneDiv.classList.remove('home-screen-active', 'listen-together-active', 'voice-call-active');
            if (pageId === 'homeScreen') {
                phoneDiv.classList.add('home-screen-active');
            } else if (pageId === 'listenTogetherScreen') {
                phoneDiv.classList.add('listen-together-active');
            } else if (pageId === 'voiceCallScreen' || pageId === 'incomingCallScreen') {
                phoneDiv.classList.add('voice-call-active');
            }
        }

                function setActivePage(pageId) {
    const phoneDiv = document.querySelector('.phone');
    
    // 定义需要隐藏状态栏的情侣空间子页面列表
    const loversImmersivePages = [
    'loversDetailScreen',
        'loversLetterListScreen',      // 情书列表
        'loversLetterAnimationScreen', // 读信/动画页
        'loversAnniversaryScreen',     // 纪念日列表
        'loversAnniDetailScreen',      // 倒数日详情
        'account-page',                // 记账本
      'loversSpyScreen',             // 视奸/足迹
      'loversMoodScreen',         // <--- 新增
        'loversMoodSummaryScreen',
     'loversWhisperScreen',           // 悄悄话
     'live-app-active'
        
    ];

    const xhsPageIds = ['xhsScreen', 'xhsDetailView', 'xhsNotificationsView', 'xhsCharacterProfileView', 'xhsTrendDetailView', 'xhsDMDetailView'];

    // 1. 移除所有App的专属状态 (重置)
    phoneDiv.classList.remove(
        'home-screen-active', 
        'listen-together-active', 
        'voice-call-active', 
        'shopping-app-active', 
        'fanqie-app-active', 
        'xhs-app-active', 
        'chat-screen-active', 
        'reading-mode-active', 
        'store-app-active',
        'lovers-immersive-active',
        'live-app-active'
    );

    // 2. 根据页面ID添加对应的状态类
    if (pageId === 'homeScreen') {
        phoneDiv.classList.add('home-screen-active');
    } else if (pageId === 'listenTogetherScreen') {
        phoneDiv.classList.add('listen-together-active');
    } else if (pageId === 'voiceCallScreen' || pageId === 'incomingCallScreen') {
        phoneDiv.classList.add('voice-call-active');
    } else if (pageId === 'shoppingApp') {
        phoneDiv.classList.add('shopping-app-active');
    } else if (pageId === 'fanqieApp') {
        phoneDiv.classList.add('fanqie-app-active');
    } else if (xhsPageIds.includes(pageId)) {
        phoneDiv.classList.add('xhs-app-active');
    } else if (pageId === 'chatScreen') {
        phoneDiv.classList.add('chat-screen-active');
    } else if (pageId === 'readTogetherReaderScreen') {
        phoneDiv.classList.add('reading-mode-active');
    } 
    // --- 【关键新增】检测是否为情侣空间子页面 ---
    else if (loversImmersivePages.includes(pageId)) {
        phoneDiv.classList.add('lovers-immersive-active');
    }
    else if (pageId === 'storeApp') {
         phoneDiv.classList.add('store-app-active');
    }

else if (pageId === 'liveApp') {
        phoneDiv.classList.add('live-app-active');
    }

    // 3. 处理QQ内部页面的标记
    const qqPageIds = [
        'qqApp', 'chatScreen', 'chatSettingsScreen', 'friendSettingsScreen',
        'groupSettingsScreen', 'backgroundSettingsScreen', 'chatSearchScreen',
        'momentsScreen', 'diaryScreen', 'diaryViewScreen', 'walletScreen',
        'favoritesScreen', 'mySettingsScreen', 'bubbleSettingsScreen',
        'globalChatBgScreen', 'listenTogetherScreen', 'voiceCallScreen',
        'incomingCallScreen', 'memoryScreen', 'personaListScreen',
        'beautificationSettingsScreen'
    ];
    const isInQq = qqPageIds.includes(pageId);
    phoneDiv.classList.toggle('in-qq-app', isInQq);

    // 4. 切换页面显示
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    const targetPage = document.getElementById(pageId);
    if (targetPage) {
        targetPage.classList.add('active');
    }
    
    updateStatusBar(pageId);
    applyStatusBarVisibility(); 
    updateGameFloatBallVisibility(); // 每次切页面都检查一下要不要显示球
}
                function openApp(appName) {
    const appMap = { 
        'qq': 'qqApp', 
        'settings': 'settingsApp', 
        'worldbook': 'worldBookScreen', 
        'theme': 'themeApp', 
        'phone': 'phoneApp',
        'xhs': 'xhsScreen',
        'shopping': 'shoppingApp',
        'fanqie': 'fanqieApp',
        'games': 'gamesApp',
        'store': 'storeApp',
        'lovers': 'loversSpaceScreen', 
        'live': 'liveApp',
    };

const phoneDiv = document.querySelector('.phone');
    // 无论打开哪个App，都先移除购物App的激活状态，确保状态栏默认是显示的
    phoneDiv.classList.remove('shopping-app-active');

    if (appName === 'shopping') {
        // 只有当打开的是购物App时，才添加激活状态，触发CSS隐藏状态栏
        phoneDiv.classList.add('shopping-app-active');
    }

    // --- 【【【核心修复代码就在这里！！！】】】 ---
    // 当用户点击“设置”App时，我们立刻恢复UI的状态
    if (appName === 'settings') {
        // 1. 根据保存的 autoSummaryEnabled 变量，正确设置开关的勾选状态
        document.getElementById('autoSummaryToggle').checked = autoSummaryEnabled;
        
        // 2. 根据开关的状态，决定是否显示“总结轮数”输入框
        document.getElementById('summaryTurnsSetting').style.display = autoSummaryEnabled ? 'flex' : 'none';
        
        // 3. 将保存的 memoryGenerationTurns 变量的值，填入输入框
        document.getElementById('memoryGenerationTurnsInput').value = memoryGenerationTurns;
        applyProactiveMessagingSettingsUI();
    }
    // --- 【【【修复结束】】】 ---

    setActivePage(appMap[appName]);
    
    if (appName === 'worldbook') {
        updateWorldBookList();
    }
    if (appName === 'phone') {
        initPhoneApp();
    }
   if (appName === 'xhs') {
    renderXhsTimeline();

    // 找到“主页”标签页的HTML元素
    const homeTabElement = document.querySelector('.xhs-bottom-nav .xhs-tab[onclick*="home"]');
    // 如果找到了，就手动调用一次切换函数，确保布局正确
    if (homeTabElement) {
        switchXhsTab('home', homeTabElement);
    }

    // --- 新增代码：更新导航栏头像 ---
    const navAvatar = document.getElementById('xhsNavAvatar');
    const avatarSrc = xhsProfileData.avatarImage || userProfile.avatarImage; // 优先用小红书头像
    if (avatarSrc) {
        navAvatar.style.backgroundImage = `url('${avatarSrc}')`;
    } else {
        // 如果没有图片，可以显示一个默认的文字或图标
        navAvatar.style.backgroundImage = '';
        navAvatar.textContent = userProfile.name.substring(0, 1);
        navAvatar.style.textAlign = 'center';
        navAvatar.style.lineHeight = '34px';
    }
    // 给头像添加点击事件，用来打开我们下一步要做的侧滑菜单
    navAvatar.onclick = openXhsSideMenu;
    // --- 新增代码结束 ---
}

if (appName === 'store') {
    // 添加这个 class，CSS 就会自动隐藏状态栏
    document.querySelector('.phone').classList.add('store-app-active'); 
    initStoreApp();
}

if (appName === 'lovers') {
        renderLoversList();
    }
    if (appName === 'live') {
        phoneDiv.classList.remove('shopping-app-active'); // 确保不冲突
        initLiveApp(); // 初始化直播App
    }

}


        // ▼▼▼ 请用这个新版本完整替换旧的 goHome 函数 ▼▼▼
function goHome() {
    // ▼▼▼ 新增的核心逻辑 ▼▼▼
    // 确保返回主屏幕时，移除购物App的激活状态，让状态栏恢复显示
    const phoneDiv = document.querySelector('.phone');
    phoneDiv.classList.remove('shopping-app-active');
    phoneDiv.classList.remove('live-app-active');
    // ▲▲▲ 新增的核心逻辑结束 ▲▲▲

    setActivePage('homeScreen');
}
// ▲▲▲ 替换到这里结束 ▲▲▲

        function applyFont() {
            const fontFamily = selectedFont === 'custom' ? 'var(--custom-font-family)' : '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
            document.documentElement.style.setProperty('--font-family', fontFamily);
            document.documentElement.style.setProperty('--font-size', selectedFontSize + 'px');
            document.documentElement.style.setProperty('--small-font-size', (selectedFontSize - 2) + 'px');
            document.documentElement.style.setProperty('--nav-font-size', (selectedFontSize + 3) + 'px');
            document.documentElement.style.setProperty('--text-color', selectedFontColor);
        }

function applyAppLabelColor() {
    document.documentElement.style.setProperty('--app-label-color', selectedAppLabelColor);
}

        function applyGlobalChatBackground() {
            document.querySelectorAll('.chat-messages').forEach(screen => {
                const bgImage = (selectedGlobalChatBg === 'custom' && customGlobalChatBgImage) ? `url(${customGlobalChatBgImage})` : 'none';
                screen.style.backgroundImage = bgImage;
                screen.style.backgroundColor = (bgImage === 'none') ? 'var(--chat-bg, #ededee)' : 'transparent';
                screen.style.backgroundSize = 'cover';
                screen.style.backgroundPosition = 'center';
            });
        }
        
        /**
 * [V2 优先级修正版] 应用正确的聊天背景
 * 规则: 优先使用好友的独立设置，如果没有，则回退到全局设置。
 * @param {object} friend - 当前聊天的好友对象
 */
function applyIndividualChatBackground(friend) {
    const chatScreen = document.getElementById('chatMessages');
    if (!chatScreen) return;

    // 1. 优先检查好友的独立聊天背景设置
    if (friend && friend.chatBackground && friend.chatBackground.type === 'custom' && friend.chatBackground.customImage) {
        // 如果好友有自己的自定义背景，就用它
        chatScreen.style.backgroundImage = `url(${friend.chatBackground.customImage})`;
        chatScreen.style.backgroundColor = 'transparent'; // 有图片时背景应透明
        return; // 应用成功，结束函数
    }

    // 2. 如果好友没有独立设置，再检查全局聊天背景
    if (selectedGlobalChatBg === 'custom' && customGlobalChatBgImage) {
        // 如果有全局背景，就用全局的
        chatScreen.style.backgroundImage = `url(${customGlobalChatBgImage})`;
        chatScreen.style.backgroundColor = 'transparent';
        return; // 应用成功，结束函数
    }

    // 3. 如果两者都没有，则使用默认的纯色背景
    chatScreen.style.backgroundImage = 'none';
    chatScreen.style.backgroundColor = 'var(--chat-bg, #ededee)'; // 使用CSS变量以适配深色模式
}
        
        function setChatAreaPadding(isOpen) {
    const messagesArea = document.getElementById('chatMessages');
    if (!messagesArea) return;
    
    // 【新增判断】如果当前是拉黑状态，不执行动态 padding 修改，维持 105px
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (friend && friend.isBlocked) {
        messagesArea.style.paddingBottom = '105px';
        return;
    }

    const openHeight = 250; 
    const inputHeight = 65; 
    
    if (isOpen) {
        messagesArea.style.paddingBottom = (openHeight + inputHeight) + 'px';
    } else {
        messagesArea.style.paddingBottom = (inputHeight) + 'px';
    }
    
    setTimeout(() => {
        messagesArea.scrollTop = messagesArea.scrollHeight;
    }, 100); 
}
        
        function hideFunctionMenus() {
            const area = document.getElementById('chatInputArea');
            if(area.classList.contains('functions-open') || area.classList.contains('emoji-open')) {
                area.classList.remove('functions-open', 'emoji-open');
                setChatAreaPadding(false);
            }
        }

        function toggleChatFunctions() {
            const area = document.getElementById('chatInputArea');
            const isOpening = !area.classList.contains('functions-open');
            area.classList.remove('emoji-open');
            area.classList.toggle('functions-open');
            setChatAreaPadding(isOpening);
            if (!isOpening) document.getElementById('messageInput').blur();
        }

        function toggleEmojiPicker() {
            const area = document.getElementById('chatInputArea');
            const isOpening = !area.classList.contains('emoji-open');
            area.classList.remove('functions-open');
            area.classList.toggle('emoji-open');
            if(isOpening) renderEmojiPicker();
            setChatAreaPadding(isOpening);
            if (!isOpening) document.getElementById('messageInput').blur();
        }
        
        // --- 照片功能 ---
        function selectPhoto() {
            document.getElementById('photoInput').click();
            hideFunctionMenus();
        }
        
       // --- 这是修改后的 handlePhotoUpload 函数 ---
async function handlePhotoUpload(event) {
    const file = event.target.files[0];
    if (file) {
        try {
            // 调用我们新的压缩函数
            const compressedDataUrl = await compressImage(file, { quality: 0.7, maxWidth: 800 });
            // 使用压缩后的图片数据发送消息
            sendImageMessage(compressedDataUrl, 'image');
        } catch (error) {
            console.error("图片压缩失败:", error);
            showAlert("图片处理失败，请重试。");
        }
    }
}
        
                async function sendImageMessage(dataUrl, type = 'image', description = '', emojiName = '') { // <--- 加上 async
            const friend = friends.find(f => f.id === currentChatFriendId);
            const messageData = await saveChatMessage(currentChatFriendId, 'sent', dataUrl, '', null, type); // <--- 加上 await
            if (description) {
                messageData.imageDescription = description;
            }
            if (emojiName) {
                messageData.emojiName = emojiName;
            }
            addMessageToDOM(messageData, friend);
            const chatMessages = document.getElementById('chatMessages');
            chatMessages.scrollTop = chatMessages.scrollHeight;
            hideFunctionMenus();
        }


        function openCameraModal() {
            hideFunctionMenus();
            document.getElementById('cameraDescInput').value = '';
            document.getElementById('cameraModal').classList.add('show');
        }
        function closeCameraModal() {
            document.getElementById('cameraModal').classList.remove('show');
        }
        function confirmCamera() {
            const description = document.getElementById('cameraDescInput').value.trim();
            if (!description) {
                showAlert('请填写图片描述');
                return;
            }
            const placeholderImageUrl = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150" viewBox="0 0 150 150"><rect width="100%" height="100%" fill="#e0e0e0"/><text x="50%" y="50%" font-family="sans-serif" font-size="14" fill="#808080" text-anchor="middle" dy=".3em">加载中...</text></svg>')}`;
            sendImageMessage(placeholderImageUrl, 'image', description);
            closeCameraModal();
        }
        
        /**
 * [汇总修正版] 渲染聊天界面的表情包选择器
 * 功能：显示所有分组，点击标签切换，点击加号上传到当前组。
 */
function renderEmojiPicker() {
    const pickerContainer = document.getElementById('emojiPicker');
    pickerContainer.innerHTML = ''; // 清空旧内容

    // 1. 获取所有分组 (如果没有分组，这就显示默认的)
    const groupsToShow = stickerGroups || [{ id: 'default', name: '未分组' }];

    // 2. 确定当前选中的 Tab
    // 如果当前记录的ID无效（比如刚删除了分组），默认选中第一个
    if (!currentChatStickerTabId || !groupsToShow.some(g => g.id === currentChatStickerTabId)) {
        currentChatStickerTabId = groupsToShow[0]?.id || 'default';
    }

    // --- A. 渲染顶部：管理按钮 + 管理入口 ---
    const header = document.createElement('div');
    header.className = 'emoji-picker-header';
    header.style.padding = "5px 10px";
    header.innerHTML = `
        <button class="emoji-picker-btn manage" id="manageEmojiBtn" onclick="toggleEmojiManagement()">管理</button>
    `;
    pickerContainer.appendChild(header);

    // --- B. 渲染标签栏：显示所有分组 ---
    const tabsContainer = document.createElement('div');
    tabsContainer.className = 'chat-emoji-tabs';
    
    groupsToShow.forEach(group => {
        const tab = document.createElement('div');
        // 如果ID匹配，添加 active 类(变黑)
        tab.className = `chat-emoji-tab ${group.id === currentChatStickerTabId ? 'active' : ''}`;
        tab.textContent = group.name;
        
        // 点击切换分组
        tab.onclick = () => {
            currentChatStickerTabId = group.id;
            renderEmojiPicker(); // 重新渲染面板
        };
        tabsContainer.appendChild(tab);
    });
    pickerContainer.appendChild(tabsContainer);

    // --- C. 渲染表情网格 ---
    const grid = document.createElement('div');
    grid.id = 'emojiGrid';
    grid.className = `emoji-grid ${isEmojiManaging ? 'managing' : ''}`; // 保持删除模式状态

    // 添加 "+" 按钮 (始终在第一个)
    const addItem = document.createElement('div');
    addItem.className = 'function-item';
    addItem.onclick = () => {
        // 关键：点击加号时，把全局上传目标设置为当前选中的这个分组
        currentStickerGroupId = currentChatStickerTabId; 
        openAddEmojiModal();
    };
    addItem.innerHTML = `
        <div class="function-icon" style="border: 2px dashed #ccc; background: transparent; display: flex; align-items: center; justify-content: center; font-size: 28px; color: #999;">+</div>
    `;
    grid.appendChild(addItem);

    // 筛选出属于当前选中分组的表情
    const filteredEmojis = customEmojis.filter(e => e.groupId === currentChatStickerTabId);

    if (filteredEmojis.length === 0) {
        // 空状态提示
        const emptyTip = document.createElement('div');
        emptyTip.style.cssText = "grid-column: 1 / -1; text-align: center; color: #999; font-size: 12px; padding: 20px;";
        emptyTip.textContent = "该分组下暂无表情";
        grid.appendChild(emptyTip);
    } else {
        // 渲染表情列表
        filteredEmojis.forEach(emoji => {
            const item = document.createElement('div');
            item.className = 'function-item';
            item.title = emoji.name;
            
            // 点击发送
            item.onclick = () => { 
                if (!isEmojiManaging) sendEmoji(emoji.url, emoji.name); 
            };
            
            item.innerHTML = `
                <div class="function-icon" style="background-image: url('${emoji.url}')"></div>
                <div class="function-label" style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; width: 100%;">${emoji.name}</div>
                <!-- 删除按钮 (管理模式下显示) -->
                <div class="emoji-delete-btn" onclick="deleteEmoji(event, '${emoji.name}')">&times;</div>
            `;
            grid.appendChild(item);
        });
    }

    pickerContainer.appendChild(grid);
}
        
        function sendEmoji(url, name) {
            sendImageMessage(url, 'emoji', '', name);
            hideFunctionMenus();
        }
        
        function toggleEmojiManagement() {
            isEmojiManaging = !isEmojiManaging;
            const grid = document.getElementById('emojiGrid');
            const btn = document.getElementById('manageEmojiBtn');
            grid.classList.toggle('managing', isEmojiManaging);
            btn.textContent = isEmojiManaging ? '完成' : '管理';
            btn.classList.toggle('btn-primary', isEmojiManaging);
        }
        async function deleteEmoji(event, emojiName) {
            event.stopPropagation();
            const emojiToDelete = customEmojis.find(e => e.name === emojiName);
            if (emojiToDelete) {
                await dbManager.delete('customEmojis', emojiToDelete.id);
                customEmojis = customEmojis.filter(e => e.name !== emojiName);
                renderEmojiPicker();
            }
        }

        // --- [FIXED] Emoji Modal v2 Functions ---
        function openAddEmojiModal() {
            const singleTab = document.querySelector('.emoji-modal-tab[onclick*="single"]');
            switchEmojiAddMode(singleTab, 'single');
            document.getElementById('singleEmojiNameInput').value = '';
            document.getElementById('singleEmojiUrlInput').value = '';
            document.getElementById('singleEmojiUrlInput').disabled = false;
            document.getElementById('batchEmojiInput').value = '';
            singleEmojiFile = null;
            document.getElementById('singleEmojiUploadInput').value = '';
            document.getElementById('batchEmojiUploadInput').value = '';
            document.getElementById('addEmojiModal').classList.add('show');
        }

        function closeAddEmojiModal() {
            const modal = document.getElementById('addEmojiModal');
            if (modal.classList.contains('show')) {
                modal.classList.remove('show');
            }
        }

        function switchEmojiAddMode(tabElement, mode) {
            if (currentEmojiAddMode === mode && document.getElementById('addEmojiModal').classList.contains('show')) return;
            currentEmojiAddMode = mode;
            document.querySelectorAll('.emoji-modal-tab').forEach(tab => tab.classList.remove('active'));
            if(tabElement) tabElement.classList.add('active');
            document.querySelectorAll('.emoji-modal-content-view').forEach(view => view.classList.remove('active'));
            const activeViewId = mode === 'single' ? 'emojiSingleAddView' : 'emojiBatchAddView';
            const activeView = document.getElementById(activeViewId);
            if(activeView) activeView.classList.add('active');
        }


        function handleSingleEmojiUpload(event) {
            const file = event.target.files[0];
            if (!file) return;
            singleEmojiFile = file;
            if (!document.getElementById('singleEmojiNameInput').value) {
                document.getElementById('singleEmojiNameInput').value = file.name.replace(/\.[^/.]+$/, "");
            }
            document.getElementById('singleEmojiUrlInput').value = `已选择本地文件: ${file.name}`;
            document.getElementById('singleEmojiUrlInput').disabled = true;
        }

        function handleBatchEmojiUpload(event) {
            const files = event.target.files;
            if (!files || files.length === 0) return;
            const existingText = document.getElementById('batchEmojiInput').value;
            let newText = '';
            // Store the files in a way we can access them later
            window.batchEmojiFiles = Array.from(files); 
            for (const file of files) {
                const name = file.name.replace(/\.[^/.]+$/, "");
                newText += `${name}：[本地文件: ${file.name}]\n`; // 使用中文冒号
            }
            document.getElementById('batchEmojiInput').value = (existingText ? existingText + '\n' : '') + newText;
            showAlert(`已准备 ${files.length} 个本地表情，点击"添加"以上传。`);
        }

        async function confirmAddEmoji() {
            if (currentEmojiAddMode === 'single') {
                await addSingleEmoji();
            } else {
                await addBatchEmojisV2();
            }
        }

        async function addSingleEmoji() {
    const name = document.getElementById('singleEmojiNameInput').value.trim();
    const url = document.getElementById('singleEmojiUrlInput').value.trim();
    
    if (!name) return showAlert('请输入表情名称。');
    if (!url && !singleEmojiFile) return showAlert('请输入URL或选择本地文件。');

    let imageUrl = url;
    if (singleEmojiFile) {
        try {
            imageUrl = await fileToBase64(singleEmojiFile);
        } catch (e) {
            showAlert('文件读取失败'); return;
        }
    }

    if(customEmojis.some(e => e.name === name)) return showAlert('该表情名称已存在。');
    
    const newEmoji = { 
        name, 
        url: imageUrl,
        // ▼▼▼▼▼ 核心修复：记录当前所在的分组ID ▼▼▼▼▼
        groupId: currentStickerGroupId || 'default' 
    };

    const newId = await dbManager.set('customEmojis', newEmoji);
    newEmoji.id = newId;
    customEmojis.unshift(newEmoji);

    // 重新渲染，你就能立刻看到它了
    renderStickerLibraryGrid();
    renderEmojiPicker();
    showAlert('表情添加成功！');
    closeAddEmojiModal();
}

        async function addBatchEmojisV2() {
    const input = document.getElementById('batchEmojiInput').value.trim();
    const localFiles = window.batchEmojiFiles || [];

    if (!input) return showAlert('请输入表情信息。');

    const lines = input.split('\n');
    let addedCount = 0, errorCount = 0;
    const newEmojis = [];

    const processEntry = async (name, url) => {
        if (name && url) {
            let finalUrl = url.trim();
            const localFileMatch = finalUrl.match(/\[本地文件:\s*(.*?)\]/);

            if (localFileMatch) {
                const fileName = localFileMatch[1].trim();
                const file = localFiles.find(f => f.name === fileName);
                if (file) {
                    finalUrl = await fileToBase64(file);
                } else {
                    errorCount++;
                    return; 
                }
            }

            if (!customEmojis.some(e => e.name === name) && !newEmojis.some(e => e.name === name)) {
                newEmojis.push({ 
                    name, 
                    url: finalUrl,
                    // ▼▼▼▼▼ 核心修复：记录当前所在的分组ID ▼▼▼▼▼
                    groupId: currentStickerGroupId || 'default'
                });
                addedCount++;
            }
        }
    };
    
    let currentName = null;
    let currentUrl = '';

    for (const line of lines) {
        const match = line.match(/^([^:：]+)[:：]\s*(.*)/);
        if (match) {
            if (currentName) {
                await processEntry(currentName, currentUrl);
            }
            currentName = match[1].trim();
            currentUrl = match[2].trim();
        } else if (currentName) {
            currentUrl += line.trim();
        }
    }
    if (currentName) {
        await processEntry(currentName, currentUrl);
    }

    if (newEmojis.length > 0) {
        for(const emoji of newEmojis) {
            const newId = await dbManager.set('customEmojis', emoji);
            emoji.id = newId;
            customEmojis.unshift(emoji);
        }
        // 重新渲染
        renderStickerLibraryGrid();
        renderEmojiPicker();   
    }
    
    let message = '';
    if(addedCount > 0) message += `成功添加 ${addedCount} 个表情！\n`;
    if(errorCount > 0) message += `有 ${errorCount} 行格式错误、文件未找到或已存在，已跳过。`;

    showAlert(message || '未添加任何新表情。');

    if (addedCount > 0) {
            window.batchEmojiFiles = []; 
            closeAddEmojiModal();
    }
}

        function fileToBase64(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.readAsDataURL(file);
                reader.onload = () => resolve(reader.result);
                reader.onerror = error => reject(error);
            });
        }
        // --- END Emoji Modal v2 Functions ---

        function handleFriendAvatarUpload(event) {
            const file = event.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    friendAvatarImage = e.target.result;
                    const previewContainer = document.getElementById('friendAvatarUpload');
                    const previewText = document.getElementById('friendAvatarPreview');
                    previewContainer.style.backgroundImage = `url(${e.target.result})`;
                    previewText.textContent = '';
                };
                reader.readAsDataURL(file);
            }
        }

        function handleBackgroundUpload(event) {
            const file = event.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    tempSelectedBackground.customImage = e.target.result;
                    tempSelectedBackground.type = 'custom';
                    document.querySelectorAll('#individualBgGrid .background-option').forEach(opt => opt.classList.remove('selected'));
                    let customOption = document.querySelector('#individualBgGrid .background-option.custom');
                    if (!customOption) {
                        const grid = document.getElementById('individualBgGrid'), uploadOption = grid.children[1];
                        customOption = document.createElement('div');
                        customOption.className = 'background-option custom';
                        customOption.onclick = () => selectBackground('custom');
                        grid.insertBefore(customOption, uploadOption.nextSibling);
                    }
                    customOption.style.backgroundImage = `url(${e.target.result})`;
                    customOption.classList.add('selected');
                    customOption.textContent = '';
                };
                reader.readAsDataURL(file);
            }
        }

        function handleGlobalChatBgUpload(event) {
            const file = event.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    customGlobalChatBgImage = e.target.result;
                    selectedGlobalChatBg = 'custom';
                    document.querySelectorAll('#globalBgGrid .background-option').forEach(opt => opt.classList.remove('selected'));
                    let customOption = document.querySelector('#globalBgGrid .background-option.custom');
                    if (!customOption) {
                        const grid = document.getElementById('globalBgGrid'), uploadOption = grid.children[1];
                        customOption = document.createElement('div');
                        customOption.className = 'background-option custom selected';
                        customOption.onclick = () => selectGlobalChatBg('custom');
                        grid.insertBefore(customOption, uploadOption.nextSibling);
                    }
                    customOption.style.backgroundImage = `url(${e.target.result})`;
                    customOption.classList.add('selected');
                    customOption.textContent = '';
                };
                reader.readAsDataURL(file);
            }
        }

        function toggleAddMenu() { document.getElementById('addMenu').classList.toggle('show'); }
        function openAddFriend() { document.getElementById('addMenu').classList.remove('show'); document.getElementById('addFriendModal').classList.add('show'); }
        function closeAddFriendModal() {
            document.getElementById('addFriendModal').classList.remove('show');
            document.getElementById('friendNameInput').value = '';
            document.getElementById('friendRemarkInput').value = '';
            document.getElementById('friendRoleInput').value = '';
            friendAvatarImage = '';
            const previewContainer = document.getElementById('friendAvatarUpload');
            const previewText = document.getElementById('friendAvatarPreview');
            previewContainer.style.backgroundImage = '';
            previewText.textContent = '+';
        }

        async function addNewFriend() {
            const name = document.getElementById('friendNameInput').value.trim();
            if (!name) return showAlert('请填写好友昵称');
            const remark = document.getElementById('friendRemarkInput').value.trim();
            const role = document.getElementById('friendRoleInput').value.trim() || '你是一个友好的助手。';
            const newFriend = {
    id: generateUniqueId(),
    name: name,
    avatar: name.substring(0, 1),
    avatarImage: friendAvatarImage,
    remark: remark,
    role: role,
    lastMessage: '我们已经是好友了!',
    pinned: false,
    chatBackground: { type: 'default', customImage: '' },
    worldBookIds: [],
    boundFolderIds: [],
    diaryWritingUrge: 0,
    balance: Infinity,
    patAction: '',
    activeUserPersonaId: 'default_user', // <--- 核心改动就是增加了这一行！
    timestampSettings: { enabled: false, style: 'below_bubble' },
    avatarHidingSettings: { enabled: false, mode: 'both' },
    heartsVoice: { emoji: '( ´• ω •` )', thought: '...', dressing: '...', action: '...', favorability: '...' },
    turnCountSinceLastMemory: 0, 
    proactiveMessageDebt: 0,
    shoppingRecordsCache: {},
    cloneVoiceId: '',
    isOfflineMode: false, // <-- [新增] 为每个好友添加独立的线下模式开关
    offlineSettings: {
        charCount: 1000,
        openingStatementId: null,
        writingStyleId: null,
        skitId: null
        }
};
            const newId = await dbManager.set('friends', newFriend);
            newFriend.id = newId;
            friends.push(newFriend);

            // ...
updateFriendList();
document.getElementById('addMenu').classList.remove('show'); // <-- 请在这里添加这行代码
closeAddFriendModal();
showAlert('好友添加成功！');
// ...
        }
        
                        function openGroupChatModal() {
            document.getElementById('addMenu').classList.remove('show');
            const list = document.getElementById('groupChatFriendList');
            list.innerHTML = '';
            friends.filter(f => !f.isGroup).forEach(friend => {
                const item = document.createElement('div');
                item.className = 'multi-select-item';

                const avatarHtml = friend.avatarImage
                    ? `<div class="friend-avatar" style="background-image: url('${friend.avatarImage}');"></div>`
                    : `<div class="friend-avatar">${friend.avatar || friend.name.substring(0, 1)}</div>`;

                // 【【【核心修改在这里！】】】
                // 我们把 <input> 元素放到了最前面，
                // 然后是头像，最后是名字。
                item.innerHTML = `
                    <input type="checkbox" id="gc-${friend.id}" value="${friend.id}">
                    ${avatarHtml}
                    <label for="gc-${friend.id}">${friend.remark || friend.name}</label>
                `;
                list.appendChild(item);
            });
            document.getElementById('addGroupChatModal').classList.add('show');
        }

        function closeGroupChatModal() { document.getElementById('addGroupChatModal').classList.remove('show'); }
        
        async function createGroupChat() {
            const selectedMembers = [];
            document.querySelectorAll('#groupChatFriendList input:checked').forEach(checkbox => {
                selectedMembers.push(checkbox.value);
            });

            if (selectedMembers.length < 2) {
                showAlert('请至少选择2位好友。');
                return;
            }
            
            selectedMembers.push(userProfile.id);

            const memberNames = selectedMembers.map(id => {
                if (id === userProfile.id) return userProfile.name;
                const friend = friends.find(f => f.id === id);
                return friend ? (friend.remark || friend.name) : '';
            }).filter(Boolean);

            const groupName = memberNames.slice(0, 3).join('、') + (memberNames.length > 3 ? '...' : '');

            // --- ↓↓↓ 请用这个修改后的代码块替换 ↓↓↓ ---
const newGroup = {
    id: generateUniqueId(),
    name: groupName,
    avatar: '群',
    avatarImage: '', // 允许群聊有自定义头像
    isGroup: true,
    members: selectedMembers,
    lastMessage: '你已加入群聊',
    pinned: false,
    chatBackground: { type: 'default', customImage: '' },
    worldBookIds: [], // 新增：为群聊初始化世界书ID数组
    boundFolderIds: [] ,// 新增：为群聊初始化文件夹ID数组
    memorySharingEnabled: false
};
// --- ↑↑↑ 替换结束 ↑↑↑ ---
            const newId = await dbManager.set('friends', newGroup);
            newGroup.id = newId;
            friends.push(newGroup);

            updateFriendList();
            closeGroupChatModal();
            showAlert('群聊创建成功！');
        }

                        function updateFriendList() {
            const list = document.getElementById('qqMessages');
            list.innerHTML = '';

            // 【【【核心修改：全新的排序逻辑】】】
            const sortedFriends = [...friends].sort((a, b) => {
                // 规则1：如果置顶状态不同，置顶的永远排在前面
                if (a.pinned !== b.pinned) {
                    return b.pinned - a.pinned; // true(1) > false(0)，所以 b 会排在 a 前面
                }

                // 规则2：如果两个都是“非置顶”的，就按最新消息时间排序
                if (!a.pinned && !b.pinned) {
                    // 确保时间戳存在，防止老数据出错
                    const timeA = a.lastMessageTimestamp ? new Date(a.lastMessageTimestamp) : new Date(0);
                    const timeB = b.lastMessageTimestamp ? new Date(b.lastMessageTimestamp) : new Date(0);
                    return timeB - timeA; // 时间晚的（值更大）排在前面
                }

                // 规则3：如果两个都是“置顶”的，保持它们的相对位置不变
                return 0;
            });
            
            sortedFriends.forEach(friend => {
                const item = document.createElement('div');
                item.className = 'friend-item' + (friend.pinned ? ' pinned' : '');
                item.onclick = () => openChat(friend.id);
                const displayName = friend.remark || friend.name || '未知好友';
                
                let unreadBadgeHtml = '';
    // 如果这个朋友有“消息债务”，并且债务大于0，就创建红点HTML
    if (friend.proactiveMessageDebt && friend.proactiveMessageDebt > 0) {
        unreadBadgeHtml = `<div class="unread-badge">${friend.proactiveMessageDebt}</div>`;
    }
                
                let avatarHtml;
                if (friend.avatarImage) {
                    avatarHtml = `<div class="friend-avatar" style="background-image: url(${friend.avatarImage}); border: none;"></div>`;
                } else {
                    const avatarText = friend.avatar || (friend.name ? friend.name.substring(0, 1) : '?');
                    avatarHtml = `<div class="friend-avatar">${avatarText}</div>`;
                }
                
                let lastMessageContent = friend.lastMessage || '';
                if(friend.lastMessageContentType === 'image') lastMessageContent = '[图片]';
                if(friend.lastMessageContentType === 'emoji') lastMessageContent = '[表情]';
                if(friend.lastMessageContentType === 'voice') lastMessageContent = '[语音]';
                if(friend.lastMessageContentType === 'listen_invite') lastMessageContent = '[一起听歌]';
                if(friend.lastMessageContentType === 'transfer_request') lastMessageContent = '[转账]';
                if(friend.lastMessageContentType === 'transfer_accepted') lastMessageContent = '[转账]';
                if(friend.lastMessageContentType === 'pat_pat') lastMessageContent = '[拍一拍]';
                if(friend.lastMessageContentType === 'location') lastMessageContent = '[位置]';
                if(friend.lastMessageContentType === 'voice_call') lastMessageContent = '[语音通话]';

                item.innerHTML = `
    ${avatarHtml}
    <div class="friend-info">
        <div class="friend-name">${displayName}</div>
        <div class="friend-message">${lastMessageContent}</div>
    </div>
    ${unreadBadgeHtml} 
`;
list.appendChild(item);
});
        }

        function switchQqTab(tab) {
    document.getElementById('addMenu').classList.remove('show');

    document.querySelectorAll('.qq-tab').forEach(t => t.classList.remove('active'));
    document.querySelector(`.qq-tab[onclick="switchQqTab('${tab}')"]`)?.classList.add('active');

    const views = ['qqMessages', 'qqContacts', 'qqChannels', 'qqActivity', 'qqProfile'];
    views.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });

    const navTitle = document.querySelector('#qqApp .nav-bar .nav-title');
    const addBtn = document.getElementById('addMenuBtn');
    const avatarBtn = document.getElementById('qqTopAvatarBtn');
    const titles = { messages: '消息', contacts: '联系人', channels: '频道', activity: '动态', profile: '我的资料' };

    const activeView = {
        messages: 'qqMessages',
        contacts: 'qqContacts',
        channels: 'qqChannels',
        activity: 'qqActivity',
        profile: 'qqProfile'
    }[tab] || 'qqMessages';
    const activeEl = document.getElementById(activeView);
    if (activeEl) activeEl.style.display = 'block';

    if (tab === 'contacts') renderQqContacts();
    if (tab === 'channels') renderQqChannels();
    if (tab === 'profile') updateWalletDisplay();
    updateQqTopAvatar();

    // + 只在联系人页显示；消息页已移除
    if (addBtn) addBtn.style.display = (tab === 'contacts') ? 'block' : 'none';
    // 头像入口在消息 / 频道 / 动态页显示
    if (avatarBtn) avatarBtn.style.display = ['messages', 'channels', 'activity'].includes(tab) ? 'flex' : 'none';
    if (navTitle) navTitle.textContent = titles[tab] || '消息';
}

function updateQqTopAvatar() {
    const el = document.getElementById('qqTopAvatar');
    if (!el) return;
    if (typeof userProfile !== 'undefined' && userProfile.avatarImage) {
        el.style.backgroundImage = `url(${userProfile.avatarImage})`;
        el.style.backgroundSize = 'cover';
        el.style.backgroundPosition = 'center';
        el.textContent = '';
    } else {
        el.style.backgroundImage = '';
        const name = (typeof userProfile !== 'undefined' && userProfile.name) ? userProfile.name : '我';
        el.textContent = name.substring(0, 1);
    }
}

// ===== QQ 联系人：分组 / 置顶 =====
const QQ_CONTACT_GROUPS_KEY = 'ovoii_qq_contact_groups';
const QQ_CHANNELS_KEY = 'ovoii_qq_channels';
let qqContactGroups = ['未分组', '家人', '朋友', '恋人'];
let qqContactFilter = 'all';
let qqChannels = [
    { id: 'roleplay', name: '语C角色扮演', desc: '和角色一起进入故事现场', icon: 'ri-theater-line', custom: false },
    { id: 'ai-room', name: 'AI聊天室', desc: '多人共创的 AI 对话空间', icon: 'ri-robot-line', custom: false },
    { id: 'hobby', name: '同好社区', desc: '分享设定、壁纸与日常', icon: 'ri-compass-discover-line', custom: false }
];

function qqHtml(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function qqJsArg(value) {
    return JSON.stringify(String(value == null ? '' : value)).replace(/"/g, '&quot;');
}

function loadQqSocialData() {
    try {
        const savedGroups = JSON.parse(localStorage.getItem(QQ_CONTACT_GROUPS_KEY) || 'null');
        if (Array.isArray(savedGroups) && savedGroups.length) qqContactGroups = savedGroups;
    } catch (e) {}
    try {
        const savedChannels = JSON.parse(localStorage.getItem(QQ_CHANNELS_KEY) || 'null');
        if (Array.isArray(savedChannels)) qqChannels = savedChannels;
    } catch (e) {}
}

function saveQqContactGroups() {
    try { localStorage.setItem(QQ_CONTACT_GROUPS_KEY, JSON.stringify(qqContactGroups)); } catch (e) {}
}

function saveQqChannels() {
    try { localStorage.setItem(QQ_CHANNELS_KEY, JSON.stringify(qqChannels)); } catch (e) {}
}

function setQqContactFilter(filter) {
    qqContactFilter = filter || 'all';
    renderQqContacts();
}

function addQqContactGroup() {
    const name = (prompt('请输入新的联系人分组名称：') || '').trim();
    if (!name) return;
    if (qqContactGroups.includes(name)) { showAlert('该分组已存在。'); return; }
    qqContactGroups.push(name);
    saveQqContactGroups();
    qqContactFilter = name;
    renderQqContacts();
    showAlert('分组已创建。');
}

function setQqContactGroup(friendId, groupName) {
    const friend = (typeof friends !== 'undefined' ? friends : []).find(f => f.id == friendId);
    if (!friend) return;
    friend.contactGroup = groupName;
    renderQqContacts();
    if (typeof saveData === 'function') saveData();
}

function toggleQqContactPin(friendId) {
    const friend = (typeof friends !== 'undefined' ? friends : []).find(f => f.id == friendId);
    if (!friend) return;
    friend.pinned = !friend.pinned;
    if (typeof updateFriendList === 'function') updateFriendList();
    renderQqContacts();
    if (typeof saveData === 'function') saveData();
    showAlert(friend.pinned ? '已置顶' : '已取消置顶');
}

function renderQqContacts() {
    const list = document.getElementById('qqContactList');
    const filters = document.getElementById('qqContactGroupFilters');
    if (!list || !filters) return;
    loadQqSocialData();

    const allFriends = (typeof friends !== 'undefined' ? friends : []);
    const groupSet = Array.from(new Set(qqContactGroups.concat(
        allFriends.map(f => f.contactGroup).filter(Boolean)
    )));

    const filterItems = [{ key: 'all', label: '全部' }, { key: 'pinned', label: '置顶' }]
        .concat(groupSet.map(g => ({ key: g, label: g })));
    filters.innerHTML = filterItems.map(item =>
        `<button class="qq-contact-filter ${qqContactFilter === item.key ? 'active' : ''}" onclick="setQqContactFilter(${qqJsArg(item.key)})">${qqHtml(item.label)}</button>`
    ).join('');

    const pinned = allFriends.filter(f => f.pinned);
    let sections = [];
    if (qqContactFilter === 'all') {
        sections.push({ label: '置顶', items: pinned });
        groupSet.forEach(group => {
            sections.push({
                label: group,
                items: allFriends.filter(f => !f.pinned && (f.contactGroup || '未分组') === group)
            });
        });
    } else if (qqContactFilter === 'pinned') {
        sections = [{ label: '置顶', items: pinned }];
    } else {
        sections = [{ label: qqContactFilter, items: allFriends.filter(f => !f.pinned && (f.contactGroup || '未分组') === qqContactFilter) }];
    }

    let html = '';
    sections.forEach(section => {
        if (!section.items.length) return;
        html += `<div class="qq-contact-section-title">${qqHtml(section.label)} · ${section.items.length}</div>`;
        section.items.forEach(friend => {
            const avatar = friend.avatarImage
                ? `<div class="friend-avatar" style="background-image:url(${qqHtml(friend.avatarImage)});border:none;"></div>`
                : `<div class="friend-avatar">${qqHtml(friend.avatar || (friend.name || '?').substring(0, 1))}</div>`;
            const group = friend.contactGroup || '未分组';
            const options = groupSet.map(g => `<option value="${qqHtml(g)}"${g === group ? ' selected' : ''}>${qqHtml(g)}</option>`).join('');
            html += `<div class="qq-contact-row" onclick="openChat(${qqJsArg(friend.id)})">
                ${avatar}
                <div class="friend-info">
                    <div class="friend-name">${qqHtml(friend.remark || friend.name || '未知好友')}</div>
                    <div class="friend-message">${qqHtml(group)}</div>
                </div>
                <select class="qq-contact-group-select" onclick="event.stopPropagation()" onchange="setQqContactGroup(${qqJsArg(friend.id)}, this.value)">${options}</select>
                <button class="qq-contact-pin ${friend.pinned ? 'active' : ''}" onclick="event.stopPropagation(); toggleQqContactPin(${qqJsArg(friend.id)})">${friend.pinned ? '取消置顶' : '置顶'}</button>
            </div>`;
        });
    });
    list.innerHTML = html || '<div style="padding:28px; text-align:center; color:#999;">暂无联系人</div>';
}

// ===== QQ 频道 / 社区 =====
function addQqChannel() {
    const name = (prompt('请输入频道名称：') || '').trim();
    if (!name) return;
    const desc = (prompt('请输入频道简介：', '和同好一起聊天') || '').trim();
    qqChannels.push({
        id: 'custom-' + Date.now(),
        name: name,
        desc: desc || '自定义频道',
        icon: 'ri-group-line',
        custom: true
    });
    saveQqChannels();
    renderQqChannels();
    showAlert('频道已创建。');
}

function openQqChannel(channelId) {
    const channel = qqChannels.find(c => c.id == channelId);
    if (!channel) return;
    const detail = document.getElementById('qqChannelDetail');
    if (!detail) return;
    detail.style.display = 'block';
    detail.innerHTML = `
        <div class="form-group-row"><label class="form-label"><i class="${qqHtml(channel.icon)}" style="font-size:22px;"></i> ${qqHtml(channel.name)}</label></div>
        <div style="padding:0 16px 16px; color:#666; font-size:13px;">${qqHtml(channel.desc)}</div>
        <div class="form-group-row clickable" onclick="openGroupChatModal()"><label class="form-label"><i class="ri-chat-3-line" style="font-size:20px;"></i> 发起频道群聊</label><div class="form-value-display"><i class="ri-arrow-right-s-line"></i></div></div>
        ${channel.custom ? `<div class="form-group-row clickable" onclick="deleteQqChannel(${qqJsArg(channel.id)})"><label class="form-label" style="color:#f04b4b;"><i class="ri-delete-bin-line" style="font-size:20px;"></i> 删除频道</label></div>` : ''}
    `;
}

function deleteQqChannel(channelId) {
    showConfirm('确定删除这个频道吗？', confirmed => {
        if (!confirmed) return;
        qqChannels = qqChannels.filter(c => c.id != channelId);
        saveQqChannels();
        const detail = document.getElementById('qqChannelDetail');
        if (detail) { detail.style.display = 'none'; detail.innerHTML = ''; }
        renderQqChannels();
    });
}

function renderQqChannels() {
    const list = document.getElementById('qqChannelList');
    if (!list) return;
    loadQqSocialData();
    list.innerHTML = qqChannels.map(channel => `
        <div class="form-card qq-channel-card" onclick="openQqChannel(${qqJsArg(channel.id)})">
            <div class="qq-channel-icon"><i class="${qqHtml(channel.icon)}"></i></div>
            <div class="qq-channel-info">
                <div class="qq-channel-name">${qqHtml(channel.name)}</div>
                <div class="qq-channel-desc">${qqHtml(channel.desc)}</div>
            </div>
            <i class="ri-arrow-right-s-line" style="color:#ccc;"></i>
        </div>
    `).join('');
}

loadQqSocialData();


        // ↓↓↓ 请从这里开始复制，完整替换旧的 openChat 函数 ↓↓↓
function openChat(friendId) {
    const friend = friends.find(f => f.id === friendId);
    if (!friend) return;
    if (friend.isOfflineMode) {
        // 如果这个好友之前是线下模式，进来时自动把全局开关打开（默认为悬浮球模式）
        currentOfflineMode = 'float';
    } else {
        // 如果是普通好友，强制把全局开关关掉，防止串台
        currentOfflineMode = 'none';
    }
   
    const chatScreen = document.getElementById('chatScreen');
    // 1. 先清除之前可能残留的所有隐藏头像样式
    chatScreen.classList.remove('hide-avatars-both', 'hide-avatars-received', 'hide-avatars-sent');

    // 2. 检查当前好友的设置
    if (friend.avatarHidingSettings && friend.avatarHidingSettings.enabled) {
        // 3. 如果开启了隐藏，就根据模式添加对应的CSS类
        const modeClass = 'hide-avatars-' + friend.avatarHidingSettings.mode;
        chatScreen.classList.add(modeClass);
    }
    if (friend.proactiveMessageDebt > 0) {
        // 如果有“消息债务”，就先让AI生成消息，而不是直接渲染旧消息
        generateMissedMessages(friendId);
    } else {
        // 如果没有“债务”，才执行原来的渲染逻辑
        renderInitialMessages();
    }

    currentChatFriendId = friend.id;
    setActivePage('chatScreen');
   applyAppearanceForChat(friend.id);
    // ↓↓↓ 从这里开始修改 ↓↓↓
// 【核心修复】只有在没有“消息债务”时，才立即设置标题。
// 如果有债务，标题的控制权就交给 generateMissedMessages 函数。
if (!friend.proactiveMessageDebt || friend.proactiveMessageDebt <= 0) {
    const chatTitle = friend.isGroup ? `${friend.name} (${friend.members.length})` : (friend.remark || friend.name);
    document.getElementById('chatTitle').textContent = chatTitle;
}
// ↑↑↑ 修改到这里结束 ↑↑↑

    
    // --- 【修复结束】 ---
        // --- 【【【新增代码：控制线下模式入口的显示】】】 ---
    const offlineModeButton = document.querySelector('.function-item[onclick="toggleOfflineMode()"]');
    if (offlineModeButton) {
        if (friend.isGroup) {
            // 如果是群聊，隐藏按钮
            offlineModeButton.style.display = 'none';
        } else {
            // 如果是私聊，显示按钮
            offlineModeButton.style.display = 'flex';
        }
    }
    // --- 【【【新增结束】】】 ---
    
    // --- 【核心修改】: 我们现在获取的是按钮的容器，而不是按钮本身 ---
    const heartsVoiceBtn = document.getElementById('navBarHeartsVoiceButton');
    if(heartsVoiceBtn) {
        heartsVoiceBtn.style.display = friend.isGroup ? 'none' : 'flex';
    }
    
    const functionMenu = document.getElementById('chatFunctions').querySelector('.function-menu');
    const listenTogetherButton = functionMenu.querySelector('.function-item[onclick="openListenTogether()"]');
    let redEnvelopeButton = functionMenu.querySelector('.function-item[onclick="openRedEnvelopeModal()"]');
    let pollButton = functionMenu.querySelector('.function-item[onclick="openPollModal()"]');

// 在 chatFunctions 的 function-menu 里动态添加
let videoCallButton = functionMenu.querySelector('.function-item[onclick="startVideoCallWrapper()"]');
if (!videoCallButton) {
    videoCallButton = document.createElement('div');
    videoCallButton.className = 'function-item';
    videoCallButton.setAttribute('onclick', 'startVideoCallWrapper()');
    videoCallButton.innerHTML = `<div class="function-icon"><i class="ri-vidicon-line"></i></div><div class="function-label">视频通话</div>`;
    
    // 插入到语音通话按钮后面，或者直接 append
    const voiceBtn = functionMenu.querySelector('.function-item[onclick="startVoiceCall()"]');
    if (voiceBtn) {
        voiceBtn.insertAdjacentElement('afterend', videoCallButton);
    } else {
        functionMenu.appendChild(videoCallButton);
    }
}
// 私聊显示，群聊隐藏
videoCallButton.style.display = friend.isGroup ? 'none' : 'flex';

// ... 在 openChat 函数内部 ...

// --- [新增] 动态添加“主页”按钮 ---
    let profileButton = functionMenu.querySelector('.function-item[id="btn-chat-profile"]');
    
    // 如果按钮不存在，才创建
    if (!profileButton) {
        profileButton = document.createElement('div');
        profileButton.className = 'function-item';
        profileButton.id = 'btn-chat-profile'; // 给个ID防止重复
        
        // 绑定点击事件：打开资料页 + 关闭菜单
        profileButton.onclick = function() {
            openQQProfile(currentChatFriendId);
            hideFunctionMenus();
        };
        
        profileButton.innerHTML = `<div class="function-icon"><i class="ri-account-box-line"></i></div><div class="function-label">主页</div>`;
        
        // 将按钮插入到“视频通话”按钮的后面
        // 如果 videoCallButton 还没创建成功，就直接放到最后
        if (videoCallButton && videoCallButton.parentNode) {
            videoCallButton.insertAdjacentElement('afterend', profileButton);
        } else {
            functionMenu.appendChild(profileButton);
        }
    }

    // 仅在私聊显示，群聊隐藏
    profileButton.style.display = friend.isGroup ? 'none' : 'flex';

    // --- [修改版] 动态添加礼物按钮 (颜色统一，位置在最后) ---
    let giftButton = functionMenu.querySelector('.function-item[onclick="openGiftInputModal()"]');
    
    // 如果按钮不存在，才创建
    if (!giftButton) {
        giftButton = document.createElement('div');
        giftButton.className = 'function-item';
        giftButton.setAttribute('onclick', 'openGiftInputModal()');
        
        // 【修改点1】：移除了 style="color: #ff69b4;"，图标会自动继承默认灰色
        giftButton.innerHTML = `<div class="function-icon"><i class="ri-gift-line"></i></div><div class="function-label">礼物</div>`;
        
        // 【修改点2】：直接 appendChild，这样它就会排在所有按钮的最后面
        functionMenu.appendChild(giftButton);
    }

    // 仅在私聊显示
    giftButton.style.display = friend.isGroup ? 'none' : 'flex';

    if (friend.isGroup) {
        // 如果是群聊
        if (listenTogetherButton) listenTogetherButton.style.display = 'none'; 
        
        // 红包按钮逻辑
        if (!redEnvelopeButton) {
            redEnvelopeButton = document.createElement('div');
            redEnvelopeButton.className = 'function-item';
            redEnvelopeButton.setAttribute('onclick', 'openRedEnvelopeModal()');
            redEnvelopeButton.innerHTML = `<div class="function-icon"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M20 4H4c-1.11 0-2 .89-2 2v12c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2zm-1 14H5c-.55 0-1-.45-1-1V7c0-.55.45-1 1-1h14c.55 0 1 .45 1 1v10c0 .55-.45 1-1 1zm-8-2h2v-4h4v-2h-4V8h-2v4H7v2h4v4z"/></svg></div><div class="function-label">红包</div>`;
            const locationButton = functionMenu.querySelector('.function-item[onclick="openLocationModal()"]');
            if (locationButton) {
                functionMenu.insertBefore(redEnvelopeButton, locationButton);
            } else {
                functionMenu.appendChild(redEnvelopeButton);
            }
        }
        // 【安全检查】确保按钮存在后再操作
        if (redEnvelopeButton) redEnvelopeButton.style.display = 'flex';

        // 投票按钮逻辑
        if (!pollButton) {
            pollButton = document.createElement('div');
            pollButton.className = 'function-item';
            pollButton.setAttribute('onclick', 'openPollModal()');
            pollButton.innerHTML = `<div class="function-icon"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9v-4h2v4zm4 0h-2v-2h2v2zm0-4h-2V7h2v5z"/></svg></div><div class="function-label">投票</div>`;
            const transferButton = functionMenu.querySelector('.function-item[onclick="openTransferModal()"]');
            if (transferButton) {
                 transferButton.insertAdjacentElement('afterend', pollButton);
            } else {
                functionMenu.appendChild(pollButton);
            }
        }
        // 【安全检查】确保按钮存在后再操作
        if (pollButton) pollButton.style.display = 'flex';

    } else {
        // 如果是私聊
        if (listenTogetherButton) listenTogetherButton.style.display = 'flex';
        // 【安全检查】确保按钮存在后再操作
        if (redEnvelopeButton) redEnvelopeButton.style.display = 'none';
        // 【安全检查】确保按钮存在后再操作
        if (pollButton) pollButton.style.display = 'none';
    }

// 【新增】检查该好友是否开启了悬浮球模式
const floatBall = document.getElementById('offlineFloatBall');
if (friend.isOfflineMode && currentOfflineMode === 'float') {
    floatBall.style.display = 'flex';
} else {
    floatBall.style.display = 'none';
}

    renderInitialMessages();
    document.getElementById('chatMessages').onscroll = handleChatScroll;
    updateBlockedInputUI(); 
}
// ↑↑↑ 请在这里结束复制 ---
        
        // --- 这是【修改后】的代码，请用它来替换 ---

function getAvatarHtml(sender) {
    if (!sender) return `<div class="chat-avatar">?</div>`;
    
    const name = sender.name || '';
    const avatarImage = sender.avatarImage || '';
    const avatarText = sender.avatar || (name ? name.substring(0, 1) : '?');
    
    // 【核心修改】添加 onclick 事件，调用 openQQProfile
    // 如果 sender 是用户自己，点击无反应或去设置页（这里设为无反应）
    const clickAttr = (sender.id === userProfile.id) ? '' : `onclick="openQQProfile('${sender.id}'); event.stopPropagation();"`;
    const cursorStyle = (sender.id === userProfile.id) ? '' : 'cursor: pointer;';

    return avatarImage 
        ? `<div class="chat-avatar" data-sender-id="${sender.id}" style="background-image: url('${avatarImage}'); ${cursorStyle}" ${clickAttr}></div>` 
        : `<div class="chat-avatar" data-sender-id="${sender.id}" style="${cursorStyle}" ${clickAttr}>${avatarText}</div>`;
}

        async function handlePatPat(targetId) {
     const friend = friends.find(f => f.id === currentChatFriendId);
     if(!friend) return;

     // 找到被拍的对象（通常是好友）
     const target = targetId === userProfile.id ? userProfile : friends.find(f => f.id === targetId);
     if(!target) return;

     // 【核心修改】
     // 这里的逻辑改为：读取 target (被拍者) 的设置
     // 即：我拍好友，就显示好友设置里的后缀
     const content = `你拍了拍"${target.name}"${target.patAction || ''}`;
     
     const patMessage = await saveChatMessage(currentChatFriendId, 'sent', content, '', null, 'pat_pat');
     addPatPatMessageToDOM(patMessage);
}

        // [修改版] 渲染拍一拍消息
function addPatPatMessageToDOM(msg) {
    const container = document.getElementById('chatMessages');
    const patDiv = document.createElement('div');
    patDiv.className = 'pat-pat-message';
    
    // 创建内部内容元素
    const contentDiv = document.createElement('div');
    contentDiv.className = 'pat-pat-content';
    contentDiv.textContent = msg.content;

    // 【新增】绑定长按事件
    attachSpecialMessageListeners(contentDiv, msg.id);

    patDiv.appendChild(contentDiv);
    container.appendChild(patDiv);
    container.scrollTop = container.scrollHeight;
    return patDiv; // 返回元素以便后续操作
}
        
        function toggleVoiceText(messageId) {
            const textEl = document.getElementById(`voice-text-${messageId}`);
            if (textEl) {
                textEl.style.display = textEl.style.display === 'block' ? 'none' : 'block';
            }
        }

        function addMessageToDOM(msg, friendOrGroup, containerId = 'chatMessages') {
        if (msg.contentType === 'voice_call_dialogue' || msg.contentType === 'video_call_dialogue') {
        return; // 如果是通话记录，就直接跳过，不显示在主界面
    }
    if (!msg || !msg.id) {
        console.error("addMessageToDOM called with invalid msgData:", msg);
        return null; 
    }

    const container = document.getElementById(containerId);
    if (!container) return null;

if (msg.contentType === 'system_tip') {
        // 【核心修改】通过内容前缀来判断
        // 只有以 "[系统通知" 开头的消息（这是我们在 broadcastUserActivity 里加的前缀）才隐藏
        if (msg.content && msg.content.startsWith('[系统通知')) {
            return null; // 隐藏广播消息
        }

        // --- 下面是原来的代码，保持不变，用于显示“通话结束”、“领取红包”等正常提示 ---
        // (之前用来拦截 payment_request 等的代码也可以保留在这里)
        if (
            msg.content.includes('payment_request') || 
            (msg.content.includes('{') && msg.content.includes('}')) ||
            msg.content.includes('用户将自己在商店购买')
        ) {
            return null;
        }

        const tipDiv = document.createElement('div');
        tipDiv.className = 'system-message-tip';
        tipDiv.textContent = msg.content;
        attachSpecialMessageListeners(tipDiv, msg.id);

        container.appendChild(tipDiv);
        container.scrollTop = container.scrollHeight;
        return tipDiv;
    }

       

    if (msg.contentType === 'pat_pat') {
        return addPatPatMessageToDOM(msg);
    }

    if (msg.recalled) {
        const recallDiv = document.createElement('div');
        recallDiv.className = 'recall-message';
        let recallHTML = (msg.type === 'sent')
            ? `<div class="recall-content">你撤回了一条消息</div>`
            : `<div class="recall-content" onclick="showRecalledMessage('${msg.id}')">对方撤回了一条消息</div>`;
        recallDiv.innerHTML = recallHTML;
        
        // 【新增】找到内部的内容框，绑定长按事件
        // 注意：我们需要等待 innerHTML 渲染完成后获取子元素
        const contentEl = recallDiv.querySelector('.recall-content');
        if (contentEl) {
            attachSpecialMessageListeners(contentEl, msg.id);
        }

        container.appendChild(recallDiv);
        return recallDiv;
    }

    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${msg.type}`;
    msgDiv.setAttribute('data-message-id', msg.id);
    // 【新增】如果是接收的消息且对方在黑名单，添加特殊类名
    if (msg.isBlockedMsg) {
    msgDiv.classList.add('is-blocked');
}
    // ▼▼▼ 请用这个【最终兼容版】的代码块，替换之前那个无法运行的版本 ▼▼▼

// 1. 先安全地检查 friendOrGroup 对象和它的 timestampSettings 属性是否存在
if (friendOrGroup && friendOrGroup.timestampSettings) {
    
    // 2. 如果存在，我们再读取它的值
    const timestampSettings = friendOrGroup.timestampSettings;

    // 3. 然后进行后续的判断，这里的逻辑和之前完全一样
    if (timestampSettings.enabled && timestampSettings.style === 'below_avatar' && timestampSettings.showSeconds) {
        msgDiv.classList.add('avatar-timestamp-seconds-active');
    }
}

// ▲▲▲ 替换到此结束 ▲▲▲
    // ↓↓↓ 请用这个新的代码块，替换旧的 if (msg.type === 'sent') { ... } 代码块 ↓↓↓

let sender = null;

if (msg.type === 'sent') {
        // 1. 先找到当前聊天的好友/群聊对象
        const currentChatTarget = friends.find(f => f.id === currentChatFriendId);
        
        // 2. 找到基础人设
        const activePersonaId = currentChatTarget ? currentChatTarget.activeUserPersonaId : 'default_user';
        const activePersona = userPersonas.find(p => p.id === activePersonaId) || userProfile;
        
        // 3. 【核心修改】创建一个临时对象作为发送者
        // 默认使用人设信息
        sender = { ...activePersona };

        // 4. 【关键】如果当前聊天对象(currentChatTarget)里保存了 userAvatarImage
        // 就强行覆盖掉 sender 的 avatarImage
        if (currentChatTarget && currentChatTarget.userAvatarImage) {
            sender.avatarImage = currentChatTarget.userAvatarImage;
        }
     
    
} else if (friendOrGroup && friendOrGroup.isGroup) {
    sender = friends.find(f => f.id === msg.senderId);
} else {
    sender = friendOrGroup;
}

// ↑↑↑ 替换到这里结束 ↑↑↑

    if (!sender) sender = { name: '未知', avatar: '?' };

// ▼▼▼ 步骤1：在这里粘贴 ▼▼▼

let timestampHTML = '';

let readReceiptHTML = '';

const timestampSettings = friendOrGroup.timestampSettings;
if (timestampSettings && timestampSettings.enabled) {
    const time = new Date(msg.timestamp);
    
    // 核心修改：根据 showSeconds 的状态，决定时间格式
    const timeFormatOptions = timestampSettings.showSeconds
        ? { hour: '2-digit', minute: '2-digit', second: '2-digit' } // 例如: 08:12:34
        : { hour: '2-digit', minute: '2-digit' };                  // 例如: 08:12

    timestampHTML = `<div class="message-timestamp">${time.toLocaleTimeString('zh-CN', timeFormatOptions)}</div>`;
}

// ...生成 timestampHTML 的代码块...

// ▼▼▼ 在下方新增这个代码块 ▼▼▼
// 仅当“已读”开关开启，并且是用户发送的消息时，才生成“已读”HTML

// 只要“已读”开关开启，就为双方的消息生成“已读”HTML
if (friendOrGroup && friendOrGroup.readReceiptSettings && friendOrGroup.readReceiptSettings.enabled) {
    // (可选优化) 系统提示消息不显示“已读”
    if (msg.contentType !== 'system_tip') {
        readReceiptHTML = `<div class="message-timestamp">已读</div>`;
    }
}

// ▲▲▲ 添加到此结束 ▲▲▲

    let contentHTML;
    
    const hasImage = msg.contentType === 'image';
    const hasGroupRedEnvelope = msg.contentType === 'group_red_envelope';
    const hasPoll = msg.contentType === 'poll';
    const hasEmoji = msg.contentType === 'emoji';
    const hasVoice = msg.contentType === 'voice';
    const hasLocation = msg.contentType === 'location';
    const hasVoiceCallEnd = msg.contentType === 'voice_call';
    const hasHtmlCard = msg.contentType === 'html_card';
const hasFamilyCard = msg.contentType === 'family_card';

    // ↓↓↓ 3.3 修改 addMessageToDOM 中的红包卡片逻辑 ↓↓↓
    if (hasGroupRedEnvelope) {
        const data = JSON.parse(msg.content);
        const isOpened = data.claimedBy.length >= data.totalCount;
        // --- 核心修改：onclick事件从 openRedEnvelopeDetails 改为 handleRedEnvelopeClick ---
        contentHTML = `
        <div class="red-envelope-card ${isOpened ? 'opened' : ''}" onclick="handleRedEnvelopeClick('${msg.id}')">
            <div class="red-envelope-card-body">
                <svg class="red-envelope-icon" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg"><path d="M864 128H160c-17.673 0-32 14.327-32 32v696c0 17.673 14.327 32 32 32h704c17.673 0 32-14.327 32-32V160c0-17.673-14.327-32-32-32z m-32 728H192V192h640v664z" fill="#FFFFFF" /><path d="M512 448c-35.346 0-64 28.654-64 64s28.654 64 64 64 64-28.654 64-64-28.654-64-64-64z m0 96c-17.673 0-32-14.327-32-32s14.327-32 32-32 32 14.327 32 32-14.327 32-32 32z" fill="#FFFFFF" /><path d="M512 640C333.172 640 224 531.42 224 512c0-19.42 12.58-32 32-32s32 12.58 32 32c0 8.58 87.172 80 224 80s224-71.42 224-80c0-19.42 12.58-32 32-32s32 12.58 32 32c0 19.42-110.051 128-224 128z" fill="#FFFFFF" /></svg>
                <div class="red-envelope-info">
                    <div class="red-envelope-remark">${data.remark}</div>
                    <div class="red-envelope-status-text">${isOpened ? '红包已被领完' : '领取红包'}</div>
                </div>
            </div>
            <div class="red-envelope-footer">QQ红包</div>
        </div>
        `;
        
        } else if (hasPoll) {
    const pollData = JSON.parse(msg.content);
    // 为每个选项生成HTML
    const optionsHtml = pollData.options.map((option, index) => {
        // 为每个投票者生成头像HTML
        const votersHtml = option.votes.map(voterId => {
            const voter = getAuthorById(voterId);
            return voter.avatarImage 
                ? `<div class="poll-voter-avatar" style="background-image: url(${voter.avatarImage})"></div>`
                : `<div class="poll-voter-avatar">${voter.avatar}</div>`;
        }).join('');

        return `
            <div class="poll-option-item">
                <span class="poll-option-text">${index + 1}. ${option.text}</span>
                <div class="poll-voters-line">${votersHtml}</div>
            </div>
        `;
    }).join('');

    contentHTML = `
        <div class="poll-card" id="poll-${pollData.id}">
            <div class="poll-card-header">
                <div class="poll-card-title">${pollData.title}</div>
                <div class="poll-card-subtitle">${pollData.voterCount || 0}人已参与</div>
            </div>
            <div class="poll-card-options">${optionsHtml}</div>
        </div>
    `;
        
   

} else if (hasVoice) {
    const textLength = msg.content.length;
    const duration = Math.max(1, Math.min(60, Math.round(textLength / 4)));
    const barWidth = Math.max(80, Math.min(220, 80 + textLength * 2.5));

    // 核心修改：播放图标现在是一个按钮，点击后调用播放函数
    // ▼▼▼ 请用这个最终修正版，完整替换旧的 playIconSVG 定义 ▼▼▼

const playIconSVG = `
    <svg id="play-icon-${msg.id}" viewBox="0 0 24 24">
        <path d="M1 9l2 2c4.97-4.97 13.03-4.97 18 0l2-2C16.93 2.93 7.08 2.93 1 9zm8 8l3 3 3-3c-1.65-1.66-4.34-1.66-6 0zm-4-4l2 2c2.76-2.76 7.24-2.76 10 0l2-2C15.14 9.14 8.87 9.14 5 13z" opacity="0.8"/>
    </svg>
`;

// ▲▲▲ 替换到此结束 ▲▲▲

    const sentContent = `<span class="voice-duration">${duration}"</span><div class="voice-play-icon">${playIconSVG}</div>`;
const receivedContent = `<div class="voice-play-icon">${playIconSVG}</div><span class="voice-duration">${duration}"</span>`;

contentHTML = `
    <div class="message-body">
        ${(friendOrGroup.isGroup && msg.type === 'received') ? `<div class="message-sender-name">${sender.name}</div>` : ''}
        
        <!-- 新增的包裹容器，让语音条和加载圈在同一行 -->
        <div style="display: flex; align-items: center; gap: 8px;">

            <!-- 这是原来的语音条 -->
            <div class="voice-message-bar" style="width: ${barWidth}px;" onclick="toggleVoiceTextAndPlay('${msg.id}')">
               ${msg.type === 'sent' ? sentContent : receivedContent}
            </div>
            
            <!-- 这是移到外面的加载圆圈 -->
            <div class="loading-spinner" id="spinner-${msg.id}" style="display: none; width: 20px; height: 20px; border-width: 2px; border-top-color: var(--text-color);"></div>

        </div> 
        
        <div class="voice-text-content" id="voice-text-${msg.id}" style="display: none;">${msg.content.replace(/\n/g, '<br>')}</div>
    </div>`;
            } else if (msg.contentType === 'listen_invite') {
            content = `(用户向你发起了“一起听歌”的邀请，这是一个特殊操作卡片，你必须对此作出回应。)`;
                 const cardTitle = msg.type === 'sent' ? '你发起了听歌邀请' : `${sender.name}邀请你一起听歌`;
                 contentHTML = `
                    <div class="invite-card">
                        <div class="invite-card-title">${cardTitle}</div>
                        <div class="invite-card-body">
                           <div class="invite-card-icon-container">
                                <svg viewBox="0 0 24 24"><path d="M12,3V13.55A4,4 0 0,0 10,13A4,4 0 0,0 6,17A4,4 0 0,0 10,21A4,4 0 0,0 14,17V7H18V3H12Z" /></svg>
                           </div>
                           <span>一起听歌</span>
                        </div>
                        <div class="invite-card-footer">点击加入</div>
                    </div>`;
            } else if (msg.contentType === 'listen_accept') {
            const senderName = msg.type === 'sent' ? friend.name : userProfile.name;
                        content = `(${senderName} ${msg.type === 'sent' ? '向你发送了' : '接受了'} “一起听歌”邀请)`;
                 const cardTitle = `"${sender.name}"已加入`;
                 contentHTML = `
                    <div class="accept-card">
                         <div class="accept-card-body">${cardTitle}，一起享受音乐吧</div>
                         <div class="accept-card-footer">一起听歌</div>
                    </div>`;
            } else if (msg.contentType === 'pat_pat') { // *** 新增此块 ***
                        // msg.content 已经包含了拍一拍的具体描述
                        content = `(检测到一次“拍一拍”操作: ${msg.content})`;
                    } else if (msg.contentType === 'voice_call') { // *** 新增此块 ***
                        // msg.content 对于 voice_call 包含了通话时长
                        content = `(检测到一次语音通话记录。通话时长: ${msg.content})`;
                    } else if (msg.contentType === 'transfer_request') {
                const transferData = JSON.parse(msg.content);
                const isReceived = msg.transfer_status === 'received';
                // 如果是收到且未领取的转账，点击触发 openTransferActionModal
const clickHandler = (msg.type === 'received' && !isReceived) ? `onclick="openTransferActionModal('${msg.id}')"` : '';
                const disabledClass = isReceived ? 'disabled' : '';
                const remarkText = transferData.remark || (msg.type === 'sent' ? '转账给' + friendOrGroup.name : 'QQ转账');
                let footerText = '';
                if(isReceived) {
                    footerText = '已被接收';
                } else {
                    footerText = msg.type === 'sent' ? '待对方接收' : '待接收';
                }
                const amount = parseFloat(transferData.amount).toFixed(2);
                contentHTML = `
                    <div class="transfer-card ${disabledClass}" ${clickHandler}>
                        <div class="transfer-card-body">
                            <div class="transfer-card-icon-container">
                                <svg viewBox="0 0 24 24"><path d="M20 4H4c-1.11 0-2 .89-2 2v12c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2zm-1 14H5c-.55 0-1-.45-1-1V7c0-.55.45-1 1-1h14c.55 0 1 .45 1 1v10c0 .55-.45 1-1 1zm-8-2h2v-4h4v-2h-4V8h-2v4H7v2h4v4z"/></svg>
                            </div>
                            <div class="transfer-card-info">
                                <div class="transfer-card-amount">¥ ${amount}</div>
                                <div class="transfer-card-remark">${remarkText}</div>
                            </div>
                        </div>
                        <div class="transfer-card-footer">${footerText}</div>
                    </div>`;
            // 找到这行代码:
} else if (msg.contentType === 'transfer_accepted') {

    // 将它下面的内容修改为：
    const transferData = JSON.parse(msg.content);
    const amount = parseFloat(transferData.amount).toFixed(2);
    
    // 【核心修改】根据消息的状态，决定显示的文字
    const isReturned = msg.transfer_status === 'returned';
    const statusText = isReturned ? '已退回' : '已收款';
    const remarkText = `QQ转账`;

    contentHTML = `
       <div class="transfer-confirm-card">
           <div class="transfer-card-body">
               <div class="transfer-card-icon-container">
                   <svg viewBox="0 0 24 24"><path d="M12,2C6.48,2,2,6.48,2,12s4.48,10,10,10s10-4.48,10-10S17.52,2,12,2z M10,17l-5-5l1.41-1.41L10,14.17l7.59-7.59L19,8l-9,9z"/></svg>
               </div>
               <div class="transfer-confirm-info">
                   <div class="transfer-card-amount">¥ ${amount}</div>
                   <div class="transfer-card-status">${statusText}</div>
               </div>
           </div>
           <div class="transfer-card-footer">${remarkText}</div>
       </div>`;
       } else if (hasFamilyCard) {
    const data = JSON.parse(msg.content);
    // 检查是否已领取 (根据消息是否包含 claimed 标记)
    const isClaimed = msg.isClaimed || false; 
    
    contentHTML = `
        <div class="chat-family-card ${isClaimed ? 'claimed' : ''}" 
             onclick="claimFamilyCard('${msg.id}', ${data.limit}, '${sender.name}')">
            <div class="chat-family-card-body">
                <div class="chat-family-card-icon">
                    <i class="ri-gift-2-fill"></i> <!-- 这是一个礼物图标 -->
                </div>
                <div class="chat-family-card-info">
                    <h4>送你一张亲属卡</h4>
                    <p>额度 ${parseFloat(data.limit).toFixed(2)} 元，${isClaimed ? '已领取' : '立即领取'}</p>
                </div>
            </div>
            <div class="chat-family-card-footer">亲属卡</div>
        </div>
    `;
          

} else if (msg.contentType === 'lovers_invite') {
    // 发送方文案：想和你建立情侣关系
    // 接收方文案：邀请你开启情侣空间
    const title = msg.type === 'sent' ? '想和你建立情侣关系' : '想和你建立情侣关系';
    const desc = msg.type === 'sent' ? '和我成为情侣，让我们记录每日点滴' : '对方邀请你成为情侣，开启专属甜蜜空间';
    
    contentHTML = `
        <div class="lovers-chat-card">
            <div class="lovers-card-title">${title}</div>
            <div class="lovers-card-desc">${desc}</div>
            <div class="lovers-card-icon">
                <i class="ri-heart-3-line"></i> <!-- 棒棒糖/爱心图标 -->
            </div>
            <div class="lovers-card-footer">亲密关系</div>
        </div>
    `;

} else if (msg.contentType === 'lovers_accept') {
    contentHTML = `
        <div class="lovers-chat-card">
            <div class="lovers-card-title">我们成功建立情侣关系</div>
            <div class="lovers-card-desc">我已经同意了你的邀请，现在我们是情侣啦</div>
            <div class="lovers-card-icon">
                <i class="ri-heart-3-fill"></i>
            </div>
            <div class="lovers-card-footer">亲密关系</div>
        </div>
    `;

} else if (msg.contentType === 'fanqie_share_card') {
    try {
        const data = JSON.parse(msg.content);
        // 直接渲染我们在发送时构建好的精美HTML
        contentHTML = data.displayHtml;
    } catch (e) {
        contentHTML = '[番茄小说文分享卡片]';
    }

} else if (msg.contentType === 'location') {
                 const locationData = JSON.parse(msg.content);
                 
                 // 如果没有填写详细地址，就显示经纬度样式的装饰文字，或者留空
                 const addressDisplay = locationData.address ? locationData.address : "UNKNOWN COORDINATES";

                 contentHTML = `
                    <div class="location-card">
                        <div class="location-card-map">
                            <!-- 纯黑风格的定位 SVG -->
                            <svg class="location-card-pin" viewBox="0 0 24 24" fill="#000000">
                                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                                <circle cx="12" cy="6.5" r="1" fill="#fff"/> <!-- 针中间的小白点 -->
                            </svg>
                        </div>
                        <div class="location-card-info">
                            <div class="location-card-title">${locationData.name}</div>
                            <div class="location-card-address">${addressDisplay}</div>
                        </div>
                        <div class="location-card-footer">
                            <span>LOCATION</span>
                            <i class="ri-map-pin-2-fill"></i>
                        </div>
                    </div>
                `;

            } else if (hasImage || hasEmoji) {
            const blobUrl = dataUrlToBlobUrl(msg.content);
                const clickHandler = msg.imageDescription ? `onclick="showImageDescription('${msg.imageDescription.replace(/'/g, "\\'").replace(/"/g, '&#34;').replace(/\n/g, '\\n')}')"` : `onclick="viewImage('${blobUrl}')"`;
                contentHTML = `<img src="${blobUrl}" ${clickHandler}>`;
            } else if(hasVoiceCallEnd) {
                 contentHTML = `<span>通话时长 ${msg.content}</span><svg class="call-icon" viewBox="0 0 24 24"><path d="M20.01 15.38c-1.23 0-2.42-.2-3.53-.56-.35-.12-.74-.03-1.01.24l-2.2 2.2c-2.83-1.44-5.15-3.75-6.59-6.59l2.2-2.2c.27-.27.35-.66.24-1.01-.37-1.11-.56-2.3-.56-3.53 0-.54-.45-.99-.99-.99H4.19C3.65 3 3 3.24 3 3.99 3 13.28 10.73 21 20.01 21c.75 0 .99-.65.99-.99v-3.45c0-.54-.45-.98-.99-.98z"/></svg>`;
                 

// ... 在 addMessageToDOM 函数内部 ...

} else if (msg.contentType === 'gift_card') {
    // --- [新增] 礼物卡片渲染逻辑 ---
    let giftData = {};
    try {
        giftData = JSON.parse(msg.content);
    } catch(e) {
        giftData = { name: "未知礼物", price: "0.00" };
    }

    contentHTML = `
        <div class="gift-message-card">
            <div class="gift-card-header">
                <div class="gift-card-icon"><i class="ri-gift-2-fill"></i></div>
                <div class="gift-card-title">送你一份礼物</div>
            </div>
            <div class="gift-card-body">
                <div class="gift-item-name">${giftData.name}</div>
                <div class="gift-item-price">¥ ${giftData.price}</div>
            </div>
            <div class="gift-card-footer">
                <span>Heartfelt Gift</span>
                <span style="color:#ff69b4;">MODOU</span>
            </div>
        </div>
    `;
    
    // 标记为特殊类型，以便 CSS 去除默认气泡背景
    // 注意：在下面的 contentClass 定义中，我们也要加上它

} else if (hasHtmlCard) {
    // 留空，等待后续处理
    contentHTML = '';


} else if (msg.contentType === 'xhs_post_share') {
    try {
        // 解析我们存进去的JSON字符串
        const shareData = JSON.parse(msg.content);
        // 只把给用户看的 displayHtml 部分拿出来显示
        contentHTML = shareData.displayHtml;
    } catch (e) {
        contentHTML = "[帖子分享加载失败]";
    }

            } else {
    let rawContent = (msg.content || '').replace(/</g, "&lt;").replace(/>/g, "&gt;");
    
   

// [新增] 线下模式特殊样式处理
if (msg.isOfflineMessage) { 
    rawContent = rawContent
        // 1. 先处理对话框
        .replace(/“([^”]+)”/g, (match, p1) => {
            return `<span class="offline-quote-box">“${p1}”</span>`;
        })
        // 2. 【新增】再处理心理描写
        .replace(/_([^_]+)_/g, (match, p1) => {
            return `<span class="offline-psychology">${p1}</span>`;
        });
}

    
    contentHTML = rawContent.replace(/\n/g, '<br>');

    if (msg.quoted) {
        let quotedContent = (msg.quoted || '').replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, '<br>');
        contentHTML = `<div class="quoted-message">${quotedContent}</div>${contentHTML}`;
    }
}



            

// 找到这一行定义 contentClass 的代码，确保 gift_card 的判断在里面
const contentClass = `message-content ${hasImage ? 'has-image' : ''} ${hasEmoji ? 'has-emoji' : ''} ${hasVoice ? 'has-voice' : ''} ${hasGroupRedEnvelope ? 'has-red-envelope' : ''} ${hasPoll ? 'has-poll' : ''} ${(msg.contentType.startsWith('listen_') || msg.contentType.startsWith('transfer_') || hasLocation || hasHtmlCard || msg.contentType === 'gift_card') ? 'has-image' : ''} ${msg.contentType === 'gift_card' ? 'has-gift-card' : ''} ${hasVoiceCallEnd ? 'has-voice-call-end' : ''}`;

            const senderNameHtml = (friendOrGroup.isGroup && msg.type === 'received') ? `<div class="message-sender-name">${sender.name}</div>` : '';
            
            if (containerId === 'listenTogetherChatOverlay') {
                 const existingMsg = container.querySelector('.message');
                 if(existingMsg) {
                    existingMsg.classList.remove('show');
                    setTimeout(() => existingMsg.remove(), 500);
                 }
                 msgDiv.innerHTML = contentHTML;
                 container.appendChild(msgDiv); 
                 setTimeout(() => {
                     msgDiv.classList.add('show');
                     setTimeout(() => {
                        msgDiv.classList.remove('show');
                        setTimeout(() => msgDiv.remove(), 4000);
                     }, 4000);
                 }, 50);
            } else if (hasVoice) {
                msgDiv.innerHTML = (msg.type === 'sent') ? `${contentHTML}${getAvatarHtml(sender)}` : `${getAvatarHtml(sender)}${contentHTML}`;
                container.appendChild(msgDiv);
            } else {
                 // ▼▼▼ 步骤2：在这里粘贴 ▼▼▼

let footerHtml = '';
    const showTimestampBelow = timestampSettings && timestampSettings.enabled && timestampSettings.style === 'below_bubble';
    const showReadReceiptBelow = friendOrGroup.readReceiptSettings && friendOrGroup.readReceiptSettings.enabled && friendOrGroup.readReceiptSettings.style === 'below_bubble';

    // 核心逻辑：当需要在气泡下方显示任何信息时，创建一个容器
    if (showTimestampBelow || showReadReceiptBelow) {
        footerHtml = `
            <div class="message-footer-container">
                ${showTimestampBelow ? timestampHTML : ''}
                ${showReadReceiptBelow ? readReceiptHTML : ''}
            </div>
        `;
    }

const blockedIconHtml = msg.isBlockedMsg ? `<div class="blocked-error-icon">!</div>` : '';

    // 【修改】将 blockedIconHtml 插入到气泡内容 div 的旁边
    const messageBodyHtml = `
        <div class="message-body">
            ${senderNameHtml}
            <div class="${contentClass}">${contentHTML}</div>
            ${blockedIconHtml} 
            ${footerHtml}
        </div>`;

const avatarContainerHtml = `
    <div class="avatar-container">
        ${getAvatarHtml(sender)}
        ${(timestampSettings && timestampSettings.enabled && timestampSettings.style === 'below_avatar') ? timestampHTML : ''}
        ${(friendOrGroup.readReceiptSettings && friendOrGroup.readReceiptSettings.enabled && friendOrGroup.readReceiptSettings.style === 'below_avatar') ? readReceiptHTML : ''}
    </div>`;

// 语音消息有特殊结构，需要单独处理
if (hasVoice) {
     msgDiv.innerHTML = (msg.type === 'sent') ? `${contentHTML}${avatarContainerHtml}` : `${avatarContainerHtml}${contentHTML}`;
} else {
    msgDiv.innerHTML = (msg.type === 'sent') ? `${messageBodyHtml}${avatarContainerHtml}` : `${avatarContainerHtml}${messageBodyHtml}`;
}
                container.appendChild(msgDiv);
            }

            const contentEl = msgDiv.querySelector('.message-content, .voice-message-bar');
            if(contentEl && containerId !== 'listenTogetherChatOverlay') {
                contentEl.addEventListener('contextmenu', (e) => showMessageMenu(e, contentEl));
                contentEl.addEventListener('touchstart', (e) => handleTouchStart(e, contentEl));
                contentEl.addEventListener('touchmove', handleTouchMove);
                contentEl.addEventListener('touchend', handleTouchEnd);
            }
             
                        // NEW: Add long-press for pat-pat on avatar
            const avatarEl = msgDiv.querySelector('.chat-avatar');
            if (avatarEl && sender.id !== userProfile.id) {
                 let patTimer;
                 avatarEl.addEventListener('touchstart', (e) => {
                     // 阻止默认的触摸行为，比如页面滚动
                     e.preventDefault();
                     patTimer = setTimeout(() => {
                         handlePatPat(sender.id);
                         patTimer = null;
                     }, 500); // 500ms for long press
                 });
                 avatarEl.addEventListener('touchend', () => {
                     clearTimeout(patTimer);
                 });
                 avatarEl.addEventListener('touchmove', () => {
                     clearTimeout(patTimer);
                 });
                 
                 // ↓↓↓ 新增的核心代码就在这一行 ↓↓↓
                 // 明确地阻止在安卓上长按时触发的“右键菜单”事件
                 avatarEl.addEventListener('contextmenu', (e) => e.preventDefault());
            }

// 【【【新增核心逻辑：为HTML卡片启动Shadow DOM沙箱】】】
    // 【【【新增核心逻辑：为HTML卡片启动Shadow DOM沙箱】】】
    if (hasHtmlCard) {
        const contentDiv = msgDiv.querySelector('.message-content');
        if (contentDiv) {
            // 新增判断：检查HTML内容是否包含 <!DOCTYPE html>
            if (msg.content.includes('<!DOCTYPE html>')) {
                // 如果包含，则使用您原来的 Shadow DOM 隔离方案（代码不变）
                const shadow = contentDiv.attachShadow({ mode: 'open' });
                const scriptRegex = /<script>([\s\S]*?)<\/script>/i;
                const scriptMatch = msg.content.match(scriptRegex);
                const htmlOnly = msg.content.replace(scriptRegex, '');

                shadow.innerHTML = htmlOnly;

                if (scriptMatch && scriptMatch[1]) {
                    try {
                        const scriptElement = document.createElement('script');
                        scriptElement.textContent = scriptMatch[1];
                        shadow.appendChild(scriptElement);
                    } catch (e) {
                        console.error("在沙箱内执行卡片脚本时出错:", e);
                    }
                }
            } else {
                // 如果不包含，则使用您提出的新方案
                // 1. 将JS部分提取出来
                const scriptRegex = /<script>([\s\S]*?)<\/script>/i;
                const scriptMatch = msg.content.match(scriptRegex);
                const htmlOnly = msg.content.replace(scriptRegex, '');

                // 2. 直接将HTML部分渲染到消息气泡里
                contentDiv.innerHTML = htmlOnly;

                // 3. 在全局作用域中执行JS
                setTimeout(() => {
                    if (scriptMatch && scriptMatch[1]) {
                        try {
                            const scriptElement = document.createElement('script');
                            scriptElement.textContent = scriptMatch[1];
                            document.body.appendChild(scriptElement);
                            document.body.removeChild(scriptElement); // 执行后立即移除，避免污染DOM
                        } catch (e) {
                            console.error("执行卡片脚本时出错:", e);
                        }
                    }
                }, 0);
            }
        }
    }
            return msgDiv;
        }

        let lastMessageTimestamp = null;
                function renderInitialMessages() {
            const container = document.getElementById('chatMessages');
            container.innerHTML = ''; // 清空容器
            lastMessageTimestamp = null;
            const friend = friends.find(f => f.id === currentChatFriendId);
            if (!friend) return;

            applyIndividualChatBackground(friend); // 应用聊天背景

            // ↓↓↓ 核心修改：只筛选可以显示的消息类型 ↓↓↓
            const fullHistory = chatHistories[currentChatFriendId] || [];
            // 【核心修改】过滤逻辑
            const displayableHistory = fullHistory.filter(msg => {
                // 1. 始终过滤通话信令 (语音 和 视频)
                if (msg.contentType === 'voice_call_dialogue') return false;
                if (msg.contentType === 'video_call_dialogue') return false; // <--- 新增这一行
                
                // 2. 处理线下消息的可见性
                if (msg.isOfflineMessage) {
                    return currentOfflineMode === 'float';
                }
                
                return true; 
            });

            if (displayableHistory.length === 0) {
                currentlyDisplayedMessageCount = 0;
                return;
            }

            // 使用筛选后的历史记录进行后续操作
            const initialMessages = displayableHistory.slice(-CHAT_PAGE_SIZE);
            currentlyDisplayedMessageCount = initialMessages.length;

            if (displayableHistory.length > currentlyDisplayedMessageCount) {
                const loadMoreDiv = document.createElement('div');
                loadMoreDiv.id = 'loadMoreIndicator';
                loadMoreDiv.style.textAlign = 'center';
                loadMoreDiv.style.padding = '10px';
                loadMoreDiv.style.color = '#999';
                loadMoreDiv.style.fontSize = '12px';
                loadMoreDiv.textContent = '--- 上滑加载更多记录 ---';
                container.appendChild(loadMoreDiv);
            }

            const fragment = document.createDocumentFragment();
            initialMessages.forEach(msg => {
                const msgTimestamp = new Date(msg.timestamp);
                if (lastMessageTimestamp && (msgTimestamp - lastMessageTimestamp) > 15 * 60 * 1000) {
                    const timeDiv = document.createElement('div');
                    timeDiv.className = 'chat-timestamp';
                    timeDiv.textContent = msgTimestamp.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
                    fragment.appendChild(timeDiv);
                }
                lastMessageTimestamp = msgTimestamp;
                // 注意：这里我们不再需要 `addMessageToDOM` 返回的元素了，因为它会直接操作DOM
                addMessageToDOM(msg, friend); 
            });
            
            // 由于 addMessageToDOM 直接添加，我们不需要再 append fragment
            // container.appendChild(fragment);

            // 滚动到底部
            container.scrollTop = container.scrollHeight;
        }

async function loadPreviousMessages() {
    if (isLazyLoading) return;
    isLazyLoading = true;

    const container = document.getElementById('chatMessages');
    const friend = friends.find(f => f.id === currentChatFriendId);
    let indicator = document.getElementById('loadMoreIndicator');
    if (indicator) indicator.textContent = '--- 正在加载... ---';

    await new Promise(res => setTimeout(res, 300));

    // 1. 获取原始历史记录
    const rawHistory = chatHistories[currentChatFriendId] || [];

    // ▼▼▼ 核心修改：在这里先过滤一遍 ▼▼▼
    const history = rawHistory.filter(msg => 
        msg.contentType !== 'voice_call_dialogue' && 
        msg.contentType !== 'video_call_dialogue' && // <--- 新增这一行
        !msg.isOfflineMessage
    );
    // ▲▲▲ 修改结束 ▲▲▲
    // ▲▲▲ 修改结束 ▲▲▲

    const remainingMessagesCount = history.length - currentlyDisplayedMessageCount;

    if (remainingMessagesCount <= 0) {
        if (indicator) indicator.textContent = '--- 没有更多记录了 ---';
        setTimeout(() => { if (indicator) indicator.remove(); }, 2000);
        isLazyLoading = false;
        return;
    }

    const nextBatchSize = Math.min(remainingMessagesCount, CHAT_PAGE_SIZE);
    const nextMessages = history.slice(remainingMessagesCount - nextBatchSize, remainingMessagesCount);

    const oldScrollHeight = container.scrollHeight;
    
    const fragment = document.createDocumentFragment();

    nextMessages.forEach(msg => {
        const msgElement = addMessageToDOM(msg, friend);
        if (msgElement) {
            fragment.appendChild(msgElement);
        }
    });

    container.insertBefore(fragment, container.firstChild.nextSibling);
    
    container.scrollTop = container.scrollHeight - oldScrollHeight;

    currentlyDisplayedMessageCount += nextBatchSize;
    if (indicator) indicator.textContent = '--- 上滑加载更多记录 ---';
    isLazyLoading = false;
}

// 新增：处理滚动事件的函数
function handleChatScroll(event) {
    // 当滚动到最顶部时，触发加载
    if (event.target.scrollTop === 0) {
        loadPreviousMessages();
    }
}

                async function saveChatMessage(friendId, type, content, quoted = '', senderId = null, contentType = 'text', isOffline = false) {
            if (!friendId) {
                console.error("saveChatMessage called without friendId");
                return null;
            }
            if (!chatHistories[friendId]) chatHistories[friendId] = [];
            const friend = friends.find(f => f.id === friendId);

            const message = { 
                id: generateUniqueId(), 
                type, 
                content,
                contentType,
                isOfflineMessage: isOffline, // 【核心修复】永久记录是否为线下消息
                quoted, 
                timestamp: new Date().toISOString(), // 我们用这个时间
                recalled: false,
                senderId: type === 'sent' ? userProfile.id : (senderId || friend.id),
                isBlockedMsg: (type === 'received' && friend.isBlocked) ? true : false 
            };
            
            if (contentType === 'transfer_request') {
                message.transfer_status = 'pending';
            }

            chatHistories[friendId].push(message);
            
            // 【核心修改】在这里加上 && contentType !== 'system_tip'
            // 意思：只有当消息“不是”拍一拍，且“不是”系统提示时，才更新列表预览和排序时间
            if (friend && contentType !== 'pat_pat' && contentType !== 'system_tip') {
                let lastMsgPrefix = '';
                if(friend.isGroup && type === 'received'){
                    const sender = friends.find(f => f.id === senderId);
                    lastMsgPrefix = sender ? `${sender.name}: ` : '';
                }
                
                let lastMessageText;
                switch(contentType) {
                    case 'group_red_envelope': lastMessageText = '[红包]'; break;
                    case 'image': lastMessageText = '[图片]'; break;
                    case 'emoji': lastMessageText = '[表情]'; break;
                    case 'voice': lastMessageText = '[语音]'; break;
                    case 'location': lastMessageText = '[位置]'; break;
                    case 'listen_invite': lastMessageText = '[邀请你一起听歌]'; break;
                    case 'listen_accept': lastMessageText = '[已加入一起听]'; break;
                    case 'transfer_request': lastMessageText = '[转账]'; break;
                    case 'transfer_accepted': lastMessageText = '[转账]'; break;
                    case 'voice_call': lastMessageText = '[语音通话]'; break;
                    default: lastMessageText = content;
                }

                friend.lastMessage = lastMsgPrefix + (lastMessageText.length > 20 ? lastMessageText.substring(0, 20) + '...' : lastMessageText);
                friend.lastMessageContentType = contentType;
                
                // 【关键】只有进入这个判断，才更新时间戳
                // 这样系统提示消息就不会改变 friend.lastMessageTimestamp，好友就不会跳到第一位了
                friend.lastMessageTimestamp = message.timestamp;
            }


            if (friend && !friend.isGroup && contentType !== 'pat_pat' && contentType !== 'system') {
                if (friend.diaryWritingUrge === undefined) {
                    friend.diaryWritingUrge = 0;
                }
                friend.diaryWritingUrge += Math.floor(Math.random() * 10) + 5; 
            }

            await dbManager.set('chatHistories', { friendId, messages: chatHistories[friendId] });
            await dbManager.set('friends', friend);
            updateFriendList();
            return message;
        }

        // ↓↓↓ 3. 请用这个新版本完整替换旧的 backToQq 函数 ↓↓↓
