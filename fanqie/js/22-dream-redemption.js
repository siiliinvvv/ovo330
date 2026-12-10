async function saveSummaryPrompt() {
    const title = document.getElementById('summaryPromptTitleInput').value.trim();
    const content = document.getElementById('summaryPromptContentInput').value.trim();
    if (!title || !content) return showAlert('标题和内容不能为空');

    if (currentEditingSummaryPromptId) {
        const index = summaryPrompts.findIndex(i => i.id === currentEditingSummaryPromptId);
        if (index > -1) {
            summaryPrompts[index].title = title;
            summaryPrompts[index].content = content;
            await dbManager.set('summaryPrompts', summaryPrompts[index]);
        }
    } else {
        const newItem = { id: `sum_pmt_${Date.now()}`, title, content };
        summaryPrompts.push(newItem);
        // 自动选中新建的
        summaryGlobalSettings.selectedPromptId = newItem.id;
        await dbManager.set('summaryPrompts', newItem);
    }
    
    await saveData();
    renderSummaryPromptList();
    updateCurrentSummaryPromptDisplay();
    document.getElementById('summaryPromptEditModal').classList.remove('show');
}

// 7. 删除提示词
async function deleteSummaryPrompt(e, id) {
    e.stopPropagation();
    if(!confirm("确定删除？")) return;
    
    await dbManager.delete('summaryPrompts', id);
    summaryPrompts = summaryPrompts.filter(i => i.id !== id);
    
    if (summaryGlobalSettings.selectedPromptId === id) {
        summaryGlobalSettings.selectedPromptId = null;
    }
    
    await saveData();
    renderSummaryPromptList();
    updateCurrentSummaryPromptDisplay();
}

// --- MissAV 免责声明逻辑 ---

/**
 * 1. 拦截点击入口
 * @param {string} listJsonStr - 视频列表的JSON字符串
 */
function checkMissavAccess(listJsonStr) {
    // 检查本地存储，看是否已经同意过
    if (localStorage.getItem('hasAcceptedMissavTerms') === 'true') {
        // 如果已经同意过，直接进入
        openMissavDirectly(listJsonStr);
    } else {
        // 如果没同意过，暂存数据，弹出警告框
        tempMissavListData = listJsonStr;
        openMissavModal();
    }
}

/**
 * 2. 打开弹窗并开始倒计时
 */
function openMissavModal() {
    const modal = document.getElementById('missavDisclaimerModal');
    const btn = document.getElementById('missavConfirmBtn');
    
    modal.classList.add('show');
    
    // 重置按钮状态
    btn.disabled = true;
    btn.style.background = '#e0e0e0';
    btn.style.color = '#999';
    
    let timeLeft = 10;
    btn.textContent = `我已知晓 (${timeLeft}s)`;
    
    // 清除可能存在的旧定时器
    if (missavCountdownTimer) clearInterval(missavCountdownTimer);
    
    // 开始倒计时
    missavCountdownTimer = setInterval(() => {
        timeLeft--;
        if (timeLeft > 0) {
            btn.textContent = `我已知晓 (${timeLeft}s)`;
        } else {
            // 倒计时结束，启用按钮
            clearInterval(missavCountdownTimer);
            btn.disabled = false;
            btn.textContent = "我已知晓，进入观看";
            btn.style.background = "#ff4d4d"; // 变成醒目的红色或黑色
            btn.style.color = "#fff";
            // 绑定点击事件
            btn.onclick = confirmMissavEnter;
        }
    }, 1000);
}

/**
 * 3. 用户点击确认
 */
function confirmMissavEnter() {
    // 写入本地存储，永久记住
    localStorage.setItem('hasAcceptedMissavTerms', 'true');
    
    // 关闭弹窗
    closeMissavModal();
    
    // 进入详情页
    if (tempMissavListData) {
        openMissavDirectly(tempMissavListData);
    }
}

/**
 * 4. 关闭弹窗
 */
function closeMissavModal() {
    const modal = document.getElementById('missavDisclaimerModal');
    modal.classList.remove('show');
    if (missavCountdownTimer) clearInterval(missavCountdownTimer);
}

/**
 * 5. 执行跳转 (解析JSON并调用原有的 renderSimAppDetail)
 */
function openMissavDirectly(listJsonStr) {
    try {
        // 这里的 listJsonStr 可能是字符串，也可能已经被解析为对象（取决于调用方式）
        // 为了安全，我们统一处理
        let listData = (typeof listJsonStr === 'string') ? JSON.parse(listJsonStr) : listJsonStr;
        
        renderSimAppDetail("sim_videos", {
            platform: "missav", 
            list: listData
        });
    } catch (e) {
        console.error("进入MissAV失败:", e);
        showToast("数据解析错误");
    }
}

/**
 * [修改版] 1. 打开角色选择列表 (梦境网格版)
 */
function openDreamCharacterSelect() {
    setActivePage('dreamCharacterSelectScreen');
    
    // 获取容器
    const container = document.getElementById('dreamCharList');
    container.innerHTML = '';
    
    // 【关键修改】切换容器的 CSS 类，应用网格布局
    container.className = 'dream-grid-container'; // 不再使用 friend-list
    
    // 筛选非群聊好友
    const aiFriends = friends.filter(f => !f.isGroup);
    
    if (aiFriends.length === 0) {
        // 如果没有好友，临时切回普通样式显示提示，或者直接居中显示
        container.style.display = 'flex';
        container.style.flexDirection = 'column';
        container.innerHTML = '<div style="text-align:center; padding:50px; color:#999;">暂无好友<br>请先在QQ添加AI好友</div>';
        return;
    } else {
        container.style.display = 'grid'; // 确保恢复网格
    }

    aiFriends.forEach(friend => {
        const item = document.createElement('div');
        item.className = 'dream-char-card'; // 应用梦境卡片样式
        
        // 头像处理
        let avatarHtml = '';
        if (friend.avatarImage) {
            avatarHtml = `<div class="dream-card-avatar" style="background-image: url('${friend.avatarImage}')"></div>`;
        } else {
            // 文字头像使用随机渐变色背景
            const bgGradient = getRandomGradient(); 
            avatarHtml = `<div class="dream-card-avatar" style="background: ${bgGradient};">${friend.avatar || friend.name[0]}</div>`;
        }

        item.innerHTML = `
            ${avatarHtml}
            <div class="dream-card-name">${friend.remark || friend.name}</div>
            <div class="dream-card-hint">点击进入梦境</div>
        `;
        
        item.onclick = () => openDreamList(friend.id);
        container.appendChild(item);
    });
}

// 辅助函数：生成随机梦幻渐变色 (用于文字头像)
function getRandomGradient() {
    const gradients = [
        'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)',
        'linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)',
        'linear-gradient(135deg, #ffd0b8 0%, #8fd3f4 100%)',
        'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)',
        'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)'
    ];
    return gradients[Math.floor(Math.random() * gradients.length)];
}

function backToDreamCharSelect() {
    setActivePage('dreamCharacterSelectScreen');
}

/**
 * 2. 打开特定好友的梦境列表
 */
function openDreamList(friendId) {
    currentDreamFriendId = friendId;
    const friend = friends.find(f => f.id === friendId);
    
    document.getElementById('dreamListTitle').textContent = `${friend.remark || friend.name} 的梦境`;
    setActivePage('dreamListScreen');
    
    renderDreamList(friend);
}

function renderDreamList(friend) {
    const container = document.getElementById('dreamListContainer');
    container.innerHTML = '';
    
    // 初始化梦境数组
    if (!friend.dreams) friend.dreams = [];
    
    // 按时间倒序
    const dreams = friend.dreams.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    if (dreams.length === 0) {
        container.innerHTML = `
            <div style="text-align:center; padding:80px 20px; color:#999;">
                <i class="ri-zzz-line" style="font-size:48px; opacity:0.5; margin-bottom:10px;"></i>
                <p>一片虚无...<br>点击右上角 + 号编织第一个梦境</p>
            </div>`;
        return;
    }

    dreams.forEach(dream => {
        const card = document.createElement('div');
        card.className = 'dream-card';
        card.onclick = () => continueDream(dream.id);
        
        // 生成标签HTML
        const tagsHtml = (dream.keywords || []).map(k => `<span class="dream-tag">#${k}</span>`).join('');
        const dateStr = new Date(dream.timestamp).toLocaleDateString();
        
        // 预览内容：取第一段文本
        const previewText = dream.contentLog && dream.contentLog.length > 0 
            ? dream.contentLog[0].content.substring(0, 60) + '...' 
            : '梦境尚未开始...';

        card.innerHTML = `
            <div class="dream-card-title">${dream.title || '无名之梦'}</div>
            <div class="dream-card-preview">${previewText}</div>
            <div class="dream-card-meta">
                <div>${tagsHtml}</div>
                <div>${dateStr}</div>
            </div>
        `;
        
        // 添加长按删除功能 (复用你已有的长按逻辑或添加删除按钮)
        // 这里简单添加一个右上角删除
        const delBtn = document.createElement('div');
        delBtn.innerHTML = '<i class="ri-close-circle-fill"></i>';
        delBtn.style.cssText = 'position:absolute; top:10px; right:10px; color:#ddd; font-size:20px; padding:5px; z-index:10;';
        delBtn.onclick = (e) => {
            e.stopPropagation();
            deleteDream(dream.id);
        };
        card.appendChild(delBtn);

        container.appendChild(card);
    });
}

