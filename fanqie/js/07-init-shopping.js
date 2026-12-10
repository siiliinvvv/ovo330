async function deleteApiPreset(event, presetId) {
            event.stopPropagation();
            const preset = apiPresets.find(p => p.id === presetId);

            showConfirm(`确定要删除预设“${preset.name}”吗？`, async (confirmed) => {
                if (!confirmed) return;

                // --- 核心修复在这里 ---
                // 1. 直接从数据库中删除这条记录
                await dbManager.delete('apiPresets', presetId);

                // 2. 更新内存中的数组，移除这一项
                apiPresets = apiPresets.filter(p => p.id !== presetId);

                // 3. 重新渲染UI列表，让它从界面上消失
                renderApiPresetList(); 
                // --- 修复结束 ---

                // 注意：我们不再需要调用通用的 saveData() 函数
                showAlert('预设已删除。');
            });
        }

// ▼▼▼ 将这个新函数粘贴到 <script> 的末尾 ▼▼▼

/**
 * 核心功能：切换群聊的记忆互通状态
 */
async function toggleMemorySharing() {
    const group = friends.find(f => f.id === currentChatFriendId);
    if (!group || !group.isGroup) return;

    const isEnabled = document.getElementById('memorySharingToggle').checked;
    group.memorySharingEnabled = isEnabled;

    await saveData();
    showAlert(`记忆互通功能已${isEnabled ? '开启' : '关闭'}！`);
}

   
   
    
function initialize() {
    document.getElementById('me-page').classList.add('active');
    navigationStack = ['me-page'];
    renderHomePage();
    renderLogisticsPage();
    renderShoppingCategories();
    // 修正：确保在初始化时，如果productsData有内容，则渲染第一个分类
    if (Object.keys(productsData).length > 0) {
        renderTickets(Object.keys(productsData)[0]);
    }
    renderPrivateGallery();
    renderPendingList();
    renderCollection();
    updateNavUI();
    // renderCharList() 不再需要在这里调用，因为它会在点击“更多”时被调用
}
// ▲▲▲ 替换到此结束 ▲▲▲

    
    const style = document.createElement('style');
    style.textContent = `@keyframes slideDown { from { transform: translate(-50%, -20px); opacity: 0; } to { transform: translate(-50%, 0); opacity: 1; } } @keyframes slideUp { from { transform: translate(-50%, 0); opacity: 1; } to { transform: translate(-50%, -20px); opacity: 0; } }`;
    document.head.appendChild(style);
    
   

// --- 新增：购物App内API配置页面的专属功能函数 ---

// ▼▼▼ 请用这个【V2 - 智能刷新版】，替换旧的 refreshShoppingProducts 函数 ▼▼▼

/**
 * 核心功能：刷新当前商品分类的商品列表 (V6 - 智能识别页面版)
 */
async function refreshShoppingProducts() {
    const refreshBtn = document.getElementById('shopping-refresh-btn');
    if (refreshBtn.classList.contains('spinning')) return;

    // 新增逻辑：判断当前是否在详情页
    const detailPage = document.getElementById('char-records-detail-page');
    if (detailPage && detailPage.classList.contains('active') && currentRecordType && currentShoppingCharId) {
        console.log(`[购物App刷新] 检测到在详情页，强制刷新“${currentRecordType}”...`);
        
        // 【核心修改】调用我们修复后的 handleRecordClick 函数，并传入 true 来强制刷新
        // 这个调用会处理所有的加载动画和内容渲染，我们无需再做其他事。
        await handleRecordClick(currentRecordType, true);
        
        return; // 刷新完详情页后，结束函数
    }

    // --- 以下是原来的代码，保持不变 ---
    const activeCategoryEl = categoryNavContainer.querySelector('.active');
    if (!activeCategoryEl) return;
    const category = activeCategoryEl.dataset.category;

    refreshBtn.classList.add('spinning');
    showToast(`正在为“${category}”生成10款新品...`);

    try {
        const newProducts = await generateProductsFromAI(category);

        if (category === '私享') {
            const invitationCard = productsData['私享'].find(p => p.type === 'invitation');
            if (invitationCard) {
                productsData['私享'] = [invitationCard, ...newProducts];
            } else {
                productsData['私享'] = newProducts;
            }
            renderPrivateGallery(); 
        } else {
            productsData[category] = newProducts;
        }

        renderTickets(category);
        showToast('新品已上架！');
        await saveData();
    } catch (error) {
        console.error('商品生成失败:', error);
        showAlert(`商品生成失败: ${error.message}`);
    } finally {
        refreshBtn.classList.remove('spinning');
    }
}


/**
 * 核心功能：调用AI为指定分类生成10个新商品 (V6 - 全分类定制版)
 * @param {string} category - 商品分类名称
 * @returns {Promise<Array<object>>} - 返回生成的商品对象数组
 */
