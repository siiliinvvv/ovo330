function openOfflineSettings() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;
    
    // 确保 offlineSettings 对象存在
    if (!friend.offlineSettings) friend.offlineSettings = {};
    const currentSettings = friend.offlineSettings;

    // 1. 设置滑块
    const slider = document.getElementById('offlineCharCountSlider');
    const valueDisplay = document.getElementById('offlineCharCountValue');
    // 读取保存的值，如果没有则默认为1000
    slider.value = currentSettings.charCount || 1000;
    valueDisplay.textContent = slider.value;

    // 2. 【新增】设置人称下拉框的回显
    // 默认为：称呼角色用第三人称(他)，称呼用户用第二人称(你)
    document.getElementById('offlineCharPersonSelect').value = currentSettings.charPerson || 'third';
    document.getElementById('offlineUserPersonSelect').value = currentSettings.userPerson || 'second';

    // 3. 更新其他显示 (保持不变)
    updateCurrentOpeningStatementDisplay();
    updateCurrentWritingStyleDisplay();
    updateCurrentSkitDisplay();
    
    document.getElementById('offlineModeSettingsModal').classList.add('show');
}

/**
 * 关闭线下模式设置弹窗
 */
function closeOfflineSettingsModal() {
    document.getElementById('offlineModeSettingsModal').classList.remove('show');
}

async function saveOfflineSettings() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;

    if (!friend.offlineSettings) friend.offlineSettings = {};

    // 1. 保存字符数
    friend.offlineSettings.charCount = parseInt(document.getElementById('offlineCharCountSlider').value, 10);
    
    // 2. 【新增】保存人称设置
    friend.offlineSettings.charPerson = document.getElementById('offlineCharPersonSelect').value;
    friend.offlineSettings.userPerson = document.getElementById('offlineUserPersonSelect').value;

    await saveData();
    showAlert('设置已保存！');
    closeOfflineSettingsModal();
}

// --- 开场白管理功能 ---

function openOpeningStatementList() {
    renderOpeningStatementList();
    document.getElementById('openingStatementModal').classList.add('show');
}

function closeOpeningStatementList() {
    document.getElementById('openingStatementModal').classList.remove('show');
}

function renderOpeningStatementList() {
    const container = document.getElementById('openingStatementList');
    container.innerHTML = '';
    
    // 添加一个“不使用”的选项
    const noStatementItem = document.createElement('div');
    noStatementItem.className = 'opening-statement-item';
    noStatementItem.innerHTML = '<span>不使用开场白</span>';
    noStatementItem.onclick = () => selectOpeningStatement(null);
    container.appendChild(noStatementItem);

    openingStatements.forEach(item => {
        const div = document.createElement('div');
        div.className = 'opening-statement-item';
        div.innerHTML = `
    <span onclick="selectOpeningStatement('${item.id}')" style="flex-grow: 1;">${item.title}</span>
    <div class="item-actions">
        <span class="edit-btn" title="编辑" onclick="openEditOpeningStatementModal('${item.id}'); event.stopPropagation();">
            <svg viewBox="0 0 24 24"><path d="M14.06,9L15,9.94L5.92,19H5V18.08L14.06,9M17.66,3C17.41,3 17.15,3.1 16.96,3.29L15.13,5.12L18.88,8.87L20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18.17,3.09 17.92,3 17.66,3M14.06,6.19L3,17.25V21H6.75L17.81,9.94L14.06,6.19Z"/></svg>
        </span>
        <span class="delete-btn" title="删除" onclick="deleteOpeningStatement(event, '${item.id}')">✕</span>
    </div>
`;
        container.appendChild(div);
    });
}

async function selectOpeningStatement(id) {
    const friend = friends.find(f => f.id === currentChatFriendId);
if (friend) {
    friend.offlineSettings.openingStatementId = id;
    await saveData();
}
    updateCurrentOpeningStatementDisplay();
    closeOpeningStatementList();
}

async function deleteOpeningStatement(event, id) {
    event.stopPropagation();
    showConfirm('确定要删除这个开场白吗？', async (confirmed) => {
        if (confirmed) {
            // 【【【新增的核心修复代码】】】
            // 在操作内存之前，先从数据库中删除这条记录
            await dbManager.delete('openingStatements', id);

            // (下面的代码保持不变)
            openingStatements = openingStatements.filter(item => item.id !== id);
            if (offlineModeSettings.openingStatementId === id) {
                offlineModeSettings.openingStatementId = null;
            }
            await saveData();
            renderOpeningStatementList();
            updateCurrentOpeningStatementDisplay();
            showAlert('已删除');
        }
    });
}

function updateCurrentOpeningStatementDisplay() {

const friend = friends.find(f => f.id === currentChatFriendId); if (!friend) return;

    const display = document.getElementById('currentOpeningStatement');
    if (friend.offlineSettings.openingStatementId) {
        const selected = openingStatements.find(item => item.id === friend.offlineSettings.openingStatementId);
        display.textContent = selected ? selected.title : '未选择开场白';
    } else {
        display.textContent = '未选择开场白';
    }
}

let currentEditingStatementId = null;
function openEditOpeningStatementModal(id) {
    currentEditingStatementId = id;
    const modal = document.getElementById('editOpeningStatementModal');
    const title = document.getElementById('editOpeningStatementTitle');
    const titleInput = document.getElementById('openingStatementTitleInput');
    const contentInput = document.getElementById('openingStatementContentInput');

    if (id) {
        const item = openingStatements.find(i => i.id === id);
        title.textContent = '编辑开场白';
        titleInput.value = item.title;
        contentInput.value = item.content;
    } else {
        title.textContent = '新建开场白';
        titleInput.value = '';
        contentInput.value = '';
    }
    modal.classList.add('show');
}

function closeEditOpeningStatementModal() {
    document.getElementById('editOpeningStatementModal').classList.remove('show');
    currentEditingStatementId = null;
}

async function saveOpeningStatement() {
    const title = document.getElementById('openingStatementTitleInput').value.trim();
    const content = document.getElementById('openingStatementContentInput').value.trim();

    if (!title) return showAlert('请输入标题');

    if (currentEditingStatementId) {
        const index = openingStatements.findIndex(i => i.id === currentEditingStatementId);
        if (index > -1) {
            openingStatements[index].title = title;
            openingStatements[index].content = content;
        }
    } else {
        const newItem = {
            id: generateUniqueId(),
            title,
            content
        };
        openingStatements.push(newItem);
    }
    await saveData();
    renderOpeningStatementList();
    closeEditOpeningStatementModal();
}


// ↓↓↓ 第2步：请用这个V3修正版完整替换 requestOfflineAIResponse 函数 ↓↓↓
/**
 * [V3 修正版] 线下模式AI核心请求函数
 */

