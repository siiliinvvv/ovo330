    
    // 打字机效果
    const texts = ['在写 ovoii...', '把名字写好啦', '准备进入'];
    let textIndex = 0;
    let charIndex = 0;
    // 注意：我们在后面会确保 typingElement 在函数调用时是存在的
    
    function typeText() {
        const typingElement = document.getElementById('typingText');
        if (textIndex < texts.length && typingElement) {
            if (charIndex < texts[textIndex].length) {
                typingElement.textContent += texts[textIndex].charAt(charIndex);
                charIndex++;
                setTimeout(typeText, 80);
            } else {
                setTimeout(() => {
                    if(typingElement) typingElement.textContent = '';
                    charIndex = 0;
                    textIndex++;
                    if (textIndex < texts.length) {
                        setTimeout(typeText, 200);
                    }
                }, 600);
            }
        }
    }

    // 状态提示
    const hints = ['一笔一画慢慢写', '歪歪扭扭也没关系', '写好啦，出发！'];
    let hintIndex = 0;

    function showHint() {
        const hintsContainer = document.getElementById('hints');
        if (hintIndex < hints.length && hintsContainer) {
            hintsContainer.innerHTML = `<div class="hint active">${hints[hintIndex]}</div>`;
            hintIndex++;
            setTimeout(showHint, 1000);
        }
    }

    // ===== 旧命名 → 新命名：数据结构迁移工具 =====
    // 只迁移对象键名，不改写用户生成的内容文本。
    function ovoiiRenameLegacyKey(key) {
        return String(key)
            .replace(/doujinForumApp/g, 'fanqieApp')
            .replace(/doujinForum/g, 'fanqie')
            .replace(/wechatData/g, 'qqData')
            .replace(/wx_id/g, 'qq_id')
            .replace(/ai_forum/g, 'ai_xhs')
            .replace(/DOUJIN/g, 'FANQIE')
            .replace(/Doujin/g, 'Fanqie')
            .replace(/doujin/g, 'fanqie')
            .replace(/FORUM/g, 'XHS')
            .replace(/Forum/g, 'Xhs')
            .replace(/forum/g, 'xhs')
            .replace(/WECHAT/g, 'QQ')
            .replace(/Wechat/g, 'Qq')
            .replace(/wechat/g, 'qq');
    }

    function ovoiiMigrateLegacyKeys(value) {
        if (Array.isArray(value)) return value.map(ovoiiMigrateLegacyKeys);
        if (value && typeof value === 'object') {
            const result = {};
            Object.keys(value).forEach(key => {
                result[ovoiiRenameLegacyKey(key)] = ovoiiMigrateLegacyKeys(value[key]);
            });
            return result;
        }
        return value;
    }

    // 异步 CDN 库未就绪时给出友好提示，不阻塞开屏
    function ovoiiEnsurePako() {
        if (typeof pako === 'undefined') {
            if (typeof showAlert === 'function') showAlert('压缩库仍在加载，请稍后重试。');
            return false;
        }
        return true;
    }

    function ovoiiEnsureEcharts() {
        if (typeof echarts === 'undefined') {
            if (typeof showAlert === 'function') showAlert('图表库仍在加载，请稍后重试。');
            return false;
        }
        return true;
    }

        // --- [REFACTORED] IndexedDB Manager ---
                // --- [REFACTORED & ROBUST] IndexedDB Manager (v3) ---
        const dbManager = {
            db: null,
            dbName: 'OVOII_DB_V2',
            dbVersion: 23,
            stores: [
                'friends', 'chatHistories', 'diaries', 'worldBooks', 'worldBookFolders', 
                'favorites', 'moments', 'playlist', 'appSettings', 'apiSettings', 'customEmojis',
                'memories', 'openingStatements' , 'writingStyles', 'skits', 'xhsPosts' , 'xhsRules', 'xhsLikes' , 'bubbleCssPresets', 'stickerGroups','interfaceCssPresets', 'apiPresets', 'cloneApiSettings', 'offlineContentPresets',
        'voiceAudioCache' , 'fontPresets', 'offlineCssPresets' , 'gameApiSettings' , 'summaryPrompts' 
            ],

            // 核心修改：初始化函数现在负责检查和重新连接
            init() {
                return new Promise((resolve, reject) => {
                    // 如果连接存在并且没有被关闭，就直接使用
                    if (this.db && this.db.version) {
                        return resolve(this.db);
                    }
                    console.log('数据库连接已关闭或未初始化，正在重新连接...');

                    const request = indexedDB.open(this.dbName, this.dbVersion);

                    request.onerror = (event) => {
                        console.error('IndexedDB error:', request.error);
                        reject('IndexedDB error: ' + request.error);
                    };

                    request.onsuccess = (event) => {
                        this.db = event.target.result;
                        console.log('数据库连接成功。');

                        // 关键！监听意外关闭事件
                        this.db.onclose = () => {
                            console.warn('数据库连接被意外关闭了！');
                            this.db = null; // 将连接状态清空，以便下次能重新连接
                        };
                        
                        resolve(this.db);
                    };

                    request.onupgradeneeded = (event) => {
                        console.log('正在升级数据库...');
                        const db = event.target.result;
                        const tx = event.target.transaction;

                        const createStoreIfMissing = (storeName) => {
                            if (db.objectStoreNames.contains(storeName)) return;
                            if (storeName === 'chatHistories') {
                                db.createObjectStore(storeName, { keyPath: 'friendId' });
                            } else if (storeName === 'appSettings' || storeName === 'apiSettings') {
                                db.createObjectStore(storeName, { keyPath: 'id' });
                            } else {
                                db.createObjectStore(storeName, { keyPath: 'id', autoIncrement: true });
                            }
                            console.log(`Object store '${storeName}' created.`);
                        };

                        this.stores.forEach(createStoreIfMissing);

                        // 旧 store 数据迁移：forum* -> xhs*
                        const legacyStoreMap = {
                            forumPosts: 'xhsPosts',
                            forumRules: 'xhsRules',
                            forumLikes: 'xhsLikes'
                        };
                        Object.entries(legacyStoreMap).forEach(([oldName, newName]) => {
                            if (!db.objectStoreNames.contains(oldName)) return;
                            createStoreIfMissing(newName);
                            const oldStore = tx.objectStore(oldName);
                            const newStore = tx.objectStore(newName);
                            oldStore.openCursor().onsuccess = (cursorEvent) => {
                                const cursor = cursorEvent.target.result;
                                if (cursor) {
                                    newStore.put(ovoiiMigrateLegacyKeys(cursor.value));
                                    cursor.continue();
                                } else {
                                    db.deleteObjectStore(oldName);
                                    console.log(`Object store '${oldName}' migrated to '${newName}'.`);
                                }
                            };
                        });

                        // 设置项里的旧键名同步迁移
                        if (db.objectStoreNames.contains('appSettings')) {
                            const settingsStore = tx.objectStore('appSettings');
                            settingsStore.openCursor().onsuccess = (cursorEvent) => {
                                const cursor = cursorEvent.target.result;
                                if (!cursor) return;
                                cursor.update(ovoiiMigrateLegacyKeys(cursor.value));
                                cursor.continue();
                            };
                        }
                    };
                });
            },

            // 核心修改：所有操作前都调用 this.init()
            set(storeName, data) {
                return this.init().then(db => new Promise((resolve, reject) => {
                    const transaction = db.transaction(storeName, 'readwrite');
                    const store = transaction.objectStore(storeName);
                    const request = store.put(data);
                    request.onsuccess = () => resolve(request.result);
                    request.onerror = (event) => reject(`在 ${storeName} 中设置数据失败: ` + event.target.error);
                }));
            },

            get(storeName, key) {
                return this.init().then(db => new Promise((resolve, reject) => {
                    const transaction = db.transaction(storeName, 'readonly');
                    const store = transaction.objectStore(storeName);
                    const request = store.get(key);
                    request.onsuccess = () => resolve(request.result);
                    request.onerror = (event) => reject(`从 ${storeName} 中获取数据失败: ` + event.target.error);
                }));
            },

            getAll(storeName) {
                return this.init().then(db => new Promise((resolve, reject) => {
                    const transaction = db.transaction(storeName, 'readonly');
                    const store = transaction.objectStore(storeName);
                    const request = store.getAll();
                    request.onsuccess = () => resolve(request.result);
                    request.onerror = (event) => reject(`从 ${storeName} 中获取所有数据失败: ` + event.target.error);
                }));
            },
            
            delete(storeName, key) {
                return this.init().then(db => new Promise((resolve, reject) => {
                    const transaction = db.transaction(storeName, 'readwrite');
                    const store = transaction.objectStore(storeName);
                    const request = store.delete(key);
                    request.onsuccess = () => resolve();
                    request.onerror = (event) => reject(`从 ${storeName} 中删除数据失败: ` + event.target.error);
                }));
            },

            clear(storeName) {
                return this.init().then(db => new Promise((resolve, reject) => {
                    const transaction = db.transaction(storeName, 'readwrite');
                    const store = transaction.objectStore(storeName);
                    const request = store.clear();
                    request.onsuccess = () => resolve();
                    request.onerror = (event) => reject(`清空 ${storeName} 失败: ` + event.target.error);
                }));
            }
        };

async function requestPersistentStorage() {
    if (navigator.storage && navigator.storage.persist) {
        const isPersisted = await navigator.storage.persisted();
        if (!isPersisted) {
            const result = await navigator.storage.persist();
            if (result) {
                console.log("已请求持久性存储并获得授权");
            } else {
                console.warn("请求持久性存储被拒绝");
            }
        } else {
            console.log("已经是持久性存储模式");
        }
    }
}
// 在你的应用启动时调用
requestPersistentStorage();

const CURRENT_ANNOUNCEMENT = {
    version: 17, // 版本号升级到17，确保用户刷新后能看到新公告
    title: "ovoii 系统更新公告",
    content: `<div class="announcement-notice"><b>特别声明</b>：本网址（小手机）售价仅为 <b>12.2元</b>，唯一指路小红书：<b>OVOii</b>。凡是以其他价格购买的均为遇到倒卖或骗子！本网站<b>严禁二转及商业倒卖</b>，请尊重创作者的劳动成果。若发现倒卖或二转可以联系创作者小红书进行举报，感谢理解！</div><div class="update-section"><h3 class="update-subtitle">新功能/优化</h3><div style="margin-bottom:10px;font-weight:bold;">【新功能不知道怎么用的看下群相册的教程】</div><ul class="update-list"><li>1. 优化掉格式和失忆的情况，现在掉格式会比较少，总结也在读，但是长时间不聊再聊也会掉一轮。</li><li>2. 把心声好感度后面的描述加回来了</li><li>3. 优化了发表情包，减少了发不存在表情包的问题</li><li>4. 新增世界书选择可以选择文件夹里的子文件</li><li>5. 新增重回按键在加号功能栏，比之前更加方便</li></ul></div>`
};

        // 全局变量
                let userPersonas = []; // 新增：用于存储所有用户人设的数组
                let apiPresets = []; // <--- 新增一个全局变量
        let currentEditingPersonaId = null; // 新增：用于记录当前正在编辑的人设ID
        let bubbleCssPresets = [];
let interfaceCssPresets = [];
        let proactiveMessagingSettings = {
    enabled: false,  // 总开关，默认关闭
    interval: 360,    // 默认间隔，单位：分钟 (例如 360分钟 = 6小时)
    enabledTimestamp: null,
    proactiveRoles: []
};
let currentXhsProfileId = null;

let isStatusBarVisible = true; // 默认状态栏是可见的

// 在其他全局变量附近添加这一行
let productsData = {};

let pendingItems = []; 
let collectedItems = [];

// 全局变量：提示音设置
let soundSettings = {
    received: { enabled: false, data: null, name: '' },
    sent: { enabled: false, data: null, name: '' }
};

let selectedGiftOrderIds = []; // 暂存选中的订单ID

const globalAudioPlayer = new Audio();
let isAudioUnlocked = false;


// 1. 新增一个全局变量，用于存储第二页三张图片的数据
let desktopPage2Data = { image1: '', image2: '', image3: '', avatar1: '', avatar2: '' , widgetText: '', musicText: '', bioText: ''};
// 2. 新增一个临时变量，用于记录当前正在操作哪个图片框
let currentDesktopImagePlaceholderId = null;

let currentDesktopAvatarPlaceholderId = null;

let fanqie_selectedChars = []; // 用于存储当前选中的角色ID

let isHeartsVoiceSelectMode = false;
let selectedHeartsVoiceIds = new Set();

let fontPresets = []; // 新增：字体预设数组

let currentStickerTab = 'local'; // 当前选中的标签页

let fanqie_tropes = []; // 用于存储所有小说梗
let fanqie_ficCount = 3; // 默认生成3篇
let fanqie_selectedTropeId = null; // 当前选中的小说梗ID
// 创作模式：role = 基于已有角色创作（读取好友人设）/ free = AI 自由创作（原创角色，不含已有角色）
let fanqie_createMode = 'role';
let fanqie_currentEditingTropeId = null; // 正在编辑的小说梗ID

let offlineAbortController = null; // 用于控制请求取消
let offlineFloorCount = 0; // 当前楼层计数

let fanqie_postsByGenre = {}; // 我们新的“抽屉柜”

let currentXhsTrends = []; // 新增：用于存储当前的热搜榜单数据

let fanqie_tempPublishCategory = null;

let fanqie_bookshelf = []; // 新增：用于存放所有收藏的小说

let fanqie_currentUrgingBookId = null; // 用于暂存正在催更的书籍ID

// 【修改】改为对象结构，分别存储
let fanqie_rankingData = {
    heat: [],       // 热度榜
    new: [],        // 新作榜
    collection: []  // 收藏榜
};

// 1. 全局变量：存储待发货订单
let storePendingShipmentItems = [];

let accLongPressTimer = null;

let simPhoneGlobalWallpaper = ''; // 新增：用于存储角色手机的全局通用壁纸

let currentSimContext = { level: 'home', app: null, data: null };

let globalQQProfileBg = ''; 

// 全局临时变量，用于下一局的设置
let nextSoupConfig = {
    host: 'friend',
    source: 'random'
};

let currentFanqieShareId = null;

// 全局变量存储私信数据
let currentXhsDMs = [];

let missavCountdownTimer = null;
let tempMissavListData = null; // 暂存视频数据

let isBackgroundKeepAliveEnabled = false; // [新增] 后台保活状态

// 动态自动设置 (默认全关闭)
let momentsSettings = {
    autoCommentUser: false,
    autoPostAi: false,
    autoCommentAi: false
};
let isFanqieBookshelfManaging = false; // 是否处于管理模式
let fanqieSelectedBookIds = new Set(); // 存储选中的书籍ID

// 暂存“我在该聊天中”的临时头像
let tempEditingFriendUserAvatar = '';

let tempXhsPostImage = '';

// --- 全局变量 ---
let currentDMTab = 'stranger'; // 'stranger' (陌生人) 或 'friend' (好友)

// --- 在全局变量区域添加 ---
let momentGroups = []; // 存储分组数据：[{id, name, members: [friendId], npcs: [{id, name, role}]}]
let currentMomentGroupId = 'default'; // 当前选中的分组ID

let isDiaryManaging = false;
let selectedDiaryIds = new Set();
let currentDiaryFriendId = null; // 记录当前正在查看谁的日记

let currentParaContext = {
    bookId: null,
    chapterIndex: null, // null 代表是第一章(主帖)，数字代表后续章节
    pIndex: null,       // 段落索引
    bookObj: null       // 当前书籍对象的引用
};

let selectedStickerIds = new Set();

        let currentParagraphText = ''; // 暂存当前点击的段落原文
        let currentChatFriendId = null;
        // [新增] 线下模式全局变量
let isOfflineModeActive = false;
let offlineModeSettings = {
    charCount: 1000,
    openingStatementId: null,
    writingStyleId: null,
    skitId: null
};
let openingStatements = []; // 用于存储所有开场白

// 当前线下模式状态：'none' (关闭), 'screen' (单独界面), 'float' (悬浮球)
let currentOfflineMode = 'none';

let currentEditingOfflineMsgId = null;

let currentOfflineStyleMode = 'v1'; // 默认为样式1
let offlineCssPresets = []; // 存储预设

let writingStyles = []; // 用于存储所有文风

let offlineContentPresets = []; // 存储线下模式预设
let currentEditingContentPresetId = null;

let skits = []

let currentEditingMessageId = null;

let pinyin; // <--- 像这样添加在这里

let currentAddToCartItem = null;

let currentSharingPostId = null;

let isVoiceCloneEnabled = false;
let cloneApiSettings = { groupId: '', apiKey: '' };

let currentTransferMsgId = null; // 暂存当前操作的转账消息ID

// 全局变量：存储哪些角色绑定了表情库
let stickerLibraryBindings = []; 
let isStickerManaging = false;



// 全局变量：记录当前正在聊天的私信ID
let currentDMId = null;

// 【新增】用于记录进入帖子详情页之前的页面ID
let lastXhsPageId = 'xhsScreen';

// ...（在其他全局变量下方）
let xhsPosts = []; // 存储小红书帖子

// 全局变量暂存截止时间
let tempSummaryCoveredUpTo = null;

let currentEditingWorldviewSection = 'recommended'; // 默认为推荐

let currentGossipPosts = []; // 【【【新增这一行】】】

let currentXhsSubTab = 'recommended'; // 用于记录当前激活的小红书子版块

// --- 粘贴到其他全局变量旁边 ---
let worldviews = []; // 存储所有世界观

