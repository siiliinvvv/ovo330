function handleXhsAvatarClick(event, id, name, avatarUrl) {
    event.stopPropagation(); // 防止触发帖子的点击事件

    // 1. 如果点的是自己 -> 去"我"的页面
    if (id === userProfile.id) {
        const meTab = document.querySelector('.xhs-tab[onclick*="me"]');
        if (meTab) switchXhsTab('me', meTab);
        return;
    }

    // 2. 如果点的是已添加的好友 -> 正常打开
    const friend = friends.find(f => f.id === id);
    if (friend) {
        openXhsCharacterProfile(id);
    } else {
        // 3. 如果是路人NPC -> 临时捏造一个身份
        // 如果没有ID，就用名字生成一个临时的
        const npcId = id || `npc_${name}_${Date.now()}`;
        
        tempNpcData = {
            id: npcId,
            name: name,
            avatarImage: avatarUrl || '',
            avatar: name[0],
            // 给AI一个指令，让它根据名字瞎编性格
            role: `小红书网友 "${name}"，性格请根据名字和发帖风格自由推断。`, 
            isNpc: true,
            profileContentCache: null // 没缓存，需要现生成
        };
        
        // 带着这个NPC的ID去打开主页
        openXhsCharacterProfile(npcId);
    }
}

/**
 * 【新增】帖子详情页的智能返回函数
 */
function backFromXhsDetail() {
    if (lastXhsPageId === 'xhsCharacterProfileView') {
        // 如果是从角色主页进来的，就回角色主页
        setActivePage('xhsCharacterProfileView');
    } else if (lastXhsPageId === 'xhsTrendDetailView') {
        // 如果是从热搜详情进来的，就回热搜详情
        setActivePage('xhsTrendDetailView');
    } else {
        // 其他情况（默认），回小红书首页
        backToXhsTimeline();
    }
}

/**
 * [V4 最终版] 生成私信：全员陌生人 + 隐私隔离 + 环境感知 + 八卦机制
 */
