function formatTimestampForAI(isoString) {
    if (!isoString) return '';
    const date = new Date(isoString);
    const pad = (num) => num.toString().padStart(2, '0');
    
    const year = date.getFullYear();
    const month = pad(date.getMonth() + 1);
    const day = pad(date.getDate());
    const hours = pad(date.getHours());
    const minutes = pad(date.getMinutes());
    
    return `${year}-${month}-${day} ${hours}:${minutes}`;
}

        function applyComponentTransparency() {
            const profileWidget = document.getElementById('profileWidgetContainer');
            const smallWidget = document.getElementById('homeScreenWidget');

            if (profileWidget) {
                profileWidget.classList.toggle('transparent-bg', profileWidgetTransparent);
                document.getElementById('profileWidgetBgToggle').checked = profileWidgetTransparent;
            }
            if (smallWidget) {
                smallWidget.classList.toggle('transparent-bg', smallWidgetTransparent);
                document.getElementById('smallWidgetBgToggle').checked = smallWidgetTransparent;
            }
        }
        
        // --- 【【【第三步 E：将下面所有新函数粘贴到 <script> 的末尾】】】 ---

// --- 美化设置核心功能 ---

// --- 【【【这是修复问题的核心代码块，请完整复制】】】 ---

// --- 美化设置核心功能 ---

/**
 * 打开美化设置页面
 */
function openBeautificationSettings() {
    setActivePage('beautificationSettingsScreen');
    renderBeautificationSettings();
}

function renderBeautificationSettings() {
    const container = document.getElementById('beautificationSettingsList');
    container.innerHTML = ''; // 清空旧内容

    // 定义所有可设置的项 (数据保持不变)
    const settingsMap = [
        {
            groupTitle: "导航与状态栏",
            items: [
                { key: 'topNavBarBg', label: '顶部导航背景' },
                { key: 'navBarBackButton', label: '返回按钮' },
                { key: 'navBarHeartsVoiceButton', label: '心声按钮' },
                { key: 'navBarMoreButton', label: '更多按钮(…)' },
            ]
        },
        {
            groupTitle: "聊天输入区域",
            items: [
                { key: 'chatInputAreaBg', label: '输入区域背景' },
                { key: 'chatInputReceiveButton', label: '接收按钮' },
                { key: 'chatInputVoiceButton', label: '语音按钮' },
                { key: 'chatInputEmojiButton', label: '表情按钮' },
                { key: 'chatInputPlusButton', label: '加号按钮' },
                { key: 'chatInputSendButton', label: '发送按钮' },
            ]
        },
        {
            groupTitle: "“更多”菜单图标",
            items: [
                { key: 'plusMenuPhoto', label: '照片' },
                { key: 'plusMenuCamera', label: '拍摄' },
                { key: 'plusMenuVoiceCall', label: '语音通话' },
                  { key: 'plusMenuVideoCall', label: '视频通话' },
                { key: 'plusMenuPatPat', label: '拍一拍' },
                { key: 'plusMenuRead', label: '一起看书' },
                { key: 'plusMenuProfile', label: '主页' },
                { key: 'plusMenuGift', label: '礼物' },
                { key: 'plusMenuTransfer', label: '转账' },
                { key: 'plusMenuListen', label: '一起听' },
                { key: 'plusMenuLocation', label: '位置' },
                { key: 'plusMenuMemory', label: '总结' },
                { key: 'plusMenuPoll', label: '投票' },
                { key: 'plusMenuGroupRedEnvelope', label: '红包' }, 
                { key: 'plusMenuOfflineMode', label: '线下模式' }
            ]
        },
        {
            groupTitle: "底部导航栏",
            items: [
                { key: 'bottomNavBarBg', label: '导航栏背景' },
                { key: 'bottomNavIconMessages', label: '“消息”图标' },
                { key: 'bottomNavIconDiscover', label: '“发现”图标' },
                { key: 'bottomNavIconMe', label: '“我”图标' },
            ]
        },
        {
            groupTitle: "全局背景",
            items: [
                { key: 'qqAppGlobalBg', label: '界面背景图' } 
            ]
        },
        {
            groupTitle: "悬浮窗",
            items: [
                { key: 'offlineModeFloatIcon', label: '线下模式悬浮球' }
            ]
        }
    ];

    // 循环创建每个设置组 (生成新版卡片结构)
    settingsMap.forEach(group => {
        // 1. 创建白色卡片
        const cardDiv = document.createElement('div');
        cardDiv.className = 'form-card';
        
        // 2. 卡片标题
        const titleRow = document.createElement('div');
        titleRow.className = 'form-group-row';
        titleRow.style.borderBottom = 'none';
        titleRow.style.paddingBottom = '10px';
        titleRow.innerHTML = `<label class="form-label" style="color: #999; font-size: 13px;">${group.groupTitle}</label>`;
        cardDiv.appendChild(titleRow);

        // 3. 循环创建每一行
        group.items.forEach(item => {
            const itemRow = document.createElement('div');
            itemRow.className = 'form-group-row';

            const imageUrl = beautificationSettings[item.key] || '';
            
            // 右侧内容：如果有图显示图+删除按钮，没图显示上传按钮
            let rightContent = '';
            
            if (imageUrl) {
                // 已上传状态
                rightContent = `
                    <div style="display: flex; align-items: center; gap: 15px;">
                        <div class="beautify-preview-img" style="background-image: url('${imageUrl}')" onclick="handleImageUpload('${item.key}')"></div>
                        <div class="beautify-reset-btn" onclick="resetImage('${item.key}')"><i class="ri-close-circle-fill"></i></div>
                    </div>
                `;
            } else {
                // 未上传状态 (虚线框)
                rightContent = `
                    <div class="beautify-upload-box" onclick="handleImageUpload('${item.key}')">
                        <span>上传</span>
                    </div>
                `;
            }

            itemRow.innerHTML = `
                <label class="form-label">${item.label}</label>
                ${rightContent}
            `;
            cardDiv.appendChild(itemRow);
        });
        container.appendChild(cardDiv);
    });
    
    // 添加底部留白，防止最后一个卡片贴底
    const spacer = document.createElement('div');
    spacer.style.height = "40px";
    container.appendChild(spacer);
}

        async function handleImageUpload(settingKey) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = e => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = async event => {
                const dataUrl = event.target.result;
                beautificationSettings[settingKey] = dataUrl;

                // --- ↓↓↓ 新增的核心修复代码从这里开始 ↓↓↓ ---
                // 我们在这里加一个判断，如果上传的是“界面背景图”
                if (settingKey === 'qqAppGlobalBg') {
                    // 1. 就立刻更新那个负责显示的“专用变量”
                    qqAppGlobalBgImage = dataUrl;
                    // 2. 并且，立刻调用一次负责显示的函数，让背景马上生效！
                    applyQqAppGlobalBg();
                }
                // --- ↑↑↑ 修复代码到这里结束 ↑↑↑ ---

                await saveData();
                applyBeautificationSettings();
                renderBeautificationSettings(); // 重新渲染以更新预览
            };
            reader.readAsDataURL(file);
        }
    };
    input.click();
}

async function resetImage(settingKey) {
    if (beautificationSettings[settingKey]) {
        delete beautificationSettings[settingKey];

        // --- ↓↓↓ 新增的核心修复代码从这里开始 ↓↓↓ ---
        if (settingKey === 'qqAppGlobalBg') {
            qqAppGlobalBgImage = ''; // 清空专用变量
            applyQqAppGlobalBg(); // 立刻应用更改，恢复白色背景
        }
        // --- ↑↑↑ 修复代码到这里结束 ↑↑↑ ---

        await saveData();
        applyBeautificationSettings();
        renderBeautificationSettings();
    }
}

// --- 【【【这是最终黄金尺寸版，请用它完整替换】】】 ---
/**
 * 将保存的图片应用到界面上 (QQApp生态限定版)
 */
function applyBeautificationSettings() {
    let styleTag = document.getElementById('beautification-styles');
    if (!styleTag) {
        styleTag = document.createElement('style');
        styleTag.id = 'beautification-styles';
        document.head.appendChild(styleTag);
    }

    let cssString = '';

    const iconKeys = [
        'navBarGoHomeButton', 'navBarBackButton', 'navBarHeartsVoiceButton', 'navBarMoreButton',
        'chatInputReceiveButton', 'chatInputVoiceButton', 'chatInputEmojiButton',
        'chatInputPlusButton', 'chatInputSendButton', 'plusMenuPhoto', 'plusMenuCamera',
        'plusMenuVoiceCall', 'plusMenuTransfer', 'plusMenuGroupRedEnvelope','plusMenuListen', 'plusMenuLocation',
        'plusMenuMemory', 'plusMenuPoll', 
        'bottomNavIconMessages', 'bottomNavIconDiscover', 'bottomNavIconMe', 'plusMenuOfflineMode', // 加上这一行
'offlineModeFloatIcon' ,
        'plusMenuVideoCall', 'plusMenuPatPat', 
        'plusMenuRead', 'plusMenuProfile', 'plusMenuGift'
       
    ];

    for (const key in beautificationSettings) {
        const imageUrl = beautificationSettings[key];
        if (!imageUrl) continue;

        const originalSelector = getSelectorForKey(key);
        if (!originalSelector) continue;

        // --- 请用这个【最终修正版】的代码块进行替换 ---
if (key === 'topNavBarBg') {
    cssString += `
        /* 背景图设置 (这部分保持不变) */
        .phone.in-qq-app .status-bar,
        .phone.in-qq-app .nav-bar {
            background-image: url('${imageUrl}') !important;
            background-attachment: fixed !important;
            background-size: cover !important;
            background-repeat: no-repeat !important;
            background-color: transparent !important;
        }
        .phone.in-qq-app .status-bar {
            background-position: center top !important;
        }
        .phone.in-qq-app .nav-bar {
            background-position: center calc(0px - 30px - env(safe-area-inset-top, 0px)) !important;
            border-bottom: none !important;
        }

        /* --- 核心修改：让所有字体和图标颜色跟随主题 --- */
        
        /* 1. 应用于所有文字元素，只保留阴影，不改变颜色 */
        .phone.in-qq-app .status-bar,
        .phone.in-qq-app .status-bar .network-icon,
        .phone.in-qq-app .nav-bar .nav-title,
        .phone.in-qq-app .nav-bar .nav-btn {
            /* 关键！这里不再有 color: white !important; */
            
        }
        
        /* 2. 应用于状态栏的图标，让它们的颜色也使用主题的字体颜色变量 */
        .phone.in-qq-app .status-bar .signal-bar,
        .phone.in-qq-app .status-bar .battery-level,
        .phone.in-qq-app .status-bar .battery-tip {
            background: var(--text-color) !important; /* 使用主题颜色 */
        }
        .phone.in-qq-app .status-bar .battery-icon {
            border-color: var(--text-color) !important; /* 使用主题颜色 */
        }
    `;
} else {
            let scopedSelectors;
// --- ↓↓↓ 新增的特例判断就在这里 ↓↓↓ ---
if (key === 'offlineModeFloatIcon') {
    // 如果是悬浮球，直接使用它的ID，不加任何前缀
    scopedSelectors = originalSelector;
} else {
    // 其他所有图标，保持原来的逻辑
    scopedSelectors = originalSelector.split(',')
        .map(s => `.phone.in-qq-app ${s.trim()}`)
        .join(', ');
}
            const isIcon = iconKeys.includes(key);
            const backgroundSizeType = isIcon ? 'contain' : 'cover';
            
           

            cssString += `
                ${scopedSelectors} {
                    background-image: url('${imageUrl}') !important;
                    background-size: ${backgroundSizeType} !important;
                    background-repeat: no-repeat !important;
                    background-position: center !important;
                    background-color: transparent !important;
                    border: none !important;
                }
            `;
            
            // 这是【修复后】的正确代码
if (isIcon) {
    cssString += `
        /* 步骤1：设置图标容器的尺寸和背景 (这部分保持不变) */
        ${scopedSelectors} {
            width: 40px !important;
            height: 40px !important;
            padding: 0 !important;
            font-size: 0 !important; /* 保留这个作为备用方案 */
        }
        /* 步骤2：核心修复！同时隐藏 <i> 和 <svg> 标签 */
        ${scopedSelectors} i,
        ${scopedSelectors} svg {
            display: none !important;
        }
    `;
}
            // 特殊处理底部导航图标
if (key.startsWith('bottomNavIcon')) {
    // 第1步：调整图标容器的尺寸，和之前一样
    cssString += `
        ${scopedSelectors} {
            width: 40px !important;
            height: 40px !important;
        }
    `;

    // 第2步：【新增功能】找到图标下方的文字并隐藏它
    const textSelector = originalSelector.replace(' .qq-tab-icon', ' > div:last-child');
    const scopedTextSelector = `.phone.in-qq-app ${textSelector}`;
    cssString += `
        ${scopedTextSelector} {
            font-size: 0 !important; /* 把字号变成0 */
            opacity: 0 !important;   /* 把文字变透明 */
            margin: 0 !important;     /* 移除文字的所有边距 */
            padding: 0 !important;    /* 移除文字的所有内边距 */
        }
    `;

    // 第3步：【新增优化】让图标在垂直方向上居中
    const iconParentSelector = originalSelector.replace(' .qq-tab-icon', '');
    const scopedIconParentSelector = `.phone.in-qq-app ${iconParentSelector}`;
    cssString += `
         ${scopedIconParentSelector} {
             padding-top: 5px !important; /* 稍微增加一点顶部空间，让图标看起来更居中 */
         }
    `;
}
        }
    }
    
    styleTag.textContent = cssString;
}