// --- 新增：总结提示词相关变量 ---
let summaryPrompts = []; // 存储用户自定义的总结提示词列表
let summaryGlobalSettings = { selectedPromptId: null }; // 存储当前选中的提示词ID
let currentEditingSummaryPromptId = null; // 暂存正在编辑的提示词ID

// --- ↓↓↓ 用这行新代码替换旧的 xhsSettings 定义 ↓↓↓ ---
let xhsSettings = {
    recommendedWorldviewId: 'default_modern_city', // 推荐版块的世界观
    gossipWorldviewId: 'default_modern_city',      // 八卦版块的世界观
    followingWorldviewId: 'default_modern_city',   // 关注版块的世界观
    activeAiIds: [] ,
    selectedRuleId: null
};

let isFanqieTropeEditMode = false;

let currentLoversFriendId = null; // 记录当前正在查看的情侣对象

let tempLoversPostImage = ''; // 暂存发布的图片

// 暂存当前编辑的纪念日 ID
let currentEditingAnniId = null;

// 找到这两行并剪切（删除）

// 用于记录当前聊天窗口选中的表情包分组ID
let currentChatStickerTabId = null;

// 浅色/莫兰迪色系配置
const dmColors = [
    '#FFB7B2', // 柔粉色
    '#A2C2E0', // 婴儿蓝
    '#ffd6bf', // 鼠尾草绿
    '#FFD166', // 奶油黄
    '#E0BBE4', // 香芋紫
    '#95A5A6', // 高级灰
    '#FF9AA2', // 蜜桃粉
    '#DAC4F7'  // 浅薰衣草
];

let dmColorIndex = 0; 

// --- 视频通话全局变量 ---
let videoCallFriendId = null;
let isVideoCallActive = false;
let videoTimerInterval = null;
let incomingVideoData = null;

let currentLiveSubTab = 'recommend'; // 'recommend' 或 'following'
let currentLiveMainTab = 'home';     // 'home' 或 'me'

let currentLiveRecommendations = []; // 用于存储直播推荐数据
let currentPreviewLiveId = null; // 当前正在预览的直播ID

let currentLiveFollowingList = []; 
// --- 直播App 专用全局变量 ---
let liveWorldviews = []; // 存储直播世界观
let livePrompts = [];    // 存储直播全局提示词
let liveSettings = {
    worldviewId: null,   // 当前选中的世界观ID
    promptId: null       // 当前选中的提示词ID
};

// 全局变量：直播播放速度 (默认为 1.0)
let currentLiveSpeed = 1.0;

let currentEditingLiveItemId = null; // 临时存储正在编辑的ID

let currentEditingLiveWorldviewTarget = 'recommend'; 

let liveRoomInterval = null;
let currentLiveScript = null;
let livePlaybackIndex = 0; // 当前播放到剧本的第几秒

// --- 直播App 独立个人资料 ---
let liveUserProfile = {
    name: "直播萌新",
    avatarImage: "", // 独立头像
    id: "9527888",   // 独立ID
    following: 0,
    fans: 0,
    likes: 0
};

// --- 入梦功能全局变量 ---
let currentDreamFriendId = null; // 当前选择的入梦对象ID
let currentDreamData = null;     // 当前正在进行的梦境数据
let dreamTextQueue = [];         // 待显示的文本段落队列
let dreamIsWaitingForOption = false; // 是否正在等待用户选择
let isGeneratingDream = false;   // 是否正在生成中

let tempDreamStyleId = null; 

// 音频资源链接 (ASMR)

// 音频资源链接 (ASMR) - 已替换为稳定音源
const DREAM_SOUNDS = {
    'none': '',
    // 雨声 (这里是你修改后的链接)
    'rain': 'https://img.heliar.top/file/1771552021407_舒适的雨声-Noble_Music_Project_jmz5t.mp3', 
    // 海浪
    'sea': 'https://img.heliar.top/file/1771552517678_海浪白噪音-贵族音乐ASMR_2yefCk.mp3',  
    // 炉火 (这里用一个白噪音替代)
    'fire': 'https://img.heliar.top/file/1771552936045_篝火声_._白噪音-療癒微光音樂_2toIbO.mp3', 
    // 夏夜 (虫鸣)
    'night': 'https://img.heliar.top/file/1771553203808_M500001BK3aW2qulhl.mp3' 
};

let currentDreamAudio = 'none';
let isDreamNightMode = false;

let currentRedemptionFriendId = null; // 当前救赎对象ID

let isRedemptionMode = false; // 标记当前播放器是否处于救赎模式
let redemptionTargetNode = null; // 当前选中的时间节点信息
let redemptionUserType = 'physical'; // 'physical' 或 'ghost'
let currentRedemptionRestriction = ""; 

// 1. 数据定义 (清空模拟数据，等待读取存档)
let loversTransactions = [];

// 完整保留分类数据
const loversExpenseCats = [
    { name: '餐饮', icon: 'fa-utensils' }, { name: '购物', icon: 'fa-shopping-cart' },
    { name: '服饰', icon: 'fa-tshirt' }, { name: '日用', icon: 'fa-box-tissue' },
    { name: '数码', icon: 'fa-mobile-alt' }, { name: '美妆', icon: 'fa-magic' },
    { name: '护肤', icon: 'fa-mask' }, { name: '应用软件', icon: 'fa-app-store-ios' },
    { name: '住房', icon: 'fa-home' }, { name: '交通', icon: 'fa-subway' },
    { name: '娱乐', icon: 'fa-gamepad' }, { name: '医疗', icon: 'fa-notes-medical' },
    { name: '通讯', icon: 'fa-phone' }, { name: '汽车', icon: 'fa-car' },
    { name: '学习', icon: 'fa-book-open' }, { name: '办公', icon: 'fa-briefcase' },
    { name: '运动', icon: 'fa-dumbbell' }, { name: '社交', icon: 'fa-users' },
    { name: '人情', icon: 'fa-hand-holding-heart' }, { name: '育儿', icon: 'fa-baby-carriage' },
    { name: '宠物', icon: 'fa-paw' }, { name: '旅行', icon: 'fa-plane' },
    { name: '烟酒', icon: 'fa-smoking' }, { name: '彩票', icon: 'fa-ticket-alt' },
    { name: '其他', icon: 'fa-ellipsis-h' }
];

const loversIncomeCats = [
    { name: '工资', icon: 'fa-money-check-alt' }, { name: '奖金', icon: 'fa-award' },
    { name: '加班', icon: 'fa-clock' }, { name: '福利', icon: 'fa-gift' },
    { name: '公积金', icon: 'fa-building' }, { name: '红包', icon: 'fa-envelope-open-text' },
    { name: '兼职', icon: 'fa-user-clock' }, { name: '副业', icon: 'fa-briefcase' },
    { name: '退税', icon: 'fa-file-invoice-dollar' }, { name: '投资', icon: 'fa-chart-line' },
    { name: '意外收入', icon: 'fa-wallet' }, { name: '其他', icon: 'fa-ellipsis-h' }
];

let currentLoversStatType = 'expense';

// 获取当前时间，格式化为 "YYYY-MM" (例如 "2025-12")
let currentLoversStatMonth = new Date().toISOString().slice(0, 7);

let loversChartInstance = null;

// 【新增】全局变量，用来临时存放正在查看的路人NPC数据
let tempNpcData = null;

let stickerGroups = []; // 存储分组信息 [{id: 'default', name: '未分组'}, ...]
let currentStickerGroupId = 'default'; // 当前选中的分组ID

// 换肤功能
const loversAccThemes = [
    { name: '经典黑白', primary: '#222', bg: '#fff', text: '#fff' },
    { name: '樱花粉', primary: '#ff85b3', bg: '#fff0f5', text: '#fff' },
    { name: '青柠绿', primary: '#ff9d3d', bg: '#f1f8e9', text: '#fff' },
    { name: '水天蓝', primary: '#4fc3f7', bg: '#e1f5fe', text: '#fff' },
    { name: '香芋紫', primary: '#b39ddb', bg: '#f3e5f5', text: '#fff' }
];
let loversAccThemeIndex = 0;

// 1. 足迹数据源 (完整保留 29.txt 的分类示例)
const loversSpyLogs = [
    { time: "22:45", icon: "fa-moon", text: "TA 还在熬夜，刚刚点亮了屏幕", action: "提醒睡觉" },
    { time: "22:30", icon: "fa-battery-quarter", text: "TA 的手机电量低于 20% 了", action: "查看详情" },
    { time: "20:15", icon: "fa-wifi", text: "切换到了 WiFi 网络：Home_5G", action: "" },
    { time: "19:40", icon: "fa-map-marker-alt", text: "到达了【幸福里小区】附近", action: "查看定位" },
    { time: "19:10", icon: "fa-walking", text: "正在移动中，步数 +1200", action: "查看轨迹" },
    { time: "18:55", icon: "fa-music", text: "正在使用网易云音乐听歌", action: "我也要听" },
    { time: "18:30", icon: "fa-phone-alt", text: "结束了一通 15 分钟的通话", action: "" },
    { time: "17:00", icon: "fa-desktop", text: "登录了电脑端QQ", action: "" }
];

// 1. 心情资源定义
const loversMoodAssets = [
    { name: '轻松', url: 'https://static.eeo.cn/upload/file/20251202/1764659344747074.png' },
    { name: '惊喜', url: 'https://static.eeo.cn/upload/images/20251202/868cc8ab575d72a85477.png' },
    { name: '郁闷', url: 'https://zkaicc.huilan.com/aicc/api/aicc-file/miniofile/preViewPicture/aicc/qdqqd_1764659405216.png' },
    { name: '难过', url: 'https://cdncs.ykt.cbern.com.cn/v0.1/download?path=/zxx_feedback/qdqqd/1764659422256.png' },
    { name: '开心', url: 'https://saas.chatbot.cn/download/minio/standard/2025-12-02/f61c23ad57244a12b4368982263851b5.png' },
    { name: '烦躁', url: 'https://zkaicc.huilan.com/aicc/api/aicc-file/miniofile/preViewPicture/aicc/qdqqd_1764659462060.png' },
    { name: '骄傲', url: 'https://static.eeo.cn/upload/images/20251202/8dd91ffdd051c6548115.png' },
    { name: '舒畅', url: 'https://file.icve.com.cn/file_doc/qdqqd/7441764659486897.png' },
    { name: '惊讶', url: 'https://static.eeo.cn/upload/file/20251202/1764659512985142.png' }
];

let loversCurrentMoodDate = new Date(); // 当前查看的月份
let loversSelectedMoodUrl = null; // 签到时选中的心情
let loversIsPeriodSelected = false; // 签到时是否选中生理期
let loversEditingDateStr = ''; // 正在签到的日期

// 定义便签样式池
const WHISPER_NOTE_STYLES = [
    "note-lined", "note-pink", "note-grid", "note-kraft", 
    "note-blue", "note-polka", "note-white", "note-bread"
];

let globalLoversBackground = ''; // 新增：情侣空间全局背景图

let hasDataUpdated = false; // 标记是否有老数据被修复

let tempWhisperStyle = 'note-pink'; // 暂存当前选择的样式

// --- 情侣空间多选删除功能变量 ---
let isLoversMultiSelect = false;     // 是否处于多选模式
let loversSelectionType = null;      // 当前选中的是 'letter' (情书) 还是 'whisper' (悄悄话)
let selectedLoversItemIds = new Set(); // 存储选中的ID
let loversLongPressTimer = null;     // 长按定时器

// 全局变量存储生成的提醒数据
let periodReminderData = []; 
let currentPeriodIndex = 0;

// --- 情书功能全局变量 ---
let currentLetterSettings = {};
let tempSelectedFont = '';

// --- 全局变量：记录当前正在阅读的情书 ID ---
let currentViewingLetterId = null;

// 全局变量：当前正在查看的纸条ID
let currentDetailWhisperId = null;

// ... 在其他全局变量（如 fanqie_MOCK_CPS）附近添加以下代码 ...

// 新增：用于存储番茄小说App“我的”页面数据的对象
let fanqie_userProfile = {
    avatarImage: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMDAgMTAwIj48Y2lyY2xlIGN4PSI1MCIgY3k9IjUwIiByPSI1MCIgZmlsbD0iI2VlZSIvPjxwYXRoIGQ9Ik01MCAxNUMzMy40MyAxNSA1MCAzMy40MyA1MCA1MFM2Ni41NyA4NSA1MCA4NVMzMy40MyA2Ni41NyA1MCA1MFoiIGZpbGw9IiNhYWEiLz48cGF0aCBkPSJNNTAgNTBDNTggMzUgODAgMzAgODUgNTBDODAgNzAgNjAgNzUgNTAgNTBaIiBmaWxsPSIjYWFhIi8+PC9zdmc+', // 默认头像
    nickname: '你的昵称',
    id: '12345678',
    heat: '1.2M',
    fans: '35.6k',
    following: '128'
};

let currentXhsPosts = []; // 用于持久化当前显示的帖子
let currentEditingWorldviewId = null; // 正在编辑的世界观ID

let fanqie_customTags = []; // 用于存储用户自定义的版块

let currentFollowingPosts = [];

let xhsRules = []; // 用于存储所有小红书规则
let currentEditingRuleId = null; // 用于编辑

let xhsLikes = [];

let isXhsAnonymous = false;

// --- 日记全局设置 ---
let diaryGlobalSettings = {
    autoWrite: false, // 自动写日记开关
    selectedStyleId: null // 当前选中的文风ID
};
let diaryStylesLibrary = []; // 存储用户自定义的日记文风列表

// ...（在其他全局变量下方）
let xhsProfileData = {
    name: '可点击编辑',
    handle: '@user_handle',
    bio: '这里是我的个人简介',
    coverImage: '',
    avatarImage: '',
    joined: '2025年1月',
    following: 12,
    followers: 1
};

// --- 一起看小说全局变量 ---
let sharedBooks = []; // 存储小说列表 {id, title, content, cover, totalPages, pages:[]}
let currentBookState = {
    bookId: null,
    currentPage: 0,
    isFloatActive: false, // 是否开启悬浮窗
    friendId: null // 记录是和哪个好友一起看的
};

// --- 一起看小说：阅读器设置 ---
let readerSettings = {
    fontSize: 18,
    bgColor: '#ffffff',
    fontColor: '#333333', // 刚才加的
    isNightMode: false,
    turnMode: 'horizontal',
    brightness: 100,
    pageSize: 800, // <--- 【新增】默认每页 800 字
    customBgImage: ''
};

let gameApiSettings = { apiUrl: '', apiKey: '', modelName: '' };
let isGameFloatBallEnabled = true; // 默认开启

        // 【【【第三步 A：添加这个新的全局变量】】】
let beautificationSettings = {}; // 用来存放所有自定义图片
        let currentlyDisplayedMessageCount = 0; // 新增：记录当前显示了多少条消息
let isLazyLoading = false; // 新增：防止在加载时重复触发
const CHAT_PAGE_SIZE = 30; // 新增：定义每次加载的消息数量

        let currentMessageElement = null;
        // 把“是不是在回复”的开关，换成“正在回复的角色列表”
const aiReplyingSet = new Set();
        let friendAvatarImage = '';
        let tempEditingFriendAvatar = '';
        let userAvatarImage = '';
        let tempSelectedBackground = { type: 'default', customImage: '' };
        let selectedGlobalChatBg = 'default';
        let customGlobalChatBgImage = '';
        let selectedFont = 'system';
        let selectedFontSize = 14;
        let selectedFontColor = '#000000';
        let customFontUrl = '';
        let selectModeActive = false;
        let selectedFavorites = new Set();
        let quotedMessage = '';
        let diaries = [];
        let worldBooks = [];
        let worldBookFolders = [];
        let favorites = [];
        let moments = [];
        let chatHistories = {};
        let customEmojis = [];
        let selectedWallpaper = 'default';
        let customWallpaperImage = '';
        let customWidgetBackgroundImage = '';
        let roundedCornersEnabled = false;
        let darkModeEnabled = false;
        let multiSelectMode = false;
        let selectedMessages = new Set();
        let recalledMessages = new Map();
        // 新增：用于存储所有角色和全局外观设置的对象
let characterAppearanceSettings = {};
        let customIcons = {};
        let momentImage = '';
        let momentImageDescription = ''; // For AI generated image descriptions
        let currentCommentingMomentId = null;
        let currentReplyToCommentId = null; 
        let currentReplyToAuthorId = null;  
        let currentEditingWidgetImageId = null;
        let currentEditingTextElement = null;
        let aiTimePerceptionEnabled = true;
        let selectedAppLabelColor = '#333333';
        // 【【【第三步 A：添加新的全局变量】】】
        let autoSummaryEnabled = false; // 控制自动总结功能的开关
let currentSummaryFriendId = null; // 记录当前正在总结的好友ID
        
        let qqAppGlobalBgImage = ''; // 新增：用于存储QQApp的全局背景图

let characterMemories = {}; // <-- 新增：用来存放所有角色的记忆

let memoryGenerationTurns = 20; // 新增：记忆生成轮数，默认20轮

// 存储磕CP板块专用的配置
let fanqie_cpRunConfig = {
    cpId: null,     // 选中的CP ID
    tropeId: null   // 选中的小说梗 ID
};

let storeCartItems = []; // 存储购物车商品

        
        let notificationTimeout = null; // For clearing notification timer
        let currentEditingMemoryId = null; // 用于记录正在编辑的记忆ID

        // NEW: State for component transparency
        let profileWidgetTransparent = false;
        let smallWidgetTransparent = false;
        
        // NEW: Emoji Modal v2 state
        let currentEmojiAddMode = 'single';
        let singleEmojiFile = null;
        let isEmojiManaging = false; // For deleting emojis

        // NEW: Camera function state
        let tempCameraDescription = '';

                // ↓↓↓ 请用这个代码块替换旧的 userProfile 定义 ↓↓↓
