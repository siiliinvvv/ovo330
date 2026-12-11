function selectSoupHost(type) {
    turtleSoupState.host = type;
    document.getElementById('btnSoupHostFriend').className = `uc-mode-btn ${type === 'friend' ? 'active' : ''}`;
    document.getElementById('btnSoupHostUser').className = `uc-mode-btn ${type === 'user' ? 'active' : ''}`;
    
    // 如果我是主持人，只能选指定汤（为了逻辑简单，或者你可以允许随机）
    // 这里我们允许随机，意思是系统随机发给我一个汤底
}

function selectSoupSource(type) {
    turtleSoupState.source = type;
    document.getElementById('btnSoupSourceRandom').className = `uc-mode-btn ${type === 'random' ? 'active' : ''}`;
    document.getElementById('btnSoupSourceSpecific').className = `uc-mode-btn ${type === 'specific' ? 'active' : ''}`;
    
    const hint = document.getElementById('soupSourceHint');
    if (type === 'random') hint.textContent = "随机汤：系统随机抽取汤底，未知更有趣。";
    else hint.textContent = "指定汤：进入列表选择心仪的汤底。";
}

function backToSoupSetup() {
    setActivePage('gamesApp'); // 或者不用 page，直接隐藏 select screen
    document.getElementById('turtleSoupSelectScreen').classList.remove('active');
    document.getElementById('turtleSoupSetupModal').classList.add('show');
}

function startTurtleSoupSetup() {
    const selected = document.querySelector('input[name="soupFriend"]:checked');
    if (!selected) return showToast("请选择一位好友");
    
    turtleSoupState.friendId = selected.value;
    
    document.getElementById('turtleSoupSetupModal').classList.remove('show');
    
    if (turtleSoupState.source === 'specific') {
        // 进入选题页面
        openSoupSelectionScreen();
    } else {
        // 随机选题并直接开始
        const randomSoup = TURTLE_SOUP_DB[Math.floor(Math.random() * TURTLE_SOUP_DB.length)];
        initTurtleSoupGame(randomSoup);
    }
}

// --- 2. 选题页面 ---

function openSoupSelectionScreen(isNextGameMode = false) {
    setActivePage('turtleSoupSelectScreen');
    
    // 修改返回按钮逻辑
    const navBar = document.querySelector('#turtleSoupSelectScreen .nav-bar');
    const backBtn = navBar.querySelector('.nav-btn');
    
    if (isNextGameMode) {
        // 如果是下一局模式，返回键回到游戏界面
        backBtn.onclick = () => {
            setActivePage('turtleSoupGameScreen');
        };
    } else {
        // 否则返回设置界面
        backBtn.onclick = backToSoupSetup;
    }

    const container = document.getElementById('soupLibraryList');
    container.innerHTML = '';
    
    TURTLE_SOUP_DB.forEach(soup => {
        const item = document.createElement('div');
        item.className = 'soup-item-card';
        item.onclick = () => {
            if (isNextGameMode) {
                loadNewSoupGame(soup); // 下一局模式：不清除聊天，直接加载新题
            } else {
                initTurtleSoupGame(soup); // 初始模式：清除聊天，重新初始化
            }
        };
        
        const tags = soup.tags.map(t => `<span class="soup-item-tag">${t}</span>`).join(' ');
        
        item.innerHTML = `
            <div class="soup-item-header">
                <span class="soup-item-title">${soup.title}</span>
                <span style="font-size:12px;color:#ff7a45;">选择</span>
            </div>
            <div class="soup-item-preview">${soup.surface}</div>
            <div class="soup-item-footer">
                <div class="soup-item-tags">${tags}</div>
                <span>难度: ⭐⭐⭐</span>
            </div>
        `;
        container.appendChild(item);
    });
}

// --- 3. 游戏核心初始化 ---

function initTurtleSoupGame(soupData) {
    turtleSoupState.active = true;
    turtleSoupState.currentSoup = soupData;
    turtleSoupState.clueCount = 0;
    
    const friend = friends.find(f => f.id === turtleSoupState.friendId);
    
    // 切换界面
    setActivePage('turtleSoupGameScreen');
    document.querySelector('.phone').classList.add('status-bar-hidden'); // 全屏沉浸
    
    // 渲染顶部卡片
    const tagsContainer = document.getElementById('soupGameTags');
    tagsContainer.innerHTML = soupData.tags.map(t => `<span class="soup-tag">${t}</span>`).join('');
    
    document.getElementById('soupGameSurface').innerText = soupData.surface;
    
    // 渲染主持人信息
    const hostAvatarEl = document.getElementById('soupHostAvatar');
    const hostNameEl = document.getElementById('soupHostName');
    
    if (turtleSoupState.host === 'friend') {
        // 好友是主持人
        const avatarUrl = friend.avatarImage || '';
        hostAvatarEl.style.backgroundImage = avatarUrl ? `url('${avatarUrl}')` : '';
        hostAvatarEl.style.backgroundColor = avatarUrl ? '' : '#333';
        hostAvatarEl.textContent = avatarUrl ? '' : (friend.avatar || friend.name[0]);
        hostNameEl.textContent = `主持人: ${friend.remark || friend.name}`;
        
        // 初始消息：好友发布汤面
        addSoupLog(friend.name, `汤面已出，请提问吧。（只能问 是/不是 的问题哦）`, 'ai');
        
    } else {
        // 我是主持人
        const avatarUrl = userProfile.avatarImage || '';
        hostAvatarEl.style.backgroundImage = avatarUrl ? `url('${avatarUrl}')` : '';
        hostAvatarEl.style.backgroundColor = avatarUrl ? '' : '#333';
        hostAvatarEl.textContent = avatarUrl ? '' : userProfile.name[0];
        hostNameEl.textContent = `主持人: 我`;
        
        addSoupLog("系统", `你已成为主持人。请等待 ${friend.name} 提问。`, 'sys');
        
        // 触发AI猜题
        setTimeout(() => requestTurtleSoupAIResponse(null, 'start_guessing'), 1000);
    }
    
    // 清空聊天
    document.getElementById('soupChatArea').innerHTML = '';
}

// --- 4. 游戏内交互 ---

// 显示汤底 (权限控制)
function showSoupAnswer() {
    const soup = turtleSoupState.currentSoup;
    const content = document.getElementById('soupAnswerContent');
    
    if (turtleSoupState.host === 'friend') {
        // 好友主持：点击汤底 = 认输/查看答案
        showConfirm("查看汤底意味着认输/游戏结束，确定吗？", (confirmed) => {
            if (confirmed) {
                content.innerText = soup.bottom;
                document.getElementById('soupAnswerModal').classList.add('show');
                addSoupLog("系统", "你查看了汤底，游戏结束。", "sys");
                // 可选：触发AI嘲讽或安慰
            }
        });
    } else {
        // 我主持：随时可看，作为参考
        content.innerText = `【汤底 (仅主持人可见)】\n${soup.bottom}`;
        document.getElementById('soupAnswerModal').classList.add('show');
    }
}

