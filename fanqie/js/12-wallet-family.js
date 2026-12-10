function openPaymentPasswordModal() {
    document.getElementById('newPaymentPassword').value = '';
    document.getElementById('paymentPasswordModal').classList.add('show');
}

function closePaymentPasswordModal() {
    document.getElementById('paymentPasswordModal').classList.remove('show');
}

async function savePaymentPassword() {
    const pass = document.getElementById('newPaymentPassword').value;
    if (!pass || pass.length !== 6 || isNaN(pass)) {
        return showAlert('请输入6位数字密码');
    }
    
    // 保存到 userProfile
    userProfile.paymentPassword = pass;
    await saveData();
    
    document.getElementById('paymentPasswordStatus').textContent = '已设置';
    closePaymentPasswordModal();
    showAlert('支付密码设置成功');
}

// 2. 亲属卡逻辑
function openFamilyCard() {
    setActivePage('familyCardScreen');
    renderFamilyCards();
}

function backToWallet() {
    setActivePage('walletScreen');
    updateWalletDisplay(); // 刷新余额
    
    // 刷新密码状态显示
    const status = userProfile.paymentPassword ? '已设置' : '未设置';
    document.getElementById('paymentPasswordStatus').innerHTML = `${status} <i class="ri-arrow-right-s-line"></i>`;
}

// 1. 渲染亲属卡列表 (更新点击事件)
function renderFamilyCards() {
    const container = document.getElementById('familyCardList');
    container.innerHTML = '';

    if (userProfile.enableFcMessages === undefined) userProfile.enableFcMessages = true;
    document.getElementById('fcMessageToggle').checked = userProfile.enableFcMessages;

    const cards = userProfile.receivedFamilyCards || [];

    if (cards.length === 0) {
        container.innerHTML = '<div style="text-align:center; padding:40px; color:#999;">暂无收到的亲属卡</div>';
        return;
    }

    cards.forEach(card => {
        const html = `
        <!-- 点击跳转到详情页 -->
        <div class="family-card-item" onclick="openFamilyCardDetail('${card.id}')" style="cursor: pointer;">
            <div class="fc-header">
                <div class="fc-icon"><i class="ri-gift-2-line"></i></div>
                <span class="fc-giver">来自：${card.from}</span>
            </div>
            <div class="fc-body">
                <div class="fc-label">本月剩余额度</div>
                <div class="fc-amount">¥ ${parseFloat(card.limit).toFixed(2)}</div>
                <div style="font-size: 10px; opacity: 0.5; margin-top: 8px; text-align: right; border-top: 1px solid rgba(255,255,255,0.2); padding-top: 5px;">
                    查看留言 <i class="ri-arrow-right-s-line"></i>
                </div>
            </div>
        </div>`;
        container.insertAdjacentHTML('beforeend', html);
    });
}

// 3. 核心：账单明细逻辑
function openBillDetail() {
    setActivePage('billDetailScreen');
    const transactions = generateTransactionsFromChat();
    renderBillList(transactions);
}

function generateTransactionsFromChat() {
    let allTransactions = [];

    // 1. 遍历聊天记录
    for (const friendId in chatHistories) {
        const history = chatHistories[friendId];
        const friend = friends.find(f => f.id === friendId);
        const friendName = friend ? (friend.remark || friend.name) : '未知好友';
        const friendAvatar = friend ? (friend.avatarImage || '') : '';

        history.forEach(msg => {
            // 我发起的转账 (支出)
            if (msg.type === 'sent' && msg.contentType === 'transfer_request') {
                try {
                    const data = JSON.parse(msg.content);
                    allTransactions.push({
                        type: 'expense',
                        title: `转账-转给${friendName}`,
                        amount: parseFloat(data.amount),
                        time: new Date(msg.timestamp),
                        avatar: friendAvatar
                    });
                } catch(e) {}
            }
            
            // 我收到的转账 (收入)
            if (msg.type === 'received' && msg.contentType === 'transfer_request') {
                 // 逻辑略...如果不涉及AI给你转账，这里通常为空
            }

            // 【核心修改】AI 退回的转账 (视为收入/退款)
            // 条件：收到消息 + 类型是transfer_accepted + 状态是returned
            if (msg.type === 'received' && msg.contentType === 'transfer_accepted' && msg.transfer_status === 'returned') {
                try {
                    const data = JSON.parse(msg.content);
                    allTransactions.push({
                        type: 'income',
                        title: `转账退款-来自${friendName}`,
                        amount: parseFloat(data.amount),
                        time: new Date(msg.timestamp),
                        avatar: friendAvatar
                    });
                } catch(e) {}
            }

            // 发出的红包 (支出)
             if (msg.type === 'sent' && msg.contentType === 'group_red_envelope') {
                try {
                    const data = JSON.parse(msg.content);
                    allTransactions.push({
                        type: 'expense',
                        title: `QQ红包-发给${friendName}`,
                        amount: parseFloat(data.totalAmount),
                        time: new Date(msg.timestamp),
                        avatar: friendAvatar
                    });
                } catch(e) {}
            }
        });
    }

    // 2. 合并额外的账单记录
    if (userProfile.extraBillRecords) {
        userProfile.extraBillRecords.forEach(record => {
            allTransactions.push({
                type: record.type,
                title: record.title,
                amount: parseFloat(record.amount),
                time: new Date(record.time),
                avatar: record.avatar,
                method: record.method
            });
        });
    }

    // 3. 按时间倒序排列
    allTransactions.sort((a, b) => b.time - a.time);
    
    return allTransactions;
}

// 更新账单列表渲染函数 (移除了头部统计信息的插入)
function renderBillList(transactions) {
    const container = document.getElementById('billListContainer');
    container.innerHTML = '';

    if (transactions.length === 0) {
        container.innerHTML = '<div style="text-align:center; padding:80px 0; color:#999; font-size:14px;">暂无账单明细</div>';
        return;
    }

    // 按月份分组
    const monthlyStats = {};
    // 预处理逻辑不变...
    transactions.forEach(t => {
        const mStr = `${t.time.getFullYear()}年${t.time.getMonth() + 1}月`;
        if (!monthlyStats[mStr]) monthlyStats[mStr] = { items: [] };
        monthlyStats[mStr].items.push(t);
    });

    // 渲染
    for (const mStr in monthlyStats) {
        const data = monthlyStats[mStr];
        
        // 【修改】只渲染月份标题，不再计算和显示具体的收支总额
        const headerHtml = `
            <div class="bill-month-header">
                <span>${mStr}</span>
            </div>`;
        
        container.insertAdjacentHTML('beforeend', headerHtml);
        
        // 插入条目
        data.items.forEach(item => {
            const timeStr = `${item.time.getDate()}日 ${item.time.getHours().toString().padStart(2,'0')}:${item.time.getMinutes().toString().padStart(2,'0')}`;
            const isIncome = item.type === 'income';
            const amountClass = isIncome ? 'bill-amount income' : 'bill-amount expense';
            const sign = isIncome ? '+' : '-';
            
            // 简单的图标逻辑
            let avatarStyle = `background-image: url('https://via.placeholder.com/40/000000/ffffff?text=支')`;
            if (item.avatar) {
                 avatarStyle = `background-image: url('${item.avatar}')`;
            } else if (item.title.includes('QQ红包')) {
                 avatarStyle = `background-color: #fa9d3b; background-image: none; display:flex; align-items:center; justify-content:center; color:white; font-size:12px;`;
                 // 这里可以用图标代替
            }

            // 如果是红包，特殊处理一下图标显示 (可选)
            let iconHtml = '';
            if (!item.avatar && item.title.includes('红包')) {
                 iconHtml = '<i class="ri-red-packet-fill" style="font-size:20px;"></i>';
            }

            const html = `
                <div class="bill-item">
                    <div class="bill-avatar" style="${avatarStyle}">${iconHtml}</div>
                    <div class="bill-info">
                        <div class="bill-title">${item.title}</div>
                        <div class="bill-time">${timeStr}</div>
                    </div>
                    <div class="${amountClass}">${sign}${item.amount.toFixed(2)}</div>
                </div>
            `;
            container.insertAdjacentHTML('beforeend', html);
        });
    }
}

async function claimFamilyCard(messageId, limit, senderName) {
    const history = chatHistories[currentChatFriendId];
    const msg = history.find(m => m.id === messageId);
    
    if (!msg || msg.isClaimed) return; // 防止重复领取

    // 1. 标记消息为已领取并保存
    msg.isClaimed = true;
    
    // 2. 确保数组存在
    if (!userProfile.receivedFamilyCards) {
        userProfile.receivedFamilyCards = [];
    }

    // --- 核心修改：检查是否已有来自该发送者的亲属卡 ---
    const existingCard = userProfile.receivedFamilyCards.find(card => card.from === senderName);

    if (existingCard) {
        // 情况 A: 已经有了，直接把金额叠加到原有额度上
        // 注意：要用 parseFloat 确保是数字相加，而不是字符串拼接
        existingCard.limit = parseFloat(existingCard.limit) + parseFloat(limit);
    } else {
        // 情况 B: 还没有，创建一个新的卡片存进去
        userProfile.receivedFamilyCards.push({
            id: generateUniqueId(),
            from: senderName,
            limit: parseFloat(limit), // 确保存入的是数字
            timestamp: new Date().toISOString()
        });
    }
    // ------------------------------------------------

    // 3. 发送系统提示消息
    const systemMsg = `你领取了 ${senderName} 的亲属卡`;
    await addSystemMessage(systemMsg);

    // 4. 刷新界面 (让聊天框里的卡片变灰)
    refreshChatView();
    
    // 5. 保存所有数据 (消息状态 + 钱包数据)
    await saveData();
}


// [修改版] 启动支付流程 (支持免密)
function startPaymentProcess(type, amount, params) {
    // 1. 初始化交易数据
    pendingTransaction = { type, amount, params, method: 'balance', cardId: null }; 
    inputPassword = [];
    
    // 2. 【核心修改】检查是否开启了免密支付
    if (userProfile.passwordFreePayment) {
        // 如果开启了，直接检查余额并执行交易，跳过弹窗
        completeTransaction();
        return;
    }

    // 3. 如果没开启免密，且没设置密码，提示设置
    if (!userProfile.paymentPassword) {
        showAlert('请先在钱包中设置支付密码');
        return;
    }
    
    // 4. 更新UI标题 (原逻辑)
    const payTitleEl = document.getElementById('payTargetName');
    
    if (type === 'fanqie_gift') {
        const author = friends.find(f => f.id === params.authorId);
        const authorName = author ? (author.remark || author.name) : '作者';
        payTitleEl.textContent = `打赏${authorName}：${params.giftName}`;
    } else if (type === 'fanqie_egg') {
        payTitleEl.textContent = `砸场子：${params.giftName}`;
    } else if (type === 'fanqie_urge') {
        const book = fanqie_bookshelf.find(b => b.id === params.bookId);
        const bookTitle = book ? book.title : '小说';
        payTitleEl.textContent = `催更《${bookTitle}》(${params.chapterCount}章)`;
    } else if (type === 'transfer') {
        const friend = friends.find(f => f.id === currentChatFriendId);
        payTitleEl.textContent = `向 ${friend ? (friend.remark || friend.name) : '群聊'} 转账`;
    } else if (type === 'redEnvelope') {
        payTitleEl.textContent = `发群红包`;
    } else if (type === 'store_checkout') {
        // 增加购物标题适配
        payTitleEl.textContent = `购买商品`;
    } else {
        payTitleEl.textContent = `支付交易`;
    }

    document.getElementById('payDisplayAmount').textContent = `¥ ${amount.toFixed(2)}`;
    updatePayMethodUI();
    updatePwdDots();
    
    // 显示弹窗
    document.getElementById('paymentInputModal').classList.add('show');
}