// ↑↑↑ 请在这里结束复制 ↑↑↑

// ↓↓↓ 请从这里开始完整复制，替换旧的 getSelectorForKey 函数 ↓↓↓

/**
 * 根据设置的键名，返回对应的CSS选择器 (V3 - 最终通用版)
 * @param {string} key - 键名
 * @returns {string} - CSS选择器
 */
function getSelectorForKey(key) {
    const selectors = {
    'bottomNavBarBg': '.qq-bottom-nav',
'bottomNavIconMessages': '.qq-bottom-nav .qq-tab:nth-child(1) .qq-tab-icon',
'bottomNavIconDiscover': '.qq-bottom-nav .qq-tab:nth-child(2) .qq-tab-icon',
'bottomNavIconMe': '.qq-bottom-nav .qq-tab:nth-child(3) .qq-tab-icon',
        // --- 【【【核心修改就在这里！】】】 ---
        // 我们把原来依赖ID的写法，换成了更通用、更聪明的写法。

        // 导航栏背景 (这个保持不变)
        'topNavBarBg': '.status-bar, .nav-bar',
        
        // 导航栏按钮 (这里是关键修改)
        'navBarBackButton': '.nav-bar > .nav-btn:first-child', // 目标：导航栏里最左边的那个按钮
        'navBarGoHomeButton': '.nav-bar > .nav-btn:first-child', // 目标：同样是导航栏里最左边的那个按钮
        'navBarHeartsVoiceButton': '#navBarHeartsVoiceButton', // 目标：心声按钮 (这个ID是唯一的，可以保留)
        
        // 目标：导航栏右侧的 “更多(...)” 或 “加号(+)” 按钮
      // 这是【修改后】的代码行
'navBarMoreButton': '.nav-right-action-btn',
        
        // --- 【【【下面的部分保持不变】】】 ---
        
        // 输入框区域
        'chatInputAreaBg': '.chat-input',
        'chatInputReceiveButton': '#chatInputReceiveButton',
        'chatInputVoiceButton': '#chatInputVoiceButton',
        'chatInputEmojiButton': '#chatInputEmojiButton',
        'chatInputPlusButton': '#chatInputPlusButton',
        'chatInputSendButton': '#chatInputSendButton',
        // “更多”菜单
        'plusMenuPhoto': '.function-item[onclick="selectPhoto()"] .function-icon',
        'plusMenuCamera': '.function-item[onclick="openCameraModal()"] .function-icon',
        'plusMenuVoiceCall': '.function-item[onclick="startVoiceCall()"] .function-icon',
        'plusMenuVideoCall': '.function-item[onclick="startVideoCallWrapper()"] .function-icon',
        'plusMenuPatPat': '.function-item[onclick="triggerMenuPatPat()"] .function-icon',
        'plusMenuRead': '.function-item[onclick="openReadTogetherBookshelf()"] .function-icon',
        'plusMenuProfile': '.function-item[id="btn-chat-profile"] .function-icon', // 这是一个特例，使用ID选择
        'plusMenuGift': '.function-item[onclick="openGiftInputModal()"] .function-icon',
        'plusMenuTransfer': '.function-item[onclick="openTransferModal()"] .function-icon',
        'plusMenuListen': '.function-item[onclick="openListenTogether()"] .function-icon',
        'plusMenuLocation': '.function-item[onclick="openLocationModal()"] .function-icon',
        'plusMenuMemory': '.function-item[onclick="openMemoryScreen()"] .function-icon',
        'plusMenuPoll': '.function-item[onclick="openPollModal()"] .function-icon',
        'plusMenuGroupRedEnvelope': '.function-item[onclick="openRedEnvelopeModal()"] .function-icon', 
        'plusMenuOfflineMode': '.function-item[onclick="toggleOfflineMode()"] .function-icon', // 加上这一行
'offlineModeFloatIcon': '#offlineModeFloat', // 再加上这一行
    };
    return selectors[key] || null;
}

                // 【【【修改后】】】
function applyAllSettings() {
    // 基础设置，顺序保持不变
    applyDarkMode();
    applyWallpaper();
    applyFont();
    applyAppLabelColor();
    applyRoundedCorners();
    applyCustomIcons();
    applyComponentTransparency();
    applyAvatarSettings(); // 这个函数我们已经修改为内部自己获取settings了，所以调用方式不变

applyOfflineStyles(); // <--- 应用线下模式美化

applyStatusBarVisibility();

    // 【核心修复】
    // 只有在白天模式下，才应用颜色和背景相关的设置
    if (!darkModeEnabled) {
       
        applyGlobalChatBackground();
        applyListenTogetherCustomImages();
        applyBeautificationSettings();
        applyQqAppGlobalBg();

        // --- 你问的修改点在这里！ ---
        // 1. 我们先获取“全局”设置的工作单
        const globalSettings = getAppearanceSettingsForCharacter('global');
        
        // 2. 然后把这份工作单递给我们的专业油漆工们
        applyBubbleColors(globalSettings); // <--- 正确调用
        applyCustomBubbleCSS(globalSettings.customBubbleCSS); // <--- 正确调用
        applyChatInterfaceCSS(globalSettings.chatInterfaceCSS); // <--- 正确调用
        // --- 修改结束 ---
    }
}
        
        // --- 新增：记忆功能相关函数 ---

/**
 * 打开当前角色的记忆查看页面
 */
function openMemoryScreen() {
    if (!currentChatFriendId) return;
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;

    hideFunctionMenus();
    document.getElementById('memoryTitle').textContent = `${friend.name}的记忆`;
    setActivePage('memoryScreen');
    renderMemories(currentChatFriendId);
}

  /**
 * 将指定角色的记忆渲染到页面上 (V5.0 - 融合编辑与删除功能)
 * @param {string} friendId - 角色ID
 */
function renderMemories(friendId) {
    const memoryContainer = document.getElementById('memoryList');
    const memories = (characterMemories[friendId] || []).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    if (memories.length === 0) {
        memoryContainer.innerHTML = '<div style="text-align: center; padding: 50px; color: #999;">关于我们的记忆，还是一片空白...</div>';
        return;
    }

    memoryContainer.innerHTML = memories.map(mem => {
        if (typeof mem.content !== 'string') return ''; 

        const contentHTML = mem.content.replace(/\n/g, '<br>');

        // ↓↓↓ 这是最终的、同时包含两个按钮的HTML结构 ↓↓↓
        return `
            <div class="memory-item">
                <!-- 左上角的“编辑”按钮 (已恢复) -->
                <button class="memory-edit-btn" title="编辑这条记忆" onclick="openMemoryEditModal('${mem.id}')">
                    <svg viewBox="0 0 24 24"><path d="M14.06,9L15,9.94L5.92,19H5V18.08L14.06,9M17.66,3C17.41,3 17.15,3.1 16.96,3.29L15.13,5.12L18.88,8.87L20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18.17,3.09 17.92,3 17.66,3M14.06,6.19L3,17.25V21H6.75L17.81,9.94L14.06,6.19Z" /></svg>
                </button>
                
                <!-- 右上角的“删除”按钮 (已保留) -->
                <button class="memory-delete-btn" title="删除这条记忆" onclick="deleteMemory('${mem.id}')">
                    <svg viewBox="0 0 24 24"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
                </button>
                
                <!-- 总结内容 -->
                <div class="memory-content">${contentHTML}</div>
            </div>
        `;
    }).join('');
}

/**
 * [V2 修正版] 检查是否需要触发自动总结
 */
async function checkAndTriggerMemoryGeneration(friendId) {
    if (!autoSummaryEnabled) return;

    const friend = friends.find(f => f.id === friendId);
    if (!friend) return;

    // 【核心修改】不再简单的 ++，而是获取真实的轮数
    const realTurns = getRealPendingTurnCount(friendId);

    console.log(`[总结系统] ${friend.name} | 真实未总结轮数: ${realTurns}/${memoryGenerationTurns}`);

    // 如果真实轮数达到了设定的阈值
    if (realTurns >= memoryGenerationTurns) {
        console.log(`[总结系统] 达到阈值，开始生成总结...`);
        await generateSummary(friendId, memoryGenerationTurns);
        
        // 注意：generateSummary 成功后会自动再次调用 getRealPendingTurnCount 来更新计数，所以这里不需要手动归零
    }
}

/**
 * [V10.0 完整终极版] 总结指定轮数，支持线下模式清洗，并记录覆盖截止时间
 * @param {string} friendId - 角色ID
 * @param {number} turnCount - 本次要处理的轮数
 */
