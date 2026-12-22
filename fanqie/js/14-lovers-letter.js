async function checkAutoLoveLetters() {
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;

    for (const friend of friends) {
        // 跳过非情侣或未设置
        if (!friend.isLover || !friend.letterSettings || !friend.letterSettings.autoWrite) continue;

        const lastTime = friend.letterSettings.lastGeneratedTime || 0;
        const freqDays = friend.letterSettings.frequencyDays || 7;
        
        // 检查时间间隔
        if (now - lastTime > freqDays * oneDay) {
            // 只有当24小时内有过互动时才生成，避免死号诈尸
            const lastMsgTime = friend.lastMessageTimestamp ? new Date(friend.lastMessageTimestamp).getTime() : 0;
            if (now - lastMsgTime < oneDay) {
                console.log(`[情书系统] 正在为 ${friend.name} 自动生成情书...`);
                await generateAiLoveLetter(friend);
            }
        }
    }
}

/**
 * [修改版] 渲染情书时间轴列表 (支持长按多选删除)
 */
async function renderLetterList() {
    const container = document.getElementById('letterTimelineList');
    container.innerHTML = '';
    
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;

    const letters = friend.loversLettersList || []; 

    if (letters.length === 0) {
        container.innerHTML = '<div style="text-align:center; padding:50px; color:#999;">这里还是一片荒原<br>点击右上角 + 号让TA写信吧</div>';
        return;
    }

    const fontResult = await getOrAssignCharacterFont(friend);
    let fontStyleStr = '';
    let fontClassStr = 'font-mashanzheng'; 

    if (typeof fontResult === 'object' && fontResult.isCustom) {
        fontStyleStr = `font-family: '${fontResult.fontFamily}', sans-serif;`;
    } else if (typeof fontResult === 'string') {
        fontClassStr = fontResult; 
    } else {
        fontClassStr = 'font-mashanzheng';
    }

    const defaultCoverTexts = ["亲启", "To You", "看这封！", "For You", "小秘密", "给笨蛋", "展信佳", "❤", "Miss You"];

    letters.forEach(letter => {
        const dotColor = letter.isRead === false ? '#ff4d4d' : '#ff69b4';
        const coverText = letter.coverText || defaultCoverTexts[Math.floor(Math.random() * defaultCoverTexts.length)];

        if (!letter.styleConfig) {
            letter.styleConfig = {
                top: (30 + Math.random() * 40).toFixed(1),
                left: (20 + Math.random() * 40).toFixed(1),
                rotate: Math.floor((Math.random() * 40) - 20),
                isVertical: Math.random() < 0.2
            };
        }

        const { top, left, rotate, isVertical } = letter.styleConfig;
        const writingMode = isVertical ? 'writing-mode: vertical-rl;' : '';

        const randomStyle = `
            top: ${top}%; 
            left: ${left}%; 
            transform: rotate(${rotate}deg); 
            ${writingMode}
            ${fontStyleStr}
        `;

        let myTagHtml = '';
        if (letter.isUserWritten) {
            myTagHtml = `<div class="my-letter-tag">我写的</div>`;
        }

        // 核心修改：增加选中状态判断
        const isSelected = isLoversMultiSelect && loversSelectionType === 'letter' && selectedLoversItemIds.has(letter.id);
        const selectedClass = isSelected ? 'selected' : '';

        const item = document.createElement('div');
        item.className = 'timeline-item';
        item.innerHTML = `
                <div class="timeline-dot" style="background: ${dotColor}"></div>
                <div class="timeline-date">${letter.year}<span>${letter.monthDay}</span></div>
                <div class="timeline-content">
                    <div class="mini-envelope-wrapper ${selectedClass}" 
                         data-id="${letter.id}"
                         style="transition: transform 0.2s;">
                        <div class="envelope-structure">
                            <div class="env-back"></div>
                            <div class="env-body"></div>
                            ${myTagHtml} 
                            <div class="env-cover-text ${fontClassStr}" style="${randomStyle}">
                                ${coverText}
                            </div>
                            <div class="env-flap"></div>
                            <div class="env-seal"></div>
                        </div>
                        <div style="text-align:center; font-size:12px; color:#999; margin-top:5px;">
                            ${letter.title}
                        </div>
                    </div>
                </div>`;
        
        // 绑定事件
        const wrapper = item.querySelector('.mini-envelope-wrapper');
        
        // 1. 触摸开始 (长按检测)
        wrapper.addEventListener('touchstart', (e) => handleLoversItemTouchStart(e, letter.id, 'letter'), {passive: true});
        
        // 2. 触摸结束 (取消长按)
        wrapper.addEventListener('touchend', handleLoversItemTouchEnd);
        wrapper.addEventListener('touchmove', handleLoversItemTouchEnd);

        // 3. 点击事件 (分流：正常打开 或 切换选中)
        wrapper.addEventListener('click', (e) => {
            if (isLoversMultiSelect && loversSelectionType === 'letter') {
                toggleLoversItemSelection(letter.id);
            } else {
                animateAndOpenLetter(e, letter.id);
            }
        });

        container.appendChild(item);
    });
}

// 替换旧的同名函数
function openLetterWriteModal() {
    // 清空输入框
    document.getElementById('userLetterTitle').value = '';
    document.getElementById('userLetterContent').value = '';
    setActivePage('loversWriteLetterScreen');
}

function backToLetterList() {
    setActivePage('loversLetterListScreen');
    // 刷新列表以显示新信件
    renderLetterList();
}

async function submitUserLetter() {
    const title = document.getElementById('userLetterTitle').value.trim();
    const content = document.getElementById('userLetterContent').value.trim();
    const friend = friends.find(f => f.id === currentLoversFriendId);

    if (!friend) return;
    if (!title || !content) return showAlert("标题和内容不能为空");

    // 1. 格式化内容（将换行转为段落，保持排版美观）
    const formattedContent = content.split('\n').map(line => `<p>${line}</p>`).join('');

    // 2. 创建信件对象
    const newLetter = {
        id: Date.now(), // 使用时间戳作为ID
        year: new Date().getFullYear(),
        monthDay: `${new Date().getMonth() + 1}.${new Date().getDate()}`,
        date: new Date().toLocaleDateString(),
        title: title,
        coverText: "致亲爱的", // 用户写的信统一封面语
        content: formattedContent,
        signature: userProfile.name, // 落款是你
        isRead: true, // 自己写的默认已读
        isUserWritten: true, // 【关键标记】这是用户写的
        comments: [], // 初始化评论区
        
        // 生成随机位置
        styleConfig: {
            top: (30 + Math.random() * 40).toFixed(1),
            left: (20 + Math.random() * 40).toFixed(1),
            rotate: Math.floor((Math.random() * 40) - 20),
            isVertical: Math.random() < 0.2
        }
    };

    // 3. 保存
    if (!friend.loversLettersList) friend.loversLettersList = [];
    friend.loversLettersList.unshift(newLetter);
    await saveData();

broadcastUserActivity('letter', {
        title: title,
        content: content // 把用户输入的正文传进去
    }, friend.id);

    // 4. 反馈并返回
    showToast("情书已寄出！");
    backToLetterList();
}

// ==========================================
//  [升级版] 智能字体分配系统 (7种风格)
// ==========================================

/**
 * [修改版] 获取角色字体
 * 逻辑优先级：自定义 > 指定库字体 > 已锁定的随机字体 > 重新分析人设分配
 */
async function getOrAssignCharacterFont(friend) {
    const settings = friend.letterSettings || {};
    const fontType = settings.fontType || 'auto';

    // 1. 情况一：用户选择了自定义字体 (URL)
    if (fontType === 'custom' && settings.customFontUrl) {
        // 创建一个临时的 FontFace
        const fontName = `CustomFont_${friend.id}`;
        const fontFace = new FontFace(fontName, `url(${settings.customFontUrl})`);
        
        try {
            await fontFace.load();
            document.fonts.add(fontFace);
            // 我们通过设置内联样式来实现，所以这里返回一个特殊标记
            return { isCustom: true, fontFamily: fontName };
        } catch (e) {
            console.error("自定义字体加载失败，回退到默认", e);
            // 加载失败，回退到自动逻辑
        }
    }

    // 2. 情况二：用户选择了特定的库字体
    if (fontType !== 'auto' && fontType !== 'custom') {
        // 直接返回用户选的那个 class 类名 (例如 'font-mashanzheng')
        return fontType;
    }

    // 3. 情况三：用户选择了“智能/随机分配” (原逻辑)
    if (friend.fixedFont) {
        return friend.fixedFont;
    }

    // --- 原有的人设分析逻辑 ---
    const role = (friend.role || "").toLowerCase() + (friend.name || "").toLowerCase();
    let assignedFont = ''; 

    if (role.match(/可爱|萌|软|甜|活泼|元气|猫|妹|笨|奶|乖|lo|少妇|单纯|哈|笑/)) {
        assignedFont = 'font-zcoolkuaile';
    } else if (role.match(/霸道|总|王|皇|将|神|尊|狠|厉|强|攻|古|仙|侠|魔|武|豪/)) {
        assignedFont = 'font-zhimangxing';
    } else if (role.match(/洒|随|浪|叔|艺|风流|散|漫|自由|痞|坏|油|滑/)) {
        assignedFont = 'font-longcang';
    } else if (role.match(/温|柔|雅|静|姐|妈|妻|淑|善|暖|愈|光|仙女/)) {
        assignedFont = 'font-xiaowei';
    } else if (role.match(/冷|酷|静|理|智|学|师|律|精|英|禁|欲|机|冰|淡|默/)) {
        assignedFont = 'font-notoserif';
    } else {
        const allFonts = ['font-mashanzheng', 'font-zhimangxing', 'font-longcang', 'font-zcoolkuaile', 'font-xiaowei', 'font-notoserif'];
        assignedFont = allFonts[Math.floor(Math.random() * allFonts.length)];
    }

    // 永久保存随机结果
    friend.fixedFont = assignedFont;
    await saveData(); 

    return assignedFont;
}

/**
 * [修改版] 打开信件动画 + 渲染留言区
 */
async function animateAndOpenLetter(event, letterId) {
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;
    
    const letters = friend.loversLettersList || [];
    const letter = letters.find(l => l.id === letterId); 
    if(!letter) return;

    currentViewingLetterId = letterId; // 记录ID

    // 1. 标记已读并保存
    if (letter.isRead === false) {
        letter.isRead = true;
        saveData();
    }

    // 2. 填充信件正文
    document.getElementById('letter-title-display').innerText = letter.title;
    const bodyDisplay = document.getElementById('letter-body-display');
    
    // --- 渲染正文 + 落款 ---
    let htmlContent = `${letter.content}<div class="paper-signature"><p>${letter.signature || friend.name}</p></div>`;

    // --- 【核心新增】渲染留言区 ---
    // 确保 letter.comments 数组存在
    if (!letter.comments) letter.comments = [];

    htmlContent += `
        <div class="letter-comments-section">
            <div class="letter-comments-title">—— 回信 / 留言 ——</div>
            
            <div id="letter-comments-list-${letter.id}" class="letter-comment-list">
                ${renderLetterCommentsHTML(letter.comments, friend.name)}
            </div>

            <div class="letter-reply-box">
                <textarea id="letter-reply-input" class="letter-reply-input" placeholder="给TA写个便签回复..." rows="1"></textarea>
                <button class="letter-reply-btn" onclick="submitLetterComment()">留言</button>
            </div>
        </div>
    `;

    bodyDisplay.innerHTML = htmlContent;

   // 3. 【核心】应用字体
    const parentEl = bodyDisplay.parentElement; // 获取 .paper-content 容器

    // 3.0 定义字体类名与 CSS font-family 的映射表
    const fontMap = {
        'font-mashanzheng': "'Ma Shan Zheng', cursive",
        'font-zhimangxing': "'Zhi Mang Xing', cursive",
        'font-longcang': "'Long Cang', cursive",
        'font-liujianmaocao': "'Liu Jian Mao Cao', cursive",
        'font-zcoolkuaile': "'ZCOOL KuaiLe', cursive",
        'font-xiaowei': "'ZCOOL XiaoWei', serif",
        'font-notoserif': "'Noto Serif SC', serif"
    };

    // 3.1 获取 AI 的字体设置
    const fontResult = await getOrAssignCharacterFont(friend);
    let aiFontFamily = '';

    // 计算出具体的 font-family 字符串
    if (typeof fontResult === 'object' && fontResult.isCustom) {
        aiFontFamily = `'${fontResult.fontFamily}', sans-serif`;
    } else if (typeof fontResult === 'string') {
        aiFontFamily = fontMap[fontResult] || "'Ma Shan Zheng', cursive";
    } else {
        aiFontFamily = "'Ma Shan Zheng', cursive"; // 默认
    }

    // 3.2 【关键步骤】将 AI 字体存入 CSS 变量，供留言区使用
    parentEl.style.setProperty('--ai-letter-font', aiFontFamily);

    // 3.3 清理旧样式
    parentEl.classList.remove(...Object.keys(fontMap)); // 移除所有预设类
    parentEl.style.fontFamily = '';

    // 3.4 设置正文（信纸内容）的字体
    if (letter.isUserWritten) {
        // 如果是我写的：正文用系统字体
        parentEl.style.fontFamily = 'var(--font-family)';
    } else {
        // 如果是AI写的：正文用AI手写字体
        parentEl.style.fontFamily = aiFontFamily;
    }

    // 4. 执行动画 (保持原有逻辑)
    const rect = event && event.currentTarget 
        ? event.currentTarget.getBoundingClientRect() 
        : { top: window.innerHeight/2, left: window.innerWidth/2 };

    const bigEnvelope = document.getElementById('anim-envelope');
    const readView = document.getElementById('read-view');

    bigEnvelope.classList.remove('open', 'fade-out', 'center-stage');
    readView.classList.remove('active');
    
    bigEnvelope.style.top = rect.top + 'px';
    bigEnvelope.style.left = rect.left + 'px';
    bigEnvelope.style.transform = 'scale(0.85)'; 
    bigEnvelope.style.transformOrigin = 'top left'; 
    bigEnvelope.style.margin = '0'; 

    setActivePage('loversLetterAnimationScreen');
    
    void bigEnvelope.offsetWidth;
    bigEnvelope.classList.add('center-stage');
    
    setTimeout(() => {
        bigEnvelope.classList.add('open');
        setTimeout(() => {
            bigEnvelope.classList.add('fade-out'); 
            readView.classList.add('active');      
            if (letter.isUserWritten && (!letter.comments || letter.comments.length === 0)) {
            triggerAiReadUserLetter(friend, letter);
        }
        }, 1400);
    }, 800);
}