// 2. 键盘点击事件
function pressPayKey(key) {
    if (key === 'del') {
        inputPassword.pop();
    } else if (inputPassword.length < 6) {
        inputPassword.push(key);
    }
    updatePwdDots();

    // 密码输满6位，自动提交
    
    if (inputPassword.length === 6) {
        setTimeout(verifyPaymentPassword, 100);
    }
}

// 更新密码点显示
function updatePwdDots() {
    for (let i = 1; i <= 6; i++) {
        const dot = document.getElementById(`pwd-${i}`);
        if (i <= inputPassword.length) dot.classList.add('filled');
        else dot.classList.remove('filled');
    }
}

// [修改版] 仅负责验证密码，验证通过后调用执行函数
async function verifyPaymentPassword() {
    const enteredPwd = inputPassword.join('');
    if (enteredPwd !== userProfile.paymentPassword) {
        showToast('密码错误，请重试');
        inputPassword = [];
        updatePwdDots();
        return;
    }
    
    // 密码正确，执行交易
    await completeTransaction();
}

// [新增] 核心交易执行函数 (独立出来，供免密支付调用)
async function completeTransaction() {
    const amount = pendingTransaction.amount;
    const params = pendingTransaction.params || {};

    // --- 1. 余额/额度 检查与扣款 ---
    if (pendingTransaction.method === 'balance') {
        if (userProfile.balance < amount) {
            // 如果是免密支付，因为没有弹窗，所以直接弹Alert
            if (userProfile.passwordFreePayment) {
                showAlert('支付失败：余额不足！');
            } else {
                alert('余额不足！'); 
                inputPassword = []; 
                updatePwdDots(); 
            }
            return;
        }
        userProfile.balance -= amount;
    } else {
        // 使用亲属卡扣款
        const card = (userProfile.receivedFamilyCards || []).find(c => c.id === pendingTransaction.cardId);
        if (!card || card.limit < amount) {
            if (userProfile.passwordFreePayment) {
                showAlert('支付失败：亲属卡余额不足！');
            } else {
                alert('亲属卡余额不足！'); 
                inputPassword = []; 
                updatePwdDots();
            }
            return;
        }
        card.limit -= amount; 
        
        // 亲属卡通知逻辑
        let fcTargetName = "未知消费";
        if (pendingTransaction.type === 'store_checkout') fcTargetName = `购买了 ${params.itemNames || '商品'}`;
        else if (pendingTransaction.type === 'fanqie_gift') fcTargetName = `给小说作者打赏-${params.giftName}`;
        else if (pendingTransaction.type === 'fanqie_egg') fcTargetName = `给烂文作者投掷-${params.giftName}`;
        else if (pendingTransaction.type === 'fanqie_urge') fcTargetName = `催更小说`;
        else if (pendingTransaction.type === 'transfer') fcTargetName = `转账`;
        else if (pendingTransaction.type === 'redEnvelope') fcTargetName = `发红包`;

        const cardGiver = friends.find(f => f.name === card.from || f.remark === card.from);
        if (cardGiver) {
            broadcastAiActivity('family_card_expense', {
                amount: amount.toFixed(2),
                target: fcTargetName
            }, cardGiver.id);
        }
        if (userProfile.enableFcMessages) {
            generateFamilyCardReaction(card, amount, fcTargetName);
        }
    }

    // --- 2. 准备账单描述 ---
    let billTitle = "消费";
    let billAvatar = ""; 

    if (pendingTransaction.type === 'store_checkout') {
        const names = params.itemNames || '商品';
        billTitle = `购物-${names}`; 
        billAvatar = 'https://cdn-icons-png.flaticon.com/512/1170/1170678.png'; 
    } else if (pendingTransaction.type === 'fanqie_gift') {
        billTitle = `番茄小说打赏-${params.giftName}`;
        billAvatar = params.giftImg;
    } else if (pendingTransaction.type === 'fanqie_egg') {
        billTitle = `番茄小说砸场-${params.giftName}`;
        billAvatar = params.giftImg;
    } else if (pendingTransaction.type === 'fanqie_urge') {
        const book = fanqie_bookshelf.find(b => b.id === params.bookId);
        const title = book ? book.title : '小说';
        billTitle = `番茄小说催更-${title}`;
        billAvatar = 'https://cdn-icons-png.flaticon.com/512/3330/3330314.png'; 
    } else if (pendingTransaction.type === 'transfer') {
        const friend = friends.find(f => f.id === currentChatFriendId);
        const name = friend ? friend.name : "他人";
        billTitle = `转账-给${name}`;
    } else if (pendingTransaction.type === 'redEnvelope') {
        billTitle = `QQ红包`;
    }

    // --- 3. 保存账单记录 ---
    if (!userProfile.extraBillRecords) userProfile.extraBillRecords = [];
    if (pendingTransaction.type !== 'transfer' && pendingTransaction.type !== 'redEnvelope') {
        userProfile.extraBillRecords.push({
            type: 'expense',
            title: billTitle,
            amount: amount,
            time: new Date().toISOString(),
            avatar: billAvatar,
            method: pendingTransaction.method
        });
    }

    // --- 4. 关闭弹窗 (如果是开启了免密，这一步其实是多余的但无害) ---
    closePaymentModal();

    // --- 5. 执行具体业务逻辑 ---
    if (pendingTransaction.type === 'store_checkout') {
        const purchasedItems = storeCartItems.filter(i => i.selected);
        purchasedItems.forEach(item => {
            storePendingShipmentItems.push({
                id: item.id, title: item.title, price: item.price, img: item.img, count: item.count, orderTime: new Date().toISOString()
            });
            collectedItems.push({
                id: generateUniqueId(), title: item.title, price: item.price, img: item.img, collectedDate: new Date().toLocaleDateString('zh-CN'), payerName: '我'
            });
        });
        storeCartItems = storeCartItems.filter(i => !i.selected);
        renderStoreCartPage();
        showToast(`支付成功！已购买 ${purchasedItems.length} 件商品`);
    }
    
    else if (pendingTransaction.type === 'fanqie_gift') {
        const { giftName, giftImg, authorId } = params;
        if (authorId) {
            const author = friends.find(f => f.id === authorId);
            if (author) author.balance = (author.balance || 0) + amount;
        }
        playGiftAnimation(giftImg);
        showToast(`成功送出 ${giftName}！`);
    } 
    else if (pendingTransaction.type === 'fanqie_egg') {
        const { giftName, giftImg } = params;
        playGiftAnimation(giftImg);
        showToast(`成功投掷 ${giftName}！`);
    } 
    else if (pendingTransaction.type === 'fanqie_urge') {
        const { bookId, chapterCount, plotDirection } = params;
        executeFanqieUrgeGeneration(bookId, chapterCount, plotDirection);
    }
    else if (pendingTransaction.type === 'transfer') {
        executeTransferSend();
    } 
    else if (pendingTransaction.type === 'redEnvelope') {
        executeRedEnvelopeSend();
    }
    
    await saveData(); 
}

function closePaymentModal() {
    document.getElementById('paymentInputModal').classList.remove('show');
}

function openPaymentMethodSelect() {
    const list = document.getElementById('paymentMethodList');
    list.innerHTML = '';

    // 【核心修改】定义黑白风图标样式
    const iconStyle = 'background: #1a1a1a; color: #fff; border: 1px solid #333; display: flex; align-items: center; justify-content: center; font-size: 18px;';
    const checkIcon = '<i class="ri-check-line" style="color: #000; font-size: 20px; font-weight: bold;"></i>';

    // 选项1：零钱
    const balanceItem = document.createElement('div');
    balanceItem.className = 'friend-item';
    balanceItem.onclick = () => selectPaymentMethod('balance');
    balanceItem.innerHTML = `
        <div class="friend-avatar" style="${iconStyle}"><i class="ri-wallet-3-fill"></i></div>
        <div class="friend-info">
            <div class="friend-name">零钱</div>
            <div class="friend-message">余额: ¥${userProfile.balance.toFixed(2)}</div>
        </div>
        ${pendingTransaction.method === 'balance' ? checkIcon : ''}
    `;
    list.appendChild(balanceItem);

    // 选项2：亲属卡列表
    const cards = userProfile.receivedFamilyCards || [];
    cards.forEach(card => {
        const item = document.createElement('div');
        item.className = 'friend-item';
        item.onclick = () => selectPaymentMethod('family_card', card.id);
        const isSelected = pendingTransaction.method === 'family_card' && pendingTransaction.cardId === card.id;
        item.innerHTML = `
            <div class="friend-avatar" style="${iconStyle}"><i class="ri-gift-2-fill"></i></div>
            <div class="friend-info">
                <div class="friend-name">${card.from} 的亲属卡</div>
                <div class="friend-message">剩余: ¥${parseFloat(card.limit).toFixed(2)}</div>
            </div>
            ${isSelected ? checkIcon : ''}
        `;
        list.appendChild(item);
    });

    document.getElementById('paymentMethodModal').classList.add('show');
}

function selectPaymentMethod(method, cardId = null) {
    pendingTransaction.method = method;
    pendingTransaction.cardId = cardId;
    updatePayMethodUI();
    document.getElementById('paymentMethodModal').classList.remove('show');
}

function updatePayMethodUI() {
    const label = document.getElementById('currentPayMethodName');
    if (pendingTransaction.method === 'balance') {
        label.innerHTML = `<i class="ri-wallet-3-fill" style="color:#f2c353; margin-right:5px;"></i>零钱 (¥${userProfile.balance.toFixed(2)})`;
    } else {
        const card = (userProfile.receivedFamilyCards || []).find(c => c.id === pendingTransaction.cardId);
        if (card) {
            label.innerHTML = `<i class="ri-gift-2-fill" style="color:#fa9d3b; margin-right:5px;"></i>${card.from}的亲属卡`;
        }
    }
}

// 1. 保存开关设置
async function toggleFcMessageSetting() {
    userProfile.enableFcMessages = document.getElementById('fcMessageToggle').checked;
    await saveData();
}

// 生成留言并弹出精美弹窗 (AI 智能理解版)
async function generateFamilyCardReaction(card, amount, targetName) {
    const aiFriend = friends.find(f => f.name === card.from || f.remark === card.from);
    const settings = await dbManager.get('apiSettings', 'settings');
    
    if (!aiFriend || !settings || !settings.apiKey) return;

    // --- 【核心新增】根据消费类型，注入场景解释 ---
    let contextNote = "";
    
    if (targetName.includes("给小说作者打赏")) {
        contextNote = `
        【特殊场景说明】：用户正在阅读番茄小说小说，因为觉得写得很好，所以用你的卡给小说作者打赏了礼物。
        【你的反应方向建议】：
        - 可以是**宠溺**：“喜欢的作者就要支持，不够我再转你。”
        - 可以是**吃醋**（如果人设符合）：“哼，对别的作者这么大方？”
        - 可以是**好奇**：“什么小说这么好看？推给我看看。”
        `;
    } else if (targetName.includes("给烂文作者投掷") || targetName.includes("砸场子")) {
        contextNote = `
        【特殊场景说明】：用户正在阅读番茄小说小说，因为觉得写得太烂/太虐/太气人，所以用你的卡买了道具（臭鸡蛋/刀片等）去砸作者场子。
        【你的反应方向建议】：
        - 可以是**同仇敌忾**：“谁写的烂文把你气成这样？多砸点！”
        - 可以是**安慰**：“别气了别气了，为这种人生气不值得。”
        - 可以是**调侃**：“看来这作者真把你惹毛了哈哈。”
        `;
    }

    const prompt = `
    【场景】: 你给用户 "${userProfile.name}" 开通了亲属卡。用户刚刚使用了你的卡消费了 ${amount.toFixed(2)} 元。
    【消费项目】: "${targetName}"
    ${contextNote}
    
    【你的人设】: ${aiFriend.role}
    
    【你的任务】:
    看到这条扣款通知，你会想对用户说什么？
    - 必须要符合你的人设。
    - 字数限制: 30字以内。
    - 只要内容，不要引号。`;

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
        const data = await response.json();
        const content = data.choices[0].message.content.trim();

        // 1. 保存数据
        if (!card.messages) card.messages = [];
        const newMsg = {
            content: content,
            amount: amount,
            target: targetName,
            time: new Date().toISOString()
        };
        card.messages.unshift(newMsg);
        await saveData();

        // 2. 弹出弹窗
        showFcReactionModal(aiFriend, amount, content);

    } catch (e) {
        console.error("生成亲属卡留言失败", e);
    }
}

