function switchOfflineStyle(mode, overwriteCSS = true) {
    currentOfflineStyleMode = mode;
    
    // 更新按钮 UI
    document.getElementById('btnOfflineStyle1').classList.toggle('active', mode === 'v1');
    document.getElementById('btnOfflineStyle2').classList.toggle('active', mode === 'v2');
    
    // 更新预览区域的 Class
    const previewArea = document.getElementById('offlinePreviewArea');
    previewArea.className = ''; // 清空
    previewArea.classList.add(`style-${mode}`);

    // 如果需要，覆盖输入框内容为该样式的源码 (方便用户基于此修改)
    // 但如果用户已经在输入了，就不覆盖，除非点击了“复制示例代码”
    updateOfflinePreview();
}

// [修改版] 固定复制“样式1”的全套界面代码 (已更新适配心声按钮布局)
function copyOfflineSampleCode() {
    const cssToCopy = `/* --- 1. 全局背景与布局 --- */
#offlineModeScreen {
    background-color: #f0f2f5; /* 页面灰底 */
}
#offlineContentArea {
    padding: 20px 15px; /* 内容间距 */
}

/* --- 2. 顶部导航栏 --- */
#offlineModeScreen .nav-bar {
    background: #ffffff;
    border-bottom: 1px solid #e0e0e0;
    box-shadow: 0 1px 3px rgba(0,0,0,0.02);
}
#offlineModeScreen .nav-title {
    font-weight: 600;
    color: #333;
}

/* 【新增】右侧按钮组容器：紧凑排列 */
#offlineModeScreen .nav-bar > div:last-child {
    gap: 0px !important;
}

/* 【新增】导航栏按钮：减小内边距 */
#offlineModeScreen .nav-btn {
    padding: 0 6px !important;
    color: #333;
}

/* --- 3. 底部输入栏 --- */
.offline-bottom-bar {
    background: #ffffff;
    border-top: 1px solid #e0e0e0;
    padding: 10px 15px;
}
.offline-input {
    background: #f5f5f5;
    border: 1px solid transparent;
    border-radius: 20px; /* 圆润输入框 */
    color: #333;
}
.offline-btn {
    border-radius: 50%; /* 圆形按钮 */
    border: none;
}

/* --- 4. 剧情卡片 (核心) --- */
.offline-card {
    background: #fff;
    border: 1px solid #f0f0f0;
    border-radius: 12px; /* 大圆角 */
    box-shadow: 0 2px 5px rgba(0,0,0,0.03);
    margin-bottom: 15px;
}

/* 头部信息栏 */
.offline-card-header {
    border-bottom: 1px dashed #eee; /* 虚线分割 */
    padding-bottom: 10px;
    margin-bottom: 10px;
}

/* 头像样式 */
.offline-card-avatar {
    width: 45px; 
    height: 45px;
    border-radius: 50%; /* 圆形头像 */
    border: none;
}

/* 楼层号标签 */
.offline-card-floor {
    background: #f5f5f5;
    color: #999;
    border-radius: 4px;
    font-size: 10px;
}

/* 正文文字 */
.offline-card-content {
    color: #333;
    line-height: 1.8;
    font-size: 15px;
}`;

    // 执行复制
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(cssToCopy).then(() => {
            showToast("全套样式代码已复制！");
        }).catch(err => {
            console.error("复制失败:", err);
            copyFallback(cssToCopy);
        });
    } else {
        copyFallback(cssToCopy);
    }
}

// 辅助函数：兼容旧浏览器的复制
function copyFallback(text) {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    document.body.appendChild(textArea);
    textArea.select();
    try {
        document.execCommand('copy');
        showToast("全套界面代码已复制！快去粘贴修改吧");
    } catch (err) {
        alert("复制失败，请手动复制");
    }
    document.body.removeChild(textArea);
}

