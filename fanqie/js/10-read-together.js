async function openReadTogetherBookshelf() {
    const friend = friends.find(f => f.id === currentChatFriendId);
    if (!friend) return;
    
    // 记录当前是和谁一起看
    currentBookState.friendId = friend.id;
    
    setActivePage('readTogetherBookshelfScreen');
    hideFunctionMenus();
    renderReadTogetherGrid();

    // ▼▼▼ 新增：发送系统提示（告诉AI你进来了） ▼▼▼
    // 只有当之前没在看（没有悬浮窗）的时候才提示，避免重复骚扰
    if (!currentBookState.isFloatActive) {
        await addSystemMessage('你已进入“一起看书”模式，正在挑选书籍...');
    }
    // ▲▲▲ 新增结束 ▲▲▲
}

// [修改后] 上传小说 - 优化版：立即刷新界面，后台保存数据
function handleNovelUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    // 显示一个简单的加载提示
    const navRightBtn = document.querySelector('#readTogetherBookshelfScreen .nav-right-action-btn');
    const originalBtnContent = navRightBtn.innerHTML;
    navRightBtn.innerHTML = '<i class="ri-loader-4-line fa-spin"></i>'; // 转圈图标

    const reader = new FileReader();
    reader.readAsArrayBuffer(file); 

    reader.onload = async (e) => {
        try {
            const buffer = e.target.result;
            let text = '';
            let detectedEncoding = 'utf-8'; 
            
            try {
                const decoder = new TextDecoder('utf-8', { fatal: true });
                text = decoder.decode(buffer);
            } catch (error) {
                console.log("自动切换为 GB18030 编码");
                const decoder = new TextDecoder('gb18030');
                text = decoder.decode(buffer);
                detectedEncoding = 'gb18030';
            }

            const pageSize = readerSettings.pageSize || 800;
            const pages = [];
            for (let i = 0; i < text.length; i += pageSize) {
                pages.push(text.slice(i, i + pageSize));
            }

            const newBook = {
                id: generateUniqueId(),
                title: file.name.replace('.txt', ''),
                content: text, 
                rawBuffer: buffer,
                encoding: detectedEncoding,
                pages: pages,
                totalPages: pages.length,
                cover: '',
                currentPage: 0 
            };
            
            // 1. 先更新内存数据
            sharedBooks.push(newBook);
            
            // 2. 【关键修改】立即刷新界面！不用等保存！
            renderReadTogetherGrid();
            
            // 3. 恢复按钮状态
            navRightBtn.innerHTML = originalBtnContent;

            // 4. 弹出成功提示
            showAlert(`小说上传成功！\n当前编码: ${detectedEncoding.toUpperCase()}`);

            // 5. 最后在后台慢慢保存到数据库
            await saveData(); 

        } catch (err) {
            console.error(err);
            navRightBtn.innerHTML = originalBtnContent;
            showAlert('小说解析失败，请检查文件格式。');
        }
    };
    
    // 清空 input，允许重复上传同一文件
    event.target.value = '';
}