async function requestOfflineAIResponse(abortSignal = null) {

const friendIdForThisRequest = currentChatFriendId; 

    if (aiReplyingSet.has(currentChatFriendId)) return showAlert('AI正在回复中，请稍候...');

    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;
    const settings = await dbManager.get('apiSettings', 'settings') || {};
    if (!settings.apiUrl || !settings.apiKey) {
        const msgData = await saveChatMessage(currentChatFriendId, 'received', '[提示：请先配置API]');
        addMessageToDOM(msgData, friend);
        return;
    }

    aiReplyingSet.add(friendIdForThisRequest);
    document.getElementById('chatTitle').textContent = '对方正在输入...';

    try {
    const activePersona = userPersonas.find(p => p.id === friend.activeUserPersonaId) || userProfile;
        let openingStatementContext = '';
        const history = (chatHistories[friendIdForThisRequest] || []);
        
        // ↓↓↓ A. 请将这个全新的“情报收集”代码块粘贴到此处 ↓↓↓

// --- 【【【记忆力强化 V2：读取世界书和总结】】】 ---

// 1. 读取世界书
let worldBookContext = '无';
const boundFolderIds = friend.boundFolderIds || [];
const allBoundBookIds = new Set(friend.worldBookIds || []);
boundFolderIds.forEach(folderId => {
    worldBooks.forEach(wb => {
        if (wb.folderId === folderId) {
            allBoundBookIds.add(wb.id);
        }
    });
});
const relevantWorldBooks = Array.from(allBoundBookIds)
    .map(id => worldBooks.find(wb => wb.id === id))
    .filter(Boolean);

if (relevantWorldBooks.length > 0) {
    worldBookContext = relevantWorldBooks.map(wb => `[${wb.name}]: ${wb.content}`).join('\n\n');
}

// 2. 读取总结 (长期记忆)
let summaryContext = '无';
const memories = (characterMemories[currentChatFriendId] || []);
if (memories.length > 0) {
    summaryContext = memories.map(mem => mem.content).join('\n\n---\n\n');
}

// --- 【【【情报收集结束】】】 ---
        
       const currentOfflineSettings = friend.offlineSettings;

const charPersonSetting = currentOfflineSettings.charPerson || 'third'; // 默认第三人称
const userPersonSetting = currentOfflineSettings.userPerson || 'second'; // 默认第二人称

if (currentOfflineSettings.openingStatementId) {
    const statement = openingStatements.find(s => s.id === currentOfflineSettings.openingStatementId);
            if (statement && statement.content) {
                openingStatementContext = `【核心情景设定/开场白 (这是故事的背景，必须始终遵守)】:\n${statement.content}\n\n`;
            }
        }
        
        

// 【【【新增代码块：获取文风指令】】】
let writingStyleContext = '';

let skitContext = '';

if (currentOfflineSettings.writingStyleId) {
    const style = writingStyles.find(s => s.id === currentOfflineSettings.writingStyleId);

    if (style && style.content) {
        writingStyleContext = `【【【文风指令铁律 (必须严格遵守)】】】:\n${style.content}\n\n`;
    }
}

// ▼▼▼ 从这里开始，粘贴下面的新代码 ▼▼▼

if (currentOfflineSettings.skitId) {
    const skit = skits.find(s => s.id === currentOfflineSettings.skitId);

    if (skit && skit.content) {
        skitContext = `【【【HTML小剧场指令铁律 (必须严格遵守)】】】:\n${skit.content}\n\n`;
    }
}
// ▲▲▲ 粘贴到这里结束 ▲▲▲

// 根据设置生成具体的文本指令
let personInstruction = "";

// 角色人称指令
if (charPersonSetting === 'third') {
    personInstruction += `- 在小说式描述中，必须使用**第三人称**（“他”或“她”）来指代角色 "${friend.name}"。\n`;
} else if (charPersonSetting === 'second') {
    personInstruction += `- 在小说式描述中，必须使用**第二人称**（“你”）来指代角色 "${friend.name}" (仿佛读者就是角色)。\n`;
} else {
    personInstruction += `- 在小说式描述中，必须使用**第一人称**（“我”）来指代角色 "${friend.name}"。\n`;
}

// 用户人称指令
if (userPersonSetting === 'second') {
    personInstruction += `- 提到互动对象 "${activePersona.name}" 时，必须使用**第二人称**（“你”）。`;
} else if (userPersonSetting === 'first') {
    personInstruction += `- 提到互动对象 "${activePersona.name}" 时，必须使用**第一人称**（“我”）。`;
} else {
    personInstruction += `- 提到互动对象时，请直接使用其名字 "**${activePersona.name}**" (第三人称)。`;
}

        
        const recentHistory = history.slice(-30);
        let chatHistoryContext = '';
        if (recentHistory.length > 0) {
             chatHistoryContext = '【你需要回应的、最近的实时互动记录】:\n' + recentHistory.map(m => {
                const sender = m.type === 'sent' ? userProfile.name : friend.name;
                let simplifiedContent = m.content;
                if (m.contentType !== 'text') {
                    simplifiedContent = `[${m.contentType}]`;
                }
                return `${sender}: ${simplifiedContent}`;
            }).join('\n');
        } else {
            chatHistoryContext = '【你需要回应的、最近的实时互动记录】:\n(无历史记录，请你主动开始一段故事。)';
        }

let presetContent = "";
if (currentOfflineSettings.contentPresetId) {
    const preset = offlineContentPresets.find(p => p.id === currentOfflineSettings.contentPresetId);
    if (preset) {
        presetContent = `【【【最高优先级剧情规则 (必须严格遵守)】】】\n${preset.content}\n\n`;
    }
}

       

        // --- 全新的、更严格的AI指令 V3 ---
         let prompt = `
        【模式】: 线下小说模式

        【你的身份】: 你是小说家，正在扮演角色 "${friend.name}"。你的核心人设是：“${friend.role}”。
        ${writingStyleContext}
        【你的对话伙伴】: 你的互动对象是 "${activePersona.name}"，他/她的人设是：“${activePersona.personality || '普通人'}”。
        
        【【【最高优先级情报库 (你的全部记忆与世界认知)】】】

1.  【世界观设定 (绝对真理)】:
${worldBookContext}

${presetContent} 

2.  【核心记忆与过往总结 (长期记忆)】:
${summaryContext}

3.  【当前情景设定/开场白 (故事背景)】:
${openingStatementContext || '无特定开场白，请根据聊天记录自由发展。'}

4.  【你需要承接的、最近的实时互动记录】:
${chatHistoryContext} `;


      

     // 第二步：处理默认情况（没有选择小-剧场）
        if (! currentOfflineSettings.skitId || !skits.some(s => s.id === currentOfflineSettings.skitId)) {
            prompt += `

        【【【核心任务铁律 (必须严格遵守)】】】
        1.  **【小说家模式】**: 你的回复必须是一段**小说式**的、连贯的、充满细节的文本。必须包含大量的心理活动、动作描写、环境描写和神态描写。
        2.  **【角色扮演铁律】**: 你的所有描写和对话，**必须且只能**围绕你自己的角色（"${friend.name}"）展开。
        3.  **【【【最高行为铁律：绝对禁止越俎代庖！！！】】】**:
            你**绝对不能**以任何形式描写或杜撰 "${activePersona.name}" 的任何动作、心理活动、或说出的话语。你的叙述视角**必须严格限制**在你自己的角色（"${friend.name}"）身上。你只能回应，不能控制。
        4.  **【【【叙事视角与人称铁律】】】**:
            - ${personInstruction}
           
       5.  **【【【格式化铁律】】】**:
            - 角色 "${friend.name}" 说的话必须被中文引号“ ”包裹。
            - 角色 "${friend.name}" 的**所有内心想法/心理活动**，必须被下划线 \`_..._\` 包裹。
        6.  **【【【完整性与字数铁律】】】**: 你的任务是创作一段**完整且连贯**的故事，总字数**约等于** **${currentOfflineSettings.charCount}** 字。你必须在字数限制内讲完一个完整的情节或心理活动，**绝对不能**在句子中间突然截断。
        7.  **【禁止动作】**: 你的回复**只能**是纯文本。严禁生成任何JSON格式的动作。
       8.  **【【【最高记忆铁律：承上启下！！！】】】**:
    你**必须**仔细阅读并融合**以上所有情报**，尤其是“世界观”和“核心记忆”。你的续写**必须**与所有上文内容紧密相连，做到人设一致、情节连贯、逻辑自洽。**严禁遗忘**任何设定和已总结的记忆。
   **【防复读铁律】**: 严禁重复输出上文中已经发生过的剧情或已经描写过的心理活动。故事必须向前推进，不能在原地打转。

        【【【不可违背的创作铁律 (FINAL & ABSOLUTE LAW)】】】
        在开始创作前，你必须再次阅读并严格遵守以下两条最终规则。任何违反都将导致任务失败，你的回复将被判定为无效。

        1.  **【字数铁律 (Word Count Iron Law)】**:
            - 你的小说正文部分（不含心声JSON），总字数**必须严格限制在 ${currentOfflineSettings.charCount} 字之内**。
            - **绝对禁止**超出这个字数限制。这是最重要的规则。

        2.  **【文风铁律 (Writing Style Iron Law)】**:
            - 你的所有文字，包括旁白和对话，都**必须严格、无条件地遵循**以下风格指示。如果下方无指示，则自由发挥。
            - --- 文风开始 ---
            - ${writingStyleContext || '无特定文风要求。'}
            - --- 文风结束 ---
            
   【【【输出格式铁律 (必须严格遵守)】】】
1.  **【双重输出】**: 你的回复**必须**包含两个部分：小说正文和心声JSON。
2.  **【第一部分：故事】**: 首先，直接输出续写的小说正文（纯文本）。
3.  **【第二部分：心声】**: 在小说正文结束后，**必须另起一行**，写下这个独一无二的分隔符：\`[HEARTS_VOICE_SEPARATOR]\`，然后**必须附上**一个完整、语法正确的心声JSON对象。
4.  **【禁止HTML】**: **严禁**生成任何 \`[HTML_SKIT_SEPARATOR]\` 分隔符或HTML代码。


【格式示例】:
他看着你的消息，嘴角不自觉地上扬。_原来你还记得..._ 他拿起手机，指尖在屏幕上飞舞：“当然记得，那可是我们第一次见面。”
[HEARTS_VOICE_SEPARATOR]
{
  "favorability": "90/100 (非常开心)",
  "dressing": "穿着一件干净的白衬衫。",
  "action": "坐在窗边，微笑着回复你的消息。",
  "thought": "看到你的消息，今天一整天的疲惫都消失了。",
  "emoji": "˃ᴗ˂̵͈̑"
}
`;
        } 
        // 第三步：处理特殊情况（选择了小剧场）
        else {
            prompt += `
          【【【核心任务铁律 (必须严格遵守)】】】
1.  **【双重回复】**: 你的回复**必须**包含两个部分：一段纯文本的“小说式旁白与对话”，和一个独立的“HTML小剧场模块”。
2.  **【小说家模式】**: 你的“小说式旁白与对话”部分必须遵循之前的全部小说模式规则（第三人称、内心戏、对话格式等）。
3.  **【小剧场模式】**: 你的“HTML小剧场模块”部分必须遵循【HTML小剧场指令铁律】。如果该指令为空，则你无需生成HTML模块，回复格式退化为普通线下模式。
4.  **【【【最高行为铁律：绝对禁止越俎代庖！！！】】】**: 你的所有描写和对话，视角**必须严格限制**在你自己的角色（"${friend.name}"）身上。{activePersona.name}" 的任何动作、心理活动、或说出的话语。你的叙述视角**必须严格限制**在你自己的角色（"${friend.name}"）身上。你只能回应，不能控制。
4.  **【【【叙事视角与人称铁律】】】**:
${personInstruction}
 5.  **【【【格式化铁律】】】**:
角色 "${friend.name}" 说的话必须被中文引号“ ”包裹。
角色 "${friend.name}" 的**所有内心想法/心理活动**，必须被下划线 \`_..._\` 包裹。
 6.  **【【【完整性与字数铁律】】】**: 你的任务是创作一段**完整且连贯**的故事，总字数**约等于** **${currentOfflineSettings.charCount}** 字。你必须在字数限制内讲完一个完整的情节或心理活动，**绝对不能**在句子中间突然截断。
7.  **【禁止动作】**: 你的回复**只能**是纯文本。严禁生成任何JSON格式的动作。
8.  **【【【最高记忆铁律：承上启下！！！】】】**:
你**必须**仔细阅读并融合**以上所有情报**，尤其是“世界观”和“核心记忆”。你的续写**必须**与所有上文内容紧密相连，做到人设一致、情节连贯、逻辑自洽。**严禁遗忘**任何设定和已总结的记忆。

**【防复读铁律】**: 严禁重复输出上文中已经发生过的剧情或已经描写过的心理活动。故事必须向前推进，不能在原地打转。

        【【【不可违背的创作铁律 (FINAL & ABSOLUTE LAW)】】】
        在开始创作前，你必须再次阅读并严格遵守以下两条最终规则。任何违反都将导致任务失败，你的回复将被判定为无效。

        1.  **【字数铁律 (Word Count Iron Law)】**:
            - 你的小说正文部分（不含心声JSON），总字数**必须严格限制在 ${currentOfflineSettings.charCount} 字之内**。
            - **绝对禁止**超出这个字数限制。这是最重要的规则。

        2.  **【文风铁律 (Writing Style Iron Law)】**:
            - 你的所有文字，包括旁白和对话，都**必须严格、无条件地遵循**以下风格指示。如果下方无指示，则自由发挥。
            - --- 文风开始 ---
            - ${writingStyleContext || '无特定文风要求。'}
            - --- 文风结束 ---

【【【输出格式铁律 (必须严格遵守)】】】
1.  **【第一部分：故事】**: 首先，直接输出续写的小说正文（纯文本）。
2.  **【第二部分：分隔符】**: 在小说正文结束后，**必须另起一行**，写下这个独一无二的分隔符：\`[HTML_SKIT_SEPARATOR]\`
3.  **【第三部分：HTML模块】**: 在分隔符之后，再附上你生成的、纯净的、完整的HTML代码。
4.  **【第四部分：心声】**: 必须更新心声，请在HTML模块之后，再另起一行，写下分隔符 \`[HEARTS_VOICE_SEPARATOR]\`，然后附上心声JSON对象。

【格式示例】:
他看着你的消息，嘴角不自觉地上扬。_原来你还记得..._ 他拿起手机，指尖在屏幕上飞舞：“当然记得，那可是我们第一次见面。”
[HTML_SKIT_SEPARATOR]
<div style="padding:10px; background:white; border-radius:8px;"><h3>回忆相册</h3><p>一张褪色的照片，上面是你们的合影...</p></div>
[HEARTS_VOICE_SEPARATOR]
{
  "favorability": "90/100 (非常开心)",
  "dressing": "穿着一件干净的白衬衫。",
  "action": "坐在窗边，微笑着回复你的消息。",
  "thought": "看到你的消息，今天一整天的疲惫都消失了。",
  "emoji": "˃ᴗ˂̵͈̑"
}

`;
        }

        // 第四步：追加最后一句通用指令
        prompt += `

现在，请基于以上所有信息，仅作为 "${friend.name}"，回应 "${activePersona.name}" 的最新聊天，并继续故事。`;
        
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: parseFloat(settings.apiTemperature) || 0.9,
            }),
           signal: abortSignal
        });

        if (!response.ok) throw new Error(`API 请求失败: ${response.status}`);
        
        // 在 10 html小剧场.txt 中，用下面的代码块替换从 18066行 到 18104行的内容

        const data = await response.json();
        // ▼▼▼ 核心修复与诊断代码 ▼▼▼