async function generateXhsDMs(isForceRefresh = false) {
    const btn = document.querySelector('.nav-right-actions button'); 
    const refreshIcon = document.querySelector('#xhsMessagesView .nav-right-actions i');

    if (btn && btn.classList.contains('loading')) return; 

    if (isForceRefresh) {
        showToast("正在接收海量私信...");
        if (btn) btn.classList.add('loading');
        if (refreshIcon) refreshIcon.classList.add('rotate-anim');
    }

    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey) {
        if (btn) btn.classList.remove('loading');
        if (refreshIcon) refreshIcon.classList.remove('rotate-anim');
        return showAlert("请先配置API信息。");
    }

    // --- 1. 构建公开情报 (隐私隔离) ---
    // 只提供你在小红书上公开显示的信息，防止AI读取你的私密设定
    const publicProfile = {
        name: xhsProfileData.name || userProfile.name,
        handle: xhsProfileData.handle,
        bio: xhsProfileData.bio || "暂无简介",
        followers: xhsProfileData.followers || 0,
        following: xhsProfileData.following || 0
    };

    // --- 2. 获取你的动态 (环境感知) ---
    // 读取用户最近发布的3条帖子，让陌生人有话可说（夸赞或喷你的观点）
    const myRecentPosts = xhsPosts
        .filter(p => p.authorId === userProfile.id)
        .slice(0, 3)
        .map(p => `"${p.content.substring(0, 30)}..."`)
        .join('; ');

    // --- 3. 获取八卦对象 (绯闻机制) ---
    // 告诉AI你认识哪些角色，让路人来问八卦
    const knownCharacters = friends
        .filter(f => xhsSettings.activeAiIds.includes(f.id))
        .map(f => f.name)
        .slice(0, 5) // 最多取前5个，防止token过多
        .join('、');

    // --- 4. 获取世界观 ---
    const worldviewId = xhsSettings.recommendedWorldviewId;
    const worldview = worldviews.find(w => w.id === worldviewId) || worldviews[0];

    // --- 5. 获取自定义温度 ---
    const customTemp = parseFloat(settings.apiTemperature) || 1.1;

    // 6. 构建 Prompt
    const prompt = `
【任务】: 你是一个极其真实的社交小红书后台模拟器。请根据以下公开信息，模拟 **15条** 来自**不同陌生网友**的私信。

【当前环境 (世界观)】:
${worldview.name}: ${worldview.description}

【用户公开档案 (被私信的人)】:
- 昵称: ${publicProfile.name}
- ID: ${publicProfile.handle}
- 简介: "${publicProfile.bio}"
- 粉丝数: ${publicProfile.followers}
- 最近发帖: ${myRecentPosts || '无'}
- 疑似关联人物 (绯闻对象): ${knownCharacters || '无'}

// ... (保留上面的部分) ...

【生成要求 (必须严格遵守)】:
1.  **【全员陌生人】**: 发送者必须是完全不认识的网友。
2.  **【【【世界观融合铁律 (最高优先级)】】】**: 
    - 你的所有私信内容、路人身份和说话方式，**必须**深度结合当前的【世界观设定】。
3.  **【语气比例控制 】**: 请严格按照以下比例生成内容：
    -   **40% [友好夸夸]**: 真诚地夸赞用户的简介、头像或之前的帖子，或者表达对大神的崇拜。
    -   **40% [正常交流]**: 礼貌的吃瓜八卦（询问绯闻）、正常的咨询问题、或者分享一个与世界观相关的小道消息。
    -   **10% [奇怪路人/广告]**: 发错消息的、发谜语的、借钱的、或者符合世界观的广告（如：卖飞剑/卖义体）。
    -   **10%  [负面情绪]**: 可以是杠精或发泄情绪，**不要太多**。
4.  **【隐私铁律】**: 陌生人**绝对不知道**用户的真实性格、秘密或私下设定。他们只能根据【公开档案】和【最近发帖】来评判用户。

【输出格式铁律】:
返回一个纯净的 JSON 数组 \`[]\`，包含 **15个** 对象。每个对象格式如下：
{
  "name": "网名 (风格要多样: 不要有emoji的/乱码的/非主流的/正经的)",
  "handle": "ID (如 @momo_123)",
  "time": "时间 (如 1m, 2h, 5d)",
  "history": [
    // 只能包含对方发送的内容！模拟对方连发几条的情况。
    {"content": "对方的第一句话"},
    {"content": "对方的第二句话 (可选)"} 
  ]
}
`;

    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: customTemp // 使用自定义温度
            })
        });

        const data = await response.json();
        const contentStr = data.choices[0].message.content;
        const jsonMatch = contentStr.match(/\[[\s\S]*\]/);
        
        if (!jsonMatch) throw new Error("AI返回格式错误");
        
        const generatedList = JSON.parse(jsonMatch[0]);

        // 7. 数据后处理
        const newDMs = generatedList.map((item, index) => {
            // 【修改点】从“谁是卧底”名字库里随机取一个名字
            // 如果库里没名字(防止报错)，就用AI生成的兜底
            const netName = (typeof UC_NPC_NAMES !== 'undefined' && UC_NPC_NAMES.length > 0)
                ? UC_NPC_NAMES[Math.floor(Math.random() * UC_NPC_NAMES.length)]
                : item.name;

            const avatarUrl = passerbyAvatarUrls[Math.floor(Math.random() * passerbyAvatarUrls.length)];

            // 强制清洗数据：确保全是未读，全是对方发的
            let cleanHistory = [];
            if (item.history && Array.isArray(item.history)) {
                cleanHistory = item.history.map(h => ({
                    isMe: false, // 强制标记为对方
                    content: h.content || h 
                }));
            } else {
                cleanHistory = [{ isMe: false, content: "..." }];
            }

            const lastMsgContent = cleanHistory.length > 0 ? cleanHistory[cleanHistory.length - 1].content : "发来一条私信";

            return {
                id: `dm_stranger_${Date.now()}_${index}`,
                name: netName, // <--- 关键修改：这里使用了库里的名字
                handle: item.handle || `@user_${Math.floor(Math.random()*9999)}`,
                avatar: avatarUrl,
                lastMessage: lastMsgContent,
                time: item.time,
                isUnread: true,
                history: cleanHistory
            };
        });

        // 8. 排序 (让新的在上面) 和 保存
        // 这里直接覆盖旧列表，实现“刷新”效果
        currentXhsDMs = newDMs;
        await saveData();
        
        renderXhsDMList();
        showToast(`已接收 ${newDMs.length} 条新私信`);

    } catch (error) {
        console.error("生成私信失败:", error);
        showAlert("私信加载失败，请重试。");
    } finally {
        if (btn) btn.classList.remove('loading');
        if (refreshIcon) refreshIcon.classList.remove('rotate-anim');
    }
}

function renderXhsDMList() {
    // 只有在当前标签是 'stranger' 时才渲染
    if (currentDMTab !== 'stranger') return;

    const container = document.getElementById('dmRealListContent'); // 注意：ID变了
    if (!container) return;
    container.innerHTML = '';

    if (!currentXhsDMs || currentXhsDMs.length === 0) {
        container.innerHTML = '<div style="text-align:center; padding:50px; color:#999;">暂无陌生人私信，点击右上角刷新</div>';
        return;
    }

    currentXhsDMs.forEach(dm => {
        const item = document.createElement('div');
        item.className = 'dm-list-item';
        item.onclick = () => openXhsDMDetail(dm.id);

        const readClass = dm.isUnread ? 'unread' : '';
        const bgStyle = dm.isUnread ? 'background-color: rgba(29, 155, 240, 0.05);' : '';

        item.style.cssText = bgStyle;

        item.innerHTML = `
            <div class="dm-avatar" style="background-image: url('${dm.avatar}')"></div>
            <div class="dm-content">
                <div class="dm-header">
                    <span class="dm-name">${dm.name}</span>
                    <span class="dm-handle">${dm.handle}</span>
                    <span class="dm-date">· ${dm.time}</span>
                </div>
                <div class="dm-preview ${readClass}">
                    ${dm.lastMessage}
                </div>
            </div>
            ${dm.isUnread ? '<div style="width:8px; height:8px; background:#1d9bf0; border-radius:50%; align-self:center;"></div>' : ''}
        `;
        container.appendChild(item);
    });
}


