function nextRound() {
    // 隐藏票数标记
    document.querySelectorAll('.uc-vote-badge').forEach(el => el.style.display = 'none');
    // 移除选中状态
    document.querySelectorAll('.uc-player-card').forEach(c => c.classList.remove('vote-target'));
    // 移除气泡
    document.querySelectorAll('.uc-bubble').forEach(b => b.classList.remove('show'));
    
    ucState.currentRound++;
    ucState.currentTurnIndex = 0;
    ucState.players.forEach(p => p.description = ""); // 清空上一轮描述记录
    
    startDescriptionPhase();
}

// ===============================================================
// START: 谁是卧底 - 内心独白复盘功能
// ===============================================================

/**
 * [替换旧函数] 游戏结束弹窗 (增加了“查看内心”按钮)
 */
function showGameOverModal(civilianWin) {
    const resultText = civilianWin ? "平民胜利！" : "卧底胜利！";
    const resultColor = civilianWin ? "#ff6b35" : "#ff3b30";
    
    // 创建全屏遮罩
    const modal = document.createElement('div');
    modal.id = 'ucGameOverModal'; // 给个ID方便查找
    modal.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.85);z-index:9999;display:flex;align-items:center;justify-content:center;flex-direction:column;animation:fadeIn 0.5s;";
    
    // 构建 HTML
    modal.innerHTML = `
        <h1 style="color:${resultColor};font-size:40px;margin-bottom:20px;text-shadow:0 2px 10px rgba(0,0,0,0.5);">${resultText}</h1>
        
        <div style="color:#fff;margin-bottom:40px;text-align:center;line-height:1.8;font-size:18px;">
            <div>平民词: <strong>${ucState.civilianWord}</strong></div>
            <div>卧底词: <strong style="color:#ff3b30;">${ucState.spyWord}</strong></div>
        </div>

        <div style="display:flex; flex-direction:column; gap:15px; width:80%; max-width:300px;">
            <!-- 新增：查看内心按钮 -->
            <button id="ucViewThoughtsBtn" style="padding:14px; background:#64a1ff; color:white; border:none; border-radius:30px; font-weight:bold; font-size:16px; cursor:pointer; box-shadow:0 4px 15px rgba(100,161,255,0.4); display:flex; align-items:center; justify-content:center; gap:8px;">
                <i class="ri-mind-map"></i> 查看本局角色内心
            </button>
            
            <!-- 退出按钮 -->
            <button id="ucGameOverBtn" style="padding:14px; background:#fff; color:#333; border:none; border-radius:30px; font-weight:bold; font-size:16px; cursor:pointer; box-shadow:0 4px 15px rgba(255,255,255,0.2);">
                退出游戏
            </button>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // 绑定事件
    document.getElementById('ucGameOverBtn').onclick = () => {
        modal.remove();
        quitUndercoverGame();
    };

    // 绑定新按钮事件
    document.getElementById('ucViewThoughtsBtn').onclick = () => {
        // 不关闭 Modal，只是隐藏它，或者直接跳转，这里选择直接跳转
        // 如果想保留Modal回来时还在，可以只是 modal.style.display='none'
        // 但通常复盘完就直接退出了，所以我们这里可以移除 Modal
        modal.remove();
        openUcInnerThoughts();
    };
}

/**
 * [V4 沉浸式复盘] 打开内心独白页 (逐条反应 + 赛后采访)
 */
async function openUcInnerThoughts() {
    setActivePage('ucInnerThoughtsScreen');
    
    const container = document.getElementById('ucThoughtsContainer');
    // 1. 显示加载动画
    container.innerHTML = `
        <div style="text-align: center; padding: 60px 20px; color: #666;">
            <div class="loading-spinner" style="width: 40px; height: 40px; border: 4px solid #e6eff5; border-top-color: #1890ff; margin: 0 auto 20px;"></div>
            <p style="font-size: 16px; font-weight: bold; color: #333;">正在读取脑电波...</p>
            <p style="font-size: 12px; margin-top: 5px;">AI 正在回放对局并生成内心弹幕</p>
        </div>
    `;

    const settings = await getGameEffectiveSettings();
    if (!settings || !settings.apiUrl) {
        container.innerHTML = '<div style="text-align:center; padding:50px;">API未配置</div>';
        return;
    }

    // 2. 筛选出本局的好友玩家 (排除用户自己和路人NPC)
    const aiFriends = ucState.players.filter(p => p.isAiFriend);

    if (aiFriends.length === 0) {
        container.innerHTML = '<div style="text-align:center; padding:50px; color:#999;">本局没有好友参与，无法生成内心独白。</div>';
        return;
    }

    // 3. 【核心步骤】解析游戏日志，变成结构化数据
    // 我们需要把 DOM 里的日志转成文字列表，发给 AI
    const gameLogLines = getStructuredGameLog();

    container.innerHTML = ''; // 清空加载提示，准备逐个渲染

    // 4. 为每个好友分别生成报告 (串行执行，避免并发过高炸API)
    for (const player of aiFriends) {
        // 先渲染一个占位卡片
        const cardId = `replay-card-${player.id}`;
        const placeholderHTML = `
            <div class="uc-replay-card" id="${cardId}">
                <div class="uc-replay-header">
                    <div class="uc-replay-avatar" style="background-image: url('${player.avatar}')"></div>
                    <div class="uc-replay-role-info">
                        <div class="uc-replay-name">${player.name}</div>
                        <div style="font-size:12px; color:#999;">正在生成内心戏...</div>
                    </div>
                </div>
                <div style="padding:40px; text-align:center;"><div class="loading-spinner" style="width:20px;height:20px;border-width:2px;"></div></div>
            </div>
        `;
        container.insertAdjacentHTML('beforeend', placeholderHTML);

        try {
            // 调用 AI 生成
            const replayData = await generateSinglePlayerReplay(player, gameLogLines, settings);
            // 渲染真实内容替换占位符
            renderSingleReplayCard(cardId, player, replayData);
        } catch (e) {
            console.error(e);
            document.getElementById(cardId).innerHTML = `<div style="padding:20px; text-align:center; color:red;">生成失败: ${e.message}</div>`;
        }
    }
}

/**
 * [辅助] 从 DOM 中提取结构化的游戏日志
 */
function getStructuredGameLog() {
    const logContainer = document.getElementById('ucChatLog');
    const items = Array.from(logContainer.querySelectorAll('.uc-log-item'));
    
    return items.map((item, index) => {
        // 提取纯文本，去除多余空格
        let text = item.innerText.replace(/\n/g, ' ').trim();
        // 标记这是第几条事件
        return `【事件${index+1}】: ${text}`;
    }).join('\n');
}

/**
 * [核心AI] 为单个角色生成复盘数据
 */
async function generateSinglePlayerReplay(player, gameLogText, settings) {
    // 1. 获取人设与关系
    const friendData = player.friendData; 
    const personaId = friendData.activeUserPersonaId || 'default_user';
    const userPersona = userPersonas.find(p => p.id === personaId) || userProfile;

    // 2. 获取最近聊天记录 (用于防认错人)
    const recentChat = (chatHistories[player.id] || []).slice(-20).map(m => 
        `${m.type === 'sent' ? userPersona.name : player.name}: ${m.content.substring(0, 30)}`
    ).join('\n');

    // 3. 识别用户在游戏里的代号
    const userPlayer = ucState.players.find(p => p.isUser);
    const userGameName = `${ucState.players.indexOf(userPlayer) + 1}号(${userProfile.name})`;

    const prompt = `
