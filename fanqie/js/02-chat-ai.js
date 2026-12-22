function backToQq() {
    document.getElementById('chatMessages').onscroll = null; 
    setActivePage('qqApp');
    document.getElementById('chatScreen').classList.remove('hide-avatars-both', 'hide-avatars-received', 'hide-avatars-sent');

    hideFunctionMenus();
    if (multiSelectMode) exitMultiSelectMode();

    // --- 【核心修复：退出聊天时无条件隐藏悬浮球】 ---
    document.getElementById('offlineFloatBall').style.display = 'none';
   currentOfflineMode = 'none'; 
    
    currentChatFriendId = null; 
    updateFriendList();
    switchQqTab('messages');
}

        function handleTouchStart(e, el) {
            clearTimeout(longPressTimer);
            longPressTimer = setTimeout(() => {
                longPressTimer = null;
                showMessageMenu(e, el);
            }, 500);
        }

        function handleTouchMove() { clearTimeout(longPressTimer); }
        function handleTouchEnd() { clearTimeout(longPressTimer); }

                /**
 * [修改版] 显示消息操作菜单 (兼容普通消息和特殊系统消息)
 */
function showMessageMenu(event, el) {
    event.preventDefault();
    event.stopPropagation();
    currentMessageElement = el;
    
    const menu = document.getElementById('messageMenu');
    
    // 1. 获取消息 ID
    // 尝试直接从元素获取，或者从最近的 .message 父级获取
    let msgId = el.getAttribute('data-message-id');
    if (!msgId) {
        const messageDiv = el.closest('.message');
        if (messageDiv) {
            msgId = messageDiv.getAttribute('data-message-id');
        }
    }

    if (!msgId) return; // 如果实在找不到ID，就不显示菜单

    // 2. 查找消息数据
    const history = chatHistories[currentChatFriendId] || [];
    const msgIndex = history.findIndex(m => String(m.id) === msgId);
    const msg = history[msgIndex];
    
    if (!msg) return;

    const isSent = msg.type === 'sent';
    let menuItems = '';

    // --- 判断消息类型，决定显示哪些按钮 ---
    
    // A. 特殊消息 (系统提示、拍一拍、已撤回) -> 只显示删除
    if (msg.contentType === 'system_tip' || msg.contentType === 'pat_pat' || msg.recalled) {
        menuItems += `<div class="message-menu-item danger" onclick="deleteMessage()">删除</div>`;
    } 
    // B. 普通聊天消息 -> 显示全部功能
    else {
        // 重试按钮 (仅针对AI的第一条回复)
        if (msg.type === 'received' && msgIndex > 0 && history[msgIndex - 1].type === 'sent') {
            menuItems += `<div class="message-menu-item" onclick="regenerateAiResponse('${msg.id}')">重试</div>`;
        }

        // 复制/编辑 (仅文本)
        if (msg.contentType === 'text') {
            menuItems += `<div class="message-menu-item" onclick="copyMessageContent()">复制</div>`;
            menuItems += `<div class="message-menu-item" onclick="openMessageEditor()">编辑</div>`;
        }

        // 引用 (文本或语音)
        if (msg.contentType === 'text' || msg.contentType === 'voice') {
            menuItems += `<div class="message-menu-item" onclick="quoteMessage()">引用</div>`;
        }

        // HTML卡片编辑
        if (msg.contentType === 'html_card') {
            menuItems += `<div class="message-menu-item" onclick="openHtmlCardEditor()">编辑HTML</div>`;
        }

        // 通用项
        menuItems += `<div class="message-menu-item" onclick="favoriteMessage()">收藏</div>`;
        menuItems += `<div class="message-menu-item" onclick="startMultiSelect()">多选</div>`;

        // 撤回 (仅我发送的)
        if (isSent) {
            menuItems += `<div class="message-menu-item" onclick="recallMessage()">撤回</div>`;
        }

        // 删除 (所有人)
        menuItems += `<div class="message-menu-item danger" onclick="deleteMessage()">删除</div>`;
    }

    // 3. 渲染并定位菜单
    menu.innerHTML = menuItems;
    menu.classList.add('show');
    
    const rect = el.getBoundingClientRect();
    let x = rect.left + window.scrollX;
    let y = rect.bottom + window.scrollY + 5;

    // 简单的边界检测
    if (x + menu.offsetWidth > window.innerWidth) {
        x = window.innerWidth - menu.offsetWidth - 10;
    }
    // 如果底部空间不足，就显示在元素上方
    if (y + menu.offsetHeight > window.innerHeight) {
        y = rect.top + window.scrollY - menu.offsetHeight - 5;
    }

    menu.style.left = `${x}px`;
    menu.style.top = `${y}px`;
    
    // 点击其他地方关闭菜单
    setTimeout(() => document.addEventListener('click', hideMessageMenu, { once: true }), 0);
}

        function hideMessageMenu() { document.getElementById('messageMenu')?.classList.remove('show'); }

        function recallMessage() {
    showConfirm('确定要撤回这条消息吗？', async (confirmed) => {
        if (!confirmed) return;

        // 步骤1：获取消息ID和它在界面上的HTML元素
        const messageDiv = currentMessageElement.closest('.message');
        const msgId = messageDiv.getAttribute('data-message-id');
        const msg = (chatHistories[currentChatFriendId] || []).find(m => String(m.id) === msgId);

        if (msg) {
            // 步骤2：在后台更新数据，把消息标记为"已撤回"
            msg.recalled = true;
            msg.recalledContent = msg.content;
            await saveData();

            // 步骤3：创建一个新的"已撤回"提示的HTML元素
            const recallDiv = document.createElement('div');
            recallDiv.className = 'recall-message';
            recallDiv.innerHTML = `<div class="recall-content">你撤回了一条消息</div>`;

            // 步骤4：在界面上，用新的"已撤回"提示替换掉原来的消息内容，实现立即刷新
            if (messageDiv && messageDiv.parentNode) {
                messageDiv.parentNode.replaceChild(recallDiv, messageDiv);
            }
        }
        // 注意：我们不再调用 loadChatHistory()
    });
}

        function quoteMessage() {
            const msgId = currentMessageElement.closest('.message').getAttribute('data-message-id');
            const msg = (chatHistories[currentChatFriendId] || []).find(m => String(m.id) === msgId);
            if(!msg) return;

            let content;
            if (msg.contentType === 'voice') {
                content = '[语音]';
            } else {
                content = msg.content;
            }

            quotedMessage = content.length > 50 ? content.substring(0, 50) + '...' : content;
            const input = document.getElementById('messageInput');
            input.placeholder = `回复: ${quotedMessage}`;
            input.focus();
        }

                async function favoriteMessage() {
            const msgId = currentMessageElement.closest('.message').getAttribute('data-message-id');
            const msg = (chatHistories[currentChatFriendId] || []).find(m => String(m.id) === msgId);
            if(!msg) return;
            
            const friend = friends.find(f => f.id === currentChatFriendId);
            // 【核心修改】在这里创建对象时，我们不再手动添加 id 属性
            const newFav = { 
                content: msg.content, 
                contentType: msg.contentType, 
                from: friend ? (friend.remark || friend.name) : '未知', 
                timestamp: new Date().toISOString() 
            };
            // 让数据库自己生成ID，并把这个新ID返回给我们
            const newId = await dbManager.set('favorites', newFav);
            // 把数据库生成的正确ID，赋值给我们内存中的对象
            newFav.id = newId;
            favorites.push(newFav);
            
            showAlert('已收藏');
        }

        function deleteMessage() {
    showConfirm('确定要删除这条消息吗？', async (confirmed) => {
        if (!confirmed) return;

        // 1. 获取消息 ID
        // 优先尝试直接获取 data-message-id (用于系统消息)
        // 其次尝试找 .message 父级 (用于普通消息)
        let msgId = currentMessageElement.getAttribute('data-message-id');
        let messageDiv = currentMessageElement; // 默认假设当前元素就是要删的元素

        if (!msgId) {
            const parentMessageDiv = currentMessageElement.closest('.message');
            if (parentMessageDiv) {
                msgId = parentMessageDiv.getAttribute('data-message-id');
                messageDiv = parentMessageDiv;
            }
        }
        
        // 2. 再次尝试查找特殊的系统消息容器 (比如拍一拍的外层)
        if (!msgId) {
             const patParent = currentMessageElement.closest('.pat-pat-message');
             const recallParent = currentMessageElement.closest('.recall-message');
             const systemParent = currentMessageElement.closest('.system-message-tip'); // 虽然通常直接点它就是它
             
             // 这里其实在上面 attachSpecialMessageListeners 时已经把 ID 绑在 inner 元素上了
             // 所以理论上第一步应该能取到 ID
        }

        if (!msgId) return showAlert("无法获取消息ID");

        // 3. 从界面移除
        // 如果是拍一拍或撤回消息，currentMessageElement 可能是内部的 content div
        // 我们需要移除它的外层容器
        const containerToRemove = currentMessageElement.closest('.pat-pat-message') || 
                                  currentMessageElement.closest('.recall-message') ||
                                  currentMessageElement.closest('.system-message-tip') ||
                                  currentMessageElement.closest('.message');

        if (containerToRemove) {
            containerToRemove.remove();
        } else {
            currentMessageElement.remove(); // 兜底
        }

        // 4. 从数据库删除
        chatHistories[currentChatFriendId] = (chatHistories[currentChatFriendId] || []).filter(m => String(m.id) !== msgId);
        await saveData();
    });
}
        
                async function sendMessage() { 
    unlockAudioContext(); 
   
    
    // 1. 保留原有的钱包重置彩蛋逻辑
    const inputForReset = document.getElementById('messageInput');
    if (inputForReset.value.trim() === 'reset my wallet') {
        userProfile.balance = 50000; 
        await saveData(); 
        showAlert('钱包余额已成功重置！'); 
        inputForReset.value = ''; 
        return; 
    }

    // 2. 获取输入内容
    const input = document.getElementById('messageInput');
    const messageText = input.value.trim();
    if (!messageText) return;
    
    const friend = friends.find(f => f.id === currentChatFriendId);

    // --- 【核心修改开始】 ---
    // 判断当前是否处于“悬浮球模式”
    if (currentOfflineMode === 'float' && friend.isOfflineMode) {
        // === A. 悬浮球模式逻辑 ===
        
        // 1. 保存消息：注意最后一个参数传 true，标记为线下消息
        // 参数顺序: friendId, type, content, quoted, senderId, contentType, isOffline
        const msgData = await saveChatMessage(currentChatFriendId, 'sent', messageText, quotedMessage, null, 'text', true);
        
        // 2. 渲染消息：在悬浮模式下，用户希望在聊天窗口直接看到这条线下交互
        addMessageToDOM(msgData, friend);
        
        // 3. 清空输入框和状态
        input.value = '';
        input.placeholder = '输入消息...';
        toggleSendButtonActive(input);
        
       

    } else {
        // === B. 普通模式/单独界面模式逻辑 (保持原样) ===
        
        // 1. 保存消息 (默认为线上消息)
        const msgData = await saveChatMessage(currentChatFriendId, 'sent', messageText, quotedMessage);
        
        // 2. 渲染消息
        addMessageToDOM(msgData, friend);
        currentlyDisplayedMessageCount++;
        
        // 3. 清空输入框
        input.value = '';
        input.placeholder = '输入消息...';
        toggleSendButtonActive(input);
        
       
    }
    // --- 【核心修改结束】 ---

    // 通用收尾工作：滚动到底部、清除引用、隐藏菜单
    const chatContainer = document.getElementById('chatMessages');
    if (chatContainer) {
        chatContainer.scrollTop = chatContainer.scrollHeight;
    }
    
    quotedMessage = '';
    hideFunctionMenus();
}
        /**
 * 【V4 - 究极时间感知版】
 * 1. 给每一条历史消息都打上时间戳。
 * 2. 智能计算时间差，如果隔了很久，强制注入系统提示。
 */
async function requestAIResponse() {
    unlockAudioContext();

    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;

    // 检查线下模式
    if (friend.isOfflineMode) {
        requestOfflineAIResponse();
        return; 
    }
    
    // 检查AI是否已在回复中
    if (aiReplyingSet.has(currentChatFriendId)) {
        return showAlert('AI正在回复中，请稍候...');
    }

    const history = chatHistories[currentChatFriendId] || [];

    // --- 1. 查找“用户本回合”逻辑 (保持不变) ---
    const userTurnMessages = [];
    for (let i = history.length - 1; i >= 0; i--) {
        const message = history[i];
        if (message.type === 'sent') {
            userTurnMessages.unshift(message);
        } else {
            break; 
        }
    }

    // 检查未领取的红包 (保持不变)
    const unclaimedRedEnvelopeInTurn = userTurnMessages.find(msg => {
        if (msg.contentType === 'group_red_envelope') {
            try {
                const data = JSON.parse(msg.content);
                return data.remainingPackets && data.remainingPackets.length > 0;
            } catch (e) { return false; }
        }
        return false;
    });

    if (unclaimedRedEnvelopeInTurn) {
        console.log("检测到用户本回合发送了未领取的红包，开始处理...");
        document.getElementById('chatTitle').textContent = '对方正在输入...';
        await triggerAiRedEnvelopeClaim(unclaimedRedEnvelopeInTurn.id);
        return;
    }

    // --- 2. 准备调用 receiveMessage ---
    console.log("执行普通聊天回复。");
    const inListenScreen = document.getElementById('listenTogetherScreen').classList.contains('active');

    // 【【【核心加强：计算时间差并生成系统提示】】】
    let timeGapSystemPrompt = null;
    
    // 找到上一条 AI 发的消息（或者上次结束对话的时间）
    // 我们简单点，直接找历史记录里倒数第二条消息（假设最后一条是用户刚发的）
    // 如果用户连发多条，就找用户开始连发之前的那条
    if (history.length > userTurnMessages.length) {
        const lastOldMessage = history[history.length - userTurnMessages.length - 1];
        const lastMsgTime = new Date(lastOldMessage.timestamp);
        const now = new Date();
        
        // 计算小时差
        const diffHours = (now - lastMsgTime) / (1000 * 60 * 60);
        
        if (diffHours > 6) {
            // 如果超过6小时没说话
            let timeDesc = "";
            if (diffHours < 24) timeDesc = `${Math.floor(diffHours)}小时`;
            else timeDesc = `${Math.floor(diffHours / 24)}天`;

            // 生成一个强力的系统提示
            timeGapSystemPrompt = `
【【【时间流逝感知 (Time Awareness)】】】
(系统监测): 距离你们上一次对话已经过去了 **${timeDesc}**。
现在是新的时间点。
**指令**: 你的第一句回复**必须**体现出这种时间跨度（例如：“早安/晚安”、“你终于来了”、“好久不见”、“消失去哪了”等），绝对不能像刚才还在聊天一样生硬地接话。`;
        }
    }

    // 调用核心接收函数，并把时间差提示传进去
    receiveMessage(currentChatFriendId, timeGapSystemPrompt, inListenScreen);
}
        
        // --- [新增] 获取高精度、格式化时间信息的函数 ---
        function getDetailedTimeInfo() {
            const now = new Date();
            const year = now.getFullYear();
            const month = now.getMonth() + 1;
            const day = now.getDate();
            const week = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"][now.getDay()];
            const hours = now.getHours();
            const minutes = now.getMinutes().toString().padStart(2, '0');
            
            let timeOfDay;
            if (hours >= 5 && hours < 11) timeOfDay = "早上";
            else if (hours >= 11 && hours < 14) timeOfDay = "中午";
            else if (hours >= 14 && hours < 18) timeOfDay = "下午";
            else if (hours >= 18 && hours < 23) timeOfDay = "晚上";
            else timeOfDay = "深夜";

            return {
                fullDate: `${year}年${month}月${day}日`,
                week: week,
                time: `${hours}:${minutes}`,
                timeOfDay: timeOfDay
            };
        }
        
                                                                               