// [修改后] 渲染“共读饭堂”书架 (番茄小说App风格)
function renderReadTogetherGrid() {
    const grid = document.getElementById('readTogetherGrid');
    grid.innerHTML = '';

    if (sharedBooks.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 50px; color: #999; display: flex; flex-direction: column; align-items: center; gap: 10px;">
                <i class="ri-book-mark-line" style="font-size: 40px; opacity: 0.5;"></i>
                <p>书架空空如也<br>点击右上角云朵上传小说 (.txt)</p>
            </div>`;
        return;
    }

    sharedBooks.forEach(book => {
        const item = document.createElement('div');
        item.className = 'book-item';
        
        // 点击整个卡片打开阅读器
        item.onclick = () => openBookReader(book.id);

        // 优先使用自定义封面，没有则用默认占位图
        const coverUrl = book.cover || 'https://via.placeholder.com/150x210/e0e0e0/999999?text=NOVEL';
        
        item.innerHTML = `
            <div class="book-cover">
                <img src="${coverUrl}" class="book-cover-img">
                
                <!-- 上传封面的按钮 (阻止冒泡，防止误触打开书) -->
                <label class="book-upload-btn" onclick="event.stopPropagation();">
                    <i class="ri-camera-line"></i>
                    <input type="file" 
                           style="display: none;" 
                           accept="image/*" 
                           onchange="handleSharedBookCoverUpload(event, '${book.id}')">
                </label>
                
                <!-- 删除按钮 (左上角) -->
                <div onclick="deleteSharedBook(event, '${book.id}')" style="position: absolute; top: 0; left: 0; padding: 5px; color: white; text-shadow: 0 1px 2px rgba(0,0,0,0.5); z-index: 10;">
                    <i class="ri-close-circle-fill"></i>
                </div>
            </div>
            <div class="book-title">${book.title}</div>
        `;
        grid.appendChild(item);
    });
}

// [修改后] 打开阅读器并恢复进度
function openBookReader(bookId) {
    const book = sharedBooks.find(b => b.id === bookId);
    if (!book) return;

    currentBookState.bookId = bookId;
    
    // ▼▼▼ 核心修改：读取该书保存的 currentPage，如果没有则默认为 0 ▼▼▼
    currentBookState.currentPage = book.currentPage || 0;
    // ▲▲▲ 修改结束 ▲▲▲
    
    setActivePage('readTogetherReaderScreen');
    renderReaderPage();
    
    document.getElementById('floatingNovelWindow').style.display = 'none';
}

// [修改后] 渲染页面并自动保存进度 (修复悬浮窗不回顶部的问题)
async function renderReaderPage() {
    const book = sharedBooks.find(b => b.id === currentBookState.bookId);
    if (!book) return;

    const contentEl = document.getElementById('readerContent');
    
    // 应用样式
    contentEl.style.fontSize = `${readerSettings.fontSize}px`;
    contentEl.style.color = readerSettings.fontColor || '#333333'; 

    if (!readerSettings.isNightMode) {
        if (readerSettings.customBgImage) {
             contentEl.style.backgroundImage = `url(${readerSettings.customBgImage})`;
             contentEl.style.backgroundColor = 'transparent';
        } else {
             contentEl.style.backgroundColor = readerSettings.bgColor;
             contentEl.style.backgroundImage = 'none';
        }
    }
    
    // 渲染主界面文字
    contentEl.textContent = book.pages[currentBookState.currentPage];
    
    // 更新标题
    document.getElementById('readerTitle').textContent = book.title;
    
    // 更新底部进度条 UI (主界面)
    const percent = Math.round(((currentBookState.currentPage + 1) / book.totalPages) * 100);
    document.getElementById('pageIndicator').textContent = `第 ${currentBookState.currentPage + 1} / ${book.totalPages} 页 (${percent}%)`;
    document.getElementById('readerProgressSlider').value = percent;
    
    // 主界面回顶部
    contentEl.scrollTop = 0;
    
    // --- 更新悬浮窗内容 ---
    const floatContent = document.getElementById('floatNovelContent');
    floatContent.textContent = book.pages[currentBookState.currentPage];
    
    // ▼▼▼ 【核心修复】这里加了一行代码，让悬浮窗也回顶部 ▼▼▼
    floatContent.scrollTop = 0; 
    // ▲▲▲ 修复结束 ▲▲▲

    // 更新悬浮窗底部的页码
    const floatIndicator = document.getElementById('floatPageIndicator');
    if (floatIndicator) {
        floatIndicator.textContent = `${currentBookState.currentPage + 1} / ${book.totalPages}`;
    }

    // 确保悬浮窗样式同步
    syncFloatWindowStyle();

    // 更新内存并保存
    book.currentPage = currentBookState.currentPage;
    saveData(); 
}

// 翻页
function prevPage() {
    if (currentBookState.currentPage > 0) {
        currentBookState.currentPage--;
        renderReaderPage();
    }
}
function nextPage() {
    const book = sharedBooks.find(b => b.id === currentBookState.bookId);
    if (book && currentBookState.currentPage < book.totalPages - 1) {
        currentBookState.currentPage++;
        renderReaderPage();
    }
}

// [修改后] 缩小成悬浮窗
function minimizeReaderToFloat() {
    const book = sharedBooks.find(b => b.id === currentBookState.bookId);
    if (!book) return;

    currentBookState.isFloatActive = true;
    
    backToChat(); 
    
    const floatWin = document.getElementById('floatingNovelWindow');
    floatWin.style.display = 'flex';
    document.getElementById('floatNovelTitle').textContent = book.title;
    
    // 更新内容
    const currentPageContent = book.pages[currentBookState.currentPage];
    document.getElementById('floatNovelContent').textContent = currentPageContent;
    
    // ▼▼▼ 新增：立即同步样式！ ▼▼▼
    syncFloatWindowStyle();
    // ▲▲▲ 新增结束 ▲▲▲
}

// 从悬浮窗恢复
function expandReaderFromFloat() {
    document.getElementById('floatingNovelWindow').style.display = 'none';
    currentBookState.isFloatActive = false;
    setActivePage('readTogetherReaderScreen');
}

// [修改后] 关闭悬浮窗 (彻底退出阅读状态)
async function closeFloatingNovel() {
    // 1. 隐藏界面
    document.getElementById('floatingNovelWindow').style.display = 'none';
    
    // 2. 发送系统提示 (让AI知道你不再看了)
    // 只有当之前确实在看的时候才发，避免重复
    if (currentBookState.isFloatActive || currentBookState.bookId) {
         await addSystemMessage('你关闭了悬浮窗，结束了阅读。');
    }

    // 3. 【核心步骤】彻底清空阅读状态！
    // 将 bookId 设为 null，AI 的 Prompt 生成逻辑就会检测到没有书，从而停止注入小说内容。
    currentBookState.isFloatActive = false;
    currentBookState.bookId = null; 
    currentBookState.friendId = null; 
}

function backToBookshelf() {
    setActivePage('readTogetherBookshelfScreen');
}

// --- 阅读器交互逻辑 ---

// 处理点击感应区的点击
function handleReaderTap(zone) {
    const menuOpen = document.getElementById('readTogetherReaderScreen').classList.contains('reader-menu-open');
    const settingsOpen = document.getElementById('readerSettingsPanel').classList.contains('show');

    // 如果设置面板打开，点击任何地方都先关闭设置面板
    if (settingsOpen) {
        closeReaderSettingsPanel();
        return;
    }

    if (zone === 'center') {
        toggleReaderMenu();
    } else {
        // 如果菜单打开，点击任意区域先关闭菜单
        if (menuOpen) {
            toggleReaderMenu();
            return;
        }
        
        // 只有在平移模式下，点击左右才翻页
        if (readerSettings.turnMode === 'horizontal') {
            if (zone === 'left') prevPage();
            if (zone === 'right') nextPage();
        }
    }
}

// 切换菜单显示/隐藏
function toggleReaderMenu() {
    const screen = document.getElementById('readTogetherReaderScreen');
    screen.classList.toggle('reader-menu-open');
    // 每次开关菜单，都先把二级设置面板关掉
    document.getElementById('readerSettingsPanel').classList.remove('show');
}

/**
 * [最终修正版] 打开设置面板并强制刷新状态
 */
function openReaderSettingsPanel() {
    const panel = document.getElementById('readerSettingsPanel');
    panel.classList.add('show');
    
    // =========================
    // 1. 全局通用设置 (字号、背景等)
    // =========================
    
    // 回显每页字数
    document.getElementById('pageSizeInput').value = readerSettings.pageSize || 800;

    // 回显字号
    const fontSizeSpan = document.getElementById('currentFontSizeDisplay');
    if (fontSizeSpan) {
        fontSizeSpan.textContent = readerSettings.fontSize;
    }

    // 回显翻页模式
    const scrollBtn = document.getElementById('btnModeScroll');
    const pageBtn = document.getElementById('btnModePage');
    scrollBtn.classList.remove('active');
    pageBtn.classList.remove('active');
    if (readerSettings.turnMode === 'horizontal') {
        pageBtn.classList.add('active');
    } else {
        scrollBtn.classList.add('active');
    }

    // 回显背景颜色 (高亮当前选中的颜色块)
    const allBgBtns = Array.from(document.querySelectorAll('.setting-row .bg-color-btn'));
    // 筛选出是背景设置的按钮
    const bgSettingBtns = allBgBtns.filter(btn => {
        const clickStr = btn.getAttribute('onclick') || '';
        return clickStr.includes('changeReaderBg') || clickStr.includes('readerBgUpload');
    });
    bgSettingBtns.forEach(btn => btn.classList.remove('active'));

    if (readerSettings.customBgImage) {
        // 如果有自定义图，高亮最后一个(加号)
        if (bgSettingBtns.length > 0) bgSettingBtns[bgSettingBtns.length - 1].classList.add('active');
    } else {
        // 纯色匹配
        const currentBg = readerSettings.bgColor;
        bgSettingBtns.forEach(btn => {
            const clickStr = btn.getAttribute('onclick') || '';
            if (clickStr.includes(`'${currentBg}'`) || clickStr.includes(`"${currentBg}"`)) {
                btn.classList.add('active');
            }
        });
    }

    // 回显字体颜色
    const fontSettingBtns = allBgBtns.filter(btn => {
        const clickStr = btn.getAttribute('onclick') || '';
        return clickStr.includes('changeReaderFontColor') || clickStr.includes('fontColorPickerReader');
    });
    fontSettingBtns.forEach(btn => btn.classList.remove('active'));
    const currentFontColor = readerSettings.fontColor || '#333333';
    
    let foundFontPreset = false;
    fontSettingBtns.forEach(btn => {
        const clickStr = btn.getAttribute('onclick') || '';
        if (btn.tagName === 'INPUT') return;
        if (clickStr.includes(`'${currentFontColor}'`) || clickStr.includes(`"${currentFontColor}"`)) {
            btn.classList.add('active');
            foundFontPreset = true;
        }
    });
    // 如果预设没找到，高亮调色盘
    if (!foundFontPreset) {
        const colorInput = document.getElementById('fontColorPickerReader');
        if (colorInput && colorInput.parentElement.classList.contains('bg-color-btn')) {
            colorInput.parentElement.classList.add('active');
        }
    }

    // =========================
    // 2. [核心修复] 书籍专属设置 (编码)
    // =========================
    
    const encodingSelect = document.getElementById('readerEncodingSelect');
    
    if (encodingSelect) {
        // 先查找当前正在阅读的是哪本书
        let currentBook = null;
        if (currentBookState.bookId) {
            currentBook = sharedBooks.find(b => b.id === currentBookState.bookId);
        }

        if (currentBook) {
            // 调试日志：在控制台可以看到当前书使用的编码
            console.log(`打开设置：书籍 "${currentBook.title}" 的编码是: ${currentBook.encoding}`);

            // 1. 强制设置下拉框的值
            // 如果书里有 encoding 字段，就用它；如果没有（老数据），默认 utf-8
            encodingSelect.value = currentBook.encoding || 'utf-8';

            // 2. 处理无原始数据的情况 (老数据无法转码)
            if (!currentBook.rawBuffer) {
                encodingSelect.disabled = true;
                encodingSelect.style.opacity = "0.5";
                // 在选项里加个提示
                const existingOption = encodingSelect.querySelector('option[value="locked"]');
                if (!existingOption) {
                    const opt = document.createElement('option');
                    opt.value = "locked";
                    opt.text = "无法切换 (旧版本数据)";
                    opt.selected = true;
                    encodingSelect.prepend(opt);
                    encodingSelect.value = "locked";
                }
            } else {
                // 正常情况：启用下拉框
                encodingSelect.disabled = false;
                encodingSelect.style.opacity = "1";
                // 移除可能存在的提示选项
                const lockedOpt = encodingSelect.querySelector('option[value="locked"]');
                if (lockedOpt) lockedOpt.remove();
                
                // 再次确保值正确 (因为刚刚移除了option可能会导致变动)
                encodingSelect.value = currentBook.encoding || 'utf-8';
            }
        } else {
            // 如果没找到书（异常情况），重置为默认
            encodingSelect.value = 'utf-8';
            encodingSelect.disabled = true;
        }
    }
}

function closeReaderSettingsPanel() {
    document.getElementById('readerSettingsPanel').classList.remove('show');
}

// 切换夜间模式
function toggleReaderNightMode() {
    readerSettings.isNightMode = !readerSettings.isNightMode;
    const content = document.getElementById('readerContent');
    const icon = document.getElementById('nightModeIcon');
    const text = document.getElementById('nightModeText');

    if (readerSettings.isNightMode) {
        content.classList.add('reader-night-mode');
        // 夜间模式强制覆盖背景和文字颜色
        content.style.backgroundColor = ''; 
        icon.className = 'ri-sun-line';
        text.textContent = '日间';
    } else {
        content.classList.remove('reader-night-mode');
        // 恢复之前的背景设置
        content.style.backgroundColor = readerSettings.bgColor;
        icon.className = 'ri-moon-line';
        text.textContent = '夜间';
    }
    // 可以在这里调用 saveData() 保存用户偏好
}

// 更改字体大小
function changeReaderFontSize(delta) {
    readerSettings.fontSize += delta;
    // 限制范围
    if (readerSettings.fontSize < 12) readerSettings.fontSize = 12;
    if (readerSettings.fontSize > 36) readerSettings.fontSize = 36;

    document.getElementById('readerContent').style.fontSize = `${readerSettings.fontSize}px`;
    document.getElementById('currentFontSizeDisplay').textContent = readerSettings.fontSize;
}

// [修改后] 更改背景颜色
async function changeReaderBg(color, btnElement) {
    if (readerSettings.isNightMode) return; 

    readerSettings.bgColor = color;
    readerSettings.customBgImage = ''; // 核心修改：切换回纯色时，清空图片设置

    const contentEl = document.getElementById('readerContent');
    contentEl.style.backgroundColor = color;
    contentEl.style.backgroundImage = 'none'; // 核心修改：移除背景图
    
    // 更新按钮选中状态
    document.querySelectorAll('.bg-color-btn').forEach(btn => btn.classList.remove('active'));
    btnElement.classList.add('active');

    await saveData(); // 保存设置
}

// 切换翻页模式
function setPageTurnMode(mode) {
    readerSettings.turnMode = mode;
    const content = document.getElementById('readerContent');
    const btnScroll = document.getElementById('btnModeScroll');
    const btnPage = document.getElementById('btnModePage');

    if (mode === 'horizontal') {
        content.classList.add('horizontal-mode');
        content.scrollTop = 0; // 重置滚动条
        btnPage.classList.add('active');
        btnScroll.classList.remove('active');
        // 重新渲染当前页（确保只显示一页的内容）
        renderReaderPage(); 
    } else {
        content.classList.remove('horizontal-mode');
        btnScroll.classList.add('active');
        btnPage.classList.remove('active');
        // 垂直模式下，通常显示所有内容，或者按章节显示
        // 这里简单处理：垂直模式显示当前大块内容（即当前页的内容），允许滑动
        // 或者你可以修改逻辑为垂直模式加载整章内容
        renderReaderPage(); 
    }
}

// 调整亮度 (简单模拟，通过给容器加遮罩或调整opacity)
function adjustReaderBrightness(value) {
    // 简单实现：调整文字颜色的透明度或背景的滤镜
    // 这里为了简单，暂不实现复杂的滤镜
    console.log("Brightness set to:", value);
}

// 进度条拖动
function handleSliderSeek(value) {
    const book = sharedBooks.find(b => b.id === currentBookState.bookId);
    if (!book) return;
    
    // value 是 0-100 的百分比
    const targetPage = Math.floor((value / 100) * (book.totalPages - 1));
    currentBookState.currentPage = targetPage;
    renderReaderPage();
}

// 目录 (暂时仅提示)
function openReaderCatalog() {
    alert("目录功能开发中...");
}

/**
 * [新增] 处理阅读器背景图片上传
 */
async function handleReaderBgUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
        const imageUrl = e.target.result;
        
        // 1. 应用到阅读器界面
        const contentEl = document.getElementById('readerContent');
        contentEl.style.backgroundImage = `url(${imageUrl})`;
        contentEl.style.backgroundSize = 'cover';
        contentEl.style.backgroundPosition = 'center';
        contentEl.style.backgroundColor = 'transparent'; // 有图片时，底色透明
        
        // 2. 更新设置对象
        readerSettings.bgColor = 'custom'; // 标记为自定义
        readerSettings.customBgImage = imageUrl; // 保存图片数据
        
        // 3. 更新按钮选中状态 UI
        document.querySelectorAll('.bg-color-btn').forEach(btn => btn.classList.remove('active'));
        // 选中最后一个按钮（加号按钮）
        const btns = document.querySelectorAll('.bg-color-btn');
        if(btns.length > 0) btns[btns.length - 1].classList.add('active');

        // 4. 保存数据
        await saveData();
        showToast('背景图片已应用！');
    };
    reader.readAsDataURL(file);
    
    // 清空input，允许重复上传同一张
    event.target.value = '';
}

/**
 * [修改后] 更改阅读器字体颜色
 */
async function changeReaderFontColor(color, btnElement) {
    // 1. 更新全局设置
    readerSettings.fontColor = color;
    
    // 2. 应用到 DOM
    const contentEl = document.getElementById('readerContent');
    if (contentEl) {
        contentEl.style.color = color;
    }

    // 3. 更新按钮选中状态 (逻辑简化了，无论点谁都加蓝框)
    if (btnElement && btnElement.parentElement) {
        const siblings = btnElement.parentElement.querySelectorAll('.bg-color-btn');
        siblings.forEach(btn => btn.classList.remove('active'));
        
        // 给当前点击的按钮(无论是div还是input)加上选中样式
        btnElement.classList.add('active');
    }

    // 4. 保存设置
    await saveData();
}

/**
 * [新增] 改变每页字数并重新分页
 */
async function changeReaderPageSize(value) {
    let newSize = parseInt(value);
    // 限制范围，防止崩溃
    if (isNaN(newSize) || newSize < 50) newSize = 50; 
    if (newSize > 5000) newSize = 5000;

    readerSettings.pageSize = newSize;
    await saveData(); // 保存设置

    // 如果当前正在看书，立即重新分页并刷新
    if (currentBookState.bookId) {
        const book = sharedBooks.find(b => b.id === currentBookState.bookId);
        if (book) {
            // 1. 计算当前的阅读进度比例 (例如读到了 50%)
            const progressRatio = currentBookState.currentPage / book.totalPages;

            // 2. 重新切割书籍
            repaginateBook(book);

            // 3. 根据比例跳转到新书的对应页码，防止迷路
            currentBookState.currentPage = Math.floor(progressRatio * book.totalPages);
            
            // 4. 重新渲染页面
            renderReaderPage();
            showToast(`已调整为每页 ${newSize} 字`);
        }
    }
}

/**
 * [新增] 重新分页工具函数
 * 根据全局设置的 pageSize，将书籍内容重新切片
 */
function repaginateBook(book) {
    if (!book.content) return;
    
    const size = readerSettings.pageSize || 800; // 获取设置，默认800
    const newPages = [];
    
    for (let i = 0; i < book.content.length; i += size) {
        newPages.push(book.content.slice(i, i + size));
    }
    
    book.pages = newPages;
    book.totalPages = newPages.length;
}

/**
 * [修改后] 同步悬浮窗样式
 */
function syncFloatWindowStyle() {
    const floatContent = document.getElementById('floatNovelContent');
    // ▼▼▼ 新增：获取底栏和顶栏 ▼▼▼
    const floatHeader = document.querySelector('.novel-float-header');
    const floatFooter = document.querySelector('.novel-float-footer');
    
    if (!floatContent) return;

    floatContent.style.fontSize = `${readerSettings.fontSize}px`;
    
    if (readerSettings.isNightMode) {
        // 夜间模式
        floatContent.style.backgroundColor = '#1a1a1a';
        floatContent.style.color = '#666666';
        floatContent.style.backgroundImage = 'none';
        
        // ▼▼▼ 新增：让边框变黑 ▼▼▼
        if(floatHeader) {
            floatHeader.style.background = '#2c2c2c';
            floatHeader.style.color = '#ccc';
        }
        if(floatFooter) {
            floatFooter.style.background = '#2c2c2c';
            floatFooter.style.color = '#ccc';
            floatFooter.style.borderTopColor = '#444';
        }
        
    } else {
        // 日间模式
        floatContent.style.color = readerSettings.fontColor || '#333333';
        
        // ▼▼▼ 新增：恢复边框颜色 ▼▼▼
        if(floatHeader) {
            floatHeader.style.background = '#f0f0f0';
            floatHeader.style.color = '#333';
        }
        if(floatFooter) {
            floatFooter.style.background = '#f0f0f0';
            floatFooter.style.color = '#333';
            floatFooter.style.borderTopColor = '#ddd';
        }

        if (readerSettings.customBgImage) {
            floatContent.style.backgroundImage = `url(${readerSettings.customBgImage})`;
            floatContent.style.backgroundSize = 'cover';
            floatContent.style.backgroundPosition = 'center';
        } else {
            floatContent.style.backgroundImage = 'none';
            floatContent.style.backgroundColor = readerSettings.bgColor;
        }
    }
}

/**
 * [新增] 手动调整悬浮窗大小
 * @param {number} direction - 1 代表放大，-1 代表缩小
 */
function resizeFloatWindow(direction) {
    const floatWin = document.getElementById('floatingNovelWindow');
    if (!floatWin) return;

    // 1. 定义每次变化的像素量
    const step = 30; 

    // 2. 获取当前宽高
    let currentW = floatWin.offsetWidth;
    let currentH = floatWin.offsetHeight;

    // 3. 计算新宽高
    let newW = currentW + (step * direction);
    let newH = currentH + (step * direction);

    // 4. 设置边界限制 (防止太小看不见，或者太大超屏幕)
    // 最小限制：150x150
    newW = Math.max(150, newW);
    newH = Math.max(150, newH);
    
    // 最大限制：屏幕宽高的 90%
    newW = Math.min(window.innerWidth * 0.9, newW);
    newH = Math.min(window.innerHeight * 0.9, newH);

    // 5. 应用新尺寸
    floatWin.style.width = `${newW}px`;
    floatWin.style.height = `${newH}px`;
}

/**
 * [新增] 悬浮窗专用：上一页
 */
function floatPrevPage() {
    // 直接复用主阅读器的翻页逻辑
    prevPage();
}

/**
 * [新增] 悬浮窗专用：下一页
 */
function floatNextPage() {
    // 直接复用主阅读器的翻页逻辑
    nextPage();
}

// [修改后] 从书架返回 (彻底退出阅读状态)
async function exitReadTogetherMode() {
    // 1. 发送系统提示
    // 只有当之前选了书（bookId存在）或者开了悬浮窗时，才提示“结束阅读”
    if (currentBookState.bookId || currentBookState.isFloatActive) {
        await addSystemMessage('你退出了书架，结束了阅读。');
    }
    
    // 2. 【核心步骤】彻底清空阅读状态！
    currentBookState.isFloatActive = false;
    currentBookState.bookId = null;
    currentBookState.friendId = null;

    // 3. 返回聊天界面
    backToChat();
}

/**
 * [新增] 处理共读小说的封面上传
 */
async function handleSharedBookCoverUpload(event, bookId) {
    const file = event.target.files[0];
    if (!file) return;

    // 1. 压缩图片 (优化性能)
    try {
        const compressedDataUrl = await compressImage(file, { quality: 0.7, maxWidth: 300 });
        
        // 2. 找到书籍并更新封面
        const book = sharedBooks.find(b => b.id === bookId);
        if (book) {
            book.cover = compressedDataUrl;
            
            // 3. 保存并刷新
            await saveData();
            renderReadTogetherGrid();
            showToast('封面设置成功！');
        }
    } catch (e) {
        console.error(e);
        showAlert('图片处理失败');
    }
    
    // 清空输入框
    event.target.value = '';
}

/**
 * [新增] 删除共读小说
 */
function deleteSharedBook(event, bookId) {
    event.stopPropagation(); // 防止打开书
    
    showConfirm('确定要从书架移除这本书吗？进度将丢失。', async (confirmed) => {
        if (!confirmed) return;
        
        // 从数组中移除
        sharedBooks = sharedBooks.filter(b => b.id !== bookId);
        
        // 如果正在看这本书，退出阅读状态
        if (currentBookState.bookId === bookId) {
            currentBookState.bookId = null;
            currentBookState.isFloatActive = false;
            document.getElementById('floatingNovelWindow').style.display = 'none';
        }
        
        // 保存并刷新
        await saveData();
        renderReadTogetherGrid();
        showToast('书籍已删除');
    });
}

/**
 * [修改版] 切换书架的管理模式
 * 控制顶部图标变化、底部栏显示、以及普通导航栏的隐藏
 */
function fanqieToggleBookshelfManageMode() {
    isFanqieBookshelfManaging = !isFanqieBookshelfManaging;
    
    const manageBtn = document.getElementById('fanqieBookshelfManageBtn');
    const batchBar = document.getElementById('fanqieBookshelfBatchBar');
    const mainBottomNav = document.querySelector('#fanqieApp .bottom-nav'); // 原底栏
    
    if (isFanqieBookshelfManaging) {
        // 进入管理模式
        // 1. 按钮变色并换图标 (变为“完成”或对勾)
        manageBtn.innerHTML = '<span style="font-size: 15px; font-weight: 600; color: #ff6b35;">完成</span>';
        
        // 2. 隐藏主导航栏，显示批量操作栏
        if(mainBottomNav) mainBottomNav.classList.add('hidden');
        batchBar.classList.add('show');
        
        // 3. 清空状态
        fanqieSelectedBookIds.clear();
        fanqieUpdateBookSelectCount();
    } else {
        // 退出管理模式
        // 1. 恢复图标
        manageBtn.innerHTML = '<i class="ri-list-check-2"></i>';
        
        // 2. 恢复主导航栏，隐藏批量操作栏
        if(mainBottomNav) mainBottomNav.classList.remove('hidden');
        batchBar.classList.remove('show');
        
        fanqieSelectedBookIds.clear();
    }
    
    // 重新渲染书架以应用样式
    fanqieRenderBookshelf();
}


/**
 * [新增] 切换单本书的选中状态
 */
function fanqieToggleBookSelection(bookId) {
    if (fanqieSelectedBookIds.has(bookId)) {
        fanqieSelectedBookIds.delete(bookId);
    } else {
        fanqieSelectedBookIds.add(bookId);
    }
    // 重新渲染以更新高亮状态
    fanqieRenderBookshelf();
    fanqieUpdateBookSelectCount();
}

/**
 * [修改版] 更新底部选择状态 (包含全选图标的自动状态切换)
 */
function fanqieUpdateBookSelectCount() {
    const countLabel = document.getElementById('fanqieBookSelectCount');
    const selectAllBtn = document.querySelector('.batch-action-item'); // 第一个就是全选按钮
    const selectAllIcon = document.getElementById('fanqieSelectAllIcon');

    // 1. 更新数字
    if (countLabel) {
        countLabel.textContent = fanqieSelectedBookIds.size;
    }

    // 2. 自动判断是否全选了，更新图标状态
    if (fanqie_bookshelf.length > 0 && fanqieSelectedBookIds.size === fanqie_bookshelf.length) {
        selectAllBtn.classList.add('active');
        selectAllIcon.className = 'ri-checkbox-circle-fill';
    } else {
        selectAllBtn.classList.remove('active');
        selectAllIcon.className = 'ri-checkbox-circle-line';
    }
}


/**
 * [新增] 批量删除选中的书籍
 */
async function fanqieDeleteSelectedBooks() {
    if (fanqieSelectedBookIds.size === 0) {
        return showAlert('请先选择要删除的书籍');
    }

    showConfirm(`确定要从书架移除这 ${fanqieSelectedBookIds.size} 本书吗？`, async (confirmed) => {
        if (!confirmed) return;

        // 从数组中过滤掉被选中的ID
        fanqie_bookshelf = fanqie_bookshelf.filter(book => !fanqieSelectedBookIds.has(book.id));
        
        await saveData();
        
        // 退出管理模式并刷新
        fanqieToggleBookshelfManageMode();
        showAlert('删除成功');
    });
}

/**
 * [新增] 全选/取消全选功能
 */
function fanqieToggleSelectAll() {
    const selectAllBtn = document.querySelector('.batch-action-item');
    const selectAllIcon = document.getElementById('fanqieSelectAllIcon');
    
    // 如果当前选中的数量等于总数，说明已经是全选状态 -> 执行取消全选
    if (fanqieSelectedBookIds.size === fanqie_bookshelf.length && fanqie_bookshelf.length > 0) {
        fanqieSelectedBookIds.clear();
        selectAllBtn.classList.remove('active');
        selectAllIcon.className = 'ri-checkbox-circle-line'; // 空心圆
    } else {
        // 否则 -> 执行全选
        fanqie_bookshelf.forEach(book => fanqieSelectedBookIds.add(book.id));
        selectAllBtn.classList.add('active');
        selectAllIcon.className = 'ri-checkbox-circle-fill'; // 实心圆
    }
    
    fanqieRenderBookshelf();
    fanqieUpdateBookSelectCount();
}

/**
 * [新增] 渲染当前好友的日记列表 (支持管理模式)
 */
function renderCurrentDiaryList() {
    const list = document.getElementById('diaryContentArea');
    const friendDiaries = diaries.filter(d => d.authorId === currentDiaryFriendId).sort((a,b) => new Date(b.date) - new Date(a.date));
    
    list.innerHTML = '';

    if (friendDiaries.length === 0) {
        list.innerHTML = '<div style="text-align: center; padding: 50px; color: #999;">Ta还没有写过日记</div>';
        // 如果没日记，强制退出管理模式
        if (isDiaryManaging) toggleDiaryManageMode();
        return;
    }

    friendDiaries.forEach(diary => {
        const item = document.createElement('div');
        const isSelected = selectedDiaryIds.has(diary.id);
        
        item.className = `diary-cover-item ${isSelected ? 'selected' : ''}`;
        
        // 点击事件分流
        item.onclick = () => {
            if (isDiaryManaging) {
                toggleDiarySelection(diary.id);
            } else {
                showFullDiary(diary.id);
            }
        };

        const avatarHtml = diary.avatarImage 
            ? `<div class="diary-cover-avatar" style="background-image: url(${diary.avatarImage})"></div>`
            : `<div class="diary-cover-avatar" style="background-color: #eee; display: flex; align-items: center; justify-content: center;">${diary.avatar}</div>`;

        // 这里的结构增加了 .diary-select-overlay
        item.innerHTML = `
            <!-- 1. 选择遮罩 (管理模式显示) -->
            <div class="diary-select-overlay">
                <div class="diary-check-icon"><i class="ri-check-line"></i></div>
            </div>

            <!-- 2. 正常内容 -->
            <div class="diary-cover-header">
                ${avatarHtml}
                <div class="diary-cover-info">
                    <div class="diary-cover-author">${diary.author}</div>
                    <div class="diary-cover-date">${diary.date}</div>
                </div>
            </div>
            <div class="diary-cover-thought">“${diary.heartfeltThought || '...'}”</div>
        `;
        list.appendChild(item);
    });
}

/**
 * [新增] 切换日记管理模式
 */
function toggleDiaryManageMode() {
    isDiaryManaging = !isDiaryManaging;
    
    const listContainer = document.getElementById('diaryContentArea');
    const bottomBar = document.getElementById('diaryBatchBar');
    const manageBtnIcon = document.querySelector('#diaryManageBtn i');
    
    if (isDiaryManaging) {
        listContainer.classList.add('managing');
        bottomBar.classList.add('show');
        manageBtnIcon.className = 'ri-check-line'; // 变成勾
        document.getElementById('diaryManageBtn').style.color = '#000'; // 保持黑色
    } else {
        listContainer.classList.remove('managing');
        bottomBar.classList.remove('show');
        manageBtnIcon.className = 'ri-list-check-2'; // 变回列表图标
        selectedDiaryIds.clear();
    }
    
    updateDiarySelectCount();
    renderCurrentDiaryList();
}

/**
 * [新增] 切换单个日记选中
 */
function toggleDiarySelection(id) {
    if (selectedDiaryIds.has(id)) {
        selectedDiaryIds.delete(id);
    } else {
        selectedDiaryIds.add(id);
    }
    updateDiarySelectCount();
    renderCurrentDiaryList();
}

/**
 * [新增] 全选/取消全选
 */
function toggleDiarySelectAll() {
    const friendDiaries = diaries.filter(d => d.authorId === currentDiaryFriendId);
    const selectAllIcon = document.getElementById('diarySelectAllIcon');
    
    if (selectedDiaryIds.size === friendDiaries.length && friendDiaries.length > 0) {
        selectedDiaryIds.clear();
        selectAllIcon.className = 'ri-checkbox-circle-line';
    } else {
        friendDiaries.forEach(d => selectedDiaryIds.add(d.id));
        selectAllIcon.className = 'ri-checkbox-circle-fill';
    }
    
    updateDiarySelectCount();
    renderCurrentDiaryList();
}

/**
 * [新增] 更新计数UI
 */
function updateDiarySelectCount() {
    document.getElementById('diarySelectCount').textContent = selectedDiaryIds.size;
    
    // 更新全选图标状态
    const friendDiaries = diaries.filter(d => d.authorId === currentDiaryFriendId);
    const selectAllIcon = document.getElementById('diarySelectAllIcon');
    if (friendDiaries.length > 0 && selectedDiaryIds.size === friendDiaries.length) {
        selectAllIcon.className = 'ri-checkbox-circle-fill';
    } else {
        selectAllIcon.className = 'ri-checkbox-circle-line';
    }
}

/**
 * [新增] 批量删除日记
 */
async function deleteSelectedDiaries() {
    if (selectedDiaryIds.size === 0) return showAlert('请先选择要删除的日记');

    showConfirm(`确定要删除这 ${selectedDiaryIds.size} 篇日记吗？不可恢复。`, async (confirmed) => {
        if (!confirmed) return;

        // 数据库删除
        for (const id of selectedDiaryIds) {
            await dbManager.delete('diaries', id);
        }
        
        // 内存删除
        diaries = diaries.filter(d => !selectedDiaryIds.has(d.id));
        
        await saveData();
        
        // 退出管理模式并刷新
        toggleDiaryManageMode();
        showAlert('删除成功');
    });
}

// 【万能查找函数】如果你的代码里没有这个，请务必加上！
function fanqieFindBookById(postId) {
    // 1. 找个人书架
    const bookFromBookshelf = fanqie_bookshelf.find(b => b.id === postId);
    if (bookFromBookshelf) return bookFromBookshelf;

    // 2. 找分类版块
    const allPosts = Object.values(fanqie_postsByGenre).flat();
    const postFromGenre = allPosts.find(p => p.id === postId);
    if (postFromGenre) return postFromGenre;

    // 3. 找排行榜 (这就是修复的关键！)
    const allRankings = [
        ...(fanqie_rankingData.heat || []), 
        ...(fanqie_rankingData.new || []), 
        ...(fanqie_rankingData.collection || [])
    ];
    const postFromRanking = allRankings.find(p => p.id === postId);
    if (postFromRanking) return postFromRanking;

    return null;
}

// 打开输入描述的弹窗
function openMomentDescriptionInput() {
    // 互斥检查：如果已经上传了图片，不允许点击
    if (momentImage && !momentImageDescription) {
        return showAlert("已上传图片，请先删除图片再使用描述功能。");
    }
    document.getElementById('momentDescTempInput').value = '';
    document.getElementById('momentDescriptionInputModal').classList.add('show');
}

// 确认描述文字
function confirmMomentDescription() {
    const desc = document.getElementById('momentDescTempInput').value.trim();
    if (!desc) return showAlert("描述不能为空");

    // 生成占位图 SVG
    const placeholderUrl = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150" viewBox="0 0 150 150" style="background:#f0f0f0;"><rect width="100%" height="100%" fill="#e0e0e0"/><text x="50%" y="50%" font-family="sans-serif" font-size="14" fill="#555" text-anchor="middle" dy=".3em">查看描述</text></svg>')}`;

    // 设置全局变量
    momentImage = placeholderUrl;
    momentImageDescription = desc;

    // 更新界面
    updateMomentPreviewUI();
    
    // 关闭输入弹窗
    document.getElementById('momentDescriptionInputModal').classList.remove('show');
}

// 统一更新预览界面 & 按钮状态
function updateMomentPreviewUI() {
    const previewBox = document.getElementById('momentMediaPreviewBox');
    const btnUpload = document.getElementById('btnUploadImage');
    const btnDesc = document.getElementById('btnDescribeImage');

    if (momentImage) {
        // 有内容（无论是图还是描述占位图）
        previewBox.style.display = 'block';
        previewBox.style.backgroundImage = `url('${momentImage}')`;
        
        // 互斥逻辑：禁用两个按钮，强制先删除
        btnUpload.classList.add('disabled');
        btnDesc.classList.add('disabled');
    } else {
        // 无内容
        previewBox.style.display = 'none';
        previewBox.style.backgroundImage = '';
        
        // 恢复按钮可用
        btnUpload.classList.remove('disabled');
        btnDesc.classList.remove('disabled');
    }
}

// 删除已选的媒体（图片或描述）