/**
 * 3. 创建新梦境
 */
function openCreateDreamModal() {
    document.getElementById('dreamKeyword1').value = '';
    document.getElementById('dreamKeyword2').value = '';
    document.getElementById('dreamKeyword3').value = '';
    document.getElementById('createDreamModal').classList.add('show');
}

// [修改版] 开始生成普通梦境
async function startDreamGeneration() {
    const k1 = document.getElementById('dreamKeyword1').value.trim();
    const k2 = document.getElementById('dreamKeyword2').value.trim();
    const k3 = document.getElementById('dreamKeyword3').value.trim();
    
    const keywords = [k1, k2, k3].filter(k => k); 
    
    document.getElementById('createDreamModal').classList.remove('show');
    showToast("正在潜入梦境...", 3000);
    
    const friend = friends.find(f => f.id === currentDreamFriendId);
    
    const newDream = {
        id: `dream_${Date.now()}`,
        title: keywords.length > 0 ? keywords.join(' & ') : '迷雾梦境',
        keywords: keywords,
        timestamp: new Date().toISOString(),
        contentLog: [], 
        isFinished: false,
        styleId: tempDreamStyleId,
        readIndex: 0,
        isRedemption: false // 标记为非救赎模式
    };
    
    if (!friend.dreams) friend.dreams = [];
    friend.dreams.unshift(newDream);
    await saveData(); 

    currentDreamData = newDream;
    
    // 【核心修复】强制关闭救赎模式标记
    isRedemptionMode = false; 

    setupDreamPlayScreen(true); 
    
    await generateDreamSegment(friend, newDream, keywords, "start");
}

/**
 * [修复版] 显示梦境选项
 * 修复了显示 [object Object] 的问题，兼容对象和字符串格式
 */
function showDreamOptions(options) {
    const box = document.getElementById('dreamOptionsBox');
    box.innerHTML = '';
    box.style.display = 'flex';
    dreamIsWaitingForOption = true;
    
    document.querySelector('.dream-tap-hint').style.display = 'none'; // 隐藏点击提示

    options.forEach((opt, index) => {
        const btn = document.createElement('div');
        btn.className = 'dream-option-btn';
        
        // --- 【核心修复代码】 ---
        // 判断 opt 是“对象”还是“字符串”
        // 如果是对象（新版），显示 opt.text
        // 如果是字符串（旧版或AI抽风），直接显示 opt
        let displayText = "";
        let optionData = opt;

        if (typeof opt === 'object' && opt !== null) {
            displayText = opt.text || "未知选项";
        } else {
            displayText = String(opt);
            // 如果是纯字符串，手动构造成对象格式，防止点击时报错
            optionData = { text: displayText, is_wake_up: false };
        }

        btn.textContent = displayText; 
        // ----------------------
        
        btn.onclick = (e) => {
            e.stopPropagation(); // 防止触发背景点击
            handleOptionSelect(optionData); // 传入处理好的对象
        };
        box.appendChild(btn);
    });
    
    // 再次滚动到底部确保看到选项
    const area = document.getElementById('dreamPlayArea');
    setTimeout(() => area.scrollTo({ top: area.scrollHeight, behavior: 'smooth' }), 100);
}

/**
 * [V3 - 全量剧情 + 自定义温度 + 隐晦陷阱版] 核心 API 生成逻辑
 */