let userProfile = {
    id: 'default_user',
    name: '可点击编辑',         // <-- 改回这里
    avatar: '',                 // <-- 推荐改为空，程序会自动取名字首字
    avatarImage: '',
    personality: '一个普通人',
    background: '',
    signature: '可点击编辑',     // <-- 改回这里
    location: '可点击编辑',       // <-- 改回这里
    momentsCover: '',
    balance: 50000,
    patAction: '拍了拍'
};
// ↑↑↑ 替换结束 ↑↑↑
        // 全局表情包分组ID列表
let globalStickerGroupIds = []; 
// 当前绑定弹窗选中的目标 ('global' 或者 friendId)
let currentBindingTarget = 'global';
        let homeWidgetData = {
            headerText: '(:::[♡]:::)..?',
            image1: 'https://i.imgur.com/example-avatar-1.png',
            text1: 'have a nice day 🌟',
            image2: 'https://i.imgur.com/example-avatar-2.png',
            text2: '.o. HAPPY EVERYDAY ☻'
        };

        // Listen Together Variables
        let audioElement;
        let playlist = [];
        let currentSongIndex = -1;
        let parsedLyrics = [];
        let isRepeat = false;
        let listenTogetherInterval;
        let tempSongFile = null;
        let tempLrcFileContent = null;
        let songFileCache = {}; // Cache for blob URLs
        let customListenBg = '';
        let persistentVinylCover = ''; // MODIFIED: For persistent vinyl image
        let isListenSessionActive = false; 
        let listenTogetherFriendId = null; 
        let selectedChapterIndices = new Set();
        
        // [NEW] Voice Call variables
        let voiceCallFriendId = null;
        let isCallActive = false;
        let callStartTime = null;
        let callTimerInterval = null;
        let incomingCallData = null;

let pendingTransaction = { type: '', amount: 0, params: {}, method: 'balance', cardId: null };
let inputPassword = [];

// --- [新增] 番茄小说App 打赏礼物配置 ---

// --- [修改] 番茄小说App 打赏礼物配置 (已替换为你提供的图片) ---
const fanqieGifts = [
    { id: 'gift_heart', name: '小心心', price: 5, img: 'https://file.zhuyitai.com/feedback/202511/24/9ce146ca3dae3c2eba98e2cdf6acc1dc.png' },
    { id: 'gift_kiss', name: '亲吻', price: 10, img: 'https://cdn.jsdelivr.net.cn/gh/xxloli/tc/1t0qhn4o8y.png' },
    { id: 'gift_rose', name: '玫瑰', price: 15, img: 'https://help.hemorn.com/static/upload/2025November/b05009036fe07f002f80bee5b7dcafe2.png' },
    { id: 'gift_beer', name: '大啤酒', price: 20, img: 'https://chatbotcos.weixin.qq.com/chatbot/30-openaiassets_7da545e4b57ebfe2f43b9c6c970e45bb_469401763972948041.png' },
    { id: 'gift_stick', name: '荧光棒', price: 35, img: 'https://s3plus.meituan.net/opapisdk/op_ticket_1_5673241091_1763972966316_qdqqd_za45lw.png' },
    { id: 'gift_duck', name: '加油鸭', price: 50, img: 'https://www.yn12377.cn/jubao/upload/smjb/2025/11/24/4acd1cb299a34d88a4ea1e5b5083717f.png' },
    { id: 'gift_car', name: '跑车', price: 100, img: 'https://saas.chatbot.cn/download/minio/standard/2025-11-24/b3c3e153231c4d438d00eb695ed38cfa.png' },
    { id: 'gift_firework', name: '浪漫烟花', price: 500, img: 'https://saas.chatbot.cn/download/minio/standard/2025-11-24/624e810b8c75443c8bc3a7c23571b2c5.png' },
    { id: 'gift_truelove', name: '真爱玫瑰', price: 999, img: 'https://saas.chatbot.cn/download/minio/standard/2025-11-24/2a07ade8f0f04d93bd1e136c1ee7b88b.png' },
    { id: 'gift_letter', name: '纸短情长', price: 2000, img: 'https://file.zhuyitai.com/feedback/202511/24/ad761e53d310c3a323f48eaf1d5744cc.png' },
    { id: 'gift_carnival', name: '嘉年华', price: 9999, img: 'https://cdncs.ykt.cbern.com.cn/v0.1/download?path=/zxx_feedback/qdqqd/1763973058417.png' },
    { id: 'gift_nobel', name: '诺贝尔文学奖', price: 100000, img: 'https://saas.chatbot.cn/download/minio/standard/2025-11-24/03995013ff1349f6b31bfced0c3a881d.png' }
];

let currentGiftContext = {
    postId: null,
    authorId: null,
    type: 'gift' // 'gift' or 'egg'
};

// --- [修改] 番茄小说App 砸场子道具配置 (已替换为你提供的图片) ---
const fanqieEggs = [
    { id: 'bad_egg', name: '臭鸡蛋', price: 100, img: 'https://zkaicc.huilan.com/aicc/api/aicc-file/miniofile/preViewPicture/aicc/qdqqd_1763973105477.png' },
    { id: 'bad_tomato', name: '烂番茄', price: 1000, img: 'https://static.eeo.cn/upload/file/20251124/1763973119444797.png' },
    { id: 'bad_blade', name: '寄刀片', price: 10000, img: 'https://zkaicc.huilan.com/aicc/api/aicc-file/miniofile/preViewPicture/aicc/qdqqd_1763973133979.png' },
    { id: 'bad_award', name: '最烂作者奖', price: 100000, img: 'https://e3f49eaa46b57.cdn.sohucs.com/2025/11/24/16/32/MTAwMTE0XzE3NjM5NzMxNTMwNzY=.png' }
];

let selectedGiftItem = null; // 用于暂存当前选中的礼物

// 1. 全局变量
let currentStoreCategory = '推荐';
let storeGoodsData = {}; // 缓存每个分类的商品

// --- 全局变量 ---
let charadesTargetFriendId = null;
let charadesCurrentWord = "";

// --- 海龟汤模块全局变量 ---
let turtleSoupState = {
    active: false,
    host: 'friend', // 'friend' or 'user'
    source: 'random', // 'random' or 'specific'
    friendId: null,
    currentSoup: null, // { title, surface, bottom, tags, clues: [] }
    clueCount: 0,
    maxClues: 3,
    isProcessing: false // 防止重复请求
};

let tdCustomPrompt = ""; // 自定义提示词
let tdGameState = {
    active: false,
    mode: 'random', // 'random' (随机题) or 'custom' (自由出题)
    players: [],    // 参与玩家列表 [{id, name, avatar, angle}]
    currentType: null, // 'truth' or 'dare'
    currentVictim: null, // 被选中的玩家
    currentAsker: null,  // 提问者 (仅 custom 模式)
    currentQuestion: '', // 当前题目
    isSpinning: false,   // 是否正在转
    bottleAngle: 0       // 瓶子当前角度
};

// 题库 (已更新：图片全量题库 + 暧昧大冒险 + 新增暧昧真心话)
const TD_QUESTIONS = {
    truth: [
        // ====== 💘 新增：暧昧/心动/极限拉扯真心话 (20条) ======
        "如果必须在现场（或好友列表）选一个人谈恋爱，你会选谁？",
        "在场的异性中，谁的外形最符合你的择偶标准？",
        "有没有在某个瞬间，对在场的某个人动过心？",
        "你觉得异性做哪个动作最让你把持不住？",
        "能不能接受和好朋友发展成恋人关系？",
        "如果前任现在找你复合，你会答应吗？",
        "你手机里置顶的聊天对象是谁？",
        "如果在场有人向你表白，你觉得谁成功的几率最大？",
        "有没有做过关于在场某个人的春梦？（可以说没有，但不能撒谎）",
        "你更喜欢被动接受还是主动出击？",
        "有没有想过亲吻在场的某个人？",
        "最近一次心跳加速是因为谁？",
        "你觉得男女之间有纯友谊吗？",
        "如果可以和一个异性互换身体一天，你想变成谁？去做什么？",
        "你觉得在场谁最适合做你的终身伴侣？",
        "此时此刻，你最想拥抱的人是谁？",
        "有没有为了引起某人注意而故意发过动态？",
        "描述一下你理想中的完美约会。",
        "你最受不了异性的什么诱惑？（声音、身材、眼神等）",
        "如果今晚是世界末日，你最后想给谁打电话？",

        // ====== 来自图片的 1-50 条真心话 (完整收录) ======
        "最近一次偷偷哭是因为什么？",
        "学生时代暗恋过谁？现在还有联系吗？",
        "最想改掉的三个坏习惯是什么？",
        "曾经撒过最大的谎是什么？结果如何？",
        "目前最遗憾的一件事是什么？",
        "偷偷存过谁的丑照？存在哪个相册？",
        "最害怕的三种东西/场景是什么？",
        "对在场哪个人的第一印象和现在反差最大？",
        "最近一次熬夜是为了做什么？",
        "曾经被朋友背叛过吗？后来怎么处理的？",
        "最想拥有的超能力是什么？用来做什么？",
        "上学时有没有逃过课？去哪里了？",
        "对自己的外貌哪一点最不满意？",
        "有没有过“社死”到想原地消失的经历？",
        "偷偷吐槽过领导/老师的哪一点？",
        "目前的存款有多少？（可以说区间）",
        "最想重来的一段经历是什么？",
        "有没有在背后说过朋友的坏话？后来后悔了吗？",
        "最喜欢在场哪个人的性格？为什么？",
        "曾经为了追星做过最疯狂的事是什么？",
        "最讨厌别人的哪种行为？自己有没有过？",
        "有没有被催婚/催婚过别人？感受如何？",
        "上学时考试有没有作弊过？怎么作弊的？",
        "现在心里最牵挂的人是谁？",
        "最想辞职去从事的工作是什么？",
        "有没有过“一见钟情”的经历？",
        "偷偷吃过最奇怪的食物搭配是什么？",
        "最尴尬的一次约会经历是什么？",
        "对未来3年的规划是什么？",
        "有没有欠过别人钱没还？为什么？",
        "曾经被哪个瞬间治愈过？",
        "最不喜欢自己的哪种性格特质？",
        "上学时有没有被老师单独批评过？原因是什么？",
        "有没有过“想逃离现在的生活”的想法？",
        "偷偷收藏过什么别人觉得没用的东西？",
        "最想对父母说但一直没说的话是什么？",
        "有没有过“言不由衷”答应别人的事？",
        "最害怕的“未来可能发生的事”是什么？",
        "曾经和朋友闹过最大的矛盾是什么？怎么和好的？",
        "最近一次发自内心的开心是因为什么？",
        "有没有过“冲动消费”后特别后悔的经历？",
        "对在场的人说一个你一直隐藏的小秘密？",
        "最想回到哪个年龄段？为什么？",
        "有没有过“被误解”却懒得解释的经历？",
        "偷偷模仿过哪个明星/网红的言行？",
        "最不擅长的事情是什么？一直不敢尝试？",
        "曾经为了某个人改变过自己吗？结果如何？",
        "最讨厌的季节/天气是什么？为什么？",
        "有没有过“熬夜追剧/打游戏”到天亮的经历？",
        "现在最想实现的小愿望是什么？",
        
        // ====== 经典补充 ======
        "你的初吻是在什么时候？",
        "如果能回到过去，你最想挽回哪段关系？",
        "洗澡的时候会做什么奇怪的事情吗？"
    ],
    dare: [
        // ====== 💓 暧昧/撩人/CP感大冒险 (精选替换) ======
        "选一位异性（或指定好友），深情对视20秒，谁先笑谁输。",
        "给列表里最近联系的一位异性发语音：“我好像有点想你了”。",
        "模仿壁咚的姿势，对着镜头（或某人）说一句霸道总裁的台词。",
        "选一位异性，两人十指紧扣，保持1分钟。",
        "给在场（或聊天对象）唱一首情歌的高潮部分，要看着眼睛唱。",
        "用撒娇的语气请求在场的一位异性帮你揉揉肩。",
        "给列表第1位异性打电话，接通后说“没事，就是想听听你声音”，然后挂断。",
        "模仿电视剧里的“狗血分手戏”，拉着一位异性的手演30秒。",
        "选一位异性，在他/她耳边轻轻吹气并说一句悄悄话。",
        "把手机壁纸换成你最喜欢的一位异性的照片，保持1天。",
        "对一位异性说一句土味情话，直到对方脸红或笑场。",
        "假装喝醉了，倒在一位异性的怀里（或肩膀上）靠10秒。",
        "向一位异性借钱，理由必须是：“我想攒钱养你”。",
        "让一位异性帮你涂护手霜/润唇膏。",
        "发一条动态：“终于等到你”，仅对特定的一位异性可见。",
        "用嘴喂一位异性吃一样东西（如饼干、水果）。",
        "如果你有对象，给对象发“我们结婚吧”；如果没有，给前任发“我后悔了”。",
        "用一种极其暧昧的语气读一段说明书。",
        "公主抱（或被公主抱）一位异性，坚持5秒。",
        "亲吻在场一位异性的手背（或脸颊/隔着纸牌亲吻）。",
        "坐在一位异性的大腿上（或让对方坐你腿上）坚持10秒。",
        "让在场的一位异性闻一下你的脖子/头发味道。",
        "和一位异性喝交杯酒（或水）。",
        "让一位异性帮你整理头发/衣服领口。",
        "挑选一位异性，此时此刻起称呼对方“亲爱的/宝宝”直到游戏结束。",
        "让一位异性在你的锁骨/手臂上画一个小爱心。",
        "和一位异性共吃一根饼干/面条（类似Lady and the Tramp）。",
        "被一位异性从背后拥抱10秒。",
        
        // ====== 📷 图片里比较有趣的互动 (保留了非幼稚类的) ======
        "给手机里第10位联系人发“我今天吃了三碗饭”，截图给大家看。",
        "用三种方言说“我是小可爱”，每种说两遍。",
        "找在场的人借一件物品，用夸张的方式推销它30秒。",
        "给最近动态点赞的人，评论“这个内容我能看10遍”。",
        "模仿在场某个人的标志性动作和口头禅，让大家猜是谁。",
        "用嘴咬着笔，在纸上写“大冒险真好玩”。",
        "找在场的人击掌，并且说“我们是永远的好朋友”。",
        "用普通话读一段绕口令，读3遍不卡壳。",
        "给在场的每个人说一句不同的土味情话。",
        "单脚站立1分钟，同时背诵《静夜思》。",
        "给手机里的宠物表情包配3句语音，播放给大家听。",
        "用手比心，做出5种不同的比心姿势。",
        "假装自己是客服，耐心解答在场人提出的一个“奇葩问题”。",
        "原地做5个俯卧撑（女生可以做跪姿），做完说“我超棒”。"
    ]
};

// 1. 0.5秒的静音 MP3 Base64
const SILENT_AUDIO_DATA = 'data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4LjI5LjEwMAAAAAAAAAAAAAAA//OEAAAAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAAEAAABIADAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMD//////////////////////////////////////////////////////////////////wAAAAAATGF2YzU4LjU0AAAAAAAAAAAAAAAAJAAAAAAAAAAAASAAAAAAA//OEAAAAAAAAAAAAAAAAAAAAAAA//OEAAAAAAAAAAAAAAAAAAAAAAA//OEAAAAAAAAAAAAAAAAAAAAAAA//OEAAAAAAAAAAAAAAAAAAAAAAA//OEAAAAAAAAAAAAAAAAAAAAAAA//OEAAAAAAAAAAAAAAAAAAAAAAA//OEAAAAAAAAAAAAAAAAAAAAAAA//OEAAAAAAAAAAAAAAAAAAAAAAA//OEAAAAAAAAAAAAAAAAAAAAAAA//OEAAAAAAAAAAAAAAAAAAAAAAA//OEAAAAAAAAAAAAAAAAAAAAAAA//OEAAAAAAAAAAAAAAAAAAAAAAA//OEAAAAAAAAAAAAAAAAAAAAAAA';

let keepAliveAudio = new Audio(SILENT_AUDIO_DATA);
keepAliveAudio.loop = true; // 循环播放
keepAliveAudio.volume = 0.1; // 极低音量（虽然本身就是静音）