// 处理线索按钮
async function handleSoupClue() {
    const friend = friends.find(f => f.id === turtleSoupState.friendId);
    
    if (turtleSoupState.clueCount >= turtleSoupState.maxClues) {
        return showToast("线索次数已用尽 (3/3)");
    }
    
    if (turtleSoupState.host === 'friend') {
        // 好友主持：我请求线索
        // 发送请求消息
        addSoupLog("我", "需要提示线索", "user");
        turtleSoupState.clueCount++;
        
        // 触发AI判定给不给
        await requestTurtleSoupAIResponse("用户请求线索", "give_clue");
        
    } else {
        // 我主持：选择线索发送给AI
        const list = document.getElementById('soupClueList');
        list.innerHTML = '';
        turtleSoupState.currentSoup.clues.forEach(clue => {
            const item = document.createElement('div');
            item.className = 'soup-clue-item';
            item.innerText = clue;
            item.onclick = () => {
                sendClueAsHost(clue);
                document.getElementById('soupClueSelectModal').classList.remove('show');
            };
            list.appendChild(item);
        });
        document.getElementById('soupClueSelectModal').classList.add('show');
    }
}

function sendClueAsHost(clueText) {
    addSoupLog("我", `[线索] ${clueText}`, "user");
    turtleSoupState.clueCount++;
    // 触发AI根据线索继续猜
    requestTurtleSoupAIResponse(clueText, "receive_clue");
}

// 发送消息
async function sendSoupMessage() {
    const input = document.getElementById('soupInput');
    const text = input.value.trim();
    if (!text) return;
    
    if (turtleSoupState.host === 'friend') {
        // 我是猜题者：提问
        addSoupLog("我", text, "user");
        input.value = '';
        
        // 触发AI回答 Yes/No
        await requestTurtleSoupAIResponse(text, "answer_question");
        
    } else {
        // 我是主持人：回答 Yes/No
        addSoupLog("我", text, "user");
        input.value = '';
        
        // 触发AI继续猜
        await requestTurtleSoupAIResponse(text, "continue_guessing");
    }
}

// 渲染日志气泡
function addSoupLog(name, text, type) {
    const container = document.getElementById('soupChatArea');
    const div = document.createElement('div');
    
    if (type === 'sys') {
        div.className = 'soup-system-msg';
        div.innerText = text;
    } else {
        div.className = `message ${type === 'user' ? 'sent' : 'received'}`;
        // 简单复用聊天气泡样式，或者自定义
        const friend = friends.find(f => f.id === turtleSoupState.friendId);
        let avatarHtml = '';
        
        if (type === 'user') {
            avatarHtml = userProfile.avatarImage 
                ? `<div class="chat-avatar" style="background-image: url('${userProfile.avatarImage}')"></div>` 
                : `<div class="chat-avatar">${userProfile.name[0]}</div>`;
        } else {
            avatarHtml = friend.avatarImage 
                ? `<div class="chat-avatar" style="background-image: url('${friend.avatarImage}')"></div>` 
                : `<div class="chat-avatar">${friend.name[0]}</div>`;
        }

        const bubbleHtml = `<div class="message-content" style="background:${type==='user'?'#ff7a45':'#fff'}; color:${type==='user'?'#fff':'#000'};">${text}</div>`;
        
        div.innerHTML = type === 'user' ? (bubbleHtml + avatarHtml) : (avatarHtml + bubbleHtml);
    }
    
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

// --- 5. AI 核心逻辑 ---

// --- 5. AI 核心逻辑 (修正优化版) ---

async function requestTurtleSoupAIResponse(userInput, mode) {
    if (turtleSoupState.isProcessing) return;
    turtleSoupState.isProcessing = true;

    const friend = friends.find(f => f.id === turtleSoupState.friendId);
    const settings = await getGameEffectiveSettings(); // 使用游戏专用API配置
    const activePersona = userPersonas.find(p => p.id === friend.activeUserPersonaId) || userProfile;

    if (!settings.apiKey) {
        turtleSoupState.isProcessing = false;
        return showToast("请先配置API");
    }

    // --- 1. UI 加载反馈 ---
    const sendBtnIcon = document.querySelector('.soup-send-btn i');
    if(sendBtnIcon) {
        sendBtnIcon.className = 'ri-loader-4-line fa-spin'; // 按钮转圈
    }
    showToast("对方正在思考...");

    // 读取最近20条游戏记录
    const chatArea = document.getElementById('soupChatArea');
    const logs = Array.from(chatArea.querySelectorAll('.message')).slice(-20).map(el => {
        const isMe = el.classList.contains('sent');
        const content = el.querySelector('.message-content').innerText;
        return isMe ? `用户: ${content}` : `${friend.name}: ${content}`;
    }).join('\n');

    let taskInstruction = "";
    
    // 根据模式构建任务指令
    if (mode === 'answer_question') {
        // AI 是主持人
        taskInstruction = `
【当前状态】: 你是主持人。用户问了: "${userInput}"。
【任务】: 
1. 判断用户的问题与【汤底】的关系。
2. **回答规则**: 必须且只能回答: "是"、"不是"、"不重要"、"没关系"、"是个好问题" 这几类词，加上符合你人设的一两句短评。
3. **特殊情况**: 如果用户猜到了核心真相，输出特殊标记: "[SUCCESS] (你的祝贺语)"。
4. **禁止**: 严禁直接泄露汤底！严禁使用 Markdown (如 **加粗**)。
`;
    } 
    else if (mode === 'give_clue') {
        // AI 是主持人 (给线索)
        const clueIndex = turtleSoupState.clueCount - 1;
        const clue = turtleSoupState.currentSoup.clues[clueIndex] || "没有更多线索了，再仔细想想汤面？";
        taskInstruction = `
【当前状态】: 用户请求提示。
【任务】: 请用符合你人设的语气，把这条线索告诉用户: "${clue}"。
`;
    }
    else if (mode.includes('guessing') || mode === 'receive_clue') {
        // AI 是猜题者
        taskInstruction = `
【当前状态】: 你是猜题者。用户是主持人。
${mode === 'continue_guessing' ? `用户刚才回答: "${userInput}"` : ''}
${mode === 'receive_clue' ? `用户给了线索: "${userInput}"` : ''}
【任务】: 
1. 根据汤面和线索推理真相。
2. 提出一个 "是/不是" 的问题。
3. **禁止**: 严禁一次问多个问题。严禁使用 Markdown。
4. 如果遇到瓶颈，输出特殊标记: "[REQUEST_CLUE] (你的撒娇/求助语)"。
5**必须**严格遵守和贴合人设，不可以ooc！！
`;
    }

let soupBottomInfo = "";
    if (turtleSoupState.host === 'friend') {
        soupBottomInfo = turtleSoupState.currentSoup.bottom; // AI主持，给答案
    } else {
        soupBottomInfo = "（未知，严禁偷看！你需要通过向用户提问来推理出这个真相）"; // AI猜题，隐藏答案
    }

    const prompt = `
【游戏】: 海龟汤 (情境猜谜)
【你的身份】: "${friend.name}" (人设: ${friend.role})
【用户身份】: "${activePersona.name}"
【汤面】: ${turtleSoupState.currentSoup.surface}
【汤底(真相)】: ${soupBottomInfo}

【游戏记录】:
${logs}

${taskInstruction}

【【【输出格式铁律 (必须严格遵守)】】】
1.  **JSON数组**: 你的回复必须是一个纯净的 JSON 字符串数组 \`[]\`。
2.  **分条发送**: 为了模拟真实聊天，请将你的回复拆分成 1-3 条短消息。
3.  **禁止Markdown**: **绝对禁止**使用星号 \`*\`、波浪线 \`~\` 等 Markdown 符号。
4.  **口语化**: 像真人一样说话，不要长篇大论。
5**必须**严格遵守和贴合人设，不可以ooc！！

【JSON示例】:
["不是哦。", "这个方向不对，再想想。"]
或
["是！", "你太聪明了！"]
或
["是个好问题...", "但是和死因无关。"]

现在，请输出 JSON 数组：`;

    // --- 核心执行函数 (用于重试) ---
    const executeRequest = async () => {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: settings.modelName, messages: [{ role: 'user', content: prompt }], temperature: 0.8 })
        });

        if (!response.ok) throw new Error("API请求失败");

        const data = await response.json();
        const rawContent = data.choices[0].message.content;
        
        let messages = [];
        try {
            const jsonMatch = rawContent.match(/\[[\s\S]*\]/);
            messages = jsonMatch ? JSON.parse(jsonMatch[0]) : [rawContent.trim().replace(/^["“”]|["“”]$/g, '')];
        } catch (e) {
            messages = [rawContent.trim()]; // 兜底
        }

        // 逐条发送消息
        for (let msgContent of messages) {
            // 清理可能残留的 Markdown
            msgContent = msgContent.replace(/\*\*/g, '').replace(/\*/g, '');

            // 处理特殊指令
            if (msgContent.includes("[SUCCESS]")) {
                msgContent = msgContent.replace("[SUCCESS]", "").trim();
                setTimeout(() => {
                    showConfirm("游戏胜利！要查看完整汤底吗？", (yes) => {
                        if (yes) showSoupAnswer();
                    });
                }, 2000);
            }
            if (msgContent.includes("[REQUEST_CLUE]")) {
                msgContent = msgContent.replace("[REQUEST_CLUE]", "").trim();
                showToast("AI 向你求助了！");
            }

            await new Promise(r => setTimeout(r, 600 + Math.random() * 500)); // 模拟输入延迟
            addSoupLog(friend.name, msgContent, 'ai');
        }
    };

    // --- 错误处理 ---
    try {
        await executeRequest();
    } catch (e) {
        console.error(e);
        // 弹出带重回按钮的错误框
        await handleGameApiError(
            e,
            executeRequest, // 重试回调
            () => addSoupLog("系统", "AI 掉线了，请重试。", "sys") // 跳过回调
        );
    } finally {
        turtleSoupState.isProcessing = false;
        // 恢复按钮图标
        if(sendBtnIcon) sendBtnIcon.className = 'ri-send-plane-fill';
    }
}