async function generateDreamSegment(friend, dream, inputContext, type) {
    isGeneratingDream = true;
    
    // 1. UI 加载提示
    const loadingP = document.createElement('div');
    loadingP.className = 'dream-text-p visible';
    loadingP.style.color = '#999';
    loadingP.style.textAlign = 'center';
    loadingP.style.fontSize = '12px';
    loadingP.innerHTML = '<i class="ri-loader-4-line fa-spin"></i> 梦境正在深处蔓延...';
    document.getElementById('dreamContentBox').appendChild(loadingP);
    
    const area = document.getElementById('dreamPlayArea');
    area.scrollTo({ top: area.scrollHeight, behavior: 'smooth' });
    
    // 2. 获取配置与温度
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey) {
        loadingP.textContent = "请先配置API";
        isGeneratingDream = false;
        return;
    }

    // 【修改点】读取自定义温度，如果没有则默认 1.0 (梦境适合稍高的温度)
    const customTemp = parseFloat(settings.apiTemperature) || 1.0;

    // 3. 准备基础情报
    const persona = userPersonas.find(p => p.id === friend.activeUserPersonaId) || userProfile;

    // 聊天记录 (作为性格参考)
    const history = (chatHistories[friend.id] || []).slice(-50).map(m => 
        `${m.type === 'sent' ? persona.name : friend.name}: ${summarizeMessageContentForAI(m)}`
    ).join('\n');
    
    // 记忆总结 (作为背景参考)
    const memories = (characterMemories[friend.id] || []).slice(0, 10).map(m => m.content).join('\n');

    // 【核心修改】读取之前的全部梦境剧情
    // 将历史段落和用户的选择操作拼接成一个完整的故事流
    let fullDreamStory = "";
    if (dream.contentLog && dream.contentLog.length > 0) {
        fullDreamStory = dream.contentLog.map(log => {
            if (log.isUserAction) {
                // 处理一下用户选择的显示格式，去掉多余的符号
                const actionContent = log.content.replace('> (你选择了：', '').replace(')', '');
                return `【用户选择】：${actionContent}`;
            }
            return log.content;
        }).join('\n\n');
    } else {
        fullDreamStory = "（梦境刚刚开始）";
    }

    // 文风指令
    let styleInstruction = "";
    if (dream.styleId) {
        const style = writingStyles.find(s => s.id === dream.styleId);
        if (style && style.content) {
            styleInstruction = `
【【【文风渲染指令 (最高优先级)】】】
本梦境的叙述必须严格遵循以下文风要求：
${style.content}
**注意**：请将上述文风与梦境的朦胧感结合，不要生硬堆砌辞藻，而是要营造出该文风特有的氛围。
`;
        }
    }

    // 当前任务指令
    let instruction = "";
    if (type === 'start') {
        instruction = `这是梦境的**开始**。初始关键词：【${inputContext.join('、')}】。请根据关键词构建一个沉浸式的梦境开端。`;
    } else {
        instruction = `用户刚刚做出了选择：【${inputContext}】。请根据这个选择继续推进剧情。`;
    }

    // --- 构建 终极 Prompt ---
    const prompt = `
【模式】: 沉浸式梦境生成器 (深度潜意识版)。
【角色】: 梦主是 "${friend.name}" (人设: ${friend.role})。
【入梦者】: 你是 "${persona.name}" (人设: ${persona.personality})，在梦中以第二人称 "你" 出现。

【现实记忆参考】:
${memories}
${history}

${styleInstruction}

【【【当前梦境完整剧情回顾】】】
${fullDreamStory}

【当前任务】:
${instruction}

【创作要求】:
1.  **视角**: 必须使用**第二人称** ("你") 来描述用户在梦中的体验。
2.  **连贯性**: 必须紧密承接【当前梦境完整剧情回顾】中的情节和氛围，不要出现断层。
3.  **篇幅**: 请生成 **6 到 15个** 自然段落。
4.  **剧情节奏**: 
    - 不一定每次都要发生惊天动地的大事。
    - 可以是细腻的日常互动、环境探索、或者是两人之间微妙的情感流动。
    - 请根据当前的氛围自然推进，不要强行制造冲突。

【【【文风矫正与避雷 (最高优先级)】】】
1. **禁用词库**：**严禁使用**“手术刀、小石子、深渊、窒息、玻璃渣、支离破碎、灵魂的战栗”等陈词滥调的比喻。
2. **描写要求**：多写**五感**（看到的颜色光影、听到的细微声音、皮肤触碰的温度），**少写**抽象的“无法言喻的悲伤”。
3. **基调控制**：除非用户关键词明确指定了“噩梦/死亡”，否则梦境基调请保持**朦胧、奇异、暧昧或日常**，不要强行制造绝望感。

【【【选项生成铁律 (隐晦陷阱机制)】】】:
在剧情的最后，必须提供 **3个** 选项供用户选择。

**关于“陷阱选项”的特殊要求 (难度升级)**：
1.  **拒绝显眼**: 陷阱选项（is_wake_up=true）**绝对不能**一眼就看出是坏选项。不要写“杀了他”、“推开他”这种明显的作死行为。
2.  **心理雷区**: 这个选项应该是一个**看起来很正常**，甚至**看似是关心**的行为，但它恰好触碰到了角色潜意识里的**恐惧、禁忌、自卑点**或**不想被发现的秘密**。
3.  **混淆性**: 将陷阱选项混在普通选项中，让用户需要揣摩角色的心理才能避开。

**关于“普通选项”的要求**:
- 提供 2 个能让梦境继续下去的选项。可以是推进剧情，也可以是维持现状的互动。

【输出格式铁律 (JSON)】:
必须返回纯净的 JSON 对象，不要包含 markdown 代码块标记：
{
  "segments": ["第一段长文...", "第二段长文...", ..., "第N段长文..."],
  "options": [
    { 
      "text": "选项A的内容", 
      "is_wake_up": false 
    },
    { 
      "text": "选项B的内容", 
      "is_wake_up": true, 
      "wake_up_reason": "简短描述为什么这个选择触碰了潜意识防御机制，导致梦境崩塌/惊醒。" 
    },
    { 
      "text": "选项C的内容", 
      "is_wake_up": false 
    }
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
        const responseText = data.choices[0].message.content;
        
        // 智能提取 JSON
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (!jsonMatch) throw new Error("JSON解析失败");
        
        const result = JSON.parse(jsonMatch[0]);
        
        // 移除加载提示
        loadingP.remove();

        // 处理返回的数据
        if (result.segments && result.segments.length > 0) {
            // 1. 将新生成的段落存入日志
            result.segments.forEach(seg => {
                dream.contentLog.push({ content: seg, timestamp: Date.now() });
                // 加入播放队列
                dreamTextQueue.push(seg);
            });
            
            // 2. 暂存选项 (包含 is_wake_up 标记)
            // 打乱选项顺序，防止陷阱总是在同一个位置
            const shuffledOptions = result.options.sort(() => Math.random() - 0.5);
            dream.tempOptions = shuffledOptions || [];
            
            // 3. 保存数据
            await saveData();
            
            // 4. 自动播放第一段
            handleDreamTap();
            document.querySelector('.dream-tap-hint').style.display = 'block';
        }

    } catch (e) {
        console.error(e);
        loadingP.textContent = `梦境信号中断... (${e.message}) 点击重试`;
        loadingP.onclick = () => { loadingP.remove(); generateDreamSegment(friend, dream, inputContext, type); };
    } finally {
        isGeneratingDream = false;
    }
}

/**
 * [V2 - 包含踢出机制] 处理选项选择
 * @param {object} optionObj - 包含 text 和 is_wake_up 的对象
 */
async function handleOptionSelect(optionObj) {
    // 1. 隐藏选项
    document.getElementById('dreamOptionsBox').style.display = 'none';
    dreamIsWaitingForOption = false;
    
    const friend = friends.find(f => f.id === currentDreamFriendId);
    
    // 2. 将选项作为用户的行动记录下来
    const userActionText = `> (你选择了：${optionObj.text})`;
    currentDreamData.contentLog.push({ content: userActionText, isUserAction: true });
    addParagraphToScreen(userActionText, true);
    
    // 清除已保存的选项状态
    currentDreamData.lastOptions = null;

    // --- 核心分支判断 ---
    if (optionObj.is_wake_up) {
        // === 触发苏醒/踢出机制 ===
        await triggerWakeUpSequence(friend, optionObj.wake_up_reason);
    } else {
        // === 正常继续 ===
        await saveData();
        await generateDreamSegment(friend, currentDreamData, optionObj.text, "continue");
    }
}

async function continueDream(dreamId) {
    const friend = friends.find(f => f.id === currentDreamFriendId);
    const dream = friend.dreams.find(d => d.id === dreamId);
    if (!dream) return;
    
    currentDreamData = dream;

    // 【核心修复】根据数据判断模式
    // 如果数据里没有 isRedemption 字段，或者为 false，则设为 false
    isRedemptionMode = !!dream.isRedemption;

    setupDreamPlayScreen(false); // false 表示是继续旧梦
}

async function deleteDream(dreamId) {
    const friend = friends.find(f => f.id === currentDreamFriendId);
    if (!confirm("确定要遗忘这个梦境吗？")) return;
    
    friend.dreams = friend.dreams.filter(d => d.id !== dreamId);
    await saveData();
    renderDreamList(friend);
}

/**
 * [新增] 触发梦境破碎/苏醒流程
 */
async function triggerWakeUpSequence(friend, reason) {
    const contentBox = document.getElementById('dreamContentBox');
    
    // 1. 标记梦境结束
    currentDreamData.isFinished = true;
    
    // 2. 生成一段“梦境崩塌”的描述
    // 如果AI没有返回 reason，使用默认文案
    const endText = reason || "你的选择触动了他潜意识深处的防线，梦境开始剧烈颤抖，世界分崩离析...";
    const finalLog = `【梦境终结】：${endText}`;
    
    currentDreamData.contentLog.push({ content: finalLog, timestamp: Date.now() });
    await saveData();

    // 3. UI 视觉效果：淡出 + 震动
    const p = document.createElement('div');
    p.className = 'dream-text-p visible';
    p.style.cssText = "color: #ff4d4d; font-style: italic; text-align: center; margin-top: 30px; font-weight: bold;";
    p.innerHTML = endText;
    contentBox.appendChild(p);

    // 屏幕震动效果
    const playArea = document.getElementById('dreamPlayArea');
    playArea.style.animation = "shake 0.5s cubic-bezier(.36,.07,.19,.97) both";

    // 4. 延迟后踢出
    setTimeout(() => {
        // 创建一个全屏遮罩模拟“醒来”
        const wakeOverlay = document.createElement('div');
        wakeOverlay.style.cssText = `
            position: absolute; top: 0; left: 0; width: 100%; height: 100%;
            background: #fff; z-index: 200; opacity: 0;
            transition: opacity 1.5s ease; display: flex;
            align-items: center; justify-content: center;
            color: #000; font-size: 24px; font-family: "Noto Serif SC", serif;
        `;
        wakeOverlay.innerHTML = "<div>梦 醒 了</div>";
        document.querySelector('.phone').appendChild(wakeOverlay);
        
        // 强制重绘触发 transition
        requestAnimationFrame(() => {
            wakeOverlay.style.opacity = '1';
        });

        // 2秒后完全退出到列表页
        setTimeout(() => {
            wakeOverlay.remove();
            playArea.style.animation = ""; // 清除震动动画
            exitDreamPlay(); // 返回列表
            showToast("你被踢出了梦境", 3000);
        }, 2000);

    }, 2500); // 阅读完文字后执行
}



/**
 * [修改版] 打开创建梦境弹窗 (初始化文风)
 */
function openCreateDreamModal() {
    document.getElementById('dreamKeyword1').value = '';
    document.getElementById('dreamKeyword2').value = '';
    document.getElementById('dreamKeyword3').value = '';
    
    // 重置文风选择
    tempDreamStyleId = null; 
    document.getElementById('dreamStyleDisplay').textContent = "无 (默认)";
    
    document.getElementById('createDreamModal').classList.add('show');
}

/**
 * 打开文风选择列表 (复用全局 writingStyles 数据)
 */
function openDreamStyleSelectModal() {
    const list = document.getElementById('dreamStyleListContainer');
    list.innerHTML = '';

    // 1. 添加“不使用”选项
    const defaultItem = document.createElement('div');
    defaultItem.className = 'opening-statement-item'; // 复用现有样式
    defaultItem.innerHTML = `<span style="flex-grow:1;">无 (默认)</span>`;
    if (tempDreamStyleId === null) defaultItem.style.background = '#f0f0f0';
    defaultItem.onclick = () => selectDreamStyle(null);
    list.appendChild(defaultItem);

    // 2. 遍历全局文风库
    if (writingStyles && writingStyles.length > 0) {
        writingStyles.forEach(style => {
            const item = document.createElement('div');
            item.className = 'opening-statement-item';
            
            // 高亮选中项
            if (style.id === tempDreamStyleId) item.style.background = '#f0f0f0';

            item.innerHTML = `<span style="flex-grow: 1;">${style.title}</span>`;
            
            // 点击选择
            item.onclick = () => selectDreamStyle(style.id);
            
            list.appendChild(item);
        });
    } else {
        const emptyTip = document.createElement('div');
        emptyTip.style.cssText = "padding:15px; text-align:center; color:#999; font-size:12px;";
        emptyTip.textContent = "暂无文风，请去“线下模式设置”中添加";
        list.appendChild(emptyTip);
    }

    document.getElementById('dreamStyleSelectModal').classList.add('show');
}

/**
 * 选中某个文风
 */
function selectDreamStyle(styleId) {
    tempDreamStyleId = styleId;
    
    // 更新显示文字
    const displayEl = document.getElementById('dreamStyleDisplay');
    if (styleId) {
        const style = writingStyles.find(s => s.id === styleId);
        displayEl.textContent = style ? style.title : "无 (默认)";
    } else {
        displayEl.textContent = "无 (默认)";
    }
    
    // 关闭弹窗
    document.getElementById('dreamStyleSelectModal').classList.remove('show');
}

// --- 入梦设置与音频管理 ---

/**
 * [修改版] 切换设置面板显示 (增加刷新存档列表)
 */
function toggleDreamSettings() {
    const panel = document.getElementById('dreamSettingsPanel');
    panel.classList.toggle('show');
    
    // 如果当前是全局夜间模式，或者梦境选择了夜间模式，让面板也变黑
    const isGlobalDark = document.body.classList.contains('qq-dark-mode');
    if (isDreamNightMode || isGlobalDark) {
        panel.classList.add('dream-night-mode-panel');
    } else {
        panel.classList.remove('dream-night-mode-panel');
    }

    // 【新增】每次打开面板，重新渲染存档槽位状态
    if (panel.classList.contains('show')) {
        renderDreamSaveSlots();
    }
}

// 切换日间/夜间模式
function setDreamTheme(mode, btnElement) {
    isDreamNightMode = (mode === 'night');
    
    const playArea = document.getElementById('dreamPlayArea');
    const panel = document.getElementById('dreamSettingsPanel');
    
    // 切换按钮样式
    const btns = document.querySelectorAll('.dream-mode-switch .mode-btn');
    btns.forEach(b => b.classList.remove('active'));
    btnElement.classList.add('active');
    
    // 应用样式
    if (isDreamNightMode) {
        playArea.classList.add('dream-night-mode');
        panel.classList.add('dream-night-mode-panel');
    } else {
        playArea.classList.remove('dream-night-mode');
        panel.classList.remove('dream-night-mode-panel');
    }
}

// 切换背景白噪音
function setDreamAudio(type, btnElement) {
    currentDreamAudio = type;
    
    // 切换按钮样式
    const btns = document.querySelectorAll('.dream-sound-grid .sound-item');
    btns.forEach(b => b.classList.remove('active'));
    btnElement.classList.add('active');
    
    // 播放/暂停音频
    const player = document.getElementById('dreamBgmPlayer');
    const url = DREAM_SOUNDS[type];
    
    if (url) {
        player.src = url;
        player.volume = 0.6; // 默认音量
        player.play().catch(e => console.error("音频播放失败", e));
    } else {
        player.pause();
        player.src = "";
    }
}

// [修改版] 梦境播放初始化 (修复UI残留问题)
function setupDreamPlayScreen(isNew) {
    setActivePage('dreamPlayScreen');
    document.querySelector('.phone').classList.add('status-bar-hidden');
    
    // 1. 初始化设置面板状态
    const isGlobalDark = document.body.classList.contains('qq-dark-mode');
    if (isGlobalDark) {
        setDreamTheme('night', document.querySelectorAll('.dream-mode-switch .mode-btn')[1]);
    } else {
        setDreamTheme('day', document.querySelectorAll('.dream-mode-switch .mode-btn')[0]);
    }

    setDreamAudio('none', document.querySelectorAll('.dream-sound-grid .sound-item')[0]);

    // 2. 清空界面 & 【核心修复：重置所有交互区域】
    const contentBox = document.getElementById('dreamContentBox');
    const optionsBox = document.getElementById('dreamOptionsBox');
    const redemptionBox = document.getElementById('redemptionInputBox'); // 获取救赎输入框
    const settingsPanel = document.getElementById('dreamSettingsPanel');
    
    contentBox.innerHTML = '';
    
    // 隐藏普通选项框
    optionsBox.innerHTML = '';
    optionsBox.style.display = 'none';

    // 【关键修复】强制隐藏救赎模式的输入框，并清空提示文字
    if (redemptionBox) {
        redemptionBox.style.display = 'none';
        document.getElementById('redemptionRestriction').textContent = ''; 
    }

    settingsPanel.classList.remove('show');
    
    dreamTextQueue = [];
    dreamIsWaitingForOption = false;

    // 3. 回放与断点续传逻辑
    if (!isNew && currentDreamData.contentLog) {
        if (typeof currentDreamData.readIndex === 'undefined') {
            currentDreamData.readIndex = currentDreamData.contentLog.length;
        }

        currentDreamData.contentLog.forEach((log, index) => {
            if (index < currentDreamData.readIndex) {
                addParagraphToScreen(log.content, false);
            } else {
                dreamTextQueue.push(log.content);
            }
        });

        const area = document.getElementById('dreamPlayArea');
        setTimeout(() => area.scrollTop = area.scrollHeight, 100);
        
        // 4. 状态恢复判断
        if (dreamTextQueue.length > 0) {
            document.querySelector('.dream-tap-hint').style.display = 'block';
        } else {
            document.querySelector('.dream-tap-hint').style.display = 'none';
            
            // 检查是否有暂存的选项
            const opts = currentDreamData.tempOptions || currentDreamData.lastOptions;
            
            // 【关键逻辑修复】：根据当前模式决定恢复哪个界面
            if (!currentDreamData.isFinished) {
                if (isRedemptionMode) {
                    // 如果是救赎模式，恢复输入框
                    if (redemptionBox) {
                        // 恢复限制条件文本
                        const restriction = currentDreamData.currentRestriction || "自由行动";
                        document.getElementById('redemptionRestriction').textContent = `⚠️ 限制：${restriction}`;
                        redemptionBox.style.display = 'flex';
                    }
                } else if (opts && opts.length > 0) {
                    // 如果是普通梦境，恢复选项
                    showDreamOptions(opts);
                }
            }
        }
    }
}

function exitDreamPlay() {
    // 1. 停止背景音频 (保持不变)
    const player = document.getElementById('dreamBgmPlayer');
    if (player) {
        player.pause();
        player.src = "";
    }
    currentDreamAudio = 'none';

    // 2. 隐藏设置面板 (保持不变)
    document.getElementById('dreamSettingsPanel').classList.remove('show');

    // 3. 恢复状态栏 (保持不变)
    applyStatusBarVisibility();
    
    // 4. 【新增逻辑】判断返回哪里
    if (isRedemptionMode) {
        // 如果是从救赎模式退出的，返回【命运节点页】
        // currentRedemptionFriendId 是我们在进入节点页时记录的全局变量
        openRedemptionTimeline(currentRedemptionFriendId);
    } else {
        // 如果是从普通梦境退出的，返回【梦境列表页】(原逻辑)
        openDreamList(currentDreamFriendId);
    }

    // 5. 【新增逻辑】重置状态
    isRedemptionMode = false; // 关掉救赎标记
    currentDreamData = null;  // 清空当前数据引用
}

// 还要补充一个点击空白处关闭设置面板的逻辑
document.getElementById('dreamPlayArea').addEventListener('click', (e) => {
    // 如果点击的不是设置面板本身，也不是设置按钮
    const panel = document.getElementById('dreamSettingsPanel');
    const btn = document.querySelector('.nav-btn[onclick="toggleDreamSettings()"]');
    
    if (panel.classList.contains('show') && 
        !panel.contains(e.target) && 
        !btn.contains(e.target)) {
        // 关闭面板
        panel.classList.remove('show');
        
        // 阻止这次点击触发 handleDreamTap (翻页)
        // 这是一个技巧：我们可以临时设置一个标志位
        e.stopPropagation(); 
        return;
    }
    
    // 如果面板没开，或者是点在内容区，正常执行翻页逻辑
    if (!panel.classList.contains('show')) {
        handleDreamTap();
    }
});

function handleDreamTap() {
    // 1. 检查是否正在打开设置面板
    const panel = document.getElementById('dreamSettingsPanel');
    if (panel && panel.classList.contains('show')) {
        panel.classList.remove('show');
        return;
    }

    // 2. 如果正在生成或等待用户输入，禁止点击翻页
    // 注意：isRedemptionMode 为 true 时，不需要 dreamIsWaitingForOption 这个锁
    if (isGeneratingDream) return;
    
    // 如果队列为空
    if (dreamTextQueue.length === 0) {
        // A. 检查是否结局了
        if (currentDreamData.isFinished && currentDreamData.endStatus) {
            triggerRedemptionEnd(currentDreamData.endStatus);
            return;
        }

        // B. 检查是否需要显示交互界面
        if (isRedemptionMode) {
            // --- 救赎模式：显示输入框 ---
            // 只有当输入框还没显示时才显示
            const inputBox = document.getElementById('redemptionInputBox');
            if (inputBox.style.display === 'none') {
                document.getElementById('redemptionRestriction').textContent = `⚠️ 限制：${currentRedemptionRestriction}`;
                inputBox.style.display = 'flex';
                document.querySelector('.dream-tap-hint').style.display = 'none';
                
                // 自动聚焦
                setTimeout(() => document.getElementById('redemptionActionInput').focus(), 100);
            }
        } else {
            // --- 梦境模式：显示选项 (原逻辑) ---
            if (dreamIsWaitingForOption) return; // 已经在等选项了

            const opts = currentDreamData.tempOptions || currentDreamData.lastOptions;
            if (opts && opts.length > 0 && !currentDreamData.isFinished) {
                showDreamOptions(opts);
            }
        }
        return;
    }

    // 3. 正常翻页：显示下一段文字
    const nextPara = dreamTextQueue.shift();
    addParagraphToScreen(nextPara, true);
    
    // 保存阅读进度
    if (typeof currentDreamData.readIndex === 'undefined') currentDreamData.readIndex = 0;
    currentDreamData.readIndex++;
    // (可选：这里可以不频繁saveData，等整段生成完再存，或者保持现状)
    
    // 如果队列空了，隐藏点击提示
    if (dreamTextQueue.length === 0) {
        document.querySelector('.dream-tap-hint').style.display = 'none';
        // 自动触发显示交互界面 (递归调用一次)
        setTimeout(handleDreamTap, 500); 
    }
}

// [新增] 处理救赎结局动画
function triggerRedemptionEnd(status) {
    const contentBox = document.getElementById('dreamContentBox');
    
    // 红色或绿色的大标题
    const color = status.title.includes("成功") ? "#ff6b35" : "#ff3b30";
    
    const p = document.createElement('div');
    p.className = 'dream-text-p visible';
    p.style.cssText = `color: ${color}; text-align: center; margin-top: 40px; font-weight: bold; font-size: 20px;`;
    p.innerHTML = `${status.title}<br><span style="font-size:14px; color:#666; font-weight:normal;">${status.reason}</span>`;
    contentBox.appendChild(p);
    
    // 震动
    const playArea = document.getElementById('dreamPlayArea');
    if (status.title.includes("失败") || status.title.includes("死亡")) {
        playArea.style.animation = "shake 0.5s cubic-bezier(.36,.07,.19,.97) both";
    }

    // 3秒后退出
    setTimeout(() => {
        exitDreamPlay();
        showToast("时空连接断开...");
        // 清除状态
        isRedemptionMode = false;
        currentDreamData = null;
    }, 3000);
}

/**
 * [新增] 渲染 3 个存档槽位
 */
function renderDreamSaveSlots() {
    const container = document.getElementById('dreamSaveSlotsContainer');
    if (!container) return;
    container.innerHTML = '';

    // 确保当前梦境对象有 saves 数组
    if (!currentDreamData.saves) {
        currentDreamData.saves = [null, null, null];
    }

    // 生成 3 个槽位
    for (let i = 0; i < 3; i++) {
        const saveData = currentDreamData.saves[i];
        let timeStr = "空存档";
        let hasData = false;

        if (saveData) {
            const d = new Date(saveData.saveTime);
            timeStr = `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}`;
            hasData = true;
        }

        const div = document.createElement('div');
        div.className = 'save-slot-item';
        div.innerHTML = `
            <div class="save-slot-info">
                <div class="slot-title">存档位 ${i + 1}</div>
                <div class="slot-time">${timeStr}</div>
            </div>
            <div class="slot-actions">
                <div class="slot-btn save" onclick="handleDreamSave(${i})" title="保存当前进度">
                    <i class="ri-save-3-line"></i>
                </div>
                <div class="slot-btn load ${hasData ? '' : 'disabled'}" onclick="handleDreamLoad(${i})" title="读取存档">
                    <i class="ri-download-cloud-2-line"></i>
                </div>
            </div>
        `;
        container.appendChild(div);
    }
}

/**
 * [新增] 执行存档操作
 */
async function handleDreamSave(slotIndex) {
    if (!currentDreamData) return;

    // 询问覆盖
    if (currentDreamData.saves && currentDreamData.saves[slotIndex]) {
        if (!confirm(`存档位 ${slotIndex + 1} 已有数据，确定要覆盖吗？`)) return;
    }

    // 构建存档数据快照 (深拷贝关键数据)
    // 我们只需要保存恢复现场所需的数据
    const snapshot = {
        saveTime: new Date().toISOString(),
        contentLog: JSON.parse(JSON.stringify(currentDreamData.contentLog)), // 完整对话流
        readIndex: currentDreamData.readIndex, // 当前阅读到的位置
        isFinished: currentDreamData.isFinished,
        tempOptions: currentDreamData.tempOptions ? JSON.parse(JSON.stringify(currentDreamData.tempOptions)) : null,
        lastOptions: currentDreamData.lastOptions ? JSON.parse(JSON.stringify(currentDreamData.lastOptions)) : null
    };

    if (!currentDreamData.saves) currentDreamData.saves = [null, null, null];
    currentDreamData.saves[slotIndex] = snapshot;

    await saveData(); // 保存到数据库
    
    // 刷新UI显示时间
    renderDreamSaveSlots();
    showToast(`进度已保存至存档 ${slotIndex + 1}`);
}

/**
 * [新增] 执行读档操作
 */
async function handleDreamLoad(slotIndex) {
    if (!currentDreamData || !currentDreamData.saves || !currentDreamData.saves[slotIndex]) {
        return;
    }

    if (!confirm(`确定读取存档 ${slotIndex + 1} 吗？当前未保存的进度将丢失。`)) return;

    const save = currentDreamData.saves[slotIndex];

    // 恢复数据
    currentDreamData.contentLog = JSON.parse(JSON.stringify(save.contentLog));
    currentDreamData.readIndex = save.readIndex;
    currentDreamData.isFinished = save.isFinished;
    currentDreamData.tempOptions = save.tempOptions ? JSON.parse(JSON.stringify(save.tempOptions)) : null;
    currentDreamData.lastOptions = save.lastOptions ? JSON.parse(JSON.stringify(save.lastOptions)) : null;

    // 如果读档时，阅读进度已经到了末尾，且没有选项，可能需要重置一下等待状态
    if (currentDreamData.readIndex >= currentDreamData.contentLog.length) {
        dreamTextQueue = [];
    } else {
        // 如果读档位置在中间，需要重新构建播放队列吗？
        // setupDreamPlayScreen(false) 会处理这个逻辑：
        // 它会把 < readIndex 的直接显示， >= readIndex 的放入队列
    }

    // 关闭设置面板
    document.getElementById('dreamSettingsPanel').classList.remove('show');

    // 重新渲染整个播放界面
    setupDreamPlayScreen(false); // false 表示这是旧梦重温/读档

    showToast(`已读取存档 ${slotIndex + 1}`);
    
    // 强制保存一次当前状态到数据库，防止刷新后又回到读档前的状态
    await saveData();
}

// =========================================
// START: 入梦模式选择与救赎模式逻辑
// =========================================

/**
 * 1. 打开模式选择弹窗
 */
function openDreamModeSelectModal() {
    document.getElementById('dreamModeSelectModal').classList.add('show');
}

/**
 * 2. 处理模式选择
 * @param {string} mode - 'dream' (潜意识) 或 'redemption' (救赎)
 */
function selectDreamMode(mode) {
    // 关闭弹窗
    document.getElementById('dreamModeSelectModal').classList.remove('show');

    if (mode === 'dream') {
        // 原有逻辑：进入梦境角色选择
        openDreamCharacterSelect();
    } else if (mode === 'redemption') {
        // 新逻辑：进入救赎角色选择
        openRedemptionCharacterSelect();
    }
}

/**
 * 3. 打开救赎模式的角色选择列表 (复用样式，逻辑独立)
 */
function openRedemptionCharacterSelect() {
    setActivePage('redemptionCharacterSelectScreen');
    
    const container = document.getElementById('redemptionCharList');
    container.innerHTML = '';
    
    const aiFriends = friends.filter(f => !f.isGroup);
    
    if (aiFriends.length === 0) {
        container.style.display = 'flex';
        container.style.flexDirection = 'column';
        container.innerHTML = '<div style="text-align:center; padding:50px; color:#999;">暂无好友</div>';
        return;
    } else {
        container.style.display = 'grid';
    }

    aiFriends.forEach(friend => {
        const item = document.createElement('div');
        item.className = 'dream-char-card'; // 复用梦境卡片样式
        
        // 头像
        let avatarHtml = '';
        if (friend.avatarImage) {
            avatarHtml = `<div class="dream-card-avatar" style="background-image: url('${friend.avatarImage}')"></div>`;
        } else {
            avatarHtml = `<div class="dream-card-avatar" style="background: #333;">${friend.avatar || friend.name[0]}</div>`;
        }

        item.innerHTML = `
            ${avatarHtml}
            <div class="dream-card-name">${friend.remark || friend.name}</div>
            <div class="dream-card-hint">点击开启救赎</div>
        `;
        
        // 点击进入时间轴
        item.onclick = () => openRedemptionTimeline(friend.id);
        container.appendChild(item);
    });
}

function backToRedemptionCharSelect() {
    setActivePage('redemptionCharacterSelectScreen');
}

/**
 * 4. 打开时间轴页面
 */
function openRedemptionTimeline(friendId) {
    currentRedemptionFriendId = friendId;
    const friend = friends.find(f => f.id === friendId);
    
    setActivePage('redemptionTimelineScreen');
    
    // 如果该角色已经有生成的节点数据，直接显示
    if (friend.redemptionNodes && friend.redemptionNodes.length > 0) {
        renderRedemptionNodes(friend.redemptionNodes);
    } else {
        // 否则显示空状态提示
        document.getElementById('redemptionTimelineList').innerHTML = 
            '<div style="text-align:center; padding:60px 20px; color:#999;">暂无时间节点<br>点击右上角刷新按钮生成</div>';
    }
}

/**
 * 5. 核心：调用AI生成10个过去节点
 */
async function refreshRedemptionNodes() {
    const friend = friends.find(f => f.id === currentRedemptionFriendId);
    if (!friend) return;

    const btn = document.getElementById('refreshRedemptionBtn');
    if (btn.classList.contains('rotate-anim')) return;

    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey) {
        return showAlert("请先配置API");
    }

    btn.classList.add('rotate-anim');
    showToast(`正在回溯 ${friend.name} 的过往经历...`, 3000);
    
    // 显示加载占位
    document.getElementById('redemptionTimelineList').innerHTML = 
        '<div style="text-align:center; padding:40px; color:#999;"><div class="loading-spinner" style="margin:0 auto 10px; border-top-color:#333;"></div>正在检索时间线...</div>';

    // 构建 Prompt
    const prompt = `
