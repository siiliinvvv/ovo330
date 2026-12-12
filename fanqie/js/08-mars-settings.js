function isGameSystemMessage(content) {
    // 定义所有游戏相关的关键词
    const gameKeywords = ['我们的小屋', '掷出了', '抵达', '轮到', '运气不错'];
    if (typeof content !== 'string') {
        return false;
    }
    // 检查消息内容是否包含任何一个游戏关键词
    return gameKeywords.some(keyword => content.includes(keyword));
}
// ▲▲▲ 添加结束 ▲▲▲

// ... OVOII 原有的所有 JavaScript 代码 ...


// ▼▼▼ 新增代码 ▼▼▼

/**
 * 渲染“通知”页面，显示已选择的AI角色列表
 */
function renderXhsNotifications() {
    const container = document.getElementById('xhsNotificationsView');
    container.innerHTML = '';

    const aiToNotify = friends.filter(f => xhsSettings.activeAiIds.includes(f.id));

    if (aiToNotify.length === 0) {
        container.innerHTML = '<div style="text-align: center; padding: 50px; color: var(--text-secondary);">还没有关注的AI角色哦</div>';
        return;
    }

    aiToNotify.forEach(character => {
        const item = document.createElement('div');
        item.className = 'notification-item';
        item.onclick = () => openXhsCharacterProfile(character.id);

        const avatarHtml = character.avatarImage
            ? `<div class="post-avatar" style="background-image: url('${character.avatarImage}')"></div>`
            : `<div class="post-avatar" style="background-color: ${getRandomColor()}; color: white;">${character.avatar}</div>`;

        item.innerHTML = `
            ${avatarHtml}
            <div style="margin-left: 12px;">
                <strong style="color: var(--text-color);">${character.name}</strong>
                <p style="color: var(--text-secondary); font-size: 14px; margin-top: 4px;">发布了新动态，快去看看吧！</p>
            </div>
        `;
        container.appendChild(item);
    });
}

/**
 * [修改版 V2] 打开指定角色的主页 (支持从帖子详情页返回)
 */
function openXhsCharacterProfile(characterId) {
    // 1. 【核心修改】记录来源页面
    if (document.getElementById('xhsDMDetailView').classList.contains('active')) {
        lastXhsPageId = 'xhsDMDetailView'; // 来自私信
    } else if (document.getElementById('xhsDetailView').classList.contains('active')) {
        lastXhsPageId = 'xhsDetailView';   // 来自帖子详情页
    } else {
        lastXhsPageId = 'normal';            // 来自通知列表或其他
    }

    currentXhsProfileId = characterId; 
    setActivePage('xhsCharacterProfileView');

    // 2. 尝试在好友列表里找
    let character = friends.find(f => f.id === characterId);

    // 3. 如果没找到，检查是否是当前的临时NPC
    if (!character && tempNpcData && tempNpcData.id === characterId) {
        character = tempNpcData;
    }

    if (!character) {
        console.error("无法找到角色信息");
        return;
    }

    // 绑定刷新按钮
    document.getElementById('refreshCharProfileBtn').onclick = () => refreshCharacterProfileContent(characterId);

    // 4. 渲染逻辑
    if (character.profileContentCache) {
        renderXhsCharacterProfile(character, character.profileContentCache);
    } else {
        renderXhsCharacterProfile(character); 
        const timelineContainer = document.getElementById('charProfileTimeline');
        timelineContainer.innerHTML = `
            <div style="text-align: center; padding: 80px 20px; color: var(--text-secondary); font-size: 14px;">
                请点击右上角刷新按钮生成内容
            </div>
        `;
    }
}

/**
 * 从角色主页返回到通知列表
 */
function backToNotifications() {
    setActivePage('xhsScreen');
    const notificationsTab = document.querySelector('.xhs-tab[onclick*="notifications"]');
    if(notificationsTab) {
        switchXhsTab('notifications', notificationsTab);
    }
}
// ▲▲▲ 新增结束 ▲▲▲

// ▼▼▼ 新增代码 ▼▼▼

/**
 * [核心] 为指定角色生成主页内容（帖子、回复、喜欢）(V2 - 数据补全修复版)
 * @param {string} characterId - 角色ID
 */