// 渲染聊天气泡 (P2 样式)
function renderXhsDMBubbles(dm) {
    const container = document.getElementById('xhsDMDetailContent');
    container.innerHTML = '';
    
    // 顶部留白和初始时间
    container.innerHTML += `<div style="text-align:center; color:#536471; font-size:13px; margin: 20px 0; font-weight:500;">${dm.time}前 · 接受请求</div>`;

    // 顶部简介卡片 (仿推特陌生人私信顶部)
    container.innerHTML += `
        <div style="display:flex; flex-direction:column; align-items:center; padding:20px; border-bottom:1px solid #eff3f4; margin-bottom:20px;">
            <div style="width:60px; height:60px; border-radius:50%; background-image:url('${dm.avatar}'); background-size:cover; margin-bottom:10px;"></div>
            <div style="font-weight:800; font-size:18px;">${dm.name}</div>
            <div style="color:#536471; font-size:14px;">${dm.handle}</div>
            <div style="color:#536471; font-size:13px; margin-top:5px;">2025年1月加入</div>
        </div>
    `;

    if (dm.history && dm.history.length > 0) {
        dm.history.forEach(msg => {
            const row = document.createElement('div');
            // isMe 决定方向
            row.className = `dm-bubble-row ${msg.isMe ? 'sent' : 'received'}`;
            
            // 构建气泡
            // 如果是 AI 且是恶意消息，可以加个红色背景之类的（可选，这里保持推特原样）
            row.innerHTML = `<div class="dm-bubble ${msg.isMe ? 'sent' : 'received'}">${msg.content}</div>`;
            container.appendChild(row);
        });
    } else {
        // 如果没有历史 (异常情况)，只显示最后一条
        const row = document.createElement('div');
        row.className = `dm-bubble-row received`;
        row.innerHTML = `<div class="dm-bubble received">${dm.lastMessage}</div>`;
        container.appendChild(row);
    }

    // 滚动到底部
    setTimeout(() => {
        container.scrollTop = container.scrollHeight;
    }, 100);
}

// 返回列表
function backToXhsMessages() {
    setActivePage('xhsScreen');
    const tab = document.querySelector('.xhs-tab[onclick*="messages"]');
    if (tab) switchXhsTab('messages', tab);
}

// --- 小红书私信功能逻辑 ---