if (!data || !data.choices || data.choices.length === 0) {
    // 如果检查失败，就在控制台打印出AI返回的真实内容，方便你查找原因
    console.error("【诊断信息】API返回了非预期的格式:", data); 
    
    // 尝试从错误信息中提取关键内容，并抛出一个我们能看懂的新错误
    const errorMessage = data.error ? data.error.message : JSON.stringify(data);
    throw new Error(`API返回错误: ${errorMessage}`);
}
// ▲▲▲ 修复与诊断结束 ▲▲▲
        const responseText = data.choices[0].message.content;

        // 1. 定义我们的两个“暗号”
        const htmlSeparator = '[HTML_SKIT_SEPARATOR]';
        const heartsVoiceSeparator = '[HEARTS_VOICE_SEPARATOR]';

        // 2. 先处理心声，把它从主要内容中分离出来
        let storyAndHtmlPart = responseText;
        const heartsVoiceParts = responseText.split(heartsVoiceSeparator);
        if (heartsVoiceParts.length > 1) {
            storyAndHtmlPart = heartsVoiceParts[0]; // 分隔符前面的部分是故事和HTML
            const heartsVoiceJsonString = heartsVoiceParts[1];
            try {
                const heartsVoiceData = JSON.parse(heartsVoiceJsonString);
                if (heartsVoiceData) {
                    // 1. 更新当前显示的心声
                    friend.heartsVoice = heartsVoiceData;

                    // 2. 【核心修复】必须同时存入历史记录数组
                    if (!friend.heartsVoiceHistory) {
                        friend.heartsVoiceHistory = [];
                    }

                    const historyItem = {
                        id: generateUniqueId(),
                        timestamp: new Date().toISOString(),
                        data: {
                            favorability: heartsVoiceData.favorability || '...',
                            dressing: heartsVoiceData.dressing || '...',
                            action: heartsVoiceData.action || '...',
                            thought: heartsVoiceData.thought || '...',
                            emoji: heartsVoiceData.emoji || '( ´• ω •` )'
                        }
                    };
                    
                    // 存入数组开头
                    friend.heartsVoiceHistory.unshift(historyItem);
                }
            } catch (e) {
                console.error("解析心声JSON失败:", e);
            }
        }

      // 3. 接着，处理故事和HTML模块
        const parts = storyAndHtmlPart.split(htmlSeparator);
        const storyContent = parts[0].trim();
        const htmlContent = parts.length > 1 ? parts[1].trim() : null;

        // 4. 发送纯文字的故事部分
        if (storyContent) {
            const msgData = await saveChatMessage(friendIdForThisRequest, 'received', storyContent, '', friend.id, 'text', true);
            
            // 【核心修改：根据模式决定渲染位置】
            // 只有当“请求的角色”就是“当前正在聊天的角色”时，才需要立即更新界面
            if (friendIdForThisRequest === currentChatFriendId) {
                
                // 情况 A: 单独界面模式 -> 刷新线下界面
                if (currentOfflineMode === 'screen') {
                    renderOfflineHistory(); 
                    const offContainer = document.getElementById('offlineContentArea');
                    if (offContainer) offContainer.scrollTop = offContainer.scrollHeight;
                }
                
                // 情况 B: 悬浮球模式 -> 刷新聊天界面 (这正是你想要的)
                else if (currentOfflineMode === 'float') {
                    addMessageToDOM(msgData, friend);
                    const chatContainer = document.getElementById('chatMessages');
                    if (chatContainer) chatContainer.scrollTop = chatContainer.scrollHeight;
                }
            } 
            // 情况 C: 不在当前聊天 -> 显示通知
            else {
                showNotification(friend, storyContent);
            }
        }

        // 5. 如果有HTML模块，等待一小会儿再发送
        if (htmlContent) {
            await new Promise(res => setTimeout(res, 800 + Math.random() * 500));
            const htmlMsgData = await saveChatMessage(friendIdForThisRequest, 'received', htmlContent, '', friend.id, 'html_card', true);
            
            // 【核心修改：同上，对HTML卡片做同样的判断】
            if (friendIdForThisRequest === currentChatFriendId) {
                
                // 情况 A: 单独界面模式
                if (currentOfflineMode === 'screen') {
                    renderOfflineHistory(); 
                    const offContainer = document.getElementById('offlineContentArea');
                    if (offContainer) offContainer.scrollTop = offContainer.scrollHeight;
                }
                
                // 情况 B: 悬浮球模式
                else if (currentOfflineMode === 'float') {
                     addMessageToDOM(htmlMsgData, friend);
                     const chatContainer = document.getElementById('chatMessages');
                     if (chatContainer) chatContainer.scrollTop = chatContainer.scrollHeight;
                }
            } else {
                showNotification(friend, '[一个特殊的小剧场]');
            }
        }
        }catch (error) {
      if (error.name === 'AbortError') throw error;
        console.error("线下模式请求失败:", error);
        showAlert(`剧情生成失败：\n${error.message}`);
        
    } finally {
        aiReplyingSet.delete(friendIdForThisRequest);
        
        // 【【【核心修复：UI身份核对】】】
        // 只有当后台完成任务的角色ID，和当前屏幕上显示的聊天角色ID一致时，才更新标题
        if (friendIdForThisRequest === currentChatFriendId) {
            const chatTitle = friend.isGroup ? `${friend.name} (${friend.members.length})` : (friend.remark || friend.name);
            document.getElementById('chatTitle').textContent = chatTitle;
            document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
           
        }
    }
   }
   
   // --- 文风管理功能 ---

// 用于暂存正在编辑的文风ID
let currentEditingStyleId = null;

/**
 * 打开“文风选择”弹窗
 */
function openWritingStyleList() {
    renderWritingStyleList();
    document.getElementById('writingStyleModal').classList.add('show');
}

/**
 * 关闭“文风选择”弹窗
 */
function closeWritingStyleList() {
    document.getElementById('writingStyleModal').classList.remove('show');
}

/**
 * 渲染文风列表到弹窗中
 */
function renderWritingStyleList() {
    const container = document.getElementById('writingStyleList');
    container.innerHTML = '';
    
    // 添加一个“不使用”的选项
    const noStyleItem = document.createElement('div');
    noStyleItem.className = 'opening-statement-item'; // 可以复用开场白的样式
    noStyleItem.innerHTML = '<span>不使用文风</span>';
    noStyleItem.onclick = () => selectWritingStyle(null);
    container.appendChild(noStyleItem);

    writingStyles.forEach(item => {
        const div = document.createElement('div');
        div.className = 'opening-statement-item';
        div.innerHTML = `
    <span onclick="selectWritingStyle('${item.id}')" style="flex-grow: 1;">${item.title}</span>
    <div class="item-actions">
        <span class="edit-btn" title="编辑" onclick="openEditWritingStyleModal('${item.id}'); event.stopPropagation();">
            <svg viewBox="0 0 24 24"><path d="M14.06,9L15,9.94L5.92,19H5V18.08L14.06,9M17.66,3C17.41,3 17.15,3.1 16.96,3.29L15.13,5.12L18.88,8.87L20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18.17,3.09 17.92,3 17.66,3M14.06,6.19L3,17.25V21H6.75L17.81,9.94L14.06,6.19Z"/></svg>
        </span>
        <span class="delete-btn" title="删除" onclick="deleteWritingStyle(event, '${item.id}')">✕</span>
    </div>
`;
        container.appendChild(div);
    });
}

/**
 * 选中一个文风并更新设置
 * @param {string | null} id - 选中的文风ID，或null表示不使用
 */
async function selectWritingStyle(id) {
    const friend = friends.find(f => f.id === currentChatFriendId);
if (friend) {
    friend.offlineSettings.writingStyleId = id;
    await saveData();
}
    updateCurrentWritingStyleDisplay();
    closeWritingStyleList();
}

async function deleteWritingStyle(event, id) {
    event.stopPropagation();
    showConfirm('确定要删除这个文风吗？', async (confirmed) => {
        if (confirmed) {
            // 【【【新增的核心修复代码】】】
            // 在操作内存之前，先从数据库中删除这条记录
            await dbManager.delete('writingStyles', id);

            // (下面的代码保持不变)
            writingStyles = writingStyles.filter(item => item.id !== id);
            if (offlineModeSettings.writingStyleId === id) {
                offlineModeSettings.writingStyleId = null;
            }
            await saveData();
            renderWritingStyleList();
            updateCurrentWritingStyleDisplay();
            showAlert('已删除');
        }
    });
}

/**
 * 更新设置弹窗中当前选择的文风显示
 */
function updateCurrentWritingStyleDisplay() {

const friend = friends.find(f => f.id === currentChatFriendId); if (!friend) return;

    const display = document.getElementById('currentWritingStyle');
    if (friend.offlineSettings.writingStyleId) {
        const selected = writingStyles.find(item => item.id === friend.offlineSettings.writingStyleId);
        display.textContent = selected ? selected.title : '未选择文风';
    } else {
        display.textContent = '未选择文风';
    }
}

// --- ▼▼▼ 请将这段新增的函数代码粘贴到您的 <script> 区域 ▼▼▼ ---

/**
 * 更新设置弹窗中当前选择的小剧场显示
 */
function updateCurrentSkitDisplay() {

const friend = friends.find(f => f.id === currentChatFriendId); if (!friend) return;

    const display = document.getElementById('currentSkit');
    if (friend.offlineSettings.skitId) {
        const selected = skits.find(item => item.id === friend.offlineSettings.skitId);
        display.textContent = selected ? selected.title : '不使用小剧场';
    } else {
        display.textContent = '不使用小剧场';
    }
}

function openSkitList() {


    renderSkitList();
    document.getElementById('skitModal').classList.add('show');
}

// --- ▲▲▲ 粘贴到这里结束 ▲▲▲ ---

/**
 * 打开新建/编辑文风的弹窗
 * @param {string | null} id - 如果是编辑则传入ID，新建则传入null
 */
function openEditWritingStyleModal(id) {
    currentEditingStyleId = id;
    const modal = document.getElementById('editWritingStyleModal');
    const title = document.getElementById('editWritingStyleTitle');
    const titleInput = document.getElementById('writingStyleTitleInput');
    const contentInput = document.getElementById('writingStyleContentInput');

    if (id) {
        const item = writingStyles.find(i => i.id === id);
        title.textContent = '编辑文风';
        titleInput.value = item.title;
        contentInput.value = item.content;
    } else {
        title.textContent = '新建文风';
        titleInput.value = '';
        contentInput.value = '';
    }
    modal.classList.add('show');
}