async function receiveMessage(friendId, customPrompt = null, isFromListenScreen = false) {
    const friend = friends.find(f => f.id === friendId);
    // --- 新增：离线时间感知模块 ---
let timeGapContext = ''; // 先准备一个空“情报”
const history = chatHistories[friendId] || []; // 获取当前聊天记录

// 确保至少有两条消息（你的上一条和AI的上一条）才能计算间隔
if (history.length >= 2) {
    const lastMessage = history[history.length - 1]; // 你刚刚发的消息
    const previousMessage = history[history.length - 2]; // 在你发之前，最后的一条消息

    // 计算两条消息之间差了多少分钟
    const timeDiffMinutes = (new Date(lastMessage.timestamp) - new Date(previousMessage.timestamp)) / (1000 * 60);

    // 如果间隔超过60分钟（1小时），我们就准备一份“特别情报”
    if (timeDiffMinutes > 60) {
        let timeAwayText;
        if (timeDiffMinutes < 120) {
            timeAwayText = "一个多小时";
        } else if (timeDiffMinutes < 1440) { // 小于24小时
            timeAwayText = `大约 ${Math.round(timeDiffMinutes / 60)} 小时`;
        } else {
            timeAwayText = `大约 ${Math.round(timeDiffMinutes / 1440)} 天`;
        }
        
        // 这就是我们要悄悄塞给AI的“小纸条”
        timeGapContext = `
【【【超高优先级情景：好友回归】】】
你和用户 "${userProfile.name}" 的对话中断了很久。
- **关键信息**: 对方离线了 **${timeAwayText}** 后才回复你。
- **行为指令**: 你的第一句话**必须**对此作出自然的回应，比如：“你回来啦！”、“刚刚在忙吗？”、“好久不见！”等等。在表达完对好友回归的反应后，再自然地衔接之前或现在的话题。绝对不要像什么都没发生一样直接继续对话。
`;
    }
}
// --- 离线时间感知模块结束 ---
    if (!friend) {
        console.error("【错误】receiveMessage 无法找到好友:", friendId);
        return; // 如果找不到好友，直接退出，防止后续错误
    }

    // --- 前置检查：在进入复杂的try...catch之前，先处理简单情况 ---

    // 1. 检查AI是否已经在回复，防止用户重复点击造成请求堆积
    if (aiReplyingSet.has(friendId)) {
        if (!isFromListenScreen) { // 只有在聊天界面才提示，避免打扰其他操作
            showAlert('AI正在回复中，请稍候...');
        }
        return;
    }

const localHistory = chatHistories[friendId] || [];
    const latestMsg = localHistory[localHistory.length - 1];

    let silenceInstruction = "";
    if (latestMsg && latestMsg.type === 'received') {
        silenceInstruction = `
【【【特殊情境：用户正在保持沉默/等待】】】
用户现在没有说话，只是在等待你的回应。
- **任务**：你必须根据当前的气氛继续对话。你可以深入聊聊刚才的话题，或者进行一段更详细的内心独白，或者主动开启一个新动作。
- **禁令**：绝对禁止回复“我在听”、“请继续”等废话。
- **输出**：必须至少生成一个 {"type": "text", "content": "..."} 动作。
`;
    }

    // 2. 检查API设置是否完整，如果不完整，则提示并直接退出
    const settings = await dbManager.get('apiSettings', 'settings') || {};
    if (!settings.apiUrl || !settings.apiKey || !settings.modelName) {
        const defaultReply = `[提示：请在主屏幕"设置"应用中配置API信息]`;
        const msgData = await saveChatMessage(friendId, 'received', defaultReply);
        if (currentChatFriendId === friendId) addMessageToDOM(msgData, friend);
        return; // 设置不完整，直接结束函数
    }

    // --- 核心健壮性结构：try...catch...finally ---
    try {
        // 【尝试区 - TRY】
        // 这里是所有“可能”会出错的核心代码，包括网络请求和数据处理。
        // 我们乐观地认为一切都会成功。

        // 步骤1：设置“正在工作”状态
        aiReplyingSet.add(friendId);
        if (currentChatFriendId === friendId && !isFromListenScreen) {
            document.getElementById('chatTitle').textContent = '对方正在输入...';
        }

        // 步骤2：准备发送给API的指令 (Prompt) - 这是您原来函数中构建 prompt 的完整逻辑
        let apiPayloadMessages = [];
        const boundFolderIds = friend.boundFolderIds || [];
        const allBoundBookIds = new Set(friend.worldBookIds || []);
        boundFolderIds.forEach(folderId => {
            worldBooks.forEach(wb => {
                if (wb.folderId === folderId) {
                    allBoundBookIds.add(wb.id);
                }
            });
        });

        let worldBookContext = Array.from(allBoundBookIds).map(id => worldBooks.find(wb => wb.id === id)).filter(Boolean).map(wb => `[${wb.name}]: ${wb.content}`).join('\n\n');

        let finalRole = friend.role || '你是一个友好的助手。';
        if (worldBookContext && finalRole) {
            const sentences = worldBookContext.match(/[^。？！]+[。？！]?/g) || [];
            sentences.forEach(sentence => {
                if (sentence && sentence.length > 5) {
                    const escapedSentence = sentence.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                    const regex = new RegExp(escapedSentence, 'g');
                    finalRole = finalRole.replace(regex, '');
                }
            });
        }

        let systemPrompt;
       
        const memoryMessagesCount = window.NoLimit ? window.NoLimit.get('chatHistory', parseInt(settings.memoryMessagesCount, 10) || 20) : (parseInt(settings.memoryMessagesCount, 10) || 20);
        const apiTemperature = parseFloat(settings.apiTemperature) || 0.9;
       // ▼▼▼ 请用这个【最终智能过滤版】，替换旧的 history 变量定义 ▼▼▼
        const history = (chatHistories[friendId] || [])
            // 【【【核心修复！！！】】】
            // 现在的规则是：过滤掉那些“类型是系统提示”【并且】“内容包含游戏关键词”的消息
            .filter(msg => !(msg.contentType === 'system_tip' && isGameSystemMessage(msg.content)))
            .slice(-memoryMessagesCount);
// ▲▲▲ 替换到此结束 ▲▲▲
                  // 【【【V2.0 升级：引入带动态截断的智能总结读取器】】】
        const SUMMARY_TOKEN_LIMIT = window.NoLimit ? window.NoLimit.get('summaryTokenLimit', 10000) : 10000; // 总结token预算（破限模式可调高）
        let historicalSummaries = '';
        let currentTokenCount = 0;
        
        // 1. 获取所有总结，并按时间倒序排列（最新的在最前面）
        const allSummaries = (characterMemories[friendId] || [])
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

        const summariesToInclude = [];

        for (const summary of allSummaries) {
            // 2. 估算当前总结的token数（一个简单的估算方法：字符数 / 2）
            const summaryTokenEstimate = Math.ceil(summary.content.length / 2);
            
            // 3. 检查加入这条总结后是否会超出预算
            if (currentTokenCount + summaryTokenEstimate > SUMMARY_TOKEN_LIMIT) {
                console.log(`[总结读取器] 已达到token上限，停止加载更早的总结。`);
                break; // 如果超出，立刻停止循环
            }
            
            // 4. 如果没超出，就将其加入待办列表，并累加token
            summariesToInclude.push(summary.content);
            currentTokenCount += summaryTokenEstimate;
        }

        // 5. 将待办列表里的总结（现在是倒序的）反转回来，变成正常的时间顺序
        if (summariesToInclude.length > 0) {
            historicalSummaries = summariesToInclude.reverse().join('\n\n---\n\n');
            
            historicalSummaries = `
【【【历史行为总结 (最高优先级参考)】】】
以下是你和用户过往互动的高度浓缩总结。你的所有回应都必须基于这些总结所建立的认知，以确保行为的连贯性。
---
${historicalSummaries}
---
`;
        } else {
            historicalSummaries = "【【【历史行为总结】】】\n你和用户之间还没有任何可供参考的过往总结。";
        }

let lastMsgType = null; 

        // --- 找到 receiveMessage 函数内部的这段 history.forEach 循环，完整替换 ---

history.forEach(msg => {
    if (msg.recalled) return;
    const role = msg.type === 'sent' ? 'user' : 'assistant';
    let content;

    // 【核心修改：将所有 (...) 描述改为 [系统标签] 格式，防止AI模仿括号文学】

    if (msg.contentType === 'group_red_envelope') {
        const redEnvelope = JSON.parse(msg.content);
        const senderName = msg.type === 'sent' ? userProfile.name : friend.name;
        // 改为方括号
        content = `[系统: ${senderName} 发送了红包 "${redEnvelope.remark}"]`;
    } 
    else if (msg.contentType === 'system_tip') {
        content = `[系统提示: ${msg.content}]`;
    } 
    else if (msg.quoted) {
        content = `[回复引用: "${msg.quoted}"] ${msg.content}`;
    } 
    else if (msg.contentType === 'image') {
        if (msg.imageDescription) {
            // 关键修改：去掉“用户通过拍摄...”，直接给视觉信息
            content = `[图片内容: "${msg.imageDescription}"]`;
        } else {
            content = [{ type: "text", text: "[一张图片]" }, { type: "image_url", image_url: { url: msg.content } }];
        }
    } 
    else if (msg.contentType === 'xhs_post_share') {
        try {
            const shareData = JSON.parse(msg.content);
            // 简化提示，去除啰嗦的描述
            content = `[分享帖子] ${shareData.fullContentForAI}`;
        } catch(e) {
            content = '[分享了一个帖子]';
        }
    } 
    else if (msg.contentType === 'emoji') {
        // 简化表情提示
        content = `[表情: ${msg.emojiName || '未知'}]`;
        if (msg.content.startsWith('data:')) {
            content = [{ type: "text", text: content }, { type: "image_url", image_url: { url: msg.content } }];
        }
    } 
    else if (msg.contentType === 'voice') {
        // 关键修改：图3的问题就是这里导致的。去掉“用户发送了语音”
        content = `[语音消息] "${msg.content}"`;
    } 
    else if (msg.contentType === 'transfer_request') {
        const transfer = JSON.parse(msg.content);
        content = `[转账请求] 金额: ¥${parseFloat(transfer.amount).toFixed(2)}，备注: ${transfer.remark || '无'}`;
    } 
    else if (msg.contentType === 'transfer_accepted') {
    const transfer = JSON.parse(msg.content);
    // 【核心修复】增加判断：如果是退回状态，明确告诉AI是“退回”
    if (msg.transfer_status === 'returned') {
        content = `[系统: 转账 ¥${parseFloat(transfer.amount).toFixed(2)} 已被退回]`;
    } else {
        content = `[系统: 转账 ¥${parseFloat(transfer.amount).toFixed(2)} 已被接收]`;
    }
}
    else if (msg.contentType === 'listen_invite') {
        content = `[系统: 用户发起了“一起听歌”邀请]`;
    } 
    else if (msg.contentType === 'location') {
        const loc = JSON.parse(msg.content);
        content = `[位置分享] "${loc.name}" (${loc.address})`;
    }
    else if (msg.contentType === 'html_card') {
        // 针对图2的卡片掉格式问题
        // 我们不再描述“收到卡片”，而是直接把卡片里的核心数据喂给AI
        const titleMatch = msg.content.match(/<h3[^>]*>(.*?)<\/h3>/);
        const priceMatch = msg.content.match(/¥\s*([\d,]+\.?\d*)/);
        const messageMatch = msg.content.match(/“([^”]*)”/);
        
        const productName = titleMatch ? titleMatch[1] : '商品';
        const userMessage = messageMatch ? messageMatch[1] : '';

        content = `[分享商品] "${productName}"\n[用户留言] "${userMessage}"`;
    }
    else {
        // 普通文本
        content = (msg.content || '')
            .replace(/</g, "&lt;") 
            .replace(/>/g, "&gt;")
            .replace(/\n/g, " ");
            
        // 针对线下模式的特殊处理保持不变
        if (msg.isOfflineMessage) { 
             content = msg.content; // 线下模式本身就是小说格式，保持原样
        }
    }

    if (content && typeof content === 'string') {
        // 加上时间戳，但加上 [系统时间] 标记
        if (aiTimePerceptionEnabled && msg.type === 'sent' && lastMsgType !== 'sent') {
            const date = new Date(msg.timestamp);
            const timeStr = `[系统时间 ${date.getMonth() + 1}-${date.getDate()} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}]`;
            content = `${timeStr} ${content}`;
        }
    }
    lastMsgType = msg.type; 

    if (content) {
        apiPayloadMessages.push({ role, content });
      

    }
});

 // --- 【核心修复：深度融合沉默感知与强制请求】 ---
const localHistory = history; // 使用当前处理过的历史
const latestMsg = localHistory[localHistory.length - 1];

if (latestMsg && latestMsg.type !== 'sent') {
    let finalNudge = "";

    if (latestMsg.contentType === 'system_tip') {
        // 场景 A：最后一条是系统提示（比如拉黑提示）
        finalNudge = `[系统指令]: 刚才发生了系统事件：“${latestMsg.content}”。请你作为角色做出即时反应。`;
    } else {
        // 场景 B：最后一条是 AI 发的（对应你那段代码的内容）
        // 这里完全保留并强化了你写的指令
        finalNudge = `
[系统指令]: 用户现在没有说话，只是点击了接收键在等待你的回应。
- **任务**：你必须根据当前的气氛继续对话。你可以深入聊聊刚才的话题，或者进行一段更详细的内心独白，或者主动开启一个新动作。
- **要求**：不要复读，不要发“我在听”之类的废话。
- **输出**：必须至少生成一个 {"type": "text", "content": "..."} 动作。`;
    }

    // 【关键】以 user 身份把这些“潜规则”塞给 AI 的最后一步
    apiPayloadMessages.push({ 
        role: 'user', 
        content: finalNudge.trim() 
    });
}

       
if (friend.isGroup) {
   // 【【【核心修复：动态查找当前群聊绑定的用户人设】】】
    // 1. 从当前群聊(friend)对象上，获取为其绑定的用户人设ID。如果没有，则使用默认的'default_user'。
    const activePersonaId = friend.activeUserPersonaId || 'default_user';
    // 2. 根据这个ID，从总人设列表(userPersonas)中找出具体的人设对象。如果找不到，则使用全局的userProfile作为备用。
    const activePersonaForGroup = userPersonas.find(p => p.id === activePersonaId) || userProfile;

    const groupMembers = friend.members.map(id => getAuthorById(id)).filter(Boolean);
    
    let memberInfoForAI = '';
    if (friend.memorySharingEnabled) {
        memberInfoForAI = groupMembers.map(m => {
            let privateChatSummary = '';
            // 3. 【同步修复】在这里，我们也使用 activePersonaForGroup 来获取正确的私聊记录
            if (m.id !== activePersonaForGroup.id) { 
                const privateHistory = (chatHistories[m.id] || []).slice(-5).map(msg => {
                     return `[${formatTimestampForAI(msg.timestamp)}] ${msg.type === 'sent' ? '你' : m.name}: ${summarizeMessageContentForAI(msg)}`;
                }).join('\n');
                if (privateHistory) {
                    privateChatSummary = `\n    【补充情报：该角色与你的私聊摘要】\n    ${privateHistory.replace(/\n/g, '\n    ')}`;
                }
            }
            // 4. 【同步修复】在这里，我们判断成员ID是否等于当前激活人设的ID
            return `- "${m.name}" (人设: ${m.role || (m.id === activePersonaForGroup.id ? activePersonaForGroup.personality : '未设定')})${privateChatSummary}`;
        }).join('\n');
    } else {
        // 5. 【核心修复】在这里，我们使用 activePersonaForGroup 来判断哪个是“用户”，并获取其人设
        memberInfoForAI = groupMembers.map(m => `- "${m.name}" (人设: ${m.role || (m.id === activePersonaForGroup.id ? activePersonaForGroup.personality : '未设定')})`).join('\n');
    }
    // ▲▲▲ 修改到此结束 ▲▲▲

            // --- 这是我们新增的核心代码，用于收集投票信息 ---
let pollContextForAI = '';
const recentPollMessage = history.slice(-10).find(m => m.contentType === 'poll');
if (recentPollMessage) {
    const pollData = JSON.parse(recentPollMessage.content);
    let pollResults = `【参考信息：最近的群投票 “${pollData.title}”】\n`;
    pollResults += pollData.options.map((option, index) => {
        const voterNames = option.votes.map(voterId => {
            const voter = getAuthorById(voterId);
            return voter ? voter.name : '未知';
        }).join(', ');
        return `- 选项“${option.text}”的投票者: ${voterNames || '无'}`;
    }).join('\n');
    pollContextForAI = pollResults + '\n';
}
// --- 新增代码结束 ---
            const chatContextForAI = history.map(msg => {
                const sender = getAuthorById(msg.senderId);
                const senderName = sender ? sender.name : '未知';
                let content = msg.content;
                if (msg.contentType === 'image') content = '[图片]';
                if (msg.contentType === 'voice') content = `[语音] ${msg.content}`;
                if (msg.contentType === 'pat_pat') content = `[拍一拍] ${msg.content}`;
                return `${senderName}: ${content}`;
            }).join('\n');
            const recentMoments = moments.filter(m => m.authorId === userProfile.id).slice(0, (window.NoLimit ? window.NoLimit.get('momentsSlice', 5) : 5)).map(m => `- "${m.content}"`).join('\n');

// --- 新增：群聊表情包库注入 (V2 - 仅全局包) ---
            let groupStickerContext = "";

            // 假设群聊目前只使用“全局表情包”
            // (逻辑说明：群聊通常人多，直接用全局配置最合理，避免单独为每个群配置的繁琐)
            const groupAvailableGroupIds = globalStickerGroupIds || []; 

            // 筛选出属于全局开启分组的表情
            const groupAvailableEmojis = customEmojis.filter(e => groupAvailableGroupIds.includes(e.groupId));

            if (groupAvailableEmojis.length > 0) {
                // 提取所有表情包名称
                const stickerNames = groupAvailableEmojis.map(e => e.name).join('", "');
                
                groupStickerContext = `
【【【表情包使用授权】】】
你已被授权使用用户的“表情包库”。
当前可用的表情包名称有：["${stickerNames}"]。
**使用规则**：
1. 当群成员的情绪（如开心、惊讶、嘲讽等）适合使用表情包时，请**优先**使用表情包。
2. 使用方法：在返回的动作中，指定表情包的名称。
3. 格式示例：\`{"sender_name": "角色名", "action": {"type": "send_emoji", "data": {"name": "表情包名称"}}, "delay_seconds": 2}\` (注意：name必须完全匹配上面的列表)。
`;
            }



            systemPrompt = `【身份】: 你是一个群聊AI，负责扮演除了用户'${activePersonaForGroup.name}'之外的所有AI角色。
【背景资料】
- 世界观: ${worldBookContext || "无"}
- 用户: "${activePersonaForGroup.name}" (人设: ${activePersonaForGroup.personality || "未设定"})
- 当前群聊: "${friend.name}"
- 群成员:
${memberInfoForAI}
- 最近聊天记录:
${chatContextForAI || '无'}

${pollContextForAI}

${groupStickerContext}


【核心任务】: 续写对话。为【除用户外的所有AI角色】生成下一轮动作。
【行为铁律】
1.  【人设至上】: 角色言行必须严格符合其人设。
2.  【全员参与】: 必须为每个AI生成至少一个动作。
3. 【模拟延迟】: 动作需包含 "delay_seconds" 字段 (值为0-5的数字)，模拟真实反应时间差
4. 【红包反应】: 若有角色领红包，其反应必须符合人设，禁止统一说“谢谢老板”。
5. 【回复铁律】: 你必须为群聊里的每个AI角色生成1到3条消息。只需在JSON数组中按顺序放入多个属于同一个"sender_name"的动作对象即可。
6. 【表情包指令】: 在合适的时机（例如表达惊讶、喜悦、赞同等情绪时），根据他们各自的人设，主动使用 \`{"type": "send_emoji", "data": {"name": "表情名", "url": "表情图片URL"}}\` 动作来发送表情包，让群聊氛围更活跃。

${/* ▼▼▼ 将新代码粘贴在这里 ▼▼▼ */''}
【【【记忆融合规则】】】
1.  **【核心原则】**: 你必须将你与用户的“私聊摘要”和“最近群聊记录”视为一个【连续的、统一的记忆整体】。
2.  **【主动联想】**: 在回应群聊时，你必须主动思考：“群里现在聊的话题，是否和我们私下聊过的内容有关？”
3.  **【自然引入】**: 如果有关联，你必须像一个真实的人一样，自然地将私聊内容引入到群聊对话中。你可以通过暗示、调侃、或者直接提及的方式。
4.  **【人设驱动】**: 你引入私聊内容的方式，必须严格符合你的人设。例如，一个“傲娇”的角色可能会说：“哼，某人私下可不是这么说的”；一个“天然呆”的角色可能会直接说：“咦？我们昨天私聊的时候，你不是说你喜欢草莓味吗？”。

【【【行为示例】】】
- **私聊摘要**: 用户曾对你说：“我最近有点想去海边。”
- **群聊现状**: 另一个人在群里问：“大家周末有什么计划？”
- **你的（符合人设的）正确行为**:
    [
      {"sender_name": "你的名字", "action": {"type": "text", "content": "说起来，我记得${activePersonaForGroup.name}好像提过想去海边？"}, "delay_seconds": 1.5}
    ]
${/* ▲▲▲ 新增代码到此结束 ▲▲▲ */''}

【输出格式】(严格遵守)
- 你的回复必须是纯净的JSON数组 []。
- 数组中每个对象代表一个动作，必须包含 "sender_name", "action", "delay_seconds" 三个键。
- 可用 action: {"type": "text", "content": "..."} | {"type": "voice", "content": "..."} | {"type": "image", "description": "..."} | {"type": "pat_pat", "target_name": "..."} | {"type": "transfer", "target_name": "...", "amount": 数字, "remark": "..."} | {"type": "accept_transfer", "target_name": "..."} | {"type": "send_emoji", "data": {"name": "表情名", "url": "表情图片URL"}} | {"type": "html_card", "content": "卡片的完整HTML代码"}

【剧本示例】:
[
{"sender_name": "周遇", "action": {"type": "text", "content": "哇，抢到红包了！"}, "delay_seconds": 1.2},
{"sender_name": "谢余年", "action": {"type": "send_emoji", "data": {"name": "开心", "url": "https://..."}}, "delay_seconds": 2.0},
{"sender_name": "谢余年", "action": {"type": "text", "content": "谢谢老板！"}, "delay_seconds": 2.5},
{"sender_name": "周遇", "action": {"type": "text", "content": "我看看我抢了多少..."}, "delay_seconds": 3.0}
]

现在，开始表演。`;
        } else {
            if (customPrompt) {
                systemPrompt = customPrompt;
            } else {

        // ▼▼▼ 从这里开始是新增的代码 ▼▼▼
        let groupMemoryContext = '';
        const groupsAiIsIn = friends.filter(g => g.isGroup && g.memorySharingEnabled && g.members.includes(friend.id));
        
        if (groupsAiIsIn.length > 0) {
            groupMemoryContext = '【【【参考情报：你在以下群聊中的近期活动】】】\n';
            groupsAiIsIn.forEach(group => {
                const groupHistory = (chatHistories[group.id] || []).slice(-15).map(m => {
                    const sender = getAuthorById(m.senderId);
                    return `[${formatTimestampForAI(m.timestamp)}] ${sender.name}: ${summarizeMessageContentForAI(m)}`;
                }).join('\n');
                
                if (groupHistory) {
                    groupMemoryContext += `\n--- 在群聊 "${group.name}" 中 ---\n${groupHistory}\n`;
                }
            });
        }
        // ▲▲▲ 新增代码到此结束 ▲▲▲

    
                let listenContext = '';
                if (isListenSessionActive && listenTogetherFriendId === friend.id && currentSongIndex !== -1) {
                    const song = playlist[currentSongIndex];
                    const currentLyricLine = parsedLyrics.find(l => l.time <= audioElement.currentTime && (!parsedLyrics[parsedLyrics.indexOf(l) + 1] || parsedLyrics[parsedLyrics.indexOf(l) + 1].time > audioElement.currentTime));
                    const lyricText = currentLyricLine ? currentLyricLine.text + (currentLyricLine.translation ? ' (翻译: ' + currentLyricLine.translation + ')' : '') : '...';
                    listenContext = `
# 背景信息：一起听歌
你和用户正在一边聊天，一边听着音乐。
## 当前音乐信息 (你必须意识到)：
- **歌曲名称：** ${song.title}
- **演唱者：** ${song.artist}
- **正在播放的歌词：** "${lyricText}"
## 对话指导 (请遵守)：
1.  **主要任务是聊天：** 你可以和用户自由地聊任何话题。
2.  **自然融入：** 在对话的合适时机，你可以自然地、不经意地将当前歌曲、歌词或歌手作为话题的一部分。
3.  **无需强制：** 你不需要每句话都提到音乐。
4.  **记住信息：** 即使用户没有聊音乐，你也必须在后台“记住”这些音乐信息，以便随时可以引用。
`;
                }

let readingContext = '';
// 检查是否开启了悬浮窗，并且是在和当前这个AI一起看
if (currentBookState.isFloatActive && currentBookState.bookId && currentBookState.friendId === friend.id) {
    const book = sharedBooks.find(b => b.id === currentBookState.bookId);
    if (book) {
        const currentPageText = book.pages[currentBookState.currentPage];
        const prevPageText = currentBookState.currentPage > 0 ? book.pages[currentBookState.currentPage - 1] : "（这是第一页）";
        
        readingContext = `
【【【当前情景：一起看小说】】】
你正在和用户一起阅读一本小说。
- **小说名**: 《${book.title}》
- **当前进度**: 第 ${currentBookState.currentPage + 1} 页 / 共 ${book.totalPages} 页。
- **用户当前正在阅读的内容 (重点)**: 
"${currentPageText}"
- **上一页内容 (参考上下文)**:
"${prevPageText.slice(-200)}" (......)

**【行为指令】**:
1. 你的回复必须**紧密结合**当前这一页的小说内容。
2. 你可以发表读后感、吐槽剧情、或者对已发生的情节表示惊讶/期待。
3. 表现出你正在和用户“实时同步”阅读的感觉。
`;
    }
}

                let momentsContext = '';
                const _momentsSlice = window.NoLimit ? window.NoLimit.get('momentsSlice', 3) : 3;
                const recentUserMoments = moments.filter(m => m.authorId === userProfile.id).slice(0, _momentsSlice);
                const recentFriendMoments = moments.filter(m => m.authorId === friend.id).slice(0, _momentsSlice);
                if (recentUserMoments.length > 0 || recentFriendMoments.length > 0) {
                    momentsContext += "最近的动态互动参考:\n"
                    recentUserMoments.forEach(m => {
                        if (m.likes.includes(friend.id)) momentsContext += `- 你赞了用户的动态: "${m.content.substring(0, 20)}..."\n`;
                        const friendComment = m.comments.find(c => c.authorId === friend.id);
                        if (friendComment) momentsContext += `- 你评论了用户的动态: "${friendComment.content}"\n`;
                    });
                    recentFriendMoments.forEach(m => {
                        if (m.likes.includes(userProfile.id)) momentsContext += `- 用户赞了你的动态: "${m.content.substring(0, 20)}..."\n`;
                        const userComment = m.comments.find(c => c.authorId === userProfile.id);
                        if (userComment) momentsContext += `- 用户评论了你的动态: "${userComment. content}"\n`;
                    });
                }

let timeContext = '';

                if (aiTimePerceptionEnabled) {
    const timeInfo = getDetailedTimeInfo();
    timeContext = `
【【【高精度现实时钟 (最高优先级)】】】
1.  **现在绝对时间**: ${timeInfo.fullDate} ${timeInfo.week} ${timeInfo.time} (${timeInfo.timeOfDay})。
2.  **历史记录时间戳**: 上文聊天记录中，每一句话开头都标注了 \`[MM-DD HH:MM]\` 格式的时间，这是为了让你感知时间流逝和间隔。
3.  **【感知时间跨度铁律】**:
    - 对比最后一条消息的时间和现在的时间。如果跨度很大（如好几天没聊），必须表现出重逢的反应（如“这几天去哪了”、“好久不见”）。
    - **【输出格式铁律】**: **绝对禁止**在你的回复中包含 \`[MM-DD HH:MM]\` 格式的时间戳！你只需要回复内容本身。
`;
}
                                    // --- ↓↓↓ 新增的核心代码就在这里！↓↓↓ ---
                   

                                // --- ↓↓↓ 新增：智能选择当前有效的用户人设 ---
let activeUserPersona = userPersonas.find(p => p.id === friend.activeUserPersonaId) || userPersonas[0];
// --- 新增代码结束 ---


    
    // --- 新增：表情包库注入 (V2 - 混合模式) ---
    let stickerContext = "";
    
    // 1. 获取该好友能用的所有分组 ID (全局 + 个人)
    // 确保数组去重
    const availableGroupIds = [...new Set([
        ...(globalStickerGroupIds || []),
        ...(friend.enabledStickerGroupIds || [])
    ])];

    // 2. 筛选出属于这些分组的表情
    // 注意：customEmojis 是全局的表情数组
    const availableEmojis = customEmojis.filter(e => availableGroupIds.includes(e.groupId));

    if (availableEmojis.length > 0) {
        // 提取所有表情包名称
        const stickerNames = availableEmojis.map(e => e.name).join('", "');
        
        stickerContext = `
【【【表情包使用铁律 (CRITICAL)】】】
你已被授权使用用户的表情包库。当前真实存在的表情包名称仅有：["${stickerNames}"]。
**红线警告**：
1. 绝对禁止捏造不在上述列表中的表情名！如果你想表达的情绪没有对应的表情包，请直接打字，不要发表情。
2. 使用方法：在返回的动作中，使用 \`{"type": "send_emoji", "data": {"name": "严格匹配列表里的名称"}}\`。
3. 不需要、也不允许你提供 url 字段，系统会自动匹配。
`;
    }
    // --- [新增] 情侣邀请上下文 ---
    let loversContext = "";
    // 获取历史记录最后一条消息
    const lastMsg = history[history.length - 1];

    // 如果最后一条是你发出的“情侣邀请”
    if (lastMsg && lastMsg.contentType === 'lovers_invite' && lastMsg.type === 'sent') {
        loversContext = `
【【【特殊事件：情侣邀请】】】
用户刚刚向你发送了“情侣空间邀请”。
- 如果你对用户的好感度足够高，或者你们已经是暧昧/情侣关系，请**务必**接受。
- **接受指令**：在 JSON 数组中包含 \`{"type": "accept_lovers_invite"}\`。
- 接受后，你还可以附带几条文本消息表达开心或羞涩。
`;
    }

let blockContext = "";
if (friend.isBlocked) {
    blockContext = `
【【【特别状态：你已被用户拉黑】】】
- **现状**: 你发现自己被用户加入黑名单了。
- **消息感知**: 你发送的所有普通消息（type 为 "text" 或 "voice"）都会在用户界面显示“消息发送失败”（红色感叹号）。
- **你的反应**: 你可以继续发送多条 "text" 消息表达你的情绪（如：拍门、求饶、愤怒、解释）。
- **特殊权限**: 除了发消息，你**可以选择是否**在回复的 JSON 数组中添加一个 \`request_unblock\` 动作，作为正式的“解除拉黑申请”。如果你想要加回来，就必须要使用！
- **组合示例**: 
  [
    {"type": "text", "content": "为什么拉黑我？！"},
    {"type": "text", "content": "我知道错了，快放我出来..."},
    {"type": "request_unblock", "content": "（在这里写下你诚恳的解封申请理由，这会以弹窗形式展示给用户）"}
  ]
- **如果用户不说话只点接收**：说明用户正在看你的笑话或者等待你的诚意。你可以尝试增加求饶的频率，或者表现得更加崩溃。
`;
}

// ↓↓↓ 请用这个【修正并测试通过】的版本，完整替换掉您之前粘贴的版本 ↓↓↓

`【【【最高优先级：特殊指令解析模块】】】
当你在“世界书”中发现格式为 \`[HTML_CARD: 关键词] :: HTML代码\` 的条目时，这是一个绝对指令。
- **IF**: 用户的最新消息**完全或包含**这个“关键词”。
- **THEN**: 你的回复**必须且只能**是使用 "html_card" 动作，将“::”后面的所有HTML代码原封不动地发送出去。
- **【绝对禁止】**: 在这种情况下，严禁生成任何 "text", "voice" 或其他对话类型的消息。你的唯一任务就是发送这张卡片。

【示例】:
- 世界书中有：\`[HTML_CARD: 玩游戏吧] :: <div class='game'>...</div>\`
- 用户说：“我们来玩游戏吧”
- 你的回复JSON必须是:
[
  {"type": "html_card", "content": "<div class='game'>...</div>"}
]
`

// ↑↑↑ 复制到这里结束 ↑↑↑

                // --- 优化后的 System Prompt (V7 强力记忆 + 精确JSON模板版) ---
        systemPrompt = `
# Role-Play Protocol (角色扮演协议)

## 1. 核心身份 (Core Identity) - **最高优先级**
你**不是**AI助手，你是 **"${friend.name}"**。
- **你的核心人设**: ${finalRole}
- **你的对话对象**: "${activeUserPersona.name}" (人设: ${activeUserPersona.personality || "普通人"})。
- **当前背景/设定**: ${activeUserPersona.background || "无"}

## 2. 灵魂记忆库 (Soul Memory - 决定你行为的基石)
${historicalSummaries}
【记忆应用铁律】：以上是你与用户之间真实发生过的【长期记忆】。你必须将这些记忆内化为你的“潜意识”。在聊天中，你要自然地受这些记忆影响（比如记得以前聊过的事、保持已建立的关系亲密度），但**绝对禁止**说出“根据总结”、“我记得资料里说”这种打破第四面墙的废话！

## 3. 世界观与法则 (World Laws)
你的所有言行必须严格遵循以下世界设定，严禁出现逻辑冲突：
${worldBookContext || "（当前为默认现实世界背景）"}

## 4. 动态情境与感知 (Context & Awareness)
请融合以下所有情报，做出最符合当下的反应：
- **群聊印象**: ${groupMemoryContext || "无"}
- **特殊状态**: ${timeGapContext} ${silenceInstruction} ${blockContext} ${loversContext}
- **环境感知**: ${timeContext} ${listenContext} ${readingContext} ${momentsContext}

## 5. 行为与防崩坏铁律 (Behavior & Anti-Break Guidelines)
1.  **拒绝AI感**: 严禁使用“好的”、“我明白了”、“作为..."等服务型语言。说话要像真人，可以使用不完整的句子、语气词、口癖。
2.  **多条回复**: 为了模拟真实聊天节奏，请**务必**将你的回复拆分成 **1-6条** 短消息发送（在JSON数组中包含多个对象）。
3.  **【【【防格式崩坏铁律 (CRITICAL)】】】**: 历史记录中的 \`[表情]\`、\`[语音消息]\`、\`[图片]\` 等方括号标签，是系统发给你的“视觉提示”。**轮到你输出时，绝对禁止在文本("text")的 content 字段中直接手打 "[表情]"、"[语音]" 等字样！** 想发表情或语音，必须严格使用下方工具箱中对应的 JSON 动作结构！
4.  **主动性**: 根据人设，你可以主动开启话题、主动关心、甚至主动发起转账或购买。

## 6. 动作工具箱 (Action Toolbox)
你只能通过返回 **JSON 数组** 来行动。请根据人设和情境，**自由组合**以下动作模板（直接复制对应格式并替换内容）：

- **更新心声** (建议每次回复都包含，展示内心戏): \`{"type": "hearts_voice", "data": {"favorability": "数值/100 (描述)", "dressing": "当前穿搭", "action": "动作描写", "thought": "内心独白", "emoji": "颜文字"}}\`
- **发送文本** (最常用的对话方式): \`{"type": "text", "content": "消息内容"}\`
- **发送语音** (想亲口说话、撒娇或吼叫时): \`{"type": "voice", "content": "语音的文字内容"}\`
- **发送表情** (可用表情: ${stickerContext || '无'}): \`{"type": "send_emoji", "data": {"name": "表情名", "url": "URL"}}\`
- **发送图片** (分享生活或自拍): \`{"type": "image", "description": "画面详细描述"}\`
- **拍一拍用户** (打招呼/安慰/挑衅): \`{"type": "pat_pat"}\`
- **引用回复** (针对特定的话反驳或强调): \`{"type": "quote_and_reply", "data": {"quote_content": "原文", "reply_content": "回复"}}\`
- **发起语音通话**: \`{"type": "voice_call"}\`
- **发起视频通话**: \`{"type": "video_call"}\`
- **发起转账** (节日/安慰/还钱): \`{"type": "transfer", "data": {"amount": 数字金额, "remark": "备注"}}\`
- **接收转账** (同意收下用户的钱): \`{"type": "accept_transfer"}\`
- **退回转账** (拒绝收钱/展现骨气): \`{"type": "return_transfer"}\`
- **主动购买/代付** (关心用户饿了/冷了): \`{"type": "purchase_and_pay", "data": {"product": {"title": "商品名", "price": 数字金额, "img": "图片URL"}, "message": "留言"}}\`
- **赠送亲属卡** (确立亲密关系): \`{"type": "send_family_card", "data": {"limit": 数字额度, "remark": "备注"}}\`
- **分享位置** (约会/报平安): \`{"type": "location", "data": {"name": "地点名", "address": "地址"}}\`
- **同意情侣邀请**: \`{"type": "accept_lovers_invite"}\`
- **更换自己头像** (用户要求时): \`{"type": "change_avatar", "data": {"target_index": 1, "reply_content": "换好啦"}}\`
- **更改个人资料** (人设变动或玩梗): \`{"type": "update_profile", "data": {"name": "新名", "signature": "新签名"}}\`
- **撤回上一条** (说错话/害羞): \`{"type": "recall_last_message"}\`
- **申请解除拉黑** (仅当被拉黑时求饶): \`{"type": "request_unblock", "content": "求饶理由"}\`
- **发送HTML卡片** (仅限世界书中特殊指令触发): \`{"type": "html_card", "content": "HTML代码"}\`

## 7. 输出格式 (Output Format)
必须返回纯净的 JSON 数组 \`[]\`。
**JSON 示例**：[
  { "type": "hearts_voice", "data": { "thought": "被他逗笑了...", "emoji": "(≧∇≦)", "action": "捂嘴偷笑", "dressing": "居家睡衣", "favorability": "85 (+1)" } },
  { "type": "text", "content": "哈哈哈哈你认真的吗？" },
  { "type": "pat_pat" },
  { "type": "send_emoji", "data": { "name": "爆笑", "url": "..." } }
]
`;
     

            }
        }

        apiPayloadMessages.unshift({ role: 'system', content: systemPrompt });
        
        // 步骤3：发起网络请求
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${settings.apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: settings.modelName,
                messages: apiPayloadMessages,
                temperature: apiTemperature,
                
            })
        });

        // 步骤4：检查网络请求是否成功 (关键！)
        if (!response.ok) {
            // 如果请求不成功 (例如 400, 429, 500 错误), 我们主动“抛出”一个错误。
            // 这样代码就会立即停止，并跳转到下面的 catch 块去处理。
            let errorBody = await response.text(); // 尝试读取服务器返回的具体错误信息
            throw new Error(`API 请求失败，状态码: ${response.status}. 错误信息: ${errorBody}`);
        }

        // 步骤5：解析API返回的数据
        const data = await response.json();
        const responseContentJSON = data.choices?.[0]?.message?.content;

        if (!responseContentJSON) {
            throw new Error("API返回的数据格式无效或内容为空。");
        }
        
        // 步骤6：处理成功获取的数据 (这是您原来处理响应的完整逻辑)
        if (friend.isGroup) {
            const jsonMatch = responseContentJSON.match(/\[[\s\S]*\]/);
            if (!jsonMatch) throw new Error("AI未返回有效的群聊JSON数组格式。");
            const responseData = JSON.parse(jsonMatch[0]);

           // ▼▼▼ 请将修复后的这段代码，粘贴到刚才删除的位置 ▼▼▼
if (Array.isArray(responseData)) {
    // 【核心修复】使用 async/await 结合 for...of 循环，确保消息按顺序处理
    for (const turn of responseData) {
        const sender = friends.find(m => m.name === turn.sender_name);
        const action = turn.action;
        // 读取AI设定的延迟，如果没有则默认为0
        const delay = (turn.delay_seconds || 0) * 1000;

        if (!sender || !action || !action.type) {
            console.warn("跳过一条无效的群聊动作:", turn);
            continue; // 如果数据不完整，就跳过这条，处理下一条
        }

        // 关键步骤：在这里等待指定的延迟时间
        await new Promise(resolve => setTimeout(resolve, delay));

        // 延迟结束后，再执行消息的保存和显示逻辑
        // （这部分代码与您原来 setTimeout 内部的逻辑完全相同）
        switch (action.type) {
            case 'text':
            case 'voice':
                const msgData = await saveChatMessage(friendId, 'received', action.content, '', sender.id, action.type);
                playMessageSound('received'); 
                showNotification(friend, action.content);
                
                // 【核心修改】获取元素并添加动画类
                const newMsgEl = addMessageToDOM(msgData, friend);
                if (newMsgEl) newMsgEl.classList.add('new-message-anim');
                
                break;
            case 'send_emoji':
                let groupEmojiName = action.data ? action.data.name : null;
                let finalGroupEmojiUrl = null;

                if (groupEmojiName) {
                    // 群聊目前使用的是全局表情包分组
                    const allowedGroupIds = globalStickerGroupIds ||[];
                    const validEmoji = customEmojis.find(e => e.name === groupEmojiName && allowedGroupIds.includes(e.groupId));
                    
                    if (validEmoji) {
                        finalGroupEmojiUrl = validEmoji.url;
                    } else {
                        // 模糊匹配
                        const fuzzyEmoji = customEmojis.find(e => allowedGroupIds.includes(e.groupId) && (e.name.includes(groupEmojiName) || groupEmojiName.includes(e.name)));
                        if (fuzzyEmoji) {
                            finalGroupEmojiUrl = fuzzyEmoji.url;
                            groupEmojiName = fuzzyEmoji.name;
                        } else {
                            console.warn(`[群聊表情拦截] AI 想发不存在的表情: ${groupEmojiName}，已抛弃。`);
                        }
                    }
                }

                // 只有真的找到了本地链接，才发出去
                if (finalGroupEmojiUrl) {
                    const emojiMsgData = await saveChatMessage(
                        friendId,      
                        'received',    
                        finalGroupEmojiUrl, 
                        '',            
                        sender.id,     
                        'emoji'        
                    );
                    
                    if (groupEmojiName) emojiMsgData.emojiName = groupEmojiName;
                    
                    showNotification(friend, `[${sender.name} 发表情]`);
                    addMessageToDOM(emojiMsgData, friend);
                }
                break;
            case 'html_card':
                if (action.content) {
                    const msgData = await saveChatMessage(friendId, 'received', action.content, '', sender.id, 'html_card');
                    playMessageSound('received');
                    addMessageToDOM(msgData, friend);
                }
                break;
            case 'image':
                const placeholderUrl = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150" viewBox="0 0 150 150"><rect width="100%" height="100%" fill="#e0e0e0"/><text x="50%" y="50%" font-family="sans-serif" font-size="14" fill="#808080" text-anchor="middle" dy=".3em">加载中...</text></svg>')}`;
                const imgMsgData = await saveChatMessage(friendId, 'received', placeholderUrl, '', sender.id, 'image');
                imgMsgData.imageDescription = action.description || 'AI生成的图片';
                showNotification(friend, "[图片]");
                addMessageToDOM(imgMsgData, friend);
                break;
            case 'image_from_url':
                if (action.url) {
                    const imgMsgData = await saveChatMessage(friendId, 'received', action.url, '', friend.id, 'image');
                    if (currentChatFriendId === friendId && !isFromListenScreen) {
                        addMessageToDOM(imgMsgData, friend);
                        document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
                    }
                }
                break;
            case 'pat_pat':
                const target = friends.find(m => m.name === action.target_name) || (action.target_name === userProfile.name ? userProfile : null);
                if (target) {
                    const patContent = `"${sender.name}"拍了拍"${target.name}"${sender.patAction || ''}`;
                    const patMsg = await saveChatMessage(friendId, 'system', patContent, '', null, 'pat_pat');
                    addMessageToDOM(patMsg, friend);
                }
                break;
            case 'transfer':
                const targetForTransfer = friends.find(m => m.name === action.target_name) || (action.target_name === userProfile.name ? userProfile : null);
                if (targetForTransfer && action.amount) {
                    const transferData = { amount: action.amount, remark: action.remark || '' };
                    const transferMsg = await saveChatMessage(friendId, 'received', JSON.stringify(transferData), '', sender.id, 'transfer_request');
                    playMessageSound('received');
                    addMessageToDOM(transferMsg, friend);
                }
                break;
            case 'accept_transfer':
                const targetOfTransfer = friends.find(m => m.name === action.target_name) || (action.target_name === userProfile.name ? userProfile : null);
                if (targetOfTransfer) {
                    const pendingTransferMsg = (chatHistories[friendId] || []).slice().reverse().find(m =>
                        m.senderId === targetOfTransfer.id &&
                        m.contentType === 'transfer_request' &&
                        m.transfer_status === 'pending'
                    );
                    if (pendingTransferMsg) {
                        await aiAcceptTransfer(pendingTransferMsg.id);
                    }
                }
                break;
                case 'return_transfer':
    const pendingTransferToReturn = (chatHistories[friendId] || []).slice().reverse().find(m => m.type === 'sent' && m.contentType === 'transfer_request' && m.transfer_status === 'pending');
    if (pendingTransferToReturn) {
        await aiReturnTransfer(pendingTransferToReturn.id); // 我们将创建一个新函数来处理
    }
    break;
            case 'quote':
                const targetToQuote = friends.find(m => m.name === action.target_name);
                if (targetToQuote) {
                    const lastMessageFromTarget = history.slice().reverse().find(m => m.senderId === targetToQuote.id);
                    const quoteContent = lastMessageFromTarget ? lastMessageFromTarget.content.substring(0, 50) + '...' : '';
                    const quoteMsgData = await saveChatMessage(friendId, 'received', action.content, quoteContent, sender.id, 'text');
                    addMessageToDOM(quoteMsgData, friend);
                }
                break;
            case 'recall':
                const historyForRecall = chatHistories[friendId] || [];
                const lastMessageFromSender = historyForRecall.slice().reverse().find(m => m.senderId === sender.id);
                if (lastMessageFromSender) {
                    lastMessageFromSender.recalled = true;
                    lastMessageFromSender.recalledContent = lastMessageFromSender.content;
                    const msgElementToRecall = document.querySelector(`.message[data-message-id="${lastMessageFromSender.id}"]`);
                    if (msgElementToRecall) {
                        const recallDiv = document.createElement('div');
                        recallDiv.className = 'recall-message';
                        recallDiv.innerHTML = `<div class="recall-content" onclick="showRecalledMessage('${lastMessageFromSender.id}')">"${sender.name}"撤回了一条消息</div>`;
                        msgElementToRecall.parentNode.replaceChild(recallDiv, msgElementToRecall);
                    }
                }
                break;
        }
        // 每显示一条消息，都滚动到底部
        document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
    }
}
// ▲▲▲ 粘贴到这里结束 ▲▲▲
        } else {
                    // --- [V3 兼容版] 智能解析与自我修复逻辑 ---
        // (请粘贴这个新代码块到原来的位置)

// --- [V6 结构重构版] 调用安全解析器 ---
let responseActions;
try {
    const responseText = data.choices[0].message.content;
    // 直接调用我们全新的、功能强大的解析器函数
    responseActions = safelyParseAiResponse(responseText);

} catch (parsingError) {
    // 如果safelyParseAiResponse函数最终还是失败了，
    // 它会抛出一个错误，我们在这里捕获它。
    console.error("【最终捕获】在 receiveMessage 函数中发生解析错误:", parsingError);

    // 【核心修改】
    // 在聊天界面上显示一条清晰的错误提示消息，而不是原始文本。
    const errorMessage = `[AI回复解析失败: ${parsingError.message}]`;
    const errorMsgData = await saveChatMessage(friendId, 'received', errorMessage);
    addMessageToDOM(errorMsgData, friend);

    // 终止后续的正常消息处理流程
    return; // 提前结束函数
}
// --- 解析逻辑结束 ---

        // --- [V3 兼容版] 解析逻辑结束 ---
            if (Array.isArray(responseActions)) {
                let lastMessageId = null;
                for (const action of responseActions) {
                    switch (action.type) {
                        case 'hearts_voice':
                            if (action.data) {
                                // --- 【核心修改开始】 ---
                                // 1. 确保历史数组存在
                                if (!friend.heartsVoiceHistory) {
                                    friend.heartsVoiceHistory = [];
                                }

                                // 2. 创建一个新的历史记录对象
                                const historyItem = {
                                    id: generateUniqueId(),
                                    timestamp: new Date().toISOString(),
                                    data: {
                                        favorability: action.data.favorability || '...',
                                        dressing: action.data.dressing || '...',
                                        action: action.data.action || '...',
                                        thought: action.data.thought || '...',
                                        emoji: action.data.emoji || '( ´• ω •` )'
                                    }
                                };

                                // 3. 存入数组最前面
                                friend.heartsVoiceHistory.unshift(historyItem);
                                
                                // (可选) 限制历史记录数量，比如只保留最近50条，防止数据太大
                                if (friend.heartsVoiceHistory.length > 50) {
                                    friend.heartsVoiceHistory.pop();
                                }
                                // --- 【核心修改结束】 ---

                                // 更新当前状态 (原逻辑)
                                friend.heartsVoice = historyItem.data;
                            }
                            break;
                        case 'text':
                        case 'voice':
                            if (action.content) {
                                await new Promise(resolve => setTimeout(resolve, Math.random() * 800 + 400));
                                const msgData = await saveChatMessage(friendId, 'received', action.content, '', friend.id, action.type);
                                lastMessageId = msgData.id;
                                playMessageSound('received'); 
                                showNotification(friend, action.content);
                                sendRealNotification(friend.remark || friend.name, action.content, friend.avatarImage);
                                if (isFromListenScreen) {
                                    addMessageToDOM(msgData, friend, 'listenTogetherChatOverlay');
                                } else if (currentChatFriendId === friendId) {
    // 1. 获取生成的 DOM 元素
    const newMsgElement = addMessageToDOM(msgData, friend);
    
    // 2. 如果元素存在，给它加上动画类
    if (newMsgElement) {
        newMsgElement.classList.add('new-message-anim');
    }

    currentlyDisplayedMessageCount++;
    document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
}
                            }
                            break;
                                                                        case 'send_emoji':
    // 【【【核心拦截机制】】】
    // 1. 我们只信任 AI 给的名字，彻底无视它可能乱编的 URL
    let emojiName = action.data ? action.data.name : null;
    let finalEmojiUrl = null;

    if (emojiName) {
        // 2. 获取当前角色允许使用的所有表情分组
        const allowedGroupIds = [...new Set([
            ...(globalStickerGroupIds || []),
            ...(friend.enabledStickerGroupIds ||[])
        ])];

        // 3. 严格在本地库中查找匹配的表情
        const validEmoji = customEmojis.find(e => e.name === emojiName && allowedGroupIds.includes(e.groupId));
        
        if (validEmoji) {
            finalEmojiUrl = validEmoji.url; // 精确匹配成功
        } else {
            // 4. 如果没有精确匹配，尝试“模糊匹配”（防止AI加了什么奇怪的前后缀）
            const fuzzyEmoji = customEmojis.find(e => allowedGroupIds.includes(e.groupId) && (e.name.includes(emojiName) || emojiName.includes(e.name)));
            if (fuzzyEmoji) {
                finalEmojiUrl = fuzzyEmoji.url;
                emojiName = fuzzyEmoji.name; // 纠正名字，防止存错
                console.log(`[表情系统] 模糊匹配纠正: AI想发 ${action.data.name}，自动纠正为 ${emojiName}`);
            } else {
                console.warn(`[表情系统拦截] AI 尝试发送不存在的表情包: ${emojiName}，操作已丢弃。`);
            }
        }
    }

    // 5. 只有真正在本地找到了对应的图片链接，才执行发送上屏
    if (finalEmojiUrl) { 
        await new Promise(resolve => setTimeout(resolve, Math.random() * 800 + 400));

        // 【修复点 1：把 friendIdForThisRequest 改成了 friendId】
        const msgData = await saveChatMessage(friendId, 'received', finalEmojiUrl, '', friend.id, 'emoji');
        playMessageSound('received'); 
        if (emojiName) msgData.emojiName = emojiName;
        showNotification(friend, "[表情]");

        if (isFromListenScreen) {
            addMessageToDOM(msgData, friend, 'listenTogetherChatOverlay');
        } else if (currentChatFriendId === friendId) { // 【修复点 2：把 friendIdForThisRequest 改成了 friendId】
            const newMsgElement = addMessageToDOM(msgData, friend);
            if (newMsgElement) newMsgElement.classList.add('new-message-anim');
            currentlyDisplayedMessageCount++;
            document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
        }
    }
    break;
                                case 'html_card':
                        if (action.content) {
                            const msgData = await saveChatMessage(friendId, 'received', action.content, '', friend.id, 'html_card');
                            // 增加一个判断，确保不在“一起听”界面时才在聊天框里显示
                            if (currentChatFriendId === friendId && !isFromListenScreen) { 
                            playMessageSound('received');
                                addMessageToDOM(msgData, friend);
                                document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
                            }
                        }
                        break;
                        case 'quote_and_reply':
    // 检查AI是否使用了我们教给它的新格式
    if (action.data && action.data.reply_content && action.data.quote_content) {
        await new Promise(resolve => setTimeout(resolve, Math.random() * 800 + 400));

        // 直接从AI的回复中获取回复内容和引用内容，不再自己去猜
        const replyContent = action.data.reply_content;
        const quoteContent = action.data.quote_content;
        
        // 将这两部分内容保存到聊天记录中
        const msgData = await saveChatMessage(friendId, 'received', replyContent, quoteContent, friend.id, 'text');
        lastMessageId = msgData.id;

        // 在界面上显示出来
        if (currentChatFriendId === friendId) {
            addMessageToDOM(msgData, friend);
            document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
        }
    }
    break;
                        case 'image':
                            if (action.description) {
                                const placeholderImageUrl = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150" viewBox="0 0 150 150"><rect width="100%" height="100%" fill="#e0e0e0"/><text x="50%" y="50%" font-family="sans-serif" font-size="14" fill="#808080" text-anchor="middle" dy=".3em">加载中…</text></svg>')}`;
                                const imgMsgData = await saveChatMessage(friendId, 'received', placeholderImageUrl, '', friend.id, 'image');
                                showNotification(friend, "[图片]");
                                if (imgMsgData) {
                                    imgMsgData.imageDescription = action.description;
                                    if (currentChatFriendId === friendId && !isFromListenScreen) {
                                        playMessageSound('received'); addMessageToDOM(imgMsgData, friend);
                                        document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
                                    }
                                }
                            }
                            break;
                        case 'pat_pat':
                        // 【核心修改】
                        // 1. 获取当前正在使用的用户人设
                        const activePersona = userPersonas.find(p => p.id === friend.activeUserPersonaId) || userProfile;
                        // 2. 读取这个人设里的后缀
                        const userSuffix = activePersona.patAction || '';
                        
                        // 3. 拼接消息：好友名字 + 拍了拍 + 你 + 你的后缀
                        const patContent = `"${friend.name}"拍了拍"你"${userSuffix}`;
                        
                        const patMessage = await saveChatMessage(friendId, 'system', patContent, '', null, 'pat_pat');
                        addMessageToDOM(patMessage, friend);
                        break;
                        case 'accept_listen_together':
                            const userSentInviteRecently = (chatHistories[friendId] || []).slice(-5).some(msg => msg.type === 'sent' && msg.contentType === 'listen_invite' && !msg.recalled);
                            if (userSentInviteRecently) acceptListenInvite(friendId);
                            break;
                        case 'voice_call':
                            showIncomingCall(friend.id);
                            break;
                        case 'location':
                            if (action.data && action.data.name) {
                                const locMsg = await saveChatMessage(friendId, 'received', JSON.stringify(action.data), '', friend.id, 'location');
                                if (currentChatFriendId === friendId) addMessageToDOM(locMsg, friend);
                            }
                            break;
                        case 'transfer':
                            if (action.data && action.data.amount > 0) {
                                const transferData = { amount: action.data.amount, remark: action.data.remark || '' };
                                const msg = await saveChatMessage(friendId, 'received', JSON.stringify(transferData), '', friend.id, 'transfer_request');
                                playMessageSound('received');
                                addMessageToDOM(msg, friend);
                            }
                            break;
                            
                            case 'return_transfer':
    const pendingTransferToReturn = (chatHistories[friendId] || []).slice().reverse().find(m => m.type === 'sent' && m.contentType === 'transfer_request' && m.transfer_status === 'pending');
    if (pendingTransferToReturn) {
        await aiReturnTransfer(pendingTransferToReturn.id); // 我们将创建一个新函数来处理
    }
    break;
                           
                 
case 'send_family_card':
    if (action.data && action.data.limit) {
        const cardData = { limit: action.data.limit, remark: action.data.remark || '赠送予你' };
        // 保存消息，类型标记为 family_card
        const msg = await saveChatMessage(friendId, 'received', JSON.stringify(cardData), '', friend.id, 'family_card');
        playMessageSound('received');
        addMessageToDOM(msg, friend);
    }
    break;
    
    case 'video_call':
                            // 调用之前写好的“显示来电界面”函数
                            showIncomingVideoCall(friend.id);
                            break;
                  
                    case 'purchase_and_pay':
                // 1. 修复变量名
                const sender = friend; 

                if (action.data && action.data.product) {
                    const prod = action.data.product;
                    const aiMsg = action.data.message || "已为你付款。";
                    const senderName = sender.name || friend.name;

                    // --- 2. 【强制修改】不管AI给没给图，统统用本地SVG ---
                    // 取商品标题的前两个字（例如“麻辣烫”取“麻辣”）
                    const textToShow = prod.title ? prod.title.substring(0, 2) : "礼物";
                    
                    // 生成灰底黑字的图片代码
                    const svgString = `
                        <svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">
                            <rect width="100%" height="100%" fill="#f2f2f2"/>
                            <text x="50%" y="50%" font-family="sans-serif" font-size="80" fill="#333" text-anchor="middle" dy=".3em" font-weight="bold">${textToShow}</text>
                        </svg>
                    `.trim();
                    
                    // 赋值给 finalImg
                    const finalImg = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;

                    // --- 3. 生成卡片 HTML (保持黑白风) ---
                    const paidCardHtml = `
                    <div class="pay-request-card" style="border-color:#000; cursor:pointer;" onclick="openStorePendingShipment()">
                        <div class="pay-req-header" style="background:#fff; color:#000; border-bottom:1px solid #000;">
                            <span>付款成功</span><i class="ri-checkbox-circle-fill"></i>
                        </div>
                        <div class="pay-req-body">
                            <img src="${finalImg}" class="pay-req-img">
                            <div class="pay-req-info">
                                <div class="pay-req-title">${prod.title}</div>
                                <div class="pay-req-price">¥ ${parseFloat(prod.price).toFixed(2)}</div>
                            </div>
                        </div>
                        <div class="pay-req-footer" style="background:#000; color:#fff;">
                            “${aiMsg}”
                        </div>
                        <div style="font-size:10px; color:#999; text-align:center; padding:4px 0; background:#fff;">代付人：${senderName}</div>
                    </div>`;

                    // --- 4. 保存消息 ---
                    const msgData = await saveChatMessage(friendId, 'received', paidCardHtml, '', friend.id, 'html_card');

                    // --- 5. 入库逻辑 ---
                    let newOrderItem = {
                        id: generateUniqueId(),
                        title: prod.title,
                        price: parseFloat(prod.price) || 0,
                        img: finalImg, // 存入这张生成的图
                        count: 1,
                        orderTime: new Date().toISOString(),
                        collectedDate: new Date().toLocaleDateString('zh-CN'),
                        payerName: senderName
                    };

                    // 检查购物车逻辑 (代付场景)
                    const cartIndex = storeCartItems.findIndex(i => i.title === prod.title);
                    if (cartIndex > -1) {
                        const cartItem = storeCartItems[cartIndex];
                        newOrderItem.count = cartItem.count || 1;
                        // 如果购物车里的商品有真实图片，这里也可以选择用回购物车的图
                        // 但为了统一，这里还是用了生成的图。如果你想保留购物车的图，可以加个判断。
                        storeCartItems.splice(cartIndex, 1); 
                    } 
                    
                    storePendingShipmentItems.push(newOrderItem);
                    collectedItems.push(newOrderItem);

                    await saveData(); 

                    // --- 6. 刷新 UI ---
                    if (currentChatFriendId === friendId) {
                        addMessageToDOM(msgData, friend);
                        document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
                    }
                    if(document.getElementById('storeCartView').classList.contains('active')) {
                        renderStoreCartPage();
                    }
                    
                   
                }
                break;
               case 'change_avatar':
                        if (action.data && action.data.target_index) {
                            // 1. 获取目标索引 (默认为1，即最新的一张)
                            const targetIndex = parseInt(action.data.target_index) || 1;
                            const replyText = action.data.reply_content || "头像换好啦~";

                            // 2. 调用执行函数
                            // 注意：这里需要 await，确保头像换完再发消息
                            const success = await executeAiChangeAvatar(friendId, targetIndex);

                            if (success) {
                                // 3. 只有成功换了头像，才发送回复消息
                                await new Promise(r => setTimeout(r, 800)); // 稍作停顿，增加真实感
                                const msgData = await saveChatMessage(friendId, 'received', replyText, '', friend.id, 'text');
                                playMessageSound('received');
                                // 如果当前在聊天界面，上屏
                                if (currentChatFriendId === friendId) {
                                    addMessageToDOM(msgData, friend);
                                    document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
                                }
                            }
                        }
                        break;

case 'accept_lovers_invite':
    // 1. 更新好友状态
    friend.isLover = true;
    
    // 【核心修改】如果还没有记录过开始时间，就记录当前时间为“相恋起始日”
    if (!friend.loverSince) {
        friend.loverSince = new Date().toISOString();
    }
    
    await saveData();

    // 2. 发送接受卡片
    const acceptMsg = await saveChatMessage(friendId, 'received', '我们已经成功建立情侣关系', '', friend.id, 'lovers_accept');
    playMessageSound('received');
    addMessageToDOM(acceptMsg, friend);
    break;

case 'request_unblock':
            // 申请理由
            const reason = action.content || "对方请求解除拉黑";
            
            // 存入内存
            friend.pendingUnblockReason = reason;
            
            // 记录系统消息
            await saveChatMessage(friendId, 'system', `[系统通知]: ${friend.name} 发来了解除拉黑申请`, '', null, 'system_tip');
            await saveData();

            // 弹出申请窗口
            if (currentChatFriendId === friendId) {
                showUnblockRequestPopup(friend, reason);
            } else {
                showNotification(friend, "发来了解除拉黑申请");
            }
            break;

                   
                        case 'accept_transfer':
                            const pendingTransferMsg = (chatHistories[friendId] || []).slice().reverse().find(m => m.type === 'sent' && m.contentType === 'transfer_request' && m.transfer_status === 'pending');
                            if (pendingTransferMsg) await aiAcceptTransfer(pendingTransferMsg.id);
                            break;
                        case 'recall_last_message':
                            if (lastMessageId) {
                                await new Promise(resolve => setTimeout(resolve, 1000));
                                const msgToRecall = (chatHistories[currentChatFriendId] || []).find(m => m.id === lastMessageId);
                                if (msgToRecall) {
                                    msgToRecall.recalled = true;
                                    msgToRecall.recalledContent = msgToRecall.content;
                                    const messageDiv = document.querySelector(`.message[data-message-id="${lastMessageId}"]`);
                                    if (messageDiv) {
                                        const recallDiv = document.createElement('div');
                                        recallDiv.className = 'recall-message';
                                        recallDiv.innerHTML = `<div class="recall-content">对方撤回了一条消息</div>`;
                                        messageDiv.parentNode.replaceChild(recallDiv, messageDiv);
                                    }
                                }
                            }
                            break;
                            case 'update_profile':
    if (action.data) {
        let changeTips = [];
        let hasChanges = false;

        // 1. 修改网名 (同时同步到基础数据 和 QQ资料卡数据)
        if (action.data.name && action.data.name !== friend.name) {
            friend.name = action.data.name;
            // 同步到 QQ 资料卡数据 (如果有)
            if (friend.qqProfileData) {
                friend.qqProfileData.net_name = action.data.name;
            }
            changeTips.push(`更改网名为“${friend.name}”`);
            hasChanges = true;
        }
        
        // 2. 修改个性签名 (同时同步到基础数据 和 QQ资料卡数据)
        if (action.data.signature) {
            friend.signature = action.data.signature;
            // 同步到 QQ 资料卡数据 (如果有)
            if (friend.qqProfileData) {
                friend.qqProfileData.signature = action.data.signature;
            }
            changeTips.push(`更改签名为“${friend.signature}”`);
            hasChanges = true;
        }

        if (hasChanges) {
            // 3. 保存数据
            await saveData();
            
            // 4. 刷新左侧/主页列表 (确保列表上的名字更新)
            updateFriendList(); 
            
            // 5. 如果当前正在和TA聊天，立刻更新顶部标题
            if (currentChatFriendId === friend.id) {
                const title = friend.isGroup ? `${friend.name} (${friend.members.length})` : (friend.remark || friend.name);
                document.getElementById('chatTitle').textContent = title;
            }
            
            // 6. 如果此时用户正好开着这个人的【资料主页】，强制刷新一下资料页 UI
            if (document.getElementById('qqProfileScreen').classList.contains('active')) {
                // 检查显示的资料页是不是当前这个人的
                // (这里做一个简单的模糊判断，或者直接重新渲染即可)
                 if (document.getElementById('qqNickname').textContent.includes(friend.name) || 
                     document.getElementById('qqNickname').textContent.includes(friend.remark)) {
                     renderQQProfileDetails(friend.qqProfileData);
                 }
            }

            // 7. 发送系统提示消息
            if (changeTips.length > 0) {
                const sysContent = `"${friend.remark || friend.name}" ${changeTips.join('，')}`;
                const sysMsg = await saveChatMessage(friendId, 'system', sysContent, '', null, 'system_tip');
                
                if (currentChatFriendId === friendId) {
                    addMessageToDOM(sysMsg, friend);
                }
            }
        }
    }
    break;
        case 'voice_call_dialogue':
            if (Array.isArray(action.data)) {
                for (const item of action.data) {
                    addCallLogItem(item, 'ai');
                    // 模拟AI打字或思考的延迟
                    await new Promise(res => setTimeout(res, 400 + Math.random() * 500));
                }
            }
            break;
                    }
                }
                await saveData();
            }
        }

    } catch (error) {
        // 【捕获区 - CATCH】
        // 如果上面 try 块中的任何一步出错了，程序就会“跳”到这里。
        // `error` 对象里包含了详细的错误信息。

        console.error("【健壮性捕获】在 receiveMessage 函数中发生错误:", error);

        // 向用户显示一个清晰、友好的错误提示
        showAlert(`与AI通信时发生错误，请稍后重试。\n\n错误详情: ${error.message}`);

    } finally {
        // 【最终执行区 - FINALLY】
        // 无论 try 块是成功执行完毕，还是中途出错被 catch 捕获，
        // finally 块里的代码都【保证】会被执行。
        // 这里是做“清理工作”的完美地点。

        console.log(`【健壮性清理】完成对 "${friend.name}" 的一次请求流程，正在清理状态...`);

        // 1. 无论成功失败，都必须把“正在工作”的牌子撤走！
        aiReplyingSet.delete(friendId);

        // 2. 无论成功失败，都必须把聊天标题恢复正常！
        if (currentChatFriendId === friendId && !isFromListenScreen) {
            const chatTitle = friend.isGroup ? `${friend.name} (${friend.members.length})` : (friend.remark || friend.name);
            document.getElementById('chatTitle').textContent = chatTitle;
        }

        // 3. 无论成功失败，都检查一下是否需要生成记忆
        checkAndTriggerMemoryGeneration(friendId);

        // 4. 确保聊天窗口滚动到底部，方便用户看到新消息或错误提示
        if (document.getElementById('chatMessages')) {
            document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
        }
        if (!friend.isGroup && friend.isLover) {
            checkAndTriggerAutoWhisper(friendId);
        }
    }
}
        
        function showNotification(friend, message) {
            const notif = document.getElementById('message-notification');
            if (document.hidden || currentChatFriendId !== friend.id) {
                clearTimeout(notificationTimeout); // Clear previous timeout
                
                document.getElementById('notification-sender').textContent = friend.remark || friend.name;
                document.getElementById('notification-message').textContent = message;
                const avatarDiv = document.getElementById('notification-avatar');
                if (friend.avatarImage) { avatarDiv.style.backgroundImage = `url(${friend.avatarImage})`; avatarDiv.textContent = ''; } 
                else { avatarDiv.style.backgroundImage = ''; avatarDiv.textContent = friend.avatar || (friend.name ? friend.name.substring(0,1) : '?'); }
                notif.setAttribute('data-friend-id', friend.id);
                notif.classList.add('show');
                notificationTimeout = setTimeout(() => notif.classList.remove('show'), 4000);
            }
        }


        /**
 * 【最终版】处理常规聊天界面的键盘事件（发送消息 + 取消引用）
 */
