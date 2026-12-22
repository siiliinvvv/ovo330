async function deleteGameApiPreset(event, presetId) {
    event.stopPropagation(); // 阻止冒泡，防止触发“选择”事件

    const preset = apiPresets.find(p => p.id === presetId);
    if (!preset) return;

    showConfirm(`确定要删除预设“${preset.name}”吗？`, async (confirmed) => {
        if (!confirmed) return;

        // 1. 从数据库删除
        await dbManager.delete('apiPresets', presetId);

        // 2. 从内存数组中移除
        apiPresets = apiPresets.filter(p => p.id !== presetId);

        // 3. 重新渲染当前列表（不需要关闭弹窗）
        openGameApiPresetSelector(); 
        
        showAlert('预设已删除。');
    });
}
// --- ▲▲▲ 新增结束 ▲▲▲ ---

function applyGamePreset(id) {
    const preset = apiPresets.find(p => p.id === id);
    if (preset) {
        document.getElementById('gameApiUrl').value = preset.apiUrl;
        document.getElementById('gameApiKey').value = preset.apiKey;
        // 如果预设里没有模型名，保持原样或清空，看你需求
    }
    document.getElementById('gameApiPresetSelectModal').classList.remove('show');
}

async function saveGameApiPreset() {
    // 复用全局的 saveApiPreset 逻辑，但要从游戏弹窗的输入框取值
    const url = document.getElementById('gameApiUrl').value;
    const key = document.getElementById('gameApiKey').value;
    
    if(!url || !key) return showToast("内容为空，无法保存");
    
    openNameInputModal('输入预设名称', async (name) => {
        if(!name) return;
        const newPreset = { id: Date.now().toString(), name, apiUrl: url, apiKey: key };
        apiPresets.push(newPreset);
        await dbManager.set('apiPresets', newPreset);
        showToast("预设已保存 (通用)");
    });
}

// --- 游戏中心 API 设置专用函数 ---

// 1. 切换游戏模型下拉菜单
function toggleGameModelDropdown() {
    document.getElementById('gameModelDropdown').classList.toggle('show');
}

// 2. 选中游戏模型
function selectGameModel(modelName) {
    document.getElementById('gameModelName').value = modelName;
    toggleGameModelDropdown();
}

// 3. 游戏专用：拉取模型列表
async function fetchGameModels() {
    // 优先读取输入框里的值
    let apiUrl = document.getElementById('gameApiUrl').value.trim();
    let apiKey = document.getElementById('gameApiKey').value.trim();

    // 如果输入框为空，则尝试使用全局配置（方便用户只改模型而不改Key）
    if (!apiUrl || !apiKey) {
        const globalSettings = await dbManager.get('apiSettings', 'settings');
        if (globalSettings) {
            if (!apiUrl) apiUrl = globalSettings.apiUrl;
            if (!apiKey) apiKey = globalSettings.apiKey;
        }
    }

    if (!apiUrl || !apiKey) return showAlert('请先填写API地址和密钥 (或在主设置中配置)');

    const overlay = document.getElementById('loadingOverlay');
    // 显示加载动画
    overlay.innerHTML = `<div class="loading-spinner" style="border-top-color: #333;"></div><p>正在拉取模型...</p>`;
    overlay.style.backgroundColor = 'rgba(248, 248, 248, 0.8)';
    overlay.style.display = 'flex';
    overlay.style.opacity = '1';

    try {
        const response = await fetch(`${apiUrl}/models`, { headers: { 'Authorization': `Bearer ${apiKey}` } });
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        const data = await response.json();
        
        const dropdown = document.getElementById('gameModelDropdown');
        dropdown.innerHTML = '';
        
        // 填充下拉菜单
        (data.data || []).forEach(model => {
            const option = document.createElement('div');
            option.className = 'model-option';
            option.textContent = model.id;
            // 点击选项时，填入输入框
            option.onclick = () => selectGameModel(model.id);
            dropdown.appendChild(option);
        });
        
        // 自动打开下拉菜单以便选择
        dropdown.classList.add('show');
        showToast(`成功拉取到 ${data.data.length} 个模型`);

    } catch (error) {
        showAlert(`拉取模型失败: ${error.message}`);
    } finally {
        // 隐藏加载动画
        overlay.style.opacity = '0';
        setTimeout(() => {
            overlay.style.display = 'none';
        }, 500);
    }
}