async function generateSummary(friendId, turnCount) {
    const friend = friends.find(f => f.id === friendId);
    if (!friend) return;

    currentSummaryFriendId = friendId;

// --- 新增代码：获取当前绑定的人设 ---
    const activePersonaId = friend.activeUserPersonaId || 'default_user';
    const activePersona = userPersonas.find(p => p.id === activePersonaId) || userProfile;

    // 1. 检查API配置
    const settings = await dbManager.get('apiSettings', 'settings') || {};
    if (!settings.apiUrl || !settings.apiKey) {
        showAlert("总结功能需要先配置API。");
        return;
    }

    // 2. 计算总结点数量 (2轮1点)
    const summaryPointCount = Math.ceil(turnCount / 2);
    const fullHistory = chatHistories[friendId] || [];
    
    // --- 3. 确定搜索起点 (上次总结到了哪里) ---
    const memories = characterMemories[friendId] || [];
    let lastSummaryTime = 0;
    if (memories.length > 0) {
        // 按时间倒序排列，取最新的一条记忆
        const sortedMemories = [...memories].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        const latestMemory = sortedMemories[0];
        // 【关键】优先读取 coveredUpTo (内容的截止时间)，如果没有则回退到 timestamp (记忆的生成时间)
        lastSummaryTime = new Date(latestMemory.coveredUpTo || latestMemory.timestamp).getTime();
    }

    const messagesToSummarize = [];
    let turnsFound = 0;
    let userHasSpoken = false;

    // --- 4. 正序遍历聊天记录，收集未总结的消息 ---
    for (const msg of fullHistory) {
        // 跳过无需总结的系统消息
        if (msg.contentType === 'system_tip' || msg.contentType === 'transfer_accepted') continue;
        
        const msgTime = new Date(msg.timestamp).getTime();
        
        // 跳过已经总结过的老消息 (时间早于或等于断点)
        if (msgTime <= lastSummaryTime) continue;

        messagesToSummarize.push(msg);

        // 计数逻辑：用户发一条 -> AI回一条 = 1轮
        if (msg.type === 'sent') {
            userHasSpoken = true;
        } else if (msg.type === 'received' && userHasSpoken) {
            turnsFound++;
            userHasSpoken = false; // 重置，准备下一轮
        }

        // 凑够了用户指定的轮数，就停止收集
        if (turnsFound >= turnCount) break;
    }

    if (messagesToSummarize.length === 0) {
        showAlert("未找到足够的有效新对话进行总结。");
        return;
    }

    // 【关键】获取这批消息中，最后一条的时间戳！这将是新的“断点”
    const newCoveredUpTo = messagesToSummarize[messagesToSummarize.length - 1].timestamp;

    // --- 5. 构建上下文 (包含完整的内容清洗逻辑) ---
    const chatContext = messagesToSummarize.map(msg => {
        // 使用 activePersona.name 替代 userProfile.name
const sender = msg.type === 'sent' ? activePersona.name : friend.name;
        let cleanContent = "";

        // --- 情况A: HTML卡片 (小剧场/商品/分享) ---
        if (msg.contentType === 'html_card') {
            // 尝试简单判断卡片类型，或者统一称为互动卡片
            if (msg.content.includes('已付款')) {
                cleanContent = `[${sender} 购买了商品]`;
            } else {
                cleanContent = `[发送了一个互动小剧场/卡片]`;
            }
        } 
        else if (msg.contentType === 'fanqie_share_card') {
            // 尝试提取分享的书名
            try {
                const data = JSON.parse(msg.content);
                // 提取 HTML 中的书名 (简单正则)
                const titleMatch = data.displayHtml && data.displayHtml.match(/<div class="fanqie-share-title">.*?<br>(.*?)<\/div>/);
                const bookTitle = titleMatch ? titleMatch[1] : '一篇番茄小说文';
                cleanContent = `[分享了番茄小说文: 《${bookTitle}》]`;
            } catch (e) {
                cleanContent = `[分享了一篇番茄小说文]`;
            }
        }
        else if (msg.contentType === 'group_red_envelope') {
             cleanContent = `[发送了一个红包]`;
        }
        else if (msg.contentType === 'transfer_request') {
             try {
                const data = JSON.parse(msg.content);
                cleanContent = `[转账 ¥${data.amount}]`;
             } catch(e) { cleanContent = `[转账]`; }
        }
        else if (msg.contentType === 'location') {
             try {
                const data = JSON.parse(msg.content);
                cleanContent = `[分享位置: ${data.name}]`;
             } catch(e) { cleanContent = `[分享位置]`; }
        }
        
        // --- 情况B: 线下模式消息 (包含大量HTML标签) ---
        else if (msg.isOfflineMessage) {
            // 1. 移除所有 <...> HTML标签
            let text = msg.content.replace(/<[^>]+>/g, "");
            // 2. 加上标记，告诉AI这是线下剧情
            cleanContent = `(线下模式剧情): ${text}`;
        } 
        
        // --- 情况C: 普通消息 ---
        else {
            // 处理语音、图片等
            if (msg.contentType === 'voice') cleanContent = `[语音] ${msg.content}`;
            else if (msg.contentType === 'image') cleanContent = `[图片]`;
            else if (msg.contentType === 'emoji') cleanContent = `[表情: ${msg.emojiName || '图片'}]`;
            else if (msg.contentType === 'pat_pat') cleanContent = `[拍一拍]`;
            else if (msg.contentType === 'voice_call') cleanContent = `[语音通话 ${msg.content}]`;
            else cleanContent = msg.content; // 纯文本
        }

        // 3. 截断过长内容 (防止线下模式几千字把Prompt撑爆)
        if (cleanContent && cleanContent.length > 800) {
            cleanContent = cleanContent.substring(0, 800) + "...(后文略)";
        }

        return `${sender}: ${cleanContent}`;
    }).join('\n');
    // --- 【新增】获取自定义总结提示词 ---
    let customInstruction = "";
    // 检查是否有选中的提示词ID
    if (summaryGlobalSettings.selectedPromptId) {
        // 在列表里找到对应的提示词对象
        const selectedPrompt = summaryPrompts.find(p => p.id === summaryGlobalSettings.selectedPromptId);
        if (selectedPrompt) {
            // 组装成一段明确的指令
            customInstruction = `
    【【【用户特别指令 (最高优先级)】】】
    用户指定了本次总结的风格或要求，请**严格遵守**以下指令进行总结：
    ${selectedPrompt.content}
    ------------------------------`;
        }
    }
    // --- 6. 构建 Prompt ---
    const prompt = `
    【你的身份】: 你是一个高度智能的对话概括专家。

    【你的核心任务】:
    仔细阅读并总结以下对话记录。这段记录可能包含“线上聊天”和“线下互动描写”。
    请将它们视为一个连贯的故事，提取其中的**关键事件、情感变化和重要互动**。

${customInstruction} 
    【总结标准 (你必须严格遵守)】:
    1.  **【二合一原则】**: 请生成 **${summaryPointCount}条** 总结点。
    2.  **【全景视角】**: 必须同时包含线上聊天的内容和线下模式（如果有）发生的剧情。
    3.  **【第三人称视角】**: 总结中严禁使用“我”或“你”，必须使用角色的名字（${activePersona.name} 和 ${friend.name}）。
    4.  **【特殊事件】**: 如果遇到转账、红包、送礼等事件，请务必记录。

    【【【输出格式铁律】】】:
    你的回复必须是一个纯净的JSON对象，其中只包含一个键 "summary_points"。
    - "summary_points" 的值必须是一个字符串数组 \`[]\`。
    - 数组中必须包含不多不少，正好 **${summaryPointCount}条** 总结。

    【以下是需要你总结的对话记录】:
    ---
    ${chatContext}
    ---

    现在，请严格按照以上所有规则，开始你的概括工作。`;

    // --- 7. 发送请求 ---
    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.5
            })
        });

        if (!response.ok) throw new Error(`API请求失败: ${response.status}`);
        
        const data = await response.json();
        const responseText = data.choices?.[0]?.message?.content;

        if (!responseText) throw new Error("AI返回内容为空。");

        // --- 8. 智能JSON提取 ---
        const firstBracket = responseText.indexOf('{');
        const lastBracket = responseText.lastIndexOf('}');
        if (firstBracket === -1 || lastBracket === -1) throw new Error("AI未返回有效JSON对象。");

        const jsonString = responseText.substring(firstBracket, lastBracket + 1);
        const responseData = JSON.parse(jsonString);
        
        // --- 9. 处理结果 ---
        if(responseData.summary_points && Array.isArray(responseData.summary_points)){
            // 成功！
            // 将总结点 和 这一批消息的截止时间 传给编辑弹窗
            openSummaryEditModal(responseData.summary_points, newCoveredUpTo);
        } else {
            throw new Error("JSON格式缺少 summary_points 数组。");
        }
        
    } catch (error) {
        console.error("生成总结出错:", error);
        showAlert(`生成总结失败: ${error.message}`);
    }
}

// --- ↓↓↓ 请从这里开始复制所有新函数 ↓↓↓ ---

/**
 * 智能判断：打开好友设置还是群聊设置
 */

function openFriendOrGroupSettings() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (friend.isGroup) {
        openGroupSettings();
    } else {
        openFriendSettings();
    }
}

/**
 * 打开群聊设置页面
 */
function openGroupSettings() {
    const group = friends.find(f => f.id === currentChatFriendId);
    if (!group || !group.isGroup) return;

    // 填充当前群聊信息
    document.getElementById('editGroupName').value = group.name;

    const avatarUpload = document.getElementById('editGroupAvatarUpload');
    const avatarPreview = document.getElementById('editGroupAvatarPreview');
    if (group.avatarImage) {
        avatarUpload.style.backgroundImage = `url(${group.avatarImage})`;
        avatarPreview.textContent = '';
    } else {
        avatarUpload.style.backgroundImage = '';
        avatarPreview.textContent = '群';
    }
    
    // 渲染群成员列表
    renderGroupMemberList(group.id);

document.getElementById('memorySharingToggle').checked = group.memorySharingEnabled;

    setActivePage('groupSettingsScreen');
 
document.getElementById('selectPersonaItemGroup_Group').style.display = 'block'; 
}

                                // --- ↓↓↓ 请从这里开始复制，完整替换旧函数 ↓↓↓ ---

/**
 * 渲染群成员列表 (V3.0 - 含邀请功能)
 * @param {string} groupId - 群聊ID
 */
function renderGroupMemberList(groupId) {
    const group = friends.find(f => f.id === groupId);
    const memberListContainer = document.getElementById('groupMembersList');
    memberListContainer.innerHTML = '';

    if (!group) return;

    // 1. 排序：自己排最前
    const sortedMembers = [...group.members].sort((a, b) => {
        if (a === userProfile.id) return -1;
        if (b === userProfile.id) return 1;
        return 0;
    });
    
    // 2. 渲染现有成员
    sortedMembers.forEach(memberId => {
        const member = getAuthorById(memberId);
        if (!member) return;

        const item = document.createElement('div');
        item.className = 'friend-item';

        const avatarHtml = member.avatarImage 
            ? `<div class="friend-avatar" style="background-image: url('${member.avatarImage}')"></div>` 
            : `<div class="friend-avatar">${member.avatar || member.name.substring(0,1)}</div>`;
        
        // 移除按钮 (自己不能移除自己)
        const removeButtonHtml = member.id !== userProfile.id
            ? `<button class="select-btn" style="background-color: #ff3b30; font-size: 12px; padding: 4px 10px;" onclick="removeGroupMember('${groupId}', '${member.id}')">移除</button>`
            : '<span style="font-size:12px; color:#999;">群主</span>';

        item.innerHTML = `
            ${avatarHtml}
            <div class="friend-info">
                <div class="friend-name">${member.name}</div>
            </div>
            ${removeButtonHtml}
        `;
        memberListContainer.appendChild(item);
    });

    // --- 【新增】底部邀请按钮 ---
    const inviteBtn = document.createElement('div');
    inviteBtn.className = 'friend-item';
    inviteBtn.style.cssText = "justify-content: center; cursor: pointer; border-top: 1px dashed #eee; margin-top: 10px; padding-top: 15px;";
    inviteBtn.onclick = () => openInviteToChatGroupModal();
    
    inviteBtn.innerHTML = `
        <div style="display: flex; align-items: center; gap: 5px; color: #000; font-weight: 500;">
            <div style="width: 30px; height: 30px; border-radius: 50%; border: 1px dashed #999; display: flex; align-items: center; justify-content: center;">
                <i class="ri-add-line"></i>
            </div>
            <span>邀请好友</span>
        </div>
    `;
    memberListContainer.appendChild(inviteBtn);
}

/**
 * 处理群聊头像上传
 */
let tempEditingGroupAvatar = '';
function handleEditGroupAvatarUpload(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            tempEditingGroupAvatar = e.target.result;
            const previewContainer = document.getElementById('editGroupAvatarUpload');
            const previewText = document.getElementById('editGroupAvatarPreview');
            previewContainer.style.backgroundImage = `url(${e.target.result})`;
            previewText.textContent = '';
        };
        reader.readAsDataURL(file);
    }
}

/**
 * 保存群聊设置的更改
 */
async function saveGroupSettings() {
    const group = friends.find(f => f.id === currentChatFriendId);
    if (!group) return;

    const newName = document.getElementById('editGroupName').value.trim();
    if (!newName) return showAlert('群聊名称不能为空');
    
    group.name = newName;
    if (tempEditingGroupAvatar) {
        group.avatarImage = tempEditingGroupAvatar;
        tempEditingGroupAvatar = ''; // 重置临时变量
    }

    await saveData();
    
    // 实时更新聊天窗口的标题和好友列表
    document.getElementById('chatTitle').textContent = `${group.name} (${group.members.length})`;
    updateFriendList(); 
    
    showAlert('群聊设置已保存');
    backToChatSettings();
}