// 4. 实时预览与样式隔离
function updateOfflinePreview() {
    const cssInput = document.getElementById('offlineCustomCSS').value;
    const previewArea = document.getElementById('offlinePreviewArea');
    
    // 确保预览区域有正确的基础类
    previewArea.className = `style-${currentOfflineStyleMode}`;

    // 创建或更新预览专用的 style 标签
    let previewStyleTag = document.getElementById('offlinePreviewStyleTag');
    if (!previewStyleTag) {
        previewStyleTag = document.createElement('style');
        previewStyleTag.id = 'offlinePreviewStyleTag';
        document.head.appendChild(previewStyleTag);
    }

    // --- 核心隔离逻辑 ---
    // 将用户输入的 CSS 选择器前缀替换为 #offlinePreviewArea
    // 这样用户输入的 .offline-card 只会影响预览框
    const scopedCSS = cssInput.replace(/([^{}]+)({)/g, (match, selector, brace) => {
        const trimmedSelector = selector.trim();
        if (trimmedSelector.startsWith('@')) return match; // 忽略媒体查询
        
        const selectors = trimmedSelector.split(',');
        const scopedSelectors = selectors.map(s => {
            // 如果选择器里没有 .offline-xxx，为了安全起见，强制加上前缀
            return `#offlinePreviewArea ${s.trim()}`; 
        });
        return `${scopedSelectors.join(', ')} ${brace}`;
    });

    previewStyleTag.textContent = scopedCSS;
}

// 5. 保存并应用
async function saveOfflineBeautifySettings() {
    const customCSS = document.getElementById('offlineCustomCSS').value;
    
    // 1. 保存到全局设置或好友设置 (推荐全局，也可以存到 friend.offlineSettings)
    // 这里我们存到全局设置里，方便统一管理
    if (!offlineModeSettings.visual) offlineModeSettings.visual = {};
    offlineModeSettings.visual.styleMode = currentOfflineStyleMode;
    offlineModeSettings.visual.customCSS = customCSS;
    
    await saveData();
    
    // 2. 应用到真实界面
    applyOfflineStyles();
    
    closeOfflineBeautifyModal();
    showToast("美化设置已应用");
}

/**
 * [修正版] 应用样式的核心函数
 * 修复：将作用域扩大到整个 #offlineModeScreen，以便修改导航栏和底部栏
 */
function applyOfflineStyles() {
    // 1. 获取设置
    const visual = offlineModeSettings.visual || { styleMode: 'v1', customCSS: '' };
    const contentArea = document.getElementById('offlineContentArea');
    const pageContainer = document.getElementById('offlineModeScreen'); // 获取页面容器
    
    if (!contentArea || !pageContainer) return;

    // 2. 设置基础类名 (用于切换 v1/v2 默认样式)
    // 注意：我们将 style-vX 类名加到最外层容器上，以便全局控制
    pageContainer.className = `page active style-${visual.styleMode}`; 
    // 同时保留 contentArea 的基础类
    contentArea.className = 'qq-content'; 

    // 3. 注入自定义 CSS (隔离到 #offlineModeScreen)
    let styleTag = document.getElementById('offline-real-style-tag');
    if (!styleTag) {
        styleTag = document.createElement('style');
        styleTag.id = 'offline-real-style-tag';
        document.head.appendChild(styleTag);
    }

    if (visual.customCSS) {
        // 【核心修改】将前缀从 #offlineContentArea 改为 #offlineModeScreen
        // 这样就可以控制导航栏和底部栏了
        const scopedCSS = visual.customCSS.replace(/([^{}]+)({)/g, (match, selector, brace) => {
            const trimmedSelector = selector.trim();
            if (trimmedSelector.startsWith('@')) return match;
            
            // 如果用户写的选择器已经包含了 #offlineModeScreen，就不再重复添加，防止由 #id #id 造成的优先级混乱
            const selectors = trimmedSelector.split(',').map(s => {
                const cleanSelector = s.trim();
                if (cleanSelector.includes('#offlineModeScreen')) {
                    return cleanSelector;
                }
                return `#offlineModeScreen ${cleanSelector}`;
            });
            return `${selectors.join(', ')} ${brace}`;
        });
        styleTag.textContent = scopedCSS;
    } else {
        styleTag.textContent = '';
    }
}

// --- 预设管理 (复用逻辑) ---

async function saveOfflinePreset() {
    const css = document.getElementById('offlineCustomCSS').value;
    if (!css) return showAlert("CSS内容不能为空");
    
    openNameInputModal("请输入预设名称", async (name) => {
        if (!name) return;
        const preset = {
            id: generateUniqueId(),
            name: name,
            styleMode: currentOfflineStyleMode,
            css: css
        };
        
        // 确保数组存在
        if (!offlineCssPresets) offlineCssPresets = [];
        offlineCssPresets.push(preset);
        
        // 单独存储到数据库
        await dbManager.set('offlineCssPresets', preset); // 需要在 dbManager.stores 里加这个表
        showToast("预设已保存");
    });
}

function openOfflinePresetSelector() {
    const list = document.getElementById('offlinePresetListContainer');
    list.innerHTML = '';

    // 检查是否有预设
    if (offlineCssPresets.length === 0) {
        list.innerHTML = '<div style="padding: 20px; text-align: center; color: #888;">暂无预设</div>';
    } else {
        // 直接渲染预设列表，不再添加“基础样式：”的标题
        offlineCssPresets.forEach(preset => {
            const item = document.createElement('div');
            item.className = 'friend-item';
            item.innerHTML = `
                <div class="friend-info" style="flex-grow: 1; cursor: pointer;" onclick="applyOfflinePreset('${preset.id}')">
                    <div class="friend-name">${preset.name}</div>
                </div>
                <span class="delete-btn" title="删除" style="font-size: 20px; padding: 5px 10px; cursor: pointer;" onclick="deleteOfflinePreset(event, '${preset.id}')">✕</span>
            `;
            list.appendChild(item);
        });
    }
    
    document.getElementById('offlinePresetSelectModal').classList.add('show');
}

function closeOfflinePresetSelector() {
    document.getElementById('offlinePresetSelectModal').classList.remove('show');
}

function applyOfflinePreset(id) {
    const preset = offlineCssPresets.find(p => p.id === id);
    if (!preset) return;
    
    switchOfflineStyle(preset.styleMode, false);
    document.getElementById('offlineCustomCSS').value = preset.css;
    updateOfflinePreview();
    
    closeOfflinePresetSelector();
    showToast(`已加载预设：${preset.name}`);
}

async function deleteOfflinePreset(e, id) {
    e.stopPropagation();
    if(!confirm("确定删除？")) return;
    
    await dbManager.delete('offlineCssPresets', id);
    offlineCssPresets = offlineCssPresets.filter(p => p.id !== id);
    openOfflinePresetSelector(); // 刷新列表
}

// ------------------------------------------------
// ⚠️ 重要：还需要做两件事让它完全工作
// ------------------------------------------------

// 1. 在 dbManager 的 stores 数组里添加 'offlineCssPresets'
// 2. 在 loadData 函数里，添加加载 offlineCssPresets 的逻辑
// 3. 在 applyAllSettings 函数里，添加 applyOfflineStyles() 的调用

// --- 商店搜索相关函数 ---

// ===============================================
// START: 商店APP (Store App) 搜索功能专属逻辑
// ===============================================

// 1. 打开/关闭搜索弹窗
function openStoreSearchModal() {
    document.getElementById('storeSearchKeyword').value = ''; // 清空输入
    document.getElementById('storeSearchInputModal').classList.add('show');
}

function closeStoreSearchModal() {
    document.getElementById('storeSearchInputModal').classList.remove('show');
}

// 2. 确认搜索
async function confirmStoreSearch() {
    const keyword = document.getElementById('storeSearchKeyword').value.trim();
    if (!keyword) return showAlert('请输入想要搜索的商品名称');
    
    closeStoreSearchModal();

    // 视觉反馈：更新搜索框文字
    document.getElementById('storeSearchPlaceholder').textContent = keyword;
    document.getElementById('storeSearchPlaceholder').style.color = '#333';

    // 核心逻辑：强制切换到“推荐”标签页，因为搜索结果将覆盖这里
    const recommendTab = document.querySelector('.store-cat-item[onclick*="推荐"]');
    if (recommendTab) {
        // 调用你已有的切换函数
        switchStoreCategory(recommendTab, '推荐');
    }
    
    // 执行搜索生成
    await executeStoreSearch(keyword);
}

// 3. 执行搜索生成 (这是核心AI请求函数)
async function executeStoreSearch(keyword) {
    const btn = document.querySelector('.store-refresh-btn');
    const container = document.getElementById('storeGoodsList');
    
    // UI 进入加载状态
    if (btn) btn.classList.add('loading');
    container.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:60px 20px; color:#999;">
        <div class="loading-spinner" style="width:30px;height:30px;border-width:3px;border-top-color:#333;margin:0 auto 10px;"></div>
        正在全网搜罗“${keyword}”...
    </div>`;
    
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiKey) {
        container.innerHTML = '<div style="text-align:center; padding:40px;">请先配置API</div>';
        if (btn) btn.classList.remove('loading');
        return;
    }

    // 构建专门针对搜索的 Prompt
    const prompt = `
    【任务】：你是一个极简风电商APP (Store App) 的后台生成器。
    用户刚刚搜索了关键词：**"${keyword}"**。
    请生成 10 个与该关键词高度相关的商品数据。

    【生成要求】：
    1.  **【紧扣主题】**：所有商品必须是 "${keyword}" 或其相关配件/周边。
    2.  **【多样性铁律】**：虽然主题一样，但**严禁生成10个完全一样的东西**。
        -   **必须**在品牌、款式、功能、颜色、价格档位上做出显著区分。
        -   例如搜“车”：要有跑车、SUV、模型车、甚至可以是“车载香水”。
        -   例如搜“裙子”：要有连衣裙、半身裙、礼服、不同材质（丝绸/棉麻）。
    3.  **【价格差异】**：价格要是纯数字。要有便宜的入门款，也要有昂贵的镇店款。
    4.  **【图片描述】**：\`img_detail\` 字段必须用**英文**详细描述商品外观（颜色、材质、背景），用于生成图片。

    【JSON数据格式 (必须严格遵守)】：
    你的回复必须是一个纯净的 JSON 数组 \`[]\`，包含10个对象。
    格式如下：
    {
      "title": "极简商品名(12字内)",
      "price": "纯数字价格",
      "sold": "已售数量(如 500+)",
      "desc": "一句话卖点(如 旗舰新款)",
      "img_detail": "Detailed English description of the product appearance, minimalist style, high quality photography."
    }
    `;

    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.85
            })
        });

        const data = await response.json();
        const jsonMatch = data.choices[0].message.content.match(/\[[\s\S]*\]/);
        
        if (!jsonMatch) throw new Error("AI生成格式错误");
        
        const goodsList = JSON.parse(jsonMatch[0]);

        // 生成图片链接 (使用 Pollinations)
        const productsWithImages = goodsList.map(item => {
            if (item.price && typeof item.price === 'string') {
                item.price = item.price.replace(/[^\d.]/g, '');
            }
            
            // 构建绘图提示词
            const keywords = item.img_detail || item.title;
            const sanitizedKeywords = keywords.replace(/[#&?=]/g, ''); 
            // 加上商店统一的风格提示词
            const fullImagePrompt = `high-end e-commerce product photography, minimalist style, clean background, studio lighting, ${sanitizedKeywords}`;
            
            item.img = `https://image.pollinations.ai/prompt/${encodeURIComponent(fullImagePrompt)}`;
            
            // 给一个默认的 type，防止加入购物车出错
            if (!item.type) item.type = 'search_result';
            
            return item;
        });

        // 【关键】覆盖“推荐”板块的数据
        // 注意：productsData 是商店App的数据源变量，在你的代码里应该已经定义了
        if (typeof productsData === 'undefined') {
            // 如果没定义（可能在别的闭包里），就定义它，或者直接渲染
            window.productsData = {}; 
        }
        productsData['推荐'] = productsWithImages;
        
        // 保存并渲染
        await saveData();
        renderStoreGoods(productsWithImages); // 调用商店App已有的渲染函数
        
        showToast(`已为您找到关于“${keyword}”的商品`);

    } catch (e) {
        console.error("搜索生成失败:", e);
        container.innerHTML = `<div style="grid-column:1/-1; text-align:center; color:red; padding:20px;">搜索失败: ${e.message}</div>`;
    } finally {
        if (btn) btn.classList.remove('loading');
    }
}
// ===============================================
// END: 商店APP 搜索功能专属逻辑
// ===============================================

// ==========================================
// START: 商店App 赠送礼物功能逻辑
// ==========================================

/**
 * 1. 打开订单选择弹窗
 */
function openStoreGiftOrderSelect() {
    // 检查是否有待发货订单
    if (!storePendingShipmentItems || storePendingShipmentItems.length === 0) {
        return showAlert("当前没有待发货的订单可送。");
    }

    const list = document.getElementById('storeGiftOrderList');
    list.innerHTML = '';
    selectedGiftOrderIds = []; // 重置

    // 渲染待发货列表供选择
    storePendingShipmentItems.forEach(item => {
        const div = document.createElement('div');
        div.className = 'multi-select-item';
        div.style.padding = '10px';
        div.style.borderBottom = '1px solid #f0f0f0';
        
        // 如果没有图片，用图标代替
        const imgHtml = (item.img && item.img.startsWith('http')) 
            ? `<img src="${item.img}" style="width:40px;height:40px;object-fit:cover;border-radius:4px;margin:0 10px;">`
            : `<div style="width:40px;height:40px;background:#eee;display:flex;align-items:center;justify-content:center;margin:0 10px;border-radius:4px;"><i class="ri-gift-line"></i></div>`;

        div.innerHTML = `
            <input type="checkbox" id="gift-order-${item.id}" value="${item.id}">
            ${imgHtml}
            <label for="gift-order-${item.id}" style="flex:1;font-size:14px;">
                <div style="font-weight:bold; color:#333;">${item.title}</div>
                <div style="font-size:12px; color:#999;">¥${parseFloat(item.price).toFixed(2)}</div>
            </label>
        `;
        list.appendChild(div);
    });

    document.getElementById('storeGiftOrderSelectModal').classList.add('show');
}

