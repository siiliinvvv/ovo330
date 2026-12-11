function showQQProfileLoadingState() {
    // 基础信息占位
    document.getElementById('qqBasicInfoText').innerHTML = 
        `<span style="background:#f0f0f0; color:transparent; border-radius:4px;">加载中...</span>`;
    
    // 签名占位 (带旋转图标)
    document.getElementById('qqSignature').innerHTML = `
        <div style="display:flex; align-items:center; color:#999; gap:8px; padding: 20px 0;">
            <div class="loading-spinner" style="width:16px; height:16px; border-width:2px; border-top-color:#0099ff;"></div>
            <span>AI 正在分析人设并生成资料...</span>
        </div>`;
    
    // 标签占位
    document.getElementById('qqPersonalityTags').innerHTML = 
        `<span class="qq-tag-pill" style="color:#ccc;">...</span> <span class="qq-tag-pill" style="color:#ccc;">...</span>`;
        
    // 照片占位
    document.getElementById('qqPhotoScroll').innerHTML = 
        `<div style="padding:10px; color:#ccc; font-size:12px;">正在生成生活照...</div>`;
}

/**
 * 渲染基础信息 (头像/名字)
 */
function renderBasicQQInfo(friend) {
    // 头像
    const avatarEl = document.getElementById('qqAvatar');
    if (friend.avatarImage) {
        avatarEl.style.backgroundImage = `url('${friend.avatarImage}')`;
        avatarEl.textContent = '';
    } else {
        avatarEl.style.backgroundImage = '';
        avatarEl.style.backgroundColor = '#0099ff';
        avatarEl.textContent = friend.avatar || friend.name[0];
        avatarEl.style.display = 'flex';
        avatarEl.style.alignItems = 'center';
        avatarEl.style.justifyContent = 'center';
        avatarEl.style.color = 'white';
        avatarEl.style.fontSize = '30px';
    }

    document.getElementById('qqNickname').textContent = friend.remark || friend.name;
    
    // 虚拟QQ号
    let fakeQQ = '1';
    for(let i=0; i<friend.id.length; i++) fakeQQ += friend.id.charCodeAt(i);
    document.getElementById('qqIdDisplay').textContent = `QQ号: ${fakeQQ.substring(0, 9)}`;
    
    // 随机点赞数
    document.getElementById('qqLikeCount').textContent = Math.floor(Math.random() * 5000 + 500);
}

/**
 * [V4 隐私保护 & 签名特训版] AI 生成 QQ 资料
 * 修改点：增加公私分明逻辑、优化签名风格、过滤敏感内容
 */
async function generateQQProfileData(friend) {
    const settings = await dbManager.get('apiSettings', 'settings');
    
    // 如果没有配置API，直接显示提示
    if (!settings || !settings.apiKey) {
        document.getElementById('qqSignature').innerHTML = 
            '<span style="color:red; font-size:13px;">请先在设置中配置API Key</span>';
        return;
    }

    const personaId = friend.activeUserPersonaId || 'default_user';
    const persona = userPersonas.find(p => p.id === personaId) || userProfile;

    // 1. 获取聊天记录 (作为内心情绪的参考，而非直接素材)
    const history = (chatHistories[friend.id] || []).slice(-50).map(m => 
        `${m.type === 'sent' ? persona.name : friend.name}: ${m.content.substring(0, 50)}`
    ).join('\n');

    // 2. 获取记忆总结
    const memories = (characterMemories[friend.id] || [])
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, 10)
        .map(m => `[记忆]: ${m.content}`)
        .join('\n');

    // 3. 获取温度
    const customTemp = parseFloat(settings.apiTemperature) || 1.0;

    const prompt = `
【任务】: 你是角色 "${friend.name}"。你需要为你自己的 **QQ个人资料页 (Qzone)** 填写信息。

【角色人设】: ${friend.role}

【参考情报 (仅供参考你的近期心情，严禁直接泄露隐私)】:
${memories || '暂无总结'}
${history || '暂无聊天'}

【【【场景定义：公共社交空间】】】
这里是 **QQ空间**，是一个**所有人**（包括普通同学、亲戚、不熟的网友）都能看到的公开场合。
**不是私聊！不是情侣空间！**

【【【隐私与分寸感铁律 (Privacy & Decency - 最重要)】】】
1.  **严禁泄露私密**：绝对禁止直接描述聊天记录中发生的性行为、裸露身体、过于肉麻的私密情话。
2.  **转化与包装**：如果参考情报里你们刚聊完羞羞的话题，在QQ空间里，你应该表现为“心情很好”、“刚洗完澡准备睡了”、“晚安世界”或者发一张“朦胧的月亮图”。**要把私密情绪转化为公开可接受的社交语言。**
3.  **照片尺度**：生成的照片描述必须是**全年龄、安全**的。可以是风景、美食、宠物、穿戴整齐的自拍、局部特写（如手、锁骨，但不能色情）、或者抽象的氛围图。

【【【基础信息填充铁律 (必须严格遵守)】】】
1.  **地点 (Location)**: 
    - 如果人设是虚拟/架空的，**严禁**填写真实城市（如上海）。
    - **请填模糊地点**：如“未知区域”、“深山”、“M78星云”、“霍格沃茨”、“流浪中”。
2.  **生日/星座**:
    - 如果人设里没提，**必须留空字符串 ""**。绝对不要随机编造日期。
3.  **年龄**: 根据人设推断，若是妖精/神仙可写“???岁”。

【【【个性签名特训 (Signature Style)】】】
QQ签名**不是**自我介绍，而是一种**状态**或**情绪宣泄**。
请根据人设，从以下风格中选择一种：
- **emo伤感风**：“人山人海，边走边爱。” / “快乐是他们的，我什么也没有。”
- **高冷极简风**：“无。” / “别烦。” / “...”
- **歌词/文艺风**：“爱是天时地利的迷信。” / “听风说。”
- **可爱/搞怪风**：“幼儿园老大。” / “在线贩卖可爱。”
- **恋爱脑(含蓄版)**：“遇/见。” / “心动至上。” (不要直接写名字，要含蓄)
**禁止**：禁止写成“我叫xxx，今年18岁”这种流水账。

【填写要求】:
1.  **QQ网名**: 符合人设的网名（可以是符号、英文、古风、非主流）。
2.  **精选照片 (3张) + 空间照片 (3张)**:
    -   共6张。描述必须**详细**（包含光影、色调、物体），用于生成图片。
    -   内容建议：咖啡店、街景、书桌、天空、背影、模糊的侧脸、收藏的小物。
3.  **基础信息**: 推断年龄、星座等。

【输出格式】: 纯净的 JSON 对象。
{
  "net_name": "网名",
  "age": "18岁",
  "gender": "女",
  "constellation": "天蝎座",
  "birthday": "11月4日",
  "location": "上海",
  "signature": "签名内容...",
  "bg_desc": "详细的背景图描述 (氛围感强)",
  "tags": ["标签1", "标签2", "标签3"],
  "qzone_photos": [
     "详细描述1...",
     "详细描述2...",
     "详细描述3..."
  ],
  "featured_photos": [
     "详细描述4...",
     "详细描述5...",
     "详细描述6..."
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
                temperature: customTemp
            })
        });

        if (!response.ok) throw new Error("API 请求失败");

        const data = await response.json();
        const jsonMatch = data.choices[0].message.content.match(/\{[\s\S]*\}/);
        
        if (jsonMatch) {
            const profileData = JSON.parse(jsonMatch[0]);

            // --- JS端生成随机数值 (ID, 等级, 点赞) ---
            const randomQQ = Math.floor(Math.random() * 900000000) + 100000000;
            profileData.qq_id = randomQQ.toString();

            const randomLevel = Math.floor(Math.random() * 99) + 1;
            profileData.level = `LV.${randomLevel}`;

            const randomLikes = Math.floor(Math.random() * 49500) + 500;
            profileData.likes = randomLikes.toString();

            // 保存数据
            friend.qqProfileData = profileData; 
            await saveData(); 
            
            // 渲染界面
            renderQQProfileDetails(profileData); 
        } else {
            throw new Error("AI 返回格式错误");
        }
    } catch (e) {
        console.error("生成失败", e);
        document.getElementById('qqSignature').innerHTML = 
            `<span style="color:red; font-size:13px;">生成失败: ${e.message}。请点击左上角返回重试。</span>`;
    }
}

/**
 * [辅助函数 V3] 生成绝对居中的 SVG 占位图
 * 修复：解决文字跑偏问题，支持长文本自动换行居中
 */
function createPlaceholderSvg(text, width = 200, height = 200, bgColor = '#f7f7f7', textColor = '#555') {
    // 处理文本：太长就截断，防止撑爆图片
    const displayText = text.length > 20 ? text.substring(0, 18) + '..' : text;

    const svgString = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
        <rect width="100%" height="100%" fill="${bgColor}"/>
        <foreignObject x="0" y="0" width="100%" height="100%">
            <div xmlns="http://www.w3.org/1999/xhtml" style="
                width: 100%;
                height: 100%;
                display: flex;
                flex-direction: column;
                justify-content: center;
                align-items: center;
                text-align: center;
                font-family: sans-serif;
                font-size: 14px;
                color: ${textColor};
                padding: 10px;
                box-sizing: border-box;
                word-break: break-word;
                line-height: 1.4;
                overflow: hidden;
            ">
                ${displayText}
            </div>
        </foreignObject>
    </svg>`;
    
    // 使用 encodeURIComponent 编码 SVG 字符串
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString.trim())}`;
}

/**
 * [V4 智能显示版] 渲染详细信息
 * 修改：智能隐藏空的生日、星座，支持模糊地点显示
 */
function renderQQProfileDetails(data) {
    if (!data) return;

    // 1. 定义固定的三张占位图 (保持不变)
    const qqPlaceholders = [
        "https://img.heliar.top/file/1770224551558_IMG_2438.jpeg",
        "https://img.heliar.top/file/1770224550435_IMG_2437.jpeg",
        "https://img.heliar.top/file/1770224549504_IMG_2435.jpeg"
    ];

    // 2. 顶部背景
    const headerBg = document.getElementById('qqHeaderBg');
    
    // 优先使用全局背景
    if (typeof globalQQProfileBg !== 'undefined' && globalQQProfileBg) {
        headerBg.style.backgroundImage = `url('${globalQQProfileBg}')`;
    } else if (data.bg_desc) {
        headerBg.style.backgroundImage = `url('https://image.pollinations.ai/prompt/${encodeURIComponent(data.bg_desc)}')`;
    }
    
    if (data.likes) {
        document.getElementById('qqLikeCount').textContent = data.likes;
    }

    // 3. 更新头部右侧信息 (网名 + QQ号 + 等级)
    const headerRightDiv = document.querySelector('.qq-header-right');
    if (headerRightDiv) {
        const netName = data.net_name || '无网名';
        const qqId = data.qq_id || '88888888';
        const level = data.level || 'LV.1';

        headerRightDiv.innerHTML = `
            <div class="qq-name-row">
                <span id="qqNickname" class="qq-nickname-v2" style="font-size: 22px; font-weight: 900;">${document.getElementById('qqNickname').textContent}</span>
                <span class="qq-level-icon">${level}</span>
            </div>
            <div style="font-size: 12px; color: #999; margin-bottom: 2px; margin-top: 2px;">
                昵称: ${netName}
            </div>
            <div class="qq-id-row">
                <span id="qqIdDisplay">QQ号: ${qqId}</span>
                <span class="qq-id-badge">ID</span>
            </div>
        `;
    }

    // 4. 【核心修改】基础信息行 (智能拼接)
    const genderIcon = data.gender === '男' ? '♂' : (data.gender === '女' ? '♀' : '');
    const genderColor = data.gender === '男' ? '#58a6ff' : (data.gender === '女' ? '#ff69b4' : '#999');
    
    // 开始构建 HTML 字符串
    let infoHtml = '';
    
    // 性别 (如果有)
    if (data.gender) {
        infoHtml += `<span style="color:${genderColor}; font-weight:bold; margin-right:5px;">${genderIcon}</span> ${data.gender}`;
    }
    
    // 年龄 (如果有)
    if (data.age && data.age !== "未知") {
        infoHtml += `<span style="color:#ddd; margin:0 5px;">|</span> ${data.age}`;
    }
    
    // 生日和星座 (如果有才显示)
    // 只有当 birthday 或 constellation 至少有一个不为空时，才加竖线
    if (data.birthday || data.constellation) {
        infoHtml += `<span style="color:#ddd; margin:0 5px;">|</span> ${data.birthday || ''} ${data.constellation || ''}`;
    }
    
    // 地点 (如果有且不为空)
    if (data.location && data.location !== "未知" && data.location !== "") {
        infoHtml += `<span style="color:#ddd; margin:0 5px;">|</span> ${data.location}`;
    }

    // 如果第一个元素就是竖线（比如没性别），去掉它
    if (infoHtml.startsWith('<span style="color:#ddd; margin:0 5px;">|</span>')) {
        infoHtml = infoHtml.replace('<span style="color:#ddd; margin:0 5px;">|</span>', '');
    }

    document.getElementById('qqBasicInfoText').innerHTML = infoHtml;

    // 5. 个性签名
    document.getElementById('qqSignature').textContent = data.signature || "这个人很懒，什么都没写。";

    // 6. 标签
    const tagsContainer = document.getElementById('qqPersonalityTags');
    tagsContainer.innerHTML = (data.tags || []).map(tag => `<span class="qq-tag-pill">${tag}</span>`).join('');

    // 7. QQ空间照片
    const scrollContainer = document.getElementById('qqPhotoScroll');
    if (data.qzone_photos && data.qzone_photos.length > 0) {
        const photosToShow = data.qzone_photos.slice(0, 3);
        scrollContainer.innerHTML = photosToShow.map((desc, index) => {
            const imgUrl = qqPlaceholders[index % qqPlaceholders.length];
            const safeDesc = desc.replace(/'/g, "\\'").replace(/"/g, '&quot;').replace(/\n/g, '\\n');
            return `<div class="qq-scroll-img" 
                         style="background-image: url('${imgUrl}'); cursor: pointer;"
                         onclick="showImageDescription('${safeDesc}')">
                    </div>`;
        }).join('');
    } else {
        scrollContainer.innerHTML = '<div style="padding:10px; color:#ccc; font-size:12px;">暂无照片</div>';
    }

    // 8. 精选照片
    const featuredContainer = document.getElementById('qqFeaturedPhotos');
    if (data.featured_photos && data.featured_photos.length > 0) {
        const featToShow = data.featured_photos.slice(0, 3);
        featuredContainer.innerHTML = featToShow.map((desc, index) => {
            const imgUrl = qqPlaceholders[index % qqPlaceholders.length];
            let textContent = desc;
            if (typeof desc === 'object') {
                textContent = desc.desc || desc.text || JSON.stringify(desc);
            }
            const safeDesc = textContent.replace(/'/g, "\\'").replace(/"/g, '&quot;').replace(/\n/g, '\\n');
            return `<div class="qq-feat-img" 
                         style="background-image: url('${imgUrl}'); cursor: pointer;"
                         onclick="showImageDescription('${safeDesc}')">
                    </div>`;
        }).join('');
    } else {
        featuredContainer.innerHTML = '';
    }
    let qaEntry = document.getElementById('qqQAEntryRow');
    if (!qaEntry) {
        qaEntry = document.createElement('div');
        qaEntry.id = 'qqQAEntryRow';
        // 插入到精选照片容器的后面
        featuredContainer.parentNode.insertBefore(qaEntry, featuredContainer.nextSibling);
    }
    
    // 渲染入口 HTML
    qaEntry.innerHTML = `
        <div class="qq-menu-row" style="margin-top: 0;">
            <div class="qq-menu-left" style="font-weight: 500;">
                <i class="ri-question-answer-line" style="font-size: 18px; margin-right: 10px;"></i>
                <span>匿名提问</span>
            </div>
             <div class="qq-menu-right" onclick="openAnonymousQAScreen()">
                查看全部 <i class="ri-arrow-right-s-line"></i>
            </div>
        </div>
        <!-- 这里可以放一个最新的提问预览 -->
        <div onclick="openAnonymousQAScreen()" style="background:#f9f9f9; padding:12px; border-radius:8px; margin-bottom:20px; cursor:pointer;">
             <div style="font-size:13px; font-weight:bold; color:#000; margin-bottom:4px;">向好友匿名提问</div>
             <div style="font-size:12px; color:#999;">点击进入查看大家的提问和回答...</div>
        </div>
    `;
    // ▲▲▲▲▲▲ 修改结束 ▲▲▲▲▲▲

    // 底部留白
    const spacer = document.createElement('div');
    spacer.style.height = '100px';
    // 确保不重复添加 spacer
    if (!qaEntry.nextElementSibling || qaEntry.nextElementSibling.style.height !== '100px') {
        qaEntry.parentNode.appendChild(spacer);
    }
}

/**
 * [新增] 点击右上角三个点，重新生成QQ资料
 */
async function triggerQQProfileRegeneration() {
    // 获取当前正在查看的角色 (通常是从聊天点进来的)
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;

    if (confirm(`确定要为 "${friend.name}" 重新生成资料卡吗？\n当前的内容将被覆盖。`)) {
        // 1. 先显示加载状态，让用户知道在动
        showQQProfileLoadingState();
        
        // 2. 强制清空旧数据，防止缓存干扰
        friend.qqProfileData = null; 
        
        // 3. 调用生成函数
        await generateQQProfileData(friend);
        
        showToast("资料卡已重新生成！");
    }
}

/**
 * [新增] 处理QQ资料页全局背景上传
 */
async function handleQQProfileBgUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    // 1. 压缩图片 (优化性能)
    try {
        const compressedDataUrl = await compressImage(file, { quality: 0.8, maxWidth: 1080 });
        
        // 2. 更新全局变量
        globalQQProfileBg = compressedDataUrl;
        
        // 3. 立即更新界面显示
        const headerBg = document.getElementById('qqHeaderBg');
        if (headerBg) {
            headerBg.style.backgroundImage = `url('${compressedDataUrl}')`;
        }
        
        // 4. 保存到数据库
        await saveData();
        
        showToast('资料卡背景已更新（全局通用）');

    } catch (e) {
        console.error("背景上传失败:", e);
        showAlert("图片处理失败，请重试。");
    }
    
    // 清空 input，允许重复上传同一张
    event.target.value = '';
}

// =========================================
// START: 匿名提问功能 (Anonymous Q&A)
// =========================================

/**
 * 打开匿名提问页面
 */
function openAnonymousQAScreen() {
    const friend = friends.find(f => f.id === currentChatFriendId || f.id === currentXhsProfileId || f.id === currentLoversFriendId);
    if (!friend) return;
    
    setActivePage('qqAnonymousQAScreen');
    
    // 初始化数据结构
    if (!friend.anonymousQAs) {
        friend.anonymousQAs = [];
    }
    
    renderQAList(friend);
}

/**
 * 返回资料页
 */
function backToQQProfile() {
    // 简单的返回逻辑，假设我们是从QQ资料页进来的
    setActivePage('qqProfileScreen');
}

/**
 * 渲染问答列表
 */
function renderQAList(friend) {
    const container = document.getElementById('qqQAList');
    container.innerHTML = '';
    
    const list = friend.anonymousQAs || [];
    
    if (list.length === 0) {
        container.innerHTML = '<div style="text-align:center; padding:60px 0; color:#999;">暂无提问<br>点击右上角生成或提问</div>';
        return;
    }
    
    // 按时间倒序
    list.sort((a, b) => b.timestamp - a.timestamp);
    
    list.forEach(qa => {
        const item = document.createElement('div');
        item.className = 'qa-card';
        
        // 提问者名字 (如果是用户提的，依然显示“匿名用户”以保持沉浸感，但为了区分，可以给个不同头像)
        const askerName = qa.isUser ? "匿名朋友" : "匿名网友";
        
        // 角色头像
        const charAvatarUrl = friend.avatarImage 
            ? `background-image: url('${friend.avatarImage}')` 
            : `background-color: #000; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: bold;`;
        const charAvatarContent = friend.avatarImage ? '' : friend.name[0];

        item.innerHTML = `
            <div class="qa-question-section">
                <div class="qa-question-header">
                    <div class="qa-asker-avatar">?</div>
                    <div class="qa-asker-name">${askerName}</div>
                </div>
                <div class="qa-question-text">${qa.question}</div>
            </div>
            
            <div class="qa-answer-section">
                <div class="qa-answer-header">
                    <div class="qa-answer-avatar" style="${charAvatarUrl}">${charAvatarContent}</div>
                    <div style="font-weight:bold; font-size:13px;">${friend.name}</div>
                </div>
                <div class="qa-answer-text">${qa.answer}</div>
            </div>
            
            <div class="qa-meta">${new Date(qa.timestamp).toLocaleString()}</div>
        `;
        container.appendChild(item);
    });
}

