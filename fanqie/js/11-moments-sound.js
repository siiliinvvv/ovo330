function removeMomentMedia() {
    momentImage = '';
    momentImageDescription = '';
    updateMomentPreviewUI();
}

// --- 动态分组管理函数 ---

function openMomentGroupManager() {
    setActivePage('momentGroupManageScreen');
    
    // 逻辑修改：如果有分组，默认选中第一个；如果没有，置为空
    if (momentGroups.length > 0) {
        // 如果当前没选中，或者选中的是 'default' (旧逻辑残留)，则切换到第一个
        if (!currentMomentGroupId || currentMomentGroupId === 'default') {
            currentMomentGroupId = momentGroups[0].id;
        }
    } else {
        currentMomentGroupId = '';
    }

    renderGroupSelectOptions();
    renderGroupDetails();
}

function backToMomentsFromGroup() {
    // 返回到发现页
    setActivePage('qqApp');
    switchQqTab('activity');
}

function renderGroupSelectOptions() {
    const select = document.getElementById('momentGroupSelect');
    select.innerHTML = ''; // 清空

    if (momentGroups.length === 0) {
        // 如果没有分组，显示占位符
        select.innerHTML = '<option value="">暂无分组</option>';
    } else {
        momentGroups.forEach(group => {
            const option = document.createElement('option');
            option.value = group.id;
            option.textContent = group.name;
            if (group.id === currentMomentGroupId) option.selected = true;
            select.appendChild(option);
        });
    }
}

async function switchMomentGroup(groupId) {
    currentMomentGroupId = groupId;
    await saveData(); // 保存当前选择的状态
    renderGroupDetails();
}

function renderGroupDetails() {
    const actionArea = document.getElementById('groupActionArea');
    const emptyState = document.getElementById('groupEmptyState');
    const list = document.getElementById('groupMemberList');
    
    // 1. 如果没有选中分组（即没有分组的情况）
    if (!currentMomentGroupId || momentGroups.length === 0) {
        actionArea.style.display = 'none';
        emptyState.style.display = 'block';
        // 修改提示语
        emptyState.innerHTML = '<div style="margin-top: 50px;"><i class="ri-folder-add-line" style="font-size: 48px; color: #ccc;"></i><p style="margin-top: 10px;">暂无分组<br>点击右上角 + 号添加</p></div>';
        return;
    }

    // 2. 正常渲染
    actionArea.style.display = 'block';
    emptyState.style.display = 'none';
    list.innerHTML = '';

    const group = momentGroups.find(g => g.id === currentMomentGroupId);
    if (!group) return;

    // ... (渲染好友和NPC成员的逻辑保持不变，请保留原代码中间的遍历部分) ...
    if (group.members) {
        group.members.forEach(friendId => {
            const friend = friends.find(f => f.id === friendId);
            if (friend) list.appendChild(createMemberElement(friend.id, friend.name, friend.avatarImage, friend.avatar, '好友'));
        });
    }
    if (group.npcs) {
        group.npcs.forEach(npc => {
            list.appendChild(createMemberElement(npc.id, npc.name, null, npc.name[0], 'NPC', npc.role));
        });
    }

    // 3. 删除按钮美化 (替换掉原来的 text-align center 的 button 代码)
    // 我们在列表下方添加一个红色的垃圾桶图标
    const deleteContainer = document.createElement('div');
    deleteContainer.style.cssText = "display: flex; justify-content: center; margin-top: 30px; padding-bottom: 30px;";
    deleteContainer.innerHTML = `
        <div onclick="deleteCurrentGroup()" style="
            width: 50px; height: 50px; 
            border-radius: 50%; 
            background: #fff; 
            box-shadow: 0 2px 8px rgba(255, 59, 48, 0.2);
            display: flex; align-items: center; justify-content: center; 
            cursor: pointer; color: #ff3b30; border: 1px solid #ff3b30;">
            <i class="ri-delete-bin-line" style="font-size: 24px;"></i>
        </div>
    `;
    list.appendChild(deleteContainer);
}

function createMemberElement(id, name, img, textAvatar, type, roleDesc = '') {
    const div = document.createElement('div');
    div.className = 'group-member-item';
    
    const avatarHtml = img 
        ? `<div class="member-avatar-small" style="background-image: url('${img}')"></div>`
        : `<div class="member-avatar-small">${textAvatar}</div>`;
        
    const badgeClass = type === 'NPC' ? 'npc-badge' : 'member-role-tag';
    const displayRole = roleDesc ? `<div style="font-size:12px; color:#999; margin-top:2px;">${roleDesc}</div>` : '';

    div.innerHTML = `
        ${avatarHtml}
        <div class="member-info-box">
            <div style="display:flex; align-items:center;">
                <span class="${badgeClass}">${type}</span>
                <span class="member-name-text">${name}</span>
            </div>
            ${displayRole}
        </div>
        <div class="member-remove-btn" onclick="removeMemberFromGroup('${id}', '${type}')">
            <i class="fas fa-times"></i>
        </div>
    `;
    return div;
}

// --- 创建/删除 分组 ---

function openCreateGroupModal() {
    document.getElementById('newGroupNameInput').value = '';
    document.getElementById('createGroupModal').classList.add('show');
}

async function confirmCreateGroup() {
    const name = document.getElementById('newGroupNameInput').value.trim();
    if (!name) return showAlert('请输入分组名称');
    
    const newGroup = {
        id: 'group_' + Date.now(),
        name: name,
        members: [], // 存放 friendId
        npcs: []     // 存放 {id, name, role}
    };
    
    momentGroups.push(newGroup);
    currentMomentGroupId = newGroup.id; // 自动选中新建的分组
    
    await saveData();
    document.getElementById('createGroupModal').classList.remove('show');
    renderGroupSelectOptions();
    renderGroupDetails();
}

async function deleteCurrentGroup() {
    // 如果当前没有选中分组，直接返回
    if (!currentMomentGroupId) return;

    showConfirm('确定要删除这个分组吗？NPC数据将丢失。', async (confirmed) => {
        if (confirmed) {
            // 1. 从数组中移除当前分组
            momentGroups = momentGroups.filter(g => g.id !== currentMomentGroupId);
            
            // 2. 【核心修复】自动切换到下一个有效分组
            if (momentGroups.length > 0) {
                // 如果还有其他分组，默认选中第一个
                currentMomentGroupId = momentGroups[0].id;
            } else {
                // 如果删光了，置空（UI会显示暂无分组）
                currentMomentGroupId = '';
            }
            
            await saveData();
            renderGroupSelectOptions(); // 重新渲染下拉框
            renderGroupDetails();       // 重新渲染成员列表
        }
    });
}

// --- 成员操作 ---