function openXhsDMDetail(dmId) {
    let dmData = null;

    // 判断 ID 类型
    if (dmId.startsWith('dm_friend_')) {
        // === 好友模式 ===
        const friendId = dmId.replace('dm_friend_', '');
        const friend = friends.find(f => f.id === friendId);
        if (friend) {
            dmData = {
                id: dmId,
                name: friend.name,
                handle: `@${friend.name}`,
                avatar: friend.avatarImage || '',
                history: friend.xhsDmHistory || [],
                isFriend: true,
                friendId: friend.id // 记录真实ID
            };
        }
    } else {
        // === 陌生人模式 ===
        dmData = currentXhsDMs.find(d => d.id === dmId);
    }

    if (!dmData) return;

    currentDMId = dmId;

    // 1. 设置头部名字
    document.getElementById('dmDetailTitle').textContent = dmData.name;
    
    // 2. 设置头部头像
    const headerAvatar = document.getElementById('dmDetailHeaderAvatar');
    
    // --- 【核心修改开始】添加点击事件 ---
    // 准备点击参数
    const targetId = dmData.isFriend ? dmData.friendId : dmData.id; // 如果是好友用好友ID，陌生人用DM ID
    const targetName = dmData.name.replace(/'/g, "\\'"); // 防止名字里有单引号报错
    const targetAvatarUrl = dmData.avatar || '';

    // 绑定点击跳转功能 (复用已有的处理函数)
    headerAvatar.onclick = (event) => {
        handleXhsAvatarClick(event, targetId, targetName, targetAvatarUrl);
    };
    headerAvatar.style.cursor = 'pointer'; // 鼠标变手型
    // --- 【核心修改结束】 ---

    if (dmData.avatar && dmData.avatar !== '') {
        headerAvatar.style.backgroundImage = `url('${dmData.avatar}')`;
        headerAvatar.textContent = '';
        headerAvatar.style.backgroundColor = 'transparent';
    } else {
        headerAvatar.style.backgroundImage = '';
        headerAvatar.style.backgroundColor = '#1d9bf0';
        headerAvatar.textContent = dmData.name[0];
        headerAvatar.style.color = '#fff';
        headerAvatar.style.display = 'flex';
        headerAvatar.style.alignItems = 'center';
        headerAvatar.style.justifyContent = 'center';
    }

    // 3. 标记已读 (仅陌生人)
    if (!dmData.isFriend && dmData.isUnread) {
        dmData.isUnread = false;
    }

    // 4. 渲染气泡
    renderXhsDMBubbles(dmData);
    setActivePage('xhsDMDetailView');
}

// 2. 渲染气泡列表
function renderXhsDMBubbles(dm) {
    const container = document.getElementById('xhsDMDetailContent');
    container.innerHTML = '';
    
    // 顶部简介卡片
    container.innerHTML += `
        <div style="display:flex; flex-direction:column; align-items:center; padding:30px 20px; border-bottom:1px solid #eff3f4; margin-bottom:20px;">
            <div style="width:64px; height:64px; border-radius:50%; background-image:url('${dm.avatar}'); background-size:cover; margin-bottom:10px;"></div>
            <div style="font-weight:800; font-size:18px; color:#0f1419;">${dm.name}</div>
            <div style="color:#536471; font-size:14px;">${dm.handle}</div>
            <div style="color:#536471; font-size:13px; margin-top:5px;">${dm.time}前 · 接受请求</div>
        </div>
    `;

    if (dm.history && dm.history.length > 0) {
        dm.history.forEach((msg, index) => {
            const row = document.createElement('div');
            row.className = `dm-bubble-row ${msg.isMe ? 'sent' : 'received'}`;
            
            // 判断是否是“对方”的“这一轮”的“第一条”消息
            // 条件：不是我发的 && (是第一条消息 OR 上一条是我发的)
            let regenHtml = '';
            let clickEvent = '';
            
            const isFirstOfTurn = !msg.isMe && (index === 0 || dm.history[index - 1].isMe);

            if (isFirstOfTurn) {
                // 如果是该轮第一条，添加点击事件和重回按钮
                clickEvent = `onclick="toggleDmRegenIcon(this)"`;
                regenHtml = `
                    <div class="dm-regen-btn" title="重新生成回复" onclick="regenerateXhsDM(event, '${dm.id}', ${index})">
                        <i class="ri-refresh-line"></i>
                    </div>
                `;
            }

            row.innerHTML = `
                <div class="dm-bubble ${msg.isMe ? 'sent' : 'received'}" ${clickEvent}>
                    ${msg.content}
                    ${regenHtml}
                </div>`;
            container.appendChild(row);
        });
    }

    scrollToDMBottom();
}

// 辅助：向界面追加气泡
function appendDMBubbleToUI(text, isMe) {
    const container = document.getElementById('xhsDMDetailContent');
    const row = document.createElement('div');
    // 使用之前的 .dm-bubble-row 样式 (sent/received)
    row.className = `dm-bubble-row ${isMe ? 'sent' : 'received'}`;
    row.innerHTML = `<div class="dm-bubble ${isMe ? 'sent' : 'received'}">${text}</div>`;
    
    // 插入逻辑：如果有加载条，插在加载条前面
    const loader = document.getElementById('dm-loading-indicator');
    if (loader) {
        container.insertBefore(row, loader);
    } else {
        container.appendChild(row);
    }
}

// 辅助：滚动到底部
function scrollToDMBottom() {
    const container = document.getElementById('xhsDMDetailContent');
    setTimeout(() => {
        container.scrollTop = container.scrollHeight;
    }, 50);
}

// 3. 用户发送消息 (回车键)
async function handleDMInputKey(event) {
    if (event.key === 'Enter') {
        handleDMSendClick();
    }
}

async function handleDMSendClick() {
    const input = document.getElementById('xhsDMInput');
    const text = input.value.trim();
    if (!text) return;

    // 判断当前是在和谁聊天
    if (currentDMId.startsWith('dm_friend_')) {
        // === 发送给好友 ===
        const friendId = currentDMId.replace('dm_friend_', '');
        const friend = friends.find(f => f.id === friendId);
        if (friend) {
            if (!friend.xhsDmHistory) friend.xhsDmHistory = [];
            // 存入好友专属的小红书私信记录
            friend.xhsDmHistory.push({ isMe: true, content: text });
            await saveData();
            
            // 构造临时对象刷新UI
            const tempDM = { 
                avatar: friend.avatarImage, 
                name: friend.name, 
                history: friend.xhsDmHistory 
            };
            appendDMBubbleToUI(text, true); // 直接上屏
            scrollToDMBottom();
        }
    } else {
        // === 发送给陌生人 (原逻辑) ===
        const dm = currentXhsDMs.find(d => d.id === currentDMId);
        if (dm) {
            if (!dm.history) dm.history = [];
            dm.history.push({ isMe: true, content: text });
            dm.lastMessage = text;
            appendDMBubbleToUI(text, true);
            scrollToDMBottom();
            await saveData();
        }
    }
    
    input.value = '';
}

/**
 * [V5 - 多条回复版] 陌生人私信 AI 接收逻辑
 * 读取全部上下文，支持分段气泡回复
 */
async function triggerDMReceive() {
    // 判断当前是好友还是陌生人
    if (currentDMId.startsWith('dm_friend_')) {
        const friendId = currentDMId.replace('dm_friend_', '');
        await triggerFriendDMReceive(friendId);
        return;
    }

    // === 陌生人模式 ===
    const dm = currentXhsDMs.find(d => d.id === currentDMId);
    if (!dm) return;

    if (document.getElementById('dm-loading-indicator')) return;
    showDMLoading();

    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiKey) {
        hideDMLoading();
        return alert("请先在设置中配置API");
    }

    // 1. 准备上下文 (读取全部记录)
    const chatContext = (dm.history || []).map(m => 
        `${m.isMe ? '我' : '对方'}: ${m.content}`
    ).join('\n');

    // 2. 准备 Prompt
    const prompt = `
【场景】: 社交小红书私信。
【对方身份】: 网名 "${dm.name}", ID "${dm.handle}"。
【我的身份】: 用户 "${xhsProfileData.name}"。

【对话历史】:
${chatContext || '(无)'}

【任务】: 请以 "${dm.name}" 的身份回复。
【要求】:
1.  **人设一致性**: 根据之前的对话历史，保持你的人设（是粉丝、杠精、广告党还是路人？）。如果之前在吵架，就继续吵；如果之前在夸人，就继续夸。
2.  **多条回复**: 你可以一次性发送 **1 到 3 条** 消息，模拟真实打字习惯（比如一句话没说完换行发）。
3.  **口语化**: 简短、真实、无需书面语。
4.  **格式**: 必须返回纯净的 **JSON 字符串数组**。

【JSON示例】:
["真的假的？", "我不信。", "除非你发图看看"]

现在，请回复：`;

    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: 1.0
            })
        });

        const data = await response.json();
        const responseText = data.choices[0].message.content;

        // 解析 JSON 数组
        let replies = [];
        const jsonMatch = responseText.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
            try {
                replies = JSON.parse(jsonMatch[0]);
            } catch (e) {
                replies = [responseText.replace(/^["“”]|["“”]$/g, '')];
            }
        } else {
            replies = [responseText.replace(/^["“”]|["“”]$/g, '')];
        }

        hideDMLoading();

        // 3. 循环发送每一条
        for (const replyText of replies) {
            // 模拟延迟
            await new Promise(r => setTimeout(r, 600 + Math.random() * 800));

            // 上屏
            appendDMBubbleToUI(replyText, false);
            scrollToDMBottom();

            // 保存
            dm.history.push({ isMe: false, content: replyText });
            dm.lastMessage = replyText;
            await saveData();
        }

    } catch (e) {
        console.error(e);
        hideDMLoading();
        alert("接收失败: " + e.message);
    }
}