/**
 * 打开提问输入框
 */
function openAnonymousAskModal() {
    document.getElementById('qqAnonymousQuestionInput').value = '';
    document.getElementById('qqAnonymousAskModal').classList.add('show');
}

/**
 * 用户提交问题 (触发 AI 回答)
 */
async function submitUserAnonymousQuestion() {
    const input = document.getElementById('qqAnonymousQuestionInput');
    const question = input.value.trim();
    if (!question) return alert("请输入问题");
    
    const friend = friends.find(f => f.id === currentChatFriendId || f.id === currentXhsProfileId || f.id === currentLoversFriendId);
    if (!friend) return;
    
    document.getElementById('qqAnonymousAskModal').classList.remove('show');
    showToast("发送成功，等待回答...");
    
    await generateQAResponse(friend, question, true); // true 表示是用户提问
}

/**
 * 随机生成 5 条问答
 */
async function generateRandomQAs() {
    const friend = friends.find(f => f.id === currentChatFriendId || f.id === currentXhsProfileId || f.id === currentLoversFriendId);
    if (!friend) return;
    
    const btn = document.getElementById('btnGenQA');
    if(btn) {
        btn.innerText = "生成中...";
        btn.disabled = true;
    }
    
    await generateQAResponse(friend, null, false); // null 表示随机生成
    
    if(btn) {
        btn.innerText = "生成";
        btn.disabled = false;
    }
}

/**
 * 核心 AI 生成逻辑
 * @param {object} friend 角色对象
 * @param {string|null} userQuestion 具体问题文本，如果是随机生成则为null
 * @param {boolean} isUserAsk 是否为用户提问
 */
async function generateQAResponse(friend, userQuestion, isUserAsk) {
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiKey) return alert("请先配置API");

    // 1. 准备上下文
    const personaId = friend.activeUserPersonaId || 'default_user';
    const persona = userPersonas.find(p => p.id === personaId) || userProfile;

    // 获取最近聊天记录 (最近50条)
    const history = (chatHistories[friend.id] || []).slice(-50).map(m => 
        `${m.type === 'sent' ? persona.name : friend.name}: ${summarizeMessageContentForAI(m)}`
    ).join('\n');

    // 获取记忆总结 (最近10条)
    const memories = (characterMemories[friend.id] || [])
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, 10)
        .map(m => `[记忆]: ${m.content}`)
        .join('\n');

    let prompt = "";

    if (isUserAsk) {
        // --- 场景 A: 用户提问 ---
        prompt = `
【场景】: 社交软件的“匿名提问箱”。
【角色】: 你是 "${friend.name}"，人设是 "${friend.role}"。
【提问者】: 实际上是你的好友/恋人 "${persona.name}" 问的，**但你在回答时不知道是谁，只把它当做一条匿名消息。** (当然，如果问题内容非常明显暴露了身份，你可以根据人设表现出“猜到是谁了”的语气，或者装作不知道继续调侃)。

【参考记忆 (仅供参考你们的关系状态)】:
${memories}
${history}

【收到的匿名问题】: "${userQuestion}"

【任务】: 请以 "${friend.name}" 的身份，对这个问题进行回复。
【要求】:
1. 语气符合人设。
2. 简短有力，像在社交媒体上回复一样。
3. 必须只返回回复内容纯文本，不要引号。
`;
    } else {
        // --- 场景 B: 随机生成 ---
        prompt = `
【场景】: 社交软件的“匿名提问箱”。
【角色】: 你是 "${friend.name}"，人设是 "${friend.role}"。

【参考记忆 (用于确保回答不OOC)】:
${memories}
${history}

【任务】: 请模拟 **5条** 来自不同路人/网友的匿名提问，并分别给出你的回答。
【要求】:
1.  **问题多样性**: 问题可以是关于你的生活、爱好、感情观、或者无厘头的恶搞。
2.  **回答风格**: 符合你的人设（或高冷、或温柔、或逗比）。
3.  **格式**: 必须返回一个纯净的 JSON 数组，包含5个对象。
    格式: [{"q": "问题内容", "a": "回答内容"}, ...]
`;
    }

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
        const contentStr = data.choices[0].message.content.trim();

        if (isUserAsk) {
            // 单条回复处理
            const answer = contentStr.replace(/^["“”]|["“”]$/g, '');
            
            if (!friend.anonymousQAs) friend.anonymousQAs = [];
            friend.anonymousQAs.unshift({
                question: userQuestion,
                answer: answer,
                timestamp: Date.now(),
                isUser: true
            });
            await saveData();
            renderQAList(friend);
            
        } else {
            // 批量生成处理
            const jsonMatch = contentStr.match(/\[[\s\S]*\]/);
            if (jsonMatch) {
                const qaList = JSON.parse(jsonMatch[0]);
                if (!friend.anonymousQAs) friend.anonymousQAs = [];
                
                qaList.forEach(item => {
                    friend.anonymousQAs.unshift({
                        question: item.q,
                        answer: item.a,
                        timestamp: Date.now(),
                        isUser: false
                    });
                });
                await saveData();
                renderQAList(friend);
            }
        }

    } catch (e) {
        console.error("Q&A生成失败", e);
        showToast("生成失败，请重试");
    }
}
// =========================================
// END: 匿名提问功能
// =========================================



// [新增] 处理图片上传与压缩
async function handleNewPostImage(event) {
    const file = event.target.files[0];
    if (file) {
        try {
            // 复用你已有的压缩函数
            const compressedUrl = await compressImage(file, { quality: 0.8, maxWidth: 1080 });
            tempXhsPostImage = compressedUrl;
            
            // 显示预览
            const previewBox = document.getElementById('newPostImagePreviewBox');
            const previewImg = document.getElementById('newPostImagePreview');
            previewImg.src = compressedUrl;
            previewBox.style.display = 'block';
        } catch (e) {
            showAlert("图片处理失败");
        }
    }
    event.target.value = ''; // 清空input防止重复选择不触发
}

// [新增] 清除图片
function clearNewPostImage() {
    tempXhsPostImage = '';
    document.getElementById('newPostImagePreviewBox').style.display = 'none';
    document.getElementById('newPostImagePreview').src = '';
}

// 打开设置弹窗时，更新显示文字
function updateCurrentOfflineContentPresetDisplay() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;
    const display = document.getElementById('currentOfflineContentPreset');
    if (friend.offlineSettings.contentPresetId) {
        const selected = offlineContentPresets.find(i => i.id === friend.offlineSettings.contentPresetId);
        display.textContent = selected ? selected.title : '未选择预设';
    } else {
        display.textContent = '未选择预设';
    }
}

// 记得修改 openOfflineSettings 函数，在里面调用 updateCurrentOfflineContentPresetDisplay();

// 打开列表
function openOfflineContentPresetList() {
    const container = document.getElementById('offlineContentPresetList');
    container.innerHTML = '';
    
    // "不使用"选项
    const noItem = document.createElement('div');
    noItem.className = 'opening-statement-item';
    noItem.innerHTML = '<span>不使用预设</span>';
    noItem.onclick = () => selectOfflineContentPreset(null);
    container.appendChild(noItem);

    offlineContentPresets.forEach(item => {
        const div = document.createElement('div');
        div.className = 'opening-statement-item';
        div.innerHTML = `
            <span onclick="selectOfflineContentPreset('${item.id}')" style="flex-grow: 1;">${item.title}</span>
            <div class="item-actions">
                <span class="edit-btn" onclick="openEditOfflineContentPresetModal('${item.id}'); event.stopPropagation();">✎</span>
                <span class="delete-btn" onclick="deleteOfflineContentPreset(event, '${item.id}')">✕</span>
            </div>`;
        container.appendChild(div);
    });
    document.getElementById('offlineContentPresetListModal').classList.add('show');
}