function openGroupAddFriendModal() {
    const list = document.getElementById('groupFriendSelectList');
    list.innerHTML = '';
    
    // 1. 收集所有已经被任何分组占用的好友ID
    const occupiedIds = new Set();
    momentGroups.forEach(g => {
        if (g.members) {
            g.members.forEach(mid => occupiedIds.add(mid));
        }
    });

    // 2. 筛选：排除群聊 && 排除已经在任何分组中的人
    const availableFriends = friends.filter(f => !f.isGroup && !occupiedIds.has(f.id));

    if (availableFriends.length === 0) {
        list.innerHTML = '<div style="text-align:center; padding:20px; color:#999;">没有可添加的好友<br>(好友可能已在其他分组中)</div>';
    } else {
        availableFriends.forEach(friend => {
            const item = document.createElement('div');
            item.className = 'multi-select-item';
            item.innerHTML = `
                <input type="checkbox" id="grp-friend-${friend.id}" value="${friend.id}">
                <label for="grp-friend-${friend.id}">${friend.remark || friend.name}</label>
            `;
            list.appendChild(item);
        });
    }
    
    document.getElementById('groupAddFriendModal').classList.add('show');
}

async function confirmGroupAddFriends() {
    const group = momentGroups.find(g => g.id === currentMomentGroupId);
    if (!group) return;
    
    // 1. 获取选中的新成员ID
    const selectedIds = [];
    document.querySelectorAll('#groupFriendSelectList input:checked').forEach(cb => {
        selectedIds.push(cb.value);
    });
    
    // 2. 【核心修复】初始化数组（防止报错）并追加新成员，而不是覆盖
    if (!group.members) group.members = [];
    
    // 将新选中的ID加入到现有成员列表中
    selectedIds.forEach(id => {
        // 双重保险：确保不会重复添加（虽然之前的互斥逻辑已过滤，但加个保险更稳妥）
        if (!group.members.includes(id)) {
            group.members.push(id);
        }
    });
    
    await saveData();
    document.getElementById('groupAddFriendModal').classList.remove('show');
    renderGroupDetails();
}

function openAddNpcModal() {
    document.getElementById('npcNameInput').value = '';
    document.getElementById('npcRoleInput').value = '';
    document.getElementById('addNpcModal').classList.add('show');
}

async function confirmAddNpc() {
    const name = document.getElementById('npcNameInput').value.trim();
    const role = document.getElementById('npcRoleInput').value.trim();
    if (!name) return showAlert('请输入NPC名字');
    
    const group = momentGroups.find(g => g.id === currentMomentGroupId);
    if (!group) return;
    
    if (!group.npcs) group.npcs = [];
    group.npcs.push({
        id: 'npc_' + Date.now() + Math.random().toString(36).substr(2, 5),
        name: name,
        role: role || '路人'
    });
    
    await saveData();
    document.getElementById('addNpcModal').classList.remove('show');
    renderGroupDetails();
}

async function removeMemberFromGroup(id, type) {
    const group = momentGroups.find(g => g.id === currentMomentGroupId);
    if (!group) return;
    
    if (type === '好友') {
        group.members = group.members.filter(mId => mId !== id);
    } else {
        group.npcs = group.npcs.filter(npc => npc.id !== id);
    }
    await saveData();
    renderGroupDetails();
}

function updateGroupSelectLabel(select) {
    const label = document.getElementById('momentPostGroupLabel');
    const text = select.options[select.selectedIndex].text;
    label.textContent = text;
}

function openMomentsSideMenu() {
    const menu = document.getElementById('momentsSideMenu');
    const overlay = document.getElementById('momentsMenuOverlay');

    if (!menu || !overlay) {
        return alert("错误：找不到菜单组件！");
    }

    // 1. 同步原有开关状态 (保持不变)
    try {
        if (typeof momentsSettings === 'undefined') {
            window.momentsSettings = { autoCommentUser: true, autoPostAi: true, autoCommentAi: true };
        }
        const toggle1 = document.getElementById('momentAutoCommentUserToggle');
        if (toggle1) toggle1.checked = momentsSettings.autoCommentUser;
        const toggle2 = document.getElementById('momentAutoPostAiToggle');
        if (toggle2) toggle2.checked = momentsSettings.autoPostAi;
        const toggle3 = document.getElementById('momentAutoCommentAiToggle');
        if (toggle3) toggle3.checked = momentsSettings.autoCommentAi;
    } catch (e) {
        console.warn(e);
    }

    // 2. 【新增】渲染手动催更的角色列表
    const listContainer = document.getElementById('manualMomentCharList');
    if (listContainer) {
        listContainer.innerHTML = '';
        // 筛选所有非群聊的AI好友
        const aiFriends = friends.filter(f => !f.isGroup);
        
        if (aiFriends.length === 0) {
            listContainer.innerHTML = '<div style="padding:15px; text-align:center; color:#999;">暂无AI好友</div>';
        } else {
            aiFriends.forEach(friend => {
                const item = document.createElement('div');
                item.className = 'multi-select-item';
                // 使用复选框
                item.innerHTML = `
                    <input type="checkbox" name="manualMomentChar" id="mm-char-${friend.id}" value="${friend.id}">
                    <label for="mm-char-${friend.id}" style="flex:1; cursor:pointer;">${friend.remark || friend.name}</label>
                `;
                listContainer.appendChild(item);
            });
        }
    }

    // 3. 显示菜单
    menu.classList.add('show');
    overlay.classList.add('show');
}

/**
 * 关闭动态侧滑设置菜单
 */
function closeMomentsSideMenu() {
    document.getElementById('momentsSideMenu').classList.remove('show');
    document.getElementById('momentsMenuOverlay').classList.remove('show');
}

/**
 * 切换设置开关
 */
async function toggleMomentSetting(key) {
    const toggleIdMap = {
        'autoCommentUser': 'momentAutoCommentUserToggle',
        'autoPostAi': 'momentAutoPostAiToggle',
        'autoCommentAi': 'momentAutoCommentAiToggle'
    };
    
    const isChecked = document.getElementById(toggleIdMap[key]).checked;
    momentsSettings[key] = isChecked;
    
    await saveData(); // 立即保存
}

/**
 * 保存当前字体链接为预设
 */
async function saveFontPreset() {
    const url = document.getElementById('fontUrlInput').value.trim();
    if (!url) {
        return showAlert('字体链接不能为空！');
    }

    openNameInputModal('请输入字体名称：', async (name) => {
        if (!name || !name.trim()) return;

        const newPreset = {
            id: generateUniqueId(),
            name: name.trim(),
            url: url
        };

        fontPresets.push(newPreset);
        await dbManager.set('fontPresets', newPreset); // 单独保存，提高性能
        showAlert(`字体预设“${name}”保存成功！`);
    });
}

/**
 * 打开字体预设选择弹窗
 */