// 点击其他地方关闭下拉菜单 (复用全局逻辑，但在 openGameApiSettings 里绑定事件可能更安全，或者利用冒泡)
// 为了简单，在这个函数里处理点击空白关闭
document.addEventListener('click', (event) => {
    const dropdown = document.getElementById('gameModelDropdown');
    const input = document.getElementById('gameModelName');
    const arrow = input ? input.nextElementSibling : null;
    
    if (dropdown && dropdown.classList.contains('show')) {
        // 如果点击的不是下拉框本身、也不是输入框、也不是箭头
        if (!dropdown.contains(event.target) && event.target !== input && (!arrow || !arrow.contains(event.target))) {
            dropdown.classList.remove('show');
        }
    }
});

// 切换拉黑状态
async function toggleBlockFriend() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;

    const isBlocked = document.getElementById('blockUserToggle').checked;
    friend.isBlocked = isBlocked;

    // 系统提示
    const tipText = isBlocked ? "你已将对方加入黑名单" : "你已把对方放出黑名单";
    await addSystemMessage(tipText);

    await saveData();
    showToast(isBlocked ? "已拉黑" : "已解除拉黑");
    updateBlockedInputUI(); 
}

// 修改 openChatSettings 函数，确保进入设置时开关状态正确
function openChatSettings() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if(friend) {
        document.getElementById('pinChatText').textContent = friend.pinned ? '取消置顶' : '置顶聊天';
        // 核心：回显拉黑状态
        document.getElementById('blockUserToggle').checked = !!friend.isBlocked;
    }
    setActivePage('chatSettingsScreen');
}

// --- 线下模式/拉黑功能 辅助函数 ---

// 触发申请
async function triggerUnblockRequest(friend) {
    const settings = await dbManager.get('apiSettings', 'settings') || {};
    if (!settings.apiKey) return;

    console.log(`[拉黑系统] ${friend.name} 正在尝试发起解除拉黑申请...`);

    const prompt = `你现在是被用户拉黑的状态。你叫"${friend.name}"，性格是"${friend.role}"。
    请写一段话向用户诚恳地申请解除拉黑。你可以道歉、撒娇、解释或者反思。
    要求：语气符合人设，字数在50字以内。只需回复留言内容本身，不要带引号。`;

    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }]
            })
        });
        const data = await response.json();
        const reason = data.choices[0].message.content.trim();

        // 存储申请到内存
        friend.pendingUnblockReason = reason;
        
        // 关键：将申请以系统消息形式存入历史，这样AI能记住自己求过情
        await saveChatMessage(friend.id, 'system', `[系统通知]: ${friend.name} 发来了解除拉黑申请`, '', null, 'system_tip');
        await saveData();

        // 如果用户正好在和这个人聊天，立即弹出
        if (currentChatFriendId === friend.id) {
            showUnblockRequestPopup(friend, reason);
        } else {
            // 否则发送一个顶部通知
            showNotification(friend, "发来了解除拉黑申请");
        }
    } catch (e) { console.error("生成申请失败", e); }
}

// 显示申请弹窗
function showUnblockRequestPopup(friend, reason) {
    // 确保弹窗元素存在
    const modal = document.getElementById('unblockRequestModal');
    if(!modal) return;

    document.getElementById('unblockName').textContent = friend.remark || friend.name;
    document.getElementById('unblockReasonText').textContent = reason;
    const avatarEl = document.getElementById('unblockAvatar');
    
    if (friend.avatarImage) {
        avatarEl.style.backgroundImage = `url(${friend.avatarImage})`;
        avatarEl.textContent = '';
    } else {
        avatarEl.style.backgroundImage = 'none';
        avatarEl.textContent = friend.avatar || friend.name[0];
    }

    modal.classList.add('show');
}

async function handleUnblockDecision(isAgree) {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;

    document.getElementById('unblockRequestModal').classList.remove('show');

    if (isAgree) {
        // 同意
        friend.isBlocked = false;
        await addSystemMessage("你已同意对方的解除拉黑申请");
        await addSystemMessage("你已把对方放出黑名单");
        showToast("已解除拉黑");
        updateBlockedInputUI();
    } else {
        // 拒绝
        await addSystemMessage("你已拒绝对方的解除拉黑申请");
        showToast("已拒绝申请");
    }

    // 清空申请记录
    friend.pendingUnblockReason = null;
    await saveData();
    refreshChatView(); // 刷新界面移除感叹号
}