// 结束游戏
function manualEndSoupGame() {
    showConfirm("确定结束本局游戏吗？", (yes) => {
        if(yes) {
            // 显示汤底
            document.getElementById('soupAnswerContent').innerText = turtleSoupState.currentSoup.bottom;
            document.getElementById('soupAnswerModal').classList.add('show');
            // 关闭后退出
            const closeBtn = document.querySelector('#soupAnswerModal .modal-btn-confirm');
            const oldOnClick = closeBtn.onclick;
            closeBtn.onclick = () => {
                document.getElementById('soupAnswerModal').classList.remove('show');
                quitTurtleSoup();
                closeBtn.onclick = oldOnClick; // 恢复
            };
        }
    });
}

function quitTurtleSoup() {
    turtleSoupState.active = false;
    document.querySelector('.phone').classList.remove('status-bar-hidden');
    setActivePage('gamesApp');
}

// 1. 打开下一局设置弹窗
function openNextSoupSetup() {
    // 重置配置为当前状态或默认
    nextSoupConfig.host = turtleSoupState.host; // 默认沿用上一局主持人
    nextSoupConfig.source = 'random'; // 默认随机

    // 更新UI显示
    selectNextSoupHost(nextSoupConfig.host);
    selectNextSoupSource('random');

    document.getElementById('turtleSoupNextGameModal').classList.add('show');
}

// 2. 切换主持人选项
function selectNextSoupHost(type) {
    nextSoupConfig.host = type;
    document.getElementById('btnNextSoupHostFriend').className = `uc-mode-btn ${type === 'friend' ? 'active' : ''}`;
    document.getElementById('btnNextSoupHostUser').className = `uc-mode-btn ${type === 'user' ? 'active' : ''}`;
}

// 3. 切换汤底来源选项
function selectNextSoupSource(type) {
    nextSoupConfig.source = type;
    document.getElementById('btnNextSoupSourceRandom').className = `uc-mode-btn ${type === 'random' ? 'active' : ''}`;
    document.getElementById('btnNextSoupSourceSpecific').className = `uc-mode-btn ${type === 'specific' ? 'active' : ''}`;
}

// 4. 确认开始下一局
function confirmNextSoup() {
    document.getElementById('turtleSoupNextGameModal').classList.remove('show');

    // 更新全局游戏状态中的主持人设置
    turtleSoupState.host = nextSoupConfig.host;

    if (nextSoupConfig.source === 'specific') {
        // 如果是指定汤，打开选择列表（带 special mode 标记）
        openSoupSelectionScreen(true); 
    } else {
        // 如果是随机汤，直接开始
        const randomSoup = TURTLE_SOUP_DB[Math.floor(Math.random() * TURTLE_SOUP_DB.length)];
        loadNewSoupGame(randomSoup);
    }
}