function openFontPresetSelector() {
    renderFontPresetList();
    document.getElementById('fontPresetSelectModal').classList.add('show');
}

/**
 * 关闭字体预设选择弹窗
 */
function closeFontPresetSelector() {
    document.getElementById('fontPresetSelectModal').classList.remove('show');
}

/**
 * 渲染字体预设列表
 */
function renderFontPresetList() {
    const container = document.getElementById('fontPresetListContainer');
    container.innerHTML = '';

    if (fontPresets.length === 0) {
        container.innerHTML = '<div style="padding: 20px; text-align: center; color: #888;">暂无预设</div>';
        return;
    }

    fontPresets.forEach(preset => {
        const item = document.createElement('div');
        item.className = 'friend-item';
        item.innerHTML = `
            <div class="friend-info" style="flex-grow: 1; cursor: pointer;" onclick="selectFontPreset('${preset.id}')">
                <div class="friend-name">${preset.name}</div>
                <div class="friend-message" style="font-size:10px; opacity:0.6;">${preset.url.substring(0, 30)}...</div>
            </div>
            <span class="delete-btn" title="删除" style="font-size: 20px; padding: 5px 10px; cursor: pointer;" onclick="deleteFontPreset(event, '${preset.id}')">
                ✕
            </span>
        `;
        container.appendChild(item);
    });
}

/**
 * 选中并应用字体预设
 */
function selectFontPreset(id) {
    const preset = fontPresets.find(p => p.id === id);
    if (!preset) return;

    // 1. 填入输入框
    document.getElementById('fontUrlInput').value = preset.url;
    
    // 2. 自动切换到“自定义”模式
    selectFont('custom'); 
    
    // 3. 应用字体
    applyCustomFont(preset.url);

    closeFontPresetSelector();
    showToast(`已应用字体：“${preset.name}”`);
}

/**
 * 删除字体预设
 */
async function deleteFontPreset(event, id) {
    event.stopPropagation();
    const preset = fontPresets.find(p => p.id === id);

    showConfirm(`确定删除预设“${preset.name}”吗？`, async (confirmed) => {
        if (!confirmed) return;

        await dbManager.delete('fontPresets', id);
        fontPresets = fontPresets.filter(p => p.id !== id);
        
        renderFontPresetList();
        showAlert('删除成功');
    });
}

/**
 * [V3 最终版] 手动触发批量生成动态
 * 特性：Prompt与自动生成一致、时间为刚刚、支持自动互动、UI旋转反馈
 */