// 显示弹窗的辅助函数
function showFcReactionModal(friend, amount, content) {
    const modal = document.getElementById('fcReactionModal');
    const avatarEl = document.getElementById('fcReactionAvatar');
    const nameEl = document.getElementById('fcReactionName');
    const metaEl = document.getElementById('fcReactionMeta');
    const textEl = document.getElementById('fcReactionText');

    // 设置头像
    if (friend.avatarImage) {
        avatarEl.style.backgroundImage = `url('${friend.avatarImage}')`;
        avatarEl.textContent = '';
    } else {
        avatarEl.style.backgroundImage = '';
        avatarEl.textContent = friend.avatar || friend.name[0];
        avatarEl.style.display = 'flex';
        avatarEl.style.alignItems = 'center';
        avatarEl.style.justifyContent = 'center';
        avatarEl.style.color = '#fff';
        avatarEl.style.fontSize = '24px';
    }

    // 设置文本
    nameEl.textContent = friend.remark || friend.name;
    metaEl.textContent = `消费 ¥${parseFloat(amount).toFixed(2)}`;
    textEl.textContent = content;

    // 显示
    modal.classList.add('show');
}

// 3. 查看留言历史
function openFamilyCardMessages(cardId) {
    // 在 userProfile.receivedFamilyCards 里找到这张卡
    const card = (userProfile.receivedFamilyCards || []).find(c => c.id === cardId);
    if (!card) return;

    document.getElementById('fcMsgTitle').textContent = `来自 ${card.from} 的留言`;
    const list = document.getElementById('fcMsgList');
    list.innerHTML = '';

    if (!card.messages || card.messages.length === 0) {
        list.innerHTML = '<div style="text-align:center; padding:30px; color:#999;">暂无消费留言</div>';
    } else {
        card.messages.forEach(msg => {
            const timeStr = new Date(msg.time).toLocaleString('zh-CN', {month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit'});
            const item = document.createElement('div');
            // 复用 friend-item 样式，微调布局
            item.className = 'friend-item'; 
            item.style.alignItems = 'flex-start'; // 顶部对齐
            item.innerHTML = `
                <div style="flex:1;">
                    <div style="font-size:12px; color:#999; margin-bottom:4px;">
                        ${timeStr} · 支付给 ${msg.target} (¥${parseFloat(msg.amount).toFixed(2)})
                    </div>
                    <div style="font-size:15px; color:#333; line-height:1.5;">
                        “${msg.content}”
                    </div>
                </div>
            `;
            list.appendChild(item);
        });
    }
    document.getElementById('familyCardMsgModal').classList.add('show');
}

// 2. 打开亲属卡详情页
function openFamilyCardDetail(cardId) {
    const card = (userProfile.receivedFamilyCards || []).find(c => c.id === cardId);
    if (!card) return;

    // 切换页面
    setActivePage('familyCardDetailScreen');
    
    // 渲染页面内容
    renderFamilyCardDetail(card);
}

// 3. 渲染详情页内容 (设计核心)
function renderFamilyCardDetail(card) {
    // A. 渲染顶部卡片
    const headerContainer = document.getElementById('fcDetailHeader');
    headerContainer.innerHTML = `
        <div class="fc-detail-header-card">
            <div style="font-size: 14px; opacity: 0.8; margin-bottom: 5px;">亲属卡余额</div>
            <div style="font-size: 36px; font-weight: bold; font-family: -apple-system, sans-serif;">¥ ${parseFloat(card.limit).toFixed(2)}</div>
            <div style="margin-top: 20px; display: flex; align-items: center; font-size: 14px;">
                <i class="ri-user-smile-line" style="margin-right: 5px;"></i> 赠送人：${card.from}
            </div>
        </div>
        <div style="margin-top: 20px; font-size: 14px; font-weight: bold; color: #000; padding-left: 5px;">
            账单明细
        </div>
    `;

    // B. 渲染账单和留言列表
    const listContainer = document.getElementById('fcDetailList');
    listContainer.innerHTML = '';

    if (!card.messages || card.messages.length === 0) {
        listContainer.innerHTML = '<div style="text-align:center; padding:50px; color:#999; font-size:13px;">暂无消费记录</div>';
        return;
    }

    // 查找赠送人头像
    const friend = friends.find(f => f.name === card.from || f.remark === card.from);
    const avatarUrl = friend && friend.avatarImage 
        ? `background-image: url('${friend.avatarImage}')` 
        : `background-color: #000; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: bold;`;
    const avatarContent = friend && friend.avatarImage ? '' : (card.from[0] || '亲');

    card.messages.forEach(msg => {
        const dateObj = new Date(msg.time);
        const day = dateObj.getDate();
        const month = dateObj.getMonth() + 1;
        const timeStr = dateObj.toLocaleTimeString('zh-CN', {hour:'2-digit', minute:'2-digit'});

        const html = `
        <div class="fc-bill-item">
            <!-- 左侧日期 -->
            <div class="fc-bill-time">
                <span class="day">${day}</span>
                <span class="month">${month}月</span>
            </div>
            
            <!-- 右侧内容 -->
            <div class="fc-bill-content">
                <!-- 账单条 -->
                <div class="fc-bill-card">
                    <div>
                        <div class="fc-bill-title">支付给 ${msg.target}</div>
                        <div style="font-size: 11px; color: #999; margin-top: 2px;">${timeStr}</div>
                    </div>
                    <div class="fc-bill-amount">- ${parseFloat(msg.amount).toFixed(2)}</div>
                </div>

                <!-- AI 留言气泡 -->
                <div class="fc-message-box">
                    <div class="fc-message-avatar" style="${avatarUrl}">${avatarContent}</div>
                    <div class="fc-message-bubble">
                        ${msg.content}
                    </div>
                </div>
            </div>
        </div>`;
        listContainer.insertAdjacentHTML('beforeend', html);
    });
}

// 4. 返回函数
function backToFamilyCardList() {
    setActivePage('familyCardScreen');
}

function fanqieOpenCategorySelectModal() {
    const list = document.getElementById('fanqieCategoryList');
    list.innerHTML = '';
    
    // 1. 定义分类列表 (现在包含了 '推荐')
    const categories = ['推荐', '磕CP', '都市', '校园', '末世', 'ABO', '年代', '无限流', 'R18'];
    
    // 加入自定义板块
    if (fanqie_customTags && fanqie_customTags.length > 0) {
        categories.push(...fanqie_customTags);
    }

    // 2. 渲染成美观的标签
    categories.forEach(cat => {
        const tag = document.createElement('span');
        // 复用番茄小说App现有的标签样式类 'char-tag'
        tag.className = 'char-tag'; 
        
        // 如果是当前选中的，加个高亮样式
        if (fanqie_tempPublishCategory === cat) {
            tag.classList.add('selected');
        }
        
        tag.textContent = cat;
        tag.onclick = () => {
            // 点击即选中并关闭
            fanqie_tempPublishCategory = cat;
            const displayEl = document.getElementById('selected-publish-category');
            displayEl.textContent = cat;
            displayEl.style.color = '#333'; // 选好后文字变黑
            displayEl.style.fontWeight = '600';
            
            document.getElementById('fanqieCategorySelectModal').classList.remove('show');
        };
        
        list.appendChild(tag);
    });

    document.getElementById('fanqieCategorySelectModal').classList.add('show');
}

// --- 3. 渲染“我发布的”列表 ---
function renderMyPostsPage() {
    const container = document.getElementById('my-posts-list');
    if (!container) return;
    
    container.innerHTML = '';

// 【修改】直接读取永久存档，不再受板块刷新影响
    const myPosts = fanqie_postsByGenre['user_archive'] || [];

    // 按时间倒序
    myPosts.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));

    if (myPosts.length === 0) {
        container.innerHTML = '<div style="text-align:center; padding:50px; color:#999;">你还没有发布过作品</div>';
        return;
    }

    // 3. 渲染卡片
    myPosts.forEach(post => {
        const card = document.createElement('div');
        card.className = 'post-card';
        
        // 点击进入详情页 (复用现有的详情页逻辑，它会自动生成评论！)
        card.onclick = () => fanqieShowPostDetail(post.id);

        const tagsHTML = (post.tags || []).map(tag => `<span class="tag">#${tag}</span>`).join(' ');
        const timeStr = post.timestamp ? new Date(post.timestamp).toLocaleDateString() : '刚刚';
        
        card.innerHTML = `
            <div class="post-header">
                <div class="avatar" style="background-image: url('${post.author.avatarImage}'); background-size: cover;"></div>
                <div class="user-info">
                    <div class="username">${post.author.name}</div>
                    <div class="post-time"><i class="far fa-clock"></i> <span>${timeStr}</span></div>
                </div>
                <!-- 删除按钮 -->
                <div class="more-btn" onclick="deleteMyPost(event, '${post.id}')" style="font-size:14px; color:#ff4d4d;">
                    <i class="fas fa-trash-alt"></i>
                </div>
            </div>
            <div class="post-content">
                <div class="post-title">【${post.cpName || '原创'}】${post.title}</div>
                <div class="post-text" style="color:#666; font-size:13px; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;">
                    ${post.synopsis || post.fulltext.substring(0, 50)}
                </div>
                <div class="post-tags">${tagsHTML}</div>
            </div>
            <div class="post-actions">
                <div class="action-btn"><i class="far fa-heart"></i> <span>${Math.floor(Math.random() * 50)}</span></div>
                <div class="action-btn"><i class="far fa-comment"></i> <span>${post.comments ? post.comments.length : 0}</span></div>
                <div class="action-btn"><i class="far fa-star"></i> <span>${Math.floor(Math.random() * 20)}</span></div>
            </div>
        `;
        container.appendChild(card);
    });
}

// 4. [修复版] 删除我的帖子
async function deleteMyPost(event, postId) {
    event.stopPropagation(); // 阻止跳转详情
    
    // 使用 confirmModal 而不是原生 confirm，保持风格统一 (或者保留你原有的confirm逻辑)
    if (!confirm("确定要删除这篇作品吗？")) return;

    let found = false; // 标记是否找到并删除了帖子

    // 1. 先从“我的发布”永久存档中删除
    if (fanqie_postsByGenre['user_archive']) {
        const archiveIndex = fanqie_postsByGenre['user_archive'].findIndex(p => p.id === postId);
        if (archiveIndex > -1) {
            fanqie_postsByGenre['user_archive'].splice(archiveIndex, 1);
            found = true; // 【关键修复】只要在存档里找到了，就标记为找到
        }
    }

    // 2. 再遍历所有分类版块（推荐、都市等），把它从公开列表里也删掉
    for (const genre in fanqie_postsByGenre) {
        // 跳过 user_archive，因为上面已经处理过了
        if (genre === 'user_archive') continue;

        const list = fanqie_postsByGenre[genre];
        if (Array.isArray(list)) {
            const index = list.findIndex(p => p.id === postId);
            if (index > -1) {
                list.splice(index, 1);
                found = true; // 如果在公开版块找到了，也标记为true
            }
        }
    }

    if (found) {
        await saveData(); // 保存更改
        renderMyPostsPage(); // 刷新列表，帖子会消失
        showToast("删除成功"); // 提示成功
    } else {
        // 只有在存档和公开版块里都找不到ID时，才报错
        alert("未找到该帖子数据 (可能已被删除)");
    }
}

