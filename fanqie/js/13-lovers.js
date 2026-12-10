async function saveDiaryStyle() {
    const title = document.getElementById('diaryStyleTitleInput').value.trim();
    const content = document.getElementById('diaryStyleContentInput').value.trim();
    if (!title || !content) return alert('请填写完整');

    const newStyle = { id: `ds_${Date.now()}`, title, content };
    diaryStylesLibrary.push(newStyle);
    
    // 自动选中新建的
    diaryGlobalSettings.selectedStyleId = newStyle.id;
    
    await saveData();
    document.getElementById('diaryStyleEditModal').classList.remove('show');
    updateDiaryStyleDisplay();
    // 如果选择列表打开着，刷新它
    if(document.getElementById('diaryStyleSelectModal').classList.contains('show')) {
        openDiaryStyleSelectModal();
    }
}

// 选中逻辑
async function selectDiaryStyle(id) {
    diaryGlobalSettings.selectedStyleId = id;
    await saveData();
    updateDiaryStyleDisplay();
    document.getElementById('diaryStyleSelectModal').classList.remove('show');
}

// 删除逻辑
async function deleteDiaryStyle(e, id) {
    e.stopPropagation();
    if (!confirm('确定删除此文风吗？')) return;
    
    diaryStylesLibrary = diaryStylesLibrary.filter(s => s.id !== id);
    if (diaryGlobalSettings.selectedStyleId === id) {
        diaryGlobalSettings.selectedStyleId = null;
    }
    await saveData();
    openDiaryStyleSelectModal(); // 刷新列表
    updateDiaryStyleDisplay();
}

// 打开情侣空间主页
function openLoversSpace() {
    setActivePage('loversSpaceScreen');
    renderLoversList();
}

// 渲染已结成的情侣列表
function renderLoversList() {
    const container = document.getElementById('loversListContainer');
    container.innerHTML = '';

    // 筛选出标记为 isLover 的好友
    const lovers = friends.filter(f => f.isLover);

    if (lovers.length === 0) {
        container.innerHTML = '<div style="text-align:center; padding:50px; color:#999;">还没有情侣关系<br>点击右上角 + 号邀请</div>';
        return;
    }

    lovers.forEach(friend => {
        // 你的头像
        const myAvatarUrl = userProfile.avatarImage || '';
        const myAvatarStyle = myAvatarUrl ? `background-image: url('${myAvatarUrl}')` : 'background-color: #eee;';
        // 对方头像
        const friendAvatarUrl = friend.avatarImage || '';
        const friendAvatarStyle = friendAvatarUrl ? `background-image: url('${friendAvatarUrl}')` : 'background-color: #eee;';

        // 修改后的代码
const card = document.createElement('div');
card.className = 'couple-status-card';

// 【新增】添加点击事件，跳转到详情页
card.onclick = () => openCoupleSpaceDetail(friend.id); 
card.style.cursor = 'pointer'; // 鼠标变手型

card.innerHTML = `
    <div class="couple-avatar" style="${myAvatarStyle}"></div>
    <div class="couple-link-line">
        <i class="ri-heart-fill couple-heart"></i>
    </div>
    <div class="couple-avatar" style="${friendAvatarStyle}"></div>
    <div style="position:absolute; bottom:10px; font-size:12px; color:#ff6b81;">与 ${friend.remark || friend.name} 恋爱中</div>
`;
container.appendChild(card);
    });
}

// 打开邀请弹窗
function openLoversInviteModal() {
    const list = document.getElementById('loversInviteFriendList');
    list.innerHTML = '';
    // 排除群聊和已经是情侣的好友
    friends.filter(f => !f.isGroup && !f.isLover).forEach(friend => {
        const item = document.createElement('div');
        item.className = 'multi-select-item';
        item.innerHTML = `
            <input type="radio" name="loverInvite" id="lover-${friend.id}" value="${friend.id}">
            <label for="lover-${friend.id}">${friend.remark || friend.name}</label>
        `;
        list.appendChild(item);
    });
    document.getElementById('loversInviteModal').classList.add('show');
}

// 确认发送邀请
async function confirmLoversInvite() {
    const selected = document.querySelector('input[name="loverInvite"]:checked');
    if (!selected) return alert("请选择一位好友");
    
    const friendId = selected.value;
    document.getElementById('loversInviteModal').classList.remove('show');

    // 发送特殊的邀请卡片消息
    const msgData = await saveChatMessage(friendId, 'sent', '邀请开启情侣空间', '', null, 'lovers_invite');
    
    // 如果当前正好在这个聊天窗口，上屏
    if (currentChatFriendId === friendId) {
        const friend = friends.find(f => f.id === friendId);
        addMessageToDOM(msgData, friend);
    }
    
    alert("邀请已发送！");
}

// --- 情侣空间详情页逻辑 ---

/**
 * 打开情侣空间详情页
 * @param {string} friendId - 对方的好友ID
 */
function openCoupleSpaceDetail(friendId) {
    const friend = friends.find(f => f.id === friendId);
    if (!friend) return;

    currentLoversFriendId = friendId;
    
    // 1. 切换到详情页
    setActivePage('loversDetailScreen');
    
    // 2. 隐藏状态栏 (可选，因为29.txt的设计是全屏沉浸式)
    // 如果你想保留状态栏，可以注释掉下面这行，并在CSS中调整 .lovers-nav-bar 的 top
    // document.querySelector('.phone').classList.add('status-bar-hidden');

    // 3. 渲染数据
    renderLoversDetailData(friend);
}

/**
 * 渲染详情页数据
 */
function renderLoversDetailData(friend) {
    // 3.1 设置头像
    const friendAvatarEl = document.getElementById('lovers-friend-avatar');
    const userAvatarEl = document.getElementById('lovers-user-avatar');

    // 对方头像
    if (friend.avatarImage) {
        friendAvatarEl.style.backgroundImage = `url('${friend.avatarImage}')`;
        friendAvatarEl.textContent = '';
    } else {
        friendAvatarEl.style.backgroundImage = '';
        friendAvatarEl.textContent = friend.avatar || friend.name[0];
    }

    // 我的头像 (使用当前用户的头像)
    if (userProfile.avatarImage) {
        userAvatarEl.style.backgroundImage = `url('${userProfile.avatarImage}')`;
        userAvatarEl.textContent = '';
    } else {
        userAvatarEl.style.backgroundImage = '';
        userAvatarEl.textContent = userProfile.name[0];
    }

    
    // 3.2 设置在一起的天数 (使用统一算法)
    const realDays = getLoversDays(friend);
    document.getElementById('lovers-total-days').textContent = realDays;
    
   // 3.3 设置背景图 (【核心修改】改为读取全局变量)
    const bgImg = document.getElementById('lovers-home-bg-img');
    
    if (globalLoversBackground) {
        bgImg.src = globalLoversBackground;
    } else {
        // 默认背景
        bgImg.src = "https://via.placeholder.com/500x220/ffb6d9/ffffff?text=点击更换背景";
    }
    renderLoversMoments(friend);
}

/**
 * 返回情侣空间列表页 (修复版)
 */
function backToLoversList() {
    setActivePage('loversSpaceScreen');
    
    // --- 核心修复 ---
    // 原代码是: document.querySelector('.phone').classList.remove('status-bar-hidden');
    // 这会强制显示状态栏。
    // 修改为调用此函数，它会检查你的全局设置 (isStatusBarVisible) 来决定是否显示。
    applyStatusBarVisibility(); 
    // ---------------

    currentLoversFriendId = null;
}

/**
 * [修改版] 处理情侣空间背景上传 (全局通用版)
 */
async function handleLoversBgUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
        const imageUrl = e.target.result;
        document.getElementById('lovers-home-bg-img').src = imageUrl;
        
        // 【核心修改】更新全局变量，而不是 friend 对象
        globalLoversBackground = imageUrl;
        
        // 保存到全局设置
        await saveData(); 
        
        showToast('全局背景已更换');
    };
    reader.readAsDataURL(file);
    event.target.value = ''; // 清空 input
}

// --- 情侣空间动态功能 (Lovers Moments) ---

// 1. 打开/关闭发布弹窗
function openLoversPostModal() {
    // 重置状态
    document.getElementById('lovers-post-text').value = '';
    clearLoversPostImage();
    document.getElementById('loversPostModal').classList.add('show');
}

function closeLoversPostModal() {
    document.getElementById('loversPostModal').classList.remove('show');
}