async function generateProductsFromAI(category) {
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey) {
        throw new Error("请先在主系统或App内配置API信息。");
    }

    let prompt = `
    【任务】: 你是一个奢侈品牌“MODOU”的产品设计师/买手。你的任务是为我们的线上商店，严格根据下面的“分类”和“JSON格式示例”，创作10款全新的、富有创意和吸引力的商品。

    【品牌风格】: MODOU走的是高端、简约、有设计感的路线，注重材质、工艺和生活美学。

    【当前需要你创作的分类】: "${category}"

    【重要提示】: 你生成的 "image_description" 必须是一段详细、富有想象力、充满画面感的英文描述，因为它将直接用于一个强大的文生图AI模型来生成商品图片。

    【【【输出格式铁律 (必须严格遵守)】】】:
    你的回复必须是一个纯净的、完整的、语法正确的JSON数组 \`[]\`，其中包含10个商品对象。每个对象的结构必须严格遵循下方为你提供的“JSON格式示例”。`;

    let jsonFormatExample = '';

    switch(category) {
        case '服装':
            jsonFormatExample = `[ { "type": "clothing", "brand": "MODOU STANDARD", "title": "商品标题", "details": "材质或设计细节", "sku": "MD-25-XXX", "price": "价格", "image_description": "A high-fashion shot of a wool blazer, minimalist style, on a Parisian street, soft morning light." } ]`;
            break;
        case '百货':
            prompt += `\n【分类说明】: 百货分类主要包含高品质的家居用品、文具、香氛等提升生活品质的日常物品。`;
            // 修正：添加了 "price" 字段
            jsonFormatExample = `[ { "type": "department", "title": "商品系列标题", "features": ["特点1", "特点2"], "price": "价格", "image_description": "A flat lay of artisanal home goods, including a ceramic vase and scented candle, on a linen cloth." } ]`;
            break;
        case '外卖':
            prompt += `\n【分类说明】: 外卖分类主要包含适合单人或双人享用的外卖餐品、甜点、奶茶、粉面等。你必须根据items中的单价计算出总价，并填入顶层的price字段。`;
            // 修正：将 "store" 改为 "title"，并添加了 "price" 字段
            jsonFormatExample = `[ { "type": "delivery", "title": "店铺名称", "eta": "约 30 分钟", "items": [{"name": "主食或饮品名", "price": "单价"}, {"name": "小食名", "price": "单价"}], "price": "总价", "image_description": "A delicious-looking meal like gourmet pizza or a cup of bubble tea, presented beautifully in a delivery box." } ]`;
            break;
        // 在 generateProductsFromAI 函数内...

case '食品':
    prompt += `\n【分类说明】: 食品分类主要包含可在网店购买的、有包装的零食、酱料、冲饮等。`;
    
    // ▼▼▼ 在这里添加了新的、更具体的指令 ▼▼▼
    prompt += `\n【内容要求】: "title" 必须是一个虚构的、有创意的子品牌或店铺名，例如 "山涧茶事"、"味觉实验室"、"城市农夫" 等，**绝对不要**只使用主品牌名 "MODOU"。`;
    // ▲▲▲ 新增指令结束 ▲▲▲

    // 修正：将 "storeName" 改为 "title"，并添加了 "price" 字段
    jsonFormatExample = `[ { "type": "food", "title": "品牌或店铺名", "orderNo": "0XXX", "items": ["商品1", "商品2"], "price": "价格", "image_description": "Packaged gourmet food like artisanal jam jars or a box of fine chocolates." } ]`;
    break;
        case '玩乐':
            prompt += `\n【分类说明】: 玩乐分类主要生成各种场景的“券”，例如电影票、酒店住宿券、景区门票等。`;
            // 修正：添加了 "price" 字段
            jsonFormatExample = `[ { "type": "play", "eventType": "戏剧", "title": "《剧目名称》", "details": "场次或使用说明", "time": "19:30", "seat": "随机位置", "price": "价格", "image_description": "An artistic representation of a theater stage or a luxury hotel room." } ]`;
            break;
        case '美妆':
            jsonFormatExample = `[ { "type": "cosmetic", "brand": "MODOU BEAUTY", "title": "商品标题", "details": "色号或功效", "price": "价格", "image_description": "Close-up product shot of a luxury lipstick tube on a marble surface, with artistic light reflections." } ]`;
            break;
        case '盲盒':
            prompt += `\n【分类说明】: 盲盒分类是需要描述盲盒里的数量以及产品种类，保持神秘。`;
            jsonFormatExample = `[ { "type": "blindbox", "series": "SERIES N°XX", "title": "盲盒主题", "description": "盲盒内容描述", "price": "价格", "image_description": "A mysterious and artistic box with glowing light coming from inside." } ]`;
            break;
        case '海淘':
            prompt += `\n【分类说明】: 海淘分类是一个“二手市场”，专门售卖有故事的、高品质的二手奢侈品或设计师单品。`;
            jsonFormatExample = `[ { "type": "global", "brand": "品牌名", "title": "商品名", "price": "价格", "origin": "商品来源地或年份", "image_description": "A vintage luxury handbag or a classic designer coat, displayed in a retro style." } ]`;
            break;
        case '私享':
            prompt += `\n【分类说明】: 私享分类是我们的私密陈列室，专门探索身体与感官的美学。产品需要大胆、前卫且富有艺术感。创作范围应明确包含但不限于以下品类：设计独特的**按摩棒**（如秒潮风格）、小巧的**跳蛋**、高品质**润滑液**、艺术包装的**安全套**，以及充满想象力的**情趣内裤**和**角色扮演服装**（例如设计师款的**女仆装**、**护士服**等，生成的图片必须要真实，配色要柔和，禁止抽象）。`;
            jsonFormatExample = `[
                { "type": "gallery_item", "fileNo": "N°23", "title": "“潮汐” - 智能温感按摩棒", "price": "1880", "image_description": "A sleek, minimalist clitoral vibrator made of matte black silicone, resting on a dark silk sheet, with artistic shadows and light reflections." },
                { "type": "gallery_item", "fileNo": "N°24", "title": "“秘语” - 真丝蕾丝女仆套装", "price": "2580", "image_description": "A close-up shot focusing on the delicate black lace details of a high-end maid costume, draped over a vintage velvet chair." }
            ]`;
            break;
        default:
            prompt += `\n请为每件商品生成 "title", "price", "description" 和一个详细的 "image_description"。`;
            jsonFormatExample = `[ { "title": "...", "price": "...", "description": "...", "image_description": "A creative, abstract representation of the product concept." } ]`;
    }

    prompt += `\n【JSON格式示例 (严格遵守)】:\n${jsonFormatExample}\n现在，请开始你的创作。`;
    
    let generatedProducts;
    try {
        const textResponse = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: settings.modelName, messages: [{ role: 'user', content: prompt }], temperature: 0.8 })
        });
        if (!textResponse.ok) throw new Error(`文本生成API请求失败: ${textResponse.status}`);
        const textData = await textResponse.json();
        const responseText = textData.choices[0].message.content;
        const jsonMatch = responseText.match(/\[[\s\S]*\]/);
        if (!jsonMatch) throw new Error("AI未能返回有效的商品JSON数组。");
        generatedProducts = JSON.parse(jsonMatch[0]);
    } catch (error) {
        console.error("生成商品文本时出错:", error);
        throw error;
    }

    showToast('商品构思完成，正在生成专属图片...');
    
    const imageGenerationPromises = generatedProducts.map(async (product) => {
    if (product.price && typeof product.price === 'string') {
        // 使用正则表达式移除所有非数字和非小数点的字符
        product.price = product.price.replace(/[^\d.]/g, '');
    }
        const keywords = product.image_description || product.title || 'MODOU product';
        const sanitizedKeywords = keywords.replace(/[#&?=]/g, ''); 
        const fullImagePrompt = `MODOU brand style, high-end product photography, minimalist, clean background, ${keywords}`;
        product.img = `https://image.pollinations.ai/prompt/${encodeURIComponent(fullImagePrompt)}`;
        
        if (!product.type) {
            if (category === '私享') {
                product.type = 'gallery_item';
            } else {
                product.type = productsData[category][0].type;
            }
        }
        return product;
    });

    return await Promise.all(imageGenerationPromises);
}

// ↓↓↓ 请将这个全新的函数，完整地粘贴到 <script> 区域的末尾 ↓↓↓

/**
 * 【新增】切换头像框应用对象时，更新UI控件的值
 */
function switchAvatarFrameTarget() {
    const selectedId = document.getElementById('characterAppearanceSelect').value;
    const settings = getAppearanceSettingsForCharacter(selectedId);
    
    // 获取当前选择的应用对象是 "both", "sent", 还是 "received"
    const target = document.getElementById('avatarFrameTargetSelect').value;

    let sourceSettings;
    // 根据选择，决定从哪里读取滑块的当前值
    if (target === 'received') {
        sourceSettings = {
            frameSize: settings.receivedAvatarFrameSize,
            frameOffsetX: settings.receivedAvatarFrameOffsetX,
            frameOffsetY: settings.receivedAvatarFrameOffsetY,
        };
    } else { // 'both' 和 'sent' 都读取 sent 的设置
        sourceSettings = {
            frameSize: settings.sentAvatarFrameSize,
            frameOffsetX: settings.sentAvatarFrameOffsetX,
            frameOffsetY: settings.sentAvatarFrameOffsetY,
        };
    }

    // 将读取到的值，更新到滑块和数值显示上
    document.getElementById('avatarFrameSizeSlider').value = sourceSettings.frameSize;
    document.getElementById('avatarFrameSizeValue').textContent = `${sourceSettings.frameSize}px`;
    document.getElementById('avatarFrameOffsetXSlider').value = sourceSettings.frameOffsetX;
    document.getElementById('avatarFrameOffsetXValue').textContent = `${sourceSettings.frameOffsetX}px`;
    document.getElementById('avatarFrameOffsetYSlider').value = sourceSettings.frameOffsetY;
    document.getElementById('avatarFrameOffsetYValue').textContent = `${sourceSettings.frameOffsetY}px`;

    // 触动预览更新
    updateBubblePreview();
}

// ↑↑↑ 新增函数到此结束 ↑↑↑

// ▼▼▼ 将这个新函数完整地粘贴到 <script> 的末尾 ▼▼▼

/**
 * 【新增】核心功能：点击刷新按钮，重新为帖子生成评论
 * @param {string} postId - 要刷新评论的帖子ID
 */
async function refreshPostComments(postId) {
    const refreshBtn = document.getElementById(`refresh-comments-btn-${postId}`);
    if (refreshBtn.classList.contains('loading')) return; // 防止重复点击

    showToast('正在生成新的评论...', 2000);
    refreshBtn.classList.add('loading'); // 让按钮旋转，提供视觉反馈

    try {
        // 1. 调用我们已有的评论生成函数，它会获取最新评论并保存
        await generatePostComments(postId);

        // 2. 从数据源中重新获取包含了新评论的完整帖子对象
        const updatedPost = currentXhsPosts.find(p => p.id === postId) || 
                            currentGossipPosts.find(p => p.id === postId) ||
                            currentFollowingPosts.find(p => p.id === postId) ||
                            xhsLikes.find(p => p.id === postId);

        // 3. 如果找到了更新后的帖子，就用它来重新渲染整个详情页
        if (updatedPost) {
            renderXhsDetailView(updatedPost);
        }
    } catch (error) {
        console.error("刷新评论时出错:", error);
        showAlert(`评论刷新失败: ${error.message}`);
    } finally {
        // 4. 无论成功还是失败，最后都移除按钮的加载状态
        // 我们需要重新获取按钮，因为 re-render 后旧的 DOM 元素可能已不存在
        const finalRefreshBtn = document.getElementById(`refresh-comments-btn-${postId}`);
        if(finalRefreshBtn) {
            finalRefreshBtn.classList.remove('loading');
        }
    }
}

// ▲▲▲ 在这里结束粘贴 ▲▲▲

/**
 * 新增：准备回复某条特定评论
 * @param {Event} event - 点击事件
 * @param {string} postId - 所在帖子的ID
 * @param {string} commentId - 被回复的评论ID
 * @param {string} authorName - 被回复的评论作者名
 */
function prepareReplyToComment(event, postId, commentId, authorName) {
    event.stopPropagation(); // 阻止事件冒泡，防止点击图标时跳转页面
    
    // 记录回复目标
    currentReplyingTo = {
        commentId: commentId,
        authorName: authorName
    };

    const input = document.getElementById('xhsReplyInput');
    input.placeholder = `回复 @${authorName}...`;
    input.focus(); // 聚焦输入框
}

// ▼▼▼ 请用这个【最终修复版】，完整替换旧的 postXhsReply 函数 ▼▼▼

/**
 * [V5 - 多人@ + 加载提示版] 用户在帖子详情页发布回复
 */
async function postXhsReply() {
    const input = document.getElementById('xhsReplyInput');
    const content = input.value.trim();
    if (!content) return;

    const refreshBtn = document.querySelector('[id^="refresh-comments-btn-"]');
    if (!refreshBtn) return;
    const postId = refreshBtn.id.replace('refresh-comments-btn-', '');
    
    const post = findXhsPostById(postId);
    if (!post) return;

    // --- 检测@信息的逻辑保持不变 ---
    const mentionedAis = [];
    const mentionMatches = content.matchAll(/@(\S+)/g); 
    for (const match of mentionMatches) {
        const mentionedName = match[1];
        const mentionedAi = friends.find(f => f.name === mentionedName || f.remark === mentionedName);
        if (mentionedAi && !mentionedAis.some(ai => ai.id === mentionedAi.id)) {
            mentionedAis.push(mentionedAi);
        }
    }

    let finalContent = content;
    if (currentReplyingTo.authorName) {
        finalContent = `回复@${currentReplyingTo.authorName}: ${content}`;
    }

    const newComment = {
        authorName: isXhsAnonymous ? '匿名用户' : xhsProfileData.name, 
        content: finalContent,
        replyingTo: currentReplyingTo.authorName ? { name: currentReplyingTo.authorName } : null
    };

    if (!post.comments) {
        post.comments = [];
    }
    
    post.comments.push(newComment);
    await saveData();
    
    renderXhsDetailView(post); // 立即刷新UI显示用户的评论

    // --- ▼▼▼ 核心修改：添加加载提示 ▼▼▼ ---
    if (mentionedAis.length > 0) {
        // 如果@了AI，先显示加载提示
        const repliesContainer = document.querySelector('#xhsDetailContent .replies-container');
        if (repliesContainer) {
            const loadingIndicator = document.createElement('div');
            loadingIndicator.id = 'ai-reply-indicator';
            loadingIndicator.className = 'comments-loading-indicator';
            // 使用和非@时一样的提示文本
            loadingIndicator.textContent = 'AI正在思考如何回复...'; 
            repliesContainer.appendChild(loadingIndicator);
        }

        // 然后触发所有被@的AI进行回复
        triggerMentionedAiReply(postId, newComment, mentionedAis.map(ai => ai.id));
    } else {
        // 如果没有@，就走原来的逻辑
        if (isXhsAnonymous) {
            triggerAnonymousXhsReplies(postId, newComment);
        } else {
            triggerAiXhsReplies(postId, newComment);
        }
    }
    // --- ▲▲▲ 修改结束 ▲▲▲ ---

    input.value = '';
    input.placeholder = '发布你的回复';
    currentReplyingTo = { commentId: null, authorName: null };
    document.getElementById('xhsReplySendBtn').style.display = 'none';
}

// ▼▼▼ 请用这个【最终修复版】，完整替换旧的 triggerAiXhsReplies 函数 ▼▼▼

/**
 * [V4 - 称呼修正版] 触发AI对用户的小红书评论进行回复
 * @param {string} postId - 帖子ID
 * @param {object} userComment - 用户刚刚发布的评论对象
 */
async function triggerAiXhsReplies(postId, userComment) {
    const post = findXhsPostById(postId);
    if (!post) {
        console.error("触发AI回复失败：找不到帖子。");
        return;
    }
    const postAuthor = getAuthorById(post.authorId) || { name: post.authorName };

    const repliesContainer = document.querySelector('.replies-container');
    const loadingIndicator = document.createElement('div');
    loadingIndicator.className = 'comments-loading-indicator';
    loadingIndicator.textContent = 'AI正在思考如何回复...';
    if (repliesContainer) {
        repliesContainer.appendChild(loadingIndicator);
    }

    const settings = await dbManager.get('apiSettings', 'settings');
    const worldview = worldviews.find(w => w.id === xhsSettings[post.section + 'WorldviewId']) || worldviews[0];

    const commentsHistory = post.comments.map(c => {
        let line = `${c.authorName}: "${c.content}"`;
        if (c.replyingTo && c.replyingTo.name) {
            line = `${c.authorName} 回复 @${c.replyingTo.name}: "${c.content}"`;
        }
        return line;
    }).join('\n');

    let taskDescription, replyCount, requiredReplier, specialInstructionsForAI = '';

    if (userComment.replyingTo) {
        replyCount = 3;
        requiredReplier = userComment.replyingTo.name;
    } else {
        replyCount = 5;
        requiredReplier = postAuthor.name;
    }

    if (requiredReplier === xhsProfileData.name) {
        taskDescription = `你的任务是模拟 ${replyCount} 位随机的、不同的网友，对用户“${userComment.authorName}”的评论进行回复。`;
        specialInstructionsForAI = `【【【绝对禁止】】】: 严禁生成任何由帖子作者“${userComment.authorName}”发表的回复，因为用户会自己回复。你只需要扮演路人即可。`;
    } else {
        taskDescription = `你的任务是模拟 ${replyCount} 位网友对用户“${userComment.authorName}”的评论进行回复。其中，必须有一条来自“${requiredReplier}”。`;
        const requiredAi = friends.find(f => f.name === requiredReplier);
        // ▼▼▼ 请用这个新的代码块，替换你原来的版本 ▼▼▼
        if (requiredAi) {
           
                const personaId = requiredAi.activeUserPersonaId || 'default_user';
                const persona = userPersonas.find(p => p.id === personaId) || userProfile;
                const aiChatHistory = (chatHistories[requiredAi.id] || []).slice(-30).map(m => 
                    `${m.type === 'sent' ? persona.name : requiredAi.name}: ${m.content}`
                ).join('\n    ');

               

            // --- ▼▼▼ 核心修改1：更精确地描述角色关系 ▼▼▼ ---
            specialInstructionsForAI = `
【【【“${requiredReplier}”专属行为指令 (最高优先级)】】】:
在生成来自“${requiredReplier}”的评论时，你必须严格代入他的人设和记忆：
- **他的人设是**：“${requiredAi.role}”
- **在他眼中，刚刚评论的这个用户(“${userComment.authorName}”)的真实身份是**: 你的私密好友“${persona.name}” (人设: “${persona.personality || '普通人'}”)
- **他与“${persona.name}”的最近聊天记录是**：
    ${aiChatHistory || "无"}
他的回复必须完全符合这个人设和记忆，展现出你们之间的熟悉感。`;
            // --- ▲▲▲ 核心修改1结束 ▲▲▲ ---
        }
    }
    
    // --- ▼▼▼ 核心修改2：增加了全新的“称呼铁律” ▼▼▼ ---
    const prompt = `
【任务】: 你是一个小红书评论生成器。
【世界观设定】: ${worldview.description}
【帖子内容】: 作者“${postAuthor.name}”说：“${post.content}”
【当前评论区历史】:
${commentsHistory}
【最新动态】: 用户“${userComment.authorName}”刚刚发表了新评论：“${userComment.content}”

【你的任务】:
${taskDescription}

【【【称呼铁律 (ABSOLUTE RULE on Addressing)】】】
1.  在你的回复内容中，你**必须**使用 “回复@${userComment.authorName}：” 作为开头。
2.  **绝对禁止**使用任何其他的昵称（比如私下的称呼）来 @ 用户。
3.  你可以将私下的称呼用在对话的**内容**里，但绝不能用在开头的 @ 提及中。

// 这是修改后的、正确的代码
【示例】
- **正确**: "回复@${userComment.authorName}：${xhsProfileData.name}，你说的这个我也很有同感！"
- **错误**: "回复@${xhsProfileData.name}：你说的这个我也很有同感！"

${specialInstructionsForAI}

【回复铁律】:
1. 所有回复都必须紧密围绕上下文，且符合世界观。
2. 路人昵称要有网感，不能重复。
3. **【【【内容格式铁律】】】**: "content" 字段的值必须是**纯文本**。**绝对禁止**在 "content" 字段中包含任何 HTML 标签或代码。

【输出格式铁律】:
你的回复必须是一个纯净的JSON数组，包含${replyCount}个对象，每个对象有 "content" 和 "authorName" 两个键。

【JSON格式示例】:
[
  { "content": "回复@${userComment.authorName}：你说得对！", "authorName": "${requiredReplier}" },
  { "content": "回复@${userComment.authorName}：路过支持一下。", "authorName": "摸鱼小队长" }
]`;

    // --- ▲▲▲ 核心修改2结束 ▲▲▲ ---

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

        if (!response.ok) {
            throw new Error(`API 请求失败: ${response.status}`);
        }
        const data = await response.json();
        const responseText = data.choices[0].message.content;

        const jsonMatch = responseText.match(/\[[\s\S]*\]/);
        if (!jsonMatch) {
            throw new Error("AI返回的内容中未找到有效的JSON数组。");
        }
       

const commentsData = JSON.parse(jsonMatch[0]);

// 将AI生成的回复添加到帖子数据中
commentsData.forEach(comment => {
    
    const authorIsAiFriend = friends.find(f => f.name === comment.authorName);

    if (authorIsAiFriend) {
        // 如果在好友列表里找到了这个AI，就不需要给他分配随机头像了
    } else {
        // 如果在好友列表里也找不到（说明是AI虚构的路人），才分配随机头像
        comment.authorAvatarUrl = passerbyAvatarUrls[Math.floor(Math.random() * passerbyAvatarUrls.length)];
    }

    post.comments.push(comment);
});

        
        await saveData();

    } catch (error) {
        console.error("AI生成回复失败:", error);
        post.comments.push({ authorName: "系统", content: `[AI回复生成失败: ${error.message}]` });
    } finally {
        renderXhsDetailView(post);
    }
}