// 预设海龟汤题库 (包含用户提供 + 经典扩充，共67道)
const TURTLE_SOUP_DB = [
    // --- 用户提供的经典题目 (1-7) ---
    {
        id: 'soup_001',
        title: "海龟汤 (本味)",
        tags: ["#经典", "#入门", "#生存"],
        surface: "一位船长走进餐厅后点了碗海龟汤来喝，感觉味道有点「奇怪」便询问是用什么做的？店家理所当然回应“用海龟肉做的”，船长得知后震惊不已，痛哭过后离开店家便自杀了。请问发生了什么？",
        bottom: "船长以前出海时曾遇上暴风雨，当时船在海上漂流许久，已经没有粮食可吃，更有不少船员因此离世。船员为了让船长活下去，将已死船员的肉割了下来，煮成汤骗说是海龟汤给船长喝，船长也因此活了下来。多年后船长吃到真正的海龟肉得知真相，伤心之下选择了结生命。",
        clues: ["关于船长以前的经历", "关于那碗汤的味道", "关于死去的船员"]
    },
    {
        id: 'soup_002',
        title: "牛吃草",
        tags: ["#恐怖", "#惊悚", "#高能"],
        surface: "你独自住在郊外，附近邻居是一对养牛的夫妻，而你们两家之间只隔着一片草坪。某天深夜你被一阵喧闹声惊醒，接着听到“牛吃草”的声音，一会更听到撞门声响，但你不以为意接着睡下。隔天一早警方敲你家门，开门后你震惊不已……",
        bottom: "前一天深夜隔壁邻居夫妻大吵，丈夫一怒之下砍下妻子的四肢并自杀，四肢断去的妻子想到你家求救，但因为没有了手脚只能咬着草「爬」过去，也因此发出宛如“牛吃草”的声音。妻子爬到你家后用头敲门企图引起注意，最终因为失血过多死在你的家门前。",
        clues: ["关于“牛吃草”的声音来源", "关于撞门的方式", "关于邻居夫妻的关系"]
    },
    {
        id: 'soup_003',
        title: "河中水草",
        tags: ["#经典", "#悲剧", "#误会"],
        surface: "男孩的女友不慎掉入河中，男孩急忙跳入水中搜寻，却未能找到女友，伤心欲绝地离开了。几年后，他重返此地，看见一位老人正在河边钓鱼，但钓上来的鱼身上却没有任何水草。男孩不解，便询问老人为何鱼身上没有水草，老人回答：“这条河里从未长过水草。”听后，男孩痛苦地跳入河中自杀。请问他为何会这么做？",
        bottom: "当年男孩在搜寻女友时，曾抓到一缕头发，却以为是水草而放手。后来得知河中根本没有水草，他意识到当时抓到的是女友的头发，却错失了救援的机会。因此，他深感后悔和自责，选择了自杀。",
        clues: ["关于当年的“水草”触感", "关于男孩的心理活动", "关于女友的死因"]
    },
    {
        id: 'soup_004',
        title: "红眼睛",
        tags: ["#细思极恐", "#灵异", "#经典"],
        surface: "女子租的房子有一个洞，每次往里面看都会看到红红画面，以为隔壁是一间全红房间。某天女子忍不住问房东隔壁住什么人，听到答案后脸色发青……",
        bottom: "房东回她“隔壁住了一个有红眼症的人”。言下之意，女子每次往隔壁看过去时，隔壁邻居也同时在通过那个洞「看」她，而女子看到的红色其实是邻居眼中的“红”。",
        clues: ["关于红色的具体来源", "关于邻居的身体特征", "关于视线"]
    },
    {
        id: 'soup_005',
        title: "隧道火车",
        tags: ["#经典", "#心理", "#误会"],
        surface: "一名男子坐火车去隔壁镇看病，看完后把病都治好了，回程时他依旧搭火车回家，却没想到在中途跳车自杀，发生了什么？",
        bottom: "男子原本是名盲人，到隔壁镇治病后重见光明，非常开心。回程时，因为火车开进隧道，导致车厢一片漆黑，男子以为自己又瞎了，绝望之下跳车自杀。",
        clues: ["关于男子的病", "关于火车行驶的环境", "关于车厢内的光线"]
    },
    {
        id: 'soup_006',
        title: "室友的尖叫",
        tags: ["#恐怖", "#反转", "#校园"],
        surface: "清晨我被室友的尖叫声吵醒，睁开眼后，我却说不出话来。",
        bottom: "我们宿舍几个人关系很好，经常会彼此做一些恶作剧。小红胆子最小，经常被我们吓到。可面对她的尖叫，这次我却无法发出声音，因为昨晚她们恶作剧的对象，正是我的尸体。",
        clues: ["关于“我”的状态", "关于尖叫的原因", "关于恶作剧"]
    },
    {
        id: 'soup_007',
        title: "假外卖员",
        tags: ["#犯罪", "#细思极恐", "#现实"],
        surface: "“您好，您的外卖到了，请开门拿一下” “你放在门口就行” 一段时间后 “您好，您的外卖到了，请开门拿一下” “我不是说放……”",
        bottom: "长期独居在外的我被一个盗窃犯盯上，他假装成外卖员打电话给我，想骗我开门让他入内，却没想到我让他把餐点放在门口逃过一劫。等第二次是真的外卖员致电给我时，我才发现两人声音不同，也因此知道真相，让我后怕不已。",
        clues: ["关于两个电话的区别", "关于第一个人的身份", "关于主角的居住情况"]
    },

    // --- 额外扩充的经典题目 (8-67) ---

    // --- 恐怖/惊悚类 ---
    {
        id: 'soup_008',
        title: "葬礼",
        tags: ["#变态", "#经典", "#心理"],
        surface: "有母女三人，母亲死了，姐妹俩去参加葬礼。妹妹在葬礼上遇见了一个很帅的男子，并对他一见钟情。但是葬礼结束后，那个男子就不见了，妹妹怎么找也找不到他。一个月后，妹妹杀了姐姐。为什么？",
        bottom: "妹妹杀了姐姐，是因为她想再举办一次葬礼。因为只有在葬礼上，她才有可能再次见到那个男子。",
        clues: ["关于妹妹的动机", "关于男子的身份", "关于葬礼的作用"]
    },
    {
        id: 'soup_009',
        title: "半根火柴",
        tags: ["#经典", "#悬疑", "#沙漠"],
        surface: "一个人死在沙漠里，手里捏着半根火柴。周围没有任何足迹。发生了什么？",
        bottom: "几个人乘热气球横穿沙漠，气球漏气无法承重。大家扔掉了所有行李，还是太重。最后决定抽火柴，抽到断的那根的人跳下去。这个人抽到了半根火柴。",
        clues: ["关于交通工具", "关于其他伙伴", "关于衣服"]
    },
    {
        id: 'soup_010',
        title: "满地木屑",
        tags: ["#经典", "#恶意", "#马戏团"],
        surface: "马戏团里有两个侏儒，瞎子侏儒比另一个侏儒矮。马戏团只需要一个侏儒，马戏团的侏儒当然是越矮越好了。两个侏儒决定比谁的个子矮，个子高的那个去自杀。可是，在约定比个子的前一天，瞎子侏儒，也就是那个矮的侏儒已经在家里自杀死了。在他的家里只发现木头做的家具和满地的木屑。问他为什么自杀？",
        bottom: "另一个侏儒趁瞎子睡觉时，把他家里所有的家具脚都锯短了一截。瞎子醒来后，摸到家具变矮了，以为自己长高了。因为绝望，他选择了自杀。",
        clues: ["关于木屑的来源", "关于瞎子的认知", "关于另一个侏儒的行为"]
    },
    {
        id: 'soup_011',
        title: "床下的声音",
        tags: ["#恐怖", "#细思极恐", "#童年阴影"],
        surface: "爸爸去儿子房间，准备哄儿子睡觉。儿子说：“爸爸，我床下有人。”爸爸往床下一看，发现“儿子”趴在床下，瑟瑟发抖地对他说：“爸爸，我床上有个人。”",
        bottom: "这其实是一对双胞胎，其中一个是连环杀手/或者人格分裂。但最经典的解释是：这是一个灵异故事，或者是一个精神分裂的父亲的幻觉。也有一种解法是：有一个是鬼，或者是杀手假扮的。",
        clues: ["关于孩子的数量", "关于爸爸的反应", "关于谁是真儿子"]
    },
    {
        id: 'soup_012',
        title: "绿衣服",
        tags: ["#经典", "#变态", "#伦理"],
        surface: "一个刚退伍的老兵，有一天在街上看到一个穿绿衣服的小女孩，他甚至没看清她的脸，就当街大哭起来。为什么？",
        bottom: "老兵在战场上曾被炮弹炸伤，失去了双腿和双手。他的战友为了救他，把他装在一个绿色的行军包里背着逃命。他看到绿衣服的小女孩，想起了自己当时像个肉球一样被装在包里的样子（或者误以为那是战友）。更黑暗的版本是：他其实已经疯了，把小女孩看成了当初那个绿色的包裹。",
        clues: ["关于老兵的身体状况", "关于绿衣服的联想", "关于战争经历"]
    },
    {
        id: 'soup_013',
        title: "十楼的窗户",
        tags: ["#恐怖", "#观察", "#偷窥"],
        surface: "我在十楼的阳台看风景，对面楼的十楼也有个人在看风景。我每天都能看到他，他也每天看着我。有一天，我看到他在擦窗户，擦着擦着，他突然停下来，盯着我看了一会，然后把手伸向窗外。我死了。为什么？",
        bottom: "那个人是个杀手。他在擦窗户时，从玻璃的反射中看到了我（或者通过望远镜）。他发现我正在用望远镜偷窥他杀人的现场（或者看到了不该看的东西）。他伸出手是在比划距离/开枪。当晚他过来杀了我。",
        clues: ["关于那个人在做什么", "关于我的行为", "关于视线"]
    },
    {
        id: 'soup_014',
        title: "婴儿啼哭",
        tags: ["#恐怖", "#产后", "#精神"],
        surface: "半夜，婴儿的哭声吵醒了妈妈。妈妈起身去哄孩子，孩子不哭了。妈妈回到床上，又听到了哭声。如此反复几次，妈妈终于崩溃了，把婴儿扔出了窗外。第二天，警察来了。为什么？",
        bottom: "妈妈患有严重的产后精神病或幻听。其实婴儿早就死了（或者是玩偶）。她听到的哭声是幻觉，或者根本不是婴儿的哭声。当她把“婴儿”扔出窗外后，发现楼下围观的人群中，有人抱着她真正的孩子（或者发现扔下去的是别的东西）。另一种解法：婴儿其实是连体婴，她扔了一个，另一个还在哭。",
        clues: ["关于婴儿的状态", "关于妈妈的精神状态", "关于哭声的来源"]
    },
    {
        id: 'soup_015',
        title: "没有水的鱼缸",
        tags: ["#致郁", "#亲情", "#误会"],
        surface: "小明养了一条金鱼，他非常疼爱它。每天都给它喂食，换水。可是有一天，金鱼死了。小明很伤心，把鱼缸里的水倒干，然后把鱼缸放在了床头。第二天，小明也死了。为什么？",
        bottom: "小明是梦游症患者。他梦游时把头伸进了鱼缸里，以为自己在潜水。之前因为有水，他会憋醒。那天水倒干了，他在梦游中把头卡在鱼缸里，导致窒息而死（或者撞击致死）。",
        clues: ["关于小明的睡眠习惯", "关于鱼缸的位置", "关于死因"]
    },
    
    // --- 烧脑/逻辑类 ---
    {
        id: 'soup_016',
        title: "签名",
        tags: ["#烧脑", "#明星", "#逻辑"],
        surface: "大明星A在给粉丝签名。粉丝B拿到了签名，很高兴地走了。五分钟后，大明星A死在了座位上。警方调查发现，是粉丝B杀的，但是粉丝B没有使用任何凶器，也没有直接接触A的身体（除了递纸笔）。",
        bottom: "粉丝B递给明星的纸张其实经过了特殊处理（例如浸泡了剧毒且易挥发的液体，或者边缘极其锋利涂了毒）。明星在签名时习惯性地舔了一下手指翻页（或者被纸割破手），导致中毒身亡。",
        clues: ["关于纸张", "关于明星的习惯", "关于毒药"]
    },
    {
        id: 'soup_017',
        title: "跳伞",
        tags: ["#逻辑", "#职业", "#意外"],
        surface: "一个人跳伞，降落伞没开，但他没有摔死，也没有受伤。为什么？",
        bottom: "因为他还没有起飞，这只是地面模拟训练；或者他跳伞的高度非常低（例如从桌子上跳下来）；或者他跳的是“伞”（名词），不是动作。",
        clues: ["关于高度", "关于地点", "关于“跳伞”的定义"]
    },
    {
        id: 'soup_018',
        title: "断臂",
        tags: ["#经典", "#逻辑", "#邮寄"],
        surface: "一个人收到一个包裹，打开看是一个被切下来的活人手臂。他淡定地把手臂包好，寄给了另一个人。为什么？",
        bottom: "这三个人（寄件人、收件人、第三人）遇难被困，为了生存约定轮流切掉一只手作为食物。前两人已经切了，这是第三个人（收件人）在履行承诺，证明他也切了，并把“食物”寄给同伴。",
        clues: ["关于他们之前的约定", "关于手臂的用途", "关于他们的关系"]
    },
    {
        id: 'soup_019',
        title: "车祸",
        tags: ["#逻辑", "#细节", "#声音"],
        surface: "男子开车在山路上，打开收音机听音乐。突然，他听到收音机里传来了新闻播报，说某地发生了泥石流。男子立刻停车，跳出车外，随后车子坠入悬崖。他为什么知道要跳车？",
        bottom: "男子并不是听到了关于这里的泥石流新闻，而是因为他听的是录播的磁带/CD。新闻里播报的内容是他很久以前听过的，或者新闻里提到了“现在时间是XX”，与实际不符。他意识到车内的收音机被篡改了（或者车子本身有问题），或者他看到了前方的路况。",
        // 修正版底：男子本来是盲人，刚治好眼睛。他开车时以为是白天，但收音机里说“现在是北京时间晚上12点”。他意识到自己并没有复明，眼前的一切（亮光）是幻觉，或者他把车灯当成了阳光，其实前面是悬崖。
        clues: ["关于男子的视力", "关于收音机的内容", "关于时间"]
    },
    {
        id: 'soup_020',
        title: "图书馆",
        tags: ["#逻辑", "#声音", "#误会"],
        surface: "我在图书馆看书，对面坐着一个美女。她一直盯着我看。过了一会，她拿出一张纸条递给我，上面写着：“我喜欢你”。我看完后，把纸条撕了，然后她就死了。为什么？",
        bottom: "美女其实是哑巴，或者被绑架了/控制了。她写的纸条背面有求救信息。我只看了正面，以为是恶作剧或者表白，就撕了。绑匪（可能就在旁边）看到求救失败，或者为了灭口，杀了她。",
        clues: ["关于纸条的内容", "关于女生的处境", "关于周围的人"]
    },

    // --- 搞笑/冷幽默类 ---
    {
        id: 'soup_021',
        title: "喝水",
        tags: ["#搞笑", "#脑筋急转弯"],
        surface: "小明喝了一杯水，然后他就死了。为什么？",
        bottom: "因为那是“王水”（强酸）。或者水里有毒。或者杯子掉下来砸死了他。最搞笑的答案：他喝的时候忘了张嘴（窒息？）。正经底：小明是落水者，喝了一肚子水淹死了。",
        clues: ["关于水的成分", "关于喝水的地点", "关于小明的身份"]
    },
    {
        id: 'soup_022',
        title: "超人",
        tags: ["#搞笑", "#脑洞"],
        surface: "一个人站在高楼顶上，大喊一声“我是超人”，然后跳了下去。他没有死，也没有受伤。为什么？",
        bottom: "因为他真的是超人。",
        clues: ["关于他的身份", "关于物理规则"]
    },

    // --- 更多扩充 (混合类型) ---
    {
        id: 'soup_023',
        title: "海鸥肉",
        tags: ["#经典", "#变体", "#生存"],
        surface: "一个盲人去餐厅吃海鸥肉，吃完后他问服务员：“这是海鸥肉吗？”服务员说是。盲人走出餐厅就自杀了。",
        bottom: "和海龟汤类似。盲人以前遇难时，同伴给他吃过“海鸥肉”。现在吃到真的，发现味道不同，意识到当时吃的是……同伴的肉。",
        clues: ["关于盲人的过去", "关于肉的味道", "关于同伴"]
    },
    {
        id: 'soup_024',
        title: "滴水声",
        tags: ["#恐怖", "#经典"],
        surface: "女孩一个人在家，听到厕所传来滴水声。她关紧了水龙头，但滴水声还在。她吓得躲进被子里，把手伸到床下，让狗狗舔她的手以寻求安慰。第二天，女孩被杀了。",
        bottom: "凶手躲在床下，舔手的是凶手。滴水声是凶手杀死了狗，狗血滴落的声音，或者是凶手把狗挂在了淋浴头上。",
        clues: ["关于狗狗的去向", "关于滴水声的来源", "关于床下"]
    },
    {
        id: 'soup_025',
        title: "蜡烛",
        tags: ["#恐怖", "#停电", "#误会"],
        surface: "停电了，我点燃了蜡烛。有人敲门，我打开门，看到邻居一脸惊恐。我刚想说话，邻居就跑了。第二天，邻居死了。",
        bottom: "其实我家并没有停电，我是精神病或者是鬼。我点燃的不是蜡烛，而是……（比如手指、易燃物）。或者，我身后站着一个鬼/凶手，邻居是由于看到了我身后的东西而吓跑的，随后被追杀。",
        clues: ["关于停电的真相", "关于邻居看到了什么", "关于我身后的东西"]
    },
    {
        id: 'soup_026',
        title: "气球",
        tags: ["#逻辑", "#物理"],
        surface: "一个小男孩拿着气球进了电梯。电梯门关上后，气球破了。为什么？",
        bottom: "电梯故障，急速下降（或上升），气压变化导致气球爆炸。或者电梯里有针状物。",
        clues: ["关于电梯的状态", "关于气压", "关于男孩的动作"]
    },
    {
        id: 'soup_027',
        title: "日记",
        tags: ["#细思极恐", "#推理"],
        surface: "我捡到了一本日记，上面写着：第一天，我杀了一个人；第二天，我杀了两方人；第三天，我杀了三个人……我吓得把日记扔了。",
        bottom: "日记的作者在记录杀蚊子/苍蝇。或者，这是一个倒计时，第N天他会杀掉捡到日记的人。",
        clues: ["关于杀的对象", "关于日记的性质"]
    },
    {
        id: 'soup_028',
        title: "闹钟",
        tags: ["#生活", "#意外"],
        surface: "闹钟响了，男子醒来，关掉闹钟，然后死了。",
        bottom: "男子在进行深海潜水（或在太空中），设定闹钟是为了提醒氧气快耗尽了。他睡着了，闹钟响时已经来不及换氧气瓶了。",
        clues: ["关于男子的位置", "关于闹钟的用途"]
    },
    {
        id: 'soup_029',
        title: "双胞胎",
        tags: ["#伦理", "#悲剧"],
        surface: "哥哥杀了弟弟，然后把弟弟埋在树下。第二年，树长得很茂盛。哥哥看着树，笑了。为什么？",
        bottom: "因为哥哥和弟弟是连体婴。哥哥为了生存（或者为了独立），做了分离手术，但弟弟牺牲了。埋在树下的是分离出来的弟弟的身体部分。哥哥笑是因为他终于自由了。",
        clues: ["关于他们的身体状况", "关于手术", "关于哥哥的笑"]
    },
    {
        id: 'soup_030',
        title: "可乐",
        tags: ["#谋杀", "#细节"],
        surface: "两个人去买可乐，买了两瓶。A喝了一口，死了。B喝了一口，没事。警察查出两瓶可乐都有毒。为什么？",
        bottom: "毒药涂在瓶口上。A是对嘴喝的，B是用吸管喝的（或者倒进杯子里喝的）。",
        clues: ["关于喝的方式", "关于毒药的位置"]
    },
    {
        id: 'soup_031',
        title: "生日蜡烛",
        tags: ["#恐怖", "#家庭"],
        surface: "小明过生日，吹灭了蜡烛。爸爸妈妈都很高兴。开灯后，爸爸妈妈都死了。",
        bottom: "小明许的愿望是“希望爸爸妈妈死掉”或者是“我想当孤儿”。或者，小明吹灭蜡烛的瞬间，凶手（躲在暗处）动手了。",
        clues: ["关于小明的愿望", "关于凶手"]
    },
    {
        id: 'soup_032',
        title: "雨夜",
        tags: ["#恐怖", "#灵异"],
        surface: "雨夜，男子开车经过一个坟场。看到一个女子在招手搭车。男子让女子上车。女子说：“谢谢，我刚刚从坟墓里爬出来，好冷。”男子笑了笑，说：“没事，我刚死的时候也觉得冷。”",
        bottom: "两个都是鬼。或者男子是精神病，以为自己也是鬼。",
        clues: ["关于男子的身份", "关于女子的身份"]
    },
    {
        id: 'soup_033',
        title: "镜子",
        tags: ["#细思极恐"],
        surface: "我每天早上都要照镜子。今天照镜子时，我发现镜子里的我没有动。我吓坏了。",
        bottom: "镜子其实是一块玻璃（或者双面镜），对面站着另一个人（可能长得很像，或者是杀手），今天他没有模仿我的动作。",
        clues: ["关于镜子的材质", "关于对面的东西"]
    },
    {
        id: 'soup_034',
        title: "电梯超重",
        tags: ["#经典", "#恐怖"],
        surface: "十个人进了电梯，电梯超重报警。大家扔掉了所有行李，还是超重。最后商量后，把其中一个人的手砍断了，电梯就不超重了。",
        bottom: "这十个人是恐怖分子（或变态），他们带着一具尸体（或被绑架的人）藏在行李箱里。行李扔了，但尸体还在。为了减轻重量，或者为了某种仪式，他们砍断了手。",
        clues: ["关于第十一个人", "关于行李的内容"]
    },
    {
        id: 'soup_035',
        title: "捉迷藏",
        tags: ["#恐怖", "#童真"],
        surface: "五个小朋友玩捉迷藏。四个藏，一个找。找的小朋友很快找到了三个，但是无论如何也找不到第四个。天黑了，大家回家了。第二天，新闻报道说，昨天玩捉迷藏的地方发现了一具尸体。",
        bottom: "第四个小朋友躲进了废弃的冰箱（或箱子）里，出不来了，闷死了。",
        clues: ["关于躲藏的地点", "关于尸体的身份"]
    },
    {
        id: 'soup_036',
        title: "楼道声控灯",
        tags: ["#悬疑", "#细节"],
        surface: "我住在老式小区，楼道灯是声控的。每天晚上回家，我都会用力跺脚让灯亮。今天晚上，我跺了很多次脚，灯都没亮。我以为灯坏了，摸黑上楼。回到家，我打开电视，发现新闻里正在播报我们小区发生了杀人案。",
        bottom: "杀人犯就躲在楼道角落里。我跺脚的时候，杀人犯为了不暴露，用手捂住了声控开关（或者发出了更大的声音掩盖，或者切断了电源）。",
        clues: ["关于灯不亮的原因", "关于杀人犯的位置"]
    },
    {
        id: 'soup_037',
        title: "书签",
        tags: ["#情感", "#误会"],
        surface: "男子借了女子一本书。还书的时候，他在书里夹了一张书签。女子看到书签后，哭了。",
        bottom: "书签是男子和另一个女人的合照。或者，书签上写着“我们分手吧”。或者，那本书是女子送给前男友的遗物，书签是前男友的。",
        clues: ["关于书签的内容", "关于两人的关系"]
    },
    {
        id: 'soup_038',
        title: "星星",
        tags: ["#悲剧", "#童话"],
        surface: "小女孩指着天上的星星说：“妈妈，那颗星星好亮啊。”妈妈哭了。",
        bottom: "小女孩得了绝症，即将离世。妈妈告诉她，人死了会变成星星。小女孩指着星星说亮，意味着她觉得自己快要变成那颗星星了。",
        clues: ["关于小女孩的身体", "关于星星的寓意"]
    },
    {
        id: 'soup_039',
        title: "跳水",
        tags: ["#运动", "#意外"],
        surface: "跳水运动员从十米台跳下。入水后，泳池里的水变成了红色。",
        bottom: "泳池里的水被放干了（或者水位极低）。运动员跳下去直接摔在了池底。红色是血。",
        clues: ["关于泳池的水位", "关于红色"]
    },
    {
        id: 'soup_040',
        title: "电话亭",
        tags: ["#悬疑", "#推理"],
        surface: "雨夜，一个男子在电话亭里打电话。打完电话，他倒在地上死了。玻璃碎了一地。",
        bottom: "男子在打电话时，说到了激动的时刻（或者被告知了噩耗），挥舞手臂打碎了玻璃，割破了动脉。或者，电话亭被雷击中/车撞。",
        clues: ["关于死因", "关于玻璃"]
    },
    {
        id: 'soup_041',
        title: "哑巴",
        tags: ["#细思极恐"],
        surface: "哑巴晚上回家，看到家里有小偷。他想喊，喊不出来。他想跑，跑不掉。第二天，哑巴死了，手里紧紧攥着一张纸。",
        bottom: "哑巴写了求救信或者遗书。或者，纸上写着小偷的名字（熟人作案）。",
        clues: ["关于纸条", "关于小偷的身份"]
    },
    {
        id: 'soup_042',
        title: "过山车",
        tags: ["#意外", "#健康"],
        surface: "男子坐完过山车，下来后发现自己失明了。",
        bottom: "男子视网膜脱落（高度近视坐过山车容易导致）。或者，过山车速度太快导致脑充血压迫视神经。",
        clues: ["关于男子的身体状况", "关于过山车"]
    },
    {
        id: 'soup_043',
        title: "照片墙",
        tags: ["#灵异", "#恐怖"],
        surface: "我一个人住。墙上挂满了我的照片。有一天，我发现照片里的我在笑，可我记得拍照时我没有笑。",
        bottom: "有人偷偷潜入我家，把照片换了。或者，照片背后有眼睛在看（恐怖片情节）。",
        clues: ["关于照片的来源", "关于房间的安全"]
    },
    {
        id: 'soup_044',
        title: "乞丐",
        tags: ["#人性", "#社会"],
        surface: "我每天都会给楼下的乞丐一块钱。今天我没给，乞丐问我为什么。我说我结婚了，钱要省着花。乞丐听后，打了我一巴掌。",
        bottom: "乞丐觉得“你竟然拿我的钱去养老婆！”（把施舍当成了理所当然）。",
        clues: ["关于乞丐的逻辑", "关于钱的归属感"]
    },
    {
        id: 'soup_045',
        title: "井底",
        tags: ["#恐怖", "#生存"],
        surface: "两个人掉进了枯井。几天后，其中一个人死了。另一个人活着出去了。活着的人出去后，第一件事是去买肉吃。",
        bottom: "活着的人吃了死者的肉才活下来的。或者，死者是胖子，活着的人踩着他的尸体爬上去的。",
        clues: ["关于生存方式", "关于肉"]
    },
    {
        id: 'soup_046',
        title: "灯塔",
        tags: ["#经典", "#责任"],
        surface: "男子在看报纸，看到一条新闻后，他关掉了灯，然后跳楼自杀了。",
        bottom: "男子是灯塔看守人。昨晚他忘了开灯（或者误关了灯），导致船只触礁沉没，死了很多人。新闻报道了这次海难。他愧疚难当。",
        clues: ["关于男子的职业", "关于灯的作用", "关于新闻"]
    },
    {
        id: 'soup_047',
        title: "蜗牛",
        tags: ["#经典", "#悲剧"],
        surface: "一个人在这个世界只有一只蜗牛是朋友。有一天他睡着了，蜗牛以为他死了，就从他身上爬过去。那个人醒来，发现身上有粘液，以为自己身体腐烂了（或者得了绝症），就自杀了。",
        bottom: "就是这个逻辑。这人可能本身就处于极度抑郁或病态心理中。",
        clues: ["关于蜗牛的习性", "关于人的心理"]
    },
    {
        id: 'soup_048',
        title: "耳机",
        tags: ["#意外", "#安全"],
        surface: "女孩戴着耳机在街上走。突然她摔倒了，再也没有起来。",
        bottom: "女孩听不到周围的声音，被车撞了。或者，耳机线缠住了什么东西，勒死了她（小概率）。",
        clues: ["关于周围环境", "关于死因"]
    },
    {
        id: 'soup_049',
        title: "新鞋",
        tags: ["#职场", "#推理"],
        surface: "我穿了一双新鞋去上班。老板看到我的鞋，把我开除了。",
        bottom: "我是工厂流水线工人（或必须穿防静电/无尘鞋的岗位）。穿普通新鞋违反了安全规定。或者，鞋子是竞争对手品牌的（如果在竞品公司）。",
        clues: ["关于工作性质", "关于鞋子的类型"]
    },
    {
        id: 'soup_050',
        title: "气球2",
        tags: ["#逻辑", "#犯罪"],
        surface: "一个人在野外，拿着一个气球。他松手，气球飞走了。然后他死了。",
        bottom: "那人是悬在悬崖边的求救者，气球是他唯一的求救信号（或者支撑物）。气球飞了，他绝望了，或者失去了浮力（如果是那种大气球）。另一种：他在玩致命游戏。",
        clues: ["关于地理位置", "关于气球的作用"]
    },
    {
        id: 'soup_051',
        title: "双人床",
        tags: ["#恐怖", "#细节"],
        surface: "我买了一张双人床，但我一个人睡。每天早上醒来，我都发现身边的枕头有凹陷。",
        bottom: "有人（或者鬼）晚上睡在我旁边。或者，我梦游。",
        clues: ["关于家里是否有人", "关于凹陷"]
    },
    {
        id: 'soup_052',
        title: "日历",
        tags: ["#悬疑", "#时间"],
        surface: "囚犯每天都在墙上画一道杠。有一天，他画完后，撞墙死了。",
        bottom: "他原本以为刑期快满了。画完最后一道，发现日期算错了，或者是被告知刑期延长了/永远出不去了。",
        clues: ["关于画杠的意义", "关于囚犯的心态"]
    },
    {
        id: 'soup_053',
        title: "牙医",
        tags: ["#谋杀", "#职业"],
        surface: "牙医给病人拔牙。拔完后，牙医死了。",
        bottom: "病人的嘴里藏了毒针/微型手枪。或者是病人是黑帮老大，牙医知道太多秘密，被灭口。或者牙医自己有心脏病，被吓死了。",
        clues: ["关于病人的身份", "关于死因"]
    },
    {
        id: 'soup_054',
        title: "魔术",
        tags: ["#意外", "#悲剧"],
        surface: "魔术师在台上表演电锯惊魂。表演结束后，观众欢呼，魔术师死了。",
        bottom: "道具失灵，真的把人锯了。观众以为是表演效果。",
        clues: ["关于道具", "关于观众的反应"]
    },
    {
        id: 'soup_055',
        title: "敲门声",
        tags: ["#恐怖", "#密室"],
        surface: "我在密室里。听到了敲门声。我不敢开门。敲门声停了，我流出了血。",
        bottom: "我是潜水员，在深海潜水钟/潜艇里。敲门声是外面的压力/怪物/救援人员（但无法打开）。流血是因为缺氧/水压/或者我已经死了，这是灵魂的视角。",
        clues: ["关于密室的环境", "关于流血的原因"]
    },
    {
        id: 'soup_056',
        title: "猎人",
        tags: ["#逻辑", "#误杀"],
        surface: "猎人瞄准了一只熊。开枪后，猎人死了。",
        bottom: "雪崩。枪声引发了雪崩。或者，枪炸膛了。",
        clues: ["关于环境", "关于枪"]
    },
    {
        id: 'soup_057',
        title: "车祸现场",
        tags: ["#灵异", "#循环"],
        surface: "我路过车祸现场，看到一个人躺在地上。我觉得他很眼熟。走近一看，那是我自己。",
        bottom: "我已经死了，那是我的尸体。我现在是灵魂。",
        clues: ["关于“我”的状态", "关于车祸"]
    },
    {
        id: 'soup_058',
        title: "生日礼物",
        tags: ["#恶作剧", "#意外"],
        surface: "我收到一个生日礼物，是一个精美的盒子。打开后，我被炸死了。",
        bottom: "那是炸弹包裹。可能是仇杀。",
        clues: ["关于送礼人", "关于盒子"]
    },
    {
        id: 'soup_059',
        title: "高跟鞋",
        tags: ["#推理", "#细节"],
        surface: "男子下班回家，看到门口有一双高跟鞋。他冲进卧室，杀了妻子。",
        bottom: "那是他妻子的鞋，但他妻子双腿残疾（或者没有脚），根本穿不了高跟鞋。这意味着家里有男人（出轨），或者妻子一直在装残疾欺骗他。",
        clues: ["关于妻子的身体", "关于鞋子的主人"]
    },
    {
        id: 'soup_060',
        title: "图书馆2",
        tags: ["#细节", "#强迫症"],
        surface: "他在图书馆把一本书放回书架，然后被捕了。",
        bottom: "他把书放回的位置，正好触发了机关/警报。或者那本书里夹着凶器/毒品/机密文件，警察在蹲守。",
        clues: ["关于书的内容", "关于警察"]
    },
    {
        id: 'soup_061',
        title: "游泳池",
        tags: ["#物理", "#意外"],
        surface: "一个人在游泳池里游泳。突然他不动了，沉了下去。救生员没有去救他。",
        bottom: "泳池里的水突然被放干了（不可能）。其实是那个人是假人/尸体。或者，救生员也是瞎子/死人。正解：那个人突发疾病猝死，救生员以为他在憋气/潜水。",
        clues: ["关于救生员", "关于那个人"]
    },
    {
        id: 'soup_062',
        title: "红酒",
        tags: ["#谋杀", "#毒"],
        surface: "宴会上，主人给大家倒红酒。所有人都喝了。最后只有主人死了。",
        bottom: "毒药在冰块里。别人喝得快，冰块没化。主人喝得慢（或者一直在拿在手里），冰块化了，毒药释放。",
        clues: ["关于喝的速度", "关于杯子里的东西"]
    },
    {
        id: 'soup_063',
        title: "录音笔",
        tags: ["#悬疑", "#证据"],
        surface: "男子死在桌前，手边有一支录音笔。警察按下播放键，听到男子说：“我没法活下去了……”接着是枪声。警察判定是他杀。",
        bottom: "如果是自杀，录音笔在录完枪声后，谁来按停止键/倒带键？（老式录音笔逻辑）。或者，录音里有第三人的呼吸声。",
        clues: ["关于录音笔的状态", "关于枪声"]
    },
    {
        id: 'soup_064',
        title: "鹦鹉",
        tags: ["#推理", "#线索"],
        surface: "独居老人死了。家里只有一只鹦鹉。警察来了，鹦鹉一直说：“别杀我，别杀我！”",
        bottom: "鹦鹉目睹了凶杀案，复述了老人临死前的话。或者，鹦鹉复述了凶手的话。",
        clues: ["关于鹦鹉的话", "关于凶手"]
    },
    {
        id: 'soup_065',
        title: "盲人复明",
        tags: ["#经典", "#心理"],
        surface: "盲人做手术复明了。他拆开纱布，看到面前的妻子，然后把妻子杀了。",
        bottom: "妻子长得太丑了？不对。妻子其实是当年弄瞎他的人。或者，他发现妻子和当年描述的完全不一样（一直在骗他）。",
        clues: ["关于妻子的长相/身份", "关于失明的原因"]
    },
    {
        id: 'soup_066',
        title: "沙漠尸体",
        tags: ["#经典", "#推理"],
        surface: "沙漠里有一具尸体，身边散落着几个行李箱。尸体没有穿衣服。",
        bottom: "这是坠机事件。衣服在坠落过程中被气流撕碎了。或者，为了求生（太热/或者为了显示自己没有武器）。正解倾向于坠机。",
        clues: ["关于衣服去向", "关于死因"]
    },
    {
        id: 'soup_067',
        title: "双胞胎2",
        tags: ["#替身", "#谋杀"],
        surface: "妹妹去参加选美比赛。姐姐在台下看着，突然哭了。",
        bottom: "姐姐和妹妹长得一模一样。其实台上的是姐姐（或妹妹），她们互换了身份。现在台上的那个“妹妹”获得了成功，而台下的这个将永远做那个“影子”或者“死人”。",
        clues: ["关于身份互换", "关于哭的原因"]
    }
];