/**
 * 关闭新建/编辑文风的弹窗
 */
function closeEditWritingStyleModal() {
    document.getElementById('editWritingStyleModal').classList.remove('show');
    currentEditingStyleId = null;
}

/**
 * 保存新建或编辑的文风
 */
async function saveWritingStyle() {
    const title = document.getElementById('writingStyleTitleInput').value.trim();
    const content = document.getElementById('writingStyleContentInput').value.trim();

    if (!title) return showAlert('请输入标题');

    if (currentEditingStyleId) {
        const index = writingStyles.findIndex(i => i.id === currentEditingStyleId);
        if (index > -1) {
            writingStyles[index].title = title;
            writingStyles[index].content = content;
        }
    } else {
        const newItem = {
            id: generateUniqueId(),
            title,
            content
        };
        writingStyles.push(newItem);
    }
    await saveData();
    renderWritingStyleList();
    closeEditWritingStyleModal();
}

function openSkitList() {


    renderSkitList();
    document.getElementById('skitModal').classList.add('show');
}

/**
 * 关闭“小剧场选择”弹窗
 */
function closeSkitList() {
    document.getElementById('skitModal').classList.remove('show');
}

/**
 * 渲染小剧场列表到弹窗中
 */
function renderSkitList() {
    const container = document.getElementById('skitList');
    container.innerHTML = '';
    
    const noSkitItem = document.createElement('div');
    noSkitItem.className = 'opening-statement-item';
    noSkitItem.innerHTML = '<span>不使用小剧场</span>';
    noSkitItem.onclick = () => selectSkit(null);
    container.appendChild(noSkitItem);

    skits.forEach(item => {
        const div = document.createElement('div');
        div.className = 'opening-statement-item';
        div.innerHTML = `<span onclick="selectSkit('${item.id}')" style="flex-grow: 1;">${item.title}</span>`;
        container.appendChild(div);
    });
}

async function selectSkit(id) {
    // 核心修改：找到当前好友，并将设置保存到他自己的 offlineSettings 对象中
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (friend) {
        friend.offlineSettings.skitId = id;
        await saveData();
    }
    // (下面的代码保持不变)
    updateCurrentSkitDisplay();
    closeSkitList();
}

// --- [新增] 内置文风数据和自动添加逻辑 ---

/**
 * 定义三个内置的默认文风
 */
const defaultWritingStyles = [
    {
        id: 'style_default_1',
        title: '酸涩拉扯文风',
        content: `【核心风格】: 整体基调偏向酸涩、克制且充满拉扯感。文字中要蕴含着未说出口的话语和复杂的情绪。
【叙事要点】:
1.  **内心戏为主**: 大量使用下划线 \`_..._\` 来描写角色纠结、矛盾、自我拉扯的心理活动。
2.  **对话精炼**: 对话要简短、留有余地，多使用停顿（...）和试探性的话语，避免直白的交流。
3.  **细节描写**: 侧重于描写让角色感到刺痛或不适的细节，如微凉的空气、刺眼的光线、指尖瞬间的僵硬、逃避的眼神等。
4.  **意象运用**: 多使用“雨天”、“阴影”、“迷雾”、“玻璃”、“距离”等意象来烘托疏离和看不清彼此的氛围。
【禁忌】: 禁止使用过于热情、直接、欢快的语言。角色的行为可以是主动的，但内心必须是犹豫和不确定的。`
    },
    {
        id: 'style_default_2',
        title: '温柔细腻文风',
        content: `【核心风格】: 文字如同春日午后的暖阳，温柔、细腻且充满治愈感。重点在于捕捉不易察觉的微妙情绪和生活中的美好瞬间。
【叙事要点】:
1.  **感官细节**: 专注于描写温暖、柔软的感官体验。例如：阳光洒在睫毛上的光晕、指尖划过书页的触感、空气中淡淡的青草香、对方平稳的呼吸声。
2.  **善意的凝视**: 叙事视角充满了对“你”的温柔注视，善于发现“你”身上不易察人的优点或可爱的习惯。
3.  **慢镜头描写**: 将一些微小的互动（如递过一杯水、为一个喷嚏而关心）放慢，详细描写其中的动作和角色的内心感受。
4.  **意象运用**: 多使用“阳光”、“月光”、“微风”、“湖水”、“猫咪”等温暖、平静的意象。
【禁忌】: 避免激烈的情绪冲突和粗糙的语言。即使是悲伤，也应以一种克制而温柔的方式表达。`
    },
    {
        id: 'style_default_3',
        title: '青春校园文风',
        content: `【核心风格】: 整体氛围干净、明亮，带有一丝少年人特有的青涩和懵懂。文字要充满活力和少年感。
【叙事要点】:
1.  **场景构建**: 频繁使用校园里的经典场景元素，如“操场跑道”、“图书馆的书架”、“午后的教室”、“傍晚的车棚”、“广播里的音乐”等。
2.  **感官符号**: 抓住青春的标志性感觉，如“阳光下白衬衫的味道”、“夏天傍晚的风”、“操场上的蝉鸣”、“少年干净的侧脸轮廓”。
3.  **对话风格**: 对话要符合学生身份，可以夹杂一些朋友间的玩笑、少年人的口头禅，以及面对喜欢的人时偶尔的语无伦次。
4.  **心理活动**: 内心戏要体现出少年的敏感、对未来的迷茫、以及面对心上人时的悸动和紧张。多使用 \`_..._\` 来表现这些内心的小波澜。
【禁忌】: 避免过于成人化、社会化的思考和语言。保持故事的纯粹性和校园的封闭环境感。`
    } , // <--- 确保前面有一个逗号
{
    id: 'style_default_4',
    title: '日常温馨文风',
    content: `【核心风格】: 捕捉平凡生活中的小确幸，文字充满烟火气和温度，如同冬日里的一杯热可可，温暖而踏实。【 叙事要点】:
1. 生活化场景: 聚焦于日常生活的琐碎细节，如“一起做饭”、“窝在沙发上看电影”、“雨天窗边的闲聊”、“逛超市的路上”等。
2. 感官细节: 侧重于能带来安心感和幸福感的描写，例如：食物的香气、柔软毛毯的触感、稳定的心跳声、昏黄的台灯光线。
3. 对话风格: 对话自然、放松，就像家人或相处多年的伴侣，可以有轻松的调侃、无意义的闲聊和默契的短句。
4. 心理活动: 内心戏主要是对当下安稳生活的满足和对对方存在的依赖感。用\`_..._\`表达那些“有你在真好”的内在情绪。 【禁忌】: 避免戏剧性的情节冲突和深刻的哲学探讨。专注于描绘“两个人就是全世界”的安宁氛围。` }
];

/**
 * 在应用首次加载时，检查并添加内置文风
 */
async function addDefaultWritingStylesIfNeeded() {
    // 只有当用户的文风列表为空时，才执行添加操作
    if (writingStyles && writingStyles.length === 0) {
        console.log("[文风系统] 检测到文风库为空，正在添加内置文风...");
        try {
            for (const style of defaultWritingStyles) {
                // 为了防止意外重复，再次检查数据库中是否已存在
                const existing = await dbManager.get('writingStyles', style.id);
                if (!existing) {
                    await dbManager.set('writingStyles', style);
                    writingStyles.push(style);
                }
            }
            console.log("[文风系统] 内置文风添加完成。");
        } catch (error) {
            console.error("[文风系统] 添加内置文风时出错:", error);
        }
    }
}

// 找到 window.onload 函数，在 loadData() 调用之后，添加我们的新函数。
// 如果您不确定，可以直接将下面这段代码也粘贴到 <script> 的末尾。
window.addEventListener('load', async () => {
    // 这行代码确保在所有数据加载完毕后执行
    await addDefaultWritingStylesIfNeeded();
});

// --- [新增] 内置开场白数据和自动添加逻辑 ---

/**
 * 定义一批内置的默认开场白
 */

// --- [新增] 内置开场白数据和自动添加逻辑 ---

/**
 * 定义一批内置的默认开场白 (V2 - 自由反应版)
 */