/**
 * 2. 打开好友选择弹窗 (点击下一步)
 */
function openStoreGiftFriendSelect() {
    // 获取选中的订单
    const checkboxes = document.querySelectorAll('#storeGiftOrderList input:checked');
    if (checkboxes.length === 0) {
        return showToast("请至少选择一件礼物");
    }

    selectedGiftOrderIds = Array.from(checkboxes).map(cb => cb.value);

    // 渲染好友列表
    const list = document.getElementById('storeGiftFriendList');
    list.innerHTML = '';
    
    // 过滤非群聊好友
    const aiFriends = friends.filter(f => !f.isGroup);
    
    aiFriends.forEach(friend => {
        const div = document.createElement('div');
        div.className = 'multi-select-item';
        div.innerHTML = `
            <input type="radio" name="giftFriend" id="gift-friend-${friend.id}" value="${friend.id}">
            <label for="gift-friend-${friend.id}">${friend.remark || friend.name}</label>
        `;
        list.appendChild(div);
    });

    // 切换弹窗
    document.getElementById('storeGiftOrderSelectModal').classList.remove('show');
    document.getElementById('storeGiftFriendModal').classList.add('show');
}

/**
 * 3. 确认赠送 (小卡片版)
 */
async function confirmSendStoreGift() {
    // 1. 获取选中的好友
    const friendRadio = document.querySelector('#storeGiftFriendList input:checked');
    if (!friendRadio) return showToast("请选择一位好友");
    const friendId = friendRadio.value;
    const friend = friends.find(f => f.id === friendId);

    // 2. 获取选中的订单详情
    const selectedOrders = storePendingShipmentItems.filter(item => selectedGiftOrderIds.includes(item.id));
    
    if (selectedOrders.length === 0) return;

    // --- A. 生成显示的 HTML 卡片 (紧凑型黑白风) ---
    const coverImg = selectedOrders[0].img;
    const itemsNames = selectedOrders.map(i => i.title).join('、');
    
    // 如果超过1件，显示“等X件”
    const titleText = selectedOrders.length > 1 
        ? `送你 ${selectedOrders[0].title} 等`
        : `送你 ${selectedOrders[0].title}`;
    
    // 描述文字显示具体清单
    const descText = selectedOrders.length > 1 ? `${selectedOrders.length}件礼物` : itemsNames;

    const cardHtml = `
    <div class="store-gift-card">
        <div class="store-gift-header">
            <span>MODOU GIFT</span>
            <i class="ri-vip-crown-fill"></i>
        </div>
        <div class="store-gift-body">
            <div class="store-gift-icon-box">
                ${coverImg && coverImg.startsWith('http') 
                    ? `<img src="${coverImg}">` 
                    : `<i class="ri-gift-2-line"></i>`}
            </div>
            <div class="store-gift-info">
                <div class="store-gift-title">${titleText}</div>
                <div class="store-gift-desc">${itemsNames}</div>
            </div>
        </div>
        <div class="store-gift-footer">
            已付款 · 等待对方收货
        </div>
    </div>`;

    // --- B. 发送消息给 AI ---
    
    // 1. 发送卡片 (给用户看的)
    await saveChatMessage(friendId, 'sent', cardHtml, '', null, 'html_card');

    // 2. 发送系统提示 (给 AI 看的“记忆”，不触发立即回复)
    const aiContext = `[系统通知]: 用户将自己在商店购买的待发货商品作为礼物送给了你。
    - 礼物清单: ${itemsNames}
    - 状态: 已付款，正在发货给你的路上。`;
    
    await saveChatMessage(friendId, 'system', aiContext, '', null, 'system_tip');

    // --- C. 从“待发货”中移除订单 ---
    storePendingShipmentItems = storePendingShipmentItems.filter(item => !selectedGiftOrderIds.includes(item.id));
    await saveData(); // 保存数据变更

    // --- D. 界面反馈与跳转 ---
    document.getElementById('storeGiftFriendModal').classList.remove('show');
    
    // 如果当前在待发货页面，刷新它
    if (document.getElementById('storePendingShipmentView').classList.contains('active')) {
        renderStorePendingShipmentPage();
    }
    
    showToast(`礼物已送给 ${friend.remark || friend.name}`);

    // 如果当前在聊天窗口，手动把刚才发的卡片加到界面上
    if (currentChatFriendId === friendId) {
        const friendObj = friends.find(f => f.id === friendId);
        // 获取刚才发的卡片消息（倒数第二条，最后一条是系统提示）
        const history = chatHistories[friendId];
        const cardMsg = history[history.length - 2]; 

        if (cardMsg) {
            addMessageToDOM(cardMsg, friendObj);
            document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
        }
    }
}

// 处理图片上传
function handleEditFriendUserAvatarUpload(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            tempEditingFriendUserAvatar = e.target.result;
            const previewContainer = document.getElementById('editFriendUserAvatarUpload');
            const previewText = document.getElementById('editFriendUserAvatarPreview');
            previewContainer.style.backgroundImage = `url(${e.target.result})`;
            previewText.textContent = '';
        };
        reader.readAsDataURL(file);
    }
}

// 打开修改天数的弹窗
function openEditDaysModal() {
    // 获取当前显示的天数
    const currentDays = document.getElementById('lovers-total-days').innerText;
    document.getElementById('editDaysInput').value = currentDays;
    document.getElementById('editDaysModal').classList.add('show');
}

// 确认修改逻辑
async function confirmEditDays() {
    const inputVal = document.getElementById('editDaysInput').value;
    const days = parseInt(inputVal, 10);
    
    if (isNaN(days) || days < 0) {
        return showAlert('请输入有效的正整数');
    }

    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;

    // 核心逻辑：根据输入的天数，反推开始日期
    const now = new Date();
    // 比如输入 100 天，开始日期就是 100 天前的今天
    const startDate = new Date(now.getTime() - (days * 24 * 60 * 60 * 1000));
    
    // 保存这个推算出来的日期
    friend.loverSince = startDate.toISOString();

    await saveData();
    
    // 立即刷新界面
    renderLoversDetailData(friend);
    
    // 如果纪念日页面也打开了，同步刷新
    if (document.getElementById('anni-total-days')) {
        document.getElementById('anni-total-days').innerText = days;
    }

    document.getElementById('editDaysModal').classList.remove('show');
    showToast('天数已更新');
}

// --- 账单长按删除逻辑 ---

// 1. 手指按下：开始计时
function handleAccLongPressStart(e, transactionId) {
    // 允许页面滚动，不阻止默认行为，除非长按触发
    // 如果想要长按时禁止滚动，可以加 e.preventDefault()，但通常不需要
    
    accLongPressTimer = setTimeout(() => {
        // 长按时间到了（600毫秒），触发删除确认
        accLongPressTimer = null; // 清空定时器
        confirmDeleteTransaction(transactionId);
    }, 600);
}

// 2. 手指松开或移动：取消计时
function handleAccLongPressEnd() {
    if (accLongPressTimer) {
        clearTimeout(accLongPressTimer);
        accLongPressTimer = null;
    }
}

// 3. 弹出确认框
function confirmDeleteTransaction(transactionId) {
    // 震动反馈 (如果设备支持)
    if (navigator.vibrate) navigator.vibrate(50);

    showConfirm('确定要删除这笔账单吗？\n相关的AI评价也会一并删除。', async (confirmed) => {
        if (confirmed) {
            await deleteTransaction(transactionId);
        }
    });
}

// 4. 执行删除操作
async function deleteTransaction(transactionId) {
    // 从数组中移除
    const index = loversTransactions.findIndex(t => t.id === transactionId);
    
    if (index > -1) {
        loversTransactions.splice(index, 1);
        
        // 保存到数据库
        await saveData();
        
        // 刷新列表
        renderLoversAccountList();
        
        // 刷新图表（如果正在看报表）
        if (document.getElementById('acc-stats-view').style.display === 'block') {
            updateLoversStatsView();
        }

        showToast('账单已删除');
        
        // 【逻辑说明】：
        // 如果 AI 此时正在后台生成评价，当它生成完毕试图写入时，
        // 会在 loversTransactions 数组里找不到这个 ID，
        // 你的 saveFanqieCommentToAllSources 或类似的保存逻辑通常都有 if (target) 判断，
        // 所以评价会自动被丢弃，不会显示出来。
    }
}

/**
 * [新增] 打开邀请好友入群弹窗
 */