async function triggerManualMomentsGeneration() {
    // 1. 获取选中的角色ID
    const selectedCheckboxes = document.querySelectorAll('input[name="manualMomentChar"]:checked');
    const selectedIds = Array.from(selectedCheckboxes).map(cb => cb.value);
    const countPerPerson = parseInt(document.getElementById('manualMomentCount').value, 10) || 1;

    if (selectedIds.length === 0) {
        return showAlert("请至少选择一位角色！");
    }

    // 2. UI反馈
    closeMomentsSideMenu(); // 关闭侧栏
    
    // 找到导航栏右上角的设置按钮 (齿轮图标) 并让它旋转
    // 通常它是 .nav-right-buttons 里的第二个按钮
    const settingsBtn = document.querySelector('.nav-right-buttons button[onclick*="openMomentsSideMenu"]');
    if (settingsBtn) {
        settingsBtn.classList.add('loading');
    }
    
    showToast(`正在催更 ${selectedIds.length} 位角色...`);

    // 3. 准备环境数据
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey) {
        if (settingsBtn) settingsBtn.classList.remove('loading');
        return showAlert("请先配置API信息！");
    }

    // --- 3.1 构建时间感知上下文 (复用自动生成的逻辑) ---
    let timeContext = '';
    if (aiTimePerceptionEnabled) {
        const beijingTime = new Date().toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false, hour: '2-digit', minute: '2-digit' });
        const hour = new Date().toLocaleTimeString("zh-CN", { timeZone: "Asia/Shanghai", hour: 'numeric', hour12: false });
        let timeOfDayGreeting = '';
        if (hour >= 5 && hour < 11) timeOfDayGreeting = "现在是早上。";
        else if (hour >= 11 && hour < 14) timeOfDayGreeting = "现在是中午。";
        else if (hour >= 14 && hour < 18) timeOfDayGreeting = "现在是下午。";
        else if (hour >= 18 && hour < 23) timeOfDayGreeting = "现在是晚上。";
        else timeOfDayGreeting = "现在是深夜了。";
        
        timeContext = `
【时间感知模块 (最高优先级)】
1.  **当前北京时间是 ${beijingTime}。${timeOfDayGreeting}**
2.  **铁律：你构思的动态内容，无论是文字还是图片描述，都必须与这个时间段的情景完全匹配。**`;
    }

 // --- 3.2 构建每个角色的详细情报 (带时间状态感知) ---
    const charactersInfo = selectedIds.map(id => {
        const friend = friends.find(f => f.id === id);
        if (!friend) return null;
        
        const personaId = friend.activeUserPersonaId || 'default_user';
        const activePersona = userPersonas.find(p => p.id === personaId) || userProfile;

        // 计算时间差
        const lastMsgTime = friend.lastMessageTimestamp ? new Date(friend.lastMessageTimestamp) : new Date(0);
        const diffHours = (new Date() - lastMsgTime) / (1000 * 60 * 60);
        
        let timeStateDesc = "";
        if (diffHours < 2) timeStateDesc = "【状态: 刚刚聊过天，关系火热，可以回应聊天内容】";
        else if (diffHours < 24) timeStateDesc = "【状态: 半天没聊了，各自忙碌】";
        else timeStateDesc = `【状态: 已经 ${Math.floor(diffHours/24)} 天没联系了！严禁提及过时的聊天话题，请发布独立生活内容或表达疏离/思念/生气】`;

        const recentChat = (chatHistories[friend.id] || []).slice(-30).map(m => 
            `[${formatTimestampForAI(m.timestamp)}] ${m.type==='sent' ? activePersona.name : friend.name}: ${summarizeMessageContentForAI(m)}`
        ).join('\n    ');

        const lastMoment = moments.find(m => m.authorId === friend.id);
        const lastMomentContent = lastMoment ? lastMoment.content.substring(0, 50) : "无";

        return `
--- 待生成角色档案 [ID: "${friend.id}"] ---
- **角色姓名**: "${friend.name}"
- **角色人设**: "${friend.role}"
- **TA的重要朋友**: "${activePersona.name}"
- **【当前关系时间点】**: ${timeStateDesc}
- **历史聊天记录 (仅供参考人设和背景)**:
    ${recentChat || '（近期无聊天）'}
- **上一条动态**: ${lastMomentContent}
----------------------------------`;
    }).filter(Boolean).join('\n');
    
       

    const totalPosts = selectedIds.length * countPerPerson;

    // --- 3.3 构建最终 Prompt (参考 simulateAiBehavior) ---
    // --- 3.3 构建最终 Prompt ---
    const prompt = `
【任务】: 你是一个动态内容生成器。请根据下方提供的【角色档案列表】，为每一位角色创作动态动态。

${timeContext}

【角色档案列表】:
${charactersInfo}

【【【去“人机感/文艺风”绝对铁律 (Anti-Robot Rules)】】】
1.  **【拒绝书面语】**: 严禁使用“岁月静好”、“温柔了时光”这种矫情的词。**要说人话！**
2.  **【拒绝完整叙事】**: 动态不是写日记，不需要起因经过结果。
    -   ❌ 错误: "今天天气很好，我去公园散步，看到了美丽的花朵，感觉真好。"
    -   ✅ 正确: "天气不错，溜达一圈。" 或者 "路边的花开了。"
3.  **【生活化】**: 多关注琐碎的细节（堵车、奶茶洒了、加班、游戏连跪、甚至只是发个句号）。
4.  **【符合人设的口语】**: 
    -   如果角色是暴躁老哥，就要发泄情绪。
    -   如果角色是社畜，就吐槽工作

【【【核心创作铁律 (必须严格遵守)】】】
1.  **【严禁虚构与用户相关的事件】**: 你的动态内容，**必须**是针对档案中“最近聊天记录”里**真实发生**的对话或事件的**直接感想、延伸或回应**。如果聊天记录为空，则发布符合人设的生活日常。
2.  **【允许虚构自己的事】**: 你**可以**发布关于角色自己生活的、与用户无关的虚构内容（但要符合人设和时间），但**绝对不能**虚构用户做了什么。
3.  **【人设一致性】**: 语气、口癖、关注点必须严格符合该角色的“人设”。
4.  **【图片使用频率铁律 (最重要！)】**:
    -   **绝大多数时候 (90%)**：请发送**纯文字**动态。日常碎碎念、心情感悟、吐槽等**必须**是纯文字。
    -   **极少数情况 (10%)**：只有当你**确实**在描述具体的风景、美食、宠物或某个特别的物体时，才使用图文模式。**严禁为了发图而发图**。

【信息隔离铁律】
每个角色**只能**看到自己的档案信息。他们不知道列表中其他角色的存在，也不知道其他角色发了什么。

【输出格式铁律】:
你的回复必须是一个纯净的 **JSON数组** \`[]\`。数组中必须包含 **${totalPosts}** 个对象。
每个对象必须包含以下字段：
- \`authorId\`: 对应角色的ID (直接复制档案中的ID)。
- \`content\`: 动态文字内容。
- \`type\`: "text" (纯文字) 或 "image" (图文)。
- \`image_description\`: (如果是image类型) 图片画面的详细描述。

【JSON示例】:
[
  { "authorId": "id_1", "type": "text", "content": "今天天气真好~ 想去散步。" },
  { "authorId": "id_2", "type": "image", "content": "打卡网红店！", "image_description": "一杯拿铁和一块草莓蛋糕..." }
]

现在，请开始创作。`;

    try {
        // 4. 发送请求
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.95 // 稍微调高温度，增加多样性
            })
        });

        if (!response.ok) throw new Error(`API请求失败: ${response.status}`);
        
        const data = await response.json();
        const responseText = data.choices[0].message.content;

        // 5. 解析 JSON
        const jsonMatch = responseText.match(/\[[\s\S]*\]/);
        if (!jsonMatch) throw new Error("AI未返回有效的JSON数组。");
        
        const generatedPosts = JSON.parse(jsonMatch[0]);

        // 6. 保存数据并触发互动
        let generatedCount = 0;

        for (const postData of generatedPosts) {
            // 验证 authorId 是否有效
            const author = friends.find(f => f.id === postData.authorId);
            if (!author) continue;

            let imageUrl = '';
            let imageDescription = '';

            if (postData.type === 'image' && postData.image_description) {
                // 生成占位图 SVG
                imageUrl = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150" viewBox="0 0 150 150" style="background:#f0f0f0;"><rect width="100%" height="100%" fill="#e0e0e0"/><text x="50%" y="50%" font-family="sans-serif" font-size="14" fill="#555" text-anchor="middle" dy=".3em">查看描述</text></svg>')}`;
                imageDescription = postData.image_description;
            }

            // 【核心修改】时间设为当前时间 (刚刚)
            // 为了避免多条同时生成导致排序不稳定，加一个极小的毫秒级差异，但整体都是“现在”
            const postTime = new Date(Date.now() + generatedCount * 1000).toISOString();

            const newMoment = { 
                id: generateUniqueId(), 
                authorId: postData.authorId, 
                content: postData.content, 
                imageUrl: imageUrl, 
                imageDescription: imageDescription,
                timestamp: postTime, 
                likes: [], 
                comments: [] 
            };

            const newId = await dbManager.set('moments', newMoment);
            newMoment.id = newId;
            
            // 更新该角色的最后发圈时间
            author.lastMomentTimestamp = postTime;
            
            moments.unshift(newMoment);
            generatedCount++;

            // --- 【核心修改】触发自动互动 ---
            // 如果“角色间自动互动”开关是打开的
            if (momentsSettings.autoCommentAi) {
                // 直接调用已有的互动函数，它会自动处理分组逻辑
                triggerAiMomentReactions(newMoment);
            }
        }

        // 7. 重新排序并刷新UI
        moments.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        await saveData(); // 保存好友的时间戳更新
        
        if (document.getElementById('momentsScreen').classList.contains('active')) {
            updateMomentsList();
        }

        showAlert(`生成完成！成功发布了 ${generatedCount} 条动态。`);

    } catch (error) {
        console.error("手动生成动态失败:", error);
        showAlert(`生成失败: ${error.message}`);
    } finally {
        // 8. 停止旋转动画
        if (settingsBtn) {
            settingsBtn.classList.remove('loading');
        }
    }
}

/**
 * [新增] 手动触发动态评论生成
 */
function manualTriggerComments(event, momentId) {
    // 1. 阻止冒泡并关闭菜单
    event.stopPropagation();
    document.getElementById(`actions-menu-${momentId}`).classList.remove('show');

    // 2. 查找动态对象
    const moment = moments.find(m => m.id === momentId);
    if (!moment) return;

    // 3. 提示并调用生成函数
    showToast("正在请求角色评论...");
    
    // 直接调用已有的核心生成函数
    triggerAiMomentReactions(moment);
}

/**
 * [修改] 切换当前书籍的编码格式
 * @param {string} newEncoding - 从下拉框传进来的值
 */