// 选中预设
async function selectOfflineContentPreset(id) {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (friend) {
        friend.offlineSettings.contentPresetId = id;
        await saveData();
    }
    updateCurrentOfflineContentPresetDisplay();
    document.getElementById('offlineContentPresetListModal').classList.remove('show');
}

// 打开编辑
function openEditOfflineContentPresetModal(id) {
    currentEditingContentPresetId = id;
    const titleInput = document.getElementById('offlineContentPresetTitleInput');
    const contentInput = document.getElementById('offlineContentPresetContentInput');
    const modalTitle = document.getElementById('editOfflineContentPresetTitle');

    if (id) {
        const item = offlineContentPresets.find(i => i.id === id);
        modalTitle.textContent = '编辑预设';
        titleInput.value = item.title;
        contentInput.value = item.content;
    } else {
        modalTitle.textContent = '新建预设';
        titleInput.value = '';
        contentInput.value = '';
    }
    document.getElementById('editOfflineContentPresetModal').classList.add('show');
}

// 保存预设
async function saveOfflineContentPreset() {
    const title = document.getElementById('offlineContentPresetTitleInput').value.trim();
    const content = document.getElementById('offlineContentPresetContentInput').value.trim();
    if (!title) return showAlert('请输入标题');

    if (currentEditingContentPresetId) {
        const index = offlineContentPresets.findIndex(i => i.id === currentEditingContentPresetId);
        if (index > -1) {
            offlineContentPresets[index].title = title;
            offlineContentPresets[index].content = content;
            await dbManager.set('offlineContentPresets', offlineContentPresets[index]);
        }
    } else {
        const newItem = { id: `preset_${Date.now()}`, title, content };
        offlineContentPresets.push(newItem);
        await dbManager.set('offlineContentPresets', newItem);
    }
    openOfflineContentPresetList(); // 刷新列表
    updateCurrentOfflineContentPresetDisplay(); // 刷新设置页显示
    document.getElementById('editOfflineContentPresetModal').classList.remove('show');
}

// 删除预设
async function deleteOfflineContentPreset(e, id) {
    e.stopPropagation();
    if(!confirm("确定删除？")) return;
    await dbManager.delete('offlineContentPresets', id);
    offlineContentPresets = offlineContentPresets.filter(i => i.id !== id);
    openOfflineContentPresetList();
}

// --- 直播 App 逻辑 ---

// 1. 初始化直播App
function initLiveApp() {
    // 强制设置页面状态，隐藏系统状态栏
    const phoneDiv = document.querySelector('.phone');
    phoneDiv.classList.add('live-app-active');
    
    // 初始化时加载推荐列表
    switchLiveSubTab('recommend', document.querySelector('.live-tab-item.active'));
    
    // 初始化“我的”页面数据
    updateLiveProfile();
}

// 2. 切换底部主Tab (首页/我的)
function switchLiveMainTab(tab, element) {
    currentLiveMainTab = tab;
    
    // 更新底部样式
    document.querySelectorAll('.live-nav-item').forEach(el => {
        el.style.opacity = '0.5';
        el.classList.remove('active');
    });
    if (element) {
        element.style.opacity = '1';
        element.classList.add('active');
    }

    // 切换视图
    if (tab === 'home') {
        document.getElementById('liveHomeView').style.display = 'block';
        document.getElementById('liveMeView').style.display = 'none';
        document.querySelector('.live-top-tabs').style.display = 'flex'; // 显示顶部标签
    } else {
        document.getElementById('liveHomeView').style.display = 'none';
        document.getElementById('liveMeView').style.display = 'block';
        document.querySelector('.live-top-tabs').style.display = 'none'; // 隐藏顶部标签
        updateLiveProfile();
    }
}

// 3. 切换顶部子Tab (推荐/关注)
function switchLiveSubTab(tab, element) {
    currentLiveSubTab = tab;
    
    // 更新顶部样式
    if (element) {
        document.querySelectorAll('.live-top-tabs .live-tab-item').forEach(el => el.classList.remove('active'));
        element.classList.add('active');
    }
    
    // 生成数据并渲染
    const list = generateLiveList(tab);
    renderLiveGrid(list);
}

// [修改] 生成/获取直播数据
function generateLiveList(type) {
    if (type === 'following') {
        // 如果有缓存的关注列表数据，直接返回
        if (currentLiveFollowingList && currentLiveFollowingList.length > 0) {
            return currentLiveFollowingList;
        }
        
       
        return [];
    } else {
        // 推荐板块
        return currentLiveRecommendations || [];
    }
}

/**
 * [修改版] 渲染直播网格列表
 * 修复：支持 Base64 头像显示
 */
function renderLiveGrid(data) {
    const container = document.getElementById('liveListContainer');
    if (!container) return;
    
    container.innerHTML = '';
    
    // --- 1. 处理空数据状态 ---
    if (!data || data.length === 0) {
        if (currentLiveSubTab === 'following') {
             // 情况A: 关注列表为空
             if (!liveSettings.activeAiIds || liveSettings.activeAiIds.length === 0) {
                 container.innerHTML = `
                 <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: #666;">
                    <i class="ri-user-add-line" style="font-size: 40px; margin-bottom: 10px; display: block; opacity: 0.5;"></i>
                    <p>还没有关注的主播</p>
                    <span onclick="openLiveSettingsModal()" style="color:#ff4d4d; text-decoration:underline; cursor:pointer; font-size:14px; margin-top:5px; display:inline-block;">去左上角设置添加</span>
                 </div>`;
             } else {
                 container.innerHTML = `
                 <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: #666;">
                    <i class="ri-signal-tower-line" style="font-size: 40px; margin-bottom: 10px; display: block; opacity: 0.5;"></i>
                    <p>正在连接好友信号...</p>
                    <p style="font-size:12px; margin-top:5px;">(请点击右上角刷新按钮)</p>
                 </div>`;
             }
        } else {
             // 情况B: 推荐列表为空
             container.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: #666;">暂无推荐内容，请刷新</div>`;
        }
        return;
    }
    
    // --- 2. 遍历渲染卡片 ---
    data.forEach(item => {
        const card = document.createElement('div');
        card.className = 'live-card';
        
        // 绑定点击事件：打开预览
        card.onclick = () => {
            openLivePreviewModal(item.id);
        };
        
        // --- 【核心修复】头像样式处理 (兼容 Base64 和 HTTP) ---
        let avatarStyle = "";
        let avatarContent = "";
        
        // 只要有 avatar 且不为空字符串，就认为是图片
        if (item.avatar && item.avatar.length > 5) {
            avatarStyle = `background-image: url('${item.avatar}');`;
            avatarContent = "";
        } else {
            // 是文字 (例如好友的名字首字)
            avatarStyle = `background-color: #333; display: flex; align-items: center; justify-content: center; color: white; font-size: 10px; font-weight: bold;`;
            avatarContent = item.name ? item.name[0] : "?";
        }
        
        const viewerStr = formatViewerCount(item.viewers);

        card.innerHTML = `
            <!-- 背景 (深色渐变) -->
            <div style="width:100%; height:100%; background: linear-gradient(45deg, #1a1a1a, #2c2c2c);"></div>

            <!-- 直播中标签 -->
            <div class="live-tag-badge">
                <div class="live-pulse-dot"></div>
                <span>直播中</span>
            </div>
            
            <!-- 底部信息浮层 -->
            <div class="live-info-overlay">
                <div class="live-title">${item.title}</div>
                <div class="live-author-row">
                    <div class="live-author-avatar" style="${avatarStyle}">${avatarContent}</div>
                    <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width: 80px;">${item.name}</span>
                    
                    <span class="live-viewer-count">
                        <i class="ri-user-3-line" style="font-size: 12px;"></i> ${viewerStr}
                    </span>
                </div>
            </div>
        `;
        container.appendChild(card);
    });
}

// [修改版] 更新直播App“我的”页面信息 (带默认占位图)
function updateLiveProfile() {
    const avatarEl = document.getElementById('liveMeAvatar');
    const nameEl = document.getElementById('liveMeName').querySelector('span');
    const idEl = document.getElementById('liveMeId');
    const followEl = document.getElementById('liveMeFollowing');
    const fansEl = document.getElementById('liveMeFans');
    const likesEl = document.getElementById('liveMeLikes');

    // 1. 定义一个默认占位图 (你可以换成任何你喜欢的图片链接)
    // 这里使用一个通用的灰色用户头像
    const defaultPlaceholder = "https://img.icons8.com/ios-filled/200/cccccc/user.png";

    // 2. 设置头像逻辑
    // 无论是有自定义头像，还是没有，我们都统一用 backgroundImage 来显示
    const imgToShow = liveUserProfile.avatarImage || defaultPlaceholder;

    avatarEl.style.backgroundImage = `url('${imgToShow}')`;
    avatarEl.style.backgroundSize = 'cover';
    avatarEl.style.backgroundPosition = 'center';
    avatarEl.style.backgroundColor = '#f0f0f0'; // 给一个浅灰底色，防止透明图看不清
    avatarEl.innerText = ''; // 清空文字，确保不显示名字首字母

    // 3. 设置其他文本
    nameEl.textContent = liveUserProfile.name || "点击修改昵称";
    idEl.innerHTML = `ID: ${liveUserProfile.id} <i class="ri-edit-box-line"></i>`;
    
    // 4. 设置数据
    followEl.textContent = liveUserProfile.following || 0;
    fansEl.textContent = liveUserProfile.fans || 0;
    likesEl.textContent = liveUserProfile.likes || 0;
}

/**
 * [核心] 初始化直播App
 * 修改逻辑：如果是第一次进入（列表为空），则自动触发生成
 */
function initLiveApp() {
    // 1. 设置状态栏
    const phoneDiv = document.querySelector('.phone');
    phoneDiv.classList.add('live-app-active');
    
    // 2. 检查是否有数据
    if (!currentLiveRecommendations || currentLiveRecommendations.length === 0) {
        // 如果没有数据，切换到推荐页并生成
        switchLiveSubTab('recommend', document.querySelector('.live-tab-item.active'));
        generateLiveRecommendations(); // <--- 触发生成
    } else {
        // 如果有数据，直接渲染
        switchLiveSubTab('recommend', document.querySelector('.live-tab-item.active'));
    }
    
    updateLiveProfile();
}

/**
 * [修改版] 调用 API 生成 20 个直播间数据
 * 支持自定义世界观和全局提示词 (isForceRefresh参数用于按钮强制刷新)
 */