// [修正版] 图片预览 (加入压缩功能，解决AI无法识图问题)
async function previewLoversPostImage(input) {
    if (input.files && input.files[0]) {
        const file = input.files[0];
        try {
            // 使用全局定义的压缩函数，限制最大宽度 1080，质量 0.8
            // 这样图片大小会从几MB变成几百KB，API 就能读到了
            const compressedDataUrl = await compressImage(file, { quality: 0.8, maxWidth: 1080 });
            
            tempLoversPostImage = compressedDataUrl;
            
            const img = document.getElementById('lovers-post-img-preview');
            img.src = tempLoversPostImage;
            document.getElementById('lovers-post-img-preview-box').style.display = 'block';
            document.getElementById('lovers-post-file-text').innerText = "已选择图片";
        } catch (error) {
            console.error("图片压缩失败:", error);
            showAlert("图片处理失败，请重试。");
        }
        // 清空 input 允许重复上传
        input.value = ''; 
    }
}

function clearLoversPostImage() {
    tempLoversPostImage = '';
    document.getElementById('lovers-post-file').value = ''; // 清空 input
    document.getElementById('lovers-post-img-preview-box').style.display = 'none';
    document.getElementById('lovers-post-file-text').innerText = "添加图片 (可选)";
}

// 发布情侣空间动态 (V2 - 触发AI视力版)
async function submitLoversPost() {
    const text = document.getElementById('lovers-post-text').value.trim();
    
    // 校验：不能发空内容（除非有图）
    if (!text && !tempLoversPostImage) {
        return showToast("写点什么或发张图吧~");
    }
    
    // 获取当前情侣对象
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;

    // 初始化动态数组
    if (!friend.loversMoments) friend.loversMoments = [];

    const newMoment = {
        id: `lover_moment_${Date.now()}`,
        content: text,
        image: tempLoversPostImage, // 这里存的是 Base64 图片数据
        timestamp: new Date().toISOString(),
        authorId: userProfile.id, // 标记是我发的
        likes: [],
        comments: []
    };

    friend.loversMoments.unshift(newMoment); // 加到最前面
    
    await saveData(); // 保存到数据库
    broadcastUserActivity('lovers_moment', {
        content: text,
        hasImage: !!tempLoversPostImage
    }, friend.id); // 传入 friend.id，只通知这个对象
    renderLoversMoments(friend); // 刷新列表
    closeLoversPostModal();
    showToast("发布成功！甜蜜值+5");

    // --- 【核心新增】触发 AI 对这条动态的反应 ---
    // 传入当前好友对象 和 刚刚生成的新动态对象
    triggerAiReactionToUserMoment(friend, newMoment);
}

// 渲染情侣空间动态列表 (V4 - 样式修正版)
function renderLoversMoments(friend) {
    const container = document.getElementById('lovers-moments-list');
    if (!container) return;
    
    container.innerHTML = '';
    let momentsToRender = friend.loversMoments || [];

    if (momentsToRender.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 60px 20px; color: #ccc;">
                <i class="ri-hearts-line" style="font-size: 48px; margin-bottom: 10px; display: block;"></i>
                <p>还没有甜蜜动态哦<br>快点击右下角 + 号记录第一条吧</p>
            </div>
        `;
        return;
    }

    momentsToRender.forEach(moment => {
        // 1. 判断作者信息
        let authorName, avatarUrl;
        if (moment.authorId === userProfile.id) {
            authorName = "我";
            avatarUrl = userProfile.avatarImage;
        } else {
            authorName = friend.remark || friend.name;
            avatarUrl = friend.avatarImage;
        }

        // 2. 构建头像 HTML
        const avatarHtml = avatarUrl 
            ? `<div class="lovers-moment-avatar" style="background-image: url('${avatarUrl}')"></div>`
            : `<div class="lovers-moment-avatar">${authorName[0]}</div>`;

        // 3. 构建图片 HTML
        const imgHtml = moment.image 
            ? `<div class="lovers-moment-images"><img src="${moment.image}" onclick="viewImage('${moment.image}')"></div>` 
            : '';
        
        // 4. 构建评论 HTML (核心修改区域)
        let commentsHtml = '';
        if (moment.comments && moment.comments.length > 0) {
            // 按时间正序排列评论
            const sortedComments = [...moment.comments].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
            
            const commentsList = sortedComments.map(c => {
                let displayContent = '';

                if (c.replyToName) {
                    // --- 情况 A：回复 (楼中楼) ---
                    // 修改：将被回复的名字颜色改为 #333 (黑色)，保留加粗
                    displayContent = `<span class="lovers-comment-user">${c.userName}</span>回复 <span style="color:#333; font-weight:bold;">${c.replyToName}</span>：${c.content}`;
                } else {
                    // --- 情况 B：直接评论 ---
                    // 修改：在用户名后面加上了中文冒号 "："
                    displayContent = `<span class="lovers-comment-user">${c.userName}</span>：${c.content}`;
                }

                // 点击评论时，触发 prepareLoversReply
                return `
                <div class="lovers-comment-item" onclick="prepareLoversReply('${moment.id}', '${c.id}', '${c.userName}')">
                    ${displayContent}
                </div>
                `;
            }).join('');
            commentsHtml = `<div class="lovers-comments-container">${commentsList}</div>`;
        }

        // 5. 构建“我的”小头像
        const myInputAvatar = userProfile.avatarImage 
            ? `<div class="lovers-input-avatar" style="background-image: url('${userProfile.avatarImage}')"></div>`
            : `<div class="lovers-input-avatar" style="display:flex;align-items:center;justify-content:center;">我</div>`;

        // 6. 组装卡片
        const item = document.createElement('div');
        item.className = 'lovers-moment-item';
        item.innerHTML = `
            <div class="lovers-moment-header">
                ${avatarHtml}
                <div class="lovers-moment-meta">
                    <div class="lovers-moment-name">${authorName}</div>
                    <div class="lovers-moment-time">${timeSince(moment.timestamp)}</div>
                </div>
             ${moment.authorId === userProfile.id ? `<div onclick="deleteLoversMoment(event, '${moment.id}')" style="padding:5px; color:#999; cursor:pointer;"><i class="ri-delete-bin-line"></i></div>` : ''}
            </div>
            
            <div class="lovers-moment-text">
                ${moment.content.replace(/\n/g, '<br>')}
            </div>
            
            ${imgHtml}
            
            <div class="lovers-moment-footer-new">
                <div class="lovers-moment-icons-row">
                    <i class="far fa-heart lovers-action-icon" onclick="showToast('点赞成功')"></i>
                    <!-- 点击图标：回复动态本身 (清除回复对象) -->
                    <i class="far fa-comment lovers-action-icon" onclick="resetLoversReply('${moment.id}')"></i>
                </div>
                
                ${commentsHtml}
                
                <div class="lovers-moment-input-row">
                    ${myInputAvatar}
                    <!-- 增加 data-reply-to-id 属性来存储回复目标 -->
                    <input type="text" id="input-${moment.id}" class="lovers-comment-input-box" placeholder="说点什么吧..." onkeydown="submitLoversComment(event, '${moment.id}', this)">
               <button class="lovers-comment-send-btn" onclick="manualSubmitLoversComment('${moment.id}')">发送</button>
</div>
            </div>
        `;
        
        container.appendChild(item);
    });
}

// [修改版] 提交情侣空间评论 (带“正在输入”提示)
async function submitLoversComment(event, momentId, inputElement) {
    // 兼容回车键：如果是键盘事件且不是回车，则不执行
    if (event && event.type === 'keydown' && event.key !== 'Enter') {
        return;
    }

    const text = inputElement.value.trim();
    if (!text) return;

    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;

    const moment = (friend.loversMoments || []).find(m => m.id === momentId);
    if (!moment) return;

    // 1. 获取回复目标信息
    const replyToId = inputElement.dataset.replyToId || null;
    const replyToName = inputElement.dataset.replyToName || null;

    // 2. 构建新评论对象
    const newComment = {
        id: `comment_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        userName: "我",
        content: text,
        timestamp: new Date().toISOString(),
        replyToId: replyToId,   // 记录父评论ID
        replyToName: replyToName // 记录被回复人名
    };

    if (!moment.comments) moment.comments = [];
    moment.comments.push(newComment);
    
    // 3. 保存并刷新界面
    await saveData();
    renderLoversMoments(friend); 
    
    // 4. 重置输入框状态
    inputElement.value = '';
    delete inputElement.dataset.replyToId;
    delete inputElement.dataset.replyToName;
    inputElement.placeholder = "说点什么吧...";

    // --- 【新增】显示“正在输入”提示 ---
    // 获取好友名字（备注优先）
    const friendName = friend.remark || friend.name;
    showToast(`发送成功，${friendName} 正在输入...`);
    // --------------------------------

    // 5. 触发 AI 回复
    triggerLoversCommentReply(friend, moment, newComment);
}