/**
 * [增强版] 根据拉黑状态更新输入框 UI 及锁定按键
 */
function updateBlockedInputUI() {
    if (!currentChatFriendId) return;

    const friend = friends.find(f => f.id === currentChatFriendId);
    const blockedBar = document.getElementById('blockedBar');
    const messageInput = document.getElementById('messageInput');
    const chatMessages = document.getElementById('chatMessages');
    const sendBtn = document.getElementById('chatInputSendButton');

    // 所有的功能按键
    const voiceBtn = document.getElementById('chatInputVoiceButton');
    const emojiBtn = document.getElementById('chatInputEmojiButton');
    const plusBtn = document.getElementById('chatInputPlusButton');
    const receiveBtn = document.getElementById('chatInputReceiveButton');

    if (!friend || !blockedBar || !messageInput || !chatMessages) return;

    if (friend.isBlocked) {
        // --- 开启拉黑模式 ---
        blockedBar.style.display = 'block'; 
        messageInput.disabled = true;
        messageInput.value = '';
        messageInput.placeholder = '';
        
        // 1. 按钮锁定逻辑
        // 禁用：语音、表情、加号、发送
        voiceBtn.classList.add('btn-disabled');
        emojiBtn.classList.add('btn-disabled');
        plusBtn.classList.add('btn-disabled');
        sendBtn.classList.remove('active'); // 发送按钮如果是激活状态则取消
        
        // 允许：只有“接收消息”按钮保持可用
        receiveBtn.classList.remove('btn-disabled');

        // 2. 布局修正逻辑
        // 默认输入框高度约 65px，拉黑条高度约 40px，所以底部留白增加到 105px
        chatMessages.style.paddingBottom = '105px';
        
        // 强制收起已打开的功能菜单
        hideFunctionMenus();
        
        // 恢复功能键显示（防止发送键卡在那里）
        const leftButtons = document.getElementById('chatDefaultButtons');
        const rightButtons = document.getElementById('chatRightButtons');
        if (leftButtons) { leftButtons.style.transform = ''; leftButtons.style.width = ''; leftButtons.style.opacity = ''; }
        if (rightButtons) { rightButtons.style.transform = ''; rightButtons.style.width = ''; rightButtons.style.opacity = ''; }

    } else {
        // --- 解除拉黑模式 ---
        blockedBar.style.display = 'none';
        messageInput.disabled = false;
        messageInput.placeholder = '输入消息...';
        
        // 恢复所有按钮点击
        voiceBtn.classList.remove('btn-disabled');
        emojiBtn.classList.remove('btn-disabled');
        plusBtn.classList.remove('btn-disabled');
        receiveBtn.classList.remove('btn-disabled');

        // 恢复默认底部留白 (65px)
        chatMessages.style.paddingBottom = '65px';
    }
    
    // 自动滚动到底部，确保看到最新消息
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

/**
 * [新增] 打开心声历史记录页面
 */
function openHeartsVoiceHistory() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;

    // 1. 关闭当前的心声弹窗
    closeHeartsVoiceModal();

    // 2. 切换页面
    setActivePage('heartsVoiceHistoryScreen');

    // 3. 渲染列表
    renderHeartsVoiceHistoryList(friend);
}

/**
 * [替换旧函数] 渲染历史记录列表 (支持多选模式)
 */