// 默认是 'user' (用户演，AI猜)，切换后变为 'ai' (AI演，用户猜)
let charadesActor = 'user';

// 扩充后的词库 (包含原有词汇 + 新增的100个进阶词汇)
let charadesWordsList = [
    // ================= 原有基础词汇 =================
    "显眼包", "emo", "内卷", "集美", "夺笋", "恰饭", "多巴胺女孩", "哒咩", "绝绝子", "你礼貌吗",
    "针不戳", "做爱", "泰裤辣", "破防", "告诉老默我想吃鱼了", "社死", "普信男", "摆烂", "服了你个老六",
    "听我说谢谢你", "躺平", "恋爱脑", "疯批", "无语", "牵牛花", "布吉岛", "社交牛逼症", "社恐", "退退退",
    "大冤种", "凡尔赛", "我真的会谢", "柠檬精", "舔狗", "沙雕", "干饭人", "神兽", "种草", "野性消费",
    "直呼内行", "九漏鱼", "爷青回", "拿捏了", "天选之子", "互联网", "元宇宙", "小镇做题家",
    "饭圈", "宝藏女孩", "学术妲己", "卖萌", "戏精", "背黑锅",
    "甄嬛", "胧月", "容嬷嬷", "蒙娜丽莎", "观音菩萨", "苏大强", "飞天蝙蝠柯镇恶", "裘千尺", "段正淳",
    "后羿射日", "贵妃醉酒", "昭君出塞", "猪八戒", "小猪佩奇", "奥特曼", "佟湘玉", "郭芙蓉",
    "孔雀舞", "回眸一笑", "挤牙膏", "川剧变脸", "小拳拳捶你胸口", "太极拳", "抛媚眼", "牙疼",
    "丘比特之箭", "东张西望", "芭蕾舞", "游泳", "怒发冲冠", "开拖拉机", "小兔子乖乖", "健美运动员",
    "溜溜梅", "骑驴找马", "挠痒痒", "金鸡独立", "做核酸", "直播吃东西", "扭秧歌", "照镜子", "放风筝",
    "扔垃圾", "跑步", "举重", "刷手机", "敲键盘", "打篮球", "踢足球", "划船", "洗澡",
    "口罩", "卫生纸", "花露水", "打火机", "电饭煲", "拖鞋", "开瓶器", "垃圾桶", "水壶", "鼠标",
    "隐形眼镜", "刮胡刀", "保温瓶", "头盔", "菜刀", "橡皮擦", "铅笔", "洗衣粉", "螺丝刀",
    "西瓜刀", "洗脚水", "席子", "洗浴头", "相片", "网络电视",
    "喜上眉梢", "鸡飞蛋打", "妖魔鬼怪", "心照不宣", "余音绕梁", "人走茶凉", "盲人摸象", "刀光剑影",
    "七嘴八舌", "悲喜交加", "舍己救人", "眉目传情", "猪朋狗友", "一针见血", "愁眉苦脸", "花好月圆",
    "小鸟依人", "含情脉脉", "画饼充饥", "对牛弹琴", "狼吞虎咽", "隔山打牛",
    "西红柿炒蛋", "袖子", "星矢", "乌鸦喝水", "西红柿", "星星", "蜥蜴", "熊", "小草", "熊猫眼",
    "雪人", "小头爸爸", "哈士奇", "甘蔗", "青椒肉丝", "树懒", "变色龙", "皮皮虾", "单身狗", "落汤鸡",
    "癞蛤蟆", "美人鱼", "唐老鸭", "哥斯拉", "金刚",
    "哈利波特", "灭霸", "蜘蛛侠", "钢铁侠", "海绵宝宝", "柯南", "蜡笔小新", "贞子", "僵尸",
    "吸血鬼", "超级玛丽", "愤怒的小鸟", "植物大战僵尸", "王者荣耀",
    "螺蛳粉", "臭豆腐", "榴莲", "皮蛋", "老干妈", "辣条", "珍珠奶茶", "麻辣烫", "火锅",
    "烤红薯", "棉花糖", "口香糖",
    "挤公交", "拔河", "捉迷藏", "老鹰捉小鸡", "丢手绢", "跳广场舞", "做眼保健操", "升国旗",
    "系鞋带", "剪指甲", "敷面膜", "涂口红", "穿高跟鞋", "烫头", "纹身", "打呼噜", "梦游",
    "上厕所没纸", "坐过站", "假发掉", "踩狗屎", "睡觉流口水", "当众放屁", "被狗追", "走路撞树",
    "吃面溅一身", "喝水塞牙", "葛优躺", "北京瘫", "挖鼻孔", "对眼", "斗鸡眼",

    // ================= 🆕 新增：情侣/暧昧进阶 (35个) =================
    // 包含肢体接触、私密场景和恋爱状态
    "种草莓", "咬耳朵", "膝枕", "十指紧扣", "间接接吻", "解扣子", "咬嘴唇", "同居",
    "查岗", "吃醋", "喂食", "鸳鸯浴", "交杯酒", "人工呼吸", "偷亲", "摸头杀",
    "怀中抱妹杀", "最萌身高差", "床咚", "强吻", "领证", "见家长", "私奔",
    "异地恋", "网恋奔现", "冷战", "复合", "备胎", "修罗场", "宣誓主权",
    "情侣纹身", "副驾驶", "早安吻", "晚安吻", "生理期",

    // ================= 🆕 新增：物品/生活 (25个) =================
    // 增加一些AI容易猜错的日常用品
    "验孕棒", "安全套", "情趣内衣", "丝袜", "比基尼", "润唇膏", "指甲油", "假睫毛",
    "增高垫", "假发片", "暖宝宝", "筋膜枪", "体重秤", "自拍杆", "充电宝",
    "蓝牙耳机", "智能马桶", "扫地机器人", "空气炸锅", "按摩椅", "瑜伽垫",
    "跑步机", "猫砂盆", "狗链子", "搓澡巾",

    // ================= 🆕 新增：动作/状态 (25个) =================
    // 考验描述能力的动词
    "翻白眼", "叹气", "打嗝", "伸懒腰", "跷二郎腿", "吹口哨", "剪刀手", "比中指",
    "wink(眨眼)", "舔屏", "磕头", "下跪", "劈叉", "倒立", "仰卧起坐",
    "俯卧撑", "引体向上", "平板支撑", "深蹲", "扎马步", "便秘", "拉肚子",
    "宿醉", "失眠", "做噩梦",

    // ================= 🆕 新增：新潮热梗 (15个) =================
    "尊嘟假嘟", "纯爱战士", "细狗", "纯欲", "氛围感", "没苦硬吃", "脆皮大学生",
    "显眼包", "更适合中国宝宝体质", "质疑理解成为", "我那素未谋面的故乡",
    "电子木鱼", "赛博朋克", "哈基米", "多喝热水"
];