// 6. 【核心】加载新一局游戏（保留历史记录版）
function loadNewSoupGame(soupData) {
    turtleSoupState.active = true;
    turtleSoupState.currentSoup = soupData;
    turtleSoupState.clueCount = 0;
    
    // 如果是从选择列表进来的，确保切回游戏界面
    setActivePage('turtleSoupGameScreen');

    const friend = friends.find(f => f.id === turtleSoupState.friendId);
    
    // --- 1. 更新顶部汤面卡片 ---
    const tagsContainer = document.getElementById('soupGameTags');
    tagsContainer.innerHTML = soupData.tags.map(t => `<span class="soup-tag">${t}</span>`).join('');
    document.getElementById('soupGameSurface').innerText = soupData.surface;

    // --- 2. 更新主持人信息 ---
    const hostAvatarEl = document.getElementById('soupHostAvatar');
    const hostNameEl = document.getElementById('soupHostName');
    
    if (turtleSoupState.host === 'friend') {
        const avatarUrl = friend.avatarImage || '';
        hostAvatarEl.style.backgroundImage = avatarUrl ? `url('${avatarUrl}')` : '';
        hostAvatarEl.style.backgroundColor = avatarUrl ? '' : '#333';
        hostAvatarEl.textContent = avatarUrl ? '' : (friend.avatar || friend.name[0]);
        hostNameEl.textContent = `主持人: ${friend.remark || friend.name}`;
    } else {
        const avatarUrl = userProfile.avatarImage || '';
        hostAvatarEl.style.backgroundImage = avatarUrl ? `url('${avatarUrl}')` : '';
        hostAvatarEl.style.backgroundColor = avatarUrl ? '' : '#333';
        hostAvatarEl.textContent = avatarUrl ? '' : userProfile.name[0];
        hostNameEl.textContent = `主持人: 我`;
    }

    // --- 3. 插入分割线系统提示 ---
    addSoupLog("系统", "────────── 下一局 ──────────", "sys");
    
    // --- 4. 触发开场 ---
    if (turtleSoupState.host === 'friend') {
        addSoupLog(friend.name, `新的汤面来啦，请提问吧。`, 'ai');
    } else {
        addSoupLog("系统", `你已成为主持人。新的汤面已更新，请等待 ${friend.name} 提问。`, 'sys');
        // 触发AI猜题
        setTimeout(() => requestTurtleSoupAIResponse(null, 'start_guessing'), 1000);
    }
}

// --- [新增] 后台保活与系统通知模块 ---

// 2. 请求通知权限并启动保活
function enableBackgroundSystem() {
    // A. 尝试播放静音音频（需要用户交互触发）
    keepAliveAudio.play().then(() => {
        console.log("后台保活已启动 (静音音频播放中)");
    }).catch(e => {
        console.warn("无法自动播放静音音频，请确保有点击交互", e);
    });

    // B. 请求系统通知权限
    if ("Notification" in window) {
        Notification.requestPermission().then(permission => {
            if (permission === "granted") {
                showToast("系统通知权限已获取");
            } else {
                showAlert("请允许通知权限，否则后台无法弹窗。");
            }
        });
    } else {
        showAlert("当前浏览器不支持系统通知。");
    }
}

// 3. 发送真实系统通知的函数
function sendRealNotification(title, body, icon) {
    // 只有当页面不可见（在后台）或者用户开启了强制通知时触发
    if (document.visibilityState === 'hidden') {
        if (Notification.permission === "granted") {
            // 在手机上，ServiceWorker 推送是标准的，但纯前端环境下，
            // 只要音频在播放（线程活着），new Notification 也能在部分安卓/iOS版本触发横幅
            try {
                // 如果是安卓设备，尝试震动
                if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
                
                const n = new Notification(title, {
                    body: body,
                    icon: icon || 'assets/star-icon.svg',
                    tag: 'ai_reply', // 防止消息过多刷屏，相同的tag会覆盖
                    renotify: true   // 允许覆盖后再次震动/响铃
                });
                
                n.onclick = function() {
                    window.focus(); // 点击通知尝试切回网页
                    n.close();
                };
            } catch (e) {
                console.error("系统通知发送失败:", e);
            }
        }
    }
}

// [修改版] 控制后台保活开关 (带保存功能)
async function toggleBackgroundSystem(checkbox) {
    isBackgroundKeepAliveEnabled = checkbox.checked;
    await saveData(); // 保存状态到数据库

    if (checkbox.checked) {
        enableBackgroundSystem(); // 尝试开启
    } else {
        if (window.keepAliveAudio) {
            window.keepAliveAudio.pause(); // 关闭音频
            showToast("后台保活已关闭");
        }
    }
}

/* --- 1. 设置与初始化 --- */

// 打开设置弹窗（选人）
function openTruthDareSetup() {
    const list = document.getElementById('tdFriendSelectList');
    list.innerHTML = '';
    
    // 筛选非群聊AI好友
    const aiFriends = friends.filter(f => !f.isGroup);
    
    if (aiFriends.length === 0) {
        list.innerHTML = '<div style="text-align:center; padding:20px; color:#999;">暂无AI好友</div>';
    } else {
        aiFriends.forEach(friend => {
            const item = document.createElement('div');
            item.className = 'multi-select-item';
            item.innerHTML = `
                <input type="checkbox" id="td-friend-${friend.id}" value="${friend.id}" style="accent-color: #ff69b4;">
                <label for="td-friend-${friend.id}" style="margin-left:8px; flex:1; color:#333;">${friend.remark || friend.name}</label>
            `;
            list.appendChild(item);
        });
    }
    selectTdMode('random');
    document.getElementById('truthDareSetupModal').classList.add('show');
}

function selectTdMode(mode) {
    tdGameState.mode = mode;
    document.getElementById('btnTdRandom').className = `uc-mode-btn ${mode === 'random' ? 'active' : ''}`;
    document.getElementById('btnTdCustom').className = `uc-mode-btn ${mode === 'custom' ? 'active' : ''}`;
}