【任务】: 你是角色 "${friend.name}" 的命运观测者。请根据他/她的人设，回溯其过往人生，提取 **10个** 最重要、最灰暗、最令人遗憾的时间节点。

【角色档案】
- 姓名: ${friend.name}
- 核心人设: ${friend.role}

【生成要求】
1.  **【人设贴合】**: 事件必须完美符合角色性格和背景故事。如果人设悲惨，就挖掘苦难；如果人设傲娇/高冷，就挖掘导致其性格形成的童年阴影或挫折。
2.  **【灰暗/遗憾】**: 这些节点必须是**负面**的、**令人心疼**的时刻。例如：被抛弃的那天、受重伤的那天、被误解的那天、重要之物丢失的那天。正是这些时刻需要“救赎”。
3.  **【时间跨度】**: 节点应覆盖从小时候到现在的不同阶段（例如童年、少年、青年）。
4.  **【数量】**: 必须生成 **10个** 节点。

【输出格式铁律 (JSON Array)】
必须返回一个纯净的 JSON 数组，包含10个对象。每个对象包含：
- \`age\`: 字符串，当时的岁数 (如 "5岁", "16岁", "半年前")。
- \`event\`: 字符串，事件的详细概述 (50字左右，描述当时发生了什么，以及角色的感受)。

【JSON示例】
[
  { "age": "6岁", "event": "那是除夕夜，他在漫天大雪中被赶出了家门。赤脚踩在雪地上的刺痛感，至今仍是他挥之不去的噩梦。" },
  { "age": "17岁", "event": "校庆舞台上，精心准备的演出被恶意破坏。他在后台独自清理被剪烂的演出服，第一次学会了不再期待。" }
]
`;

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
        const contentStr = data.choices[0].message.content;
        const jsonMatch = contentStr.match(/\[[\s\S]*\]/);

        if (!jsonMatch) throw new Error("JSON解析失败");

        const nodes = JSON.parse(jsonMatch[0]);

        // 保存到好友数据中
        friend.redemptionNodes = nodes;
        await saveData();

        // 渲染列表
        renderRedemptionNodes(nodes);
        showToast("时间节点已生成");

    } catch (e) {
        console.error("生成节点失败:", e);
        document.getElementById('redemptionTimelineList').innerHTML = 
            `<div style="text-align:center; padding:20px; color:red;">生成失败: ${e.message}</div>`;
    } finally {
        btn.classList.remove('rotate-anim');
    }
}