/**
 * 从群聊中移除一个成员
 * @param {string} groupId - 群聊ID
 * @param {string} memberIdToRemove - 要移除的成员ID
 */
function removeGroupMember(groupId, memberIdToRemove) {
    const member = getAuthorById(memberIdToRemove);
    showConfirm(`确定要将“${member.name}”移出群聊吗？`, async (confirmed) => {
        if (!confirmed) return;

        const group = friends.find(f => f.id === groupId);
        if (!group) return;

        group.members = group.members.filter(id => id !== memberIdToRemove);
        
        // 实时更新聊天标题的成员数量
        document.getElementById('chatTitle').textContent = `${group.name} (${group.members.length})`;
        
        await saveData();
        
        // 重新渲染成员列表以立即看到效果
        renderGroupMemberList(groupId);
        
        showAlert(`已将“${member.name}”移出群聊。`);
    });
}

// --- ↑↑↑ 请在这里结束复制 ---

// ↓↓↓ 3.2 添加所有新的红包函数 ↓↓↓

/**
 * 打开“发红包”弹窗
 */
function openRedEnvelopeModal() {
    const group = friends.find(f => f.id === currentChatFriendId);
    if (!group || !group.isGroup) return;

    // 重置输入框
    document.getElementById('redEnvelopeAmount').value = '';
    document.getElementById('redEnvelopeCount').value = '';
    document.getElementById('redEnvelopeRemark').value = '';
    document.getElementById('redEnvelopeRemark').placeholder = `恭喜发财，大吉大利`;

    // 更新红包个数输入框的 placeholder
    document.getElementById('redEnvelopeCount').placeholder = `本群共 ${group.members.length} 人`;

    document.getElementById('redEnvelopeModal').classList.add('show');
    hideFunctionMenus();
}

/**
 * 关闭“发红包”弹窗
 */
function closeRedEnvelopeModal() {
    document.getElementById('redEnvelopeModal').classList.remove('show');
}

// 修改后的发红包，只负责验证
async function sendGroupRedEnvelope() {
    const group = friends.find(f => f.id === currentChatFriendId);
    const amount = parseFloat(document.getElementById('redEnvelopeAmount').value);
    const count = parseInt(document.getElementById('redEnvelopeCount').value, 10);
    let remark = document.getElementById('redEnvelopeRemark').value.trim();

    if (isNaN(amount) || amount <= 0) return showAlert('请输入有效的红包金额。');
    if (isNaN(count) || count <= 0) return showAlert('请输入有效的红包个数。');
    if (!remark) remark = '恭喜发财，大吉大利';

    closeRedEnvelopeModal(); // 先关掉输入金额的弹窗
    // 调用支付流程
    startPaymentProcess('redEnvelope', amount, { count, remark });
}

// 新增：真正的红包发送逻辑
async function executeRedEnvelopeSend() {
    const { amount, params } = pendingTransaction;
    const group = friends.find(f => f.id === currentChatFriendId);
    
    const redEnvelopeData = {
        id: `re_${generateUniqueId()}`,
        totalAmount: amount,
        totalCount: params.count,
        remark: params.remark,
        claimedBy: [], 
        remainingPackets: splitRedEnvelope(amount, params.count), 
        userClaimed: false 
    };

    const msg = await saveChatMessage(currentChatFriendId, 'sent', JSON.stringify(redEnvelopeData), '', null, 'group_red_envelope');
    addMessageToDOM(msg, group);

    await saveData();
    updateWalletDisplay();
    document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
}

// ↓↓↓ 3.2 粘贴这3个新函数到 sendGroupRedEnvelope 的下方 ↓↓↓

/**
 * 核心功能：处理红包卡片的点击事件
 * @param {string} messageId - 红包消息的ID
 */
function handleRedEnvelopeClick(messageId) {
    const history = chatHistories[currentChatFriendId];
    const msg = history.find(m => m.id === messageId);
    if (!msg) return;

    const data = JSON.parse(msg.content);

    if (msg.type === 'sent' && !data.userClaimed) {
        // 如果是你发的，并且你还没领 -> 显示“开”红包动画
        openRedEnvelopeAnimation(messageId);
    } else {
        // 其他情况（你发的且领了、别人发的） -> 直接显示详情
        openRedEnvelopeDetails(messageId);
    }
}

/**
 * 打开“开红包”的动画弹窗
 * @param {string} messageId - 红包消息的ID
 */
function openRedEnvelopeAnimation(messageId) {
    const modal = document.getElementById('openRedEnvelopeModal');
    const button = document.getElementById('openRedEnvelopeButton');
    
    modal.classList.add('show');
    
    // 绑定点击事件，点击后领取红包
    button.onclick = () => claimUserRedEnvelope(messageId);

    // 点击背景关闭
    modal.onclick = (e) => {
        if (e.target === modal) {
            modal.classList.remove('show');
        }
    };
}

/**
 * 核心功能：用户自己领取红包
 * @param {string} messageId - 红包消息的ID
 */
async function claimUserRedEnvelope(messageId) {
    const history = chatHistories[currentChatFriendId];
    const msgIndex = history.findIndex(m => m.id === messageId);
    if (msgIndex === -1) return;

    const data = JSON.parse(history[msgIndex].content);

    // 如果红包已经被领完了，或者你已经领过了
    if (data.remainingPackets.length === 0 || data.userClaimed) {
        document.getElementById('openRedEnvelopeModal').classList.remove('show');
        openRedEnvelopeDetails(messageId); // 直接显示详情
        return;
    }

    // 播放旋转动画
    const button = document.getElementById('openRedEnvelopeButton');
    button.style.transform = 'rotateY(360deg)';

    // 从“待领取池”里拿出一个红包
    const claimedAmount = data.remainingPackets.pop();
    
    // 更新你的钱包余额
    userProfile.balance += claimedAmount;

    // 记录你的领取信息
    data.claimedBy.push({
        userId: userProfile.id,
        amount: claimedAmount,
        timestamp: new Date().toISOString()
    });
    data.userClaimed = true; // 标记你已领取

    // 更新消息数据并保存
    history[msgIndex].content = JSON.stringify(data);
    await saveData();
    
    // 更新UI
    updateWalletDisplay();
    updateRedEnvelopeCard(messageId); // 刷新聊天界面的卡片状态

    // 动画结束后，关闭“开”红包弹窗，并立即打开详情弹窗
    setTimeout(() => {
        document.getElementById('openRedEnvelopeModal').classList.remove('show');
        button.style.transform = ''; // 重置动画
        openRedEnvelopeDetails(messageId);
    }, 500);
}

/**
 * 工具函数：拆分红包金额
 * @param {number} totalAmount - 总金额
 * @param {number} numPackets - 红包数量
 * @returns {Array<number>} - 一个包含每个小红包金额的数组
 */
function splitRedEnvelope(totalAmount, numPackets) {
    const packets = [];
    let remainingAmount = totalAmount;
    let remainingPackets = numPackets;

    for (let i = 0; i < numPackets - 1; i++) {
        const maxAmount = remainingAmount - (remainingPackets - 1) * 0.01;
        const minAmount = 0.01;
        const amount = Math.random() * (maxAmount - minAmount) + minAmount;
        
        const packetAmount = parseFloat(amount.toFixed(2));
        packets.push(packetAmount);
        remainingAmount -= packetAmount;
        remainingPackets--;
    }

    packets.push(parseFloat(remainingAmount.toFixed(2))); // 最后一个包是剩余的所有金额
    return packets.sort(() => Math.random() - 0.5); // 打乱顺序
}

// 【【【V2 - 流程修正版】】】
// 请用这个新版本完整替换旧的 triggerAiRedEnvelopeClaim 函数
async function triggerAiRedEnvelopeClaim(messageId) {
    const group = friends.find(f => f.id === currentChatFriendId);
    const history = chatHistories[currentChatFriendId];
    const msgIndex = history.findIndex(m => m.id === messageId);

    // 安全检查，如果找不到群聊或红包消息，则直接进入普通聊天
    if (!group || msgIndex === -1) {
        receiveMessage(currentChatFriendId);
        return;
    }

    let redEnvelopeData = JSON.parse(history[msgIndex].content);
    
    // 找出所有还未领取红包的AI成员
    const claimedAiIds = new Set(redEnvelopeData.claimedBy.map(c => c.userId));
    const unclaimedAiMembers = group.members.filter(id => id !== userProfile.id && !claimedAiIds.has(id));

    let hasAnyoneClaimed = false; // 标记是否有AI成功领取了红包

    for (const aiMemberId of unclaimedAiMembers) {
        // 如果红包池已经空了，就提前结束循环
        if (redEnvelopeData.remainingPackets.length === 0) break;

        // 模拟0.5到1.5秒的随机领取延迟
        await new Promise(res => setTimeout(res, 500 + Math.random() * 1000));
        
        // 从红包池中取出一个金额
        const claimedAmount = redEnvelopeData.remainingPackets.pop();
        
        // 记录领取信息
        redEnvelopeData.claimedBy.push({
            userId: aiMemberId,
            amount: claimedAmount,
            timestamp: new Date().toISOString()
        });
        
        // 创建系统提示消息
        const aiMember = getAuthorById(aiMemberId);
        const tipContent = `${aiMember.name}领取了你的红包`;
        const systemTipMsg = await saveChatMessage(currentChatFriendId, 'system', tipContent, '', null, 'system_tip');
        
        // 更新红包数据并保存
        history[msgIndex].content = JSON.stringify(redEnvelopeData);
        await saveData();
        
        // 在UI上更新红包卡片和显示系统提示
        updateRedEnvelopeCard(messageId);
        addMessageToDOM(systemTipMsg, group);
        document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
        
        hasAnyoneClaimed = true; // 标记至少有一个AI领取了
    }

    // 【【【核心衔接逻辑】】】
    // 在所有AI都领取完毕后，如果确实有AI领取了红包，
    // 就再次调用 receiveMessage，让AI们对领取红包这件事发表评论，继续聊天。
    if (hasAnyoneClaimed) {
        console.log("AI红包领取完毕，开始生成后续对话...");
        receiveMessage(currentChatFriendId);
    }
}


// ↓↓↓ 3.3 用这个完整的新函数替换旧的 openRedEnvelopeDetails ↓↓↓
function openRedEnvelopeDetails(messageId) {
    const history = chatHistories[currentChatFriendId];
    const msg = history.find(m => m.id === messageId);
    if (!msg) return;

    const data = JSON.parse(msg.content);
    const fromUser = getAuthorById(msg.senderId);
    
    document.getElementById('redEnvelopeDetailsRemark').textContent = data.remark;
    document.getElementById('redEnvelopeDetailsFrom').textContent = `${fromUser.name}的红包`;

    // --- 核心修改：显示更详细的状态信息 ---
    const totalAmountFormatted = data.totalAmount.toFixed(2);
    let statusText = `已领取${data.claimedBy.length}/${data.totalCount}个，共${totalAmountFormatted}元`;
    if (data.claimedBy.length >= data.totalCount) {
        statusText = `全部红包已被领取完`;
    }
    document.getElementById('redEnvelopeDetailsStatus').textContent = statusText;
    // --- 修改结束 ---

    const claimList = document.getElementById('redEnvelopeClaimList');
    claimList.innerHTML = '';

    const claims = data.claimedBy;
    let bestLuckAmount = 0;
    // --- 核心修改：只有领完了才显示“手气最佳” ---
    if (claims.length > 0 && claims.length === data.totalCount) {
        bestLuckAmount = Math.max(...claims.map(c => c.amount));
    }
    // --- 修改结束 ---

    claims.forEach(claim => {
        const user = getAuthorById(claim.userId);
        const item = document.createElement('div');
        item.className = 'claim-list-item';

        const avatarHtml = user.avatarImage 
            ? `<div class="claim-avatar" style="background-image: url(${user.avatarImage})"></div>` 
            : `<div class="claim-avatar">${user.avatar || user.name.substring(0,1)}</div>`;
        
        const isBestLuck = claim.amount === bestLuckAmount && bestLuckAmount > 0;

                // --- 这是修改后的代码 ---
                // --- 这是修改后的代码 ---
        item.innerHTML = `
            ${avatarHtml}
            <div class="claim-info">
                <div class="claim-name">
                    ${user.name} 
                    ${isBestLuck ? '<span class="claim-best-luck">手气最佳</span>' : ''} 
                </div>
                <div class="claim-time">${new Date(claim.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
            </div>
            <div class="claim-amount">
                ${claim.amount.toFixed(2)} 元
            </div>
        `;
        // --- 修改结束 ---
        // --- 修改结束 ---
        claimList.appendChild(item);
    });

    document.getElementById('redEnvelopeDetailsModal').classList.add('show');
}