// 开始游戏
function startTruthDareGame() {
    const checkboxes = document.querySelectorAll('#tdFriendSelectList input:checked');
    const selectedIds = Array.from(checkboxes).map(cb => cb.value);

    if (selectedIds.length === 0) return showAlert("至少选择一位好友！");
    if (selectedIds.length > 7) return showAlert("最多选择7位好友(加上你共8人)");

    // 初始化玩家
    tdGameState.players = [];
    tdGameState.players.push({
        id: userProfile.id,
        name: userProfile.name,
        avatar: userProfile.avatarImage || userProfile.name[0],
        isImage: !!userProfile.avatarImage,
        isUser: true,
        angle: 0
    });

    selectedIds.forEach(id => {
        const f = friends.find(friend => friend.id === id);
        tdGameState.players.push({
            id: f.id,
            name: f.remark || f.name,
            avatar: f.avatarImage || (f.avatar || f.name[0]),
            isImage: !!f.avatarImage,
            isUser: false,
            friendData: f
        });
    });

    layoutTdTable();

    document.getElementById('truthDareSetupModal').classList.remove('show');
    setActivePage('truthDareGameScreen');
    document.querySelector('.phone').classList.add('status-bar-hidden');
    
    resetTdRound();
    document.getElementById('tdChatArea').innerHTML = '';
    addSystemMessageToTd("派对开始！请点击“抽取”决定玩什么~");
}

// 布局圆桌
function layoutTdTable() {
    const container = document.getElementById('tdAvatarCircle');
    container.innerHTML = '';
    
    const count = tdGameState.players.length;
    const containerSize = 240; 
    const center = containerSize / 2;
    const radius = 95; 
    const step = 360 / count;

    tdGameState.players.forEach((player, index) => {
        const angleDeg = index * step;
        const angleRad = (angleDeg - 90) * (Math.PI / 180);
        
        const x = center + radius * Math.cos(angleRad);
        const y = center + radius * Math.sin(angleRad);

        player.angle = angleDeg; 

        const div = document.createElement('div');
        div.className = 'td-game-avatar';
        div.id = `td-player-${player.id}`;
        div.style.left = `${x}px`;
        div.style.top = `${y}px`;
        
        if (player.isImage) {
            div.style.backgroundImage = `url('${player.avatar}')`;
            div.textContent = '';
        } else {
            div.textContent = player.avatar;
        }
        container.appendChild(div);
    });
}

/* --- 2. 游戏流程控制 --- */

// 点击抽取
function drawTruthOrDareAction() {
    if (tdGameState.isSpinning) return;
    
    const btn = document.getElementById('tdDrawBtn');
    const lightTruth = document.getElementById('light-truth');
    const lightDare = document.getElementById('light-dare');
    
    btn.disabled = true;

    let flashCount = 0;
    const maxFlash = 6;
    const interval = setInterval(() => {
        flashCount++;
        const isTruth = flashCount % 2 === 0;
        lightTruth.classList.toggle('active', isTruth);
        lightDare.classList.toggle('active', !isTruth);
        
        if (flashCount >= maxFlash) {
            clearInterval(interval);
            const result = Math.random() > 0.5 ? 'truth' : 'dare';
            tdGameState.currentType = result;
            
            lightTruth.classList.toggle('active', result === 'truth');
            lightDare.classList.toggle('active', result === 'dare');
            
            const typeText = result === 'truth' ? "真心话" : "大冒险";
            addSystemMessageToTd(`本轮抽取：【${typeText}】`);
            document.getElementById('tdStatusText').textContent = `请点击酒瓶，抽取谁来${typeText}`;
            
            document.getElementById('tdBottle').style.cursor = 'pointer';
            document.getElementById('tdBottle').onclick = spinTdBottle;
        }
    }, 200);
}

// 转瓶子
function spinTdBottle() {
    if (!tdGameState.currentType) return showToast("请先点击“抽取”按钮");
    if (tdGameState.isSpinning) return;

    tdGameState.isSpinning = true;
    document.getElementById('tdBottle').onclick = null;
    document.getElementById('tdStatusText').textContent = "酒瓶旋转中...";

    let randomIndex;
    let targetPlayer;

    do {
        randomIndex = Math.floor(Math.random() * tdGameState.players.length);
        targetPlayer = tdGameState.players[randomIndex];
    } while (
        tdGameState.mode === 'custom' && 
        tdGameState.currentAsker && 
        targetPlayer.id === tdGameState.currentAsker.id
    );

    tdGameState.currentVictim = targetPlayer;

    const spins = 5 + Math.floor(Math.random() * 5);
    const targetAngle = targetPlayer.angle + (spins * 360);
    
    const bottle = document.getElementById('tdBottle');
    bottle.style.transform = `rotate(${targetAngle}deg)`;

    setTimeout(() => {
        tdGameState.isSpinning = false;
        tdGameState.bottleAngle = targetAngle % 360;
        
        document.querySelectorAll('.td-game-avatar').forEach(a => a.classList.remove('selected'));
        document.getElementById(`td-player-${targetPlayer.id}`).classList.add('selected');

        handleSpinResult();
    }, 3100);
}

// 处理结果
async function handleSpinResult() {
    const victim = tdGameState.currentVictim;
    
    // 自由模式：先选出题人
    if (tdGameState.mode === 'custom' && !tdGameState.currentAsker) {
        tdGameState.currentAsker = victim;
        addSystemMessageToTd(`出题人是：${victim.name}`);
        document.getElementById('tdStatusText').textContent = `出题人已定，请再次点击酒瓶抽取受罚者`;
        
        setTimeout(() => {
             document.getElementById('tdBottle').onclick = spinTdBottle;
             document.querySelectorAll('.td-game-avatar').forEach(a => a.classList.remove('selected'));
        }, 1000);
        return;
    }

    addSystemMessageToTd(`指向了：${victim.name}`);
    
    if (tdGameState.mode === 'random') {
        // 随机题库
        const pool = TD_QUESTIONS[tdGameState.currentType];
        const question = pool[Math.floor(Math.random() * pool.length)];
        tdGameState.currentQuestion = question;
        
        addSystemMessageToTd(`题目：${question}`);
        
        if (victim.isUser) {
            document.getElementById('tdStatusText').textContent = "轮到你了！请回答或执行...";
            showToast("请在输入框回答或描述动作");
        } else {
            document.getElementById('tdStatusText').textContent = `等待 ${victim.name} 执行... (请点击左下角推进)`;
            showToast(`请点击左下角粉色按钮，让 ${victim.name} 开始表演`);
        }
    } else {
        // 自由出题
        const asker = tdGameState.currentAsker;
        const actionStr = tdGameState.currentType === 'truth' ? "问一个问题" : "指定一个大冒险";
        addSystemMessageToTd(`请 ${asker.name} 向 ${victim.name} ${actionStr}`);
        
        if (asker.isUser) {
            document.getElementById('tdStatusText').textContent = "请你在输入框输入题目...";
            showToast("轮到你出题了！");
        } else {
            document.getElementById('tdStatusText').textContent = `${asker.name} 正在思考题目... (请点击左下角推进)`;
            showToast(`请点击左下角粉色按钮，让 ${asker.name} 出题`);
        }
    }
}