【任务】: 你是 "${player.name}"。你刚刚结束了一局“谁是卧底”游戏。
你需要**回看**整局游戏的记录，并为你看到的**每一个关键事件**配上一句当时的**内心独白（弹幕）**。最后接受赛后采访。

【你的档案】
- 身份: ${player.name}
- 游戏角色: ${player.role === 'spy' ? '卧底 (且拿到了卧底词)' : '平民'}
- 你的手牌词语: ${player.word}
- 核心人设: ${friendData.role}
- **重要提示**: 游戏记录里的 "${userGameName}" 就是你熟悉的好友 "${userPersona.name}"。

【你们的私聊关系 (参考语气)】:
${recentChat || '无'}

【整局游戏记录 (按时间顺序)】:
${gameLogText}

【生成要求 (必须严格遵守)】:
1.  **【全程反应】**: 请挑选游戏记录中 **6到10个** 关键节点（例如：听到别人的描述、自己发言时、投票时、有人出局时、游戏结束时），生成你当时的内心想法。
2.  **【人设一致】**: 
    - 如果你是**卧底**：心理活动应包含心虚、伪装、分析局势、或者“哈哈骗过他们了”的得意。
    - 如果你是**平民**：心理活动应包含困惑、推理、怀疑某人、或者“完了我被冤枉了”的焦急。
    - 语气必须符合你的性格（傲娇/腹黑/呆萌等）。