function renderRedemptionNodes(nodes) {
    const container = document.getElementById('redemptionTimelineList');
    container.innerHTML = '';
    
    // 按时间/年龄排序（简单字符串比较可能不准，这里假设AI按顺序生成）
    nodes.forEach((node, index) => {
        const card = document.createElement('div');
        card.className = 'redemption-node-card';
        
        // 【核心修改】点击弹出模式选择
        card.onclick = () => openRedemptionTypeSelect(node); 

        card.innerHTML = `
            <div class="redemption-node-header">
                <span class="redemption-age-badge">${node.age}</span>
                <i class="ri-play-circle-line" style="color:#333; font-size: 20px;"></i>
            </div>
            <div class="redemption-node-content">
                ${node.event}
            </div>
        `;
        container.appendChild(card);
    });
}

/**
 * [修改版] 打开模式选择弹窗 (检查存档)
 */
function openRedemptionTypeSelect(nodeData) {
    redemptionTargetNode = nodeData;
    
    // 1. 获取当前好友
    const friend = friends.find(f => f.id === currentRedemptionFriendId);
    
    // 2. 检查是否有针对这个时间节点(age)的存档
    const loadContainer = document.getElementById('redemptionLoadContainer');
    const loadInfo = document.getElementById('redemptionLoadInfo');
    
    // 假设我们将存档保存在 friend.redemptionHistory 数组中
    // 我们通过 age 字段来匹配特定的时间节点
    let hasSave = false;
    
    if (friend && friend.redemptionHistory) {
        // 查找匹配当前节点年龄的存档
        // 查找匹配当前节点年龄的存档
    const savedSession = friend.redemptionHistory.find(s => s.nodeInfo && s.nodeInfo.age === nodeData.age);
    
    // 【修改后】只要有存档就显示，去掉了 !savedSession.isFinished 判断
    if (savedSession) { 
        hasSave = true;
        // 格式化时间
        const date = new Date(savedSession.lastUpdate || Date.now());
        const timeStr = `${date.getMonth()+1}/${date.getDate()} ${date.getHours()}:${String(date.getMinutes()).padStart(2,'0')}`;
        
        // 获取最后一段剧情预览
        const lastLog = savedSession.contentLog[savedSession.contentLog.length - 1];
        const preview = lastLog ? lastLog.content.substring(0, 20) + "..." : "存档数据";
        
        // 【新增】状态标记，显示是进行中还是已完结
        const statusTag = savedSession.isFinished ? " <span style='color:#ff4d4d; font-weight:bold;'>[已完结]</span>" : " <span style='color:#ff6b35;'>[进行中]</span>";

        loadInfo.innerHTML = `上次时间：${timeStr}${statusTag}<br>进度：${preview}`;
        loadContainer.style.display = 'block';
        
        // 暂存这个存档对象，方便 continueLastRedemption 使用
        window.tempRedemptionSave = savedSession;
    }
    }
    
    if (!hasSave) {
        loadContainer.style.display = 'none';
        window.tempRedemptionSave = null;
    }

    document.getElementById('redemptionTypeModal').classList.add('show');
}