/* --- 3. 消息与日志 --- */

function sendTdMessage() {
    const input = document.getElementById('tdInput');
    const text = input.value.trim();
    if (!text) return;
    
    const userPlayer = tdGameState.players.find(p => p.isUser);
    addTdLog(userPlayer, text, 'chat');
    input.value = '';

    if (tdGameState.mode === 'custom' && tdGameState.currentAsker?.isUser && !tdGameState.currentQuestion) {
        tdGameState.currentQuestion = text;
        addSystemMessageToTd(`题目已确认：${text}`);
        const victim = tdGameState.currentVictim;
        if (victim && !victim.isUser) {
            document.getElementById('tdStatusText').textContent = `等待 ${victim.name} 执行... (请点击左下角)`;
            showToast(`题目已出，请点击左下角粉色按钮，让 ${victim.name} 执行`);
        } else {
             document.getElementById('tdStatusText').textContent = "轮到你了！请执行...";
        }
    } else if (tdGameState.currentVictim?.isUser && tdGameState.currentQuestion) {
        showToast("回答完毕！请点击左下角按钮，看看大家的反应");
    }
}

function handleTdInputEnter(event) {
    if (event.key === 'Enter') sendTdMessage();
}

function addTdLog(player, text, type) {
    const container = document.getElementById('tdChatArea');
    const div = document.createElement('div');
    
    if (type === 'sys') {
        div.className = 'system-message-tip';
        div.textContent = text;
    } else if (type === 'narration') {
        div.className = 'td-narration';
        div.textContent = text.replace(/^[\(（]/, '').replace(/[\)）]$/, '');
    } else {
        const isMe = player.isUser;
        div.className = `message ${isMe ? 'sent' : 'received'}`;
        
        let avatarHtml;
        if (player.isImage) {
            avatarHtml = `<div class="chat-avatar" style="background-image: url('${player.avatar}')"></div>`;
        } else {
            avatarHtml = `<div class="chat-avatar">${player.avatar}</div>`;
        }

        const bubbleBg = isMe ? '#ffeff5' : '#ffffff'; 
        const bubbleHtml = `<div class="message-content" style="background:${bubbleBg}; border:1px solid ${isMe?'#ffc0cb':'#ffe4e1'};">${text}</div>`;
        div.innerHTML = isMe ? (bubbleHtml + avatarHtml) : (avatarHtml + bubbleHtml);
    }
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

function addSystemMessageToTd(text) {
    addTdLog(null, text, 'sys');
}

/**
 * 【核心新增】真心话大冒险 - 总导演逻辑 (V5: 贴人设 + 社交距离修正 + 自定义温度)
 */
async function manualTriggerTdGameLoop() {
    const btn = document.querySelector('#truthDareGameScreen .chat-input .chat-btn'); 
    if (btn && btn.classList.contains('loading')) return; 

    // 使用这个函数，它会自动优先读取悬浮球里配置的游戏API
const settings = await getGameEffectiveSettings();
    if (!settings || !settings.apiUrl || !settings.apiKey) return showAlert("请先配置API");

    // 1. 准备玩家名单
    const aiPlayers = tdGameState.players.filter(p => !p.isUser);
    const userPlayer = tdGameState.players.find(p => p.isUser);
    
    // 2. 构建包含深度记忆的角色档案
    const charactersInfo = aiPlayers.map(p => {
        const friend = p.friendData;
        const personaId = friend.activeUserPersonaId || 'default_user';
        const persona = userPersonas.find(item => item.id === personaId) || userProfile;

        // --- 【新增】明确标记关系状态 ---
        // 如果是情侣，直接打上【恋人】标签；否则是【朋友/暧昧】
        // 这一步是为了让AI明确知道谁有“占有欲”
        const relationshipTag = friend.isLover ? "【官方认证：恋人/伴侣】" : "朋友/暧昧对象";

        // 读取私聊记忆
        const privateChat = (chatHistories[friend.id] || []).slice(-50).map(m => 
            `${m.type === 'sent' ? persona.name : friend.name}: ${summarizeMessageContentForAI(m)}`
        ).join('\n    ');

        return `
=== 角色档案: "${p.name}" ===
- **核心人设**: "${friend.role}"
- **与用户的关系**: ${relationshipTag} (用户叫 "${persona.name}")
- **私聊画风参考**:
    ${privateChat || '    (暂无)'}
==============================`;
    }).join('\n\n');

    // 3. 获取游戏日志
    const logContainer = document.getElementById('tdChatArea');
    const allLogElements = Array.from(logContainer.children);
    
    let lastSystemHint = "游戏正在进行中。"; 
    let userJustSpoke = false; 

    const gameLogs = allLogElements.map(div => {
        let logText = "";
        if (div.classList.contains('system-message-tip')) {
            logText = `[系统公告]: ${div.textContent}`;
            lastSystemHint = div.textContent; 
            userJustSpoke = false; 
        } else if (div.classList.contains('td-narration')) {
            logText = `(动作/旁白): ${div.textContent}`;
        } else if (div.classList.contains('message')) {
            const isMe = div.classList.contains('sent');
            const name = isMe ? userPlayer.name : div.querySelector('.chat-avatar').innerText;
            const content = div.querySelector('.message-content').textContent;
            
            if (isMe) {
                logText = `★[用户] ${name}: "${content}"`;
                userJustSpoke = true;
            } else {
                logText = `${name}: "${content}"`;
                userJustSpoke = false;
            }
        }
        return logText;
    }).join('\n');

    // --- 动态生成模式规则 ---
    const currentMode = tdGameState.currentType || 'chat'; 
    let modeSpecificRule = "";

    if (currentMode === 'truth') {
        modeSpecificRule = `【当前环节：真心话 (回答问题)】\n1. **绝对禁令**：严禁生成 \`narration\` (动作旁白)！只允许 \`dialogue\`。\n2. **内容要求**：像私聊一样直接回答，不要端着架子。`;
    } else if (currentMode === 'dare') {
        modeSpecificRule = `【当前环节：大冒险 (执行动作)】\n1. **必须有动作**：受罚者必须生成 \`narration\` 描述动作。\n2. **必须带名字**：动作描述必须以角色名字开头（如“谢俞深吸一口气”）。`;
    } else {
        modeSpecificRule = `【当前环节：闲聊/准备】\n自由交流，主要使用 \`dialogue\`。`;
    }

    // 4. 构建终极 Prompt
    const prompt = `
【场景】: 多人“真心话大冒险”组局。
【在场人员】:
${aiPlayers.map(p => p.name).join('、')} 和 用户"${userPlayer.name}"。

${tdCustomPrompt ? `【【【用户额外最高指令】】】：${tdCustomPrompt}` : ""} 

【你的任务】
作为编剧，请根据【最近的聚会实录】和【当前系统提示】，安排接下来的剧情。
**请让最该说话的人说话，让最该做事的人做事。**

【指导原则】
1.**严格遵守贴合人设**
2.  **关注用户**：如果用户刚刚说了话，必须有人接话，不要冷落他。
3.  **私聊画风**：请参考“角色档案”里的【私聊画风】。如果TA平时说话喜欢用波浪号~，或者不爱用标点，这里也要保持一致！
4. **身份识别**：请仔细阅读下方【AI演员表】中每个角色与用户的关系。
5. **情敌判定**：如果有两个或以上的角色与用户都是“恋人”或“暧昧”关系，**他们之间互为情敌**。禁止助攻！

【当前状态】
1. **系统最新状态**： "${lastSystemHint}"
2. **用户活跃状态**： ${userJustSpoke ? "★用户刚刚说话了！优先回应用户！" : "用户暂时沉默"}

${modeSpecificRule}

【游戏全过程记录】:
${gameLogs}

【AI演员表与记忆库】:
${charactersInfo}

【你的任务】:
你是“总导演”。请调度 **${aiPlayers.length} 位 AI 角色** 进行发言或行动。

【输出格式铁律 (JSON Array)】
你的回复必须是一个纯净的 JSON 数组。
每个对象包含:
- \`sender_name\`: 角色名字。
- \`type\`: "dialogue" (说话) 或 "narration" (动作/神态描述)。
- \`content\`: 内容文本。
- \`delay\`: 延迟秒数 (0.5 - 3.0)。

【JSON示例】:
[
  { "sender_name": "角色A(活泼)", "type": "dialogue", "content": "卧槽，这题太狠了吧哈哈哈哈！", "delay": 1 },
  { "sender_name": "角色B(受罚者)", "type": "narration", "content": "角色B无奈地扶额，叹了口气。", "delay": 2 },
  { "sender_name": "角色B(受罚者)", "type": "dialogue", "content": "行吧...我选大冒险还不行吗。", "delay": 2.5 }
]

现在，作为总导演，请给出下一阶段的剧情脚本：`;

    // 5. UI 动画
    if(btn) {
        btn.classList.add('loading');
        btn.innerHTML = '<i class="ri-loader-4-line fa-spin"></i>';
    }
    
    // 6. 发送请求
    try {
        // 【核心修改】读取用户在“API设置”里自定义的温度
        // 如果没有设置，默认为 0.9 (既有创造性又不会太飞)
        const userDefinedTemp = parseFloat(settings.apiTemperature);
        const finalTemp = isNaN(userDefinedTemp) ? 0.9 : userDefinedTemp;

        console.log(`[真心话大冒险] 使用温度: ${finalTemp}`);

        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: finalTemp 
            })
        });

        const data = await response.json();
        const contentStr = data.choices[0].message.content;
        
        let actions = [];
        try {
            const jsonMatch = contentStr.match(/\[[\s\S]*\]/);
            if (jsonMatch) actions = JSON.parse(jsonMatch[0]);
            else throw new Error("JSON解析失败");
        } catch (e) {
            console.error("解析失败:", contentStr);
            // 兜底：如果不是JSON，随机让一个人说这句话
            const randomAi = aiPlayers[Math.floor(Math.random() * aiPlayers.length)];
            actions = [{ sender_name: randomAi.name, type: "dialogue", content: contentStr, delay: 1 }];
        }

        // 7. 执行动作 (带延迟)
        for (const act of actions) {
            const player = tdGameState.players.find(p => p.name === act.sender_name);
            if (player) {
                await new Promise(r => setTimeout(r, (act.delay || 1) * 1000));
                
                // 安全检查：如果真心话环节AI还是发了narration，强制转为dialogue并加括号
                if (currentMode === 'truth' && act.type === 'narration') {
                    act.type = 'dialogue';
                    act.content = `(${act.content})`;
                }

                if (act.type === 'narration') {
                    addTdLog(player, act.content, 'narration');
                } else {
                    addTdLog(player, act.content, 'chat');
                }
            }
        }

 } catch (e) {
        console.error("导演模式请求失败", e);
        
        // 【核心修复步骤】
        // 在弹出错误窗口前，必须手动强制移除按钮的“加载中”状态！
        // 否则点击“重回”时，函数开头的防重复点击检测会把请求拦截掉。
        if(btn) {
            btn.classList.remove('loading');
            btn.innerHTML = '<i class="ri-group-line"></i>'; // 恢复图标
        }

        // 调用错误处理弹窗
        await handleGameApiError(
            e, 
            // 1. 重回回调
            () => manualTriggerTdGameLoop(), 
            
            // 2. 跳过回调
            () => addSystemMessageToTd("（由于网络错误，本轮 AI 跳过发言）")
        );

    } finally {
        // 这里的 finally 作为双重保险保留
        if(btn) {
            btn.classList.remove('loading');
            btn.innerHTML = '<i class="ri-group-line"></i>';
        }
    }
}