// 谁是卧底词库 (包含基础、进阶、搞怪及新增词汇)
const UC_WORDS = [
    // --- 基础常规类 ---
    ["苹果", "香蕉"], ["咖啡", "茶"], ["火车", "飞机"], ["冰箱", "微波炉"], 
    ["篮球", "足球"], ["猫", "狗"], ["夏天", "冬天"], ["钢琴", "吉他"], 
    ["电影", "电视剧"], ["西瓜", "哈密瓜"], ["自行车", "摩托车"], ["玫瑰", "百合"], 
    ["汉堡", "披萨"], ["沙滩", "雪山"], ["老虎", "狮子"], ["草莓", "樱桃"], 
    ["雨伞", "遮阳伞"], ["火锅", "烧烤"], ["大象", "长颈鹿"], ["橙子", "柚子"], 
    ["手表", "闹钟"], ["冰淇淋", "雪糕"], ["熊猫", "考拉"], ["葡萄", "提子"], 
    ["电视", "电脑"], ["沙发", "椅子"], ["柠檬", "青柠"], ["海豚", "鲸鱼"], 
    ["米饭", "面条"], ["篮球场", "足球场"], ["火车票", "飞机票"], ["西瓜汁", "橙汁"], 
    ["滑板", "轮滑鞋"], ["玫瑰花", "康乃馨"], ["汉堡包", "三明治"], ["电影院", "剧院"], 
    ["自行车", "电动车"], ["冰淇淋店", "甜品店"], ["图书馆", "书店"], ["火锅店", "烤肉店"], 
    ["咖啡厅", "茶馆"], ["游泳池", "温泉"], ["篮球鞋", "跑鞋"], ["苹果手机", "安卓手机"],

    // --- 动物植物类 ---
    ["兔子", "仓鼠"], ["大象", "犀牛"], ["鸽子", "麻雀"], ["玫瑰", "月季"], 
    ["松树", "柏树"], ["荷花", "莲花"], ["草莓", "蓝莓"], ["竹子", "芦苇"], 

    // --- 食品饮料类 ---
    ["粽子", "青团"], ["咖啡", "拿铁"], ["寿司", "饭团"], ["辣条", "辣片"], 
    ["饼干", "曲奇"], ["果汁", "果粒橙"], ["包子", "馒头"], ["巧克力", "可可豆"], 
    ["泡面", "挂面"], ["牛奶", "酸奶"], ["炒饭", "炒面"], ["火腿", "香肠"], 
    ["苹果", "梨子"], ["陈醋", "米醋"], ["红茶", "黄茶"], ["红茶", "黑茶"], 
    ["美式咖啡", "生椰拿铁"], ["辣椒", "芥末"], ["可口可乐", "百事可乐"], 
    ["小笼包", "灌汤包"], ["麻辣火锅", "菌菇火锅"], ["橘子", "橙子"],

    // --- 生活场景类 ---
    ["学校", "培训机构"], ["医院", "诊所"], ["超市", "便利店"], ["公园", "广场"], 
    ["酒店", "民宿"], ["健身房", "瑜伽馆"], ["餐厅", "大排档"], ["车站", "机场"], 

    // --- 物品用具类 ---
    ["手机", "平板"], ["风扇", "空调"], ["筷子", "勺子"], ["枕头", "抱枕"], 
    ["手表", "手环"], ["皮鞋", "布鞋"], ["雨衣", "雨伞"], ["台灯", "吊灯"], 
    ["菠萝", "凤梨"], ["面包", "蛋糕"], ["围巾", "披肩"], ["春联", "福字"], 
    ["象棋", "围棋"], ["背心", "短袖"], ["拖把", "扫帚"], ["凉鞋", "拖鞋"], 
    ["哑铃", "杠铃"], ["汤圆", "元宵"], ["积木", "积塑"], ["积木", "乐高"], 
    ["香瓜", "甜瓜"], ["布鞋", "板鞋"], ["银耳", "木耳"], ["花椒", "胡椒"], 
    ["古筝", "扬琴"], ["领带", "领结"], ["球鞋", "跑鞋"], ["毛巾", "面巾"], 
    ["电扇", "电暖"], ["橱柜", "碗柜"], ["饼干", "酥饼"], ["背心", "肚兜"], 
    ["轿车", "客车"], ["手表", "怀表"], ["红枣", "黑枣"], ["蜡烛", "蜡笔"], 
    ["蜂蜜", "蜂胶"], ["眉笔", "眉粉"], 

    // --- 趣味脑洞与进阶搞怪类 ---
    ["棺材", "床"], ["葬礼", "婚礼"], ["骨灰", "奶粉"], ["白酒", "红酒"], 
    ["上学", "坐牢"], ["太监", "人妖"], ["黄片", "动作片"], ["剩女", "御姐"], 
    ["柯南", "怪盗基德"], ["沸羊羊", "美羊羊"], ["导员", "班主任"], ["数学", "微积分"], 
    ["红中", "发财"], ["唇膏", "口红"], ["火鸡面", "鸡屎"], ["高启强", "徐江"], 
    ["甄嬛", "林黛玉"], ["毒气", "屁"], ["热水", "开水"], ["红楼梦", "甄嬛传"], 
    ["大学生美育", "高中美术"], ["恋综", "非诚勿扰"], ["跑男", "极限挑战"], 
    ["富二代", "高富帅"], ["魔术师", "魔法师"], ["生活费", "零花钱"], ["奖牌", "金牌"], 
    ["综测", "绩点"], ["裸婚", "闪婚"], ["男同", "男双"], ["摇摇车", "碰碰车"], 
    ["蜜蜂", "蝴蝶"],

    // --- 行为状态类 ---
    ["睡觉", "冬眠"], ["感冒", "风寒"], ["面膜", "眼罩"], ["游泳", "泡澡"], 
    ["风筝", "纸鸢"], ["下雪", "下雨"], ["警察", "侦探"], ["飞机", "火箭"], 
    ["减肥", "瘦身"], ["学霸", "学神"], ["相声", "小品"], ["花椒", "麻椒"], 
    ["微博", "抖音"],

    // --- 🆕 新增 20 组热门词汇 ---
    ["麦当劳", "肯德基"], ["QQ", "QQ"], ["外卖", "快递"], ["初恋", "前任"], 
    ["结婚", "领证"], ["私聊", "群聊"], ["备胎", "舔狗"], ["男闺蜜", "男朋友"], 
    ["御姐", "萝莉"], ["渣男", "海王"], ["蹦迪", "跳舞"], ["暧昧", "恋爱"], 
    ["绿茶", "白莲花"], ["程序员", "黑客"], ["凡尔赛", "炫富"], ["摸鱼", "划水"], 
    ["动态", "空间"], ["吉他", "尤克里里"], ["口香糖", "泡泡糖"], ["蜘蛛侠", "蝙蝠侠"]
];