/**
 * 【万能搜索函数 - V4 终极修复版】
 */
function findXhsPostById(postId) {
    // 1. 先在所有主时间线、喜欢列表、【以及总历史记录】中查找
    const allMainPosts = [
        ...(currentXhsPosts || []),
        ...(currentGossipPosts || []),
        ...(currentFollowingPosts || []),
        ...(xhsLikes || []),
        ...(xhsPosts || []) // <--- 【核心修复】加上这一行！确保能找到历史总表里的帖子
    ];
    let post = allMainPosts.find(p => p.id === postId);
    if (post) return post;

    // 2. 找热搜
    if (currentXhsTrends && currentXhsTrends.length > 0) {
        for (const trend of currentXhsTrends) {
            if (trend.posts && trend.posts.length > 0) {
                const foundPost = trend.posts.find(p => p.id === postId);
                if (foundPost) return foundPost;
            }
        }
    }

    // 3. 去所有好友的“主页缓存”里搜查
    for (const friend of friends) {
        if (friend.profileContentCache) {
            const cache = friend.profileContentCache;
            post = (cache.posts || []).find(p => p.id === postId);
            if (post) return post;
            
            post = (cache.likes || []).find(p => p.id === postId);
            if (post) return post;

            for (const reply of (cache.replies || [])) {
                if (reply.replyingTo && reply.replyingTo.id === postId) {
                    return reply.replyingTo;
                }
            }
        }
    }

    // 4. 去临时 NPC 的缓存里搜查
    if (tempNpcData && tempNpcData.profileContentCache) {
        const cache = tempNpcData.profileContentCache;
        // 搜帖子
        post = (cache.posts || []).find(p => p.id === postId);
        if (post) return post;
        // 搜喜欢
        post = (cache.likes || []).find(p => p.id === postId);
        if (post) return post;
        // 搜回复的原帖
        for (const reply of (cache.replies || [])) {
            if (reply.replyingTo && reply.replyingTo.id === postId) {
                return reply.replyingTo;
            }
        }
    }
    
    return null;
}