// [新增] 按钮点击触发函数
function manualSubmitLoversComment(momentId) {
    const inputElement = document.getElementById(`input-${momentId}`);
    if (inputElement) {
        // 传入 null 作为 event，因为点击按钮不需要检查 event.key
        submitLoversComment(null, momentId, inputElement);
    }
}

// --- 情侣空间：纪念日功能 (Lovers Anniversary) ---

/**
 * 计算日期差
 */
function calculateAnniDiff(dateStr) {
    const target = new Date(dateStr); 
    target.setHours(0,0,0,0);
    const today = new Date(); 
    today.setHours(0,0,0,0);
    // 计算毫秒差转天数
    return Math.ceil((target - today) / (1000 * 60 * 60 * 24)); 
}

/**
 * 1. 打开纪念日列表页
 */
function openLoversAnniversary() {
    setActivePage('loversAnniversaryScreen');
    
    // 渲染头部头像
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (friend) {
        const friendEl = document.getElementById('anni-header-avatar-friend');
        if(friend.avatarImage) {
            friendEl.style.backgroundImage = `url('${friend.avatarImage}')`;
            friendEl.textContent = '';
        } else {
            friendEl.style.backgroundImage = '';
            friendEl.textContent = friend.avatar || friend.name[0];
        }
        
        const userEl = document.getElementById('anni-header-avatar-user');
        if(userProfile.avatarImage) {
            userEl.style.backgroundImage = `url('${userProfile.avatarImage}')`;
            userEl.textContent = '';
        } else {
            userEl.style.backgroundImage = '';
            userEl.textContent = '我';
        }
    }

    renderLoversAnniList();
}

/**
 * 返回情侣空间主页
 */
function backToLoversHome() {
    // 复用之前的逻辑，返回到 DetailScreen
    openCoupleSpaceDetail(currentLoversFriendId);
}

/**
 * 2. 渲染列表核心逻辑 (修正版：数据同步)
 */
function renderLoversAnniList() {
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;

    const listContainer = document.getElementById('lovers-anniversary-list');
    listContainer.innerHTML = '';

    const anniversaries = friend.anniversaries || [];

    // --- 【核心修改】同步头部大数字 ---
    const totalDays = getLoversDays(friend);
    document.getElementById('anni-total-days').innerText = totalDays;
    
    // 显示起始日期
    if (friend.loverSince) {
        const d = new Date(friend.loverSince);
        // 格式化为 YYYY.MM.DD
        const dateStr = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
        document.getElementById('anni-start-date').innerText = dateStr;
    } else if (anniversaries.length > 0) {
        // 兼容旧数据：如果没有 loverSince，显示第一个纪念日的日期
        document.getElementById('anni-start-date').innerText = anniversaries[0].date.replace(/-/g, '.');
    } else {
        document.getElementById('anni-start-date').innerText = '----.--.--';
    }
    // -------------------------------

    // 2. 渲染纪念日列表 (保持不变)
    anniversaries.forEach(item => {
        const diff = calculateAnniDiff(item.date);
        const absDays = Math.abs(diff);
        const suffix = diff <= 0 ? "已经" : "还有";
        
        let styleClass = (item.name.includes("相恋") || item.name.includes("结婚") || item.name.includes("生日")) 
                         ? 'style-default' : 'style-black';
        
        const html = `
            <div class="lovers-anniversary-item ${styleClass}" onclick="openLoversAnniDetail('${item.id}')">
                <div class="lovers-anniversary-left">
                    <div class="lovers-anniversary-info">
                        <h3>${item.name} ${suffix}</h3>
                        <p>${item.date}</p>
                    </div>
                </div>
                <div class="lovers-anniversary-right">
                    <div class="item-days-num">${absDays}</div>
                    <div class="item-days-text">天</div>
                </div>
            </div>`;
        listContainer.insertAdjacentHTML('beforeend', html);
    });
}

// --- 弹窗逻辑 ---

function openLoversAnniModal() {
    currentEditingAnniId = null;
    document.getElementById('anniInputModalTitle').innerText = "添加纪念日";
    document.getElementById('anni-input-name').value = '';
    document.getElementById('anni-input-date').valueAsDate = new Date();
    document.getElementById('loversAnniInputModal').classList.add('show');
}

function closeLoversAnniModal() {
    document.getElementById('loversAnniInputModal').classList.remove('show');
}

async function saveLoversAnniversary() {
    const name = document.getElementById('anni-input-name').value.trim();
    const date = document.getElementById('anni-input-date').value;
    
    if (!name || !date) return showToast("请填写完整信息");

    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;

    if (!friend.anniversaries) friend.anniversaries = [];

    if (currentEditingAnniId) {
        // 编辑模式
        const item = friend.anniversaries.find(a => a.id === currentEditingAnniId);
        if (item) {
            item.name = name;
            item.date = date;
        }
    } else {
        // 新增模式
        friend.anniversaries.push({
            id: `anni_${Date.now()}`,
            name: name,
            date: date
        });
    }

    // 简单的排序：按日期排序 (可选)
    // friend.anniversaries.sort((a, b) => new Date(a.date) - new Date(b.date));

    await saveData();
    
    // 如果是从详情页编辑的，刷新详情页；否则刷新列表
    if (document.getElementById('loversAnniDetailScreen').classList.contains('active')) {
        openLoversAnniDetail(currentEditingAnniId);
    } else {
        renderLoversAnniList();
    }
    
    closeLoversAnniModal();
    showToast("保存成功！");
}

// --- 详情页逻辑 ---

function openLoversAnniDetail(id) {
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;
    
    const item = friend.anniversaries.find(a => a.id === id);
    if (!item) return;
    
    currentEditingAnniId = id; // 记录当前查看的ID

    // 计算
    const diff = calculateAnniDiff(item.date);
    const isPast = diff <= 0;
    
    // 填充数据
    document.getElementById('dm-title').innerText = item.name;
    document.getElementById('dm-suffix').innerText = isPast ? "已经" : "还有";
    document.getElementById('dm-number').innerText = Math.abs(diff);
    
    const dateObj = new Date(item.date);
    const weekDays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    document.getElementById('dm-date-str').innerText = `${item.date} ${weekDays[dateObj.getDay()]}`;
    
    // 默认黑色背景
    document.getElementById('dm-card-header').style.background = '#000';

    setActivePage('loversAnniDetailScreen');
}

function backToAnniversaryList() {
    setActivePage('loversAnniversaryScreen');
    renderLoversAnniList(); // 刷新列表数据
}

function editCurrentAnniversary() {
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;
    const item = friend.anniversaries.find(a => a.id === currentEditingAnniId);
    if (!item) return;

    document.getElementById('anniInputModalTitle').innerText = "编辑纪念日";
    document.getElementById('anni-input-name').value = item.name;
    document.getElementById('anni-input-date').value = item.date;
    document.getElementById('loversAnniInputModal').classList.add('show');
}

async function deleteCurrentAnniversary() {
    showConfirm("确定要删除这个纪念日吗？", async (confirmed) => {
        if (confirmed) {
            const friend = friends.find(f => f.id === currentLoversFriendId);
            if (friend) {
                friend.anniversaries = friend.anniversaries.filter(a => a.id !== currentEditingAnniId);
                await saveData();
                showToast("已删除");
                backToAnniversaryList();
            }
        }
    });
}

function changeDmCardColor() {
    dmColorIndex = (dmColorIndex + 1) % dmColors.length;
    document.getElementById('dm-card-header').style.background = dmColors[dmColorIndex];
}

// =========================================
// START: 情书功能核心逻辑 (移植版)
// =========================================

/**
 * 打开情书列表页
 */
function openLoversLetterList() {
    setActivePage('loversLetterListScreen');
    renderLetterList();
}

/**
 * 返回情侣空间详情页
 */
function backToLoversDetail() {
    // 返回到上级页面（情侣空间主页）
    setActivePage('loversDetailScreen');
}

/**
 * 关闭阅读页，返回列表
 */
function closeLetterAnimation() {
    openLoversLetterList();
}

// =========================================
// END: 情书功能核心逻辑
// =========================================

// =========================================================
// START: 情侣账本功能 (移植与适配版)
// =========================================================

// 辅助：获取图标
function getLoversIconByName(name) {
    const all = [...loversExpenseCats, ...loversIncomeCats];
    const found = all.find(c => c.name === name);
    return found ? found.icon : 'fa-star';
}

// 入口函数
function openLoversAccountPage() {
    setActivePage('account-page');
    renderLoversAccountList();
    
    // 恢复默认 Tab
    switchLoversAccTab('bill');
}