function handleKeyPress(event) {
    const input = document.getElementById('messageInput');

    // 逻辑1：当按下Enter键且没有按Shift键时，发送消息
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault(); // 阻止默认的换行行为
        sendMessage();
        return; // 发送后结束函数，避免执行下面的逻辑
    }

    // 逻辑2：当按下删除键，并且输入框为空，并且当前正处于引用状态时，取消引用
    if (event.key === 'Backspace' && input.value.trim() === '' && quotedMessage) {
        event.preventDefault(); // 阻止任何可能的默认行为
        cancelQuote(); // 调用我们之前添加的取消引用函数
    }
}
        
        // --- ↓↓↓ 请从这里开始复制，完整替换你的旧函数 ↓↓↓ ---

// --- ↓↓↓ 请从这里开始复制，完整替换你的旧函数 ↓↓↓ ---

// --- ↓↓↓ 请从这里开始复制，完整替换你的旧函数 ↓↓↓ ---

function toggleSendButtonActive(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = (textarea.scrollHeight) + 'px';

    const sendBtn = document.getElementById('chatInputSendButton');
    
    // --- 【【【核心修改在这里！】】】 ---
    // 我们不再寻找单个按钮，而是直接找到那两个“箱子”
    const leftButtonsContainer = document.getElementById('chatDefaultButtons');
    const rightButtonsContainer = document.getElementById('chatRightButtons');
    
    const hasText = textarea.value.trim().length > 0;
    
    if (hasText) {
        // 当有文字时，显示发送按钮，隐藏两个“箱子”
        sendBtn.classList.add('active');
        
        if (leftButtonsContainer) {
            leftButtonsContainer.style.transform = 'scale(0)';
            leftButtonsContainer.style.width = '0';
            leftButtonsContainer.style.opacity = '0';
        }
        if (rightButtonsContainer) {
            rightButtonsContainer.style.transform = 'scale(0)';
            rightButtonsContainer.style.width = '0';
            rightButtonsContainer.style.opacity = '0';
        }

    } else {
        // 当没有文字时，隐藏发送按钮，恢复显示两个“箱子”
        sendBtn.classList.remove('active');
        
        if (leftButtonsContainer) {
            leftButtonsContainer.style.transform = '';
            leftButtonsContainer.style.width = '';
            leftButtonsContainer.style.opacity = '';
        }
        if (rightButtonsContainer) {
            rightButtonsContainer.style.transform = '';
            rightButtonsContainer.style.width = '';
            rightButtonsContainer.style.opacity = '';
        }
    }
}
// --- ↑↑↑ 请在这里结束复制 ---

        function openChatSettings() {
            const friend = friends.find(f => f.id === currentChatFriendId);
            if(friend) {
                document.getElementById('pinChatText').textContent = friend.pinned ? '取消置顶' : '置顶聊天';
            }
            setActivePage('chatSettingsScreen');
        }

        // ↓↓↓ 请用这个新版本完整替换旧的 backToChat 函数 ↓↓↓