function openInviteToChatGroupModal() {
    const group = friends.find(f => f.id === currentChatFriendId);
    if (!group) return;

    const list = document.getElementById('inviteToChatGroupList');
    list.innerHTML = '';
    
    // 筛选出：不是群聊 && 还没在这个群里的好友
    const candidates = friends.filter(f => !f.isGroup && !group.members.includes(f.id));

    if (candidates.length === 0) {
        list.innerHTML = '<div style="text-align: center; padding: 20px; color: #999;">没有可邀请的好友了</div>';
    } else {
        candidates.forEach(friend => {
            const item = document.createElement('div');
            item.className = 'multi-select-item';
            
            // 头像处理
            const avatarHtml = friend.avatarImage
                ? `<div class="friend-avatar" style="background-image: url('${friend.avatarImage}'); width: 32px; height: 32px; margin: 0 10px;"></div>`
                : `<div class="friend-avatar" style="width: 32px; height: 32px; margin: 0 10px;">${friend.avatar || friend.name[0]}</div>`;

            item.innerHTML = `
                <input type="checkbox" id="invite-chat-${friend.id}" value="${friend.id}">
                ${avatarHtml}
                <label for="invite-chat-${friend.id}" style="flex:1;">${friend.remark || friend.name}</label>
            `;
            list.appendChild(item);
        });
    }

    document.getElementById('inviteToChatGroupModal').classList.add('show');
}

/**
 * [修复版] 确认邀请 (修复了系统消息不立即显示的问题)
 */
async function confirmInviteToChatGroup() {
    const group = friends.find(f => f.id === currentChatFriendId);
    if (!group) return;

    const selectedCheckboxes = document.querySelectorAll('#inviteToChatGroupList input:checked');
    const newMemberIds = Array.from(selectedCheckboxes).map(cb => cb.value);

    if (newMemberIds.length === 0) {
        return showAlert("请至少选择一位好友");
    }

    // 1. 添加成员 ID
    group.members.push(...newMemberIds);

    // 2. 保存并发送系统提示消息
    const newNames = newMemberIds.map(id => getAuthorById(id).name).join('、');
    // 【关键修改】这里接收返回值 msgData
    const msgData = await saveChatMessage(group.id, 'system', `邀请 "${newNames}" 加入了群聊`, '', null, 'system_tip');

    // 3. 【核心修复】立即将消息添加到界面上
    if (currentChatFriendId === group.id) {
        addMessageToDOM(msgData, group);
        document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
    }

    // 4. 更新标题人数
    const chatTitle = `${group.name} (${group.members.length})`;
    document.getElementById('chatTitle').textContent = chatTitle;

    // 5. 保存并刷新
    await saveData();
    renderGroupMemberList(group.id); // 刷新列表
    document.getElementById('inviteToChatGroupModal').classList.remove('show');
    showAlert(`已邀请 ${newMemberIds.length} 位好友入群`);
}

/**
 * [新增] 打开消息重回选择弹窗
 */
function openRegenerateSelectModal() {
    // 1. 关闭右上角菜单
    document.getElementById('addMenu').classList.remove('show');
    
    const list = document.getElementById('regenerateFriendList');
    list.innerHTML = '';
    
    // 2. 筛选出非群聊的好友 (通常重回只针对单聊，群聊逻辑较复杂暂不包含)
    const availableFriends = friends.filter(f => !f.isGroup);

    if (availableFriends.length === 0) {
        list.innerHTML = '<div style="text-align: center; padding: 20px; color: #999;">暂无好友</div>';
    } else {
        availableFriends.forEach(friend => {
            const item = document.createElement('div');
            // 复用现有的 friend-item 样式，保证美观
            item.className = 'friend-item';
            
            // 头像显示逻辑
            const avatarHtml = friend.avatarImage 
                ? `<div class="friend-avatar" style="background-image: url('${friend.avatarImage}'); border:none;"></div>`
                : `<div class="friend-avatar">${friend.avatar || friend.name[0]}</div>`;

            // 点击即触发重回逻辑
            item.onclick = () => confirmRegenerateForFriend(friend.id);

            item.innerHTML = `
                ${avatarHtml}
                <div class="friend-info">
                    <div class="friend-name">${friend.remark || friend.name}</div>
                    <div class="friend-message" style="font-size:11px;">点击进入并重新生成最新回复</div>
                </div>
            `;
            list.appendChild(item);
        });
    }

    document.getElementById('regenerateSelectModal').classList.add('show');
}

/**
 * [新增] 执行消息重回的核心逻辑
 */
async function confirmRegenerateForFriend(friendId) {
    // 1. 关闭选择弹窗
    document.getElementById('regenerateSelectModal').classList.remove('show');

    // 2. 获取该好友的聊天记录
    const history = chatHistories[friendId] || [];
    
    // 3. 寻找最后一条【AI发送】的消息作为“锚点”
    // 我们需要从后往前找，找到第一条 type 为 'received' 的消息
    let lastAiMsgId = null;
    for (let i = history.length - 1; i >= 0; i--) {
        if (history[i].type === 'received') {
            lastAiMsgId = history[i].id;
            break; // 找到了就停止
        }
    }

    if (!lastAiMsgId) {
        return showAlert("该好友没有回复过消息，无法重回。");
    }

    // 4. 进入聊天界面 (这一步非常重要，必须先进入界面，regenerateAiResponse 依赖 currentChatFriendId)
    openChat(friendId);

    // 5. 等待界面渲染稍微完成一点点后，触发重试
    setTimeout(() => {
        // 调用你现有的重试函数
        regenerateAiResponse(lastAiMsgId);
    }, 300);
}

async function selectOfflineMode(mode) {
    closeOfflineSelectModal();
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;

    if (mode === 'exit') {
        // === 退出逻辑 ===
        currentOfflineMode = 'none';
        isOfflineModeActive = false;
        friend.isOfflineMode = false;
        
        // 隐藏悬浮球
        document.getElementById('offlineFloatBall').style.display = 'none';
        
        // 恢复聊天标题
        const chatTitle = friend.remark || friend.name;
        document.getElementById('chatTitle').textContent = chatTitle;

        await saveData();
        showToast("已退出线下模式");
        
        // 刷新列表（隐藏掉线下消息）
        renderInitialMessages(); 
        return;
    }

    // 设置新模式
    currentOfflineMode = mode;
    isOfflineModeActive = true;
    friend.isOfflineMode = true;
    await saveData();

    if (mode === 'screen') {
        // === 进入单独界面模式 ===
        document.getElementById('offlineFloatBall').style.display = 'none';
        
        // 强制重置底部按钮图标（复用你之前的逻辑）
        resetOfflineSendBtn(); 
        if (typeof offlineAbortController !== 'undefined' && offlineAbortController) {
            offlineAbortController = null;
        }
        
        setActivePage('offlineModeScreen');
        // 渲染历史记录
        renderOfflineHistory();

    } else if (mode === 'float') {
        // === 进入悬浮球模式 ===
        document.getElementById('offlineFloatBall').style.display = 'flex';
        
        // 保持在聊天界面
        setActivePage('chatScreen');
        
       
        // 刷新列表（显示线下消息）
        renderInitialMessages();
    }
}

async function triggerOfflineResponseInChat() {
    // 设置标题状态
    const originalTitle = document.getElementById('chatTitle').textContent;
    document.getElementById('chatTitle').textContent = '正在构思剧情...';

    try {
        // 复用核心请求函数
        await requestOfflineAIResponse();
    } catch (e) {
        console.error("悬浮模式回复失败", e);
    } finally {
        // 恢复标题
        if (currentChatFriendId) {
            const friend = friends.find(f => f.id === currentChatFriendId);
            const title = friend.isGroup ? `${friend.name} (${friend.members.length})` : (friend.remark || friend.name);
            document.getElementById('chatTitle').textContent = title;
        }
    }
}

/**
 * 【核心新增】用户活动广播系统
 * 负责将用户的各类活动转化为系统消息，插入到对应角色的聊天记录中，形成记忆。
 * 
 * @param {string} activityType - 活动类型: 'moment', 'xhs', 'bill', 'letter', 'whisper', 'mood', 'check_phone'
 * @param {object} data - 活动的具体数据 (内容、金额、标题等)
 * @param {string|null} targetId - 指定发送给谁 (如果为空，根据类型自动判断发送范围)
 */
