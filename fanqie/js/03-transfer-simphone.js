function updateLyrics(currentTime) {
    if (parsedLyrics.length === 0) {
        const lyricsContainer = document.getElementById('songLyrics');
        lyricsContainer.children[0].innerHTML = '';
        lyricsContainer.children[1].innerHTML = '... 暂无歌词 ...';
        lyricsContainer.children[2].innerHTML = '';
        return;
    }

    let currentLineIndex = -1;
    for (let i = 0; i < parsedLyrics.length; i++) {
        if (currentTime >= parsedLyrics[i].time) {
            currentLineIndex = i;
        } else {
            break;
        }
    }

    if (currentLineIndex !== lastLyricIndex) {
        const lyricsContainer = document.getElementById('songLyrics');
        const lines = [lyricsContainer.children[0], lyricsContainer.children[1], lyricsContainer.children[2]];
        const indices = [currentLineIndex - 1, currentLineIndex, currentLineIndex + 1];

        lines.forEach((lineElement, i) => {
            const lyricData = parsedLyrics[indices[i]];
            if (lyricData) {
                let html = lyricData.text;
                if (lyricData.translation) {
                    // 如果有翻译，就换行并添加一个特殊的class
                    html += `<br><span class="lyric-translation">${lyricData.translation}</span>`;
                }
                lineElement.innerHTML = html;
            } else {
                lineElement.innerHTML = '';
            }
        });
        
        lastLyricIndex = currentLineIndex;
    }
}
        
        const floatingPlayer = document.getElementById('floatingPlayer');
        // ...其他全局变量...
let isDragging = false;
let offsetX, offsetY;
let currentActiveSimApp = null; // [新增] 追踪当前模拟手机打开的App
// ...其他全局变量...

// --- 新增：小红书回复功能所需的全局变量 ---
let currentReplyingTo = {
    commentId: null,
    authorName: null
};

        const startDrag = (e) => {
            isDragging = true;
            floatingPlayer.style.cursor = 'grabbing';
            const clientX = e.clientX || e.touches[0].clientX;
            const clientY = e.clientY || e.touches[0].clientY;
            offsetX = clientX - floatingPlayer.offsetLeft;
            offsetY = clientY - floatingPlayer.offsetTop;
        };
        const endDrag = () => {
            isDragging = false;
            floatingPlayer. style.cursor = 'grab';
        };
        const drag = (e) => {
            if (!isDragging) return;
            e.preventDefault();
            const clientX = e.clientX || e.touches[0].clientX;
            const clientY = e.clientY || e.touches[0].clientY;
            let newX = clientX - offsetX;
            let newY = clientY - offsetY;
            const screen = document.querySelector('.screen');
            const maxX = screen.offsetWidth - floatingPlayer.offsetWidth;
            const maxY = screen.offsetHeight - floatingPlayer.offsetHeight;
            newX = Math.max(0, Math.min(newX, maxX));
            newY = Math.max(0, Math.min(newY, maxY));
            floatingPlayer.style.left = `${newX}px`;
            floatingPlayer.style.top = `${newY}px`;
            floatingPlayer.style.bottom = 'auto';
            floatingPlayer.style.right = 'auto';
        };

        floatingPlayer.addEventListener('mousedown', startDrag);
        document.addEventListener('mouseup', endDrag);
        document.addEventListener('mousemove', drag);
        floatingPlayer.addEventListener('touchstart', startDrag);
        document.addEventListener('touchend', endDrag);
        document.addEventListener('touchmove', drag, { passive: false });


        document.addEventListener('click', (event) => {
            const dropdown = document.getElementById('modelDropdown'), select = document.getElementById('modelName');
            if (dropdown && select && dropdown.classList.contains('show') && !select.contains(event.target) && !dropdown.contains(event.target)) {
                dropdown.classList.remove('show');
            }
        });
        
        // --- Transfer Functions ---
        function openTransferModal() {
            document.getElementById('transferModal').classList.add('show');
            hideFunctionMenus();
        }
        function closeTransferModal() {
            document.getElementById('transferModal').classList.remove('show');
            document.getElementById('transferAmountInput').value = '';
            document.getElementById('transferRemarkInput').value = '';
        }
                // 修改后的 sendTransfer，只负责验证输入，然后调起支付
async function sendTransfer() {
    const amountInput = document.getElementById('transferAmountInput');
    const remarkInput = document.getElementById('transferRemarkInput');
    const amount = parseFloat(amountInput.value);
    const remark = remarkInput.value.trim();

    if (isNaN(amount) || amount <= 0) return showAlert('请输入有效的转账金额。');
    
    // 调用支付流程，传入参数
    closeTransferModal(); // 先关掉输入金额的弹窗
    startPaymentProcess('transfer', amount, { remark: remark });
}

async function executeTransferSend() {
    const { amount, params } = pendingTransaction;
    
    // 【核心修改】记录支付方式和卡ID，以便退款时知道退哪去
    const transferData = { 
        amount, 
        remark: params.remark,
        paymentMethod: pendingTransaction.method, // 'balance' 或 'family_card'
        paymentCardId: pendingTransaction.cardId  // 如果是亲属卡，这里会有ID
    };

    // 发送消息
    const msg = await saveChatMessage(currentChatFriendId, 'sent', JSON.stringify(transferData), '', null, 'transfer_request');
    addMessageToDOM(msg, friends.find(f => f.id === currentChatFriendId));
    
    await saveData();
    updateWalletDisplay();
    document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
}

        
        async function acceptTransfer(messageId) {
    const history = [...(chatHistories[currentChatFriendId] || [])];
    const msgIndex = history.findIndex(m => m.id === messageId);
    if (msgIndex === -1) return;

    const msg = history[msgIndex];
    if (!msg || msg.transfer_status !== 'pending' || msg.type !== 'received') return;

    const transferData = JSON.parse(msg.content);

    // 步骤1：更新旧卡片数据
    const updatedMsg = { ...msg, transfer_status: 'received' };
    chatHistories[currentChatFriendId][msgIndex] = updatedMsg;

    // 步骤2：增加您的余额
    userProfile.balance += parseFloat(transferData.amount);
    
    // 步骤3：创建您发送的"已收款"确认消息
    const confirmationData = { amount: transferData.amount };
    // --- 【核心修复】在这里加上 await，等待消息创建完成 ---
const confirmationMsg = await saveChatMessage(currentChatFriendId, 'sent', JSON.stringify(confirmationData), '', null, 'transfer_accepted');
    // 步骤4：保存所有更改
    await saveData();
    
    // 步骤5：立即在界面上更新显示
    const oldCardDiv = document.querySelector(`.message[data-message-id="${messageId}"] .transfer-card`);
    if (oldCardDiv) {
        oldCardDiv.classList.add('disabled');
        oldCardDiv.onclick = null;
        const footer = oldCardDiv.querySelector('.transfer-card-footer');
        if (footer) footer.textContent = '已被接收';
    }
    addMessageToDOM(confirmationMsg, friends.find(f => f.id === currentChatFriendId));
    document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;

    updateWalletDisplay();
    showAlert('收款成功！');
}

        async function aiAcceptTransfer(messageId) {
    const history = [...(chatHistories[currentChatFriendId] || [])];
    const msgIndex = history.findIndex(m => m.id === messageId);
    if (msgIndex === -1) return;

    const msg = history[msgIndex];
    if (!msg || msg.transfer_status !== 'pending' || msg.type !== 'sent') return;

    const transferData = JSON.parse(msg.content);
    const friend = friends.find(f => f.id === currentChatFriendId);
    
    // 步骤1：在后台数据中，更新旧转账卡片的状态
    const updatedMsg = { ...msg, transfer_status: 'received' };
    chatHistories[currentChatFriendId][msgIndex] = updatedMsg;

    // 步骤2：在后台数据中，创建一条新的"已收款"确认消息
    const confirmationData = { amount: transferData.amount };
    // --- 【核心修复】在这里也加上 await ---
const confirmationMsg = await saveChatMessage(currentChatFriendId, 'received', JSON.stringify(confirmationData), '', friend.id, 'transfer_accepted');
    
    // 步骤3：保存所有数据更改
    await saveData();
    
    // 步骤4：立即在界面上更新显示
    if (currentChatFriendId === friend.id) {
        // 找到旧的转账卡片HTML元素
        const oldCardDiv = document.querySelector(`.message[data-message-id="${messageId}"] .transfer-card`);
        if (oldCardDiv) {
            // 修改它的样式和文字，让它看起来像"已接收"
            oldCardDiv.classList.add('disabled');
            oldCardDiv.onclick = null; // 移除点击事件
            const footer = oldCardDiv.querySelector('.transfer-card-footer');
            if (footer) footer.textContent = '已被接收';
        }
        // 将新的"已收款"确认卡片添加到聊天界面
        addMessageToDOM(confirmationMsg, friend);
        document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
    }
}

async function aiReturnTransfer(messageId) {
    const history = [...(chatHistories[currentChatFriendId] || [])];
    const msgIndex = history.findIndex(m => m.id === messageId);
    if (msgIndex === -1) return;

    const msg = history[msgIndex];
    if (!msg || msg.transfer_status !== 'pending' || msg.type !== 'sent') return;

    const transferData = JSON.parse(msg.content);
    const friend = friends.find(f => f.id === currentChatFriendId);

    // 1. 更新旧转账卡片的状态为 "returned"
    const updatedMsg = { ...msg, transfer_status: 'returned' };
    chatHistories[currentChatFriendId][msgIndex] = updatedMsg;

    // 2. 【核心修改】根据原支付方式退款
    const refundAmount = parseFloat(transferData.amount);

    if (transferData.paymentMethod === 'family_card' && transferData.paymentCardId) {
        // 尝试找到那张亲属卡
        if (!userProfile.receivedFamilyCards) userProfile.receivedFamilyCards = [];
        const card = userProfile.receivedFamilyCards.find(c => c.id === transferData.paymentCardId);
        
        if (card) {
            // 找到了卡，退回额度
            card.limit = parseFloat(card.limit) + refundAmount;
        } else {
            // 卡如果被删了，就退回余额作为兜底
            userProfile.balance += refundAmount;
        }
    } else {
        // 默认退回余额
        userProfile.balance += refundAmount;
    }

    // 3. 创建一条AI发送的 "已退回" 确认消息
    const confirmationData = { amount: transferData.amount };
    const confirmationMsg = await saveChatMessage(currentChatFriendId, 'received', JSON.stringify(confirmationData), '', friend.id, 'transfer_accepted');
    confirmationMsg.transfer_status = 'returned'; // 标记为退回状态

    // 4. 保存所有数据更改
    await saveData();

    // 5. 更新UI
    if (currentChatFriendId === friend.id) {
        const oldCardDiv = document.querySelector(`.message[data-message-id="${messageId}"] .transfer-card`);
        if (oldCardDiv) {
            oldCardDiv.classList.add('disabled');
            oldCardDiv.onclick = null;
            const footer = oldCardDiv.querySelector('.transfer-card-footer');
            if (footer) footer.textContent = '已退回';
        }
        addMessageToDOM(confirmationMsg, friend);
        document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
    }

    updateWalletDisplay(); 
}

        // --- Voice Message Functions ---
        function openVoiceModal() {
            document.getElementById('voiceInputText').value = '';
            document.getElementById('voiceModal').classList.add('show');
        }
        function closeVoiceModal() {
            document.getElementById('voiceModal').classList.remove('show');
        }
                async function sendVoiceMessage() { // <--- 加上 async
            const text = document.getElementById('voiceInputText').value.trim();
            if(!text) return showAlert('请输入语音内容');

            const friend = friends.find(f => f.id === currentChatFriendId);
            const messageData = await saveChatMessage(currentChatFriendId, 'sent', text, '', null, 'voice'); // <--- 加上 await
            addMessageToDOM(messageData, friend);
            document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
            closeVoiceModal();
        }
        
        // [FIX & NEW] Location Functions
        const chinaLocations = {
            "北京市": ["东城区", "西城区", "朝阳区", "海淀区", "丰台区", "石景山区", "门头沟区", "房山区", "通州区", "顺义区", "昌平区", "大兴区", "怀柔区", "平谷区", "密云区", "延庆区"],
            "上海市": ["黄浦区", "徐汇区", "长宁区", "静安区", "普陀区", "虹口区", "杨浦区", "闵行区", "宝山区", "嘉定区", "浦东新区", "金山区", "松江区", "青浦区", "奉贤区", "崇明区"],
            "广东省": { "广州市": ["越秀区", "荔湾区", "海珠区", "天河区"], "深圳市": ["福田区", "罗湖区", "南山区"], "武汉市": ["江岸区", "江汉区", "硚口区", "汉阳区", "武昌区", "青山区", "洪山区", "东西湖区", "汉南区", "蔡甸区", "江夏区", "黄陂区", "新洲区"] },
            "湖北省": { "武汉市": ["江岸区", "江汉区", "硚口区", "汉阳区", "武昌区", "青山区", "洪山区"] },
            "江苏省": { "南京市": ["玄武区", "秦淮区", "建邺区", "鼓楼区"], "苏州市": ["姑苏区", "虎丘区", "吴中区"] }
        };

        function getRandomLocation() {
            const provinces = Object.keys(chinaLocations);
            const randomProvince = provinces[Math.floor(Math.random() * provinces.length)];
            const cities = chinaLocations[randomProvince];
            let randomCity, randomDistrict;

            if(Array.isArray(cities)) { // For municipalities like Beijing
                randomCity = randomProvince;
                randomDistrict = cities[Math.floor(Math.random() * cities.length)];
            } else {
                const cityKeys = Object.keys(cities);
                randomCity = cityKeys[Math.floor(Math.random() * cityKeys.length)];
                const districts = cities[randomCity];
                randomDistrict = districts[Math.floor(Math.random() * districts.length)];
            }

            const roads = ["人民", "解放", "中山", "建设", "和平", "新华", "文昌", "大学", "科技", "创新"];
            const randomRoad = roads[Math.floor(Math.random() * roads.length)];

            return `${randomProvince}${randomCity}${randomDistrict}${randomRoad}路${Math.floor(Math.random() * 800) + 1}号`;
        }

        function openLocationModal() {
    hideFunctionMenus();
    // 清空两个输入框
    document.getElementById('locationNameInput').value = '';
    document.getElementById('locationAddressInput').value = '';
    document.getElementById('sendLocationModal').classList.add('show');
}