// 暂存当前操作的上下文

// --- 打开礼物弹窗 ---
function openFanqieGiftModal(postId, authorId) {
    currentGiftContext = { postId, authorId, type: 'gift' };
    selectedGiftItem = null;
    
    const container = document.getElementById('giftListContainer');
    container.innerHTML = fanqieGifts.map(item => `
        <div class="gift-item" onclick="selectGiftItem(this, '${item.id}')">
            <img src="${item.img}">
            <div class="gift-name">${item.name}</div>
            <div class="gift-price">¥ ${item.price}</div>
        </div>
    `).join('');
    
    document.getElementById('fanqieGiftModal').classList.add('show');
}

// --- 打开丢鸡蛋弹窗 ---
function openFanqieEggModal(postId) {
    currentGiftContext = { postId, authorId: null, type: 'egg' };
    selectedGiftItem = null;
    
    const container = document.getElementById('eggListContainer');
    container.innerHTML = fanqieEggs.map(item => `
        <div class="gift-item" onclick="selectGiftItem(this, '${item.id}')">
            <img src="${item.img}">
            <div class="gift-name">${item.name}</div>
            <div class="gift-price">¥ ${item.price}</div>
        </div>
    `).join('');
    
    document.getElementById('fanqieEggModal').classList.add('show');
}

// --- 选中礼物/道具 ---
function selectGiftItem(element, itemId) {
    // 移除所有选中状态
    document.querySelectorAll('.gift-item.selected').forEach(el => el.classList.remove('selected'));
    // 添加当前选中状态
    element.classList.add('selected');
    
    // 查找选中的数据对象
    const list = currentGiftContext.type === 'gift' ? fanqieGifts : fanqieEggs;
    selectedGiftItem = list.find(i => i.id === itemId);
}

// --- 关闭弹窗 ---
function closeFanqieGiftModal() { document.getElementById('fanqieGiftModal').classList.remove('show'); }
function closeFanqieEggModal() { document.getElementById('fanqieEggModal').classList.remove('show'); }

// --- 确认选择 (礼物) ---
function confirmFanqieGiftSelection() {
    if (!selectedGiftItem) return showAlert("请先选择一个礼物！");
    
    // 关闭选择弹窗
    closeFanqieGiftModal();
    
    // 调起支付流程
    // 这里的 'fanqie_gift' 是为了在 verifyPaymentPassword 里做特殊处理
    startPaymentProcess('fanqie_gift', selectedGiftItem.price, { 
        giftName: selectedGiftItem.name, 
        giftImg: selectedGiftItem.img,
        authorId: currentGiftContext.authorId
    });
}

// --- 确认选择 (鸡蛋) ---
function confirmFanqieEggSelection() {
    if (!selectedGiftItem) return showAlert("请先选择一个道具！");
    
    // 关闭选择弹窗
    closeFanqieEggModal();
    
    // 调起支付流程
    startPaymentProcess('fanqie_egg', selectedGiftItem.price, { 
        giftName: selectedGiftItem.name, 
        giftImg: selectedGiftItem.img 
    });
}

// --- 播放投掷动画 ---
function playGiftAnimation(imgUrl) {
    const overlay = document.getElementById('giftAnimationOverlay');
    overlay.innerHTML = `<img src="${imgUrl}" class="thrown-item">`;
    overlay.style.display = 'flex';
    
    // 动画时长1.5秒后自动隐藏
    setTimeout(() => {
        overlay.style.display = 'none';
        overlay.innerHTML = '';
    }, 1500);
}

/**
 * [新增] 实时更新催更价格显示
 */
function updateUrgePriceDisplay(count) {
    document.getElementById('chapter-count-value').textContent = count;
    // 单价 5 元
    const totalPrice = parseInt(count) * 5;
    document.getElementById('urgeTotalPrice').textContent = totalPrice.toFixed(2);
}

/**
 * [修复版] 发起催更支付流程
 * 修复了先关闭弹窗导致 bookId 丢失的问题
 */
function fanqiePayForUpdate() {
    // 1. 【关键】先获取并保存当前的 Book ID
    const targetBookId = fanqie_currentUrgingBookId; 
    
    if (!targetBookId) return;

    const count = parseInt(document.getElementById('chapter-count-slider').value, 10);
    const plot = document.getElementById('urgePlotInput').value.trim();
    const pricePerChapter = 5; 
    const totalAmount = count * pricePerChapter;

    // 2. 获取完数据后，再关闭弹窗 (这会清空全局变量 fanqie_currentUrgingBookId)
    fanqieCloseUrgeUpdateModal();

    // 3. 调起支付组件
    // 【关键】这里传入的是上面保存好的 targetBookId，而不是全局变量
    startPaymentProcess('fanqie_urge', totalAmount, {
        bookId: targetBookId, 
        chapterCount: count,
        plotDirection: plot
    });
}



function fanqieOpenShareModal(postId) {
    currentFanqieShareId = postId;
    const listContainer = document.getElementById('shareFriendList');
    listContainer.innerHTML = ''; 

    // 筛选非群聊好友
    friends.filter(f => !f.isGroup).forEach(friend => {
        const item = document.createElement('div');
        item.className = 'multi-select-item';
        item.innerHTML = `
            <input type="checkbox" id="dj-share-${friend.id}" value="${friend.id}">
            <label for="dj-share-${friend.id}">${friend.remark || friend.name}</label>
        `;
        listContainer.appendChild(item);
    });

    // 修改确认按钮的 onclick 事件，指向我们新的处理函数
    const confirmBtn = document.querySelector('#sharePostModal .modal-btn-confirm');
    confirmBtn.onclick = fanqieConfirmShare; 
    
    fanqieShowModal('sharePostModal');
}

// 2. 确认分享并发送黑白卡片
async function fanqieConfirmShare() {
    const selectedIds = [];
    document.querySelectorAll('#shareFriendList input:checked').forEach(cb => selectedIds.push(cb.value));

    if (selectedIds.length === 0) return showAlert('请选择好友');
    if (!currentFanqieShareId) return;

    // 获取书籍完整数据
    const book = fanqieFindBookById(currentFanqieShareId);
    if (!book) return showAlert('找不到文章数据');

    // A. 构建给用户看的：黑白卡片 HTML
    const cardHtml = `
        <div class="fanqie-share-card">
            <div class="fanqie-share-header">
                <div class="fanqie-share-avatar" style="background-image: url('${book.author.avatarImage || ''}'); background-color:#eee;">${book.author.avatarImage ? '' : book.author.name[0]}</div>
                <div class="fanqie-share-author">${book.author.name}</div>
            </div>
            <div class="fanqie-share-body">
                <div class="fanqie-share-title">【${book.cpName}】<br>${book.title}</div>
                <div class="fanqie-share-synopsis">${book.synopsis}</div>
            </div>
            <div class="fanqie-share-footer">番茄小说精选 · 阅读分享</div>
        </div>
    `;

    // B. 构建给AI看的：完整情报上下文
    // 提取评论精华（前10条）
    const commentsSummary = (book.comments || []).slice(0, 10).map(c => `${c.authorName}: ${c.content}`).join(' | ');
    
    const aiContext = `
【系统提示：用户向你分享了一篇番茄小说文，请阅读以下内容并以此为话题进行互动】
--- 文章信息 ---
标题：《${book.title}》
CP：${book.cpName}
作者：${book.author.name}
简介：${book.synopsis}
--- 正文内容 ---
${book.fulltext.substring(0, 2000)} ... (下略)
--- 精彩评论 ---
${commentsSummary || '暂无评论'}
---
(请根据你的人设发表读后感，或者评价这对CP，或者吐槽剧情。)
`;

    // C. 打包数据
    const messagePayload = JSON.stringify({
        displayHtml: cardHtml,       // 用户看这个
        fullContentForAI: aiContext // AI看这个
    });

    // D. 批量发送
    for (const friendId of selectedIds) {
        const msg = await saveChatMessage(friendId, 'sent', messagePayload, '', null, 'fanqie_share_card');
        // 如果当前正在该好友聊天窗口，立即上屏
        if (currentChatFriendId === friendId) {
            addMessageToDOM(msg, friends.find(f => f.id === friendId));
        }
    }

    fanqieHideModal('sharePostModal');
    showToast(`已分享给 ${selectedIds.length} 位好友`);
}

/**
 * [V10.1 截止时间修复版]
 */
function getRealPendingTurnCount(friendId) {
    const memories = characterMemories[friendId] || [];
    let lastSummaryTime = 0;

    if (memories.length > 0) {
        // 1. 依然按生成时间倒序排，找到最新生成的那个记忆
        const sortedMemories = [...memories].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        const latestMemory = sortedMemories[0];

        // 2. 【核心修改】读取它的覆盖截止时间
        // 如果是旧数据没有这个字段，才回退使用 timestamp
        lastSummaryTime = new Date(latestMemory.coveredUpTo || latestMemory.timestamp).getTime();
    }

    const history = chatHistories[friendId] || [];
    let realTurns = 0;
    let userHasSpoken = false;

    for (const msg of history) {
        if (msg.contentType === 'system_tip' || msg.contentType === 'transfer_accepted') continue;

        const msgTime = new Date(msg.timestamp).getTime();
        
        // 3. 只有比“截止时间”还晚的消息，才算作未总结
        if (msgTime <= lastSummaryTime) continue;

        if (msg.type === 'sent') {
            userHasSpoken = true;
        } else if (msg.type === 'received' && userHasSpoken) {
            realTurns++;
            userHasSpoken = false;
        }
    }
    
    return realTurns;
}

/**
 * 通过菜单触发拍一拍
 */
function triggerMenuPatPat() {
    // 确保当前有聊天对象
    if (currentChatFriendId) {
        // 调用你已有的拍一拍核心逻辑
        handlePatPat(currentChatFriendId);
        // 发送后关闭“+”号菜单，体验更流畅
        hideFunctionMenus();
    }
}

/**
 * [新增] 切换小红书自动发帖开关
 */
async function toggleXhsAutoPost() {
    xhsSettings.autoPostEnabled = document.getElementById('xhsAutoPostToggle').checked;
    await saveData();
    showAlert(`角色自动发帖功能已${xhsSettings.autoPostEnabled ? '开启' : '关闭'}！`);
}

/**
 * [新增] 尝试让指定角色根据聊天记录生成小红书帖子
 * @param {object} friend - 好友对象
 */