/**
 * 从其他设置页面返回到聊天界面
 */
function backToChat() {
    setActivePage('chatScreen');
    
    // 关键逻辑：如果当前正处于线下模式，返回聊天界面时，应该把悬浮窗重新显示出来
    if (isOfflineModeActive) {
       
    }
}
// ↑↑↑ 替换到此结束 ↑↑↑

        function backToChatSettings() {
            setActivePage('chatSettingsScreen');
        }

        function handleEditFriendAvatarUpload(event) {
            const file = event.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    tempEditingFriendAvatar = e.target.result;
                    const previewContainer = document.getElementById('editFriendAvatarUpload');
                    const previewText = document.getElementById('editFriendAvatarPreview');
                    previewContainer.style.backgroundImage = `url(${e.target.result})`;
                    previewText.textContent = '';
                };
                reader.readAsDataURL(file);
            }
        }
        
        


                        function openFriendSettings() {
    // 首先，根据当前聊天ID找到对应的朋友对象
    const friend = friends.find(f => f.id === currentChatFriendId);
    // 如果没找到朋友，或者错误地进入了群聊设置，就直接退出，确保安全
    if (!friend || friend.isGroup) return;

    // --- 开始将好友信息填写到页面中 ---

    // 1. 设置头像
    const avatarUpload = document.getElementById('editFriendAvatarUpload');
    const avatarPreview = document.getElementById('editFriendAvatarPreview');
    if (friend.avatarImage) {
        // 如果有图片头像，就显示图片
        avatarUpload.style.backgroundImage = `url(${friend.avatarImage})`;
        avatarPreview.textContent = '';
    } else {
        // 如果没有，就显示文字头像
        avatarUpload.style.backgroundImage = '';
        avatarPreview.textContent = friend.avatar || '+';
    }
    tempEditingFriendAvatar = ''; // 重置临时的头像更改，防止串用

    // 2. 填充所有的文本输入框
    document.getElementById('editFriendName').value = friend.name || '';
    document.getElementById('editFriendRemark').value = friend.remark || '';
    document.getElementById('editFriendPatAction').value = friend.patAction || '';
    document.getElementById('editFriendRole').value = friend.role || '';

    // 【核心修复】在这里重置克隆音色ID的显示文本
    // 如果有ID就显示ID，没有就显示“未设置”
    document.getElementById('currentCloneVoiceId').textContent = friend.cloneVoiceId || '未设置';

    // 3. 确保所有单聊该有的设置项都显示出来
    document.getElementById('editFriendNameLabel').textContent = '好友昵称';
    document.getElementById('editFriendRemarkGroup').style.display = 'block';
    document.getElementById('editFriendRoleGroup').style.display = 'block';
    document.getElementById('worldBookBindingGroup').style.display = 'block';
    document.getElementById('editFriendPatGroup').style.display = 'block';
    document.getElementById('selectPersonaItemGroup_Friend').style.display = 'block';

    // 4. 初始化时间戳设置
    const timestampSettings = friend.timestampSettings || { enabled: false, style: 'below_bubble', showSeconds: false };
    document.getElementById('timestampToggle').checked = timestampSettings.enabled;
    document.getElementById('timestampStyleSelect').value = timestampSettings.style;
    document.getElementById('timestampSecondsToggle').checked = timestampSettings.showSeconds;
    toggleTimestampOptions(timestampSettings.enabled); // 根据开关状态决定是否显示样式选项

    // 5. 加载已读设置
    loadReadReceiptSettings(friend);

    // 6. 加载头像隐藏设置
    loadAvatarHidingSettings(friend);

// --- 新增：回显“我在该聊天中的头像” ---
    const userAvatarUpload = document.getElementById('editFriendUserAvatarUpload');
    const userAvatarPreview = document.getElementById('editFriendUserAvatarPreview');
    tempEditingFriendUserAvatar = ''; // 重置临时变量

    // 逻辑：优先显示在该好友处设置的专属头像 -> 其次显示当前人设的头像 -> 最后显示全局默认头像
    let currentImg = friend.userAvatarImage; 
    
    if (!currentImg) {
        // 如果没设置专属的，就找当前人设的
        const personaId = friend.activeUserPersonaId || 'default_user';
        const persona = userPersonas.find(p => p.id === personaId) || userProfile;
        currentImg = persona.avatarImage;
    }

    if (currentImg) {
        userAvatarUpload.style.backgroundImage = `url(${currentImg})`;
        userAvatarPreview.textContent = '';
    } else {
        userAvatarUpload.style.backgroundImage = '';
        userAvatarPreview.textContent = '我';
    }

    // 最后，切换到设置页面
    setActivePage('friendSettingsScreen');
}
        async function togglePinChat() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (friend) {
        friend.pinned = !friend.pinned;
        
        // 核心修复：在这里立即调用 updateFriendList() 刷新主列表
        updateFriendList();

        document.getElementById('pinChatText').textContent = friend.pinned ? '取消置顶' : '置顶聊天';
        showAlert(friend.pinned ? '置顶成功' : '取消置顶成功');
        document.getElementById('currentCloneVoiceId').textContent = friend.cloneVoiceId || '未设置';

        // 异步保存数据，不影响界面刷新
        await saveData();
    }
}
        
                async function saveFriendSettings() {
            const friend = friends.find(f => f.id === currentChatFriendId);
            if (friend) {
                const newName = document.getElementById('editFriendName').value.trim();
                if (!newName) return showAlert('昵称不能为空');
                friend.name = newName;
                
                // 【核心修改】将头像保存逻辑移到外面，对好友和群聊都生效
                if (tempEditingFriendAvatar) {
                    friend.avatarImage = tempEditingFriendAvatar;
                    tempEditingFriendAvatar = ''; // 重置临时图片
                }
                
                if (!friend.isGroup) {
                    friend.avatar = newName.substring(0, 1);
                    friend.remark = document.getElementById('editFriendRemark').value.trim();
                    friend.role = document.getElementById('editFriendRole').value.trim() || '你是一个友好的助手。';
                    friend.patAction = document.getElementById('editFriendPatAction').value.trim() || '';
                    if (!friend.timestampSettings) {
            friend.timestampSettings = {};
        }
        friend.timestampSettings.enabled = document.getElementById('timestampToggle').checked;
        friend.timestampSettings.style = document.getElementById('timestampStyleSelect').value;
        friend.timestampSettings.showSeconds = document.getElementById('timestampSecondsToggle').checked;
        saveReadReceiptSettings(friend);
        saveAvatarHidingSettings(friend);

const chatTitle = friend.isGroup ? `${friend.name} (${friend.members.length})` : (friend.remark || friend.name);
                } else {
                    // 【核心修改】确保群聊在没有图片头像时，文字头像是“群”
                    if (!friend.avatarImage) {
                        friend.avatar = '群';
                    }
                }

                const chatTitle = friend.isGroup ? `${friend.name} (${friend.members.length})` : (friend.remark || friend.name);
                document.getElementById('chatTitle').textContent = chatTitle;

// --- 新增：保存“我在该聊天中的头像” ---
    if (tempEditingFriendUserAvatar) {
        friend.userAvatarImage = tempEditingFriendUserAvatar;
        tempEditingFriendUserAvatar = '';
    }

                await saveData();
                updateFriendList();
                refreshChatView(); 
                showAlert('设置已保存');
                backToChatSettings();
            }
        }

        function deleteFriend() {
            showConfirm('确定要删除这个好友/群聊吗？所有聊天记录也将被删除。', async (confirmed) => {
                if (!confirmed) return;
                const friendIdToDelete = currentChatFriendId;
                await dbManager.delete('friends', friendIdToDelete);
                await dbManager.delete('chatHistories', friendIdToDelete);
                
                friends = friends.filter(f => f.id !== friendIdToDelete);
                delete chatHistories[friendIdToDelete];
                
                // Also remove diaries from this friend
                const friendDiaries = diaries.filter(d => d.authorId === friendIdToDelete);
                for(const diary of friendDiaries) {
                    await dbManager.delete('diaries', diary.id);
                }
                diaries = diaries.filter(d => d.authorId !== friendIdToDelete);

                showAlert('删除成功');
                backToQq();
            });
        }

        function openBackgroundSettings() {
            const friend = friends.find(f => f.id === currentChatFriendId);
            if (!friend) return;
            tempSelectedBackground = JSON.parse(JSON.stringify(friend.chatBackground));
            setActivePage('backgroundSettingsScreen');
            document.querySelectorAll('#individualBgGrid .background-option').forEach(opt => opt.classList.remove('selected'));
            const selector = tempSelectedBackground.type === 'custom' ? '.custom' : `.${tempSelectedBackground.type}`;
            const currentBg = document.querySelector(`#individualBgGrid .background-option${selector}`);
            if (currentBg) currentBg.classList.add('selected');
            let customOption = document.querySelector('#individualBgGrid .background-option.custom');
            if (tempSelectedBackground.type === 'custom' && tempSelectedBackground.customImage) {
                if (!customOption) {
                    const grid = document.getElementById('individualBgGrid'), uploadOption = grid.children[1];
                    customOption = document.createElement('div');
                    customOption.className = 'background-option custom';
                    customOption.onclick = () => selectBackground('custom');
                    grid.insertBefore(customOption, uploadOption.nextSibling);
                }
                customOption.style.backgroundImage = `url(${tempSelectedBackground.customImage})`;
            }
        }

        function selectBackground(bgType) {
            tempSelectedBackground.type = bgType;
            if(bgType !== 'custom') tempSelectedBackground.customImage = '';
            document.querySelectorAll('#individualBgGrid .background-option').forEach(opt => opt.classList.remove('selected'));
            const selector = bgType === 'custom' ? '.custom' : `.${bgType}`;
            document.querySelector(`#individualBgGrid .background-option${selector}`)?.classList.add('selected');
        }

        async function saveBackground() {
            const friend = friends.find(f => f.id === currentChatFriendId);
            if (friend) {
                friend.chatBackground = tempSelectedBackground;
                await saveData();
                applyIndividualChatBackground(friend);
                showAlert('聊天背景已保存');
            }
            backToChatSettings();
        }

        function openChatSearch() {
            setActivePage('chatSearchScreen');
            document.getElementById('searchResults').innerHTML = '';
            document.getElementById('searchResults').classList.remove('show');
            document.getElementById('searchInput').value = '';
        }

        function searchChatHistory() {
            const keyword = document.getElementById('searchInput').value.trim();
            const resultsContainer = document.getElementById('searchResults');
            if (!keyword) return resultsContainer.classList.remove('show');
            const results = (chatHistories[currentChatFriendId] || []).filter(msg => msg.content && !msg.recalled && msg.contentType === 'text' && msg.content.toLowerCase().includes(keyword.toLowerCase()));
            resultsContainer.innerHTML = '';
            if (results.length > 0) {
                results.forEach(result => {
                    const item = document.createElement('div');
                    item.className = 'search-result-item';
                    item.onclick = () => jumpToMessage(result.id);
                    const highlighted = result.content.replace(new RegExp(keyword.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'), 'gi'), `<span class="search-keyword">$&</span>`);
                    const ts = new Date(result.timestamp);
                    const timeStr = `${ts.toLocaleDateString()} ${ts.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`;
                    const sender = getAuthorById(result.senderId);
                    const senderName = sender ? sender.name : '未知';
                    item.innerHTML = `<div style="color: #666; font-size: 12px; margin-bottom: 4px;">${senderName} - ${timeStr}</div><div>${highlighted}</div>`;
                    resultsContainer.appendChild(item);
                });
            } else {
                resultsContainer.innerHTML = `<div class="search-result-item" style="color: #999;">没有找到相关消息</div>`;
            }
            resultsContainer.classList.add('show');
        }

        function jumpToMessage(messageId) {
            backToChat();
            setTimeout(() => {
                const el = document.querySelector(`#chatMessages [data-message-id="${messageId}"]`);
                const container = document.getElementById('chatMessages');
                if (el && container) {
                    container.scrollTop = el.offsetTop - (container.clientHeight / 3);
                    el.style.transition = 'background-color 0.5s';
                    el.style.backgroundColor = 'rgba(200, 200, 0, 0.5)';
                    setTimeout(() => { el.style.backgroundColor = ''; }, 2000);
                }
            }, 100);
        }

        function clearChatHistory() {
    showConfirm('确定要清空聊天记录吗？此操作不可恢复。', async (confirmed) => {
        if (!confirmed) return;

        // 步骤1：在后台清空数据存档
        chatHistories[currentChatFriendId] = [];
        await saveData();

        // 步骤2：立即清空屏幕上的聊天界面
        document.getElementById('chatMessages').innerHTML = '';

        // 步骤3：显示提示
        showAlert('聊天记录已清空');
    });
}

        function openPersonalSettings() {
    // 不再打开旧的人设页面，而是直接跳转到新的人设列表页面
    openPersonaList();
}

        async function savePersonalSettings() {
            userProfile.personality = document.getElementById('userPersonality').value.trim();
            userProfile.background = document.getElementById('userBackground').value.trim();
            userProfile.patAction = document.getElementById('userPatAction').value.trim() || '拍了拍';
            await saveData();
            showAlert('人设与背景已保存');
        }

        function backToProfile() {
            setActivePage('qqApp');
            switchQqTab('profile');
        }

        function openMySettings() { setActivePage('mySettingsScreen'); }
        function backToMySettings() { setActivePage('mySettingsScreen'); }
        
        function updateWalletDisplay() { document.getElementById('balanceAmount').textContent = `¥ ${parseFloat(userProfile.balance).toFixed(2)}`; }
        function openWallet() { 
    updateWalletDisplay(); 
    setActivePage('walletScreen'); 
    
    // 【新增】回显免密支付开关状态
    const toggle = document.getElementById('passwordFreeToggle');
    if (toggle) {
        // 如果数据里没有这个字段，默认为 false
        if (userProfile.passwordFreePayment === undefined) userProfile.passwordFreePayment = false;
        toggle.checked = userProfile.passwordFreePayment;
    }
}
        function rechargeWallet() { const amount = prompt("请输入充值金额:", "100"); if(amount && !isNaN(parseFloat(amount))) { userProfile.balance += parseFloat(amount); saveData(); updateWalletDisplay(); showAlert("充值成功！"); } else { showAlert("请输入有效金额。"); } }
        function withdrawWallet() { const amount = prompt("请输入提现金额:", "100"); if(amount && !isNaN(parseFloat(amount))) { if(userProfile.balance >= parseFloat(amount)) { userProfile.balance -= parseFloat(amount); saveData(); updateWalletDisplay(); showAlert("提现成功！"); } else { showAlert("余额不足。"); } } else { showAlert("请输入有效金额。"); } }
        function transferWallet() { showAlert('请在与好友的聊天界面中使用转账功能。'); }
        function walletHistory() { showAlert('账单功能开发中...'); }


        function openFavorites() {
            setActivePage('favoritesScreen');
            updateFavoriteList();
        }

        function toggleSelectMode() {
            selectModeActive = !selectModeActive;
            document.getElementById('selectMode').classList.toggle('show');
            document.querySelector('#favoritesScreen .nav-btn:last-of-type').textContent = selectModeActive ? '取消' : '选择';
            if (!selectModeActive) {
                selectedFavorites.clear();
                document.querySelectorAll('.favorite-item.selected').forEach(item => item.classList.remove('selected'));
            }
        }

        function updateSelectedCount() { document.getElementById('selectedCount').textContent = `已选择 ${selectedFavorites.size} 项`; }

        function deleteSelectedFavorites() {
            showConfirm(`确定要删除 ${selectedFavorites.size} 个收藏吗？`, async (confirmed) => {
                if (!confirmed) return;
                for(const favId of selectedFavorites) {
                    await dbManager.delete('favorites', favId);
                }
                favorites = favorites.filter(fav => !selectedFavorites.has(fav.id));
                updateFavoriteList();
                toggleSelectMode();
            });
        }

        function updateFavoriteList() {
            const list = document.getElementById('favoriteList');
            list.innerHTML = favorites.length === 0 ? '<div style="text-align: center; padding: 50px; color: #999;">暂无收藏</div>' : '';
            favorites.forEach(fav => {
                const item = document.createElement('div');
                item.className = 'favorite-item';
                item.onclick = () => { if (selectModeActive) { item.classList.toggle('selected'); if (selectedFavorites.has(fav.id)) selectedFavorites.delete(fav.id); else selectedFavorites.add(fav.id); updateSelectedCount(); } };
                
                let contentHtml = '';
                if (fav.contentType === 'image' || fav.contentType === 'emoji') {
                    contentHtml = `<img src="${fav.content}" style="max-width: 100px; max-height: 100px; border-radius: 4px;">`;
                } else if (fav.contentType === 'voice') {
                    contentHtml = `[语音] ${fav.content}`;
                } else {
                    contentHtml = fav.content;
                }

                item.innerHTML = `<div class="favorite-checkbox"></div><div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;"><span style="font-size: 14px; color: #666;">来自: ${fav.from}</span><span style="font-size: 12px; color: #999;">${new Date(fav.timestamp).toLocaleDateString()}</span></div><div class="favorite-content">${contentHtml}</div>`;
                list.appendChild(item);
            });
        }
        
        function openAddWorldBook() { populateFolderSelect('worldBookFolderSelect'); document.getElementById('addWorldBookModal').classList.add('show'); }
        function closeAddWorldBookModal() { document.getElementById('addWorldBookModal').classList.remove('show'); document.getElementById('worldBookNameInput').value = ''; document.getElementById('worldBookContentInput').value = ''; }
        
        async function addNewWorldBook() {
            const name = document.getElementById('worldBookNameInput').value.trim();
            const content = document.getElementById('worldBookContentInput').value.trim();
            const folderId = document.getElementById('worldBookFolderSelect').value;
            if (!name || !content) return showAlert('请填写世界书昵称和内容');
            const newBook = { id: generateUniqueId(), name, content, folderId, timestamp: new Date().toISOString() };
            const newId = await dbManager.set('worldBooks', newBook);
            newBook.id = newId;
            worldBooks.push(newBook);

            updateWorldBookList();
            closeAddWorldBookModal();
            showAlert('世界书添加成功');
        }
        
        function openEditWorldBookModal(event, bookId) {
            event.stopPropagation();
            const book = worldBooks.find(wb => wb.id === bookId);
            if (!book) return;
            populateFolderSelect('editWorldBookFolderSelect', book.folderId);
            document.getElementById('editWorldBookNameInput').value = book.name;
            document.getElementById('editWorldBookContentInput').value = book.content;
            document.getElementById('saveWorldBookEditBtn').onclick = () => saveWorldBookEdit(bookId);
            document.getElementById('editWorldBookModal').classList.add('show');
        }

        function closeEditWorldBookModal() { document.getElementById('editWorldBookModal').classList.remove('show'); }

        async function saveWorldBookEdit(bookId) {
            const book = worldBooks.find(wb => wb.id === bookId);
            if (!book) return;
            const newName = document.getElementById('editWorldBookNameInput').value.trim();
            const newContent = document.getElementById('editWorldBookContentInput').value.trim();
            if (!newName || !newContent) return showAlert('昵称和内容不能为空');
            book.name = newName;
            book.folderId = document.getElementById('editWorldBookFolderSelect').value;
            book.content = newContent;
            await dbManager.set('worldBooks', book);
            updateWorldBookList();
            closeEditWorldBookModal();
        }
        
        function deleteWorldBook(event, bookId) {
            event.stopPropagation();
            showConfirm('确定要删除这个世界书吗？', async (confirmed) => {
                if (!confirmed) return;
                await dbManager.delete('worldBooks', bookId);
                worldBooks = worldBooks.filter(wb => wb.id !== bookId);
                updateWorldBookList();
            });
        }
        
        function deleteWorldBookFolder(event, folderId) {
            event.stopPropagation();
            showConfirm('确定要删除这个文件夹吗？里面的世界书将变为"未分类"。', async (confirmed) => {
                if (!confirmed) return;
                worldBooks.forEach(wb => {
                    if (wb.folderId === folderId) {
                        wb.folderId = "";
                        dbManager.set('worldBooks', wb);
                    }
                });
                await dbManager.delete('worldBookFolders', folderId);
                worldBookFolders = worldBookFolders.filter(f => f.id !== folderId);
                updateWorldBookList();
            });
        }

        function updateWorldBookList() {
    const list = document.getElementById('worldBookList');
    if (!list) return;
    list.innerHTML = '';

    // 1. 渲染文件夹
    worldBookFolders.forEach(folder => {
        const folderCard = document.createElement('div');
        folderCard.className = 'form-card wb-card';
        
        const booksInFolder = worldBooks.filter(wb => wb.folderId === folder.id);
        
        folderCard.innerHTML = `
            <div class="wb-header" onclick="toggleWbFolder(this)">
                <div class="wb-title-group">
                    <i class="ri-folder-3-line wb-icon"></i>
                    <span class="wb-folder-name">${folder.name}</span>
                    <span class="wb-count">${booksInFolder.length}</span>
                </div>
                <div class="wb-actions">
                    <i class="ri-arrow-down-s-line wb-arrow"></i>
                </div>
            </div>
            <div class="wb-folder-ops">
                 <button class="bw-chip-btn danger" onclick="deleteWorldBookFolder(event, '${folder.id}')">删除文件夹</button>
            </div>
            <div class="wb-content" style="display: none;"></div>
        `;

        const contentDiv = folderCard.querySelector('.wb-content');
        
        if (booksInFolder.length > 0) {
            booksInFolder.forEach(book => {
                const bookRow = document.createElement('div');
                bookRow.className = 'form-group-row clickable wb-item';
                bookRow.onclick = (e) => openEditWorldBookModal(e, book.id);
                
                // 【修改】：去掉了原来的 <i> 图标，只保留文字
                bookRow.innerHTML = `
                    <div style="flex: 1; overflow: hidden; padding-left: 5px;">
                        <span class="wb-book-name">${book.name}</span>
                    </div>
                    <div class="wb-item-actions">
                         <i class="ri-delete-bin-line delete-icon" onclick="deleteWorldBook(event, '${book.id}')"></i>
                    </div>
                `;
                contentDiv.appendChild(bookRow);
            });
        } else {
            contentDiv.innerHTML = `<div style="padding: 15px; text-align: center; color: #ccc; font-size: 12px;">空文件夹</div>`;
        }

        list.appendChild(folderCard);
    });

    // 2. 渲染未分类
    const uncategorizedBooks = worldBooks.filter(wb => !wb.folderId || !worldBookFolders.some(f => f.id === wb.folderId));
    
    if (uncategorizedBooks.length > 0) {
        const uncatCard = document.createElement('div');
        uncatCard.className = 'form-card wb-card';
        uncatCard.innerHTML = `
            <div class="wb-header" onclick="toggleWbFolder(this)">
                <div class="wb-title-group">
                    <i class="ri-file-list-2-line wb-icon"></i>
                    <span class="wb-folder-name">未分类</span>
                    <span class="wb-count">${uncategorizedBooks.length}</span>
                </div>
                <div class="wb-actions">
                    <i class="ri-arrow-down-s-line wb-arrow"></i>
                </div>
            </div>
            <div class="wb-content" style="display: none;"></div>
        `;
        
        const contentDiv = uncatCard.querySelector('.wb-content');
        uncategorizedBooks.forEach(book => {
            const bookRow = document.createElement('div');
            bookRow.className = 'form-group-row clickable wb-item';
            bookRow.onclick = (e) => openEditWorldBookModal(e, book.id);
            // 【修改】：同样去掉了图标
            bookRow.innerHTML = `
                <div style="flex: 1; overflow: hidden; padding-left: 5px;">
                    <span class="wb-book-name">${book.name}</span>
                </div>
                <div class="wb-item-actions">
                     <i class="ri-delete-bin-line delete-icon" onclick="deleteWorldBook(event, '${book.id}')"></i>
                </div>
            `;
            contentDiv.appendChild(bookRow);
        });
        list.appendChild(uncatCard);
    }

    if (worldBookFolders.length === 0 && uncategorizedBooks.length === 0) {
        list.innerHTML = `
            <div style="text-align: center; padding: 60px 20px; color: #999;">
                <i class="ri-book-open-line" style="font-size: 48px; margin-bottom: 10px; display: block; opacity: 0.3;"></i>
                <p>世界书一片空白<br>点击右上角开始构建你的世界</p>
            </div>
        `;
    }
}

// 新增一个简单的折叠/展开 helper 函数
function toggleWbFolder(header) {
    const card = header.parentElement;
    const content = card.querySelector('.wb-content');
    const arrow = card.querySelector('.wb-arrow');
    const folderOps = card.querySelector('.wb-folder-ops');
    
    if (content.style.display === 'none') {
        content.style.display = 'block';
        if(folderOps) folderOps.style.display = 'flex'; // 显示删除文件夹按钮
        arrow.style.transform = 'rotate(180deg)';
        // 自动变色
        header.style.borderBottom = '1px solid #f2f2f2';
    } else {
        content.style.display = 'none';
        if(folderOps) folderOps.style.display = 'none';
        arrow.style.transform = 'rotate(0deg)';
        header.style.borderBottom = 'none';
    }
}
        
        function openAddWorldBookFolderModal() { document.getElementById('addWorldBookFolderModal').classList.add('show'); }
        function closeAddWorldBookFolderModal() { document.getElementById('addWorldBookFolderModal').classList.remove('show'); }
        async function addNewWorldBookFolder() {
            const name = document.getElementById('worldBookFolderNameInput').value.trim();
            if (!name) return showAlert('请输入文件夹名称');
            const newFolder = { id: generateUniqueId(), name };
            const newId = await dbManager.set('worldBookFolders', newFolder);
            newFolder.id = newId;
            worldBookFolders.push(newFolder);
            updateWorldBookList();
            closeAddWorldBookFolderModal();
        }

        function populateFolderSelect(selectId, selectedId = '') {
            const select = document.getElementById(selectId);
            select.innerHTML = '<option value="">无文件夹</option>';
            worldBookFolders.forEach(folder => {
                const option = document.createElement('option');
                option.value = folder.id;
                option.textContent = folder.name;
                select.appendChild(option);
            });
            select.value = selectedId;
        }
        
        function openWorldBookBindingModal() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;

    const container = document.getElementById('worldBookBindingList');
    container.innerHTML = '';
    const boundBookIds = new Set(friend.worldBookIds ||[]);
    const boundFolderIds = new Set(friend.boundFolderIds ||[]);

    // 1. 遍历并渲染所有的文件夹
    worldBookFolders.forEach(folder => {
        const isFolderChecked = boundFolderIds.has(folder.id);
        
        // 渲染文件夹本身
        const folderItem = document.createElement('div');
        folderItem.className = 'multi-select-item';
        folderItem.innerHTML = `
            <input type="checkbox" data-type="folder" id="wbf-${folder.id}" value="${folder.id}" ${isFolderChecked ? 'checked' : ''} onchange="toggleFolderBooks('${folder.id}', this.checked)">
            <label for="wbf-${folder.id}" style="font-weight: bold; color: #333;">📁 ${folder.name}</label>
        `;
        container.appendChild(folderItem);

        // 2. 查找并渲染属于该文件夹的子文件（世界书）
        const booksInFolder = worldBooks.filter(wb => wb.folderId === folder.id);
        booksInFolder.forEach(book => {
            // 如果文件夹被选中，或者该书本身被单独选中，则勾选
            const isChecked = isFolderChecked || boundBookIds.has(book.id);
            const item = document.createElement('div');
            item.className = 'multi-select-item';
            item.style.paddingLeft = '25px'; // 缩进，体现层级关系
            item.innerHTML = `
                <input type="checkbox" data-type="book" class="wbb-child-of-${folder.id}" id="wb-${book.id}" value="${book.id}" ${isChecked ? 'checked' : ''} onchange="checkFolderStatus('${folder.id}')">
                <label for="wb-${book.id}" style="color: #666;">📄 ${book.name}</label>
            `;
            container.appendChild(item);
        });
    });
    
    // 3. 渲染没有被放进任何文件夹的“未分类世界书”
    const uncategorizedBooks = worldBooks.filter(wb => !wb.folderId || !worldBookFolders.some(f => f.id === wb.folderId));
    if (uncategorizedBooks.length > 0) {
        // 添加一个分割标题
        const uncatHeader = document.createElement('div');
        uncatHeader.style.cssText = 'padding: 10px 0 5px 0; color: #999; font-size: 12px; font-weight: bold;';
        uncatHeader.innerHTML = '未分类世界书';
        container.appendChild(uncatHeader);

        uncategorizedBooks.forEach(book => {
            const isChecked = boundBookIds.has(book.id);
            const item = document.createElement('div');
            item.className = 'multi-select-item';
            item.innerHTML = `
                <input type="checkbox" data-type="book" id="wb-${book.id}" value="${book.id}" ${isChecked ? 'checked' : ''}>
                <label for="wb-${book.id}">📄 ${book.name}</label>
            `;
            container.appendChild(item);
        });
    }

    if (container.innerHTML === '') {
         container.innerHTML = '<div style="color: #999; text-align: center; padding: 20px;">暂无世界书或文件夹可绑定</div>';
    }
    document.getElementById('worldBookBindingModal').classList.add('show');
}
        
        function closeWorldBookBindingModal() {
            document.getElementById('worldBookBindingModal').classList.remove('show');
        }
        
        async function confirmWorldBookBinding() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;
    
    // 收集独立选中的世界书
    const selectedBooks =[];
    document.querySelectorAll('#worldBookBindingList input[data-type="book"]:checked').forEach(checkbox => selectedBooks.push(checkbox.value));
    friend.worldBookIds = selectedBooks;
    
    // 收集选中的文件夹
    const selectedFolders = [];
    document.querySelectorAll('#worldBookBindingList input[data-type="folder"]:checked').forEach(checkbox => selectedFolders.push(checkbox.value));
    friend.boundFolderIds = selectedFolders;
    
    // 【关键修复】确保写入数据库，永久生效
    await saveData(); 
    
    showAlert('绑定成功！');
    closeWorldBookBindingModal();
}

        function openDiary() { 
    setActivePage('diaryScreen');
    
    // 强制重置为“TA的日记”状态
    const friendsTab = document.querySelector('#diaryBottomNav .diary-tab'); // 获取第一个tab
    switchDiaryTab('friends', friendsTab); 
}
                function renderDiaryFriendList() {
    const navBar = document.querySelector('#diaryScreen .nav-bar');
    // 返回按钮逻辑：在一级界面点击返回，退出 App 回到发现页
    navBar.querySelector('.nav-btn').setAttribute('onclick', 'backToActivity()');

    // 确保显示底部导航栏
    document.getElementById('diaryBottomNav').style.display = 'flex';
    
    // 显示好友列表，隐藏其他
    document.getElementById('diaryFriendList').style.display = 'block';
    document.getElementById('diaryContentArea').innerHTML = ''; 

    // 右上角显示设置按钮
    document.getElementById('diaryNavFriendName').innerHTML = `
        <button class="nav-btn" onclick="openDiarySettingsModal()" style="font-size: 20px; color: #000; padding:0;">
            <i class="ri-settings-3-line"></i>
        </button>
    `;
    
    // 关闭管理模式
    document.getElementById('diaryBatchBar').classList.remove('show');
    isDiaryManaging = false;

    // --- 生成网格列表 ---
    const friendList = document.getElementById('diaryFriendList');
    friendList.innerHTML = ''; 
    const availableFriends = friends.filter(f => !f.isGroup);

    if(availableFriends.length === 0) {
         friendList.innerHTML = '<div style="text-align: center; padding: 50px; color: #999;">暂无好友</div>';
         return;
    }
    
    const gridContainer = document.createElement('div');
    gridContainer.className = 'diary-friend-grid';

    availableFriends.forEach(friend => {
        const item = document.createElement('div');
        item.className = 'diary-book-item';
        item.onclick = () => showFriendDiary(friend.id); // 点击进入二级界面

        const avatarHtml = friend.avatarImage 
            ? `<div class="diary-book-avatar" style="background-image: url(${friend.avatarImage})"></div>`
            : `<div class="diary-book-avatar">${friend.avatar}</div>`;

        item.innerHTML = `${avatarHtml}<div class="diary-book-name">${friend.remark || friend.name}</div>`;
        gridContainer.appendChild(item);
    });
    friendList.appendChild(gridContainer);
}
        
                        function showFriendDiary(friendId) {
    const friend = friends.find(f => f.id === friendId);
    if (!friend) return;
    
    currentDiaryFriendId = friendId;
    isDiaryManaging = false; 
    selectedDiaryIds.clear();
    document.getElementById('diaryBatchBar').classList.remove('show');

    // 【核心修改】：隐藏底部导航栏
    document.getElementById('diaryBottomNav').style.display = 'none';
    
    // 隐藏一级列表
    document.getElementById('diaryFriendList').style.display = 'none';

    // 返回按钮逻辑：点击返回，回到一级界面（renderDiaryFriendList）
    const navBar = document.querySelector('#diaryScreen .nav-bar');
    navBar.querySelector('.nav-btn').setAttribute('onclick', 'renderDiaryFriendList()');

    // 右上角功能：生成 + 管理
    const navRightSide = document.getElementById('diaryNavFriendName');
    navRightSide.innerHTML = `
        <div style="display: flex; gap: 15px; align-items: center;">
            <button class="generate-diary-btn nav-right-action-btn" id="manualGenerateBtn" onclick="forceGenerateDiary('${friend.id}')" title="生成日记">
                <svg viewBox="0 0 24 24"><path d="M14.06,9L15,9.94L5.92,19H5V18.08L14.06,9M17.66,3C17.41,3 17.15,3.1 16.96,3.29L15.13,5.12L18.88,8.87L20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18.17,3.09 17.92,3 17.66,3M14.06,6.19L3,17.25V21H6.75L17.81,9.94L14.06,6.19Z" /></svg>
            </button>
            <button class="nav-btn" id="diaryManageBtn" onclick="toggleDiaryManageMode()" style="font-size: 20px; color: #000; padding:0;">
                <i class="ri-list-check-2"></i>
            </button>
        </div>
    `;

    renderCurrentDiaryList(); // 渲染日记卡片
}
        
        /**
 * 【【【这是一个全新的函数，负责处理按钮点击事件】】】
 * @param {string} friendId - 好友的ID
 */