/* --- 5. 辅助与重置 --- */
function resetTdRound() {
    tdGameState.currentType = null;
    tdGameState.currentVictim = null;
    tdGameState.currentAsker = null;
    tdGameState.currentQuestion = '';
    tdGameState.isSpinning = false;
    
    document.getElementById('light-truth').classList.remove('active');
    document.getElementById('light-dare').classList.remove('active');
    document.getElementById('tdDrawBtn').disabled = false;
    document.querySelectorAll('.td-game-avatar').forEach(a => a.classList.remove('selected'));
    document.getElementById('tdStatusText').textContent = "准备就绪，点击抽取开始！";
    
    addSystemMessageToTd("──────── 新的一轮 ────────");
}

function quitTruthDareGame() {
    showConfirm("确定退出游戏吗？聊天记录将不会保存。", (yes) => {
        if(yes) {
            setActivePage('gamesApp');
            document.querySelector('.phone').classList.remove('status-bar-hidden');
        }
    });
}

function getTdGameContext() {
    // 简单实现：返回最近日志作为记忆
    return "游戏记录..."; 
}

/* --- 设置弹窗相关 --- */
function openTdSettings() {
    document.getElementById('tdCustomPromptInput').value = tdCustomPrompt;
    document.getElementById('tdSettingsModal').classList.add('show');
}

function closeTdSettings() {
    document.getElementById('tdSettingsModal').classList.remove('show');
}