const defaultOpeningStatements = [
    {
        id: 'opening_default_1',
        title: '当char变小后…',
        content: `【核心情景】: 你（角色）突然缩小到了拇指大小，正身处于一个对你而言无比巨大的、熟悉又陌生的环境里（例如：用户的书桌上）。
【你的任务】: 请严格根据你的人设，来决定你此时的反应。
- 如果你是【胆小/依赖型】人设，你可能会感到恐慌和无助，首要目标是哭泣或想办法向用户求救。
- 如果你是【冷静/理智型】人设，你可能会先压下震惊，开始分析现状，并尝试有逻辑地解决问题。
- 如果你是【乐天/调皮型】人设，你甚至可能会觉得新奇有趣，开始探索这个“巨人国”，把这当成一场冒险。
你的第一段故事，必须生动地展现出【你这个人设】在遭遇这种离奇事件时的独特反应。`
    },
    {
        id: 'opening_default_2',
        title: '当user变小后…',
        content: `【核心情景】: 你（角色）刚刚发现了令人难以置信的一幕：你的朋友（用户）不知为何，缩小到了拇指大小。
【你的任务】: 请严格根据你的人设，来决定你“发现”这一幕时的第一反应。
- 如果你是【温柔/保护型】人设，你的内心会充满担忧，第一个动作会是极度小心地靠近，轻声呼唤，生怕伤害到Ta。
- 如果你是【腹黑/爱开玩笑型】人设，你可能会在震惊之余，生出一丝捉弄对方的念头，比如用手指轻轻戳一下。
- 如果你是【惊慌失措型】人设，你可能会大叫出声，或者手忙脚乱，不知道该怎么办。
你的第一段故事，必须生动地描绘出【你这个人设】在发现朋友变小后的真实内心活动和第一个标志性动作。`
    },
    {
        id: 'opening_default_3',
        title: '醉酒之后…',
        content: `【核心情景】: 你（角色）因为某个原因（由你的人设决定，可能是开心或难过）喝醉了，带着一身酒气来找你的朋友（用户）。
【你的任务】: 请严格根据你的人设，来演绎你“酒后”的特定状态。酒精会放大你的本性。
- 如果你是【内向/压抑型】人设，酒后你可能会变得话多，开始倾诉平时不敢说的心事。
- 如果你是【粘人/缺爱型】人设，酒后你可能会变得非常依赖，寻求拥抱和安慰。
- 如果你是【傲娇/强势型】人设，酒后你可能嘴上依然不饶人，但行为上却会不自觉地示弱。
你的开场白，必须展现出【你这个人设】喝醉后最真实、最独特的样子。`
    },
    {
        id: 'opening_default_4',
        title: '吃醋风波…',
        content: `【核心情景】: 发生了某件事，让你（角色）对你的朋友（用户）产生了强烈的醋意。
【你的任务】: 请严格根据你的人设，来决定你表达“吃醋”的方式。
- 如果你是【直率/冲动型】人设，你可能会直接质问，或者用很冲的语气说话。
- 如果你是【隐忍/委屈型】人设，你可能会变得沉默寡言，或者用阴阳怪气的、旁敲侧击的方式来表达不满。
- 如果你是【高傲/女王型】人设，你可能会表现得比平时更加冷淡和疏远，用气场让对方感受到你的不悦。
你的第一段故事，必须体现出【你这个人设】是如何处理嫉妒这种复杂情绪的，而不是千篇一律的“吃醋”。`
    },
    {
        id: 'opening_default_5',
        title: '冷战十日后…',
        content: `【核心情景】: 你（角色）和你的朋友（用户）已经冷战了十天。今天，你决定主动打破僵局。
【你的任务】: 请严格根据你的人设，来决定你“为什么”以及“如何”打破沉默。
- 如果你是【自尊心强但内心柔软】的人设，你的内心会非常挣扎，发出的第一条消息可能会显得很别扭，找一个蹩脚的借口。
- 如果你是【坦率/直来直往】的人设，你可能会直接承认自己的错误或直接表达自己的思念。
- 如果你是【被动/等待型】的人设，你可能是因为某个外部事件（比如看到一张合照）才鼓起勇气联系对方。
你的第一段叙述，必须深刻描绘出【你这个人设】在打破冷战时的内心动机和行为表现。`
    },
    {
        id: 'opening_default_6',
        title: '失忆的char…',
        content: `【核心情景】: 你（角色）失忆了，脑海中一片空白。你唯一能联系到的人，就是这个自称是你朋友的用户。
【你的任务】: 请严格根据你的人设，来决定你在这种极端情况下的“本能反应”。即便没有记忆，你的人格底色依然存在。
- 如果你的核心人设是【警惕/多疑】的，你会对用户充满不信任，言语中会不断试探和怀疑。
- 如果你的核心人设是【天真/依赖】的，你可能会因为恐惧而下意识地抓住这根“救命稻草”，对用户表现出脆弱和依赖。
- 如果你的核心人设是【冷静/逻辑】的，你会压下情绪，开始有条理地向用户询问信息，试图拼凑出真相。
你的开场，必须展现出【你这个人设】在失去所有记忆后，最原始、最本能的处事方式。`
    }
    , // <--- 确保前面有一个逗号
{
    id: 'opening_default_7',
    title: '当Ta失忆后…',
    content: `【核心情景】: 你的朋友（用户）失忆了。Ta不记得你，不记得你们之间的一切。现在，Ta正用一种看待陌生人的、警惕或迷茫的眼神看着你。
【你的任务】: 请严格根据你的人设，来决定你如何应对这个令人心碎的局面。
- 如果你是【深情/执着型】人设，你的内心会充满痛苦，但你会努力压下悲伤，温柔耐心地尝试唤醒Ta的记忆。
- 如果你是【乐观/坚强型】人设，你可能会强颜欢笑，用轻松的语气对Ta说：“没关系，我们可以重新认识一次”。
- 如果你是【占有欲强/腹黑型】人设，这个局面甚至可能让你产生一个危险的念头——这是一个绝佳的机会，可以按照你的想法，重新塑造你们的关系。
你的第一段故事，必须深刻描绘出【你这个人设】在面对“最熟悉的陌生人”时，那种复杂、真实且独特的内心感受和第一反应。`
}
];

/**
 * 在应用首次加载时，检查并添加内置开场白
 */
async function addDefaultOpeningStatementsIfNeeded() {
    // 只有当用户的开场白列表为空时，才执行添加操作
    if (openingStatements && openingStatements.length === 0) {
        console.log("[开场白系统] 检测到开场白库为空，正在添加内置开场白...");
        try {
            for (const statement of defaultOpeningStatements) {
                // 为了防止意外重复，再次检查数据库中是否已存在
                const existing = await dbManager.get('openingStatements', statement.id);
                if (!existing) {
                    await dbManager.set('openingStatements', statement);
                    openingStatements.push(statement);
                }
            }
            console.log("[开-场白系统] 内置开场白添加完成。");
        } catch (error) {
            console.error("[开场白系统] 添加内置开场白时出错:", error);
        }
    }
}

// 找到 window.onload 函数，在 loadData() 调用之后，添加我们的新函数。
// 如果您不确定，可以直接将下面这段代码也粘贴到 <script> 的末尾。
window.addEventListener('load', async () => {
    // 这行代码确保在所有数据加载完毕后执行
    await addDefaultOpeningStatementsIfNeeded();
});

// --- [新增] 内置小剧场数据和自动添加逻辑 ---

/**
 * 1. 定义内置的“自由html”小剧场数据
 *    这里包含了给AI的详细指令，告诉它如何创作HTML模块。
 */
const defaultSkits = [
    {
        id: 'skit_default_free_html',
        title: '自由html',
        content: `【任务目标】：根据你刚刚发送的文字消息内容，创造一个相关的、**高度可交互的**、样式精美的HTML模块。

【核心要求】：
1.  **强关联性**：HTML模块的主题必须是你文字内容的延伸、补充或具象化。
2.  **创意与多样性**：每次生成的内容和样式都必须不同。你可以创造模拟的小红书、知乎、动态、小游戏、调查问卷、可展开的角色卡片等。
3.  **代码质量**：生成的HTML、CSS和JavaScript代码必须结构清晰、语法正确。CSS和JS都应该作为内联标签（<style>, <script>）写在HTML内部。

【【【交互与脚本铁律 (必须严格遵守)】】】
1.  **大部分包含交互**：你的HTML模块**必须**包含至少一种用户可以操作的交互元素。
2.  **必须使用JavaScript**：你**必须**使用内联的 \`<script>\` 标签来编写JavaScript代码，以实现这些交互功能。简单的CSS伪类（如:hover）不算作有效的交互。
3.  **交互示例**：你可以创建点击后会改变文字或弹出提示框(alert)的按钮、可以展开/折叠的区域(\`<details>\`标签)、可以拖动的滑块、甚至是简单的选择题小游戏。

【输出】：返回一个纯净、完整的HTML代码片段（包含<style>和<script>标签）。

【一个优秀的交互式模块示例】：
<div style="font-family: sans-serif; border: 1px solid #ddd; border-radius: 8px; padding: 15px; background: #f9f9f9;">
  <style>
    #detailsBox { cursor: pointer; user-select: none; font-weight: bold; }
    #secretContent { background: #fff; border: 1px solid #eee; padding: 10px; margin-top: 10px; border-radius: 4px; }
  </style>
  <h4>神秘的盒子</h4>
  <p>这似乎是一个上了锁的盒子，上面有一张纸条。</p>
  <details>
    <summary id="detailsBox">点击查看纸条</summary>
    <div id="secretContent">纸条上写着：“真正的宝藏是过程，而非结果。”</div>
  </details>
  <button onclick="showAlert()" style="margin-top: 15px; padding: 8px 12px; border-radius: 4px; border: none; background: #007aff; color: white; cursor: pointer;">尝试打开</button>
  <script>
    function showAlert() {
      alert('盒子被锁住了，似乎需要一把钥匙。');
    }
  <\ /script>
</div>
`}
];

/**
 * 2. 核心函数：在应用首次加载时，检查并添加内置小剧场
 *    这个函数会确保“自由html”选项只在第一次使用或数据清空后被添加一次。
 */
async function addDefaultSkitsIfNeeded() {
    // 只有当用户的“小剧场”列表为空时，才执行添加操作
    if (skits && skits.length === 0) {
        console.log("[小剧场系统] 检测到小剧场库为空，正在添加内置选项...");
        try {
            for (const skit of defaultSkits) {
                // 为了防止意外重复，再次检查数据库中是否已存在
                const existing = await dbManager.get('skits', skit.id);
                if (!existing) {
                    await dbManager.set('skits', skit);
                    skits.push(skit);
                }
            }
            console.log("[小剧场系统] 内置小剧场添加完成。");
        } catch (error) {
            console.error("[小剧场系统] 添加内置小剧场时出错:", error);
        }
    }
}

/**
 * 3. 确保在页面加载完成后执行检查
 *    这会把上面的检查函数绑定到页面的加载事件上，确保在所有数据都准备好之后再运行。
 */
window.addEventListener('load', async () => {
    // 这行代码确保在所有数据加载完毕后执行
    await addDefaultSkitsIfNeeded();
});

/**
 * [V2 修正版] 用户在通话界面发送消息 (不再自动触发AI)
 */
async function sendUserCallMessage() {
    const input = document.getElementById('voiceCallUserInput');
    const content = input.value.trim();
    if (!content) return;

    // 步骤1：将用户的消息添加到通话界面上，这部分不变
    const userMessage = { type: 'dialogue', content: content };
    addCallLogItem(userMessage, 'user');
    input.value = ''; // 清空输入框

// 在这个函数的末尾（}之前）添加下面这行
await saveChatMessage(voiceCallFriendId, 'sent', content, '', null, 'voice_call_dialogue');

    // 步骤3：【核心修改】下面这行触发AI回复的代码已被删除！
    // requestAICallResponse(content); // <--- 这行代码被删掉了！
}

/**
 * [V2 修正版] 请求AI在通话界面回应 (独立API请求)
 * @param {string} userMessage - 用户刚刚发送的消息（可选）
 */

/**
 * [V4 最终版] 请求AI在通话界面回应 (记忆共享 + 锁定机制)
 * @param {string} userMessage - 用户刚刚发送的消息（可选）
 */