async function forceGenerateDiary(friendId) {
    const btn = document.getElementById('manualGenerateBtn');
    if (!btn || btn.classList.contains('loading')) return; // 防止重复点击

    // 1. 让按钮进入加载状态
    btn.classList.add('loading');
    btn.disabled = true;

    // 2. 调用我们新的核心函数来生成日记
    const success = await generateDiaryForFriend(friendId, true); // true表示是手动触发

    // 3. 如果成功了，就刷新当前界面
    if (success) {
        showFriendDiary(friendId); // 重新渲染列表，显示新日记
        showAlert('新日记已生成！');
    }
    
    // 4. 恢复按钮状态
    btn.classList.remove('loading');
    btn.disabled = false;
}
        
        function backToActivity() { 
            setActivePage('qqApp');
            switchQqTab('activity'); 
            if(document.getElementById('diaryFriendList').style.display === 'none') {
                document.getElementById('diaryFriendList').style.display = 'block';
                document.getElementById('diaryContentArea').innerHTML = '';
            }
        }
        
            /**
 * [修改版] 显示单篇日记的全文 (含权限控制)
 */
function showFullDiary(diaryId) {
    const diary = diaries.find(d => d.id === diaryId);
    if (!diary) return;
    
    currentViewingDiaryData = diary; // 暂存

    // 默认视角重置为自己
    currentDiaryViewerId = userProfile.id;
    
    const backBtn = document.getElementById('backToDiaryListBtn');
    // 让返回按钮知道应该返回到哪个好友的日记列表
    backBtn.setAttribute('onclick', `backToDiaryList('${diary.authorId}')`);

    // --- 【核心修改：控制右上角按钮显示】 ---
    const viewerBtn = document.getElementById('diaryViewerAvatarBtn');
    
    // 只有当这篇日记的作者是“我”时，才允许让别人看（显示按钮）
    if (diary.authorId === userProfile.id) {
        viewerBtn.style.display = 'block'; // 或者 'flex'，取决于你的CSS，通常 block/flex 即可
        // 初始化右上角头像 (显示我自己)
        updateDiaryViewerAvatar();
    } else {
        // 如果是好友的日记，隐藏该按钮
        viewerBtn.style.display = 'none';
    }
    // ------------------------------------

    // 切换页面
    setActivePage('diaryViewScreen');

    // 初始渲染：只显示纯文本，没有任何批注
    renderDiaryContentWithAnnotations(diary.content, null);
}

    function backToDiaryList(friendId) {
    setActivePage('diaryScreen');
    
    // 如果 ID 是用户本人，切换到“我的日记”Tab
    if (friendId === userProfile.id) {
        const myTab = document.querySelectorAll('#diaryBottomNav .diary-tab')[1];
        switchDiaryTab('mine', myTab);
    } else {
        // 否则切换到“TA的日记”并进入详情
        // 注意：这里需要先恢复底栏状态
        document.getElementById('diaryBottomNav').style.display = 'flex';
        // 重新调用进入详情页的逻辑
        showFriendDiary(friendId);
    }
}
        
        function backToTheme() { setActivePage('themeApp'); }

        function openFontSettings() {
    setActivePage('fontSettingsScreen');
    // 【修复】这里改成了 .font-option-card
    document.querySelectorAll('.font-option-card').forEach(opt => opt.classList.remove('selected'));
    // 【修复】这里也改成了 .font-option-card
    const targetOption = document.querySelector(`.font-option-card.${selectedFont}`);
    if (targetOption) targetOption.classList.add('selected');
    
    document.getElementById('fontSizeSlider').value = selectedFontSize;
    document.getElementById('fontSizeValue').textContent = selectedFontSize + 'px';
    document.getElementById('fontColorPicker').value = selectedFontColor;
    document.getElementById('fontColorInput').value = selectedFontColor;
    document.getElementById('fontUrlInput').value = customFontUrl;
    document.getElementById('appLabelColorPicker').value = selectedAppLabelColor;
    document.getElementById('appLabelColorInput').value = selectedAppLabelColor;
}

function selectFont(fontType) {
    selectedFont = fontType;
    // 【修复】这里改成了 .font-option-card
    document.querySelectorAll('.font-option-card').forEach(opt => opt.classList.remove('selected'));
    // 【修复】这里也改成了 .font-option-card
    const targetOption = document.querySelector(`.font-option-card.${fontType}`);
    if (targetOption) targetOption.classList.add('selected');
    
    applyCustomFont(customFontUrl);
}

       

        function adjustFontSize(size) { selectedFontSize = parseInt(size); document.getElementById('fontSizeValue').textContent = size + 'px'; applyFont(); }
        async function saveFont() { applyFont(); applyAppLabelColor(); await saveData(); showAlert('字体设置已保存'); backToTheme(); }
        
        function openIconSettings() { setActivePage('iconSettingsScreen'); renderIconSettingsList(); }

        function renderIconSettingsList() {
    const container = document.getElementById('iconSettingsList');
    container.innerHTML = '';
    
    const apps = [
        {id: 'qq', name: 'QQ'}, 
        {id: 'settings', name: '设置'}, 
        {id: 'worldbook', name: '世界书'}, 
        {id: 'theme', name: '主题'}, 
        {id: 'phone', name: '手机'}, 
        {id: 'xhs', name: '小红书'}, 
        {id: 'shopping', name: '占位'}, 
        {id: 'fanqie', name: '番茄小说'}, 
        {id: 'games', name: '游戏'}, 
        {id: 'store', name: '商店'}, 
{id: 'lovers', name: '情侣空间'},
        {id: 'live', name: '直播'},

    ];

    apps.forEach(app => {
        const item = document.createElement('div');
        item.className = 'bw-icon-item';
        
        // 如果有自定义图标，显示图片；否则显示默认的 Font Icon 或 问号
        // 注意：这里我们复用界面上已有的 app-icon-container 样式逻辑来预览
        let bgStyle = '';
        let iconHtml = '';

        if (customIcons[app.id]) {
            bgStyle = `background-image: url('${customIcons[app.id]}'); background-size: cover; background-position: center;`;
        } else {
            // 如果没有自定义图片，尝试获取默认图标 HTML (需要配合你代码里已有的 getDefaultIconHtml 函数)
            if (typeof getDefaultIconHtml === 'function') {
                iconHtml = getDefaultIconHtml(app.id);
            } else {
                iconHtml = '<i class="ri-question-mark"></i>'; // 兜底
            }
        }

        item.innerHTML = `
            <label class="icon-upload-wrapper">
                <div class="bw-icon-preview" id="preview-${app.id}" style="${bgStyle}">
                    ${iconHtml}
                    <div class="edit-overlay"><i class="ri-pencil-fill"></i></div>
                </div>
                <input type="file" accept="image/*" onchange="handleIconUpload(event, '${app.id}')">
            </label>
            <span class="bw-icon-name">${app.name}</span>
        `;
        container.appendChild(item);
    });
}
        function restoreDefaultIcons() {
            showConfirm("确定要恢复所有默认图标吗？", async (confirmed) => {
                if (!confirmed) return;
                customIcons = {};
                await saveData();
                applyCustomIcons();
                renderIconSettingsList();
                showAlert("图标已恢复默认。");
            });
        }
        
        // --- 【这是修改后的正确版本，请用它完整替换旧函数】 ---
function getDefaultIconHtml(appId) {
    // 我们将原来的 SVG 代码换成了 <i> 标签
    const icons = {
        qq: '<i class="ri-qq-fill"></i>',
        settings: '<i class="ri-settings-3-fill"></i>',
        worldbook: '<i class="ri-book-3-fill"></i>',
        theme: '<i class="ri-palette-fill"></i>',
        phone: '<i class="ri-phone-fill"></i>',
        xhs: '<i class="ri-discuss-fill"></i>',
        shopping: '<i class="ri-shopping-bag-3-fill"></i>',
        // 同时，我们把第二页的图标也加进来，以备后用
        fanqie: '<i class="ri-quill-pen-line"></i>',
        games: '<i class="ri-gamepad-line"></i>',
        store: '<i class="ri-shopping-bag-line"></i>',
        lovers: '<i class="ri-hearts-line"></i>',
        live: '<i class="ri-live-fill"></i>',
    };
    // 如果找不到对应的图标，就返回一个问号图标
    return icons[appId] || '<i class="ri-question-mark"></i>';
}

        async function handleIconUpload(event, appId) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    
    reader.onload = async (e) => {
        const dataUrl = e.target.result;
        
        // 1. 更新内存中的数据
        customIcons[appId] = dataUrl;
        
        // 2. 更新主屏幕上的图标 (这是为了当你返回主页时，图标已经变了)
        applyCustomIcon(appId, dataUrl);
        
        // 3. 【核心修复】立即更新当前设置页面上的预览框！
        const previewEl = document.getElementById(`preview-${appId}`);
        if (previewEl) {
            // 设置背景图片
            previewEl.style.backgroundImage = `url(${dataUrl})`;
            previewEl.style.backgroundSize = 'cover';
            previewEl.style.backgroundPosition = 'center';
            
            // 关键：找到里面的默认图标（i标签），把它隐藏掉
            // 这样图片就不会被文字图标挡住了
            const defaultIcon = previewEl.querySelector('i'); 
            // 注意：我们要避开 .edit-overlay 里面的那支小铅笔图标
            if (defaultIcon && !defaultIcon.parentElement.classList.contains('edit-overlay')) {
                defaultIcon.style.display = 'none';
            }
        }
        
        // 4. 保存到数据库
        await saveData();
    };
    
    reader.readAsDataURL(file);
    
    // 5. 清空 input，允许重复上传同一张图片
    event.target.value = '';
}

                function applyCustomIcon(appId, dataUrl) { 
            const el = document.getElementById(`icon-${appId}`); 
            if (el) { 
                el.innerHTML = ''; // 移除 SVG 内容
                el.style.backgroundImage = `url(${dataUrl})`; 
                el.style.backgroundSize = 'cover'; // 明确设置 background-size
                el.style.backgroundPosition = 'center'; // 明确设置 background-position
            } 
        }

                // --- 【这是修改后的正确版本，请用它完整替换旧函数】 ---