// [修改版] 渲染账单列表 (支持长按删除)
function renderLoversAccountList() {
    const listContainer = document.getElementById('account-transaction-list');
    listContainer.innerHTML = '';

    let totalIncome = 0, totalExpense = 0;
    const currentMonth = new Date().toISOString().slice(0, 7); 
    
    // 排序：按日期倒序
    const sortedList = [...loversTransactions].sort((a, b) => new Date(b.date) - new Date(a.date));
    let lastDate = '';
    
    if (sortedList.length === 0) {
        listContainer.innerHTML = '<div style="text-align:center; padding:80px 0; color:#999; font-size:14px;">暂无账单明细</div>';
        return; // 注意：这里加上 return 避免空列表报错
    }

    sortedList.forEach(t => {
        // 1. 统计逻辑
        if (t.date.startsWith(currentMonth)) {
            if (t.type === 'income') totalIncome += t.amount;
            else totalExpense += t.amount;
        }

        // 2. 日期分割头
        if (t.date !== lastDate) {
            listContainer.insertAdjacentHTML('beforeend', `<div class="acc-date-header"><span>${t.date}</span></div>`);
            lastDate = t.date;
        }

        // 3. 准备样式数据
        const iconClass = getLoversIconByName(t.category);
        const amountSign = t.type === 'expense' ? '-' : '+';
        const amountClass = t.type === 'expense' ? 'type-expense' : 'type-income';

        // AI 评价区域
        let aiCommentHtml = '';
        if (currentLoversFriendId && t.comments && t.comments[currentLoversFriendId]) {
            const friend = friends.find(f => f.id === currentLoversFriendId);
            if (friend) {
                const avatarUrl = friend.avatarImage || '';
                const avatarStyle = avatarUrl 
                    ? `background-image: url('${avatarUrl}'); background-size: cover; background-position: center;` 
                    : `background-color: #eee; display: flex; align-items: center; justify-content: center; color: #999; font-weight: bold; font-size: 10px;`;
                const avatarContent = avatarUrl ? '' : (friend.avatar || friend.name[0]);

                aiCommentHtml = `
                    <div style="display: flex; align-items: flex-start; margin-top: 5px; margin-bottom: 15px; padding-left: 65px; padding-right: 15px;">
                        <div style="width: 24px; height: 24px; border-radius: 50%; flex-shrink: 0; margin-right: 8px; border: 1px solid #f0f0f0; overflow: hidden; ${avatarStyle}">
                            ${avatarContent}
                        </div>
                        <div style="background: #f5f5f5; color: #666; font-size: 12px; padding: 6px 10px; border-radius: 4px 12px 12px 12px; position: relative; line-height: 1.4;">
                            ${t.comments[currentLoversFriendId]}
                        </div>
                    </div>
                `;
            }
        }

        // 4. 【核心修改】创建 DOM 元素并绑定长按事件
        // 使用 createElement 而不是 insertAdjacentHTML，方便绑定事件
        const wrapperDiv = document.createElement('div');
        wrapperDiv.style.borderBottom = '1px solid rgba(0,0,0,0.05)';
        
        // 绑定长按事件
        wrapperDiv.addEventListener('touchstart', (e) => handleAccLongPressStart(e, t.id), {passive: false});
        wrapperDiv.addEventListener('touchend', handleAccLongPressEnd);
        wrapperDiv.addEventListener('touchmove', handleAccLongPressEnd);
        wrapperDiv.addEventListener('contextmenu', (e) => e.preventDefault()); // 禁用右键菜单

        wrapperDiv.innerHTML = `
            <div class="acc-item" style="border-bottom: none;">
                <div class="acc-icon"><i class="fas ${iconClass}"></i></div>
                <div class="acc-info">
                    <div class="acc-name">${t.category}</div>
                    <div class="acc-time">${t.note || t.category}</div>
                </div>
                <div class="acc-amount ${amountClass}">${amountSign}${t.amount.toFixed(2)}</div>
            </div>
            ${aiCommentHtml}
        `;
        listContainer.appendChild(wrapperDiv);
    });

    // 5. 更新顶部统计
    document.getElementById('acc-month-income').innerText = totalIncome.toFixed(2);
    document.getElementById('acc-month-expense').innerText = totalExpense.toFixed(2);
    document.getElementById('acc-balance').innerText = (totalIncome - totalExpense).toFixed(2);
}

// 弹窗控制
function openLoversAccountModal() {
    document.getElementById('lovers-account-modal').classList.add('show');
    document.getElementById('acc-input-date').valueAsDate = new Date();
    setLoversAccountType('expense');
}
function closeLoversAccountModal() {
    document.getElementById('lovers-account-modal').classList.remove('show');
    document.getElementById('acc-input-amount').value = '';
    document.getElementById('acc-input-note').value = '';
}

// 切换类型
function setLoversAccountType(type) {
    document.getElementById('acc-input-type').value = type;
    
    const tabExpense = document.getElementById('tab-expense');
    const tabIncome = document.getElementById('tab-income');
    const display = document.getElementById('acc-amount-wrap');
    const btn = document.querySelector('.acc-save-btn');

    if (type === 'expense') {
        tabExpense.classList.add('active');
        tabIncome.classList.remove('active');
        display.classList.remove('income-text');
        btn.style.backgroundColor = '#e74c3c';
        renderLoversCategories(loversExpenseCats, 'expense');
    } else {
        tabIncome.classList.add('active');
        tabExpense.classList.remove('active');
        display.classList.add('income-text');
        btn.style.backgroundColor = '#ff8f5c';
        renderLoversCategories(loversIncomeCats, 'income');
    }
}

function renderLoversCategories(list, type) {
    const grid = document.getElementById('category-grid');
    grid.innerHTML = '';
    document.getElementById('acc-input-category').value = list[0].name;

    list.forEach((cat, index) => {
        const isActive = index === 0 ? 'active' : '';
        const modeClass = type === 'expense' ? 'expense-mode' : 'income-mode';
        const html = `
            <div class="cat-item ${isActive}" onclick="selectLoversCategory('${cat.name}', this, '${modeClass}')">
                <div class="cat-icon-box ${modeClass}"><i class="fas ${cat.icon}"></i></div>
                <div class="cat-name">${cat.name}</div>
            </div>
        `;
        grid.insertAdjacentHTML('beforeend', html);
    });
}

function selectLoversCategory(name, element, modeClass) {
    document.getElementById('acc-input-category').value = name;
    document.querySelectorAll('.cat-item').forEach(el => {
        el.classList.remove('active');
        el.querySelector('.cat-icon-box').style.background = '#f5f5f5';
        el.querySelector('.cat-icon-box').style.color = '#666';
    });
    element.classList.add('active');
    const iconBox = element.querySelector('.cat-icon-box');
    if(modeClass.includes('expense')) {
        iconBox.style.background = '#ffe082'; iconBox.style.color = '#333';
    } else {
        iconBox.style.background = '#ffc9a9'; iconBox.style.color = '#333';
    }
}

async function submitLoversAccountForm() {
    const amountStr = document.getElementById('acc-input-amount').value;
    if (!amountStr) { alert("请输入金额"); return; }
    
    const amount = parseFloat(amountStr);
    const type = document.getElementById('acc-input-type').value; // 'expense' 或 'income'
    const category = document.getElementById('acc-input-category').value;
    const date = document.getElementById('acc-input-date').value;
    const note = document.getElementById('acc-input-note').value;

    // 1. 创建新账单对象
    const newTransaction = {
        id: Date.now(),
        type, 
        amount, 
        category, 
        date, 
        note,
        comments: {} // 【新增】初始化空对象，用于存储各角色的评价
    };

    loversTransactions.push(newTransaction);

    // 2. 立即保存数据到数据库
    await saveData();
    
    const currentMonth = new Date().toISOString().slice(0, 7);
    const monthExpense = loversTransactions
        .filter(t => t.date.startsWith(currentMonth) && t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);

    broadcastUserActivity('bill', {
        type: type, // 'expense' or 'income'
        amount: amount,
        category: category,
        note: note,
        monthExpense: monthExpense.toFixed(2)
    });

    // 3. 刷新界面
    closeLoversAccountModal();
    renderLoversAccountList();
    
    // 如果正在看统计页面，也刷新一下
    if (document.getElementById('acc-stats-view').style.display === 'block') {
        updateLoversStatsView();
    }

showToast("记账成功！正在等待好友评价...", 3000);

    // 4. 【核心修改】直接触发全员评价
    // 无论是收入还是支出，只要记账了就触发
    triggerBatchAccountReaction(newTransaction);
}