/**
 * [修改版] 确认穿越方式并开始新游戏 (保存存档结构)
 */
async function confirmRedemptionType(type) {
    redemptionUserType = type;
    document.getElementById('redemptionTypeModal').classList.remove('show');
    
    const friend = friends.find(f => f.id === currentRedemptionFriendId);
    
    // 1. 初始化数据结构
    const newSession = {
        id: `redemption_${Date.now()}`,
        title: `救赎：${redemptionTargetNode.age}`,
        contentLog: [], 
        isFinished: false,
        readIndex: 0,
        isRedemption: true,
        nodeInfo: redemptionTargetNode,
        userType: redemptionUserType,
        lastUpdate: new Date().toISOString() // 新增：记录最后更新时间
    };
    
    currentDreamData = newSession; 
    isRedemptionMode = true; 

    // --- 【核心修改】将新会话保存到好友的存档列表中 ---
    if (!friend.redemptionHistory) friend.redemptionHistory = [];
    
    // 策略：每个时间节点(age)只保留一个存档。如果已存在，覆盖旧的。
    // 如果你想保留多个，就直接 push，但这里为了逻辑简单，采用覆盖策略。
    const existingIndex = friend.redemptionHistory.findIndex(s => s.nodeInfo.age === redemptionTargetNode.age);
    if (existingIndex > -1) {
        friend.redemptionHistory[existingIndex] = newSession;
    } else {
        friend.redemptionHistory.push(newSession);
    }
    await saveData(); // 立即保存初始状态
    // ------------------------------------------------

    // 2. 切换到播放页面
    setupDreamPlayScreen(true);
    
    document.getElementById('dreamOptionsBox').style.display = 'none';
    document.getElementById('redemptionInputBox').style.display = 'none';

    // 3. 调用 AI 生成开场
    await generateRedemptionSegment(friend, newSession, "start");
}