async function generateCharacterProfileContent(characterId) {
    // --- 修改开始 ---
    // 1. 同样先尝试获取角色 (兼容好友和NPC)
    let character = friends.find(f => f.id === characterId);
    // 如果在好友列表找不到，且ID匹配临时NPC数据，就使用临时数据
    if (!character && tempNpcData && tempNpcData.id === characterId) {
        character = tempNpcData;
    }

    const settings = await dbManager.get('apiSettings', 'settings');

    // 检查：如果没有找到角色 OR 没有配置API，则报错
    if (!character || !settings || !settings.apiUrl || !settings.apiKey) {
        document.getElementById('charProfileTimeline').innerHTML = `<div style="text-align: center; padding: 40px; color: red;">内容生成失败：API或角色信息缺失。</div>`;
        return;
    }

    // 2. 准备用户人设 (NPC没有绑定人设，就用默认的)
    const personaId = character.activeUserPersonaId || 'default_user';
    const persona = userPersonas.find(p => p.id === personaId) || userProfile;

    // 3. 准备聊天记录
    let recentChat = '无';

    // ▼▼▼ 【核心修改】新增：优先查找陌生人私信记录 ▼▼▼
    // 检查这个角色ID是否对应一个现有的陌生人私信会话 (currentXhsDMs 是全局存储陌生人私信的数组)
    const strangerDM = currentXhsDMs.find(dm => dm.id === characterId);
    
    if (strangerDM && strangerDM.history && strangerDM.history.length > 0) {
        // 如果找到了私信记录，就使用它！
        recentChat = strangerDM.history.slice(-30).map(m => {
            // isMe=true 是用户，false 是对方(character.name)
            const senderName = m.isMe ? persona.name : character.name;
            return `${senderName}: ${m.content}`; 
        }).join('\n');
        
        console.log(`[角色主页] 已载入与 ${character.name} 的陌生人私信记录作为参考。`);
    }
    // ▲▲▲ 修改结束 ▲▲▲

    // 原有的好友逻辑 (放在 else if 里)
    else if (!character.isNpc) {
        // 只有是真好友才去读QQ聊天记录
        recentChat = (chatHistories[character.id] || []).slice(-30).map(m => {
            const senderName = m.type === 'sent' ? persona.name : character.name;
            const contentStr = typeof summarizeMessageContentForAI === 'function' ? summarizeMessageContentForAI(m) : m.content;
            return `${senderName}: ${contentStr}`; 
        }).join('\n');
    }

    const prompt = `
    【任务】: 你是角色 "${character.name}"，人设是：“${character.role}”。你的任务是为你的个人主页生成内容，包括“你发的帖子”、“你的回复”和“你喜欢的帖子”。

    【情报库】:
    1.  **你的互动对象是**: 用户人设“${persona.name}” (人设: “${persona.personality || '普通人'}”)
    2.  **你与“${persona.name}”的最近聊天摘要**:
        ${recentChat || '无'}

    【内容生成铁律】:
    1.  **【记忆关联】**: 所有生成的内容都必须与你的人设和聊天摘要紧密相关。
    2.  **【数量要求】**:
        - 生成 5 条你发布的【帖子】。
        - 生成 5条你在小红书里对他人的【回复】。
        - 生成 5条你【喜欢】的、由别人发布的帖子。
    3.  **【内容多样性】**: 帖子、回复、喜欢的内容都必须富有创意且不重复。

【【【作者归属铁律 (ABSOLUTE RULE on Authorship)】】】
1.  在生成 "posts" 和 "replies" 数组时，每个对象的 "authorName" 字段的值【必须且只能】是你的名字： "${character.name}"。
2.  在生成 "likes" 数组时，每个帖子的 "authorName" 字段的值【必须是】随机虚构的网友昵称。
3.  **【绝对禁止】**: 在任何情况下，都严禁生成任何由用户 “${persona.name}” 发布的帖子或回复。用户的动态由用户自己发布，你无权代笔。

    【【【输出格式铁律 (必须严格遵守)】】】:
    你的回复必须是一个纯净的JSON对象，包含三个键: "posts", "replies", "likes"。

    1.  **"posts" 和 "likes" 数组**:
        - 数组中的每个对象必须包含 "authorName" 和 "content" 两个键。

    2.  **"replies" 数组 (最重要！)**:
        - 数组中的每个对象必须包含 "authorName" (你的名字), "content" (你的回复内容), 和 "replyingTo" 三个键。
        - **"replyingTo" 键的值必须是一个【对象】**，这个对象代表了你回复的【原帖】。
        - 这个 "replyingTo" 对象必须包含 "authorName" (原帖作者，必须是路人或用户) 和 "content" (原帖内容) 两个键。

    【JSON格式示例】:
    {
      "posts": [
        {"authorName": "${character.name}", "content": "今天心情很好，想分享一首歌。"}
      ],
      "replies": [
        {
          "authorName": "${character.name}",
          "content": "我也觉得，那家店的氛围感绝了！",
          "replyingTo": {
            "authorName": "咖啡探险家",
            "content": "周末发现一家宝藏咖啡店，下次带朋友去。"
          }
        }
      ],
      "likes": [
        {"authorName": "路人甲", "content": "周末去哪里玩比较好？求推荐。"}
      ]
    }

    现在，请生成你的主页内容。`;
    
    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: settings.modelName, messages: [{ role: 'user', content: prompt }], temperature: 1.0 })
        });
        if (!response.ok) throw new Error(`API 请求失败: ${response.status}`);
        
        const data = await response.json();
        const responseText = data.choices[0].message.content;
        const jsonMatch = responseText.match(/{[\s\S]*}/);
        if (!jsonMatch) throw new Error("AI未能返回有效的JSON对象。");

        const generatedContent = JSON.parse(jsonMatch[0]);

        // --- ▼▼▼ 核心修复代码就在这里 ▼▼▼ ---
        const now = new Date();

        // 1. 补全“帖子”板块的数据
        if (generatedContent.posts && Array.isArray(generatedContent.posts)) {
            generatedContent.posts.forEach((p, i) => {
                const randomMinutesAgo = (i * 180) + Math.floor(Math.random() * 300);
                p.id = `char_post_${generateUniqueId()}`;
                p.authorId = character.id; // 明确作者ID
                p.timestamp = new Date(now.getTime() - randomMinutesAgo * 60 * 1000).toISOString();
                p.section = 'profile'; 
            });
        }

        // 2. 补全“回复”板块的数据
        if (generatedContent.replies && Array.isArray(generatedContent.replies)) {
            generatedContent.replies.forEach((r, i) => {
                const replyMinutesAgo = (i * 60) + Math.floor(Math.random() * 120);
                const originalPostMinutesAgo = replyMinutesAgo + Math.floor(Math.random() * 60 * 24) + 60;
                
                r.id = `char_reply_${generateUniqueId()}`;
                r.authorId = character.id; // 明确回复者ID
                r.timestamp = new Date(now.getTime() - replyMinutesAgo * 60 * 1000).toISOString();
                r.section = 'profile';

                if (r.replyingTo) {
                    r.replyingTo.id = `char_post_${generateUniqueId()}`;
                    r.replyingTo.timestamp = new Date(now.getTime() - originalPostMinutesAgo * 60 * 1000).toISOString();
                }
            });
        }

        // 3. 补全“喜欢”板块的数据
        if (generatedContent.likes && Array.isArray(generatedContent.likes)) {
            generatedContent.likes.forEach((l, i) => {
                const randomMinutesAgo = (i * 180) + Math.floor(Math.random() * 300);
                l.id = `char_post_${generateUniqueId()}`;
                l.timestamp = new Date(now.getTime() - randomMinutesAgo * 60 * 1000).toISOString();
                l.section = 'profile';
            });
        }
        // --- ▲▲▲ 修复代码结束 ▲▲▲ ---

        character.profileContentCache = generatedContent;
        await saveData(); 
        
        renderXhsCharacterProfile(character, generatedContent);

    } catch (error) {
        console.error("生成角色主页内容失败:", error);
        document.getElementById('charProfileTimeline').innerHTML = `<div style="text-align: center; padding: 40px; color: red;">内容生成失败: ${error.message}</div>`;
    }
}

/**
 * [核心] 渲染角色主页的UI (V4 - 路人头像修复版)
 * @param {object} character - 角色对象
 * @param {object | null} content - (可选) AI生成的内容
 */