// Tab 切换 (账单/报表)
function switchLoversAccTab(tabName) {
    const billView = document.getElementById('acc-bill-view');
    const statsView = document.getElementById('acc-stats-view');
    const navBill = document.getElementById('nav-bill');
    const navStats = document.getElementById('nav-stats');

    if (tabName === 'bill') {
        billView.style.display = 'block'; 
        statsView.style.display = 'none';
        navBill.classList.add('active'); 
        navStats.classList.remove('active');
        document.getElementById('acc-page-title').innerText = "恋爱账本";
        renderLoversAccountList();
    } else {
        billView.style.display = 'none'; 
        statsView.style.display = 'block';
        navBill.classList.remove('active'); 
        navStats.classList.add('active');
        document.getElementById('acc-page-title').innerText = "收支统计";
        
        // 1. 设置隐藏的日期输入框的值
        document.getElementById('stat-month-input').value = currentLoversStatMonth;
        
        // 2. 【新增】立即更新顶部显示的文字 (例如：2025年12月)
        const [year, month] = currentLoversStatMonth.split('-');
        document.getElementById('stat-month-display').innerText = `${year}年${month}月`;

        // 3. 刷新图表
        switchLoversStatType(currentLoversStatType || 'expense'); 
    }
}

// 统计逻辑
function switchLoversStatType(type) {
    currentLoversStatType = type;
    document.getElementById('stat-btn-exp').className = type === 'expense' ? 'type-switch-item active' : 'type-switch-item';
    document.getElementById('stat-btn-inc').className = type === 'income' ? 'type-switch-item active' : 'type-switch-item';
    updateLoversStatsView();
}

function onLoversMonthChange(input) {
    if(!input.value) return;
    currentLoversStatMonth = input.value;
    const [year, month] = currentLoversStatMonth.split('-');
    document.getElementById('stat-month-display').innerText = `${year}年${month}月`;
    updateLoversStatsView();
}

function updateLoversStatsView() {
    const targetData = loversTransactions.filter(t => t.date.startsWith(currentLoversStatMonth) && t.type === currentLoversStatType);
    const totalAmount = targetData.reduce((sum, t) => sum + t.amount, 0);

    let catMap = {};
    targetData.forEach(t => {
        if(!catMap[t.category]) catMap[t.category] = { amount: 0, count: 0 };
        catMap[t.category].amount += t.amount;
        catMap[t.category].count += 1;
    });

    let chartData = [];
    for (let cat in catMap) {
        chartData.push({
            name: cat,
            value: catMap[cat].amount,
            count: catMap[cat].count,
            percent: totalAmount > 0 ? (catMap[cat].amount / totalAmount * 100).toFixed(1) : 0
        });
    }
    chartData.sort((a, b) => b.value - a.value);

    renderLoversChart(chartData, totalAmount);
    renderLoversStatList(chartData);
}

function renderLoversChart(data, totalAmount) {
    if (loversChartInstance) loversChartInstance.dispose();
    const chartDom = document.getElementById('main-chart');
    if(!chartDom) return;
    
    if (!ovoiiEnsureEcharts()) return;
    loversChartInstance = echarts.init(chartDom);
    const expColors = ['#e65100', '#fb8c00', '#ffb300', '#fdd835', '#fff176'];
    const incColors = ['#c9411f', '#e8512f', '#ffa26b', '#ffc9a9', '#ffe0d0'];
    const centerTitle = currentLoversStatType === 'expense' ? '总支出' : '总收入';

    const option = {
        color: currentLoversStatType === 'expense' ? expColors : incColors,
        series: [{
            name: '分类',
            type: 'pie',
            radius: ['45%', '70%'],
            center: ['50%', '50%'],
            avoidLabelOverlap: true,
            itemStyle: { borderRadius: 5, borderColor: '#fff', borderWidth: 2 },
            label: { show: true, formatter: '{b}\n{d}%', color: '#666' },
            labelLine: { show: true, length: 15 },
            data: data.length > 0 ? data : [{value: 0, name: '无数据'}]
        }],
        graphic: {
            type: 'group',
            left: 'center', top: 'center',
            children: [
                { type: 'text', style: { text: centerTitle, textAlign: 'center', fill: '#999', fontSize: 12 }, top: -10 },
                { type: 'text', style: { text: '¥' + totalAmount.toFixed(2), textAlign: 'center', fill: '#333', fontSize: 18, fontWeight: 'bold' }, top: 10 }
            ]
        }
    };
    loversChartInstance.setOption(option);
}

function renderLoversStatList(data) {
    const listDiv = document.getElementById('stat-rank-list');
    listDiv.innerHTML = '';

    data.forEach(item => {
        const icon = getLoversIconByName(item.name);
        const html = `
            <div class="rank-item">
                <div class="rank-row-top">
                    <div style="display:flex; align-items:center;">
                        <div class="rank-icon-wrap"><i class="fas ${icon}"></i></div>
                        <div><span class="rank-name-line">${item.name} <span class="rank-percent">${item.percent}%</span></span></div>
                    </div>
                    <div class="rank-money">¥${item.value.toFixed(2)}</div>
                </div>
                <div class="rank-row-bottom">
                    <div class="rank-bar-bg"><div class="rank-bar-fill" style="width: ${item.percent}%;"></div></div>
                    <div class="rank-count">${item.count}笔</div>
                </div>
            </div>
        `;
        listDiv.insertAdjacentHTML('beforeend', html);
    });
}

function toggleLoversAccountTheme() {
    loversAccThemeIndex = (loversAccThemeIndex + 1) % loversAccThemes.length;
    const theme = loversAccThemes[loversAccThemeIndex];
    const root = document.documentElement;
    root.style.setProperty('--lovers-acc-primary', theme.primary);
    root.style.setProperty('--lovers-acc-bg', theme.bg);
    root.style.setProperty('--lovers-acc-card-text', theme.text);
}

// =========================================
// START: 情侣空间-视奸功能 (移植自 29.txt)
// =========================================

/**
 * [修改版] 打开视奸页面 (添加刷新按钮 & 读取角色数据)
 */
function openLoversSpyScreen() {
    // 1. 切换页面
    setActivePage('loversSpyScreen');
    
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;

    // 2. 渲染顶部导航栏 (新增右侧刷新按钮)
    const header = document.querySelector('.spy-header');
    header.innerHTML = `
        <button class="lovers-icon-btn-round" onclick="backToLoversDetail()">
            <i class="fas fa-arrow-left" style="color: #000;"></i>
        </button>
        <h2 style="font-weight: 800; letter-spacing: 1px; font-size: 18px;">TA的动态</h2>
        
        <!-- 新增：刷新按钮 -->
        <button class="lovers-icon-btn-round" id="spyRefreshBtn" onclick="refreshSpyLogs()">
            <i class="fas fa-sync-alt" style="color: #000;"></i>
        </button>
    `;
    
    // 3. 设置头部头像和在线状态
    const avatarEl = document.getElementById('spy-page-avatar');
    if (friend.avatarImage) {
        avatarEl.style.backgroundImage = `url('${friend.avatarImage}')`;
        avatarEl.textContent = '';
    } else {
        avatarEl.style.backgroundImage = '';
        avatarEl.textContent = friend.avatar || friend.name[0];
        avatarEl.style.display = 'flex';
        avatarEl.style.alignItems = 'center';
        avatarEl.style.justifyContent = 'center';
        avatarEl.style.fontSize = '32px';
        avatarEl.style.color = '#999';
    }

    // 4. 更新概览信息 (手机型号 & 上次活跃)
    // 如果还没有生成的手机型号，暂时显示未知，等刷新后会更新
    const deviceModel = friend.deviceModel || "未知设备";
    const lastActive = friend.spyLastActiveTime || "刚刚";
    
    const introEl = document.querySelector('.spy-intro');
    introEl.innerHTML = `上次活跃于 <span style="font-weight:bold;">${lastActive}</span><br>${deviceModel} · 5G`;

    // 5. 渲染列表
    renderLoversSpyList();
}

/**
 * [V5 修复版] 渲染足迹列表 (防崩溃 + 默认图标)
 */