function applyCustomIcons() { 
    // 应用所有已保存的自定义图片图标 (这部分逻辑不变)
    for (const appId in customIcons) {
        applyCustomIcon(appId, customIcons[appId]);
    }

    // 包含主屏幕第一页和第二页的所有图标ID
    const allIconIds = ['qq', 'settings', 'worldbook', 'theme', 'phone', 'xhs', 'shopping', 'fanqie', 'games', 'store', 'live'];

    // 检查并恢复那些没有自定义图标的默认样式
    allIconIds.forEach(id => {
        if (!customIcons[id]) {
            const el = document.getElementById(`icon-${id}`);
            if (el) { 
                el.style.backgroundImage = '';
                el.style.backgroundSize = '';

                // 【核心修改】调用我们新的函数来获取字体图标的 HTML
                el.innerHTML = getDefaultIconHtml(id);
            }
        }
    });
}
        
        // NEW: Component Settings Functions
        function openComponentSettings() {
            setActivePage('componentSettingsScreen');
            applyComponentTransparency(); // Ensure toggles are in correct state
        }
        
        async function toggleProfileWidgetBg() {
            profileWidgetTransparent = document.getElementById('profileWidgetBgToggle').checked;
            applyComponentTransparency();
            await saveData();
        }

        async function toggleSmallWidgetBg() {
            smallWidgetTransparent = document.getElementById('smallWidgetBgToggle').checked;
            applyComponentTransparency();
            await saveData();
        }


        function openGlobalChatBg() {
            setActivePage('globalChatBgScreen');
            document.querySelectorAll('#globalBgGrid .background-option').forEach(opt => opt.classList.remove('selected'));
            const selector = selectedGlobalChatBg === 'custom' ? '.custom' : `.${selectedGlobalChatBg}`;
            document.querySelector(`#globalBgGrid .background-option${selector}`)?.classList.add('selected');
            let customOption = document.querySelector('#globalBgGrid .background-option.custom');
            if (selectedGlobalChatBg === 'custom' && customGlobalChatBgImage) {
                if (!customOption) {
                    const grid = document.getElementById('globalBgGrid'), uploadOption = grid.children[1];
                    customOption = document.createElement('div');
                    customOption.className = 'background-option custom selected';
                    customOption.onclick = () => selectGlobalChatBg('custom');
                    grid.insertBefore(customOption, uploadOption.nextSibling);
                }
                customOption.style.backgroundImage = `url(${customGlobalChatBgImage})`;
            }
        }

        function selectGlobalChatBg(bgType) {
            selectedGlobalChatBg = bgType;
            if(bgType !== 'custom') customGlobalChatBgImage = '';
            document.querySelectorAll('#globalBgGrid .background-option').forEach(opt => opt.classList.remove('selected'));
            const selector = bgType === 'custom' ? '.custom' : `.${bgType}`;
            document.querySelector(`#globalBgGrid .background-option${selector}`)?.classList.add('selected');
        }

        async function saveGlobalChatBg() { applyGlobalChatBackground(); await saveData(); showAlert('全局背景已保存'); backToMySettings(); }
        
        function changeAvatar() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
        const file = e.target.files[0];
        if(file) {
            const reader = new FileReader();
            reader.onload = async (event) => { 
                userProfile.avatarImage = event.target.result; 
                userProfile.avatar = ''; 
                updateProfileDisplay(); 
                await saveProfileData();
            };
            reader.readAsDataURL(file);
        }
    };
    input.click();
}
        
        function openMoments() { setActivePage('momentsScreen'); updateMomentsList(); }
        function openAddMoment() {
    // 1. 初始化分组下拉框
    const select = document.getElementById('momentPostGroupSelect');
    select.innerHTML = '<option value="public">所有人</option>';
    
    momentGroups.forEach(group => {
        const option = document.createElement('option');
        option.value = group.id;
        option.textContent = group.name;
        select.appendChild(option);
    });
    
    // 重置显示
    select.value = 'public';
    updateGroupSelectLabel(select);

    // 2. 显示弹窗
    document.getElementById('addMomentModal').classList.add('show');
}

       async function handleMomentImageUpload(event) {
    // 互斥检查：如果已经有描述了，不允许上传
    if (momentImageDescription) {
        event.target.value = ''; // 清空选择
        return showAlert("已添加描述，请先删除描述再上传图片。");
    }

    const file = event.target.files[0];
    if (file) {
        try {
            const compressedDataUrl = await compressImage(file, { quality: 0.8, maxWidth: 1080 });
            
            momentImage = compressedDataUrl;
            momentImageDescription = ''; // 确保描述为空
            
            updateMomentPreviewUI();
        } catch (error) {
            console.error("压缩失败", error);
            showAlert("图片处理失败");
        }
    }
    event.target.value = ''; // 重置 input，允许重复选择同一张
}

        function closeAddMomentModal() {
    // 1. 移除 CSS 类以隐藏弹窗
    document.getElementById('addMomentModal').classList.remove('show');
    
    // 2. 清空文本输入框
    document.getElementById('momentContentInput').value = '';
    
    // 3. 【关键】调用清理函数
    // 这个函数会负责：
    // - 清空 momentImage 和 momentImageDescription 全局变量
    // - 隐藏预览框
    // - 移除按钮的 disabled 禁用状态
    removeMomentMedia(); 
}
        
        async function postNewMoment() {
    // 1. 获取输入的文本内容
    const content = document.getElementById('momentContentInput').value.trim();
    
    // 2. 校验：文本和图片不能同时为空
    // 注意：这里的 momentImage 全局变量，现在可能存放的是“真实图片URL”，也可能存放的是“描述生成的SVG代码”
    if (!content && !momentImage) {
        return showAlert('请填写内容，或上传图片/描述图片');
    }
    const selectedGroupId = document.getElementById('momentPostGroupSelect').value;
    // 3. 构建新动态对象
    const newMoment = { 
        id: generateUniqueId(), 
        authorId: userProfile.id, 
        content: content, 
        
        // 直接使用全局变量，因为我们在上传或确认描述时已经设置好它了
        imageUrl: momentImage, 
        
        // 这个变量也在 confirmMomentDescription 中设置好了
        imageDescription: momentImageDescription, 
        
        timestamp: new Date().toISOString(), 
        likes: [], 
        comments: [] ,
        visibleToGroupId: selectedGroupId 
    };
    
    // 4. 保存到数据库
    const newId = await dbManager.set('moments', newMoment);
    newMoment.id = newId;
    
    broadcastUserActivity('moment', {
        content: content,
        hasImage: !!momentImage,
        groupId: selectedGroupId 
    }); 
    // 5. 更新内存数组和UI列表
    moments.unshift(newMoment);
    updateMomentsList();
    
    if (momentsSettings.autoCommentUser) {
    triggerAiMomentReactions(newMoment);
}
    
    // 7. 关闭弹窗
    closeAddMomentModal(); 
}

    // 新增：删除动态的函数
    async function deleteMoment(momentId) {
        showConfirm('确定要删除这条动态吗？删除后将无法恢复，并且AI好友也无法看到。', async (confirmed) => {
            if (!confirmed) {
                return; // 如果用户取消，则不做任何操作
            }

            // 从 moments 数组中移除这条动态
            moments = moments.filter(m => m.id !== momentId);
            await dbManager.delete('moments', momentId);

            // 刷新动态列表，以便在界面上移除被删除的动态
            updateMomentsList();

            showAlert('动态已成功删除。');
        });
    }

        function timeSince(date) {
            const seconds = Math.floor((new Date() - new Date(date)) / 1000);
            let interval = seconds / 31536000;
            if (interval > 1) return Math.floor(interval) + " 年前";
            interval = seconds / 2592000;
            if (interval > 1) return Math.floor(interval) + " 月前";
            interval = seconds / 86400;
            if (interval > 1) return Math.floor(interval) + " 天前";
            interval = seconds / 3600;
            if (interval > 1) return Math.floor(interval) + " 小时前";
            interval = seconds / 60;
            if (interval > 1) return Math.floor(interval) + " 分钟前";
            return "刚刚";
        }
        
                       

        function viewMomentImage(momentId) {
    const moment = moments.find(m => m.id === momentId);
    if (!moment) return;

    // 1. 优先检查是否有图片描述（说明这是由“描述”生成的占位图）
    if (moment.imageDescription) {
        // 调用通用的描述查看弹窗 (和拍摄功能共用)
        showImageDescription(moment.imageDescription);
    } 
    // 2. 如果没有描述，说明是真实上传的图片
    else if (moment.imageUrl) {
         const img = new Image();
         img.src = moment.imageUrl;
         const newWindow = window.open("");
         if (newWindow) {
            newWindow.document.write(img.outerHTML);
         } else {
            // 如果浏览器拦截了弹窗，给个提示
            showAlert("浏览器阻止了弹出窗口，无法查看大图。");
         }
    }
}

        function updateMomentsList() {
    const container = document.getElementById('momentsList');
    container.innerHTML = ''; 

    // --- 动态封面和用户信息显示代码 ---
    const coverDiv = document.createElement('div');
    coverDiv.className = 'moments-cover';
    coverDiv.style.backgroundImage = `url(${userProfile.momentsCover || 'https://via.placeholder.com/400x250/cccccc/ffffff?text=Click+to+change'})`;
    coverDiv.onclick = () => {
         const input = document.createElement('input');
         input.type = 'file'; input.accept = 'image/*';
         input.onchange = e => {
            const file = e.target.files[0];
            if(file) {
                const reader = new FileReader();
                reader.onload = async event => { userProfile.momentsCover = event.target.result; await saveData(); updateMomentsList(); };
                reader.readAsDataURL(file);
            }
         };
         input.click();
    };
    const userDiv = document.createElement('div');
    userDiv.className = 'moments-cover-user';
    userDiv.innerHTML = `<span class="moments-cover-name">${userProfile.name}</span><div class="moments-cover-avatar" style="background-image: url(${userProfile.avatarImage || ''})"></div>`; // 确保头像显示
    coverDiv.appendChild(userDiv);
    container.appendChild(coverDiv);
   
    moments.forEach(moment => {
  
        const author = getAuthorById(moment.authorId); // 动态作者
        if (!author) return;
        const item = document.createElement('div');
        item.className = 'moments-item'; item.dataset.momentId = moment.id;
                item.className = 'moments-item'; 
        item.dataset.momentId = moment.id;
       

        // --- 动态作者头像和信息 ---
        const avatar = author.avatarImage ? `<div class="moments-avatar" style="background-image: url('${author.avatarImage}')"></div>` : `<div class="moments-avatar">${author.name.substring(0,1)}</div>`;
        const isLiked = moment.likes.includes(userProfile.id);
        let likesHtml = '', commentsHtml = '';
        const likeIconSvg = `<svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>`;
        const commentIconSvg = `<svg viewBox="0 0 24 24" fill="white"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>`;
        // --- 动态作者头像和信息结束 ---

        // --- 点赞显示逻辑 (最终修正版) ---
if (moment.likes.length > 0) {
    const likerNames = moment.likes.map(id => {
        const author = getAuthorById(id);
        return author ? author.name : null;
    }).filter(Boolean);

    const namesHtml = likerNames.map(name => `<strong>${name}</strong>`).join(', ');
    
    // 【核心修改】在这里给名字列表套上了一个 span 标签
    likesHtml = `<div class="moments-likes">${likeIconSvg}<span class="liker-names">${namesHtml}</span></div>`;
}
// --- 点赞显示逻辑结束 ---
        
        // --- 评论和回复显示逻辑 ---
        if (moment.comments.length > 0) {
            commentsHtml = `<div class="moments-comments-list">`;
            // 对评论按时间排序，确保楼层顺序
            const sortedComments = [...moment.comments].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

            sortedComments.forEach(comment => {
    // 【【【核心修正】】】
    // 这里的 getAuthorById 已经是我们重写过的版本，可以正确处理用户、AI好友和NPC
    const commentAuthor = getAuthorById(comment.authorId); 
    
    // 如果作者信息里没有名字（比如老数据），但评论对象里有，就用评论里的
    if (!commentAuthor.name && comment.name) {
        commentAuthor.name = comment.name;
    }

    if (!commentAuthor || !commentAuthor.name) return; // 确保作者信息有效
                
                let commentPrefix = '';
                // 根据 replyToCommentId 和 replyToAuthorId 决定评论显示格式
                if (comment.replyToCommentId && comment.replyToAuthorId) {
                    // 如果存在回复的评论ID和回复的作者ID，说明这是对某个具体评论的回复
                    const repliedToAuthor = getAuthorById(comment.replyToAuthorId); // 被回复的作者
                    // 精确调整“回复了”的间距

// *** 这是新的代码，请替换掉原来的那一行 ***
// 注意：您可以修改 spacing_before_huifule 和 spacing_after_huifule 的像素值来调整间距
const spacing_before_huifule = 8; // 这里调整“名字1”和“回复了”之间的间距 (推荐小一点，如 2px)
const spacing_after_huifule = 0;  // 这里调整“回复了”和“名字2”之间的间距 (推荐小一点，如 2px)

commentPrefix = `<span class="moments-comment-author">${commentAuthor.name}</span><span style="color: var(--text-color, #333); margin-left: ${spacing_before_huifule}px; margin-right: ${spacing_after_huifule}px;">回复</span><span class="moments-comment-author">${repliedToAuthor ? repliedToAuthor.name : '未知'}：</span>`;

                } else {
                    // 如果没有回复信息，说明这是对动态的直接评论
                    commentPrefix = `<span class="moments-comment-author">${commentAuthor.name}：</span>`;
                }

                // 给每个评论项添加 onclick 事件，以便点击它来回复这条评论
                                // 给每个评论项添加 onclick 事件，以便点击它来回复这条评论
                // ...

commentsHtml += `
    <div class="moments-comment-item" 
         data-moment-id="${moment.id}"  
         data-comment-id="${comment.id}" 
         data-comment-author-id="${comment.authorId}"
         onclick="showCommentInput('${moment.id}', '${comment.id}', '${comment.authorId}')">
         ${commentPrefix}
         ${comment.content}
    </div>`;

            });
            commentsHtml += `</div>`;
        }
        // --- 评论和回复显示逻辑结束 ---

      // --- 图片显示逻辑 (修改版：只允许描述占位图点击) ---
        const blobUrl = dataUrlToBlobUrl(moment.imageUrl);

        let imageHtml = '';
        
        if (moment.imageUrl) {
            if (moment.imageDescription) {
                // 情况 1：有描述文字（说明是生成的SVG占位图） -> 允许点击查看文字
                imageHtml = `<img 
                    src="${blobUrl}" 
                    class="moments-image" 
                    onclick="viewMomentImage('${moment.id}')"
                    style="cursor: pointer;"
                >`;
            } else {
                // 情况 2：真实上传的图片 -> 移除点击事件，移除手型光标
                imageHtml = `<img 
                    src="${blobUrl}" 
                    class="moments-image"
                >`;
            }
        }
        // --- 图片显示逻辑结束 ---

        // --- 动态底部操作区（时间、操作按钮） ---
        item.innerHTML = `
            <div class="moments-header">
                ${avatar}
                <div class="moments-info">
                    <div class="moments-name">${author.name}</div>
                    <div class="moments-content">${moment.content}</div>
                    ${imageHtml}
                    <div class="moments-footer">
    <div class="moments-time-group"> 
        <div class="moments-time">${timeSince(moment.timestamp)}</div>
        ${moment.authorId === userProfile.id ? `<svg class="moments-delete-icon" viewBox="0 0 24 24" onclick="deleteMoment('${moment.id}')"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>` : ''}
    </div> 
    <div class="moments-actions">
        <button class="moments-actions-btn" onclick="toggleActionsMenu(event, '${moment.id}')">..</button>
                            <div class="moments-actions-menu" id="actions-menu-${moment.id}">
    <div class="moments-action" onclick="likeMoment('${moment.id}')">
        ${likeIconSvg}
        <span>${isLiked ? '取消' : '赞'}</span>
    </div>
    <div class="moments-action" onclick="showCommentInput('${moment.id}')">
        ${commentIconSvg}
        <span>评论</span>
    </div>
    ${/* ▼▼▼ 从这里开始是新增的代码 ▼▼▼ */''}
    ${moment.authorId !== userProfile.id ? `
    <div class="moments-action danger" onclick="event.stopPropagation(); deleteMoment('${moment.id}')">
        <svg fill="white" viewBox="0 0 24 24" width="16" height="16">
            <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"></path>
        </svg>
        <span>删除</span>
    </div>
      ` : ''}
   
  <div class="moments-action" onclick="manualTriggerComments(event, '${moment.id}')">
        <!-- 修改：使用 Remix Icon 的魔术棒图标，并调整大小 -->
        <i class="ri-magic-line" style="font-size: 18px;"></i>
        <span>生成</span>
    </div>
 
</div>
                        </div>
                    </div>
                </div>
            </div>
            ${(likesHtml || commentsHtml) ? `<div class="moments-likes-comments" style="margin-left: 52px;">${likesHtml}${commentsHtml}</div>` : ''}
        `;
        // --- 动态底部操作区结束 ---
        
        container.appendChild(item);
    });
}
        
        function toggleActionsMenu(event, momentId) {
            event.stopPropagation();
            document.querySelectorAll('.moments-actions-menu').forEach(m => m.id !== `actions-menu-${momentId}` && m.classList.remove('show'));
            document.getElementById(`actions-menu-${momentId}`).classList.toggle('show');
        }
        
        document.addEventListener('click', () => document.querySelectorAll('.moments-actions-menu.show').forEach(m => m.classList.remove('show')));

        async function likeMoment(momentId) {
            const moment = moments.find(m => m.id === momentId);
            if (!moment) return;
            const likeIndex = moment.likes.indexOf(userProfile.id);
            if (likeIndex > -1) moment.likes.splice(likeIndex, 1);
            else moment.likes.push(userProfile.id);
            await saveData();
            updateMomentsList();
        }
        
                        // 全局变量来保存点击监听器函数，以便可以移除它
let clickOutsideCommentInputHandler = null;

function hideCommentInput() { 
    console.log("[hideCommentInput] 函数被调用，重置评论状态。"); // 增加调试日志

    currentCommentingMomentId = null; 
    currentReplyToCommentId = null; 
    currentReplyToAuthorId = null;  
    document.getElementById('momentCommentInputArea').classList.remove('show'); 
    document.getElementById('momentCommentInput').value = ''; 
    document.getElementById('momentCommentInput').placeholder = '评论...'; 
    
    // --- 新增代码：移除全局点击监听器 ---
    if (clickOutsideCommentInputHandler) {
        document.removeEventListener('click', clickOutsideCommentInputHandler);
        clickOutsideCommentInputHandler = null;
    }
    // ------------------------------------
}
        
        function showCommentInput(momentId, targetCommentId = null, targetCommentAuthorId = null) {
    // 隐藏所有其他动态操作菜单，避免干扰
    document.querySelectorAll('.moments-actions-menu').forEach(m => m.classList.remove('show'));

    currentCommentingMomentId = momentId;
    currentReplyToCommentId = targetCommentId; // 存储用户点击要回复的评论的ID

    const input = document.getElementById('momentCommentInput');
    const sendBtn = document.getElementById('momentCommentSendBtn');

    let placeholderText = "评论..."; // 默认占位符
    let actualTargetAuthorName = '未知'; // 用于调试弹窗中显示的名字

    // !!! 关键修改：移除这里的 showAlert，因为它可能导致意外行为 !!!
    // console.log(`[showCommentInput] momentId: ${momentId}, targetCommentId: ${targetCommentId}, targetCommentAuthorId: ${targetCommentAuthorId}, typeof targetCommentAuthorId: ${typeof targetCommentAuthorId}`); // 控制台日志保留

    if (targetCommentId && targetCommentAuthorId) { // 如果用户点击了某个具体评论的文字来回复
        currentReplyToAuthorId = targetCommentAuthorId; // 存储被回复评论的作者ID
        const targetAuthor = getAuthorById(targetCommentAuthorId); // 获取被回复评论的作者信息
        actualTargetAuthorName = targetAuthor ? targetAuthor.name : '未知';
        placeholderText = `回复${actualTargetAuthorName}...`; // 设置为“回复XX...”
    } else { // 如果用户点击了动态卡片下方的“评论”按钮，即对动态本身进行评论
        const moment = moments.find(m => m.id === momentId);
        const momentAuthor = getAuthorById(moment.authorId); // 获取动态作者信息
        currentReplyToAuthorId = momentAuthor.id; // 存储动态作者ID，表示回复动态本身
        actualTargetAuthorName = momentAuthor ? momentAuthor.name : '未知';
        placeholderText = `回复${momentAuthor.name}的动态...`; // 设置为“回复XX的动态...”
    }
    
    input.placeholder = placeholderText; // 更新输入框占位符
    sendBtn.textContent = '发送'; // 确保按钮文本是“发送”
    sendBtn.disabled = false; // 确保按钮可用

    document.getElementById('momentCommentInputArea').classList.add('show'); // 显示评论输入区域
    input.focus(); // 自动聚焦到输入框
        input.focus(); // 自动聚焦到输入框

    // --- 新增代码：在显示输入框时添加全局点击监听器 ---
    // 先移除旧的监听器，防止重复添加
    if (clickOutsideCommentInputHandler) {
        document.removeEventListener('click', clickOutsideCommentInputHandler);
    }

    // 定义新的监听器函数
    clickOutsideCommentInputHandler = (event) => {
        const commentInputArea = document.getElementById('momentCommentInputArea');
        const momentActionsMenu = event.target.closest('.moments-actions-menu'); // 动态操作菜单

        // 如果点击不在评论输入区域内，也不在动态操作菜单内
        if (!commentInputArea.contains(event.target) && !momentActionsMenu) {
            // 确保点击的不是评论按钮本身（即触发 showCommentInput 的按钮）
            const isCommentButton = event.target.closest('.moments-action') && event.target.closest('.moments-action').textContent.includes('评论');
            if (!isCommentButton) {
                hideCommentInput();
            }
        }
    };
    // 添加监听器，延迟一小段时间，避免在显示输入框的同一点击事件中立即关闭
    setTimeout(() => {
        document.addEventListener('click', clickOutsideCommentInputHandler);
    }, 100); 
    // --------------------------------------------------

    // 增加调试日志，确认 showCommentInput 设置的全局变量
    console.log(`[showCommentInput] currentCommentingMomentId: ${currentCommentingMomentId}, currentReplyToCommentId: ${currentReplyToCommentId}, currentReplyToAuthorId: ${currentReplyToAuthorId}`);
}

        async function postComment() {
    console.log("postComment 函数开始执行...");

    if (!currentCommentingMomentId) {
        console.error("currentCommentingMomentId 未设置，无法发布评论。");
        showAlert("发布评论失败：未选择评论目标。");
        return;
    }
    const moment = moments.find(m => m.id === currentCommentingMomentId);
    if (!moment) {
        console.error("未找到对应动态，无法发布评论。");
        showAlert("发布评论失败：动态不存在。");
        return;
    }
    const input = document.getElementById('momentCommentInput');
    const content = input.value.trim();

    if (!content) {
        console.log("评论内容为空，不发布。");
        return;
    }

    try {
        console.log("正在构建新评论对象...");
        const newComment = {
            id: generateUniqueId(),
            authorId: userProfile.id,
            content,
            timestamp: new Date().toISOString(),
            replyToCommentId: currentReplyToCommentId, // 用户回复的评论ID
            replyToAuthorId: currentReplyToAuthorId    // 用户回复的评论作者ID
        };
        console.log("用户新评论对象:", newComment);

        moment.comments.push(newComment);
        console.log("评论已添加到数据，尝试保存数据...");
        await saveData();
        console.log("数据保存成功，尝试更新动态列表...");
        updateMomentsList();
        console.log("动态列表更新成功。");

        input.value = '';
        hideCommentInput(); // 清空输入框，隐藏评论区域，并重置回复状态变量
        console.log("输入框清空，评论输入区域隐藏，回复目标已重置。");

        // 从 newComment 中获取你回复的AI好友ID，因为 hideCommentInput 会重置全局变量
        const targetAiFriendId = newComment.replyToAuthorId; 
        
        // 确保AI是存在的AI好友且不是用户自己
        if (targetAiFriendId && targetAiFriendId !== userProfile.id) {
            const repliedToAiFriend = friends.find(f => f.id === targetAiFriendId);
            if (repliedToAiFriend) {
                console.log(`检测到用户回复了AI好友 ${repliedToAiFriend.name} 的评论，尝试触发AI回复...`);
                // !!! 关键：将 AI 好友的 ID 作为第四个参数传递给 triggerAiCommentReply !!!
                triggerAiCommentReply(moment.id, newComment.id, newComment.content, repliedToAiFriend.id);
                console.log("AI回复触发完成。");
            } else {
                console.log("用户回复的目标（ID存在但在friends数组中未找到）不是AI好友，不触发AI回复。");
            }
        } else {
            console.log("用户回复的是自己，或者没有明确的回复目标，不触发AI回复。");
        }

    } catch (error) {
        console.error("发布评论时捕获到错误:", error);
        showAlert(`发布评论失败：${error.message || '未知错误'}`);
    } finally {
        console.log("postComment 函数执行结束。");
    }
}
       

// --- ↓↓↓ 请从这里开始完整复制，替换掉整个旧函数 ↓↓↓ ---
async function triggerAiCommentReply(momentId, userCommentId, userCommentContent, aiToReplyId) {
    const moment = moments.find(m => m.id === momentId);
    const aiFriend = getAuthorById(aiToReplyId); 
    if (!moment || !aiFriend) {
        console.error("无法找到动态或AI好友信息，无法触发AI回复。");
        return;
    }

    const settings = await dbManager.get('apiSettings', 'settings') || {};
    if (!settings.apiUrl || !settings.apiKey || !settings.modelName) {
        console.error("API设置未完成，无法触发AI动态互动。");
        return;
    }

    // 为每个AI设置一个随机的延迟，模拟真实世界中不番茄小说看到动态的时间差
    setTimeout(async () => {
        let commentContent = '';
        try {
        
        const sanitizedUserComment = userCommentContent;
           
let sanitizedMomentContent = moment.content;
let isFakeImage = false; // 标记：是否是仅有描述的假图

if (moment.imageDescription) {
    // 如果有描述，把它拼接到文字里，并标记为假图
    sanitizedMomentContent += `\n【配图画面】：${moment.imageDescription}`;
    isFakeImage = true;
}

            const chatHistorySummary = (chatHistories[aiFriend.id] || []).slice(-20).map(m => {
                const senderName = m.type === 'sent' ? userProfile.name : aiFriend.name;
                return `${senderName}: ${m.content.substring(0, 50)}`;
            }).join('\n');
            
            // 收集评论区历史记录 (你指出的那段重要代码)
            let commentsHistoryForAI = [];
            const sortedComments = [...moment.comments].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
            sortedComments.forEach(c => {
                const cAuthor = getAuthorById(c.authorId);
                const cTargetAuthor = c.replyToAuthorId ? getAuthorById(c.replyToAuthorId) : null;
                let commentLine = (c.replyToCommentId && cTargetAuthor) ? `${cAuthor.name}回复了${cTargetAuthor.name}说：“${c.content}”` : `${cAuthor.name}说：“${c.content}”`;
                if (c.id !== userCommentId) { 
                    commentsHistoryForAI.push(commentLine);
                }
            });
            const commentsContext = commentsHistoryForAI.length > 0 ? `【参考信息3：当前评论区的对话历史】:\n${commentsHistoryForAI.join('\n')}\n` : '';

            // 动态判断动态的归属
            let scenarioDescription = '';
            let momentAuthor = getAuthorById(moment.authorId);

            if (moment.authorId === userProfile.id) {
                scenarioDescription = `【当前情景】: 你的好友 "${userProfile.name}" 发布了一条动态。现在，你正在这条动态的评论区，准备回复他/她刚刚发表的评论。`;
            } else {
                scenarioDescription = `【当前情景】: 这是你自己的动态。你的好友 "${userProfile.name}" 刚刚在下面发表了评论，你正在回复他/她。`;
            }

            // 构造最终的、完整的AI指令
            const prompt = `
            【你的身份】: 你是 "${aiFriend.name}"，你的性格是：“${aiFriend.role}”。
            
            ${scenarioDescription}

            【参考信息1：动态内容】:
            - 作者: "${momentAuthor.name}"
            - 内容: "${sanitizedMomentContent}"

            【参考信息2：你们最近的聊天记录】:
            ${chatHistorySummary || "你们最近没有聊天。"}
            
            ${commentsContext}
            
            【当前需要你回复的最新评论】:
            - "${userProfile.name}" 刚刚评论说: "${sanitizedUserComment}"

            【你的任务】:
            严格根据你的人设、聊天记录、评论历史以及动态内容，写一句简短、口语化、生活化的评论来回复 "${userProfile.name}"。
            
            【【【输出铁律】】】
            你的回复**必须且只能**是纯文本的评论本身。绝对不要包含任何多余的解释、引号或JSON标记。`;
            
            // --- 修改开始 2 ---
const apiMessages = [{ role: 'system', content: "你是一个动态评论助手。" }];

// 核心逻辑：只有当有图片 URL 并且【不是】假图（即 isFakeImage 为 false）时，才发送 Vision 请求
if (moment.imageUrl && moment.imageUrl.startsWith('data:image') && !isFakeImage) {
    apiMessages.push({ 
        role: 'user',
        content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: moment.imageUrl } }
        ]
    });
} else {
    // 否则（纯文字 或 文字+描述），只发送文本
    apiMessages.push({ role: 'user', content: prompt });
}
// --- 修改结束 2 ---
            
            const response = await fetch(`${settings.apiUrl}/chat/completions`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: settings.modelName,
                    messages: apiMessages,
                    temperature: 0.9
                })
            });

            if (!response.ok) {
                throw new Error(`API 请求失败，状态码: ${response.status}.`);
            }
            
            const data = await response.json();
            const extractedText = data.choices[0].message.content;
            commentContent = (extractedText || '嗯嗯').trim();

                // --- 修改开始 3 ---
} catch (error) {
    console.error(`AI "${aiFriend.name}" 评论时出错:`, error);
    // 新增：弹出详细错误信息，方便排查
    showAlert(`动态回复生成失败！\n错误信息: ${error.message}`);
    return; 
}
// --- 修改结束 3 ---
        
        const targetMoment = moments.find(m => m.id === moment.id);
        if (targetMoment) {
            if (!targetMoment.likes.includes(aiFriend.id)) {
                targetMoment.likes.push(aiFriend.id);
            }
            
            const newAiComment = {
                id: generateUniqueId(), 
                authorId: aiFriend.id,
                content: commentContent,
                timestamp: new Date().toISOString(),
                replyToCommentId: userCommentId, 
                replyToAuthorId: userProfile.id 
            };
            
            const existingAiReplyIndex = targetMoment.comments.findIndex(c => c.authorId === aiFriend.id && c.replyToCommentId === userCommentId);
            if (existingAiReplyIndex > -1) {
                targetMoment.comments[existingAiReplyIndex] = newAiComment;
            } else {
                targetMoment.comments.push(newAiComment);
            }
            
            await saveData();
            
            if (document.getElementById('momentsScreen').classList.contains('active')) {
                updateMomentsList();
            }
        }
    }, 2000 + Math.random() * 4000);
}
// --- ↑↑↑ 请在这里结束完整复制 ---

                               /**
 * 【【【这是终极修正版，已加入25种文学文风库】】】
 * @param {string} friendId - 要为哪个好友生成日记
 * @param {boolean} isManualTrigger - 是否是用户手动点击触发的
 */