function renderXhsCharacterProfile(character, content = null) {
    // 渲染静态信息 (这部分代码保持不变)
    document.getElementById('charProfileNavTitle').textContent = character.name;
    document.getElementById('charProfileCoverHeader').style.backgroundImage = `url(${character.coverImage || ''})`;
    const avatarEl = document.getElementById('charProfileAvatar');
    if (character.avatarImage) {
        avatarEl.style.backgroundImage = `url(${character.avatarImage})`;
        avatarEl.textContent = '';
    } else {
        avatarEl.style.backgroundImage = 'none';
        avatarEl.textContent = character.avatar;
        avatarEl.style.backgroundColor = getRandomColor();
        avatarEl.style.color = 'white';
    }
    document.getElementById('charProfileName').textContent = character.name;
    document.getElementById('charProfileHandle').textContent = character.handle || `@${character.name.replace(/\s+/g, '')}`;
    document.getElementById('charProfileBio').textContent = character.bio || character.role.substring(0, 50) + '...';
    document.getElementById('charProfileJoined').innerHTML = `📅 ${character.joined || '2025年1月'} 加入`;
    document.getElementById('charProfileFollowing').textContent = character.following || 0;
    document.getElementById('charProfileFollowers').textContent = character.followers || 0;

    const timelineContainer = document.getElementById('charProfileTimeline');

    // 渲染帖子、回复、喜欢列表的核心逻辑
    const renderContent = (type) => {
        timelineContainer.innerHTML = '';
        if (!content) {
            timelineContainer.innerHTML = '<div style="text-align: center; padding: 40px; color: var(--text-secondary);">正在生成内容...</div>';
            return;
        }

        const items = content[type] || [];
        if (items.length === 0) {
            timelineContainer.innerHTML = `<div style="text-align: center; padding: 40px; color: var(--text-secondary);">这里什么都还没有哦</div>`;
            return;
        }
        
        const now = new Date(); 

        if (type === 'replies') {
            items.forEach((replyData, i) => {
                const originalPostData = replyData.replyingTo;
                const threadWrapper = document.createElement('div');
                threadWrapper.className = 'reply-thread-wrapper';

                const replyMinutesAgo = (i * 60) + Math.floor(Math.random() * 120);
                const replyDate = new Date(now.getTime() - replyMinutesAgo * 60 * 1000);
                
                const originalPostMinutesAgo = replyMinutesAgo + Math.floor(Math.random() * 60 * 24) + 60;
                const originalPostDate = new Date(now.getTime() - originalPostMinutesAgo * 60 * 1000);

                // ▼▼▼ 核心修复代码就在这里！▼▼▼
                // 1. 检查原帖作者是不是路人，如果是，就给他分配一个随机头像
                if (!friends.some(f => f.name === originalPostData.authorName) && originalPostData.authorName !== userProfile.name) {
                    originalPostData.authorAvatarUrl = passerbyAvatarUrls[Math.floor(Math.random() * passerbyAvatarUrls.length)];
                }
                // ▲▲▲ 修复代码到此结束 ▲▲▲

                const originalPostElement = createPostElement({
                    id: originalPostData.id,
                    authorName: originalPostData.authorName,
                    authorAvatarUrl: originalPostData.authorAvatarUrl, // 把头像URL传进去
                    authorId: null,
                    content: originalPostData.content,
                    timestamp: originalPostDate.toISOString()
                });
                
                const replyPostElement = createPostElement({
                    id: `reply_${generateUniqueId()}`,
                    authorName: replyData.authorName,
                    authorId: character.id,
                    content: replyData.content,
                    timestamp: replyDate.toISOString()
                });
                
                threadWrapper.appendChild(originalPostElement);
                threadWrapper.appendChild(replyPostElement);
                timelineContainer.appendChild(threadWrapper);
            });
        } else { // 处理 'posts' 和 'likes'
            items.forEach((itemData, i) => {
                const randomMinutesAgo = (i * 180) + Math.floor(Math.random() * 300);
                const postDate = new Date(now.getTime() - randomMinutesAgo * 60 * 1000);

                // ▼▼▼ 核心修复代码就在这里！▼▼▼
                // 2. 检查帖子作者是不是路人，如果是，也给他分配一个随机头像
                if (itemData.authorName !== character.name) {
                    itemData.authorAvatarUrl = passerbyAvatarUrls[Math.floor(Math.random() * passerbyAvatarUrls.length)];
                }
                // ▲▲▲ 修复代码到此结束 ▲▲▲

                const item = createPostElement({
                    id: itemData.id,
                    authorName: itemData.authorName,
                    authorId: itemData.authorName === character.name ? character.id : null,
                    authorAvatarUrl: itemData.authorAvatarUrl, // 把头像URL传进去
                    content: itemData.content,
                    timestamp: postDate.toISOString()
                });
                timelineContainer.appendChild(item);
            });
        }
    };

    renderContent('posts');

    document.querySelectorAll('#charProfileTabs .xhs-profile-tab').forEach(tab => {
        tab.onclick = () => {
            document.querySelectorAll('#charProfileTabs .xhs-profile-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            renderContent(tab.getAttribute('data-tab'));
        };
    });
    
    // ... 函数内其他的渲染代码之后 ...

// ▼▼▼ 将下面这段新代码粘贴到函数末尾 ▼▼▼
const topActionsContainer = document.querySelector('#xhsCharacterProfileView .xhs-profile-top-actions');
if (topActionsContainer) {
    // 先移除可能存在的旧按钮，防止重复添加
    const oldBtn = topActionsContainer.querySelector('.static-followed-icon');
    if (oldBtn) oldBtn.remove();
    
    // 创建并添加新的静态图标
    // 这是修改后的代码
const iconHtml = `
    <span class="static-followed-icon">
        已关注
    </span>`;
    topActionsContainer.insertAdjacentHTML('beforeend', iconHtml);
}
// ▲▲▲ 添加结束 ▲▲▲
}

// ▼▼▼ 新增代码 ▼▼▼

/**
 * [新增] 强制刷新角色主页的动态内容
 * @param {string} characterId - 角色ID
 */
async function refreshCharacterProfileContent(characterId) {
    const refreshBtn = document.getElementById('refreshCharProfileBtn');
    if (refreshBtn.classList.contains('loading')) return;

    showConfirm('确定要刷新主页内容吗？旧的帖子、回复和喜欢列表将被覆盖。', async (confirmed) => {
        if (!confirmed) return;

        refreshBtn.classList.add('loading');
        document.getElementById('charProfileTimeline').innerHTML = '<div style="text-align: center; padding: 40px; color: var(--text-secondary);">正在重新生成内容...</div>';
        
        await generateCharacterProfileContent(characterId);
        
        refreshBtn.classList.remove('loading');
    });
}

// --- 角色主页设置弹窗的核心功能 ---

let currentEditingCharId = null;
let tempCharCoverImage = '';
let tempCharAvatarImage = '';

/**
 * 打开角色主页的设置弹窗
 */
function openCharacterProfileSettings() {
    const characterId = currentXhsProfileId;  // 获取当前主页的角色ID
    if (!characterId) return;

    currentEditingCharId = characterId;
    const character = friends.find(f => f.id === characterId);

    // 填充弹窗内的所有输入框
    document.getElementById('charCoverUpload').style.backgroundImage = `url(${character.coverImage || ''})`;
    document.getElementById('charCoverPreview').textContent = character.coverImage ? '' : '+';
    document.getElementById('charAvatarUpload').style.backgroundImage = `url(${character.avatarImage || ''})`;
    document.getElementById('charAvatarPreview').textContent = character.avatarImage ? '' : '+';
    document.getElementById('charEditName').value = character.name;
    document.getElementById('charEditHandle').value = `@${character.name.replace(/\s+/g, '')}`; // 示例
    document.getElementById('charEditBio').value = character.role.substring(0, 50) + '...'; // 示例
    document.getElementById('charEditFollowing').value = Math.floor(Math.random() * 200); // 示例
    document.getElementById('charEditFollowers').value = Math.floor(Math.random() * 2000); // 示例
    document.getElementById('charEditJoined').value = "2025年1月"; // 示例

    document.getElementById('characterProfileSettingsModal').classList.add('show');
}

/**
 * 关闭角色主页的设置弹窗
 */
function closeCharacterProfileSettings() {
    document.getElementById('characterProfileSettingsModal').classList.remove('show');
    currentEditingCharId = null;
    tempCharCoverImage = '';
    tempCharAvatarImage = '';
}

/**
 * 保存对角色主页信息的修改
 */
async function saveCharacterProfileSettings() {
    if (!currentEditingCharId) return;
    const character = friends.find(f => f.id === currentEditingCharId);
    if (!character) return;

    // --- ▼▼▼ 核心修改在这里 ▼▼▼ ---
    // 从弹窗读取所有新数据并更新到角色对象上
    character.name = document.getElementById('charEditName').value;
    
    // [新增] 保存 Handle, Bio 等信息
    // 注意：我们不再需要在这里模拟或填充这些数据，而是直接保存
    const handleInput = document.getElementById('charEditHandle').value.trim();
    character.handle = handleInput.startsWith('@') ? handleInput : `@${handleInput}`;
    character.bio = document.getElementById('charEditBio').value.trim();
    character.following = parseInt(document.getElementById('charEditFollowing').value, 10) || 0;
    character.followers = parseInt(document.getElementById('charEditFollowers').value, 10) || 0;
    character.joined = document.getElementById('charEditJoined').value.trim() || '2025年1月';

    // (图片保存逻辑保持不变)
    if (tempCharCoverImage) character.coverImage = tempCharCoverImage;
    if (tempCharAvatarImage) character.avatarImage = tempCharAvatarImage;
    // --- ▲▲▲ 修改结束 ▲▲▲ ---

    await saveData();
    
    // 用更新后的数据重新渲染主页
    renderXhsCharacterProfile(character, character.profileContentCache);
    
    closeCharacterProfileSettings();
    showAlert('角色主页信息已更新！');
}

/**
 * 处理角色封面图上传
 */
function handleCharCoverUpload(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = e => {
            tempCharCoverImage = e.target.result;
            document.getElementById('charCoverUpload').style.backgroundImage = `url(${tempCharCoverImage})`;
            document.getElementById('charCoverPreview').textContent = '';
        };
        reader.readAsDataURL(file);
    }
}

/**
 * 处理角色头像上传
 */
function handleCharAvatarUpload(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = e => {
            tempCharAvatarImage = e.target.result;
            document.getElementById('charAvatarUpload').style.backgroundImage = `url(${tempCharAvatarImage})`;
            document.getElementById('charAvatarPreview').textContent = '';
        };
        reader.readAsDataURL(file);
    }
}
// ▲▲▲ 新增结束 ▲▲▲

// --- 新增：主屏幕分页逻辑 ---
        const pager = document.getElementById('home-screen-pager');
        const dots = document.querySelectorAll('#home-screen-dots .dot');

        if (pager && dots.length > 0) {
            pager.addEventListener('scroll', () => {
                const pageIndex = Math.round(pager.scrollLeft / pager.clientWidth);
                dots.forEach((dot, index) => {
                    dot.classList.toggle('active', index === pageIndex);
                });
            });
        }
        // --- 分页逻辑结束 ---

// ===================================================================
// START: 桌面第二页图片上传功能
// ===================================================================

/**
 * [新增] 打开文件选择器，并记录要为哪个图片框上传
 * @param {string} placeholderId - 被点击的图片框的ID
 */
function openImageUploaderForDesktop(placeholderId) {
    currentDesktopImagePlaceholderId = placeholderId; // 记下是哪个框被点了
    document.getElementById('desktopImageUploadInput').click(); // 触发隐藏的文件上传按钮
}