function renderLoversSpyList() {
    const container = document.getElementById('spy-timeline-list');
    if (!container) return;
    container.innerHTML = '';

    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;

    const logs = friend.spyLogs || [];
    if (logs.length === 0) {
        container.innerHTML = '<div style="text-align:center; padding:50px; color:#999;">暂无动态，点击右上角刷新生成</div>';
        return;
    }
    
    logs.sort((a, b) => (a.time < b.time ? 1 : -1));

    logs.forEach(log => {
        // --- 【核心修复】 ---
        // 如果 log.icon 是空的，就给它一个默认值 'fa-circle' (圆点)，防止报错
        const iconClass = log.icon || 'fa-circle'; 
        
        let iconColor = "#333";
        // 现在 iconClass 肯定有值了，可以放心调用 includes
        if (iconClass.includes("battery")) iconColor = "#ff4d4d";
        if (iconClass.includes("wifi")) iconColor = "#007aff";
        if (iconClass.includes("moon")) iconColor = "#6f42c1";
        // ------------------
        
        const summaryText = log.summary || log.text || "暂无摘要";
        
        const safeDetail = encodeURIComponent(log.detail || log.text || "暂无详情");
        const safeSummary = encodeURIComponent(summaryText);
        const safeThought = encodeURIComponent(log.thought || "");
        
        const html = `
            <div class="spy-item" onclick="openSpyDetailModal('${log.time}', '${iconClass}', '${safeSummary}', '${safeDetail}', '${safeThought}')" style="cursor: pointer;">
                <span class="spy-time-label">${log.time}</span>
                <div class="spy-card">
                    <div class="spy-content-row">
                        <i class="fas ${iconClass} spy-icon" style="color: ${iconColor};"></i>
                        <div class="spy-text">
                            ${summaryText}
                            <span style="float:right; color:#ccc; font-size:12px;"> > </span>
                        </div>
                    </div>
                </div>
            </div>
        `;
        container.insertAdjacentHTML('beforeend', html);
    });
}

/**
 * 处理足迹中的点击操作 (简单的演示反馈)
 */
function handleSpyAction(actionName) {
    if (actionName === "提醒睡觉") {
        showToast("已发送睡觉得提醒！");
    } else if (actionName === "我也要听") {
        // 如果是“我也要听”，尝试打开一起听歌
        showToast("正在尝试加入一起听...");
        setTimeout(() => {
            // 跳转到一起听页面 (前提是当前有选中聊天对象)
            if (currentChatFriendId) {
                openListenTogether();
            } else {
                // 如果是从情侣空间直接进来的，设置当前聊天ID为情侣ID，然后跳转
                if (currentLoversFriendId) {
                    currentChatFriendId = currentLoversFriendId;
                    openListenTogether();
                }
            }
        }, 800);
    } else {
        showToast(`已点击：${actionName}`);
    }
}
// =========================================
// END: 情侣空间-视奸功能
// =========================================

// =========================================
// START: 情侣空间-心情日历功能 (移植自 29.txt)
// =========================================

/**
 * 打开心情日历主页面 (V2 - 自动签到版)
 */
function openLoversMoodScreen() {
    setActivePage('loversMoodScreen');
    loversCurrentMoodDate = new Date(); // 默认显示当前月
    renderLoversMoodCalendar();

    // --- 【新增】检查今天是否已签到 ---
    const todayStr = new Date().toLocaleDateString('en-CA'); // 格式 YYYY-MM-DD
    const friend = friends.find(f => f.id === currentLoversFriendId);
    
    // 检查逻辑：只要当前查看的角色数据里没有“我今天的心情”，就触发弹窗
    // (因为我们会同步所有角色，所以检查这一个就够了)
    if (friend) {
        const todayData = (friend.moodData && friend.moodData[todayStr]) ? friend.moodData[todayStr] : {};
        if (!todayData.my) {
            // 如果今天还没记录我的心情，自动打开弹窗
            setTimeout(() => {
                openLoversMoodCheckIn(todayStr);
            }, 300); // 稍微延迟一点，体验更流畅
        }
    }
}

/**
 * 渲染日历核心逻辑 (V2 - 限制仅当天可签到)
 */
function renderLoversMoodCalendar() {
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;
    
    // 确保数据结构存在
    if (!friend.moodData) friend.moodData = {};

    const grid = document.getElementById('mood-days-grid');
    grid.innerHTML = '';
    
    const year = loversCurrentMoodDate.getFullYear();
    const month = loversCurrentMoodDate.getMonth(); // 0-11
    
    document.getElementById('mood-month-display').innerText = `${year}年${month + 1}月`;

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    // 填充空白
    for (let i = 0; i < firstDay; i++) {
        grid.insertAdjacentHTML('beforeend', `<div></div>`);
    }

    // 获取今天的日期字符串 (本地时间)
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    // 填充日期
    for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const dayData = friend.moodData[dateStr] || { my: null, ta: null, period: false };
        
        const isToday = (dateStr === todayStr);
        const todayClass = isToday ? 'today' : '';
        const periodClass = dayData.period ? 'period-active' : '';

        const myImgHtml = dayData.my ? `<img src="${dayData.my}">` : ``;
        const taImgHtml = dayData.ta ? `<img src="${dayData.ta}">` : ``;

        // --- 核心修改：只有“今天”才绑定点击事件 ---
        let clickEvent = '';
        let cursorStyle = '';
        
        if (isToday) {
            clickEvent = `onclick="openLoversMoodCheckIn('${dateStr}')"`;
            cursorStyle = 'cursor: pointer;';
        } else {
            // 可选：给过去/未来的日期加一个点击提示
            clickEvent = `onclick="showToast('只能记录今天的心情哦~')"`;
            cursorStyle = 'cursor: default; opacity: 0.8;';
        }

        const html = `
            <div class="day-cell ${todayClass} ${periodClass}" ${clickEvent} style="${cursorStyle}">
                <div class="day-num">${d}</div>
                <div class="mood-slots">
                    <div class="mood-img-box slot-my">${myImgHtml}</div>
                    <div class="mood-img-box slot-ta">${taImgHtml}</div>
                </div>
            </div>
        `;
        grid.insertAdjacentHTML('beforeend', html);
    }
}

/**
 * 打开签到弹窗
 */
function openLoversMoodCheckIn(dateStr) {
    loversEditingDateStr = dateStr;
    
    // 获取当日已有数据以回显（可选，这里简化处理，每次重新选）
    const friend = friends.find(f => f.id === currentLoversFriendId);
    const dayData = (friend && friend.moodData) ? (friend.moodData[dateStr] || {}) : {};
    
    loversIsPeriodSelected = dayData.period || false;
    loversSelectedMoodUrl = null;

    // 更新UI
    const switchEl = document.getElementById('lovers-period-switch');
    if (loversIsPeriodSelected) switchEl.classList.add('active');
    else switchEl.classList.remove('active');

    // 渲染心情选项
    const selector = document.getElementById('mood-selector');
    selector.innerHTML = '';
    loversMoodAssets.forEach(asset => {
        const html = `
            <div class="mood-option" onclick="selectLoversMoodOption(this, '${asset.url}')">
                <img src="${asset.url}">
                <span class="mood-name">${asset.name}</span>
            </div>
        `;
        selector.insertAdjacentHTML('beforeend', html);
    });

    document.getElementById('loversMoodCheckInModal').classList.add('show');
}

function closeLoversMoodCheckInModal() {
    document.getElementById('loversMoodCheckInModal').classList.remove('show');
}

function selectLoversMoodOption(el, url) {
    document.querySelectorAll('.mood-option').forEach(e => e.classList.remove('selected'));
    el.classList.add('selected');
    loversSelectedMoodUrl = url;
}

function toggleLoversPeriodSwitch() {
    const sw = document.getElementById('lovers-period-switch');
    loversIsPeriodSelected = !loversIsPeriodSelected;
    if (loversIsPeriodSelected) sw.classList.add('active');
    else sw.classList.remove('active');
}

/**
 * 保存心情签到 (V2 - 全员同步 + AI触发)
 */
async function saveLoversMood() {
    // 1. 校验输入
    if (!loversEditingDateStr || !loversSelectedMoodUrl) {
        return showToast("请选择一个心情图标");
    }

    // 2. 获取心情的名称 (发给AI用)
    const selectedMoodObj = loversMoodAssets.find(a => a.url === loversSelectedMoodUrl);
    const myMoodName = selectedMoodObj ? selectedMoodObj.name : "未知心情";

    // 3. 【核心逻辑】遍历所有好友，同步“我的心情”给所有情侣 (isLover=true)
    const updates = [];
    const lovers = friends.filter(f => f.isLover);

    lovers.forEach(lover => {
        if (!lover.moodData) lover.moodData = {};
        if (!lover.moodData[loversEditingDateStr]) {
            lover.moodData[loversEditingDateStr] = { my: null, ta: null, period: false };
        }

        // 同步更新“我的心情”和“生理期状态”
        lover.moodData[loversEditingDateStr].my = loversSelectedMoodUrl;
        lover.moodData[loversEditingDateStr].period = loversIsPeriodSelected;
        
        // 将更新操作推入Promise数组
        updates.push(dbManager.set('friends', lover));
    });

    // 4. 保存数据库
    await Promise.all(updates);
    broadcastUserActivity('mood', {
        mood: myMoodName,
        isPeriod: loversIsPeriodSelected
    });
    // 5. 刷新界面
    renderLoversMoodCalendar();
    closeLoversMoodCheckInModal();
    showToast('心情同步成功！正在等待TA们的反应...');

    // 6. 【触发AI】请求所有情侣角色生成心情和动态
    // 只有当签到日期是“今天”时才触发，补签以前的不触发
    const todayStr = new Date().toLocaleDateString('en-CA');
    if (loversEditingDateStr === todayStr) {
        triggerBatchAiMoodReaction(myMoodName, loversEditingDateStr);
    }
}