// NPC 名字库 (已更新为最新网名库)
const UC_NPC_NAMES = [
    "小凛", "一番萌", "○ㄩ○", "千也撫子", "Proceed with … 91%", "佛青色；Buddha Blue", "青苔浓", "不弄春", 
    "一顆潮濕的荔枝樹", "Bellis", "一两点春枝", "谜语角 Riddle", "萌星", "小椰印", "我会在世界的角落找到你", 
    "铃隙", "小雨天气", "发呆魚本魚", "比耶茄子酱", "小狗的开心第一", "1mo小醋包", "hallo 77", "念旧小烤鱼", 
    "呆呆小羊咩", "摆烂小鱼", "咕噜咕噜小狗", "高冷汉堡包", "兔牙", "一份鱼粥", "u点小糕冷", "我恨早起", 
    "悲伤鸡蛋汤", "跑调的歌", "不吃晚饭", "小魚呆呆脑", "高冷kt猫", "忧郁奶黄包", "睡不饱", "记得吃早饭", 
    "讨厌周一", "耳机分你一半", "小猫拉勾", "iiio", "伤心结疤", "没有星期六", "和我牵手", "高冷的呆呆鱼", 
    "冰葡萄", "哥哥我怕", "小猫不流泪", "骰子第七面", "期末一定及格", "喜欢赖床", "男人乱我心", "black名单", 
    "小狗也哭泣", "剧本", "无敌小x", "碎碎念", "走不出回忆", "九点准时睡", "涂涂小兔", "心疼你", "哭泣鱼丸", 
    "前任一米五", "讨厌黑眼圈", "长安", "青春专辑", "黑化小狗", "帅帅的反派", "Kiko", "睡眠羊", "是个帅哥", 
    "帕恰小x", "流泪猫猫头", "今晚吃什么", "打嗝小狗", "许愿年年", "不想变成秃头", "小鱼呆呆脑", "永远", 
    "帅气鲨鱼", "可乐加冰", "够不到篮筐", "带你去抓怪兽", "单曲猫咪", "爱上Rosé", "等你信息", "emo版小狗", 
    "忧郁奶黄包", "iv77", "没有双眼皮", "今晚炒鱿鱼", "少一点心柿", "番薯小羊卷", "小狗不悲伤", "就是比你帅", 
    "暴帅版小学生", "午夜忧郁纯情总裁", "无情后妈", "差点帅死自己", "内向小学生", "幼儿园扛把子", "185清纯男高", 
    "哥不做那狗", "玉玉症患者", "帅到你我很抱歉", "宇宙之无敌金刚大暴龙战士", "自律的潮男", "追求者无数", 
    "极品苦茶子", "三万少女的梦", "我恨钓鱼", "是个帅哥", "潇洒是本性", "帅到被人捅", "1m85腹黑学长", 
    "羊村村霸", "烦男人的嘴", "帅爆的鸡蛋", "21克拉钻石", "远方传来风笛", "帅到没朋友", "羊村你懒哥", 
    "185内向社恐纯情男高", "彭鱼晏", "高冷xxs", "留在哥身边", "帅爆的鸡蛋", "尝遍帅哥的嘴", "哥迷不死你", 
    "哪来的野鸡", "见你说句6", "最帅", "霸气小学生", "广西彭于晏", "帅到被喜欢的人倒追", "看不惯就爆井吧", 
    "每天被自己帅醒", "午夜伤感猛女", "清纯女不高", "自律潮男", "口嗨少爷", "图哥颜直说", "哥帅死你", 
    "被小美骗走250万", "85岁退休老阿姨", "本少第1帅", "kiissie", "qioib", "sikuras", "浮星光", "落尽海", 
    "纯情刊", "枯萎海", "蔷薇诗", "滥俗情节", "枯萎海湾", "雨停很久", "气泡橘汁", "难遇雪色", "雨打湿情绪", 
    "冻结冬的雪", "未完结情歌", "心碎在凌晨", "少对我冷冰冰", "你听风在说爱", "听雨声渐渐停", "心碎在凌晨三时", 
    "我永远困在回忆", "bearono", "k1tti", "ycred", "诉冬时", "陷云端", "情绪失态", "破碎兔耳", "心事梦境", 
    "秋色入冬", "雾里聆风起", "误入春深处", "不许说难过", "你遥遥无期", "单相思序曲", "对你你是救赎", 
    "只有我在难过", "夜里看海汹涌", "我偏迎难而上", "难过日复一日", "不如及时止损吧", "我们好像没以后了", 
    "给我最后一个拥抱", "kissien", "loveono", "4inlv", "难言憾", "晚风歌谣", "失恋思绪", "续写烂尾", 
    "奶昔甜糕", "日漫风格", "海边看雪落", "看海边雪落", "看雪落海边", "我天性敏感", "随大雨飘零", "可爱不由衷", 
    "唯一纯白的花", "总在爱里心碎", "聆听冬日恋曲", "我没恋爱天赋", "愿我永远自由", "故事与你无关了", 
    "祝你别再遇见我了", "番茄酱酱", "悲伤蛋挞", "椰椰蛋卷", "晕了咩咩", "倒霉菜菜", "哭泣鱼丸", "摆烂鱼丸", 
    "暴躁小薯条", "1只鱼丸", "悲伤吐司", "烦4噜", "笨蛋小喵", "小猫事务所", "暴躁小气包", "流泪猫猫头", 
    "悲伤小菜", "关你什么柿", "吐司耶耶", "糕冷小喵", "心碎香菜", "烦恼日记", "小熊崽汁", "呆呆", "IKN6-09", 
    "小笨鱼", "黎吧啦", "达咩兔", "困困魚", "小困包", "妙脆鲨", "悲傷小芒果", "告别情书", "纯情小绵羊", "Rain", 
    "ilovuQuo", "咕噜虾丸", "小郁宅", "生气变小猪", "幸福小猫", "呆铃", "iu3o3", "小椰冻奶", "泥4小呆瓜", 
    "Yukimi", "雪兔心事", "枕冬眠", "雪信", "绵绵雪花酥", "冬页诗篇", "煮雪茶", "綿雪", "雪明かり", 
    "冬日雪饼恋歌", "SnowBun", "小猫雪", "永冬敘事詩", "雪眠島", "冬日序诗", "EiraWish", "春雪邮", 
    "雪与告别式", "冬の雪恋", "阴暗爬行版", "拉屎臭炸天", "别舔哥的泪", "别废话吻我", "拍一发小三", 
    "只吃画的饼", "有种拒绝富婆", "跪下求你挂机", "一具学生尸体", "连你也敢骂我", "不是v10不舔", 
    "拉屎畅通大王", "太帅了求放过", "求您骂死我吧", "超绝白袜猛男", "79岁悲郁少女", "求被针对到死", 
    "不懂姐的孤单", "不开心豆沙了", "别把我当人看", "别紧张不是好人", "别害怕不是尸体", "妈的都不许幸福", 
    "爱打劫的农村入", "超级Q萌大犀牛", "社恐的魅力疯猴", "爱打劫的农村人", "辣妹母蟑螂", "香辣嘎叽窝", 
    "老实的农民", "笨拙的大母猴", "爆炸的膀胱", "骂我我就卢", "怪我拼不上好饭", "离异带八娃", "纯情老鼠人", 
    "纯爱狂野大蟑螂", "A老头批发周姐", "克死老头开香槟", "伊拉克母狒狒", "秃顶的秃头", "笨拙的搓澡巾", 
    "有事的没事人", "她很美味", "妈妈开门我是小狗", "老公死了打瓦解闷", "嫂子开门我是我哥", "福建把妹王", 
    "嫂子重度依赖", "分享训狗思路", "长期在线调狗", "装零和男神砰砰砰", "老兵烧烤", "幸冷淡", "幸无能", 
    "枪软软的也很好了", "枪软软的也没关系", "美味的姐", "主人的话得听", "她说我比小狗听话", "被她调成麦当劳", 
    "她的心冷冰冰", "想被女人骗", "妈妈疼我", "叫主人转人工", "TD转人工", "天生克老公", "拼好饭被盗", 
    "膨胀券失效", "忘本刻心头", "装忧郁反挨打", "装高冷反挨骂", "肥中线手慢无", "我回农村喂鸡", 
    "精通幼师心理", "男人给我当狗", "太权威了少爷", "先天拼饭圣体", "有种往死里抓", "收留流浪少男", 
    "没石砾求打压", "装忧郁被识破", "别吵忙着喂鸡", "收徒扣1", "一觉睡薯", "微笑躺平", "泥他喵狗叫", 
    "咱们天国见", "我有抽象天赋", "老子没惹你啊", "阴暗单脚爬行", "宝宝当我走狗", "克制发疯情绪", 
    "去薯了不嘻嘻", "舔狗听我使唤", "瘦不了网络暴力", "皇帝小子求放过", "咋滴啦就颠颠的", 
    "被你活活贱薯了", "收坐骑请臣服我", "情绪稳定的发疯", "必杀倒过来读什么", "我从来没有幸福过", 
    "我烂烂的精神乱乱的", "拜托幸福的人小点声", "无人拒绝一具学生尸体"
];

// 游戏全局状态

// 游戏全局状态对象
let ucState = {
    active: false,
    mode: 4, // 4, 6, 8
    players: [], // 存储所有玩家对象
    currentRound: 1,
    currentTurnIndex: 0, // 当前轮到谁发言 (index)
    phase: 'setup', // 'setup', 'describing', 'voting', 'result', 'gameover'
    civilianWord: '',
    spyWord: '',
    userHasVoted: false,
    aiVotingComplete: false
};

        // MODIFIED: Phone App variables
        let currentSimPhoneCharacterId = null;
        let simPhoneContentCache = {}; // Cache generated content, now with timestamps
        const SIM_CACHE_DURATION = 12 * 60 * 60 * 1000; // 12 hours

// [新增] 用于记录当前正在阅读的书籍ID和章节索引
let fanqieCurrentBookId = null;
let fanqieCurrentChapterIndex = null;

        let confirmCallback = null;
        let longPressTimer = null;
        
        // [NEW] Kaomoji List Definition
        const KAOMOJI_LIST = "ꉂ  ᳐  ˋ ᗜ ˊ    ᳐犭,눈 _ 눈,^ ㅇ ^,ㅎ_ㅎ,ㅇㅅㅇ,ㅋㅋㅋ,ㅇㅂㅇ,ㅇㅋㅇ,ㅎㅇㅎ,ㅎㅅㅎ,ㅎωㅎ,(ᐡ т  ̫ т ᐡ),=ᗜωᗜ=,>ヮ<,(՞_    ̫ _՞)ᐝ,⦁֊⦁꧞,՞⩌⌯⩌՞,ฅ´ ꄃ `ฅ,ᕱ⑅ᕱ,꒦ິ^꒦ິ,˶╹ꇴ╹˶,ฅ˙Ⱉ˙ฅ,ʚ✞ɞ,૮ ˃̵ ֊ ˂̵  ა,ᐡ•͈ ·̭ •͈ᐡ,៸៸᳐⦁⩊<៸៸᳐ ੭ﾞ🐾,/ᐠ .⸝⸝⸝. ྀིﾏ,. ₍˄ ₗ   ̫ ₗ ˄₎◞ ̑̑,ଘ៸៸᳐⦁⩊⦁៸៸᳐ଓ,^›⩊‹^ ੭,៸៸᳐>⩊<៸៸᳐,^⦁᎑-^ ੭,₍^˶ ╸𖥦  ╸˵^₎⟆,＞𐋣＜,ฅᐞ˶⦁༝⦁˶ᐞฅ,𓈒♡𐅛 ͚ ꠆. .  ꠆ ͚𑁨ྀི♡,ミ ᴗ͈  。ᴗ͈ ミ,^⎚˕⎚^,⦁֊⦁꧞,՞⩌⌯⩌՞ ᶻ 𝗓,´⚰︎`˵ಣ,⌯oᴗ<⌯ಣ,ฅ´ ꄃ `ฅ՞,˶╹ꇴ╹˶,ᐞ･֊･ᐞฅ,๑'~'๑,=⩌⩊⩌=,＞𐋣＜,ÒωÓ！,♡(ˆ꜆ . ω . ). ω . ꜀ˆ)♡,Ｏ(≧▽≦)Ｏ,ᯠ _   ̫  _ ᯄ,˶╹ꇴ╹˶,⁃ ⩊ ⁃,ᶻz ₍^_   ̫ _^₎,˶⊗ 𐋣 ᗜ˶ಣ,ꉂ૮ o̴̶̷᷄ ·̫ᕳᕲა,• ·̫ •,⁺ʚ> ·̫ <ɞ⁺,（ ≥ × ≤ ）, /•᷅‎‎•᷄\୭,⌯'ᵕ'⌯,⦁֊⦁꧞,՞⸝⸝'ᜊ'⸝⸝՞♥︎,๑>ᴗO๑,=• ֊ •=,ꉂ ･ ･ ☆,Z☡zᶻ,ᕑᗢᓫ,˃̵͈̑ᴗ˂̵͈̑,𖦹𖦹 .ᐟ.ᐟ,⌯>ᴗo⌯ಣ,^ ̳- ‧̫ • ̳^ฅ,^•ω<^ ੭,₍ᐢ..ᐢ₎ᐝ,•͈ᴗ⁃͈,•͈ ₃ •͈,⌯'Ⱉ'⌯,^⌯𖥦⌯^੭,ᖰ⌯'▾'⌯ᖳ,^_^,₍^ₗ   ̫˳ ₗ^₎,₍ᐢ⸝⸝-ᴗ-⸝⸝ᐢ₎,₍ᐢ⸝⸝• ֊ •⸝⸝ᐢ₎,ฅ( ̳• ·̫ • ̳ฅ),(꜆꜄꜆˙꒳˙)꜆꜄꜆,୧(๑⃙⃘⁃̀⩊⁃́๑⃙⃘)୨,៸៸᳐ÒωÓ៸៸᳐,ꉂ  ᳐  ˋ ᗜ ˊ    ᐐ犭,-ᶻz ₍^_   ̫ _^₎,˶⊗ ᎑ ᗜ˶ಣ,ꉂ૮˶⩌⩊ᕳᕲ˶ა,ㅎωㅎ,= ᗜ ω ᗜ.=,(ᐡ т   ̫ т ᐡ),>ヮ<,＞𐋣＜,⦁֊⦁꧞,໒𖦹 𖦹  ͛১,૮ ˃̵ ֊ ˂̵  ა,ᐡ•͈ ·̭ •͈ᐡ,ദ്ദി˶•̀֊•́)✧,ദ്ദി˶•̀֊<)✧,ദ്ദി˶ｰ̀֊ｰ́ )✧,ᕑᗢᓫ !!,•̆.•̑,ටᆼට,⁽¯꒳¯⁾,ᥫᩣᵕ̈,՞⩌⌯⩌՞,ฅ´ ꄃ `ฅ,ᕱ⑅ᕱ,˶╹ꇴ╹˶,ฅ˙Ⱉ˙ฅ,⦁ ㅈ -,=×ω×=,(･∞･ﾐэ )Э,ᡣ ︠𓈒. .𓈒 ︡𐑠,𐙚・⋆・𐙚,(ෆ• ֊ •ෆ）,ฅᐞ˶⦁༝⦁˶ᐞฅ,𓈒♡𐅛 ͚ ꠆. .  ꠆ ͚𑁨ྀི♡,ミ ᴗ͈  。ᴗ͈ ミ,(ᐡ ɞ̴̶̷ . ɞ̴̶̷ ᐡ),✧(≖ ◡ ≖✿),U- ˕ -Uᶻᶻᶻ,ᨦ₍ᐢ..ᐢ₎ᨩ ໋·̩͙,૮⑅•̤ ༝ •̤⑅ა,ᘏ ୨୧‬ ᘏ,๑>ᴗO๑,=• ֊ •=,ꉂ ･ ･ ☆,Z☡zᶻ,ᕑᗢᓫ,˃ᴗ˂̵͈̑,𖦹𖦹 .ᐟ.ᐟ,^ ̳- ‧̫ • ̳^ฅ,^•ω<^ ੭,^⌯𖥦⌯^੭,ᜊ꒰๑˃͈꒵˂͈๑꒱ᜊ,ᖰ⌯'▾'⌯ᖳ,៸៸᳐>⩊<៸៸᳐,૮⑉･-･⑉ა,✩*:.⸝⸝>o<⸝⸝.:*✩,՞⸝⸝'ᜊ'⸝⸝՞,⌯'▾'⌯,• ︡ᯅ•︠,ᗦ↞︎◃,꒰১☆⁺໒꒱,˶‾᷄   ⁻̫ ‾᷅˵,˙Ⱉ˙,˃̶͈̀ε ˂̶ ͈ ͈,ᵔ·͈༝༝༝·͈ᵔ,･ꈊ･,ᕑᗢᓫ,♥︎︎ᯐ,ᰔᩚ,៷>ᴗ<៷,•͈ ₃ •͈,⌯'Ⱉ'⌯,𖠚ᐝ,ყ ᥱ ᥉,𖤣𖥧𖥣｡,⌯>ᴗo⌯ಣ,⌯˃ ᵕ ˂⌯ಣ,⌯>𖥦<⌯ಣ,⌯˃̶ᗜ˂̶⌯ಣ,⌯ᕑᗢᓫ⌯ಣ。,⌯>ᴗ<⌯ಣ,⌯•͈ᴗ•͈⌯ಣ,⌯ᐢᗜᐢ⌯ಣ,⌯･-･⌯ಣ,⌯>v<⌯ಣ,⌯･ᴗ･⌯ಣ,⌯>₃<⌯ಣ,⌯•͈ ₃ •͈⌯ಣ。,⌯⁰ᵕᵔ⌯ಣ,⌯•͈⌔•͈⌯ಣ,⌯＞◡❛⌯ಣ,⌯' ꇴ '⌯ಣ。,⌯･∀･⌯ಣ,⌯>ෆ<⌯ಣ,⌯ᵔᵕᵔ⌯ಣ,𝐛𝐛 •͈ᴗ⁃͈,ოყ ხαხყ,𖨆♡𖨆,•︡ᯅ•︠,•͈ᴗ⁃͈★,ʚ •͈˽•͈ ིྀɞ,˶՞ɞ̴̶̷.ɞ̴̶̷՞˶,ฅ՞••՞ฅ,₌᳐･֊･₌᳐੭。,˃̶͈̀ε ˂̶ ͈,ꈨຶꎁꈨຶ,•͈ ₃ •͈,๐•ᴗ•๐,⌯>ᗜ<⌯,⌯˃~˂⌯,⌯･ᴗ･⌯,⌯•͈ ₃ •͈⌯,⌯^𖥦^⌯,⌯⁍̴̛ᴗ⁍̴̛⌯,⌯˃͈꒵˂͈⌯,⌯⁰ᵕᵔ⌯,⌯˙Ⱉ˙⌯,₌ ･ ᵕ ･ ₌,=• ֊ •=,ᜊ>ᴗ<ᜊ,^⌯𖥦⌯^੭,𖦹ࡇ𖦹 .ᐟ.ᐟ,૮  ´͈ ᗜ `͈ ა♡,૮ ᴗ͈ˬᴗ͈ෆა,૮⑉･-･⑉ა,ᵔ·͈༝༝༝·͈ᵔ,🐾₊⁺ S,^ ̳- ‧̫ • ̳^ฅ,⸝⸝っ·̫ •⸝⸝,˙Ⱉ˙,꒰ᐢ. .ᐢ꒱₊˚⊹✧,՞⸝⸝'ᜊ'⸝⸝՞,૮ • ·̫ •̥ ა,𑁊^.  ̫ .^𑁊,^ ̳• ·̫ • ̳^,ꉂ ･ ･ ☆,◍˃ᵕ˂◍,(◍＞◡＜◍),૮◍'ㅅ'◍ა,^>⸝⸝⸝⸝<^੭ﾞ,/ᐠ - ˕ -マ Ⳋ,/ᐠ .⸝⸝⸝. ྀིﾏ,づ♡ど,՞•･•՞🐾,⁺ʚ⦁⩊⦁ɞ⁺,૮ ˘͈ᵕ ˘͈ ა,๑⃙⃘´༥`๑⃙⃘,• ༝༝༝ •".split(',').map(s => s.trim()).filter(Boolean);
        
        // --- 步骤一：新增的代码 ---