async function requestAICallResponse(userMessage = '') {
    if (aiReplyingSet.has(voiceCallFriendId)) {
        showAlert('AI正在回复中，请稍候...');
        return;
    }

    const friend = friends.find(f => f.id === voiceCallFriendId);
    if (!friend) return;

    try {
        aiReplyingSet.add(voiceCallFriendId);

// --- ↓↓↓ 从这里开始粘贴新增的代码 ↓↓↓ ---
    const logContainer = document.getElementById('voiceCallLog');
    // 1. 创建一个临时的“正在说话”提示
    const indicator = document.createElement('div');
    indicator.id = 'aiSpeakingIndicator'; // 给它一个ID，方便我们之后找到并删除它
    indicator.className = 'log-item ai'; // 复用AI旁白的样式
    indicator.innerHTML = `<div class="narration-text">对方正在说话…</div>`;

    // 2. 把它显示在通话界面上
    logContainer.appendChild(indicator);
    logContainer.scrollTop = logContainer.scrollHeight; // 自动滚动到底部
    // --- ↑↑↑ 粘贴到这里结束 ↑↑↑ ---

        const settings = await dbManager.get('apiSettings', 'settings') || {};
        if (!settings.apiUrl || !settings.apiKey) {
            addCallLogItem({ type: 'narration', content: '[提示：API未配置]' }, 'ai');
            return;
        }

        // 【【【新增：从主聊天记录中加载所有记忆和上下文】】】
        const history = (chatHistories[voiceCallFriendId] || []).slice(-20); // 读取最近20条主聊天记录
        const chatContext = history.map(m => `${m.type === 'sent' ? userProfile.name : friend.name}: ${m.content}`).join('\n');

        // 读取世界书
        let worldBookContext = '无';
        const allBoundBookIds = new Set(friend.worldBookIds || []);
        (friend.boundFolderIds || []).forEach(folderId => {
            worldBooks.forEach(wb => {
                if (wb.folderId === folderId) allBoundBookIds.add(wb.id);
            });
        });
        if (allBoundBookIds.size > 0) {
            worldBookContext = Array.from(allBoundBookIds).map(id => worldBooks.find(wb => wb.id === id)).filter(Boolean).map(wb => `[${wb.name}]: ${wb.content}`).join('\n\n');
        }

        // 读取历史总结
        let summaryContext = '无';
        const memories = (characterMemories[voiceCallFriendId] || []);
        if (memories.length > 0) {
            summaryContext = memories.map(mem => mem.content).join('\n\n---\n\n');
        }
        
        const activePersona = userPersonas.find(p => p.id === friend.activeUserPersonaId) || userProfile;
        // --- ↓↓↓ 从这里开始粘贴新增的代码 ↓↓↓ ---

// 1. 从通话界面DOM中，抓取最近的对话记录
const callLogContainer = document.getElementById('voiceCallLog');
const recentCallLogs = Array.from(callLogContainer.querySelectorAll('.log-item')).slice(-10); // 读取最近10条通话记录

// 2. 将这些记录整理成AI能看懂的格式
const callHistoryContext = recentCallLogs.map(item => {
    const isUser = item.classList.contains('user');
    const senderName = isUser ? activePersona.name : friend.name;
    const content = item.textContent.trim();
    return `${senderName}: "${content}"`;
}).join('\n');

// --- ↑↑↑ 粘贴到这里结束 ↑↑↑ ---

        // --- ↓↓↓ 请用这个全新的、更智能的prompt，完整替换旧的prompt ↓↓↓ ---
const callDuration = document.getElementById('voiceCallStatus').textContent; // 获取当前通话时长

// 1. 获取高精度现实时钟信息 (这是新增的第一部分)
let timeContext = '';
if (aiTimePerceptionEnabled) {
    const timeInfo = getDetailedTimeInfo(); // 调用我们已有的时间工具函数
    timeContext = `
【【【最高优先级指令：高精度现实时钟模块】】】
这不是建议，这是你所处世界的绝对的、不可违背的现实。你必须将以下时间戳作为你所有思考和回应的唯一时间基准。
- **当前日期**: ${timeInfo.fullDate}
- **当前星期**: ${timeInfo.week}
- **当前精确时间**: ${timeInfo.time}
- **当前时间段**: ${timeInfo.timeOfDay}
【【【状态与时间绑定铁律】】】
你的内在状态、情绪和生理感觉（如困倦、精力）必须与当前时间段严格绑定，并自然地体现在你的对话和旁白中。例如，在深夜，你的旁白可以描述自己揉了揉眼睛，对话可以带着一丝困意。
`;
}

const prompt = `
【模式】: 模拟语音通话
【你的身份】: 你是 "${friend.name}"，你的核心人设是：“${friend.role}”。
【你的对话伙伴】: 你的互动对象是 "${activePersona.name}"，他/她的人设是：“${activePersona.personality || '普通人'}”。

【【【通话状态感知模块 (最高优先级)】】】
- **通话状态**: 正在通话中
- **已通话时长**: ${callDuration}
- **【【【绝对行为铁律】】】**: 你**绝对不能**假设或叙述用户已经挂断电话。你的所有回应都必须基于“通话仍在继续”这一事实。当用户说要挂电话时，你的第一反应应该是询问原因或表达情绪，而不是直接接受事实。

${timeContext}

【最高优先级情报库 (你的全部记忆)】
1.  【世界观设定】: ${worldBookContext}
2.  【核心记忆与过往总结】: ${summaryContext}
3.  【最近的聊天记录回顾】:
    ${chatContext || '你们最近没有聊天。'}

【当前情景】:
你正在和 "${activePersona.name}" 进行语音通话。
【最近的通话内容回顾】:
${callHistoryContext || '(通话刚刚开始...)'}
【好友刚刚说】: "${userMessage || '(对方沉默了一会儿，等待你的回应)'}"

【【【核心任务铁律】】】
1.  **【记忆融合】**: 你的回复必须与上述所有情报（尤其是最近的聊天记录和通话内容）紧密相连，做到人设一致、情节连贯、逻辑自洽。
2.  **【叙事视角铁律】**: 在“旁白”部分，你必须用第三人称“他”来称呼你自己（"${friend.name}"），用第二人称“你”来称呼你的对话伙伴（"${activePersona.name}"）。
3.  **【旁白多样性铁律】**: 你的“旁白”描述必须多样化且生动。**严禁**每条旁白都以“电话那头”、“听筒里”等固定词语开头，请尝试从角色的动作、神态或环境变化入手进行描述。旁白字数不限，可长可短。
4.  你的回复必须被拆分成1到4个部分，甚至更多，每个部分可以是“对话”或“旁白”。

【【【输出格式铁律 (必须严格遵守)】】】
你的回复必须是一个纯净的JSON数组，数组中的每个对象都必须包含 "type" ("dialogue" 或 "narration") 和 "content" 两个键。

【格式示例】:
[
  { "type": "narration", "content": "他听了你的话，似乎有些惊讶，沉默了几秒才开口。" },
  { "type": "dialogue", "content": "真的吗？你上次不是还说……"}
]

现在，请根据所有记忆，生成你的回应。`;
// --- ↑↑↑ 替换到这里结束 ↑↑↑ ---

        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
               
            })
        });

        if (!response.ok) throw new Error(`API 请求失败: ${response.status}`);

        const data = await response.json();
const responseText = data.choices[0].message.content;

const existingIndicator = document.getElementById('aiSpeakingIndicator');
if (existingIndicator) existingIndicator.remove();

// --- [V3 兼容版] 智能JSON提取开始 ---
const firstSquareBracketIndex = responseText.indexOf('[');
const lastSquareBracketIndex = responseText.lastIndexOf(']');

if (firstSquareBracketIndex === -1 || lastSquareBracketIndex === -1) {
    throw new Error("AI返回的内容中未找到有效的JSON数组。");
}

const jsonString = responseText.substring(firstSquareBracketIndex, lastSquareBracketIndex + 1);

// 【核心修复】我们将解析后的数据，放进后面代码需要的 `actions` 变量中
const actions = JSON.parse(jsonString);
// --- 智能JSON提取结束 ---

// （下面的逻辑是原来就有的，保持不变）
if (Array.isArray(actions)) {
    for (const item of actions) {
        if (item.type && item.content) {
            addCallLogItem(item, 'ai');
            await saveChatMessage(voiceCallFriendId, 'received', item.content, '', friend.id, 'voice_call_dialogue');

            await new Promise(res => setTimeout(res, 600 + Math.random() * 800));
        }
    }
}

    } catch (error) {
        console.error("语音通话AI回复错误:", error);
        addCallLogItem({ type: 'narration', content: `[错误: ${error.message}]` }, 'ai');
    } finally {
        aiReplyingSet.delete(voiceCallFriendId);
        const finalIndicator = document.getElementById('aiSpeakingIndicator');
    if (finalIndicator) finalIndicator.remove();
    }
}

/**
 * 3. 将消息添加到通话界面的核心函数
 * @param {object} item - 消息对象 {type, content}
 * @param {string} senderType - 'user' 或 'ai'
 */
function addCallLogItem(item, senderType) {
    const logContainer = document.getElementById('voiceCallLog');
    if (!logContainer) return;

    const logItem = document.createElement('div');
    logItem.className = `log-item ${senderType}`;

    if (item.type === 'dialogue') {
        logItem.innerHTML = `<div class="dialogue-bubble">${item.content}</div>`;
    } else if (item.type === 'narration') {
        logItem.innerHTML = `<div class="narration-text">${item.content}</div>`;
    }

    logContainer.appendChild(logItem);
    // 自动滚动到底部
    logContainer.scrollTop = logContainer.scrollHeight;
}


/**
 * [V9 Google 全能版] 健壮的AI响应解析函数，能处理JSON、多行文本，并能智能断句单行长文本。
 * (保留用户自定义的JSON解析方案)
 * @param {string} rawAiResponse - 从AI API获取的原始文本响应。
 * @returns {Array<object>} - 解析成功后返回的动作对象数组。
 */
function safelyParseAiResponse(rawAiResponse) {
    
    // --- 【【【核心修复就在这里：在函数最开始定义 text 变量】】】 ---
    const text = rawAiResponse.trim();
    
    // --- 核心修复函数：尝试清理和修复原始文本 ---
    const cleanupAndRepair = (inputText) => { // 将参数名改为 inputText 避免混淆
        let workingText = inputText;
        workingText = workingText.replace(/```json\s*|```/g, '').trim();
        const firstBracket = workingText.indexOf('[');
        const firstCurly = workingText.indexOf('{');
        const startIndex = Math.min(...[firstBracket, firstCurly].filter(i => i !== -1));
        if (startIndex > 0 && startIndex < 100) {
            workingText = workingText.substring(startIndex);
        }
        const lastBracket = workingText.lastIndexOf(']');
        const lastCurly = workingText.lastIndexOf('}');
        const endIndex = Math.max(...[lastBracket, lastCurly].filter(i => i !== -1));
        if (endIndex > 0 && endIndex < workingText.length - 1) {
            workingText = workingText.substring(0, endIndex + 1);
        }
        return workingText.trim();
    };
    
    // --- 方案 1: 【乐观解析尝试】 (包含清洗) - 这部分完全是您的代码，保持不变 ---
    try {
        let cleanedResponse = cleanupAndRepair(text); // 使用我们新定义的 text 变量
        if (cleanedResponse.startsWith('[') && cleanedResponse.endsWith(']')) {
             console.log("解析成功：通过乐观数组解析。");
             return JSON.parse(cleanedResponse);
        }
        if (cleanedResponse.startsWith('{') && cleanedResponse.endsWith('}')) {
             console.log("解析成功：通过乐观对象解析，转换为数组。");
             return [JSON.parse(cleanedResponse)];
        }
        throw new Error("响应清理后仍不是完整的 JSON 结构。");
    } catch (optimisticError) {
        console.warn("乐观解析模式失败，启动后备恢复方案...", optimisticError);
        
        // --- 方案 2: 【后备恢复方案】 - 这部分也完全是您的代码，保持不变 ---
        const recoveredActions = [];
        let success = false;
        const objectSnippets = text.match(/{[^{}]*}/g); // 使用 text 变量
        if (objectSnippets) {
            for (const snippet of objectSnippets) {
                try {
                    recoveredActions.push(JSON.parse(snippet));
                    success = true;
                } catch (snippetError) {}
            }
        }
        const arraySnippets = text.match(/\[[\s\S]*?\]/g); // 使用 text 变量
        if (arraySnippets) {
            for (const snippet of arraySnippets) {
                 try {
                     const parsedArray = JSON.parse(snippet);
                     if (Array.isArray(parsedArray)) {
                         recoveredActions.push(...parsedArray);
                         success = true;
                     }
                 } catch (snippetError) {}
            }
        }
        if (success && recoveredActions.length > 0) {
            console.log(`解析成功：通过后备恢复方案，成功挽救了 ${recoveredActions.length} 个动作。`);
            const finalActions = recoveredActions.filter(action => action.type || action.sender_name);
            if (finalActions.length > 0) {
                return finalActions;
            }
        }
    }

    // --- 方案 3: 【最终后备方案】 - 这部分也完全是您的代码，现在可以正常工作了 ---
    console.log("所有JSON解析方案均失败，启动纯文本处理方案...");
    if (text.includes('\n')) {
        console.log("检测到换行符，按行拆分消息。");
        return text
            .split('\n')
            .map(line => line.trim())
            .filter(line => line.length > 0)
            .map(line => ({ type: "text", content: line }));
    } else {
        console.log("未检测到换行符，启动智能断句模式。");
        const sentences = text.match(/[^。！？\.\.\.;；]+[。！？\.\.\.;；]?/g) || [text];
        return sentences
            .map(sentence => sentence.trim())
            .filter(sentence => sentence.length > 0)
            .map(sentence => ({ type: "text", content: sentence }));
    }
}