function changeLoversMoodMonth(delta) {
    loversCurrentMoodDate.setMonth(loversCurrentMoodDate.getMonth() + delta);
    renderLoversMoodCalendar();
}

/**
 * 打开心情总结页面
 */
function openLoversMoodSummary() {
    setActivePage('loversMoodSummaryScreen');
    
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;

    // 设置头像
    const myAvatarDiv = document.getElementById('summary-my-avatar');
    const taAvatarDiv = document.getElementById('summary-ta-avatar');
    
    // 我的头像
    if (userProfile.avatarImage) {
        myAvatarDiv.style.backgroundImage = `url('${userProfile.avatarImage}')`;
        myAvatarDiv.textContent = '';
    } else {
        myAvatarDiv.style.backgroundImage = '';
        myAvatarDiv.textContent = '我';
    }
    // TA的头像
    if (friend.avatarImage) {
        taAvatarDiv.style.backgroundImage = `url('${friend.avatarImage}')`;
        taAvatarDiv.textContent = '';
    } else {
        taAvatarDiv.style.backgroundImage = '';
        taAvatarDiv.textContent = friend.avatar || friend.name[0];
    }

    // 统计本月数据
    const year = loversCurrentMoodDate.getFullYear();
    const month = loversCurrentMoodDate.getMonth() + 1;
    const prefix = `${year}-${String(month).padStart(2, '0')}`;

    const myMoods = [];
    const taMoods = [];
    const allMoodIcons = [];

    const moodData = friend.moodData || {};

    for (let dateStr in moodData) {
        if (dateStr.startsWith(prefix)) {
            const entry = moodData[dateStr];
            if (entry.my) { myMoods.push(entry.my); allMoodIcons.push(entry.my); }
            if (entry.ta) { taMoods.push(entry.ta); allMoodIcons.push(entry.ta); }
        }
    }

    // 渲染统计
    renderLoversTopMood('summary-my', myMoods);
    renderLoversTopMood('summary-ta', taMoods);
    renderLoversJar(allMoodIcons);
}

function backToLoversMoodCalendar() {
    setActivePage('loversMoodScreen');
}

/**
 * 渲染最多心情
 */
function renderLoversTopMood(prefixId, moodArray) {
    const imgEl = document.getElementById(`${prefixId}-top-mood-img`);
    const countEl = document.getElementById(`${prefixId}-top-mood-count`);
    
    if (moodArray.length === 0) {
        imgEl.style.display = 'none';
        countEl.innerText = "本月暂无";
        return;
    }

    const counts = {};
    let maxCount = 0;
    let maxMood = null;

    moodArray.forEach(url => {
        counts[url] = (counts[url] || 0) + 1;
        if (counts[url] > maxCount) {
            maxCount = counts[url];
            maxMood = url;
        }
    });

    imgEl.src = maxMood;
    imgEl.style.display = 'block';
    countEl.innerText = 'x' + maxCount;
}

/**
 * 渲染心情罐子粒子效果
 */
function renderLoversJar(iconList) {
    const jar = document.getElementById('jar-content');
    jar.innerHTML = '';

    if (iconList.length === 0) {
        jar.innerHTML = '<div style="width:100%; height:100%; display:flex; justify-content:center; align-items:center; color:#ccc;">空空如也</div>';
        return;
    }

    const displayList = iconList.slice(0, 50); // 限制数量

    displayList.forEach((url, index) => {
        const img = document.createElement('img');
        img.src = url;
        img.className = 'jar-particle';
        
        const randomTop = 20 + Math.random() * 70; 
        const randomLeft = Math.random() * 80; 
        const randomRotate = Math.random() * 360;

        img.style.top = randomTop + '%';
        img.style.left = randomLeft + '%';
        img.style.transform = `rotate(${randomRotate}deg)`;
        img.style.opacity = '0';
        img.style.transition = 'all 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
        
        jar.appendChild(img);

        setTimeout(() => {
            img.style.opacity = '1';
        }, index * 50);
    });
}
// =========================================
// END: 情侣空间-心情日历功能
// =========================================

// =========================================
// START: 情侣空间-悄悄话功能 (移植自 29.txt)
// =========================================

/**
 * 打开悄悄话页面
 */
function openLoversWhisperScreen() {
    setActivePage('loversWhisperScreen');
    renderLoversWhispers();
}

/**
 * 渲染便签列表
 */
function renderLoversWhispers() {
    const container = document.getElementById('lovers-whisper-list');
    if (!container) return;
    
    container.innerHTML = '';
    
    // 这里我们使用静态数据展示，如果需要针对不同角色，
    // 可以像其他模块一样将 loversWhisperData 存入 friend 对象中。
    // 目前为了保持与 29.txt 一致，使用静态演示数据。
    
    loversWhisperData.forEach(w => {
        const html = `
            <div class="note-paper ${w.style}" onclick="toggleLoversWhisper(this)">
                <div class="note-content">${w.content}</div>
            </div>
        `;
        container.insertAdjacentHTML('beforeend', html);
    });
}

/**
 * [修改版] 核心交互：点击便签
 * 如果未读 -> 抖动并显示
 * 如果已读 -> 进入详情页传纸条
 */
async function toggleLoversWhisper(element) {
    const whisperId = element.getAttribute('data-id');
    
    // 如果已经显示了（revealed），再次点击进入详情页
    if (element.classList.contains('revealed')) {
        openWhisperDetail(whisperId);
        return;
    }
    
    // 1. 播放抖动动画
    element.classList.add('shake');
    
    // 2. 震动反馈
    if (navigator.vibrate) navigator.vibrate(50);
    
    // 3. 动画结束后显示文字
    setTimeout(async () => {
        element.classList.remove('shake');
        element.classList.add('revealed');

        // 保存已读状态
        const friend = friends.find(f => f.id === currentLoversFriendId);
        if (friend && friend.loversWhispersList) {
            const targetWhisper = friend.loversWhispersList.find(w => w.id == whisperId);
            if (targetWhisper) {
                targetWhisper.isRevealed = true;
                await saveData();
            }
        }
    }, 400); 
}

// =========================================
// END: 情侣空间-悄悄话功能
// =========================================

/**
 * 【新增】核心工具：计算相恋天数
 * 规则：如果 friend.loverSince 存在，就用它；否则尝试用纪念日列表第一项；再不行就显示0
 */
function getLoversDays(friend) {
    let startDateStr = friend.loverSince;

    // 如果没有记录开通时间，尝试去纪念日列表里找找有没有“相恋”或“在一起”的日子作为替补
    if (!startDateStr && friend.anniversaries && friend.anniversaries.length > 0) {
        // 简单的查找逻辑：找包含关键词的，或者直接取第一个
        const specialDay = friend.anniversaries.find(a => a.name.includes('相恋') || a.name.includes('在一起')) || friend.anniversaries[0];
        if (specialDay) startDateStr = specialDay.date;
    }

    if (!startDateStr) return 0;

    // 计算天数差
    const start = new Date(startDateStr);
    start.setHours(0, 0, 0, 0);
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    
    const diffTime = now - start;
    // 向上取整，保证第一天显示为“第1天”或者“0天”看你喜好，这里用 Math.floor 算满天数
    const days = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    // 避免负数（防止未来日期）
    return days >= 0 ? days : 0;
}