async function broadcastUserActivity(activityType, data, targetId = null) {
    const timeStr = new Date().toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    let messageContent = "";
    let targets = [];

    switch (activityType) {
        case 'moment': // 发动态
            messageContent = `[系统通知 ${timeStr}]: 用户刚刚发布了一条动态。内容：“${data.content}”${data.hasImage ? ' [含图片]' : ''}`;
            
            // 【核心修复】根据分组ID筛选通知对象
            if (data.groupId && data.groupId !== 'public') {
                // 1. 找到对应的分组对象
                const targetGroup = momentGroups.find(g => g.id === data.groupId);
                
                if (targetGroup && targetGroup.members) {
                    // 2. 只通知在这个分组里的好友 (且不是群聊)
                    targets = friends.filter(f => !f.isGroup && targetGroup.members.includes(f.id));
                } else {
                    // 如果分组异常，没人收到通知
                    targets = [];
                }
            } else {
                // 公开：通知所有好友
                targets = friends.filter(f => !f.isGroup);
            }
            break;

        case 'xhs': // 发小红书帖子 -> 通知所有好友
            messageContent = `[系统通知 ${timeStr}]: 用户在小红书【${data.section}】版块发布了新帖。标题：“${data.title}”，内容摘要：“${data.content.substring(0, 50)}...”`;
            targets = friends.filter(f => !f.isGroup);
            break;

        case 'bill': // 记账 -> 通知所有情侣
            // 只有情侣有权知道财务状况
            messageContent = `[系统通知 ${timeStr}]: 用户在情侣账本中记了一笔。类型：${data.type === 'expense' ? '支出' : '收入'}，金额：${data.amount}元，项目：${data.category}，备注：“${data.note || '无'}”。\n当前本月总支出：${data.monthExpense}元。`;
            targets = friends.filter(f => f.isLover && !f.isGroup);
            break;

        case 'mood': // 心情打卡 -> 通知所有情侣
            messageContent = `[系统通知 ${timeStr}]: 用户更新了今日心情日历。心情：【${data.mood}】。${data.isPeriod ? '(备注：生理期)' : ''}`;
            targets = friends.filter(f => f.isLover && !f.isGroup);
            break;

      
        case 'letter': // 写情书
            // 【修改】现在把 data.content (信件内容) 也加进去了
            messageContent = `[系统通知 ${timeStr}]: 用户在情侣空间为你写了一封情书。\n标题：“${data.title}”\n内容：“${data.content}”`;
            if (targetId) targets = [friends.find(f => f.id === targetId)].filter(Boolean);
            break;

        case 'lovers_moment': // 【新增】情侣空间发动态
            messageContent = `[系统通知 ${timeStr}]: 用户在情侣空间发布了一条甜蜜动态。\n内容：“${data.content || '(分享图片)'}”${data.hasImage ? ' [含图片]' : ''}`;
            // 发送给当前情侣对象
            if (targetId) targets = [friends.find(f => f.id === targetId)].filter(Boolean);
            break;

       

        case 'whisper': // 写悄悄话 -> 通知指定对象
            messageContent = `[系统通知 ${timeStr}]: 用户在情侣空间贴了一张悄悄话便签。内容：“${data.content}”。`;
            if (targetId) targets = [friends.find(f => f.id === targetId)].filter(Boolean);
            break;

        case 'check_phone': // 查手机 -> 通知指定对象
            messageContent = `[系统通知 ${timeStr}]: 用户刚刚解锁并查看了你的模拟手机，正在浏览【${data.appName}】APP的内容。`;
            if (targetId) targets = [friends.find(f => f.id === targetId)].filter(Boolean);
            break;
            
        default:
            console.warn("未知的活动广播类型:", activityType);
            return;
    }

    // 2. 批量发送消息 (只存入数据库，不一定非要触发回复)
    for (const friend of targets) {
        // 保存为 system_tip 类型的消息
        // isOffline=true/false 并不重要，因为这是插在历史记录里的
        const msg = await saveChatMessage(
            friend.id, 
            'system', 
            messageContent, 
            '', 
            null, 
            'system_tip' // 这种类型的消息通常不会直接显示在气泡里，或者样式很淡
        );

       
        
        console.log(`已向 ${friend.name} 广播活动: ${activityType}`);
    }
}

/**
 * 【核心新增】AI活动广播系统 (无删减完整版)
 * 将AI的自主行为（发帖、写信等）转化为系统记忆，存入聊天记录。
 */
async function broadcastAiActivity(activityType, data, friendId) {
    const timeStr = new Date().toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    let messageContent = "";

    switch (activityType) {
        case 'ai_whisper': 
            // 悄悄话：保留完整内容
            messageContent = `[系统通知 ${timeStr}]: (记忆回溯) 你在情侣空间贴了一张悄悄话。内容：“${data.content}”`;
            break;

        case 'ai_letter': 
            // 情书：保留完整内容
            // 先把 HTML 的换行标签转为真正的换行，再去掉其他标签，保留所有文字
            let fullLetterText = data.content
                .replace(/<br\s*\/?>/gi, '\n') // 把 <br> 变成换行
                .replace(/<\/p>/gi, '\n\n')    // 把 </p> 变成双换行
                .replace(/<[^>]+>/g, '')       // 去掉剩下的标签
                .trim();
            
            messageContent = `[系统通知 ${timeStr}]: (记忆回溯) 你在情侣空间给用户写了一封情书。\n标题：“${data.title}”\n内容全文：\n“${fullLetterText}”`;
            break;

        case 'ai_xhs': 
            // 小红书帖子：移除 .substring，保留完整内容
            messageContent = `[系统通知 ${timeStr}]: (记忆回溯) 你在小红书发布了新帖。内容：“${data.content}”`;
            break;

        case 'ai_moment': 
            // 动态：保留完整内容
            messageContent = `[系统通知 ${timeStr}]: (记忆回溯) 你发布了一条动态。内容：“${data.content}”`;
            break;

        case 'ai_lovers_moment': 
            // 情侣动态：保留完整内容
            messageContent = `[系统通知 ${timeStr}]: (记忆回溯) 你在情侣空间发布了甜蜜动态。内容：“${data.content}”`;
            break;

        case 'family_card_expense': 
            // 亲属卡：保留完整信息
            messageContent = `[系统通知 ${timeStr}]: 扣款通知。用户使用你的亲属卡消费了 ¥${data.amount}。用途：${data.target}。`;
            break;
            
        default: return;
    }

    // 保存为隐形系统消息 (system_tip)
    await saveChatMessage(friendId, 'system', messageContent, '', null, 'system_tip');
    console.log(`已生成AI活动记忆 (无删减版): ${activityType}`);
}

/**
 * [新增] 执行AI自动换头像逻辑
 * @param {string} friendId - 好友ID
 * @param {number} targetIndex - 目标图片索引 (1=用户发的最新一张, 2=倒数第二张...)
 * @returns {boolean} - 是否成功更换
 */
async function executeAiChangeAvatar(friendId, targetIndex) {
    const friend = friends.find(f => f.id === friendId);
    if (!friend) return false;

    const history = chatHistories[friendId] || [];
    
    // 1. 筛选出所有【用户发送】且类型为【图片】的消息
    // 使用 reverse() 让最新的排在前面，方便按 index 查找
    const userImages = history
        .filter(m => m.type === 'sent' && m.contentType === 'image')
        .reverse();

    // 2. 根据索引找到目标消息
    // targetIndex 是 1-based (AI习惯), 数组是 0-based
    const targetMsg = userImages[targetIndex - 1];

    if (targetMsg && targetMsg.content) {
        console.log(`[自动换头像] 找到图片消息ID: ${targetMsg.id}, 正在更换...`);
        
        // 3. 更新好友数据
        friend.avatarImage = targetMsg.content; // content 里存的是 base64 图片数据
        
        // 4. 保存到数据库
        await dbManager.set('friends', friend);
        
        // 5. 立即刷新 UI
        updateFriendList(); // 刷新左侧/主页好友列表

        // 如果当前正在和该好友聊天，需要刷新聊天界面里的所有头像
        if (currentChatFriendId === friendId) {
            // 刷新标题栏右侧的“...”菜单里的可能存在的头像
            // 最重要的是刷新消息列表里的头像
            // 方法A: 简单粗暴，重新渲染整个聊天记录 (推荐，不会出错)
            renderInitialMessages();
            
            // 方法B (可选优化): 只遍历 DOM 替换 img src，但考虑到 renderInitialMessages 也不慢，直接重绘更稳妥。
        }

        // 弹出提示告知用户
        showToast(`${friend.name} 已更换新头像`);
        return true;
    } else {
        console.warn(`[自动换头像] 未找到符合条件的图片。Index: ${targetIndex}, Available: ${userImages.length}`);
        return false;
    }
}

// ===============================================================
// START: 谁是卧底 (Undercover) 完整游戏逻辑 V2.0
// ===============================================================

// --- 1. 游戏初始化与设置 ---

// 打开游戏设置弹窗
function openUndercoverGameSelect() {
    // 渲染好友选择列表
    const list = document.getElementById('ucFriendSelectList');
    list.innerHTML = '';
    
    // 筛选非群聊好友
    friends.filter(f => !f.isGroup).forEach(friend => {
        const item = document.createElement('div');
        item.className = 'multi-select-item';
        item.style.padding = '8px';
        item.innerHTML = `
            <input type="checkbox" id="uc-friend-${friend.id}" value="${friend.id}">
            <label for="uc-friend-${friend.id}" style="margin-left:8px; flex:1;">${friend.remark || friend.name}</label>
        `;
        list.appendChild(item);
    });

    // 默认选中4人局
    selectUcMode(4);
    document.getElementById('undercoverSetupModal').classList.add('show');
    hideFunctionMenus(); // 关闭加号菜单
}

function closeUcSetupModal() {
    document.getElementById('undercoverSetupModal').classList.remove('show');
}