/**
 * [V5 - 深度人设 + 多条回复版] 好友私信专属 AI 逻辑
 * 读取50条聊天、5条总结、全量私信记录，支持分段回复
 */
async function triggerFriendDMReceive(friendId) {
    const friend = friends.find(f => f.id === friendId);
    if (!friend) return;

    if (document.getElementById('dm-loading-indicator')) return;
    showDMLoading();

    const settings = await dbManager.get('apiSettings', 'settings');
    const apiTemp = settings.apiTemperature ? parseFloat(settings.apiTemperature) : 1.0; 

    // --- A. 收集深度情报 ---
    
    // 1. QQ聊天记录 (读取最近50条，作为语气和人设的核心参考)
    const qqHistory = (chatHistories[friendId] || []).slice(-50).map(m => 
        `${m.type === 'sent' ? userProfile.name : friend.name}: ${summarizeMessageContentForAI(m)}`
    ).join('\n');

    // 2. 记忆总结 (读取最近5条)
    let memoryContext = "无";
    const allMemories = characterMemories[friendId] || [];
    if (allMemories.length > 0) {
        // 按时间倒序取前5条，再正序拼接，方便AI理解发展脉络
        memoryContext = allMemories
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            .slice(0, 5)
            .reverse()
            .map((m, i) => `[记忆${i+1}]: ${m.content}`)
            .join('\n');
    }

    // 3. 小红书私信记录 (读取全部上下文，确保连贯性)
    // 注意：如果记录太长可能会爆Token，这里暂时取最近100条，基本等同于全部
    const dmHistory = (friend.xhsDmHistory || []).slice(-100).map(m => 
        `${m.isMe ? '用户' : friend.name}: ${m.content}`
    ).join('\n');

    // 4. 用户小红书资料 (仅作背景参考)
    const userXhsProfile = `昵称:${xhsProfileData.name}, 简介:${xhsProfileData.bio}`;

    // 5. 用户最近帖子 (作为背景，但降低权重)
    const myRecentPosts = xhsPosts
        .filter(p => p.authorId === userProfile.id)
        .slice(0, 2) // 只看最近2条
        .map(p => `[${p.timestamp}] ${p.content.substring(0, 30)}...`)
        .join('\n');

    // 6. 人设
    const personaId = friend.activeUserPersonaId || 'default_user';
    const userPersona = userPersonas.find(p => p.id === personaId) || userProfile;

    // --- B. 构建 Prompt ---
    const prompt = `
【场景】: **社交APP私信 (Xhs DM)** 
注意：这里是小红书/推特的私信窗口，**不是QQ**。你们是互关好友。

【角色模型】
- 你的身份: "${friend.name}"
- 你的核心人设: ${friend.role}
- 对话对象: "${userPersona.name}" (人设: ${userPersona.personality || '普通人'})

【核心语料库 (请严格模仿你在这些记录里的说话语气、口癖和长短句习惯)】
${qqHistory || '无'}

【长期记忆 (你们经历过的事)】
${memoryContext}

【当前私信对话流 (请紧接这里回复)】
${dmHistory || '（刚开始聊天）'}

【辅助信息】
- 用户小红书资料: ${userXhsProfile}
- 用户最近帖子: ${myRecentPosts}

【你的任务】:
回复用户在私信里的最新消息。

【【【回复铁律 (必须严格遵守)】】】
1.  **【语气复刻】**: 必须100%还原【核心语料库】里你的说话方式。如果你平时说话很简短、爱用表情、或者阴阳怪气，这里也要保持一致。不要因为换了平台就变客气。
2.  **【多条回复】**: 为了模拟真实打字习惯，请将你的回复拆分成 **1 到 4 条** 短消息。不要把所有话塞在一个气泡里。
3.  **【话题控制】**: **不要**主动提起用户的最近帖子，除非用户在私信里先提到了，或者那个帖子内容极其炸裂且与你们的关系高度相关。专注于当下的私信对话流。
4.  **【平台区分】**: 这里是小红书私信。如果聊得深入了，或者话题很私密，你可以简短地提议“QQ说”或“回QQ聊”。
5.  **【格式要求】**: 返回一个 **JSON 字符串数组** \`[]\`。

【JSON示例】
["笑死我了", "你认真的吗？", "回QQ聊，这里不方便"]

现在，请生成回复：`;

    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: apiTemp 
            })
        });

        const data = await response.json();
        const responseText = data.choices[0].message.content;
        
        // 解析 JSON 数组
        let replies = [];
        const jsonMatch = responseText.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
            try {
                replies = JSON.parse(jsonMatch[0]);
            } catch (e) {
                // 如果解析失败，回退到清洗引号
                replies = [responseText.replace(/^["“”]|["“”]$/g, '')];
            }
        } else {
            // 兜底：不是数组则当单条处理
            replies = [responseText.replace(/^["“”]|["“”]$/g, '')];
        }

        hideDMLoading();

        // --- 循环发送每一条消息 ---
        for (const replyText of replies) {
            // 模拟打字间隔 (500ms - 1500ms)
            await new Promise(r => setTimeout(r, 500 + Math.random() * 1000));
            
            // 1. 上屏
            appendDMBubbleToUI(replyText, false);
            scrollToDMBottom();

            // 2. 保存到好友数据
            if (!friend.xhsDmHistory) friend.xhsDmHistory = [];
            friend.xhsDmHistory.push({ isMe: false, content: replyText });
            await saveData();
        }

    } catch (e) {
        console.error("好友私信回复失败", e);
        hideDMLoading();
        alert("接收失败: " + e.message);
    }
}