/**
 * [辅助函数] 生成留言列表的 HTML
 */
function renderLetterCommentsHTML(comments, charName) {
    if (!comments || comments.length === 0) return '';
    
    return comments.map(c => {
        const isUser = c.role === 'user';
        const name = isUser ? '我' : charName;
        const className = isUser ? 'user' : 'ai';
        
        return `
            <div class="letter-comment-item ${className}">
                <div class="lc-name">${name}</div>
                <div class="lc-bubble">${c.content}</div>
            </div>
        `;
    }).join('');
}

/**
 * [新增] 重置当前角色的字体分配
 * 点击后清除 fixedFont 字段，这样下次打开信件时 getOrAssignCharacterFont 就会重新计算/随机
 */
async function resetCharacterFont() {
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;

    // 核心逻辑：清空已固定的字体
    friend.fixedFont = null;
    
    await saveData(); // 保存更改到数据库
    
    showToast("字体已重置！下次阅读时将重新分配。");
}

function toggleLetterCustomFontInput(value) {
    const input = document.getElementById('letterCustomFontUrlInput');
    input.style.display = value === 'custom' ? 'block' : 'none';
}

// =========================================
// START: 情书留言与AI互动逻辑
// =========================================

/**
 * 用户提交情书留言
 */
async function submitLetterComment() {
    const input = document.getElementById('letter-reply-input');
    const content = input.value.trim();
    if (!content) return;
    if (!currentViewingLetterId) return;

    // 1. 获取当前情侣和信件数据
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;
    const letter = friend.loversLettersList.find(l => l.id === currentViewingLetterId);
    if (!letter) return;

    // 2. 构建用户留言对象
    const newComment = {
        role: 'user',
        content: content,
        timestamp: new Date().toISOString()
    };

    if (!letter.comments) letter.comments = [];
    letter.comments.push(newComment);

    // 3. 立即更新 UI
    const listContainer = document.getElementById(`letter-comments-list-${letter.id}`);
    if (listContainer) {
        // 追加 HTML 而不是重绘整个列表，保持滚动位置
        const html = `
            <div class="letter-comment-item user">
                <div class="lc-name">我</div>
                <div class="lc-bubble">${content}</div>
            </div>
        `;
        listContainer.insertAdjacentHTML('beforeend', html);
        // 滚动到底部
        // 注意：因为是在信纸内部滚动，我们不需要scrollBy，浏览器会自动处理大部分
    }
    input.value = '';

    // 4. 保存数据
    await saveData();

    // 5. 触发 AI 回复
    triggerAiLetterReply(friend, letter, content);
}

/**
 * 触发 AI 对情书留言的回复
 * @param {object} friend - 角色对象
 * @param {object} letter - 信件对象
 * @param {string} userComment - 用户刚刚发送的留言
 */
async function triggerAiLetterReply(friend, letter, userComment) {
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey) return;

    // 显示“对方正在输入...”的效果（可选，这里简单处理为禁用按钮或显示状态）
    const inputBtn = document.querySelector('.letter-reply-btn');
    if (inputBtn) {
        inputBtn.textContent = 'TA正在看...';
        inputBtn.disabled = true;
    }

    // --- 1. 准备上下文 ---
    const persona = userPersonas.find(p => p.id === friend.activeUserPersonaId) || userProfile;

    // 获取之前的留言历史，作为上下文
    const commentHistory = letter.comments.map(c => {
        const speaker = c.role === 'user' ? persona.name : friend.name;
        return `${speaker}: ${c.content}`;
    }).join('\n');

    // --- 2. 构建 Prompt ---
    const prompt = `
【场景】：用户 "${persona.name}" 刚刚读完了你 ("${friend.name}") 写的一封情书，并在信纸底部写下了一条留言。
你需要以 "${friend.name}" 的身份，在信纸底部回复这则留言。

【人设资料】：
- 你的性格：${friend.role}
- 你的恋人：${persona.name} (${persona.personality || '普通人'})
- 你们的关系：情侣

【信件内容 (你写的)】：
标题：${letter.title}
正文：
${letter.content}

【目前的留言板记录】：
${commentHistory}

【你的任务】：
回复用户的最新留言。
1.  **多轮回复**：你可以一次性回复 **1 到 4 条** 消息。如果用户说的话很长或者很感人，你可以多回几句；如果只是简单的表情，可以回得简单点。
2.  **情景感**：要体现出“你很高兴对方认真读了信”或者“对信里内容的延伸讨论”。
3.  **不要OOC**：严格遵守你的人设语气。
4.  **格式**：必须返回纯净的 **JSON 字符串数组**。

【JSON示例】：
["笨蛋，这有什么好哭的。", "不过...你喜欢就好。", "下次再给你写更长的！"]

现在，请生成回复。
`;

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
        const responseText = data.choices[0].message.content;
        
        // 解析 JSON 数组
        let replies = [];
        try {
            const jsonMatch = responseText.match(/\[[\s\S]*\]/);
            if (jsonMatch) {
                replies = JSON.parse(jsonMatch[0]);
            } else {
                // 兜底：如果不是数组，当成单条字符串
                replies = [responseText.replace(/"/g, '')];
            }
        } catch (e) {
            replies = [responseText];
        }

        // --- 3. 逐条显示回复 ---
        const listContainer = document.getElementById(`letter-comments-list-${letter.id}`);
        
        for (const replyContent of replies) {
            // 模拟输入延迟
            await new Promise(r => setTimeout(r, 1000 + Math.random() * 1000));

            const aiComment = {
                role: 'ai',
                content: replyContent,
                timestamp: new Date().toISOString()
            };
            letter.comments.push(aiComment);
            await saveData();

            // 更新 UI
            if (listContainer) {
                const html = `
                    <div class="letter-comment-item ai">
                        <div class="lc-name">${friend.name}</div>
                        <div class="lc-bubble">${replyContent}</div>
                    </div>
                `;
                listContainer.insertAdjacentHTML('beforeend', html);
                
                // 尝试平滑滚动到底部
                const view = document.querySelector('.letter-read-view');
                if (view) {
                     // 简单滚动，不需要太精确，只要用户能看到新消息即可
                     view.scrollTo({ top: view.scrollHeight, behavior: 'smooth' });
                }
            }
        }

    } catch (error) {
        console.error("AI回信失败:", error);
        showAlert(`情书回复生成失败：\n${error.message}`);
    } finally {
        if (inputBtn) {
            inputBtn.textContent = '留言';
            inputBtn.disabled = false;
        }
    }
}
// =========================================
// END: 情书留言逻辑
// =========================================

/**
 * 触发AI阅读用户的情书并留言
 */
async function triggerAiReadUserLetter(friend, letter) {
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey) return;

    // 1. 在留言区显示“对方正在阅读...”
    const listContainer = document.getElementById(`letter-comments-list-${letter.id}`);
    if (listContainer) {
        const loadingId = 'reading-indicator-' + letter.id;
        listContainer.innerHTML += `<div id="${loadingId}" style="text-align:center; color:#999; font-size:12px; padding:10px;">${friend.name} 正在阅读并思考...</div>`;
        
        // 滚动到底部
        const view = document.querySelector('.letter-read-view');
        if(view) view.scrollTo({ top: view.scrollHeight, behavior: 'smooth' });
    }

    const persona = userPersonas.find(p => p.id === friend.activeUserPersonaId) || userProfile;

    // 2. 构建 Prompt
    const prompt = `
【场景】：用户 "${persona.name}" 给你 ("${friend.name}") 写了一封情书。
【人设】：
- 你的性格：${friend.role}
- 你们的关系：情侣

【用户写的情书内容】：
标题：${letter.title}
内容：
${letter.content.replace(/<[^>]+>/g, '')} (已去除HTML标签)

【你的任务】：
阅读这封信，并在信纸底部写下你的读后感（留言）。
1.  **情感共鸣**：根据信的内容表现出感动、害羞、开心或深情。如果信里提到了具体的回忆，请在回复中提及。
2.  **多轮回复**：你可以一次性写 **1 到 4 条** 留言，模拟一边读一边感叹，或者读完后连续发几句心里话的过程。
3.  **格式**：必须返回纯净的 **JSON 字符串数组**。

【JSON示例】：
["天呐...你居然还记得这件事。", "我也好想你。", "这封信我会好好收藏的。"]
`;

    try {
        // 模拟阅读延迟 (2秒)
        await new Promise(r => setTimeout(r, 2000));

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
        const responseText = data.choices[0].message.content;
        
        let replies = [];
        try {
            const jsonMatch = responseText.match(/\[[\s\S]*\]/);
            if (jsonMatch) replies = JSON.parse(jsonMatch[0]);
            else replies = [responseText.replace(/"/g, '')];
        } catch (e) { replies = [responseText]; }

        // 移除加载提示
        const loadingEl = document.getElementById('reading-indicator-' + letter.id);
        if (loadingEl) loadingEl.remove();

        // 逐条显示回复
        for (const replyContent of replies) {
            await new Promise(r => setTimeout(r, 800 + Math.random() * 500));

            const aiComment = {
                role: 'ai',
                content: replyContent,
                timestamp: new Date().toISOString()
            };
            letter.comments.push(aiComment);
            await saveData();

            if (listContainer) {
                const html = `
                    <div class="letter-comment-item ai">
                        <div class="lc-name">${friend.name}</div>
                        <div class="lc-bubble">${replyContent}</div>
                    </div>
                `;
                listContainer.insertAdjacentHTML('beforeend', html);
                
                const view = document.querySelector('.letter-read-view');
                if(view) view.scrollTo({ top: view.scrollHeight, behavior: 'smooth' });
            }
        }

    } catch (error) {
        console.error("AI阅读回信失败:", error);
        showAlert(`AI阅读情书失败：\n${error.message}`);
        const loadingEl = document.getElementById('reading-indicator-' + letter.id);
        if (loadingEl) loadingEl.textContent = "(网络波动，TA暂时没能回复)";
    }
}

// =========================================
// START: 悄悄话功能增强版 (Lovers Whisper V2)
// =========================================

/**
 * 打开悄悄话页面
 */
function openLoversWhisperScreen() {
    setActivePage('loversWhisperScreen');
    renderLoversWhispers();
}

/**
 * [修改版] 渲染悄悄话列表 (支持长按多选删除)
 */
async function renderLoversWhispers() {
    const container = document.getElementById('lovers-whisper-list');
    if (!container) return;
    
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;

    container.innerHTML = '';
    const whispers = friend.loversWhispersList || []; 
    
    const fontResult = await getOrAssignCharacterFont(friend);
    let aiFontStyleStr = '';
    let aiFontClassStr = 'font-mashanzheng'; 

    if (typeof fontResult === 'object' && fontResult.isCustom) {
        aiFontStyleStr = `font-family: '${fontResult.fontFamily}', sans-serif;`;
    } else if (typeof fontResult === 'string') {
        aiFontClassStr = fontResult; 
    }

    if (whispers.length === 0) {
        container.innerHTML = '<div style="text-align:center; padding:50px; color:#999;">这里静悄悄的<br>去点击右上角 + 号写一张吧</div>';
        return;
    }

    whispers.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).forEach(w => {
        const revealedClass = w.isRevealed ? 'revealed' : '';
        const rotation = w.rotate !== undefined ? w.rotate : (Math.floor(Math.random() * 10) - 5);
        
        let finalFontStyle = '';
        let finalFontClass = '';

        if (w.isUserWritten) {
            finalFontStyle = `font-family: var(--font-family) !important;`;
            finalFontClass = ''; 
        } else {
            finalFontStyle = aiFontStyleStr;
            finalFontClass = aiFontClassStr;
        }

        // 核心修改：增加选中状态判断
        // 注意：whisper.id 可能是数字或字符串，统一转字符串比较最安全，或者保持原样
        const isSelected = isLoversMultiSelect && loversSelectionType === 'whisper' && selectedLoversItemIds.has(String(w.id));
        const selectedClass = isSelected ? 'selected' : '';

        const inlineStyle = `${finalFontStyle} transform: rotate(${rotation}deg) !important;`;
        const myTagHtml = w.isUserWritten ? `<div class="my-whisper-tag">我</div>` : '';

        const noteEl = document.createElement('div');
        noteEl.className = `note-paper ${w.style} ${finalFontClass} ${revealedClass} ${selectedClass}`;
        noteEl.style.cssText = inlineStyle;
        noteEl.setAttribute('data-id', w.id);
        noteEl.innerHTML = `
            ${myTagHtml}
            <div class="note-content">${w.content}</div>
        `;

        // 绑定事件
        // 1. 触摸开始 (长按检测)
        noteEl.addEventListener('touchstart', (e) => handleLoversItemTouchStart(e, String(w.id), 'whisper'), {passive: true});
        
        // 2. 触摸结束 (取消长按)
        noteEl.addEventListener('touchend', handleLoversItemTouchEnd);
        noteEl.addEventListener('touchmove', handleLoversItemTouchEnd);

        // 3. 点击事件
        noteEl.onclick = () => {
            if (isLoversMultiSelect && loversSelectionType === 'whisper') {
                toggleLoversItemSelection(String(w.id));
            } else {
                toggleLoversWhisper(noteEl);
            }
        };

        container.appendChild(noteEl);
    });
}