async function handleDesktopImageUpload(event) {
    if (!currentDesktopImagePlaceholderId) return;

    // 核心修复：在函数开头，用一个局部变量“接住”当前的ID
    const targetId = currentDesktopImagePlaceholderId;

    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = async (e) => {
            const imageUrl = e.target.result;
            // 在这里，我们使用局部变量 targetId，它不会被其他操作影响
            const placeholderElement = document.getElementById(targetId);

            if (placeholderElement) { // 增加一个安全检查
                placeholderElement.style.backgroundImage = `url(${imageUrl})`;
                placeholderElement.textContent = '';

placeholderElement.style.border = 'none'; 

                const imageIndex = targetId.split('-')[2];
                desktopPage2Data['image' + imageIndex] = imageUrl;
                await saveData();
            }
        };
        reader.readAsDataURL(file);
    }

    event.target.value = '';
    currentDesktopImagePlaceholderId = null;
}

// 这是修改后的函数
function applyDesktopPage2Images() {
    // 处理三个矩形图片
    for (let i = 1; i <= 3; i++) {
        const imageUrl = desktopPage2Data['image' + i];
        const placeholderElement = document.getElementById('desktop-image-' + i);
        if (placeholderElement && imageUrl) {
            placeholderElement.style.backgroundImage = `url(${imageUrl})`;
            placeholderElement.style.backgroundSize = 'cover';
            placeholderElement.style.backgroundPosition = 'center';
            placeholderElement.textContent = '';
            placeholderElement.style.border = 'none';
        }
    }

    // 新增：处理两个圆形头像
    for (let i = 1; i <= 2; i++) {
        const imageUrl = desktopPage2Data['avatar' + i];
        const placeholderElement = document.getElementById('desktop-avatar-' + i);
        if (placeholderElement && imageUrl) {
            placeholderElement.style.backgroundImage = `url(${imageUrl})`;
            placeholderElement.style.backgroundSize = 'cover';
            placeholderElement.style.backgroundPosition = 'center';
            placeholderElement.textContent = '';
            placeholderElement.style.border = 'none';
        }
    }
}

// --- 新增的函数 ---

/**
 * 打开文件选择器，用于上传桌面头像
 * @param {string} placeholderId - 被点击的头像框的ID
 */
function openImageUploaderForDesktopAvatar(placeholderId) {
    currentDesktopAvatarPlaceholderId = placeholderId; // 记下是哪个头像框被点了
    document.getElementById('desktopAvatarUploadInput').click(); // 触发专属的上传按钮
}

/**
 * 处理用户选择头像后的逻辑
 */
async function handleDesktopAvatarUpload(event) {
    if (!currentDesktopAvatarPlaceholderId) return;

    const targetId = currentDesktopAvatarPlaceholderId;
    const file = event.target.files[0];

    if (file) {
        const reader = new FileReader();
        reader.onload = async (e) => {
            const imageUrl = e.target.result;
            const placeholderElement = document.getElementById(targetId);

            if (placeholderElement) {
                placeholderElement.style.backgroundImage = `url(${imageUrl})`;
                placeholderElement.style.backgroundSize = 'cover';
                placeholderElement.style.backgroundPosition = 'center';
                placeholderElement.textContent = ''; // 清空文字
                placeholderElement.style.border = 'none'; // 隐藏虚线边框

                const avatarIndex = targetId.split('-')[2]; // 从 "desktop-avatar-1" 中提取 "1"
                desktopPage2Data['avatar' + avatarIndex] = imageUrl;

                await saveData();
            }
        };
        reader.readAsDataURL(file);
    }

    event.target.value = '';
    currentDesktopAvatarPlaceholderId = null;
}

// --- 新增的函数 ---

/**
 * 保存桌面第二页的所有文本数据
 */
async function saveDesktopTextData() {
    // 从输入框读取当前文字
    desktopPage2Data.widgetText = document.getElementById('desktop-widget-input').value;
    desktopPage2Data.musicText = document.getElementById('desktop-music-textarea').value;
    desktopPage2Data.bioText = document.getElementById('desktop-bio-textarea').value;

    // 调用全局保存函数
    await saveData();
    
    // (可选) 给一个友好的提示
    showToast('桌面文字已自动保存', 1500);
}

/**
 * 在页面加载时，应用已保存的文本数据
 */
function applyDesktopTextData() {
    // 检查是否有已保存的文字，如果有，就填入输入框
    if (desktopPage2Data.widgetText) {
        document.getElementById('desktop-widget-input').value = desktopPage2Data.widgetText;
    }
    if (desktopPage2Data.musicText) {
        document.getElementById('desktop-music-textarea').value = desktopPage2Data.musicText;
    }
    if (desktopPage2Data.bioText) {
        document.getElementById('desktop-bio-textarea').value = desktopPage2Data.bioText;
    }
}

/**
 * [新增] 核心图片压缩函数
 * @param {File|string} source - 图片文件对象或原始的Base64 dataURL
 * @param {object} options - 压缩选项
 * @param {number} [options.quality=0.8] - 图片质量 (0.0 to 1.0)
 * @param {number} [options.maxWidth=1024] - 图片最大宽度
 * @param {number} [options.maxHeight=1024] - 图片最大高度
 * @returns {Promise<string>} - 返回压缩后的Base64 dataURL
 */
function compressImage(source, options = {}) {
    const { quality = 0.8, maxWidth = 1024, maxHeight = 1024 } = options;

    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            let width = img.width;
            let height = img.height;

            if (width > height) {
                if (width > maxWidth) {
                    height *= maxWidth / width;
                    width = maxWidth;
                }
            } else {
                if (height > maxHeight) {
                    width *= maxHeight / height;
                    height = maxHeight;
                }
            }

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);

            // 将压缩后的Canvas内容转换为Blob对象
            canvas.toBlob(
                (blob) => {
                    // 使用FileReader将Blob对象读回为Base64, 以便存入数据库
                    const reader = new FileReader();
                    reader.onloadend = () => {
                        resolve(reader.result);
                    };
                    reader.onerror = reject;
                    reader.readAsDataURL(blob);
                },
                'image/jpeg', // 强制使用JPG格式以获得最佳压缩效果
                quality
            );
        };
        img.onerror = reject;

        // 处理输入源是File对象还是已经是dataURL
        if (source instanceof File) {
            img.src = URL.createObjectURL(source);
        } else {
            img.src = source;
        }
    });
}

// ▼▼▼ 步骤 2：将以下所有新函数，完整地粘贴到 <script> 的末尾 ▼▼▼

/**
 * [新增] 打开“导出角色”的选择弹窗
 */
function openExportModal() {
    const listContainer = document.getElementById('exportCharacterList');
    listContainer.innerHTML = ''; // 清空旧列表

    // 重新勾选“全选”框
    const selectAllToggle = document.getElementById('exportSelectAllToggle');
    if (selectAllToggle) {
        selectAllToggle.checked = false;
    }

    if (friends.length === 0) {
        listContainer.innerHTML = '<div style="text-align:center; padding: 20px; color: #888;">没有可导出的角色。</div>';
    } else {
        // 将所有好友和群聊渲染到列表中
        friends.forEach(friend => {
            const item = document.createElement('div');
            item.className = 'multi-select-item';
            item.innerHTML = `
                <input type="checkbox" id="export-char-${friend.id}" value="${friend.id}">
                <label for="export-char-${friend.id}">${friend.remark || friend.name}</label>
            `;
            listContainer.appendChild(item);
        });
    }
    
    document.getElementById('exportDataModal').classList.add('show');
}

/**
 * [新增] 关闭“导出角色”的选择弹窗
 */
function closeExportModal() {
    document.getElementById('exportDataModal').classList.remove('show');
}

/**
 * [新增] 处理“全选/全不选”复选框的逻辑
 * @param {boolean} isChecked - 复选框是否被选中
 */
function toggleSelectAllExport(isChecked) {
    document.querySelectorAll('#exportCharacterList input[type="checkbox"]').forEach(checkbox => {
        checkbox.checked = isChecked;
    });
}

/**
 * [新增] 核心功能：导出选中的角色数据
 */