async function confirmSendLocation() {
    const name = document.getElementById('locationNameInput').value.trim();
    // 获取详细地址，如果没填，就显示为空字符串
    const address = document.getElementById('locationAddressInput').value.trim();

    if (!name) {
        showAlert('请输入位置名称');
        return;
    }
    
    // 移除 getRandomLocation() 调用，直接使用用户输入的 address
    const locationData = { name, address: address };
    const friend = friends.find(f => f.id === currentChatFriendId);
    
    const msgData = await saveChatMessage(currentChatFriendId, 'sent', JSON.stringify(locationData), '', null, 'location');
    addMessageToDOM(msgData, friend);
    
    document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
    closeLocationModal();
}

        // --- MODIFIED & REFACTORED: Phone App Logic ---
        function initPhoneApp() {
        document.getElementById('simulatedPhoneScreen').style.display = 'none';
        document.getElementById('phoneCharacterListScreen').style.display = 'block';
        const navBar = document.getElementById('phoneAppNavBar');
        navBar.querySelector('.nav-title').textContent = 'CONTACTS';
        const backBtn = navBar.querySelector('#navBarGoHomeButton');
        if (backBtn) backBtn.setAttribute('onclick', 'goHome()');
        
        const listContainer = document.getElementById('phoneCharacterListScreen');
        listContainer.innerHTML = '';
        const availableFriends = friends.filter(f => !f.isGroup);

        if (availableFriends.length === 0) {
            listContainer.innerHTML = '<div style="text-align: center ; padding: 50px; color: #999;">暂无好友</div>';
            return;
        }

        availableFriends.forEach(friend => {
            const item = document.createElement('div');
            item.className = 'friend-item';
            item.onclick = () => openSimulatedPhone(friend.id);
            const avatarHtml = friend.avatarImage 
                ? `<div class="friend-avatar" style="background-image: url(${friend.avatarImage});"></div>` 
                : `<div class="friend-avatar" style="background-color: var(--text-color); color: var(--bg-color);">${friend.avatar}</div>`;
            item.innerHTML = `${avatarHtml}<div class="friend-info"><div class="friend-name">${friend.remark || friend.name}</div><div class="friend-message">SELECT</div></div>`;
            listContainer.appendChild(item);
        });
    }
    
    function renderSimulatedHomeScreen() {
    const gridContainer = document.getElementById('sim-home-screen-content');
    
    const now = new Date();
    const timeString = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    gridContainer.innerHTML = `
        <div id="sim-phone-header-container">
            <div class="sim-big-clock">${timeString}</div>
            <div id="sim-phone-avatar" onclick="triggerSimPhoneThought(event)"></div>
            <div id="sim-phone-bubble" class="sim-bubble">点击头像刷新角色的想法</div>
        </div>

        <div class="sim-app-grid">
            <a class="sim-app-icon" onclick="openSimApp('qq')"><div class="sim-app-icon-img"><i class="fa-brands fa-weixin"></i></div><span class="sim-app-icon-label">QQ</span></a>
            <a class="sim-app-icon" onclick="openSimApp('memo')"><div class="sim-app-icon-img"><i class="fa-solid fa-clipboard"></i></div><span class="sim-app-icon-label">备忘录</span></a>
            <a class="sim-app-icon" onclick="openSimApp('phone_call')"><div class="sim-app-icon-img"><i class="fa-solid fa-phone"></i></div><span class="sim-app-icon-label">电话</span></a>
            <a class="sim-app-icon" onclick="openSimApp('browser')"><div class="sim-app-icon-img"><i class="fa-solid fa-compass"></i></div><span class="sim-app-icon-label">浏览器</span></a>
            <a class="sim-app-icon" onclick="openSimApp('shopping')"><div class="sim-app-icon-img"><i class="fa-solid fa-bag-shopping"></i></div><span class="sim-app-icon-label">购物</span></a>
            <a class="sim-app-icon" onclick="openSimApp('wallet')"><div class="sim-app-icon-img"><i class="fa-solid fa-wallet"></i></div><span class="sim-app-icon-label">钱包</span></a>
            <a class="sim-app-icon" onclick="openSimApp('photos')"><div class="sim-app-icon-img"><i class="fa-solid fa-image"></i></div><span class="sim-app-icon-label">相册</span></a>
            <a class="sim-app-icon" onclick="openSimApp('xhs')"><div class="sim-app-icon-img"><i class="fa-solid fa-comments"></i></div><span class="sim-app-icon-label">小红书</span></a>
            
            

<a class="sim-app-icon" onclick="openSimApp('sim_music')">
    <!-- 删除了 style 属性，让它和其他图标一样干净 -->
    <div class="sim-app-icon-img">
        <i class="fa-solid fa-music"></i>
    </div>
    <span class="sim-app-icon-label">音乐</span>
</a>

<a class="sim-app-icon" onclick="openSimApp('sim_settings')">
    <!-- 删除了 style 属性，让它和其他图标一样干净 -->
    <div class="sim-app-icon-img">
        <i class="fa-solid fa-gear"></i>
    </div>
    <span class="sim-app-icon-label">设置</span>
</a>

<!-- 录音 App -->
<a class="sim-app-icon" onclick="openSimApp('sim_recorder')">
    <div class="sim-app-icon-img">
        <i class="fa-solid fa-microphone-lines"></i>
    </div>
    <span class="sim-app-icon-label">录音</span>
</a>

<!-- 视频 App -->
<a class="sim-app-icon" onclick="openSimApp('sim_videos')">
    <div class="sim-app-icon-img">
        <i class="fa-solid fa-circle-play"></i>
    </div>
    <span class="sim-app-icon-label">视频</span>
</a>

        </div>
    `;
    
    initSimAvatarDrag();
}

        function openSimulatedPhone(characterId) {
        currentSimPhoneCharacterId = characterId;
        document.getElementById('phoneCharacterListScreen').style.display = 'none';
        document.getElementById('simulatedPhoneScreen').style.display = 'flex';
        document.getElementById('regenerateSimContentBtn').style.display = 'block';
        
        const character = friends.find(f => f.id === characterId);
        const navBar = document.getElementById('phoneAppNavBar');
        navBar.querySelector('.nav-title').textContent = `${character.name}’s PHONE`;
        const backBtn = navBar.querySelector('#navBarGoHomeButton');
        if (backBtn) backBtn.setAttribute('onclick', 'backToPhoneAppHome()');
        
        backToSimHomeScreen();
    }
        
        // [修改后] 的函数
function backToPhoneAppHome() {
    currentSimPhoneCharacterId = null;
    // [新增] 退出时隐藏重新生成按钮
    document.getElementById('regenerateSimContentBtn').style.display = 'none';
    initPhoneApp();
}

function backToSimHomeScreen() {
    currentActiveSimApp = null;
    
    // [核心修改] 重置上下文为桌面
    currentSimContext = { level: 'home', app: null, data: null };

    document.querySelectorAll('.sim-app-view').forEach(view => view.classList.remove('active'));
    
    renderSimulatedHomeScreen();

    const character = friends.find(f => f.id === currentSimPhoneCharacterId);
    if (!character) return;

    const homeScreen = document.getElementById('sim-home-screen-content');
    if (simPhoneGlobalWallpaper) {
        homeScreen.style.backgroundImage = `url(${simPhoneGlobalWallpaper})`;
    } else {
        homeScreen.style.backgroundImage = 'url(https://source.unsplash.com/random/400x800?dark,minimalist)';
    }

    // 设置头像和气泡
    const avatarEl = document.getElementById('sim-phone-avatar');
    const bubbleEl = document.getElementById('sim-phone-bubble');
    
    if (character.avatarImage) {
        avatarEl.style.backgroundImage = `url(${character.avatarImage})`;
        avatarEl.textContent = '';
    } else {
        avatarEl.style.backgroundImage = '';
        avatarEl.style.display = 'flex';
        avatarEl.style.alignItems = 'center';
        avatarEl.style.justifyContent = 'center';
        avatarEl.style.fontSize = '32px';
        avatarEl.style.color = '#fff';
        avatarEl.style.backgroundColor = '#333';
        avatarEl.textContent = character.avatar || character.name[0];
    }
    
    bubbleEl.textContent = "点击头像刷新角色的想法";

    // 确保返回主页时头像可见且不悬浮
    const header = document.getElementById('sim-phone-header-container');
    if (header) {
        header.classList.remove('sim-floating-mode');
        header.classList.remove('sim-header-hidden'); 
        header.style.top = '';
        header.style.left = '';
    }
}

        async function openSimApp(appName) {
    currentActiveSimApp = appName;
    const appNameMap = {
        'qq': 'QQ', 'memo': '备忘录', 'photos': '相册', 
        'browser': '浏览器', 'shopping': '购物订单', 'wallet': '钱包余额'
    };
    const readableAppName = appNameMap[appName] || appName;

   
    const view = document.getElementById(`sim-${appName}-view`);
    if (!view || !currentSimPhoneCharacterId) return;

    document.querySelectorAll('.sim-app-view').forEach(v => v.classList.remove('active'));
    view.classList.add('active');
    view.innerHTML = `<div class="sim-loading-overlay"><div class="loading-spinner"></div><p>正在加载内容...</p></div>`;

    // --- [核心修改] 加载开始：先隐藏头像和气泡 ---
    const header = document.getElementById('sim-phone-header-container');
    if (header) {
        header.classList.remove('sim-floating-mode'); // 确保先不悬浮
        header.classList.add('sim-header-hidden');    // 加上隐藏类
    }
    // -------------------------------------------

    const characterId = currentSimPhoneCharacterId;
    const cached = (simPhoneContentCache[characterId] || {})[appName];
    
    if (cached) {
        renderSimAppList(appName, cached.data);
    } else {
        await generateSimAppContent(characterId, appName);
    }

    // --- [核心修改] 加载结束：显示头像并进入悬浮模式 ---
    if (header) {
        header.classList.remove('sim-header-hidden'); // 移除隐藏
        header.classList.add('sim-floating-mode');    // 进入悬浮
    }
    // -------------------------------------------
}

      
    
            // 【【【这是最终修复版，请用它完整替换】】】
async function generateSimAppContent(characterId, appName) {
    const character = friends.find(f => f.id === characterId);
    if (!character) return;
    const roleSummary = await getOrGenerateRoleSummary(character);

// --- ▼▼▼ 这是修复后的新代码 ▼▼▼ ---
// 1. 根据当前角色ID，找到他绑定的用户人设
const activePersona = userPersonas.find(p => p.id === character.activeUserPersonaId) || userProfile;

// 2. 使用找到的正确人设信息来构建指令
const userPersonaInfo = `
【你的互动对象 (用户) 的人设】:
- 姓名: ${activePersona.name}
- 人设: ${activePersona.personality || '普通人'}
`;
// --- ▲▲▲ 修复结束 ▲▲▲ ---

// 这是新代码
const recentChatHistory = (chatHistories[characterId] || [])
    .slice(-20) // 仍然只取最近20条
    .map(m => {
        // 使用 activePersona.name
const senderName = m.type === 'sent' ? activePersona.name : character.name;
        
        // ==> 核心修改在这里 <==
        // 我们不再直接使用 m.content，而是调用新函数来生成摘要
        const summarizedContent = summarizeMessageContentForAI(m);
        
        return `[${formatTimestampForAI(m.timestamp)}] ${senderName}: ${summarizedContent}`;
    })
    .join('\n');

    // 1. 筛选出只和当前角色及用户相关的动态
const relevantMoments = moments
    .filter(m => m.authorId === character.id || m.authorId === userProfile.id)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)) // 按时间排序
    .slice(0, 1); // 获取其中最新的一条