async function changeReaderEncoding(newEncoding) {
    if (!currentBookState.bookId) return;
    const book = sharedBooks.find(b => b.id === currentBookState.bookId);
    
    if (!book) return;
    
    // 检查原始数据
    if (!book.rawBuffer) {
        showAlert("这本书是旧版本导入的，没有保存原始数据，无法切换编码。\n请删除后重新上传。");
        // 重置下拉框回原来的值（可选优化，防止用户以为切换成功了）
        return;
    }

    try {
        const decoder = new TextDecoder(newEncoding, { fatal: false });
        const newText = decoder.decode(book.rawBuffer);

        // 更新数据
        book.content = newText;
        book.encoding = newEncoding;

        // 重新分页
        repaginateBook(book);
        
        // 重置页码防止越界
        if (book.currentPage >= book.totalPages) {
            book.currentPage = 0;
            currentBookState.currentPage = 0;
        }

        await saveData();
        renderReaderPage();
        
        showToast(`已切换为 ${newEncoding.toUpperCase()} 编码`);

    } catch (e) {
        console.error("解码失败:", e);
        showAlert("解码失败，该编码可能不适用。");
    }
}

/**
 * [新增] 更新编码按钮的高亮状态
 */
function updateEncodingButtonsUI(currentEncoding) {
    // 移除所有激活状态
    ['btnEncUTF8', 'btnEncGBK', 'btnEncBig5'].forEach(id => {
        const btn = document.getElementById(id);
        if (btn) btn.classList.remove('active');
    });

    // 激活当前选中的
    const targetId = `btnEnc${currentEncoding.replace('-', '').toUpperCase()}`; // e.g., btnEncUTF8
    const targetBtn = document.getElementById(targetId);
    if (targetBtn) targetBtn.classList.add('active');
}

// --- 提示音设置相关函数 ---

function openSoundSettings() {
    setActivePage('soundSettingsScreen');
    
    // 初始化UI状态
    document.getElementById('receivedSoundToggle').checked = soundSettings.received.enabled;
    document.getElementById('sentSoundToggle').checked = soundSettings.sent.enabled;
    
    updateSoundUI('received');
    updateSoundUI('sent');
}

function toggleSoundSetting(type) {
    const isEnabled = document.getElementById(`${type}SoundToggle`).checked;
    soundSettings[type].enabled = isEnabled;
    updateSoundUI(type);
}

function updateSoundUI(type) {
    const isEnabled = soundSettings[type].enabled;
    const row = document.getElementById(`${type}SoundUploadRow`);
    const hint = document.getElementById(`${type}SoundName`);
    
    if (isEnabled) {
        row.style.display = 'flex';
        hint.style.display = 'block';
        hint.textContent = soundSettings[type].name || '当前使用默认/未上传';
    } else {
        row.style.display = 'none';
        hint.style.display = 'none';
    }
}

function handleSoundUpload(event, type) {
    const file = event.target.files[0];
    if (!file) return;
    
    if (file.size > 2 * 1024 * 1024) { // 限制2MB
        return showAlert('音频文件过大，请上传小于2MB的文件。');
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        soundSettings[type].data = e.target.result;
        soundSettings[type].name = file.name;
        updateSoundUI(type);
        showToast('音频加载成功，请点击保存');
    };
    reader.readAsDataURL(file);
    event.target.value = '';
}

function previewSound(type) {
    if (!soundSettings[type].data) {
        return showAlert('暂无音频数据，请先上传。');
    }
    const audio = new Audio(soundSettings[type].data);
    audio.play().catch(e => showAlert('播放失败，格式可能不支持'));
}

async function saveSoundSettings() {
    await saveData();
    showAlert('提示音设置已保存');
    backToSettingsMenu();
}

// 核心：播放提示音的通用函数 (复用版)
function playMessageSound(type) {
    // 1. 检查设置
    if (!soundSettings || !soundSettings[type] || !soundSettings[type].enabled) return;
    if (!soundSettings[type].data) return;

    try {
        // 2. 关键：不要创建 new Audio()，而是复用全局的 globalAudioPlayer
        globalAudioPlayer.src = soundSettings[type].data;
        globalAudioPlayer.volume = 1.0;
        
        // 3. 播放
        const playPromise = globalAudioPlayer.play();
        
        if (playPromise !== undefined) {
            playPromise.catch(error => {
                console.error(`[提示音] 播放被拦截 (尝试自动恢复):`, error);
                // 如果这次还是被拦截，我们也没办法，只能等用户下次点击
            });
        }
    } catch (e) {
        console.error("[提示音] 执行错误:", e);
    }
}

// 核心：解锁音频功能的“空包弹”函数
function unlockAudioContext() {
    // 如果已经解锁过，就不需要再做了，避免每次发送都打断当前的播放
    // (但在iOS上，有时每次交互都需要刷新，所以我们这里不加锁，或者每次都重置)
    
    // 播放一个极短的静音，骗过浏览器
    // 这里没有设置 src，或者可以设置一个空的 base64 音频
    // 关键是调用 .play() 然后立即 .pause()，或者播放静音
    
    // 如果用户设置了发送提示音，我们直接播放发送提示音，这既解锁了音频，又播放了效果
    if (soundSettings && soundSettings.sent && soundSettings.sent.enabled && soundSettings.sent.data) {
        // 如果有发送音效，直接播放它，这本身就是一种解锁
        playMessageSound('sent');
    } else {
        // 如果没有发送音效，我们需要“假装”播放一下来获取权限
        // 只要调用过一次 play，这个 audio 元素就被“祝福”了
        globalAudioPlayer.volume = 0; // 静音
        globalAudioPlayer.play().then(() => {
            // 播放成功后立即暂停，并恢复音量
            globalAudioPlayer.pause();
            globalAudioPlayer.volume = 1.0;
            isAudioUnlocked = true;
        }).catch((e) => {
            // 忽略初始化的错误
        });
    }
}

/**
 * [新增] 复制消息内容到剪贴板
 */
function copyMessageContent() {
    // 隐藏菜单
    hideMessageMenu();

    if (!currentMessageElement) return;

    // 获取消息文本
    const text = currentMessageElement.innerText;

    // 使用现代浏览器 API 复制
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
            showToast('已复制');
        }).catch(err => {
            console.error('复制失败:', err);
            showAlert('复制失败，请重试');
        });
    } else {
        // 备用方案 (兼容旧浏览器)
        const textArea = document.createElement("textarea");
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        try {
            document.execCommand('copy');
            showToast('已复制');
        } catch (err) {
            showAlert('复制失败');
        }
        document.body.removeChild(textArea);
    }
}