async function exportSelectedData() {
    const selectedIds = [];
    document.querySelectorAll('#exportCharacterList input:checked').forEach(checkbox => {
        selectedIds.push(checkbox.value);
    });

    if (selectedIds.length === 0) {
        showAlert('请至少选择一个要导出的项目。');
        return;
    }

    // 准备要导出的数据结构
    const exportedCharacters = [];
    const includedPersonaIds = new Set();

    // 遍历选中的ID，收集所有相关数据
    selectedIds.forEach(id => {
        const friend = friends.find(f => f.id === id);
        if (friend) {
            const history = chatHistories[id] || [];
            const memories = characterMemories[id] || [];
            const personaId = friend.activeUserPersonaId || 'default_user';
            
            exportedCharacters.push({
                friendData: friend,
                chatHistory: history,
                memories: memories
            });

            // 记录这个人设ID，稍后统一导出
            includedPersonaIds.add(personaId);
        }
    });
    
    // 根据收集到的ID，导出所有相关的人设对象
    const exportedPersonas = userPersonas.filter(p => includedPersonaIds.has(p.id));

const loadedApiSettings = await dbManager.get('apiSettings', 'settings');

    // 打包成最终的导出对象
    const fullExport = {
        dataType: 'ovoii_partial_export',
        version: '1.0',
        exportedAt: new Date().toISOString(),
        characters: exportedCharacters,
        personas: exportedPersonas,
        apiSettings: loadedApiSettings || {}
    };

    try {
        // 使用与全局导出相同的压缩和下载逻辑
        const jsonString = JSON.stringify(fullExport, null, 2); // 使用 null, 2 格式化JSON，方便阅读
        if (!ovoiiEnsurePako()) return;
        const compressedData = pako.gzip(jsonString);
        const blob = new Blob([compressedData], { type: 'application/gzip' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ovoii-export-${new Date().toISOString().slice(0, 10)}.json.gz`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        closeExportModal();
        showAlert('选中的角色数据已成功导出！');

    } catch (e) {
        console.error("Partial export failed:", e);
        showAlert(`数据导出失败: ${e.message}`);
    }
}


// ▲▲▲ 代码粘贴到此结束 ▲▲▲

/**
 * [全新] 核心功能：调用AI为指定热搜关键词生成10个帖子
 * @param {string} trendKeyword - 热搜关键词
 * @returns {Promise<Array<object>>} - 返回生成的帖子对象数组
 */
async function generatePostsForTrend(trendKeyword) {
    // 步骤1：获取API设置，如果未配置则直接报错退出
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey || !settings.modelName) {
        throw new Error("请先在主系统或App内配置API信息。");
    }

    // 步骤2：获取当前生效的世界观和角色信息，为AI准备“情报”
    // 我们让热搜帖子的世界观跟随“推荐”版块的设定
    const worldviewId = xhsSettings.recommendedWorldviewId;
    const worldview = worldviews.find(w => w.id === worldviewId) || worldviews[0]; // 如果找不到，则使用第一个作为备用
    if (!worldview) {
        throw new Error("找不到任何可用的世界观设定。");
    }

    const aiParticipants = friends.filter(f => xhsSettings.activeAiIds.includes(f.id));
    const mainCharactersInfo = aiParticipants.map(ai => `- "${ai.name}" (人设: "${ai.role}")`).join('\n    ');

    // 步骤3：构建给AI的核心指令(Prompt)
    const prompt = `
    【任务】: 你是一个小红书内容生成器。当前的热搜话题是：“${trendKeyword}”。你的任务是扮演10位不同的网友，围绕这个话题发布10条观点各异的帖子。

    【【【情报库 (你的全部认知)】】】
    1.  **世界观设定 (故事背景)**:
        -   名称: ${worldview.name}
        -   描述: ${worldview.description}
    2.  **核心人物 (故事主角团)**:
        ${mainCharactersInfo || '无特定核心人物，请基于世界观自由创作。'}
    3.  **小红书规则**:
        ${xhsRules.map(rule => `- ${rule.name}: ${rule.description}`).join('\n') || '暂无规则'}

    【【【创作铁律 (必须严格遵守)】】】
    1.  **【扮演任务】**: 你必须扮演10位不同的、生活在这个世界里的“路人网友”。他们的身份和观点都必须是随机且多样的。**绝对禁止**使用任何核心角色
    2.  **【内容要求】**: 帖子内容必须紧密围绕“${trendKeyword}”展开，可以是从不同角度讨论、分享相关经历、提出疑问或发表争议性观点。
    3.  **【格式铁律】**: 你的回复必须是一个纯净的JSON数组，包含10个对象，每个对象有 "content" (帖子正文) 和 "authorName" (作者昵称) 两个键。

    【JSON格式示例】:
    [
      { "content": "关于‘${trendKeyword}’这件事，我个人觉得...", "authorName": "${aiParticipants[0]?.name || 'AI角色A'}" },
      { "content": "楼上说的不对吧？我认为‘${trendKeyword}’的关键在于...", "authorName": "吃瓜路人" }
    ]

    现在，请开始你的创作。`;

    // 步骤4：发起API请求并处理返回结果
    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: parseFloat(settings.apiTemperature) || 1.0
            })
        });

        if (!response.ok) {
            throw new Error(`API 请求失败: ${response.status}`);
        }
        
        const data = await response.json();
        const responseText = data.choices[0].message.content;

        // 使用正则表达式稳健地提取JSON数组部分，防止AI添加额外文字导致解析失败
        const jsonMatch = responseText.match(/\[[\s\S]*\]/);
        if (!jsonMatch) {
            throw new Error("AI未能返回有效的JSON数组。");
        }
        
        // 解析并返回最终的帖子数据
        return JSON.parse(jsonMatch[0]);

    } catch (error) {
        console.error("生成热搜帖子失败:", error);
        // 将错误抛出，让调用它的函数（openTrendDetailView）去处理UI上的提示
        throw error;
    }
}

/**
 * [全新] 核心功能：打开热搜详情页 (V2 - 结构重构版)
 * @param {string} keyword - 被点击的热搜关键词
 */
async function openTrendDetailView(keyword) {
    // 1. 切换到我们新创建的页面
    setActivePage('xhsTrendDetailView');

    // 2. 更新导航栏的标题和返回按钮功能
    document.getElementById('trendDetailTitle').textContent = keyword;
    document.getElementById('trendDetailBackBtn').onclick = backToSearchView; // <-- 使用新的返回函数

// ▼▼▼ 新增代码：为导航栏右侧添加刷新按钮 ▼▼▼
    // ...
    const navBarRight = document.querySelector('#xhsTrendDetailView .nav-bar > div:last-child');
    if (navBarRight) {
        navBarRight.innerHTML = `
            <button class="nav-btn" id="trend-detail-refresh-btn" onclick="refreshTrendDetailPosts()">
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                    <path d="M22 4v4h-4"/>
                </svg>
            </button>
        `;
    }
    // ▲▲▲ 新增代码结束 ▲▲▲

    // 3. 获取内容容器并显示“加载中”
    const view = document.getElementById('trendDetailContent');
    view.innerHTML = `<div class="comments-loading-indicator">正在生成关于“${keyword}”的讨论...</div>`;

    // 4. (后续逻辑保持不变) 检查或生成帖子数据
    const trend = currentXhsTrends.find(t => t.keyword === keyword);
    if (!trend) {
        view.innerHTML = `<div class="comments-loading-indicator" style="color: red;">错误：找不到该热搜的信息。</div>`;
        return;
    }

    if (trend.posts && trend.posts.length > 0) {
        renderTrendDetailPosts(trend.posts); // 直接渲染
        return;
    }

    try {
        const postsData = await generatePostsForTrend(keyword);
        const now = new Date();
        trend.posts = postsData.map((p, i) => {
            const author = friends.find(f => f.name === p.authorName);
            const newPost = {
                id: `trend_post_${generateUniqueId()}`,
                content: p.content,
                authorName: p.authorName,
                authorId: author ? author.id : null,
                timestamp: new Date(now.getTime() - (i * 5 * 60 * 1000)).toISOString(),
                section: 'trend_detail'
            };
            if (!author) {
                newPost.authorAvatarUrl = passerbyAvatarUrls[Math.floor(Math.random() * passerbyAvatarUrls.length)];
            }
            return newPost;
        });
        
        await saveData();
        renderTrendDetailPosts(trend.posts); // 渲染新生成的帖子

    } catch (error) {
        view.innerHTML = `<div class="comments-loading-indicator" style="color: red;">内容生成失败: ${error.message}</div>`;
    }
}

/**
 * [全新] 渲染热搜详情页的帖子列表 (V2 - 简化版)
 */
function renderTrendDetailPosts(posts) {
    const view = document.getElementById('trendDetailContent');
    
    // 1. 清空旧内容，并创建一个用于包裹帖子的容器
    view.innerHTML = `<div id="trend-posts-container" style="padding-top: 0;"></div>`;
    const container = document.getElementById('trend-posts-container');
    
    if (!container) return;

    // 2. 检查是否有帖子数据
    if (posts && posts.length > 0) {
        // 3. 遍历帖子数据
        posts.forEach(post => {
            // 4. 为每个帖子创建一个带有点击事件的真实DOM元素
            const postElement = createPostElement(post);
            
            // 5. 【核心修改】直接将这个真实的、带有事件的元素添加到容器中
            container.appendChild(postElement);
        });
    }
    // （如果posts为空，则不会执行循环，页面会保持空白，这是符合预期的）
}

/**
 * [全新] 从热搜详情页返回到搜索/热搜列表页
 */
function backToSearchView() {
    setActivePage('xhsScreen'); // 切换回小红书App主页面
    // 手动激活“搜索”tab，确保用户看到的是热搜列表
    const searchTab = document.querySelector('.xhs-bottom-nav .xhs-tab[onclick*="search"]');
    if (searchTab) {
        switchXhsTab('search', searchTab);
    }
}

// ▼▼▼ 新增：刷新热搜详情页帖子的核心函数 ▼▼▼
async function refreshTrendDetailPosts() {
    const refreshBtn = document.getElementById('trend-detail-refresh-btn');
    if (refreshBtn.classList.contains('loading')) return; // 防止重复点击

    const keyword = document.getElementById('trendDetailTitle').textContent;
    if (!keyword) {
        showAlert('无法获取当前热搜关键词。');
        return;
    }

    // 1. 提供视觉反馈
    refreshBtn.classList.add('loading');
    const view = document.getElementById('trendDetailContent');
    view.innerHTML = `<div class="comments-loading-indicator">正在重新生成关于“${keyword}”的讨论...</div>`;
    showToast('正在为您刷新内容...', 2000);

    try {
        // 2. 调用AI生成新帖子
        const newPostsData = await generatePostsForTrend(keyword);
        const now = new Date();
        const newPosts = newPostsData.map((p, i) => {
            const author = friends.find(f => f.name === p.authorName);
            const newPost = {
                id: `trend_post_${generateUniqueId()}`,
                content: p.content,
                authorName: p.authorName,
                authorId: author ? author.id : null,
                timestamp: new Date(now.getTime() - (i * 5 * 60 * 1000)).toISOString(),
                section: 'trend_detail'
            };
            if (!author) {
                newPost.authorAvatarUrl = passerbyAvatarUrls[Math.floor(Math.random() * passerbyAvatarUrls.length)];
            }
            return newPost;
        });

        // 3. 找到当前的热搜对象，并用新帖子覆盖旧的
        const trend = currentXhsTrends.find(t => t.keyword === keyword);
        if (trend) {
            trend.posts = newPosts;
        }

        // 4. 保存更改到数据库
        await saveData();

        // 5. 重新渲染详情页
        renderTrendDetailPosts(newPosts);
        showToast('刷新完成！');

    } catch (error) {
        view.innerHTML = `<div class="comments-loading-indicator" style="color: red;">内容刷新失败: ${error.message}</div>`;
        showAlert(`刷新失败: ${error.message}`);
    } finally {
        // 6. 移除加载状态
        refreshBtn.classList.remove('loading');
    }
    // 在 switchXhsTab 函数内
if (tabName === 'messages') {
    // 隐藏顶部通用导航，使用页面内自定义导航
    navBar.style.display = 'none'; 
    activeView.style.top = '30px'; // 状态栏高度
    document.getElementById('newPostFab').style.display = 'none';
    
    // 更新列表头部的头像
    const myAvatar = document.getElementById('xhsDmAvatar');
    if (userProfile.avatarImage) myAvatar.style.backgroundImage = `url('${userProfile.avatarImage}')`;
    else {
        myAvatar.style.backgroundImage = '';
        myAvatar.style.backgroundColor = '#1d9bf0';
        myAvatar.textContent = userProfile.name[0];
        myAvatar.style.color = 'white';
        myAvatar.style.display='flex';myAvatar.style.alignItems='center';myAvatar.style.justifyContent='center';
    }
    
    // 如果列表为空，自动生成
    if (!currentXhsDMs || currentXhsDMs.length === 0) {
        generateXhsDMs();
    } else {
        renderXhsDMList();
    }
}
}
// ▲▲▲ 新增代码结束 ▲▲▲

function toggleTimestampOptions(is_enabled) {
    document.getElementById('timestampStyleGroup').style.display = is_enabled ? 'block' : 'none';
    document.getElementById('timestampSecondsGroup').style.display = is_enabled ? 'block' : 'none';
}

// ▼▼▼ 将下面这三个新函数，完整地粘贴到 <script> 的末尾 ▼▼▼

/**
 * [新增] 控制“已读样式”下拉框的显示与隐藏
 */
function toggleReadReceiptOptions(is_enabled) {
    document.getElementById('readReceiptStyleGroup').style.display = is_enabled ? 'block' : 'none';
}

/**
 * [新增] 在 openFriendSettings 函数中，添加加载“已读”设置的逻辑
 */
function loadReadReceiptSettings(friend) {
    // 为旧数据提供默认值
    const settings = friend.readReceiptSettings || { enabled: false, style: 'below_bubble' };
    
    document.getElementById('readReceiptToggle').checked = settings.enabled;
    document.getElementById('readReceiptStyleSelect').value = settings.style;
    
    // 根据读取到的状态，决定是否显示样式选项
    toggleReadReceiptOptions(settings.enabled);
}

/**
 * [新增] 在 saveFriendSettings 函数中，添加保存“已读”设置的逻辑
 */
function saveReadReceiptSettings(friend) {
    if (!friend.readReceiptSettings) {
        friend.readReceiptSettings = {};
    }
    friend.readReceiptSettings.enabled = document.getElementById('readReceiptToggle').checked;
    friend.readReceiptSettings.style = document.getElementById('readReceiptStyleSelect').value;
}

// ▲▲▲ 添加到此结束 ▲▲▲

/**
 * [新增] 控制“隐藏模式”下拉菜单的显示与隐藏
 */
function toggleAvatarHidingOptions(isEnabled) {
    document.getElementById('avatarHidingModeGroup').style.display = isEnabled ? 'block' : 'none';
}

/**
 * [新增] 加载“隐藏头像”的设置到UI上
 */
function loadAvatarHidingSettings(friend) {
    // 为旧数据提供默认值
    const settings = friend.avatarHidingSettings || { enabled: false, mode: 'both' };
    
    document.getElementById('avatarHidingToggle').checked = settings.enabled;
    document.getElementById('avatarHidingModeSelect').value = settings.mode;
    
    // 根据读取到的状态，决定是否显示下拉菜单
    toggleAvatarHidingOptions(settings.enabled);
}

/**
 * [新增] 保存“隐藏头像”的设置
 */
function saveAvatarHidingSettings(friend) {
    if (!friend.avatarHidingSettings) {
        friend.avatarHidingSettings = {};
    }
    friend.avatarHidingSettings.enabled = document.getElementById('avatarHidingToggle').checked;
    friend.avatarHidingSettings.mode = document.getElementById('avatarHidingModeSelect').value;
}

/**
 * [新增] 核心刷新函数：根据最新的好友设置，立即刷新当前聊天界面
 */
function refreshChatView() {
    // 安全检查，确保我们处在一个有效的聊天中
    if (!currentChatFriendId) return;
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;

    // 1. 刷新聊天标题
    const chatTitle = friend.isGroup ? `${friend.name} (${friend.members.length})` : (friend.remark || friend.name);
    document.getElementById('chatTitle').textContent = chatTitle;

    // 2. 应用隐藏头像的设置
    const chatScreen = document.getElementById('chatScreen');
    chatScreen.classList.remove('hide-avatars-both', 'hide-avatars-received', 'hide-avatars-sent');
    if (friend.avatarHidingSettings && friend.avatarHidingSettings.enabled) {
        const modeClass = 'hide-avatars-' + friend.avatarHidingSettings.mode;
        chatScreen.classList.add(modeClass);
    }

    // 3. 应用聊天背景设置
    applyIndividualChatBackground(friend);

    // 4. 【最关键的一步】重新渲染整个消息列表
    // 这是最可靠的方式，可以确保所有消息都应用上最新的时间戳、已读、头像等设置。
    renderInitialMessages();
}

/**
 * 新增：取消引用消息的函数
 */
function cancelQuote() {
    // 1. 清空全局的引用消息变量
    quotedMessage = '';
    
    // 2. 将输入框的提示文字恢复默认
    const input = document.getElementById('messageInput');
    input.placeholder = '输入消息...';
    
    // 3. (可选) 如果你希望取消引用后发送按钮也立刻消失，可以调用一下这个函数
    toggleSendButtonActive(input);
}

// 新增函数：打开克隆音色设置页面
function openCloneApiSettings() {
    document.getElementById('voiceCloneToggle').checked = isVoiceCloneEnabled;
    document.getElementById('minimaxGroupId').value = cloneApiSettings.groupId;
    document.getElementById('minimaxApiKey').value = cloneApiSettings.apiKey;
    setActivePage('cloneApiSettingsScreen');
}

// 新增函数：保存克隆音色设置
async function saveCloneApiSettings() {
    isVoiceCloneEnabled = document.getElementById('voiceCloneToggle').checked;
    cloneApiSettings.groupId = document.getElementById('minimaxGroupId').value.trim();
    cloneApiSettings.apiKey = document.getElementById('minimaxApiKey').value.trim();
    
    // 我们将这个设置存入数据库
    await dbManager.set('cloneApiSettings', { id: 'settings', ...cloneApiSettings, enabled: isVoiceCloneEnabled });

    showAlert('克隆音色设置已保存！');
    backToSettingsMenu();
}

// 新增函数：打开音色ID输入弹窗
function openVoiceIdModal() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (friend) {
        document.getElementById('voiceIdInput').value = friend.cloneVoiceId || '';
        document.getElementById('voiceIdModal').classList.add('show');
    }
}

// 新增函数：关闭弹窗
function closeVoiceIdModal() {
    document.getElementById('voiceIdModal').classList.remove('show');
}

// 新增函数：保存音色ID
async function saveVoiceId() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (friend) {
        const voiceId = document.getElementById('voiceIdInput').value.trim();
        friend.cloneVoiceId = voiceId;
        
        // 更新好友设置页面的显示
        document.getElementById('currentCloneVoiceId').textContent = voiceId || '未设置';
        
        await saveData(); // 保存到数据库
        closeVoiceIdModal();
        showAlert('音色ID已保存！');
    }
}

// 全局音频播放器的一个引用，确保同一时间只有一个声音在播放
let currentAudio = null;

async function toggleVoiceTextAndPlay(messageId) { // 推荐在函数前加上 async
    const textEl = document.getElementById(`voice-text-${messageId}`);
    if (!textEl) return;

    // --- 新增代码：在这里获取消息数据 ---
    const msg = (chatHistories[currentChatFriendId] || []).find(m => m.id === messageId);

    const isCurrentlyVisible = textEl.style.display === 'block';

    if (isCurrentlyVisible) {
        textEl.style.display = 'none';
        if (currentAudio && currentAudio.dataset.messageId === messageId && !currentAudio.paused) {
            currentAudio.pause();
            const playIcon = document.getElementById(`play-icon-${messageId}`);
            const spinner = document.getElementById(`spinner-${messageId}`);
            if (playIcon) playIcon.style.display = 'block';
            if (spinner) spinner.style.display = 'none';
        }
    } else {
        textEl.style.display = 'block';
        
        // --- 核心修改在这里 ---
        // 只有当语音克隆功能开启，并且消息是对方(received)发送的时候，才播放语音
        if (isVoiceCloneEnabled && msg && msg.type === 'received') {
            await playClonedVoice(messageId); // 调用播放函数
        }
    }
}

/**
 * [V2 - 文本净化版] 播放克隆语音
 * @param {string} messageId - 语音消息的ID
 */
async function playClonedVoice(messageId) {
    if (currentAudio && !currentAudio.paused) {
        currentAudio.pause();
        const previousPlayingId = currentAudio.dataset.messageId;
        if (previousPlayingId) {
            const prevSpinner = document.getElementById(`spinner-${previousPlayingId}`);
            if (prevSpinner) prevSpinner.style.display = 'none';
        }
    }
    
    const spinner = document.getElementById(`spinner-${messageId}`);
    const resetUI = () => {
        if (spinner) spinner.style.display = 'none';
    };

    try {
        const cachedAudio = await dbManager.get('voiceAudioCache', messageId);
        if (cachedAudio && cachedAudio.audioBlob) {
            console.log("从数据库缓存播放音频:", messageId);
            if (spinner) spinner.style.display = 'block';

            const audioUrl = URL.createObjectURL(cachedAudio.audioBlob);
            currentAudio = new Audio(audioUrl);
            currentAudio.dataset.messageId = messageId;
            currentAudio.play();
            currentAudio.onended = () => { resetUI(); currentAudio = null; URL.revokeObjectURL(audioUrl); };
            currentAudio.onplaying = () => { if (spinner) spinner.style.display = 'none'; };
            currentAudio.onerror = (e) => { console.error("缓存音频播放时出错:", e); showAlert("音频播放失败。"); resetUI(); };
            return; 
        }
    } catch (dbError) {
        console.error("检查语音缓存时数据库出错:", dbError);
    }
    
    try {
        const friend = friends.find(f => f.id === currentChatFriendId);
        const msg = (chatHistories[currentChatFriendId] || []).find(m => m.id === messageId);
        
        if (!isVoiceCloneEnabled || !cloneApiSettings.groupId || !cloneApiSettings.apiKey || !friend || !friend.cloneVoiceId || !msg || !msg.content) {
            showAlert("语音克隆所需配置不完整或消息内容为空。");
            return;
        }

        // --- ▼▼▼ 核心修改在这里 ▼▼▼ ---
        // 1. 使用正则表达式移除所有括号（中英文）及其内部内容
        // 2. 移除所有不可见的空白字符
        // 3. 使用 trim() 移除首尾空格
        const cleanedText = msg.content
            .replace(/\(.*?\)|（.*?）/g, '') // 净化括号
            .replace(/[\s\u200B-\u200D\uFEFF]/g, ' ') // 净化特殊空格
            .trim();
        // --- ▲▲▲ 修改结束 ▲▲▲ ---

        if (!cleanedText) {
             showAlert("语音内容经净化后为空，无法生成音频。");
            return;
        }
        
        if (spinner) spinner.style.display = 'block';

        const apiUrl = `https://api.minimax.chat/v1/t2a_v2?GroupId=${cloneApiSettings.groupId}`;

        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${cloneApiSettings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ "text": cleanedText, "model": "speech-02-hd", "voice_setting": { "voice_id": friend.cloneVoiceId } })
        });

        const responseData = await response.json();
        if (responseData.base_resp && responseData.base_resp.status_code !== 0) {
            throw new Error(responseData.base_resp.status_msg || 'API返回了一个未知的业务错误');
        }

        const hexAudio = responseData.data?.audio;
        if (!hexAudio) throw new Error('API响应中不包含有效的音频数据。');

        const audioBlob = hexToBlob(hexAudio, 'audio/mp3');
        if (!audioBlob) throw new Error('将十六进制数据转换为音频Blob时失败。');

        await dbManager.set('voiceAudioCache', { id: messageId, audioBlob: audioBlob });
        console.log("音频已存入数据库缓存:", messageId);
        
        const audioUrl = URL.createObjectURL(audioBlob);
        currentAudio = new Audio(audioUrl);
        currentAudio.dataset.messageId = messageId;
        currentAudio.play();
        currentAudio.onended = () => { resetUI(); currentAudio = null; URL.revokeObjectURL(audioUrl); };
        currentAudio.onplaying = () => { if (spinner) spinner.style.display = 'none'; };
        currentAudio.onerror = (e) => {
             console.error("音频播放时出错:", e);
             throw new Error("音频文件解码或播放时发生错误。");
        };
        
    } catch (error) {
        console.error("语音克隆失败:", error);
        showAlert(`语音播放失败:\n${error.message}`);
        resetUI();
    }
}