function saveTdSettings() {
    tdCustomPrompt = document.getElementById('tdCustomPromptInput').value.trim();
    closeTdSettings();
    showToast("提示词已更新");
}

function retryTdRequest() {
    closeTdSettings();
    const btn = document.querySelector('#truthDareGameScreen .chat-input .chat-btn');
    if (btn && btn.classList.contains('loading')) return showToast("正在请求中...");
    
    const logArea = document.getElementById('tdChatArea');
    if (!logArea) return;
    
    // 回滚逻辑：删除最后连续的非系统、非用户消息
    let removedCount = 0;
    const children = Array.from(logArea.children);
    for (let i = children.length - 1; i >= 0; i--) {
        const node = children[i];
        if (node.classList.contains('system-message-tip')) break;
        if (node.classList.contains('message') && node.classList.contains('sent')) break;

        node.remove();
        removedCount++;
    }

    if (removedCount === 0) showToast("没有可重回的 AI 回复");
    else showToast(`已撤销 ${removedCount} 条记录，正在重试...`);
    
    manualTriggerTdGameLoop();
}

/**
 * [修改版] 切换选择模式（图标 <-> 取消）
 */
function toggleHeartsVoiceSelectionMode() {
    isHeartsVoiceSelectMode = !isHeartsVoiceSelectMode;
    
    const container = document.getElementById('heartsVoiceContentContainer');
    const toolbar = document.getElementById('heartsVoiceToolbar');
    const btn = document.getElementById('heartsVoiceManageBtn');
    
    if (isHeartsVoiceSelectMode) {
        // === 进入多选模式 ===
        container.classList.add('hearts-voice-select-mode');
        toolbar.classList.add('show');
        
        // 按钮变成文字“取消”
        btn.innerHTML = '<span style="font-size: 15px;">取消</span>';
        
        selectedHeartsVoiceIds.clear(); 
        updateHeartsVoiceSelectCount();
    } else {
        // === 退出多选模式 ===
        container.classList.remove('hearts-voice-select-mode');
        toolbar.classList.remove('show');
        
        // 按钮变回图标
        btn.innerHTML = '<i class="ri-list-check-2" style="font-size: 22px;"></i>';
        
        selectedHeartsVoiceIds.clear();
        document.querySelectorAll('.voice-history-card.selected').forEach(el => el.classList.remove('selected'));
    }
}

/**
 * [新增] 切换单个项目的选中状态
 */
function toggleHeartsVoiceItem(id) {
    if (selectedHeartsVoiceIds.has(id)) {
        selectedHeartsVoiceIds.delete(id);
    } else {
        selectedHeartsVoiceIds.add(id);
    }
    
    // 重新渲染以更新UI（简单直接）
    // 或者只切换 class 以优化性能，这里为了代码简单直接重绘
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (friend) renderHeartsVoiceHistoryList(friend);
    
    updateHeartsVoiceSelectCount();
}

/**
 * [新增] 更新底部“已选 X 项”
 */
function updateHeartsVoiceSelectCount() {
    document.getElementById('heartsVoiceSelectCount').textContent = `已选 ${selectedHeartsVoiceIds.size} 项`;
}

/**
 * [新增] 全选/取消全选
 */
function toggleHeartsVoiceSelectAll() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend || !friend.heartsVoiceHistory) return;

    // 如果当前已经全选了，就取消全选
    if (selectedHeartsVoiceIds.size === friend.heartsVoiceHistory.length) {
        selectedHeartsVoiceIds.clear();
    } else {
        // 否则全选
        friend.heartsVoiceHistory.forEach(item => selectedHeartsVoiceIds.add(item.id));
    }
    
    renderHeartsVoiceHistoryList(friend);
    updateHeartsVoiceSelectCount();
}

/**
 * [新增] 删除选中的记录
 */
function deleteSelectedHeartsVoice() {
    if (selectedHeartsVoiceIds.size === 0) return showToast("请先选择要删除的记录");

    showConfirm(`确定要删除这 ${selectedHeartsVoiceIds.size} 条心声记录吗？`, async (confirmed) => {
        if (!confirmed) return;

        const friend = friends.find(f => f.id === currentChatFriendId);
        if (!friend) return;

        // 过滤掉被选中的ID
        friend.heartsVoiceHistory = friend.heartsVoiceHistory.filter(item => !selectedHeartsVoiceIds.has(item.id));
        
        await saveData();
        
        // 退出选择模式并刷新
        toggleHeartsVoiceSelectionMode(); // 这会自动重置UI和清空Set
        renderHeartsVoiceHistoryList(friend); // 刷新列表显示
        
        showToast("删除成功");
    });
}

// [新增] 切换免密支付状态
async function togglePasswordFreePayment() {
    const isEnabled = document.getElementById('passwordFreeToggle').checked;
    
    // 如果是开启，且没设置过密码，提示先设置密码
    if (isEnabled && !userProfile.paymentPassword) {
        document.getElementById('passwordFreeToggle').checked = false;
        return showAlert('为了安全，请先设置支付密码，然后再开启免密支付。');
    }

    userProfile.passwordFreePayment = isEnabled;
    await saveData();
    showToast(isEnabled ? "已开启免密支付" : "已关闭免密支付");
}

// --- 🎁 礼物功能核心逻辑 ---

// 打开弹窗
function openGiftInputModal() {
    document.getElementById('giftNameInput').value = '';
    document.getElementById('giftPriceInput').value = '';
    document.getElementById('giftInputModal').classList.add('show');
    hideFunctionMenus(); // 关闭加号菜单
}

// 关闭弹窗
function closeGiftInputModal() {
    document.getElementById('giftInputModal').classList.remove('show');
}

// 确认发送
async function confirmSendCustomGift() {
    const name = document.getElementById('giftNameInput').value.trim();
    const price = document.getElementById('giftPriceInput').value.trim();

    if (!name || !price) {
        return showAlert("请填写完整的礼物信息");
    }

    const priceNum = parseFloat(price).toFixed(2);
    
    // 1. 构建礼物数据对象
    const giftData = {
        name: name,
        price: priceNum
    };

    // 2. 发送消息（定义新的类型 'gift_card'）
    // 内容存为 JSON 字符串，方便后续解析
    const msg = await saveChatMessage(
        currentChatFriendId, 
        'sent', 
        JSON.stringify(giftData), 
        '', 
        null, 
        'gift_card' // <--- 新的消息类型
    );

    // 3. 上屏显示
    const friend = friends.find(f => f.id === currentChatFriendId);
    addMessageToDOM(msg, friend);
    document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;

    // 4. 关闭弹窗
    closeGiftInputModal();
    
   
}

// 【新增】头像点击处理函数