/**
 * 打开设置弹窗
 */
function openLoversWhisperSettings() {
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;

    // 初始化设置对象
    if (!friend.whisperSettings) {
        friend.whisperSettings = {
            autoGenerate: false,
            todayCount: 0,
            lastDate: new Date().toLocaleDateString()
        };
    }
    
    // 检查日期，如果是新的一天，重置计数
    const today = new Date().toLocaleDateString();
    if (friend.whisperSettings.lastDate !== today) {
        friend.whisperSettings.todayCount = 0;
        friend.whisperSettings.lastDate = today;
    }

    document.getElementById('autoWhisperToggle').checked = friend.whisperSettings.autoGenerate;
    document.getElementById('loversWhisperSettingsModal').classList.add('show');
}

/**
 * 保存设置
 */
async function saveLoversWhisperSettings() {
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (friend) {
        if (!friend.whisperSettings) friend.whisperSettings = {};
        friend.whisperSettings.autoGenerate = document.getElementById('autoWhisperToggle').checked;
        await saveData();
        showToast('设置已保存');
    }
    document.getElementById('loversWhisperSettingsModal').classList.remove('show');
}

/**
 * 手动触发生成
 */
async function triggerManualWhisperGeneration() {
    const count = parseInt(document.getElementById('manualWhisperCountSlider').value);
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;

    // 关闭设置弹窗
    document.getElementById('loversWhisperSettingsModal').classList.remove('show');
    showToast(`正在生成 ${count} 条悄悄话...`);
    
    await generateAiWhispers(friend, count, true); // true 表示手动触发，不计入每日限额
}

/**
 * [核心AI函数] 生成悄悄话 (洗牌算法优化版)
 * @param {object} friend - 好友对象
 * @param {number} count - 生成数量
 * @param {boolean} isManual - 是否手动触发
 */
async function generateAiWhispers(friend, count, isManual = false) {
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings.apiUrl || !settings.apiKey) return showAlert("请先配置API");

    const personaId = friend.activeUserPersonaId || 'default_user';
    const persona = userPersonas.find(p => p.id === personaId) || userProfile;

    const history = (chatHistories[friend.id] || []).slice(-50).map(m => 
        `${m.type === 'sent' ? persona.name : friend.name}: ${m.content.substring(0, 50)}`
    ).join('\n');

    const prompt = `
【任务】: 你是角色 "${friend.name}"。请写出 **${count}条** 你现在想对恋人 "${persona.name}" 说，但没有直接发在聊天框里的“悄悄话/心里话”。

【人设】:
- 你的性格: ${friend.role}
- 恋人性格: ${persona.personality || '普通人'}
- 你们的最近聊天: 
${history || '无'}

【写作要求】:
1.  **【内容类型】**: 
    -   可以是基于最近聊天的内心活动（吐槽、纠结、碎碎念）。
    -   可以是藏在心里的爱意。
    -   也可以是对用户的**提问**或**邀请**（例如：“睡了吗？”、“周末要不要去...”），表现出想互动但又犹豫的感觉。
2.  **【手写感 (概率控制)】**: 
    -   你可以使用HTML标签 \`<s>...</s>\` 来包裹被划掉的文字，模拟手写时的涂改或欲言又止。
    -   **【概率控制铁律】**: **请控制在 40% 左右的概率**使用划线效果。不要每条都划，大多数应该是正常的文字，只有在情绪特别纠结或害羞时才划掉。
3.  **【简短】**: 每条内容控制在 30 字以内。
4.  **【格式】**: 必须返回一个纯净的 **JSON字符串数组**。

【JSON示例】:
["今天看见你笑了，<s>真好看</s>傻乎乎的。", "下次再不回我消息，我就<s>去你家</s>...算了，原谅你。", "那个...你这周六有空吗？"]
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

        if (!response.ok) throw new Error(`API请求失败`);

        const data = await response.json();
        const contentStr = data.choices[0].message.content;
        const jsonMatch = contentStr.match(/\[[\s\S]*\]/);
        
        if (!jsonMatch) throw new Error("格式解析失败");
        
        const whisperTexts = JSON.parse(jsonMatch[0]);

        if (!friend.loversWhispersList) friend.loversWhispersList = [];

        let newCount = 0;

        // --- 【核心修改】洗牌算法逻辑 ---
        // 1. 创建一个临时的样式池
        let stylePool = [];

        whisperTexts.forEach(text => {
            // 2. 如果池子空了，就重新填满并洗牌
            if (stylePool.length === 0) {
                // 复制一份所有样式
                stylePool = [...WHISPER_NOTE_STYLES];
                // Fisher-Yates 洗牌算法：打乱顺序
                for (let i = stylePool.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [stylePool[i], stylePool[j]] = [stylePool[j], stylePool[i]];
                }
            }

            // 3. 从洗好的牌堆里拿出一张（这样保证不重复，直到用完一轮）
            const assignedStyle = stylePool.pop();
            
            // 4. 生成一个随机旋转角度 (-6度 到 +6度)，让墙面更自然
            const randomRotate = Math.floor(Math.random() * 12) - 6;

            const newWhisper = {
                id: `whisper_${Date.now()}_${Math.random()}`,
                content: text,
                style: assignedStyle,
                rotate: randomRotate, // 保存旋转角度
                timestamp: new Date().toISOString()
            };
            friend.loversWhispersList.unshift(newWhisper);
            sendRealNotification(friend.name, `在情侣空间悄悄贴了一张纸条...`, friend.avatarImage);
            broadcastAiActivity('ai_whisper', { content: text }, friend.id);
            newCount++;
        });
        // --- 修改结束 ---

        if (!isManual) {
            if (!friend.whisperSettings) friend.whisperSettings = {};
            friend.whisperSettings.todayCount = (friend.whisperSettings.todayCount || 0) + newCount;
            showToast(`✉️ ${friend.name} 偷偷写了 ${newCount} 条悄悄话...`);
        }

        await saveData();
        
        if (document.getElementById('loversWhisperScreen').classList.contains('active')) {
            renderLoversWhispers();
        } else if (isManual) {
            showAlert(`成功生成 ${newCount} 条悄悄话！`);
        }

    } catch (e) {
        console.error("生成悄悄话失败:", e);
        showAlert(`悄悄话生成失败：\n${e.message}`);
    }
}

/**
 * [新增] 自动检查是否触发悄悄话 (建议放在 receiveMessage 结束时调用)
 * @param {string} friendId - 当前聊天的好友ID
 */
async function checkAndTriggerAutoWhisper(friendId) {
    const friend = friends.find(f => f.id === friendId);
    if (!friend || !friend.isLover) return;

    // 1. 检查开关
    const settings = friend.whisperSettings || {};
    if (!settings.autoGenerate) return;

    // 2. 检查日期和限额
    const today = new Date().toLocaleDateString();
    if (settings.lastDate !== today) {
        settings.todayCount = 0;
        settings.lastDate = today;
    }
    
    if (settings.todayCount >= 5) return; // 超过上限

    // 3. 随机概率触发 (例如 20% 概率在聊天后生成一条)
    if (Math.random() < 0.2) {
        console.log(`[悄悄话] 触发 ${friend.name} 的自动生成...`);
        // 生成 1 条
        await generateAiWhispers(friend, 1, false);
    }
}

// =========================================
// END: 悄悄话功能增强版
// =========================================

/**
 * [修改版] 打开纸条详情页 (支持布局切换)
 */
async function openWhisperDetail(whisperId) {
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;
    
    const whisper = friend.loversWhispersList.find(w => w.id == whisperId);
    if (!whisper) return;

    currentDetailWhisperId = whisperId;

    // 1. 获取字体设置
    const fontResult = await getOrAssignCharacterFont(friend);
    let fontStyleStr = '';
    let fontClassStr = 'font-mashanzheng'; 

    if (typeof fontResult === 'object' && fontResult.isCustom) {
        fontStyleStr = `font-family: '${fontResult.fontFamily}', sans-serif;`;
    } else if (typeof fontResult === 'string') {
        fontClassStr = fontResult; 
    }

    // 2. 获取大纸条元素
    const bigNote = document.getElementById('bigWhisperNote');
    
    // 3. 重置基础样式
    bigNote.className = 'note-paper big-note'; 
    bigNote.classList.add(whisper.style);
    bigNote.classList.add(fontClassStr);

    // 4. 应用内联样式 (字体、整体微旋转)
    const displayRotate = Math.max(-2, Math.min(2, whisper.rotate || 0)); 
    bigNote.style.cssText = `${fontStyleStr} transform: rotate(${displayRotate}deg);`;

if (whisper.isUserWritten) {
        bigNote.classList.add('user-written');
    } else {
        bigNote.classList.remove('user-written');
    }

    // 5. 渲染原始内容
    const originalTextEl = document.getElementById('bigWhisperContent');
    originalTextEl.innerHTML = whisper.content;

    // 6. 渲染对话容器
    const dialogueContainer = document.getElementById('whisperDialogueContainer');
    dialogueContainer.innerHTML = ''; 
    
    // 【核心逻辑】判断是否有回复，决定布局模式
    if (whisper.replies && whisper.replies.length > 0) {
        // 如果有回复，添加 .has-replies 类，触发 CSS 布局变换（文字变小、上移）
        bigNote.classList.add('has-replies');
        
        whisper.replies.forEach(reply => {
            renderHandwrittenReply(reply, dialogueContainer);
        });
        
        // 自动滚动到底部
scrollToWhisperBottom();
    } else {
        // 如果没有回复，移除类，保持文字居中变大
        bigNote.classList.remove('has-replies');
    }

    setActivePage('loversWhisperDetailScreen');
    document.querySelector('.phone').classList.add('status-bar-hidden');
    if (whisper.isUserWritten && (!whisper.replies || whisper.replies.length === 0)) {
        triggerAiReplyToUserWhisper(friend, whisper);
    }

}

/**
 * 退出详情页 (修复版)
 */
function backToWhisperList() {
    setActivePage('loversWhisperScreen');
    
   
    applyStatusBarVisibility();
    // ---------------

    currentDetailWhisperId = null;
}

/**
 * [修改版] 渲染单条手写回复 (修复 HTML 标签不解析的问题)
 */
function renderHandwrittenReply(reply, container) {
    const el = document.createElement('div');
    el.className = `handwritten-reply ${reply.role}`;
    
    // 【核心修复】
    // 原来是 el.textContent = reply.content;
    // 改为 innerHTML，这样 <s>...</s> 就会变成删除线，而不是显示字符
    el.innerHTML = reply.content;
    
    // 应用流式布局参数
    const style = reply.flowStyle || generateFlowStyle();
    el.style.alignSelf = style.alignSelf;
    el.style.marginTop = `${style.marginTop}px`;
    el.style.transform = `rotate(${style.rotate}deg)`;
    
    container.appendChild(el);
}

/**
 * 生成随机位置 (避开正中心)
 * @returns {object} {x, y, rotate}
 */
function generateRandomPosition() {
    // 纸条大概是 0% - 100%
    // 中心区域大概是 30% - 70% (我们要避开这里，因为是原话)
    
    let x, y;
    const isTop = Math.random() > 0.5;
    
    if (isTop) {
        // 上半部分：top 5% - 35%
        y = 5 + Math.random() * 30;
    } else {
        // 下半部分：top 65% - 90%
        y = 65 + Math.random() * 25;
    }
    
    // x 轴随机 5% - 85%
    x = 5 + Math.random() * 80;
    
    // 随机旋转 -15 到 15 度
    const rotate = Math.floor(Math.random() * 30) - 15;
    
    return { x: x.toFixed(1), y: y.toFixed(1), rotate };
}

/**
 * [修改版] 发送回复 (生成流式数据)
 */
async function sendWhisperReply() {
    const input = document.getElementById('whisperReplyInput');
    const content = input.value.trim();
    if (!content || !currentDetailWhisperId) return;

    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;
    const whisper = friend.loversWhispersList.find(w => w.id == currentDetailWhisperId);
    if (!whisper) return;

    if (!whisper.replies) whisper.replies = [];

    // 【关键】如果是第一条回复，立即触发布局切换动画
    if (whisper.replies.length === 0) {
        document.getElementById('bigWhisperNote').classList.add('has-replies');
    }

    // 1. 生成流式布局参数
    const flowStyle = generateFlowStyle();

    // 2. 构建回复对象
    const newReply = {
        role: 'user',
        content: content,
        flowStyle: flowStyle, // 保存布局参数
        timestamp: new Date().toISOString()
    };

    // 3. 保存并渲染
    whisper.replies.push(newReply);
    renderHandwrittenReply(newReply, document.getElementById('whisperDialogueContainer'));
    
  // 滚动到底部 (调用新函数)
scrollToWhisperBottom();

    await saveData();
    input.value = '';

    // 4. 触发AI回复
    triggerAiWhisperDialogue(friend, whisper, content);
}

function handleWhisperReplyEnter(event) {
    if (event.key === 'Enter') {
        sendWhisperReply();
    }
}

/**
 * [修改版] 触发AI回复 (生成流式数据)
 */
async function triggerAiWhisperDialogue(friend, whisper, userContent) {
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings.apiUrl) return;

    const personaId = friend.activeUserPersonaId || 'default_user';
    const persona = userPersonas.find(p => p.id === personaId) || userProfile;

    // ... (Prompt 构建逻辑保持不变，省略以节省篇幅) ...
    const chatHistory = (chatHistories[friend.id] || []).slice(-60).map(m => 
        `${m.type === 'sent' ? persona.name : friend.name}: ${m.content}`
    ).join('\n');
    const noteHistory = (whisper.replies || []).map(r => 
        `${r.role === 'user' ? '用户' : '你'}: ${r.content}`
    ).join('\n');

    const prompt = `