async function attemptAutoXhsPost(friend) {

if (friend.lastXhsRefMsgTime && friend.lastXhsRefMsgTime === friend.lastMessageTimestamp) {
        console.log(`[自动发帖] ${friend.name} 没有新的聊天记录，跳过发帖。`);
        return;
    }

    // 1. 基础检查：API配置、是否开启自动发帖
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey) return;
    
    // 2. 获取对应的用户人设和聊天记录
    const personaId = friend.activeUserPersonaId || 'default_user';
    const activePersona = userPersonas.find(p => p.id === personaId) || userProfile;
    
    // 获取最近的聊天记录作为灵感
    const history = chatHistories[friend.id] || [];
    if (history.length < 5) return; // 聊得太少不发
    
    const recentChat = history.slice(-20).map(m => 
        `${m.type === 'sent' ? activePersona.name : friend.name}: ${m.content}`
    ).join('\n');

    // 获取关注版块的世界观
    const worldviewId = xhsSettings.followingWorldviewId;
    const worldview = worldviews.find(w => w.id === worldviewId) || worldviews[0];

    // 3. 构建 Prompt
    const prompt = `
【任务】: 你是角色"${friend.name}"。你正在浏览一个公开的社交小红书（类似Twitter/微博）。
你需要根据**最近你和用户"${activePersona.name}"的私聊内容**，发布一条**公开的**新帖子。

【人设信息】
- 你的身份: "${friend.name}"
- 你的性格: "${friend.role}"
- 用户的人设: "${activePersona.name}" (${activePersona.personality || '普通人'})
- 当前世界观: ${worldview.description}

【灵感来源 (最近私聊)】
${recentChat}

【创作要求】
1.  **【公开分享】**: 这不是私聊，是发给所有人看的。内容要将私聊中的感悟、吐槽、心情或趣事转化为**公开话题**。
2.  **【拒绝OOC】**: 语气、用词必须严格符合你的人设。
3.  **【含蓄提及】**: 如果内容涉及用户，可以用“有个朋友”、“某人”代指，或者根据亲密程度直接艾特(虽然后台逻辑不需要真艾特)。
4.  **【网感】**: 像真实的社交动态一样，简短有力，或者带有情绪感染力。

【输出格式】
回复必须是一个纯净的JSON对象：
{
  "content": "帖子正文内容（支持换行\\n）",
  "htmlModule": null (或者一个简单的HTML交互代码，如投票/卡片，可选)
}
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

        if (!response.ok) return;
        const data = await response.json();
        const contentStr = data.choices[0].message.content;
        const jsonMatch = contentStr.match(/\{[\s\S]*\}/);
        
        if (jsonMatch) {
            const postData = JSON.parse(jsonMatch[0]);
            
            // 4. 构建帖子对象
            const newPost = {
                id: `auto_post_${generateUniqueId()}`,
                content: postData.content,
                htmlModule: postData.htmlModule || null,
                authorName: friend.name,
                authorId: friend.id,
                section: 'following', // 归类到关注版块
                timestamp: new Date().toISOString(),
                comments: []
            };

            // 5. 保存数据
            const newId = await dbManager.set('xhsPosts', newPost);
            newPost.id = newId;
            
            // 插入到总表和关注列表的最前面
            xhsPosts.unshift(newPost);
            currentFollowingPosts.unshift(newPost);
            
            // 更新角色的最后发帖时间
            friend.lastXhsPostTimestamp = new Date().toISOString();
            broadcastAiActivity('ai_xhs', { content: postData.content }, friend.id);
            await saveData();

            // 6. UI 更新与提示
            // 如果当前正在看“关注”版块，立即刷新
            if (document.getElementById('xhsScreen').classList.contains('active') && currentXhsSubTab === 'following') {
                renderFollowingTimeline();
            }

            // 弹窗提示
            showAlert(` ${friend.name} 发布了新帖子！`);
            // 或者使用弹窗：
            // showAlert(`${friend.name} 根据刚才的聊天发布了一条新帖子！\n快去小红书“关注”版块看看吧。`);
        }
    } catch (e) {
        console.error("自动发帖失败:", e);
    }
}

// 1. 切换管理模式
function fanqieToggleChapterManageMode() {
    const list = document.getElementById('chapters-list');
    const bar = document.getElementById('chapterBatchBar');
    const icon = document.getElementById('chapterManageIcon');
    
    if (list.classList.contains('managing')) {
        // 退出管理模式
        list.classList.remove('managing');
        bar.classList.remove('show');
        icon.className = 'ri-list-settings-line'; // 变回设置图标
        selectedChapterIndices.clear();
        // 清除所有选中样式
        document.querySelectorAll('.chapter-item.selected').forEach(el => el.classList.remove('selected'));
    } else {
        // 进入管理模式
        list.classList.add('managing');
        bar.classList.add('show');
        icon.className = 'ri-check-line'; // 变成完成图标
    }
}

// 2. 选中/取消选中章节
function fanqieToggleChapterSelect(index) {
    const item = document.querySelector(`.chapter-item[data-index="${index}"]`);
    if (selectedChapterIndices.has(index)) {
        selectedChapterIndices.delete(index);
        item.classList.remove('selected');
    } else {
        selectedChapterIndices.add(index);
        item.classList.add('selected');
    }
}

// 3. 执行删除
async function fanqieDeleteSelectedChapters(bookId) {
    if (selectedChapterIndices.size === 0) return showAlert('请先选择要删除的章节');

    showConfirm(`确定删除这 ${selectedChapterIndices.size} 个章节吗？`, async (confirmed) => {
        if (!confirmed) return;

        const book = fanqie_bookshelf.find(b => b.id === bookId);
        if (!book) return;

        // --- 核心逻辑：过滤掉被选中的索引 ---
        // filter 的第二个参数 i 就是当前索引
        book.chapters = book.chapters.filter((_, i) => !selectedChapterIndices.has(i));

        await saveData();
        
        // 退出管理模式并刷新列表
        fanqieToggleChapterManageMode();
        fanqieShowNovelDetail(bookId); // 重新渲染详情页
        
        showAlert('章节已删除');
    });
}

/**
 * 打开“磕CP设定”弹窗
 */
function fanqieOpenCpRunModal() {
    const cpListContainer = document.getElementById('cpRunSelectContainer');
    const tropeListContainer = document.getElementById('cpRunTropeContainer');
    
    // 1. 渲染 CP 列表 (单选)
    cpListContainer.innerHTML = '';
    if (fanqie_MOCK_CPS.length === 0) {
        cpListContainer.innerHTML = '<span style="color:#999; font-size:12px;">暂无CP，请先创建</span>';
    } else {
        fanqie_MOCK_CPS.forEach(cp => {
            const tag = document.createElement('span');
            tag.className = 'char-tag';
            // 格式：左位 x 右位
            tag.textContent = `${cp.character.name} x ${cp.user.name}`;
            
            // 回显选中状态
            if (fanqie_cpRunConfig.cpId == cp.id) tag.classList.add('selected');
            
            tag.onclick = () => {
                // 单选逻辑：先清除所有选中，再选中当前
                cpListContainer.querySelectorAll('.char-tag').forEach(t => t.classList.remove('selected'));
                tag.classList.add('selected');
                // 临时存储ID，点击确定才生效，这里可以先存在dataset里或者直接用闭包变量
                cpListContainer.dataset.tempSelectedId = cp.id;
            };
            cpListContainer.appendChild(tag);
        });
    }

    // 2. 渲染 小说梗 列表 (逻辑与主页互通，单选)
    tropeListContainer.innerHTML = '';
    // 添加“无”选项
    const noneTag = document.createElement('span');
    noneTag.className = 'trope-tag';
    noneTag.textContent = '无';
    if (!fanqie_cpRunConfig.tropeId) noneTag.classList.add('selected');
    noneTag.onclick = () => {
        tropeListContainer.querySelectorAll('.trope-tag').forEach(t => t.classList.remove('selected'));
        noneTag.classList.add('selected');
        tropeListContainer.dataset.tempTropeId = 'none';
    };
    tropeListContainer.appendChild(noneTag);

    // 添加已有梗
    fanqie_tropes.forEach(trope => {
        const tag = document.createElement('span');
        tag.className = 'trope-tag';
        tag.textContent = trope.name;
        if (fanqie_cpRunConfig.tropeId === trope.id) tag.classList.add('selected');
        
        tag.onclick = () => {
            tropeListContainer.querySelectorAll('.trope-tag').forEach(t => t.classList.remove('selected'));
            tag.classList.add('selected');
            tropeListContainer.dataset.tempTropeId = trope.id;
        };
        tropeListContainer.appendChild(tag);
    });

    document.getElementById('cpRunSettingsModal').classList.add('show');
}

/**
 * 确认 CP 设定
 */
function fanqieConfirmCpRunSettings() {
    const cpListContainer = document.getElementById('cpRunSelectContainer');
    const tropeListContainer = document.getElementById('cpRunTropeContainer');

    const tempCpId = cpListContainer.dataset.tempSelectedId;
    const tempTropeId = tropeListContainer.dataset.tempTropeId;

    if (!tempCpId && !fanqie_cpRunConfig.cpId) {
        return alert("请至少选择一对CP！");
    }

    // 更新全局配置
    if (tempCpId) fanqie_cpRunConfig.cpId = tempCpId;
    if (tempTropeId) {
        fanqie_cpRunConfig.tropeId = tempTropeId === 'none' ? null : tempTropeId;
    }

    document.getElementById('cpRunSettingsModal').classList.remove('show');
    
    // 提示用户
    const cp = fanqie_MOCK_CPS.find(c => c.id == fanqie_cpRunConfig.cpId);
    const trope = fanqie_tropes.find(t => t.id === fanqie_cpRunConfig.tropeId);
    const tropeName = trope ? trope.name : "无";
    
    alert(`设定已更新！\n当前CP：${cp.character.name} x ${cp.user.name}\n当前梗：${tropeName}\n\n现在去主页刷新“磕CP”板块吧！`);
}

/**
 * [修改版] 独立的 CP 板块生成函数 (1500字加长版)
 */
async function generateFanqieCpFanfiction() {
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings.apiUrl || !settings.apiKey) throw new Error("请先配置API。");

    // 1. 获取当前配置的 CP
    if (!fanqie_cpRunConfig.cpId) {
        throw new Error("请先在“磕CP选择”页面设置要磕的CP！");
    }
    
    const cpData = fanqie_MOCK_CPS.find(c => c.id == fanqie_cpRunConfig.cpId);
    if (!cpData) throw new Error("选中的CP数据已丢失，请重新选择。");

    // 2. 获取小说梗
    let tropeContext = "无特定小说梗，请自由发挥，重点描写两人之间的张力。";
    if (fanqie_cpRunConfig.tropeId) {
        const trope = fanqie_tropes.find(t => t.id === fanqie_cpRunConfig.tropeId);
        if (trope) {
            tropeContext = `【指定小说梗】\n名称：${trope.name}\n内容：${trope.content}`;
        }
    }
    
    // 3. 准备篇数
    const count = fanqie_ficCount || 3;

    // 4. 构建 Prompt (加强字数要求)
    const prompt = `
【任务】: 你是一位番茄小说小说大手。请为以下这对CP创作 ${count} 篇不同风格的**长篇**番茄小说小说。

【CP档案】
- **左位 (攻/主动方)**: "${cpData.character.name}"
  - 人设/背景: ${cpData.character.bio}
- **右位 (受/被动方)**: "${cpData.user.name}"
  - 人设/背景: ${cpData.user.bio}