// ▼▼▼ 请将这个【全新】的函数，完整地粘贴到 <script> 的末尾 ▼▼▼

/**
 * [V2 - 人设精准锁定版] 触发所有被选中的AI角色和路人对用户的帖子进行评论
 * @param {string} postId - 用户刚刚发布的帖子的ID
 */
async function triggerAiPostReactions(postId) {
    const post = findXhsPostById(postId);
    if (!post) return;

    // 1. 获取API和世界观设置 (这部分不变)
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey) return;
    const worldview = worldviews.find(w => w.id === xhsSettings[post.section + 'WorldviewId']) || worldviews[0];

    // 2. 找出所有被选中需要发帖的AI角色 (这部分不变)
    const aiParticipants = friends.filter(f => xhsSettings.activeAiIds.includes(f.id));
    const totalComments = 5 + aiParticipants.length;


    // 3. 为每个需要发言的AI角色，准备包含【专属用户人设】的“情报档案”
    const specialInstructionsForAI = aiParticipants.map(ai => {
        const personaId = ai.activeUserPersonaId || 'default_user';
        const persona = userPersonas.find(p => p.id === personaId) || userProfile;
        const recentChat = (chatHistories[ai.id] || []).slice(-30).map(m =>
            `${m.type === 'sent' ? persona.name : ai.name}: ${m.content}`
        ).join('\n    ');

        // --- ▼▼▼ 核心修改1：改变了这里的措辞，让AI更明确 ▼▼▼ ---
        return `
- **AI角色**: "${ai.name}"
  - **他的人设是**: "${ai.role}"
  - **对于这个AI角色，他与帖子作者的关系如下**:
    - **作者在他眼中的身份是**: 用户人设“${persona.name}” (人设: “${persona.personality || '普通人'}”)
    - **他与“${persona.name}”的最近聊天摘要**:
      ${recentChat || '无'}`;
        // --- ▲▲▲ 核心修改1结束 ▲▲▲ ---
    }).join('');

    // 4. 构建终极AI指令
    // --- ▼▼▼ 核心修改2：移除了指令开头对用户名的硬编码 ▼▼▼ ---
    const prompt = `
【任务】: 你是一个小红书评论生成器。你的任务是为下方帖子的作者，生成总计 ${totalComments} 条高质量的评论。

【【【第一层：情报库 (你的全部认知)】】】
1.  **世界观设定**: ${worldview.description}
2.  **帖子内容**: "${post.content}"

【【【第二层：评论生成铁律 (必须严格遵守)】】】
1.  **【数量铁律】**: 你必须生成不多不少，正好 ${totalComments} 条评论。
2.  **【构成铁律】**: 这 ${totalComments} 条评论必须由两部分组成：
    - **必须有5条** 来自随机的、昵称各不相同的“路人网友”。
    - **以下 ${aiParticipants.length} 位角色也必须每人发表一条评论**:

      【【【核心情报：角色关系与记忆】】】
      ${specialInstructionsForAI || "无特定角色要求，请全部生成路人评论。"}

3.  **【人设铁律】**: 当你扮演“路人网友”时，评论要多样化；当你扮演上面列出的特定角色时，评论内容**必须**严格符合**他的人设**和他与**其对应的用户人设**之间的聊天记忆，体现出你们之间的熟悉感。
4.  **【内容铁律】**: 所有评论都必须紧密围绕帖子内容展开，并且符合世界观。
5. **【【【内容格式铁律】】】**: "content" 字段的值必须是**纯文本**。**绝对禁止**在 "content" 字段中包含任何 HTML 标签或代码。

【【【第三层：技术规范 (你的输出格式铁律)】】】
你的回复必须是一个纯净、完整的JSON数组 \`[]\`，包含 ${totalComments} 个对象，每个对象有 "content" 和 "authorName" 两个键。

【JSON格式示例】:
[
  { "content": "这个我同意！", "authorName": "吃瓜路人甲" },
  { "content": "你终于发帖子啦，我一直在等你呢。", "authorName": "${aiParticipants[0]?.name || 'AI角色A'}" }
]

现在，开始你的创作。`;