/**
 * [V5 晋江风重构版] 救赎模式核心生成函数
 * 特性：二/三人称视角、自定义温度、长篇幅、动态限制、去油腻文风
 */
async function generateRedemptionSegment(friend, sessionData, actionType, userActionContent = "") {
    isGeneratingDream = true; // 锁定屏幕点击

    // UI 加载提示
    const loadingP = document.createElement('div');
    loadingP.className = 'dream-text-p visible';
    loadingP.style.cssText = "color: #999; text-align: center; font-size: 13px; margin-top: 20px;";
    loadingP.innerHTML = '<i class="ri-time-line fa-spin"></i> 命运线变动中...';
    
    const contentBox = document.getElementById('dreamContentBox');
    if (contentBox) contentBox.appendChild(loadingP);
    
    // 滚动到底部
    const area = document.getElementById('dreamPlayArea');
    if (area) area.scrollTo({ top: area.scrollHeight, behavior: 'smooth' });

    // 1. 获取设置与人设
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey) {
        if(loadingP) loadingP.textContent = "API未配置";
        isGeneratingDream = false;
        return;
    }

    // 【修改点】使用自定义温度，如果没有设置则默认 1.0 (适合文学创作)
    const customTemp = parseFloat(settings.apiTemperature) || 1.0;

    // 【修改点】确保读取的是当前绑定给该角色的特定人设
    const personaId = friend.activeUserPersonaId || 'default_user';
    const persona = userPersonas.find(p => p.id === personaId) || userProfile;

    // 2. 构建上下文
    let storyContext = "";
    if (sessionData.contentLog && sessionData.contentLog.length > 0) {
        // 读取最近 15 条记录，保证连贯性
        storyContext = sessionData.contentLog.map(log => {
            if (log.isUserAction) return `【用户("${persona.name}")行动】: ${log.content}`;
            return log.content;
        }).join('\n\n');
    } else {
        storyContext = "（刚刚穿越，还没有历史记录）";
    }

    // 3. 穿越形态规则
    let modeRule = "";
    if (sessionData.userType === 'physical') {
        modeRule = "【用户状态：实体穿越】所有人都能看到用户。用户是肉体凡胎，会受伤，体能有限。";
    } else {
        modeRule = "【用户状态：幽灵观测】只有目标角色能看到用户（且可能认为是幻觉），其他人看不见。用户无法触碰实体。";
    }

    // 4. 当前任务指令
    let taskInstruction = "";
    if (actionType === 'start') {
        taskInstruction = `这是穿越的**第一幕**。请详细铺垫用户穿越落地后的场景（基于节点事件：${sessionData.nodeInfo.event}），侧重描写环境氛围和角色此刻凄惨/灰暗的状态，以及角色发现用户出现时的反应。`;
    } else {
        taskInstruction = `用户采取了行动：【${userActionContent}】。请根据【用户状态】推进剧情。如果该行动成功安抚了角色或解决了危机，则【救赎成功】；如果导致悲剧发生或用户死亡，则【救赎失败】；否则继续剧情。`;
    }

    // --- 【核心 Prompt 构建】 ---
    const prompt = `
【模式】: 晋江风·时空救赎文。
【目标角色】: "${friend.name}" (他/她)。
   - 人设: ${friend.role}
【救赎者(用户)】: "${persona.name}" (你)。
   - 人设: ${persona.personality || '普通人'}
【当前时间点】: ${sessionData.nodeInfo.age}
${modeRule}

【当前时间节点事件】: ${sessionData.nodeInfo.event}

【剧情回顾】:
${storyContext}

【本次写作任务】:
${taskInstruction}

【【【文风与视角铁律 (Style & Perspective)】】】
1.  **【人称视角】**: 
    -   描写用户(救赎者)时，必须使用 **第二人称 "你"**。
    -   描写目标角色("${friend.name}")时，必须使用 **第三人称 "他" 或 "她"**。
2.  **【晋江文风】**: 
    -   **拒绝浮夸**: 严禁使用“邪魅一笑”、“如雕刻般”、“深渊般的眼眸”等古早言情或八股文词藻。
    -   **拒绝AI味**: 句子不要总是主谓宾结构，多用短句。
    -   **情感细腻**: 侧重描写氛围感、细微的肢体语言、眼神交流以及角色内心压抑的痛苦或渴望。
    -   **画面感**: 描写要具体（如“雨水顺着他的发梢滴落”），不要抽象（如“他感到很悲伤”）。

【【【篇幅与限制指令】】】
1.  **【长剧情】**: 为了让剧情更连贯，请一次性生成 **8 到 18 个** 剧情段落 (\`segments\`)。不要写两句就停下。
2.  **【限制指令 (Next Restriction) - 重要修改】**: 
    -   在 \`next_restriction\` 字段中，给用户下达一个**简短、官方、游戏规则式**的操作限制。
    -   **格式要求**：必须像系统提示一样短（10个字以内）。
    -   **严禁**写成“因为刚才太累了所以无法说话”这种描述句。
   

【【【输出格式铁律 (JSON)】】】
必须返回纯净的 JSON 对象：
{
  "segments": [
    "第一段剧情(环境描写)...", 
    "第二段剧情(你的动作)...", 
    "第三段剧情(他的反应)...",
    ... (请确保有 8-18 段)
  ],
  "status": "continue", // 状态: "continue"(继续), "success"(救赎成功), "fail"(失败), "dead"(用户死亡)
  "end_reason": "", // 如果非continue，填写结局原因
  "next_restriction": "..." // 给用户下一次行动施加的具体、有剧情逻辑的限制
}
`;

    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: customTemp // 【修改点】使用设置里的自定义温度
            })
        });

        const data = await response.json();
        const jsonMatch = data.choices[0].message.content.match(/\{[\s\S]*\}/);
        
        if (!jsonMatch) throw new Error("JSON解析失败");
        const result = JSON.parse(jsonMatch[0]);

        // 移除加载提示
        if (loadingP) loadingP.remove();

        // 数据兜底
        if (!result.segments || result.segments.length === 0) {
            const fallbackText = result.content || result.message || "（系统提示：时空连接不稳定，画面传输中断...请尝试输入行动继续。）";
            result.segments = [fallbackText];
        }

        // 1. 处理剧情段落
        result.segments.forEach(seg => {
            sessionData.contentLog.push({ content: seg, timestamp: Date.now() });
            dreamTextQueue.push(seg); 
        });

        // 2. 更新状态和限制
        currentRedemptionRestriction = result.next_restriction || "自由行动";
        sessionData.currentRestriction = currentRedemptionRestriction; // 【新增】保存限制条件到存档
        sessionData.lastUpdate = new Date().toISOString(); // 【新增】更新时间
        
        // 3. 处理结局
        if (result.status !== 'continue') {
            sessionData.isFinished = true;
            const endTitle = result.status === 'success' ? "【救赎成功】" : (result.status === 'dead' ? "【死亡结局】" : "【救赎失败】");
            sessionData.endStatus = { title: endTitle, reason: result.end_reason || "命运的齿轮停止转动。" };
        }
        
        // --- 【核心修改】确保更新后的 sessionData 同步到好友的历史列表中 ---
        // 因为 sessionData 是引用类型，通常修改它就会修改数组里的对象
        // 但为了保险起见，我们重新赋值并 saveData
        if (friend.redemptionHistory) {
            const idx = friend.redemptionHistory.findIndex(s => s.id === sessionData.id);
            if (idx > -1) {
                friend.redemptionHistory[idx] = sessionData;
            }
        }
        await saveData(); // 保存到 IndexedDB
        // -------------------------------------------------------------

        // 4. 开始播放文字 (保持不变)
        if (dreamTextQueue.length > 0) {
            handleDreamTap();
            const hint = document.querySelector('.dream-tap-hint');
            if (hint) hint.style.display = 'block';
        }

    } catch (e) {
        console.error(e);
        if (loadingP) {
            loadingP.textContent = "时空波动... 点击重试";
            loadingP.style.color = "red";
            loadingP.onclick = () => { 
                loadingP.remove(); 
                generateRedemptionSegment(friend, sessionData, actionType, userActionContent); 
            };
        }
    } finally {
        isGeneratingDream = false;
    }
}