// 显示加载气泡 (动态创建DOM)
function showDMLoading() {
    const container = document.getElementById('xhsDMDetailContent');
    const loaderDiv = document.createElement('div');
    loaderDiv.id = 'dm-loading-indicator';
    // 对应CSS里的 .dm-loading-bubble 和 .dot-flashing
    loaderDiv.innerHTML = `
        <div class="dm-loading-bubble">
            <div class="dot-flashing"></div>
            <div class="dot-flashing"></div>
            <div class="dot-flashing"></div>
        </div>
    `;
    container.appendChild(loaderDiv);
    scrollToDMBottom();
}

// 移除加载气泡
function hideDMLoading() {
    const loader = document.getElementById('dm-loading-indicator');
    if (loader) loader.remove();
}

// --- 1. 切换私信板块 ---
function switchDMTypeTab(type) {
    currentDMTab = type;
    
    // 更新按钮样式
    const btns = document.querySelectorAll('.dm-type-btn');
    btns.forEach(btn => btn.classList.remove('active'));
    
    if (type === 'stranger') {
        btns[0].classList.add('active');
        renderXhsDMList(); // 渲染陌生人列表 (复用原有逻辑)
    } else {
        btns[1].classList.add('active');
        renderXhsFriendList(); // 渲染好友列表 (新逻辑)
    }
}