async function generateLiveRecommendations(isForceRefresh = false) {
    const container = document.getElementById('liveListContainer');
    const refreshBtn = document.getElementById('liveRefreshBtn');

    // 1. 检查 API
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey) {
        container.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:40px;color:red;">请先配置API</div>';
        return;
    }

    // 2. UI 状态
    if (isForceRefresh) {
        if (refreshBtn) refreshBtn.classList.add('rotate-anim');
        showToast("正在搜索直播信号...");
    }
    
    if (container.innerHTML.trim() === '' || isForceRefresh) {
        container.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 60px; color: #888;">
            <div class="loading-spinner" style="width:30px;height:30px;border-width:3px;margin:0 auto 10px;"></div>
            正在搜索直播信号...
        </div>`;
    }

    // 3. 【核心】构建上下文
    let contextPrompt = "";
    
    // --- 【核心修复开始】 ---
    // 之前写的是 liveSettings.worldviewId，这会导致读不到数据。
    // 必须改为 liveSettings.recommendWorldviewId
    if (liveSettings.recommendWorldviewId) {
        const wv = liveWorldviews.find(i => i.id === liveSettings.recommendWorldviewId);
        if (wv) {
            contextPrompt += `\n【当前直播世界观】: ${wv.content}\n请确保生成的直播内容（标题、描述、主播风格）完全符合这个世界观的设定。\n`;
        }
    } else {
        contextPrompt += `\n【当前直播世界观】: 默认现代互联网直播环境（抖音/TikTok风格）。\n`;
    }
    // --- 【核心修复结束】 ---

    // 注入全局提示词
    if (liveSettings.promptId) {
        const pmt = livePrompts.find(i => i.id === liveSettings.promptId);
        if (pmt) {
            contextPrompt += `\n【额外全局指令】: ${pmt.content}\n`;
        }
    }

    const temp = parseFloat(settings.apiTemperature) || 1.0;

    const prompt = `
【任务】: 请生成 **20个** 不同类型的直播间数据。

${contextPrompt}

【要求】:
1.  **多样性**: 涵盖 该世界观下的各种可能性。例如如果是修仙世界，可以是“直播炼丹”、“御剑飞行教学”；如果是现代，可以是“颜值”、“游戏”、“带货”等。
2.  **网感**: 标题要吸引眼球，符合直播平台的调性。
3.  **画面描述**: \`description\` 字段是对直播间当前画面的**详细文字描述**（30-60字）。包含主播动作、背景、氛围。
4.  **观看人数**: \`viewers\` 是一个纯数字，随机分布。

【输出格式】:
必须返回一个纯净的 JSON 数组 \`[]\`，包含 20 个对象。格式如下：
{
  "name": "主播网名",
  "title": "直播间标题",
  "viewers": 12345,
  "description": "详细的画面描述..."
}
`;

    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: parseFloat(settings.apiTemperature) || 1.0 // <--- 修改这一行
            })
        });

        if (!response.ok) throw new Error("API请求失败");

        const data = await response.json();
        const contentStr = data.choices[0].message.content;
        const jsonMatch = contentStr.match(/\[[\s\S]*\]/);
        
        if (!jsonMatch) throw new Error("JSON解析失败");
        
        const generatedList = JSON.parse(jsonMatch[0]);

        // 数据后处理：添加头像和ID
        currentLiveRecommendations = generatedList.map((item, index) => {
            return {
                id: `live_rec_${Date.now()}_${index}`,
                name: item.name,
                title: item.title,
                viewers: item.viewers,
                description: item.description,
                // 随机分配一个头像
                avatar: passerbyAvatarUrls[Math.floor(Math.random() * passerbyAvatarUrls.length)],
                isFriend: false
            };
        });

        await saveData(); // 保存
        
        // 渲染
        renderLiveGrid(currentLiveRecommendations);
        if (isForceRefresh) showToast("直播列表已更新");

    } catch (e) {
        console.error("生成直播失败", e);
        container.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:40px;color:#999;">
            加载失败: ${e.message}<br><span onclick="generateLiveRecommendations(true)" style="color:#ff4d4d;cursor:pointer;">点击重试</span>
        </div>`;
    } finally {
        if (refreshBtn) refreshBtn.classList.remove('rotate-anim');
    }
}

/**
 * [修改] 打开直播预览弹窗
 */
function openLivePreviewModal(liveId) {
    // 1. 先在推荐里找
    let liveData = (currentLiveRecommendations || []).find(l => l.id === liveId);
    
    // 2. 没找到，去关注列表里找
    if (!liveData) {
        liveData = (currentLiveFollowingList || []).find(l => l.id === liveId);
    }
    
    if (!liveData) {
        console.warn("未找到直播数据，ID:", liveId);
        return; 
    }

    currentPreviewLiveId = liveId;

    // 2. 填充弹窗数据
    document.getElementById('previewLiveAvatar').style.backgroundImage = `url('${liveData.avatar}')`;
    document.getElementById('previewLiveName').textContent = liveData.name;
    document.getElementById('previewLiveViewers').textContent = formatViewerCount(liveData.viewers);
    
    // 【新增】填充完整的标题/简介
    document.getElementById('previewLiveTitleFull').textContent = liveData.title || "无标题";

    // 填充画面描述
    document.getElementById('previewLiveDescription').textContent = liveData.description || "主播正在激情直播中，快进去看看吧！";

    // 3. 显示弹窗
    document.getElementById('livePreviewModal').classList.add('show');
}

/**
 * 关闭预览弹窗
 */
function closeLivePreviewModal() {
    document.getElementById('livePreviewModal').classList.remove('show');
}

// [修改版 V7] 进入直播间 - 支持分流生成
async function enterLiveRoom(liveId) {
    closeLivePreviewModal();

    // 1. 查找数据
    let liveData = currentLiveRecommendations.find(l => l.id === liveId);
    let isFriendRoom = false;

    // 如果推荐列表里没有，去关注列表里找
    if (!liveData) {
        liveData = (currentLiveFollowingList || []).find(l => l.id === liveId);
        if (liveData) {
            isFriendRoom = true; // 标记为好友房间
        }
    }
    
    if (!liveData) return showAlert("无法加载直播数据。");

    // --- UI 初始化 (背景/头像) ---
    const bgEl = document.getElementById('liveRoomBg');
    const avatarEl = document.getElementById('liveRoomAvatar');
    const visualList = document.getElementById('liveVisualList'); 
    const danmuContainer = document.getElementById('liveDanmuContainer');
    const viewerAvatarsContainer = document.getElementById('liveViewerAvatars');

    // 设置背景和头像
    if (liveData.avatar && liveData.avatar.length > 5) {
        bgEl.style.backgroundImage = `url('${liveData.avatar}')`;
        avatarEl.style.backgroundImage = `url('${liveData.avatar}')`;
        avatarEl.innerText = '';
    } else {
        bgEl.style.backgroundColor = '#333';
        bgEl.style.backgroundImage = 'none';
        avatarEl.style.backgroundColor = '#555';
        avatarEl.style.backgroundImage = 'none';
        avatarEl.innerText = liveData.name[0];
    }

    document.getElementById('liveRoomName').textContent = liveData.name;
    document.getElementById('liveRoomViewerCount').textContent = formatViewerCount(liveData.viewers);
    
    // 清空旧内容
    visualList.innerHTML = '';
    danmuContainer.innerHTML = '';
    viewerAvatarsContainer.innerHTML = ''; 
    
    // 模拟观众头像
    for (let i = 0; i < 3; i++) {
        const div = document.createElement('div');
        div.className = 'viewer-avatar';
        const randomUrl = passerbyAvatarUrls[Math.floor(Math.random() * passerbyAvatarUrls.length)];
        div.style.backgroundImage = `url('${randomUrl}')`;
        viewerAvatarsContainer.appendChild(div);
    }
    
    document.getElementById('liveMoreMenu').classList.remove('show');
    setActivePage('liveRoomScreen');
    document.querySelector('.phone').classList.add('status-bar-hidden');

    if (liveRoomInterval) {
        clearInterval(liveRoomInterval);
        liveRoomInterval = null;
    }

    // --- 【核心分流逻辑】 ---
    if (liveData.savedScript && liveData.savedScript.length > 0) {
        console.log("加载存档，瞬间渲染...");
        currentLiveScript = liveData.savedScript;
        renderFullLiveScript(currentLiveScript);
        const maxTime = Math.max(...currentLiveScript.map(e => e.time));
        livePlaybackIndex = maxTime + 1;
    } else {
        // 无存档，生成新脚本
        const loadingBubble = document.createElement('div');
        loadingBubble.className = 'live-visual-bubble';
        loadingBubble.id = 'liveLoadingBubble';
        loadingBubble.textContent = isFriendRoom 
            ? `正在连接 ${liveData.name} 的直播间...\n(好友直播生成中)` 
            : "正在连接直播信号...\n(AI 正在生成实时画面)";
        visualList.appendChild(loadingBubble);

        try {
            if (isFriendRoom) {
                // 如果是好友/关注板块 -> 调用新函数
                await generateFriendLiveScript(liveData);
            } else {
                // 如果是路人/推荐板块 -> 调用旧函数
                await generateLiveStreamScript(liveData);
            }
        } catch (e) {
            if(loadingBubble) loadingBubble.textContent = "信号中断，请退出重试。";
            console.error(e);
        }
    }
}

/**
 * 辅助：格式化人数
 */
function formatViewerCount(num) {
    return num > 10000 ? (num / 10000).toFixed(1) + 'w' : num;
}

// =========================================
// START: 直播设置逻辑
// =========================================

// 打开设置主弹窗
function openLiveSettingsModal() {
    updateLiveSettingsDisplay();
    
    // --- 新增：回显时长设置 ---
    const duration = liveSettings.duration || 60;
    const durSlider = document.getElementById('liveDurationSlider');
    const durDisplay = document.getElementById('liveDurationDisplay');
    if (durSlider) {
        durSlider.value = duration;
        durDisplay.textContent = duration;
    }

    // --- 新增：回显密度设置 ---
    const densitySelect = document.getElementById('liveDanmuDensitySelect');
    if (densitySelect) {
        densitySelect.value = liveSettings.danmuDensity || 'normal';
    }

    document.getElementById('liveSettingsModal').classList.add('show');
}

// 更新设置弹窗显示
function updateLiveSettingsDisplay() {
    // 1. 推荐世界观
    const recWvDisplay = document.getElementById('currentLiveRecommendWorldview');
    if (liveSettings.recommendWorldviewId) {
        const wv = liveWorldviews.find(i => i.id === liveSettings.recommendWorldviewId);
        recWvDisplay.textContent = wv ? wv.name : '默认 (现代日常)';
    } else {
        recWvDisplay.textContent = '默认 (现代日常)';
    }

    // 2. 关注世界观
    const folWvDisplay = document.getElementById('currentLiveFollowingWorldview');
    if (liveSettings.followingWorldviewId) {
        const wv = liveWorldviews.find(i => i.id === liveSettings.followingWorldviewId);
        folWvDisplay.textContent = wv ? wv.name : '默认 (现代日常)';
    } else {
        folWvDisplay.textContent = '默认 (现代日常)';
    }

    // 3. 全局提示词
    const pDisplay = document.getElementById('currentLivePrompt');
    if (liveSettings.promptId) {
        const p = livePrompts.find(i => i.id === liveSettings.promptId);
        pDisplay.textContent = p ? p.name : '无';
    } else {
        pDisplay.textContent = '无';
    }
    
    // 4. 关注的角色
    const charDisplay = document.getElementById('currentLiveCharacters');
    const selectedCount = liveSettings.activeAiIds ? liveSettings.activeAiIds.length : 0;
    if (selectedCount > 0) {
        const names = liveSettings.activeAiIds.map(id => {
            const f = friends.find(friend => friend.id === id);
            return f ? (f.remark || f.name) : '';
        }).filter(Boolean).slice(0, 3).join('、');
        charDisplay.textContent = `已选 ${selectedCount} 人: ${names}${selectedCount > 3 ? '...' : ''}`;
    } else {
        charDisplay.textContent = "点击选择角色...";
    }
}

// 打开世界观列表 (带参数)
function openLiveWorldviewList(target) {
    currentEditingLiveWorldviewTarget = target;
    renderLiveItemList('worldview'); // 复用原本的渲染逻辑，它会读取 currentEditingLiveWorldviewTarget 来高亮
    document.getElementById('liveWorldviewListModal').classList.add('show');
}

function openEditLiveWorldviewModal(id) {
    currentEditingLiveItemId = id;
    const title = document.getElementById('editLiveWorldviewTitle');
    const nameInput = document.getElementById('liveWorldviewNameInput');
    const contentInput = document.getElementById('liveWorldviewContentInput');

    if (id) {
        const item = liveWorldviews.find(i => i.id === id);
        title.textContent = '编辑世界观';
        nameInput.value = item.name;
        contentInput.value = item.content;
    } else {
        title.textContent = '新建世界观';
        nameInput.value = '';
        contentInput.value = '';
    }
    document.getElementById('editLiveWorldviewModal').classList.add('show');
}

async function saveLiveWorldview() {
    const name = document.getElementById('liveWorldviewNameInput').value.trim();
    const content = document.getElementById('liveWorldviewContentInput').value.trim();
    if (!name || !content) return showAlert("名称和内容不能为空");

    if (currentEditingLiveItemId) {
        const index = liveWorldviews.findIndex(i => i.id === currentEditingLiveItemId);
        if (index > -1) {
            liveWorldviews[index].name = name;
            liveWorldviews[index].content = content;
        }
    } else {
        liveWorldviews.push({
            id: `live_wv_${Date.now()}`,
            name: name,
            content: content
        });
    }
    await saveData();
    document.getElementById('editLiveWorldviewModal').classList.remove('show');
    renderLiveItemList('worldview');
    updateLiveSettingsDisplay();
}

// [修改] 选择世界观
function selectLiveWorldview(id) {
    if (currentEditingLiveWorldviewTarget === 'following') {
        liveSettings.followingWorldviewId = id;
    } else {
        liveSettings.recommendWorldviewId = id;
    }
    saveData();
    updateLiveSettingsDisplay();
    document.getElementById('liveWorldviewListModal').classList.remove('show');
}

// --- 全局提示词管理 ---

function openLivePromptList() {
    renderLiveItemList('prompt');
    document.getElementById('livePromptListModal').classList.add('show');
}

function openEditLivePromptModal(id) {
    currentEditingLiveItemId = id;
    const title = document.getElementById('editLivePromptTitle');
    const nameInput = document.getElementById('livePromptNameInput');
    const contentInput = document.getElementById('livePromptContentInput');

    if (id) {
        const item = livePrompts.find(i => i.id === id);
        title.textContent = '编辑提示词';
        nameInput.value = item.name;
        contentInput.value = item.content;
    } else {
        title.textContent = '新建提示词';
        nameInput.value = '';
        contentInput.value = '';
    }
    document.getElementById('editLivePromptModal').classList.add('show');
}

async function saveLivePrompt() {
    const name = document.getElementById('livePromptNameInput').value.trim();
    const content = document.getElementById('livePromptContentInput').value.trim();
    if (!name || !content) return showAlert("名称和内容不能为空");

    if (currentEditingLiveItemId) {
        const index = livePrompts.findIndex(i => i.id === currentEditingLiveItemId);
        if (index > -1) {
            livePrompts[index].name = name;
            livePrompts[index].content = content;
        }
    } else {
        livePrompts.push({
            id: `live_pmt_${Date.now()}`,
            name: name,
            content: content
        });
    }
    await saveData();
    document.getElementById('editLivePromptModal').classList.remove('show');
    renderLiveItemList('prompt');
    updateLiveSettingsDisplay();
}

function selectLivePrompt(id) {
    liveSettings.promptId = id;
    saveData();
    updateLiveSettingsDisplay();
    document.getElementById('livePromptListModal').classList.remove('show');
}

// --- 通用渲染列表函数 ---
function renderLiveItemList(type) {
    const containerId = type === 'worldview' ? 'liveWorldviewList' : 'livePromptList';
    const list = type === 'worldview' ? liveWorldviews : livePrompts;
    const selectedId = type === 'worldview' ? liveSettings.worldviewId : liveSettings.promptId;
    const selectFn = type === 'worldview' ? 'selectLiveWorldview' : 'selectLivePrompt';
    const editFn = type === 'worldview' ? 'openEditLiveWorldviewModal' : 'openEditLivePromptModal';
    const deleteFn = 'deleteLiveItem'; // 通用删除

    const container = document.getElementById(containerId);
    container.innerHTML = '';

    // "不使用/默认" 选项
    const defaultItem = document.createElement('div');
    defaultItem.className = 'opening-statement-item'; // 复用现有样式
    defaultItem.innerHTML = `<span style="flex-grow:1;">${type === 'worldview' ? '默认 (现代日常)' : '不使用'}</span>`;
    defaultItem.onclick = () => window[selectFn](null);
    if (!selectedId) defaultItem.style.background = '#f0f0f0';
    container.appendChild(defaultItem);

    list.forEach(item => {
        const div = document.createElement('div');
        div.className = 'opening-statement-item';
        if (item.id === selectedId) div.style.background = '#f0f0f0'; // 高亮选中
        
        div.innerHTML = `
            <span onclick="${selectFn}('${item.id}')" style="flex-grow: 1;">${item.name}</span>
            <div class="item-actions">
                <span class="edit-btn" onclick="${editFn}('${item.id}'); event.stopPropagation();">✎</span>
                <span class="delete-btn" onclick="${deleteFn}(event, '${type}', '${item.id}')">✕</span>
            </div>
        `;
        container.appendChild(div);
    });
}

async function deleteLiveItem(event, type, id) {
    event.stopPropagation();
    if (!confirm("确定删除吗？")) return;

    if (type === 'worldview') {
        liveWorldviews = liveWorldviews.filter(i => i.id !== id);
        if (liveSettings.worldviewId === id) liveSettings.worldviewId = null;
    } else {
        livePrompts = livePrompts.filter(i => i.id !== id);
        if (liveSettings.promptId === id) liveSettings.promptId = null;
    }
    
    await saveData();
    renderLiveItemList(type);
    updateLiveSettingsDisplay();
}

// =========================================
// END: 直播设置逻辑
// =========================================

// [新增] 打开角色选择
function openLiveCharacterSelect() {
    const container = document.getElementById('liveCharacterSelectList');
    container.innerHTML = '';
    
    friends.filter(f => !f.isGroup).forEach(friend => {
        const isChecked = (liveSettings.activeAiIds || []).includes(friend.id);
        const item = document.createElement('div');
        item.className = 'multi-select-item';
        item.innerHTML = `
            <input type="checkbox" id="live-char-${friend.id}" value="${friend.id}" ${isChecked ? 'checked' : ''}>
            <label for="live-char-${friend.id}">${friend.remark || friend.name}</label>
        `;
        container.appendChild(item);
    });
    
    document.getElementById('liveCharacterSelectModal').classList.add('show');
}

// [新增] 保存角色选择
function saveLiveCharacterSelect() {
    const selectedIds = [];
    document.querySelectorAll('#liveCharacterSelectList input:checked').forEach(cb => {
        selectedIds.push(cb.value);
    });
    liveSettings.activeAiIds = selectedIds;
    
    saveData();
    updateLiveSettingsDisplay();
    document.getElementById('liveCharacterSelectModal').classList.remove('show');
}

/**
 * [新增] 直播页面的统一刷新入口
 * 点击右上角刷新按钮时触发，根据当前所在的标签页（推荐/关注）执行不同的生成逻辑
 */
async function refreshLiveContent() {
    const btn = document.getElementById('liveRefreshBtn');
    
    // 防止重复点击（如果已经在旋转，就直接返回）
    if (btn && btn.classList.contains('rotate-anim')) return;

    if (currentLiveSubTab === 'recommend') {
        // 如果当前在“推荐”页，调用原来的生成函数
        await generateLiveRecommendations(true);
    } else {
        // 如果当前在“关注”页，调用新的关注生成函数
        // (generateLiveFollowing 函数在之前的回答中已经提供，也需要粘贴到脚本里)
        await generateLiveFollowing(true);
    }
}

/**
 * [全新] 生成关注列表的直播 (一次性生成所有选中角色)
 */
async function generateLiveFollowing(isForceRefresh = false) {
    const container = document.getElementById('liveListContainer');
    const refreshBtn = document.getElementById('liveRefreshBtn');

    // 1. 检查 API
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey) {
        return showAlert("请先配置API");
    }
    
    // 2. 检查是否有选中的角色
    if (!liveSettings.activeAiIds || liveSettings.activeAiIds.length === 0) {
        container.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:40px;color:#999;">还没有关注的主播<br>请点击左上角设置 -> 选择关注的角色</div>';
        return;
    }

    // 3. UI 反馈
    if (isForceRefresh) {
        if (refreshBtn) refreshBtn.classList.add('rotate-anim');
        showToast("正在连接好友直播间...");
    }
    
    // 4. 准备角色情报
    const selectedFriends = friends.filter(f => liveSettings.activeAiIds.includes(f.id));
    
    // 获取世界观信息
    let worldviewContext = "默认世界观：现代日常网络直播环境。";
    let isDefaultWorld = true;
    if (liveSettings.followingWorldviewId) {
        const wv = liveWorldviews.find(i => i.id === liveSettings.followingWorldviewId);
        if (wv) {
            worldviewContext = `【当前直播世界观】: ${wv.content}`;
            isDefaultWorld = false;
        }
    }

    // 构建每个角色的档案
    const characterProfiles = selectedFriends.map(friend => {
        const personaId = friend.activeUserPersonaId || 'default_user';
        const persona = userPersonas.find(p => p.id === personaId) || userProfile;
        
        let memoryInfo = "";
        
        // 只有在默认世界观下，才大量读取聊天记录和总结，以保证“贴合现实”
        // 在架空世界观下，主要依靠人设和世界观设定，避免OOC
        if (isDefaultWorld) {
            // 读取聊天记录
            const history = (chatHistories[friend.id] || []).slice(-10).map(m => 
                `${m.type === 'sent' ? persona.name : friend.name}: ${summarizeMessageContentForAI(m)}`
            ).join(' | ');
            
            // 读取最新的一条总结
            const memories = characterMemories[friend.id] || [];
            const lastMemory = memories.length > 0 ? memories[memories.length-1].content.substring(0, 100) : "";
            
            memoryInfo = `
            - 最近聊天氛围: ${history || '无'}
            - 你们的关系记忆: ${lastMemory || '无'}
            `;
        }

        return `
        --- 角色ID: "${friend.id}" ---
        - 姓名: "${friend.name}"
        - 人设: "${friend.role}"
        - 观看者(用户)人设: "${persona.name}" (${persona.personality || '普通人'})
        ${memoryInfo}
        ---------------------------
        `;
    }).join('\n');

    // 5. 构建 Prompt (修复版：公共直播风格)
    const prompt = `
【任务】: 你是一个直播内容生成器。你需要为列表中的 **${selectedFriends.length} 位角色** 分别生成一个正在进行的直播间状态。

${worldviewContext}

【【【创作铁律 (最高优先级)】】】
1.  **【公共直播场景】**: 
    - 角色正在面向**所有观众**直播，**并不**知道特定用户（${userProfile.name}）正在刷列表看TA。
    - **严禁**出现“看到你来了”、“欢迎你”等针对特定用户的语句。
    - **应该**描写：正在做的事、正在回应路人弹幕、正在感谢礼物、或者专注才艺/游戏。

2.  **【人设贴合】**: 
    - 必须根据角色的**性格**和**职业/兴趣**来设计直播内容。
    - 例如：学霸直播自习、吃货直播探店、傲娇直播打游戏喷队友、温柔角色直播聊天哄睡。
    - 如果是架空世界观，请让角色从事符合该世界的活动（如修仙者直播炼丹）。

3.  **【标题风格】**: 标题要有吸引力，符合抖音/B站/直播平台的调性（可使用震惊体、疑问句或唯美风）。

4.  **【画面描述 (description)】**: 
    - 30-60字。
    - 描写主播当前的**动作、神态**以及**直播间的氛围**。
    - 示例："手里拿着奶茶，正在笑着读弹幕评论。" / "全神贯注地盯着屏幕打游戏，眉头微皱。"

【角色列表】:
${characterProfiles}

【输出格式】:
必须返回一个纯净的 JSON 数组 \`[]\`，包含 ${selectedFriends.length} 个对象。
每个对象格式如下：
{
  "friendId": "角色ID (原样返回)",
  "title": "直播标题",
  "viewers": 1234,
  "description": "详细的画面描述..."
}
`;

    try {
        // 6. 发送请求
        // 获取自定义温度
        const temp = parseFloat(settings.apiTemperature) || 1.0;
        
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: parseFloat(settings.apiTemperature) || 1.0 
            })
        });

        if (!response.ok) throw new Error("API请求失败");

        const data = await response.json();
        const contentStr = data.choices[0].message.content;
        const jsonMatch = contentStr.match(/\[[\s\S]*\]/);
        
        if (!jsonMatch) throw new Error("JSON解析失败");
        
        const generatedList = JSON.parse(jsonMatch[0]);

        // 7. 处理数据并转换格式
        // 注意：关注列表的数据我们不存入 currentLiveRecommendations（那是推荐列表的），
        // 而是直接渲染，或者存入一个新的全局变量 currentLiveFollowingList
        currentLiveFollowingList = generatedList.map(item => {
            const friend = friends.find(f => f.id === item.friendId);
            if (!friend) return null;
            
            return {
                id: `live_friend_${friend.id}`, // 特殊ID前缀
                name: friend.remark || friend.name,
                avatar: friend.avatarImage || '', // 使用好友真实头像
                title: item.title,
                viewers: item.viewers,
                description: item.description,
                isFriend: true,
                friendId: friend.id // 记录原始ID
            };
        }).filter(Boolean);

        // --- ▼▼▼ 【核心修复】添加了这行保存代码 ▼▼▼ ---
        await saveData();
        // --- ▲▲▲ 修复结束 ▲▲▲ ---

        // 8. 渲染
        renderLiveGrid(currentLiveFollowingList);
        
        if (isForceRefresh) showToast("关注列表已更新");

    } catch (e) {
        console.error("生成关注直播失败", e);
        container.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:40px;color:#999;">
            生成失败: ${e.message}<br><span onclick="refreshLiveContent()" style="color:#ff4d4d;cursor:pointer;">点击重试</span>
        </div>`;
    } finally {
        if (refreshBtn) refreshBtn.classList.remove('rotate-anim');
    }
}

// 2. AI 生成直播剧本 (V5 - 持久化 + 全局规则 + 自定义时长)
async function generateLiveStreamScript(liveData) {
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl) return showAlert("API未配置");

    // 1. 获取配置参数
    const duration = liveSettings.duration || 60;
    const density = liveSettings.danmuDensity || 'normal';
    
    // 2. 准备密度指令
    let danmuInstruction = "";
    if (density === 'low') {
        danmuInstruction = "弹幕较少，每秒生成 0-1 条，偶尔有空隙。";
    } else if (density === 'high') {
        danmuInstruction = "弹幕刷屏，每秒生成 3-8 条，营造极度火爆的氛围。";
    } else {
        danmuInstruction = "弹幕正常，每秒生成 1-3 条。";
    }

    // 3. 获取世界观 (优先用推荐世界观，或者根据直播间类型判断)
    // 这里我们统一使用当前推荐板块的世界观，或者如果这个直播间是关注列表里的，也可以逻辑判断
    const worldviewId = liveSettings.recommendWorldviewId;
    const worldview = liveWorldviews.find(w => w.id === worldviewId) || { content: "现代日常直播" };

    // 4. 获取全局提示词 (Global Prompt)
    let globalPromptContent = "";
    if (liveSettings.promptId) {
        const gp = livePrompts.find(p => p.id === liveSettings.promptId);
        if (gp) globalPromptContent = `\n【全局额外指令】: ${gp.content}`;
    }

    // 5. 获取全局规则 (Xhs Rules) - 确保人设贴合
    let rulesContent = "";
    if (typeof xhsRules !== 'undefined' && xhsRules.length > 0) {
        rulesContent = `\n【必须遵守的世界/平台规则】:\n${xhsRules.map(r => `- ${r.name}: ${r.description}`).join('\n')}`;
    }

    // 6. 获取主播人设 (如果是好友)
    let hostPersona = "普通主播";
    if (liveData.friendId) { // 如果是关注的好友
        const friend = friends.find(f => f.id === liveData.friendId);
        if (friend) hostPersona = `核心人设: ${friend.role}`;
    }

    const prompt = `
【任务】: 你是一个直播间全景模拟器。请为以下直播间生成 **${duration}秒** 的详细直播脚本。

【直播间信息】:
- 主播: ${liveData.name}
- 标题: ${liveData.title}
- 初始画面: ${liveData.description}
- ${hostPersona}

【【【最高优先级情报库】】】
1. **世界观背景**: ${worldview.content}
2. ${rulesContent}
${globalPromptContent}

【生成要求】:
1.  **画面描述 (visual)**: 以**第三人称**详细描写主播的动作、神态、正在做的事情、环境的变化。文字要优美、有画面感，严格符合主播人设和世界观。每隔 5-10 秒必须更新一次画面。
2.  **弹幕 (danmu)**: 模拟观众的实时反应。要有梗、有互动、有情绪。${danmuInstruction}
3.  **时间轴**: 覆盖 0 到 ${duration} 秒。

【【【直播状态铁律 (必须死板遵守)】】】
1. **永远在进行中**：这只是几小时直播中的**中间一小段**。**绝对禁止**出现任何“今天的直播就到这里”、“下了”、“拜拜”、“感谢观看”等结束语。
2. **切片感**：脚本的最后一条必须是**动作正在进行中**的状态（例如：“拿起水杯喝了一口”、“正在调整设备”），不能是总结性的陈词。
3. **拒绝谢幕**：不要写总结今天的直播内容，不要预告明天播什么，就专注当下的每一秒。

【输出格式铁律】:
必须返回一个纯净的 JSON 数组。数组中每个对象代表一个“事件”。
格式: 
[
  { "time": 0, "type": "visual", "content": "主播微笑着调整了一下摄像头，拿起手边的吉他..." },
  { "time": 1, "type": "danmu", "user": "路人甲", "content": "前排！" },
  { "time": 2, "type": "danmu", "user": "爱吃鱼", "content": "终于开播啦！" },
  ...
]
`;

    const response = await fetch(`${settings.apiUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            model: settings.modelName,
            messages: [{ role: 'user', content: prompt }],
            temperature: parseFloat(settings.apiTemperature) || 0.8
        })
    });

    const data = await response.json();
    const jsonMatch = data.choices[0].message.content.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error("JSON解析失败");
    
    // 解析脚本
    const script = JSON.parse(jsonMatch[0]);
    currentLiveScript = script;
    
    // 按时间排序
    currentLiveScript.sort((a, b) => a.time - b.time);

    // 【核心修改】：将生成的脚本保存到直播间对象中，实现持久化
    liveData.savedScript = currentLiveScript; // 存入内存
    await saveData(); // 存入数据库

    // 开始播放
    startLivePlayback(duration);
}