// --- [新增] 图片识别逻辑 ---
    let apiMessages = [];
    if (post.imageUrl && post.imageUrl.startsWith('data:image')) {
        // 如果有图，发送 Vision 格式
        apiMessages = [{
            role: 'user',
            content: [
                { type: 'text', text: prompt + "\n\n【视觉信号】用户发了一张图片，请仔细看图，评论内容要提到图片里的细节！" },
                { type: 'image_url', image_url: { url: post.imageUrl, detail: "low" } }
            ]
        }];
    } else {
        // 没图，发送纯文本
        apiMessages = [{ role: 'user', content: prompt }];
    }

    // --- ▲▲▲ 核心修改2结束 ▲▲▲ ---

    // 后续的API请求和数据处理逻辑与原来完全相同，无需改动
    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, { /* ...API请求代码不变... */
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: apiMessages, 
                temperature: 1.0
            })
        });

        if (!response.ok) throw new Error(`API 请求失败: ${response.status}`);
        const data = await response.json();
        const responseText = data.choices[0].message.content;
        const jsonMatch = responseText.match(/\[[\s\S]*\]/);
        if (!jsonMatch) throw new Error("AI未能返回有效的评论JSON数组。");
        
       // ▼▼▼ 请用这个【最终修复版】，完整替换旧的代码块 ▼▼▼
        const commentsData = JSON.parse(jsonMatch[0]);

        // 将AI生成的评论添加到帖子数据中
        commentsData.forEach(comment => {
            const authorIsAiFriend = aiParticipants.find(ai => ai.name === comment.authorName);
            
            // --- 【【【核心修复就在这里！】】】 ---
            if (authorIsAiFriend) {
                // 如果这个评论者是我们的AI好友，就把他的ID加上
                comment.authorId = authorIsAiFriend.id;
            } else {
                // 如果是路人，才分配随机头像URL
                comment.authorAvatarUrl = passerbyAvatarUrls[Math.floor(Math.random() * passerbyAvatarUrls.length)];
            }
            // --- 【【【修复结束】】】 ---

            post.comments.push(comment);
        });
        // ▲▲▲ 替换到此结束 ▲▲▲

        await saveData();
        
        // 如果用户还在看这个帖子，就刷新评论区
        const detailView = document.getElementById('xhsDetailView');
        if (detailView.classList.contains('active')) {
            renderXhsDetailView(post);
        }

    } catch (error) {
        console.error("AI生成帖子评论失败:", error);
        // 即使失败，也最好通知用户
        post.comments.push({ authorName: "系统", content: `[AI评论生成失败: ${error.message}]` });
        if (document.getElementById('xhsDetailView').classList.contains('active')) {
             renderXhsDetailView(post);
        }
    }
}

/**
 * 新增：创建一个“已付款”状态的商品卡片HTML
 * @param {object} product - 商品对象
 * @param {string} aiMessage - AI付款时的留言
 * @param {string} payerName - 付款人（AI）的名字
 * @returns {string} - 一个包含内联样式的、完整的HTML字符串
 */