function openLoversLetterSettings() {
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;

    // 初始化设置对象
    if (!friend.letterSettings) {
        friend.letterSettings = {
            autoWrite: false,
            frequencyDays: 7,
            lastGeneratedTime: 0,
            fontType: 'auto',      // 默认为自动
            customFontUrl: ''      // 默认为空
        };
    }
    currentLetterSettings = friend.letterSettings;

    // 填充基础UI
    document.getElementById('autoLetterToggle').checked = currentLetterSettings.autoWrite;
    document.getElementById('autoLetterFreqInput').value = currentLetterSettings.frequencyDays;
    
    const freqGroup = document.getElementById('autoLetterFreqGroup');
    freqGroup.style.display = currentLetterSettings.autoWrite ? 'block' : 'none';

    document.getElementById('autoLetterToggle').onchange = (e) => {
        freqGroup.style.display = e.target.checked ? 'block' : 'none';
    };

    // 【新增】填充字体设置UI
    const fontSelect = document.getElementById('letterFontSelect');
    const customUrlInput = document.getElementById('letterCustomFontUrlInput');
    
    // 兼容旧数据：如果没有 fontType，默认为 auto
    const currentFontType = currentLetterSettings.fontType || 'auto';
    fontSelect.value = currentFontType;
    customUrlInput.value = currentLetterSettings.customFontUrl || '';
    
    // 根据当前选择决定是否显示URL输入框
    toggleLetterCustomFontInput(currentFontType);

    document.getElementById('loversLetterSettingsModal').classList.add('show');
}

function updateFontSelectionUI() {
    document.querySelectorAll('.font-preview-item').forEach(item => {
        if (item.dataset.font === tempSelectedFont) {
            item.classList.add('selected');
        } else {
            item.classList.remove('selected');
        }
    });
}

function selectLetterFont(fontClass) {
    tempSelectedFont = fontClass;
    updateFontSelectionUI();
}

async function saveLoversLetterSettings() {
    const friend = friends.find(f => f.id === currentLoversFriendId);
    if (!friend) return;

    const autoWrite = document.getElementById('autoLetterToggle').checked;
    const freq = parseInt(document.getElementById('autoLetterFreqInput').value) || 7;

    // 【新增】获取字体设置
    const fontType = document.getElementById('letterFontSelect').value;
    const customUrl = document.getElementById('letterCustomFontUrlInput').value.trim();

    friend.letterSettings = {
        autoWrite: autoWrite,
        frequencyDays: freq,
        lastGeneratedTime: friend.letterSettings?.lastGeneratedTime || 0,
        // 保存字体偏好
        fontType: fontType,
        customFontUrl: customUrl
    };

    // 如果用户选择了自定义但没填URL，自动切回自动模式（可选优化）
    if (fontType === 'custom' && !customUrl) {
        friend.letterSettings.fontType = 'auto';
    }
    
    // 如果用户选择了随机，我们顺便清空一下之前锁定的字体，让下次重新随机
    if (fontType === 'auto') {
        friend.fixedFont = null; 
    }

    await saveData();
    document.getElementById('loversLetterSettingsModal').classList.remove('show');
    showToast("情书设置已保存");
}

// --- 1. 修改触发逻辑：一次调用，批量生成 ---
async function triggerManualLetterGeneration() {
    const count = parseInt(document.getElementById('manualLetterCountSlider').value);
    const friend = friends.find(f => f.id === currentLoversFriendId);
    
    if (!friend) return;
    
    // 关闭设置弹窗，显示加载
    document.getElementById('loversLetterSettingsModal').classList.remove('show');
    showToast(`正在请求 ${friend.name} 一次性为你写 ${count} 封情书...`);
    
    const btn = document.querySelector('#loversLetterSettingsModal .btn-black');
    const originalBtnText = btn.innerText;
    btn.innerText = "正在构思中...";
    btn.disabled = true;

    try {
        // 调用新的批量生成函数
        await generateBatchAiLoveLetters(friend, count);
        showAlert(`成功收到 ${count} 封新情书！快去看看吧。`);
    } catch (e) {
        console.error(e);
        showAlert("生成失败: " + e.message);
    } finally {
        btn.innerText = originalBtnText;
        btn.disabled = false;
    }
}

/**
 * [修改版] 批量生成情书 (包含封面手写字生成)
 */
async function generateBatchAiLoveLetters(friend, count) {
    const settings = await dbManager.get('apiSettings', 'settings');
    if (!settings.apiUrl || !settings.apiKey) throw new Error("请配置API");

    const persona = userPersonas.find(p => p.id === friend.activeUserPersonaId) || userProfile;
    
    // 获取最近50条聊天记录作为参考
    const history = (chatHistories[friend.id] || []).slice(-50).map(m => 
        `${m.type === 'sent' ? persona.name : friend.name}: ${m.content.substring(0, 50)}`
    ).join('\n');

    const currentDate = new Date();
    const baseTime = Date.now();

    const prompt = `
【任务】: 你是角色 "${friend.name}"。你需要一次性给你的恋人 "${persona.name}" 写 **${count}封** 不同主题、不同情感侧重的情书。

【人设资料】:
- 你的性格: ${friend.role}
- 恋人性格: ${persona.personality || '普通人'}
- 你们的最近回忆: 
${history || '无'}

【写作要求 (必须严格遵守)】:
1.  **【数量铁律】**: 必须生成 **${count}** 个独立的对象。
2.  **【字数铁律】**: 每封信的正文内容需控制在 **600字左右**。
3.  **【排版铁律】**: 正文内容 (\`content\`) 必须包含 HTML 标签以优化排版：
    -   使用 \`<p>\` 标签包裹每一个段落。
    -   段落之间要有清晰的逻辑分隔。
    -   **严禁**使用 Markdown 符号。
4.  **【封面手写字 (新增)】**: 你需要在每封信的信封封面上写几个字（就像手写便条一样）。
    -   内容示例："亲启"、"给猪头"、"快打开"、"想你了"、"嘘..."、"致我的爱人" 等。
    -   要求：简短有力，**符合你的人设语气**（傲娇的可能会写"勉强写给你的"，温柔的可能会写"致吾爱"）。
    -   字数限制：**1-10个字**。

【输出格式】:
返回一个纯净的 **JSON数组** \`[]\`，数组中包含 ${count} 个对象。每个对象的格式如下：
{
  "title": "情书标题",
  "cover_text": "写在信封封面上的短语",
  "content": "<p>亲爱的：</p><p>这是第一段内容...</p><p>这是第二段内容...</p>",
  "signature": "落款 (如: 爱你的XX)"
}
`;

    const response = await fetch(`${settings.apiUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${settings.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            model: settings.modelName,
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.95 // 稍微调高温度，增加多样性
        })
    });

    if (!response.ok) throw new Error(`API请求失败: ${response.status}`);

    const data = await response.json();
    const contentStr = data.choices[0].message.content;
    
    // 解析JSON数组
    const jsonMatch = contentStr.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error("AI返回格式错误，未能解析出数组。");
    
    const lettersData = JSON.parse(jsonMatch[0]);

    // 检查好友是否已有情书列表
    if (!friend.loversLettersList) friend.loversLettersList = [];

    // 批量保存
    lettersData.forEach((letterData, index) => {
        // 为每封信生成略微不同的时间，保证排序
        const thisDate = new Date(baseTime + index * 1000);
        const dateStr = `${thisDate.getFullYear()}.${String(thisDate.getMonth()+1).padStart(2,'0')}.${String(thisDate.getDate()).padStart(2,'0')}`;
        const monthDay = `${String(thisDate.getMonth()+1).padStart(2,'0')}.${String(thisDate.getDate()).padStart(2,'0')}`;

// 【新增】生成随机位置配置
const styleConfig = {
    top: (30 + Math.random() * 40).toFixed(1),
    left: (20 + Math.random() * 40).toFixed(1),
    rotate: Math.floor((Math.random() * 40) - 20),
    isVertical: Math.random() < 0.2
};

        const newLetter = {
            id: baseTime + index, // 唯一ID
            year: thisDate.getFullYear(),
            monthDay: monthDay,
            date: dateStr,
            title: letterData.title,
            // 【核心修改】保存封面文字，如果没有则默认"亲启"
            coverText: letterData.cover_text || "亲启",
            content: letterData.content, 
            signature: letterData.signature,
            styleConfig: styleConfig, // 保存位置信息
            isRead: false
        };
        
        // 插入到列表最前面
        friend.loversLettersList.unshift(newLetter);
        broadcastAiActivity('ai_letter', { 
            title: letterData.title,
            content: letterData.content 
        }, friend.id);
    });
    
    // 更新自动生成时间标记
    if (friend.letterSettings) {
        friend.letterSettings.lastGeneratedTime = Date.now();
    }

    await saveData();
    
    // 刷新UI
    if (document.getElementById('loversLetterListScreen').classList.contains('active')) {
        renderLetterList();
    }
}

// 5. 自动检查逻辑 (放入 simulateAiBehavior 或 setInterval)
// 建议在 simulateAiBehavior 函数中添加对此函数的调用