【创作要求】
1.  **【字数铁律 (Word Count)】**: 每一篇小说的正文(\`fulltext\`)字数**必须严格达到 1500字以上**。字数甚至可以更多。**严禁**写成几百字的剧情大纲。
2.  **【CP感铁律】**: 必须体现出两人独特的相处模式。左位通常更强势、主动或深情；右位通常更细腻、被动或傲娇（请根据具体人设灵活调整）。
3.  **【指定梗或者规则】**: ${tropeContext}
4.  **【多样性】**: ${count} 篇小说可以是不同的架空背景（如ABO、末世、职场、古代），或者同一背景下的不同片段。
5.  **【排雷】**: 简介中必须包含精准的排雷（如：甜文, 虐恋, 破镜重圆, 强强, 年下等）。

【输出格式】:
纯净的JSON数组 \`[]\`，包含 ${count} 个对象。
格式示例:
[
  {
    "title": "小说标题",
    "synopsis": "简介及排雷...",
    "fulltext": "（这里必须是1500字以上的正文，使用\\n换行...）",
    "author_words": "作者有话说...",
    "tags": ["标签1", "标签2"]
  }
]
`;

    // 5. 发送请求
    const response = await fetch(`${settings.apiUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            model: settings.modelName,
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.95
        })
    });

    if (!response.ok) throw new Error(`API请求失败: ${response.status}`);
    const data = await response.json();
    const jsonMatch = data.choices[0].message.content.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error("AI未返回有效的JSON数组。");
    
    const postsData = JSON.parse(jsonMatch[0]);

    // 6. 转换为 App 帖子格式
    return postsData.map(post => {
        const randomAvatar = passerbyAvatarUrls[Math.floor(Math.random() * passerbyAvatarUrls.length)];
        return {
            id: `fanqie_cp_${generateUniqueId()}`,
            // 作者随机生成一个路人甲
            author: { name: "磕学家_" + Math.floor(Math.random()*1000), avatarImage: randomAvatar },
            cpName: `${cpData.character.name} x ${cpData.user.name}`,
            title: post.title,
            synopsis: post.synopsis,
            fulltext: post.fulltext,
            author_words: post.author_words,
            tags: post.tags,
            timestamp: new Date().toISOString()
        };
    });
}

/**
 * [最终增强版] 触发模拟手机的悬浮气泡想法
 * 修复重点：强制 AI 引用屏幕上的具体细节，拒绝模棱两可的回复。
 */
async function triggerSimPhoneThought(event) {
    if(event) event.stopPropagation();

    const character = friends.find(f => f.id === currentSimPhoneCharacterId);
    if (!character) return;

    const bubble = document.getElementById('sim-phone-bubble');
    if (bubble.textContent === '正在思考中...') return;
    
    bubble.textContent = '正在思考中...';

    // 1. 基础上下文
    const personaId = character.activeUserPersonaId || 'default_user';
    const activePersona = userPersonas.find(p => p.id === personaId) || userProfile;
    
    // 2. 【核心】构建极度详细的场景描述
    let sceneContext = "";
    let currentScreenType = ""; // 用于告诉AI现在是列表还是详情
    
    const { level, app, data } = currentSimContext;

    if (level === 'home') {
        currentScreenType = "手机桌面";
        sceneContext = "用户正停留在你的手机桌面上，尚未点开任何APP。";
    } 
    else if (level === 'list') {
        currentScreenType = `【${app}】APP的列表页`;
        
        // --- 列表页判断开始 ---
        if (app === 'qq' && data && data.chats) {
            const userRemark = data.user_remark || activePersona.name;
            const otherNames = (data.chats || []).slice(0, 2).map(c => c.name).join('、');
            
            // 【修改点】明确告诉AI：置顶的那个备注就是用户
            sceneContext = `屏幕上显示了QQ聊天列表。
            **置顶的第一个对话框**：名字显示为“${userRemark}” (⚠️系统提示：这是你给用户"${activePersona.name}"起的备注，不是陌生人！)。
            **其他对话框**：还有 [${otherNames}] 等人。`;
        } else if (app === 'memo' && data && data.memos) {
            const titles = data.memos.map(m => `"${m.title}"`).join('、');
            sceneContext = `屏幕上列出了你的备忘录标题：${titles}。`;
        } else if (app === 'wallet' && data) {
            sceneContext = `屏幕上显示你的余额为 ¥${data.balance}。`;
            
        // 【修正点】：把你新增的音乐、设置、录音、视频放在这里（else 之前）
        } else if (app === 'sim_music' && data && data.songs) {
            const titles = data.songs.slice(0, 3).map(s => `《${s.title}》`).join('、');
            sceneContext = `用户正在浏览你的音乐歌单，屏幕上显示了 ${titles} 等歌曲。`;
        } else if (app === 'sim_settings' && data) {
            sceneContext = `用户正在检查你的“屏幕使用时间”，屏幕显示日均使用时长为：${data.daily_average}。`;
        } else if (app === 'sim_recorder') {
            sceneContext = `用户打开了你的录音机列表，正在查看你保存的录音文件。`;
        } else if (app === 'sim_videos') {
            sceneContext = `用户打开了你的视频中心，正在犹豫要看哪个平台（B站/抖音/MissAV）的观看记录。`;
            
        // 【修正点】：最后的 else 必须放在所有 if 的最后面作为兜底
        } else {
            sceneContext = `用户正在浏览 ${app} 的列表，还没有看具体内容。`;
        }
        
    } 
    else if (level === 'detail') {
        currentScreenType = `【${app}】APP的具体内容详情页`;
        
       
        if (app === 'qq') {
            let chatPartnerName = data.name;
            let identityClue = "";

            // 【修改点】通过ID判断：如果ID是 chat_with_user，说明是用户
            if (data.id === 'chat_with_user') {
                identityClue = `(⚠️系统提示：屏幕上显示的“${chatPartnerName}”就是用户"${activePersona.name}"。这是你给TA起的备注！不是别人！)`;
            } else {
                identityClue = `(这是一个你虚构的网友/朋友)`;
            }

            const lastMsgs = (data.messages || []).slice(-10).map(m => `${m.sender}说: "${m.content}"`).join(' | ');
            
            sceneContext = `用户点开了和【${chatPartnerName}】的聊天窗口！
            ${identityClue}
            **屏幕上显示的聊天记录**：
            ${lastMsgs}`;

     
        } else if (app === 'memo') {
            sceneContext = `用户打开了标题为【${data.title}】的备忘录。\n**正文内容写着**：\n"${data.content}"`;
        } else if (app === 'photos') {
            sceneContext = `用户点开了一张照片。\n**照片标题**：${data.title}\n**照片描述/背后的故事**：\n"${data.description}"`;
        } else if (app === 'browser') {
            sceneContext = `用户正在查看你的浏览历史：【${data.title}】。\n**网页内容摘要**：\n"${data.content}"`;
        } else if (app === 'shopping') {
            sceneContext = `用户正在查看你的购物订单。\n**商品名称**：${data.name}\n**价格**：${data.price}\n**你的购买备注/心理活动**：\n"${data.description}"`;
        } else if (app === 'xhs') {
            sceneContext = `用户正在看你在小红书发的一个帖子。\n**帖子标题**：${data.title}\n**帖子正文**："${data.content}"`;
        
        // 【修正点】：详情页的逻辑你原本是对的，这里保持格式整齐即可
        } else if (app === 'sim_recorder') {
            sceneContext = `用户正在播放你的一条录音。\n**录音标题/地点**：${data.location}\n**录音内容**：“${data.content}”\n**你录音时的内心想法**：${data.thought}`;
        } else if (app === 'sim_videos') {
            const videoList = (data.list || []).slice(0, 3).map(v => `[${v.title}]`).join('、');
            sceneContext = `用户正在翻看你在【${data.platform}】平台的观看历史。\n**屏幕上显示的视频**：${videoList}...\n(如果是MissAV，说明用户发现了你看过的小电影；如果是B站/抖音，说明用户在看你的兴趣爱好)`;
        }
    }

    // 3. 获取最近聊天记录 (维持人设)
    const recentChat = (chatHistories[character.id] || []).slice(-5).map(m => 
        `${m.type === 'sent' ? activePersona.name : character.name}: ${m.content}`
    ).join('\n');

    // 4. 构建 Prompt (加入强制引用指令)
    const prompt = `
【任务】：你就是角色 "${character.name}" (人设: ${character.role})。
现在，你的重要朋友/恋人 "${activePersona.name}" 正在翻看你的手机。你需要根据**Ta当前正在看的具体内容**，在内心产生一个想法（或者一句想对Ta说的话）。

【当前状态】
- 你的性格：${character.role}
- 你们的关系：${recentChat ? "基于最近聊天记录判断" : "普通朋友或未定"}
- 用户当前所在位置：${currentScreenType}

【【【核心情报：用户眼皮底下的具体内容 (重点阅读！！！)】】】
${sceneContext}

【【【反应生成铁律 (必须严格遵守)】】】
1.  **【细节证明铁律 (Evidence Rule)】**：你的回复**必须**包含屏幕内容中的至少一个**具体关键词、金额、人名或事件**。
    -   ❌ 错误示范：“你看到这个啦？真不好意思。” (太模糊，不知道在说啥)
    -   ✅ 正确示范 (看购物)：“**2000块**买个键盘确实有点贵...但手感很好嘛！” (提到了金额/物品)
    -   ✅ 正确示范 (看备忘录)：“啊！别看！那是写给**你是猪**的那篇...” (提到了标题或内容)
    -   ✅ 正确示范 (看照片)：“那天在**海边**确实很开心...” (提到了照片内容)
2.  **【解释/吐槽/掩饰】**：针对具体内容，给出一个符合你人设的反应。
    -   如果是秘密被发现 -> 慌张/掩饰。
    -   如果是买了贵东西 -> 解释/心虚。
    -   如果是关于Ta的内容 -> 害羞/深情。
3.  **简短有力**：30字以内，纯文本，不要引号。

请输出你的想法：`;

    try {
        const settings = await dbManager.get('apiSettings', 'settings');
        if (!settings || !settings.apiUrl || !settings.apiKey) {
            bubble.textContent = "请先配置API";
            return;
        }

        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: 1.0 
            })
        });

        if (!response.ok) throw new Error('API Error');
        const data = await response.json();
        const thought = data.choices[0].message.content.trim().replace(/^["“]|["”]$/g, '');

        bubble.textContent = thought;

    } catch (error) {
        console.error("生成想法失败:", error);
        bubble.textContent = "（...发呆中...）";
    }
}

// 拖拽逻辑
function initSimAvatarDrag() {
    const header = document.getElementById('sim-phone-header-container');
    const screen = document.querySelector('.sim-phone-screen'); // 限制在屏幕范围内
    
    let isDragging = false;
    let startX, startY, initialLeft, initialTop;

    const onStart = (e) => {
        // 只有在悬浮模式下才允许拖动
        if (!header.classList.contains('sim-floating-mode')) return;
        // 如果点击的是头像本身（为了触发思考），不启动拖拽，或者设置一个极小的移动阈值
        // 这里简单处理：如果是鼠标按下，允许拖动；点击事件由 onclick 处理
        
        isDragging = true;
        const clientX = e.type === 'touchstart' ? e.touches[0].clientX : e.clientX;
        const clientY = e.type === 'touchstart' ? e.touches[0].clientY : e.clientY;
        
        // 获取当前计算后的位置
        const rect = header.getBoundingClientRect();
        const screenRect = screen.getBoundingClientRect();
        
        // 计算相对于父容器（屏幕）的偏移
        startX = clientX;
        startY = clientY;
        
        // 将 right/bottom 定位转换为 left/top 以便拖拽计算
        initialLeft = header.offsetLeft;
        initialTop = header.offsetTop;
        
        // 清除 right 属性，改用 left 控制
        header.style.right = 'auto'; 
        header.style.left = `${initialLeft}px`;
        header.style.top = `${initialTop}px`;
        
        header.style.cursor = 'grabbing';
    };

    const onMove = (e) => {
        if (!isDragging) return;
        e.preventDefault(); // 防止滚动
        
        const clientX = e.type === 'touchmove' ? e.touches[0].clientX : e.clientX;
        const clientY = e.type === 'touchmove' ? e.touches[0].clientY : e.clientY;
        
        const dx = clientX - startX;
        const dy = clientY - startY;
        
        let newLeft = initialLeft + dx;
        let newTop = initialTop + dy;
        
        // 简单的边界限制 (屏幕宽高)
        const maxLeft = screen.clientWidth - header.offsetWidth * 0.7; // *0.7是因为scale了
        const maxTop = screen.clientHeight - header.offsetHeight * 0.7;
        
        newLeft = Math.max(0, Math.min(newLeft, maxLeft));
        newTop = Math.max(0, Math.min(newTop, maxTop));

        header.style.left = `${newLeft}px`;
        header.style.top = `${newTop}px`;
    };

    const onEnd = () => {
        isDragging = false;
        header.style.cursor = 'grab';
    };

    // 绑定事件
    // 既然 header 是动态生成的，建议在 renderSimulatedHomeScreen 里调用此函数
    // 或者使用事件委托（但拖拽用委托比较麻烦），这里直接绑定即可
    header.addEventListener('mousedown', onStart);
    header.addEventListener('touchstart', onStart, {passive: false});
    
    document.addEventListener('mousemove', onMove);
    document.addEventListener('touchmove', onMove, {passive: false});
    
    document.addEventListener('mouseup', onEnd);
    document.addEventListener('touchend', onEnd);
}

/**
 * [新增] 点击角色手机桌面空白处，触发壁纸上传
 */
function triggerSimGlobalWallpaperUpload(event) {
    // 1. 检查点击的是否是图标、头像或气泡等交互元素
    // 如果点击了这些东西，就不触发换壁纸
    if (event.target.closest('.sim-app-icon') || 
        event.target.closest('#sim-phone-header-container') ||
        event.target.closest('.sim-bubble')) {
        return;
    }

    // 2. 触发上传文件框
    document.getElementById('wallpaper-upload-input').click();
}

// ================= 商店App 逻辑开始 =================

// 2. 切换底部 Tab
function switchStoreTab(tabName, element) {
    // 样式切换
    document.querySelectorAll('.store-tab-item').forEach(t => t.classList.remove('active'));
    element.classList.add('active');

    // 页面切换
    document.querySelectorAll('.store-page-view').forEach(v => v.classList.remove('active'));
    
    if (tabName === 'home') {
        document.getElementById('storeHomeView').classList.add('active');
    } else if (tabName === 'cart') {
        document.getElementById('storeCartView').classList.add('active');
        renderStoreCartPage();
    } else if (tabName === 'me') {
        document.getElementById('storeMeView').classList.add('active');
        updateStoreProfile(); // 刷新个人信息
    }
}

// 【替换】切换首页分类 Tab (纯手动刷新版)
function switchStoreCategory(element, category) {
    // 1. 切换 UI 激活状态
    document.querySelectorAll('.store-cat-item').forEach(t => t.classList.remove('active'));
    element.classList.add('active');
    
    // 2. 更新当前分类变量
    currentStoreCategory = category;

    // 3. 立即清空当前列表
    const container = document.getElementById('storeGoodsList');
    container.innerHTML = ''; 

    // 4. 检查数据库里是否有数据
    if (productsData[category] && productsData[category].length > 0) {
        // A. 如果有数据 -> 直接显示
        renderStoreGoods(productsData[category]);
    } else {
        // B. 如果没数据 -> 显示空状态提示 (不再自动调用 refreshStoreGoods)
        container.innerHTML = `
            <div style="grid-column:1/-1; text-align:center; padding:60px 20px; color:#999;">
                <i class="ri-shopping-bag-3-line" style="font-size: 40px; margin-bottom: 10px; display:block; opacity: 0.5;"></i>
                <p>该板块暂无商品</p>
                <p style="font-size:12px; margin-top:5px;">请点击右上角刷新按钮进货</p>
            </div>
        `;
    }
}

// 【替换】调用AI生成商品数据 (增强版：多板块定制提示词)
async function refreshStoreGoods() {
    const btn = document.querySelector('.store-refresh-btn');
    const container = document.getElementById('storeGoodsList');
    
    if (btn.classList.contains('loading')) return;
    btn.classList.add('loading');
    
    // 显示加载动画
    container.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:40px; color:#999;">正在进货中...</div>';

    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiKey) {
        container.innerHTML = '<div style="grid-column:1/-1; text-align:center; color:red;">请先配置API</div>';
        btn.classList.remove('loading');
        return;
    }

    // --- 1. 根据板块定制提示词 ---
    let specificInstruction = "";
    
    switch (currentStoreCategory) {
        case '服饰':
            specificInstruction = `
            【板块要求】：这是时尚奢品板块。
            1. **品牌控制**：**请控制真实大牌（如香奈儿、Gucci）的数量在 2-3 个以内**。其余 70% 请生成**无品牌的高级定制款**、小众设计师品牌或极简风格单品。
            2. **品类多样性**：包含衣服、包包、鞋履、配饰（围巾/墨镜/首饰）。
            3. **描述重点**：不要堆砌品牌名，而是强调剪裁、面料（如羊绒、真丝）和设计美学。`;
            break;
            
        case '美妆':
            specificInstruction = `
            【板块要求】：这是高端美妆护肤板块。
            1. **品牌控制**：**知名大牌（如La Mer、TF）仅限 2-3 个**。其余请生成**小众沙龙香水**、**实验室护肤品牌**或**极简冷淡风彩妆**。
            2. **品类多样性**：口红、眼影、香水、精华、美容仪。
         
            3. **描述重点**：强调色号（如“烂番茄色”）、质地（如“丝绒哑光”）和功效。`;
            break;
            
        case '数码':
            specificInstruction = `
            【板块要求】：这是前沿科技板块。
            1. **品类多样性**：包含智能手机（如iPhone 17 Pro Max）、游戏主机（PS6）、单反相机（Leica）、降噪耳机、VR设备等。
            2. **描述重点**：强调参数、性能、未来感和极简设计。`;
            break;
            
        case '家具':
            specificInstruction = `
            【板块要求】：这是设计师家居板块。
            1. **品类多样性**：包含沙发、落地灯、艺术地毯、香薰蜡烛、人体工学椅等。
            2. **描述重点**：强调“包豪斯风格”、“北欧极简”、“中古风”等设计语言。`;
            break;
            
        case '出行':
            specificInstruction = `
            【板块要求】：这是高端旅行与娱乐票务板块。
            1. **品类多样性**：
               - **酒店**：五星级酒店房券、海景别墅、温泉度假村。
               - **景点**：迪士尼乐园门票、环球影城速通卡、故宫博物院特展。
               - **体验**：私人游艇出海、直升机观光、高端SPA体验券。
            2. **描述重点**：强调“奢华体验”、“不限日期”、“包含早餐/接送”等卖点。`;
            break;
            
        case '情趣':
            specificInstruction = `
            【板块要求】：这是成人私享/情趣生活板块。
            1. **大胆且艺术**：内容可以大胆、露骨，但要保持一定的审美和诱惑力，不要过于低俗恶心。
            2. **品类多样性**：
               - **服饰**：蕾丝透视睡衣、女仆装、JK制服、开档丝袜、乳胶紧身衣。
               - **玩具**：仿真阳具、遥控跳蛋、前列腺按摩器、震动棒。
               - **道具**：手铐、口球、项圈、皮鞭、蜡烛。
            3. **描述重点**：详细描写材质（如“液态硅胶”、“真皮”）、玩法和带来的感官刺激。`;
            break;
            
        case '外卖':
            specificInstruction = `【板块要求】：高端餐饮外送。包含轻食、咖啡、日料、甜点。`;
            break;
            
        default: // 推荐
            specificInstruction = `【板块要求】：全品类精选，混合展示当下最流行的好物。`;
            break;
    }

    // --- 2. 构建最终 Prompt ---
    const prompt = `
    【任务】：你是一个黑白极简风电商APP的后台数据生成器。请为【${currentStoreCategory}】板块生成10个商品数据。
    
    ${specificInstruction}

    【数据格式要求 (必须严格遵守)】：
    1. "title": **极简商品名**（12个汉字以内）。例如：“香奈儿菱格链条包”、“iPhone 17 Pro”。
    2. "price": 价格（纯数字，如 29999）。
    3. "sold": 已售数量（如 "500+"）。
    4. "desc": 一句话卖点（如 "专柜断货王", "极致体验"）。
    5. "img_detail": **商品外观详细描述**。请用中文详细描写它的样子、材质、颜色、形状。**这对于没有图片的商品至关重要，必须写得让人有画面感！**

    【输出格式】：纯净的JSON数组 \`[]\`，包含10个对象。
    `;

    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.85 // 稍微提高温度，增加多样性
            })
        });

        const data = await response.json();
        const jsonMatch = data.choices[0].message.content.match(/\[[\s\S]*\]/);
        
        if (!jsonMatch) throw new Error("AI返回格式错误");
        
        const goodsList = JSON.parse(jsonMatch[0]);

        // 1. 将新数据存入全局 productsData 对象 (实现板块独立存储)
        productsData[currentStoreCategory] = goodsList;
        
        // 2. 保存到数据库
        await saveData();
        
        // 3. 渲染
        renderStoreGoods(goodsList);
        showToast(`${currentStoreCategory} 已更新`);

    } catch (e) {
        console.error(e);
        // 如果出错，检查是否有旧数据可以回退显示
        if (productsData[currentStoreCategory]) {
             renderStoreGoods(productsData[currentStoreCategory]);
             showToast("刷新失败，显示旧数据");
        } else {
             container.innerHTML = '<div style="grid-column:1/-1; text-align:center; color:red;">进货失败，请重试</div>';
        }
    } finally {
        btn.classList.remove('loading');
    }
}