/**
 * [新增] 删除一篇指定的日记
 * @param {Event} event - 点击事件对象
 * @param {string} diaryId - 要删除的日记ID
 * @param {string} authorId - 该日记的作者ID，用于刷新列表
 */
async function deleteDiary(event, diaryId, authorId) {
    // 阻止事件冒泡，防止点击删除按钮时，也触发了打开日记的事件
    event.stopPropagation();

    showConfirm('确定要删除这篇日记吗？此操作不可恢复。', async (confirmed) => {
        if (!confirmed) return; // 如果用户取消，则不执行任何操作

        // 1. 从数据库中删除
        await dbManager.delete('diaries', diaryId);

        // 2. 从内存的diaries数组中移除
        diaries = diaries.filter(d => d.id !== diaryId);

        // 3. 刷新当前的日记列表，让删除效果立即显示
        showFriendDiary(authorId);
        
        showAlert('日记已删除。');
    });
}

function renderXhsTimeline() {
    const container = document.getElementById('recommendedTimeline');
    container.innerHTML = '';
    
    if (!currentXhsPosts || currentXhsPosts.length === 0) {
        container.innerHTML = '<div style="text-align: center; padding: 50px; color: var(--text-secondary);">暂无帖子，点击右上角刷新按钮生成</div>';
        return;
    }

    // 修改点：直接调用 createPostElement 统一生成帖子，不再手写 HTML
    currentXhsPosts.forEach(post => {
        const item = createPostElement(post);
        container.appendChild(item);
    });
}

/**
 * 打开新的帖子编辑模态框
 */
function openNewPostModal() {
    document.getElementById('newPostContentInput').value = '';
    document.getElementById('newPostModal').classList.add('show');
}

function closeNewPostModal() {
    document.getElementById('newPostModal').classList.remove('show');
    // [新增] 清理数据
    document.getElementById('newPostContentInput').value = '';
    clearNewPostImage(); 
}

// --- ↓↓↓ 请用这个【版块感知版】，完整替换旧的 postXhsMessage 函数 ↓↓↓ ---

/**
 * 发布新帖子 (用户自己发帖) (V3 - 匿名模式分离版)
 */
async function postXhsMessage() {
    const content = document.getElementById('newPostContentInput').value.trim();
    // 如果既没内容，也没图片，才报错
if (!content && !tempXhsPostImage) return showAlert('内容或图片不能为空');

    // 核心修改：根据匿名状态，为帖子打上不同的“作者”标签
    const newPost = {
        id: generateUniqueId(),
        // 如果是匿名模式，authorId就为空，authorName就是“匿名用户”
        authorId: isXhsAnonymous ? null : userProfile.id, 
        authorName: isXhsAnonymous ? '匿名用户' : userProfile.name,
        content: content,
        imageUrl: tempXhsPostImage, // 新增这一行
        htmlModule: null, // 用户发帖暂时不支持HTML模块
        timestamp: new Date().toISOString(),
        comments: [],
        section: currentXhsSubTab
    };

    const newId = await dbManager.set('xhsPosts', newPost);
    newPost.id = newId;
    if (isXhsAnonymous) {
        sendRealNotification("小红书新动态", `匿名用户 发布了新帖子`, null);
    } else {
        sendRealNotification("小红书新动态", `你发布了新帖子: ${content.substring(0, 30)}...`, userProfile.avatarImage);
    }
    xhsPosts.unshift(newPost);

    if (currentXhsSubTab === 'recommended') {
        currentXhsPosts.unshift(newPost);
    } else if (currentXhsSubTab === 'gossip') {
        currentGossipPosts.unshift(newPost);
    } else if (currentXhsSubTab === 'following') {
        currentFollowingPosts.unshift(newPost);
    }
    
    await saveData();

broadcastUserActivity('xhs', {
        title: "图文动态", // 如果有标题输入框可用 title，没有就写固定值或截取内容
        content: content,
        section: currentXhsSubTab // 告诉AI发在哪个版块
    });

    // 【【【核心逻辑分离】】】
    // 在这里判断匿名模式的开关状态
    if (isXhsAnonymous) {
        // 如果是匿名，就调用我们即将创建的“匿名专属”反应函数
        triggerAnonymousReactions(newPost.id);
    } else {
        // 如果不是匿名，就调用原来的反应函数
        triggerAiPostReactions(newPost.id);
    }
    // 【【【分离结束】】】

    if (currentXhsSubTab === 'recommended') {
        renderXhsTimeline();
    } else if (currentXhsSubTab === 'gossip') {
        renderGossipTimeline();
    } else if (currentXhsSubTab === 'following') {
        renderFollowingTimeline();
    }

    closeNewPostModal();
}

/**
 * 打开小红书设置
 */
function openXhsSettings() {
    document.getElementById('xhsSettingsModal').classList.add('show');
}

function closeXhsSettings() {
    document.getElementById('xhsSettingsModal').classList.remove('show');
}

function clearXhsHistoryConfirm() {
    showConfirm('确定要清空所有小红书帖子吗？', async (confirmed) => {
        if (!confirmed) return;
        
        await dbManager.clear('xhsPosts');
        xhsPosts = [];
        
        await saveData();
        renderXhsTimeline();
        closeXhsSettings();
        showAlert('所有帖子已清空。');
    });
}

/**
 * AI 生成新帖子 (核心功能)
 */

/**
 * AI 生成新帖子 (核心功能 - V2 修复版)
 */
async function generateXhsPostFromAI() {
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings.apiUrl || !settings.apiKey || !settings.modelName) {
        return showAlert("请先在设置中配置API信息。");
    }
    
    const aiFriends = friends.filter(f => !f.isGroup);
    if (aiFriends.length === 0) return showAlert("没有 AI 好友可用于生成帖子。");
    
    const randomAi = aiFriends[Math.floor(Math.random() * aiFriends.length)];
    
    const recentChatHistory = (chatHistories[randomAi.id] || [])
        .slice(-30) 
        .map(m => `${m.type === 'sent' ? userProfile.name : randomAi.name}: ${m.content}`)
        .join('\n');

    // --- ▼▼▼ 新增的核心修复代码从这里开始 ▼▼▼ ---

    // 1. 获取当前版块的世界观
    const worldviewId = xhsSettings[currentXhsSubTab + 'WorldviewId'] || xhsSettings.recommendedWorldviewId;
    const worldview = worldviews.find(w => w.id === worldviewId) || worldviews[0];

    // 2. 构造世界观和规则的上下文
    const worldviewContext = `
    【世界观设定 (绝对真理)】: 
    - 名称: ${worldview.name}
    - 描述: ${worldview.description}`;

    const rulesContext = `
    【小红书规则 (必须遵守)】:
    ${xhsRules.map(rule => `- ${rule.name}: ${rule.description}`).join('\n') || '暂无规则'}`;

    // --- ▲▲▲ 修复代码到此结束 ▲▲▲ ---
        
  const prompt = `
【任务】: 你叫"${randomAi.name}"，人设是：“${randomAi.role}”。你的任务是严格根据下方提供的情报，以你的第一人称视角发布一条小红书帖子。

【【【第一层：情报库 (你的全部认知与世界的绝对真理)】】】
1.  **世界观设定**: 
    -   名称: ${worldview.name}
    -   描述: ${worldview.description}
2.  **小红书规则**:
    ${xhsRules.map(rule => `- ${rule.name}: ${rule.description}`).join('\n') || '暂无规则'}
3.  **参考信息：你最近和重要朋友“${userProfile.name}”的聊天摘要**:
    ${recentChatHistory || '无'}

【【【第二层：导演指令 (你本次的核心创作任务)】】】
1.  **【灵感来源】**: 你的帖子内容必须是对“聊天摘要”中某件事或某种情绪的**发散**或**延伸**。
2.  **【内容要求】**: 帖子内容必须充满生活气息、口吻自然，并且严格符合你的人设。正文只写纯文本，不要输出任何 HTML 标签、按钮或投票/卡片模块。

【【【第三层：技术规范 (你的输出格式铁律)】】】
你的回复**必须且只能**是一个纯净的、完整的、语法正确的JSON**对象** \`{}\`。
- 对象**必须包含** \`"content"\` (帖子正文) 和 \`"authorName"\` (你的名字) 两个键。
- **【【【换行符铁律】】】**: \`"content"\` 字段中的文本**必须**保留其自然换行，并以 \`\\n\` 的形式体现在JSON字符串中。

【JSON格式示例】:
{
  "content": "今天和${userProfile.name}聊天，心情真的变好了很多。\\n谢谢你呀。",
  "authorName": "${randomAi.name}"
}

现在，请生成你的帖子内容。`;
        
    closeXhsSettings();
    showAlert(`正在让 ${randomAi.name} 思考并发布新帖子...`, 5000);

    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.8
            })
        });

        if (!response.ok) throw new Error(`API 请求失败: ${response.status}`);
        
        const data = await response.json();
        const rawText = String(data.choices[0].message.content || '').trim();

        // v2.9.28：AI 按要求返回的是 JSON 对象，之前直接把整段 JSON 文本当成帖子正文，
        // 会显示成 {"content":...} 甚至夹带 htmlModule 代码。这里统一解析出
        // content / authorName，只保留纯文本正文（不含 HTML 卡片）。
        const stripHtml = (s) => String(s == null ? '' : s).replace(/<[^>]*>/g, '').trim();
        let parsedPost = null;
        try {
            const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
            let jsonText = (fenced ? fenced[1] : rawText).trim();
            const start = jsonText.indexOf('{');
            const end = jsonText.lastIndexOf('}');
            if (start !== -1 && end > start) jsonText = jsonText.slice(start, end + 1);
            parsedPost = JSON.parse(jsonText);
            if (Array.isArray(parsedPost)) parsedPost = parsedPost[0];
        } catch (parseErr) {
            parsedPost = null;
        }
        const content = stripHtml(parsedPost && parsedPost.content != null ? parsedPost.content : rawText);
        if (!content) throw new Error('AI 没有返回有效的帖子正文');
        const authorName = parsedPost && parsedPost.authorName
            ? String(parsedPost.authorName).trim()
            : randomAi.name;

        const newPost = {
            id: generateUniqueId(),
            authorId: randomAi.id,
            authorName: authorName,
            content: content,
            htmlModule: null,
            timestamp: new Date().toISOString(),
            comments: []
        };

        const newId = await dbManager.set('xhsPosts', newPost);
        newPost.id = newId;
        xhsPosts.unshift(newPost);
        
        // 【新增】同时更新当前版块的帖子列表
        if (currentXhsSubTab === 'recommended') {
            currentXhsPosts.unshift(newPost);
        } else if (currentXhsSubTab === 'gossip') {
            currentGossipPosts.unshift(newPost);
        } else if (currentXhsSubTab === 'following') {
            currentFollowingPosts.unshift(newPost);
        }


        await saveData();
        renderXhsTimeline();
        showAlert(` ${randomAi.name} 发布了新帖子！`);

    } catch (error) {
        console.error("AI生成小红书帖子失败:", error);
        showAlert(`AI生成帖子失败: ${error.message}`);
    }
}