/**
 * [V5 稳健版] 播放引擎：修复速度异常
 * @param {number} endTime - 播放结束的时间点
 * @param {number} startTime - 播放开始的时间点
 */
function startLivePlayback(endTime, startTime = 0) {
    if (!currentLiveScript) return;
    
    // 1. 再次强制清理旧定时器 (双重保险)
    if (liveRoomInterval) clearInterval(liveRoomInterval);

    livePlaybackIndex = startTime;
    
    const visualList = document.getElementById('liveVisualList');
    const danmuContainer = document.getElementById('liveDanmuContainer');
    const loadingBubble = document.getElementById('liveLoadingBubble');
    if (loadingBubble) loadingBubble.remove();

    // 2. 【核心】确保速度变量有效，如果未定义则强制为 1.0
    // 防止因为变量丢失导致 setInterval(..., NaN) 变成极速
    let speed = (typeof currentLiveSpeed !== 'undefined' && currentLiveSpeed > 0) ? currentLiveSpeed : 1.0;
    
    // 计算间隔 (1.0倍速 = 1000ms)
    const intervalMs = 1000 / speed;

    console.log(`[直播] 启动播放: ${startTime}s -> ${endTime}s | 速度: ${speed}x | 间隔: ${intervalMs}ms`);

    liveRoomInterval = setInterval(() => {
        // 筛选当前秒的事件
        const events = currentLiveScript.filter(e => Math.floor(e.time) === livePlaybackIndex);

        events.forEach(e => {
            if (e.type === 'visual') {
                const visualItem = document.createElement('div');
                visualItem.className = 'live-visual-bubble';
                visualItem.textContent = e.content;
                visualList.appendChild(visualItem);
                
                // 优化滚动体验：只在有新画面时平滑滚动
                visualItem.scrollIntoView({ behavior: 'smooth', block: 'center' });
                
                if (visualList.children.length > 20) visualList.removeChild(visualList.firstChild);

            } else if (e.type === 'danmu') {
                const danmuItem = document.createElement('div');
                danmuItem.className = 'live-danmu-item';
                const nameColor = ['#aaddff', '#ffccdd', '#fff3cd', '#ffd0b8', '#e0e0e0'][Math.floor(Math.random()*5)];
                danmuItem.innerHTML = `<span class="danmu-user" style="color:${nameColor}">${e.user}：</span><span class="danmu-content">${e.content}</span>`;
                
                danmuContainer.appendChild(danmuItem);
                // 弹幕直接跳到底部，避免平滑滚动造成的“视觉加速”残影
                danmuContainer.scrollTop = danmuContainer.scrollHeight;
                
                if (danmuContainer.children.length > 50) danmuContainer.removeChild(danmuContainer.firstChild);
            }
        });

        livePlaybackIndex++;
        
        if (livePlaybackIndex > endTime) {
            clearInterval(liveRoomInterval);
            console.log("[直播] 播放结束");
        }

    }, intervalMs);
}