function renderHeartsVoiceHistoryList(friend) {
    const container = document.getElementById('heartsVoiceHistoryList');
    container.innerHTML = '';

    const history = friend.heartsVoiceHistory || [];

    if (history.length === 0) {
        container.innerHTML = '<div style="text-align:center; padding:50px; color:#999;">暂无历史记录</div>';
        // 如果没有记录，强制退出选择模式
        if (isHeartsVoiceSelectMode) toggleHeartsVoiceSelectionMode();
        return;
    }

    history.forEach(item => {
        const date = new Date(item.timestamp);
        const timeStr = `${date.getMonth()+1}月${date.getDate()}日 ${date.getHours().toString().padStart(2,'0')}:${date.getMinutes().toString().padStart(2,'0')}`;
        const data = item.data;

        const card = document.createElement('div');
        // 如果被选中，添加 selected 类
        const isSelected = selectedHeartsVoiceIds.has(item.id);
        card.className = `voice-history-card ${isSelected ? 'selected' : ''}`;
        
        // 点击事件：如果是选择模式，切换选中；否则无操作
        card.onclick = () => {
            if (isHeartsVoiceSelectMode) {
                toggleHeartsVoiceItem(item.id);
            }
        };

        card.innerHTML = `
            <!-- 复选框 -->
            <div class="message-checkbox"></div>

            <div class="voice-history-time">
                <span>记录时间</span>
                <span>${timeStr}</span>
            </div>
            
            <div class="voice-history-content">
                <div class="voice-history-item">
                    <span class="voice-history-label">状态：</span>
                    <span class="voice-history-text" style="font-size: 16px; color: #333;">${data.emoji}</span>
                </div>
                <div class="voice-history-item">
                    <span class="voice-history-label">好感：</span>
                    <span class="voice-history-text" style="color: #ff69b4;">${data.favorability}</span>
                </div>
                <div class="voice-history-item">
                    <span class="voice-history-label">着装：</span>
                    <span class="voice-history-text">${data.dressing}</span>
                </div>
                <div class="voice-history-item">
                    <span class="voice-history-label">动作：</span>
                    <span class="voice-history-text">${data.action}</span>
                </div>
                <div class="voice-history-item">
                    <span class="voice-history-label">心声：</span>
                    <span class="voice-history-text" style="color: #555;">“${data.thought}”</span>
                </div>
            </div>
        `;
        container.appendChild(card);
    });
}

/**
 * 启动视频通话（包装器）
 */
function startVideoCallWrapper() {
    startVideoCall();
    hideFunctionMenus();
}

/**
 * 主动发起视频通话
 */
function startVideoCall() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;

    videoCallFriendId = friend.id;
    isVideoCallActive = true;
    
    // 初始化 UI
    setupVideoUI(friend);
    
    // 显示等待状态
    document.getElementById('videoDuration').textContent = "正在等待对方接受邀请...";
    document.getElementById('videoCallLog').innerHTML = '';
    document.getElementById('videoInputArea').style.display = 'none'; // 接通前隐藏输入框
    
    setActivePage('videoCallScreen');

    // 模拟接通
    setTimeout(() => {
        if (isVideoCallActive) {
            document.getElementById('videoDuration').textContent = "00:00";
            callStartTime = new Date();
            videoTimerInterval = setInterval(() => {
                const now = new Date();
                const diff = Math.floor((now - callStartTime) / 1000);
                const minutes = String(Math.floor(diff / 60)).padStart(2, '0');
                const seconds = String(diff % 60).padStart(2, '0');
                document.getElementById('videoDuration').textContent = `${minutes}:${seconds}`;
            }, 1000);
            
            document.getElementById('videoInputArea').style.display = 'flex'; // 显示输入框
            
            // 触发 AI 开场白
            requestAIVideoResponse("(接通了视频通话，正看着镜头)");
        }
    }, 2500);
}

/**
 * 初始化视频 UI (头像、背景)
 */
function setupVideoUI(friend) {
    const friendBg = document.getElementById('videoFriendBg');
    const myPreview = document.getElementById('videoUserPreview');
    const nameEl = document.getElementById('videoFriendName');
    
    nameEl.textContent = friend.remark || friend.name;
    
    // 设置大背景 (对方)
    if (friend.avatarImage) {
        friendBg.style.backgroundImage = `url('${friend.avatarImage}')`;
    } else {
        friendBg.style.backgroundImage = '';
        friendBg.style.backgroundColor = '#333';
    }

    // 设置小窗口 (我) - 使用当前人设头像
    const personaId = friend.activeUserPersonaId || 'default_user';
    const persona = userPersonas.find(p => p.id === personaId) || userProfile;
    
    if (persona.avatarImage) {
        myPreview.style.backgroundImage = `url('${persona.avatarImage}')`;
        myPreview.textContent = '';
    } else {
        myPreview.style.backgroundImage = '';
        myPreview.textContent = '我';
        myPreview.style.color = 'white';
        myPreview.style.display = 'flex';
        myPreview.style.alignItems = 'center';
        myPreview.style.justifyContent = 'center';
    }
}

/**
 * 用户发送视频消息
 */
