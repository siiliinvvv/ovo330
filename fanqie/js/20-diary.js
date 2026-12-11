function switchDiaryTab(tab, element) {
    // 1. 样式切换：移除所有 tab 的激活状态，给当前点击的 tab 加上激活状态
    document.querySelectorAll('.diary-tab').forEach(t => t.classList.remove('active'));
    if(element) element.classList.add('active');

    // 2. 确保底栏显示 (因为从二级页面回来可能被隐藏了)
    document.getElementById('diaryBottomNav').style.display = 'flex';

    // 3. 隐藏二级页面容器（清空阅读内容）
    document.getElementById('diaryContentArea').innerHTML = '';
    
    // 4. 内容切换逻辑
    if (tab === 'friends') {
        // === 切换到“TA的日记” ===
        document.getElementById('diaryPageTitle').textContent = '日记';
        document.getElementById('diaryFriendList').style.display = 'block';
        document.getElementById('myDiaryListContainer').style.display = 'none';
        
        // 渲染好友列表，并显示右上角通用的设置按钮（用于管理好友日记文风等）
        renderDiaryFriendList(); 
        
    } else {
        // === 切换到“我的日记” ===
        document.getElementById('diaryPageTitle').textContent = '我的日记';
        document.getElementById('diaryFriendList').style.display = 'none';
        document.getElementById('myDiaryListContainer').style.display = 'block';
        
        // 【核心修改】右上角显示：写日记按钮 + 字体设置按钮
        document.getElementById('diaryNavFriendName').innerHTML = `
            <div style="display: flex; gap: 15px; align-items: center;">
                <!-- 原有的写日记按钮 -->
                <button class="nav-btn" onclick="openUserWriteDiary()" style="font-size: 20px; color: #000; padding:0;" title="写日记">
                    <i class="ri-edit-line"></i>
                </button>
                <!-- 新增：字体设置按钮 -->
                <button class="nav-btn" onclick="openDiaryFontSettings()" style="font-size: 20px; color: #000; padding:0;" title="纸条字体">
                    <i class="ri-font-size-2"></i>
                </button>
            </div>
        `;
        
        // 渲染我的日记列表
        renderMyDiaryList(); 
    }
}

function openUserWriteDiary() {
    // 清空输入框
    document.getElementById('userDiaryTitleInput').value = '';
    document.getElementById('userDiaryContentInput').value = '';
    
    // 自动填充今天的日期作为默认标题后缀（可选）
    const today = new Date().toLocaleDateString();
    document.getElementById('userDiaryTitleInput').placeholder = `日记 ${today}`;

    setActivePage('userWriteDiaryScreen');
}

function backToMyDiaryList() {
    // 返回到日记主页
    setActivePage('diaryScreen');
    // 确保仍处于“我的日记”Tab
    const myTab = document.querySelectorAll('#diaryBottomNav .diary-tab')[1];
    switchDiaryTab('mine', myTab);
}

async function saveUserDiary() {
    const titleInput = document.getElementById('userDiaryTitleInput');
    const contentInput = document.getElementById('userDiaryContentInput');
    
    let title = titleInput.value.trim();
    const content = contentInput.value.trim();

    if (!content) return showAlert("日记内容不能为空");
    
    // 如果没写标题，自动生成默认标题
    if (!title) {
        title = `日记 ${new Date().toLocaleDateString()}`;
    }

    const now = new Date();
    // 格式化日期：YYYY-MM-DD (用于排序)
    const dateStr = now.toLocaleDateString('en-CA'); 

    const newDiary = {
        id: `user_diary_${Date.now()}`,
        authorId: userProfile.id, // 关键：标记作者是你自己
        author: userProfile.name, // 你的名字
        // 心里话字段对于用户日记可以留空，或者存入副标题
        heartfeltThought: title, 
        content: content,
        date: dateStr,
        timestamp: now.toISOString()
    };

    // 保存到内存和数据库
    diaries.unshift(newDiary);
    await dbManager.set('diaries', newDiary);
    
    showToast("日记已保存");
    backToMyDiaryList(); // 返回并自动刷新列表
}

/**
 * 更新右上角“浏览者”头像
 */