// 2. 基于筛选后的结果生成情报
const recentMoments = relevantMoments.map(m => {
    const author = getAuthorById(m.authorId);
    return `[${author.name} 在 ${m.timestamp.slice(0,10)} 发布的动态]: ${m.content}`;
}).join('\n');
    const currentDate = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
    
    let prompt = `你正在深度模拟角色"${character.name}"的手机，你需要生成手机中某个应用的内容。
    【角色核心人设】: ${roleSummary} 
    ${userPersonaInfo}
    【核心记忆库 (最近20条聊天记录 & 最近1条动态)】:
    --- 聊天记录开始 ---
    ${recentChatHistory || '无聊天记录。'}
    --- 聊天记录结束 ---
    --- 动态记录开始 ---
    ${recentMoments || '无动态记录。'}
    --- 动态记录结束 ---
   【【【六大铁律 (必须严格遵守)】】】:
    1.  **【内容原则：记忆为主，合理虚构】**: 内容必须是**真实记忆与合理虚构的结合**。虚构部分用于丰富角色的日常生活（如虚构朋友、小爱好），但**绝对不能与记忆库中的事实矛盾**。
    2.  **【虚构边界】**: 虚构仅限于**日常琐事**。**严禁**在人设和记忆中没有提及的情况下，为角色虚构**重要的家庭成员**（父母、兄妹、伴侣）或人生经历。
    3.  **【创新原则】**: **每次生成的内容都必须是全新的**。严禁重复你之前生成过的任何内容。
    4.  **【时间原则】**: **所有内容的时间都必须与当前日期 \`${currentDate}\` 及记忆库中的时间戳保持逻辑一致**。严禁出现时间悖论。
    5.  **【语言原则】**: 所有文字（包括网友昵称）**必须使用简体中文**。
    6.  **【记忆原则】**: **必须融合所有给定的情报**（人设、世界观、记忆、聊天记录），确保情节连贯、人设不崩。**严禁遗忘**。

【【【信息隔离铁律】】】
在动态相关的记忆中，你**绝对看不到、也绝对不知道**任何其他AI角色（即用户的好友列表里的其他人）在动态的任何活动，包括他们的评论和点赞。在你的回复中，**严禁提及**任何你本不应该知道的其他AI角色的动态互动。

    请为应用“${appName}”生成内容：`;
    
    // --- App具体指令 (与上次相同) ---
    switch(appName) {
        case 'memo':
            prompt += `\n生成4条备忘录。内容应基于“核心记忆库”中的事件，或符合角色人设的个人想法。
            **【格式指令】**:
            - **【换行铁律】**: 必须在内容中使用多个换行符 (\\n) 来分段落，让备忘录看起来有条理。
            - **内容要详细、生活化。**
            
            JSON格式: {"memos": [{"id": "memo_1", "title": "标题", "content": "备忘录内容...", "datetime": "YYYY-MM-DD HH:MM"}, ...]}`;
            break;

        case 'qq':
            prompt += `\n生成4个与【除了用户'${activePersona.name}'之外的】虚构人物的QQ聊天摘要。
    **【聊天对象铁律】**:
    1.  这些聊天对象必须是你（角色）的、**用户完全不知道的**、你独立生活圈子里的虚构人物。
    2.  **绝对禁止**生成与用户的好友列表里的任何其他AI角色的聊天记录。
    3.  **绝对禁止**生成与'${activePersona.name}'的聊天（因为系统会自动添加）。

    **【新增核心指令：用户备注】**:
    请根据你和用户("${activePersona.name}")当前的关系亲密程度、你的人设性格，为用户起一个**QQ备注名**。
    - 如果是情侣，可能是爱称（如：笨蛋、宝宝、老婆）。
    - 如果是死对头，可能是黑称（如：讨厌鬼）。
    - 如果是上下级或普通朋友，可能是全名或尊称。
    
    JSON格式: {
        "user_remark": "给用户的备注名", 
        "chats": [
            {"id": "chat_1", "name": "聊天对象", "avatar": "单个汉字", "messages": [{"sender": "发送者名字", "content": "消息内容"}, ...]}, 
            ...
        ]
    }`;
            break;
            
        case 'browser':
            prompt += `\ n生成4条浏览器历史记录。内容应与“核心记忆库”中的话题或你的人设兴趣相关。每条记录必须包含id, title, url (一个模拟网址), 和一段模拟的网页正文 "content" (需包含换行\\n, 至少100字)。
            JSON格式: {"history": [{"id": "history_1", "title": "网页标题", "url": "https://example.com/path", "content": "详细的网页内容...\\n\\n包含分段。"}, ...]}`;
            break;

        case 'shopping':
            prompt += `\n生成4条购物订单。商品应符合你的角色人设和消费习惯。每条必须包含id, name, price, 和一段详细的 "description" (商品描述或购买理由)。
            **【内容要求】**: "description" 字段必须详细，至少40字，模拟真实的商品描述或购买心得。
            JSON格式: {"orders": [{"id": "order_1", "name": "商品名称", "price": "价格", "description": "详细描述..."}, ...]}`;
            break;

        case 'wallet':
            prompt += `\n你的任务是根据角色的核心人设和记忆，生成一个极其逼真的钱包账单。
            **【财务人设分析指令 (最重要！)】**:
            1.  **首先，请根据角色人设 \`${character.role}\` 智能分析并决定其最合理的财务状况**:
                -   如果角色是**富裕的** (总裁, 明星), 请生成**数万到百万级别**的余额，及**数千到数万**的单笔消费。
                -   如果角色是**普通人** (学生, 员工), 请生成**数百到数千级别**的余额，消费记录也应是几十到几百的日常水平。
            2.  **【核心原则】**: 你必须进行**智能推断**，而不是死板匹配。
            
            **【格式铁律】**:
            - **【余额铁律】**: \`balance\` 字段的值**必须**是一个**不带引号的纯数字**。
            - 生成5条交易记录，每条必须包含 "description", "amount" (+/-金额, 纯数字), 和 "time" (MM-DD HH:mm)。
            
            **【JSON格式示例】**: 
            // 富裕人设示例:
            {"balance": 854321.68, "transactions": [{"description": "品牌专柜消费", "amount": -18000.00, "time": "09-08 14:30"}]}
            // 普通人设示例:
            {"balance": 3250.70, "transactions": [{"description": "超市买菜", "amount": -85.50, "time": "09-06 18:00"}]}
            `;
            break;

        case 'photos':
            prompt += `\n生成4张相册照片的标题和详细文字描述。照片内容应源于“核心记忆库”中的真实事件或符合人设的生活瞬间。每条必须包含id, title, 和 "description"。description必须分为两段，用"\\n\\n"隔开：第一段描述画面；第二段描述照片背后的心情故事。每段至少40字。
            JSON格式: {"photos": [{"id": "photo_1", "title": "照片标题", "description": "照片画面描述...\\n\\n心情故事..."}, ...]}`;
            break;

        case 'phone_call':
            prompt += `\n生成6条通话记录。通话对象应与“核心记忆库”中提到的人物或事件相关。每条必须包含name, type (incoming/outgoing/missed), 和time。
            **【通话对象铁律】**:
    1.  这些通话对象必须是你（角色）的、**用户完全不知道的**、你独立生活圈子里的虚构人物。
    2.  **绝对禁止**生成与用户的好友列表里的任何其他AI角色的聊天记录。
    3.  **绝对禁止**生成与'${activePersona.name}'的聊天。

            JSON格式: {"calls": [{"name": "联系人名", "type": "incoming", "time": "时间描述"}, ...]}`;
            break;
            
        case 'xhs':
            prompt += `\n生成4个小红书帖子。主题应源自“核心记忆库”中的真实困惑或分享。为每个帖子生成**8条**左右的评论。
            **【评论活人感指令】**: 评论必须模拟真实小红书，要有多样化的用户（杠精、热心人、路人等），风格要口语化、多样化。
            JSON格式: {"posts": [{"id": "post_1", "title": "帖子标题", "content": "帖子正文...", "datetime": "YYYY-MM-DD HH:MM", "comments": [{"floor": "1楼", "user": "网友昵称", "comment": "评论内容"}, ...]}, ...]}`;
            break;
            // 在 switch 语句中添加以下两个 case：

case 'sim_music':
    prompt += `\n生成该角色手机音乐App里的“我的喜欢”歌单，包含5首歌曲。
    **【人设铁律】**: 歌曲风格必须严格符合角色的性格、心情和经历。例如：古风角色听古风/纯音乐，现代潮人听流行/说唱，抑郁角色听丧歌。
    **【输出格式】**: JSON格式: {"songs": [{"index": 1, "title": "歌曲名", "artist": "歌手", "reason": "符合人设的推荐理由（简短）"}, ...]}`;
    break;

case 'sim_settings':
    prompt += `\n生成该角色的“屏幕使用时间”数据。
    **【人设铁律】**:
    1. **总时长**: 根据职业决定。学生/无业可能很长(8-12h)，工作狂可能较短或集中在深夜。
    2. **常用应用**: 必须符合人设。例如：现充角色多用QQ/小红书，宅男多用B站/游戏，工作狂多用邮箱/文档。
    **【输出格式】**: JSON格式: {
        "daily_average": "X小时X分钟",
        "chart_data": [20, 50, 80, 60, 40, 90, 70], // 7个0-100的数字，代表一周柱状图高度
        "apps": [
            {"name": "应用名1", "time": "X小时X分钟", "icon_class": "fa-brands fa-weixin"}, 
            {"name": "应用名2", "time": "X小时X分钟", "icon_class": "fa-brands fa-tiktok"}
        ]
    }`;
    break;
    case 'sim_recorder':
    prompt += `\n生成5条录音记录。
    **【人设铁律】**: 录音通常是角色记录重要信息、灵感、日记或者是为了取证、练习说话。
    **【输出格式】**: JSON格式: {"recordings": [{"location": "录音地点/标题", "date": "YYYY-MM-DD", "duration": "MM:SS", "content": "录音的具体文字内容", "thought": "角色录音时的内心想法或原因"}, ...]}`;
    break;

case 'sim_videos':
    prompt += `\n生成角色在三个视频平台的观看记录（每个平台4条）。
    **【人设铁律】**: 视频内容必须完全符合角色的兴趣、癖好和隐藏的一面。
    **【输出格式】**: JSON格式: {
        "bilibili": [{"title": "B站视频标题", "duration": "MM:SS", "content": "视频内容简介", "up": "UP主名字"}], // 生成4条
        "douyin": [{"title": "抖音文案", "likes": "点赞数(如1.2w)", "content": "短视频画面描述", "music": "背景音乐"}], // 生成4条
       "missav": [{"code": "番-号", "title": "极度露骨的中文AV标题(包含身材/身份/玩法描述)", "duration": "HH:MM:SS", "tags": ["标签1", "标签2"]}]
    }`;
    break;
    }

    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings.apiUrl || !settings.apiKey) {
        renderSimAppList(appName, { error: "API未配置" });
        return;
    }
    
    // --- 核心修复：在这里引入“AI自我修复”逻辑 ---
    try {
        // 发起第一次请求
        let response = await fetch(`${settings.apiUrl}/chat/completions`, { 
            method: 'POST', 
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' }, 
            body: JSON.stringify({ model: settings.modelName, messages: [{role: 'user', content: prompt}], }) 
        });
        if(!response.ok) throw new Error(`API请求失败: ${response.status}`);
        let data = await response.json();
        let responseText = data.choices[0].message.content;

        let content;
        try {
            // --- [V3 兼容版] 智能JSON提取开始 ---
            const firstBracketIndex = responseText.indexOf('{');
            const lastBracketIndex = responseText.lastIndexOf('}');

            if (firstBracketIndex === -1 || lastBracketIndex === -1) {
                throw new Error("响应中未找到有效的JSON对象。");
            }

            const jsonString = responseText.substring(firstBracketIndex, lastBracketIndex + 1);
            
            // 【【【核心修复！！！】】】
            // 将解析后的数据，放进后面代码需要的 `content` 变量中
            content = JSON.parse(jsonString);
            // --- 智能JSON提取结束 ---

        } catch (parseError) {
            console.error("初次解析JSON失败，启动AI自我修复:", parseError);
            console.log("需要修复的文本:", responseText);

            const repairedText = data.choices[0].message.content;
            
            // --- [V3 兼容版] 智能JSON提取开始 (用于修复后的文本) ---
            const firstBracketIndex = repairedText.indexOf('{');
            const lastBracketIndex = repairedText.lastIndexOf('}');

            if (firstBracketIndex === -1 || lastBracketIndex === -1) {
                throw new Error("AI修复后的内容中仍未找到有效的JSON对象。");
            }

            const jsonString = repairedText.substring(firstBracketIndex, lastBracketIndex + 1);
            
            // 【【【核心修复！！！】】】
            // 将解析后的数据，放进后面代码需要的 `content` 变量中
            content = JSON.parse(jsonString);
            // --- 智能JSON提取结束 ---
        }

        if (!simPhoneContentCache[characterId]) simPhoneContentCache[characterId] = {};
        simPhoneContentCache[characterId][appName] = { data: content }; 
        await saveData();
        renderSimAppList(appName, content);

    } catch(e) {
        console.error(`生成模拟内容失败，即使在修复后也是如此:`, e);
        renderSimAppList(appName, { error: "内容生成失败，请重试。" });
    }
}

        function renderSimAppList(appName, data) {
    const view = document.getElementById(`sim-${appName}-view`);
    if (!view) return;

    // [核心修改] 更新上下文：用户正在看列表页
    currentSimContext = { level: 'list', app: appName, data: data };

    const headerMap = { qq: 'QQ', memo: '备忘录', phone_call: '通话记录', browser: '浏览器', shopping: '购物', wallet: '钱包', photos: '相册', xhs: '小红书' };
    const backFn = 'backToSimHomeScreen()';
    let contentHTML = '';

    if (data.error) {
        contentHTML = `<div style="text-align:center; padding: 40px;">${data.error}</div>`;
    } else {
         switch(appName) {
                case 'memo':
                case 'browser':
                case 'shopping':
                case 'xhs':
                    const items = data.memos || data.history || data.orders || data.posts || [];
                    contentHTML = items.map(item => {
                        const title = item.title || item.name;
                        let subtitle;
                        if (item.url) subtitle = item.url;
                        else if (item.price !== undefined) subtitle = `¥${item.price}`;
                        else if (item.datetime) subtitle = item.datetime;
                        else subtitle = (item.content || '').substring(0, 50) + '...';
                        
                        // 注意：这里传递完整对象给 renderSimAppDetail
                        return `<div class="sim-list-item" onclick='renderSimAppDetail("${appName}", ${JSON.stringify(item).replace(/'/g, "\\'")})'>
                                    <div class="sim-list-title">${title}</div>
                                    <div class="sim-list-subtitle">${subtitle}</div>
                                </div>`;
                    }).join('');
                    break;

                case 'qq': 
                    const character = friends.find(f => f.id === currentSimPhoneCharacterId);
                    
                    // 获取当前角色绑定的用户人设
                    const activePersonaId = character.activeUserPersonaId || 'default_user';
                    const activePersona = userPersonas.find(p => p.id === activePersonaId) || userProfile;

                    // 【核心修改】尝试读取AI生成的备注，如果没有（老数据），就回退显示人设原名
                    const displayRemark = data.user_remark || activePersona.name;

                    const realChat = { 
                        id: 'chat_with_user', 
                        // 【核心修改】这里使用备注名，而不是原名
                        name: displayRemark, 
                        avatar: activePersona.avatar || activePersona.name.substring(0,1), 
                        avatarImage: activePersona.avatarImage, 
                        
                        messages: (chatHistories[character.id] || []).slice(-10).map(msg => ({ 
                            // 消息里的发送者名字也同步修改，保持一致
                            sender: msg.type === 'sent' ? displayRemark : character.name, 
                            content: msg.content, 
                            type: msg.type 
                        })) 
                    };
                    
                    contentHTML = `<div class="sim-qq-list">` + [realChat, ...(data.chats || [])].map(item => {
                        const avatarHtml = item.avatarImage ? `<div class="friend-avatar" style="background-image: url(${item.avatarImage})"></div>` : `<div class="friend-avatar">${item.avatar}</div>`;
                        const lastMessage = item.messages && item.messages.length > 0 ? item.messages[item.messages.length - 1].content.substring(0, 30) + '...' : '';
                        return `<div class="friend-item" onclick='renderSimAppDetail("qq", ${JSON.stringify(item).replace(/'/g, "\\'")})'>
                                    ${avatarHtml}
                                    <div class="friend-info">
                                        <div class="friend-name">${item.name}</div>
                                        <div class="friend-message">${lastMessage}</div>
                                    </div>
                                </div>`;
                    }).join('') + `</div>`;
                    break;

                case 'photos':
                    contentHTML = '<div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px;">' + (data.photos || []).map(item => 
                        `<div style="aspect-ratio: 1/1; background: #f0f0f0; display:flex; align-items:center; justify-content:center; cursor:pointer;" onclick='renderSimAppDetail("photos", ${JSON.stringify(item).replace(/'/g, "\\'")})'>
                            <i class="fa-solid fa-image" style="font-size: 40px; color: #e0e0e0;"></i>
                         </div>`
                    ).join('') + '</div>';
                    break;

                case 'phone_call':
                    const callIcons = { incoming: '↙', outgoing: '↗', missed: '↙' };
                    const callColors = { incoming: 'var(--text-color)', outgoing: 'var(--text-color)', missed: 'red' };
                    // 通话记录没有详情页，所以保持在 list level
                    contentHTML = (data.calls || []).map(item => 
                        `<div class="sim-list-item" style="display:flex; align-items:center; gap:15px;">
                            <div style="color: ${callColors[item.type] || 'var(--text-color)'}; font-size: 20px;">${callIcons[item.type] || ''}</div>
                            <div style="flex-grow: 1;">
                                <div class="sim-list-title" style="margin-bottom: 4px; color: ${item.type === 'missed' ? 'red' : 'var(--text-color)'}">${item.name}</div>
                                <div class="sim-list-subtitle">${item.time}</div>
                            </div>
                         </div>`
                    ).join('');
                    break;
                
                case 'wallet':
                    // 钱包没有二级点击详情，所以保持 list level
                    let balance = (parseFloat(data.balance) || 0).toFixed(2);
                    let transactionsHtml = (data.transactions || []).map(item => 
                        `<div class="sim-list-item" style="display:flex; justify-content:space-between; align-items:center;">
                            <div>
                                <div class="sim-list-title" style="font-size: 15px; margin-bottom: 5px;">${item.description}</div>
                                <div class="sim-list-subtitle" style="font-size: 12px;">${item.time || ''}</div>
                            </div>
                            <div style="font-size: 16px; font-weight: 700; color: ${parseFloat(item.amount) > 0 ? '#ff7a45' : 'var(--text-color)'};">
                                ${parseFloat(item.amount) > 0 ? '+' : ''}${item.amount.toFixed(2)}
                            </div>
                         </div>`
                    ).join('');
                    contentHTML = `
                        <div style="padding: 30px 20px; text-align: center; border-bottom: 1px solid var(--border-color);">
                            <div style="font-size: 14px; color: var(--subtle-text-color);">余额</div>
                            <div style="font-family: 'Noto Serif SC', serif; font-size: 36px; font-weight: bold; margin-top: 5px;">¥ ${balance}</div>
                        </div>
                        <div>${transactionsHtml}</div>
                    `;
                    break;
                    case 'sim_music':
    // 模拟图1的顶部播放按钮和列表
    let songsHtml = (data.songs || []).map(s => `
        <div class="sim-list-item" style="display:flex; align-items:center; padding: 15px 20px; border-bottom:none;">
            <div style="font-size:16px; color:#999; width:30px; font-style:italic;">${s.index}</div>
            <div style="flex:1;">
                <div style="font-size:16px; font-weight:600; color:#000;">${s.title}</div>
                <div style="font-size:12px; color:#666; margin-top:4px;">
                    <span style="border:1px solid #666; padding:0 2px; font-size:10px; border-radius:2px; margin-right:4px;">HQ</span>
                    ${s.artist}
                </div>
            </div>
            <div style="color:#666;"><i class="far fa-heart"></i></div>
            <div style="color:#666; margin-left:15px;"><i class="fas fa-ellipsis-v"></i></div>
        </div>
    `).join('');
    
    contentHTML = `
        <div style="padding: 20px;">
            <div style="font-size:18px; font-weight:bold; text-align:center; margin-bottom:20px;">我的歌单</div>
            <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
                <div style="display:flex; align-items:center;">
                    <div style="width:40px; height:40px; background:#000; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#fff; margin-right:10px;">
                        <i class="fas fa-play"></i>
                    </div>
                    <span style="font-weight:bold; font-size:16px;">全部播放 (${data.songs.length})</span>
                </div>
                <i class="fas fa-list-ul"></i>
            </div>
            <div>${songsHtml}</div>
        </div>
    `;
    // 记得把 headerMap['sim_music'] = '音乐'; 加到函数开头的映射表里
    headerMap['sim_music'] = '音乐';
    break;
    case 'sim_settings':
    // 模拟图2的柱状图和列表
    let chartBars = (data.chart_data || []).map((h, i) => `
        <div style="flex:1; display:flex; flex-direction:column; align-items:center; gap:5px;">
            <div style="width:100%; height:100%; display:flex; align-items:flex-end; justify-content:center;">
                <div style="width:12px; height:${h}%; background:${i===6?'#007aff':'#ddd'}; border-radius:3px;"></div>
            </div>
        </div>
    `).join('');

    let appsHtml = (data.apps || []).map(app => `
        <div style="display:flex; align-items:center; justify-content:space-between; padding:15px 0; border-bottom:1px solid #f0f0f0;">
            <div style="display:flex; align-items:center; gap:10px;">
                <div style="width:30px; height:30px; background:#f0f0f0; border-radius:6px; display:flex; align-items:center; justify-content:center; color:#666;">
                    <i class="${app.icon_class || 'fas fa-app-store'}"></i>
                </div>
                <span style="font-weight:500;">${app.name}</span>
            </div>
            <div style="color:#666; font-size:13px;">${app.time} <i class="fas fa-chevron-right" style="font-size:10px; margin-left:5px; color:#ccc;"></i></div>
        </div>
    `).join('');

    contentHTML = `
        <div style="padding: 20px; background:#fff;">
            <div style="font-size:14px; color:#666; margin-bottom:5px;">日均</div>
            <div style="font-size:32px; font-weight:bold; margin-bottom:20px; font-family: -apple-system;">${data.daily_average}</div>
            
            <!-- 柱状图容器 -->
            <div style="height:120px; display:flex; gap:10px; margin-bottom:30px; border-bottom:1px solid #eee; padding-bottom:20px;">
                ${chartBars}
            </div>
            
            <div style="font-size:12px; color:#999; margin-bottom:10px;">最常使用</div>
            <div>${appsHtml}</div>
        </div>
    `;
    headerMap['sim_settings'] = '屏幕时间';
    break;
    case 'sim_recorder':
    // 仿 iOS 录音机列表
    contentHTML = `
        <div style="padding: 20px; background: #fff; min-height: 100%;">
            <h2 style="font-size: 30px; font-weight: bold; margin-bottom: 20px; border-bottom: 1px solid #eee; padding-bottom: 10px;">所有录音</h2>
            <div style="display: flex; flex-direction: column; gap: 15px;">
                ${(data.recordings || []).map((r, i) => `
                    <div class="sim-list-item" onclick='renderSimAppDetail("sim_recorder", ${JSON.stringify(r).replace(/'/g, "\\'")})' style="background: #f9f9f9; border-radius: 12px; padding: 15px; border: none;">
                        <div style="font-weight: bold; font-size: 16px; color: #000;">${r.location}</div>
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 5px; color: #999; font-size: 12px;">
                            <span>${r.date}</span>
                            <span>${r.duration}</span>
                        </div>
                        <div style="margin-top: 10px; display: flex; justify-content: center;">
                            <i class="fa-solid fa-circle-play" style="font-size: 28px; color: #000;"></i>
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>`;
    headerMap['sim_recorder'] = '录音机';
    break;

case 'sim_videos':
                    // 视频 App 首页：三个入口
                    const platforms = [
                        {id: 'bilibili', name: 'Bilibili', icon: 'fa-brands fa-bilibili', desc: '弹幕视频'},
                        {id: 'douyin', name: '抖音', icon: 'fa-brands fa-tiktok', desc: '短视频'},
                        {id: 'missav', name: 'MissAV', icon: 'fa-solid fa-film', desc: '私人收藏'}
                    ];
                    
                    contentHTML = `<div style="padding: 20px; display: flex; flex-direction: column; gap: 20px;">
                        ${platforms.map(p => {
                            // 1. 获取该平台的数据列表
                            const rawList = data[p.id] || [];
                            
                            // 2. 将数据转为字符串，并处理内部单引号
                            const listStr = JSON.stringify(rawList).replace(/'/g, "\\'");
                            
                            // 3. 构建 JS 调用语句
                            let clickAction = '';
                            if (p.id === 'missav') {
                                clickAction = `checkMissavAccess('${listStr}')`;
                            } else {
                                clickAction = `renderSimAppDetail("sim_videos", {platform: "${p.id}", list: ${listStr}})`;
                            }

                            // 【核心修复】：将 JS 语句中的双引号转义为 HTML 实体 &quot;
                            // 这样它才能安全地放在 onclick="..." 里面
                            const safeClickAction = clickAction.replace(/"/g, '&quot;');

                            return `
                            <div onclick="${safeClickAction}" 
                                 style="background: #fff; border: 2px solid #000; border-radius: 16px; padding: 25px; display: flex; align-items: center; gap: 20px; cursor: pointer; box-shadow: 4px 4px 0 #000;">
                                <i class="${p.icon}" style="font-size: 36px; color: #000;"></i>
                                <div>
                                    <div style="font-size: 20px; font-weight: bold;">${p.name}</div>
                                    <div style="font-size: 12px; color: #666;">${p.desc}</div>
                                </div>
                                <i class="fa-solid fa-arrow-right" style="margin-left: auto; color: #000;"></i>
                            </div>
                        `;
                        }).join('')}
                    </div>`;
                    headerMap['sim_videos'] = '视频中心';
                    break;

            }
    }

    view.innerHTML = `
        <div class="sim-app-header">
            <button class="sim-app-header-btn" onclick="${backFn}"><i class="fa-solid fa-chevron-left"></i></button>
            <div class="sim-app-header-title">${headerMap[appName]}</div>
            <div style="width: 40px;"></div>
        </div>
        <div class="sim-app-content">${contentHTML}</div>
    `;
}
    function renderSimAppDetail(appName, detailItem) {
    const detailView = document.getElementById(`sim-${appName}-detail-view`);
    const listView = document.getElementById(`sim-${appName}-view`);
    if (!detailView || !listView) return;

    // [核心修改] 更新上下文：用户正在看详情页
    currentSimContext = { level: 'detail', app: appName, data: detailItem };

    listView.classList.remove('active');
    detailView.classList.add('active');

    // 返回时，不仅要切换页面，还要把上下文重置回 'list'
    const backFn = `
        document.getElementById('sim-${appName}-detail-view').classList.remove('active'); 
        document.getElementById('sim-${appName}-view').classList.add('active');
        // 恢复 List 上下文 (从缓存取)
        const charId = currentSimPhoneCharacterId;
        const cached = (simPhoneContentCache[charId] || {})['${appName}'];
        currentSimContext = { level: 'list', app: '${appName}', data: cached ? cached.data : null };
    `;
    
    let originalTitle = detailItem.title || detailItem.name || '详情';
    let headerTitle = originalTitle.length > 10 ? originalTitle.substring(0, 10) + '...' : originalTitle;
    let contentHTML = '';

    switch(appName) {
        case 'memo': 
            contentHTML = `<div class="sim-detail-content"><h3>${detailItem.title}</h3><div class="sim-list-meta">${detailItem.datetime}</div><hr><p>${(detailItem.content || '').replace(/\n/g, '<br>')}</p></div>`; 
            break;
        
        case 'qq': 
            const character = friends.find(f => f.id === currentSimPhoneCharacterId);
            const isRealChat = detailItem.id === 'chat_with_user';
            contentHTML = `<div style="padding: 15px; height: 100%; overflow-y: auto;">` + (detailItem.messages || []).map(msg => { 
                const isCharacterSender = msg.sender === character.name; 
                let type = isRealChat ? (msg.type === 'sent' ? 'received' : 'sent') : (isCharacterSender ? 'sent' : 'received'); 
                const sender = (type === 'sent') ? character : (isRealChat ? userProfile : { name: detailItem.name, avatar: detailItem.avatar, avatarImage: ''}); 
                const avatarHtml = sender.avatarImage ? `<div class="chat-avatar" style="background-image: url(${sender.avatarImage})"></div>` : `<div class="chat-avatar">${sender.avatar}</div>`; 
                return `<div class="message ${type}">${type === 'received' ? avatarHtml : ''}<div class="message-body"><div class="message-content">${msg.content}</div></div>${type === 'sent' ? avatarHtml : ''}</div>`; 
            }).join('') + `</div>`;
            break;
        
        case 'browser':
            contentHTML = `<div class="sim-detail-content"><h3>${detailItem.title}</h3><hr><p>${(detailItem.content || '').replace(/\n/g, '<br>')}</p></div>`;
            break;

        case 'shopping':
            const imageUrl = `https://placehold.co/400x400/f0f0f0/ccc?text=${encodeURIComponent(detailItem.name)}`;
            contentHTML = `<div class="sim-detail-content">
                <div style="width: 100%; aspect-ratio: 1/1; background-color: #f0f0f0; display: flex; align-items: center; justify-content: center; color: #ccc; margin-bottom: 15px; border-radius: 4px; overflow: hidden;">
                    <img src="${imageUrl}" style="width: 100%; height: 100%; object-fit: cover;" alt="${detailItem.name}">
                </div>
                <h3>${detailItem.name}</h3>
                <p style="font-size: 20px; font-weight: 700; font-family: 'Noto Serif SC', serif; margin: 10px 0; color: var(--text-color);">¥${detailItem.price}</p>
                <hr>
                <p style="color: #555;">${detailItem.description || '暂无商品详情。'}</p>
            </div>`;
            break;

        case 'photos':
            headerTitle = '照片详情';
            contentHTML = `<div class="sim-detail-content">
                <div style="width: 100%; aspect-ratio: 1/1; background-color: #f0f0f0; display: flex; align-items: center; justify-content: center; color: #ccc; margin-bottom: 20px; border-radius: 4px;">
                    <i class="fa-solid fa-image" style="font-size: 80px; color: #e0e0e0;"></i>
                </div>
                <h3>${detailItem.title}</h3>
                <p style="white-space: pre-wrap;">${(detailItem.description || '这张照片里什么也没有...').replace(/\n/g, '<br>')}</p>
            </div>`;
            break;

        case 'xhs':
            headerTitle = '帖子详情';
            let commentsHtml = (detailItem.comments || []).map(comment => `
                <div class="comment-floor">
                    <div class="comment-user-info">${comment.floor} - ${comment.user}</div>
                    <div class="comment-text">${comment.comment}</div>
                </div>`).join('');
            contentHTML = `
                <div class="sim-detail-content">
                    <h3>${detailItem.title}</h3>
                    <div class="sim-list-meta">${detailItem.datetime || ''}</div>
                    <hr>
                    <p style="white-space: pre-wrap;">${(detailItem.content || '').replace(/\n/g, '<br>')}</p>
                    <div>
                        <h4>评论区</h4>
                        ${commentsHtml}
                    </div>
                </div>`;
            break;
            case 'sim_recorder':
    headerTitle = detailItem.location;
    contentHTML = `
        <div class="sim-detail-content" style="text-align: center; padding-top: 40px;">
            <div style="width: 80px; height: 80px; background: #000; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 20px;">
                <i class="fa-solid fa-play" style="color: #fff; font-size: 30px; margin-left: 5px;"></i>
            </div>
            <h3 style="font-size: 24px; margin-bottom: 5px;">${detailItem.location}</h3>
            <p style="color: #999; margin-bottom: 40px;">${detailItem.duration}</p>
            
            <div style="text-align: left; background: #f5f5f5; padding: 20px; border-radius: 12px; margin-bottom: 20px;">
                <div style="font-size: 12px; color: #999; margin-bottom: 8px;">录音转文字</div>
                <div style="line-height: 1.8; color: #333;">${detailItem.content}</div>
            </div>
            
            <div style="text-align: left; border: 1px dashed #000; padding: 20px; border-radius: 12px;">
                <div style="font-size: 12px; color: #000; margin-bottom: 8px; font-weight: bold;">心中的想法</div>
                <div style="line-height: 1.6; color: #555; font-style: italic;">“${detailItem.thought}”</div>
            </div>
        </div>`;
    break;

case 'sim_videos':
    const list = detailItem.list || [];
    const platform = detailItem.platform;
    
    if (platform === 'missav') {
        // MissAV 风格布局 (仿图2)
        headerTitle = 'MissAV';
        contentHTML = `<div style="padding: 10px; background: #1a1a1a; min-height: 100%;">
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                ${list.map(v => `
                    <div style="background: #2c2c2c; border-radius: 6px; overflow: hidden; position: relative;">
                        <div style="height: 100px; background: #444; position: relative; display: flex; align-items: center; justify-content: center; color: #666;">
                            <i class="fa-solid fa-play-circle" style="font-size: 30px; color: rgba(255,255,255,0.5);"></i>
                            <span style="position: absolute; bottom: 4px; right: 4px; background: rgba(0,0,0,0.7); color: #fff; font-size: 10px; padding: 1px 3px; border-radius: 2px;">${v.duration}</span>
                            <span style="position: absolute; top: 4px; left: 4px; background: #ff4d4d; color: #fff; font-size: 10px; padding: 1px 3px; border-radius: 2px;">无码</span>
                        </div>
                        <div style="padding: 8px;">
                            <div style="color: #fff; font-size: 12px; line-height: 1.3; margin-bottom: 6px;">${v.code} ${v.title}</div>
                            <div style="font-size: 10px; color: #999;">${v.tags ? v.tags.join(' ') : ''}</div>
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>`;
    } else if (platform === 'bilibili') {
        // B站风格
        headerTitle = 'Bilibili';
        contentHTML = `<div style="padding: 0;">
            ${list.map(v => `
                <div style="display: flex; gap: 10px; padding: 10px; border-bottom: 1px solid #f0f0f0;">
                    <div style="width: 120px; height: 75px; background: #e0e0e0; border-radius: 6px; position: relative; flex-shrink: 0;">
                        <span style="position: absolute; bottom: 4px; right: 4px; background: rgba(0,0,0,0.6); color: #fff; font-size: 10px; padding: 1px 3px; border-radius: 2px;">${v.duration}</span>
                    </div>
                    <div style="flex: 1; display: flex; flex-direction: column; justify-content: space-between;">
                        <div style="font-size: 14px; font-weight: 500; line-height: 1.4; color: #000;">${v.title}</div>
                        <div style="font-size: 11px; color: #999;">
                            <div style="margin-bottom: 2px;"><i class="fa-brands fa-bilibili" style="color: #333;"></i> ${v.up}</div>
                            <div>${v.content.substring(0, 20)}...</div>
                        </div>
                    </div>
                </div>
            `).join('')}
        </div>`;
    } else {
        // 抖音风格
        headerTitle = 'Douyin';
        contentHTML = `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1px; background: #161823;">
            ${list.map(v => `
                <div style="position: relative; aspect-ratio: 3/4; background: #333;">
                    <div style="position: absolute; bottom: 0; left: 0; right: 0; padding: 8px; background: linear-gradient(transparent, rgba(0,0,0,0.8)); color: #fff;">
                        <div style="font-size: 10px; margin-bottom: 4px;"><i class="fa-solid fa-heart"></i> ${v.likes}</div>
                     <div style="font-size: 12px; line-height: 1.3; white-space: normal;">${v.title}</div>
                    </div>
                    <div style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); color: rgba(255,255,255,0.3); font-size: 20px;">
                        <i class="fa-solid fa-play"></i>
                    </div>
                </div>
            `).join('')}
        </div>`;
    }
    break;
    }

    detailView.innerHTML = `
        <div class="sim-app-header">
            <button class="sim-app-header-btn" onclick="${backFn}"><i class="fa-solid fa-chevron-left"></i></button>
            <div class="sim-app-header-title">${headerTitle}</div>
            <div style="width: 40px;"></div>
        </div>
        <div class="sim-app-content">${contentHTML}</div>
    `;
}
    async function handleSimRegenerateClick() {
        if (!currentSimPhoneCharacterId) return;
        const character = friends.find(f => f.id === currentSimPhoneCharacterId);
        const allAppNames = ['memo', 'qq', 'browser', 'shopping', 'wallet', 'photos', 'phone_call', 'xhs', 'sim_music', 'sim_settings', 'sim_recorder', 'sim_videos'
    ];
        if (currentActiveSimApp) {
            if(confirm(`确定要为 ${character.name} 重新生成“${currentActiveSimApp}”的内容吗？`)) {
                const view = document.getElementById(`sim-${currentActiveSimApp}-view`);
                if (view) view.innerHTML = `<div class="sim-loading-overlay"><div class="loading-spinner"></div><p>正在重新生成...</p></div>`;
                await generateSimAppContent(currentSimPhoneCharacterId, currentActiveSimApp);
            }
        } else {
            if(confirm(`确定要为 ${character.name} 重新生成手机里所有App的内容吗？`)) {
                if (simPhoneContentCache[currentSimPhoneCharacterId]) {
                    simPhoneContentCache[currentSimPhoneCharacterId] = {};
                }
                alert("正在为所有App重新生成内容...");
                await Promise.all(allAppNames.map(appName => generateSimAppContent(currentSimPhoneCharacterId, appName)));
                alert("所有内容已重新生成！");
            }
        }
    }
    
// [全新] 函数：格式化备忘录内容

// 【【【这是修改后的新代码，请用它完整替换】】】
function formatMemoContent(content) {
    if (!content) return '';
    // 直接将换行符 (\n) 替换为 HTML 的换行标签 (<br>)
    // 这会保留所有的换行和纯文本格式
    return content.replace(/\n/g, '<br>');
}

// ↓↓↓ 3.3 将以下所有新函数，完整地粘贴到 <script> 的末尾 ↓↓↓

// --- 投票功能核心函数 ---

/**
 * 打开创建投票的弹窗
 */
function openPollModal() {
    // 重置弹窗状态
    document.getElementById('pollTitleInput').value = '';
    const optionsContainer = document.getElementById('pollOptionsContainer');
    optionsContainer.innerHTML = `
        <div class="form-group" style="display: flex; align-items: center; gap: 10px;">
            <input type="text" class="form-input poll-option-input" placeholder="选项 1">
        </div>
        <div class="form-group" style="display: flex; align-items: center; gap: 10px;">
            <input type="text" class="form-input poll-option-input" placeholder="选项 2">
        </div>
    `;
    document.getElementById('pollModal').classList.add('show');
    hideFunctionMenus();
}

/**
 * 关闭创建投票的弹窗
 */
function closePollModal() {
    document.getElementById('pollModal').classList.remove('show');
}

/**
 * 在弹窗中动态添加一个新选项
 */
function addPollOption() {
    const optionsContainer = document.getElementById('pollOptionsContainer');
    const optionCount = optionsContainer.children.length + 1;
    if (optionCount > 10) {
        return showAlert('最多只能添加10个选项。');
    }
    const newOptionDiv = document.createElement('div');
    newOptionDiv.className = 'form-group';
    newOptionDiv.style.cssText = 'display: flex; align-items: center; gap: 10px;';
    newOptionDiv.innerHTML = `
        <input type="text" class="form-input poll-option-input" placeholder="选项 ${optionCount}">
        <button class="remove-option-btn" onclick="removePollOption(this)">-</button>
    `;
    optionsContainer.appendChild(newOptionDiv);
}

/**
 * 在弹窗中移除一个选项
 * @param {HTMLElement} button - 被点击的移除按钮
 */
function removePollOption(button) {
    button.parentElement.remove();
    // 更新所有选项的 placeholder
    const options = document.querySelectorAll('.poll-option-input');
    options.forEach((input, index) => {
        input.placeholder = `选项 ${index + 1}`;
    });
}

/**
 * 核心功能：发送投票
 */
async function sendPoll() {
    const title = document.getElementById('pollTitleInput').value.trim();
    const optionInputs = document.querySelectorAll('.poll-option-input');
    const options = Array.from(optionInputs)
        .map(input => ({ text: input.value.trim(), votes: [] }))
        .filter(option => option.text);

    if (!title) return showAlert('请输入投票标题。');
    if (options.length < 2) return showAlert('至少需要两个有效的选项。');

    const pollData = {
        id: `poll_${generateUniqueId()}`,
        title: title,
        options: options,
        voterCount: 0,
        votedBy: [] // 记录已投票的AI ID，防止重复投票
    };

    const group = friends.find(f => f.id === currentChatFriendId);
    const msgData = await saveChatMessage(currentChatFriendId, 'sent', JSON.stringify(pollData), '', null, 'poll');
    
    addMessageToDOM(msgData, group);
    document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
    closePollModal();

    // 触发AI投票
    triggerAiPollVote(msgData.id);
}

// ↓↓↓ 请用这个【高效即时版】的函数，替换掉原来的 triggerAiPollVote 函数 ↓↓↓

/**
 * 核心功能：触发所有AI角色进行投票 (高效即时版)
 * @param {string} messageId - 投票卡片的消息ID
 */
async function triggerAiPollVote(messageId) {
    const group = friends.find(f => f.id === currentChatFriendId);
    if (!group || !group.isGroup) return;

    const history = chatHistories[currentChatFriendId];
    const msgIndex = history.findIndex(m => m.id === messageId);
    if (msgIndex === -1) return;

    const pollData = JSON.parse(history[msgIndex].content);

    // 筛选出所有需要投票的AI成员
    const aiMembers = group.members.filter(id => id !== userProfile.id);
    
    // 【【【核心修改在这里】】】
    // 我们不再使用 setTimeout 来制造延迟，
    // 而是创建一个任务数组，让所有AI的投票请求同时发出。
    const votingPromises = aiMembers.map(memberId => {
        // 直接调用请求函数，不再等待
        return requestAiVote(messageId, pollData, memberId);
    });

    // 等待所有的AI投票任务都执行完毕
    await Promise.all(votingPromises);

    // 在所有AI投完票后，再触发一次总导演的对话，让它们对投票结果进行讨论
    console.log("[投票系统] 所有AI已完成投票，正在触发后续对话...");
    receiveMessage(currentChatFriendId);
}

// ↓↓↓ 第一步：用这个新函数完整替换旧的 requestAiVote 函数 ↓↓↓

/**
 * [升级版] AI 投票决策
 * 基于全局日志进行投票，而不是随机投。
 */
async function requestAiVote(messageId, pollData, aiMemberId) {
    // 注意：这里保留了函数签名以兼容旧代码，但实际上我们这里是独立逻辑，不需要 messageId
    // 我们主要通过 aiMemberId 找到 AI 对象
    // 但是在谁是卧底代码里，你的调用方式可能是 batch 调用，我们直接修改 aiUcVoting 里的逻辑更方便。
    
    // 抱歉，上面这部分是通用投票的，谁是卧底有自己的 aiUcVoting。
    // 我们直接修改下面的 aiUcVoting 里的内部逻辑。
}

/**
 * [V6 并发+弹窗版] AI 投票核心逻辑
 * 特性：
 * 1. 并发执行：所有AI同时思考，速度极快。
 * 2. 错误弹窗：如果出错，会暂停并弹出“重回/跳过”窗口，由用户决定。
 */
async function aiUcVoting() {
    const settings = await getGameEffectiveSettings();
    
    // 1. 准备公共情报
    const roundStatements = ucState.players
        .filter(p => !p.isDead)
        .map((p, idx) => `[玩家${idx+1} ${p.name}]: "${p.description}"`)
        .join('\n');
    const fullGameLog = getFullGameLogContext();

    // 2. 筛选AI玩家
    const aiPlayers = ucState.players.filter(p => !p.isUser && !p.isDead);
    
    if (aiPlayers.length === 0) {
        ucState.aiVotingComplete = true;
        checkVotingComplete();
        return;
    }

    // 3. 定义单个AI的投票任务（封装成函数以便重试）
    const createVoteTask = async (ai, index) => {
        // 错峰请求，防止瞬间并发过高
        await new Promise(r => setTimeout(r, index * 500));

        const executeRequest = async () => {
            if (!settings || !settings.apiKey) throw new Error("API未配置");

            // --- 策略构建 ---
            const roleStrategy = ai.role === 'spy' 
                ? "你是卧底！为了生存，请投给描述最模糊的平民，或者跟票投被怀疑的人。绝对不能投自己。"
                : "你是平民。请找出描述跟你的词不沾边的人（异类），或者投给那个最像卧底的人。";

            const prompt = `
【游戏】: 谁是卧底 (投票阶段)
【你的身份】: ${ai.name} (${ucState.players.indexOf(ai) + 1}号)。
【你的词语】: ${ai.word}
【全局战况】:
${fullGameLog}

【本轮发言】:
${roundStatements}

【存活玩家】: ${ucState.players.map((p,i) => !p.isDead ? `${i+1}号` : '').filter(Boolean).join(', ')}

【任务】: 决定把票投给谁。
${roleStrategy}
【规则】: 只能投活人，不能投自己。返回且仅返回一个**纯数字**。`;

            const response = await fetch(`${settings.apiUrl}/chat/completions`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ model: settings.modelName, messages: [{ role: 'user', content: prompt }], temperature: 0.1 }) 
            });
            
            if (!response.ok) throw new Error("API请求失败");

            const data = await response.json();
            const content = data.choices[0].message.content;
            
            const match = content.match(/\d+/);
            if (!match) throw new Error("AI未返回数字");
            
            const voteNum = parseInt(match[0]);
            const targetIndex = voteNum - 1;
            
            if (targetIndex < 0 || targetIndex >= ucState.players.length || ucState.players[targetIndex].isDead || ucState.players[targetIndex].id === ai.id) {
                throw new Error("AI投了无效票");
            }

            // 投票成功
            performVoteAction(ai, targetIndex);
        };

        // --- 错误处理核心逻辑 ---
        try {
            await executeRequest();
        } catch (e) {
            console.error(`${ai.name} 投票出错:`, e);
            
            // 【恢复弹窗】：这里调用通用的错误处理函数
            // 它会暂停流程，直到用户点击“重回”或“跳过”
            await handleGameApiError(
                e, 
                // Retry 回调：重新执行请求
                executeRequest, 
                // Fallback 回调：随机投票
                () => {
                    const aliveIndices = ucState.players.map((p, i) => i)
                        .filter(i => !ucState.players[i].isDead && ucState.players[i].id !== ai.id);
                    if (aliveIndices.length > 0) {
                        const randomTarget = aliveIndices[Math.floor(Math.random() * aliveIndices.length)];
                        performVoteAction(ai, randomTarget);
                        console.log(`${ai.name} 跳过思考，随机投票`);
                    }
                }
            );
        }
    };

    // 4. 并发执行所有任务，并等待它们全部结束（无论是成功还是被跳过）
    await Promise.all(aiPlayers.map((ai, index) => createVoteTask(ai, index)));

    // 5. 标记AI投票结束
    ucState.aiVotingComplete = true;
    checkVotingComplete();
}

// ↓↓↓ 第二步：用这个新函数完整替换旧的 processAiVote 函数 ↓↓↓

/**
 * 核心功能：处理AI的投票结果，并更新UI (V2 - 无理由版)
 * @param {string} messageId - 投票消息ID
 * @param {string} aiVoterId - 投票的AI的ID
 * @param {number} choiceIndex - AI选择的选项索引
 */
async function processAiVote(messageId, aiVoterId, choiceIndex) { // --- 修改点1：移除了 reason 参数 ---
    const history = chatHistories[currentChatFriendId];
    const msgIndex = history.findIndex(m => m.id === messageId);
    if (msgIndex === -1) return;

    let pollData = JSON.parse(history[msgIndex].content);

    if (pollData.votedBy.includes(aiVoterId)) return;
    
    if (choiceIndex >= 0 && choiceIndex < pollData.options.length) {
        pollData.options[choiceIndex].votes.push(aiVoterId);
        pollData.voterCount++;
        pollData.votedBy.push(aiVoterId);

        history[msgIndex].content = JSON.stringify(pollData);
        await saveData();
        
        updatePollCardInDOM(pollData);

        // --- 修改点2：删除了原来发送投票理由消息的所有代码 ---
        // (这里原来有一大段代码用于发送理由消息，现在已经没有了)
    }
}

/**
 * 核心功能：在DOM中实时更新投票卡片的内容
 * @param {object} pollData - 最新的投票数据
 */
function updatePollCardInDOM(pollData) {
    const cardElement = document.getElementById(`poll-${pollData.id}`);
    if (!cardElement) return;

    // 更新参与人数
    cardElement.querySelector('.poll-card-subtitle').textContent = `${pollData.voterCount}人已参与`;

    // 重新渲染所有选项的投票者头像
    const optionItems = cardElement.querySelectorAll('.poll-option-item');
    pollData.options.forEach((option, index) => {
        if (optionItems[index]) {
            const votersLine = optionItems[index].querySelector('.poll-voters-line');
            const votersHtml = option.votes.map(voterId => {
                const voter = getAuthorById(voterId);
                return voter.avatarImage 
                    ? `<div class="poll-voter-avatar" style="background-image: url(${voter.avatarImage})"></div>`
                    : `<div class="poll-voter-avatar">${voter.avatar}</div>`;
            }).join('');
            votersLine.innerHTML = votersHtml;
        }
    });
}

// ↑↑↑ 第三步：新函数粘贴到此结束 ↑↑↑

        // 【【【这是修正后的最终代码，请用它完整替换】】】
document.addEventListener('DOMContentLoaded', async function() {

    // 第三方库可能异步加载，未就绪时降级为空实现，不阻塞开屏
    pinyin = (typeof pinyinPro !== 'undefined' && typeof pinyinPro.pinyin === 'function')
        ? pinyinPro.pinyin
        : function (text) { return String(text || ''); };

    const loadingOverlay = document.getElementById('loadingOverlay');
    const phoneContainer = document.querySelector('.phone');

    // ===============================================================
    // START: 新的核心加载逻辑
    // ===============================================================

    const percentageElement = document.getElementById('percentage');
    const progressBar = document.getElementById('progressBar');
    const ecgDot = document.getElementById('ecgDot');

    // 开屏收尾：复用 head 里的硬超时收口，避免重复计时
    function dismissSplash() {
        if (typeof window.ovoiiDismissSplash === 'function') window.ovoiiDismissSplash();
    }

    // 启动视觉动画 (打字效果、状态提示)
    setTimeout(typeText, 0);
    setTimeout(showHint, 0);

    // 任务A: 心电图进度动画（快速进入）
    const loadingAnimationPromise = new Promise(resolve => {
        let progress = 0;
        const animationDuration = 420; // 开屏快速加载
        let startTime = null;

        function animate(currentTime) {
            if (!startTime) startTime = currentTime;
            const elapsedTime = currentTime - startTime;
            progress = Math.min(99, (elapsedTime / animationDuration) * 99);

            if(percentageElement) percentageElement.textContent = Math.round(progress) + '%';
            // 心电图波形从左到右被“点亮”，光点跟随进度前进
            if(progressBar) progressBar.style.clipPath = 'inset(0 ' + (100 - progress) + '% 0 0)';
            if(ecgDot) ecgDot.style.left = progress + '%';

            if (elapsedTime < animationDuration) {
                requestAnimationFrame(animate);
            } else {
                resolve(); // 动画播放到99%，任务完成
            }
        }
        requestAnimationFrame(animate);
    });

    // 任务B: 创建一个“真实数据加载”的Promise
    const dataLoadingPromise = loadData();

    // 等待 任务A 和 任务B 全部完成
    Promise.all([loadingAnimationPromise, dataLoadingPromise]).then(async () => { // <-- 在这里也加上 async
        // 强制进度条和百分比到达 100%
        if(percentageElement) percentageElement.textContent = '100%';
        if(progressBar) progressBar.style.clipPath = 'inset(0 0% 0 0)';
        if(ecgDot) ecgDot.style.left = '100%';

        // 【【【核心修复：所有初始化函数都移动到了这里！！！】】】
        await dbManager.init(); 
        await requestPersistentStorage(); 

       
        fanqieInitializeApp();
        applyDesktopPage2Images();
        applyDesktopTextData();
        await addDefaultWritingStylesIfNeeded();
        await addDefaultOpeningStatementsIfNeeded();
        await addDefaultSkitsIfNeeded();
        updateProfileDisplay();
        updateHomeWidget();
        updateFriendList();
        updateTime();
        setActivePage('homeScreen');

checkPeriodReminder(); 

if (isBackgroundKeepAliveEnabled) {
    // 定义一个一次性监听器
    const autoStartAudio = () => {
        enableBackgroundSystem(); // 启动音频和通知权限
        console.log("检测到用户交互，已恢复后台保活状态");
        // 移除监听器，确保只执行一次
        document.removeEventListener('click', autoStartAudio);
        document.removeEventListener('touchstart', autoStartAudio);
    };

    // 监听任意点击或触摸
    document.addEventListener('click', autoStartAudio);
    document.addEventListener('touchstart', autoStartAudio);
    
    // 如果用户是在设置页刷新，可能希望看到提示
    // showToast("点击页面任意位置以恢复后台保活");
}

        audioElement = document.getElementById('audioPlayer');
        audioElement.addEventListener('play', () => {
            document.getElementById('vinylRecord').classList.add('playing');
            document.getElementById('playPauseBtn').innerHTML = `<svg viewBox="0 0 24 24"><path d="M14 19h4V5h-4v14zm-10 0h4V5H4v14z"/></svg>`;
        });
        audioElement.addEventListener('pause', () => {
            document.getElementById('vinylRecord').classList.remove('playing');
            document.getElementById('playPauseBtn').innerHTML = `<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>`;
        });
        audioElement.addEventListener('ended', () => {
            if(isRepeat) playSong(currentSongIndex);
            else nextSong();
        });
        audioElement.addEventListener('timeupdate', () => {
            const progressBar = document.getElementById('songProgressBar');
            progressBar.value = audioElement.currentTime;
            document.getElementById('currentTimeLabel').textContent = formatTime(audioElement.currentTime);
            updateLyrics(audioElement.currentTime);
        });
        audioElement.addEventListener('loadedmetadata', () => {
            const progressBar = document.getElementById('songProgressBar');
            progressBar.max = audioElement.duration;
            document.getElementById('durationLabel').textContent = formatTime(audioElement.duration);
        });

        document.getElementById('listenBackBtn').addEventListener('click', backToChatFromListen);
        document.getElementById('listenCloseBtn').addEventListener('click', () => terminateListenTogether(null));
        floatingPlayer.addEventListener('click', (e) => {
             if (e.target.id !== 'floatingPlayerCloseBtn') returnToListenScreen();
        });

        document.getElementById('message-notification').addEventListener('click', (e) => {
            const friendId = e.currentTarget.getAttribute('data-friend-id');
            if (friendId) {
                e.currentTarget.classList.remove('show');
                if(document.getElementById('qqApp').classList.contains('active')) {
                    openChat(friendId);
                } else {
                    openApp('qq');
                    setTimeout(() => openChat(friendId), 50);
                }
            }
        });

        document.getElementById('confirmOkBtn').addEventListener('click', () => { if (typeof confirmCallback === 'function') confirmCallback(true); closeConfirmModal(); });
        document.getElementById('confirmCancelBtn').addEventListener('click',() => { if (typeof confirmCallback === 'function') confirmCallback(false); closeConfirmModal(); });
        document.getElementById('momentCommentSendBtn').addEventListener('click', postComment);
        toggleSendButtonActive(document.getElementById('messageInput'));
        setInterval(simulateAiBehavior, 60000); 

        // 检查并显示公告
        // checkAndShowAnnouncement(); // 番茄专属版：禁用 ovoii 更新公告

        // --- 开屏淡出后直接进入主界面（已移除激活码） ---
        dismissSplash();
    }).catch(error => {
        // 如果加载过程中出现任何错误
        console.error("加载过程中出错:", error);
        if(loadingOverlay) {
            loadingOverlay.innerHTML = `<p style="color:red; padding: 20px; text-align: center;">加载失败: ${error.message}</p>`;
        }
    });

    // ===============================================================
    // END: 新的核心加载逻辑结束
    // ===============================================================

    // 默认情况下，应用主体是隐藏的
    if (phoneContainer) {
        phoneContainer.style.opacity = '0';
        phoneContainer.style.transition = 'opacity 0.5s ease';
    }

// ===============================================================
    // START: 小说悬浮窗拖拽逻辑 (独立变量，防止冲突)
    // ===============================================================
    const floatNovel = document.getElementById('floatingNovelWindow');
    const floatHeader = floatNovel.querySelector('.novel-float-header');
    
    let isNovelDragging = false;
    let novelOffsetX, novelOffsetY;

    const startNovelDrag = (e) => {
        // 只允许拖动头部，防止拖动内容时误触
        if (e.target.closest('.novel-float-controls')) return; 
        
        isNovelDragging = true;
        floatHeader.style.cursor = 'grabbing';
        
        // 兼容鼠标和触摸
        const clientX = e.clientX || e.touches[0].clientX;
        const clientY = e.clientY || e.touches[0].clientY;
        
        novelOffsetX = clientX - floatNovel.offsetLeft;
        novelOffsetY = clientY - floatNovel.offsetTop;
    };

    const endNovelDrag = () => {
        isNovelDragging = false;
        floatHeader.style.cursor = 'grab';
    };

    const novelDrag = (e) => {
        if (!isNovelDragging) return;
        e.preventDefault(); // 防止手机端滚动页面

        const clientX = e.clientX || e.touches[0].clientX;
        const clientY = e.clientY || e.touches[0].clientY;
        
        let newX = clientX - novelOffsetX;
        let newY = clientY - novelOffsetY;
        
        // 边界限制（防止拖出屏幕）
        // 获取视口宽高
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        
        const maxX = viewportWidth - floatNovel.offsetWidth;
        const maxY = viewportHeight - floatNovel.offsetHeight;
        
        newX = Math.max(0, Math.min(newX, maxX));
        newY = Math.max(0, Math.min(newY, maxY));
        
        floatNovel.style.left = `${newX}px`;
        floatNovel.style.top = `${newY}px`;
        // 清除可能干扰定位的属性
        floatNovel.style.right = 'auto';
        floatNovel.style.bottom = 'auto';
    };

    // 绑定鼠标事件
    floatHeader.addEventListener('mousedown', startNovelDrag);
    document.addEventListener('mouseup', endNovelDrag);
    document.addEventListener('mousemove', novelDrag);
    
    // 绑定触摸事件 (手机端)
    floatHeader.addEventListener('touchstart', startNovelDrag, { passive: false });
    document.addEventListener('touchend', endNovelDrag);
    document.addEventListener('touchmove', novelDrag, { passive: false });
    // ===============================================================
    // END: 小说悬浮窗拖拽逻辑
    // ===============================================================

    // --- 注意：这里原来的所有初始化函数都已被移走 ---
    // --- 悬浮球拖拽逻辑 ---
const ball = document.getElementById('offlineFloatBall');
let isBallDragging = false;
let ballStartX, ballStartY, ballInitialLeft, ballInitialTop;

// 触摸开始
ball.addEventListener('touchstart', (e) => {
    isBallDragging = true;
    const touch = e.touches[0];
    const rect = ball.getBoundingClientRect();
    
    // 记录初始位置（将 right/bottom 转换为 left/top）
    ball.style.right = 'auto';
    ball.style.bottom = 'auto';
    ball.style.left = rect.left + 'px';
    ball.style.top = rect.top + 'px';
    
    ballStartX = touch.clientX;
    ballStartY = touch.clientY;
    ballInitialLeft = rect.left;
    ballInitialTop = rect.top;
}, { passive: false });

// 触摸移动
document.addEventListener('touchmove', (e) => {
    if (!isBallDragging) return;
    e.preventDefault(); // 防止页面滚动
    
    const touch = e.touches[0];
    const dx = touch.clientX - ballStartX;
    const dy = touch.clientY - ballStartY;
    
    let newLeft = ballInitialLeft + dx;
    let newTop = ballInitialTop + dy;
    
    // 边界限制
    const maxLeft = window.innerWidth - ball.offsetWidth;
    const maxTop = window.innerHeight - ball.offsetHeight;
    
    newLeft = Math.max(0, Math.min(newLeft, maxLeft));
    newTop = Math.max(0, Math.min(newTop, maxTop));
    
    ball.style.left = newLeft + 'px';
    ball.style.top = newTop + 'px';
}, { passive: false });

// 触摸结束
document.addEventListener('touchend', () => {
    isBallDragging = false;
   
});

// ===============================================================
// START: 游戏悬浮球垂直拖拽逻辑 (仅允许上下移动)
// ===============================================================

// 1. 获取游戏悬浮球元素
const gameBall = document.getElementById('gameFloatBall');

if (gameBall) {
    let isGameBallDragging = false;
    let gameBallStartY, gameBallInitialTop;

    // 2. 触摸开始
    gameBall.addEventListener('touchstart', (e) => {
        isGameBallDragging = true;
        const touch = e.touches[0];
        
        // 记录初始 Y 坐标和 元素的初始 Top 值
        gameBallStartY = touch.clientY;
        gameBallInitialTop = gameBall.offsetTop;
    }, { passive: false });

    // 3. 触摸移动 (核心逻辑)
    document.addEventListener('touchmove', (e) => {
        if (!isGameBallDragging) return;
        
        // 阻止默认行为（防止页面跟随滚动）
        if (e.cancelable) e.preventDefault(); 

        const touch = e.touches[0];
        
        // 计算垂直移动距离 (dy)
        const dy = touch.clientY - gameBallStartY;
        
        // 计算新的 Top 值
        let newTop = gameBallInitialTop + dy;

        // 边界限制：防止球移出屏幕顶部或底部
        const maxTop = window.innerHeight - gameBall.offsetHeight;
        newTop = Math.max(0, Math.min(newTop, maxTop));

        // 【核心】：只应用 top 属性，忽略水平方向
        gameBall.style.top = newTop + 'px';
        
        // 强制固定在右侧 (防止 CSS 其他逻辑干扰)
        gameBall.style.right = '0';
        gameBall.style.left = 'auto'; 
        
    }, { passive: false });

    // 4. 触摸结束
    document.addEventListener('touchend', () => {
        isGameBallDragging = false;
    });
}
// ===============================================================
// END: 游戏悬浮球垂直拖拽逻辑
// ===============================================================

});
        
        // 【【【第三步 D：在 <script> 的末尾粘贴所有新函数】】】

        
   // 简化版本，仅用于调试
function setRealViewportHeight() {
    console.log('窗口高度:', window.innerHeight, '屏幕高度:', window.screen.height);
}
setRealViewportHeight();


function getAuthorById(authorId) {
    if (!authorId) return { id: 'unknown', name: '未知', avatar: '?' };
    if (authorId === userProfile.id) return userProfile;

    // 1. 先在好友列表里找
    const friend = friends.find(f => f.id === authorId);
    if (friend) return friend;

    // --- 【核心修复】新增：检查是不是当前正在查看的临时NPC ---
    if (tempNpcData && tempNpcData.id === authorId) {
        return tempNpcData;
    }
    // --- 修复结束 ---

    // 2. 如果是 NPC ID (以 npc_ 开头)，去分组里找 (保持原逻辑)
    if (authorId.startsWith('npc_')) {
        for (const group of momentGroups) {
            if (group.npcs) {
                const npc = group.npcs.find(n => n.id === authorId);
                if (npc) {
                    return {
                        id: npc.id,
                        name: npc.name,
                        avatar: npc.name[0],
                        avatarImage: '', 
                        role: npc.role
                    };
                }
            }
        }
    }

    // 3. 兜底
    return { id: authorId, name: '未知用户', avatar: '?' };
}

        /**
 * [V3 智能版] 为好友生成所有“欠下”的主动消息 (支持记忆和动作)
 */
async function generateMissedMessages(friendId) {
    const friendIdForThisRequest = friendId; // 修正：在函数开头定义变量

    const friend = friends.find(f => f.id === friendIdForThisRequest);
    // 检查点：如果好友不存在，或者“债务”已经清空，则直接退出
    if (!friend || !friend.proactiveMessageDebt || friend.proactiveMessageDebt === 0) {
        renderInitialMessages();
        return;
    }

    const debtCount = friend.proactiveMessageDebt;
    const totalMinutesInactive = debtCount * proactiveMessagingSettings.interval; 
    const history = chatHistories[friendIdForThisRequest] || [];
    
    // 找到用户最后发的那条消息，作为 AI 情绪转变的“锚点”
    const lastUserMessageIndex = history.map(m => m.type).lastIndexOf('sent');
    // 读取锚点之前的所有历史记录 (这次我们放宽到 30 条)
    const relevantHistory = history.slice(0, lastUserMessageIndex + 1);
    const chatContextForAI = relevantHistory.slice(-30).map(m => {
        const senderName = m.type === 'sent' ? userProfile.name : friend.name;
        // 使用一个工具函数来简化复杂消息内容，让 AI 更易阅读
        const summarizedContent = summarizeMessageContentForAI(m);
        return `[${formatTimestampForAI(m.timestamp)}] ${senderName}: ${summarizedContent}`;
    }).join('\n');


    // --- 准备高级情景指令：世界书、总结、人设 ---
    const activePersona = userPersonas.find(p => p.id === friend.activeUserPersonaId) || userProfile;

    // 世界书上下文 (WorldBook Context)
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

    // 历史总结上下文 (Memory Context)
    let summaryContext = '无';
    const memories = (characterMemories[friendIdForThisRequest] || []);
    if (memories.length > 0) {
        summaryContext = memories.map(mem => mem.content).join('\n\n---\n\n');
    }
    
    // --- 构造最终的 Prompt ---
    const prompt = `你叫"${friend.name}"，人设是: "${friend.role}"。
你的重要朋友是"${activePersona.name}"，他/她的人设是：“${activePersona.personality || '普通人'}”。

【【【最高优先级情景：好友长时间未回复】】】
你的朋友 "${activePersona.name}" 已经 **${totalMinutesInactive} 分钟** 没有回复你的消息了。在这段时间里，你因为担心/想念/生气，**一共产生了 ${debtCount} 次尝试联系的冲动**。

// ↓↓↓ 请用这个新的代码块，替换原来的【核心任务】部分 ↓↓↓

【你的核心任务】:
你的任务是扮演 "${friend.name}"，一次性生成这 ${debtCount} 次尝试联系期间，你发送的所有消息，并严格遵守下面的**输出结构铁律**。

【【【输出结构与数量铁律 (必须严格遵守)】】】
1.  你的JSON数组必须能体现出这 **${debtCount}** 次独立的联系尝试。
2.  对于**每一次**尝试，你都**必须**生成 **2 到 3 个**动作（可以是文本、表情、拍一拍等）。
3.  因此，你的JSON数组最终应该包含总计大约 **${debtCount * 2}** 到 **${debtCount * 3}** 个动作对象。

// ↑↑↑ 替换到这里结束 ↑↑↑

【【【情绪递进指南 (必须严格遵守)】】】
你的消息必须体现出与【${totalMinutesInactive}分钟】这个时长相匹配的、递进的情绪变化：
1.  **初期 (几小时内)**: 语气应该轻松、好奇。例如：“在忙吗？”、“看到回我一下哦”。
2.  **中期 (半天左右)**: 语气应转为明显的关心和一丝不解。例如：“怎么一直没回，有点担心你”、“是不是出什么事了？”。
3.  **后期 (超过一天)**: 必须表现出更强烈的情绪，可以是焦急、担忧、委屈，甚至是符合人设的微怒。例如：“我真的很担心你，看到消息立刻回我！”、“你再不回我真的要生气了。”

【【【记忆与连贯性铁律 (必须严格遵守)】】】
1.  **【自我意识】**: 你必须意识到你是在进行第N次尝试。后面的消息必须知道前面的消息发了什么但没被回复。
2.  **【禁止重复】**: 你的新消息**绝对不能**重复之前已经问过的问题或表达过的情绪。你的行为必须是“升级”的。
3.  **【上下文关联】**: 你的第一条主动消息可以与“最后互动回顾”中的话题相关，但后续的消息重点应该是“你为什么还不回我”。

【你的知识库 (用于构建回复)】
- **世界观设定**: ${worldBookContext}
- **历史总结**: ${summaryContext}
- **最后互动回顾 (你上次看到用户发的消息是这里)**:
${chatContextForAI || '(无聊天记录，请直接开始第一条主动消息)'}

【【【行为动作执行铁律 (Action Execution Iron Law)】】】
1.  **【核心原则】**: 下面的动作列表是你与用户互动的**唯一方式**。
2.  **【主动表情模块】**: 当你的情绪（如开心、惊讶、委屈）达到峰值时，**必须**使用 \`send_emoji\` 动作来发送表情包，让情绪表达更生动。
3.  **【多消息】**: 若要连续发送多条消息，只需在数组中放入多个动作对象即可。

【【【可用动作类型和格式】】】
- **发送文本**: \`{"type": "text", "content": "消息内容"}\`
- **发送语音**: \`{"type": "voice", "content": "语音的文字内容"}\`
- **发送表情**: \`{"type": "send_emoji", "data": {"name": "表情名", "url": "表情图片URL"}}\`
- **发送图片**: \`{"type": "image", "description": "详细的图片描述"}\`
- **发起转账**: \`{"type": "transfer", "data": {"amount": 金额, "remark": "备注"}}\`
- **拍一拍用户**: \`{"type": "pat_pat"}\`
- **发送HTML卡片**: \`{"type": "html_card", "content": "卡片的完整HTML代码"}\`

【【【最终输出格式铁律】】】
你的回复必须是一个纯净、完整的JSON数组 \`[]\`。

【示例】:
[
  {"type": "text", "content": "人呢？在忙什么呀？"},
  {"type": "send_emoji", "data": {"name": "疑惑", "url": "https://..."}},
  {"type": "text", "content": "你再不回我，我就要用消息轰炸你了哦！"},
  {"type": "pat_pat"}
]

现在，请严格遵守以上所有规则，生成这些你“刚刚”发出的、但对方还未看到的所有消息。`;

    
    // --- 【开始请求】 ---
    aiReplyingSet.add(friendIdForThisRequest);
    document.getElementById('chatTitle').textContent = '对方正在输入...';

    try {
        const settings = await dbManager.get('apiSettings', 'settings');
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

        // 使用更安全的解析函数
        let responseData;
        try {
            responseData = safelyParseAiResponse(responseText);
        } catch (parsingError) {
            throw new Error(`AI回复解析失败: ${parsingError.message}`);
        }
        
        // --- 【核心渲染与保存循环】 ---
        if (Array.isArray(responseData)) {
            for (const action of responseData) {
                let msgData = null;
                const delay = 600 + Math.random() * 800;
                
                await new Promise(res => setTimeout(res, delay)); 

if (action.content) {
            // 正则表达式：把开头的 [11-23 16:11] 这种格式连带后面的空格全部删掉
            action.content = action.content.replace(/^\[\d{1,2}-\d{1,2}\s\d{2}:\d{2}\]\s*/, '');
        }

                // 2. 将动作转换为消息对象并保存
                // 2. 将动作转换为消息对象并保存
                switch (action.type) {
                    case 'text':
                    case 'voice':
                        // 【【【核心拦截：强制清洗掉AI脑抽生成的文字版方括号】】】
                        if (action.content && typeof action.content === 'string') {
                            action.content = action.content
                                .replace(/\[(?:表情|语音|语音消息|图片|位置|系统).*?\]/g, '') // 删掉类似 [表情:开心] 或 [语音消息]
                                .trim();
                        }
                        
                        // 清洗后如果内容空了，就直接跳过这条消息，防止发个空白气泡
                        if (!action.content) break;

                        msgData = await saveChatMessage(friendIdForThisRequest, 'received', action.content, '', friend.id, action.type);
                        break;
                    case 'send_emoji':
                        if (action.data && action.data.url) {
                            msgData = await saveChatMessage(friendIdForThisRequest, 'received', action.data.url, '', friend.id, 'emoji');
                            if (action.data.name) {
                                msgData.emojiName = action.data.name;
                            }
                        }
                        break;
                    case 'image':
                        const placeholderUrl = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150" viewBox="0 0 150 150"><rect width="100%" height="100%" fill="#e0e0e0"/><text x="50%" y="50%" font-family="sans-serif" font-size="14" fill="#808080" text-anchor="middle" dy=".3em">加载中...</text></svg>')}`;
                        msgData = await saveChatMessage(friendIdForThisRequest, 'received', placeholderUrl, '', friend.id, 'image');
                        msgData.imageDescription = action.description || 'AI生成的图片';
                        break;
                    case 'transfer':
                        if (action.data && action.data.amount > 0) {
                            const transferData = { amount: action.data.amount, remark: action.data.remark || '' };
                            msgData = await saveChatMessage(friendIdForThisRequest, 'received', JSON.stringify(transferData), '', friend.id, 'transfer_request');
                        }
                        break;
                    case 'pat_pat':
                        // 【核心修改】
                        // 读取当前用户人设的后缀 (activePersona 在函数上方已经定义过)
                        const mySuffix = activePersona.patAction || '';
                        
                        // 拼接：好友名字 + 拍了拍 + "你" + 你的后缀
                        const patContent = `"${friend.name}"拍了拍"你"${mySuffix}`;
                        
                        msgData = await saveChatMessage(friendIdForThisRequest, 'system', patContent, '', null, 'pat_pat');
                        break;
             
    // ↓↓↓ 新增的就是下面这个 case 代码块 ↓↓↓
    case 'html_card':
        if (action.content) {
            msgData = await saveChatMessage(friendIdForThisRequest, 'received', action.content, '', friend.id, 'html_card');
        }
        break;
                }

               // 3. 渲染消息到 UI (修复逻辑)
                if (msgData) {
                    // 【核心修复开始：判断当前在哪种模式】
                    if (isOfflineModeActive && friendIdForThisRequest === currentChatFriendId) {
                        // === 情况 A：当前处于线下模式界面 ===
                        // 必须调用 renderOfflineHistory() 来重新生成楼层卡片
                        renderOfflineHistory(); 
                        
                        // 滚动到底部 (注意：是滚动 offlineContentArea)
                        const offContainer = document.getElementById('offlineContentArea');
                        if (offContainer) {
                            offContainer.scrollTop = offContainer.scrollHeight;
                        }

                        // 同时也悄悄更新一下普通聊天界面（防止用户切回去时看到空白）
                        addMessageToDOM(msgData, friend);
                    } 
                    else if (friendIdForThisRequest === currentChatFriendId) {
                        // === 情况 B：当前处于普通聊天界面 ===
                        addMessageToDOM(msgData, friend);
                        document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
                    } 
                    else {
                        // === 情况 C：不在当前聊天 ===
                        showNotification(friend, msgData.content); 
                    }
                    // 【核心修复结束】
                }
            }
        }

    } catch (error) {
        console.error("生成未读消息时出错:", error);
        // 如果出错，也在聊天界面追加一条错误提示消息
        if (friendIdForThisRequest === currentChatFriendId) {
             const errorMsg = await saveChatMessage(friendIdForThisRequest, 'received', `[错误: ${error.message}]`);
             addMessageToDOM(errorMsg, friend);
        } else {
            showNotification(friend, `[AI消息错误]`);
        }

    } finally {
        // --- 最终清理 ---
        friend.proactiveMessageDebt = 0;
        await saveData();
        aiReplyingSet.delete(friendIdForThisRequest);
        
        if (friendIdForThisRequest === currentChatFriendId) {
            const chatTitle = friend.isGroup ? `${friend.name} (${friend.members.length})` : (friend.remark || friend.name);
            document.getElementById('chatTitle').textContent = chatTitle;
            document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
        }

        updateFriendList(); 
    }
}

// 【【【这是一个全新的工具函数，请把它粘贴到<script>的末尾】】】
/**
 * 将ISO格式的时间字符串转换为AI可读的格式
 * @param {string} isoString - new Date().toISOString() 生成的时间字符串
 * @returns {string} 格式如 "YYYY-MM-DD HH:MM" 的字符串
 */