/**
 * 关闭红包详情弹窗
 */
function closeRedEnvelopeDetailsModal() {
    document.getElementById('redEnvelopeDetailsModal').classList.remove('show');
}

/**
 * 工具函数：当红包状态更新时，刷新聊天界面上的卡片
 * @param {string} messageId - 红包消息的ID
 */
function updateRedEnvelopeCard(messageId) {
    const cardElement = document.querySelector(`.message[data-message-id="${messageId}"] .red-envelope-card`);
    if (!cardElement) return;

    const history = chatHistories[currentChatFriendId];
    const msg = history.find(m => m.id === messageId);
    if (!msg) return;

    const data = JSON.parse(msg.content);
    const statusTextElement = cardElement.querySelector('.red-envelope-status-text');

    if (data.claimedBy.length >= data.totalCount) {
        cardElement.classList.add('opened');
        statusTextElement.textContent = `红包已被领完`;
    } else {
        statusTextElement.textContent = `领取红包`;
    }
}
// ↑↑↑ 3.2 在这里结束粘贴 ↑↑↑

// --- [新增] 语音通话功能核心代码 ---

/**
 * 用户主动发起语音通话
 */
function startVoiceCall() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend || friend.isGroup) {
        showAlert("只能与单个好友进行语音通话。");
        return;
    }

    voiceCallFriendId = friend.id;
    isCallActive = true;
    
    const callScreen = document.getElementById('voiceCallScreen');
    const bg = document.getElementById('voiceCallBg');
    const avatar = document.getElementById('voiceCallAvatar');
    const name = document.getElementById('voiceCallName');
    const status = document.getElementById('voiceCallStatus');
    const log = document.getElementById('voiceCallLog');

    // 设置通话界面信息
    name.textContent = friend.remark || friend.name;
    if (friend.avatarImage) {
        avatar.style.backgroundImage = `url(${friend.avatarImage})`;
        bg.style.backgroundImage = `url(${friend.avatarImage})`;
    } else {
        avatar.style.backgroundImage = '';
        bg.style.backgroundImage = '';
        avatar.textContent = friend.avatar || friend.name.substring(0, 1);
    }
    
    status.textContent = "等待对方接听...";
    log.innerHTML = ''; // 清空通话日志
    document.getElementById('voiceCallInputArea').style.display = 'none'; // 初始隐藏输入框
    document.getElementById('voiceCallControls').style.display = 'flex'; // 显示控制按钮
    
    setActivePage('voiceCallScreen');
    hideFunctionMenus();

    // 模拟AI在短暂延迟后接听电话
    setTimeout(() => {
        if (isCallActive && voiceCallFriendId === friend.id) {
            status.textContent = "00:00";
            callStartTime = new Date();
            callTimerInterval = setInterval(updateCallTimer, 1000);
            
            document.getElementById('voiceCallInputArea').style.display = 'flex'; // 显示输入框和按钮
            
            // AI接听后，可能会说一句话
            requestAICallResponse('(你接听了用户的语音通话，请说一句开场白。)');
    }
    }, 2000 + Math.random() * 2000); // 模拟2-4秒的接听延迟
}

/**
 * 更新通话计时器
 */
function updateCallTimer() {
    if (!callStartTime) return;
    const now = new Date();
    const diff = Math.floor((now - callStartTime) / 1000);
    const minutes = String(Math.floor(diff / 60)).padStart(2, '0');
    const seconds = String(diff % 60).padStart(2, '0');
    document.getElementById('voiceCallStatus').textContent = `${minutes}:${seconds}`;
}

/**
 * 结束语音通话
 */

/**
 * [V3 修正版] 结束语音通话
 */
async function endVoiceCall() {
    if (!isCallActive) return;

    const callDuration = document.getElementById('voiceCallStatus').textContent;
    const friend = friends.find(f => f.id === voiceCallFriendId);

    if (friend) {
        // 清除AI的“正在输入”状态
        aiReplyingSet.delete(friend.id);

        // 如果当前聊天是此人，则恢复标题
        if (currentChatFriendId === friend.id) {
            const chatTitle = friend.isGroup ? `${friend.name} (${friend.members.length})` : (friend.remark || friend.name);
            document.getElementById('chatTitle').textContent = chatTitle;
        }
        
        const callEndMessage = `通话结束，时长 ${callDuration}`;
        // 1. 将通话结束作为一个“系统提示”存入聊天记录，这样AI就能看到
        await saveChatMessage(voiceCallFriendId, 'system', callEndMessage, '', null, 'system_tip');

        // 2. 如果当前就在这个聊天界面，则直接创建一个居中的时间提示并显示出来
        if (currentChatFriendId === voiceCallFriendId) {
            const container = document.getElementById('chatMessages');
            const timeDiv = document.createElement('div');
            timeDiv.className = 'chat-timestamp'; // 复用时间戳的居中样式
            timeDiv.textContent = callEndMessage;
            container.appendChild(timeDiv);
            container.scrollTop = container.scrollHeight; // 滚动到底部
        }
        
        // 【【【核心修复】】】:
        // 我们已经删除了这里原来多余且导致错误的 "if (currentChatFriendId === voiceCallFriendId) { addMessageToDOM(msgData, friend); }" 代码块。
    }

    // 重置所有通话相关的状态变量
    isCallActive = false;
    clearInterval(callTimerInterval);
    callStartTime = null;
    voiceCallFriendId = null;

    // 切换回聊天界面
    setActivePage('chatScreen');
}

/**
 * AI主动呼叫时，显示来电界面
 * @param {string} friendId - 呼叫者的ID
 */
function showIncomingCall(friendId) {
    const friend = friends.find(f => f.id === friendId);
    if (!friend) return;

    incomingCallData = { friendId: friendId };
    
    const incomingScreen = document.getElementById('incomingCallScreen');
    const bg = document.getElementById('incomingCallBg');
    const avatar = document.getElementById('incomingCallAvatar');
    const name = document.getElementById('incomingCallName');
    
    name.textContent = friend.remark || friend.name;
    if (friend.avatarImage) {
        avatar.style.backgroundImage = `url(${friend.avatarImage})`;
        bg.style.backgroundImage = `url(${friend.avatarImage})`;
    } else {
        avatar.style.backgroundImage = '';
        bg.style.backgroundImage = '';
        avatar.textContent = friend.avatar || friend.name.substring(0, 1);
    }
    
    setActivePage('incomingCallScreen');
}

/**
 * 用户接听AI的来电
 */
function acceptCall() {
    if (!incomingCallData) return;
    
    const friendId = incomingCallData.friendId;
    
    // 隐藏来电界面
    document.getElementById('incomingCallScreen').classList.remove('active');
    
    // 打开通话界面
    startVoiceCallFromAccept(friendId);
    incomingCallData = null;
}

/**
 * 用户拒绝AI的来电
 */
async function declineCall() {
    if (!incomingCallData) return;
    
    const friendId = incomingCallData.friendId;
    const friend = friends.find(f => f.id === friendId);

    // 隐藏来电界面并返回聊天界面
    setActivePage('chatScreen');
    
    // 在聊天记录中添加一条“已拒接”的系统消息
    const msgData = await saveChatMessage(friendId, 'system', '你已拒接对方的语音通话', '', null, 'system_tip');
    if (currentChatFriendId === friendId) {
        addMessageToDOM(msgData, friend);
    }

    incomingCallData = null;
}

/**
 * 这是接听电话后专用的启动函数，与用户主动拨打不同
 * @param {string} friendId - 呼叫者的ID
 */
function startVoiceCallFromAccept(friendId) {
    const friend = friends.find(f => f.id === friendId);
    if (!friend) return;

    voiceCallFriendId = friend.id;
    isCallActive = true;
    
    const callScreen = document.getElementById('voiceCallScreen');
    const bg = document.getElementById('voiceCallBg');
    const avatar = document.getElementById('voiceCallAvatar');
    const name = document.getElementById('voiceCallName');
    const status = document.getElementById('voiceCallStatus');
    const log = document.getElementById('voiceCallLog');
    
    name.textContent = friend.remark || friend.name;
    if (friend.avatarImage) {
        avatar.style.backgroundImage = `url(${friend.avatarImage})`;
        bg.style.backgroundImage = `url(${friend.avatarImage})`;
    } else {
        avatar.style.backgroundImage = '';
        bg.style.backgroundImage = '';
        avatar.textContent = friend.avatar || friend.name.substring(0, 1);
    }

    status.textContent = "00:00";
    log.innerHTML = '';
    document.getElementById('voiceCallInputArea').style.display = 'none';
    document.getElementById('voiceCallControls').style.display = 'flex';
    
    setActivePage('voiceCallScreen');
    
    // 直接开始计时
    callStartTime = new Date();
    callTimerInterval = setInterval(updateCallTimer, 1000);
    document.getElementById('voiceCallInputArea').style.display = 'flex'; // 显示输入框和按钮
}

           // ↓↓↓ A. 请用这个新版本完整替换旧的 regenerateAiResponse 函数 ↓↓↓
/**
 * [V2 修正版] 重新生成AI的回复 (兼容单聊与群聊、线上与线下)
 * @param {string} startMessageId - 用户长按的那条消息的ID，作为查找的“锚点”
 */
async function regenerateAiResponse(startMessageId) {
    hideMessageMenu(); // 隐藏长按菜单

    const history = chatHistories[currentChatFriendId] || [];
    const startIndex = history.findIndex(m => m.id === startMessageId);

    if (startIndex === -1) {
        showAlert('发生错误，找不到要重试的消息。');
        return;
    }

    const messagesToDeleteIds = new Set();
    messagesToDeleteIds.add(startMessageId);

    for (let i = startIndex - 1; i >= 0; i--) {
        const msg = history[i];
        if (msg.type === 'received') {
            messagesToDeleteIds.add(msg.id);
        } else {
            break;
        }
    }

    for (let i = startIndex + 1; i < history.length; i++) {
        const msg = history[i];
        if (msg.type === 'received') {
            messagesToDeleteIds.add(msg.id);
        } else {
            break;
        }
    }

    if (messagesToDeleteIds.size === 0) return;

    messagesToDeleteIds.forEach(id => {
        const element = document.querySelector(`.message[data-message-id="${id}"]`);
        if (element) element.remove();
    });

    chatHistories[currentChatFriendId] = history.filter(msg => !messagesToDeleteIds.has(msg.id));
    
    await saveData();

      // --- 【核心修复！！！】 ---
    // 在这里判断当前模式，调用正确的AI回复函数
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (friend && friend.isOfflineMode) {
        requestOfflineAIResponse();
    } else {
        receiveMessage(currentChatFriendId);
    }
    // --- 【修复结束】 ---
}
// ↑↑↑ 替换到此结束 ↑↑↑
        
                // 【【【修改后】】】
function cancelBubbleSettings() {
    // 取消时，只需重新加载一遍数据即可覆盖掉未保存的修改
    loadData().then(() => {
        // 如果当前在聊天，则重新应用一次正确的样式
        if (currentChatFriendId) {
            applyAppearanceForChat(currentChatFriendId);
        }
        backToTheme(); // 返回主题设置页
    });
}
        
        // ↓↓↓ 第4步：从这里开始复制所有新增的JavaScript函数 ↓↓↓