// 4. 退出直播间
function quitLiveRoom() {
    // 停止播放
    if (liveRoomInterval) {
        clearInterval(liveRoomInterval);
        liveRoomInterval = null;
    }
    currentLiveScript = null;

    // 返回直播列表页
    setActivePage('liveApp');
    // 恢复状态栏 (如果全局设置是开启的)
    applyStatusBarVisibility(); 
}

async function saveLiveSettings() {
    // --- 新增：保存时长和密度 ---
    const durationInput = document.getElementById('liveDurationSlider');
    const densityInput = document.getElementById('liveDanmuDensitySelect');
    
    if (durationInput) {
        liveSettings.duration = parseInt(durationInput.value, 10);
    }
    if (densityInput) {
        liveSettings.danmuDensity = densityInput.value;
    }

    // 保存选中的AI (保持不变)
    // 注意：这里不需要再处理 activeAiIds，因为它是在 saveLiveCharacterSelect 里处理的
    // 但为了保险，保持现有逻辑结构
    
    await saveData(); // 保存数据
    closeLiveSettingsModal(); // 关闭弹窗
    showAlert('直播设置已保存！\n下一次进入直播间时生效。');
}

/**
 * 关闭直播设置弹窗
 */
function closeLiveSettingsModal() {
    document.getElementById('liveSettingsModal').classList.remove('show');
}

/**
 * [新增] 直接渲染整个直播脚本到界面（不播放动画，直接看结果）
 */
function renderFullLiveScript(script) {
    const visualList = document.getElementById('liveVisualList');
    const danmuContainer = document.getElementById('liveDanmuContainer');
    
    visualList.innerHTML = '';
    danmuContainer.innerHTML = '';

    script.forEach(e => {
        if (e.type === 'visual') {
            const visualItem = document.createElement('div');
            visualItem.className = 'live-visual-bubble';
            visualItem.textContent = e.content;
            visualList.appendChild(visualItem);
        } else if (e.type === 'danmu') {
            const danmuItem = document.createElement('div');
            danmuItem.className = 'live-danmu-item';
            const nameColor = ['#aaddff', '#ffccdd', '#fff3cd', '#ffd0b8', '#e0e0e0'][Math.floor(Math.random()*5)];
            danmuItem.innerHTML = `<span class="danmu-user" style="color:${nameColor}">${e.user}：</span><span class="danmu-content">${e.content}</span>`;
            danmuContainer.appendChild(danmuItem);
        }
    });

    // 滚动到底部
    setTimeout(() => {
        visualList.scrollTop = visualList.scrollHeight;
        danmuContainer.scrollTop = danmuContainer.scrollHeight;
        // 更新播放索引为最大时间，以便后续续写
        livePlaybackIndex = Math.max(...script.map(i => i.time)) + 1;
    }, 100);
}

// 切换菜单显示
function toggleLiveMoreMenu() {
    const menu = document.getElementById('liveMoreMenu');
    menu.classList.toggle('show');
}

/**
 * [功能1] 重播：清空界面，从头开始播放
 */
function replayLiveStream() {
    toggleLiveMoreMenu(); // 关菜单
    if (!currentLiveScript || currentLiveScript.length === 0) return;

    // 清空界面
    document.getElementById('liveVisualList').innerHTML = '';
    document.getElementById('liveDanmuContainer').innerHTML = '';
    
    // 获取最大时长
    const maxTime = Math.max(...currentLiveScript.map(e => e.time));
    
    // 调用原有的播放逻辑
    startLivePlayback(maxTime + 1);
    showToast("开始重播");
}

/**
 * [V5 完整记忆版 + Toast加载] 续写直播
 * 特性：好友模式下，完整读取聊天记录、人设、用户画像，确保续写内容与生成时一样贴合。
 * 修改：使用底部 Toast 提示加载，报错弹窗显示详情。
 */
async function continueLiveStream() {
    toggleLiveMoreMenu(); // 关闭菜单
    
    // 停止当前的播放定时器
    if (liveRoomInterval) {
        clearInterval(liveRoomInterval);
        liveRoomInterval = null;
    }
    
    // 1. 基础数据校验
    const liveId = currentPreviewLiveId; 
    let liveData = currentLiveRecommendations.find(l => l.id === liveId);
    let isFriendRoom = false;

    // 尝试在关注列表找
    if (!liveData) {
        liveData = (currentLiveFollowingList || []).find(l => l.id === liveId);
        if (liveData) isFriendRoom = true;
    }
    
    if (!liveData) return showAlert("数据丢失，无法续写");

    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiKey) return showAlert("API未配置");

    // --- 【修改点】使用 Toast 提示加载，设置 60秒时长确保它一直显示 ---
    showToast("正在接收后续直播信号，请稍候...", 999999);
    try {
        // ============================================
        // 2. 智能构建上下文 (分流逻辑)
        // ============================================

        let worldviewContent = "";
        let characterContext = ""; // 存放角色、用户、聊天记录等核心情报

        if (isFriendRoom) {
            // --- A. 好友模式：全量读取记忆 ---
            const friend = friends.find(f => f.id === liveData.friendId);
            if (friend) {
                // A1. 获取用户人设
                const personaId = friend.activeUserPersonaId || 'default_user';
                const persona = userPersonas.find(p => p.id === personaId) || userProfile;

                // A2. 获取关注世界观
                const wvId = liveSettings.followingWorldviewId;
                const wv = liveWorldviews.find(w => w.id === wvId) || { content: "现代日常直播" };
                worldviewContent = wv.content;

                // A3. 判断是否读取聊天记录 (默认世界观才读)
                const isDefaultWorld = (!wvId || wvId === 'default' || wv.name.includes("默认") || wv.name.includes("日常"));
                
                let chatHistoryContext = "";
                if (isDefaultWorld) {
                    // 读取最近 50 条聊天记录
                    const history = (chatHistories[friend.id] || []).slice(-50).map(m => 
                        `${m.type === 'sent' ? persona.name : friend.name}: ${summarizeMessageContentForAI(m)}`
                    ).join('\n');

                    chatHistoryContext = `
                    【【【人际关系与记忆 (最高优先级)】】】
                    - **场景定义**: 这是现实生活的延伸。你和观众里的特定用户 "${persona.name}" 是熟人/好友/恋人关系。
                    - **最近聊天记忆**:
                    ${history || "（近期无私聊，关系正常）"}
                    - **指令**: 在直播中，你的某些话语或状态可以隐晦地映射最近的聊天内容，让用户感到亲切。`;
                } else {
                    chatHistoryContext = `
                    【【【架空世界观隔离铁律 (最高优先级)】】】
                    - **严禁**提及任何现代现实世界的聊天记录或设定。
                    - 你必须全身心投入角色在这个架空世界里的身份。`;
                }

                // A4. 组装好友专属情报
                characterContext = `
    【【【主播深度档案】】】
    - 真实身份: "${friend.name}"
    - 核心人设: "${friend.role}"
    - 关键观众(用户): "${persona.name}" (人设: ${persona.personality})
    ${chatHistoryContext}

    【【【续写人设铁律 (CRITICAL)】】】
    接下来的表演必须继续保持这个人设的说话语气、口癖和行为逻辑。严禁OOC。
    `;
            }
        } else {
            // --- B. 路人模式：简单设定 ---
            const wvId = liveSettings.recommendWorldviewId;
            const wv = liveWorldviews.find(w => w.id === wvId) || { content: "现代日常直播" };
            worldviewContent = wv.content;
            
            characterContext = `【主播设定】: 普通路人主播 "${liveData.name}"，保持当前风格即可。`;
        }

        // ============================================
        // 3. 通用参数与历史记录
        // ============================================

        // 全局提示词 & 规则
        let globalExtras = "";
        if (liveSettings.promptId) {
            const gp = livePrompts.find(p => p.id === liveSettings.promptId);
            if (gp) globalExtras += `\n【全局额外指令】: ${gp.content}`;
        }
        if (typeof xhsRules !== 'undefined' && xhsRules.length > 0) {
            globalExtras += `\n【平台规则】:\n${xhsRules.map(r => `- ${r.name}: ${r.description}`).join('\n')}`;
        }

        const durationToGen = liveSettings.duration || 60;
        const density = liveSettings.danmuDensity || 'normal';
        
        let danmuInstruction = "弹幕正常，每秒生成 1-3 条。";
        if (density === 'low') danmuInstruction = "弹幕较少，每秒生成 0-1 条。";
        else if (density === 'high') danmuInstruction = "弹幕刷屏，每秒生成 3-8 条。";

        // 提取直播历史记录 (最近300条，作为上下文)
        const lastTime = Math.max(...currentLiveScript.map(e => e.time));
        const contextText = currentLiveScript.slice(-300).map(e => {
            if (e.type === 'visual') return `[${e.time}秒] [画面]: ${e.content}`;
            return `[${e.time}秒] [弹幕] ${e.user}: ${e.content}`;
        }).join('\n');

        // ============================================
        // 4. 构建 Prompt
        // ============================================

        const prompt = `
    【任务】: 继续生成直播间脚本。

    【直播间信息】
    - 标题: "${liveData.title}"
    - 初始画面: "${liveData.description}"

    【当前世界观】: ${worldviewContent}
    ${globalExtras}

    ${characterContext}

    【完整直播历史 (上下文参考)】
    ${contextText}

    【本次生成要求】
    1.  **时间轴接续**: 上一段内容结束于第 **${lastTime}** 秒。请从第 **${lastTime + 1}** 秒开始，生成接下来的 **${durationToGen}** 秒内容。
    2.  **剧情连贯**: 必须紧接上一条[画面]的动作继续发展。如果上一条还在说话，这一条就继续说完。
    3.  **弹幕氛围**: ${danmuInstruction}
    4.  **【核心】**: 保持人设一致性，如果是好友，请继续保持那种熟络/亲密的微妙氛围。

    【【【禁止虚构用户互动 (最高优先级)】】】
    1.  **基于事实**：请仔细检查【完整直播历史】。如果历史记录的最后几秒里，用户（${isFriendRoom ? '用户' : '用户'}）**没有**发送弹幕，你就**绝对禁止**让主播对用户做出反应。
    2.  **严禁脑补**：不要描写“主播好像看到了你”、“对着你笑”。如果用户没说话，主播就当用户不存在，继续播自己的，或者回应NPC路人。

    【【【身份隔离铁律】】】
    **严禁**生成 "用户"、"我" 或 "你" 发送的弹幕。只生成其他 NPC 观众的弹幕。

    【【【真实网感 ID 指令】】】
    **严禁使用** “路人甲”、“观众A”。请根据上下文生成不重复的、有趣的真实风格网名。

    【输出格式铁律】
    返回纯净的 JSON 数组。\`time\` 字段必须基于 ${lastTime} 继续递增。

    【JSON示例】
    [
      { "time": ${lastTime + 1}, "type": "visual", "content": "..." },
      { "time": ${lastTime + 2}, "type": "danmu", "user": "路人A", "content": "..." }
    ]
    `;

        // ============================================
        // 5. 发送请求
        // ============================================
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
             const errText = await response.text();
             throw new Error(`API请求失败 (Status ${response.status}): ${errText}`);
        }
        
        const data = await response.json();
        const contentStr = data.choices[0].message.content;
        const jsonMatch = contentStr.match(/\[[\s\S]*\]/);
        
        if (jsonMatch) {
            const newScript = JSON.parse(jsonMatch[0]);
            
            // 合并数据
            currentLiveScript = [...currentLiveScript, ...newScript];
            liveData.savedScript = currentLiveScript;
            await saveData();

            // 播放新片段
            const newEndTime = Math.max(...newScript.map(e => e.time));
            startLivePlayback(newEndTime, lastTime + 1);
            
            // 这里的 Toast 会覆盖掉前面的“正在接收...”
            showToast(`成功续写 ${newScript.length} 条事件！`);
        } else {
            throw new Error("AI未返回有效的JSON格式，请重试。");
        }

    } catch (e) {
        console.error("重新生成失败:", e);
        
        // ★★★ 确保这里有移除提示的代码 ★★★
        const toast = document.getElementById('toast-notification');
        if(toast) {
            toast.classList.remove('show'); // 立即隐藏加载提示
            toast.style.opacity = '0';      // 确保视觉上也消失
        }
        
        // 然后再弹报错窗
        showAlert(`重试失败！\n\n【错误详情】:\n${e.message}`);
    } 
    // ★★★ 建议加上 finally 块作为双重保险 ★★★
    finally {
        // 如果成功了，上面的逻辑会弹出"成功续写"的新Toast覆盖掉旧的，所以这里只需确保没卡住
        const btn = document.getElementById('liveMoreMenu'); // 或者是你的操作按钮
        // 清理其他状态...
    }
}