【场景设定】: 
你("${friend.name}")之前写了一句悄悄话："${whisper.content}"。
恋人("${persona.name}")在旁边写了回复："${userContent}"。
请在纸条空白处继续回写一句。

【人设】: ${friend.role}
【聊天氛围】: ${chatHistory}
【纸条对话】: ${noteHistory}

【要求】:
1. 真实感：这是私密传纸条，语气要亲密、自然、或傲娇。
2. 字数：30字以内。
3. 针对性：回应用户刚才的话。

【回复】: (只返回纯文本)`;

    try {
        const inputPlaceholder = document.getElementById('whisperReplyInput');
        inputPlaceholder.placeholder = `${friend.name} 正在提笔...`;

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
        const aiContent = data.choices[0].message.content.trim().replace(/["“”]/g, '');

        // 1. 生成流式布局参数 (AI也随机位置)
        const flowStyle = generateFlowStyle();

        const aiReply = {
            role: 'ai',
            content: aiContent,
            flowStyle: flowStyle,
            timestamp: new Date().toISOString()
        };

        whisper.replies.push(aiReply);
        
        renderHandwrittenReply(aiReply, document.getElementById('whisperDialogueContainer'));
        
        // 滚动到底部 (调用新函数)
scrollToWhisperBottom();
        
        await saveData();

    } catch (e) {
        console.error("AI回复纸条失败", e);
    } finally {
        document.getElementById('whisperReplyInput').placeholder = "写下你的回复...";
    }
}

/**
 * [新增] 生成流式布局的随机样式参数
 * 返回：对齐方式、上下间距、旋转角度
 */
function generateFlowStyle() {
    // 1. 随机对齐方式 (左、中、右)
    const alignments = ['flex-start', 'center', 'flex-end'];
    // 稍微增加 'flex-start' (左对齐) 的权重，符合书写习惯，或者完全随机
    const alignSelf = alignments[Math.floor(Math.random() * alignments.length)];
   
    
    const marginTop = Math.floor(Math.random() * 5) + 1;
    
    // 3. 随机旋转 (-3度 到 3度)，模拟手写的不工整
    const rotate = Math.floor(Math.random() * 6) - 3;

    return { alignSelf, marginTop, rotate };
}

/**
 * [新增] 专用的滚动函数：让纸条详情页滚到底部
 */
function scrollToWhisperBottom() {
    const container = document.querySelector('.whisper-detail-container');
    if (container) {
        // 使用 setTimeout 确保在 DOM 更新后执行
        setTimeout(() => {
            container.scrollTo({
                top: container.scrollHeight,
                behavior: 'smooth'
            });
        }, 100);
    }
}

// 打开写悄悄话页面
function openWriteWhisperScreen() {
    setActivePage('loversWriteWhisperScreen');
    document.getElementById('whisperWriteInput').value = '';
    renderStyleSelector();
    selectWhisperStyle(tempWhisperStyle); // 默认选中一个
}

// 渲染样式选择器
function renderStyleSelector() {
    const container = document.getElementById('whisperStyleSelector');
    container.innerHTML = '';
    
    // 定义每种样式的预览颜色
    const styleColors = {
        "note-lined": "#fffbe0", "note-pink": "#ffd6eb", "note-grid": "#ffffff", 
        "note-kraft": "#e6cbb1", "note-blue": "#e1f5fe", "note-polka": "#fff0f5", 
        "note-white": "#ffffff", "note-bread": "#fffdf2"
    };

    WHISPER_NOTE_STYLES.forEach(style => {
        const div = document.createElement('div');
        div.className = `style-option ${style === tempWhisperStyle ? 'selected' : ''}`;
        div.style.backgroundColor = styleColors[style] || '#fff';
        div.onclick = () => selectWhisperStyle(style);
        container.appendChild(div);
    });
}

// 选择样式
function selectWhisperStyle(style) {
    tempWhisperStyle = style;
    
    // 更新预览区域的类名
    const preview = document.getElementById('whisperWritePreview');
    // 移除旧样式，保留基础类
    preview.className = 'note-paper big-note'; 
    preview.classList.add(style);
    
    // 更新选择器的高亮
    document.querySelectorAll('.style-option').forEach(el => el.classList.remove('selected'));
    // 重新渲染比较麻烦，直接通过颜色匹配有点难，简单的做法是重新渲染列表或者手动切换class
    renderStyleSelector(); 
}

// 提交我写的悄悄话 (修复版)
async function submitUserWhisper() {
    const content = document.getElementById('whisperWriteInput').value.trim();
    if (!content) return showAlert("内容不能为空");

    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;

    if (!friend.loversWhispersList) friend.loversWhispersList = [];

    const newWhisper = {
        id: `user_whisper_${Date.now()}`,
        content: content,
        style: tempWhisperStyle,
        rotate: Math.floor(Math.random() * 10) - 5,
        timestamp: new Date().toISOString(),
        isRevealed: true, 
        isUserWritten: true, 
        replies: []
    };

    friend.loversWhispersList.unshift(newWhisper);
    await saveData();
    broadcastUserActivity('whisper', {
        content: content
    }, friend.id);
    showToast("悄悄话已贴上墙！");
    
    // 【核心修复】先切换页面，然后立即重新渲染列表
    backToWhisperList(); 
    renderLoversWhispers(); 
}

/**
 * [修改版] 触发AI回复用户写的悄悄话 (提示语在输入框)
 */
async function triggerAiReplyToUserWhisper(friend, whisper) {
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings.apiUrl) return;

    // 【核心修改】获取输入框并修改提示语
    const inputField = document.getElementById('whisperReplyInput');
    const originalPlaceholder = inputField.placeholder; // 记住原来的提示
    
    inputField.placeholder = `${friend.name} 正在阅读并提笔...`;
    inputField.disabled = true; // 暂时禁用输入，防止打断

    const personaId = friend.activeUserPersonaId || 'default_user';
    const persona = userPersonas.find(p => p.id === personaId) || userProfile;

    const history = (chatHistories[friend.id] || []).slice(-50).map(m => 
        `${m.type === 'sent' ? persona.name : friend.name}: ${m.content.substring(0, 50)}`
    ).join('\n');

    const prompt = `
【场景】：用户 "${persona.name}" 在情侣空间的悄悄话板上贴了一张便签。
你 ("${friend.name}") 刚刚看到了这张便签。

【便签内容】：
"${whisper.content}"

【人设资料】：
- 你的性格: ${friend.role}
- 恋人性格: ${persona.personality || '普通人'}
- 你们的最近聊天氛围: 
${history || '无'}

【你的任务】：
在便签的空白处手写回复。
1.  **情感反应**：根据便签内容，表现出惊喜、感动、害羞、或者调侃，不可以ooc！必须贴合人设！
2.  **格式**：你可以写 **1句** 短话。
3.  **手写感**：大部分都是文字，但是允许使用 \`<s>...</s>\` 表示写错划掉的内容（概率不用太高，只有40%概率）。
4.  **输出**：必须返回纯净的 **JSON 字符串数组**。

【JSON示例】：
["笨蛋，我也想你了。", "下次见面<s>打你</s>抱抱你。"]
`;

    try {
        await new Promise(r => setTimeout(r, 2000)); // 模拟思考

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
        const rawContent = data.choices[0].message.content;
        
        let replies = [];
        try {
            const jsonMatch = rawContent.match(/\[[\s\S]*\]/);
            replies = jsonMatch ? JSON.parse(jsonMatch[0]) : [rawContent.replace(/"/g, '')];
        } catch (e) { replies = [rawContent]; }

        // 如果是第一条回复，触发大纸条的布局切换（文字上移）
        if (!whisper.replies || whisper.replies.length === 0) {
            document.getElementById('bigWhisperNote').classList.add('has-replies');
        }

        const dialogueContainer = document.getElementById('whisperDialogueContainer');

        for (const content of replies) {
            await new Promise(r => setTimeout(r, 800 + Math.random() * 500));

            const flowStyle = generateFlowStyle();
            
            const aiReply = {
                role: 'ai',
                content: content,
                flowStyle: flowStyle,
                timestamp: new Date().toISOString()
            };

            whisper.replies.push(aiReply);
            
            if (currentDetailWhisperId === whisper.id) {
                renderHandwrittenReply(aiReply, dialogueContainer);
                scrollToWhisperBottom();
            }
        }
        
        await saveData();

    } catch (error) {
        console.error("AI回复悄悄话失败", error);
        showAlert(`悄悄话回复生成失败：\n${error.message}`);
    } finally {
        // 【核心修改】恢复输入框状态
        setTimeout(() => {
            inputField.placeholder = "写下你的回复..."; // 恢复默认提示
            inputField.disabled = false;
        }, 2000);
    }
}

/**
 * [V8 续写增强版] 核心功能：生成角色动态 (支持当日续写 + 防捏造 + 增加心声)
 */
async function refreshSpyLogs() {
    const btn = document.getElementById('spyRefreshBtn');
    if (btn.classList.contains('fa-spin')) return; 

    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;

    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey) {
        return showAlert("请先配置API");
    }

    // 1. UI 反馈
    btn.querySelector('i').classList.add('fa-spin');
    
    try {
        const now = new Date();
        const todayStr = now.toDateString(); // 例如 "Mon Dec 04 2025"
        
        // --- 【核心判断：是续写还是重开？】 ---
        let isAppendMode = false;
        let startTimeStr = "";
        let startContext = ""; // 用于告诉AI上次干了啥
        let startDate = new Date(); // 用于计算时间差的起始时间对象

        // 如果记录里有上次生成的日期，且是今天，且有日志记录 -> 进入续写模式
        if (friend.spyGenDate === todayStr && friend.spyLogs && friend.spyLogs.length > 0) {
            isAppendMode = true;
            // 获取最后一条记录的时间
            const lastLog = friend.spyLogs[friend.spyLogs.length - 1];
            startTimeStr = lastLog.time;
            startContext = `上次记录截止于 ${lastLog.time}，当时TA正在：${lastLog.summary} (${lastLog.detail})`;
            
            // 解析 startTimeStr (HH:MM) 为 Date 对象用于计算
            const [lastH, lastM] = startTimeStr.split(':').map(Number);
            startDate.setHours(lastH, lastM, 0, 0);

            showToast(`正在续写 ${friend.name} ${startTimeStr} 后的动态...`, 3000);
        } else {
            // 否则 -> 新的一天（或第一次），从起床开始
            isAppendMode = false;
            // 随机起床时间 6:30 - 8:30
            const wakeHour = 6 + Math.floor(Math.random() * 2); 
            const wakeMinute = Math.floor(Math.random() * 60);
            startTimeStr = `${wakeHour.toString().padStart(2,'0')}:${wakeMinute.toString().padStart(2,'0')}`;
            startContext = "今天是新的一天，记录从起床开始。";
            
            // 设置起床时间为 Date 对象
            startDate.setHours(wakeHour, wakeMinute, 0, 0);
            
            showToast(`正在回溯 ${friend.name} 一整天的轨迹...`, 3000);
        }

        // --- 计算时间差 ---
        const currentTimeStr = `${now.getHours().toString().padStart(2,'0')}:${now.getMinutes().toString().padStart(2,'0')}`;
        
        // 计算过去了多少小时
        const elapsedHours = (now - startDate) / (1000 * 60 * 60);

        // 【防刷机制】如果距离上次时间太短（比如小于30分钟），就不生成了
        if (isAppendMode && elapsedHours < 0.5) {
            showToast("TA最近刚更新过动态，过会儿再来看吧~");
            return; // 直接结束
        }

        // 密度：每小时生成 3 条左右
        let targetCount = Math.floor(elapsedHours * 3.5);
        targetCount = Math.max(2, Math.min(40, targetCount)); // 续写最少2条，覆盖最少2条
        
        // --- 准备聊天记录 (作为防冲突铁证) ---
        const userName = (userPersonas.find(p => p.id === (friend.activeUserPersonaId || 'default_user')) || userProfile).name;
        
        // 【关键修改】只筛选出“起始时间”到“现在”之间的聊天记录
        // 这样AI就不会把早上的聊天记录误判为下午发生的
        const history = (chatHistories[friend.id] || []).filter(m => {
            const msgTime = new Date(m.timestamp);
            return msgTime.toDateString() === todayStr && msgTime >= startDate && msgTime <= now;
        });
        
        const chatTimePoints = history.map(m => {
            const d = new Date(m.timestamp);
            const time = `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}`;
            const type = m.contentType === 'voice' ? '语音' : '文字';
            const sender = m.type === 'sent' ? userName : friend.name;
            return `- ${time}: ${sender}发送了${type}消息 (内容:${m.content.substring(0,10)}...)`;
        }).join('\n');

        let deviceInstruction = friend.deviceModel 
            ? `**已知手机型号**: "${friend.deviceModel}"` 
            : `**生成手机型号**: 根据人设分配一个手机型号，放入 device_model 字段。`;

        // --- 构建 Prompt (保留了你的所有原话) ---
        const prompt = `
【任务】: 你是小说家。请以**第三人称**，记录角色 "${friend.name}" 的生活轨迹。
【当前模式】: **${isAppendMode ? '续写模式 (接着上次的时间点继续写)' : '全天模式 (从起床开始写)'}**
【时间范围】: 从 **${startTimeStr}** 到 **${currentTimeStr}**。
【上下文】: ${startContext}

【角色档案】:
- 姓名: ${friend.name}
- 人设: ${friend.role}
- 关系人(用户): "${userName}"

${deviceInstruction}

【【【绝对真实性铁律 (防捏造机制)】】】
以下是这段时间内**真实发生过**的聊天记录时间表：
--- 真实互动记录开始 ---
${chatTimePoints || "（这段时间无聊天记录）"}
--- 真实互动记录结束 ---

**生成规则 (必须死板遵守)**：
1.  **【互动必须有据可查】**：你生成的动态中，**只有**在上述“真实互动记录”对应的时间点，才允许出现“给${userName}发消息”、“发送语音”、“正在打字”等描述。
2.  **【非互动时间】**：在上述时间表**之外**的任何时间点，**严禁**描写任何与用户的通讯行为,只能描写*试图*发消息，但没发出去。
    -   ❌ 错误：10:00 给${userName}发了一条语音 (如果10:00没有真实记录，这就是捏造！)
    -   ✅ 正确：10:00 正在开会/发呆/看视频/吃饭 (没有真实记录时，必须描写独处行为)

【生成数量】: 请生成 **${targetCount} 条** 动态，均匀填满这段时间。

【输出内容结构 (JSON)】
每个对象包含5个字段：
1.  **time**: 时间 (HH:MM)，必须晚于 ${startTimeStr}。
2.  **icon**: FontAwesome图标代码 (如: fa-bed, fa-utensils, fa-walking, fa-mobile-alt)。
3.  **summary**: 客观事实 (如: "打开QQ", "抵达公司", "正在听歌")。
4.  **detail**: 详细的小说式描写 (60字以上)。包含动作、环境。
5.  **thought**: **【新增】此刻的心声**。角色内心在想什么？(如: "好想见他啊", "这工作真烦", "晚饭吃什么呢")。

【输出格式】: 纯净的 JSON 对象。

{
  "device_model": "iPhone 15 Pro",
  "logs": [
    {
      "time": "08:30",
      "icon": "fa-subway",
      "summary": "在地铁上发呆",
      "detail": "地铁里人挤人，他只能缩在角落里。耳机里放着那首循环了很久的歌，看着窗外飞速后退的广告牌，眼神有些涣散。",
      "thought": "昨晚睡太晚了，现在头好痛...${userName}应该还没醒吧？"
    }
  ]
}
`;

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
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (!jsonMatch) throw new Error("AI未返回有效JSON");
        
        const result = JSON.parse(jsonMatch[0]);
        
        // 保存手机型号
        if (result.device_model && !friend.deviceModel) {
            friend.deviceModel = result.device_model;
        }
        
        // --- 【核心数据处理：追加 或 覆盖】 ---
        if (isAppendMode) {
            // 续写模式：确保数组存在，然后把新生成的 logs 追加到旧数组后面
            if (!friend.spyLogs) friend.spyLogs = [];
            friend.spyLogs = [...friend.spyLogs, ...result.logs];
        } else {
            // 覆盖模式：直接替换为新的一天数据
            friend.spyLogs = result.logs;
        }

        // 更新生成日期和最后活跃时间
        friend.spyGenDate = todayStr; // 标记“今天已生成过”
        
        if (result.logs && result.logs.length > 0) {
            // 无论是续写还是覆盖，最后活跃时间都更新为新生成数据的最后一条的时间
            friend.spyLastActiveTime = result.logs[result.logs.length - 1].time;
        } else {
            // 如果AI没生成数据（罕见），就更新为当前时间防止死循环
            friend.spyLastActiveTime = currentTimeStr; 
        }
        
        await saveData();
        
        const introEl = document.querySelector('.spy-intro');
        if (introEl) {
             introEl.innerHTML = `上次活跃于 <span style="font-weight:bold;">${friend.spyLastActiveTime}</span><br>${friend.deviceModel || '未知设备'} · 5G`;
        }

        renderLoversSpyList();
        showToast(isAppendMode ? `成功续写 ${result.logs.length} 条新动态` : `已更新 ${result.logs.length} 条全天动态`);

    } catch (error) {
        console.error("生成足迹失败:", error);
        showAlert(`生成失败: ${error.message}`);
    } finally {
        btn.querySelector('i').classList.remove('fa-spin');
    }
}