// --- 2. 渲染好友列表 (用于小红书私信) ---
function renderXhsFriendList() {
    const container = document.getElementById('dmRealListContent');
    if (!container) return;
    container.innerHTML = '';

    // 筛选出在小红书设置中“已激活”的AI角色 (activeAiIds)
    // 或者你可以改为筛选所有非群聊的好友： friends.filter(f => !f.isGroup)
    const xhsFriends = friends.filter(f => !f.isGroup && xhsSettings.activeAiIds.includes(f.id));

    if (xhsFriends.length === 0) {
        container.innerHTML = '<div style="text-align:center; padding:50px; color:#999;">暂无好友入驻小红书<br>请在小红书设置中选择角色</div>';
        return;
    }

    xhsFriends.forEach(friend => {
        const item = document.createElement('div');
        item.className = 'dm-list-item';
        
        // 构造专用的 ID 前缀，以便点击时区分
        // 格式: dm_friend_{friendId}
        const dmId = `dm_friend_${friend.id}`;
        item.onclick = () => openXhsDMDetail(dmId);

        // 获取最后一条私信记录 (如果还没聊过，显示人设)
        const history = friend.xhsDmHistory || [];
        const lastMsg = history.length > 0 ? history[history.length - 1].content : `[人设]: ${friend.role.substring(0, 15)}...`;
        
        // 头像
        const avatarStyle = friend.avatarImage 
            ? `background-image: url('${friend.avatarImage}')` 
            : `background-color: ${getRandomColor()}; color: white; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:20px;`;
        const avatarContent = friend.avatarImage ? '' : (friend.avatar || friend.name[0]);

        item.innerHTML = `
            <div class="dm-avatar" style="${avatarStyle}">${avatarContent}</div>
            <div class="dm-content">
                <div class="dm-header">
                    <span class="dm-name">${friend.name}</span>
                    <span class="dm-handle">@${friend.name}</span>
                </div>
                <div class="dm-preview">
                    ${lastMsg}
                </div>
            </div>
        `;
        container.appendChild(item);
    });
}

// 1. 打开转账操作弹窗
function openTransferActionModal(messageId) {
    const history = chatHistories[currentChatFriendId];
    const msg = history.find(m => m.id === messageId);
    if (!msg) return;

    const data = JSON.parse(msg.content);
    
    // 填充弹窗数据
    document.getElementById('transferActionAmount').innerText = `¥${parseFloat(data.amount).toFixed(2)}`;
    document.getElementById('transferActionRemark').innerText = data.remark || '无备注';
    
    currentTransferMsgId = messageId; // 记住ID
    document.getElementById('transferActionModal').classList.add('show');
}

// 2. 确认收款（原有逻辑的封装）
function confirmAcceptTransfer() {
    if (!currentTransferMsgId) return;
    acceptTransfer(currentTransferMsgId); // 调用你原有的收款函数
    document.getElementById('transferActionModal').classList.remove('show');
    currentTransferMsgId = null;
}

// 3. 【新增】确认退还转账
async function confirmReturnTransfer() {
    if (!currentTransferMsgId) return;
    const messageId = currentTransferMsgId;
    document.getElementById('transferActionModal').classList.remove('show');

    const history = chatHistories[currentChatFriendId];
    const msgIndex = history.findIndex(m => m.id === messageId);
    if (msgIndex === -1) return;

    const msg = history[msgIndex];
    const transferData = JSON.parse(msg.content);

    // A. 更新原消息状态为 'returned'
    msg.transfer_status = 'returned';
    
    // B. 发送一条“已退还”的系统确认消息 (模仿收款成功的 transfer_accepted 类型)
    const confirmationData = { amount: transferData.amount };
    const confirmationMsg = await saveChatMessage(
        currentChatFriendId, 
        'sent', // 我发出的状态消息
        JSON.stringify(confirmationData), 
        '', 
        null, 
        'transfer_accepted'
    );
    
    // 关键：标记这条确认消息的状态也是 returned，这样UI就会显示“已退回”而不是“已收款”
    confirmationMsg.transfer_status = 'returned';

    // C. 保存并刷新
    await saveData();
    
    // D. 更新界面上的旧卡片为“已退还”
    const oldCardDiv = document.querySelector(`.message[data-message-id="${messageId}"] .transfer-card`);
    if (oldCardDiv) {
        oldCardDiv.classList.add('disabled');
        oldCardDiv.onclick = null;
        const footer = oldCardDiv.querySelector('.transfer-card-footer');
        if (footer) footer.textContent = '已退还';
    }

    // E. 上屏新的提示条
    addMessageToDOM(confirmationMsg, friends.find(f => f.id === currentChatFriendId));
    document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
    
    showAlert('已退还该笔转账');
    currentTransferMsgId = null;
}

/**
 * [修改版 V2] 角色主页的智能返回函数
 */
function backFromCharProfile() {
    // 检查刚才记录的来源
    if (lastXhsPageId === 'xhsDMDetailView') {
        // 如果是从私信详情来的
        setActivePage('xhsDMDetailView');
    } else if (lastXhsPageId === 'xhsDetailView') {
        // 【新增】如果是从帖子详情页来的
        setActivePage('xhsDetailView');
    } else {
        // 否则（默认情况），回通知列表
        backToNotifications();
    }
}