function createPaidCardHtml(product, aiMessage, payerName) {
    const cardHtml = `
<div style="font-family: 'Inter', sans-serif; background: #FDFBF8; border: 1px solid #D4B886; border-radius: 4px; width: 250px; color: #4C4033; position: relative; overflow: hidden;">
    <div style="display: flex; padding: 15px; gap: 15px;">
        <img src="${product.img}" style="width: 80px; height: 80px; object-fit: cover; flex-shrink: 0; border-radius: 2px;" alt="${product.title}">
        <div style="flex-grow: 1; display: flex; flex-direction: column;">
            <h4 style="font-family: 'Noto Serif SC', serif; font-size: 14px; font-weight: 700; color: #1A1A1A; margin: 0 0 8px 0; flex-grow: 1;">${product.title}</h4>
            <div style="font-family: 'Roboto Mono', monospace; font-size: 15px; font-weight: 700; color: #BFA46F;">¥ ${product.price}</div>
        </div>
    </div>
    <div style="background: #F3F1ED; padding: 12px 15px; font-size: 13px;">
        “${aiMessage.replace(/</g, "&lt;").replace(/>/g, "&gt;")}”
    </div>
    <div style="font-size: 10px; color: #8C7D6B; text-align: right; padding: 6px 15px; border-top: 1px solid #EAE3D9;">
        代付人：${payerName}
    </div>
    <div style="position: absolute; top: 10px; right: -25px; background: #BFA46F; color: white; padding: 3px 30px; font-size: 11px; font-weight: bold; text-align: center; transform: rotate(45deg);">
        已付款
    </div>
</div>
    `;
    return cardHtml;
}

// --- [修改后] 角色手机壁纸上传监听器 (全局通用版) ---
document.getElementById('wallpaper-upload-input').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
        const imageUrl = e.target.result;
        
        // 1. 更新全局变量
        simPhoneGlobalWallpaper = imageUrl;
        
        // 2. 立即更新当前的显示
        const homeScreen = document.getElementById('sim-home-screen-content');
        if (homeScreen) {
            homeScreen.style.backgroundImage = `url(${imageUrl})`;
        }
        
        // 3. 保存到全局数据库
        await saveData();
        
        alert('手机壁纸已更新，所有角色通用！');
    };
    
    reader.readAsDataURL(file);
    event.target.value = ''; // 清空，允许重复上传同一张
});

// ▼▼▼ 请用这个新版本完整替换上面的旧代码 ▼▼▼
document.getElementById('user-photo-upload-input').addEventListener('change', (event) => {
    const file = event.target.files[0];
    const character = friends.find(f => f.id === currentSimPhoneCharacterId);
    if (!file || !character) return;

    const reader = new FileReader();
    reader.onload = async (e) => { // <-- 注意这里增加了 async
        const imageUrl = e.target.result;
        
        if (!character.widgets) character.widgets = {};
        character.widgets.polaroidPhoto = imageUrl; 
        
        const photoPlaceholder = document.getElementById('user-photo-placeholder');
        if (photoPlaceholder) {
            photoPlaceholder.innerHTML = '';
            photoPlaceholder.style.backgroundImage = `url(${imageUrl})`;
        }
        
        // --- 核心修复：在这里调用保存函数，确保数据写入数据库 ---
        await saveData();
        // --- 修复结束 ---

        showAlert('相框照片已更换！');
    };
    
    reader.readAsDataURL(file);
    event.target.value = ''; 
});
// ▲▲▲ 替换到此结束 ▲▲▲

    // ▼▼▼ 请将以下所有新函数，完整地粘贴到 <script> 的末尾 ▼▼▼

/**
 * 【新增】核心功能：选择一个小红书规则
 * @param {string} ruleId - 被选中的规则ID
 */
async function selectXhsRule(ruleId) {
    // 1. 更新“状态记录员”
    xhsSettings.selectedRuleId = ruleId;
    await saveData();
    // 2. 重新渲染列表，让蓝色高亮显示出来
    renderXhsRulesList(); 

    // 3. （可选）给用户一个提示
    const selectedRule = xhsRules.find(r => r.id === ruleId);
    if (selectedRule) {
        showToast(`已选择规则：“${selectedRule.name}”`);
    }

    // 4. 等待一小会儿后关闭弹窗，让用户能看到高亮效果
    setTimeout(() => {
        closeXhsRulesModal();
    }, 300);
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

/**
 * [新增] 工具函数：将DataURL(Base64)转换为Blob URL
 * @param {string} dataUrl - Base64格式的图片数据
 * @returns {string} - 临时的 blob: URL
 */
function dataUrlToBlobUrl(dataUrl) {
    if (!dataUrl || !dataUrl.startsWith('data:')) {
        return dataUrl; // 如果不是dataURL，直接返回原值 (例如 http链接)
    }
    try {
        const arr = dataUrl.split(',');
        const mime = arr[0].match(/:(.*?);/)[1];
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
            u8arr[n] = bstr.charCodeAt(n);
        }
        const blob = new Blob([u8arr], { type: mime });
        return URL.createObjectURL(blob);
    } catch (error) {
        console.error("DataURL to Blob URL conversion failed:", error);
        return dataUrl; // 转换失败则返回原始dataURL作为备用
    }
}

// ▼▼▼ 把这个新函数完整地粘贴到 <script> 的末尾 ▼▼▼

/**
 * 新增：切换小红书匿名模式的开关
 */
async function toggleXhsAnonymity() {
    // 1. 获取开关当前的状态 (是开还是关)
    isXhsAnonymous = document.getElementById('xhsAnonymousToggle').checked;
    
    // 2. 保存这个状态
    await saveData();
    
    // 3. 给一个友好的提示
    showAlert(`匿名模式已${isXhsAnonymous ? '开启' : '关闭'}！`);
}

/**
 * 【【【全新函数】】】
 * 匿名模式专属：触发AI对用户的【匿名帖子】进行评论
 * @param {string} postId - 用户刚刚发布的匿名帖子的ID
 */
async function triggerAnonymousReactions(postId) {
    const post = findXhsPostById(postId);
    if (!post) return;

    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings || !settings.apiUrl || !settings.apiKey) return;
    
    const worldview = worldviews.find(w => w.id === xhsSettings[post.section + 'WorldviewId']) || worldviews[0];
    const aiParticipants = friends.filter(f => xhsSettings.activeAiIds.includes(f.id));
    const totalComments = 2 + aiParticipants.length;

    // 这是专门为“匿名模式”定制的、更简洁的AI指令
    const prompt = `
【任务】: 你是一个小红书评论生成器。你的任务是扮演 ${totalComments} 位不同的“路人网友”，为下方一个匿名用户发布的帖子生成 ${totalComments} 条高质量的评论。

【【【第一层：情报库】】】
1.  **世界观设定**: ${worldview.description}
2.  **帖子内容**: "${post.content}"
    ${post.htmlModule ? `- 附加HTML模块: \`\`\`html\n${post.htmlModule}\n\`\`\`` : ''}

【【【第二层：导演指令】】】
1.  **【扮演任务】**: 你的评论者**必须包含**2位随机的、昵称各不相同的“路人网友”，以及以下 ${aiParticipants.length} 位角色（但他们此时并不知道发帖人是谁，只是作为普通网友参与讨论）：
    ${aiParticipants.map(ai => `- "${ai.name}" (人设: "${ai.role}")`).join('\n    ')}