/**
 * [修改版] 打开视奸详情弹窗 (增加心声参数)
 */
function openSpyDetailModal(time, iconClass, summaryEncoded, detailEncoded, thoughtEncoded) {
    const summary = decodeURIComponent(summaryEncoded);
    const detail = decodeURIComponent(detailEncoded);
    // 解码心声，如果没有则显示默认文案
    const thought = thoughtEncoded ? decodeURIComponent(thoughtEncoded) : "（此刻内心一片平静...）";
    
    document.getElementById('spyModalTime').textContent = time;
    
    // 设置图标
    const iconBox = document.getElementById('spyModalIcon');
    iconBox.innerHTML = `<i class="fas ${iconClass}"></i>`;
    
    // 设置摘要和正文
    document.getElementById('spyModalSummary').textContent = summary;
    document.getElementById('spyModalDetail').textContent = detail;
    
    // 【新增】设置心声内容
    document.getElementById('spyModalThoughtContent').textContent = thought;
    
    // 显示弹窗
    document.getElementById('spyDetailModal').classList.add('show');
}

/**
 * [修改版] 关闭视奸详情弹窗
 */
function closeSpyDetailModal() {
    document.getElementById('spyDetailModal').classList.remove('show');
}

/**
 * [修正版] 批量触发所有情侣角色的记账评价
 * 修复：正确识别收入/支出，让AI做出正确的反应（夸奖赚钱 vs 吐槽花钱）
 */
async function triggerBatchAccountReaction(transaction) {
    // 1. 筛选出所有开通了情侣空间的好友
    const lovers = friends.filter(f => f.isLover && !f.isGroup);
    if (lovers.length === 0) return;

    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings.apiUrl) return;

    // --- 【核心修改 1：动态判断收支类型】 ---
    const isIncome = transaction.type === 'income';
    const typeStr = isIncome ? "收入" : "支出";
    const actionStr = isIncome ? "赚到了" : "消费了";
    
    // 针对收入和支出，给AI不同的情感指导
    let moodInstruction = "";
    if (isIncome) {
        moodInstruction = `
   - **当前是【收入】**：用户赚钱了！
   - **反应方向**：
     * 夸奖：“宝宝真棒”、“辛苦啦”、“求包养/求请客”。
     * 崇拜：“哇，富婆/大款！”
     * 关心：“赚钱虽然重要，但不要太累哦”。`;
    } else {
        moodInstruction = `
   - **当前是【支出】**：用户花钱了。
   - **反应方向**：
     * 宠溺：“不够我给你转”、“喜欢就买”。
     * 好奇：“买了什么好吃的/好玩的？”
     * 管家婆（如果人设符合）：“又乱花钱！”`;
    }
    // --- 修改结束 ---

    // 2. 准备公共上下文：最近20笔账单
    const recentBills = loversTransactions.slice(-20).map(t => 
        `${t.date} ${t.type==='expense'?'支出':'收入'} ${t.amount} (${t.category}: ${t.note||''})`
    ).join('\n');
    
    const currentMonth = transaction.date.slice(0, 7);
    const monthExpense = loversTransactions
        .filter(t => t.date.startsWith(currentMonth) && t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);

    // 3. 为每个角色准备专属情报
    const charactersContext = lovers.map(friend => {
        const personaId = friend.activeUserPersonaId || 'default_user';
        const persona = userPersonas.find(p => p.id === personaId) || userProfile;
        
        const chatHistory = (chatHistories[friend.id] || []).slice(-50).map(m => 
            `${m.type === 'sent' ? persona.name : friend.name}: ${m.content.substring(0, 50)}`
        ).join('\n');

        return `
=== 角色ID: "${friend.id}" ===
- 角色名: ${friend.name}
- 角色人设: ${friend.role}
- 对应恋人(用户)人设: ${persona.name} (${persona.personality})
- 你们最近的聊天氛围:
${chatHistory || '暂无'}
=========================`;
    }).join('\n\n');

    // 4. 构建 Prompt
    const prompt = `
【任务】: 用户刚刚在情侣账本里记了一笔账。请你扮演以下 ${lovers.length} 位不同的恋人角色，分别对这笔账单进行评价。

【公共账单情报】
- **当前账单**: **${typeStr}** ${transaction.amount}元
- **项目分类**: ${transaction.category}
- **用户备注**: “${transaction.note || '无'}”
- **本月累计支出**: ${monthExpense.toFixed(2)}元
- **近期账单参考**: 
${recentBills}

【角色专属情报库】
${charactersContext}

【反应要求】
1. **${moodInstruction}**
2. 必须根据每个角色独特的**人设**、**聊天氛围**以及**对应的用户人设**来生成回复。
3. **格式铁律**: 必须返回一个纯净的 JSON 对象，Key是角色ID，Value是评价内容 (30字以内)。

【JSON示例】
{
  "friend_id_1": "${isIncome ? '哇！赚了这么多，今晚必须加餐！' : '怎么又买零食，小心长胖哦。'}",
  "friend_id_2": "${isIncome ? '辛苦了宝贝，快去休息一下。' : '喜欢吗？喜欢就好，钱不够跟我说。'}"
}
`;

    // 5. 发送请求
    try {
        console.log("正在生成全员账单评价...");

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
        const jsonMatch = data.choices[0].message.content.match(/\{[\s\S]*\}/);
        
        if (jsonMatch) {
            const resultMap = JSON.parse(jsonMatch[0]);
            
            // 6. 将评价存入账单对象
            const targetTrans = loversTransactions.find(t => t.id === transaction.id);
            if (targetTrans) {
                targetTrans.comments = { ...targetTrans.comments, ...resultMap };
                await saveData(); 
                
                // 刷新显示
                if (document.getElementById('account-page').classList.contains('active')) {
                    renderLoversAccountList();
                }
                
                showToast("情侣空间收到新的账单留言");
            }
        }
    } catch (e) {
        console.error("批量生成账单评价失败", e);
    }
}

/**
 * [V3 - 时间感知 + 情感模拟版] 批量触发所有情侣角色的心情反应
 * @param {string} userMoodName - 用户选择的心情名称
 * @param {string} dateStr - 日期字符串
 */
async function triggerBatchAiMoodReaction(userMoodName, dateStr) {
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey) return;

    const lovers = friends.filter(f => f.isLover);
    if (lovers.length === 0) return;

    const availableMoods = loversMoodAssets.map(a => a.name).join('、');
    const now = new Date();

    // 遍历每一个爱人
    for (const lover of lovers) {
        const personaId = lover.activeUserPersonaId || 'default_user';
        const persona = userPersonas.find(p => p.id === personaId) || userProfile;
        
        // 1. 获取聊天记录
        const history = (chatHistories[lover.id] || []).slice(-30).map(m => 
            `${m.type === 'sent' ? persona.name : lover.name}: ${summarizeMessageContentForAI(m)}`
        ).join('\n');

        // 2. 【核心升级】计算时间差 (小时)
        const lastMsgTime = lover.lastMessageTimestamp ? new Date(lover.lastMessageTimestamp) : new Date(0);
        const diffHours = (now - lastMsgTime) / (1000 * 60 * 60); // 差值（小时）

        // 3. 【核心升级】根据时间差生成“情感状态指令”
        let timeContextInstruction = "";
        
        if (diffHours < 1) {
            // 1小时内：刚刚聊过
            timeContextInstruction = `
            【时间状态：热恋/秒回】
            你们刚刚才聊过天（或者正在聊）。
            **指令**：你的动态应该像是对话的延伸，或者是表达刚刚聊完天后的余韵。语气要亲密、粘人，仿佛对方就在眼前。`;
        } else if (diffHours < 12) {
            // 12小时内：半天没聊
            timeContextInstruction = `
            【时间状态：短暂分离】
            你们有几个小时没说话了。
            **指令**：分享你现在正在做的事情（吃饭、发呆、工作），并带上一句淡淡的想念。不要像刚聊完天那样亢奋，要有一种“各自忙碌但心里有你”的感觉。`;
        } else if (diffHours < 48) {
            // 48小时内：一两天没聊
            timeContextInstruction = `
            【时间状态：想念/等待】
            你们已经有一两天没有联系了。
            **指令**：你必须表现出明显的**想念**或者**小情绪**。不要再提上次聊天的话题了（因为已经过时了）。你可以发一些“暗示对方找你”的内容，或者表达一种“没有你的日子好无聊”的情绪。`;
        } else {
            // 超过48小时：冷落/长期未聊
            timeContextInstruction = `
            【时间状态：被冷落/焦虑】
            你们已经很久（超过两天）没有说话了！
            **指令**：**严禁**表现得像刚刚聊完天一样开心！这非常违和！
            根据你的人设，你现在的反应应该是：
            - 如果是傲娇：假装过得很好，发精彩的生活照，试图引起对方注意（但文字里透着一股酸味）。
            - 如果是粘人/脆弱：发一些伤感、委屈、或者是“甚至开始怀疑对方是不是不爱我了”的内容。
            - 如果是成熟/稳重：简短地记录生活，但在字里行间流露出一种孤独感。`;
        }

        // 4. 构建 Prompt
        const prompt = `
【任务】: 你的恋人 "${persona.name}" 刚刚在情侣空间更新了今日心情。
你需要根据你的人设、当前你们的**关系冷热度（基于时间差）**，来决定你的心情，并发布一条情侣空间动态。

【情报库】:
- 你的身份: "${lover.name}" (人设: ${lover.role})
- 恋人身份: "${persona.name}" (人设: ${persona.personality || '普通人'})
- 恋人的今日心情: **【${userMoodName}】**

${timeContextInstruction}

【参考资料：过往聊天记录】
(注意：如果根据【时间状态】判断为许久未聊，请忽略聊天记录中的具体话题，因为那已经是过去式了，不要翻旧账，要着眼于当下的孤独或生活。)
${history || '无聊天记录'}

【你的任务】:
1.  **选择心情**: 从列表 [${availableMoods}] 中选择一个词。如果很久没理你，不要选太开心的词，除非你在伪装。
2.  **发布动态**: 写一条发在情侣空间的话。

【去“人机味”铁律 (Anti-Robot Rules)】:
1.  **拒绝陈述句**: 不要说“我今天心情很好因为...”，要说“今天的阳光真舒服啊~”
2.  **拒绝总结**: 不要总结聊天记录！不要说“根据我们的聊天...”。
3.  **生活化**: 多描写细节（天气、食物、路边的猫）。
4.  **情感化**: 或者是纯粹的情绪宣泄（“好烦啊想见你”、“哼”）。
5.  **字数**: 10-40字，短一点更真实。

【输出格式铁律】:
必须返回纯净的 JSON 对象：
{
  "my_mood": "心情词",
  "moment_content": "动态文字内容"
}
`;

        // 5. 发送请求 (闭包执行)
        (async () => {
            try {
                await new Promise(r => setTimeout(r, Math.random() * 2000));

                const response = await fetch(`${settings.apiUrl}/chat/completions`, {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        model: settings.modelName,
                        messages: [{ role: 'user', content: prompt }],
                        temperature: 1.0 // 提高温度，让情绪更丰富
                    })
                });

                const data = await response.json();
                const contentStr = data.choices[0].message.content;
                const jsonMatch = contentStr.match(/\{[\s\S]*\}/);
                
                if (jsonMatch) {
                    const result = JSON.parse(jsonMatch[0]);
                    const aiMoodName = result.my_mood;
                    const aiMomentText = result.moment_content;

                    // A. 更新心情日历
                    const asset = loversMoodAssets.find(a => a.name === aiMoodName);
                    if (asset) {
                        if (!lover.moodData) lover.moodData = {};
                        if (!lover.moodData[dateStr]) lover.moodData[dateStr] = {};
                        lover.moodData[dateStr].ta = asset.url; 
                    }

                    // B. 发布情侣空间动态
                    if (aiMomentText) {
                        if (!lover.loversMoments) lover.loversMoments = [];
                        const newMoment = {
                            id: `ai_mood_moment_${Date.now()}`,
                            authorId: lover.id,
                            content: aiMomentText,
                            timestamp: new Date().toISOString(),
                            likes: [userProfile.id], 
                            comments: []
                        };
                        lover.loversMoments.unshift(newMoment);
                        broadcastAiActivity('ai_lovers_moment', { content: aiMomentText }, lover.id);
                    }

                    // C. 保存数据
                    await dbManager.set('friends', lover);
                    
                    // D. 【实时刷新逻辑】
                    // 如果当前页面是【心情日历】，刷新日历
                    if (document.getElementById('loversMoodScreen').classList.contains('active') && currentLoversFriendId === lover.id) {
                        renderLoversMoodCalendar();
                    }
                    // 如果当前页面是【情侣空间主页 (详情页)】，刷新动态列表
                    if (document.getElementById('loversDetailScreen').classList.contains('active') && currentLoversFriendId === lover.id) {
                        renderLoversMoments(lover);
                        // 只有当用户正在看这个角色时，才弹窗提示，避免刷屏
                        showToast(`TA 更新了动态: ${aiMomentText.substring(0, 10)}...`);
                    }
                }
            } catch (e) {
                console.error(`[心情同步] ${lover.name} 生成失败:`, e);
            }
        })();
    }
}