// 1. 打开游戏选择好友 (修复头像显示版)
function openCharadesGameSelect() {
    const list = document.getElementById('gameFriendList');
    list.innerHTML = '';
    
    // 筛选非群聊好友
    const aiFriends = friends.filter(f => !f.isGroup);
    
    if (aiFriends.length === 0) {
        list.innerHTML = '<div style="padding:20px; text-align:center; color: #999;">暂无好友</div>';
    } else {
        aiFriends.forEach(friend => {
            const item = document.createElement('div');
            // 复用通用的列表项样式
            item.className = 'friend-item';
            
            // --- 核心修复：正确判断图片头像 ---
            let avatarHtml;
            if (friend.avatarImage) {
                // 如果有图片，使用 background-image
                avatarHtml = `<div class="friend-avatar" style="background-image: url('${friend.avatarImage}');"></div>`;
            } else {
                // 如果没图片，使用文字
                avatarHtml = `<div class="friend-avatar">${friend.avatar || friend.name[0]}</div>`;
            }
            // ---------------------------------

            item.innerHTML = `
                ${avatarHtml}
                <div class="friend-info">
                    <div class="friend-name">${friend.remark || friend.name}</div>
                </div>
            `;
            item.onclick = () => initCharadesGame(friend.id);
            list.appendChild(item);
        });
    }
    document.getElementById('gameFriendSelectModal').classList.add('show');
}

// 2. 初始化游戏界面
function initCharadesGame(friendId) {
    charadesTargetFriendId = friendId;
    const friend = friends.find(f => f.id === friendId);
    
    // 关闭弹窗，进入游戏页
    document.getElementById('gameFriendSelectModal').classList.remove('show');
    setActivePage('charadesGameScreen');
    
    // 设置头像
    const aiAvatarEl = document.getElementById('charadesAiAvatar');
    const userAvatarEl = document.getElementById('charadesUserAvatar');
    
    // 设置AI头像
    if(friend.avatarImage) {
        aiAvatarEl.style.backgroundImage = `url(${friend.avatarImage})`;
        aiAvatarEl.textContent = '';
    } else {
        aiAvatarEl.style.backgroundImage = '';
        aiAvatarEl.textContent = friend.avatar;
    }
    
    // 设置用户头像
    if(userProfile.avatarImage) {
        userAvatarEl.style.backgroundImage = `url(${userProfile.avatarImage})`;
        userAvatarEl.textContent = '';
    } else {
        userAvatarEl.style.backgroundImage = '';
        userAvatarEl.textContent = '我';
    }
    
    // 清空聊天区
    document.getElementById('charadesChatArea').innerHTML = '';
    
    // 开始新一轮
    startNewCharadesRound();
}

/**
 * [修改版] 开始新一轮
 * 修改点：AI表演模式下，自动触发第一次描述
 */
function startNewCharadesRound() {
    // 随机选词
    charadesCurrentWord = charadesWordsList[Math.floor(Math.random() * charadesWordsList.length)];
    
    const wordEl = document.getElementById('charadesTargetWord');
    const statusEl = document.getElementById('charadesStatusText');
    
    // 恢复文字颜色（移除绿色胜利状态）
    wordEl.style.color = "#333"; 
    
    // === 分支 A: 用户表演 (保持不变) ===
    if (charadesActor === 'user') {
        wordEl.textContent = charadesCurrentWord;
        statusEl.textContent = `请描述: ${charadesCurrentWord} (注意不要直接说出这两个字哦)`;
        addCharadesSystemMessage("──────── 新的回合 ────────");
        addCharadesSystemMessage("游戏开始！请你描述，让对方猜。");
        
        // 启用下方灯泡按钮
        const guessBtn = document.getElementById('charadesGuessBtn');
        if(guessBtn) guessBtn.disabled = false;

    } else {
        // === 分支 B: AI 表演 (你来猜) ===
        
        // 1. 隐藏题目
        wordEl.textContent = "???"; 
        statusEl.textContent = "请根据AI的描述猜词！";
        
        addCharadesSystemMessage("──────── 新的回合 ────────");
        addCharadesSystemMessage(`游戏开始！${getAuthorById(charadesTargetFriendId).name} 正在思考如何描述...`);

        // 2. 禁用灯泡按钮 (直到AI回复完成)
        // 注意：虽然 requestAiCharadesDescription 内部也会禁用，但这里先禁用是为了防止手快
        const guessBtn = document.getElementById('charadesGuessBtn');
        if(guessBtn) guessBtn.disabled = true;

        // 3. 【核心修改】：自动触发 AI 的第一次描述！
        // 加一点点延迟，让系统提示先显示出来，体验更流畅
        setTimeout(() => {
            requestAiCharadesDescription(); 
        }, 500);
    }
}

function sendCharadesMessage() {
    const input = document.getElementById('charadesInput');
    const text = input.value.trim();
    if (!text) return;
    
    const friend = friends.find(f => f.id === charadesTargetFriendId);

    // 1. 上屏用户的消息
    addCharadesBubble('sent', text, userProfile);
    input.value = '';
    
    // 2. 检查本轮游戏是否已经结束（通过题目颜色判断）
    const targetWordEl = document.getElementById('charadesTargetWord');
    const isAlreadyWon = targetWordEl.style.color === "rgb(255, 107, 53)" || targetWordEl.style.color === "#ff6b35";
    
    if (isAlreadyWon) return;

    // === 分支 A: 用户表演模式 (原有逻辑) ===
    // 此时用户发送的是“描述”
    if (charadesActor === 'user') {
        if (text.includes(charadesCurrentWord)) {
            addCharadesSystemMessage("❌ 犯规啦！描述中不能包含题目词汇。");
        }
        return;
    }

    // === 分支 B: AI 表演模式 (用户在猜) ===
    // 此时用户发送的是“猜测”
    if (charadesActor === 'ai') {
        if (text.includes(charadesCurrentWord)) {
            // 1. 猜对了！
            targetWordEl.style.color = "#ff6b35";
            targetWordEl.textContent = charadesCurrentWord; // 揭晓答案
            addCharadesSystemMessage(`🎉 恭喜！你答对了！答案就是【${charadesCurrentWord}】`);
            
            // 让 AI 发送祝贺语
           

        } else {
            // 2. 猜错了
            // 【修改点】：这里不再自动触发 requestAiCharadesDescription
            // 而是提示用户手动点击灯泡
            addCharadesSystemMessage("🤔 好像不对哦... (点击左下角灯泡获取提示)");
        }
    }
}