// --- 人设管理系统核心函数 ---

/**
 * 打开“人设列表”页面
 */
function openPersonaList() {
    setActivePage('personaListScreen');
    renderPersonaList();
}

/**
 * 渲染人设列表到页面上
 */
function renderPersonaList() {
    const container = document.getElementById('personaListContainer');
    container.innerHTML = '';
    userPersonas.forEach(persona => {
        const item = document.createElement('div');
        item.className = 'friend-item';
        item.onclick = () => openPersonaEditModal(persona.id);
        
        const avatarHtml = persona.avatarImage
            ? `<div class="friend-avatar" style="background-image: url('${persona.avatarImage}');"></div>`
            : `<div class="friend-avatar">${persona.avatar || persona.name.substring(0, 1)}</div>`;

        item.innerHTML = `
            ${avatarHtml}
            <div class="friend-info">
                <div class="friend-name">${persona.name}</div>
            </div>
        `;
        container.appendChild(item);
    });
}

/**
 * 打开 添加/编辑人设 的弹窗
 * @param {string | null} personaId - 如果是编辑，则传入人设ID；如果是新增，则传入null
 */
function openPersonaEditModal(personaId) {
    currentEditingPersonaId = personaId;
    const modal = document.getElementById('personaEditModal');
    const title = document.getElementById('personaEditTitle');
    const deleteBtn = document.getElementById('deletePersonaBtn');
    
    const avatarUpload = document.getElementById('personaAvatarUpload');
    const avatarPreview = document.getElementById('personaAvatarPreview');
    const nameInput = document.getElementById('personaNameInput');
    const personalityInput = document.getElementById('personaPersonalityInput');
    const backgroundInput = document.getElementById('personaBackgroundInput');
    const patActionInput = document.getElementById('personaPatActionInput');

    if (personaId) {
        // --- 编辑模式 ---
        const persona = userPersonas.find(p => p.id === personaId);
        if (!persona) return;
        
        title.textContent = '编辑人设';
        nameInput.value = persona.name;
        personalityInput.value = persona.personality || '';
        backgroundInput.value = persona.background || '';
        patActionInput.value = persona.patAction || '';
        
        if (persona.avatarImage) {
            avatarUpload.style.backgroundImage = `url(${persona.avatarImage})`;
            avatarPreview.textContent = '';
        } else {
            avatarUpload.style.backgroundImage = '';
            avatarPreview.textContent = persona.avatar || '+';
        }

        // 默认人设不允许删除
        if (persona.id === 'default_user') {
            deleteBtn.style.display = 'none';
        } else {
            deleteBtn.style.display = 'block';
        }

    } else {
        // --- 新增模式 ---
        title.textContent = '添加新人设';
        nameInput.value = '';
        personalityInput.value = '';
        backgroundInput.value = '';
        patActionInput.value = '';
        avatarUpload.style.backgroundImage = '';
        avatarPreview.textContent = '+';
        deleteBtn.style.display = 'none';
    }
    
    modal.classList.add('show');
}

/**
 * 关闭 添加/编辑人设 的弹窗，并重置状态
 */
let tempPersonaAvatar = '';
function closePersonaEditModal() {
    document.getElementById('personaEditModal').classList.remove('show');
    currentEditingPersonaId = null;
    tempPersonaAvatar = ''; // 清空临时头像
    document.getElementById('personaAvatarUpload').style.backgroundImage = '';
    document.getElementById('personaAvatarPreview').textContent = '+';
}

/**
 * 处理人设头像的本地上传
 */
function handlePersonaAvatarUpload(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            tempPersonaAvatar = e.target.result;
            document.getElementById('personaAvatarUpload').style.backgroundImage = `url(${e.target.result})`;
            document.getElementById('personaAvatarPreview').textContent = '';
        };
        reader.readAsDataURL(file);
    }
}

/**
 * 保存人设（新增或修改）
 */
async function savePersona() {
    const name = document.getElementById('personaNameInput').value.trim();
    if (!name) return showAlert('昵称不能为空');

    // 将上面那段代码修改为下面这样：
const persona = currentEditingPersonaId ? userPersonas.find(p => p.id === currentEditingPersonaId) : null;

const personaData = {
    name: name,
    avatar: name.substring(0, 1),
    // 核心修改在这里！
    // 这行代码的意思是：如果是编辑模式，就先把原来人设的头像地址(persona.avatarImage)填上；如果是新增模式，才是空白。
    avatarImage: persona ? persona.avatarImage : '', 
    personality: document.getElementById('personaPersonalityInput').value.trim(),
    background: document.getElementById('personaBackgroundInput').value.trim(),
    patAction: document.getElementById('personaPatActionInput').value.trim(),
};

    if (currentEditingPersonaId) {
        // --- 更新现有的人设 ---
        const personaIndex = userPersonas.findIndex(p => p.id === currentEditingPersonaId);
        if (personaIndex > -1) {
            // 合并数据，保留旧ID和可能存在的旧头像
            userPersonas[personaIndex] = { ...userPersonas[personaIndex], ...personaData };
            if (tempPersonaAvatar) {
                userPersonas[personaIndex].avatarImage = tempPersonaAvatar;
            }
        }
    } else {
        // --- 添加新的人设 ---
        personaData.id = `user_${generateUniqueId()}`;
        if (tempPersonaAvatar) {
            personaData.avatarImage = tempPersonaAvatar;
        }
        userPersonas.push(personaData);
    }

    await saveData();
    renderPersonaList(); // 刷新列表
    closePersonaEditModal();
    showAlert('人设已保存！');
}

/**
 * 删除当前正在编辑的人设
 */
function deletePersona() {
    if (!currentEditingPersonaId || currentEditingPersonaId === 'default_user') return;

    showConfirm('确定要删除这个人设吗？此操作不可恢复。', async (confirmed) => {
        if (!confirmed) return;

        userPersonas = userPersonas.filter(p => p.id !== currentEditingPersonaId);
        
        // 检查是否有好友正在使用这个人设，如果有，则重置为默认人设
        friends.forEach(friend => {
            if (friend.activeUserPersonaId === currentEditingPersonaId) {
                friend.activeUserPersonaId = 'default_user';
            }
        });

        await saveData();
        renderPersonaList();
        closePersonaEditModal();
        showAlert('人设已删除。');
    });
}

// ↓↓↓ 请用这个新版本完整替换旧的 openPersonaSelectModal 函数 ↓↓↓
/**
 * 打开为人设选择的弹窗 (修正版)
 */
function openPersonaSelectModal() {
    const modal = document.getElementById('personaSelectModal');
    if (!modal) return;
    renderPersonaSelectModal(); // 先把列表内容准备好
    modal.classList.add('show'); // 正确地用 'show' class来显示弹窗
}
// ↑↑↑ 替换结束 ↑↑↑

// ↓↓↓ 请用这个新版本完整替换旧的 closePersonaSelectModal 函数 ↓↓↓
/**
 * 关闭人设选择弹窗 (修正版)
 */
function closePersonaSelectModal() {
    const modal = document.getElementById('personaSelectModal');
    if (modal) {
        modal.classList.remove('show'); // 正确地用移除 'show' class来隐藏弹窗
    }
}
// ↑↑↑ 替换结束 ↑↑↑

/**
 * 渲染人设选择列表到弹窗中
 */
function renderPersonaSelectModal() {
    const container = document.getElementById('personaSelectList');
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;
    
    container.innerHTML = '';
    const activePersonaId = friend.activeUserPersonaId || 'default_user';

    userPersonas.forEach(persona => {
        const item = document.createElement('div');
        // 如果当前人设是被选中的，就添加一个高亮class
        item.className = `friend-item ${persona.id === activePersonaId ? 'persona-active' : ''}`;
        item.onclick = () => confirmPersonaSelection(persona.id);
        
        const avatarHtml = persona.avatarImage
            ? `<div class="friend-avatar" style="background-image: url('${persona.avatarImage}');"></div>`
            : `<div class="friend-avatar">${persona.avatar || persona.name.substring(0, 1)}</div>`;

        item.innerHTML = `
            ${avatarHtml}
            <div class="friend-info">
                <div class="friend-name">${persona.name}</div>
            </div>
        `;
        container.appendChild(item);
    });
}

// ↓↓↓ 请用这个新版本完整替换旧的 confirmPersonaSelection 函数 ↓↓↓
/**
 * 确认选择人设并保存 (修正版)
 * @param {string} personaId - 被选中的人设ID
 */
async function confirmPersonaSelection(personaId) {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (friend) {
        friend.activeUserPersonaId = personaId;
        await saveData();
        showAlert('人设切换成功！');
        closePersonaSelectModal(); // 确保这里调用的是我们新的关闭函数
    }
}
// ↑↑↑ 替换结束 ↑↑↑

        /**
         * [最终修正版] 将保存的全局背景图应用到界面上，并切换透明模式
         */
        function applyQqAppGlobalBg() {
            const bgDiv = document.getElementById('qqAppBackground');
            const qqAppDiv = document.getElementById('qqApp');

            if (bgDiv && qqAppDiv) {
                if (qqAppGlobalBgImage) {
                    // 如果有背景图
                    // 1. 在“一楼”显示壁纸
                    bgDiv.style.backgroundImage = `url('${qqAppGlobalBgImage}')`;
                    // 2. 给QQApp这个大容器贴上“有背景”的标记，触发CSS透明规则
                    qqAppDiv.classList.add('has-global-bg');
                } else {
                    // 如果没有背景图 (比如被重置了)
                    // 1. 把“一楼”的壁纸撕掉
                    bgDiv.style.backgroundImage = 'none';
                    // 2. 把“有背景”的标记也撕掉，让CSS恢复原来的白色背景
                    qqAppDiv.classList.remove('has-global-bg');
                }
            }
        }
        
       
/**
 * 打开总结编辑弹窗
 * @param {string[]} summaryPoints - 总结点
 * @param {string} coveredUpTo - [新增] 这次总结覆盖到的最后一条消息的时间
 */
function openSummaryEditModal(summaryPoints, coveredUpTo) {
    const modal = document.getElementById('summaryEditModal');
    const textarea = document.getElementById('summaryEditTextarea');

    tempSummaryCoveredUpTo = coveredUpTo; // 暂存起来

    const formattedSummary = summaryPoints.map((point, index) => `${index + 1}. ${point}`).join('\n');
    
    textarea.value = formattedSummary;
    modal.classList.add('show');
}

/**
 * 关闭总结编辑弹窗
 */
function closeSummaryEditModal() {
    document.getElementById('summaryEditModal').classList.remove('show');
    currentSummaryFriendId = null; // 重置当前总结的好友ID
}

async function saveSummaryFromModal() {
    const textarea = document.getElementById('summaryEditTextarea');
    const editedSummary = textarea.value.trim();

    if (!editedSummary || !currentSummaryFriendId) {
        return closeSummaryEditModal();
    }

    if (!characterMemories[currentSummaryFriendId]) {
        characterMemories[currentSummaryFriendId] = [];
    }

    const summaryToSave = {
        id: generateUniqueId(),
        friendId: currentSummaryFriendId,
        content: editedSummary,
        timestamp: new Date().toISOString(), // 这是记忆生成的物理时间
        
        // 【核心修复】这是记忆内容的截止时间！
        // 如果没有暂存值（比如旧逻辑），就用当前时间兜底，但通常都会有
        coveredUpTo: tempSummaryCoveredUpTo || new Date().toISOString() 
    };

    const newId = await dbManager.set('memories', summaryToSave);
    summaryToSave.id = newId;
    characterMemories[currentSummaryFriendId].push(summaryToSave);
    
    // 刷新好友数据里的计数器
    // (这步其实是可选的，因为 getRealPendingTurnCount 会实时算，但更新一下更保险)
    const friend = friends.find(f => f.id === currentSummaryFriendId);
    if (friend) {
        // 重新计算剩余轮数并保存
        friend.turnCountSinceLastMemory = getRealPendingTurnCount(currentSummaryFriendId);
        await dbManager.set('friends', friend);
    }

    if (document.getElementById('memoryScreen').classList.contains('active')) {
        renderMemories(currentSummaryFriendId);
    }
    
    closeSummaryEditModal();
    showToast('总结已存入，进度已更新！');
}