/**
 * [新增] 辅助函数：将 十六进制 (HEX) 字符串转换为 Blob 对象
 * @param {string} hex - 十六进制编码的字符串
 * @param {string} contentType - 内容类型, 例如 'audio/mp3'
 * @returns {Blob}
 */
function hexToBlob(hex, contentType = '') {
    // 移除可能存在的前缀，并确保长度是偶数
    const hexString = hex.startsWith('0x') ? hex.slice(2) : hex;
    if (hexString.length % 2 !== 0) {
        console.error('无效的十六进制字符串，长度必须是偶数。');
        return null;
    }
    
    // 将十六进制字符串转换为字节数组
    const bytes = new Uint8Array(hexString.length / 2);
    for (let i = 0; i < hexString.length; i += 2) {
        bytes[i / 2] = parseInt(hexString.substring(i, i + 2), 16);
    }
    
    const blob = new Blob([bytes], {type: contentType});
    return blob;
}

// [MODIFIED] J番茄小说App的专属脚本，所有函数已重命名以防止冲突

// --- 模拟数据 ---
const fanqie_MOCK_NOVELS = {
    "1": { title: "星河之约", author: "梦幻写手", status: "连载中", cover: "https://via.placeholder.com/150x210/7d9d8f/ffffff?text=星河之约", chapters: [ { title: "第一章：初遇", content: "夜幕降临，繁星点点。他站在天台上，等待着那个约定的身影。\n\n城市的霓虹在脚下流淌，而他的心却只为一人跳动... 这是文章的第一章完整内容，比摘要更长，可以包含很多细节。" }, { title: "第二章：误会", content: "一阵冷风吹过，他裹紧了外套。等待的人迟迟未到，一个不好的预感涌上心头。\n\n这是第二章的内容，讲述了主角之间的误会。" } ] },
    "2": { title: "注定的命运", author: "二次元爱好者", status: "已完结", cover: "https://via.placeholder.com/150x210/8ba89d/ffffff?text=注定的命运", chapters: [ { title: "第一章：信息素", content: "Alpha的信息素在空气中弥漫，Omega少年的身体不由自主地颤抖。\n\n这是命运的安排，还是爱情的召唤... 完整内容在这里展示，这是一个ABO校园题材的故事，讲述了命中注定的相遇。" } ] }
};