// 辅助：AI 庆祝胜利函数
async function aiCelebration(friend, word) {
    const settings = await dbManager.get('apiSettings', 'settings');
    if(!settings) return;
    
    const prompt = `在“你演我猜”游戏中，用户猜对了你描述的词“${word}”。
    你的身份：${friend.name}，人设：${friend.role}。
    请给出一句反应，夸奖用户或者表示“终于猜出来了”。保持口语化。`;
    
    const response = await fetch(`${settings.apiUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            model: settings.modelName,
            messages: [{ role: 'user', content: prompt }]
        })
    });
    const data = await response.json();
    addCharadesBubble('received', data.choices[0].message.content, friend);
}

// 5. AI 猜测逻辑 (上下文感知 + 用户人设 + 主聊天记忆 + 防复读版)
async function requestCharadesAIResponse() {
    const btn = document.getElementById('charadesGuessBtn');
    if (btn.disabled) return;

    const friend = friends.find(f => f.id === charadesTargetFriendId);
    const settings = await getGameEffectiveSettings();
    
    if (!settings || !settings.apiUrl) return alert("请先配置API");
    
    // --- 1. UI 锁定 ---
    btn.disabled = true;
    const originalIcon = btn.innerHTML;
    btn.innerHTML = '<i class="ri-loader-4-line fa-spin"></i>';
    
    const statusText = document.getElementById('charadesStatusText');
    const originalStatus = statusText.textContent;
    statusText.textContent = `${friend.name} 正在思考...`;

    // --- 2. 数据准备：用户人设 & 主聊天记录 ---
    
    // A. 获取用户当前使用的人设
    const personaId = friend.activeUserPersonaId || 'default_user';
    const userPersona = userPersonas.find(p => p.id === personaId) || userProfile;

    // B. 获取主界面的聊天记录 (最近30条，作为关系参考)
    // 注意：这里复用了 summarizeMessageContentForAI 函数来处理语音/图片等非文本消息
    const mainChatHistory = (chatHistories[friend.id] || []).slice(-30).map(m => {
        const senderName = m.type === 'sent' ? userPersona.name : friend.name;
        return `${senderName}: ${summarizeMessageContentForAI(m)}`;
    }).join('\n');

    // C. 获取游戏界面的当前记录 (短期记忆)
    const chatArea = document.getElementById('charadesChatArea');
    const allNodes = Array.from(chatArea.children).slice(-30); // 只看最近30条游戏记录
    const gameHistoryText = allNodes.map(node => {
        if (node.classList.contains('message')) {
            const isMe = node.classList.contains('sent');
            const content = node.querySelector('.message-content').textContent;
            return isMe ? `(游戏)用户描述: ${content}` : `(游戏)${friend.name}: ${content}`;
        } else if (node.classList.contains('system-message-tip')) {
            return `[系统提示]: ${node.textContent}`;
        }
        return "";
    }).join('\n');

    // --- 3. 构建高阶 Prompt ---
    const prompt = `
【当前模式】：你演我猜游戏。
【你的身份】：${friend.name}。
【你的核心人设】：${friend.role}。
【题目来源】：题目是由**系统随机生成**显示在屏幕上的，用户只能看到题目并描述给我听。**题目不是用户出的**。

【你的互动对象】：
- 名字：${userPersona.name}
- 性格：${userPersona.personality || '普通人'}

【你们平时的相处模式 (参考主聊天记录)】：
${mainChatHistory || "(暂无平时聊天记录，请按默认人设相处)"}

【游戏当前状况 (短期记忆)】：
- 目标词：(未知 或 已猜对)
- 游戏记录：
${gameHistoryText || '(游戏刚开始)'}

【你的任务】：
根据用户的描述和**所有历史记忆**，生成 1 到 4 条回复。

【【【防机械感/防复读 绝对铁律】】】
1.  **严禁重复句式**：不要每一句都用“是不是...”、“难道是...”、“是...吗？”开头。要多用陈述句、感叹句、反问句交替。
2.  **严禁重复词汇**：如果你上一句已经说过了某个词（比如“水果”），下一句就不要再提，或者换个说法。
3.  **口语化极致**：像真人打字一样，可以使用不完整的句子、语气词（“额...”、“我去”、“啊这”），甚至可以是单纯的标点符号或颜文字。
4.  **带入关系**：如果主聊天记录里你们关系很亲密，猜错了可以撒娇；如果是损友，可以互怼。**不要像个没有感情的答题机器**。
5.  **禁止催睡/结束**：无论现在几点，无论聊了多久，**绝对禁止**说“去睡觉吧”、“不玩了”之类的话。你必须表现得**意犹未尽**，非常想玩，甚至想通宵玩。

【状态判断】：
A. **若系统提示你答对了**：
   - 立即停止猜词。
   - 进入“闲聊/得瑟”模式。参考主聊天记录的语气，或是求夸奖，或是吐槽题目变态。
B. **若游戏进行中**：
   - 如果很确定：直接蹦词，或者用确信的语气。“这绝对是 [答案]！”
   - 如果被用户否定了：**必须**表现出重新思考的过程。“不是吗？那我再想想...”、“那难道是...”。
   - 如果完全没头绪：吐槽描述，或者根据人设乱猜一个搞笑的答案。

【输出格式】：
纯净的 JSON 字符串数组。
示例：["不对吗？", "那我瞎猜一个...猪八戒？"]

现在，作为鲜活的 ${friend.name}，请回复：`;

    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: 1.0, // 温度调高到 1.0，增加随机性和创造性，减少复读概率
                frequency_penalty: 0.6, // 【关键】增加频率惩罚，遏制重复用词
                presence_penalty: 0.6   // 【关键】增加存在惩罚，鼓励开启新话题
            })
        });
        
        const data = await response.json();
        const rawContent = data.choices[0].message.content;
        
        let replies = [];
        try {
            const jsonMatch = rawContent.match(/\[[\s\S]*\]/);
            replies = jsonMatch ? JSON.parse(jsonMatch[0]) : [rawContent];
        } catch (e) { replies = [rawContent]; }

        // --- 4. 逐条展示 ---
        for (const reply of replies) {
            const delay = Math.max(800, reply.length * 100 + Math.random() * 500); // 增加随机延迟，更像真人
            await new Promise(r => setTimeout(r, delay));

            addCharadesBubble('received', reply, friend);

            const targetWordEl = document.getElementById('charadesTargetWord');
            const isAlreadyWon = targetWordEl.style.color === "rgb(255, 107, 53)" || targetWordEl.style.color === "#ff6b35";

            if (!isAlreadyWon && reply.includes(charadesCurrentWord)) {
                targetWordEl.style.color = "#ff6b35";
                targetWordEl.textContent = `${charadesCurrentWord}`;
                addCharadesSystemMessage(`🎉 恭喜！${friend.name} 答对了！`);
            }
        }

    } catch (e) {
        console.error(e);
        addCharadesSystemMessage("AI 似乎走神了...");
    } finally {
        statusText.textContent = originalStatus;
        btn.disabled = false;
        btn.innerHTML = '<i class="ri-lightbulb-flash-line"></i>';
    }
}

// 辅助：添加气泡
function addCharadesBubble(type, content, avatarObj) {
    const container = document.getElementById('charadesChatArea');
    const div = document.createElement('div');
    div.className = `message ${type}`;
    
    let avatarHtml;
    if (avatarObj.avatarImage) {
        avatarHtml = `<div class="chat-avatar" style="background-image: url('${avatarObj.avatarImage}')"></div>`;
    } else {
        avatarHtml = `<div class="chat-avatar">${avatarObj.name[0]}</div>`;
    }
    
    const bubbleHtml = `<div class="message-content">${content}</div>`;
    
    div.innerHTML = type === 'sent' ? (bubbleHtml + avatarHtml) : (avatarHtml + bubbleHtml);
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

// 辅助：添加系统消息
function addCharadesSystemMessage(text) {
    const container = document.getElementById('charadesChatArea');
    const div = document.createElement('div');
    div.className = 'system-message-tip';
    div.style.margin = "10px 0";
    div.textContent = text;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

function exitCharadesGame() {
    setActivePage('gamesApp'); // 返回游戏中心
}

// 记得把 'gamesApp' 加到你的 openApp 函数的映射表里

/**
 * [修改版] 切换游戏角色
 * 修改点：双方徽章背景色统一为绿色 (#ffe0c2)
 */
function toggleCharadesRole() {
    // 1. 切换状态
    charadesActor = (charadesActor === 'user') ? 'ai' : 'user';
    
    // 2. 获取DOM元素
    const aiSide = document.querySelector('.player-badge.ai-side .badge-label');
    const userSide = document.querySelector('.player-badge.user-side .badge-label');
    
    // 3. 统一颜色样式 (无论谁演谁猜，都是绿色风格)
    const greenStyle = { bg: "#ffe0c2", color: "#a63d1f" };
    
    aiSide.style.background = greenStyle.bg;
    aiSide.style.color = greenStyle.color;
    userSide.style.background = greenStyle.bg;
    userSide.style.color = greenStyle.color;

    // 4. 只改变文字内容
    if (charadesActor === 'ai') {
        aiSide.textContent = "表演方";
        userSide.textContent = "答题方";
        showToast("切换模式：AI表演，你来猜！");
    } else {
        aiSide.textContent = "答题方";
        userSide.textContent = "表演方";
        showToast("切换模式：你表演，AI来猜！");
    }

    // 5. 立即开始新的一局
    startNewCharadesRound();
}

async function requestAiCharadesDescription(userWrongGuess = null) {
    const friend = friends.find(f => f.id === charadesTargetFriendId);
    const settings = await getGameEffectiveSettings();
    if (!settings || !settings.apiUrl) return;

    // 1. UI 锁定
    const btn = document.getElementById('charadesGuessBtn');
    btn.disabled = true;
    btn.innerHTML = '<i class="ri-loader-4-line fa-spin"></i>';

    // 2. 检查游戏状态 (是否已经赢了)
    const targetWordEl = document.getElementById('charadesTargetWord');
    const isGameWon = targetWordEl.style.color === "rgb(255, 107, 53)" || targetWordEl.style.color === "#ff6b35";

    // 3. 获取上下文 (包含系统提示！)
    const chatArea = document.getElementById('charadesChatArea');
    const gameNodes = Array.from(chatArea.children).slice(-15); // 多读几条
    const gameHistory = gameNodes.map(node => {
        if (node.classList.contains('message')) {
            const isMe = node.classList.contains('sent');
            const content = node.querySelector('.message-content').textContent;
            return isMe ? `(用户): ${content}` : `(你): ${content}`;
        } else if (node.classList.contains('system-message-tip')) {
            // 【关键】：明确标记这是系统提示
            return `【系统公告】: ${node.textContent}`;
        }
        return "";
    }).join('\n');

    // 4. 构建 Prompt
    let taskInstruction = "";
    if (isGameWon) {
        taskInstruction = `【特殊情况】：用户已经猜对答案了（请看聊天记录里的系统公告）。
        **你的任务**：停止描述。转为闲聊模式。
        - 可以夸奖用户反应快。
        - 可以吐槽这个词很难描述。
        - 可以根据你的角色人设，聊聊和这个词相关的话题。
        - 语气要轻松、自然、有人味。`;
    } else if (userWrongGuess) {
        taskInstruction = `用户刚才猜了“${userWrongGuess}”，不对。请先否定他（带点情绪或人设），然后给出新的、不同角度的线索。`;
    } else {
        taskInstruction = `游戏进行中。请给出关于“${charadesCurrentWord}”的下一条描述线索。`;
    }

    const prompt = `
【当前模式】：你演我猜 (你演，用户猜)。
【你的身份】：${friend.name} (人设: ${friend.role})。
【目标词汇】：**${charadesCurrentWord}** 

【最近的游戏记录 (包含系统提示)】：
${gameHistory}

【你的指令】：
${taskInstruction}

【【【人性化 & 活人感指南】】】
1.  **阅读空气**：一定要看【系统公告】！如果提示“恭喜答对”，就绝对不要再描述词语了！
2.  **拒绝机器感**：不要像字典一样说话。可以用“这东西...”、“哎呀就是那个...”、“几个字来着...”这种口语。
3.  **允许闲聊**：在描述中间，你可以夹杂一些吐槽、互动或符合人设的废话。比如：“这词太难了我去”、“你肯定猜不到”、“就在嘴边那个词”。
4.  **多消息发送**：把你的回复拆成 1-4 条短句。

【输出格式】：纯净的 JSON 字符串数组。
示例 (描述中)：["是吃的。", "虽然我不爱吃...", "有点辣！"]
示例 (赢了后)：["太强了吧！", "我以为还要描述半天呢。", "这都能猜到？"]

现在，请回复：`;

    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.9
            })
        });
        
        const data = await response.json();
        const rawContent = data.choices[0].message.content;
        
        let messages = [];
        try {
            const jsonMatch = rawContent.match(/\[[\s\S]*\]/);
            messages = jsonMatch ? JSON.parse(jsonMatch[0]) : [rawContent];
        } catch (e) { messages = [rawContent]; }

        for (const msgContent of messages) {
            await new Promise(r => setTimeout(r, 600 + Math.random() * 600));
            addCharadesBubble('received', msgContent, friend);
        }

    } catch (e) {
        console.error(e);
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="ri-lightbulb-flash-line"></i>';
    }
}

/**
 * [新增] 灯泡按钮的总控函数
 */
function handleCharadesLightbulbClick() {
    const btn = document.getElementById('charadesGuessBtn');
    if (btn.disabled) return; // 防止重复点击

    if (charadesActor === 'user') {
        // 模式 A: 我演，AI猜 -> 点击让AI猜
        requestCharadesAIResponse();
    } else {
        // 模式 B: AI演，我猜 -> 点击获取下一条线索
        requestAiCharadesDescription();
    }
}

// 1. 支付密码相关