2.  **【评论铁律】**: 你的评论必须紧密围绕帖子内容，并且要体现出角色/路人的多样性（好奇、赞同、质疑、开玩笑等）。
3.  **【【【猜想模块（很小概率触发）】】】**:
    在极少数情况下（大约8%的几率），如果你扮演的AI角色（不是路人）觉得帖子的语气和内容让你产生了**强烈的既视感**，你可以用一种**试探性的、不确定的口吻**，把你联想到的那个人（也就是你的好友"${userProfile.name}"）提出来，但要表现得像是你的一个猜想。
    【猜想示例】: "咦，楼主的说话方式，让我想起我一个朋友...", "不知道为什么，感觉这个帖子会是我认识的某个人发的，哈哈。"

【【【第三层：技术规范】】】
你的回复必须是一个纯净的、完整的JSON数组 \`[]\`，包含 ${totalComments} 个对象，每个对象有 "content" 和 "authorName" 两个键。

【JSON格式示例】:
[
  { "content": "这个我同意！", "authorName": "吃瓜路人甲" },
  { "content": "楼主的文笔让我想起我认识的一个人，不过应该只是错觉吧？", "authorName": "${aiParticipants[0]?.name || 'AI角色A'}" }
]

现在，请开始你的创作。`;

// --- [新增] 图片识别逻辑 ---
    let apiMessages = [];
    if (post.imageUrl && post.imageUrl.startsWith('data:image')) {
        apiMessages = [{
            role: 'user',
            content: [
                { type: 'text', text: prompt + "\n\n【视觉信号】这是一个匿名用户的图片帖，请根据图片内容进行评论！" },
                { type: 'image_url', image_url: { url: post.imageUrl, detail: "low" } }
            ]
        }];
    } else {
        apiMessages = [{ role: 'user', content: prompt }];
    }

    // 后续的API请求和数据处理逻辑与原函数基本一致
    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: settings.modelName,
                messages: apiMessages,
                temperature: 1.0
            })
        });

        if (!response.ok) throw new Error(`API 请求失败: ${response.status}`);
        const data = await response.json();
        const responseText = data.choices[0].message.content;
        const jsonMatch = responseText.match(/\[[\s\S]*\]/);
        if (!jsonMatch) throw new Error("AI未能返回有效的评论JSON数组。");
        
        const commentsData = JSON.parse(jsonMatch[0]);

        commentsData.forEach(comment => {
            const authorIsAiFriend = aiParticipants.find(ai => ai.name === comment.authorName);
            if (!authorIsAiFriend) {
                comment.authorAvatarUrl = passerbyAvatarUrls[Math.floor(Math.random() * passerbyAvatarUrls.length)];
            }
            post.comments.push(comment);
        });

        await saveData();
        
        const detailView = document.getElementById('xhsDetailView');
        if (detailView.classList.contains('active')) {
            renderXhsDetailView(post);
        }

    } catch (error) {
        console.error("AI生成匿名帖子评论失败:", error);
        post.comments.push({ authorName: "系统", content: `[AI评论生成失败: ${error.message}]` });
        if (document.getElementById('xhsDetailView').classList.contains('active')) {
             renderXhsDetailView(post);
        }
    }
}

/**
 * 【【【最终修复版，严格参考非匿名逻辑重构】】】
 * 匿名模式专属：触发AI对用户的【匿名回复】进行回应
 * @param {string} postId - 帖子ID
 * @param {object} userComment - 用户刚刚发布的匿名评论对象
 */
async function triggerAnonymousXhsReplies(postId, userComment) {
    const post = findXhsPostById(postId);
    if (!post) {
        console.error("触发AI匿名回复失败：找不到帖子。");
        return;
    }
    const postAuthor = getAuthorById(post.authorId) || { name: post.authorName };

    const repliesContainer = document.querySelector('.replies-container');
    const loadingIndicator = document.createElement('div');
    loadingIndicator.className = 'comments-loading-indicator';
    loadingIndicator.textContent = 'AI正在思考如何回复...';
    if (repliesContainer) {
        repliesContainer.appendChild(loadingIndicator);
    }

    const settings = await dbManager.get('apiSettings', 'settings');
    const worldview = worldviews.find(w => w.id === xhsSettings[post.section + 'WorldviewId']) || worldviews[0];

    const commentsHistory = post.comments.map(c => {
        let line = `${c.authorName}: "${c.content}"`;
        if (c.replyingTo && c.replyingTo.name) {
            line = `${c.authorName} 回复 @${c.replyingTo.name}: "${c.content}"`;
        }
        return line;
    }).join('\n');

    let taskDescription, replyCount, requiredReplier, specialInstructionsForAI = '';

    // --- 核心逻辑：完全遵循你的参考代码结构 ---
    if (userComment.replyingTo) {
        replyCount = 3;
        requiredReplier = userComment.replyingTo.name;
    } else {
        replyCount = 5;
        requiredReplier = postAuthor.name;
    }

    if (requiredReplier === xhsProfileData.name) {
        taskDescription = `你的任务是模拟 ${replyCount} 位随机的、不同的网友，对用户“${userComment.authorName}”的评论进行回复。`;
        specialInstructionsForAI = `【【【绝对禁止】】】: 严禁生成任何由帖子作者“${userComment.authorName}”发表的回复，因为用户会自己回复。你只需要扮演路人即可。`;
    } else {
        taskDescription = `你的任务是模拟 ${replyCount} 位网友对用户“${userComment.authorName}”的评论进行回复。其中，必须有一条来自“${requiredReplier}”。`;
        const requiredAi = friends.find(f => f.name === requiredReplier);
        if (requiredAi) {
            // 这是唯一的区别：为匿名场景定制的AI指令
            specialInstructionsForAI = `
【【【“${requiredReplier}”专属行为指令 (最高优先级)】】】:
在生成来自“${requiredReplier}”的评论时，你必须严格代入他的人设：“${requiredAi.role}”。必须严格遵守人设！
由于刚刚评论的用户是匿名的，你的回复应该是对一个【陌生人】的回应，但要保持你自己的性格和说话方式。`;
        }
    }
    
    // --- 构建最终的、与参考函数格式一致的Prompt ---
    const prompt = `
【任务】: 你是一个小红书评论生成器。
【世界观设定】: ${worldview.description}
【帖子内容】: 作者“${postAuthor.name}”说：“${post.content}”
【当前评论区历史】:
${commentsHistory}
【最新动态】: “匿名用户”刚刚发表了新评论：“${userComment.content}”

【你的任务】:
${taskDescription}

【【【称呼铁律 (ABSOLUTE RULE on Addressing)】】】
1.  在你的回复内容中，你**必须**使用 “回复@匿名用户：” 作为开头。
2.  **绝对禁止**使用任何其他的昵称。

${specialInstructionsForAI || ''}

【回复铁律】:
1. 所有回复都必须紧密围绕上下文，且符合世界观。
2. 路人昵称要有网感，不能重复。
3. **【【【内容格式铁律】】】**: "content" 字段的值必须是**纯文本**。**绝对禁止**在 "content" 字段中包含任何 HTML 标签或代码。

【输出格式铁律】:
你的回复必须是一个纯净的JSON数组，包含${replyCount}个对象，每个对象有 "content" 和 "authorName" 两个键。

【JSON格式示例】:
[
  { "content": "回复@匿名用户：你说得对！", "authorName": "${requiredReplier || '路人甲'}" },
  { "content": "回复@匿名用户：路过支持一下。", "authorName": "摸鱼小队长" }
]`;

    try {
        const response = await fetch(`${settings.apiUrl}/chat/completions`, { /* ...API请求代码不变... */
            method: 'POST',
            headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: settings.modelName, messages: [{ role: 'user', content: prompt }], temperature: 0.9 })
        });
        if (!response.ok) throw new Error(`API 请求失败: ${response.status}`);
        
        const data = await response.json();
        const responseText = data.choices[0].message.content;
        const jsonMatch = responseText.match(/\[[\s\S]*\]/);
        if (!jsonMatch) throw new Error("AI返回的评论格式无效。");
        
        const commentsData = JSON.parse(jsonMatch[0]);
        commentsData.forEach(comment => {
            if (!friends.some(f => f.name === comment.authorName)) {
                comment.authorAvatarUrl = passerbyAvatarUrls[Math.floor(Math.random() * passerbyAvatarUrls.length)];
            }
            post.comments.push(comment);
        });
        
        await saveData();
    } catch (error) {
        console.error("AI生成匿名回复失败:", error);
        post.comments.push({ authorName: "系统", content: `[AI回复生成失败: ${error.message}]` });
    } finally {
        renderXhsDetailView(post);
    }
}