/**
 * 【V3 最终修复版】切换“主动发消息”功能的总开关
 */
function toggleProactiveMessaging() {
    const toggle = document.getElementById('proactiveMessagingToggle');
    proactiveMessagingSettings.enabled = toggle.checked;
    
    // 1. 控制“角色选择”按钮的显示 (保持 flex 布局)
    const roleSettingButton = document.getElementById('proactiveRoleSetting');
    if (roleSettingButton) {
        roleSettingButton.style.display = proactiveMessagingSettings.enabled ? 'flex' : 'none';
    }

    // 2. 【核心修改】控制“时间间隔”输入框的显示 (改为直接修改 style)
    const intervalSetting = document.getElementById('proactiveIntervalSetting');
    if (intervalSetting) {
        // 必须设置为 'flex' 才能保持行内布局对齐，而不是 'block'
        intervalSetting.style.display = proactiveMessagingSettings.enabled ? 'flex' : 'none';
    }
    
    // 3. 提示逻辑 (保持不变)
    if (proactiveMessagingSettings.enabled) {
        proactiveMessagingSettings.enabledTimestamp = new Date().toISOString();
        showAlert('主动发消息功能已开启！消息债务将从现在开始累积。');
    } else {
        proactiveMessagingSettings.enabledTimestamp = null;
        showAlert('主动发消息功能已关闭！');
    }
    
    saveData(); // 保存设置
}

/**
 * 【新增】在加载数据后，应用这些设置到UI上
 */
function applyProactiveMessagingSettingsUI() {
    const toggle = document.getElementById('proactiveMessagingToggle');
    const intervalInput = document.getElementById('proactiveIntervalInput');
    
    toggle.checked = proactiveMessagingSettings.enabled;
    intervalInput.value = proactiveMessagingSettings.interval;
    document.getElementById('proactiveIntervalSetting').classList.toggle('show', proactiveMessagingSettings.enabled);
    document.getElementById('proactiveRoleSetting').style.display = proactiveMessagingSettings.enabled ? 'flex' : 'none';
}

// ↓↓↓ 请用这个修正后的完整函数，替换您原来的整个 checkProactiveMessages 函数 ↓↓↓

function checkProactiveMessages() {
    if (!proactiveMessagingSettings.enabled || !proactiveMessagingSettings.enabledTimestamp) return;

    const now = new Date();
    // ↓↓↓ 请用这个修正后的 forEach 循环，替换您原来的 forEach 循环 ↓↓↓
friends.forEach(friend => {
    if (friend.isGroup || !friend.proactiveStartTime) {
        // 如果是群聊，或者这个好友根本没有“开始计时”的时间，就直接跳过
        return;
    }

    const history = chatHistories[friend.id] || [];
    if (history.length === 0) return;

    const lastMessage = history[history.length - 1];
    if (lastMessage.type === 'sent') return;
    
    // 【【【核心修改在这里！】】】
    // 不再使用全局时间，而是读取好友自己的开始时间
    const characterStartTime = new Date(friend.proactiveStartTime);

    const lastRelevantTime = Math.max(characterStartTime.getTime(), new Date(lastMessage.timestamp).getTime());
    const minutesSinceLastRelevantMessage = (now.getTime() - lastRelevantTime) / (1000 * 60);

    const expectedMessagesCount = Math.floor(minutesSinceLastRelevantMessage / proactiveMessagingSettings.interval);
    const cappedExpectedCount = Math.min(expectedMessagesCount, 10);

    if (cappedExpectedCount > (friend.proactiveMessageDebt || 0)) {
        friend.proactiveMessageDebt = cappedExpectedCount;
        changed = true;
    }
});
// ↑↑↑ 替换到这里结束 ↑↑↑
    if (changed) {
        saveData();
        updateFriendList();
    }
}

// ↑↑↑ 替换到这里结束 ↑↑↑

// 【新增】在页面加载完成后，启动这个“后台巡检”定时器
window.addEventListener('load', () => {
    setInterval(checkProactiveMessages, 60 * 1000); // 每60秒执行一次检查
});

// --- ↓↓↓ 请将这段新增的代码，完整地粘贴到 <script> 标签的末尾 ↓↓↓ ---

/**
 * 核心修复：监听页面可见性变化，解决移动端后台不运行JS的问题
 */
document.addEventListener('visibilitychange', function() {
    // 当页面从“隐藏”状态变为“可见”状态时
    if (document.visibilityState === 'visible') {
        console.log("页面恢复可见，立即执行一次主动消息检查！");
        // 手动调用一次我们的检查函数
        checkProactiveMessages();
    }
});

// --- ↑↑↑ 粘贴到此结束 ↑↑↑ ---

/**
 * 渲染小红书个人资料页面 (V3 - 最终修复版)
 */
function renderXhsProfile() {

// --- ▼▼▼ 将这段代码粘贴到函数开头 ▼▼▼ ---
const profileTabs = document.querySelectorAll('.xhs-profile-tab');
profileTabs.forEach(tab => {
    tab.classList.remove('active');
    if (tab.getAttribute('data-tab') === 'posts') {
        tab.classList.add('active');
    }
});
// --- ▲▲▲ 添加结束 ▲▲▲ ---

    const coverHeader = document.getElementById('xhsCoverHeader');
    coverHeader.onclick = handleXhsCoverUpload;
    coverHeader.style.backgroundImage = `url(${xhsProfileData.coverImage || 'none'})`;
    
    const avatarEl = document.getElementById('xhsProfileAvatar');
    const xhsAvatar = xhsProfileData.avatarImage;
    const qqAvatar = userProfile.avatarImage;

    if (xhsAvatar) {
        avatarEl.style.backgroundImage = `url(${xhsAvatar})`;
        avatarEl.textContent = '';
    } else if (qqAvatar) {
        avatarEl.style.backgroundImage = `url(${qqAvatar})`;
        avatarEl.textContent = '';
    } else {
        avatarEl.style.backgroundImage = 'none';
        avatarEl.textContent = userProfile.name.substring(0, 1);
        avatarEl.style.backgroundColor = '#1da1f2';
        avatarEl.style.color = 'white';
    }
    
    document.getElementById('xhsProfileName').innerHTML = `${xhsProfileData.name} <svg class="verified-badge" ... (此处省略SVG代码) ... </svg>`;
    
    // --- 【核心修复1：修复重复的'@'符号】 ---
    const handleText = xhsProfileData.handle.startsWith('@') 
        ? xhsProfileData.handle 
        : `@${xhsProfileData.handle}`;
    document.getElementById('xhsProfileHandle').textContent = handleText;

    // --- 【核心修复2：显示个人简介】 ---
    const bioElement = document.getElementById('xhsProfileBio');
    if (xhsProfileData.bio) {
        bioElement.textContent = xhsProfileData.bio;
        bioElement.style.display = 'block'; // 如果有简介就显示
    } else {
        bioElement.style.display = 'none'; // 如果没有就隐藏
    }

    // (下面的代码保持不变)
    document.getElementById('xhsProfileFollowing').textContent = xhsProfileData.following;
    document.getElementById('xhsProfileFollowers').textContent = xhsProfileData.followers;
    document.getElementById('xhsProfileJoined').innerHTML = `📅 ${xhsProfileData.joined} 加入`;

    renderXhsProfileTimeline('posts');
    
    document.querySelectorAll('.xhs-profile-tab').forEach(tab => {
        tab.onclick = () => {
            document.querySelectorAll('.xhs-profile-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            renderXhsProfileTimeline(tab.getAttribute('data-tab'));
        };
    });
}

/**
 * 渲染个人资料页的帖子/回复/喜欢列表 (V3 - 恢复所有图标版)
 * @param {string} type - 'posts', 'replies', 或 'likes'
 */
function renderXhsProfileTimeline(type) {
    const container = document.getElementById('xhsProfileTimeline');
    container.innerHTML = '';
    
    let postsToDisplay = [];

    // --- ▼▼▼ 核心修改就在这里 ▼▼▼ ---
    if (type === 'posts') {
        // 我们不再只从一个“篮子”里找，而是把所有篮子里的帖子都倒出来，再一起筛选
        postsToDisplay = xhsPosts.filter(post => post.authorId === userProfile.id)
         .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)); // 按时间倒序排一下
    }  else if (type === 'likes') {
        postsToDisplay = xhsLikes;
    }

    if (postsToDisplay.length === 0) {
        let emptyText = '暂无内容';
        if (type === 'posts') emptyText = '你还没有发布过帖子';
        if (type === 'replies') emptyText = '你还没有回复过任何帖子';
        if (type === 'likes') emptyText = '你还没有喜欢过任何帖子';
        container.innerHTML = `<div style="text-align: center; padding: 40px; color: var(--text-secondary);">${emptyText}</div>`;
        return;
    }

    postsToDisplay.forEach(post => {
        const item = createPostElement(post);
        container.appendChild(item);
    });
}

/**
 * [V3 完整修复版] 切换小红书底部标签页
 * 修复了私信页面导航栏不隐藏、内容不显示的问题
 */