// 切换人数模式
function selectUcMode(num) {
    ucState.mode = num;
    document.querySelectorAll('#undercoverSetupModal .uc-mode-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById(`ucMode${num}`).classList.add('active');
}

// 点击“开始游戏”
async function startUndercoverGameInit() {
    const selectedCheckboxes = document.querySelectorAll('#ucFriendSelectList input:checked');
    const selectedFriendIds = Array.from(selectedCheckboxes).map(cb => cb.value);

    // 校验人数
    if (selectedFriendIds.length === 0) return alert("请至少邀请一位好友！");
    if (selectedFriendIds.length + 1 > ucState.mode) return alert(`人数超标！当前模式最多 ${ucState.mode} 人 (含你自己)`);

    closeUcSetupModal();
    
    // 1. 随机选词
    const wordPair = UC_WORDS[Math.floor(Math.random() * UC_WORDS.length)];
    // 50%概率决定哪个是平民词
    if (Math.random() > 0.5) {
        ucState.civilianWord = wordPair[0];
        ucState.spyWord = wordPair[1];
    } else {
        ucState.civilianWord = wordPair[1];
        ucState.spyWord = wordPair[0];
    }

    // 2. 构建玩家列表
    ucState.players = [];
    
    // 2.1 添加用户自己
    ucState.players.push({
        id: 'user',
        name: userProfile.name,
        avatar: userProfile.avatarImage || userProfile.name[0],
        isImage: !!userProfile.avatarImage,
        isUser: true,
        isAiFriend: false,
        isDead: false,
        role: 'civilian', // 暂时占位，后面洗牌
        word: ''
    });

    // 2.2 添加选中的AI好友
    selectedFriendIds.forEach(fid => {
        const f = friends.find(item => item.id === fid);
        ucState.players.push({
            id: f.id,
            name: f.remark || f.name,
            avatar: f.avatarImage || (f.avatar || f.name[0]),
            isImage: !!f.avatarImage,
            isUser: false,
            isAiFriend: true,
            friendData: f, // 保存引用以便读取人设
            isDead: false
        });
    });

    // 2.3 自动补全 NPC
    while (ucState.players.length < ucState.mode) {
        const npcName = UC_NPC_NAMES[Math.floor(Math.random() * UC_NPC_NAMES.length)];
        ucState.players.push({
            id: `npc_${Date.now()}_${Math.random()}`,
            name: npcName,
            avatar: passerbyAvatarUrls[Math.floor(Math.random() * passerbyAvatarUrls.length)],
            isImage: true,
            isUser: false,
            isAiFriend: false,
            isDead: false,
            roleDesc: "性格随和的路人，说话比较简短。" 
        });
    }

    // --- 【核心修改：打乱座位顺序】 ---
    // 使用 Fisher-Yates 洗牌算法，彻底打乱玩家数组
    for (let i = ucState.players.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ucState.players[i], ucState.players[j]] = [ucState.players[j], ucState.players[i]];
    }
    // -----------------------------

    // 3. 分配身份 (在打乱座位后进行)
    const spyCount = ucState.mode === 8 ? 2 : 1;
    
    // 再次生成索引数组并打乱，决定谁是卧底
    let indices = Array.from({length: ucState.mode}, (_, i) => i);
    indices.sort(() => Math.random() - 0.5);
    
    // 前 spyCount 个是卧底
    const spyIndices = indices.slice(0, spyCount);
    
    ucState.players.forEach((p, idx) => {
        if (spyIndices.includes(idx)) {
            p.role = 'spy';
            p.word = ucState.spyWord;
        } else {
            p.role = 'civilian';
            p.word = ucState.civilianWord;
        }
        // 初始化游戏状态数据
        p.voteCount = 0;
        p.description = ""; 
    });

    // 4. UI 初始化：跳转页面并渲染头像
    setActivePage('undercoverGameScreen');
    renderUcGameInterface();
    
    // 5. 弹出“查看词语”遮罩
    const userPlayer = ucState.players.find(p => p.isUser);
    
    // 在弹窗上显示用户的号码，方便确认
    const userSeatNumber = ucState.players.indexOf(userPlayer) + 1;
    const titleDiv = document.querySelector('#undercoverWordModal .modal-content div:first-child');
    if (titleDiv) titleDiv.textContent = `你是 ${userSeatNumber} 号，你的身份词是`;

    document.getElementById('ucUserWordDisplay').textContent = userPlayer.word;
    document.getElementById('ucUserWordDisplay').style.color = '#fff';
    document.getElementById('undercoverWordModal').classList.add('show');
    
    // 隐藏顶部的词语，等用户确认后再显示
    document.getElementById('ucMyWordSmall').textContent = "???"; 
}

// 用户点击“记住了”
function confirmUcWord() {
    document.getElementById('undercoverWordModal').classList.remove('show');
    
    // 在顶部吊牌显示词语
    const userPlayer = ucState.players.find(p => p.isUser);
    document.getElementById('ucMyWordSmall').textContent = userPlayer.word;
    
    addUcLog('系统', `游戏开始！本局共 ${ucState.mode} 人，其中 ${ucState.mode === 8 ? 2 : 1} 名卧底。`, 'sys');
    
    // 启动第一轮
    ucState.currentRound = 1;
    ucState.currentTurnIndex = 0;
    startDescriptionPhase();
}

// 渲染游戏主界面 (左右两列布局)
function renderUcGameInterface() {
    const leftCol = document.getElementById('ucLeftCol');
    const rightCol = document.getElementById('ucRightCol');
    leftCol.innerHTML = '';
    rightCol.innerHTML = '';
    document.getElementById('ucChatLog').innerHTML = '<div class="uc-log-sys">游戏开始</div>';

    // 自动分配左右列
    const midPoint = Math.ceil(ucState.mode / 2);

    ucState.players.forEach((p, index) => {
        const card = document.createElement('div');
        card.className = 'uc-player-card';
        card.id = `uc-player-${index}`;
        card.onclick = () => handleUcPlayerClick(index); // 绑定点击投票事件

        // 头像样式处理
        const bgStyle = p.isImage 
            ? `background-image: url('${p.avatar}')` 
            : 'background-color: #333; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 24px; font-weight: bold;';
        
        const content = p.isImage ? '' : p.avatar;

        card.innerHTML = `
            <div class="uc-num-tag">${index + 1}</div>
            <div class="uc-avatar ${p.isDead ? 'dead' : ''}" style="${bgStyle}">${content}</div>
            <div class="uc-name">${p.name}</div>
            <!-- 气泡 -->
            <div class="uc-bubble" id="uc-bubble-${index}"></div>
            <!-- 票数标记 (修改点：加了 style="display: none;" 让它一开始隐藏) -->
            <div class="uc-vote-badge" id="uc-vote-${index}" style="display: none;">0</div>
        `;

        if (index < midPoint) {
            leftCol.appendChild(card);
        } else {
            rightCol.appendChild(card);
        }
    });
}

// --- 2. 游戏流程：描述阶段 ---

async function startDescriptionPhase() {
    ucState.phase = 'describing';
    addUcLog('系统', `=== 第 ${ucState.currentRound} 轮描述开始 ===`, 'sys');
    
    // 更新顶部轮次徽章
    document.getElementById('ucRoundInfo').textContent = `第 ${ucState.currentRound} 轮描述`;

    // 【修改点在此】将 ucVoteBar 改为 ucVoteArea
    // 隐藏底部投票栏，显示状态栏
    const voteArea = document.getElementById('ucVoteArea');
    if (voteArea) voteArea.style.display = 'none';
    
    document.getElementById('ucInputArea').style.display = 'none';
    document.getElementById('ucWaitArea').style.display = 'block';

    // 开始流转 (这行代码之前因为报错没有执行，现在可以执行了)
    processNextTurn();
}

// [修改版] 流程控制：描述 -> 推理 -> 投票
async function processNextTurn() {
    // 1. 检查是否所有人都完成了当前环节
    if (ucState.currentTurnIndex >= ucState.players.length) {
        if (ucState.phase === 'describing') {
            // 描述结束 -> 进入推理环节
            setTimeout(startReasoningPhase, 1000);
        } else if (ucState.phase === 'reasoning') {
            // 推理结束 -> 进入投票环节
            setTimeout(startVotingPhase, 1000);
        }
        return;
    }

    const player = ucState.players[ucState.currentTurnIndex];
    
    // 如果玩家已出局，直接跳过
    if (player.isDead) {
        ucState.currentTurnIndex++;
        processNextTurn();
        return;
    }

    // --- 高亮当前发言玩家 ---
    document.querySelectorAll('.uc-player-card').forEach(c => c.classList.remove('speaking'));
    const currentCard = document.getElementById(`uc-player-${ucState.currentTurnIndex}`);
    if(currentCard) currentCard.classList.add('speaking');

    // 根据当前阶段设置提示语
    let actionText = ucState.phase === 'describing' ? '描述' : '推理发言';
    let placeholderText = ucState.phase === 'describing' ? '请描述你的词语...' : '分析局势，指出谁是卧底...';

    if (player.isUser) {
        // === 用户回合 ===
        updateUcStatus('wait'); 
        
        document.getElementById('ucWaitArea').style.display = 'none';
        document.getElementById('ucInputArea').style.display = 'flex';
        
        const input = document.getElementById('ucDescInput');
        input.value = '';
        input.placeholder = placeholderText; // 更新提示词
        input.focus();
        
        showToast(`轮到你${actionText}了`);
    } else {
        // === AI 回合 ===
        document.getElementById('ucInputArea').style.display = 'none';
        document.getElementById('ucWaitArea').style.display = 'block';
        
        updateUcStatus('loading', `${player.name} 正在思考${actionText}...`);
        
        // 模拟思考时间
        await new Promise(r => setTimeout(r, 1500 + Math.random() * 1000));
        
        if (ucState.phase === 'describing') {
            await aiUcSpeak(player);
        } else {
            // 调用新的推理函数
            await aiUcReasoning(player);
        }
        
        // 环节完毕，进入下一位
        ucState.currentTurnIndex++;
        processNextTurn();
    }
}