// --- 核心DOM元素获取 & 状态管理 ---
const fanqie_topHeader = document.querySelector('#fanqieApp .top-header'); 
const fanqie_bottomNav = document.querySelector('#fanqieApp .bottom-nav');
const fanqie_bottomNavItems = document.querySelectorAll('#fanqieApp .bottom-nav .nav-item');
const fanqie_pages = document.querySelectorAll('#fanqieApp .page-container');
const fanqie_commentForms = document.querySelectorAll('#fanqieApp .comment-form');
let fanqie_currentStatElementId = null; 
let fanqie_pageHistory = ['home-page'];

const fanqie_addTagModal = document.getElementById('addTagModal'); const fanqie_tagInput = document.getElementById('tagInput');

const fanqie_editProfileModal = document.getElementById('editProfileModal');
const fanqie_nicknameInput = document.getElementById('nicknameInput');
const fanqie_avatarUpload = document.getElementById('avatar-upload');
const fanqie_avatarPreview = document.getElementById('avatar-preview');
const fanqie_nicknameDisplay = document.getElementById('profile-nickname-display');
const fanqie_editStatModal = document.getElementById('editStatModal');

// ---  角色筛选 (新增代码)  ---

// [RENAMED] 打开角色选择弹窗

// [已修改] 打开角色选择弹窗 V2
// v3.0：切换创作模式（基于角色 / AI 自由创作）
function fanqieSetCreateMode(mode) {
    fanqie_createMode = (mode === 'free') ? 'free' : 'role';
    var modal = document.getElementById('charSelectModal');
    if (modal) {
        modal.classList.toggle('mode-free', fanqie_createMode === 'free');
        modal.querySelectorAll('.fq-create-mode-btn').forEach(function (btn) {
            btn.classList.toggle('active', btn.getAttribute('data-mode') === fanqie_createMode);
        });
    }
    // free 模式：隐藏角色选择区与小说梗区（原创不依赖已有角色/梗）；role 模式恢复
    var charBox = document.getElementById('char-select-container');
    var tropeBox = document.getElementById('fq-trope-setting-group');
    if (fanqie_createMode === 'free') {
        if (charBox) charBox.classList.add('fq-mode-hidden');
        if (tropeBox) tropeBox.classList.add('fq-mode-hidden');
    } else {
        if (charBox) charBox.classList.remove('fq-mode-hidden');
        if (tropeBox) tropeBox.classList.remove('fq-mode-hidden');
        fanqiePopulateCharTags();
    }
    if (typeof saveData === 'function') saveData();
}