async function sendUserVideoMessage() {
    const input = document.getElementById('videoUserInput');
    const text = input.value.trim();
    if (!text) return;
    
    // 上屏
    addVideoLogItem({ type: 'dialogue', content: text }, 'user');
    input.value = '';
    
    // 保存记录
    await saveChatMessage(videoCallFriendId, 'sent', text, '', null, 'video_call_dialogue');
    
    // 触发 AI 回复
    requestAIVideoResponse(text);
}

/**
 * [V5 记忆融合 + 人称修正版] 请求 AI 视频回复
 */
async function requestAIVideoResponse(userContent) {
    if (aiReplyingSet.has(videoCallFriendId)) return;
    aiReplyingSet.add(videoCallFriendId);

    const friend = friends.find(f => f.id === videoCallFriendId);
    const settings = await dbManager.get('apiSettings', 'settings');
    
    // 显示"对方正在说话"提示
    const logContainer = document.getElementById('videoCallLog');
    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'video-narration';
    loadingDiv.id = 'videoLoading';
    loadingDiv.textContent = "对方正在看着屏幕...";
    logContainer.appendChild(loadingDiv);
    // 滚动到底部
    logContainer.scrollTop = logContainer.scrollHeight;
    
    try {
        const personaId = friend.activeUserPersonaId || 'default_user';
        const persona = userPersonas.find(p => p.id === personaId) || userProfile;
        
        // --- 【核心修改 1：记忆读取与融合】 ---
        
        // 1. 读取主聊天界面的历史记录 (取最近 50 条)
        const mainChatHistoryRaw = chatHistories[videoCallFriendId] || [];
        // 过滤掉本次通话的记录(避免重复)，只看之前的聊天
        const mainChatHistory = mainChatHistoryRaw
            .filter(m => m.contentType !== 'voice_call_dialogue') 
            .slice(-50) 
            .map(m => {
                const senderName = m.type === 'sent' ? persona.name : friend.name;
                // 使用摘要函数处理图片/语音等内容
                return `[${formatTimestampForAI(m.timestamp)}] ${senderName}: ${summarizeMessageContentForAI(m)}`;
            });

        // 2. 读取本次视频通话的实时记录 (全部读取)
        // 我们直接从 chatHistories 里找类型为 'voice_call_dialogue' 的最新记录
        // 注意：这里我们假设界面上的 log 已经是最新的，直接从 DOM 取更准确实时性
        const currentCallLogs = Array.from(document.querySelectorAll('#videoCallLog .video-bubble, #videoCallLog .video-narration'))
            .map(el => {
                // 排除掉 loading 提示
                if (el.id === 'videoLoading') return null;
                
                const isUser = el.classList.contains('user');
                const isNarration = el.classList.contains('video-narration');
                
                if (isNarration) return `(旁白/动作): ${el.textContent}`;
                return `${isUser ? persona.name : friend.name}: "${el.textContent}"`;
            })
            .filter(Boolean); // 过滤掉 null

        // 3. 合并上下文 (主聊天 + 本次通话)
        // 按照用户设置的记忆条数进行最终截取，但优先保留本次通话内容
        const memoryLimit = window.NoLimit ? window.NoLimit.get('gameMemory', parseInt(settings.memoryMessagesCount) || 20) : (parseInt(settings.memoryMessagesCount) || 20);
        
        // 先把两部分拼起来
        const fullContextArray = [...mainChatHistory, "--- 以下是正在进行的视频通话 ---", ...currentCallLogs];
        
        // 截取最后 N 条作为最终发给 AI 的内容
        // 注意：如果通话记录很长，会挤掉主聊天记录，这是符合逻辑的（当下最重要）
        const finalContext = fullContextArray.slice(-(memoryLimit + 10)).join('\n');

        // --- 【修改结束】 ---

        // 获取当前通话时长
        const callDuration = document.getElementById('videoDuration').textContent;

        // 获取时间信息
        let timeContext = '';
        if (aiTimePerceptionEnabled) {
            const timeInfo = getDetailedTimeInfo();
            timeContext = `当前时间: ${timeInfo.fullDate} ${timeInfo.time} (${timeInfo.timeOfDay})`;
        }

        const prompt = `
【模式】: **视频通话 (Video Call)**
【你的身份】: "${friend.name}" (人设: ${friend.role})
【对话对象】: "${persona.name}" (人设: ${persona.personality || '普通人'})
【通话状态】: 通话中 (已持续 ${callDuration})
${timeContext}

【【【记忆与上下文 (Memory Context)】】】
${finalContext}

【用户刚刚说/做】: "${userContent}"

【【【叙事视角与人称铁律 (Perspective Rules - CRITICAL)】】】
1.  **旁白 (Narration)**: 必须使用**第三人称**描写你的动作/神态。
    -   用 "**他/她**" 指代你自己 (${friend.name})。
    -   用 "**你**" 指代屏幕对面的用户 (${persona.name})。
    -   *正确示例*: "他凑近屏幕看了看你，嘴角微微上扬。"
    -   *错误示例*: "我凑近屏幕看了看..." (禁止用“我”做旁白主语)
2.  **对话 (Dialogue)**: 正常的第一人称口语交流。
    -   *示例*: "你看得清我吗？"

【【【视频演绎要求】】】
1.  **视觉描写**: 多描写透过镜头看到的细节（你的表情、眼神、背景环境、光线）。
2.  **眼神交流**: 经常描写注视镜头（即注视用户）的动作。
3.  **格式**: 返回 JSON 数组，包含 \`dialogue\` 和 \`narration\`。

【JSON格式示例】:
[
  { "type": "narration", "content": "他伸手调整了一下摄像头，昏黄的灯光映在他脸上。" },
  { "type": "dialogue", "content": "喂？听得到吗？" },
  { "type": "narration", "content": "看着屏幕里的你，他的眼神变得温柔起来。" }
]

现在，请生成回复。`;

        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.9
            })
        });

        if (!response.ok) throw new Error("API Error");

        const data = await response.json();
        const contentStr = data.choices[0].message.content;
        
        // 尝试解析 JSON
        let actions = [];
        try {
            const jsonMatch = contentStr.match(/\[[\s\S]*\]/);
            if (jsonMatch) actions = JSON.parse(jsonMatch[0]);
            else throw new Error("Format Error");
        } catch (e) {
            // 兜底：如果不是JSON，就当纯对话
            actions = [{ type: 'dialogue', content: contentStr }];
        }
        
        // 移除 loading
        const loader = document.getElementById('videoLoading');
        if (loader) loader.remove();

        for (const action of actions) {
            await new Promise(r => setTimeout(r, 800)); 
            addVideoLogItem(action, 'ai');
            // 保存记录
            await saveChatMessage(videoCallFriendId, 'received', action.content, '', friend.id, 'voice_call_dialogue');
        }

    } catch (e) {
        console.error(e);
        const loader = document.getElementById('videoLoading');
        if (loader) loader.textContent = "(信号中断...)";
    } finally {
        aiReplyingSet.delete(videoCallFriendId);
    }
}