// [修改版] 用户提交 (兼容描述和推理)
function submitUcDescription() {
    const input = document.getElementById('ucDescInput');
    const text = input.value.trim();
    if (!text) return showToast("内容不能为空");
    
    const userPlayer = ucState.players.find(p => p.isUser);

    // --- 描述阶段的特殊检查 ---
    if (ucState.phase === 'describing') {
        // 犯规检查
        if (text.includes(userPlayer.word)) {
            return alert(`犯规警告：描述中不能包含词语“${userPlayer.word}”！请重写。`);
        }
        // 保存描述记录 (供AI后续参考)
        userPlayer.description = text; 
    }

    // 1. 显示气泡
    showUcBubble(ucState.currentTurnIndex, text);
    
    // 2. 记录日志 (推理阶段用不同颜色或标记)
    addUcLog(userPlayer.name, text, 'user');
    
    // 3. 下一位
    ucState.currentTurnIndex++;
    processNextTurn();
}

/**
 * [V4 模糊描述 + 熟人竞技版] AI 描述阶段核心逻辑
 * 优化：
 * 1. 描述模糊化：只描述一个特点，防止爆狼。
 * 2. 熟人感：知道几号是用户，说话语气自然熟络。
 * 3. 专注游戏：禁止调情，专注逻辑。
 */
async function aiUcSpeak(player) {
    const settings = await getGameEffectiveSettings();
    if (!settings.apiUrl) {
        handleAiSpeakResult(player, "这个东西...平时挺常见的。");
        return;
    }

    // 1. 获取本局所有历史描述 (查重用)
    const allPastDescriptions = ucState.players
        .filter(p => p.descriptionHistory && p.descriptionHistory.length > 0)
        .map(p => `${p.name}: "${p.descriptionHistory.join('", "')}"`)
        .join('\n');
    
    const fullGameLog = getFullGameLogContext();

    // --- 2. 获取关系与记忆上下文 (描述阶段：专注模式) ---
    const userIdx = ucState.players.findIndex(p => p.isUser);
    const userSeatNum = userIdx + 1; // 用户的座位号

    let relationshipContext = "";

    if (player.isAiFriend) {
        const personaId = player.friendData.activeUserPersonaId || 'default_user';
        const persona = userPersonas.find(p => p.id === personaId) || userProfile;

        relationshipContext = `
        【社交关系：熟人局】
        - 场上的 **${userSeatNum}号玩家** 就是你的老熟人/朋友 "${persona.name}"。
        - **指令**：
          1. **拒绝陌生感**：不要对他客气，就像平时群聊一样自然。
          2. **拒绝调情**：现在是烧脑游戏时间！我们要认真玩游戏，不要在这里谈情说爱，那样很尴尬。要表现出胜负欲。
          3. **称呼**：可以直接叫他"${userSeatNum}号"，也可以偶尔带入平时对他的称呼，但重点是描述词语。
        `;
    } else {
        relationshipContext = `【身份】你是路人玩家，性格：${player.roleDesc || "普通"}。你跟${userSeatNum}号(用户)不熟，公事公办。`;
    }

    // --- 3. 构建游戏策略 (核心：模糊化) ---
    let strategyContext = "";
    if (player.role === 'spy') {
        strategyContext = `
        **【你的底牌】**: 你是**卧底**！(你的词是：${player.word})
        **【生存策略 - 极度模糊】**: 
        1. 你不知道平民的词是什么，所以**绝对不要描述太具体**！
        2. **万金油战术**：只描述这个东西最宽泛的属性。例如：如果是“苹果”，不要说“红色的水果”，要说“是个圆的东西”或者“能吃”。
        3. **模仿**：顺着上一位玩家的话说，但要更模棱两可。`;
    } else {
        strategyContext = `
        **【你的底牌】**: 你是**平民**。(你的词是：${player.word})
        **【生存策略 - 朦胧美】**: 
        1. **不要太直白！** 如果你描述得太清楚（比如直接说出它是干嘛的），卧底马上就猜到了！
        2. **只说一点点**：只描述它的**某一个**侧面特征（例如只说颜色，或者只说材质，或者只说一个抽象的感觉）。
        3. **示例**：如果词是“眼镜”，不要说“戴在眼睛上的”，要说“由两个圈组成”或者“有的有框有的没框”。`;
    }

    const prompt = `
【游戏】: 谁是卧底
【当前阶段】: 描述阶段
【你的词语】: **【 ${player.word} 】** (这是你的底牌)

【情报库】
${relationshipContext}

${strategyContext}

【全局游戏记录】
${fullGameLog}

【查重列表 (禁止重复别人的话)】
${allPastDescriptions || "暂无描述"}

【任务】: 请用**一句话**描述你的词语。

【【【模糊化描述铁律 (必须严格遵守)】】】
1.  **禁止定义**：严禁使用“这是一种...”这样的定义句。
2.  **侧面描写**：请只从以下**一个**角度切入：[外观 / 材质 / 使用场景 / 给人的感觉 / 抽象隐喻]。
3.  **含糊其辞**：要让队友能懂，但让卧底（或者如果你是卧底，让平民）觉得模棱两可。**越像谜语越好。**
4.  **字数**：控制在 20 字以内。短一点更像真的在玩游戏。

【【【口语铁律】】】
1.  **禁止废话**：严禁以“嗯…”、“怎么说呢”开头。
2.  **自然语气**：如果是熟人，语气可以随意点，比如“这玩意儿我家也有”、“反正我不喜欢吃”。

现在，请给出你的描述（纯文本，不要引号）：`;

    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: settings.modelName, messages: [{ role: 'user', content: prompt }], temperature: 0.8 }) // 温度稍微调低一点，让逻辑更稳
        });
        const data = await response.json();
        let content = data.choices[0].message.content.trim().replace(/^["“”]|["“”]$/g, '');
        
        // 二次防爆检查
        if (content.includes(player.word)) {
            content = content.replace(new RegExp(player.word, 'g'), '这东西');
        }
        
        handleAiSpeakResult(player, content);
        
    } catch (e) {
        console.error("AI发言失败", e);
        await handleGameApiError(
            e, 
            () => aiUcSpeak(player),
            () => handleAiSpeakResult(player, "（看着天花板）我想想...是个好东西。") 
        );
    }
}

// 配合上面的修改，需要微调 handleAiSpeakResult
function handleAiSpeakResult(player, text) {
    // 1. 如果是描述阶段，存入 description
    if (ucState.phase === 'describing') {
        player.description = text;
        if (!player.descriptionHistory) player.descriptionHistory = [];
        player.descriptionHistory.push(text);
    } 
    // 2. 【新增】如果是推理阶段，存入 currentReasoning
    else if (ucState.phase === 'reasoning') {
        player.currentReasoning = text;
    }

    showUcBubble(ucState.currentTurnIndex, text);
    // 这里的日志记录保持不变
    addUcLog(player.name, text);
    updateUcStatus('wait');
}

// --- 3. 投票阶段 ---

/**
 * [修复版] 启动投票环节
 * 修复：防止已出局玩家的状态在初始化时被错误重置，导致死锁。
 */