// 1. 您提供的所有头像URL列表
const passerbyAvatarUrls = [
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220054097_qdqqd_crrrju.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220056956_qdqqd_3kl2n1.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220059209_qdqqd_7va6df.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220060363_qdqqd_t82h0i.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220061816_qdqqd_qwpznw.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220063474_qdqqd_fm3kv0.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220065053_qdqqd_qna138.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220066312_qdqqd_sciijb.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220067402_qdqqd_t2hk85.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220259355_qdqqd_acn5rj.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220262609_qdqqd_fmcls8.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220263846_qdqqd_8bqudb.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220266372_qdqqd_wq9c8q.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220270080_qdqqd_upoomb.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220271170_qdqqd_l51d5q.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220273036_qdqqd_ahoh2j.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220274821_qdqqd_t9sk63.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220277134_qdqqd_u4e85f.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220278485_qdqqd_s16q3v.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220279702_qdqqd_mdyyf6.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220280637_qdqqd_jxrqr3.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220356721_qdqqd_crpjqd.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220359450_qdqqd_rdtppj.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220360880_qdqqd_5y37og.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220363206_qdqqd_ivew06.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220365731_qdqqd_axzvai.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220369734_qdqqd_8hp68q.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220390139_qdqqd_tmqleq.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220392726_qdqqd_ek12hv.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220394731_qdqqd_twz5bm.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220397307_qdqqd_h6vg6k.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220400792_qdqqd_o81d31.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220403312_qdqqd_2mntiu.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220405422_qdqqd_2mqa05.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220408153_qdqqd_fzop6o.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220412148_qdqqd_kuuyqv.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220415674_qdqqd_6snes1.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220419794_qdqqd_h1r03w.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220421406_qdqqd_2ex54f.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220424636_qdqqd_zux8p3.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220426289_qdqqd_bb0nas.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220429740_qdqqd_c9l9vp.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220434108_qdqqd_qjrjtd.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220437144_qdqqd_t9u49p.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220439349_qdqqd_4bcort.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220440700_qdqqd_5f24ay.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220442621_qdqqd_4x27u4.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220475361_qdqqd_05iza7.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220479216_qdqqd_mmuxel.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220482287_qdqqd_1vcedg.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220489762_qdqqd_psfic1.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220491132_qdqqd_yp2pva.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220496222_qdqqd_kecve7.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220499449_qdqqd_xtj3f0.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220504375_qdqqd_h7tuuc.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220510190_qdqqd_2236lm.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220513625_qdqqd_z4kfd4.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220516536_qdqqd_vtgj60.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220519660_qdqqd_i2m9y6.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220521371_qdqqd_9qcp5g.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220523332_qdqqd_bq1imn.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220525802_qdqqd_o5zn8j.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759220529137_qdqqd_ipuagx.jpeg",
 
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222724857_qdqqd_jaxqio.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222727726_qdqqd_yuj6z3.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222730245_qdqqd_mm34jp.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222734644_qdqqd_cq18qf.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222735938_qdqqd_uzoz8e.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222739849_qdqqd_poj3g7.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222741557_qdqqd_8we26v.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222745270_qdqqd_ivvbzx.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222746743_qdqqd_vm96hm.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222749565_qdqqd_7rz948.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222750614_qdqqd_o1g45a.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222752092_qdqqd_kjjxn0.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222753299_qdqqd_1ft3da.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222754769_qdqqd_7gb6j5.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222756140_qdqqd_ycrxzl.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222757671_qdqqd_622lqv.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222760343_qdqqd_v2l8h6.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222761417_qdqqd_spnprw.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222763229_qdqqd_facdjt.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222765002_qdqqd_7ekiro.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222766580_qdqqd_it251t.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222768082_qdqqd_4dwv5t.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222769171_qdqqd_55nlxd.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222771289_qdqqd_g92j2i.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222772560_qdqqd_30jepf.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222774266_qdqqd_qntprx.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222776023_qdqqd_keskww.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_885190757_1759222777895_qdqqd_8pkjkg.png",
    "https://xiaoiwg.dongfeng-nissan.com.cn/aicc-workbench/res/download/default/temp/images/20251119/e8b407189a5b543a6302dfd5d424ec456de10684.jpeg",
    "https://www.yn12377.cn/jubao/upload/smjb/2025/11/19/12f4e52a931247db836b46bd0ededb11.jpeg",
    "https://www.yn12377.cn/jubao/upload/smjb/2025/11/19/65f2a44039ba4f9f8b19c2ef06ca0721.jpeg",
    "https://zkaicc.huilan.com/aicc/api/aicc-file/miniofile/preViewPicture/aicc/qdqqd_1763540329496.jpeg",
    "https://file.zhuyitai.com/feedback/202511/19/fe419afa28a0b623e1fc481ff8cd9f1a.jpeg",
    "https://e3f49eaa46b57.cdn.sohucs.com/2025/11/19/16/18/MTAwMTE0XzE3NjM1NDAzMzI3NjE=.jpeg",
    "https://file.zhuyitai.com/feedback/202511/19/4bdb48a347f8d78a5422e7efdf01cf60.jpeg",
    "https://saas.chatbot.cn/download/minio/standard/2025-11-19/806e8a7eced34d7b8d28b8a293dec68b.jpeg",
    "https://www.yn12377.cn/jubao/upload/smjb/2025/11/19/51c8815ca1ad410c83fc5cd83b818581.jpeg",
    "https://xiaoiwg.dongfeng-nissan.com.cn/aicc-workbench/res/download/default/temp/images/20251119/fc09cd97b2180b8e494aaf8bc39c5361ab956b28.jpeg",
    "https://www.yn12377.cn/jubao/upload/smjb/2025/11/19/329c304477b342278249a0f219cb9b17.jpeg",
    "https://cdncs.ykt.cbern.com.cn/v0.1/download?path=/zxx_feedback/qdqqd/1763540343825.png",
    "https://xiaoiwg.dongfeng-nissan.com.cn/aicc-workbench/res/download/default/temp/images/20251119/50676aaea528933131280decc330a44541feee15.jpeg",
    "https://intellcs.sinosafe.com.cn/immessage/api/v1/message/attachment/download?groupName=group1&authorization=EnAfMjUzaQVz&fileName=M00/00/A6/CgND1WkdfZyAFxX5AAWxXKIw65k36.jpeg",
    "https://static.eeo.cn/upload/images/20251119/d0a7308a86f60eb22592.jpeg",
    "https://file.zhuyitai.com/feedback/202511/19/fb42b05fcb2a07b9a8a7f6d6ec7402bb.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_1_5673241091_1763540391309_qdqqd_16tre4.png",
    "https://kycloud4.koyoo.cn/20251119a222a202511191619568884.png",
    "https://s3plus.meituan.net/opapisdk/op_ticket_1_885190757_1763540398956_qdqqd_annhoo.jpeg",
    "https://file.zhuyitai.com/feedback/202511/19/a1a2147021d2cb3a1ca3ee92be6de404.jpeg",
    "https://cdncs.ykt.cbern.com.cn/v0.1/download?path=/zxx_feedback/qdqqd/1763540400713.png",
    "https://zkaicc.huilan.com/aicc/api/aicc-file/miniofile/preViewPicture/aicc/qdqqd_1763540403043.jpeg",
    "https://chatbotcos.weixin.qq.com/chatbot/30-openaiassets_d746211b201351c293cf6833da07e071_469401763540404327.jpeg",
    "https://static.eeo.cn/upload/images/20251119/c544d84b36fff4ba6498.jpeg",
    "https://e3f49eaa46b57.cdn.sohucs.com/2025/11/19/16/20/MTAwMTE0XzE3NjM1NDA0MzI3MDY=.jpeg",
    "https://cdncs.ykt.cbern.com.cn/v0.1/download?path=/zxx_feedback/qdqqd/1763540434253.png",
    "https://cdn.jsdelivr.net.cn/gh/xxloli/tc/9qrfmuwsew.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_1_5677168484_1763540439753_qdqqd_35494e.jpeg",
    "https://chatbotcos.weixin.qq.com/chatbot/30-openaiassets_3322189ae182d8bd25053a2cb21571a9_469401763540441054.jpeg",
    "https://saas.chatbot.cn/download/minio/standard/2025-11-19/b57a5225a35041488877b28bb7c9018a.jpeg",
    "https://chatbotcos.weixin.qq.com/chatbot/30-openaiassets_8f777c442c319df1d25efe588f279c14_469401763540444194.jpeg",
    "https://intellcs.sinosafe.com.cn/immessage/api/v1/message/attachment/download?groupName=group1&authorization=EnAfMjUzaQVz&fileName=M00/00/A6/CgNDimkdfd2AHqbRAAD7DoPbnl499.jpeg",
    "https://static.eeo.cn/upload/file/20251119/1763540446957585.jpeg",
    "https://kycloud4.koyoo.cn/202511195ea18202511191620478369.jpeg",
    "https://chatbotcos.weixin.qq.com/chatbot/30-openaiassets_b4666fab838ed042ceed1a9e4432d92b_469401763540448305.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_1_5677168484_1763540449774_qdqqd_jra8rj.jpeg",
    "https://e3f49eaa46b57.cdn.sohucs.com/2025/11/19/16/20/MTAwMTE0XzE3NjM1NDA0NTA4NzU=.jpeg",
    "https://cdn.jsdelivr.net.cn/gh/xxloli/tc/gv92vzhnhd.jpeg",
    "https://s3plus.meituan.net/opapisdk/op_ticket_1_5677168484_1763540453843_qdqqd_omibwv.jpeg",
    "https://saas.chatbot.cn/download/minio/standard/2025-11-19/3f21e9b8f9644a80bd15528d273fe2d3.jpeg",
    "https://file.zhuyitai.com/feedback/202511/19/c837319e5ee110029e57ed151fc06313.jpeg",
    "https://intellcs.sinosafe.com.cn/immessage/api/v1/message/attachment/download?groupName=group1&authorization=EnAfMjUzaQVz&fileName=M00/00/A6/CgNDL2kdfeiAZ0R5AAFHeGB74iQ87.jpeg",
    "https://xiaoiwg.dongfeng-nissan.com.cn/aicc-workbench/res/download/default/temp/images/20251119/ae2ca18aa95504f46a76bb2fe6c9fb0d736eac10.jpeg",
    "https://file.zhuyitai.com/feedback/202511/19/a18076790a3cf54a4da7a149d8b298d5.jpeg",
    "https://chatbotcos.weixin.qq.com/chatbot/30-openaiassets_e7f60731bbcf7d6d4d45c79bab301100_469401763540490634.jpeg",
    "https://e3f49eaa46b57.cdn.sohucs.com/2025/11/19/16/21/MTAwMTE0XzE3NjM1NDA0OTE3MjY=.jpeg",
    "https://cdn.jsdelivr.net.cn/gh/xxloli/tc/z8trdvoxb3.jpeg",
    "https://e3f49eaa46b57.cdn.sohucs.com/2025/11/19/16/21/MTAwMTE0XzE3NjM1NDA0OTM4MTU=.jpeg",
    "https://www.yn12377.cn/jubao/upload/smjb/2025/11/19/655e66d2b3c442cea304c1289690cf29.jpeg",
    "https://cdncs.ykt.cbern.com.cn/v0.1/download?path=/zxx_feedback/qdqqd/1763540497194.png",
    "https://static.eeo.cn/upload/images/20251119/f6056b0a3ffa91645424.jpeg",
    "https://kycloud4.koyoo.cn/202511191fbfb20251119162142514.jpeg",
    "https://www.yn12377.cn/jubao/upload/smjb/2025/11/19/39ff185db0974e26936d767049000b36.jpeg",
    "https://e3f49eaa46b57.cdn.sohucs.com/2025/11/19/16/21/MTAwMTE0XzE3NjM1NDA1MDk5NTc=.jpeg",
    "https://kycloud4.koyoo.cn/20251119762c4202511191621514924.jpeg",
    "https://file.zhuyitai.com/feedback/202511/19/73b1e800f5f366af3db7ec20ed381f0a.jpeg",
    "https://xiaoiwg.dongfeng-nissan.com.cn/aicc-workbench/res/download/default/temp/images/20251119/e049913c1652148739fda8c877d950ed3d1ab23a.jpeg",
    "https://www.yn12377.cn/jubao/upload/smjb/2025/11/19/5ba043c7a51548b08a0757d6dd7e3b3b.jpeg",
    "https://xiaoiwg.dongfeng-nissan.com.cn/aicc-workbench/res/download/default/temp/images/20251119/458c79c0a4531733776190c446ae6b167ec4a831.png",
    "https://chatbotcos.weixin.qq.com/chatbot/30-openaiassets_5d90633a95084b1264fbf2ec805b7e86_469401763540558465.png",
    "https://zkaicc.huilan.com/aicc/api/aicc-file/miniofile/preViewPicture/aicc/qdqqd_1763540560805.png",
    "https://cdncs.ykt.cbern.com.cn/v0.1/download?path=/zxx_feedback/qdqqd/1763540562716.png",
    "https://file.zhuyitai.com/feedback/202511/19/b8c55ae194ab7327e881a6838279dd5e.png",
    "https://kycloud4.koyoo.cn/20251119a9856202511191622499688.jpeg",
    "https://intellcs.sinosafe.com.cn/immessage/api/v1/message/attachment/download?groupName=group1&authorization=EnAfMjUzaQVz&fileName=M00/00/A6/CgND1WkdfluAKFxPAALKKswoRJ491.jpeg",
    "https://zkaicc.huilan.com/aicc/api/aicc-file/miniofile/preViewPicture/aicc/qdqqd_1763540572176.jpeg",
    "https://kycloud4.koyoo.cn/2025111903ad4202511191622539817.jpeg",
    "https://file.zhuyitai.com/feedback/202511/19/9a80054b6abee8487b42c2d5301d7e67.jpeg",
    "https://kycloud4.koyoo.cn/2025111922e47202511191622572489.jpeg",
    "https://www.yn12377.cn/jubao/upload/smjb/2025/11/19/6e5c8641098945619d040fd1f6f60ad3.jpeg",
    "https://intellcs.sinosafe.com.cn/immessage/api/v1/message/attachment/download?groupName=group1&authorization=EnAfMjUzaQVz&fileName=M00/00/A6/CgNDimkdfmeAJvwtAAIOhTKc7oE17.jpeg",
    "https://intellcs.sinosafe.com.cn/immessage/api/v1/message/attachment/download?groupName=group1&authorization=EnAfMjUzaQVz&fileName=M00/00/A6/CgNDL2kdfmiALS9UAAJcBpxUfhg84.jpeg",
    "https://saas.chatbot.cn/download/minio/standard/2025-11-19/6bd6a32dacba4219bec80fdebcdf0509.jpeg",
    "https://saas.chatbot.cn/download/minio/standard/2025-11-19/b9d2e621cf3544c3a62b7b00a3824fa5.jpeg",
    "https://zkaicc.huilan.com/aicc/api/aicc-file/miniofile/preViewPicture/aicc/qdqqd_1763540586849.jpeg",
    "https://saas.chatbot.cn/download/minio/standard/2025-11-19/de8a4ffad6e44c7586784eebd434ac36.png",
    "https://www.yn12377.cn/jubao/upload/smjb/2025/11/19/473403f2a1a24b3592d76d1badca713a.png",
    "https://file.zhuyitai.com/feedback/202511/19/bbe67bbf57ac6029c50061ead8beddbd.png",
    "https://static.eeo.cn/upload/file/20251119/1763540591601160.png",
    "https://static.eeo.cn/upload/images/20251119/f32a8cf4e80405c71968.png",
    "https://cdncs.ykt.cbern.com.cn/v0.1/download?path=/zxx_feedback/qdqqd/1763540593466.png",
    "https://zkaicc.huilan.com/aicc/api/aicc-file/miniofile/preViewPicture/aicc/qdqqd_1763540594389.png",
    "https://saas.chatbot.cn/download/minio/standard/2025-11-19/1f1eee875288467486a10e534c3d5d0c.png",
    "https://static.eeo.cn/upload/file/20251119/1763540643321923.png",
    "https://cdn.jsdelivr.net.cn/gh/xxloli/tc/dnb3mpjvda.jpeg",
    "https://cdncs.ykt.cbern.com.cn/v0.1/download?path=/zxx_feedback/qdqqd/1763540854729.png",
    "https://file.zhuyitai.com/feedback/202511/19/06955ab0e43fbae23492e05ce38b5995.jpeg",
    "https://file.zhuyitai.com/feedback/202511/19/0922b1cc209355bf305eba903da4122e.jpeg",
    "https://zkaicc.huilan.com/aicc/api/aicc-file/miniofile/preViewPicture/aicc/qdqqd_1763540861414.jpeg",
    "https://intellcs.sinosafe.com.cn/immessage/api/v1/message/attachment/download?groupName=group1&authorization=EnAfMjUzaQVz&fileName=M00/00/A6/CgND1Wkdf36Aadj3AAG8nGP_Y2I58.jpeg",
    "https://static.eeo.cn/upload/images/20251119/810ba0f94c78c7868302.jpeg",
    "https://xiaoiwg.dongfeng-nissan.com.cn/aicc-workbench/res/download/default/temp/images/20251119/4d31cdbaddca48a70dfc70bf36dc5aa4850d2a2a.jpeg",
    "https://saas.chatbot.cn/download/minio/standard/2025-11-19/7d36be734fc44ece8f3421285de54446.jpeg",
    "https://xiaoiwg.dongfeng-nissan.com.cn/aicc-workbench/res/download/default/temp/images/20251119/1f37904f72658fca2e4e4b3f6115e7fe4b258ab5.jpeg",
    "https://static.eeo.cn/upload/images/20251119/d967fec651f6c23c7862.jpeg",
    "https://e3f49eaa46b57.cdn.sohucs.com/2025/11/19/16/27/MTAwMTE0XzE3NjM1NDA4NzM1Mjk=.jpeg",
    "https://cdncs.ykt.cbern.com.cn/v0.1/download?path=/zxx_feedback/qdqqd/1763540874243.png",
    "https://cdncs.ykt.cbern.com.cn/v0.1/download?path=/zxx_feedback/qdqqd/1763540875119.png",
    "https://file.zhuyitai.com/feedback/202511/19/8f7c103e1dace36bdef6da50b8af3538.jpeg"
];

// 2. 用于为文字头像生成随机背景色的函数