/**
 * 添加日志项到屏幕
 */
function addVideoLogItem(item, senderType) {
    const container = document.getElementById('videoCallLog');
    const div = document.createElement('div');
    
    if (item.type === 'dialogue') {
        div.className = `video-bubble ${senderType}`;
        div.textContent = item.content;
    } else {
        // 旁白：居中显示
        div.className = 'video-narration';
        div.textContent = item.content.replace(/[()（）]/g, ''); // 去掉括号，因为样式已经区别开了
    }
    
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

/**
 * [修复版] 挂断视频
 */
async function endVideoCall() {
    if (!isVideoCallActive) return;
    
    clearInterval(videoTimerInterval);
    // 获取当前时长，如果获取失败则默认为 00:00
    const durationEl = document.getElementById('videoDuration');
    const duration = durationEl ? durationEl.textContent : "00:00";
    
    const callEndMessage = `视频通话结束，时长 ${duration}`;

    // 【核心修复】使用 'system_tip' 类型，这样就会显示为系统提示，而不是气泡
    await saveChatMessage(videoCallFriendId, 'system', callEndMessage, '', null, 'system_tip');

    isVideoCallActive = false;
    videoCallFriendId = null;
    
    setActivePage('chatScreen');
    
    // 刷新聊天界面，让系统提示显示出来
    if (document.getElementById('chatMessages')) {
        renderInitialMessages();
    }
}

/**
 * 显示视频来电
 */
function showIncomingVideoCall(friendId) {
    const friend = friends.find(f => f.id === friendId);
    if (!friend) return;
    
    incomingVideoData = { friendId };
    
    const bg = document.getElementById('incomingVideoBg');
    const avatar = document.getElementById('incomingVideoAvatar');
    const name = document.getElementById('incomingVideoName');
    
    name.textContent = friend.remark || friend.name;
    
    if (friend.avatarImage) {
        bg.style.backgroundImage = `url('${friend.avatarImage}')`;
        avatar.style.backgroundImage = `url('${friend.avatarImage}')`;
        avatar.textContent = '';
    } else {
        bg.style.backgroundImage = '';
        bg.style.backgroundColor = '#333';
        avatar.style.backgroundImage = '';
        avatar.textContent = friend.avatar || friend.name[0];
    }
    
    setActivePage('incomingVideoCallScreen');
}

function acceptVideoCall() {
    if (!incomingVideoData) return;
    const fid = incomingVideoData.friendId;
    incomingVideoData = null;
    
    // 直接复用发起逻辑，但跳过等待
    videoCallFriendId = fid;
    isVideoCallActive = true;
    const friend = friends.find(f => f.id === fid);
    
    setupVideoUI(friend);
    
    // 立即开始
    document.getElementById('videoDuration').textContent = "00:00";
    callStartTime = new Date();
    videoTimerInterval = setInterval(() => {
        // ... (同上计时逻辑)
        const now = new Date();
        const diff = Math.floor((now - callStartTime) / 1000);
        const minutes = String(Math.floor(diff / 60)).padStart(2, '0');
        const seconds = String(diff % 60).padStart(2, '0');
        document.getElementById('videoDuration').textContent = `${minutes}:${seconds}`;
    }, 1000);
    
    document.getElementById('videoCallLog').innerHTML = '';
    document.getElementById('videoInputArea').style.display = 'flex';
    
    setActivePage('videoCallScreen');
    
    // 让AI先说话
    requestAIVideoResponse("(用户接通了你的视频通话)");
}

function declineVideoCall() {
    if (!incomingVideoData) return;
    const fid = incomingVideoData.friendId;
    incomingVideoData = null;
    
    saveChatMessage(fid, 'system', '你拒绝了视频通话', '', null, 'system_tip');
    setActivePage('chatScreen');
}

// --- 1. 设置与初始化 (修复版：文字改为黑色) ---
function openTurtleSoupSetup() {
    // 渲染好友列表 (单选)
    const list = document.getElementById('soupFriendList');
    list.innerHTML = '';
    
    // 筛选非群聊好友
    const aiFriends = friends.filter(f => !f.isGroup);

    if (aiFriends.length === 0) {
        list.innerHTML = '<div style="text-align:center; padding:20px; color:#999;">暂无好友</div>';
    } else {
        aiFriends.forEach(friend => {
            const item = document.createElement('div');
            item.className = 'multi-select-item';
            // 增加一点内边距和底部线条，更好看
            item.style.cssText = 'padding: 12px 10px; border-bottom: 1px solid #f5f5f5; display: flex; align-items: center;';
            
            // 【核心修复】
            // 1. 去掉了 label 的 style="color:#fff"
            // 2. 加入了 font-size 和 color: #333 (深灰/黑色)
            // 3. (可选) 加入了头像显示，让列表更美观
            
            const avatarHtml = friend.avatarImage 
                ? `<div style="width:32px; height:32px; border-radius:50%; background-image:url('${friend.avatarImage}'); background-size:cover; background-position:center; margin:0 10px;"></div>`
                : `<div style="width:32px; height:32px; border-radius:50%; background:#eee; color:#333; display:flex; align-items:center; justify-content:center; font-size:14px; font-weight:bold; margin:0 10px;">${friend.avatar || friend.name[0]}</div>`;

            item.innerHTML = `
                <input type="radio" name="soupFriend" id="soup-friend-${friend.id}" value="${friend.id}" style="accent-color: #000;">
                ${avatarHtml}
                <label for="soup-friend-${friend.id}" style="color:#333; font-size:15px; font-weight:500; flex:1; cursor:pointer;">${friend.remark || friend.name}</label>
            `;
            
            // 点击整行也能选中
            item.onclick = (e) => {
                // 如果点击的不是input本身，手动触发选中
                if (e.target.tagName !== 'INPUT') {
                    const radio = item.querySelector('input');
                    radio.checked = true;
                }
            };
            
            list.appendChild(item);
        });
    }

    // 默认选项
    selectSoupHost('friend');
    selectSoupSource('random');
    
    document.getElementById('turtleSoupSetupModal').classList.add('show');
}