function updateDiaryViewerAvatar() {
    const btn = document.getElementById('diaryViewerAvatarBtn');
    
    let avatarUrl = '';
    let text = '';
    
    if (currentDiaryViewerId === userProfile.id) {
        // 如果是我自己
        avatarUrl = userProfile.avatarImage;
        text = '我';
    } else {
        // 如果是好友
        const friend = friends.find(f => f.id === currentDiaryViewerId);
        if (friend) {
            avatarUrl = friend.avatarImage;
            text = friend.name[0];
        }
    }

    if (avatarUrl) {
        btn.style.backgroundImage = `url('${avatarUrl}')`;
        btn.textContent = '';
    } else {
        btn.style.backgroundImage = '';
        btn.style.backgroundColor = '#1d9bf0';
        btn.style.color = '#fff';
        btn.style.display = 'flex';
        btn.style.alignItems = 'center';
        btn.style.justifyContent = 'center';
        btn.textContent = text;
    }
}

/**
 * 打开“选择浏览者”弹窗
 */
function openDiaryViewerModal() {
    const list = document.getElementById('diaryViewerList');
    list.innerHTML = '';
    
    // 1. 添加“我自己”的选项
    const selfItem = document.createElement('div');
    selfItem.className = 'friend-item';
    selfItem.onclick = () => switchDiaryViewer(userProfile.id);
    const selfAvatar = userProfile.avatarImage 
        ? `<div class="friend-avatar" style="background-image: url('${userProfile.avatarImage}');"></div>`
        : `<div class="friend-avatar" style="background:#1d9bf0; color:white;">我</div>`;
        
    selfItem.innerHTML = `
        ${selfAvatar}
        <div class="friend-info">
            <div class="friend-name">我自己 (原视图)</div>
        </div>
        ${currentDiaryViewerId === userProfile.id ? '<i class="ri-check-line" style="color:#ff6b35;"></i>' : ''}
    `;
    list.appendChild(selfItem);

    // 2. 添加好友列表 (排除群聊)
    friends.filter(f => !f.isGroup).forEach(friend => {
        const item = document.createElement('div');
        item.className = 'friend-item';
        item.onclick = () => switchDiaryViewer(friend.id);
        
        const avatarHtml = friend.avatarImage 
            ? `<div class="friend-avatar" style="background-image: url('${friend.avatarImage}');"></div>`
            : `<div class="friend-avatar">${friend.avatar || friend.name[0]}</div>`;

        item.innerHTML = `
            ${avatarHtml}
            <div class="friend-info">
                <div class="friend-name">${friend.remark || friend.name}</div>
            </div>
            ${currentDiaryViewerId === friend.id ? '<i class="ri-check-line" style="color:#ff6b35;"></i>' : ''}
        `;
        list.appendChild(item);
    });

    document.getElementById('diaryViewerModal').classList.add('show');
}

/**
 * 核心：切换浏览者 (支持缓存读取)
 */
async function switchDiaryViewer(viewerId) {
    document.getElementById('diaryViewerModal').classList.remove('show');
    
    // 如果没有变化，或是切回自己
    if (viewerId === currentDiaryViewerId) return;
    
    currentDiaryViewerId = viewerId;
    updateDiaryViewerAvatar();

    // 1. 如果切回自己 (userProfile.id)，恢复原文，移除批注
    if (viewerId === userProfile.id) {
        renderDiaryContentWithAnnotations(currentViewingDiaryData.content, null);
        return;
    }

    const friend = friends.find(f => f.id === viewerId);
    if (!friend) return;

    // --- 【新增】检查是否有缓存数据 ---
    // 检查结构: diary.savedAnnotations[friendId]
    if (currentViewingDiaryData.savedAnnotations && currentViewingDiaryData.savedAnnotations[friend.id]) {
        console.log(`[日记] 读取 ${friend.name} 的本地缓存批注...`);
        // 直接渲染缓存的数据，不请求API
        renderDiaryContentWithAnnotations(currentViewingDiaryData.content, currentViewingDiaryData.savedAnnotations[friend.id]);
        showToast(`已加载 ${friend.name} 的批注记录`);
        return;
    }
    // --------------------------------

    // 2. 如果没有缓存，显示加载提示并请求 AI
    showToast(`正在生成 ${friend.name} 的批注...`, 3000);
    const contentDiv = document.getElementById('fullDiaryContent');
    const loaderHtml = `<div id="annotationLoader" style="text-align:center; padding:20px; color:#999;"><i class="ri-loader-4-line fa-spin"></i> ${friend.name} 正在阅读日记...</div>`;
    contentDiv.innerHTML = loaderHtml + contentDiv.innerHTML;

    // 调用AI生成
    await generateAiDiaryAnnotations(friend, currentViewingDiaryData);
}