// [新增] 点击气泡显示重回图标 (显示10秒后自动消失)
let dmRegenTimer = null;
function toggleDmRegenIcon(bubbleEl) {
    const btn = bubbleEl.querySelector('.dm-regen-btn');
    if (!btn) return;

    // 先隐藏页面上所有其他的重回按钮
    document.querySelectorAll('.dm-regen-btn').forEach(b => b.style.display = 'none');

    // 显示当前按钮
    btn.style.display = 'flex';

    // 重置定时器
    if (dmRegenTimer) clearTimeout(dmRegenTimer);
    
    // 10秒后自动隐藏
    dmRegenTimer = setTimeout(() => {
        btn.style.display = 'none';
    }, 10000);
}

// [新增] 小红书私信重回逻辑
async function regenerateXhsDM(event, dmId, startIndex) {
    event.stopPropagation(); // 阻止冒泡
    
    if(!confirm("确定要删除这之后的回复并重新生成吗？")) return;

    let friendId = null;
    let targetObj = null; // 指向要操作的数据对象 (friend 或 dm)
    let historyArray = null;

    // 1. 判断是好友还是陌生人，并获取数据源
    if (dmId.startsWith('dm_friend_')) {
        // 好友模式
        friendId = dmId.replace('dm_friend_', '');
        targetObj = friends.find(f => f.id === friendId);
        if (targetObj) historyArray = targetObj.xhsDmHistory;
    } else {
        // 陌生人模式
        targetObj = currentXhsDMs.find(d => d.id === dmId);
        if (targetObj) historyArray = targetObj.history;
    }

    if (!targetObj || !historyArray) return;

    // 2. 删除从 startIndex 开始的所有后续消息 (模拟回退)
    // 注意：我们要保留 startIndex 之前的消息
    const newHistory = historyArray.slice(0, startIndex);
    
    if (dmId.startsWith('dm_friend_')) {
        targetObj.xhsDmHistory = newHistory;
    } else {
        targetObj.history = newHistory;
        // 更新最后一条消息预览
        targetObj.lastMessage = newHistory.length > 0 ? newHistory[newHistory.length-1].content : "";
    }

    // 3. 保存更改
    await saveData();

    // 4. 重新渲染界面 (此时刚才的回复已消失)
    // 为了构造 renderXhsDMBubbles 需要的参数格式，我们复用 openXhsDMDetail 的逻辑
    // 但为了简单，直接重新打开一次详情页即可刷新
    openXhsDMDetail(dmId);

    // 5. 触发 AI 重新生成
    if (dmId.startsWith('dm_friend_')) {
        triggerFriendDMReceive(friendId);
    } else {
        // 陌生人需要设置全局 currentDMId 才能触发
        currentDMId = dmId; 
        triggerDMReceive();
    }
    
    showToast("正在重新生成回复...");
}

/**
 * 渲染“我的日记”列表 (修改版：只显标题 + 头像)
 */
function renderMyDiaryList() {
    const container = document.getElementById('myDiaryListContainer');
    container.innerHTML = '';

    // 1. 筛选出作者是“我”的日记
    const myDiaries = diaries
        .filter(d => d.authorId === userProfile.id)
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)); 

    if (myDiaries.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 60px 20px; color: #999;">
                <i class="ri-book-3-line" style="font-size: 40px; opacity: 0.5;"></i>
                <p style="margin-top:10px">还没有写过日记<br>点击右上角图标开始记录</p>
            </div>`;
        return;
    }

    // 2. 渲染列表
    myDiaries.forEach(diary => {
        const item = document.createElement('div');
        item.className = 'diary-cover-item'; 
        item.onclick = () => showFullDiary(diary.id);

        // 【修改点1】正确处理用户头像：有图显示图，没图显示字
        let avatarStyle = '';
        let avatarInner = '';
        
        if (userProfile.avatarImage) {
            // 如果有自定义图片
            avatarStyle = `background-image: url('${userProfile.avatarImage}'); background-size: cover; background-position: center;`;
        } else {
            // 默认样式
            avatarStyle = `background-color: #333; color: #fff; display:flex; align-items:center; justify-content:center;`;
            avatarInner = userProfile.name ? userProfile.name[0] : '我';
        }

        item.innerHTML = `
            <div class="diary-cover-header" style="margin-bottom: 5px;">
                <!-- 显示头像 -->
                <div class="diary-cover-avatar" style="${avatarStyle}">
                   ${avatarInner}
                </div>
                <div class="diary-cover-info">
                    <div class="diary-cover-author">${userProfile.name}</div>
                    <div class="diary-cover-date">${diary.date}</div>
                </div>
            </div>
            
            <!-- 删除按钮 -->
            <div onclick="deleteDiary(event, '${diary.id}', '${userProfile.id}')" 
                 style="position: absolute; top: 15px; right: 15px; color: #ccc; cursor: pointer; padding: 5px;">
                <i class="ri-delete-bin-line"></i>
            </div>

            <!-- 【修改点2】：只显示标题(心声)，去掉了正文预览的 div -->
            <div class="diary-cover-thought" style="font-weight:bold; color:#000; font-size: 16px; margin-top: 10px;">
                ${diary.heartfeltThought || diary.title}
            </div>
        `;
        container.appendChild(item);
    });
}