async function generateDiaryForFriend(friendId, isManualTrigger = false) {
    const friend = friends.find(f => f.id === friendId);
    if (!friend) return false;

    const settings = await dbManager.get('apiSettings', 'settings') || {};
    if (!settings.apiUrl || !settings.apiKey) {
        showAlert('无法生成日记：API未配置。');
        return false;
    }

    // --- 修改开始：不再随机抽取，而是读取全局配置 ---
    let styleInstruction = "";
    
    if (diaryGlobalSettings.selectedStyleId) {
        const style = diaryStylesLibrary.find(s => s.id === diaryGlobalSettings.selectedStyleId);
        if (style) {
            styleInstruction = `
【【【本次写作风格指令 (最高优先级)】】】
请你**必须严格模仿**以下文风来撰写这篇日记：
**风格特征/指令**：${style.content}
*注意：请在保持你原有角色人设(语气、口癖)的基础上，融合上述文风的笔触和氛围。*`;
        }
    }
    // 如果没有选中风格，styleInstruction 为空，AI将按默认方式生成
    // --- 修改结束 ---

    // 【【【核心修复 1：无论成功失败，最后都必须清空欲望值！】】】
    try {
        // *** 核心修复 2：我们只截取最近积累欲望值相关的聊天记录 ***
        const messagesToSummarizeCount = Math.ceil(friend.diaryWritingUrge / ((Math.random() * 10) + 5) * 2.5);
        const todayChats = (chatHistories[friend.id] || [])
            .slice(-messagesToSummarizeCount) // 只截取最后一部分
            .map(m => `${m.type === 'sent' ? userProfile.name : friend.name}: ${m.content}`)
            .join('\n');

        const currentDate = new Date();
        const formattedDate = `${currentDate.getFullYear()}年${currentDate.getMonth() + 1}月${currentDate.getDate()}日`;

        // *** 核心修复 3：注入文风指令的全新Prompt ***
        const prompt = `你叫"${friend.name}"，人设是：${friend.role}。
你的重要朋友是"${userProfile.name}"，他/她的人设是：${userProfile.personality || '普通人'}。
今天的日期是：${formattedDate}。

【你的任务】:
严格根据你和"${userProfile.name}"**刚刚发生的、下面提供的这段对话**，写一篇日记。

${styleInstruction}  

【你需要总结的对话记录】:
${todayChats || '我们刚刚很安静，没有聊天。'}

【内容要求】:
1.  **推断天气**：根据聊天内容或心情推断天气。
2.  **日记正文**：至少350字，使用多个换行符(\\n)分段。必须围绕对话展开，但也请加入符合文风的环境描写或心理独白。
3.  **心里话**：写一句点睛之笔。

【输出格式铁律】:
你的回复必须是一个纯净的JSON对象，包含三个键：
1. "weather": 值为你推断的单个天气词语（例如 "晴"）。
2. "diary_body": 值为不包含日期的、纯粹的日记正文（字符串）。
3. "heartfelt_thought": 值为那句“心里话”（字符串）。

【JSON格式示例】:
{
  "weather": "阴",
  "diary_body": "窗外的雨一直在下...(正文内容)...",
  "heartfelt_thought": "其实，我今天真的很想告诉TA..."
}

现在，请开始创作。`;

        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: settings.modelName, messages: [{ role: 'user', content: prompt }], })
        });

        if (!response.ok) throw new Error(`API 请求失败: ${response.status}`);

        const data = await response.json();
        const responseText = data.choices?.[0]?.message?.content;

        if (!responseText || typeof responseText !== 'string') {
            throw new Error("AI返回的内容为空或格式不正确，无法生成日记。");
        }

        // --- [V3 兼容版] 智能JSON提取开始 ---
        const firstBracketIndex = responseText.indexOf('{');
        const lastBracketIndex = responseText.lastIndexOf('}');

        if (firstBracketIndex === -1 || lastBracketIndex === -1) {
            throw new Error("AI返回的内容中未找到有效的JSON对象。原始回复: " + responseText);
        }

        const jsonString = responseText.substring(firstBracketIndex, lastBracketIndex + 1);
        const diaryData = JSON.parse(jsonString);
        // --- 智能JSON提取结束 ---

        if (diaryData.diary_body && diaryData.heartfelt_thought && diaryData.weather) {

            const finalDiaryContent = `${formattedDate} ${diaryData.weather}\n\n${diaryData.diary_body}`;

            const newDiary = {
                id: generateUniqueId(),
                authorId: friend.id,
                author: friend.name,
                avatar: friend.avatar,
                avatarImage: friend.avatarImage,
                content: finalDiaryContent,
                heartfeltThought: diaryData.heartfelt_thought,
                date: new Date().toLocaleDateString('en-CA'),
                timestamp: new Date().toISOString()
            };
            const newId = await dbManager.set('diaries', newDiary);
            newDiary.id = newId;
            sendRealNotification(friend.name, `写了一篇新日记`, friend.avatarImage);
            diaries.unshift(newDiary);

            await saveData();
            return true;
        } else {
            throw new Error("AI返回的JSON格式正确，但缺少关键字段。");
        }
    } catch (error) {
        console.error("生成日记时出错:", error);
        if (isManualTrigger) {
            showAlert(`生成日记失败: ${error.message}`);
        }
        return false;
    } finally {
        // 【【【最重要的修复！！！】】】
        console.log(`[日记系统] ${friend.name} 的一次日记生成流程结束，欲望值已清零。`);
        friend.diaryWritingUrge = 0; 
        await saveData();
    }
}
             
                                        async function simulateAiBehavior() {
    const settings = await dbManager.get('apiSettings', 'settings') || {};
    if (!settings.apiUrl || !settings.apiKey || !settings.modelName || friends.filter(f => !f.isGroup).length === 0) return;

    for (const friend of friends.filter(f => !f.isGroup)) {
        try {
       
            // --- 日记部分的逻辑 (已修改：限制每天一篇 + 提示) ---
            const todayStr = new Date().toLocaleDateString('en-CA'); // 获取今天日期
           
            // 检查该角色今天是否已经存在日记
            const hasWrittenToday = diaries.some(d => d.authorId === friend.id && d.date === todayStr);

            if (diaryGlobalSettings.autoWrite && !hasWrittenToday && friend.diaryWritingUrge >= 400) { 
                const success = await generateDiaryForFriend(friend.id, false); 
                
                if (success) {
                    // 【新增】生成成功后，弹出提示
                    showAlert(`${friend.name} 刚刚写了一篇新日记`);
                    
                    if (document.getElementById('diaryScreen').classList.contains('active')) {
                       showFriendDiary(friend.id); 
                    }
                }
            }

            // --- 【【【核心修改：全新的动态触发逻辑】】】 ---
            const now = new Date();

const lastPostTime = friend.lastXhsPostTimestamp ? new Date(friend.lastXhsPostTimestamp) : new Date(0);
            const hoursSinceLastPost = (now - lastPostTime) / (1000 * 60 * 60);

            // 触发条件：开关开启 && 距离上次发帖超过4小时 && 5%概率触发
            if (xhsSettings.autoPostEnabled && hoursSinceLastPost > 4 && Math.random() < 0.05) {
                // 额外检查：24小时内有过聊天记录才发帖，避免“诈尸”
                if (friend.lastMessageTimestamp && (now - new Date(friend.lastMessageTimestamp)) / (1000 * 60 * 60) < 24) {
                    await attemptAutoXhsPost(friend);
                }
            }

            // 规则1：检查互动冷却。如果超过3天（72小时）没互动，就直接跳过这个AI。
            if (!friend.lastMessageTimestamp || (now - new Date(friend.lastMessageTimestamp)) / (1000 * 60 * 60) > 72) {
                continue; // 跳过，处理下一个好友
            }


            if (friend.lastMomentRefMsgTime && friend.lastMomentRefMsgTime === friend.lastMessageTimestamp) {
                continue; // 跳过，因为没有新素材
            }

            // 规则2：检查发言冷却。如果24小时内已经发过动态，也直接跳过。
            if (friend.lastMomentTimestamp && (now - new Date(friend.lastMomentTimestamp)) / (1000 * 60 * 60) < 24) {
                continue; // 跳过，处理下一个好友
            }

            // 如果通过了以上所有筛选，再进行最终的随机判定
            if (momentsSettings.autoPostAi && Math.random() < 0.03) {
                
                // --- (下面的代码是原来就有的，保持不变) ---
                const recentFriendMoments = moments.filter(m => m.authorId === friend.id).slice(0, (window.NoLimit ? window.NoLimit.get('momentsSlice', 3) : 3)).map(m => `- "${m.content.substring(0, 50)}..."`).join('\n');
                const chatHistorySummary = (chatHistories[friend.id] || []).slice(-10).map(m => `[${formatTimestampForAI(m.timestamp)}] ${m.type === 'sent' ? userProfile.name : friend.name}: ${m.content.substring(0, 20)}...`).join('\n');
                let timeContext = '';
                if(aiTimePerceptionEnabled){
                    const beijingTime = new Date().toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false, hour: '2-digit', minute: '2-digit' });
                    const hour = new Date().toLocaleTimeString("zh-CN", { timeZone: "Asia/Shanghai", hour: 'numeric', hour12: false });
                    let timeOfDayGreeting = '';
                    if (hour >= 5 && hour < 11) timeOfDayGreeting = "现在是早上。";
                    else if (hour >= 11 && hour < 14) timeOfDayGreeting = "现在是中午。";
                    else if (hour >= 14 && hour < 18) timeOfDayGreeting = "现在是下午。";
                    else if (hour >= 18 && hour < 23) timeOfDayGreeting = "现在是晚上。";
                    else timeOfDayGreeting = "现在是深夜了。";
                    timeContext = `
【时间感知模块：这是最高优先级的指令】
1.  **当前北京时间是 ${beijingTime}。${timeOfDayGreeting}**
2.  **铁律：你构思的动态内容，无论是文字还是图片描述，都必须与这个时间段的情景完全匹配。**
`;
                }
                // ... (上面是获取 chatHistorySummary 的代码) ...

            // --- 【新增】计算时间差与关系状态 ---
            const lastMsgTime = friend.lastMessageTimestamp ? new Date(friend.lastMessageTimestamp) : new Date(0);
            const diffHours = (new Date() - lastMsgTime) / (1000 * 60 * 60); // 距离上次聊天过去了多少小时

            let relationStatusInstruction = "";
            
            if (diffHours < 2) {
                relationStatusInstruction = `
                【时间状态：热聊中/刚刚结束】
                **指令**：你们刚刚才聊过。动态内容可以是聊天的延续，或者是刚结束聊天后的心情。语气要亲密、热络。`;
            } else if (diffHours < 24) {
                relationStatusInstruction = `
                【时间状态：日常间隔】
                **指令**：距离上次聊天已过去几个小时。动态内容可以是分享此时此刻的生活，不必非要提聊天内容。`;
            } else {
                // 超过24小时
                const days = Math.floor(diffHours / 24);
                relationStatusInstruction = `
                【时间状态：久未联系/冷淡期】
                **严重警告**：你们已经有 **${days}天** 没有说话了！
                **铁律**：
                1. **严禁**针对“最近聊天摘要”里的具体话题发动态（因为那是几天前的旧闻，现在提很奇怪）。
                2. **内容方向**：请发布你自己的独立生活（展示你过得很好/很忙），或者含蓄地表达一种“许久不见”的疏离感/思念感。
                3. **语气**：根据人设，可以是傲娇的（“哼，不找我拉倒”）、落寞的（“一个人看海”）、或者现充的（“忙碌的一周”）。
                `;
            }

            // --- 构建最终 Prompt ---
            const prompt = `你叫"${friend.name}"，人设是"${friend.role}"。
你最重要的人是"${userProfile.name}"，他/她的人设是：${userProfile.personality || '普通人'}。

请你根据自己的人设，并参考以下信息，构思一条动态动态。

${timeContext}

${relationStatusInstruction}  <--- 【关键：时间状态指令】

【参考信息1：过往聊天记忆 (仅供参考关系亲疏，若是旧闻请忽略)】
${chatHistorySummary || '无'}

【参考信息2：你自己最近发过的动态】
${recentFriendMoments || '你最近没有发过动态。'}

【【【去“人机感/文艺风”绝对铁律 (Anti-Robot Rules)】】】
1.  **【拒绝书面语】**: 严禁使用“岁月静好”、“时光荏苒”、“心中泛起涟漪”这种矫情的词。**要说人话！**
2.  **【生活化/碎片化】**: 动态通常是没头没尾的。
    -   ❌ 错误: "今天去吃了一顿美味的晚餐，心情非常愉悦。" (太假)
    -   ✅ 正确: "这家店排队太久了吧，还好味道凑合。" (真实抱怨)
    -   ✅ 正确: "困死。" (真实状态)
3.  **【情绪直接】**: 不要铺垫，直接表达当下的情绪（烦、累、开心、无语、饿）。
4.  **【符合人设的口语】**:
    -   高冷人设：字数要少，不带表情，惜字如金。
    -   可爱人设：多用叠词、颜文字、语气词。
    -   搞笑人设：玩梗、自黑。

【【【核心创作铁律 (必须严格遵守)】】】
1.  **【严禁虚构与用户相关的事件】**: 如果没有聊天记录作为证据，绝对不能编造用户做了什么。
2.  **【图片使用频率】**: 90%纯文字，10%图文。
3.  **【当下感】**: 动态必须反映**此时此刻**的状态。如果很久没聊天，就不要提旧聊天内容！

【信息隔离铁律】
你**绝对看不到**你最重要的人“${userProfile.name}”的好友列表里的其他AI角色在动态的任何活动。

【输出格式】
你的回复**必须**是JSON格式。
1.  纯文字: {"type": "text", "content": "内容..."}
2.  图文: {"type": "image", "content": "内容...", "image_description": "画面描述..."}`;

                const response = await fetch(`${settings.apiUrl}/chat/completions`, { method: 'POST', headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: settings.modelName, messages: [{ role: 'user', content: prompt }], }) });
                if(response.ok) {
                    const data = await response.json();
                    const responseText = data.choices?.[0]?.message?.content;

                    if (!responseText || typeof responseText !== 'string') {
                        console.error("AI生成动态时返回了空内容。");
                        return; // 直接退出，不继续执行
                    }
                    
                    try {
                        // --- [V3 兼容版] 智能JSON提取开始 ---
                        const firstBracketIndex = responseText.indexOf('{');
                        const lastBracketIndex = responseText.lastIndexOf('}');

                        if (firstBracketIndex === -1 || lastBracketIndex === -1) {
                            throw new Error("AI返回的内容中未找到有效的JSON对象。");
                        }

                        const jsonString = responseText.substring(firstBracketIndex, lastBracketIndex + 1);
                        
                        // 【【【核心修复！！！】】】
                        // 将解析后的数据，放进后面代码需要的 `momentData` 变量中
                        const momentData = JSON.parse(jsonString);
                        // --- 智能JSON提取结束 ---
                        
                        // （下面的逻辑是原来就有的，保持不变）
                        if(momentData && momentData.content) {
                            
                            // ▼▼▼ 核心修改：如果AI选择了发图，生成SVG占位符 ▼▼▼
                            let imageUrl = '';
                            let imageDescription = '';

                            if (momentData.type === 'image' && momentData.image_description) {
                                // 使用和“拍摄”功能一样的 SVG 代码，点击即可查看描述
                                imageUrl = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150" viewBox="0 0 150 150" style="background:#f0f0f0;"><rect width="100%" height="100%" fill="#e0e0e0"/><text x="50%" y="50%" font-family="sans-serif" font-size="14" fill="#555" text-anchor="middle" dy=".3em">查看描述</text></svg>')}`;
                                imageDescription = momentData.image_description;
                            }
                            // ▲▲▲ 修改结束 ▲▲▲

                            const newMoment = { 
                                id: generateUniqueId(), 
                                authorId: friend.id, 
                                content: momentData.content, 
                                imageUrl: imageUrl, 
                                imageDescription: imageDescription, // 存入描述
                                timestamp: new Date().toISOString(), 
                                likes: [], 
                                comments: [] 
                            };

                            const newId = await dbManager.set('moments', newMoment);
                            newMoment.id = newId;
                            sendRealNotification(friend.name, `发布了一条动态: ${momentData.content}`, friend.avatarImage);
                            broadcastAiActivity('ai_moment', { content: momentData.content }, friend.id);
                            moments.unshift(newMoment);
                            
                            friend.lastMomentTimestamp = newMoment.timestamp;
                            friend.lastMomentRefMsgTime = friend.lastMessageTimestamp;
                            await saveData();

showAlert(`${friend.name} 发布了一条动态`);

                            if (document.getElementById('momentsScreen').classList.contains('active')) {
                                updateMomentsList();
                            }
                            if (momentsSettings.autoCommentAi) {
    triggerAiMomentReactions(newMoment);
}
                        }
                    } catch(e) {
                        console.error("AI生成动态时解析JSON失败:", e);
                        console.error("原始回复内容:", responseText);
                    }
                }
            }
        } catch (error) { console.error("AI Behavior simulation failed:", error); }
    }
}
        
       // [V6 - 身份感知修正版] 修复了AI误以为所有动态都是用户发的问题
async function triggerAiMomentReactions(moment) {
    const settings = await dbManager.get('apiSettings', 'settings') || {};
    if (!settings.apiUrl || !settings.apiKey || !settings.modelName) {
        console.error("API设置未完成，无法触发AI动态互动。");
        return;
    }

const liveMoment = moments.find(m => m.id === moment.id);
    
    if (liveMoment) {
        // 2. 清空已有的评论和点赞
        // (如果不清空点赞，再次生成时同一个角色会重复点赞)
        liveMoment.comments = [];
        liveMoment.likes = []; 
        
        // 3. 保存并立即刷新 UI，让用户看到“清空”的效果
        await saveData();
        if (document.getElementById('momentsScreen').classList.contains('active')) {
            updateMomentsList();
        }
    }

    // 1. 【新增】获取发帖人信息
    const momentAuthor = getAuthorById(moment.authorId);
    const isUserPost = moment.authorId === userProfile.id;

    // --- [修改 1] 确定参与评论的角色名单 (逻辑保持不变) ---
    let participants = [];

    if (isUserPost) {
        // === 情况A：如果是【用户】发的动态（保持原逻辑）===
        if (moment.visibleToGroupId && moment.visibleToGroupId !== 'public') {
            const group = momentGroups.find(g => g.id === moment.visibleToGroupId);
            if (group) {
                (group.members || []).forEach(fid => {
                    const f = friends.find(friend => friend.id === fid);
                    if (f) participants.push({ id: f.id, name: f.name, role: f.role, isNpc: false });
                });
                (group.npcs || []).forEach(npc => {
                    participants.push({ id: npc.id, name: npc.name, role: npc.role, isNpc: true });
                });
            }
        } else {
            participants = friends.filter(f => !f.isGroup).map(f => ({
                id: f.id, name: f.name, role: f.role, isNpc: false
            }));
        }
    } else {
        // === 情况B：如果是【AI】发的动态（新增逻辑）===
        const aiGroup = momentGroups.find(g => g.members && g.members.includes(moment.authorId));
        if (aiGroup) {
            if (aiGroup.members) {
                aiGroup.members.forEach(fid => {
                    // 排除发帖者自己，也排除用户
                    if (fid !== moment.authorId && fid !== userProfile.id) {
                        const f = friends.find(friend => friend.id === fid);
                        if (f) participants.push({ id: f.id, name: f.name, role: f.role, isNpc: false });
                    }
                });
            }
            if (aiGroup.npcs) {
                aiGroup.npcs.forEach(npc => {
                    participants.push({ id: npc.id, name: npc.name, role: npc.role, isNpc: true });
                });
            }
        } else {
            return;
        }
    }

    if (participants.length === 0) return; 

    // --- [修改 2] 构建包含 NPC 信息的 Prompt ---
    const characterInfos = participants.map(p => {
        let chatSummary = "无";
        if (!p.isNpc) {
            chatSummary = (chatHistories[p.id] || []).slice(-20).map(m => {
                const senderName = m.type === 'sent' ? userProfile.name : p.name;
                return `${senderName}: ${m.content.substring(0, 50)}`;
            }).join(' | ');
        }
        
        // 【新增】告诉评论者，他和发帖人的关系
        let relationshipNote = "";
        if (!isUserPost) {
            relationshipNote = `\n  - 与发帖人(${momentAuthor.name})的关系: 你们是熟悉的朋友/群友。`;
        }

        return `- 角色: "${p.name}" (${p.isNpc ? 'NPC' : '好友'})${relationshipNote}
  - 人设: "${p.role}"
  - 近期与用户的聊天: ${chatSummary}`;
    }).join('\n\n');

    // 3. 处理当前动态文字内容
    let sanitizedMomentContent = moment.content;
    if (moment.imageDescription) {
        sanitizedMomentContent += `\n(配图内容: ${moment.imageDescription})`;
    }

    // --- 【核心修改 1】构建动态的系统指令 ---
    let targetIdentityDescription = "";
    let toneInstruction = "";

    if (isUserPost) {
        targetIdentityDescription = `用户 "${userProfile.name}"`;
        toneInstruction = `这是你最重要的人/好朋友发的动态，请根据你们的聊天记录和亲密程度进行互动。`;
    } else {
        targetIdentityDescription = `角色 "${momentAuthor.name}" (注意：发帖人是你的朋友，**不是用户**)`;
        toneInstruction = `发帖人是你的列表好友。请根据你们作为“共同好友”的关系进行互动。
        1. **严禁调情**：你们只是普通朋友，**绝对禁止**出现暧昧、肉麻、表白或像情侣一样的互动。
        2. **保持距离**：语气要正常、随意或带点损友间的吐槽，保持得体的社交距离。
        3. **禁止误认**：**严禁**表现得像是这是用户发的帖子。`;
    }

    // 4. 构建 System Prompt
    const systemPrompt = `
【任务】: 你是一个动态互动模拟器。请扮演列表中的**每一位**角色，根据他们的人设，对 ${targetIdentityDescription} 的这条新动态进行点赞和评论。

【角色列表与情报】:
${characterInfos}

【互动指南】:
1. **认清对象**: ${toneInstruction}
2. **全员参与**: 列表里的每个角色都要评论。
3. **内容要求**: 评论要口语化、生活化，符合各自人设。

【输出格式铁律】:
1. 回复必须是纯净的 JSON 数组 \`[]\`。
2. 结构: \`[{"authorName": "角色名", "content": "评论内容"}, ...]\`

【JSON示例】:
[
  { "authorName": "角色A", "content": "哇，这个好棒！" },
  { "authorName": "角色B", "content": "下次带我一起。" }
]`;

    // --- 【核心修改 2】构建更清晰的内容输入（加上发帖人名字） ---
    
    // 显式标记发帖人，防止AI搞混
    const contentHeader = `【发帖人】: ${momentAuthor.name}\n【动态内容】: `;

    let userMessageContent;
    if (moment.imageUrl && moment.imageUrl.startsWith('data:image') && !moment.imageDescription) {
         // Vision 模式
         userMessageContent = [
            { type: 'text', text: `${contentHeader}“${sanitizedMomentContent}”\n\n请列表中的角色仔细观察下面的图片，并结合发帖人身份进行评论。` },
            { type: 'image_url', image_url: { url: moment.imageUrl } }
        ];
    } else {
         // 文本模式
         userMessageContent = `${contentHeader}“${sanitizedMomentContent}”\n\n请列表中的角色结合发帖人身份对此发表评论。`;
    }

    try {
        // 5. 发起唯一的一次 API 请求
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userMessageContent }
                ],
                temperature: 0.9
            })
        });

        if (!response.ok) throw new Error(`API 请求失败: ${response.status}`);
        
        const data = await response.json();
        const responseText = data.choices[0].message.content;
        const jsonMatch = responseText.match(/\[[\s\S]*\]/);
        
        if (!jsonMatch) throw new Error("AI未返回有效的JSON数组。");
        
        const commentsData = JSON.parse(jsonMatch[0]);

        // --- [修改 3] 分发评论 (支持 NPC ID) ---
        let delayCounter = 0;

        for (const commentItem of commentsData) {
            // 在刚才准备好的 participants 列表里找人
            const participant = participants.find(p => p.name === commentItem.authorName);
            
            if (participant) {
                const currentDelay = 1000 + (Math.random() * 500) + (delayCounter * 1500);
                delayCounter++;

                setTimeout(async () => {
                    const targetMoment = moments.find(m => m.id === moment.id);
                    if (targetMoment) {
                        // 点赞
                        if (!targetMoment.likes.includes(participant.id)) {
                            targetMoment.likes.push(participant.id);
                        }
                        // 评论
                        const newAiComment = {
                            id: generateUniqueId(), 
                            authorId: participant.id, // 这里会自动存入 好友ID 或 NPC ID
                            content: commentItem.content,
                            timestamp: new Date().toISOString(),
                            replyToCommentId: null, 
                            replyToAuthorId: null
                        };
                        
                        targetMoment.comments.push(newAiComment);
                        await saveData();
                        
                        // 刷新UI
                        if (document.getElementById('momentsScreen').classList.contains('active')) {
                            updateMomentsList();
                        }
                    }
                }, currentDelay);
            }
        }

    } catch (error) {
        console.error("批量评论生成失败:", error);
        // 报错提示保留
        showAlert(`动态互动生成失败: ${error.message}`);
    }
}
            
           
// --- ↑↑↑ 请在这里结束复制 ---
        function backToSettingsMenu() { setActivePage('settingsApp'); }
                function openApiSettings() {
  setActivePage('apiSettingsScreen'); 
  // 这里不再需要任何关于“自动总结”开关的UI操作代码了
}

async function toggleAutoSummarySetting() {
    autoSummaryEnabled = document.getElementById('autoSummaryToggle').checked;
    document.getElementById('summaryTurnsSetting').style.display = autoSummaryEnabled ? 'flex' : 'none';
    await saveData(); // 保存开关状态
    showToast(`自动总结功能已${autoSummaryEnabled ? '开启' : '关闭'}`);
}
        function toggleModelDropdown() { document.getElementById('modelDropdown').classList.toggle('show'); }
        function selectModel(modelName) { document.getElementById('modelName').value = modelName; toggleModelDropdown(); }

        // 【【【这是修正后的完整函数，请用它来替换】】】