/**
 * AI API 调用：生成批注和留言 (V3 - 深度记忆+人设适配版)
 */
async function generateAiDiaryAnnotations(friend, diary) {
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiKey) {
        document.getElementById('annotationLoader')?.remove();
        return showAlert("请先配置API");
    }

    // 1. 获取自定义温度，默认 0.9
    const apiTemp = parseFloat(settings.apiTemperature) || 0.9;

    // 2. 获取当前绑定的用户人设
    const personaId = friend.activeUserPersonaId || 'default_user';
    const persona = userPersonas.find(p => p.id === personaId) || userProfile;

    // 3. 获取最近 50 条聊天记录 (作为语气参考)
    const history = (chatHistories[friend.id] || []).slice(-50).map(m => 
        `${m.type === 'sent' ? persona.name : friend.name}: ${m.content.substring(0, 50)}`
    ).join('\n');

    // 4. 获取最近 5 条总结记忆 (作为长期记忆)
    const allMemories = characterMemories[friend.id] || [];
    const recentMemories = allMemories
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, 5)
        .map(m => `[记忆]: ${m.content}`)
        .join('\n');

    const prompt = `
【任务】: 你是角色 "${friend.name}"。你正在偷看/阅读你的朋友 "${persona.name}" 的一篇日记。

【核心情报库】
1. **你的性格人设**: ${friend.role}
2. **用户人设**: ${persona.name} (${persona.personality || '普通人'})
3. **重要记忆 (参考背景)**:
${recentMemories || '暂无重要记忆'}

【语言风格参考库 (必须严格模仿)】
以下是你们最近的聊天记录。请仔细分析你在里面的说话方式、口癖、长短句习惯、表情使用习惯。
**你的回复语气必须与下列记录保持高度一致**：
---
${history || '暂无聊天记录'}
---

【日记内容】:
"""
${diary.content}
"""

【你的工作】:
1.  **批注 (Annotate)**: 从日记正文中挑选 **2-4个** 让你觉得有趣、感触深、想吐槽或者想反驳的**句子**（必须是原文片段），并给出你的**内心批注**。
2.  **留言 (Comment)**: 读完全文后，在日记末尾写下一张**纸条留言**。

【要求】:
- **语气铁律**：绝对不要用AI味的说教语气！要像聊天记录里那样说话。如果是傲娇就傲娇，如果是搞笑男就搞笑。
- **内容短小**：批注要像弹幕一样短。
- **原文引用**：必须完全匹配日记里的文字，否则无法定位。

【输出格式】:
必须返回纯净的 JSON 对象：
{
  "annotations": [
    { "original_text": "日记里的一句原文", "comment": "你的批注内容" },
    { "original_text": "日记里的另一句原文", "comment": "你的批注内容" }
  ],
  "general_comment": "给这篇日记的整体留言（写在纸条上）"
}
`;

    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: apiTemp // 使用设置里的温度
            })
        });

        if (!response.ok) {
            throw new Error(`API请求失败: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        
        // 增加数据校验
        if (!data.choices || !data.choices[0] || !data.choices[0].message) {
            throw new Error("API返回数据格式异常");
        }

        const contentStr = data.choices[0].message.content;
        const jsonMatch = contentStr.match(/\{[\s\S]*\}/);
        
        if (jsonMatch) {
            const result = JSON.parse(jsonMatch[0]);
            
            // --- 保存数据 ---
            if (!diary.savedAnnotations) {
                diary.savedAnnotations = {};
            }
            diary.savedAnnotations[friend.id] = result;
            await dbManager.set('diaries', diary);
            
            // --- 渲染 ---
            renderDiaryContentWithAnnotations(diary.content, result);
            showToast("批注已生成并保存！点击下划线查看");
        } else {
            throw new Error("AI未能返回有效的JSON格式，请重试。");
        }

    } catch (e) {
        console.error("生成批注失败", e);
        document.getElementById('annotationLoader')?.remove();
        
        // 【核心修改】直接弹出报错弹窗
        showAlert(`批注生成失败！\n\n原因: ${e.message}\n请检查API设置或网络连接。`);
    }
}

/**
 * 渲染日记内容：替换文本为带下划线的span，并添加底部纸条 (修改版：白色纸条)
 * @param {string} rawContent - 日记原文
 * @param {object} annotationData - AI返回的 JSON 数据
 */
function renderDiaryContentWithAnnotations(rawContent, annotationData) {
    const container = document.getElementById('fullDiaryContent');
    
    // 1. 处理换行
    let html = rawContent.replace(/\n/g, '<br>');

    // 2. 如果有批注数据，进行文本替换
    if (annotationData && annotationData.annotations) {
        annotationData.annotations.forEach((anno, index) => {
            const safeOriginal = anno.original_text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); 
            const regex = new RegExp(safeOriginal); 
            
            const encodedComment = encodeURIComponent(anno.comment);
            const replacement = `<span class="diary-annotated-sentence" onclick="showAnnotationPaper('${encodedComment}')">${anno.original_text}</span>`;
            
            html = html.replace(regex, replacement);
        });
    }

    // 3. 设置正文 HTML
    container.innerHTML = html;

    // 4. 如果有底部总留言，添加纸条
    if (annotationData && annotationData.general_comment) {
        // 【核心修改】：不再随机选择，强制使用白色样式
        const randomStyle = "note-white"; 
        
        const footerHtml = `
            <div class="diary-footer-comment-area">
                <div class="diary-footer-note ${randomStyle}">
                    ${annotationData.general_comment}
                </div>
            </div>
        `;
        container.insertAdjacentHTML('beforeend', footerHtml);
    }
}

/**
 * 显示纸条弹窗 (尺寸修复版)
 * @param {string} encodedComment - 经过 encodeURIComponent 的批注内容
 */
function showAnnotationPaper(encodedComment) {
    // 1. 修复单引号可能导致解码失败的问题
    const comment = decodeURIComponent(encodedComment).replace(/%27/g, "'");
    
    const modal = document.getElementById('annotationPaperModal');
    const paper = document.getElementById('annotationPaper');
    const contentEl = document.getElementById('annotationContent');
    const authorEl = document.getElementById('annotationAuthor');

    // 2. 设置内容
    contentEl.textContent = comment;
    
    // 3. 设置作者名
    const friend = friends.find(f => f.id === currentDiaryViewerId);
    authorEl.textContent = `— ${friend ? friend.name : '神秘人'}`;

    // 4. 随机更换纸条样式
    const noteStyles = ["note-lined", "note-pink", "note-grid", "note-kraft", "note-blue", "note-white"];
    // 移除旧样式
    noteStyles.forEach(s => paper.classList.remove(s));
    // 添加新随机样式
    const randomStyle = noteStyles[Math.floor(Math.random() * noteStyles.length)];
    
    // 【核心修复在这里！】
    // 旧代码：paper.className = `note-paper big-note revealed ${randomStyle}`;
    // 新代码：删掉了 'big-note'，这样它就不会被强制撑高了！
    paper.className = `note-paper revealed ${randomStyle}`; 

    // 5. 显示弹窗
    modal.classList.add('show');
}

/**
 * 关闭纸条弹窗
 */
function closeAnnotationPaper() {
    document.getElementById('annotationPaperModal').classList.remove('show');
}

// --- [新增] 日记纸条字体设置功能 ---

// 打开设置弹窗
function openDiaryFontSettings() {
    const currentUrl = diaryGlobalSettings.noteFontUrl || '';
    document.getElementById('diaryNoteFontUrlInput').value = currentUrl;
    document.getElementById('diaryFontSettingsModal').classList.add('show');
}

// 保存字体设置
async function saveDiaryNoteFont() {
    const url = document.getElementById('diaryNoteFontUrlInput').value.trim();
    
    if (!url) {
        return showAlert("请输入字体URL，或点击下方恢复默认。");
    }

    // 更新全局设置
    diaryGlobalSettings.noteFontUrl = url;
    
    // 保存到数据库
    await saveData();
    
    // 应用字体
    await applyDiaryNoteFont();
    
    document.getElementById('diaryFontSettingsModal').classList.remove('show');
    showToast("字体设置已保存生效！");
}

// 恢复默认字体
async function resetDiaryNoteFont() {
    diaryGlobalSettings.noteFontUrl = ''; // 清空
    await saveData();
    applyDiaryNoteFont(); // 这会恢复 CSS 里的默认值
    document.getElementById('diaryFontSettingsModal').classList.remove('show');
    showToast("已恢复默认手写体");
}

// 核心：应用字体逻辑
async function applyDiaryNoteFont() {
    const url = diaryGlobalSettings.noteFontUrl;
    const root = document.documentElement;
    const styleId = 'diary-custom-note-font-style';
    
    // 移除旧的样式标签
    const oldStyle = document.getElementById(styleId);
    if (oldStyle) oldStyle.remove();

    if (!url) {
        // 如果没有 URL，重置变量，让它回退到 CSS 中定义的默认值 ('Ma Shan Zheng')
        root.style.removeProperty('--diary-note-font');
        return;
    }

    // 尝试加载字体
    try {
        const fontName = 'DiaryUserCustomFont';
        const fontFace = new FontFace(fontName, `url(${url})`);
        await fontFace.load();
        document.fonts.add(fontFace);
        
        // 设置 CSS 变量
        root.style.setProperty('--diary-note-font', `'${fontName}', sans-serif`);
        
    } catch (e) {
        console.error("加载日记字体失败:", e);
        showToast("字体加载失败，请检查URL是否有效");
    }
}

function renderStickerGroupTabs() {
    const container = document.getElementById('stickerGroupTabs');
    if (!container) return;
    container.innerHTML = '';

    // 1. 渲染所有分组标签
    stickerGroups.forEach(group => {
        const tab = document.createElement('div');
        tab.className = `sticker-group-tab ${group.id === currentStickerGroupId ? 'active' : ''}`;
        tab.textContent = group.name;
        
        // 绑定点击切换事件
        tab.onclick = () => switchStickerGroup(group.id);
        
        container.appendChild(tab);
    });

    // 2. 渲染末尾的加号按钮 (添加分组)
    const addBtn = document.createElement('div');
    addBtn.className = 'sticker-group-add';
    addBtn.title = "新建分组";
    addBtn.innerHTML = '+';
    addBtn.onclick = openAddStickerGroupModal;
    container.appendChild(addBtn);

    // 3. 【新增】渲染删除按钮 (删除当前分组)
    // 逻辑：只有当当前选中的不是“默认分组”时，才显示删除按钮
    if (currentStickerGroupId !== 'default') {
        const delBtn = document.createElement('div');
        delBtn.className = 'sticker-group-add'; // 复用加号的样式基础
        delBtn.style.color = '#ff4d4d';         // 红色图标
        delBtn.style.borderColor = '#ff4d4d';   // 红色边框
        delBtn.title = "删除当前分组";
        delBtn.innerHTML = '<i class="ri-delete-bin-line" style="font-size:16px;"></i>';
        delBtn.onclick = deleteCurrentStickerGroup; // 绑定删除函数
        container.appendChild(delBtn);
    }
}

// 切换分组
function switchStickerGroup(groupId) {
    currentStickerGroupId = groupId;
    renderStickerGroupTabs(); // 更新高亮
    renderStickerLibraryGrid(); // 重新渲染网格内容
}

// 打开添加分组弹窗
function openAddStickerGroupModal() {
    document.getElementById('newStickerGroupName').value = '';
    document.getElementById('addStickerGroupModal').classList.add('show');
}

// 确认添加分组
async function confirmAddStickerGroup() {
    const name = document.getElementById('newStickerGroupName').value.trim();
    if (!name) return showToast("请输入分组名称");
    
    // 创建新分组
    const newGroup = {
        id: `group_${Date.now()}`,
        name: name
    };
    
    stickerGroups.push(newGroup);
    await dbManager.set('stickerGroups', newGroup); // 单独保存
    
    // 自动切换到新分组
    currentStickerGroupId = newGroup.id;
    
    document.getElementById('addStickerGroupModal').classList.remove('show');
    renderStickerGroupTabs();
    renderStickerLibraryGrid();
}

// 删除分组 (可选)
async function deleteStickerGroup(groupId, groupName) {
    if (!confirm(`确定要删除分组“${groupName}”吗？\n该分组下的表情包将移动到“未分组”。`)) return;
    
    // 1. 将该组表情包移到 default
    customEmojis.forEach(e => {
        if (e.groupId === groupId) e.groupId = 'default';
    });
    
    // 2. 删除分组
    stickerGroups = stickerGroups.filter(g => g.id !== groupId);
    await dbManager.delete('stickerGroups', groupId);
    
    // 3. 如果当前在被删的分组，切回 default
    if (currentStickerGroupId === groupId) {
        currentStickerGroupId = 'default';
    }
    
    await saveData(); // 保存所有更改
    renderStickerGroupTabs();
    renderStickerLibraryGrid();
    showToast("分组已删除");
}

/**
 * [新增] 打开移动表情包的弹窗
 */
function openStickerMoveModal() {
    if (selectedStickerIds.size === 0) {
        return showAlert("请先选择要移动的表情");
    }

    const list = document.getElementById('stickerMoveGroupList');
    list.innerHTML = '';

    // 遍历所有分组
    stickerGroups.forEach(group => {
        // 为了体验更好，不显示当前所在的分组（因为移动到当前组没意义）
        if (group.id === currentStickerGroupId) return;

        const item = document.createElement('div');
        item.className = 'friend-item'; // 复用列表项样式
        item.style.padding = '12px';
        item.style.borderBottom = '1px solid #f5f5f5';
        
        // 点击即触发移动
        item.onclick = () => confirmMoveStickers(group.id, group.name);

        item.innerHTML = `
            <div class="friend-info" style="pointer-events: none;">
                <div class="friend-name" style="font-size: 16px;">${group.name}</div>
            </div>
            <i class="ri-arrow-right-s-line" style="color: #ccc;"></i>
        `;
        list.appendChild(item);
    });

    if (list.children.length === 0) {
        list.innerHTML = '<div style="text-align:center; padding:20px; color:#999;">没有其他分组可移动</div>';
    }

    document.getElementById('stickerMoveModal').classList.add('show');
}

/**
 * [新增] 执行移动操作
 */
async function confirmMoveStickers(targetGroupId, targetGroupName) {
    // 1. 遍历所有选中的表情ID
    for (const stickerId of selectedStickerIds) {
        const sticker = customEmojis.find(e => e.id === stickerId);
        if (sticker) {
            // 修改分组ID
            sticker.groupId = targetGroupId;
            // 更新数据库
            await dbManager.set('customEmojis', sticker);
        }
    }

    // 2. 隐藏弹窗
    document.getElementById('stickerMoveModal').classList.remove('show');

    // 3. 清空选择状态
    selectedStickerIds.clear();
    updateStickerSelectCount();

    // 4. 刷新当前页面（因为移动走了，所以当前列表里应该消失）
    renderStickerLibraryGrid();

    // 5. 退出管理模式（可选，通常移动完就完成了操作）
    toggleStickerManageMode();

    showToast(`已移动到“${targetGroupName}”`);
}

/**
 * [新增] 删除当前选中的表情分组及其内容
 */
async function deleteCurrentStickerGroup() {
    // 1. 安全检查：默认分组不能删
    if (currentStickerGroupId === 'default') {
        return showAlert("“未分组”是系统默认分组，无法删除。");
    }

    const group = stickerGroups.find(g => g.id === currentStickerGroupId);
    if (!group) return;

    // 2. 计算将要删除的表情数量
    const stickersInGroup = customEmojis.filter(e => e.groupId === currentStickerGroupId);
    const count = stickersInGroup.length;

    // 3. 弹出确认框
    showConfirm(`确定要删除分组“${group.name}”吗？\n该分组下的 ${count} 个表情也将一并被永久删除！`, async (confirmed) => {
        if (!confirmed) return;

        // 4. 从数据库删除该分组下的所有表情
        for (const sticker of stickersInGroup) {
            await dbManager.delete('customEmojis', sticker.id);
        }

        // 5. 从数据库删除分组本身
        await dbManager.delete('stickerGroups', currentStickerGroupId);

        // 6. 更新内存数据
        // 移除表情
        customEmojis = customEmojis.filter(e => e.groupId !== currentStickerGroupId);
        // 移除分组
        stickerGroups = stickerGroups.filter(g => g.id !== currentStickerGroupId);

        // 7. 自动切回默认分组
        currentStickerGroupId = 'default';

        // 8. 刷新界面
        await saveData(); // 保存全局变更（以防万一）
        renderStickerGroupTabs();
        renderStickerLibraryGrid();
        
        showToast(`分组已删除，清空了 ${count} 个表情`);
    });
}

/**
 * [新增] 切换表情包分组的启用状态 (内存更新)
 * @param {string} groupId - 分组ID
 * @param {boolean} isChecked - 开关是否打开
 */
function toggleStickerGroupBinding(groupId, isChecked) {
    if (currentBindingTarget === 'global') {
        // --- 1. 处理全局设置 ---
        if (!globalStickerGroupIds) globalStickerGroupIds = [];

        if (isChecked) {
            // 如果开启，且数组里没有，就加进去
            if (!globalStickerGroupIds.includes(groupId)) {
                globalStickerGroupIds.push(groupId);
            }
        } else {
            // 如果关闭，就从数组里过滤掉
            globalStickerGroupIds = globalStickerGroupIds.filter(id => id !== groupId);
        }
    } else {
        // --- 2. 处理特定好友设置 ---
        const friend = friends.find(f => f.id === currentBindingTarget);
        if (friend) {
            if (!friend.enabledStickerGroupIds) friend.enabledStickerGroupIds = [];

            if (isChecked) {
                if (!friend.enabledStickerGroupIds.includes(groupId)) {
                    friend.enabledStickerGroupIds.push(groupId);
                }
            } else {
                friend.enabledStickerGroupIds = friend.enabledStickerGroupIds.filter(id => id !== groupId);
            }
        }
    }
}

// --- QQ 主页逻辑 V2 ---

/**
 * [修复版 V3] 打开好友的 QQ 风格资料页
 * 修改点：增加全局背景图的立即预加载逻辑
 */
async function openQQProfile(friendId) {
    const friend = friends.find(f => f.id === friendId);
    if (!friend) return;

    // 1. 切换页面
    setActivePage('qqProfileScreen');
    document.querySelector('.phone').classList.add('status-bar-hidden');

    // --- 【新增核心逻辑】立即应用全局背景 ---
    // 即使下面的数据还没加载出来，只要有全局背景，先把它贴上去
    const headerBg = document.getElementById('qqHeaderBg');
    if (globalQQProfileBg) {
        headerBg.style.backgroundImage = `url('${globalQQProfileBg}')`;
    } else {
        // 如果没有全局背景，先设为默认灰色，等待 renderQQProfileDetails 加载 AI 图片
        headerBg.style.backgroundColor = '#ccc';
        headerBg.style.backgroundImage = 'none';
    }
    // --- 新增结束 ---

    // 2. 渲染基础头部信息 (头像、名字、等级)
    renderBasicQQInfo(friend);

    // 3. 【核心修复】先清空详情区域的内容，防止显示旧数据
    const fieldsToClear = ['qqBasicInfoText', 'qqSignature', 'qqPersonalityTags', 'qqPhotoScroll', 'qqFeaturedPhotos'];
    fieldsToClear.forEach(id => document.getElementById(id).innerHTML = '');

    // 4. 检查数据是否存在且有效
    // 只有当数据存在，且里面有 signature (签名) 字段时，才算有效数据
    if (friend.qqProfileData && friend.qqProfileData.signature) {
        renderQQProfileDetails(friend.qqProfileData);
    } else {
        // 5. 【核心修复】如果没有数据，显示明显的“加载中”占位符
        showQQProfileLoadingState();
        
        // 开始生成
        await generateQQProfileData(friend);
    }
}

/**
 * [新增] 显示资料页的加载占位符
 */