function fanqieOpenCharSelectModal() {
    // 打开时按当前模式同步 UI
    fanqieSetCreateMode(fanqie_createMode);
    fanqiePopulateCharTags(); // 这行不变
    
    // 新增：初始化滑块UI
    const slider = document.getElementById('fic-count-slider');
    const valueDisplay = document.getElementById('fic-count-value');
    slider.value = fanqie_ficCount;
    valueDisplay.textContent = fanqie_ficCount;
    slider.oninput = function() {
        valueDisplay.textContent = this.value;
    };

    // 新增：初始化小说梗列表
    fanqieRenderTropeList();
    
    fanqieShowModal('charSelectModal'); // 这行不变
}

// [RENAMED] 关闭角色选择弹窗
function fanqieCloseCharSelectModal() {
    fanqieHideModal('charSelectModal');
}

// ▼▼▼ 请用这个新版本完整替换旧的 fanqiePopulateCharTags 函数 ▼▼▼
function fanqiePopulateCharTags() {
    const container = document.getElementById('char-select-container');
    container.innerHTML = ''; 

    // 防御：friends 由 IndexedDB 异步加载，初始化时可能尚未就绪，避免抛错中断整个 fanqieInitializeApp
    const aiFriends = (typeof friends !== 'undefined' && Array.isArray(friends) ? friends : []).filter(f => !f.isGroup);

    if (aiFriends.length === 0) {
        container.innerHTML = '<p style="color: #999;">暂无好友可供筛选</p>';
        return;
    }

    aiFriends.forEach(friend => {
        const tag = document.createElement('span');
        tag.className = 'char-tag';
        
        // --- 核心修复代码就在这里！ ---
        // 在创建标签时，检查它的ID是否在已保存的 fanqie_selectedChars 数组中
        if (fanqie_selectedChars.includes(friend.id)) {
            // 如果在，就给它加上 'selected' 的高亮样式
            tag.classList.add('selected');
        }
        // --- 修复结束 ---

        tag.textContent = friend.remark || friend.name;
        tag.dataset.charId = friend.id;
        tag.onclick = () => fanqieToggleCharTag(tag);
        container.appendChild(tag);
    });
}
// ▲▲▲ 替换到此结束 ▲▲▲

// [RENAMED] 切换角色标签的选中状态
function fanqieToggleCharTag(tagElement) {
    tagElement.classList.toggle('selected');
}

// [已修改] 重置筛选
function fanqieResetCharFilter() {
    fanqie_selectedChars = []; // 清空选中ID数组
    const allCharTags = document.querySelectorAll('#fanqieApp .char-tag');
    allCharTags.forEach(tag => tag.classList.remove('selected'));
    // 不再自动应用筛选，只是清空状态
}

// [已修改] 应用筛选逻辑 V2