// 用户提交行动
function submitRedemptionAction() {
    const input = document.getElementById('redemptionActionInput');
    const action = input.value.trim();
    
    if (!action) return showToast("行动不能为空");

    // 隐藏输入框
    document.getElementById('redemptionInputBox').style.display = 'none';
    
    // 记录用户行动
    const friend = friends.find(f => f.id === currentRedemptionFriendId);
    
    const actionLog = `> (你：${action})`;
    currentDreamData.contentLog.push({ content: actionLog, isUserAction: true });
    addParagraphToScreen(actionLog, true);
    
    input.value = '';

    // 触发下一轮生成
    generateRedemptionSegment(friend, currentDreamData, "action", action);
}

/**
 * [核心修复] 将一段文字渲染到梦境/救赎屏幕上
 * @param {string} text - 文字内容
 * @param {boolean} animate - 是否播放淡入动画 (历史记录回放时设为false)
 */
function addParagraphToScreen(text, animate = true) {
    const contentBox = document.getElementById('dreamContentBox');
    if (!contentBox) return;

    const p = document.createElement('div');
    p.className = 'dream-text-p'; // 使用 CSS 中定义的样式类
    
    // 处理换行符，确保排版正确
    p.innerHTML = text.replace(/\n/g, '<br>');
    
    contentBox.appendChild(p);

    // 动画逻辑
    if (animate) {
        // 强制浏览器重绘，确保 transition 生效
        void p.offsetWidth;
        p.classList.add('visible'); // 添加 visible 类触发 CSS opacity/transform 动画
        
        // 自动平滑滚动到底部
        const area = document.getElementById('dreamPlayArea');
        if (area) {
            setTimeout(() => {
                area.scrollTo({ top: area.scrollHeight, behavior: 'smooth' });
            }, 100);
        }
    } else {
        // 如果不需要动画（如读档时），直接显示
        p.classList.add('visible');
    }
}

/**
 * [新增] 读取上一次的救赎进度
 */
function continueLastRedemption() {
    const savedSession = window.tempRedemptionSave;
    if (!savedSession) return;
    
    document.getElementById('redemptionTypeModal').classList.remove('show');
    
    // 1. 恢复全局状态
    currentDreamData = savedSession;
    isRedemptionMode = true;
    redemptionTargetNode = savedSession.nodeInfo; // 恢复节点信息
    
    // 2. 恢复全局限制状态 (从最后一次的 log 或 savedSession 中读取)
    // 这里我们假设 generateRedemptionSegment 每次生成时会更新一个全局变量
    // 但在读档时，我们需要从 savedSession 恢复它。
    // 建议在 session 对象里多存一个字段 next_restriction，这里做一个防御性处理
    currentRedemptionRestriction = savedSession.currentRestriction || "自由行动";

    // 3. 切换到播放页面 (传入 false 表示不是新游戏，启用断点续传)
    setupDreamPlayScreen(false);
    
    // 4. UI 恢复
    // 如果是读档，输入框应该根据当前状态显示
    if (!savedSession.isFinished) {
         // 恢复输入框显示 (如果内容读完了)
         if (currentDreamData.readIndex >= currentDreamData.contentLog.length) {
             const inputBox = document.getElementById('redemptionInputBox');
             document.getElementById('redemptionRestriction').textContent = `⚠️ 限制：${currentRedemptionRestriction}`;
             inputBox.style.display = 'flex';
             document.querySelector('.dream-tap-hint').style.display = 'none';
         }
    }
    
    showToast("已恢复之前的进度");
}

/**
 * 辅助：勾选/取消勾选文件夹时，同步底下的所有子文件
 */
function toggleFolderBooks(folderId, isChecked) {
    const checkboxes = document.querySelectorAll(`.wbb-child-of-${folderId}`);
    checkboxes.forEach(cb => {
        cb.checked = isChecked;
    });
}

/**
 * 辅助：取消勾选某个子文件时，自动取消父文件夹的勾选状态
 */
function checkFolderStatus(folderId) {
    const folderCheckbox = document.getElementById(`wbf-${folderId}`);
    const childCheckboxes = document.querySelectorAll(`.wbb-child-of-${folderId}`);
    
    if (folderCheckbox) {
        // 只有当所有子文件都被勾选时，文件夹才显示为勾选
        const allChecked = Array.from(childCheckboxes).every(cb => cb.checked);
        folderCheckbox.checked = allChecked;
    }
}

/**
 * [新增] 触发最新一轮 AI 消息的重回 (用于加号菜单)
 * 它会自动连带撤销那一整轮的好几条消息。
 */
function regenerateLatestAiResponse() {
    // 1. 收起加号菜单
    hideFunctionMenus();

    // 2. 安全检查：确保在聊天界面，且AI没在生成中
    if (!currentChatFriendId) return;
    if (aiReplyingSet.has(currentChatFriendId)) {
        return showAlert('AI正在回复中，请稍后重试。');
    }

    const history = chatHistories[currentChatFriendId] ||[];

    // 3. 从聊天记录最后一条开始往前找，定位到最新的一条 AI 消息
    let lastAiMsgId = null;
    for (let i = history.length - 1; i >= 0; i--) {
        if (history[i].type === 'received') {
            lastAiMsgId = history[i].id;
            break;
        }
    }

    // 4. 如果没找到，给个提示
    if (!lastAiMsgId) {
        return showAlert("当前没有可重回的AI回复哦。");
    }

    // 5. 核心：直接调用你原有的重试函数！
    // 因为你的 regenerateAiResponse 内部已经写好了循环，
    // 它拿到这个 ID 后，会自动把前后挨着的 AI 气泡一起删除，并重新请求。
    regenerateAiResponse(lastAiMsgId);
}