/**
 * [V4 修改版] 重新生成：回滚 -> 续写播放 (Toast提示 + 报错弹窗)
 */
async function regenerateLiveStream() {
    toggleLiveMoreMenu();

    if (liveRoomInterval) {
        clearInterval(liveRoomInterval);
        liveRoomInterval = null;
    }

    if (!confirm("确定要删除上一段生成的内容并重试吗？")) return;

    const friendId = currentPreviewLiveId;
    let liveData = currentLiveRecommendations.find(l => l.id === friendId);
    if (!liveData) liveData = (currentLiveFollowingList || []).find(l => l.id === friendId);
    
    if (!liveData || !currentLiveScript) return;

    let isFriendRoom = false;
    if (liveData.isFriend || (liveData.friendId && friends.some(f => f.id === liveData.friendId))) {
        isFriendRoom = true;
    }

    // 1. 计算回滚点
    const durationPerBatch = liveSettings.duration || 60;
    const maxTime = Math.max(...currentLiveScript.map(e => e.time));
    const cutOffTime = maxTime - durationPerBatch;

    // --- 【修改点】使用 Toast 提示加载 ---
    showToast("正在重新生成，请稍候...", 60000);

    try {
        // 如果数据太少，就全部清空重来
        if (cutOffTime <= 0) {
            currentLiveScript = [];
            document.getElementById('liveVisualList').innerHTML = '';
            document.getElementById('liveDanmuContainer').innerHTML = '';
            
            // 分流调用完全重新生成
            if (isFriendRoom) {
                // 注意：这些生成函数内部一般不处理 loading 的显隐，
                // 如果它们报错，会抛出异常被下面的 catch 捕获
                await generateFriendLiveScript(liveData); 
            } else {
                await generateLiveStreamScript(liveData); 
            }
            
            // 如果成功执行到这里，说明生成完成。
            // 此时之前的 "正在重新生成..." Toast 可能还在显示。
            // 我们可以手动移除它，或者让 generate... 函数内部的 success toast 覆盖它。
            // 为了保险，这里可以移除：
            const t = document.getElementById('toast-notification');
            if(t) t.classList.remove('show');
            return;
        }

        // 2. 截断数据 (回滚模式)
        currentLiveScript = currentLiveScript.filter(e => e.time <= cutOffTime);
        liveData.savedScript = currentLiveScript;
        await saveData();

        // 3. 瞬间渲染剩下的旧数据
        renderFullLiveScript(currentLiveScript);

        // 4. 调用续写
        // continueLiveStream 内部会重新设置自己的 loading toast 和 error handling
        // 这里的 await 是为了保证顺序
        await continueLiveStream();

    } catch (e) {
        console.error("重新生成失败:", e);
        // --- 失败处理 ---
        const toast = document.getElementById('toast-notification');
        if(toast) toast.classList.remove('show');
        
        showAlert(`重试失败！\n\n【错误详情】:\n${e.message}`);
    }
}

// --- 直播画面设置相关函数 ---

function openLiveVisualSettings() {
    toggleLiveMoreMenu(); // 关闭底部菜单
    
    // 回显当前速度
    const slider = document.getElementById('liveSpeedSlider');
    const display = document.getElementById('liveSpeedDisplay');
    
    slider.value = currentLiveSpeed;
    display.textContent = currentLiveSpeed + 'x';
    
    document.getElementById('liveVisualSettingsModal').classList.add('show');
}

function closeLiveVisualSettings() {
    document.getElementById('liveVisualSettingsModal').classList.remove('show');
}

function updateLiveSpeedPreview(val) {
    document.getElementById('liveSpeedDisplay').textContent = val + 'x';
}

function saveLiveVisualSettings() {
    const newSpeed = parseFloat(document.getElementById('liveSpeedSlider').value);
    
    if (newSpeed !== currentLiveSpeed) {
        currentLiveSpeed = newSpeed;
        
        // 如果当前正在播放，需要重启定时器以应用新速度
        if (liveRoomInterval && currentLiveScript) {
            // 获取当前脚本的最大时间作为结束时间
            const maxTime = Math.max(...currentLiveScript.map(e => e.time));
            
            // 重新调用播放函数，它会清除旧定时器并用新速度启动
            // 注意：从当前的 livePlaybackIndex 继续播放
            startLivePlayback(maxTime + 1, livePlaybackIndex);
        }
        
        showToast(`倍速已调整为 ${currentLiveSpeed}x`);
    }
    
    closeLiveVisualSettings();
}

/**
 * [全新] 关注板块专用：好友角色直播生成函数
 * 特性：完美贴合人设、读取用户人设、智能判断是否读取聊天记录
 */
async function generateFriendLiveScript(liveData) {
    const friend = friends.find(f => f.id === liveData.friendId);
    if (!friend) return showAlert("好友数据丢失，无法生成。");

    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl) return showAlert("API未配置");

    // ================= 1. 读取基础配置 =================
    const duration = liveSettings.duration || 60;
    const density = liveSettings.danmuDensity || 'normal';
    
    // 弹幕密度指令
    let danmuInstruction = "弹幕正常，每秒生成 1-3 条。";
    if (density === 'low') danmuInstruction = "弹幕较少，每秒生成 0-1 条。";
    else if (density === 'high') danmuInstruction = "弹幕刷屏，每秒生成 3-8 条，氛围火爆。";

    // 全局提示词与规则
    let globalExtras = "";
    if (liveSettings.promptId) {
        const gp = livePrompts.find(p => p.id === liveSettings.promptId);
        if (gp) globalExtras += `\n【全局额外指令】: ${gp.content}`;
    }
    if (typeof xhsRules !== 'undefined' && xhsRules.length > 0) {
        globalExtras += `\n【平台规则】:\n${xhsRules.map(r => `- ${r.name}: ${r.description}`).join('\n')}`;
    }

    // ================= 2. 准备人设与关系 =================
    const personaId = friend.activeUserPersonaId || 'default_user';
    const persona = userPersonas.find(p => p.id === personaId) || userProfile;

    // ================= 3. 世界观与记忆逻辑 (核心需求) =================
    
    // 获取关注板块选定的世界观
    const worldviewId = liveSettings.followingWorldviewId;
    // 如果没选，或者选的是默认ID，则视为默认世界观
    const worldview = liveWorldviews.find(w => w.id === worldviewId) || { id: 'default', name: '默认 (现代日常)', content: "现代日常直播环境" };
    
    // 判断逻辑
    const isDefaultWorld = (!worldviewId || worldviewId === 'default' || worldview.name.includes("默认") || worldview.name.includes("日常"));

    let memoryContext = "";
    let worldInstruction = "";

    if (isDefaultWorld) {
        // --- 情况 A: 默认世界观 ---
        // 读取最近 50 条聊天记录
        const history = (chatHistories[friend.id] || []).slice(-50).map(m => 
            `${m.type === 'sent' ? persona.name : friend.name}: ${summarizeMessageContentForAI(m)}`
        ).join('\n');

        worldInstruction = `【当前世界观】: ${worldview.content} (贴近现实)`;
        memoryContext = `
【【【人际关系与记忆 (最高优先级)】】】
- **场景定义**: 这是现实生活的延伸。你和观众里的特定用户 "${persona.name}" 是熟人/好友/恋人关系。
- **最近聊天记忆**:
${history || "（近期无私聊，关系正常）"}
- **指令**: 在直播中，你的某些话语或状态可以隐晦地映射最近的聊天内容（例如私聊说饿了，直播就在吃东西），这会让用户感到亲切。
`;
    } else {
        // --- 情况 B: 架空世界观 ---
        // 不读取聊天记录，防止OOC
        worldInstruction = `【当前世界观】: **${worldview.name}**\n设定描述: ${worldview.content}`;
        memoryContext = `
【【【架空世界观隔离铁律 (最高优先级)】】】
- **严禁**提及任何现代现实世界的聊天记录或设定。
- 你必须全身心投入角色在这个特殊世界观里的身份（例如：如果是修仙世界，你就是修仙者，不认识什么手机QQ）。
- 你与用户 "${persona.name}" 的关系应基于这个架空世界的设定重新构建（例如：师徒、盟友、敌对）。
`;
    }

    // ================= 4. 构建 Prompt =================
    const prompt = `
【任务】: 你是角色 "${friend.name}"。请生成一段 **${duration}秒** 的直播脚本。

【主播档案】
- 姓名: ${friend.name}
- **核心人设**: ${friend.role}
- 正在观看的关键用户: "${persona.name}" (人设: ${persona.personality})

${worldInstruction}
${memoryContext}
${globalExtras}

【生成要求】
1.  **完全贴合人设**: 直播风格、说话语气、做的事情必须严格符合 "${friend.role}"。
2.  **画面描述 (visual)**: 以**第三人称**描写主播的动作神态语言。要细腻、有代入感。每隔 5-10 秒更新一次画面。
3.  **弹幕 (danmu)**: 
    - ${danmuInstruction}
    

【【【禁止虚构用户互动 (Anti-Hallucination)】】】
1.  **严禁虚空互动**：用户当前**没有**发送任何弹幕！
2.  **绝对禁止**描写针对用户的反应，除非你生成了NPC弹幕并让主播回应那个NPC。
3.  **专注直播内容**：主播应该专注在自己正在做的事情上，或者回应**你自己生成的NPC路人弹幕**。

【【【直播分寸感 (Live Etiquette)】】】
1.  **公开场合**：这是面向全网的直播，不是私密视频通话！
2.  **拒绝私密话题**：严禁说出只有你们两个人知道的秘密、过于露骨的情话或不适合公开说的隐私。
3.  **言行得体**：保持主播的职业素养（或人设素养），不要像发疯一样什么都说。

【【【身份隔离铁律 (绝对禁止)】】】
你**严禁生成**发送者为 "${persona.name}"、"我"、"用户" 或 "你" 的弹幕。用户的发言权在用户自己手里，AI不得代劳。

【【【真实网感 ID 指令】】】
**严禁使用** “路人甲”、“观众A”、“网友1” 这种虚假代号！
**必须生成** 具有真实网感的ID，例如：
- 风格多样：momo、AAA建材王哥、纯爱战士、xx不吃香菜、一只大居居、用户738291、小狗骑士、每天都在发疯。
- 必须符合当前世界观背景。

【【【直播状态铁律】】】
1. **进行时态**: 这是直播的中间片段，不要写开场白或结束语。
2. **切片感**: 脚本最后一条必须是动作正在进行中。

【输出格式铁律】:
必须返回一个纯净的 JSON 数组。
格式: 
[
  { "time": 0, "type": "visual", "content": "..." },
  { "time": 1, "type": "danmu", "user": "路人A", "content": "..." },
  { "time": 3, "type": "danmu", "user": "${persona.name}", "content": "..." },
  ...
]
`;

    // ================= 5. API 请求 =================
    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: parseFloat(settings.apiTemperature) || 0.9
            })
        });

        const data = await response.json();
        const jsonMatch = data.choices[0].message.content.match(/\[[\s\S]*\]/);
        
        if (!jsonMatch) throw new Error("JSON解析失败");
        
        const script = JSON.parse(jsonMatch[0]);
        currentLiveScript = script;
        currentLiveScript.sort((a, b) => a.time - b.time);

        // 持久化
        liveData.savedScript = currentLiveScript; 
        await saveData(); 

        // 开始播放
        startLivePlayback(duration);

    } catch (e) {
        console.error("好友直播生成失败", e);
        const visualList = document.getElementById('liveVisualList');
        if(visualList) visualList.innerHTML = `<div class="live-visual-bubble">连接断开... ${e.message}</div>`;
    }
}

// --- 直播App 个人资料编辑功能 ---

// 1. 处理头像上传 (优化版：立即刷新)
async function handleLiveAvatarUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    try {
        // 压缩图片
        const compressedDataUrl = await compressImage(file, { quality: 0.8, maxWidth: 300 });
        
        // 1. 先更新内存中的变量
        liveUserProfile.avatarImage = compressedDataUrl;
        
        // 2. 【核心修改】立即刷新界面！不要等保存！
        // 这样用户就能马上看到头像变了
        updateLiveProfile();
        
        // 3. 提示用户
        showToast('直播头像已更新');
        
        // 4. 最后在后台默默保存到数据库 (不阻塞界面)
        await saveData();
        
    } catch (error) {
        console.error("头像处理失败:", error);
        showAlert("头像上传失败，请重试。");
    }
    
    // 清空 input 允许重复上传同一张
    event.target.value = '';
}

// 2. 编辑昵称
function editLiveName() {
    // 使用现有的通用输入弹窗
    openNameInputModal("修改直播昵称", async (newName) => {
        if (!newName || !newName.trim()) return;
        
        liveUserProfile.name = newName.trim();
        await saveData();
        updateLiveProfile();
        showToast("昵称已更新");
    });
}

// 3. 编辑ID
function editLiveId() {
    openNameInputModal("修改直播ID (数字/字母)", async (newId) => {
        if (!newId || !newId.trim()) return;
        
        liveUserProfile.id = newId.trim();
        await saveData();
        updateLiveProfile();
        showToast("ID已更新");
    });
}

/**
 * [新增] 用户发送直播弹幕
 */