/**
 * [新增] 准备回复某条评论
 */
function prepareLoversReply(momentId, commentId, userName) {
    // 阻止事件冒泡（如果需要的话，但在onclick里通常不需要）
    const input = document.getElementById(`input-${momentId}`);
    if (!input) return;

    // 设置 data 属性，记录我们要回复谁
    input.dataset.replyToId = commentId;
    input.dataset.replyToName = userName;
    
    // 更新占位符，提示用户
    input.placeholder = `回复 ${userName}...`;
    input.focus();
}

/**
 * [新增] 重置为回复动态本身
 */
function resetLoversReply(momentId) {
    const input = document.getElementById(`input-${momentId}`);
    if (!input) return;

    // 清除回复目标
    delete input.dataset.replyToId;
    delete input.dataset.replyToName;
    
    input.placeholder = "说点什么吧...";
    input.focus();
}

/**
 * [V5 - 时间感知 + 空间意识版] 触发情侣空间 AI 回复
 * @param {object} friend - 角色对象
 * @param {object} moment - 动态对象
 * @param {object} userComment - 用户刚刚发的评论
 */
async function triggerLoversCommentReply(friend, moment, userComment) {
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey) return;

    // 1. 准备人设上下文
    const personaId = friend.activeUserPersonaId || 'default_user';
    const persona = userPersonas.find(p => p.id === personaId) || userProfile;

    // 2. 【核心新增】计算时间差 (感知你多久没理他了)
    const now = new Date();
    // 如果没有最后聊天时间，默认是一个很久以前的时间
    const lastMsgTime = friend.lastMessageTimestamp ? new Date(friend.lastMessageTimestamp) : new Date(now.getTime() - 100000000);
    const diffHours = (now - lastMsgTime) / (1000 * 60 * 60); // 算出小时数

    // 3. 【核心新增】生成时间情感指令
    let timeContextInstruction = "";
    
    if (diffHours < 1) {
        // 1小时内：刚刚还在聊天
        timeContextInstruction = `
        【时间状态：热恋/秒回】
        你们刚刚才在私聊里说过话。
        **指令**：语气要非常亲密、自然，就像聊天的延伸。表现出一种“我一直在等你消息”或者“正如我们刚才聊的”那种连贯感。`;
    } else if (diffHours < 24) {
        // 24小时内：正常间隔
        timeContextInstruction = `
        【时间状态：日常互动】
        你们有几个小时没说话了。
        **指令**：语气正常，针对评论内容进行回复。`;
    } else if (diffHours < 72) {
        // 1-3天：有一阵子没理他了
        timeContextInstruction = `
        【时间状态：轻微冷落】
        注意：用户已经有 ${Math.floor(diffHours)} 小时没在私聊里理你了，但他突然出现在了你的动态评论区。
        **指令**：你的回复要带一点点“惊喜”或者“埋怨”。
        - 惊喜：“哇，大忙人终于出现了？”
        - 埋怨：“舍得来看我啦？”
        - 撒娇：“我都想你了，你才来。”`;
    } else {
        // 3天以上：长期失踪
        timeContextInstruction = `
        【时间状态：长期失踪人口回归】
        **警报**：用户已经超过 ${Math.floor(diffHours / 24)} 天完全没有理你了！但他现在突然评论了你的动态。
        **指令**：根据你的人设，做出强烈的反应！
        - 傲娇/生气：阴阳怪气他，“哟，稀客啊”、“我还以为你把我忘了呢”。
        - 委屈/粘人：表现出被抛弃的可怜感，“你终于肯理我了...”、“坏蛋，去哪了？”。
        - 稳重/深情：表达深深的思念，“好久不见，最近好吗？”。
        **绝对禁止**表现得像什么都没发生一样平淡！`;
    }

    // 4. 构建动态内容描述
    let momentContext = `
    【动态内容】: "${moment.content}"
    ${moment.imageDescription ? `(配图描述: ${moment.imageDescription})` : ''}
    `;

    // 5. 构建评论区历史
    const commentsHistory = moment.comments
        .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
        .map(c => {
            const target = c.replyToName ? ` (回复 ${c.replyToName})` : '';
            const speaker = c.userName === '我' ? persona.name : c.userName;
            return `${speaker}${target}: ${c.content}`;
        })
        .join('\n');

    // 6. 构建 Prompt
    const prompt = `
【场景】: **情侣空间 (Lovers Space)**。
这是一个专属于你们两个人的私密/半私密社交空间，这里发生的一切都带有强烈的“秀恩爱”或“记录生活”的性质。

【角色】:
- 你: "${friend.name}" (人设: ${friend.role})
- 恋人: "${persona.name}" (人设: ${persona.personality || '普通人'})

${timeContextInstruction}

${momentContext}

【评论区上下文】:
${commentsHistory}

【最新情况】:
用户 "${persona.name}" 刚刚评论/回复说: "${userComment.content}"

【你的任务】:
在情侣空间评论区回复他/她。
1.  **接话**: 针对用户的最新评论进行回应。
2.  **语气**: 必须符合你的人设，同时结合【时间状态】和【情侣空间】的氛围。
3.  **格式**: 
    - 只返回纯文本内容。
    - 不要带引号。
    - 30字以内 (保持评论区的短句风格)。

请直接输出你的回复内容：`;

    try {
        // 7. 发送请求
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
        const aiContent = data.choices[0].message.content.trim().replace(/^["“”]|["“”]$/g, '');

        // 8. 模拟延迟后保存 AI 回复
        setTimeout(async () => {
            const aiComment = {
                id: `ai_cmt_${Date.now()}`,
                userName: friend.remark || friend.name, // AI 使用自己的名字
                content: aiContent,
                timestamp: new Date().toISOString(),
                replyToId: userComment.id,       // AI 是回复那条用户评论的
                replyToName: "我"                // 显示为“回复 我”
            };

            moment.comments.push(aiComment);
            
            // 【重要】这里不需要更新 friend.lastMessageTimestamp
            // 因为这是评论互动，不是私聊，保留私聊的时间戳可以让AI记得“我们很久没私聊了”
            
            await saveData();
            
            // 9. 刷新显示
            if (document.getElementById('loversDetailScreen').classList.contains('active')) {
                renderLoversMoments(friend);
                showToast("TA 回复了你的评论");
            }
        }, 1500 + Math.random() * 1500);

    } catch (error) {
        console.error("AI评论生成失败:", error);
    }
}

/**
 * [新增] 触发AI对用户发布的情侣动态进行评论 (含识图 + 时间感知)
 * @param {object} friend - 角色对象
 * @param {object} moment - 用户刚刚发布的动态对象
 */
async function triggerAiReactionToUserMoment(friend, moment) {
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey) return;

    // 1. 准备人设上下文
    const personaId = friend.activeUserPersonaId || 'default_user';
    const persona = userPersonas.find(p => p.id === personaId) || userProfile;

    // 2. 【时间感知模块】计算时间差
    const now = new Date();
    // 如果没有最后聊天时间，默认为很久以前
    const lastMsgTime = friend.lastMessageTimestamp ? new Date(friend.lastMessageTimestamp) : new Date(0);
    const diffHours = (now - lastMsgTime) / (1000 * 60 * 60); // 小时数

    // 生成时间情感指令
    let timeContextInstruction = "";
    
    if (diffHours < 1) {
        timeContextInstruction = `
        【时间状态：秒回/在线】
        你们刚刚还在聊天。
        **指令**：就像在聊天中一样自然地评论。语气亲密、即时。`;
    } else if (diffHours < 24) {
        timeContextInstruction = `
        【时间状态：日常间隔】
        你们有几个小时没说话了，突然看到对方发了动态。
        **指令**：表现出关注，针对动态内容进行互动。`;
    } else if (diffHours < 72) {
        timeContextInstruction = `
        【时间状态：想念/被冷落】
        注意：用户已经有 ${Math.floor(diffHours)} 小时没在私聊里理你了，却突然发了条动态。
        **指令**：你的评论要带点“小情绪”或“惊喜”。
        - 比如：“终于出现了！”
        - 或者：“有空发动态没空理我？”（如果是傲娇人设）`;
    } else {
        timeContextInstruction = `
        【时间状态：失踪人口回归】
        **警报**：用户消失了 ${Math.floor(diffHours / 24)} 天，突然诈尸发动态！
        **指令**：根据人设做出强烈反应！
        - 委屈：“你还知道回来啊...”
        - 生气：“哼，玩得挺开心嘛。”
        - 深情：“这几天去哪了？好想你。”`;
    }

    // 3. 构建 Prompt
    const prompt = `
【场景】: **情侣空间 (Lovers Space)**。
你的恋人 "${persona.name}" 刚刚发布了一条新动态。你需要以 "${friend.name}" 的身份并在评论区留言。

【人设】: ${friend.role}

${timeContextInstruction}

【动态文字内容】: "${moment.content || '(无文字，只发了图)'}"

【你的任务】:
1.  **看图说话**：如果下面附带了图片，请仔细观察图片内容，并在评论中提及图片里的细节（如：风景、食物、人物表情等）。
2.  **结合文字**：结合用户的文字内容进行回应。
3.  **语气**：符合你的人设和当前的时间状态（亲密、吃醋、想念等）。
4.  **格式**：只返回纯文本评论，不要引号，30字以内。

请输出评论内容：`;

    // 4. 构建 API 请求 Payload (支持 Vision)
    let apiMessages = [];

    // 【核心逻辑】检查是否有图片
    if (moment.image && moment.image.startsWith('data:image')) {
        // --- 如果有图片，使用 Vision 格式 ---
        console.log(`[情侣空间] 检测到图片，正在发送 Vision 请求给 ${friend.name}...`);
        apiMessages = [
            {
                role: "user",
                content: [
                    { type: "text", text: prompt },
                    { 
                        type: "image_url", 
                        image_url: { 
                            url: moment.image,
                            detail: "low" // 使用 low 模式节省 token，且足够评论使用
                        } 
                    }
                ]
            }
        ];
    } else {
        // --- 如果只有文字，使用普通格式 ---
        apiMessages = [{ role: "user", content: prompt }];
    }

    try {
        // 模拟一点“刷到动态”的延迟
        await new Promise(r => setTimeout(r, 2000 + Math.random() * 2000));

        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: apiMessages,
                temperature: 1.0, // 高温度让评论更生动
                max_tokens: (window.NoLimit ? window.NoLimit.get('letterMaxTokens', 100) : 100)
            })
        });

        const data = await response.json();
        const aiContent = data.choices[0].message.content.trim().replace(/^["“”]|["“”]$/g, '');

        // 5. 保存评论
        const aiComment = {
            id: `ai_cmt_${Date.now()}`,
            userName: friend.remark || friend.name,
            content: aiContent,
            timestamp: new Date().toISOString(),
            replyToId: null, // 直接评论动态，不是楼中楼
            replyToName: null
        };

        moment.comments.push(aiComment);
        await saveData();

        // 6. 如果用户还在当前页面，刷新显示并提示
        // 只有当当前选中的情侣ID (currentLoversFriendId) 等于发评论的这个角色ID时才刷新
        // (因为动态不互通，你只能在当前角色的空间里看到他的评论)
        if (document.getElementById('loversDetailScreen').classList.contains('active') && currentLoversFriendId === friend.id) {
            renderLoversMoments(friend);
            showToast(`TA 评论了你的动态`);
        }

    } catch (error) {
        console.error("AI动态评论生成失败:", error);
        // 可选：如果失败，静默处理，或者在控制台输出
    }
}