// --- [新增] 手动总结与编辑功能 ---

// [修改版] 打开“手动输入轮数”的弹窗
function openManualSummaryModal() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;

    const pendingCount = getRealPendingTurnCount(friend.id);

    const modal = document.getElementById('manualSummaryModal');
    const title = modal.querySelector('.modal-title');
    const p = modal.querySelector('p');
    const input = document.getElementById('manualSummaryTurnsInput');

    title.textContent = "手动生成总结";
    
    // 【核心新增】更新当前选中的提示词显示
    updateCurrentSummaryPromptDisplay();

    if (pendingCount === 0) {
        p.innerHTML = `当前暂无新对话需要总结。<br>(所有对话都已包含在记忆中)`;
        input.value = 0;
        input.disabled = true;
    } else {
        p.innerHTML = `当前检测到 <b style="color:#ff6b35; font-size:18px;">${pendingCount}</b> 轮新对话未总结。<br>请输入本次要处理的轮数：`;
        input.value = pendingCount;
        input.disabled = false;
        input.max = pendingCount;
        input.placeholder = `最大 ${pendingCount}`;
    }

    modal.classList.add('show');
}

/**
 * 关闭“手动输入轮数”的弹窗
 */
function closeManualSummaryModal() {
    document.getElementById('manualSummaryModal').classList.remove('show');
}

/**
 * [修改版] 确认手动总结 (修复校验逻辑)
 */
async function confirmManualSummary() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;

    const input = document.getElementById('manualSummaryTurnsInput');
    const turnCount = parseInt(input.value, 10);
    
    // 【核心修复】：这里原来是读取 friend.turnCountSinceLastMemory，现在改为实时计算
    // 这样就和弹窗显示的数量（图1）保持一致了
    const maxPending = getRealPendingTurnCount(friend.id);

    if (isNaN(turnCount) || turnCount <= 0) {
        showAlert('请输入一个有效的正整数。');
        return;
    }

    // 拦截逻辑：不能总结“未来”的消息
    if (turnCount > maxPending) {
        showAlert(`当前只有 ${maxPending} 轮未总结，无法总结 ${turnCount} 轮。`);
        return;
    }

    closeManualSummaryModal();

    const loadingIndicator = document.getElementById('summaryLoadingIndicator');
    
    try {
        loadingIndicator.style.display = 'block';
        // 调用核心函数
        await generateSummary(currentChatFriendId, turnCount);
    } catch (error) {
        console.error("手动总结错误:", error);
        showAlert(`手动总结失败: ${error.message}`);
    } finally {
        loadingIndicator.style.display = 'none';
    }
}

/**
 * 打开“编辑记忆”弹窗
 * @param {string} memoryId - 要编辑的记忆ID
 */
function openMemoryEditModal(memoryId) {
    currentEditingMemoryId = memoryId;
    const memoriesForFriend = characterMemories[currentChatFriendId] || [];
    const memory = memoriesForFriend.find(m => m.id === memoryId);
    
    if (memory) {
        const modal = document.getElementById('memoryEditModal');
        const textarea = document.getElementById('memoryEditTextarea');
        textarea.value = memory.content;
        modal.classList.add('show');
    }
}

/**
 * 关闭“编辑记忆”弹窗
 */
function closeMemoryEditModal() {
    document.getElementById('memoryEditModal').classList.remove('show');
    currentEditingMemoryId = null; // 重置
}

/**
 * 保存编辑后的记忆内容
 */
async function saveEditedMemory() {
    if (!currentEditingMemoryId) return;

    const memoriesForFriend = characterMemories[currentChatFriendId] || [];
    const memoryIndex = memoriesForFriend.findIndex(m => m.id === currentEditingMemoryId);

    if (memoryIndex > -1) {
        const newContent = document.getElementById('memoryEditTextarea').value.trim();
        memoriesForFriend[memoryIndex].content = newContent;

        // 更新数据库中的对应记录
        await dbManager.set('memories', memoriesForFriend[memoryIndex]);

        // 刷新界面显示
        renderMemories(currentChatFriendId);
        closeMemoryEditModal();
        showToast('记忆已更新！');
    }
}

/**
 * [新增] 删除一条指定的记忆
 * @param {string} memoryId - 要删除的记忆ID
 */
async function deleteMemory(memoryId) {
    // 1. 弹出确认框，防止误删
    showConfirm('确定要删除这条记忆吗？此操作不可恢复。', async (confirmed) => {
        if (!confirmed) {
            return; // 如果用户点取消，就什么也不做
        }

        const memoriesForFriend = characterMemories[currentChatFriendId] || [];
        const memoryIndex = memoriesForFriend.findIndex(m => m.id === memoryId);

        if (memoryIndex > -1) {
            // 2. 从内存中删除
            memoriesForFriend.splice(memoryIndex, 1);

            // 3. 从数据库中删除，确保永久生效
            await dbManager.delete('memories', memoryId);

            // 4. 重新渲染列表，让界面立即刷新
            renderMemories(currentChatFriendId);

            // 5. 给用户一个成功的提示
            showToast('记忆已删除。');
        }
    });
}

/**
 * 新增：一键复制气泡格式的函数 (V2 - 多格式版)
 * @param {string} formatType - 'bubble_only' 或 'bubble_and_avatar'
 */
function copyBubbleFormat(formatType) {
    let cssFormat = '';
    let successMessage = '';

    if (formatType === 'bubble_only') {
        successMessage = '气泡格式已复制到剪贴板！';
        cssFormat = `/* “我”的气泡 (同时适配语音条) */
.message.sent .message-content,
.message.sent .voice-message-bar {
  background: #ffe0d0;
  border-radius: 5px;
}

/* “对方”的气泡 (同时适配语音条) */
.message.received .message-content,
.message.received .voice-message-bar {
  background: #EFEFEF;
}  `;
    } else if (formatType === 'bubble_and_avatar') {
        successMessage = '气泡+头像格式已复制到剪贴板！';
        cssFormat = `/* “我”的气泡样式 */
/* 关键：同时为普通气泡和语音条应用样式 */
.message.sent .message-content,
.message.sent .voice-message-bar {
  background-color: #D6EFFF; /* 气泡背景色: 淡蓝色 */
  border-radius: 18px;       /* 气泡圆角 */
  color: #333333;           /* 气泡内的文字颜色 */
}

/* “我”的头像框样式 */
.message.sent .chat-avatar {
  border: 3px solid #007AFF; /* 边框颜色: 与气泡搭配的蓝色 */
  border-radius: 12px;       /* 头像框圆角 */
  padding: 2px;
  background-color: white;
}

/* 好友的气泡样式 */
/* 关键：同时为普通气泡和语音条应用样式 */
.message.received .message-content,
.message.received .voice-message-bar {
  background-color: #F1F1F1; /* 气泡背景色: 浅灰色 */
  border-radius: 18px;       /* 气泡圆角 */
  color: #333333;           /* 气泡内的文字颜色 */
}

/* 好友的头像框样式 */
.message.received .chat-avatar {
  border: 3px solid #DCDCDC; /* 边框颜色: 比气泡稍深的灰色 */
  border-radius: 12px;       /* 头像框圆角 */
  padding: 2px;
  background-color: white;
} `;
    }

    if (cssFormat) {
        navigator.clipboard.writeText(cssFormat).then(() => {
            showAlert(successMessage);
        }).catch(err => {
            console.error('复制失败: ', err);
            showAlert('复制失败，请检查浏览器权限或手动复制。');
        });
    }
}

// --- 新增：HTML卡片编辑功能 ---

// 用于暂存正在编辑的卡片消息ID
let currentEditingCardId = null;

/**
 * 打开HTML卡片编辑弹窗
 */
function openHtmlCardEditor() {
    hideMessageMenu(); // 先关掉长按菜单
    const msgId = currentMessageElement.closest('.message').getAttribute('data-message-id');
    const msg = (chatHistories[currentChatFriendId] || []).find(m => String(m.id) === msgId);
    
    if (!msg || msg.contentType !== 'html_card') return;

    currentEditingCardId = msgId; // 暂存ID
    const modal = document.getElementById('htmlCardEditModal');
    const textarea = document.getElementById('htmlCardEditTextarea');
    
    textarea.value = msg.content; // 将卡片HTML代码填入编辑框
    modal.classList.add('show');
}

/**
 * 关闭HTML卡片编辑弹窗
 */
function closeHtmlCardEditor() {
    document.getElementById('htmlCardEditModal').classList.remove('show');
    currentEditingCardId = null; // 清空暂存的ID
}

/**
 * 保存编辑后的HTML卡片 (修正版：支持实时刷新Shadow DOM)
 */
async function saveHtmlCardEdit() {
    if (!currentEditingCardId) return;

    const newHtmlContent = document.getElementById('htmlCardEditTextarea').value;
    const history = chatHistories[currentChatFriendId] || [];
    const msgIndex = history.findIndex(m => String(m.id) === currentEditingCardId);

    if (msgIndex > -1) {
        // 1. 在后台数据中更新消息内容并保存（这部分是正确的，保持不变）
        history[msgIndex].content = newHtmlContent;
        await saveData();

        // 2. 【核心修复】找到并正确地更新界面上的卡片
        const messageDiv = document.querySelector(`.message[data-message-id="${currentEditingCardId}"]`);
        if (messageDiv) {
            const contentDiv = messageDiv.querySelector('.message-content');
            
            // 3. 确保我们能访问到这个卡片的 "样式沙箱" (Shadow DOM)
            if (contentDiv && contentDiv.shadowRoot) { 
                const shadow = contentDiv.shadowRoot;

                // 4. 像第一次创建时一样，分离出HTML和脚本
                const scriptRegex = /<script>([\s\S]*?)<\/script>/i;
                const scriptMatch = newHtmlContent.match(scriptRegex);
                const htmlOnly = newHtmlContent.replace(scriptRegex, '');

                // 5. 【关键】更新沙箱内部的 HTML 内容
                shadow.innerHTML = htmlOnly;

                // 6. 【关键】在沙箱内部重新执行新的脚本
                if (scriptMatch && scriptMatch[1]) {
                    try {
                        const scriptElement = document.createElement('script');
                        scriptElement.textContent = scriptMatch[1];
                        shadow.appendChild(scriptElement); // 将脚本添加到沙箱内，而不是主页面
                    } catch (e) {
                        console.error("在沙箱内执行更新后的卡片脚本时出错:", e);
                    }
                }
            }
        }
        
        showAlert('卡片已更新！');
        closeHtmlCardEditor();
    }
}

/**
 * [新增] 核心工具函数：将各种类型的消息内容，转换为AI能理解的、简洁的文本描述。
 * @param {object} msg - 消息对象
 * @returns {string} - 格式化后的、供AI阅读的文本摘要
 */