async function handlePlayerAction() {
    if (loveMapState.gameStatus === 'waiting_user_roll' || loveMapState.gameStatus === 'waiting_ai_roll') {
        const player = (loveMapState.gameStatus === 'waiting_user_roll') ? 'user' : 'ai';
        await rollDiceAndMove(player);
    }
}

// ▼▼▼ 请用这个【最终简化版】，完整替换旧的 updateLoveMapUI 函数 ▼▼▼
function updateLoveMapUI() {
    const turnIndicator = document.getElementById('love-map-turn-indicator');
    const rollBtn = document.getElementById('roll-love-map-dice-btn');
    const friend = friends.find(f => f.id === currentChatFriendId);
    const displayName = friend ? (friend.remark || friend.name) : 'AI';
    if (!loveMapState) return;
    switch(loveMapState.gameStatus) {
        case 'game_over':
            turnIndicator.textContent = "旅途终点";
            rollBtn.disabled = true;
            rollBtn.textContent = '游戏结束';
            break;
        case 'waiting_user_roll':
            turnIndicator.textContent = '轮到你了';
            rollBtn.disabled = false;
            rollBtn.textContent = '掷骰子';
            break;
        case 'waiting_ai_roll':
            turnIndicator.textContent = `轮到${displayName}了`;
            rollBtn.disabled = false;
            rollBtn.textContent = `让 ${displayName} 行动`;
            break;
        case 'processing':
            turnIndicator.textContent = "...";
            rollBtn.disabled = true;
            rollBtn.textContent = '...';
            break;
    }
}
// ▲▲▲ 替换到此结束 ▲▲▲

/**
 * [核心修复] 在聊天界面内显示一条系统提示消息，并存入历史记录
 * @param {string} message - 要显示的消息内容
 */
async function addSystemMessage(message) {
    // 如果不在聊天界面，则回退到弹窗提示
    if (!currentChatFriendId) {
        showAlert(message);
        return;
    }
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;

    // 将系统提示保存为一条特殊类型的消息
    const msgData = await saveChatMessage(currentChatFriendId, 'system', message, '', null, 'system_tip');
    
    // 如果消息成功创建，就将其渲染到聊天界面上
    if (msgData) {
        addMessageToDOM(msgData, friend);
        // 自动滚动到底部
        document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
    }
}

/**
 * [核心修复] 在聊天界面内显示一条系统提示消息，并存入历史记录
 * @param {string} message - 要显示的消息内容
 */
async function addSystemMessage(message) {
    if (!currentChatFriendId) {
        showAlert(message);
        return;
    }
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;

    const msgData = await saveChatMessage(currentChatFriendId, 'system', message, '', null, 'system_tip');
    
    if (msgData) {
        addMessageToDOM(msgData, friend);
        document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
    }
}

/**
 * 新增：仅在聊天界面显示一条临时消息（不保存到历史记录）
 * @param {object} msgObject - 消息对象，例如 { content: '...', type: 'received' }
 */
function addMessageToChat(msgObject) {
    if (!currentChatFriendId) return;
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;

    const tempMsgData = {
        id: `temp_${generateUniqueId()}`,
        type: msgObject.type,
        content: msgObject.content,
        contentType: 'text',
        timestamp: new Date().toISOString()
    };
    
    addMessageToDOM(tempMsgData, friend);
    document.getElementById('chatMessages').scrollTop = document.getElementById('chatMessages').scrollHeight;
}

// ▼▼▼ 请将这个【全新】的函数粘贴到脚本末尾 ▼▼▼
/**
 * [终极版] 格式净化器，用于处理AI返回的各种不标准格式
 * @param {string} rawAiResponse - AI返回的原始文本
 * @returns {Array<string>} - 一个包含纯净消息文本的数组
 */
function ultimateResponsePurifier(rawAiResponse) {
    if (!rawAiResponse) return [];

    let text = rawAiResponse.trim().replace(/```json|```/g, '').trim();

    // 方案1：尝试作为完整的JSON数组解析
    try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
            const results = parsed.map(item => {
                if (typeof item === 'string') return item;
                if (typeof item === 'object' && item !== null) {
                    return item.message || item.content || item.text || item.reply || '';
                }
                return '';
            }).filter(Boolean);
            if (results.length > 0) {
                console.log('[格式净化器] 成功按方案1：完整JSON数组解析。');
                return results;
            }
        }
    } catch (e) { /* 忽略错误，继续尝试下一种方案 */ }

    // 方案2：尝试提取文本中所有的 `{"message": "..."}` 或 `{"content": "..."}` 等片段
    const snippets = [];
    const regex = /{\s*"(?:message|content|text|reply)"\s*:\s*"([^"]+)"\s*}/g;
    let match;
    while ((match = regex.exec(text)) !== null) {
        snippets.push(match[1]);
    }
    if (snippets.length > 0) {
        console.log('[格式净化器] 成功按方案2：提取JSON片段解析。');
        return snippets;
    }

    // 方案3：如果以上都失败，则进入终极纯文本处理模式
    console.log('[格式净化器] 所有JSON方案失败，启动终极纯文本处理。');
    // 强力移除所有可能的JSON外壳和关键词
    let cleanedText = text
        .replace(/^[\[{\s"json:message,content,text,reply]*|[\s"}\]]*$/g, '')
        .trim();
        
    return cleanedText.split('\n').map(line => line.trim()).filter(line => line.length > 0);
}
// ▲▲▲ 添加结束 ▲▲▲

// ▼▼▼ 请将这个【全新】的函数粘贴到脚本末尾 ▼▼▼
/**
 * [全新] 关键词探测器：判断一条消息是否是“我们的小屋”游戏的系统提示
 * @param {string} content - 消息的文本内容
 * @returns {boolean} - 如果是游戏提示则返回 true，否则返回 false
 */