async function fetchModels() {
    const apiUrl = document.getElementById('apiUrl').value;
    const apiKey = document.getElementById('apiKey').value;
    if (!apiUrl || !apiKey) return showAlert('请先填写API地址和密钥');
    
    const overlay = document.getElementById('loadingOverlay');
    
    // ---- 核心修改在这里 ----
    // 1. 设置加载动画的内容
    overlay.innerHTML = `
        <div class="loading-spinner" style="border-top-color: #333; border-right-color: transparent; border-bottom-color: transparent; border-left-color: transparent;"></div>
        <p>正在拉取模型...</p>
    `;
    // 2.【关键修复】在显示的同时，将透明度恢复为1
    overlay.style.backgroundColor = 'rgba(248, 248, 248, 0.8)'; // 添加一个半透明背景以覆盖下方内容
    overlay.style.display = 'flex';
    overlay.style.opacity = '1'; // <--- 新增的这行是关键！

    try {
        const response = await fetch(`${apiUrl}/models`, { headers: { 'Authorization': `Bearer ${apiKey}` } });
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        const data = await response.json();
        
        const dropdown = document.getElementById('modelDropdown');
        dropdown.innerHTML = '';
        (data.data || []).forEach(model => {
            const option = document.createElement('div');
            option.className = 'model-option';
            option.textContent = model.id;
            option.onclick = () => selectModel(model.id);
            dropdown.appendChild(option);
        });
        showAlert(`成功拉取到 ${data.data.length} 个模型`);

    } catch (error) {
        showAlert(`拉取模型失败: ${error.message}`);
    } finally {
        // ---- 核心修改在这里 ----
        // 3.【关键修复】在隐藏之前，先将透明度平滑地变为0
        overlay.style.opacity = '0';
        // 4. 等待淡出动画结束后再彻底隐藏
        setTimeout(() => {
            overlay.style.display = 'none';
        }, 500); // 这个时间和CSS中的 transition 时间保持一致
    }
}

        async function toggleTimePerception() {
            aiTimePerceptionEnabled = document.getElementById('aiTimePerceptionToggle').checked;
            await saveApiSettings();
        }

                        async function saveApiSettings() {

    // 步骤 2: 保存 API 相关的设置 (这部分是您原来的代码)
    const settings = { 
        id: 'settings',
        apiUrl: document.getElementById('apiUrl').value, 
        apiKey: document.getElementById('apiKey').value, 
        modelName: document.getElementById('modelName').value,
        memoryMessagesCount: document.getElementById('memoryMessagesCount').value || 20,
        apiTemperature: document.getElementById('apiTemperature').value || 0.9,
        aiTimePerceptionEnabled: document.getElementById('aiTimePerceptionToggle').checked
    };
    aiTimePerceptionEnabled = settings.aiTimePerceptionEnabled;
    if (!settings.apiUrl || !settings.apiKey || !settings.modelName) return showAlert('请填写完整的设置信息');
    
    await dbManager.set('apiSettings', settings);
    
   
    showAlert('API设置已保存');
}

        // --- [REFACTORED] Data Import/Export Logic ---
      async function exportData() {
            try {
                // 读取数据的部分保持不变
                const [
                    loadedFriends, loadedChatHistories, loadedDiaries, loadedWorldBooks, 
                    loadedWorldBookFolders, loadedFavorites, loadedMoments, loadedPlaylist, 
                    loadedAppSettings, loadedApiSettings, loadedCustomEmojis, loadedMemories,
                    loadedOpeningStatements, loadedWritingStyles, loadedSkits, loadedXhsPosts, 
                    loadedXhsRules, loadedXhsLikes, loadedBubblePresets, loadedInterfacePresets, loadedApiPresets
                ] = await Promise.all([
                    dbManager.getAll('friends'), dbManager.getAll('chatHistories'), dbManager.getAll('diaries'),
                    dbManager.getAll('worldBooks'), dbManager.getAll('worldBookFolders'), dbManager.getAll('favorites'),
                    dbManager.getAll('moments'), dbManager.getAll('playlist'), dbManager.get('appSettings', 'settings'),
                    dbManager.get('apiSettings', 'settings'), dbManager.getAll('customEmojis'),
                    dbManager.getAll('memories'), dbManager.getAll('openingStatements'), dbManager.getAll('writingStyles'),
                    dbManager.getAll('skits'), dbManager.getAll('xhsPosts'), dbManager.getAll('xhsRules'),
                    dbManager.getAll('xhsLikes'), dbManager.getAll('bubbleCssPresets'), dbManager.getAll('interfaceCssPresets'),
                    dbManager.getAll('apiPresets')
                ]);
                
                const chatHistoriesObject = {};
                (loadedChatHistories || []).forEach(record => {
                    chatHistoriesObject[record.friendId] = record.messages;
                });

                const fullExport = {
                    qqData: {
                        ...(loadedAppSettings || {}),
                        friends: loadedFriends,
                        chatHistories: chatHistoriesObject,
                        diaries: loadedDiaries,
                        worldBooks: loadedWorldBooks,
                        worldBookFolders: loadedWorldBookFolders,
                        favorites: loadedFavorites,
                        moments: loadedMoments,
                        playlist: loadedPlaylist,
                        customEmojis: loadedCustomEmojis,
                        memories: loadedMemories,
                        openingStatements: loadedOpeningStatements,
                        writingStyles: loadedWritingStyles,
                        skits: loadedSkits,
                        xhsPosts: loadedXhsPosts,
                        xhsRules: loadedXhsRules,
                        xhsLikes: loadedXhsLikes,
                        bubbleCssPresets: loadedBubblePresets,
                        interfaceCssPresets: loadedInterfacePresets,
                        apiPresets: loadedApiPresets
                    },
                    apiSettings: loadedApiSettings
                };

                // ▼▼▼ 核心修改在这里 ▼▼▼

                // 1. 将完整的JS对象转换为JSON字符串
                const jsonString = JSON.stringify(fullExport);
                
                // 2. 使用 pako.gzip 对JSON字符串进行压缩
                if (!ovoiiEnsurePako()) return;
                const compressedData = pako.gzip(jsonString);

                // 3. 创建一个包含压缩数据的 Blob 对象
                const blob = new Blob([compressedData], { type: 'application/gzip' });
                
                // 4. 创建下载链接，文件名后缀改为 .json.gz
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `ovoii-data-${new Date().toISOString().slice(0,10)}.json.gz`; // 文件名后缀改变
                document.body.appendChild(a); a.click(); document.body.removeChild(a);
                URL.revokeObjectURL(url);
                
                // ▲▲▲ 修改结束 ▲▲▲

                showAlert('数据导出成功！');
            } catch (e) {
                console.error("Export failed:", e);
                showAlert(`数据导出失败: ${e.message}`);
            }
        }

     // ▼▼▼ 步骤 3：请用这个【新版本】，完整地替换您文件中已有的 importData 函数 ▼▼▼

function importData() {
    showConfirm("导入数据可能会覆盖现有内容，确定要继续吗？", (confirmed) => {
        if (!confirmed) return;
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,.gz,application/json,application/gzip';
        input.style.display = 'none';
        input.onchange = (event) => {
            const file = event.target.files[0];
            if (!file) return document.body.removeChild(input);
            
            const reader = new FileReader();
            reader.onload = async (e) => {
                try {
                    let content = e.target.result;
                    if (file.name.endsWith('.gz')) {
                        if (!ovoiiEnsurePako()) return;
                        const decompressed = pako.ungzip(content);
                        content = new TextDecoder().decode(decompressed);
                    }
                    // 兼容旧版本备份中的 wechat/forum/doujin 键名
                    const importedData = typeof ovoiiMigrateLegacyKeys === 'function'
                        ? ovoiiMigrateLegacyKeys(JSON.parse(content))
                        : JSON.parse(content);

                    // --- ▼▼▼ 核心修改就在这里 ▼▼▼ ---

                    if (importedData.dataType === 'ovoii_partial_export') {
                        // --- 情况1：这是新的“部分导出”文件 ---
                        
                        // 1. 合并人设
                        if (importedData.personas && Array.isArray(importedData.personas)) {
                            importedData.personas.forEach(newPersona => {
                                const existingIndex = userPersonas.findIndex(p => p.id === newPersona.id);
                                if (existingIndex > -1) {
                                    userPersonas[existingIndex] = newPersona; // 覆盖旧的
                                } else {
                                    userPersonas.push(newPersona); // 添加新的
                                }
                            });
                        }

                        // 2. 合并角色、聊天记录和记忆
                        if (importedData.characters && Array.isArray(importedData.characters)) {
                            importedData.characters.forEach(charPackage => {
                                const newFriend = charPackage.friendData;
                                const existingIndex = friends.findIndex(f => f.id === newFriend.id);
                                if (existingIndex > -1) {
                                    friends[existingIndex] = newFriend; // 覆盖
                                } else {
                                    friends.push(newFriend); // 添加
                                }
                                // 直接覆盖聊天记录和记忆
                                chatHistories[newFriend.id] = charPackage.chatHistory || [];
                                characterMemories[newFriend.id] = charPackage.memories || [];
                            });
                        }
                    if (importedData.apiSettings) {
    await dbManager.set('apiSettings', { ...importedData.apiSettings, id: 'settings' });
}    
                        await saveData(); // 保存所有合并后的数据
                        showAlert('部分数据导入成功！页面即将刷新。');

                    } else if (importedData.qqData && importedData.apiSettings) {
                        // --- 情况2：这是旧的“全局导出”文件 ---
                        await Promise.all(dbManager.stores.map(store => dbManager.clear(store)));
                        const data = importedData.qqData;
                        
                        const writePromises = [];
                        (data.friends || []).forEach(item => writePromises.push(dbManager.set('friends', item)));
                        Object.entries(data.chatHistories || {}).forEach(([friendId, messages]) => {
                            writePromises.push(dbManager.set('chatHistories', { friendId, messages }));
                        });
                        (data.diaries || []).forEach(item => writePromises.push(dbManager.set('diaries', item)));
                        (data.worldBooks || []).forEach(item => writePromises.push(dbManager.set('worldBooks', item)));
                        (data.worldBookFolders || []).forEach(item => writePromises.push(dbManager.set('worldBookFolders', item)));
                        (data.favorites || []).forEach(item => writePromises.push(dbManager.set('favorites', item)));
                        (data.moments || []).forEach(item => writePromises.push(dbManager.set('moments', item)));
                        (data.playlist || []).forEach(item => writePromises.push(dbManager.set('playlist', item)));
                        (data.customEmojis || []).forEach(item => writePromises.push(dbManager.set('customEmojis', item)));
                        (data.memories || []).forEach(item => writePromises.push(dbManager.set('memories', item)));
                        (data.openingStatements || []).forEach(item => writePromises.push(dbManager.set('openingStatements', item)));
                        (data.writingStyles || []).forEach(item => writePromises.push(dbManager.set('writingStyles', item)));
                        (data.skits || []).forEach(item => writePromises.push(dbManager.set('skits', item)));
                        (data.xhsPosts || []).forEach(item => writePromises.push(dbManager.set('xhsPosts', item)));
                        (data.xhsRules || []).forEach(item => writePromises.push(dbManager.set('xhsRules', item)));
                        (data.xhsLikes || []).forEach(item => writePromises.push(dbManager.set('xhsLikes', item)));
                        (data.bubbleCssPresets || []).forEach(item => writePromises.push(dbManager.set('bubbleCssPresets', item)));
                        (data.interfaceCssPresets || []).forEach(item => writePromises.push(dbManager.set('interfaceCssPresets', item)));
                        (data.apiPresets || []).forEach(item => writePromises.push(dbManager.set('apiPresets', item)));

                        const appSettings = { ...data, id: 'settings' };
                        const keysToDelete = ['friends', 'chatHistories', 'diaries', 'worldBooks', 'worldBookFolders', 'favorites', 'moments', 'playlist', 'customEmojis', 'offlineCssPresets','memories', 'openingStatements', 'writingStyles', 'skits', 'xhsPosts', 'xhsRules', 'xhsLikes', 'bubbleCssPresets', 'interfaceCssPresets', 'apiPresets'];
                        keysToDelete.forEach(key => delete appSettings[key]);
                        writePromises.push(dbManager.set('appSettings', appSettings));
                        
                        const apiSettings = { ...importedData.apiSettings, id: 'settings' };
                        writePromises.push(dbManager.set('apiSettings', apiSettings));

                        await Promise.all(writePromises);
                        showAlert('全局数据导入成功！页面即将刷新。');

                    } else {
                        // --- 情况3：文件格式无法识别 ---
                        throw new Error('文件格式不正确，无法识别为全局导出或部分导出文件。');
                    }
                    
                    // --- ▲▲▲ 核心修改结束 ▲▲▲ ---

                    setTimeout(() => window.location.reload(), 1500);

                } catch (err) { showAlert(`数据导入失败: ${err.message}`); }
            };
            
            if (file.name.endsWith('.gz')) {
                reader.readAsArrayBuffer(file);
            } else {
                reader.readAsText(file);
            }
            document.body.removeChild(input);
        };
        document.body.appendChild(input);
        input.click();
    });
}

// ▲▲▲ 函数替换到此结束 ▲▲▲
        
        
        /**
 * 【【【这是我们新增的函数】】】
 * 打开“清空数据”的确认弹窗
 */
function openClearDataConfirm() {
    showConfirm("您确定要清空所有数据吗？此操作将删除所有好友、聊天记录和设置，且无法恢复。", async (confirmed) => {
        if (confirmed) {
            // 如果用户点击了“确定”
            showAlert('正在清空数据，应用即将刷新...');
            await initDefaultData(); // 调用已有的数据重置函数
            setTimeout(() => {
                window.location.reload(); // 刷新页面以应用更改
            }, 1500); // 延迟1.5秒，让用户看到提示
        }
    });
}
        // --- Listen Together Functions ---
        
                        // --- ↓↓↓ 请从这里开始完整复制，替换旧的 inviteToListenTogether 函数 ↓↓↓ ---

        async function inviteToListenTogether(friendIdToInvite) {
            const friend = friends.find(f => f.id === friendIdToInvite);
            if (!friend) {
                showAlert("无法邀请好友。");
                return;
            }
           
            // 步骤A: 像以前一样，先把邀请卡片发出去，让您能立刻看到
            const inviteMsg = await saveChatMessage(friendIdToInvite, 'sent', '', '', null, 'listen_invite');
            addMessageToDOM(inviteMsg, friend);
            document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
            
            showAlert("已发送邀请，等待对方回应...");
            
            // --- 核心修改：为AI创建一个“特别任务指令” ---
            // 这个指令非常简单直接，告诉AI它现在唯一的任务就是回应这个邀请。
            const friendRole = friend.role || '一个友好的朋友';
            const userPersonality = userProfile.personality || '普通人';
            
            const customPrompt = `你叫"${friend.name}"，人设是: "${friendRole}"。用户("${userPersonality}")刚刚向你发起了"一起听歌"的邀请。这是当前最优先的事项，请直接对此邀请作出回应。
            
            【【【输出格式铁律】】】
如果决定接受邀请，你的回复JSON数组中，除了文本消息外，还必须包含一个 "accept_listen_together" 动作。

            【JSON格式示例 (接受邀请)】:
            [
              {"type": "text", "content": "好呀好呀！"},
              {"type": "text", "content": "最喜欢和你一起听歌了"},
              {"type": "accept_listen_together"}
            ]

            【JSON格式示例 (拒绝邀请)】:
            [
              {"type": "text", "content": "啊，我现在有点事走不开"},
              {"type": "text", "content": "下次吧好吗？ >_<"}
            ]
            
            现在，请生成你的回复。`;
            
            // 步骤B: 模拟一小段延迟后，让AI执行这个“特别任务”
            setTimeout(() => {
                receiveMessage(friendIdToInvite, customPrompt);
            }, 1500); // 延迟1.5秒，模拟AI看到邀请后的反应时间
        }

// --- ↑↑↑ 请在这里结束复制 ---

                async function acceptListenInvite(friendId) {
            const friend = friends.find(f => f.id === friendId);
            if (!friend) return;
            listenTogetherFriendId = friendId; 

            const friendAvatarDiv = document.getElementById('listenFriendAvatar');
            if(friend.avatarImage) {
                friendAvatarDiv.style.backgroundImage = `url(${friend.avatarImage})`;
                friendAvatarDiv.textContent = '';
            } else {
                friendAvatarDiv.style.backgroundImage = '';
                friendAvatarDiv.textContent = friend.name.substring(0,1) || '?';
            }
            friendAvatarDiv.onclick = null;

            updateListenUI();
            updateFloatingPlayer();
            
            const msgData = await saveChatMessage(friendId, 'received', '', '', null, 'listen_accept');
            if (currentChatFriendId === friendId) {
                addMessageToDOM(msgData, friend);
                document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
            }
        }
        function openListenTogether() {
            const friend = friends.find(f => f.id === currentChatFriendId);
            if (!friend || friend.isGroup) {
                showAlert("只能和单个好友一起听。");
                hideFunctionMenus();
                return;
            }
            isListenSessionActive = true;
            listenTogetherFriendId = null; 
            hideFunctionMenus();
            
            // ↓↓↓ 请用这个新的代码块，替换旧的用户头像设置逻辑 ↓↓↓

setActivePage('listenTogetherScreen');

// --- 核心修改在这里 ---
// 1. 同样，先找到当前聊天的好友，并找出为他设定的“我的人设”
const currentFriendForListen = friends.find(f => f.id === currentChatFriendId);
const activePersonaIdForListen = currentFriendForListen ? currentFriendForListen.activeUserPersonaId : 'default_user';
const activePersonaForListen = userPersonas.find(p => p.id === activePersonaIdForListen) || userProfile;

// 2. 用这个人设的信息来设置“一起听”界面里“我”的头像
const userAvatarDiv = document.getElementById('listenUserAvatar');
if (activePersonaForListen.avatarImage) {
    userAvatarDiv.style.backgroundImage = `url(${activePersonaForListen.avatarImage})`;
    userAvatarDiv.textContent = '';
} else {
    userAvatarDiv.style.backgroundImage = '';
    userAvatarDiv.textContent = activePersonaForListen.name.substring(0,1) || '我';
}
// --- 修改结束 ---

// ↑↑↑ 替换到这里结束 ↑↑↑

            const friendAvatarDiv = document.getElementById('listenFriendAvatar');
            friendAvatarDiv.style.backgroundImage = '';
            friendAvatarDiv.textContent = '+';
            friendAvatarDiv.onclick = () => inviteToListenTogether(currentChatFriendId);
             
            if(playlist.length > 0 && currentSongIndex === -1) {
                playSong(0);
            } else if (currentSongIndex > -1) {
                updateListenUI();
            } else {
                updateListenUI();
            }
            updateFloatingPlayer();
        }

        function backToChatFromListen() {
            setActivePage('chatScreen');
            showFloatingPlayer();
        }

        function returnToListenScreen() {
             hideFloatingPlayer();
             setActivePage('listenTogetherScreen');
        }

        function terminateListenTogether(event) {
            if(event) event.stopPropagation();
            isListenSessionActive = false;
            listenTogetherFriendId = null;
            hideFloatingPlayer();
            setActivePage('chatScreen');
            stopSong();
        }

        function showFloatingPlayer() {
            const player = document.getElementById('floatingPlayer');
            player.classList.add('show');
            updateFloatingPlayer();
        }
        function hideFloatingPlayer() {
            document.getElementById('floatingPlayer').classList.remove('show');
        }
        function updateFloatingPlayer() {
             if (!isListenSessionActive) {
                hideFloatingPlayer();
                return;
            }
            const song = playlist[currentSongIndex];
            document.getElementById('floatingPlayerTitle').textContent = song ? song.title : "暂无歌曲";
            const friendName = listenTogetherFriendId ? (friends.find(f => f.id === listenTogetherFriendId)?.name || '好友') : '...';
            document.getElementById('floatingPlayerSubtitle').textContent = `与 ${friendName} 一起听`;
            const cover = persistentVinylCover || (song ? song.cover : 'https://i.imgur.com/8s15m4g.png');
            document.getElementById('floatingPlayerArt').style.backgroundImage = `url(${cover})`;
        }

        
        function handleListenTogetherKeyPress(event) {
            if (event.key === 'Enter') {
                sendListenTogetherMessage();
            }
        }
        
        // --- 【这是修改后的代码】 ---
async function sendListenTogetherMessage() { // <--- 修复1：在这里加上 async
    const input = document.getElementById('listenTogetherChatInput');
    const message = input.value.trim();
    if(message) {
        // <--- 修复2：在这里加上 await
        const msgData = await saveChatMessage(currentChatFriendId, 'sent', message);
        addMessageToDOM(msgData, friends.find(f=>f.id===currentChatFriendId), 'listenTogetherChatOverlay');
        input.value = '';
    }
}
        
        function toggleListenChat() {
            document.getElementById('listenTogetherChatWrapper').classList.toggle('expanded');
        }

        function openPlaylistModal() {
            updatePlaylistModal();
            document.getElementById('playlistModal').classList.add('show');
            document.getElementById('playlistModal').onclick = (e) => {
                if(e.target.id === 'playlistModal') document.getElementById('playlistModal').classList.remove('show');
            };
        }
        
        function openAddMusicModal() { 
            tempSongFile = null;
            tempLrcFileContent = null;
            document.getElementById('songTitleInput').value = '';
            document.getElementById('songArtistInput').value = '';
            document.getElementById('songFileName').textContent = '未选择文件';
            document.getElementById('lrcFileName').textContent = '未选择文件';
            document.getElementById('addMusicModal').classList.add('show');
        }
        function closeAddMusicModal() { document.getElementById('addMusicModal').classList.remove('show'); }

        function handleSongFileSelect(event) {
            const file = event.target.files[0];
            if (!file) return;
            tempSongFile = file;
            document.getElementById('songFileName').textContent = file.name;
            const nameParts = file.name.replace(/\.[^/.]+$/, "").split(' - ');
            if (nameParts.length === 2) {
                 document.getElementById('songArtistInput').value = nameParts[0].trim();
                 document.getElementById('songTitleInput').value = nameParts[1].trim();
            } else {
                 document.getElementById('songTitleInput').value = nameParts[0].trim();
            }
        }

        function handleLrcFileSelect(event) {
            const file = event.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (e) => {
                tempLrcFileContent = e.target.result;
                document.getElementById('lrcFileName').textContent = file.name;
                const titleMatch = tempLrcFileContent.match(/\[ti:(.*?)\]/);
                const artistMatch = tempLrcFileContent.match(/\[ar:(.*?)\]/);
                if (titleMatch && titleMatch[1]) document.getElementById('songTitleInput').value = titleMatch[1].trim();
                if (artistMatch && artistMatch[1]) document.getElementById('songArtistInput').value = artistMatch[1].trim();
            };
            reader.readAsText(file);
        }
        
        async function confirmAddSong() {
            const title = document.getElementById ('songTitleInput').value.trim();
            const artist = document.getElementById('songArtistInput').value.trim();
            
            if(!title || !artist || !tempSongFile) return showAlert('歌曲名、歌手和歌曲文件为必填项。');
            
            const newSong = { 
                id: generateUniqueId(), 
                title, 
                artist, 
                url: null, 
                cover: 'https://i.imgur.com/8s15m4g.png',
                lrc: tempLrcFileContent || '',
                file: tempSongFile 
            };
            
            playlist.push(newSong);
            await saveData();
            updatePlaylistModal();
            closeAddMusicModal();
            if(currentSongIndex === -1) playSong(playlist.length - 1);
        }

        function updatePlaylistModal() {
            const list = document.getElementById('playlistList');
            document.getElementById('playlistTitle').textContent = `播放列表 (${playlist.length})`;
            list.innerHTML = '';
            playlist.forEach((song, index) => {
                const item = document.createElement('div');
                item.className = 'playlist-item';
                if(index === currentSongIndex) item.classList.add('playing');
                item.innerHTML = `
                    <div class="playlist-item-info" onclick="playSong(${index})">
                        <div class="playlist-item-title">${song.title}</div>
                        <div class="playlist-item-artist">${song.artist}</div>
                    </div>
                    <button class="playlist-delete-btn" onclick="deleteFromPlaylist(event, '${song.id}')">&times;</div>
                `;
                list.appendChild(item);
            });
        }
        
        async function deleteFromPlaylist(event, songId) {
            event.stopPropagation();
            const index = playlist.findIndex(s => s.id === songId);
            if(index > -1) {
                const song = playlist[index];
                if (song.url && song.url.startsWith('blob:')) {
                    URL.revokeObjectURL(song.url);
                    delete songFileCache[song.id];
                }
                playlist.splice(index, 1);

                if (index === currentSongIndex) {
                    if (playlist.length > 0) playSong(index % playlist.length);
                    else stopSong();
                } else if (index < currentSongIndex) {
                    currentSongIndex--;
                }
                await saveData();
                updatePlaylistModal();
            }
        }
        
        function playSong(index) {
            if (index < 0 || index >= playlist.length) return;
            currentSongIndex = index;
            const song = playlist[currentSongIndex];
            
            let songUrl = songFileCache[song.id];
            if (!songUrl && song.file) {
                 songUrl = URL.createObjectURL(song.file);
                 songFileCache[song.id] = songUrl;
                 song.url = songUrl;
            }

            if (!songUrl) {
                console.error("Could not create Blob URL for song:", song.title);
                showAlert('无法播放歌曲，文件可能已损坏或丢失。');
                return;
            }

            audioElement.src = songUrl;
            audioElement.play().catch(e => console.error("音频播放失败:", e));
            updateListenUI();
            updatePlaylistModal();
            updateFloatingPlayer();
            document.getElementById('vinylRecord').classList.add('playing');
            document.getElementById('playPauseBtn').innerHTML = `<svg viewBox="0 0 24 24"><path d="M14 19h4V5h-4v14zm-10 0h4V5H4v14z"/></svg>`;
            parsedLyrics = parseLRC(song.lrc);
        }

        function stopSong() {
            audioElement.pause();
            currentSongIndex = -1;
            document.getElementById('vinylRecord').classList.remove('playing');
            document.getElementById('playPauseBtn').innerHTML = `<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>`;
            document.getElementById('listenSongTitle').textContent = '一起听';
            document.getElementById('listenSongArtist').textContent = '...';
            document.getElementById('albumArt').style.backgroundImage `url(${persistentVinylCover || 'https://i.imgur.com/8s15m4g.png'})`;
            updateFloatingPlayer();
        }

        function togglePlayPause() {
            if(audioElement.paused) {
                if(currentSongIndex === -1 && playlist.length > 0) playSong(0);
                else audioElement.play().catch(e => console.error("音频播放失败:", e));
            } else {
                audioElement.pause();
            }
        }
        
        function nextSong() { if (playlist.length > 0) playSong((currentSongIndex + 1) % playlist.length); }
        function prevSong() { if (playlist.length > 0) playSong((currentSongIndex - 1 + playlist.length) % playlist.length); }
        
        function toggleRepeat() {
             isRepeat = !isRepeat;
             document.getElementById('repeatBtn').style.color = isRepeat ? '#ff6b35' : '#fff';
        }

        function seekSong(value) { audioElement.currentTime = value; }

        function formatTime(seconds) {
            const minutes = Math.floor(seconds / 60);
            const secs = Math.floor(seconds % 60);
            return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        }
        
        function updateListenUI() {
            let title = '一起听', artist = '...', coverUrl = persistentVinylCover || 'https://i.imgur.com/8s15m4g.png';
            if (currentSongIndex > -1) {
                const song = playlist[currentSongIndex];
                title = song.title;
                artist = song.artist;
                coverUrl = persistentVinylCover || song.cover || 'https://i.imgur.com/8s15m4g.png';
            }
            document.getElementById('listenSongTitle').textContent = title;
            document.getElementById('listenSongArtist').textContent = artist;
            document.getElementById('albumArt').style.backgroundImage = `url(${coverUrl})`;
        }
        
        function handleListenBgUpload(event) {
            const file = event.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = async (e) => {
                    customListenBg = e.target.result;
                    applyListenTogetherCustomImages();
                    await saveData();
                };
                reader.readAsDataURL(file);
            }
        }
        
        async function handleVinylImageUpload(event) {
             const file = event.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = async (e) => {
                    const imageUrl = e.target.result;
                    persistentVinylCover = imageUrl;
                    updateListenUI();
                    updateFloatingPlayer();
                    await saveData();
                };
                reader.readAsDataURL(file);
            }
        }

        function applyListenTogetherCustomImages() {
            const bgDiv = document.getElementById('listenBg');
            if(customListenBg) bgDiv.style.backgroundImage = `url(${customListenBg})`;
        }
        
        // 这是修改后的新函数
function parseLRC(lrcText) {
    if (!lrcText || lrcText.trim() === '') return [];
    const lines = lrcText.split('\n');
    const result = [];
    const timeRegex = /\[(\d{2}):(\d{2})[.:](\d{2,3})\]/g;
    // 新增：用于匹配翻译的正则表达式
    const translationRegex = /[（(](?:翻译|译)[:：](.*)[)）]/;

    for (const line of lines) {
        let fullText = line.replace(timeRegex, '').trim();
        let originalText = fullText;
        let translationText = '';

        // 检查并提取翻译
        const translationMatch = fullText.match(translationRegex);
        if (translationMatch && translationMatch[1]) {
            originalText = fullText.replace(translationRegex, '').trim();
            translationText = translationMatch[1].trim();
        }

        let match;
        const timeMatches = [];
        const localTimeRegex = new RegExp(timeRegex.source, 'g');
        while ((match = localTimeRegex.exec(line)) !== null) {
            timeMatches.push(match);
        }

        if (originalText || translationText || timeMatches.length > 0) {
            for (const match of timeMatches) {
                const minutes = parseInt(match[1], 10);
                const seconds = parseInt(match[2], 10);
                const milliseconds = parseInt(match[3].length === 2 ? match[3] + '0' : match[3], 10);
                const time = minutes * 60 + seconds + milliseconds / 1000;
                // 返回一个包含原文和翻译的对象
                result.push({ time, text: originalText || '', translation: translationText });
            }
        }
    }
    return result.sort((a, b) => a.time - b.time);
}

        let lastLyricIndex = -1;
        // 这是修改后的新函数