function renderStoreGoods(goods) {
    const container = document.getElementById('storeGoodsList');
    container.innerHTML = '';

    if (!goods || goods.length === 0) {
        container.innerHTML = '<div style="grid-column:1/-1; text-align:center; color:#999; padding:40px;">暂无商品，请刷新</div>';
        return;
    }

    goods.forEach(item => {
        const card = document.createElement('div');
        card.className = 'store-goods-card';
        
        // 占位图或真实图片
        const imgContent = item.img ? `<img src="${item.img}" style="width:100%; height:100%; object-fit:cover;">` : (item.img_detail || item.title);
        const imgHtml = `<div class="store-goods-img-placeholder">${imgContent}</div>`;

        card.innerHTML = `
            ${imgHtml}
            <div class="store-goods-info">
                <div class="store-goods-title">${item.title}</div>
                
                <!-- 修改点：描述和加号按钮放在一行 -->
                <div class="store-goods-desc-row">
                    <div class="store-goods-desc">${item.desc || '热卖中'}</div>
                    <!-- 加号按钮 -->
                    <div class="store-add-btn" onclick="addToStoreCart(event, '${item.title.replace(/'/g, "\\'")}', '${item.price}', '${item.img || ''}')">
                        <i class="ri-add-line"></i>
                    </div>
                </div>

                <div class="store-goods-price-row">
                    <span class="store-price-symbol">¥</span>
                    <span class="store-price-num">${item.price}</span>
                    <span class="store-sold-count">${item.sold || '100+'}人付款</span>
                </div>
            </div>
        `;
        
        // 点击卡片进入详情（保留原逻辑，防止和加号冲突）
        card.onclick = (e) => {
            // 如果点击的不是加号按钮，才显示详情toast
            if (!e.target.closest('.store-add-btn')) {
               showToast(`查看详情：${item.title}`);
            }
        };
        
        container.appendChild(card);
    });
}

// 6. 更新个人中心信息
function updateStoreProfile() {
    // 使用 OVOII 全局的 userProfile 数据
    if (userProfile) {
        document.getElementById('storeUserName').textContent = userProfile.name;
        const avatarEl = document.getElementById('storeUserAvatar');
        if (userProfile.avatarImage) {
            avatarEl.style.backgroundImage = `url('${userProfile.avatarImage}')`;
            avatarEl.textContent = '';
        } else {
            avatarEl.style.backgroundImage = '';
            avatarEl.style.backgroundColor = '#000';
            avatarEl.style.color = '#fff';
            avatarEl.style.display = 'flex';
            avatarEl.style.alignItems = 'center';
            avatarEl.style.justifyContent = 'center';
            avatarEl.textContent = userProfile.name[0];
        }
    }
}

// 7. 初始化调用 (第一次打开时)
function initStoreApp() {
    // 默认加载推荐
    switchStoreCategory(document.querySelector('.store-cat-item'), '推荐');
}
// ================= 商店App 逻辑结束 =================