async function sendLiveDanmu() {
    const input = document.getElementById('liveUserDanmuInput');
    const content = input.value.trim();
    if (!content) return;

    // 1. 获取当前直播间信息
    const liveId = currentPreviewLiveId; // 当前直播ID
    // 尝试从推荐或关注列表找到数据
    let liveData = currentLiveRecommendations.find(l => l.id === liveId);
    if (!liveData) liveData = (currentLiveFollowingList || []).find(l => l.id === liveId);
    
    if (!liveData) return showToast("直播间数据异常");

    // 2. 立即上屏 (用户体验优化)
    const danmuContainer = document.getElementById('liveDanmuContainer');
    const danmuItem = document.createElement('div');
    danmuItem.className = 'live-danmu-item';
    // 用户弹幕显示为金色/特殊颜色，名字使用直播APP里的网名
    const userName = liveUserProfile.name || "我";
    
    danmuItem.innerHTML = `<span class="danmu-user" style="color:#FFD700; font-weight:bold;">${userName}：</span><span class="danmu-content" style="color:#fff;">${content}</span>`;
    
    danmuContainer.appendChild(danmuItem);
    danmuContainer.scrollTop = danmuContainer.scrollHeight;
    
    // 清空输入框
    input.value = '';

    // 3. 将用户发言记录到当前脚本历史中 (供后续AI参考)
    // 使用当前播放时间
    const currentTime = Math.floor(livePlaybackIndex) || 0;
    if (currentLiveScript) {
        currentLiveScript.push({
            time: currentTime,
            type: 'danmu',
            user: userName,
            content: content,
            isUser: true // 标记这是用户发的
        });
    }

    // 4. 触发 AI 反应 (核心逻辑)
    await triggerLiveInteraction(liveData, content, currentTime);
}

/**
 * [V7 - 终极修复版] 触发直播间互动
 * 修复：强制重排时间轴，解决AI生成的时间戳堆积导致播放过快的问题
 */
async function triggerLiveInteraction(liveData, userContent, currentTime) {
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey) {
        return showAlert("请先配置API信息");
    }

    // 防止重复点击的锁
    if (document.getElementById('interaction-loading-toast')) return;

    // --- 1. 获取参数 ---
    const customTemp = parseFloat(settings.apiTemperature) || 0.9;
    // 随机时长 (40-90秒)
    const randomDuration = Math.floor(Math.random() * (90 - 40 + 1)) + 40;

    // --- 2. 停止当前播放 ---
    if (liveRoomInterval) {
        clearInterval(liveRoomInterval);
        liveRoomInterval = null;
    }
    
    // --- 3. UI 反馈 (底部Toast) ---
    const loadingToast = document.createElement('div');
    loadingToast.id = 'interaction-loading-toast';
    loadingToast.style.cssText = 'position:fixed; bottom:120px; left:50%; transform:translateX(-50%); background:rgba(0,0,0,0.85); color:white; padding:12px 24px; border-radius:30px; z-index:9999; display:flex; align-items:center; gap:10px; font-size:14px; box-shadow: 0 4px 15px rgba(0,0,0,0.4); pointer-events: none; backdrop-filter: blur(5px);';
    loadingToast.innerHTML = '<i class="ri-loader-4-line fa-spin" style="font-size: 18px;"></i> <span>主播正在反应中...</span>';
    document.body.appendChild(loadingToast);

    try {
        // ==========================================
        // 4. 上下文构建
        // ==========================================
        
        const isFriendRoom = !!liveData.friendId;
        const worldviewId = isFriendRoom 
            ? (liveSettings.followingWorldviewId || 'default')
            : (liveSettings.recommendWorldviewId || 'default');

        const worldview = liveWorldviews.find(w => w.id === worldviewId) || { content: "现代日常直播环境" };
        const worldviewContext = `【当前直播世界观】: ${worldview.content}`;

        let globalPromptContent = "";
        if (liveSettings.promptId) {
            const gp = livePrompts.find(p => p.id === liveSettings.promptId);
            if (gp) globalPromptContent = `【全局额外指令】: ${gp.content}`;
        }
        
        let rulesContext = ""; 
        if (typeof xhsRules !== 'undefined' && xhsRules.length > 0) {
            rulesContext = `【平台规则】:\n${xhsRules.map(r => `- ${r.name}: ${r.description}`).join('\n')}`;
        }

        // ==========================================
        // 5. 人际关系与记忆
        // ==========================================
        
        let relationContext = "";
        let chatHistoryContext = "";
        let reactionProbability = 20; 

        if (isFriendRoom) {
            const friend = friends.find(f => f.id === liveData.friendId);
            if (friend) {
                const personaId = friend.activeUserPersonaId || 'default_user';
                const persona = userPersonas.find(p => p.id === personaId) || userProfile;
                
                reactionProbability = 90;
                const isDefaultWorld = (!worldviewId || worldviewId === 'default' || worldview.name.includes("默认") || worldview.name.includes("日常"));

                if (isDefaultWorld) {
                    const history = (chatHistories[friend.id] || []).slice(-30).map(m => 
                        `${m.type === 'sent' ? persona.name : friend.name}: ${summarizeMessageContentForAI(m)}`
                    ).join(' | ');

                    chatHistoryContext = `
                    【【【私聊记忆植入 (最高优先级)】】】
                    - **关系**: 你们是熟人/好友/恋人。
                    - **最近私聊话题**: ${history || "暂无近期私聊"}
                    - **指令**: 主播的反应必须结合这些私聊记忆。如果用户弹幕提到了私聊梗，主播必须秒懂并回应。
                    `;
                } else {
                    chatHistoryContext = `
                    【【【架空世界观隔离】】】
                    虽然发送弹幕的是你的朋友，但由于当前处于【${worldview.name}】架空世界，请不要提及现实世界的私聊内容。
                    `;
                }

                relationContext = `
                【主播身份】: "${friend.name}" (人设: ${friend.role})
                【弹幕发送者】: "${liveUserProfile.name}" (真实身份: 你的好友 "${persona.name}")
                ${chatHistoryContext}
                `;
            }
        } else {
            relationContext = `
            【主播身份】: 路人主播 "${liveData.name}"。
            【弹幕发送者】: "${liveUserProfile.name}" (一名普通观众)。
            `;
        }

        // ==========================================
        // 6. 读取直播历史
        // ==========================================
        const historyScript = (currentLiveScript || []).filter(e => e.time <= currentTime).slice(-100);
        const liveStreamContext = historyScript.map(e => {
            if (e.type === 'visual') return `[画面]: ${e.content}`;
            return `[弹幕] ${e.user}: ${e.content}`;
        }).join('\n');
        
        // ==========================================
        // 7. 构建 Prompt
        // ==========================================
        const prompt = `
【任务】: 你正在进行一场直播。刚刚有一位观众发送了一条**关键弹幕**，你需要基于【世界观】、【记忆】和【之前的直播流】，生成接下来的 **${randomDuration}秒** 直播脚本。

${worldviewContext}
${globalPromptContent}
${rulesContext}

${relationContext}

【【【直播间前情提要 (上下文)】】】
${liveStreamContext || "(直播刚开始)"}

【【【触发事件】】】
**观众 "${liveUserProfile.name}" 发送弹幕说**: "${userContent}"

【生成要求】
1.  **主播反应 (Visual)**: 
    -   概率：${reactionProbability}% 回应。
    -   如果回应：请描写主播看到弹幕后的神态、动作和说的话。
    -   如果不回应：描写主播继续做自己的事，或者被其他海量弹幕淹没。
    -   **必须紧接**【直播间前情提要】里的最后一个动作继续发展。

2.  **弹幕氛围 (Danmu)**: 
    -   **必须火爆**: 你的直播间人气很高！生成大量路人弹幕。
    -   **路人反应**: 路人观众应该对 "${userContent}" 做出反应（复读、嘲笑、询问等）。

3.  **时间轴**: 本次生成内容对应的时间长度为 **${randomDuration}秒**。请确保事件丰富，不要只生成几秒钟的内容。

【输出格式铁律】
返回纯净的 JSON 数组 \`[]\`。**请只提供事件对象，不要关心具体的 time 字段数值，只需保证事件发生的先后顺序即可，我会为你自动分配时间。**
示例: 
[
  { "type": "visual", "content": "主播看到弹幕愣了一下，笑着说..." },
  { "type": "danmu", "user": "路人A", "content": "哈哈哈" },
  { "type": "visual", "content": "主播拿起水杯喝了一口..." },
  ...
]
`;

        // ==========================================
        // 8. 调用 API
        // ==========================================
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: customTemp
            })
        });

        if (!response.ok) throw new Error(`API请求失败: ${response.status}`);

        const data = await response.json();
        const contentStr = data.choices[0].message.content;
        const jsonMatch = contentStr.match(/\[[\s\S]*\]/);
        
        if (!jsonMatch) throw new Error("JSON解析失败，AI未返回有效的数组格式。");
        
        let newEvents = JSON.parse(jsonMatch[0]);

        // ==========================================
        // 9. 【核心修复】时间轴重排算法 (Time Redistribution)
        // ==========================================
        // 无论AI返回的 time 是多少（或者没有time），我们都强制重写
        // 将所有事件均匀分布在 randomDuration (例如60秒) 内
        
        const startTime = currentTime + 1;
        const totalEvents = newEvents.length;
        
        if (totalEvents > 0) {
            newEvents = newEvents.map((event, index) => {
                // 计算该事件应该在第几秒
                // 算法：起始时间 + (当前索引 / 总数) * 总时长
                // 这样事件就会从 startTime 均匀铺满到 startTime + duration
                const offset = Math.floor((index / totalEvents) * randomDuration);
                return {
                    ...event,
                    time: startTime + offset
                };
            });
        }

        // ==========================================
        // 10. 合并数据并播放
        // ==========================================

        // 保留旧脚本中 current time 之前的部分
        const prevScript = (currentLiveScript || []).filter(e => e.time <= currentTime);
        // 拼接新生成的脚本
        currentLiveScript = [...prevScript, ...newEvents];
        
        // 更新缓存
        liveData.savedScript = currentLiveScript;
        await saveData();

        // 重新开始播放 (从下一秒开始)
        // 使用新脚本的最大时间作为结束时间，确保播放完整
        const newEndTime = Math.max(...newEvents.map(e => e.time), currentTime + randomDuration);
        
        // 再次确保停止旧的（双重保险）
        if (liveRoomInterval) clearInterval(liveRoomInterval);
        
        // 立即开始播放
        startLivePlayback(newEndTime, currentTime + 1);

    } catch (e) {
        console.error("互动生成失败", e);
        showAlert(`互动生成失败！\n\n原因: ${e.message}\n\n我们将尝试继续播放旧内容。`);
        
        // 恢复播放旧脚本 (防止画面卡死)
        if (currentLiveScript) {
             const maxTime = Math.max(...currentLiveScript.map(e => e.time));
             if (maxTime > currentTime) {
                 startLivePlayback(maxTime, currentTime + 1);
             }
        }
    } finally {
        // ==========================================
        // 11. 清理加载 UI
        // ==========================================
        if (loadingToast && loadingToast.parentNode) {
            loadingToast.parentNode.removeChild(loadingToast);
        }
    }
}

// --- 总结提示词管理功能 ---

// 1. 打开选择列表
function openSummaryPromptList() {
    renderSummaryPromptList();
    document.getElementById('summaryPromptSelectModal').classList.add('show');
}

// 2. 渲染列表
function renderSummaryPromptList() {
    const container = document.getElementById('summaryPromptList');
    container.innerHTML = '';

    // "无 (默认)" 选项
    const noItem = document.createElement('div');
    noItem.className = 'opening-statement-item';
    noItem.innerHTML = '<span style="flex-grow:1;">无 (默认)</span>';
    // 如果当前选中的是 null，显示高亮（可选）
    if (!summaryGlobalSettings.selectedPromptId) noItem.style.background = '#f0f0f0';
    
    noItem.onclick = () => selectSummaryPrompt(null);
    container.appendChild(noItem);

    // 用户自定义选项
    summaryPrompts.forEach(item => {
        const div = document.createElement('div');
        div.className = 'opening-statement-item';
        // 如果被选中，高亮
        if (item.id === summaryGlobalSettings.selectedPromptId) div.style.background = '#f0f0f0';
        
        div.innerHTML = `
            <span onclick="selectSummaryPrompt('${item.id}')" style="flex-grow: 1;">${item.title}</span>
            <div class="item-actions">
                <span class="edit-btn" onclick="openEditSummaryPromptModal('${item.id}'); event.stopPropagation();">✎</span>
                <span class="delete-btn" onclick="deleteSummaryPrompt(event, '${item.id}')">✕</span>
            </div>
        `;
        container.appendChild(div);
    });
}

// 3. 选中提示词
async function selectSummaryPrompt(id) {
    summaryGlobalSettings.selectedPromptId = id;
    await saveData(); // 保存全局设置
    updateCurrentSummaryPromptDisplay(); // 更新UI显示
    document.getElementById('summaryPromptSelectModal').classList.remove('show');
}

// 4. 更新手动总结弹窗里的显示文字
function updateCurrentSummaryPromptDisplay() {
    const display = document.getElementById('currentSummaryPromptDisplay');
    if (!display) return; // 防止报错

    if (summaryGlobalSettings.selectedPromptId) {
        const selected = summaryPrompts.find(item => item.id === summaryGlobalSettings.selectedPromptId);
        display.textContent = selected ? selected.title : '无 (默认)';
    } else {
        display.textContent = '无 (默认)';
    }
}

// 5. 打开编辑/新建弹窗
function openEditSummaryPromptModal(id) {
    currentEditingSummaryPromptId = id;
    const title = document.getElementById('summaryPromptEditTitle');
    const titleInput = document.getElementById('summaryPromptTitleInput');
    const contentInput = document.getElementById('summaryPromptContentInput');

    if (id) {
        const item = summaryPrompts.find(i => i.id === id);
        title.textContent = '编辑提示词';
        titleInput.value = item.title;
        contentInput.value = item.content;
    } else {
        title.textContent = '新建提示词';
        titleInput.value = '';
        contentInput.value = '';
    }
    document.getElementById('summaryPromptEditModal').classList.add('show');
}

// 6. 保存提示词