3.  **【识别用户】**: 当事件涉及 "${userGameName}" 时，你的心理活动要体现出你们是熟人。例如：“${userPersona.name}这家伙在胡说什么呢”、“果然还是你懂我”。

【输出格式铁律】:
返回一个纯净的 JSON 对象，包含两个字段：
1.  \`timeline\`: 数组。每个对象包含 \`event\` (原文事件) 和 \`thought\` (你的内心独白)。
2.  \`interview\`: 字符串。赛后采访，总结这局的感受。

【JSON示例】:
{
  "timeline": [
    { "event": "【事件2】: 1号(我) 说: 是圆的", "thought": "嗯？圆的？我的词是方的啊...难道他是卧底？还是我想多了？" },
    { "event": "【事件5】: 3号 投给了 你", "thought": "喂！3号你干嘛投我！${userPersona.name}你居然不帮我说话！气死我了！" }
  ],
  "interview": "这局太惊险了！我全程都在装傻，还好最后赢了。下次我一定要当平民，当卧底心跳太快了！"
}
`;

    const response = await fetch(`${settings.apiUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: settings.modelName, messages: [{ role: 'user', content: prompt }], temperature: 1.0 })
    });
    
    const data = await response.json();
    const jsonMatch = data.choices[0].message.content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("解析失败");
    
    return JSON.parse(jsonMatch[0]);
}

/**
 * [渲染] 将单个角色的复盘数据渲染进卡片
 */
function renderSingleReplayCard(cardId, player, data) {
    const card = document.getElementById(cardId);
    if (!card) return;

    const roleClass = player.role === 'spy' ? 'spy' : 'civilian';
    const roleText = player.role === 'spy' ? '卧底' : '平民';

    let timelineHtml = data.timeline.map(item => `
        <div class="uc-timeline-item">
            <div class="uc-timeline-dot"></div>
            <div class="uc-event-box">
                <span class="uc-event-tag">场景:</span> ${item.event.replace(/^【事件\d+】:\s*/, '')}
            </div>
            <div class="uc-thought-bubble">
                ${item.thought}
            </div>
        </div>
    `).join('');

    card.innerHTML = `
        <div class="uc-replay-header">
            <div class="uc-replay-avatar" style="background-image: url('${player.avatar}')"></div>
            <div class="uc-replay-role-info">
                <div style="display:flex; align-items:center;">
                    <span class="uc-replay-name">${player.name}</span>
                    <span class="uc-replay-identity ${roleClass}">${roleText}</span>
                </div>
                <div style="font-size:12px; color:#999; margin-top:4px;">持词: <strong>${player.word}</strong></div>
            </div>
        </div>
        
        <div class="uc-timeline">
            ${timelineHtml}
        </div>
        
        <div class="uc-interview-section">
            <div class="uc-interview-title">局后</div>
            <div class="uc-interview-content">
                “${data.interview}”
            </div>
        </div>
    `;
}

/**
 * [渲染函数] 将内心独白数据渲染成卡片
 */
function renderUcThoughts(dataArray) {
    const container = document.getElementById('ucThoughtsContainer');
    container.innerHTML = '';

    // 顶部加个大标题
    container.innerHTML += `
        <div style="text-align:center; margin-bottom:20px;">
            <div style="font-size:24px; font-weight:800; color:#333;">🕵️‍♂️ 赛后采访间</div>
            <div style="font-size:12px; color:#999; margin-top:5px;">看看TA们刚才都在想什么</div>
        </div>
    `;

    dataArray.forEach((item, index) => {
        // 找到对应的玩家数据以获取头像
        const player = ucState.players.find(p => p.name === item.name);
        if (!player) return;

        // 样式处理
        const roleTagClass = player.role === 'spy' ? 'spy' : 'civilian';
        const roleTagName = player.role === 'spy' ? '卧底' : '平民';
        
        // 头像处理
        let avatarHtml = '';
        if (player.isImage) {
            avatarHtml = `<div class="uc-thought-avatar" style="background-image: url('${player.avatar}')"></div>`;
        } else {
            avatarHtml = `<div class="uc-thought-avatar" style="background-color: #333; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: bold;">${player.avatar}</div>`;
        }

        // 延迟动画
        const delay = index * 0.1; 
        
        const card = document.createElement('div');
        card.className = 'uc-thought-card';
        card.style.animationDelay = `${delay}s`;
        
        // 自动替换文本中的引用部分为高亮样式 (如果AI没有按格式返回HTML标签)
        let content = item.thought;
        // 简单的正则，把 "当...时" 或者 "听到..." 稍微高亮一下（可选优化）
        
        card.innerHTML = `
            <div class="uc-thought-header">
                ${avatarHtml}
                <div class="uc-thought-info">
                    <div class="uc-thought-name">${item.name}</div>
                    <span class="uc-role-tag ${roleTagClass}">${roleTagName} (词: ${player.word})</span>
                </div>
            </div>
            <div class="uc-thought-content">
                ${content}
            </div>
        `;
        
        container.appendChild(card);
    });

    // 底部添加返回按钮
    container.innerHTML += `
        <div style="margin-top: 30px; text-align: center; padding-bottom: 30px;">
            <button onclick="backToUcGameResult()" style="background: transparent; color: #999; border: 1px solid #ddd; padding: 8px 20px; border-radius: 20px; font-size: 14px; cursor: pointer;">返回结算页</button>
        </div>
    `;
}

/**
 * [修复] 从内心独白页返回
 */
function backToUcGameResult() {
    // 直接调用退出游戏逻辑，返回游戏中心
    quitUndercoverGame();
}

/**
 * [确保存在] 退出游戏并返回游戏中心
 */
function quitUndercoverGame() {
    // 1. 清理可能存在的弹窗
    const gameOverModal = document.getElementById('ucGameOverModal');
    if (gameOverModal) gameOverModal.remove();

    // 2. 跳转回游戏中心
    setActivePage('gamesApp');
    
    // 3. 强制隐藏悬浮球 (防止状态更新滞后)
    // 注意：setActivePage 内部也会调用 updateGameFloatBallVisibility，这里是双重保险
    updateGameFloatBallVisibility(); 
}

// ===============================================================
// END: 谁是卧底 - 内心独白复盘功能
// ===============================================================

// --- 辅助函数 ---

// 游戏日志
function addUcLog(name, text, type = 'normal') {
    const log = document.getElementById('ucChatLog');
    const div = document.createElement('div');
    div.className = 'uc-log-item';
    
    if (type === 'sys') {
        div.innerHTML = `<div class="uc-log-sys">${text}</div>`;
  } else {
        // 【修改】强制所有人的名字都是黑色
        const nameColor = '#000000'; 
        div.innerHTML = `<span class="name" style="color:${nameColor}; font-weight: bold;">${name}:</span> <span>${text}</span>`;
    }
    
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
}

// 修改 showUcBubble 函数
function showUcBubble(index, text) {
    document.querySelectorAll('.uc-bubble').forEach(b => b.classList.remove('show'));
    
    const bubble = document.getElementById(`uc-bubble-${index}`);
    if (bubble) {
        bubble.textContent = text;
        bubble.classList.add('show');
        
        // 推理环节字多，稍微留久一点 (5秒)，描述环节 3.5秒
        const delay = ucState.phase === 'reasoning' ? 10000 : 8000;
        
        setTimeout(() => bubble.classList.remove('show'), delay);
    }
}

// 更新中间状态文字
function updateUcStatus(type, text = "") {
    const badge = document.getElementById('ucStatusBadge');
    const content = document.getElementById('ucStatusContent');
    const icon = badge.querySelector('i');
    
    if (type === 'wait') {
        badge.style.display = 'none';
    } else {
        badge.style.display = 'inline-block';
        content.textContent = text;
        if (type === 'loading') icon.className = 'ri-loader-4-line fa-spin';
        else icon.className = 'ri-information-line';
    }
}

// ===============================================================
// END: 谁是卧底游戏逻辑
// ===============================================================

/**
 * 显示投票标记
 * @param {number} fromIndex - 投票人的索引（0-based）
 * @param {number} toIndex - 被投票人的索引（0-based）
 */
function showUcVotingMark(fromIndex, toIndex) {
    const targetCard = document.getElementById(`uc-player-${toIndex}`);
    if (!targetCard) return;

    // 1. 检查是否已经有容器，没有就创建
    let marksContainer = targetCard.querySelector('.uc-vote-marks-container');
    if (!marksContainer) {
        marksContainer = document.createElement('div');
        marksContainer.className = 'uc-vote-marks-container';
        targetCard.appendChild(marksContainer);
    }

    // 2. 创建号码标
    const tag = document.createElement('div');
    tag.className = 'uc-vote-tag';
    tag.textContent = `${fromIndex + 1}号`; // 显示 "1号", "2号"
    
    marksContainer.appendChild(tag);
}

// [新增] 启动推理/辩论环节
async function startReasoningPhase() {
    ucState.phase = 'reasoning';
    ucState.currentTurnIndex = 0; // 重置轮次索引，从第一个人开始发言
    
    addUcLog('系统', `=== 描述结束，进入推理辩论环节 ===`, 'sys');
    document.getElementById('ucRoundInfo').textContent = `第 ${ucState.currentRound} 轮推理`;

    // 隐藏投票区域，确保显示输入/等待区域
    const voteArea = document.getElementById('ucVoteArea');
    if (voteArea) voteArea.style.display = 'none';

    // 开始推理轮次流转
    processNextTurn();
}

/**
 * [V8 最终完美版] AI 推理/辩论核心逻辑
 * 包含：时序感知、防自爆、防复读、好友滤镜、以及错误弹窗机制。
 */
async function aiUcReasoning(player) {
    const settings = await getGameEffectiveSettings();
    if (!settings.apiUrl) {
        handleAiSpeakResult(player, "我再观察一下局势。");
        return;
    }

    // 1. 获取坐标与时序
    const myIdx = ucState.players.indexOf(player);
    const mySeatNum = myIdx + 1;
    
    const descriptionsList = ucState.players
        .filter(p => !p.isDead && p.description) 
        .map(p => `[${ucState.players.indexOf(p) + 1}号 ${p.name}]: "${p.description}"`)
        .join('\n');

    // 获取本轮已经发言的人
    const prevSpeakers = ucState.players.slice(0, ucState.currentTurnIndex).filter(p => !p.isDead);
    let reasoningHistory = "";
    let isFirstSpeaker = (prevSpeakers.length === 0);

    if (isFirstSpeaker) {
        reasoningHistory = "(你是本轮第一个发言的人，还没有人进行推理。)";
    } else {
        reasoningHistory = prevSpeakers.map(p => 
            `[${ucState.players.indexOf(p)+1}号 ${p.name} 推理说]: "${p.currentReasoning || ''}"`
        ).join('\n');
    }

    const fullGameLog = getFullGameLogContext();

    // 2. 动态分配人设
    let possiblePersonas = [];
    if (isFirstSpeaker) {
        possiblePersonas = [
            { type: "逻辑分析师", instruction: "分析场上所有人的【描述】，指出谁的描述最模糊或最有嫌疑。" },
            { type: "直觉流", instruction: "凭直觉选一个描述让你觉得不舒服的人进行攻击。" },
            { type: "搅局者", instruction: "故意把水搅浑，随便抛出一个嫌疑人让大家讨论。" }
        ];
    } else {
        possiblePersonas = [
            { type: "逻辑分析师", instruction: "无视前面的发言，坚持通过分析【描述】来找卧底。" },
            { type: "跟风者", instruction: "觉得前面某个人说得很有道理，表示赞同并附和他的观点。" },
            { type: "反驳者", instruction: "听了前面的发言，觉得有人在乱踩，站出来反驳他。" },
            { type: "和事佬", instruction: "觉得现在的火药味太重或者是大家都在乱猜，建议再听听。" }
        ];
    }
    let currentPersona = possiblePersonas[Math.floor(Math.random() * possiblePersonas.length)];
    
    // 卧底策略
    if (player.role === 'spy') {
        if (!isFirstSpeaker && Math.random() > 0.4) {
            currentPersona = { type: "伪装跟风", instruction: "为了不暴露自己，顺着前面看起来最像好人的发言，踩一脚被怀疑的人。" };
        } else {
             currentPersona = { type: "带节奏", instruction: "试图把嫌疑引向一个描述比较模糊的平民。" };
        }
    }

    // 3. 关系上下文
    const userIdx = ucState.players.findIndex(p => p.isUser);
    const userSeatNum = userIdx + 1;
    
    let relationshipContext = "";
    if (player.isAiFriend) {
        const personaId = player.friendData.activeUserPersonaId || 'default_user';
        const persona = userPersonas.find(p => p.id === personaId) || userProfile;
        relationshipContext = `
        【社交关系：熟人局】
        - **${userSeatNum}号玩家** 是你的好友 "${persona.name}"。
        - **指令**：对他说话语气要自然、熟络（可调侃、可护短）。不要像陌生人一样公事公办。`;
    } else {
        relationshipContext = `你跟${userSeatNum}号(用户)不熟。`;
    }

    // 4. 构建 Prompt
    const prompt = `
【游戏】: 谁是卧底 (推理辩论环节)
【你的身份】: **${mySeatNum}号** (${player.name})。
【你的底牌】: ${player.role === 'spy' ? '卧底 (词:'+player.word+')' : '平民 (词:'+player.word+')'}。

【环节说明】
这是推理环节。你需要根据【描述记录】和【刚才其他人的发言】，发表你的看法。

【线索 1：所有人的词语描述】
${descriptionsList}

【线索 2：刚才发生的事情 (本轮推理记录)】
${reasoningHistory}

【你的本轮人设】: **${currentPersona.type}** (${currentPersona.instruction})

${relationshipContext}

【【【逻辑铁律 (违反必死)】】】
1.  **【时序认知】**: 你只能回应【线索2】里已经发言的人。**严禁**回应还没说话的人！
2.  **【自我认知】**: 严禁怀疑你自己（${mySeatNum}号）！
3.  **【拒绝复读】**: 禁止使用“敷衍”、“笼统”这两个词。用语要口语化。

【任务】: 输出一句推理发言（30字以内）。`;

    // 5. 执行请求与错误处理
    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: settings.modelName, messages: [{ role: 'user', content: prompt }], temperature: 1.0 }) 
        });
        
        const data = await response.json();
        let content = data.choices[0].message.content.trim().replace(/^["“”]|["“”]$/g, '');
        
        if (content.includes(`${mySeatNum}号`)) {
             // 简单的防自爆过滤，如果AI真的脑抽了
        }

        handleAiSpeakResult(player, content);

    } catch (e) {
        console.error("AI推理失败", e);
        // 【核心】：恢复报错弹窗
        await handleGameApiError(
            e,
            () => aiUcReasoning(player), // 重试
            () => handleAiSpeakResult(player, "（挠头）感觉这局有点难啊...") // 跳过
        );
    }
}

/**
 * [新增] 获取游戏全局历史记录
 * 读取底部日志区的所有文本，包括系统提示、玩家发言、投票记录、出局信息。
 */
function getFullGameLogContext() {
    const logContainer = document.getElementById('ucChatLog');
    if (!logContainer) return "暂无游戏记录。";
    
    // 提取所有日志项的文本，并用换行符连接
    // 过滤掉空的或者无关的行
    const logs = Array.from(logContainer.querySelectorAll('.uc-log-item'))
        .map(item => item.innerText.replace(/\n/g, ' ')) // 把单条日志内的换行去掉，保持整洁
        .join('\n');
        
    return logs || "游戏刚开始。";
}

/**
 * [新增] 用户点击弃票
 */
function handleUserAbstain() {
    if (ucState.phase !== 'voting') return;
    if (ucState.userHasVoted) return showToast("你已经投过票了");

    ucState.userHasVoted = true;
    
    // 记录日志
    const userIndex = ucState.players.findIndex(p => p.isUser);
    addUcLog(`${userIndex + 1}号(我)`, `弃票`, 'normal');
    
    // 视觉反馈：隐藏投票提示
    document.getElementById('ucVoteArea').innerHTML = `<span style="color:#999">你已弃票</span>`;
    
    // 检查是否结算
    checkVotingComplete();
}

/**
 * [V2 暂停等待版] 游戏专用错误处理函数
 * 特性：它会返回一个 Promise，只有用户点击按钮后才会 resolve，从而暂停游戏流程
 */
function handleGameApiError(error, retryFn, fallbackFn) {
    return new Promise((resolve) => {
        const errorMsg = `API 请求失败！\n\n【详细报错】:\n${error.message}\n\n点击“重回”将重新发起请求；\n点击“跳过”将使用默认回复继续游戏。`;
        
        // 1. 修改按钮文字
        const confirmBtn = document.getElementById('confirmOkBtn');
        const cancelBtn = document.getElementById('confirmCancelBtn');
        const originalConfirmText = confirmBtn.textContent;
        const originalCancelText = cancelBtn.textContent;
        
        confirmBtn.textContent = "重回 (Retry)";
        cancelBtn.textContent = "跳过 (Skip)";
        confirmBtn.style.backgroundColor = "#ff6b35"; 

        // 2. 调用通用确认弹窗
        showConfirm(errorMsg, async (isRetry) => {
            // 3. 恢复按钮文字和样式
            confirmBtn.textContent = originalConfirmText;
            cancelBtn.textContent = originalCancelText;
            confirmBtn.style.backgroundColor = ""; 

            if (isRetry) {
                // 用户点击重回 -> 等待重试函数执行完毕
                showToast("正在重新请求...");
                try {
                    await retryFn(); 
                } catch (e) {
                    console.error("重试依然失败", e);
                }
                resolve(); // 解除暂停
            } else {
                // 用户点击跳过 -> 执行兜底
                if (fallbackFn) fallbackFn();
                resolve(); // 解除暂停
            }
        });
    });
}

/**
 * [辅助函数] 执行具体的投票动作 (增加票数、更新UI、写日志)
 */
function performVoteAction(aiPlayer, targetIndex) {
    // 1. 找到投票者和被投票者
    const aiRealIndex = ucState.players.findIndex(p => p.id === aiPlayer.id);
    const targetName = ucState.players[targetIndex].name;

    // 2. 增加票数
    ucState.players[targetIndex].voteCount++;

    // 3. 界面显示红色标记
    showUcVotingMark(aiRealIndex, targetIndex);

    // 4. 写入底部日志
    addUcLog(`${aiRealIndex + 1}号(${aiPlayer.name})`, `投给了 ${targetIndex + 1}号(${targetName})`, 'normal');
}

// --- 游戏API设置相关函数 ---

function openGameApiSettings() {
    // 填充当前值
    document.getElementById('gameApiUrl').value = gameApiSettings.apiUrl || '';
    document.getElementById('gameApiKey').value = gameApiSettings.apiKey || '';
    document.getElementById('gameModelName').value = gameApiSettings.modelName || '';
    document.getElementById('gameFloatBallToggle').checked = isGameFloatBallEnabled;
    
    document.getElementById('gameApiSettingsModal').classList.add('show');
}

async function saveGameApiSettings() {
    gameApiSettings.apiUrl = document.getElementById('gameApiUrl').value.trim();
    gameApiSettings.apiKey = document.getElementById('gameApiKey').value.trim();
    gameApiSettings.modelName = document.getElementById('gameModelName').value.trim();
    gameApiSettings.floatBallEnabled = isGameFloatBallEnabled;
    gameApiSettings.id = 'settings'; // 必须有ID

    // 需要在 dbManager.stores 里加上 'gameApiSettings' 这个表名！
    // 同时也需要你去 dbManager.init() 里加上创建这个表的逻辑，或者直接复用 appSettings 表存不同ID。
    // 为了简单，建议直接用 dbManager.set('appSettings', {id: 'gameSettings', ...gameApiSettings}) 另存一条。
    // 这里我们用专门的表更清晰：请记得去 dbManager 的 stores 数组里加 'gameApiSettings'。
    
    await dbManager.set('gameApiSettings', gameApiSettings);
    
    document.getElementById('gameApiSettingsModal').classList.remove('show');
    updateGameFloatBallVisibility(); // 立即刷新悬浮球状态
    showToast("游戏配置已更新");
}

function toggleGameFloatBall() {
    isGameFloatBallEnabled = document.getElementById('gameFloatBallToggle').checked;
}

// [修正版] 检查当前页面是否应该显示悬浮球
function updateGameFloatBallVisibility() {
    // 获取当前激活的页面ID
    const activePage = document.querySelector('.page.active');
    const activePageId = activePage ? activePage.id : '';
    
    // 定义哪些页面是游戏页面 (在这里加入了 'ucInnerThoughtsScreen')
    const gamePages = ['charadesGameScreen', 'undercoverGameScreen', 'ucInnerThoughtsScreen', 'turtleSoupGameScreen', 'truthDareGameScreen'];
    
    const ball = document.getElementById('gameFloatBall');
    if (!ball) return;

    if (isGameFloatBallEnabled && gamePages.includes(activePageId)) {
        ball.style.display = 'flex';
    } else {
        ball.style.display = 'none';
    }
}

// 获取最终使用的 API 配置 (游戏时调用此函数获取配置)
async function getGameEffectiveSettings() {
    const mainSettings = await dbManager.get('apiSettings', 'settings');
    
    // 如果游戏配置了，就用游戏的，否则用全局的
    return {
        apiUrl: gameApiSettings.apiUrl || mainSettings.apiUrl,
        apiKey: gameApiSettings.apiKey || mainSettings.apiKey,
        modelName: gameApiSettings.modelName || mainSettings.modelName
    };
}

// --- ▼▼▼ 请用这段新代码，完整替换旧的 openGameApiPresetSelector 函数 ▼▼▼ ---

function openGameApiPresetSelector() {
    const list = document.getElementById('gameApiPresetListContainer');
    if (!list) return; // 安全检查

    list.innerHTML = '';
    
    // 使用全局的 apiPresets 变量
    if (apiPresets.length === 0) {
        list.innerHTML = '<div style="padding:20px;text-align:center;color:#999">暂无预设</div>';
    } else {
        apiPresets.forEach(preset => {
            const item = document.createElement('div');
            item.className = 'friend-item'; // 复用通用列表样式
            
            // 【核心修改】加入了右侧的删除按钮 span
            item.innerHTML = `
                <div class="friend-info" onclick="applyGamePreset('${preset.id}')" style="flex:1; cursor:pointer;">
                    <div class="friend-name">${preset.name}</div>
                </div>
                <span class="delete-btn" title="删除预设" style="font-size: 20px; padding: 5px 10px; cursor: pointer;" onclick="deleteGameApiPreset(event, '${preset.id}')">
                    ✕
                </span>
            `;
            list.appendChild(item);
        });
    }
    document.getElementById('gameApiPresetSelectModal').classList.add('show');
}

// --- ▲▲▲ 替换结束 ▲▲▲ ---


// --- ▼▼▼ 请将这个【全新】的删除函数粘贴到脚本末尾 ▼▼▼ ---

/**
 * 删除游戏API预设
 * @param {Event} event - 点击事件
 * @param {string} presetId - 预设ID
 */