// 1. 加入购物车功能
async function addToStoreCart(event, title, price, img) {
    event.stopPropagation(); // 阻止冒泡
    
    const newItem = {
        id: `cart_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        title: title,
        price: parseFloat(price),
        img: img,
        selected: false, // 默认不选中
        count: 1
    };
    
    storeCartItems.push(newItem);
    await saveData();
    
    // 飞入动画效果 (简单的 Toast 提示)
    showToast('已加入购物车');
    
    // 更新底部栏的数字（可选）
    updateCartTotal(); 
}

// 2. 渲染购物车界面 (仿图布局)
function renderStoreCartPage() {
    const container = document.getElementById('storeCartList');
    container.innerHTML = '';
    
    // 更新标题栏数量
    document.querySelector('#storeCartView .nav-title').textContent = `购物车 (${storeCartItems.length})`;

    if (storeCartItems.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 80px 20px; color: #999;">
                <i class="ri-shopping-cart-2-line" style="font-size: 48px; opacity: 0.3;"></i>
                <p style="margin-top:10px;">购物车空空如也</p>
                <button onclick="switchStoreTab('home', document.querySelector('.store-tab-item'))" style="margin-top:20px; padding:8px 20px; border:1px solid #000; background:fff; border-radius:20px;">去逛逛</button>
            </div>`;
        updateCartTotal();
        return;
    }

    storeCartItems.forEach(item => {
        const div = document.createElement('div');
        div.className = 'store-cart-item-v2';
        div.onclick = () => toggleCartItemSelect(item.id); // 点击整行都能选
        
        const imgHtml = item.img && item.img.startsWith('http') 
            ? `<img src="${item.img}" class="cart-item-img">`
            : `<div class="cart-item-img">${item.title.substring(0,2)}</div>`;

        div.innerHTML = `
            <div class="cart-select-circle ${item.selected ? 'selected' : ''}"></div>
            ${imgHtml}
            <div class="cart-item-info">
                <div class="cart-item-title">${item.title}</div>
                <div class="cart-item-tags">
                    <span class="cart-tag">极速发货</span>
                    <span class="cart-tag">退货包运费</span>
                </div>
                <div class="cart-item-bottom">
                    <span class="cart-item-price">${item.price.toFixed(2)}</span>
                    <span class="cart-item-count">x${item.count}</span>
                </div>
            </div>
        `;
        container.appendChild(div);
    });
    
    updateCartTotal();
}

// 3. 切换商品选中状态
function toggleCartItemSelect(itemId) {
    const item = storeCartItems.find(i => i.id === itemId);
    if (item) {
        item.selected = !item.selected;
        renderStoreCartPage(); // 重新渲染以更新 UI
    }
}

// 4. 计算总价并更新底部栏
function updateCartTotal() {
    const total = storeCartItems.reduce((sum, item) => item.selected ? sum + (item.price * item.count) : sum, 0);
    const selectedCount = storeCartItems.filter(i => i.selected).length;
    
    // 更新底部栏显示
    const footer = document.querySelector('.store-cart-footer');
    if (footer) {
        footer.querySelector('b').textContent = `¥${total.toFixed(2)}`;
        const checkoutBtn = footer.querySelector('.store-checkout-btn');
        checkoutBtn.textContent = `结算 (${selectedCount})`;
        
        // 绑定结算点击事件
        checkoutBtn.onclick = () => initiateStoreCheckout(total);
        
        // 全选按钮状态更新
        const allSelected = storeCartItems.length > 0 && storeCartItems.every(i => i.selected);
        const checkCircle = footer.querySelector('.store-check-circle');
        if(allSelected) checkCircle.classList.add('checked');
        else checkCircle.classList.remove('checked');
        
        // 绑定全选点击
        footer.querySelector('.store-check-circle').parentElement.onclick = () => {
            const newState = !allSelected;
            storeCartItems.forEach(i => i.selected = newState);
            renderStoreCartPage();
        };
    }
}

function initiateStoreCheckout(totalAmount) {
    if (totalAmount <= 0) {
        return showToast("请先选择商品");
    }
    
    // 1. 获取所有被选中的商品
    const selectedItems = storeCartItems.filter(i => i.selected);
    
    // 2. 提取商品标题并拼接 (例如: "iPhone 17, 薯片")
    // 如果名字太长，这里可以截取，但为了详细我们先全部拼接
    const itemNames = selectedItems.map(i => i.title).join('、');

    // 3. 传参：将 itemNames 放入 params 中
    startPaymentProcess('store_checkout', totalAmount, { 
        count: selectedItems.length,
        itemNames: itemNames // <--- 关键新增：传递商品名
    });
}

// --- 商店App 待发货功能逻辑 ---

// 3. 渲染“待发货”页面
function renderStorePendingShipmentPage() {
    const container = document.getElementById('storePendingShipmentList');
    container.innerHTML = '';

    if (storePendingShipmentItems.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 80px 20px; color: #999;">
                <i class="ri-box-3-line" style="font-size: 48px; opacity: 0.3;"></i>
                <p style="margin-top:10px;">暂时没有待发货的订单</p>
            </div>`;
        return;
    }

    // 按下单时间倒序排列
    storePendingShipmentItems.sort((a, b) => new Date(b.orderTime) - new Date(a.orderTime));

    storePendingShipmentItems.forEach(item => {
        const card = document.createElement('div');
        card.className = 'store-order-card';
        
        // 如果没有图片，用文字占位
        const imgHtml = (item.img && item.img.startsWith('http')) 
            ? `<img src="${item.img}" class="store-order-img">`
            : `<div class="store-order-img" style="display:flex;align-items:center;justify-content:center;font-size:10px;color:#ccc;">无图</div>`;

        // 计算总价
        const total = (parseFloat(item.price) * item.count).toFixed(2);

        card.innerHTML = `
            <div class="store-order-header">
                <div class="store-shop-name">MODOU 官方旗舰店 <i class="ri-arrow-right-s-line" style="color:#ccc;"></i></div>
                <div class="store-order-status">待发货</div>
            </div>
            <div class="store-order-content">
                ${imgHtml}
                <div class="store-order-info">
                    <div class="store-order-title">${item.title}</div>
                    <div class="store-order-tags">七天无理由退货</div>
                </div>
                <div style="text-align:right;">
                    <div class="store-order-price">¥${parseFloat(item.price).toFixed(2)}</div>
                    <div class="store-order-count">x${item.count}</div>
                </div>
            </div>
            <div class="store-order-footer">
                <div class="store-order-total">
                    实付: <b>¥${total}</b> (免运费)
                </div>
                <div class="store-order-actions">
                    <button class="store-btn-outline" onclick="alert('已申请退款')">申请退款</button>
                    <button class="store-btn-outline" onclick="alert('已加入购物车')">再次购买</button>
                    <button class="store-btn-outline primary" onclick="alert('已提醒商家发货')">催发货</button>
                </div>
            </div>
        `;
        container.appendChild(card);
    });
}

// 4. 打开“待发货”页面的入口函数
function openStorePendingShipment() {
    // 切换视图显示
    document.querySelectorAll('.store-page-view').forEach(v => v.classList.remove('active'));
    document.getElementById('storePendingShipmentView').classList.add('active');
    
    // 渲染列表
    renderStorePendingShipmentPage();
}

// 1. 点击分享按钮
function openCartShareModal() {
    // 检查是否有选中的商品
    const selectedItems = storeCartItems.filter(i => i.selected);
    if (selectedItems.length === 0) return showAlert("请先勾选需要代付的商品");
    if (selectedItems.length > 1) return showAlert("代付请求一次只能发送一件商品哦"); // 简化逻辑，一次付一件

    // 复用现有的分享弹窗逻辑，但修改确认按钮的 onclick
    const listContainer = document.getElementById('shareFriendList');
    listContainer.innerHTML = ''; 
    
    // 筛选好友（排除群聊）
    friends.filter(f => !f.isGroup).forEach(friend => {
        const item = document.createElement('div');
        item.className = 'multi-select-item';
        item.innerHTML = `<input type="checkbox" id="pay-share-${friend.id}" value="${friend.id}"><label for="pay-share-${friend.id}">${friend.remark || friend.name}</label>`;
        listContainer.appendChild(item);
    });

    // 绑定新的确认函数
    const confirmBtn = document.querySelector('#sharePostModal .modal-btn-confirm');
    confirmBtn.onclick = confirmCartShare; 
    
    fanqieShowModal('sharePostModal');
}

// 2. 确认发送代付请求
async function confirmCartShare() {
    const selectedIds = [];
    document.querySelectorAll('#shareFriendList input:checked').forEach(cb => selectedIds.push(cb.value));
    if (selectedIds.length === 0) return showAlert('请选择一位好友');

    const item = storeCartItems.find(i => i.selected); // 获取选中的那个商品
    
    // 构建代付卡片的 HTML
    const cardHtml = `
    <div class="pay-request-card">
        <div class="pay-req-header"><span>代付请求</span><span>MODOU SHOP</span></div>
        <div class="pay-req-body">
            <img src="${item.img}" class="pay-req-img">
            <div class="pay-req-info">
                <div class="pay-req-title">${item.title}</div>
                <div class="pay-req-price">¥ ${item.price.toFixed(2)}</div>
            </div>
        </div>
        <div class="pay-req-footer">请帮我付一下款嘛 ~</div>
    </div>`;

    // 构建给 AI 看的 JSON 数据
    const aiContext = JSON.stringify({
        type: "payment_request",
        product: { title: item.title, price: item.price, img: item.img, id: item.id },
        user_message: "请帮我付一下这个商品，拜托啦！"
    });

    // 发送给选中的好友
    for (const friendId of selectedIds) {
        // 发送卡片消息，注意 contentType 用 html_card
        const msg = await saveChatMessage(friendId, 'sent', cardHtml, '', null, 'html_card');
        
        // 发送隐藏的系统提示给AI（AI读取这条来理解这是代付请求）
        await saveChatMessage(friendId, 'system', aiContext, '', null, 'system_tip');
        
        // 如果正好在聊天窗口，上屏
        if (currentChatFriendId === friendId) {
            addMessageToDOM(msg, friends.find(f => f.id === friendId));
            // 触发AI回复
            receiveMessage(friendId);
        }
    }

    fanqieHideModal('sharePostModal');
    showToast('代付请求已发送');
}

// 打开设置弹窗
function openDiarySettingsModal() {
    document.getElementById('diaryAutoWriteToggle').checked = diaryGlobalSettings.autoWrite;
    updateDiaryStyleDisplay();
    document.getElementById('diarySettingsModal').classList.add('show');
}

function closeDiarySettingsModal() {
    document.getElementById('diarySettingsModal').classList.remove('show');
}

// 切换自动写日记开关
async function toggleDiaryAutoWrite() {
    diaryGlobalSettings.autoWrite = document.getElementById('diaryAutoWriteToggle').checked;
    await saveData();
}

// 更新文风显示文字
function updateDiaryStyleDisplay() {
    const display = document.getElementById('currentDiaryStyleDisplay');
    if (diaryGlobalSettings.selectedStyleId) {
        const style = diaryStylesLibrary.find(s => s.id === diaryGlobalSettings.selectedStyleId);
        display.textContent = style ? style.title : '无 (默认)';
    } else {
        display.textContent = '无 (默认)';
    }
}

// 打开文风选择列表
function openDiaryStyleSelectModal() {
    const container = document.getElementById('diaryStyleList');
    container.innerHTML = '';

    // "无" 选项
    const noneItem = document.createElement('div');
    noneItem.className = 'opening-statement-item';
    noneItem.innerHTML = '<span style="flex-grow:1;">无 (默认)</span>';
    noneItem.onclick = () => selectDiaryStyle(null);
    container.appendChild(noneItem);

    // 自定义选项
    diaryStylesLibrary.forEach(style => {
        const item = document.createElement('div');
        item.className = 'opening-statement-item';
        item.innerHTML = `
            <span style="flex-grow: 1;" onclick="selectDiaryStyle('${style.id}')">${style.title}</span>
            <div class="item-actions">
                <span class="delete-btn" onclick="deleteDiaryStyle(event, '${style.id}')">✕</span>
            </div>
        `;
        container.appendChild(item);
    });

    document.getElementById('diaryStyleSelectModal').classList.add('show');
}

// 打开添加文风弹窗
function openDiaryStyleAddModal() {
    document.getElementById('diaryStyleTitleInput').value = '';
    document.getElementById('diaryStyleContentInput').value = '';
    document.getElementById('diaryStyleEditModal').classList.add('show');
}

// 保存新文风