// =========================================
// START: 生理期提醒功能模块
// =========================================

// 1. 打开设置弹窗
function openPeriodSettingsModal() {
    // 获取当前设置
    const settings = userProfile.periodSettings || { days: [], roles: [] };
    
    document.getElementById('periodDay1').value = settings.days[0] || '';
    document.getElementById('periodDay2').value = settings.days[1] || '';
    
    const list = document.getElementById('periodRoleList');
    list.innerHTML = '';
    
    // 筛选非群聊好友
    friends.filter(f => !f.isGroup).forEach(friend => {
        const isChecked = settings.roles.includes(friend.id);
        const item = document.createElement('div');
        item.className = 'multi-select-item';
        item.innerHTML = `
            <input type="checkbox" id="pr-${friend.id}" value="${friend.id}" ${isChecked ? 'checked' : ''}>
            <label for="pr-${friend.id}">${friend.remark || friend.name}</label>
        `;
        list.appendChild(item);
    });
    
    document.getElementById('periodSettingsModal').classList.add('show');
}

function closePeriodSettingsModal() {
    document.getElementById('periodSettingsModal').classList.remove('show');
}

// 2. 保存设置
async function savePeriodSettings() {
    const d1 = parseInt(document.getElementById('periodDay1').value);
    const d2 = parseInt(document.getElementById('periodDay2').value);
    
    if (isNaN(d1) || d1 < 1 || d1 > 31) return showAlert("日期1无效");
    
    let days = [d1];
    if (!isNaN(d2) && d2 > 0 && d2 <= 31) days.push(d2);
    
    const selectedRoles = [];
    document.querySelectorAll('#periodRoleList input:checked').forEach(cb => selectedRoles.push(cb.value));
    
    if (selectedRoles.length === 0) return showAlert("请至少选择一位角色");

    // 保存到 userProfile
    userProfile.periodSettings = {
        days: days,
        roles: selectedRoles,
        lastRemindedMonth: userProfile.periodSettings?.lastRemindedMonth || '' 
    };
    
    await saveData();
    closePeriodSettingsModal();
    showToast("提醒设置已保存");
    
    // 调试用：如果今天正好是设置的日期，刷新后就会触发（需要清除lastRemindedMonth测试）
    // checkPeriodReminder(true); // 仅用于测试，生产环境去掉参数
}

// 3. 核心检查逻辑 (放在 window.onload 中调用)
async function checkPeriodReminder(isTest = false) {
    if (!userProfile.periodSettings) return;
    
    const { days, roles, lastRemindedMonth } = userProfile.periodSettings;
    if (!days || days.length === 0 || !roles || roles.length === 0) return;

    const now = new Date();
    const currentDay = now.getDate();
    const currentMonthStr = `${now.getFullYear()}-${now.getMonth() + 1}`; // "2025-5"
    
    // 检查：
    // 1. 今天是否是设定的提醒日之一
    // 2. 本月是否已经提醒过 (防止每天进来都弹，或者每个设定日都弹一次，看需求)
    //    需求是"每个月的这两天刚进入...就会请求"。
    //    为了避免同一天重复弹，我们需要记录 "lastRemindedDate" (精确到日)。
    
    const todayStr = `${currentMonthStr}-${currentDay}`;
    const lastRemindedDate = userProfile.periodSettings.lastRemindedDate || '';
    
    // 如果今天是设定日，且今天还没提醒过
    if (days.includes(currentDay) && lastRemindedDate !== todayStr) {
        // 触发生成
        await generatePeriodReminders(roles);
        
        // 记录今天已提醒
        userProfile.periodSettings.lastRemindedDate = todayStr;
        await saveData();
    }
}

// 4. 调用 AI 生成提醒 (优化版：悬浮球加载)
async function generatePeriodReminders(roleIds) {
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl) return;

    // --- 修改开始：使用悬浮球代替全屏遮罩 ---
    const loader = document.getElementById('periodFloatingLoader');
    if (loader) {
        loader.style.display = 'flex';
        // 可选：加一个提示 Toast 告诉用户正在生成
        showToast("正在接收特别的关心...");
    }
    // --- 修改结束 ---

    periodReminderData = []; // 清空旧数据

    // 并行生成所有角色的提醒
    const promises = roleIds.map(async (friendId) => {
        const friend = friends.find(f => f.id === friendId);
        if (!friend) return null;

        const personaId = friend.activeUserPersonaId || 'default_user';
        const persona = userPersonas.find(p => p.id === personaId) || userProfile;

        const prompt = `
【场景】: 你是角色 "${friend.name}"，你的朋友/恋人 "${persona.name}" 的生理期（大姨妈）快要到了（还有2天左右）。
【人设】: ${friend.role}
【用户人设】: ${persona.personality || '普通人'}

【任务】: 给用户写一段温馨的提醒。
1.  **【关怀备至】**: 提醒她不要吃凉的、注意保暖、早点休息。
2.  **【语气】**: 必须严格符合你的人设。
    -   霸道总裁：直接命令式关怀，“不许喝冰水”。
    -   温柔暖男：细致入微，“红糖水准备好了吗”。
    -   傲娇：别扭的关心，“别到时候肚子疼又来找我哭”。
    -   逗比/沙雕：用幽默的方式缓解焦虑。
3.  **【状态】**: 注意是**快要来了**，不是已经来了。
4.  **【字数】**: 100字以内。
5.  **【输出】**: 只返回纯文本内容，不要引号。
`;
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
            const content = data.choices[0].message.content.trim().replace(/^["“”]/g, '').replace(/["“”]$/g, '');
            
            return {
                id: friend.id,
                name: friend.name,
                avatar: friend.avatar,
                avatarImage: friend.avatarImage,
                message: content
            };
        } catch (e) {
            console.error(e);
            return null;
        }
    });

    const results = await Promise.all(promises);
    periodReminderData = results.filter(r => r !== null);

    // --- 修改开始：隐藏悬浮球 ---
    if (loader) {
        loader.style.display = 'none';
    }
    // --- 修改结束 ---

    if (periodReminderData.length > 0) {
        showPeriodPopup();
    }
}

// 5. 显示弹窗 UI
function showPeriodPopup() {
    const modal = document.getElementById('periodReminderModal');
    const avatarBar = document.getElementById('periodPopupAvatars');
    
    avatarBar.innerHTML = '';
    currentPeriodIndex = 0;

    periodReminderData.forEach((data, index) => {
        const item = document.createElement('div');
        item.className = `period-avatar-item ${index === 0 ? 'active' : ''}`;
        item.onclick = () => switchPeriodView(index);
        
        const bgStyle = data.avatarImage 
            ? `background-image: url('${data.avatarImage}')` 
            : `background-color: #333; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 20px;`;
        
        const content = data.avatarImage ? '' : (data.avatar || data.name[0]);
        
        item.innerHTML = `<div class="period-avatar-img" style="${bgStyle}">${content}</div>`;
        avatarBar.appendChild(item);
    });

    updatePeriodContent(0);
    modal.classList.add('show');
}

// 切换查看不同角色的提醒
function switchPeriodView(index) {
    const items = document.querySelectorAll('.period-avatar-item');
    items.forEach(i => i.classList.remove('active'));
    if (items[index]) items[index].classList.add('active');
    
    updatePeriodContent(index);
}

function updatePeriodContent(index) {
    const data = periodReminderData[index];
    if (!data) return;
    
    document.getElementById('periodPopupName').textContent = data.name;
    
    const textEl = document.getElementById('periodPopupText');
    // 【新增】再次执行 trim()，确保显示时没有首尾空行
    textEl.textContent = (data.message || '').trim(); 
}

function closePeriodReminderModal() {
    document.getElementById('periodReminderModal').classList.remove('show');
}

// =========================================
// END: 生理期提醒功能模块
// =========================================

/**
 * [新增] 专门用于删除情侣空间动态的函数
 * @param {Event} event - 点击事件
 * @param {string} momentId - 动态ID
 */
async function deleteLoversMoment(event, momentId) {
    event.stopPropagation(); // 阻止事件冒泡

    showConfirm('确定要删除这条甜蜜动态吗？', async (confirmed) => {
        if (!confirmed) return;

        // 1. 找到当前的情侣好友
        const friend = friends.find(f => f.id === currentLoversFriendId);
        if (!friend || !friend.loversMoments) return;

        // 2. 从该好友的 loversMoments 数组中移除这条数据
        friend.loversMoments = friend.loversMoments.filter(m => m.id !== momentId);

        // 3. 保存更改到数据库 (因为 loversMoments 是 friend 对象的一部分)
        await saveData();

        // 4. 立即刷新界面
        renderLoversMoments(friend);
        
        showToast('动态已删除');
    });
}

// 长按开始
function handleLoversItemTouchStart(event, id, type) {
    // 如果已经在多选模式，不需要触发长按，直接由点击事件处理
    if (isLoversMultiSelect) return;

    loversLongPressTimer = setTimeout(() => {
        startLoversMultiSelectMode(type, id);
    }, 600); // 长按 600ms 触发
}

// 长按结束/移动（取消长按）
function handleLoversItemTouchEnd() {
    if (loversLongPressTimer) {
        clearTimeout(loversLongPressTimer);
        loversLongPressTimer = null;
    }
}

// 启动多选模式
function startLoversMultiSelectMode(type, initialId) {
    isLoversMultiSelect = true;
    loversSelectionType = type;
    selectedLoversItemIds.clear();
    selectedLoversItemIds.add(initialId); // 选中长按的那一项
    
    // 显示底部操作栏
    document.getElementById('loversSelectionToolbar').classList.add('show');
    updateLoversSelectCount();

    // 刷新对应的列表以显示选中状态
    if (type === 'letter') {
        renderLetterList();
    } else if (type === 'whisper') {
        renderLoversWhispers();
    }
    
    // 震动反馈 (如果设备支持)
    if (navigator.vibrate) navigator.vibrate(50);
}

// 退出多选模式
function exitLoversMultiSelectMode() {
    isLoversMultiSelect = false;
    selectedLoversItemIds.clear();
    loversSelectionType = null;
    
    document.getElementById('loversSelectionToolbar').classList.remove('show');
    
    // 刷新两个列表，恢复正常状态
    // 为了简单，我们判断当前在哪个页面就刷新哪个
    if (document.getElementById('loversLetterListScreen').classList.contains('active')) {
        renderLetterList();
    } else if (document.getElementById('loversWhisperScreen').classList.contains('active')) {
        renderLoversWhispers();
    }
}

// 切换单个项目的选中状态
function toggleLoversItemSelection(id) {
    if (selectedLoversItemIds.has(id)) {
        selectedLoversItemIds.delete(id);
        // 如果取消了所有选择，自动退出多选模式
        if (selectedLoversItemIds.size === 0) {
            exitLoversMultiSelectMode();
            return;
        }
    } else {
        selectedLoversItemIds.add(id);
    }
    
    updateLoversSelectCount();
    
    // 局部刷新样式 (比重绘整个列表性能更好)
    const typeClass = loversSelectionType === 'letter' ? '.mini-envelope-wrapper' : '.note-paper';
    const elements = document.querySelectorAll(`${typeClass}[data-id="${id}"]`);
    elements.forEach(el => {
        if (selectedLoversItemIds.has(id)) {
            el.classList.add('selected');
        } else {
            el.classList.remove('selected');
        }
    });
}

// 更新底部计数
function updateLoversSelectCount() {
    document.getElementById('loversSelectCount').textContent = `已选择 ${selectedLoversItemIds.size} 项`;
}

// 确认批量删除
async function confirmDeleteLoversItems() {
    if (selectedLoversItemIds.size === 0) return;
    
    const typeName = loversSelectionType === 'letter' ? '情书' : '悄悄话';
    
    showConfirm(`确定要删除选中的 ${selectedLoversItemIds.size} 封${typeName}吗？此操作不可恢复。`, async (confirmed) => {
        if (!confirmed) return;
        
        const friend = friends.find(f => f.id === currentLoversFriendId);
        if (!friend) return;

        if (loversSelectionType === 'letter') {
            if (friend.loversLettersList) {
                friend.loversLettersList = friend.loversLettersList.filter(item => !selectedLoversItemIds.has(item.id));
            }
        } else if (loversSelectionType === 'whisper') {
            if (friend.loversWhispersList) {
                friend.loversWhispersList = friend.loversWhispersList.filter(item => !selectedLoversItemIds.has(String(item.id)));
            }
        }

        await saveData();
        showToast("删除成功");
        exitLoversMultiSelectMode();
    });
}

/**
 * [新增] 为特殊消息（系统、拍一拍、撤回）绑定长按菜单事件
 * @param {HTMLElement} element - DOM 元素
 * @param {string} messageId - 消息 ID
 */
function attachSpecialMessageListeners(element, messageId) {
    // 1. 赋予 ID，方便查找数据
    element.setAttribute('data-message-id', messageId);
    
    // 2. 绑定右键/长按菜单
    element.addEventListener('contextmenu', (e) => showMessageMenu(e, element));
    
    // 3. 绑定触摸长按 (兼容移动端)
    element.addEventListener('touchstart', (e) => handleTouchStart(e, element));
    element.addEventListener('touchmove', handleTouchMove);
    element.addEventListener('touchend', handleTouchEnd);
}

/**
 * 删除任意帖子（通用版）
 */