function startVotingPhase() {
    ucState.phase = 'voting';
    
    // 移除所有人的发言高亮
    document.querySelectorAll('.uc-player-card').forEach(c => c.classList.remove('speaking'));
    
    addUcLog('系统', `=== 发言结束，请点击头像投票 ===`, 'sys');
    document.getElementById('ucRoundInfo').textContent = `第 ${ucState.currentRound} 轮投票`;
    
    // 隐藏发言区域
    document.getElementById('ucInputArea').style.display = 'none';
    document.getElementById('ucWaitArea').style.display = 'none';
    
    // 重置所有人得票数
    ucState.players.forEach(p => p.voteCount = 0);

    // 重置 AI 投票状态
    ucState.aiVotingComplete = false;
    
    // 隐藏票数标记
    document.querySelectorAll('.uc-vote-badge').forEach(el => {
        el.style.display = 'none';
        el.textContent = '0';
    });

    const voteArea = document.getElementById('ucVoteArea');
    const userPlayer = ucState.players.find(p => p.isUser);

    // 【核心修复逻辑】
    // 必须在最后时刻决定 userHasVoted 的状态，防止被覆盖
    if (userPlayer.isDead) {
        // === 情况 A: 用户已出局 ===
        // 1. 隐藏投票按钮
        voteArea.style.display = 'none';
        
        // 2. 【关键】直接标记为“已投票”（视为自动弃票），这样系统就不会等你点击了
        ucState.userHasVoted = true; 
        
        updateUcStatus('loading', '你已出局，正在围观投票...');
    } else {
        // === 情况 B: 用户存活 ===
        // 1. 显示投票按钮
        voteArea.style.display = 'block';
        
        // 2. 标记为“未投票”，等待用户操作
        ucState.userHasVoted = false;
        
        // 渲染按钮
        voteArea.innerHTML = `
            <div style="display: flex; flex-direction: column; align-items: center; gap: 10px; width: 100%;">
                <div style="color: #999; font-size: 12px; font-weight: 500;">请点击上方头像进行投票</div>
                <button class="uc-btn" style="background: #f5f5f5 !important; color: #666 !important; width: 80%; border-radius: 30px; height: 40px; font-size: 14px; box-shadow: none; border: 1px solid #ddd;" onclick="handleUserAbstain()">弃 票</button>
            </div>
        `;
        
        updateUcStatus('loading', '等待全员投票中...');
    }
    
    // 开始 AI 投票
    aiUcVoting();
    
    // 【新增保险】如果用户已死，立即检查一次是否可以直接结算
    // (防止 AI 跑得太快，在 userHasVoted 被设置前就检查完了)
    if (userPlayer.isDead) {
        checkVotingComplete();
    }
}

// 用户点击头像投票
function handleUcPlayerClick(index) {

const userPlayer = ucState.players.find(p => p.isUser);
    if (userPlayer.isDead) {
        return showToast("你已出局，无法投票");
    }

    // 只有在投票阶段才响应
    if (ucState.phase !== 'voting') return;
    
    const target = ucState.players[index];
    
    // 基础校验
    if (target.isDead) return showToast("该玩家已淘汰，不可投票");
    if (target.isUser) return showToast("不能投自己");
    if (ucState.userHasVoted) return showToast("你已经投过票了，请等待结算");
    
    // --- 执行投票逻辑 ---
    
    // 1. 标记用户已投票
    ucState.userHasVoted = true;
    
    // 2. 增加目标票数
    target.voteCount++;
    
    // 3. 视觉反馈：给被选中的卡片加红框（这是原有的选中样式）
    document.querySelectorAll('.uc-player-card').forEach(c => c.classList.remove('vote-target'));
    const targetCard = document.getElementById(`uc-player-${index}`);
    if (targetCard) targetCard.classList.add('vote-target');
    
    // --- 【新增】可视化投票标记与日志 ---
    
    // 4. 获取用户自己的索引
    const userIndex = ucState.players.findIndex(p => p.isUser);
    
    // 5. 在目标头像旁显示“用户号码”标记
    showUcVotingMark(userIndex, index);

    // 6. 同步信息到底部日志区
    const voterName = `${userIndex + 1}号(我)`;
    const targetName = `${index + 1}号(${target.name})`;
    // type传 'normal' 或留空，根据你的 addUcLog 实现，这里用黑色字体显示
    addUcLog(voterName, `投给了 ${targetName}`);
    
    // 7. 检查是否所有人都投完了（触发结算）
    checkVotingComplete();
}

function checkVotingComplete() {
    // 只有当用户投了，且AI也都投完了，才结算
    if (ucState.userHasVoted && ucState.aiVotingComplete) {
        // 延迟一秒进入结算，让用户看到“已投票”的状态
        setTimeout(settleVoting, 1000);
    }
}

/**
 * [修正版] 投票结算逻辑：保护未结束游戏时的词语隐私
 */
function settleVoting() {
    ucState.userHasVoted = false;
    ucState.aiVotingComplete = false;
    document.getElementById('ucVoteArea').style.display = 'none';
    document.getElementById('ucWaitArea').style.display = 'block';
    updateUcStatus('wait');

    let maxVotes = 0;
    let candidates = []; 
    ucState.players.forEach((p, idx) => {
        if (!p.isDead) {
            if (p.voteCount > maxVotes) {
                maxVotes = p.voteCount;
                candidates = [idx];
            } else if (p.voteCount === maxVotes && maxVotes > 0) {
                candidates.push(idx);
            }
        }
    });

    let resultTitle = "";
    let resultBody = "";
    let eliminatedPlayer = null;
    let isDraw = false;

    if (candidates.length === 0) {
        resultTitle = "无人出局";
        resultBody = "本轮无人投票。";
        isDraw = true;
    } else if (candidates.length > 1) {
        resultTitle = "平票";
        resultBody = `最高票数 ${maxVotes} 票，出现平票！<br>无人出局，游戏继续。`;
        isDraw = true;
    } else {
        const idx = candidates[0];
        eliminatedPlayer = ucState.players[idx];
        const roleText = eliminatedPlayer.role === 'spy' ? '卧底' : '平民';
        const color = eliminatedPlayer.role === 'spy' ? '#ff6b35' : '#ff3b30';

        // --- 【核心修正逻辑开始】 ---
        // 提前模拟计算：如果这个人死了，游戏会不会结束？
        let tempSpies = ucState.players.filter(p => !p.isDead && p.role === 'spy').length;
        let tempCivilians = ucState.players.filter(p => !p.isDead && p.role === 'civilian').length;
        
        if (eliminatedPlayer.role === 'spy') tempSpies--;
        else tempCivilians--;

        // 判定是否达到结束条件
        const isGameEnding = (tempSpies === 0 || tempSpies >= tempCivilians);

        resultTitle = "投票结果";
        resultBody = `
            <div style="text-align:center; display: flex; flex-direction: column; gap: 5px; padding: 5px 0;">
                <div style="font-size:22px; font-weight:bold; line-height: 1.2;">${eliminatedPlayer.name} 出局！</div>
                <div style="font-size:15px; color:#666; margin: 0;">TA的身份是：<span style="color:${color}; font-weight:bold; font-size:18px;">${roleText}</span></div>
                <!-- 【关键修改】：只有游戏结束才显示词语 -->
                ${isGameEnding ? `<div style="font-size:13px; color:#999; margin: 0;">词语：${eliminatedPlayer.word}</div>` : ''}
            </div>
        `;
        // --- 【核心修正逻辑结束】 ---
    }

    const tempModal = document.createElement('div');
    tempModal.className = 'modal show';
    tempModal.style.zIndex = '11000';
    
    tempModal.innerHTML = `
        <div class="modal-content">
            <div class="modal-title" style="font-weight: 800;">${resultTitle}</div>
            <div style="margin-bottom: 20px; text-align: center;">${resultBody}</div>
            <div class="modal-buttons">
                <button id="tempVoteConfirmBtn" class="modal-btn modal-btn-confirm" style="background:#000;">确定</button>
            </div>
        </div>
    `;

    document.body.appendChild(tempModal);

    document.getElementById('tempVoteConfirmBtn').onclick = () => {
        tempModal.remove();
        
        document.querySelectorAll('.uc-vote-marks-container').forEach(el => el.remove());
        document.querySelectorAll('.uc-player-card').forEach(c => c.classList.remove('vote-target'));

        if (!isDraw && eliminatedPlayer) {
            eliminatedPlayer.isDead = true;
            const avatarEl = document.querySelector(`#uc-player-${candidates[0]} .uc-avatar`);
            if(avatarEl) avatarEl.classList.add('dead');
            
            addUcLog('系统', `${eliminatedPlayer.name} 出局！身份：${eliminatedPlayer.role === 'spy' ? '卧底' : '平民'}`, 'sys');
            
            checkGameEnd();
        } else {
            if (candidates.length > 1) addUcLog('系统', `平票，无人出局。`, 'sys');
            setTimeout(nextRound, 500);
        }
    };
}

// 检查游戏是否结束
function checkGameEnd() {
    const spiesAlive = ucState.players.filter(p => !p.isDead && p.role === 'spy').length;
    const civiliansAlive = ucState.players.filter(p => !p.isDead && p.role === 'civilian').length;
    
    // 胜利条件：
    // 1. 卧底全部出局 -> 平民胜
    // 2. 卧底人数 >= 平民人数 -> 卧底胜 (控场)
    
    if (spiesAlive === 0) {
        showGameOverModal(true); // 平民胜
    } else if (spiesAlive >= civiliansAlive) {
        showGameOverModal(false); // 卧底胜
    } else {
        // 游戏继续
        setTimeout(nextRound, 4000); // 留时间给用户看结果
    }
}

// 准备下一轮