function summarizeMessageContentForAI(msg) {
    // 使用 switch 语句来处理不同类型的消息
    switch (msg.contentType) {
        case 'text':
            // 普通文本直接返回，但截断以防万一
            return msg.content.substring(0, 200);

        case 'image':
            // 告诉AI这里有一张图片
            return "[图片]";

        case 'emoji':
            // 告诉AI这里有一个表情，如果知道名字就带上名字
            return `[表情: ${msg.emojiName || '未知'}]`;

        case 'voice':
            // 告诉AI这是一条语音，并附上文字内容
            return `[语音消息]: ${msg.content.substring(0, 200)}`;

        case 'transfer_request':
            try {
                const data = JSON.parse(msg.content);
                const senderName = msg.type === 'sent' ? '你' : '对方';
                const receiverName = msg.type === 'sent' ? '对方' : '你';
                return `[转账]: ${senderName}向${receiverName}转账 ¥${parseFloat(data.amount).toFixed(2)} (备注: ${data.remark || '无'})`;
            } catch (e) {
                return "[一条转账消息]";
            }

        case 'transfer_accepted':
             
             if (msg.transfer_status === 'returned') {
                 return "[转账已被退回]";
             }
             return "[转账已被接收]";

        case 'location':
            try {
                const data = JSON.parse(msg.content);
                return `[位置分享]: ${data.name}`;
            } catch (e) {
                return "[一个位置分享]";
            }
        
        case 'poll':
            try {
                const data = JSON.parse(msg.content);
                return `[发起投票]: ${data.title}`;
            } catch (e) {
                return "[一个群投票]";
            }

        case 'group_red_envelope':
            try {
                const data = JSON.parse(msg.content);
                return `[发红包]: ${data.remark}`;
            } catch (e) {
                return "[一个红包]";
            }
        case 'fanqie_share_card':
            try {
                const data = JSON.parse(msg.content);
                // 关键：直接把我们准备好的大段文本喂给 AI
                return data.fullContentForAI; 
            } catch (e) {
                return "[分享了一篇番茄小说文]";
            }
            case 'gift_card':
            try {
                const data = JSON.parse(msg.content);
                // 【修改点】把描述改得非常直白，加上[系统通知]前缀
                // 告诉AI：这是给你的，你只需要收下和感谢
                return `[系统事件]: 用户向你赠送了礼物 "${data.name}" (价值 ¥${data.price})。请表现出开心、惊喜，并收下礼物，不要提及付款。`;
            } catch (e) {
                return "[用户送了礼物]";
            }
case 'lovers_invite':
    return `[发起了情侣空间邀请]`;
case 'lovers_accept':
    return `[同意了情侣关系]`;
        case 'system_tip':
             return `[系统提示]: ${msg.content}`;

        // 还可以根据需要添加更多case，比如语音通话、拍一拍等
        
        default:
            // 对于任何未知的或新的类型，返回一个通用的提示
            return "[一条特殊类型的消息]";
    }
}

/**
 * [新增] 获取或生成角色的“人设摘要”。
 * 它会先检查角色数据中是否已有摘要，如果没有，则调用AI生成并保存。
 * @param {object} friend - 角色对象
 * @returns {Promise<string>} - 返回人设摘要文本
 */
async function getOrGenerateRoleSummary(friend) {
    // 1. 检查缓存：如果这个角色已经有摘要了，就直接返回，避免重复生成
    if (friend.roleSummary) {
        return friend.roleSummary;
    }

    // 2. 如果没有摘要，就准备调用AI来生成
    console.log(`[人设总结器] 正在为 "${friend.name}" 生成人设摘要...`);
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings.apiUrl || !settings.apiKey || !friend.role) {
        // 如果API未设置或人设为空，就返回一个默认值
        return "一个普通人。";
    }

    // 3. 创建专门用于“总结人设”的AI指令
    const prompt = `请将以下角色设定，浓缩成一段不超过150字的、最能体现其核心性格与特点的简介。
    
    【原始设定】：
    ${friend.role}
    
    【你的任务】：
    只返回浓缩后的简介文本，不要添加任何额外的解释或标题。`;

    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.3 // 使用较低的温度以确保总结的准确性
            })
        });

        if (!response.ok) throw new Error(`API 请求失败: ${response.status}`);
        
        const data = await response.json();
        const summary = data.choices[0].message.content.trim();

        // 4. 将生成好的摘要，存回角色数据中，以便下次直接使用
        friend.roleSummary = summary;
        await dbManager.set('friends', friend); // 保存到数据库

        return summary;

    } catch (error) {
        console.error(`为 "${friend.name}" 生成人设摘要失败:`, error);
        // 即使失败，也返回一个安全的默认值，而不是让整个程序崩溃
        return (friend.role || '').substring(0, 200); // 截断原始人设作为备用
    }
}

/**
 * 【【【修改后】】】
 * 核心功能：将头像设置应用为CSS变量 (V3 - 角色独立版)
 */
function applyAvatarSettings() {
    // 1. 【新增】这是最关键的一步！
    //    在函数内部，我们调用之前创建的辅助函数，
    //    它会自动获取当前聊天角色（currentChatFriendId）的专属设置，
    //    如果该角色没有专属设置，则自动返回全局设置。
    const settings = getAppearanceSettingsForCharacter(currentChatFriendId);

    const root = document.documentElement;
    
    // 2. 【修改】下面所有的旧全局变量，都换成从 settings 对象里读取
    root.style.setProperty('--chat-avatar-size', `${settings.avatarSize}px`);
    root.style.setProperty('--chat-avatar-radius', `${settings.avatarRadius}px`);
    
    const frameOffset = -parseInt(settings.avatarFrameSize);
    root.style.setProperty('--chat-avatar-frame-offset', `${frameOffset}px`);

    root.style.setProperty('--chat-avatar-frame-url', settings.avatarFrameUrl ? `url(${settings.avatarFrameUrl})` : 'none');
    
    const allAvatars = document.querySelectorAll('.chat-avatar');
    allAvatars.forEach(avatar => {
        if (settings.avatarFrameUrl) {
            avatar.style.border = 'none';
        } else {
            avatar.style.border = ''; 
        }
    });

    root.style.setProperty('--chat-avatar-frame-offset-x', `${settings.avatarFrameOffsetX}px`);
    root.style.setProperty('--chat-avatar-frame-offset-y', `${settings.avatarFrameOffsetY}px`);
}

// 【【【修改后】】】
function updateAvatarSettings(type, value) {
    // 这个函数现在只负责更新UI上的数字显示，和触发预览更新
    // 真正的数值会在点击“保存”时，从UI控件上统一读取
    if (type === 'size') {
        document.getElementById('avatarSizeValue').textContent = `${value}px`;
    } else if (type === 'radius') {
        const size = document.getElementById('avatarSizeSlider').value;
        document.getElementById('avatarRadiusValue').textContent = value >= size / 2 ? '圆形' : `${value}px`;
    } else if (type === 'frameSize') {
        document.getElementById('avatarFrameSizeValue').textContent = `${value}px`;
    } else if (type === 'frameOffsetX') {
        document.getElementById('avatarFrameOffsetXValue').textContent = `${value}px`;
    } else if (type === 'frameOffsetY') {
        document.getElementById('avatarFrameOffsetYValue').textContent = `${value}px`;
    }
    
    // 无论哪个滑块动了，都调用预览更新函数
    updateBubblePreview();
}

async function handleAvatarFrameUpload(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = async (e) => {
            const selectedId = document.getElementById('characterAppearanceSelect').value;
            const target = document.getElementById('avatarFrameTargetSelect').value;
            
            if (!characterAppearanceSettings[selectedId]) {
                characterAppearanceSettings[selectedId] = {};
            }
            
            const imageUrl = e.target.result;
            if (target === 'sent') {
                characterAppearanceSettings[selectedId].sentAvatarFrameUrl = imageUrl;
            } else if (target === 'received') {
                characterAppearanceSettings[selectedId].receivedAvatarFrameUrl = imageUrl;
            } else { // both
                characterAppearanceSettings[selectedId].sentAvatarFrameUrl = imageUrl;
                characterAppearanceSettings[selectedId].receivedAvatarFrameUrl = imageUrl;
            }
            
            await saveData();
            updateBubblePreview();
        };
        reader.readAsDataURL(file);
    }
}

/**
     * 打开“输入头像框URL”的自定义弹窗
     */
    function openAvatarFrameUrlModal() {
        const modal = document.getElementById('avatarFrameUrlModal');
        // 将当前设置的URL填入输入框，方便用户查看或修改
        document.getElementById('avatarFrameUrlInput').value = chatAvatarFrameUrl;
        modal.classList.add('show');
    }

    /**
     * 关闭“输入头像框URL”的自定义弹窗
     */
    function closeAvatarFrameUrlModal() {
        document.getElementById('avatarFrameUrlModal').classList.remove('show');
    }

    async function confirmAvatarFrameUrl() {
    const url = document.getElementById('avatarFrameUrlInput').value.trim();
    const selectedId = document.getElementById('characterAppearanceSelect').value;
    const target = document.getElementById('avatarFrameTargetSelect').value;

    if (!characterAppearanceSettings[selectedId]) {
        characterAppearanceSettings[selectedId] = {};
    }
    
    if (target === 'sent') {
        characterAppearanceSettings[selectedId].sentAvatarFrameUrl = url;
    } else if (target === 'received') {
        characterAppearanceSettings[selectedId].receivedAvatarFrameUrl = url;
    } else { // both
        characterAppearanceSettings[selectedId].sentAvatarFrameUrl = url;
        characterAppearanceSettings[selectedId].receivedAvatarFrameUrl = url;
    }

    await saveData();
    updateBubblePreview();
    closeAvatarFrameUrlModal();
}

async function resetAvatarFrame() {
    const selectedId = document.getElementById('characterAppearanceSelect').value;
    const target = document.getElementById('avatarFrameTargetSelect').value;

    if (characterAppearanceSettings[selectedId]) {
        if (target === 'sent') {
            characterAppearanceSettings[selectedId].sentAvatarFrameUrl = '';
        } else if (target === 'received') {
            characterAppearanceSettings[selectedId].receivedAvatarFrameUrl = '';
        } else { // both
            characterAppearanceSettings[selectedId].sentAvatarFrameUrl = '';
            characterAppearanceSettings[selectedId].receivedAvatarFrameUrl = '';
        }
        await saveData();
        updateBubblePreview();
    }
}

// ↑↑↑ 粘贴到这里结束 ↑↑↑

// ↓↓↓ 第3步 D：将以下所有新增的JS函数粘贴到 <script> 的末尾 ↓↓↓

// --- 线下模式核心功能 ---

// ↓↓↓ 2. 请用这个新版本完整替换旧的 toggleOfflineMode 函数 ↓↓↓

function toggleOfflineMode() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;

    // 显示或隐藏“退出”按钮
    const exitBtn = document.getElementById('exitOfflineBtn');
    if (currentOfflineMode !== 'none') {
        exitBtn.style.display = 'block';
        exitBtn.textContent = `退出 (${currentOfflineMode === 'screen' ? '界面' : '悬浮'}模式)`;
    } else {
        exitBtn.style.display = 'none';
    }

    document.getElementById('offlineModeSelectModal').classList.add('show');
    hideFunctionMenus(); // 关闭加号菜单
}

function closeOfflineSelectModal() {
    document.getElementById('offlineModeSelectModal').classList.remove('show');
}

/**
 * [修正版 V4] 退出线下模式 (绑定在单独界面的返回按钮上)
 */
async function exitOfflineMode() {
    // 1. 停止正在进行的生成请求
    if (offlineAbortController) {
        offlineAbortController.abort();
        offlineAbortController = null;
        resetOfflineSendBtn();
    }

    // 2. 重置全局 UI 标记
    isOfflineModeActive = false;
    currentOfflineMode = 'none'; // 【核心修复】必须显式重置这个全局变量，弹窗才会知道模式已结束

    // 3. 找到当前角色，将他的线下模式开关关闭
    if (currentChatFriendId) {
        const friend = friends.find(f => f.id === currentChatFriendId);
        if (friend) {
            friend.isOfflineMode = false; 
            
            // 恢复聊天标题 (防止标题卡在"线下模式")
            const chatTitle = friend.remark || friend.name;
            document.getElementById('chatTitle').textContent = chatTitle;
            
            await saveData(); 
        }
    }
    
    // 4. 【新增】弹出提示
    showToast("已退出线下模式");

    // 5. 返回普通聊天界面并刷新列表 (确保线下消息被隐藏)
    backToChat(); 
    renderInitialMessages();
}

// ↓↓↓ 第2步 B：用下面这3个新函数替换对应的旧函数 ↓↓↓