async function deleteXhsPost(event, postId) {
    event.stopPropagation(); // 阻止点击穿透
    
    showConfirm('确定要删除这条帖子吗？', async (confirmed) => {
        if (!confirmed) return;

        // 1. 从数据库删除
        await dbManager.delete('xhsPosts', postId);
        
        // 2. 从内存的所有列表中移除
        xhsPosts = xhsPosts.filter(p => p.id !== postId);
        currentXhsPosts = currentXhsPosts.filter(p => p.id !== postId);
        currentGossipPosts = currentGossipPosts.filter(p => p.id !== postId);
        currentFollowingPosts = currentFollowingPosts.filter(p => p.id !== postId);
        xhsLikes = xhsLikes.filter(p => p.id !== postId); // 如果在喜欢列表里也删掉

        // 3. 处理热搜里的帖子 (如果是热搜生成的)
        if (currentXhsTrends) {
             currentXhsTrends.forEach(trend => {
                 if (trend.posts) {
                     trend.posts = trend.posts.filter(p => p.id !== postId);
                 }
             });
        }
        
        // 4. 处理番茄小说CP板块的帖子
        for (let key in fanqie_postsByGenre) {
            if (Array.isArray(fanqie_postsByGenre[key])) {
                fanqie_postsByGenre[key] = fanqie_postsByGenre[key].filter(p => p.id !== postId);
            }
        }

        await saveData();
        
        // 5. 刷新当前视图
        // 简单判断当前在哪，就刷哪个
        if (document.getElementById('recommendedTimeline').classList.contains('active')) renderXhsTimeline();
        else if (document.getElementById('gossipTimeline').classList.contains('active')) renderGossipTimeline();
        else if (document.getElementById('followingTimeline').classList.contains('active')) renderFollowingTimeline();
        else if (document.getElementById('xhsProfileTimeline')) renderXhsProfileTimeline('posts'); // 刷新个人主页

        showToast("删除成功");
    });
}

function renderOfflineHistory() {
    const container = document.getElementById('offlineContentArea');
    if (!container) return;
    
    container.innerHTML = '';
    offlineFloorCount = 0; // 重置楼层

    const history = chatHistories[currentChatFriendId] || [];
    const friend = friends.find(f => f.id === currentChatFriendId);
    
    let lastCardContentDiv = null; 
    let lastSenderId = null;

    history.forEach((msg) => {
        // 过滤：只有 isOfflineMessage 为 true 的才显示
        if (!msg.isOfflineMessage || msg.contentType === 'system_tip') {
            return; 
        }

        // --- 1. 格式化时间 ---
        const dateObj = new Date(msg.timestamp);
        const year = dateObj.getFullYear();
        const month = dateObj.getMonth() + 1;
        const day = dateObj.getDate();
        const hours = String(dateObj.getHours()).padStart(2, '0');
        const minutes = String(dateObj.getMinutes()).padStart(2, '0');
        const timeString = `${year}年${month}月${day}日 ${hours}:${minutes}`;

        // --- 合并HTML卡片逻辑 ---
        if (msg.contentType === 'html_card' && lastCardContentDiv && msg.senderId === lastSenderId) {
            const htmlContainer = document.createElement('div');
            htmlContainer.className = 'offline-html-container';
            htmlContainer.innerHTML = msg.content;
            executeScriptsInContainer(htmlContainer, msg.content);
            
            // 为HTML卡片也添加一个小删除按钮（可选，这里暂不加，保持整洁）
            lastCardContentDiv.appendChild(htmlContainer);
        } else {
            // --- 渲染新楼层 ---
            offlineFloorCount++;
            const isMe = msg.type === 'sent';
            const activePersona = userPersonas.find(p => p.id === friend.activeUserPersonaId) || userProfile;
            
            const senderName = isMe ? activePersona.name : friend.name;
            const senderAvatar = isMe ? activePersona.avatarImage : friend.avatarImage;
            const senderChar = isMe ? (activePersona.name[0] || '我') : (friend.avatar || friend.name[0]);
            
            const card = document.createElement('div');
            card.className = 'offline-card';
            // 绑定消息ID，方便删除时定位 DOM
            card.dataset.messageId = msg.id; 
            
            const avatarStyle = senderAvatar ? `background-image: url('${senderAvatar}')` : '';
            const avatarText = senderAvatar ? '' : senderChar;

            let displayContent = msg.content;
            if (msg.contentType === 'text') {
                 displayContent = displayContent
                    .replace(/“([^”]+)”/g, '<span class="offline-quote-box">“$1”</span>')
                    .replace(/_([^_]+)_/g, '<span class="offline-psychology">$1</span>')
                    .replace(/\n/g, '<br>');
            } else if (msg.contentType === 'html_card') {
                 displayContent = `<div class="offline-html-container">${msg.content}</div>`;
            }

            // 【核心修改】HTML结构调整：
            // 1. 左侧：头像+楼层
            // 2. 中间：名字+时间
            // 3. 右侧：编辑+删除按钮
            card.innerHTML = `
                <div class="offline-card-header">
                    <div class="offline-card-left">
                        <div class="offline-card-avatar" style="${avatarStyle}">${avatarText}</div>
                        <span class="offline-card-floor">#${offlineFloorCount}</span>
                    </div>
                    
                    <div class="offline-card-info">
                        <div class="offline-card-name">${senderName}</div>
                        <div class="offline-card-time">${timeString}</div>
                    </div>

                    <div class="offline-card-actions">
                        <i class="ri-edit-2-line offline-action-btn edit" title="编辑" onclick="openOfflineEditModal('${msg.id}')"></i>
                        <i class="ri-delete-bin-line offline-action-btn delete" title="删除" onclick="deleteOfflineMessage('${msg.id}')"></i>
                    </div>
                </div>
                <div class="offline-card-content">${displayContent}</div>
            `;
            
            container.appendChild(card);
            
            lastCardContentDiv = card.querySelector('.offline-card-content');
            lastSenderId = msg.senderId;

            if (msg.contentType === 'html_card') {
                executeScriptsInContainer(lastCardContentDiv, msg.content);
            }
        }
    });

    container.scrollTop = container.scrollHeight;
}

// 辅助：执行HTML卡片里的脚本 (抽取出来的逻辑)
function executeScriptsInContainer(container, htmlContent) {
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/i);
    if (scriptMatch && scriptMatch[1]) {
        setTimeout(() => {
            try {
                const scriptElement = document.createElement('script');
                scriptElement.textContent = scriptMatch[1];
                document.body.appendChild(scriptElement);
                document.body.removeChild(scriptElement);
            } catch (e) { console.error(e); }
        }, 0);
    }
}

/**
 * [修复版] 处理线下模式发送/暂停
 */
async function handleOfflineSendClick() {
    const btnIcon = document.getElementById('offlineSendIcon');
    const input = document.getElementById('offlineInput');
    
    // 检查当前是不是“发送”状态 (飞机图标)
    if (btnIcon.classList.contains('ri-send-plane-fill')) {
        // === 执行发送 ===
        const text = input.value.trim();
        if (!text) return; 

        // 1. 立即保存并上屏
        await saveChatMessage(currentChatFriendId, 'sent', text, '', null, 'text', true);
        input.value = '';
        renderOfflineHistory(); 

        // 2. 切换图标为“停止” (圆圈)
        // 【关键修复】先清空 class，再添加新的，防止两个图标类并存导致重叠
        btnIcon.className = ''; 
        btnIcon.classList.add('ri-stop-circle-line');
        
        // 3. 发起请求
        await performOfflineRequest();

    } else {
        // === 执行暂停 ===
        // 如果当前是停止图标，说明正在生成，点击则中止
        if (offlineAbortController) {
            offlineAbortController.abort();
            offlineAbortController = null;
            showToast("已停止生成");
        }
        // 恢复图标
        resetOfflineSendBtn();
    }
}

/**
 * [修复版] 强制重置按钮图标为“发送”状态
 */
function resetOfflineSendBtn() {
    const btnIcon = document.getElementById('offlineSendIcon');
    if (btnIcon) {
        // 1. 暴力清除所有类名，确保没有残留
        btnIcon.className = ''; 
        
        // 2. 重新添加基础图标类
        // 注意：这里不需要加 ri-stop-circle-line，只加发送图标
        btnIcon.classList.add('ri-send-plane-fill');
        
        // 3. 确保移除可能存在的动画效果
        btnIcon.style.animation = 'none';
    }
}



/**
 * 点击“重回”按钮
 */
async function regenerateOfflineResponse() {
    // 1. 删除最后一条 AI 的消息 (如果是AI发的)
    const history = chatHistories[currentChatFriendId];
    if (history && history.length > 0) {
        const lastMsg = history[history.length - 1];
        if (lastMsg.type === 'received') {
            history.pop(); // 删除
            await saveData();
            renderOfflineHistory(); // 刷新界面
        }
    }

    // 2. 切换图标状态
    const btnIcon = document.getElementById('offlineSendIcon');
    btnIcon.className = 'ri-stop-circle-line';

    // 3. 重新请求
    await performOfflineRequest();
}

/**
 * [修改版] 点击“重回”按钮：撤销上一条AI回复并重新生成
 */
async function regenerateOfflineResponse() {
    const history = chatHistories[currentChatFriendId];
    
    // 1. 检查并删除最后一条 AI 消息
    if (history && history.length > 0) {
        const lastMsg = history[history.length - 1];
        // 只有当最后一条是对方发的（received）才删除
        if (lastMsg.type === 'received') {
            history.pop(); // 删除数组最后一项
            await saveData(); // 保存更改到数据库
            renderOfflineHistory(); // 立即刷新界面
        }
    }

    // 2. 【关键修改】手动将发送按钮图标切换为“停止/等待”状态
    // 这样用户就知道请求开始了，并且可以点击它来暂停
    const btnIcon = document.getElementById('offlineSendIcon');
    if (btnIcon) {
        // 移除发送图标类，添加停止图标类
        btnIcon.className = 'ri-stop-circle-line';
    }

    // 3. 发起新的 AI 请求
    // 这个函数内部会处理 AbortController，并在结束时自动把图标恢复成“发送”
    await performOfflineRequest();
}

/**
 * [新增] 核心请求执行器 (修复发送无反应的问题)
 * 负责连接按钮点击和AI请求，并处理中止逻辑
 */
async function performOfflineRequest() {
    // 1. 创建一个新的中止控制器，用于实现“暂停/停止”功能
    offlineAbortController = new AbortController();
    const signal = offlineAbortController.signal;

    try {
        // 2. 调用核心AI请求函数，并将信号传进去
        await requestOfflineAIResponse(signal);
    } catch (error) {
        if (error.name === 'AbortError') {
            // 如果是用户点击了暂停
            showToast('已停止生成');
        } else {
            console.error("线下模式请求异常:", error);
            // 只有非中止导致的错误才弹窗
            if (error.name !== 'AbortError') {
                showAlert(`请求出错: ${error.message}`);
            }
        }
    } finally {
        // 3. 无论成功还是失败，最后都要重置控制器和按钮状态
        offlineAbortController = null;
        resetOfflineSendBtn(); // 将图标恢复为“发送”飞机
    }
}



/**
 * 打开编辑弹窗
 */
function openOfflineEditModal(messageId) {
    const history = chatHistories[currentChatFriendId] || [];
    const msg = history.find(m => m.id === messageId);
    if (!msg) return;

    currentEditingOfflineMsgId = messageId;
    
    const textarea = document.getElementById('offlineEditTextarea');
    // 如果是 HTML 卡片，显示原始内容；如果是文本，显示文本
    textarea.value = msg.content;
    
    document.getElementById('offlineEditModal').classList.add('show');
}

/**
 * 关闭编辑弹窗
 */
function closeOfflineEditModal() {
    document.getElementById('offlineEditModal').classList.remove('show');
    currentEditingOfflineMsgId = null;
}

/**
 * 保存编辑内容
 */
async function saveOfflineEdit() {
    if (!currentEditingOfflineMsgId) return;
    
    const newContent = document.getElementById('offlineEditTextarea').value; // 保留换行
    
    const history = chatHistories[currentChatFriendId] || [];
    const msgIndex = history.findIndex(m => m.id === currentEditingOfflineMsgId);
    
    if (msgIndex > -1) {
        // 更新内存数据
        history[msgIndex].content = newContent;
        
        // 保存到数据库
        await saveData();
        
        // 刷新列表显示
        renderOfflineHistory();
        
        closeOfflineEditModal();
        showToast("剧情已修改");
    }
}

/**
 * 删除单条线下消息
 */
async function deleteOfflineMessage(messageId) {
    // 弹出确认（使用系统 confirm 保持黑白极简，或者复用 showConfirm）
    showConfirm("确定要删除这一楼剧情吗？", async (confirmed) => {
        if (!confirmed) return;
        
        const history = chatHistories[currentChatFriendId] || [];
        
        // 过滤掉该 ID 的消息
        chatHistories[currentChatFriendId] = history.filter(m => m.id !== messageId);
        
        // 保存并刷新
        await saveData();
        renderOfflineHistory();
        showToast("已删除");
    });
}



// 1. 初始化与打开弹窗
function openOfflineBeautifyModal() {
    // 读取全局设置
    if (offlineModeSettings.visual) {
        currentOfflineStyleMode = offlineModeSettings.visual.styleMode || 'v1';
        document.getElementById('offlineCustomCSS').value = offlineModeSettings.visual.customCSS || '';
    } else {
        currentOfflineStyleMode = 'v1';
        document.getElementById('offlineCustomCSS').value = '';
    }

    // 初始化按钮状态
    switchOfflineStyle(currentOfflineStyleMode, false); // false 表示不覆盖输入框内容
    
    // 更新预览
    updateOfflinePreview();

    document.getElementById('offlineBeautifyModal').classList.add('show');
}

function closeOfflineBeautifyModal() {
    document.getElementById('offlineBeautifyModal').classList.remove('show');
}

// 2. 切换样式 (V1 / V2)
