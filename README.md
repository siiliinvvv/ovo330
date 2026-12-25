# EPhone

一个纯前端运行的「手机模拟器」网页应用：主屏小组件、聊天角色扮演、番茄小说（原生板块）、社交信息流（小红书）、邮件、记账、番茄钟等模块都装在这台「手机」里。所有数据存在浏览器本地，不需要后端。

## 快速开始

```bash
# 任选一种方式启动静态服务（必须用 http，不要直接双击 index.html）
python -m http.server 8080
# 或
npx serve .
```

打开 `http://127.0.0.1:8080/index.html`。

> 直接 `file://` 打开会因为浏览器对 `localStorage` / `IndexedDB` / `Service Worker` 的同源限制而部分功能失效，建议始终走本地服务。

## 目录结构

```
index.html            单页应用骨架（主屏 + 各功能屏）
style.css             主样式（含各模块历史样式）
white-base.css        纯白底色补丁
clarity-fix.css       文字/边框清晰度修正 + 悬浮栏实色化（消除顶栏穿透）
polish.css            界面细节补全（列表空态、顶栏文字按钮、顶栏骨架统一）
desktop.css           桌面端（≥900px）布局：铺满窗口、宽屏重排，手机端不生效
splash.css / .js      开屏动画
script.js             主逻辑（混淆打包，勿手改）
auto-refresh.js       Service Worker 更新检测（交互中不打断，改为提示刷新）
img-fallback.js       图片加载失败兜底（换成本地同风格图）
sw.js                 Service Worker：核心文件网络优先 + 静态资源缓存优先
manifest.json         PWA 清单

xhs/                  小红书模块
  xhs-app.css         样式（全部 #xhs-app 作用域隔离）
  xhs-bridge.js       适配层：状态/存储/AI 通道/弹窗
  xhs-core.js         业务逻辑：时间线、详情、热搜、私信、个人主页
  xhs-icon.svg        应用图标

fanqie-native.css     番茄小说原生板块样式（橙红配色，作用域 #fanqie-screen）
fanqie-native.js      番茄小说原生板块逻辑（自包含数据与交互，非 iframe）
st-facts.js           结构化事实卡记忆引擎（冲突消解/旧记忆迁移/fetch 注入）
st-facts-ui.js        结构化记忆管理界面（API 设置页「管理事实卡」入口）
st-facts.css          结构化记忆界面样式（作用域 #st-facts-screen / .stf-modal）
vendor/               本地化的第三方依赖（见下）
assets/               图标与演示图
  app-icons/          应用图标（主屏用）
  demo/               演示照片与头像（SVG，替换失效外链图床）
```

## 第三方依赖（全部本地化）

早期版本从 jsDelivr / cdnjs / unpkg / GitHub Pages 加载依赖，其中 **jsDelivr 在部分网络环境下不可达**，会导致图标字体、图片压缩、X 应用整块失效。现在统一放在 `vendor/`：

| 文件 | 用途 |
|---|---|
| `dexie.min.js` | IndexedDB 封装（聊天数据） |
| `pp.js` | X（推特）风格社交应用（第三方，混淆） |
| `html2canvas.min.js` / `jszip.min.js` | 导出、截图 |
| `tone.js` | 音乐/音效 |
| `mammoth.browser.min.js` | 导入 docx |
| `crypto-js.min.js` | 加密工具 |
| `browser-image-compression.js` | 上传图片压缩 |
| `streamsaver.js` | 大文件下载 |
| `echarts.min.js` / `pako.min.js` / `pinyin-pro.js` | 论坛图表、压缩、拼音 |
| `remixicon/` | 图标字体（woff2 本地，CSS 已改写指向本地） |
| `fontawesome/` | 论坛图标 |

升级依赖时替换 `vendor/` 内文件即可，`index.html` 只引用本地路径。

## 数据存储

| 数据 | 位置 |
|---|---|
| 小红书模块状态 | `localStorage['xhs_state_v1']` |
| 聊天 / 角色 / API 配置 | IndexedDB（Dexie，表 `chats` / `apiConfig`） |
| 其他应用设置 | `localStorage` 各命名空间 |

**AI 配置**：在「API 设置」里填写 `proxyUrl`、`apiKey`、`model`，写入 Dexie 的 `apiConfig` 表（`id: 'main'`）。小红书模块启动时会自动读取这份配置。

> 安全说明：`apiKey` 只保存在内存与 IndexedDB 中，**不会**被写进 `localStorage`（`xhs-bridge.js` 的 `storageSnapshot()` 会剔除）。早期版本曾把它明文复制到 localStorage，现已迁移并清除。

## 小红书模块说明

界面结构来自同系列的 OVOii 项目，数据层与 AI 层按 EPhone 的运行时重写：

- 页面容器为 `#xhs-app`，与主应用的 `.screen` 切换机制兼容；
- 样式全部加 `#xhs-app` 前缀，不会污染其他模块；
- 帖子/评论/热搜/私信内容由 AI 生成，生成结果落 localStorage；
- 匿名模式：发帖显示为「匿名用户」；角色自动发帖：停留在小红书页时每 5 分钟一条；
- 图片上传先经 `browser-image-compression` 压缩（头像 ≤480px、配图 ≤1280px），避免超出 localStorage 配额；真的写不下时会自动压缩/降级并提示，不再静默丢数据。

## 桌面端布局（desktop.css）

- 手机端（< 900px）：不加载任何桌面规则，保持原生 App 版式；
- 桌面端（≥ 900px）：**不再模拟手机外框**，应用铺满浏览器窗口；
  - 首页：资料卡固定在左栏（340px，滚动时 sticky），右侧是小组件 + 应用图标网格（`auto-fit` 自适应列数），第二屏的拍立得/小组件排成一条横向组件带；Dock 悬浮居中，内容区预留 152px 并做底部渐隐，不会压在 Dock 下面；
  - 小红书（≥ 1024px）：底部标签栏改为左侧竖向导航栏（76px），信息流按屏宽 2 列（≥1400px 三列）排成卡片网格，详情/私信正文限宽 760px 居中；
  - 消息界面 / QQ 主框架（≥ 1024px，`desktop.css` 第 5 节）：`#chat-list-bottom-nav` 从底部横排改为左侧竖导航（76px，与小红书同宽、带 SVG 图标），顶栏与 5 个 tab 内容从 rail 右侧铺满、内容再限宽 1080px 居中；手机端不受影响；
  - 番茄小说（桌面桥接 `fanqie-bridge.css` + `fanqie/css/14-embed-desktop.css`）：铺满整屏的独立界面（顶栏「返回 + 番茄小说」），不再是浮窗；内部 iframe 视口 ≥900px 时底部导航转左侧竖导航、榜单换行、发现区铺满；430px 手机视口下自动失效，移动版不变。改 `fanqie/` 内文件记得按惯例同步 `fanqie/sw.js` 的 `CACHE_VERSION` 与 `version.json`；
  - 其余应用：顶栏与主内容区统一限宽 900px 居中，底部固定条同步居中，避免被拉伸到整屏；
  - **应用面板**：页面铺浅灰底，900px 内容栏由 `background` 硬停渐变画出「灰 | 白 | 灰」+ 两条 1px 发丝线，顶栏是标题栏、底栏是页脚；夜间模式有对应深色配色。拍卖厅 / 狼人杀 / 全屏通话保持整幅出血（在 `desktop.css` 第 3 节的 `:not()` 名单里）；
- 想回滚成手机全屏：删掉 `index.html` 里 `desktop.css` 的 `<link>` 即可。

## 视觉约定

- 模块主色统一为 `--xhs-brand: #ff2442`（小红书红），点赞/收藏激活态、tab 下划线、开关、主按钮、私信发送气泡共用同一色值；
- 表单控件统一 `box-sizing: border-box`，避免 `width:100% + padding` 撑破弹窗；
- 空态统一为「圆形图标 + 标题 + 说明」的结构，由 `empty-state.js` 注入（容器变空自动出现、有内容自动消失）；新增列表页时在 `empty-state.js` 的 `MAP` 里加一行 `[选择器, 图标, 标题, 说明, 是否替换旧占位]` 即可，不要再各自写 `::before` 文案。商城 / 购物车另有 `polish.css` 里的纯 CSS 兜底（无 JS 时也能显示）；
- **覆盖在滚动内容之上的栏体一律用实色**：`clarity-fix.css` 为了让 iOS 文字不发虚，全局关掉了 `backdrop-filter`，半透明栏体失去毛玻璃后会变成「透明窗」，滚动内容以 10%~20% 不透明度透出来，看起来就是顶栏上的模糊鬼影。因此顶栏 / 输入栏 / 底部标签栏 / 贴纸面板 / 通知横幅统一给实色背景（夜间模式对应 `#191919` 一类深色实色）。新增浮层时请沿用这条规则。
- **顶栏骨架固定**（`polish.css` 第 4 节）：新增页面请直接复用 `.header` / `.qzone-header` / `.mail-header` 骨架，不要自己写 `padding` 或 `height`。标准坐标为——手机：高 93px、左右 20px、返回键左边缘 20px、标题中心 195px、右侧操作组右边缘 370px；桌面：高 62px、左右 28px、限宽 900px。标题必须是顶栏的第 2 个子元素（`.header > span:nth-child(2)` 才会被绝对居中）；左右两侧不放置按钮时用 `<span style="width:30px"></span>` 占位，不要留空。
- **顶栏有三种宿主，新增页面时先确认自己属于哪一种**：`.screen`（主应用页）、`.char-screen`（TA 的手机里的应用）、`.chat-list-view`（QQ 内的 消息 / 动态 / 回忆 / 收藏 / NPC 标签页）。三类的骨架规则都写在 `polish.css` 第 4 节，漏写一类就会出现「同一个返回键换个页面横跳 278px」。品牌型顶栏（支付宝 `.alipay-nav`、理财 `.fund-header-area`）不套 `.header`，但内部按钮坐标必须并入同一套基准，见第 5 节。
- **带品牌底色的顶栏要显式覆盖**：`clarity-fix.css` 的 `.header { background:#f7f7f7 !important }` 会把自定义底色（理财蓝、狼人杀深色、拍卖黑金）一起刷掉，导致白字压浅灰。新增主题顶栏时记得在 `polish.css` 里补一条同色 `!important` 覆盖。

## 已知限制

- `script.js` 为混淆产物，逻辑改动需在其源码工程进行；
- **番茄（同人论坛）的 `sw.js` 是缓存优先**：更新 `fanqie/` 下的文件时必须同时改两处 —— `fanqie/sw.js` 的 `CACHE_VERSION`（旧缓存自动清）和 `fanqie/index.html` 里的 `?v=` 查询串，否则用户会继续用旧缓存；
- `vendor/pp.js` 是第三方应用，内部仍有若干失效图床地址，由 `img-fallback.js` 兜底为本地占位图；
- 小红书模块未迁移 OVOii 的离线小剧场、情侣联动等深度玩法；
- 无 AI 生图能力，帖子只支持文字 + 用户上传图片。

## 变更记录

- **2026-12-10**：依赖全部本地化；修复图标字体、失效图片、`toast` 未定义、弹窗无遮罩、回复栏溢出、私信页头部重复、数字随机跳动、`apiKey` 落盘、IndexedDB 阻塞卡死、页面中途自动刷新；新增设备外框与图片兜底；清理 41 项备份/截图/死文件（移至同级 `03-330-清理备份-20261210`）。
- **2026-12-10（布局统一）**：外框改为等比缩放并放宽到 560×480；模块主色统一为 `--xhs-brand`（去掉残留的推特蓝 #1d9bf0 / #007aff）；表单控件改 `border-box`，修复设置弹窗输入框右侧被裁切；空态重做为统一结构。
- **2026-12-10（桌面端）**：移除手机外框（`frame.css`/`frame.js`），新增 `desktop.css`——首页宽屏重排、小红书左侧导航栏 + 多列卡片流、其余应用限宽居中；小红书顶部导航栏改为贴顶并覆盖安全区（`--xhs-nav-h`），修掉导航栏上方的灰色空隙。

- **2026-12-10（顶栏遮挡 + 全项目复查）**：
  - 修复顶栏「模糊遮挡」：`clarity-fix.css` 全局关闭 `backdrop-filter` 后，`rgba(247,247,247,0.8)` 的顶栏变成透明窗，聊天消息会以 20% 不透明度透出来。现在 `.header` / `.qzone-header` / `#chat-input-area` / `#chat-list-bottom-nav` / `.gr-header` / `.mail-header` / 贴纸面板 / 歌单面板 / 通知横幅全部改实色，夜间模式同步。
  - 桌面端顶栏收回刘海预留的 45px 上内边距（93px → 61px），顶栏上方不再有空带；聊天页消息区上内边距同步收紧到 84px。
  - 桌面端聊天页输入栏原本整宽 1440px、与 900px 顶栏错位，现统一收进 900px 内容栏；消息流同样限宽。
  - 修复搜索历史页日期选择器溢出 4px（`#keyword-search-input` 加 `min-width:0`）。
  - 修复壁纸页把 `linear-gradient(...)` 当图片地址请求产生的 404（`img-fallback.js` 拦截渐变赋值）。
  - 修复顶栏文字按钮被 30px 固定宽度挤成竖排（「清空」变两行），改为 `width:auto + min-width:30px + nowrap`。
  - 修复黑市拍卖顶栏标题与「新拍品 / 仓库」重叠。
  - 新增 `polish.css`：商城 / 购物车空态提示。

- **2026-12-10（顶栏骨架统一）**：
  - **统一坐标**：58 个顶栏原先各自定义高度（实测 77 / 85 / 88 / 92 / 93 / 98 / 99 / 101 / 107px 共 9 种），标题有的绝对居中、有的被 flex 挤偏（绿江偏左 23px、狼人杀直接贴左、购物车被 `position:static` 顶掉居中），右侧操作组右边缘在 370 / 375 之间摇摆。现在统一为：**顶栏高 93px（45 状态栏 + 48 内容）、左右内边距 20px、返回按钮左边缘 20px、标题中心 195px、右侧操作组右边缘 370px、内容垂直中心 61.5px**；桌面端（≥900px）对应 62px 高、28px 内边距、限宽 900px。
  - 标题去掉历史遗留的 `translateX(calc(-50% - 2px))` 视觉补偿，统一落在几何中心；`.gr-header` 标题改为绝对居中；`#cart-title` 补回 `position:absolute`（被别处改回 `static` 后只改 `left/transform` 会偏 38px）。
  - 狼人杀补上缺失的返回按钮（委托 `退出` 按钮，含二次确认），顶栏底色改回深色主题 `#2c2c2e`——原来被全局实色化刷成浅灰，白色标题对比度只有 1.07:1，几乎不可见。
  - 理财市场顶栏恢复品牌蓝 `#1677ff` + 白字（黑金主题 `#1a1a1a` + 金色），同样是被全局实色化刷成浅灰导致白字不可见。
  - 绿江夜间模式标题改回白色（`style.css` 尾部带 `!important` 的深墨绿把夜间白色顶掉了，对比度 1.8:1）。
  - 绿江阅读页两行标题（书名 + 章节）压到 31px 高，顶栏从 107px 回到 93px；聊天设置页恢复 15px 下内边距（原为 0，顶栏只有 77px）。

- **2026-12-10（顶栏覆盖补全：TA 的手机 + QQ 标签页 + 支付宝）**：
  - 上一轮只给 `.screen > .header` 写了骨架，**`.char-screen`（TA 的手机里的 QQ / 相册 / 浏览器 / 备忘录 / 日记 …）和 `.chat-list-view`（QQ 内的 消息 / 动态 / 回忆 / 收藏 / NPC）完全没被覆盖**：桌面端这两类顶栏铺满 1440px、高 93px、返回键在 20px，而 QQ 主界面是 900px / 62px / 298px —— 点一下「收藏」，同一颗返回键横跳 278px、栏体也高 31px。现在三类宿主共用同一套规则，手机 93px / 20px / 195px / 370px，桌面 62px / 28px / 900px 内容栏。
  - 这两类的标题同样带着 `translateX(-50% - 2px)` 的历史补偿，中心停在 193px，现已并回 195px。
  - `char-memo-detail-screen` 顶栏被 `padding-bottom:10px` 压到 88px，现回到 93px。
  - 桌面端「顶栏 900、紧跟着的内容条 1440」的断层一并修掉：TA 的手机各页内容、QQ 标签页内容、搜索聊天记录的搜索栏、理财市场的蓝色资产卡全部收进 900px 内容栏。
  - 支付宝顶栏（品牌蓝块 + `.alipay-nav`）实测返回 15px / 标题 185.5px / 「充值」右边缘 375px / 垂直中心 50px，与全站 20 / 195 / 370 / 61.5 全不一致；现在并入同一基准（桌面 298 / 720 / 1142 / 31），品牌蓝块仍保持整幅出血。
  - 验收口径：`.screen` + `.char-screen` + `.chat-list-view` 共 57 个顶栏 × 390 / 768 / 900 / 1280 / 1440 五档视口，全部落在同一坐标；半透明栏 0、横向溢出 0、JS 异常 0。

- **2026-12-10（番茄闪屏 / 底栏安全区 / 桌面面板 + 空态）**：
  - **番茄（同人论坛）打开闪屏**：根因是 `fanqie/sw.js` 对所有请求强制 `fetch(request, { cache:'no-store' })`。它注册在 `/fanqie/` 作用域，会抢在上层 `sw.js` 之前接管 iframe 内的全部请求，把上层对 `fanqie/` 的运行时缓存一并废掉 —— 每次打开都要重新下载 3.2MB 的样式/脚本/字体，浏览器只能逐块绘制，看起来就是连续闪屏。现在改为「HTML 与 version.json 网络优先、其余资源缓存优先」，缓存名带版本号（`fq-20261210`），并去掉 `index.html` 里的 `no-store` meta。
  - 同时给 `fanqie-bridge.js` 加了不透明加载遮罩：iframe 只创建一次、之后复用，首帧加载期间盖一层白底 + 转圈，`load` 后双帧再淡出；`shell` / `frame` 做图层提升（`translateZ(0)` + `isolation`），避免 iOS 在圆角裁剪的 iframe 上反复重绘。
  - **底栏按钮「太贴上侧」**：小红书底栏 `height:52px` 与 `padding-bottom:env(safe-area-inset-bottom)` 叠加，在 iPhone 上内容盒只剩 52−34=18px，五个图标被挤到栏体最上沿、下方空一整条。改为 `height:calc(52px + env(...))`，可用高度恒为 52px；`.xhs-content-view` 让出的高度同步从 `49px` 改成 `52px`（原来少让 3px，底栏上侧还有一条缝），`#newPostFab` 也补上安全区。用 CDP `Emulation.setSafeAreaInsetsOverride`（上 47 / 下 34）实测：栏高 52 → 86，图标垂直中心 785 与应有中心 784 差 1px。
  - **桌面端「不适配」**：应用页原来只是「手机版塞进 900px 竖条、居中浮在白纸上」——窗口两侧纯白、内容栏也是纯白，栏体没有边界；空数据的页面更是「一片白 + 一行灰字」。现在页面铺浅灰底（`#e9ebef`），900px 内容栏用**背景硬停渐变**在屏幕自身上切出「灰 | 白 | 灰」+ 两条 1px 发丝线（不用伪元素：`.screen` 是不透明层，透明化会让首页透出来，负 `z-index` 又会被屏幕底色挡住），顶栏成为标题栏、底栏成为页脚；夜间模式整套配色跟着翻深。拍卖厅 / 狼人杀 / 全屏通话保留整幅出血。
  - 新增 `empty-state.js`：给消息 / TA 的 QQ / 相册 / 邮箱 / 待办 / 角色 / 世界书 / 绿江书架 / 豆瓣 / 收藏 / 回忆 / NPC / 购物车配「圆形图标 + 标题 + 说明」，容器变空时自动插入、有内容自动移除；脚本原来写的那行裸 `<p style>` 占位会被替换掉，不会出现「旧提示 + 新空态」两份。
  - 顺带修掉：QQ 各标签页（收藏 `#f9f9f9` 等）与 `.char-screen` 自带的不透明底色会把面板盖掉；邮箱列表被 `style.css` 里 `!important` 的 `margin:0` 顶掉居中，桌面端贴在窗口左边。

- **2026-12-10（消息/论坛桌面适配 + 绿江下线）**：
  - 消息界面（QQ 主框架）桌面端由「900px 竖条 + 底部 5 标签」改为小红书式左竖导航：底栏移到左侧 76px rail（带 SVG 图标），顶栏与 5 个 tab 从 rail 右侧铺满、内容再限宽 1080px 居中；为避免特异性冲突，第 2/3 节底栏规则用 `:not(#chat-list-screen)` 排除消息界面。手机端（<1024px）保持原样。
  - 同人论坛桌面端不再以 430px 手机框浮在首页上：`fanqie-bridge.css` 把 shell 放大到近全屏面板，新增 `fanqie/css/14-embed-desktop.css` 在 iframe 视口 ≥900px 时做左侧竖导航 + 榜单换行 + 发现区三列；430px 视口自动失效、移动版不变。同步升级 `fanqie/sw.js` 的 `CACHE_VERSION`、CORE 列表与 `version.json`。
  - **绿江（Green River）功能下线**：删除 `index.html` 中的绿江页面块 / 弹窗 / 桌面图标入口，`style.css` 三处绿江样式、`polish.css` / `clarity-fix.css` / `desktop.css` / `empty-state.js` 中的绿江引用，`update-notice.html` 改为仅保留邮箱。新增 `gr-cleanup.js` 一次性清空 IndexedDB 的 `grAuthors` / `grStories`（不删 store，避免与混淆脚本的 DB 版本冲突）与相关 localStorage 键；`readingLibrary`（一起读书架）等共享数据不动。主 SW 升 v2.6.0。

- **2026-12-10（消息界面各 tab 桌面适配收尾）**：
  - **切 tab 后左竖导航消失**：移动端脚本切到「动态 / 回忆 / 收藏 / NPC」时会给底栏写内联 `display:none`（这些页在手机上是全屏、自带顶栏），桌面端却因此丢了 rail、只剩窄条。桌面区块追加 `#chat-list-screen > #chat-list-bottom-nav { display:flex !important }` 覆盖内联样式，5 个 tab 导航常驻。
  - **顶栏与内容错位**：4 个 tab 自带的 `.header` / `.qzone-header` 被 `polish.css` 锁在 900px 居中（left 308），而内容是 1080px（left 218），且与「消息」tab 的通栏顶栏不一致、切换时标题横向跳变。统一覆盖为 rail 右侧通栏（`max-width:none`、左右 margin 归零、padding 28px）。
  - **收藏搜索栏**：跟随内容区 1080px，不再用自带 900px。
  - **动态页封面**：横幅与 profile 头降到 140px，避免 390px 手机封面硬拉到 1080px。
  - 桌面 1440 五个 tab 全部 rail 常驻（left 0）、无横向溢出；手机 390 保持原底栏逻辑不受影响。主 SW 升 v2.6.1。

- **2026-12-10（铺满 + 动态头像固定 + 番茄小说独立界面，v2.7.0）**：
  - **消除桌面两侧空隙**：第 3 节「灰|白|灰」900px 白纸面板改为纯色铺满；新增第 6 节把全部内容栏 / 顶栏 / 底栏 / 分区标签 / 支付宝 / 邮箱 / char 子页 / X 社交页的 `max-width` 从 900/1080px 放宽到 `calc(100% - 56px)`（左右各留 28px）。消息界面顶栏是绝对定位（`left:76`），用 `#phone-screen #chat-list-screen > #main-chat-list-header`（3 ID）覆盖 `:not(#id)` 链，避免右端按钮被推出屏幕；收藏搜索栏对齐 rail 右侧 28px。手机端（<900px）全部不受影响。
  - **好友动态头像 / 背景不再随机变化**：根因是混淆脚本把 `qzone-avatar-img` / `qzone-banner-img` 的 src 指向失效外部图床（`files.catbox.moe`），加载失败后 `img-fallback.js` 按「头像/封面」挑本地兜底，改写时机随刷新变化 → 每次刷新换一张。现在在 `img-fallback.js` 里对这两个 id 做三层锁定：`.src` setter、`setAttribute('src')` 拦截、DOM 就绪后定时校正，一律固定为 `avatar-b.svg` / `photo-sea.svg`（即 HTML 默认图）。实测多次刷新 src 稳定、naturalWidth=150。
  - **同人论坛 → 番茄小说 + 独立界面**：全部文案改名；`fanqie-bridge.js/css` 由「430px 手机框 / 1320px 浮窗」改为铺满整屏的独立页面——遮罩改纯白实底、shell 100%×100%、顶栏「‹ 返回 + 番茄小说」（手机 93px / 桌面 62px），iframe 铺满剩余区域；关闭即返回 EPhone。子应用 `14-embed-desktop.css` 的 header-top 与 fq-real-home 去掉 1180/1240px 限宽一并铺满。防闪屏逻辑（iframe 复用 + 加载遮罩）保留。改 fanqie/ 文件已同步 `sw.js` CACHE_VERSION（`fq-20261210c`）、CSS `?v=` 与 `version.json`。
  - 验证：桌面 1440 / 手机 390 双视口零 JS 错误、无横向溢出；5 个 tab rail 常驻；番茄界面桌面 1440×900 / 手机 390×844 均全屏。主 SW 升 v2.7.0。

- **2026-12-10（底部栏重叠 + 桌面输入栏错位修复，v2.7.1）**：
  - **手机端番茄小说底部重叠**：根因是 `fanqie-bridge.js` 把全屏 overlay 追加到 `document.body`，而 overlay 用 `position:absolute; inset:0` 只覆盖「浏览器可视视口」；在移动端浏览器「可视视口高度 < `#phone-screen` 的 100vh」时，应用 Dock（设置 / CPhone / 小红书）会从 overlay 下方漏出来，与番茄自带底栏叠在一起。现在 overlay 挂到 `#phone-screen` 内，尺寸跟随应用的 100vh 容器，任何移动端高度都完整盖住底层界面（模拟 `phone-screen` 高 900 / 视口 844 时 overlay 同步为 900，Dock 不再露出）。
  - **桌面端聊天界面布局乱套**：第 6 节「铺满改造」把 `#chat-input-area`（及 mail/cart/shopping/product 底部条）从 `left:50% + max-width:900px` 改成 `left:28px + calc(100% - 56px)`，但第 3 节的 `transform: translateX(-50%)` 没清掉，整条被向左平移半个屏宽 —— 工具栏只剩左半截、发送按钮漂到屏幕中间、右侧大片空白。现在在第 6 节统一 `transform:none !important`，输入栏与工具栏恢复左右 28px 通栏、发送按钮回到右端。1440 视口 9 个界面审计无元素越界。主 SW 升 v2.7.1。

- **2026-12-10（小红书评论层级显示，v2.7.2）**：
  - 评论区由平铺改为「主评论 + 缩进回复」两层结构，参照小红书真实样式：主评论头像右侧显示昵称、`首评` 徽标、正文、`MM-DD 地区 · 回复 · 点赞`；回复整体缩进并带左侧连接线，作者回复显示红色 `作者` 徽标；默认只露出 1 条回复，下方 `展开 N 条回复` 可展开/收起（状态跨重绘保留）。标题从「最相关的回复」改为「共 N 条评论」+ 排序图标。
  - 数据模型：`comment.parentId` 标记父评论；生成评论时直接产出带 `replies` 的结构并摊平；点击「回复」会把新回复挂到顶层父评论（回复的回复不再向下无限缩进），点别人的回复时正文显示 `回复 @昵称`；AI 自动回复同样挂在同一层级。旧数据首次打开会一次性把第 2、3 条评论挂到第 1 条下面，立刻看到层级。
  - 样式在 `xhs/xhs-app.css` 内用 `#xhs-app` 作用域，手机 390 与桌面 1440（详情内容 760px 居中栏）均验证正常，无越界/重叠。资源版本 `xhs-app.css?v=20261210c`、`xhs-core.js?v=20261210c`，主 SW 升 v2.7.2。

- **2026-12-10（详情页铺满 + 私信商务合作，v2.7.3）**：
  - **帖子详情适配桌面宽屏**：`desktop.css` 去掉 `#xhsDetailContent` / `#xhsDMDetailContent` / `#trendDetailContent` 的 760px 居中限宽，改左右各 28px 铺满；底部回复栏 / 私信输入栏 / 商务快捷条同步改左右 28px（详情页本身没有左侧导航，不再从 rail 76px 起），消除「内容窄、底栏宽」的断层。手机端不受影响。
  - **私信新增商务联系 / 合作**：私信列表增加第三个 tab「商务合作」，顶部加公文包按钮新建合作会话；弹窗填写品牌、合作类型、预算、联系方式、补充说明，提交后自动生成带「商务合作邀约」模板的会话并打开；会话内显示商务资料卡、红色「商务」标签、专属副标题与三个快捷回复（报价明细 / 安排排期 / 留个邮箱），AI 回复会按「品牌商务」身份谈报价与排期。刷新商务列表会生成 3 条品牌邀约，且刷新好友/陌生人不会冲掉手动新建的商务会话。
  - 资源版本 `desktop.css?v=20261210m`、`xhs-app.css?v=20261210d`、`xhs-core.js?v=20261210d`，主 SW 升 v2.7.3；390 与 1440 双视口全流程验证通过。

- **2026-12-11（小红书个人页铺满 + 发布人主页 / 来源私信 + 全项目去空隙，v2.7.4）**：
  - **桌面小红书「我」页像首页一样铺满**：`desktop.css` 去掉 `#xhsMeView` 资料卡 860px 居中限宽，封面出血到左导航右侧整幅，资料区/tab 左右 28px，帖子列表改 2 列卡片网格（≥1400px 三列）；发布人主页 `#xhsCharacterProfileView` 同步。
  - **刷新出的帖子可点发布人**：时间线 / 详情页头像与昵称均可点进发布人主页，主页显示「来自帖子」提示、可按昵称筛出该发布人的全部帖子；手机/桌面均可。
  - **主页一键私信且带来源**：发布人主页右上角改私信按钮，已有会话复用、无会话自动新建；会话顶部加来源帖子卡（含发布人昵称、正文摘要、查看帖子入口），发出的消息带「来自帖子」标记，AI 回复提示词带 `【来信来源】`，对方会自然回应「从哪条帖子找来」。
  - **全项目两侧空隙复查**：`desktop.css` 第 6 节把顶栏/内容/底栏/分区条/支付宝/邮箱/消息 tab 从第 3 节的 28px 留白改为 100% 铺满（内边距仍 28px）；覆盖 `polish.css` 给 char 子页与 chat tab 顶栏写的 900px 居中；CPhone 选择手机页 / TA 的手机各应用页顶栏与内容全部贴边；新增第 7 节把 CPhone 首页组件行拉满整窗。消息界面顶栏排除在通用规则外，避免 100% 宽造成右端溢出。
  - 验证：Chrome 1280 桌面 + 390 手机双视口，全部 `.screen` 横向溢出 0、顶栏左右 margin 均为 0、XHS 个人页 left=76（左导航右缘）right=视口右缘；发布人点击 → 主页 → 私信 → 来源卡 / 来源标记全链路通过。资源版本 `desktop.css?v=20261211c`、`xhs-app.css?v=20261211a`、`xhs-core.js?v=20261211a`，主 SW 升 v2.7.4。

- **2026-12-11（好友动态头像/背景自定义 + 返回按钮对齐 + 番茄小说去加载与去重叠，v2.7.5）**：
  - **好友动态头像/背景可自定义更换**：`img-fallback.js` 原先对 `#qzone-avatar-img` / `#qzone-banner-img` 做了四层强制锁（src setter、setAttribute、定时 pin、pick 固定图），把用户上传的 data: 图片也覆盖回默认图，导致"无法更换"。移除 src/setAttribute 拦截与定时 pin，仅保留图片真正加载失败时的本地兜底；上传链路（script.js 写 `qzoneSettings.avatar/banner` → 保存 → `_0x575cba` 重渲染）现已正常，刷新后从设置恢复。
  - **消息界面返回按钮对齐**：`.qzone-header .back-btn` 原为自然宽度（箭头 x=104/手机 20），与 `.header .back-btn`（30px flex 居中，箭头 x=115/手机 31）差 11px。给前者补齐 `width:30px; display:flex; justify-content:center`，桌面/手机两视口箭头坐标完全一致。
  - **番茄小说去掉不必要加载**：`fanqie-bridge.css` 加 `#fanqie-board-veil{display:none!important}`，打开即见内容、不再转圈"正在打开…"（iframe 本就复用、只加载一次）。
  - **番茄小说内容错乱重叠**：`08-lovers.css` / `09-undercover.css` / `01-core.css` 用 ID 级 `display:block/flex!important`（特异性 1-1-0）覆盖了 `.page{display:none}`，使 lovers/一起听/卧底/账户等 12 个非番茄页面同时可见、互相叠加。在番茄 `index.html` 的 `fanqie-only-style` 加高特异性 `.page.page:not(#fanqieApp){display:none!important}`（1-2-0），只保留番茄本体；番茄内页切换都在 fanqieApp 内部，不受影响。
  - 缓存版本：`style.css?v=20261211d`（原裸引用）、`img-fallback.js?v=20261211a`、`fanqie-bridge.css/js?v=20261211a`，番茄内部资源统一 `20261211a` + version.json `20261211.1030`，主 SW v2.7.5、番茄 SW `fq-20261211a`。
  - 验证：Chrome 1440 桌面 + 390 手机双视口，返回按钮箭头坐标一致；头像/背景模拟上传后 src 为 data: 且无 fallback 标记；番茄可见页仅 `fanqieApp`、遮罩 display:none；iframe 开关两次仍只加载 1 次。

- **2026-12-11（消息界面按角色分组 + 小红书移动端顶部/底栏修复，v2.7.6）**：
  - **消息界面「按角色分组」切换**：新增独立脚本 `chat-group.js`（不改混淆的 script.js 核心），在消息列表顶部注入「按群聊 / 全部 / 按角色」三档切换，状态存 localStorage `ovoii_chat_group_mode`。「按角色」读取 IndexedDB 的 `npcs`（associatedWith→角色名、npcGroupId）与 `npcGroups`，按会话角色名匹配 NPC 分组归类（未命中则角色自身单独成组），用**移动 DOM 节点**方式插入可折叠 `.chat-group-container`（复用原生分组样式），完整保留原点击事件；「全部」平铺、「按群聊」还原原生渲染（含内建群聊分组）。用 MutationObserver 监听脚本重渲染后自动重新应用；`isApplying` 标志避免自触发递归。
  - **小红书移动端顶部搜索框被遮挡**：状态栏（`#status-bar`，高 40px、z-index:100）盖在 `#xhsSearchView` / `#xhsMeView` / `#xhsNotificationsView`（被强制 top:0）顶部，其中 `.trends-header` 是 sticky top:0、z:10，搜索框落在 8–50px 区间被状态栏遮住，表现为「顶部搜索框太上移看不到」。在状态栏可见时把这三个视图 `top:40px`，header 随之落到状态栏下方完整可见。
  - **小红书移动端底栏图标过小**：移动视口下 `<i>` 图标只继承默认 16px（22px 规则只在桌面 @media 内生效）；在 `@media (max-width:1023px)` 下统一 `font-size:24px`（svg 也 24px），底栏高降到 50px+安全区，「栏大按钮小」观感纠正，桌面端不受影响。
  - 验证：Chrome 注入 4 条会话（家人组林黛玉/薛宝钗、同事组老板、路人甲独立组）三档切换 + 折叠 + 点击打开聊天全通过，无 JS 错误；XHS 移动视口实测状态栏 0–40、搜索框 48–90 可见、图标 24px。资源 `xhs-app.css?v=20261211b`、`chat-group.js?v=20261211b`，主 SW v2.7.6。

- **2026-12-11（分组按钮条 + 底栏变矮 + 世界事件 + 首屏/番茄去加载，v2.7.8）**：
  - **消息分组改为贴合式按钮条**：`chat-group.js` 把顶栏内的下拉框改为独立按钮条（「按群聊 / 全部 / 按角色」），用 absolute 定位紧贴顶栏下沿（移动 93px / 桌面 62px），按钮条底 133px；`#chat-list` padding-top 相应加到 138px（桌面 112px）让第一条消息不被压住，按钮条不占 flowing 高度。选中态用主色高亮，点击切换分组逻辑不变。
  - **小红书底栏整栏变矮 + 按钮贴底**：按用户确认的「整栏变矮 + 按钮贴底」方案，移动端底栏高度从 50px 收到 32px（上边界下移约 0.5cm），`justify-content:flex-end` 让按钮贴紧底边随之下移，图标 26→22px、文字 10px 适配更矮的栏。顶部栏搜索页与主页已对齐并下移 0.2cm（`top: calc(40+52+0.2cm)`，实测 t=100）保持不变。
  - **小红书侧边栏「世界事件运转」开关**：（v2.7.7 已完成，本次随 v2.7.8 一并发布）`#xhsWorldEventToggle` + `toggleWorldEventEngine()`，开启后每隔一段时间由 AI 自动生成一条「世界事件」帖子（带 `isWorldEvent` 标记的橙色描边卡），开启时立即推进一条；状态存 `S().settings.worldEvent`。
  - **消除首屏「先旧后新」闪现**：`auto-refresh.js` 移除 controllerchange 时的自动 `location.reload()`（这是新 SW 接管时先渲染旧 DOM 再整页刷新的元凶）。SW 已对 index.html / 全部 CSS/JS 网络优先，下次打开自然是新版，无需 reload；仅用户已交互时显示温和的「有新版本」药丸。实测 5 秒内导航次数从 2 降为 1。
  - **番茄小说「打开即显示、去多余加载」**：① `fanqie-bridge.js` 在 app 空闲时后台预创建 iframe（`prewarm`），点开时内容已就绪直接显示，去掉「白屏/转圈 → 内容」等待；② `fanqie/index.html` 移除版本变化时的 `hardReloadWithCacheBust()` 整页 replace（改为静默记录版本），去掉 60s 定时探测；③ 主 app 与番茄的 Google Fonts stylesheet 改 `media="print" onload="this.media='all'"` 异步加载，不再阻塞首屏；④ veil 早已 `display:none!important`。
  - 验证：Chrome 390 视口四项全过——分组按钮条贴顶栏、底栏上边界 812/h32/图标 22px、顶栏对齐下移、世界事件按钮在位、番茄 iframe 后台预加载已 loaded、5s 导航仅 1 次、零 JS 错误。资源 `xhs-app.css?v=20261211d`、`chat-group.js?v=20261211d`、`auto-refresh.js?v=20261211b`、`fanqie-bridge.js/css?v=20261211b`，主 SW v2.7.8、番茄 SW `fq-20261211b`、version.json `20261211.1430`。

- **2026-12-11（主屏长按拖拽移动 App + 小红书搜索顶栏下边缘对齐 + 消息界面微信式改版，v2.7.9）**：
  - **主屏 App 长按拖拽移动**：新增独立脚本 `home-drag.js`，作用域 `#home-screen` 内的 `.desktop-app-icon` / `.small-widget`。指针按下 420ms 判定长按 → 进入拖拽态（原图标半透明 + 幽灵图标跟随指针 + 轻震动），拖动中按指针与目标的相对位置实时 `insertBefore` 交换；松手落位并把每个容器的图标顺序写入 `localStorage['ovoii_home_icon_order_v1']`，刷新后 `restore()` 按保存顺序还原。短按仍走原生 `onclick` 打开 App；拖拽结束设 600ms click 抑制窗，避免落位瞬间的误触打开。桌面/移动、触摸/鼠标通用。
  - **小红书搜索页顶部栏以下边缘对齐主页**：主页顶部栏 `.trends-tabs`（关注/推荐/八卦）高 53px、下边缘 152.5px；搜索页顶部栏 `.trends-header`（搜索框）高 59px、此前同 top 99.5px 导致下边缘 158.5px，差 6px。`xhs-app.css` 在状态栏可见时给 `#xhsSearchView` 单独加 `-6px` 的 top 修正，使搜索框下边缘同样落在 152.5px（以顶部栏最下边为准），搜索框整体上移、内容从 152.5px 开始，与主页 tab 栏齐平。
  - **消息界面微信式改版**：重写 `chat-group.js`（v2），不碰混淆的 `script.js`。顶栏标题「消息」改「聊天」，右上保留创建群聊图标并把「+」换成加好友人形图标；`#messages-view` 顶部注入三块微信式区块：① 横向「故事/联系人」头像栏（会话头像优先、无则用 NPC 资料，点按进入对应会话或加好友），② 搜索框「搜索好友 / 群聊」（实时按昵称/消息过滤会话，分组容器空则隐藏），③ 标签「好友 / 群聊 / 自定义分组」——分别映射到平铺(all) / 原生群聊(none) / NPC 分组(role)，默认「好友」，状态仍存 `ovoii_chat_group_mode`。底栏改为 4 图标悬浮胶囊（消息/动态/回忆/NPC），「收藏」合并到「回忆」图标右上角红色「收藏」子入口点击直达；桌面端仍为左侧竖导航。
  - 验证：Chrome 390 视口——长按拖拽后顺序变 世界书/外观设置/渲染器/QQ/番茄小说 且 localStorage 落盘、刷新还原一致、短按 QQ 正常进聊天、拖拽后误触被抑制；搜索页 `searchHeader.bottom=152.5` == 主页 `homeTabs.bottom=152.5`；消息界面标题/故事栏/搜索框/三标签/4 图标胶囊均在位，三档切换 + 折叠 + 点击会话 + 搜索过滤全通过，零 JS 错误。资源 `xhs-app.css?v=20261211e`、`chat-group.js?v=20261211e`、`home-drag.js?v=20261211a`，主 SW v2.7.9。

- **2026-12-11（消息界面最近 5 个角色 + 分组切换修正，v2.8.0）**：
  - **顶部头像栏只显示最近聊天的 5 个角色**：原实现从 `#chat-list` 抓会话、最多取 12 个，列表为空时还会退化成「全部 NPC 头像」。现改为直接读 IndexedDB `chats` 的最近一条消息时间（`history[].timestamp`）排序，只取非群聊的前 5 个角色；头像按 `npcs.avatar` → `settings.avatar/aiAvatar` → 群成员头像 逐级取值（不再出现统一远程默认图）；没有会话时退回列表前 5 条。返回聊天列表、发送消息、页面重新可见时都会自动刷新。
  - **头像点击打不开会话**：原生「打开聊天」的监听挂在会话项的 `.info` 上（点整行无效），顶部头像点击原先调 `item.click()` 无效。改为点 `.info`，实测可正常进入对应聊天。
  - **「群聊」标签点了没反应**：原「群聊」映射到「还原原生渲染」，而原生按群分组只在 `chat.groupId` 命中 `npcGroups` 时才出现分组头，实际数据里几乎不触发，表现为三个标签切换后列表毫无变化。现在「群聊」= 只显示群聊会话（`isGroup`），无群聊时显示「还没有群聊会话」；非群聊会话只隐藏不移除，切换回来不会丢数据。
  - **「自定义分组」每个未知会话单独成组**：原逻辑 `key = 分组名 || 会话名`，未归类会话会各自生成一个只有 1 条的组。改为统一归入「未分组」；分组匹配同时支持 `chat.groupId` 与角色自身的 `npcGroupId`，并按角色 id/名称双重匹配，折叠状态写入 `localStorage['ovoii_chat_group_collapsed']`。
  - **切换分组后顺序错乱**：原「好友」视图按当前 DOM 顺序重排，从自定义分组切回来会变成分组顺序（不再是最新聊天在前的）。现在会话顺序统一由 `chats` 的最近消息时间决定（置顶优先），三档视图共用同一排序，来回切换始终保持「最新聊天在最上面」。
  - 验证：Chrome 390 手机 + 1440 桌面双视口，注入 7 个角色 + 1 个群聊（家人组 4 人 / 同事组 1 人 / 未分组 3 条）——顶部头像正好 5 个且为最近聊天顺序、点开进入对应会话；好友 8 条按时间倒序、群聊仅 1 条、自定义分组 家人(4)/同事(1)/未分组(3) 且可折叠；三档来回切换顺序稳定、搜索过滤正常、零 JS 错误。资源 `chat-group.js?v=20261211f`，主 SW v2.8.0。

- **2026-12-11（消息界面固定头部 + 回忆并入收藏 + 主屏拖拽不再带动翻页，v2.8.1）**：
  - **消息界面只滚列表**：顶栏（`#main-chat-list-header`）本就在滚动区外；真正跟着滚的是注入的 `#chat-ui-header`（最近聊天头像栏 / 搜索框 / 好友·群聊·自定义分组 三标签），它原先躺在 `#messages-view` 的滚动内容里。现改为 `position:sticky; top:0; z-index:6`，滚动时这三块钉在原位、只有下面的会话列表上下移动；滚动容器仍是 `#messages-view`，原生「加载更早的会话」分页、切换分组后的 `scrollTop` 还原都不受影响。另加 `overscroll-behavior-y:contain` 避免滚动链带动整页。
  - **删除「回忆」板块，只留「收藏」**：`index.html` 移除了「回忆」的入口（底栏 nav-item 隐藏）；`#memories-view` 整块 `display:none`，节点保留为空壳——混淆的 `script.js` 会 `Object.values({...memories-view}).forEach(el=>el.classList.remove('active'))` 且 `memories-list` 无空值保护，直接删节点会在初始化时抛 `Cannot read properties of null`，进而中断后续所有事件绑定（实测删掉后主屏翻页等一串功能全失效）。底栏由「4 图标 + 收藏小角标」改为真正的 4 个独立入口：消息 / 动态 / 收藏 / NPC，收藏用书签图标、直接切到收藏视图；隐藏规则用 `#chat-list-screen > #chat-list-bottom-nav .nav-item[data-view="memories-view"]`（比 `desktop.css` 的 rail 规则多一个属性选择器）才压得住桌面端。
  - **长按拖拽 App 时主屏不再跟着平移**：原生翻页手势绑在 `#home-screen-pages-container` 的 `pointerdown`/`touchstart` 上，长按图标时手指一横移，整块 `#home-screen-pages` 就被 `translateX` 带着走，图标根本拖不动（实测拖 QQ 时页面位移 -140px 并直接翻到第二屏）。`home-drag.js` 改为在 `#home-screen` 冒泡链**前**（捕获阶段）接手图标上的按下事件并 `stopPropagation`，原生翻页彻底不启动；同时把图标 `touch-action` 改成 `none`，否则浏览器会把横向移动判成滚动、提前 `pointercancel`。
  - **可以跨屏拖拽**：长按后拖到屏幕左/右边缘停约 0.48s，脚本自己把 `#home-screen-pages` 切到另一屏（同步分页圆点），松手即落在那一屏的容器里；图标插入不再限制「同一个父容器」，落位后把所有被改动容器的顺序一起写回 `localStorage`。图标上起手横滑仍可翻页（超过 30px 且横向占优即触发），竖向移动不触发。
  - 验证：Chrome 390 手机 + 1440 桌面双视口。消息界面滚动 260px 后 `#chat-ui-header` 的 `top` 始终 0、会话首条从 283 上移到 23；三档切换与分组折叠正常、收藏入口直达收藏页、`#memories-view` 恒为隐藏、零 JS 错误。主屏轻点图标仍正常打开 App；空白处横滑仍是原生跟手（中途 `translateX(calc(0% - 108px))`）；长按拖拽期间 `#home-screen-pages` 的 transform 始终 `translateX(0%)`；拖 QQ 到「外观设置」位置后顺序变为 世界书/QQ/外观设置/渲染器、刷新保持；把图标拖到右边缘停留后翻到第二屏并落进左侧 App 网格。资源 `chat-group.js?v=20261211h`、`home-drag.js?v=20261211c`，主 SW v2.8.1。

- **2026-12-11（切页闪烁治理 + 群聊移出好友分组 + 世界运转重做，v2.8.2）**：
  - **进消息页时整页上移 90px（"闪一下"的真凶）**：`#chat-ui-header` 里的「最近聊天」头像栏是异步读 IndexedDB 之后才画的，第一帧只有 0 个头像、行高塌陷，头像到位后又把下面的搜索框 / 三标签整体顶下去。用 CDP 逐帧采样实测：进入消息页时 `#chat-list` 的 `top` 从 273 跳到 183、再跳回 273，`header.offsetHeight` 在 205 / 273 / 183 之间来回。三处修掉：① 头像栏固定预留 `min-height:90px`，空的时候只用 `visibility:hidden` 藏内容、不收起行（原来写了 `display:none`，把预留高度一起干掉了）；② 进页面先用 `localStorage` 里的上次头像、再退回已渲染的会话行，同步填上第一帧，不等数据库；③ `loadMeta` 读到空结果时只缓存 1.5s（原来缓存 4s，会把"没读到的空表"当结果用，头像栏被清空一次）。
  - **切换分组会闪一下**：`applyMode` 原来是「先清空列表 → 逐个 append → 60ms 后才由 `applySearch` 把不该出现的会话关掉」，中间那一瞬所有会话（含群聊）都可见；重建期间 `#messages-view` 的滚动高度归零，还会带一次位置跳变。现在改成文档碎片一次替换、`display` 在 append 的同一次任务里就写好，并在结构没变化（同模式下顺序一致）时直接跳过重建。布局抖动（CLS）实测：切「群聊」0.0115 → 0、切「自定义分组」0.1511 → 0、切回「好友」0 → 0、二次进入消息页 0。
  - **群聊不再算「好友」**：「好友」页只列单聊，群聊会话只隐藏不移除（切回来不丢数据），没有单聊时提示「还没有好友会话」；「自定义分组」里群聊统一收进独立的「群聊」分组，不再按 `groupId` 混进某个角色组。实测注入 5 个角色 + 1 个群聊：好友页可见 5 条且群聊 `offsetParent === null`；自定义分组为 家人(3) / 同事(1) / 群聊(1) / 未分组(1)。
  - **小红书时间线不再整屏重绘**：`renderTimeline` 原来每次 `renderTimeline(true)` 都 `innerHTML = ''` 全量重建，世界每推进一次、发一条帖都会闪一下并把滚动位置丢掉。改为按 `data-post-id` 做增量：复用已有卡片、只补新增 / 删过期，顺序用「依次 appendChild 到末尾」对齐（同一任务内完成，只重排一次）；复用卡片顺手刷新点赞 / 评论数字，签名不变则完全不动 DOM。
  - **世界事件运转重做（真实感优先）**：原来只是每 2 分钟让 AI 随机写一句「刚发生的事」，事件之间没有关系、热度不变、帖子与热点无关。现在是一套小型舆论模拟：
    - **热点孵化**：按世界观（名称 + 角色 + 规则）取材，覆盖现实信息流的常见类型——突发社会 / 民生 / 消费维权 / 娱乐八卦 / 科技 / 校园职场 / 影视综艺 / 体育；每条带 `scope`（影响面，决定热度天花板）与初始热度；连续两条不重复同一分类，标题撞车自动换。
    - **生命周期**：爆料 → 发酵 → 峰值 → 回落 → 收尾。突发类起量快掉得也快，民生类热度中等但拖得久（`life` 按分类和影响面计算），娱乐类爆得快凉得也快。
    - **演变动力**：现场补充 / 涉事方回应 / 官方通报 / 反转辟谣 / 梗化 / 余波。通报、反转、梗化、余波各只会出现一次（避免"连发四个通报"），反转会把热度顶回去并重回发酵。
    - **讨论是概率事件**：热度越高越可能有人发帖，峰值阶段一次 2~3 条；立场从围观 / 共情 / 质疑 / 理性 / 玩梗 / 当事人 / 本地人 / 行业内里分散抽取，作者优先用已选角色，不够才编网友昵称。
    - **热搜榜由存活热点驱动**：按热度排序，标注 新 / 热 / 沸 / 爆 / 落，热点出现关键进展时冒出衍生词条；点进词条不再是「现场瞎编 4 条」，而是这条事自己的**演变时间线**（每步带类型与时间）+ 围绕它的帖子，可单独「生成讨论」。
    - **离线也在走**：关掉页面后再次打开，按离线时长补齐热度衰减（只算衰减，不花 AI 调用），再同步榜单。
    - AI 不可用时全套有本地兜底（现实新闻节奏的模板 + 立场模板），不会出现空白世界；侧栏新增「推进一次」「清空世界热点」。
  - 验证：本地 http 服务 + Chrome（390×932 / 2×）注入「南城旧区」世界观 + 4 个角色 + 1 条规则，连推 8 步——热点 2~4 条并存、阶段从 突发 走到 峰值 / 回落、单条事件的进展序列为「爆料 → 回应 → 现场 → 通报 → 反转 → 梗化」不重复；热搜 5~12 条按热度倒序、标签 新/热/沸/落 正确；详情页渲染事件卡（分类 / 阶段 / 热度条）+ 6~7 步时间线 + 相关帖子；全流程零 JS 错误。资源 `chat-group.js?v=20261211j`、`xhs-core.js?v=20261211f`、`xhs-app.css?v=20261211f`，主 SW 升 v2.8.2。

- **2026-12-11（主屏拖拽修复 + 搜索页去搜索框，v2.8.3）**：
  - **主屏长按拖拽彻底失效的真凶**：用 CDP 真实事件链复现——按下图标后移动，浏览器先抛 `dragstart`（原生「拖拽图片」），随即 `pointercancel` 掐断指针序列，脚本收到的 `pointerup` 变成取消，幽灵图标被立刻回收，图标一步都挪不动。桌面端（鼠标）100% 复现，手机上长按图片弹出的系统菜单同理。三处修掉：① 图标里的 `<img>` 加 `pointer-events:none` + `-webkit-user-drag:none`，桌面端不再触发原生图片拖拽（不会再出现半透明缩略图跟着鼠标跑）；② `#home-screen` 捕获阶段拦掉 `dragstart` / `contextmenu` / `selectstart`；③ `-webkit-touch-callout:none` 关掉长按图片的系统菜单。
  - 顺带补了两处健壮性：图标统一 `draggable="false"`；长按判定改为「按够 420ms 且位移仍在阈值内就进入拖拽」，不再单纯依赖 `setTimeout`（定时器被浏览器节流/被手抖清掉时也能拖）。
  - **踩到自己挖的坑**：一开始把 `ICON_SEL + ' img{...}'` 直接拼字符串，`ICON_SEL` 里的逗号把规则拆成「`.desktop-app-icon` 应用全部声明 + `.small-widget img`」，结果整排图标被 `pointer-events:none` 变成不可点。已改成单独一份 `ICON_IMG_SEL`。
  - 验证（390×932 / 2×，真实触摸 + 真实鼠标各跑一遍）：轻点图标仍正常打开 App（→ `chat-list-screen`）；长按 600ms 出现幽灵图标 + 顶部提示；拖到第 4 格顺序变为 world-book/wallpaper/renderer/qq 并落盘；拖到右边缘停留 ~700ms 自动翻到第 2 屏（`translateX -379px`、分页点第 2 个 active），松手后图标进入 `left-column-stack` 并写入 `ovoii_home_icon_order_v1`；全程无 `pointercancel`、无 JS 异常。
  - **小红书搜索页删除搜索框、顶部与主页对齐**：原来搜索页有一条自己的 `.trends-header`（头像 + 搜索框 + 刷新，高 59px），压在导航栏下方，导致分类标签比主页低 7px、顶部还多一截搜索栏。现在整条 header 删除，搜索页与主页**共用同一条 `#xhsTopNavBar`**（`switchXhsTab` 里把 `search` 和 `home` 一起当导航栏页），两页的 `.trends-tabs` 都从导航栏下沿起算。
  - 搜索页的 `sticky top:57px`（给搜索框让位的历史遗留）改回 `0`；`#xhsSearchView` 从「top:0 的特例」回归普通内容视图；v2.7.9 那条 `-6px` 补偿规则删除。
  - **刷新热搜的能力没丢**：导航栏右侧的刷新按钮改为分流 `xhsTopRefresh()`——在搜索页刷热搜榜，其它页刷时间线；`refreshTrends` 的按钮 id 兼容新的 `refreshXhsBtn`。
  - 验证：状态栏隐藏/可见两种情况下，主页与搜索页的 nav 均为 0–52（可见时 0–92），`.trends-tabs` 均为 52–105（可见时 99.5–152.5），**像素级一致**；搜索页已无 `input`；1420/1440 桌面视口同样一致。注入 6 条世界观热点后，搜索页热搜 4 条正常渲染、点进详情为 6 步时间线 + 7 条相关帖子；6 个 tab 来回切换零异常；刷新按钮在搜索页走 `刷新热搜`、在主页走 `刷新时间线`（用无 AI 配置时的报错文案区分验证）。
  - 资源 `home-drag.js?v=20261211d`、`xhs-core.js?v=20261211g`、`xhs-app.css?v=20261211g`，SW 升 v2.8.3。

- **2026-12-11（详情页顶部修复 + 事件时间线重做 + 世界间隔可配置 + 双端复查，v2.8.4）**：
  - **小红书热点详情顶部不再重叠**：`.nav-title` 原先按整条 `nav-bar`（含 40px 状态栏安全区）的 50% 居中，标题正好压到状态栏文字上；`#trendDetailContent` 又被内联 `padding-top:74px` 限制，卡片顶边钻进导航栏下沿。现在标题只在自己的 52px 内容区（安全区下沿到导航栏底）居中；详情内容统一让出「安全区 + 导航栏 + 10px」，卡片顶边 112px、导航栏底 92px，留出 10px 呼吸位。`#xhsDetailContent` / `#xhsDMDetailContent` 同步修正。
  - **事件进展重做为清晰的时间线**：原来最新进展在最上面、倒序排列，节点之间只有虚线分隔，竖线几乎看不见。现在改为**从早到晚正序**：左侧一条 3px 渐变竖线贯穿所有节点，按类型着色（爆料红 / 现场蓝 / 回应橙 / 通报紫 / 反转绿 / 梗化粉 / 余波灰），每个节点有绝对时间 + 相对位置，最后一步标「最新」；末尾自动补一个终止节点——还在发酵是橙色「暂无下文」，已结束是绿色「已收尾」，并说明是「没有等到最终说法」还是「讨论停止」。
  - **事件脉络总结**：详情页新增 `事件脉络` 卡，自动汇总「从哪句话开始 → 经历哪几步 → 最新一步是什么 → 现在有没有下文」，并显示开始时间、持续时长、节点数。没有下文的热点会明确写「事情暂时停在这里，还没有最终结果」，不会假装已经结束。
  - **世界事件自动刷新间隔可配置**：侧栏新增「自动刷新间隔」下拉（30 秒 / 1 分钟 / 2 分钟 / 5 分钟 / 10 分钟 / 15 分钟），存 `settings.worldIntervalSec`，切换即时重设定时器；离线补齐与热搜同步也按该间隔计算。默认仍是 2 分钟。
  - **世界事件档案**：侧栏新增「世界事件档案」，列出所有热点（含已收尾 / 没下文），显示状态、起止时间、持续时长和脉络摘要；点任意一条直接回到该事件的完整时间线，解决热点下榜后无法回看的问题。
  - **删除主屏长按拖拽**：移除 `home-drag.js` 脚本、SW 预缓存 / 网络优先条目和入口引用，主屏恢复原生点按与翻页。
  - **番茄小说移到邮箱旁边、黑市下方**：从首页第一屏 `#desktop-app-container` 移到第二屏 `.left-app-grid` 的黑市之后、邮箱之前，网格顺序为 支付宝 / 黑市 / 番茄小说 / 邮箱；移动端与桌面端一致。
  - **切页旧画面残留治理**：`.screen` 原来带 0.3s opacity + visibility 过渡，旧页面在 class 移除后仍会淡出 300ms，新页面同时从 0 淡入，两层叠加就会被看成「之前的页面又出现了」。现在非 active 屏幕立即 `visibility:hidden; opacity:0`，active 屏幕立即显示，切页不再保留上一页画面；小红书内部 `.page` 滑动不受影响。
  - 验证：390 手机 + 1440 桌面双视口——标题位于安全区下方、卡片顶 112 / 导航底 92、时间线竖线 3px、5 个节点 + 「暂无下文」终止节点、已收尾状态切为「已收尾」；世界间隔 120 → 30 切换生效；主屏第一屏 4 个 App、第二屏网格 支付宝/黑市/番茄小说/邮箱 且番茄与邮箱同一行、在黑市下方；`window.homeDrag` 不存在；切页后可见 screen 只有目标页；双端零 JS 错误。
  - 资源 `style.css?v=20261211v284`、`xhs-app.css?v=20261211v284`、`xhs-core.js?v=20261211v284`、`xhs-bridge.js?v=20261211v284`，SW 升 v2.8.4；`home-drag.js` 已删除。

- **2026-12-11（详情页长标题不再压返回键，v2.8.5）**：
  - **长标题被裁 + 压住返回键**：v2.8.4 把 `.nav-title` 改成 `display:flex` 做垂直居中，文字因此成了「不可收缩的 flex 项」，`text-overflow:ellipsis` 失效——标题一长就横向撑出容器，被 `overflow:hidden` 硬切，两端正好切掉，视觉上就是标题压住左边的返回箭头、右边也被吃掉。
  - **改回 block + line-height 居中**：垂直居中改由 `line-height: var(--xhs-nav-h)` 完成，省略号交还给 `overflow:hidden / text-overflow:ellipsis`；同时把宽度固定为 `calc(100% - 132px)`，左右各留 66px 给返回键和右侧按钮。
  - 验证：390 手机视口下，超长标题（30 字）标题盒 66–324（258px），`scrollWidth 486 > clientWidth 258` 正常出省略号，返回键 8–52 与标题零重叠；短标题自适应收缩居中；桌面视口同样零重叠、零 JS 错误。
  - 资源 `xhs-app.css?v=20261211v285`，SW 升 v2.8.5。
  - **顺带修掉「开屏遮罩关不掉」的真因**：线上复测发现 `#loadingOverlay` 在 100 秒后仍是 `display:flex`。因果链是——`<head>` 里 2.4s 硬超时先触发，把 `ovoiiSplashDismissed` 置为 true，但此刻慢网下 `body` 还没解析出来，`#splash` / `#loadingOverlay` 都取不到，于是什么也没发生；等 `splash.js` 在 `DOMContentLoaded` 后真正要关时，又被这个 true 挡了回去，遮罩就永久留在屏幕上。现在改成「先等到 `#splash` 出现再开始计时」，并在 `load` 后兜底关闭；同时给 `browser-image-compression / tone / mammoth / crypto-js` 四个同步脚本加 `defer`，不再让它们卡住 HTML 解析（慢网下这就是 body 迟迟不出现的元凶）。本地实测遮罩 1.5s 内正常关闭，`Tone / mammoth / CryptoJS / imageCompression / JSZip / Dexie / html2canvas` 全局全部可用，零 JS 错误。

- **2026-12-11（移动端启动卡死治理：首屏瘦身 + 缓存策略重做，v2.8.6→v2.8.8 连续微调）**：
  - **现象**：移动端打开后长时间滑不动、点不动，像卡死。
  - **实测（4× CPU 降速 + 1.6Mbps 限速，本地无 gzip）**：修复前 `DOMContentLoaded 99.6s`、`load 104.8s`、应用可交互 `95s`、主线程累计阻塞 `7.66s`（27 个长任务、最大单个 `1.27s`）、单次打开传输 `11.7MB`。
  - **元凶一：`vendor/pp.js` 是 5.5MB 的第三方 X（推特）应用，又只在点 X 图标时才用，却随首屏一起解析执行**。改为按需加载：新增 `lazy-apps.js`，X 图标 `onclick` 走 `openXSocialApp()`——先显示加载提示、加载完 pp.js 再 `showScreen('x-social-screen')`（该屏是 pp.js 自己创建的，必须先加载后显示）。实测点 X 后 1 秒内出界面，零报错。
  - **元凶二：SW 把几乎全部核心文件都设为「网络优先」**，等于每次打开都把 11MB 重新下一遍，缓存形同虚设。改为：`index.html` / `manifest.json` / 任何没有 `?v=` 的代码类资源仍走网络优先（保证发版即生效）；带 `?v=` 的资源走缓存优先（URL 变了才会重新下载）；不带版本号的图片字体也缓存优先。同时给 `script.js` / `splash.js` / `splash.css` 补上版本号，让它们也进缓存。
  - **顺带修掉一个会串版本的坑**：缓存优先分支原来用 `ignoreSearch` 兜底，`style.css?v=新` 未命中时会捞出 `?v=旧` 的旧文件，发版后就会「新版本里混进旧样式」。现在带版本号的请求 miss 直接回源，绝不拿旧版本凑数。
  - **开屏撤罩时机改为「应用真正可交互」**：原来固定 2.4 秒就撤，移动端脚本还没跑完，用户就盯着一个点不动的界面看，正是「像卡死」的观感来源。现在等到 `showScreen` 与 `XHS` 就绪才撤（至少停 1.2 秒让动画走完，最多 12 秒兜底）。
  - **实测对比**：本地 4× CPU + 1.6Mbps（无 gzip）冷启动 `11.7MB → 6.0MB`、可交互 `95s → 62s`；**线上真实网络二次打开（老用户日常场景）：网络 `11.7MB → 0MB`、FCP `4.96s → 0.92s`、DOMContentLoaded `7.65s → 3.25s`、应用可交互 `7s+ → 2s`、主线程阻塞 `2.1s → 1.94s`（最大单任务 `712ms → 753ms`）**。线上冷启动（本机代理较慢）`2.7MB`、FCP `2.8s`。
  - 验证：38 个 `.screen` + 5 个 XHS `.page` 全量审计 `BAD: []`，双视口零 JS 错误；打开 X 后切首页 / 小红书 / 消息，可见屏始终只有目标屏（动态创建的 X 屏不残留）；小红书内部页签正常。
  - 资源 `index.html`、`sw.js`、`lazy-apps.js?v=20261211v286`、`script.js?v=20261211v286`、`splash.js?v=20261211v286`、`splash.css?v=20261211v286`，SW 升 v2.8.8（v2.8.6 首版 → v2.8.7 加超时兜底 → v2.8.8 把阈值收紧到 500ms）。
  - **`index.html`（307KB）加「超时即用缓存」**：原来文档请求每次都 `cache:'no-store'` 强制回源，慢网下光等 HTML 就要好几秒。现在已有缓存时，网络 0.5 秒内回来就用最新的（发版当天照样立刻生效），超 0.5 秒则先用缓存把界面拉起来、网络结果后台落盘，下次打开即最新。顺带把导航 URL（`.../ovo330/`）与预缓存 key（`.../ovo330/index.html`）统一成同一个 key，否则缓存永远命不中。本地实测二次打开 FCP `1.34s → 0.81s`。

- **2026-12-12（开屏不再长时间卡住 + 旧版界面消失 + 番茄错乱根治 + 头像首字，v2.9.0）**：
  - **一个根因同时造成「打开慢」和「番茄界面错乱」：两个 Service Worker 互删缓存。** 主应用 `sw.js` 与番茄 `fanqie/sw.js` 在同一份 CacheStorage 上，二者的 `activate` 都写的是「删掉所有不等于自己名字的缓存」。实测（本地起服务，开 App 再开番茄）：开完番茄后 `ephone-cache-v2.8.8` 直接消失，只剩 `fanqie-fq-...`。后果是——① 每次开过番茄，下次开 App 就要重新下载几 MB，慢且卡；② 主应用启动时又把番茄的缓存删了，番茄的 15 个 CSS 每次重下，只要有一个没下完，弹窗就裸露成没有样式的白块。
    修法：两边都只清理**自己前缀**的缓存（`ephone-cache-` / `fanqie-`），`CLEAR_CACHE` 消息同理。实测两个缓存可同时存在。
  - **番茄「撤回的消息 / 设置支付密码 / -- 批注人」三块白块叠在推荐页上**：这三块都是 `.modal`，默认隐藏规则写在 160KB 的 `css/01-core.css`；该文件没加载完时 `.modal` 退回浏览器默认块级显示，于是按文档顺序全部裸露。现在把「未 `.show` 的弹窗一律不显示」写进 `fanqie/index.html` 的内联样式（与 01-core 等价、不加 `!important`，不与 JS 写 `style.display` 打架），并给番茄 SW 的失败分支加「忽略 `?v=` 宽松兜底」，尽量不让某个样式静默失败。实测把 `01-core.css` 整条请求 block 掉：三个弹窗 `display` 全为 `none`，可见 `.page` 只剩 `fanqieApp`。
  - **开屏长时间停留**：线上 4× CPU 实测主屏标记 1.7s 就解析完，但 `DOMContentLoaded` 要 9.08s、`showScreen` 要到 11.28s——旧逻辑一直等 `appReady()` 才撤开屏，所以用户干等十几秒。改为「主屏结构出现就撤」（最短 700ms、最长 4s），应用没接管时顶部显示一条细进度条，接管后自动消失。实测开屏撤罩 `11.3s → 1.0s`。
  - **打开先显示上一版界面**：v2.8.7 给 `index.html` 加过「0.5 秒没回来就先用缓存」，手机网络下 307KB 的 HTML 基本永远超过 0.5 秒，于是**每次打开都在画上一版**。现在 HTML 只走网络、拿不到才回退缓存（不再抢跑）。另在 `auto-refresh.js`：仅当「页面原本已被旧 SW 接管」（说明是 SW 换代）且用户还没操作、且在 8 秒内时，静默重载一次（每次标签页最多一次，不可能形成刷新循环）；首次访问不重载。
  - **主应用样式兜底**：`index.html` 内联 `.screen:not(.active){display:none}`、`.modal{display:none}`。`style.css` 有 498KB，万一没加载完，也不会出现 39 个界面竖着排开。
  - **未设置头像的角色改为「名字第一个字」**：新增 `avatar-initial.js`。原来是境外图床的粉色卡通默认图（`o-o-1.jpg` / `1.jpg`），聊天列表一排完全一样且弱网常常加载不出来。现在只在「头像用的是默认图或空 src，且旁边能找到名字」时，把 `src` 换成现场生成的内联 SVG（白底 #fff + 黑字 #111 + 首字，46px/600），聊天列表与顶部故事栏都生效；用户上传过的头像（`data:` / `blob:` / `http`）一律不动，找不到名字就跳过，应用之后换头像照常能换。
  - **补三个「整片空白」的界面**：渲染器 `#rules-content-container`、长期记忆 `#memory-list-container`、预设 `#preset-content-container` 原来无数据时连提示都没有，看起来像页面没渲染出来；已接入统一空态（图标 + 标题 + 引导）。
  - 验证：38 个 `.screen` + 5 个 XHS `.page` 双端审计 `BAD: []`、零 JS 错误；番茄在「样式被 block」的极端情况下不再裸露弹窗；头像首字在聊天列表 + 故事栏均生效；开屏 1.0s 撤罩、无刷新死循环。
  - 资源 `index.html`、`sw.js`（SW 升 v2.9.0）、`auto-refresh.js?v=20261212v290`、`empty-state.js?v=20261212v290`、`avatar-initial.js?v=20261212v290`、`fanqie/index.html`、`fanqie/sw.js`（`fq-20261212a`）。

- **2026-12-12（Daon UI 内置美化 + GitHub 云备份修复 + 按钮操作反馈，v2.9.1）**：
  - **Daon UI 作为内置可选美化**：把上一轮产出的 `daon-mobile.css`（雾灰拟物，<900px）与 `daon-desktop.css`（白纸双栏，≥1024px）挂进项目，但**默认关闭**，不改变任何现有外观。设置 → 外观与视觉 → 气泡主题下面新增「内置美化」下拉：原版 / Daon 自适应（推荐）/ 仅手机 / 仅桌面。由 `theme-switcher.js` 动态插入 `<link>` 并切换 `disabled`，选择写入 `localStorage 'ephone-builtin-theme'`，刷新后保留，可随时「还原」。两套 CSS 自带媒体查询，自适应档同时启用也互不干扰。
  - **GitHub 云备份无法拉取的根因与修复**：旧恢复逻辑有两个致命点——① 先把本地所有 Dexie 表 `clear()`，再逐片下载，网络一断数据就没了；② 只认 `application/vnd.github.v3.raw` 响应，代理忽略 `Accept` 头时拿到的是 contents API 的 base64 JSON，`JSON.parse` 成功但结构不对，于是一片都没恢复还提示「成功」。新增 `cloud-backup.js`，用 `cloneNode` 摘掉旧按钮监听（不改 2MB 混淆主脚本）：**全部分片下载并校验通过后，才在同一个 IndexedDB 事务里清空+写入，任何一步失败整体回滚、本地数据不动**；兼容 raw / contents(base64) / `{"data":...}` 三种响应；统一 45s 超时 + 3 次重试 + 中文错误码提示；上传侧增加 `_manifest.json` 和 `cloud-backup-latest.json` 指针，避免旧分片混进新备份；面板新增「🔌 测试连接」与最近上传/恢复状态。
    - 验证：模拟 GitHub API 端到端跑通——成功场景把 `old_chat` 正确替换为备份里的 `mock_chat_1` 和一条记忆；故障场景（分片 HTTP 500）本地 `old_chat` 完整保留，界面明确提示「本地数据未被修改」。
  - **按钮点了看不出有没有生效**：新增 `ui-feedback.js`。① 全局 Toast 改为 `position:fixed` 顶层浮层，脱离 `#xhs-app` 的 `overflow:hidden`，任何页面都可见（原来只在小红书内部可见，其它页面等于没有）；② 已知异步按钮（小红书推荐刷新、热搜刷新、私信刷新、评论刷新、B站/ reddit 推荐生成、GitHub 三按钮等）点击瞬间加旋转环 + `aria-busy` + 防重复点击，结果 Toast 到达自动结束，20 秒安全兜底；③ 补上「刷新评论」的成功提示；④ 所有可点元素统一按压缩放与键盘焦点样式。
  - 验证：本地双端 390/1440 视口，主题四档切换生效、Toast 顶层可见、推荐刷新按钮 `ui-busy` 立即出现、云备份配置缺失时给出明确弹窗而非静默失败，零 JS 错误。
  - 资源 `index.html`、`sw.js`（SW 升 v2.9.1）、`ui-feedback.js?v=20261212v291`、`theme-switcher.js?v=20261212v291`、`cloud-backup.js?v=20261212v291`、`daon-mobile.css?v=20261212v291`、`daon-desktop.css?v=20261212v291`、`xhs/xhs-core.js?v=20261212v291`。

- **2026-12-12（外观入口归位 + 弹窗遮挡修复，v2.9.2）**：
  - **内置美化入口归位**：原来挂在「聊天设置 → 外观与视觉 → 气泡主题」下面，与用户预期的「外观设置」板块不一致，且那里内容拥挤。现移到独立的「外观设置」页（`wallpaper-screen`）首组，进入外观设置第一眼即可看到；切换逻辑与 localStorage 持久化不变。
  - **弹窗被遮挡（含小红书世界观弹窗）**：根因是从 `#xhsSettingsModal`（z=1003）点开 `#worldviewModal` 时，后者只有通用 `.modal` 的 z=1000，被压在下层。`ui-feedback.js` 新增通用「后打开的弹窗自动置顶」：监听 class/style 变化，弹窗从隐藏变可见时赋予递增 z-index（从 3001 起，高于项目既有 2000 级弹窗），对 `.modal` / `.xhs-dialog` / `#custom-modal-overlay` / `#gh-cloud-backdrop` 全部生效，覆盖所有嵌套弹窗场景；同时给小红书内部弹窗补 CSS 层级兜底（世界观/编辑器/规则等抬到 1005~1006，去掉 `!important` 以免覆盖 JS 动态层级）。
  - 验证：本地 390/1440 双端，主题入口确认在 `wallpaper-screen` 且聊天设置里已无残留；同时打开设置+世界观弹窗，`elementFromPoint` 命中 `#worldviewModal` 自身（z=3002 > 3001），零 JS 错误。
  - 资源版本：`ui-feedback.js?v=20261212v292`、`theme-switcher.js?v=20261212v292`、`xhs/xhs-app.css?v=20261212v292`，SW 升 `v2.9.2`。

- **2026-12-12（主页头像上传修复 + 角色生活地图，v2.9.3）**：
  - **主页头像/组件图片无法自定义上传**：原 `script.js` 里点 `.editable-image` 会先 `await` 一个"本地/URL"选择框，再在 async 之后 `createElement('input file').click()`。真机 WebView 常因用户手势已丢失而静默拒绝打开文件选择器。新增 `avatar-upload-fix.js`：捕获阶段拦截主页 `.editable-image` 点击，用 `<label><input type=file></label>` 结构（label→input 是浏览器原生手势，可靠触发选图），读取后写回 `db.globalSettings.widgetData[id]` 并即时更新 src；"网络 URL"入口也一并落库。上传 4MB 限制与明确提示，成功/失败都有 Toast。
  - **角色生活地图**：新增 `life-map.js`。单聊顶部栏在「长期记忆」按钮左侧插入地图图标入口（群聊自动隐藏，点了也提示不支持）。每个角色独立一份，按角色 id 存在 `localStorage 'ephone-life-map-v1'`。面板含 5 块：所处地区 + 真实天气（wttr.in 免密钥映射真实城市，含温度/体感/湿度/风速）、地点场所、模拟真实作息、人际关系网、人生事件（短期/长期 + 发生概率，支持蝴蝶效应式规划）。每块可手动增删改，另提供「AI 生成」按钮（读取项目已有的反代地址/密钥/模型，OpenAI 兼容 `/v1/chat/completions`，严格输出 JSON 并清洗）。
  - 验证：本地 390/1440 双端，按钮确实在长期记忆左侧、面板 5 卡片、添加地点写入 localStorage、AI 未配置时给出明确提示、零 JS 错误；群聊入口隐藏且点击提示不支持；头像修复实测 label 内 file input、上传后 src 更新、成功 Toast 出现。
  - 资源：`index.html`、`sw.js`（SW 升 v2.9.3）、`avatar-upload-fix.js?v=20261212v293`、`life-map.js?v=20261212v293`。

- **2026-12-12（GitHub 云备份覆盖 localStorage + 生活地图真实地图 + 小红书刷新修复，v2.9.4）**：
  - **GitHub 云备份现在真正带走全部数据**：旧 `cloud-backup.js` 只备份 Dexie 表（`chats` / `globalSettings` / `apiConfig`），生活地图、内置美化、小红书状态、消息分组等存在 `localStorage` 的数据根本不进备份。v2.0 把 `ephone-life-map-v1`、`ephone-builtin-theme`、`xhs_state_v1`、`ovoii_chat_group_*` 以及所有 `ephone-` 前缀键打包成虚拟表 `__localStorage__` 随分片上传；恢复时先在 Dexie 单事务写库，再把 localStorage 键原样写回，失败不动本地数据。manifest / latest 指针增加 `localStorageKeys` 计数，界面显示「N 条记录 + N 项设置」。本地 mock GitHub API 上传→清空→恢复验证：生活地图地点、主题完整还原，零错误。
  - **生活地图加入真实世界地图**：新增 `worldmap-data.js`（Natural Earth 110m 离线内嵌，equirectangular，约 116KB，无需联网）与 `life-map-view.js`。生活地图面板顶部加「🗺️ 地图 / 📋 清单」切换，地图页含：真实世界底图 + 每个地点/事件的足迹图钉（有照片用照片、有头像用头像、否则首字，近邻点自动错开）、顶部统计条（国家/城市/地点/图片）、「足迹/出行」页签、「全部足迹/想去清单」筛选、右下角「TA 打卡」相机按钮（选图写入 photo）。点图钉弹出详情卡：大图、📍地点、时间、描述、类型/状态/概率标签、删除、评论区（可发送）。经纬度优先用地点自带的 lat/lon，否则 wttr.in 解析真实地区；离线时用名称哈希稳定落点并标注「模拟落点」。清单页保持原 5 块编辑能力不变。
  - **小红书顶部栏刷新按钮修复**：根因是 `refreshXhsTimeline()` 依赖 AI，`apiReady=false`（未配置 API）时 `generatePosts()` 抛错后只剩一个 stuck 的「正在生成…」Toast，按钮像没反应。现加 `generatePostsLocal(kind)` 本地兜底（用现有角色/世界观 + 分板块真实感模板生成 5 条），有 AI 走 AI、无 AI 或 AI 失败自动降级到本地，永远有内容；同步改「正在刷新…」loading Toast + 成功后「已刷新 N 条…（本地）」+ 按钮 loading 类与忙碌态清理。本地实测点击后 posts 0→5、Toast「已刷新 5 条推荐内容（本地）」、按钮复位、零 JS 错误。
  - 验证：本地 390/844 与 1200/800 双端，地图页 4 个图钉与底图路径正确渲染、详情卡/评论/列表切换正常，零 JS 错误；GitHub 备份 mock 端到端 PASS。
  - 资源：`index.html`、`sw.js`（SW 升 v2.9.4）、`worldmap-data.js?v=20261212v294`、`life-map-view.js?v=20261212v294`、`life-map.js?v=20261212v294`、`cloud-backup.js?v=20261212v294`、`xhs/xhs-core.js?v=20261212v294`。
- **2026-12-12（生活地图重做为角色人设驱动的时间轴生活区，v2.9.5）**：
  - **生活地图彻底重构**：从「世界地图足迹打卡」改为「以角色为中心的活跃生活区」。新增「虚构城市 → 真实城市」映射（如 辉城→大连）与角色人设字段；AI 依据真实城市地理（海岸/山地/水系/老城/高校等）与角色人设，生成一片符合人设的活跃生活区 + 一天 8-12 条生活轨迹（每条含 时间/地点/做什么/心情/细节/地图坐标 x,y，成片聚集体现活动半径）。
  - **上半地图 + 下半时间轴**：地图改为离线手绘城区（街区网格/道路/水系/公园/虚构分区名 + 活跃生活区虚线圈），上有角色头像标随时间轴平滑移动、各活动点的编号图钉；顶栏显示「辉城 参照·大连」与「▶ 播放一天」自动播放。下半时间轴每条显示「几点·📍地点·做什么·😊心情」，点击时间点/图钉头像标即移动到当时位置。完全离线、不接入境外瓦片、不内嵌密钥，规避国界合规风险。
  - **清单编辑升级**：新增城市映射/人设保存、活跃生活区编辑（名称/描述/分区）、时间轨迹增删改（含 x,y 坐标）。旧数据自动迁移补齐新字段，向后兼容。
  - 验证：本地 390/844 与 1200/800 双端，7 图钉+头像标+7 时间行渲染正常，点击时间轴头像标 36%→70% 移动、播放按钮切换、清单映射字段齐全、AI 生成 mock 端到端产出 3 轨迹点，零 JS 错误。
  - 资源：`index.html`、`sw.js`（SW 升 v2.9.5）、`life-map.js?v=20261212v295`、`life-map-view.js?v=20261212v295`（`worldmap-data.js` 保留兼容）。
- **2026-12-12（地区独立设定 / 地图缩放且固定 / 小红书刷新修复 / iOS 缩放锁定 / 云备份后台，v2.9.6）**：
  - **角色生活地区独立设定**：清单页「城市映射」改为「角色生活地区」——地区由用户自由设定（辉城/江南小城/海滨城市…），不再强制定位或映射用户现实城市。「现实城市参照」变为可选项，仅供天气与地理风格参考，留空则 AI 完全按地区名+人设生成虚构生活圈，提示词明确禁止写成现实城市；旧数据迁移不再用 region 反填 homeCity/realCity。
  - **地图可缩放且固定不随时间轴滚动**：地图区独立 flex 层（`touch-action:none`），时间轴单独滚动（`overscroll-behavior:contain`），滑时间轴不再带动地图。地图新增 −/百分比/＋/⟲ 缩放控件 + 滚轮缩放 + 双指缩放 + 放大后单指拖动，缩放范围 100%–300%；缩放只作用于 `#lmv2-canvas`，顶栏工具与头像标不受影响。
  - **小红书顶部刷新按钮修复**：根因是 `.nav-title` 绝对定位且宽度撑满 60%，盖在刷新按钮之上，命中测试落在标题（箭头光标）而非按钮。给标题加 `pointer-events:none`，按钮重新成为最上层可点元素，hover 显示手型并能触发刷新。
  - **iOS 主屏缩放锁定**：viewport 增加 `maximum-scale=1.0, user-scalable=no`，并全局拦截 `gesturestart/change/end` 与多指 `touchmove`（地图区 `#lmv2-stage` 内部除外，保留其自定义双指缩放）；加到主屏后双指不再放大整页。
  - **GitHub 云备份后台运行**：上传/下载弹窗新增「后台运行」，进行中点关闭也自动转后台不中断；右下角出现浮动进度条（可点开详情、可关闭），完成/失败后切换为 ✅/⚠️ 并数秒后收起。`window.cloudBackup.status()/minimize()/restore()` 暴露查询与控制接口。
  - 验证：本地 390/844 与 1440/900 双端，7 项功能检查全 PASS、零 JS 错误；mock GitHub 后台上传：最小化后弹窗隐藏、浮动条显示、完成后「上传完成」，PASS。
  - 资源：`index.html`、`sw.js`（SW 升 v2.9.6）、`life-map.js?v=20261212v296`、`life-map-view.js?v=20261212v296`、`cloud-backup.js?v=20261212v296`、`xhs/xhs-app.css?v=20261212v296`。
- **2026-12-12（生活地图人设与聊天详情「对方人设」同源双向同步，v2.9.7）**：
  - **同一份人设，不再各存一份**：生活地图原先从 `role/persona/description/bio` 读人设，而聊天详情实际保存在 `db.chats[id].settings.aiPersona`，两处经常对不上。现统一以 `settings.aiPersona` 为唯一数据源：打开地图时从聊天详情同步最新人设；在清单页修改人设会直接写回聊天详情的「对方人设」（同时更新已打开的设置输入框）；AI 生成也强制使用该人设，AI 复述不能覆盖。旧数据仍兼容读取旧字段，保存后自动收敛到统一字段。
  - 验证：`node --check` 通过；线上校验新增 3 项（同源字段 / 双向同步 / AI 人设来源）。
  - 资源：`index.html`、`sw.js`（SW 升 v2.9.7）、`life-map.js?v=20261212v297`（`life-map-view.js` 保持 v296）。
- **2026-12-12（生活轨迹按现实时间过滤 / 人生事件进度条 / 桌面布局稳健性修复，v2.9.8）**：
  - **时间线只显示已到时刻**：地图视图的时间轴与图钉按当前系统时间过滤，例如下午 13:00 不再出现 15:00 的安排；无已到轨迹时显示「现在 X:XX · 后续 N 条尚未到时间」，到点后每分钟自动推进。清单页保留全部条目供编辑。
  - **人生事件进度条**：事件新增 `startDate` / `targetDate` / `progress`，按日期线性推算进度（无日期时用 progress），AI 生成同步输出；地图视图时间轴顶部显示进度最高的 3 个事件条，清单页每个事件带进度条与百分比，每分钟自动更新。
  - **桌面端布局修复**：针对未选中联系人时右侧空白、输入区被旧规则挤到右下角、双顶栏重叠，追加稳健性规则——聊天列始终占满剩余宽度、消息区与输入区回到列内文档流、空状态给出提示、列表顶栏不越界。
  - 验证：`node --check` 通过；本地 1080×680 / 1440×900 双视口复现三栏布局，线上校验新增 3 项。
  - 资源：`index.html`、`sw.js`（SW 升 v2.9.8）、`life-map.js?v=20261212v298`、`life-map-view.js?v=20261212v298`、`theme-switcher.js?v=20261212v298`、`daon-desktop.css?v=20261212v298`。
- **2026-12-12（生活地图头像用角色自定义上传头图 / 活跃生活区放大 / 小红书同世界观刷新改为追加，v2.9.9）**：
  - **地图头像用自定义头像**：`resolveRole()` 头像读取优先级改为 `settings.aiAvatar`（聊天详情里为角色自定义上传的头像）> 旧字段 `avatar/avatarUrl/avatarImage` > DOM 兜底；地图上的角色头像标改用这张自定义头像（无头像时仍回退首字），头像标与脉冲圈同步放大。
  - **活跃生活区放大**：虚线圈最小半径提高到 24%/20%，边距加大并限制不越界；地图区占比 58%→66%、时间轴 42%→34%；圈标签字号加大加粗。
  - **小红书刷新追加**：`refreshXhsTimeline()` 由「删除本板块旧帖再拼接」改为「保留旧帖 + 追加新帖」；按正文去重、新帖时间戳置顶、提示改为「已追加 N 条」；同一世界观（板块）多人设一致时不再清空历史。
  - 资源：`index.html`、`sw.js`（SW 升 v2.9.9）、`life-map.js?v=20261212v299`、`life-map-view.js?v=20261212v299`、`xhs/xhs-core.js?v=20261212v299`。
- **2026-12-13（番茄主页简洁化 / 小说创作双模式：基于角色 or AI 自由原创，番茄 v3.0）**：
  - **主页简洁化**：`12-fanqie-realhome.css` 末尾追加「v3.0 主页简洁化」段——去掉卡片阴影改细边框、收紧留白、封面 88×112→80×104 且书名最多两行、书名下方去重复、书荒广场/精选卡更紧凑、精选描述压到一行。只改视觉密度，不动任何入口与交互。
  - **创作双模式**：创作设置弹窗顶部新增「基于角色创作 / AI 自由创作」切换。role（默认）= 读好友人设走原逻辑；free = `generateFanqieOriginalNovel()` 用独立干净 prompt 让 AI 从零原创角色与世界观，**不读取好友/人设/私聊，不含任何已有角色**，输出结构与原函数一致复用渲染链路。模式存 `fanqie_createMode` 随 appSettings 落盘；free 模式隐藏角色区与小说梗区、两处刷新入口跳过「必须选角色」检查。
  - 说明：原有创作函数中的 R18 段未改动、未被自由模式复用；自由模式为健康剧情向原创。
  - 资源：番茄内部全部资源 `?v=20261213a`（原 20261211b）、`fanqie/sw.js` 缓存版本 `fq-20261213a`、`version.json` 升 `20261213.1000`；改动文件 00-core-state / 01-appearance / 08-mars-settings / 09-fanqie / 12-fanqie-realhome.css / index.html。
  - 验证：CDP 端到端——free prompt 含原创铁律且不含已有角色（leaksRole=false）、role prompt 含人物档案与角色人设；UI 两模式切换/显隐/落盘全对；主页封面 80px/无阴影/细边框生效；零 JS 错误。主应用版本不变（仅番茄子应用更新）。
- **2026-12-12（聊天详情「好友分组」作为消息界面自定义分组的数据源，v2.9.10）**：
  - **根因**：聊天详情「好友分组」下拉的选项来自 `qzoneGroups` 表，保存时写入 `chats.groupId`；但消息界面 `chat-group.js` 的 `buildMeta()` 读分组名时用的是 `npcGroups`（NPC 分组）表，两表 id 对不上，导致聊天详情设的分组在消息界面全落进「未分组」。
  - **修复**：`loadMeta()` 事务增加读取 `qzoneGroups` 表，`buildMeta()` 增加第 4 参数 `qgroups`，分组名映射改为 `npcGroups` 先填、`qzoneGroups` 后覆盖（同 id 以聊天详情分组为准）；`gid` 仍优先 `chats.groupId`。同时从聊天详情返回消息界面（屏幕变 active / 页面 visible）时让 `metaAt` 失效并强制 `applyMode(true)` 重建分组桶，改分组后立即可见。
  - 验证：CDP 端到端——注入 `qzoneGroups`（同学 id1 / 同事 id2）+ 4 条带 groupId 的聊天，切到「自定义分组」后正确归类为 同学[c1,c3] / 同事[c2] / 未分组[c4]；零 JS 错误。
  - 资源：`index.html`、`sw.js`（SW 升 v2.9.10）、`chat-group.js?v=20261212v2910`。
- **2026-12-14（美化搜索框适配 + 小红书按钮实际作用，v2.9.11）**：
  - **美化搜索框**：Daon 雾灰主题下 `daon-mobile.css` 的全局 `input:not(#chat-input)` 规则命中聊天列表「搜索好友 / 群聊」框，强加内凹阴影 + 44px 高 + 16px 圆角，撑破 38px 胶囊容器（右侧凸出"框中框"）。新增 `#chat-ui-search:not(#chat-input)` 覆盖规则还原透明/无阴影/0 内边距，桌面与移动一致。
  - **小红书帖子按钮**：转发（原空壳）→ `repostPost()` 弹出操作面板，转发数 +1 并持久化；浏览量/数据（原空壳）→ `openPostStats()` 弹出浏览/点赞/评论/转发/互动率统计；分享（原仅 toast）→ `openSharePostModal()` 弹出复制文案/复制链接/分享给私信角色面板。三者复用 `openActionSheet()` + `copyText()`。
  - **小红书顶部栏**：标题「小红书」新增点击回推荐首页并置顶（`xhsTitleHome()`）；新增发布按钮（+）快速发新帖；刷新按钮加旋转反馈；各按钮补 title。标题恢复 `pointer-events:auto` 并把左右按钮 `z-index:2` 抬高，保证互不遮挡。
  - 验证：CDP 端到端——转发 41→42、数据面板统计准确、分享面板三项、顶部四按钮命中测试全 true、真实点击标题从 search 页回 home、零 JS 错误。
  - 资源：`index.html`、`sw.js`（SW 升 v2.9.11）、`daon-mobile.css?v=20261212v2911`、`theme-switcher.js?v=20261212v2911`、`xhs/xhs-core.js?v=20261212v2911`、`xhs/xhs-app.css?v=20261212v2911`。
- **2026-12-14（小红书搜索页分类 + QQ 主页，v2.9.12）**：
  - **小红书搜索页顶部栏**：「为你推荐 / 当前趋势 / 新闻 / 体育 / 娱乐」五个标签接上真实筛选逻辑（`switchXhsTrendTab()`）：推荐=全部、趋势=按热度、新闻/体育/娱乐按热搜 category 归类，空态给一键返回；与顶部刷新/发布/头像共用一条导航栏。
  - **QQ 主页**：原 NPC 入口替换为「主页」，NPC 列表与添加收纳进主页「NPC 管理」页签。本人资料（头像/名称/性别/年龄/职业/人设）可自定义，人设多套切换、独立保存，切换后同步 `myNickname`/`myAvatar`/`myPersona` 给全应用。桌面侧栏图标换为主页人像。
  - **修复**：`index.html` 里 `qq-profile.js` 的 `<script>` 缺 `</script>`，导致 `cloud-backup.js` 被当文本未加载——本版补齐闭合标签。
  - 验证：CDP 端到端——五个分类筛选、资料保存/新增/切换人设、零 JS 错误；线上 `ALL_PASS True`。
  - 资源：`index.html`、`sw.js`（SW 升 v2.9.12）、`xhs/xhs-core.js?v=20261214a`、`qq-profile.js?v=20261214a`、`qq-profile.css?v=20261214a`。
- **2026-12-14（QQ 动态门户 + AI 社区，v2.9.13）**：
  - **动态门户**：点底部「动态」先进入门户页，两个入口——「动态」进原好友动态（`#qzone-screen` 原内容完全保留）、「社区」进新社区页；三级面板互斥切换，返回逻辑完整，桌面/移动均适配。
  - **社区**：按所选角色（本人 + 各 NPC，来自 `db.chats`）的生活环境设计小范围交际场景——校园墙/表白墙/二手群/写字楼摸鱼群/小区业主群/兴趣小群等。点「AI 设计社区」复用项目 API 配置让 AI 按人设+生活地区生成；未配置 API 时按人设关键词走本地模板兜底，保证可用。每个社区可进入、发帖、点赞、评论，数据按角色隔离并持久化。
  - **云备份**：`cloud-backup.js` 的 `LS_KEYS` 补入 `ovo330_qq_profile_v1`、`ovo330_qq_community_v1`，社区/主页数据随 GitHub 备份走。
  - 验证：CDP 端到端——本地 14 项 + 多角色 5 项（学生→校园社区、职场→职场社区、数据隔离）+ 线上 14 项全 PASS；线上 `ALL_PASS True`。
  - 资源：`index.html`、`sw.js`（SW 升 v2.9.13）、`qq-social.js?v=20261214a`、`qq-social.css?v=20261214a`、`cloud-backup.js?v=20261214a`。
- **2026-12-14（主页/社区背景简约化，v2.9.14）**：
  - **灰阶化**：QQ 主页封面、社区入口卡片、AI 设计按钮、角色/标签/点赞/发送等激活态，全部从粉紫绿彩色改为中性灰阶，用明暗层次代替色相；两处动态占位头像色（主页/社区）由彩色 `hsl` 改为灰阶 `hsl(220 6% …)`。
  - 资源：`index.html`、`sw.js`（SW 升 v2.9.14）、`qq-profile.css/js?v=20261214b`、`qq-social.css/js?v=20261214b`。
- **2026-12-14（社区设计依据=角色，v2.9.15）**：
  - **角色=NPC**：社区角色列表只从 `db.chats` 读取角色，不再把「我」（用户本人）当角色；入口页文案改为「为角色「X」设计」，角色 chip 去掉「（我）」标记。无角色时给出引导。
  - **用户=user**：用户本人（主页人设名/myNickname）只作为发帖/评论署名，不再作为社区设计依据；AI 设计社区严格按所选角色的「人设 + 生活地区」生成。新增 `qqSocial.reloadRoles()` 便于角色增删后刷新。
  - 资源：`index.html`、`sw.js`（SW 升 v2.9.15）、`qq-social.js?v=20261214c`。
- **2026-12-14（公告弹窗交互修复，v2.9.16）**：
  - **移动端主页卡住修复**：公告弹窗遮罩被设为透明却仍 `pointer-events:auto` 全屏覆盖，导致「看得见主页、却点不动也滑不动」，且倒计时结束后弹窗不自动关闭。
  - 新增 `notice-interaction-fix.js`：遮罩层 `pointer-events:none`（点击/滑动穿透到主页，内容框保留可点），倒计时归零后 1.2s 自动关闭、20s 硬超时兜底，彻底避免长期阻塞。
  - 资源：`index.html`、`sw.js`（SW 升 v2.9.16）、`notice-interaction-fix.js?v=20261214d`。
- **2026-12-14（Daon 美化顶栏标题垂直居中，v2.9.17）**：
  - **问题**：启用 Daon 美化后，消息界面顶部栏「聊天」标题偏下；`polish.css` 用 `transform:translateX(-50%)!important` 抹掉了标题的垂直居中，通用规则又叠加 `padding-top:env()`，真机上标题与返回按钮不在同一水平线。
  - 修复：daon-mobile.css 给消息标题与通用 header 标题加高优先级 `!important` 垂直居中（`translate(-50%,4px)` / `translate(-50%,calc(-50% + 15px))`），daon-desktop.css 桌面端补 `translate(-50%,-50%)!important`；实测消息/收藏/世界书/聊天设置/渲染规则各页标题均与返回按钮对齐。
  - 资源：`index.html`、`sw.js`（SW 升 v2.9.17）、`theme-switcher.js?v=20261214e`、`daon-mobile.css?v=20261214e`、`daon-desktop.css?v=20261214e`。
- **2026-12-14（邮箱移入 QQ 动态，v2.9.18）**：
  - **邮箱入口迁移**：主屏原邮箱图标移除，改到 QQ 动态门户的「社区」入口下方；复用原邮箱界面与 `openEmailApp()`，从该入口进入时返回键回动态门户，从主屏进入仍回主屏。邮箱功能本身未改动。
  - 验证：CDP 端到端——主屏入口迁移、QQ 邮箱入口打开/返回、390×844 与 1440×900（Daon 开启）布局，零 JS 错误。
  - 资源：`index.html`、`sw.js`、`qq-social.css?v=20261214c`、`qq-social.js?v=20261214d`。
- **2026-12-14（彻底移除里世界，v2.9.20）**：
  - **功能下线**：删除 `inner-world.js` / `inner-world.css`、主屏「里世界」入口、`#inner-world-screen` 整屏与帮助弹窗、5 个页签及其全部 DOM；`window.innerWorld` 不再存在。
  - **残留清理**：`sw.js` 移除两个预缓存项并升 SW 至 v2.9.20；`cloud-backup.js` 的 `LS_KEYS` 移除 `ovo330_innerworld_v1`，格式版本 V=7→8；`desktop.css` 回退 4 处 `:not(#inner-world-screen)` 背景例外；新增 `iw-cleanup.js` 一次性清理老用户设备上的 `ovo330_innerworld_v1`（只删这个键，不碰其它数据）。
  - 原里世界位置保持留空，邮箱仍只在 QQ 动态 → 社区下方进入。
  - 资源：`index.html`、`sw.js`、`cloud-backup.js?v=20261214f`、`desktop.css?v=20261214f`、`iw-cleanup.js?v=20261214g`（新增）。
- **2026-12-15（社区角色同步 + 美化覆盖主屏，v2.9.21）**：
  - **社区角色同步**：修复"消息里已建角色、社区仍提示先创建角色"。根因 `qq-social.js` 只在页面加载时 `discoverRoles()` 一次，之后在聊天里新增/删除角色不会刷新。现把重发现收敛为内部 `reloadRoles()`，每次点底部「动态」进入门户、从门户进社区都会重新读取 `db.chats` 并重绘；`activeRoleKey` 同步落盘。验证：页面加载后新建角色 → 进门户/社区立即显示该角色、不再提示创建；再建第二个角色 → 重新进入后两个都在。
  - **美化覆盖每个界面含主屏**：Daon 内置美化此前放过主屏（`#home-screen` 由 JS 内联写 `background:#fff` + 自定义壁纸，且 style.css 白底），手机端仍是纯白、不跟随雾灰主题。现 daon-mobile.css 新增 FULL-SCREEN CANVAS 段，用 `!important` 覆盖主屏与 13 个二级页的内联/白底为雾灰 `var(--daon-bg)`，并把资料卡/文字组件/图标/Dock/拍立得改为雾灰拟物卡与墨色文字；daon-desktop.css 对应段改白纸 `--dao-paper` + 发丝描边。手机端主屏自定义壁纸在美化开启时被抑制（关闭美化即恢复原壁纸，不受影响）。
  - 验证：本地 CDP 双端 15 项全 PASS（角色同步 5 项、手机端雾灰主屏/组件/二级页/关美化还原 5 项、桌面端白纸主屏/描边/无横向溢出 4 项、零 JS 错误）。
  - 资源：`index.html`、`sw.js`（SW 升 v2.9.21）、`qq-social.js?v=20261215a`、`theme-switcher.js?v=20261215a`、`daon-mobile.css?v=20261215a`、`daon-desktop.css?v=20261215a`。
- **2026-12-15（顶栏标题对齐 + NPC 角色关联视图，v2.9.22）**：
  - **顶栏标题对齐（内置美化）**：修复美化开启时「消息」顶栏标题落在整窗中心 758px、而「动态/收藏/主页」在列表列中心 256px，切 tab 标题横跳约 500px。根因 `desktop.css` 6.8 节用三个 ID `#phone-screen #chat-list-screen > #main-chat-list-header` 把消息顶栏拉满 `calc(100% - 76px)`，压过 `daon-desktop.css` 3.① 节只有两个 ID 的 `width:var(--dao-list)`。在 daon-desktop.css 末尾用同等特异性(3 ID)把消息顶栏拉回列表列，四个标题统一居中在 `var(--dao-rail) + var(--dao-list)/2`。美化关闭时行为不变。
  - **NPC 管理以角色为主呈现人物关联**：新增独立 `npc-relations.js`（不改混淆 script.js）。「主页 → NPC 管理」里把原本扁平 NPC 列表替换为角色为主的关系视图：`① 角色分组`——以每个角色(chats)为中心列出关联到它的 NPC（反转 `npc.associatedWith`，角色为主、NPC 为从，兼容 name/id 两种引用，未关联 NPC 单列）；`② 关系图`——SVG 画角色节点+NPC 节点+连线，直观看出谁关联谁。分段切换状态存 `ovoii_npc_rel_mode`。点角色进对应聊天、点 NPC 打开原生 `openNpcEditor`。原生 #npc-list 仍由 script.js 渲染（新增/编辑/删除能力不变），本模块只插入兄弟视图并隐藏原生列表，MutationObserver + tab/保存按钮监听保证新增/编辑后自动刷新。
  - 验证：本地 CDP——顶栏对齐双端 4 组 0px 偏差（Daon 开/关 × 手机/桌面）；NPC 关联 13 项全 PASS（视图挂载、原生列表隐藏、3 角色分组正确、孤儿归组、关系图 3 角色/4 NPC/4 连线、模式持久化、零 JS 错误）；390 无横向溢出。
  - 资源：`index.html`、`sw.js`（SW 升 v2.9.22）、`daon-desktop.css?v=20261215b`、`npc-relations.js?v=20261215b`（新增）。
- **2026-12-15（美化模式全项目顶栏标题对齐复查，v2.9.23）**：
  - **手机端所有通用顶栏标题下移**：根因 `daon-mobile.css` 通用标题规则残留 `padding-top: env(safe-area-inset-top)`，在有刘海/安全区的真机上把文字在自身盒子里再下推一个 env 高度；`env=0` 的桌面调试完全看不出（旧自动验证因此漏掉）。删除该 padding，用固定 `translate(-50%, calc(-50% + 15px))`（骨架 93px、上 45 下 15 的内容区中线差）对齐返回键；`#chat-header-title-wrapper` 原来 `2px + env/2` 同理改为固定 `+15px`；桌面端 `#chat-interface-screen #chat-header-title-wrapper` 只写了 `translate(-50%,-50%)` 没写 `top:50%`，标题被顶出顶栏上沿，已补 `top/left:50%`。
  - **动态门户四个面板顶栏漏出骨架**：`#qq-social-hub / feed / community / detail` 的 `.header` / `.qzone-header` 嵌在 `.qq-soc-panel` 内，不是 `.chat-list-view` 直接子元素，手机端高度 46~94px 随 env 变化、桌面端 ~90px（其它 tab 48px），标题垂直 +15px 补偿与水平居中基准全部算错。手机端补齐 93px/45-20-15 骨架与 `margin-top:7px`、桌面端并入列表列 48px 白底发丝描边规则（标题 `left:50%` 居中去掉旧的 -2px 偏移）。
  - **缓存**：`daon-mobile.css` / `daon-desktop.css` 与 `theme-switcher.js` 的 `?v=` 统一升到 `20261215b`（旧版 URL 未变会导致 SW/浏览器缓存继续用旧样式），SW 缓存 v2.9.23。
  - 验证：本地 CDP 全项目 56 屏 + 动态四面板 × 手机（env=0/47/59）/桌面（1440）标题与返回键中线偏差全 0px、标题与顶栏水平中心 0px；聊天页标题块居中；320/390/768/1024/1440 无横向溢出、零 JS 错误；美化关闭（原版）无回归。
  - 资源：`index.html`、`sw.js`（SW 升 v2.9.23）、`theme-switcher.js?v=20261215b`、`daon-mobile.css?v=20261215b`、`daon-desktop.css?v=20261215b`。
- **2026-12-15（NPC 关联视图：群聊过滤 + 编辑回填 + 关系填写 + 分角色关系图，v2.9.24）**：
  - **群聊不算角色**：`npc-relations.js` 读 `chats` 时跳过 `isGroup`，群聊不再出现在角色分组/关系图与统计里（与原生「关联的角色」选项口径一致）。
  - **NPC 信息空白修复**：原生 `openNpcEditor(id)` 按数字 key 取 `npcs` 记录，而视图里 `data-npc-open` 把数字 id 变成字符串，`get('101')` 取不到记录、人设显示为空且保存不落库。点击时用 `findNpcByKey` 还原原始类型 id 再打开，角色 id 同理。
  - **关系填写框**：每个角色的关联 NPC 行右侧新增「与「角色」的关系」输入框（change/Enter 即写 `npcs.relations[角色id]`）；原生 NPC 编辑弹窗「关联的角色」下方也按已勾选角色追加关系输入框，保存后自动合并回记录（新增 NPC 走新记录回填），清空即删除该条关系。
  - **关系图按单个角色分卡片**：`关系图` 改为每个角色一张卡，卡内单独画「角色 → 关联 NPC」星形图（NPC 多时横向滚动），连线标注关系文字（截断 4 字），未关联 NPC 单列；不再把所有角色堆在一张图里。
  - 验证：本地 CDP（Daon 自适应主题 + 真实字段 chats 种子）——群聊 3 个全部过滤、3 角色/4 NPC/5 关联统计正确；点 NPC 编辑器回填姓名/人设/关系，原生保存后关系与资料均入库；新增 NPC 带关系入库；关系图 4 张卡（3 角色 + 未关联）节点/连线/关系标注正确；零 JS 错误。
  - 资源：`npc-relations.js?v=20261215c`、`index.html`、`sw.js`（SW 升 v2.9.24）。
- **2026-12-15（NPC 关联视图：清单去关系框+紧凑胶囊、径向圆形关系图，v2.9.25）**：
  - **角色分组清单**：去掉每个 NPC 右侧的关系填写框，关联 NPC 改为头像+名字小胶囊 `flex-wrap` 排布（手机一行 3~4 个，不再一人一行占满）；关系填写保留在点开 NPC 的原生编辑弹窗（「关联的角色」下方），清单顶部加一行提示说明点击入口。
  - **径向关系图**：每个角色卡片内改为圆形径向星形布局——角色节点居中（带虚线环），关联 NPC 彩色圆点均匀分布在圆周上（从正上方开始按角度均分），连线由中心向圆周辐射；填写的关系以白底圆角小药丸贴在线段上（≥7 个 NPC 时自动缩为 3 字并外移防重叠），NPC 名字沿半径向外排布（超过 4 字截断）；SVG 用 viewBox 360×300 自适应卡片宽度等比缩放，不再需要横向滚动。
  - 验证：本地 CDP（Daon 手机 390 / 桌面 1440 / 原版主题）——清单 0 个关系输入框、角色卡内 NPC 一行多个（手机 4+2）、群聊仍过滤；关系图各卡 NPC 到中心距离全部 94、连线数=NPC 数、关系药丸数与填写关系数一致、文本无越界、无横向溢出、零 JS 错误。
  - 资源：`npc-relations.js?v=20261215d`、`index.html`、`sw.js`（SW 升 v2.9.25）。
- **2026-12-15（关系图单色适配 + 小红书私信顶栏对齐/来源帖子归属，v2.9.26）**：
  - **关系图不再用多色彩色**：`npc-relations.js` 删除 `NODE_COLORS` 调色板，NPC 节点统一浅蓝灰底/灰蓝描边/深灰蓝字母（暗色模式深灰底/浅灰字），连线、虚线环、关系药丸标签也统一为蓝灰单色，只保留中心角色节点的主题蓝，与页面美化风格一致；径向布局不变。
  - **小红书私信详情顶栏上移**：HTML 内联 `height:50px; padding:0 10px` 把 `.nav-bar` 的安全区高度撑没了，返回键/头像/昵称被顶到状态栏区域。`xhs-app.css` 对 `#xhsDMDetailView > .nav-bar` 强制 `height: calc(safe-top + 52px)`、`padding: safe-top 10px 0`、`box-sizing: border-box`，与其它小红书页面顶栏同高同中线。
  - **从帖子私信发帖主时的归属错误**：`xhs-core.js` 的 `aiDmReply` 旧提示词「对方是从你发的帖子…」在「【对方】dm.name」的上下文里人称错乱，模型会以为帖子是用户发的。重写为「【你扮演】dm.name（发帖主本人）＋【来源帖子】dm.name（也就是你）发过一条帖子…这条帖子是 dm.name 自己发的，不是用户发的」，并明确禁止说「你发的帖子」。
  - 验证：本地 CDP（手机 390，安全区 47）——私信详情顶栏高 99px、返回/头像/文字块中线 73，与私信列表顶栏（99px/73）完全一致；关系图仍满足各 NPC 到中心距离 94、无越界/横向溢出；stub `XHS.ai` 捕获提示词确认含新归属说明且无旧错误句，回复气泡落库；零 JS 错误。
  - 资源：`npc-relations.js?v=20261215e`、`xhs/xhs-app.css?v=20261215a`、`xhs/xhs-core.js?v=20261215a`、`index.html`、`sw.js`（SW 升 v2.9.26）。
- **2026-12-15（Daon 美化适配小红书 + 通知可点击 + QQ 每角色实际日期感应，v2.9.27）**：
  - **内置美化覆盖小红书全部界面**：`daon-mobile.css`（`@media (max-width:899px)`）新增「8. XHS」约 760 行，手机端 `#xhs-app` 统一雾灰底 `#E9EFF5` + 内凹圆角卡片 + 丁香灰强调 `#8F6472`（顶栏/底栏圆键/发布按钮/热搜/通知/私信气泡/主页/模态/空态/暗色 `#17171a` 全部覆盖，安全区与底栏高度骨架仍由 `xhs-app.css` 负责）；`daon-desktop.css`（`@media (min-width:1024px)`）新增「10. XHS」约 850 行，桌面端白纸底 + 76px 左 rail + 发丝描边卡片 + 详情/私信/通知/热搜收进 880~980px 居中阅读列 + 暗色 `#1c1c1e`。字母头像统一低饱和灰蓝 `#8b97ad`（暗色 `#5f6b80`）。`index.html` 移除 `#xhsMessagesView` 顶栏的行内白底，`xhs-app.css` 补回原观感。
  - **小红书通知可点击并生效**：`xhs-core.js` 通知模型升级为 `{type,from,avatar,text,postId,charId,dmId,timestamp,read}`（旧数据按文案自动推断类型），新增 `openXhsNotification(id)` 按类型分发——点赞/评论/新帖 → 打开对应帖子详情（`postId` 缺失时按文案「…」摘要匹配，再兜底我/发布人的最近帖子），私信通知 → 切到对应私信分类并打开私信详情，关注 → 打开角色主页；点击即标已读并持久化，未读行淡粉底 + 类型角标 + 类型标签 + 底栏通知页红点，顶栏新增「全部已读」按钮 `markAllXhsNotificationsRead`，`aiDmReply` 推送的私信通知带上 `dmId/charId`。
  - **QQ 每角色自定义「实际日期感应」**：新增 `role-time-sense.js`——`chat-settings-screen` 时区设置下方动态注入「实际日期感应」开关与「TA 的出生年份 / “我”的出生年份」输入框（留空自动从人设「XXXX年出生 / 生于XXXX年 / XX岁」识别，每个聊天单独保存 `enableRealDateAwareness / realDateCharBirthYear / realDateMyBirthYear`，`完成` 时随原 `db.chats.put` 一并写入，刷新后回填）。开启后包装 `window.fetch`，对发往 AI 的主对话请求（OpenAI 兼容 `/v1/chat/completions` 的 `messages[0].content` 与 Gemini `:generateContent` 的 `contents[0].parts[0].text`，用角色人设签名匹配当前聊天）追加「现实日期与年龄感应」段：真实年月日/星期/时刻、按出生年份换算的「TA 今年几岁」与「“我”今年几岁」（如 2003 年出生 → 2026 年 23 岁），并要求以它覆盖旧人设里的矛盾年龄；群聊则逐位成员按人设换算。关闭或其它聊天不注入。
  - 验证：本地 CDP（390×844 手机 / 1440×900 桌面，原版 + Daon 手机/桌面 + 暗色）——通知 6 种类型真实鼠标点击全部跳到帖子详情/私信详情/角色主页并落库，全部已读/重载持久化通过；小红书各界面在 Daon 手机/桌面下无报错、无横向溢出；时间感应探针用 mock fetch 捕获真实发送请求：开启时请求体含 `2026年12月15日 星期二`、`你今年 **23 岁**`、`“我”今年 **22 岁**`，关闭后同请求不再含该段，手动填 2005 年则输出 21 岁，Gemini `generateContent` 与群聊成员年龄换算均命中，辅助请求不注入，零 JS 错误。
  - 资源：`role-time-sense.js?v=20261215a`（新增）、`xhs/xhs-core.js?v=20261215b`、`xhs/xhs-app.css?v=20261215b`、`daon-mobile.css?v=20261215c`、`daon-desktop.css?v=20261215c`、`theme-switcher.js?v=20261215c`、`index.html`、`sw.js`（SW 升 v2.9.27）。
- **2026-12-15（小红书底栏均距 + 世界事件淡红 + 美化图标本地化 + 分组标签左移 + QQ 全视图悬浮栏 + 番茄小红书纯文本，v2.9.28）**：
  - **内置美化的小红书底栏均距**：`daon-mobile.css` 第 8.3 段旧规则把 `.xhs-tab` 压成 `flex:1 1 0; max-width:44px` 且无 `justify-content`，5 个键在 366px 栏内靠左堆叠、右侧空一截。改为底栏 `justify-content: space-between !important; gap: 0 !important`，每个 `.xhs-tab` 固定 42×42 圆形、`flex: 0 0 42px`、内容居中，5 键沿栏等距铺开（探针实测 x=12/84/156/228/300，间距 72）。
  - **世界事件热点改淡红**：`xhs/xhs-app.css` 中 `.post-world-event`（浅色 `#fff0f3→#fffafb`、左 3px `#ff7f95`、`::after` `#d9536b`；暗色 `#3a2229→#2a2326`、`#ff7f95`）及 `.we-bar i`、`.we-arc`、`.we-arc-state.open`、`.we-step-tail.open .we-dot/.we-tail-title` 全部由橙黄系改为粉红系；并在 `daon-mobile.css` / `daon-desktop.css` 新增 `.post-item.post-world-event` 的 `!important` 规则（浅色 `#fff1f4` + `#ffd9e1` 边框 + `#ff7f95` 左边；暗色 `#2a2226` / `#57313e` / `#ff7f95`），压回通用 `.post-item` 的白边覆盖。
  - **内置美化按钮不再空白**：`daon-mobile.css` 原先给约 39 个按钮（header 操作键、发送/等待回复/取消回复、多选栏 6 键、通话接听/挂断、弹窗关闭、评论发送、长期记忆操作键等）挂 `https://i.postimg.cc/...png` 外链图腾并 `display:none !important` 隐藏原始 DOM `<svg>`/局部 `<img>`，网络拦截后整颗按钮空白。现删除全部 postimg 外链，改为直接显示原内联 `<svg>` / 本地图标（`stroke: currentColor`、`color: var(--daon-accent-ink)`），发送与通话键用内联 data-URI SVG；`#cancel-reply-btn` 恢复显示 `×`，`#comment-send-btn` 恢复显示「发送」。
  - **消息界面标签左移并改名**：`chat-group.js` 的 `injectUi()` 标签顺序改为 `分组(role) → 好友(all) → 群聊(group)`，文案由「自定义分组」改为「分组」。
  - **QQ 动态/收藏/主页显示悬浮底栏**：`chat-group.js` 的悬浮胶囊规则加 `display:flex !important`（压过混淆脚本给它写的内联 `display:none`），并给 `#favorites-list`、`#qq-social-feed .qzone-content`、`#qq-social-detail`、`#npc-list-view .qq-home-scroll` 增加底部留白，内容不再被胶囊遮住。
  - **番茄内嵌小红书发帖不再出 HTML 卡片**：`fanqie/js/05-offline-xhs.js`、`06-xhs-world.js`、`07-init-shopping.js`、`12-wallet-family.js` 的 AI 提示词移除「创意模块铁律 / 可选字段铁律」及 `htmlModule` 示例（原示例带 `onclick='alert(...)'`、`<input type='radio'>` 等），统一要求正文纯文本；`06-xhs-world.js` 顶部新增 `xhsEscapeText()`，帖子正文、详情页正文与评论、评论正文全部转义后以文本呈现；`05-offline-xhs.js` 的 `generateXhsPostFromAI` 改为解析 AI 返回的 JSON（兼容 ```json 围栏、数组取第 0 项）取 `content/authorName` 并 `stripHtml`，所有 `htmlModule` 写入改为 `null`、渲染处不再插入。
  - 验证：本地 CDP（390×860 + 安全区，原版 / Daon 手机 / Daon 桌面）探针——小红书底栏 5 键等距、世界事件卡 computed style 为淡红渐变 + `rgb(255,127,149)` 左边、`daon-mobile.css` 无 `postimg.cc`、`.action-btn/#send-btn/#wait-reply-btn/#cancel-reply-btn/#selection-*` 等图标可见、网络无 `ERR_BLOCKED_BY_ORB`；QQ 消息/动态/收藏/主页四视图悬浮栏均 `display:flex` 且位于底栏高度、内容有留白；标签顺序为「分组 / 好友 / 群聊」；番茄 `createPostElement` 渲染含 `<button onclick>` 与 `<input>` 的样本时显示为纯文字、无真实按钮/输入框；4 个 fanqie JS `node --check` 通过，零 JS 报错。
  - 资源：`daon-mobile.css?v=20261215d`、`daon-desktop.css?v=20261215d`、`theme-switcher.js?v=20261215d`、`xhs/xhs-app.css?v=20261215c`、`chat-group.js?v=20261215v2928`、`fanqie/js/*?v=20261215a`、`fanqie/sw.js`（`fq-20261215a`）、`fanqie/version.json`（`20261215.1000`）、`index.html`、`sw.js`（SW 升 v2.9.28）。
- **2026-12-15（小红书「推进一次」即时反馈 + 黑市改美团外卖，v2.9.29）**：
  - **世界事件「推进一次」不再像没反应**：`xhs/xhs-core.js` 的 `worldTick(manual)` 原先所有反馈都压在末尾 toast，前面的 AI 调用 / `persist()` 都是 `await`；期间按钮外观不变，且 `_worldEventing` 锁住时点击会被静默 `return`。现在手动推进一开始就给按钮加 `#xhsWorldTickBtn` 的「推进中…」禁用态 + `toast('世界正在推进…')`；锁占用时提示「世界正在推进中，请稍候…」；`ensureWorldState()` 移进 try，`finally` 统一恢复按钮。
  - **黑市拍卖改为美团外卖**：桌面 App 图标换成美团黄外卖袋 SVG + 文案「美团」；新增独立模块 `meituan/meituan.js` + `meituan/meituan.css`，在 `script.js` 之后加载并覆盖 `window.openAuctionScreen`，原混淆脚本不必改动。沿用 `.screen` 机制把 `#mt-screen` 插进 `#phone-screen`。
  - **外卖机制一比一复刻**：8 家商家（评分 / 月售 / 配送时长 / 距离 / 起送价 / 配送费 / 满减与品牌标签）、金刚区分类、搜索、综合/销量/距离/免配送费筛选、商家详情（店铺头 / 公告 / 领券条 / 左分类右菜单）、菜品加减购物车与底栏合计、购物车弹窗、结算页（地址切换 / 送达时间 / 备注 / 三种支付方式 / 费用明细）。
  - **优惠券机制**：券池 8 张（平台通用券 + 指定商家券，含门槛 / 面额 / 有效期）；领券中心与「我的券包」双 tab，新用户默认送 2 张；结算时按门槛与适用店铺自动挑最优券，可手动改选或不用券，下单后券标记已使用、过期自动失效。
  - **订单机制**：下单后进入追踪页，5 段状态（已接单 → 制作中 → 已取餐 → 配送中 → 已送达）按 8 秒自动推进，含骑手卡、预计时间、进度条与费用明细；进行中 / 历史订单列表、再来一单、五星评价；状态与券包持久化在 `localStorage['mt_waimai_state_v2']`，离线回来按时间补齐进度。
  - 验证：Node DOM 模拟 26/26 通过（商家渲染、加购、最优券自动抵扣 ¥5、实付 ¥22、下单清车、5 段追踪、领券中心、搜索与筛选、再来一单）；`_xhs_tick_test` 6/6 通过（按钮即时变「推进中…」并禁用、首条 toast、锁占用提示）；无头 Chrome DOM 转储确认 `#mt-screen`、8 张商家卡、推进按钮均在位；`node --check` 全部通过，零语法错误。
  - 资源：`meituan/meituan.js?v=20261215a`（新增）、`meituan/meituan.css?v=20261215a`（新增）、`xhs/xhs-core.js?v=20261215c`、`index.html`、`sw.js`（SW 升 v2.9.29）。
- **2026-12-15（开屏美化与交互修复 + 黑市彻底删除 + 美团 App 高保真重建，v2.9.31）**：
  - **开屏后美化不再"长时间没起效"**：`index.html` 在 `<head>` 解析阶段就按本机偏好把 Daon 主题 CSS link 注入并按开关启用（不等 `DOMContentLoaded`），浏览器与其余资源并行下载，首屏即带美化；`theme-switcher.js` 改为复用已注入的 link（不再重复 `<link>`）。桌面/手机主题均可即时生效、刷新保留。
  - **界面无法滑动 / 按钮点不动修复**：根因是公告弹窗 `#update-notice-modal` 开屏即弹、内容框 `pointer-events:auto` 盖在屏幕中央，且旧逻辑靠倒计时判断、无倒计时时要等 20s 才自动关闭。现在整层（含内容框）一律 `pointer-events:none`，倒计时从显示起 3.2s / 硬超时 4.5s 自动关闭，守卫脚本尽早启动不等 DOMContentLoaded；另加残留透明遮罩穿透兜底。
  - **黑市功能板块彻底删除**：从 `index.html` 移除整个 `#auction-screen` DOM（拍品展示 / 竞价 / 出价按钮全部移除），桌面入口不再指向黑市。原 `script.js` 里的拍卖函数因无入口与 DOM 成为不可达死代码，不影响运行。
  - **美团图标美化**：换成美团黄渐变底 + 手绘袋鼠脸 SVG（耳朵 / 腮红 / 高光眼），辨识度更高。
  - **美团 App 高保真重建（`meituan/meituan.js` v3.0）**：新增底部 4 tab（首页 / 外卖 / 订单 / 我的）；首页加 Banner 自动轮播（3 张）+ 10 项金刚区 + 附近好店筛选流；独立搜索页（热搜 / 搜索历史 / 实时结果）；商家详情新增「评价 / 商家信息」tab（评分、评价卡、商家资质与公告）；结算加入店铺满减（满 N 减 M）+ 餐具份数 + 配送时间选择 + 备注 + 支付方式，与优惠券叠加计算；新增地址管理（新增 / 编辑 / 设默认）、智能客服（常见问题快捷问 + 自动回复）、会员卡、收藏、订单记录支付方式与满减明细。数据层升到 `localStorage['mt_waimai_state_v3']`。
  - 验证：无头 Chrome 端到端 31/31 通过（首页 / Banner / 金刚区 / 搜索 / 商家 / 加购 / 评价 / 商家信息 / 满减结算 / 地址增删改 / 下单追踪 / 订单列表 / 领券 / 我的 / 客服）；集成检查 8/8（无黑市 DOM、公告不拦截、图标入口、无 JS 报错）；主题注入 1 条 link 无重复；`node --check` 全通过。
  - 资源：`index.html`、`meituan/meituan.js?v=20261215g`、`meituan/meituan.css?v=20261215g`、`theme-switcher.js?v=20261215e`、`notice-interaction-fix.js?v=20261215f`、`sw.js`（SW 升 v2.9.31）。**发布方式改为直接推 GitHub Pages（`siiliinvvv/ovo330` main），不再询问。**
- **2026-12-15（美团关联 QQ 主页人设 + 内置美化适配 + 全界面 review，v2.9.32）**：
  - **关联 QQ 主页人设**：美团「我的」头像/昵称/人设文案改读 QQ 主页单一数据源 `ovo330_qq_profile_v1`（`qq-profile.js` 新增 `window.qqProfileData()` / `qqProfileSetActive()`）；点头像或「关联QQ主页人设」进入人设选择页，可切换任一套人设并全端同步（`qq-profile-change` 事件实时刷新美团）；客服头像跟随当前人设；可一键跳转 QQ 主页编辑/新增人设。
  - **底栏图标与对齐**：底部 4 tab 的 emoji（🏠🛵📋👤）全部换成线性 SVG（与聊天/小红书同一视觉语言），选中态改圆键；次级页面顶栏统一为白色 `mt-page-nav`（返回键也是 SVG），不再复用黄色商家 hero。
  - **内置美化覆盖美团**：`daon-mobile.css` / `daon-desktop.css` 新增美团适配：手机端去亮黄改雾灰、金刚区内凹圆键、卡片描边、底栏 28px 圆角与深色圆键选中（对齐小红书）；桌面端底栏转左侧 76px 竖 rail、内容让位并限宽 900px、顶栏白纸化；含深色模式。
  - 验证：无头 Chrome 端到端 38/38（人设读取/切换/事件联动/客服头像/SVG 底栏/12 个视图/顶栏）、Daon 计算样式 8/8、桌面 rail 6/6；4 屏截图 review 通过；`node --check` 全通过。
  - 资源：`meituan/meituan.js?v=20261215i`、`meituan/meituan.css?v=20261215i`、`qq-profile.js?v=20261215i`、`daon-mobile.css`/`daon-desktop.css`、theme-switcher.js、`index.html`、`sw.js`（SW 升 v2.9.32）。
- **2026-12-15（美团首页返回键 + 晋江文学城 + QQ邮箱重建 + QQ频道重建，v2.9.33）**：
  - **美团首页返回键**：首页搜索框同一行左侧新增 SVG 返回键（`mtHomeBack()`，点此回桌面），与搜索框垂直居中对齐，Daon 移动/桌面均适配。
  - **晋江文学城 App**：番茄小说图标右侧新增「晋江文学」入口，新建 `jinjiang/` 独立 App（`index.html`+`app.js`，仿 `fanqie-bridge` 的 `jinjiang-bridge.js/css` iframe 壳）。1:1 复刻：书城/分类/书架/我的 4 tab、Banner 轮播、金刚区、编辑推荐、人气榜单、新书速递、书籍详情（文案/目录/书评/加书架）、阅读器（章节/目录/夜间/字号）、搜索、QQ 人设关联。12 部作品数据，localStorage `ovo330_jinjiang_v1`。
  - **QQ邮箱重建**：彻底删除旧 `email-screen`/`email-detail-screen`/`email-generator-modal` DOM 与旧逻辑（混淆脚本函数不再可达），在 QQ动态→邮箱原位置新建 `qqmail/` 独立 App（`qqmail-bridge.js` 覆盖 `window.openEmailApp`/`backFromEmail`）。1:1 复刻：蓝色主题、5 文件夹（收件箱/星标/已发送/草稿/垃圾箱）、邮件列表（未读红点/附件/星标）、详情（回复/转发/星标/删除）、写邮件、搜索、通讯录、设置，10 封种子邮件，localStorage `ovo330_qqmail_v1`。
  - **QQ频道重建**：删除 QQ动态→社区入口文案与旧社区面板，在原位置新建 `qqchannel/` 独立 App（`qqchannel-bridge.js` 捕获阶段拦截社区入口 click）。1:1 复刻：频道/发现/消息/我的 4 tab、8 大分类、热门频道、频道详情（子频道/帖子流）、发帖、加入/退出频道、创建频道、QQ 人设关联，8 个频道数据，localStorage `ovo330_qqchannel_v1`。
  - 验证：晋江 15/15、QQ邮箱+频道 24/24、主页面集成 15/15、入口点击拦截 3/3；4 张截图人工 review 通过；`node --check` 全通过。
  - 资源：`index.html`、`meituan/meituan.js`、`daon-mobile.css`/`daon-desktop.css`、`jinjiang/*`、`jinjiang-bridge.js/css`、`qqmail/*`、`qqmail-bridge.js/css`、`qqchannel/*`、`qqchannel-bridge.js/css`、`sw.js`（SW 升 v2.9.33）。
- **2026-12-16（交互卡死长久修复 + 晋江创作中心，v2.9.34）**：
  - **根因**：v2.9.33 删除 QQ邮箱 DOM 后，混淆主脚本 `script.js` 启动期仍对已删除的 `start-generate-email-btn` 等元素执行 `getElementById(...).addEventListener()`，抛 `TypeError` 中断整条初始化回调，导致其后所有事件绑定（主页滑动、按钮点击）未注册 —— 这是「主页反复无法滑动/点不动」以及桌面端异常（顶栏卡住的橙色进度条、图标回退成文字）的真正原因。之前只中和遮罩是治标。
  - **长久机制①**：新增 `legacy-compat.js`，集中托管被删除功能的隐藏 DOM 兼容节点（当前为旧邮箱 25 个 id），在 `script.js` 之前 defer 加载，确保启动期绑定永不落空。以后删功能只改这里，不再改混淆脚本。
  - **长久机制②**：新增 `interaction-guard.js` 自愈守卫 —— 开屏 4.5s 硬超时、透明/全屏遮罩指针中和、初始化完整性探测（showScreen 缺失时强制撤开屏并提示）、每 2s 巡检 + 切回可见/聚焦立即巡检，并暴露 `window.ephoneRepair()` 手动修复入口。
  - **晋江创作中心**：把番茄小说「小说创作」流程复刻进晋江并改用晋江风格。「我的」新增创作中心入口；创作中心含我的作品/草稿箱、作品管理（阅读/续写更新/发布草稿/删除）；新建作品支持 AI 自由创作 / 基于 QQ 人设创作、8 大题材频道、核心设定/小说梗（预设+自定义）、生成篇数；配置 OpenAI 兼容接口则 AI 生成，未配置则用内置离线灵感引擎；作品可复用阅读器、作者有话说/排雷/标签等晋江文案要素，localStorage `ovo330_jinjiang_v1` 持久化。
  - 验证：交互守卫健康检查 11/11、晋江创作端到端 27/27（作品生成/保存/阅读/续写/删除/草稿/设置），移动端与桌面端均 ERRS[0]；`node --check` 全通过。
  - 资源：`legacy-compat.js`、`interaction-guard.js`、`jinjiang/index.html`、`jinjiang/app.js`、`index.html`、`sw.js`（SW 升 v2.9.34）。
- **2026-12-17（生活地图「日程 SCHEDULE」复刻 + 美团订单进度复刻，v2.9.41）**：
  - **生活地图 → 日程 SCHEDULE（参考图 1:1 复刻）**：新增独立模块 `life-schedule.js`/`life-schedule.css`，用捕获阶段点击拦截接管原「生活地图」按钮（不动 2MB 混淆主脚本）。界面含：顶栏（家 / 日程 / …）、「日程 | SCHEDULE · 上次推演 刚刚」标题、QQ 主页人设头像切换行、CITY 灰白手绘地图（街道网格 + 命名点位 + 头像图钉 + 指北针 + 点节点看详情）、「全天日程 N 站 · 08:00—22:40」时间轴（当前时刻标「此刻」）、底部「上次推演 · 共 N 站 + 重新推演」。点位/时间轴点击弹出详情：在做什么 / 没说出口的 / 关闭 / 重新推演，并注明「依据人设、世界书与今天的日程生成，独立保存不写进聊天记录」。
  - **推演双引擎**：配置 OpenAI 兼容反代则 AI 依据人设+世界观生成 10 站日程；未配置则用内置离线推演引擎（10 个生活场景 × 动作 × 心里话，按人设哈希确定性生成，非兔角色自动替换措辞）。结果持久化 `ovo330_life_schedule_v1`，人设/头像跟随 QQ 主页单一数据源；桌面端居中弹层、暗色模式适配。
  - **美团订单进度（参考图 1:1 复刻）**：`renderTracking()` 重写为极简灰白样式 —— 顶栏「订单进度」+ 返回 + 家图标、大号购物车圆章 + 商家已接单/收到订单说明 + 店铺·实付·支付方式、路线卡片（骑手距商家 0.7km + 折线路线 + 家标记 + 约48分钟送达/全程约48分钟）、纵向 5 步时间轴（商家已接单→备餐中→骑手赶往商家→取餐等待→骑手已取餐，含完成/当前态），底部 3 tab（首页/订单/我的）。原订单明细/评价功能完整保留；Daon 手机/桌面 + 暗色模式适配。
  - 验证：无头 Chrome 端到端 35/35（日程面板/头像切换/地图 6 点位/10 站时间轴/此刻标签/详情弹窗/离线重新推演落库 + 美团订单下单→追踪/5 步/ETA/底栏/支付方式）、集成加载 3/3、零 JS 错误；`node --check` 全通过。
  - 资源：`life-schedule.js`（新增）、`life-schedule.css`（新增）、`index.html`、`meituan/meituan.js`、`meituan/meituan.css`、`daon-mobile.css`/`daon-desktop.css`、`sw.js`（SW 升 v2.9.41）。
- **2026-12-17（日程模块交互修复 + 地图缩放 + 头像行重排，v2.9.42）**：
  - **修复所有按钮点不动**：根因是全局 `interaction-guard.js` 的「透明遮罩中和」会把 class/id 含 `mask/overlay/...` 的全屏层强制 `pointer-events:none`；日程详情遮罩原用 `.ls-mask` 命中该规则，守卫每 2s 巡检一次把它中和，导致详情弹窗的关闭/重新推演全部失效。改为 `ls-dim`（避开关键字）+ CSS `pointer-events:auto !important`，并修复隐藏弹窗的按钮仍拦截底部「重新推演」点击的问题。
  - **地图放大缩小**：新增 `＋ / － / 百分比 / ⟲` 缩放控件、鼠标滚轮、双指捏合，放大后可在地图内拖动平移；地图点位/图钉随 scale 一起变换。
  - **头像行**：移除贴着头像的「日程 SCHEDULE / 上次推演」标题行（顶栏已有「日程」）；第 1 个头像改为「我」（来源 myNickname/myAvatar/myPersona + QQ 主页人设），提供「隐藏我 / 显示我」开关（持久化 ovo330_ls_show_me）；第 2 个头像为当前聊天角色（chat-header-title + db.chats 单一数据源），头像与 ta 的人设自动同步。
  - 顶栏「···」菜单可用（隐藏我 / 重新推演 / 关闭日程），每个按钮均有即时反馈。
  - 验证：无头 Chrome 模块级 48/48 + 真实页面集成 7/7，零 JS 错误；SW 升 v2.9.42。
- **2026-12-17（群聊生活地图，v2.9.43）**：
  - **群聊也能开生活地图**：`life-map.js` 原本在群聊时隐藏入口按钮，本模块用 MutationObserver + 周期巡检强制恢复显示（含标题变化后重判），群聊/单聊均可点开。
  - **按头像切换地图与日程**：群聊上下文经 `db.chats`（isGroup + members）解析出「群·全员」+ 每位成员。第 1 个头像 = 全员：地图把每位成员此刻所在地点画成各自的头像图钉（4/5… 人即 4/5… 个点），下方「群成员此刻」列出每人此刻在做 / 在想（各自独立推演、独立保存）；点图钉/成员行弹出「此刻在做什么 / 没说出口的 + 看 TA 的日程」。第 2 个头像起 = 单个 char 的地图 + 日程时间线，**时间线倒序**（22:40 → 08:00），顶栏显示「群·成员名」；点回「全员」回到总览。
  - 单聊保持原样（我可隐藏 + 当前聊天角色，时间线正序）。「重新推演」在全员视图会为所有成员重推，在单人视图只推当前角色。
  - 验证：无头 Chrome 群聊端到端 25/25（全员视图/4 人地理图钉/此刻清单/成员倒序/切换/详情弹窗/单聊回归）+ 真实 `index.html` 集成 9/9 + 群聊按钮强制显示测试 OK，零 JS 错误；SW 升 v2.9.43。
- **2026-12-17（日程顶栏对齐全局 .header，v2.9.44）**：
  - **顶栏平齐/协调/适配**：日程面板顶栏原为「房子图标 + 靠左标题 16px + ···」、纯白 52px，与主 App 所有界面统一的 `.header`（系统状态栏 + `‹` 返回 + 绝对居中标题 17px/600 + 右侧操作按钮）不一致。现改为：模拟状态栏（时间取自 `status-bar-time` + 信号/WiFi/电池 SVG，45px 留白）、`‹` chevron 返回、标题绝对居中 17px/600、右侧 `···` 三点 SVG；手机端与桌面端（居中卡片）均生效，暗色模式沿用 --ls 变量。更多菜单、返回关闭功能保留。
  - 验证：无头 Chrome 顶栏功能测试 19/19 + 真实 `index.html` 集成 6/6，零 JS 错误；截图确认手机全员/单成员、桌面三态顶栏与其他界面一致；SW 升 v2.9.44，资源参数 20261217d。
- **2026-12-17（今日新增内容接入内置美化，v2.9.45）**：
  - **日程 / 群聊生活地图接入 Daon**：`daon-mobile.css` 把 `life-schedule.css` 的 `--ls-*` 令牌整体映射到 Daon 的雾灰/丁香/奶油色板，顶栏、头像圆片、CITY 地图、图钉、群成员「此刻」清单、倒序时间轴、底部推演条、详情抽屉与深色模式全部换材质；选中态统一主题墨色光圈，按钮保留原有点击逻辑。
  - **桌面白纸化**：`daon-desktop.css` 新增第 12 节，把 440px 日程卡做成白纸对话框（发丝描边 + 极浅投影），地图楼块/路网、全员图钉、成员清单、弹窗按钮按桌面双栏语言重排，hover 反馈对齐其他视图；深色模式兼容三种 dark 挂载位置（日程面板挂在 `body` 下）。
  - **美团订单进度补适配**：补齐购物车圆章、路线卡片、骑手距离 chip、ETA 条、5 步时间轴圆点/连线/步骤文字、路线 SVG 描边在手机雾灰与桌面白纸两套主题下的取色，含深色模式。
  - 资源版本统一：`index.html`、`theme-switcher.js` 与 `sw.js` 的 Daon 资源参数统一为 `20261217e`，避免运行时注入的日程样式与美化样式缓存错位；SW 升 v2.9.45。
- **2026-12-17（生活地图头像 / 私聊倒序 / 人设化日程，v2.9.46）**：
  - **头像空白根因修复**：`avatarStyle()` 把 `url("...")` 的双引号写进同样是双引号包裹的 `style="..."`，属性被提前截断，背景图始终解析失败，只剩首字母兜底。改为 `url('...')`；同时头像解析不再只读不存在的 `#chat-header-avatar`，改为按 chat id / 姓名查 `db.chats` 与 `db.npcs`（`settings.avatar` / `aiAvatar` / `avatarUrl` / `photo`），再退回聊天列表 DOM，最后才生成稳定的彩色首字母头像；过滤 `avatar-initial` 白底字母图与境外默认图床占位图。
  - **私聊时间线倒序**：`viewStations()` 从「仅群成员倒序」改为「除群·全员外一律倒序」，我 / 当前聊天角色 / 群成员共用同一套 22:40→08:00 视图；详情弹窗仍按视图索引取站点，不会错位。
  - **人设化日程引擎**：新增 25 个生活场景素材与 15 类人设原型（学生/教师/程序员/医护/创作者/健身/美食/宅/社交/夜猫/上班族/长者/旅行者/兔系等），由人设关键词选原型决定地点顺序，再由爱好关键词（读书/咖啡/宠物/健身/做饭/音乐/摄影/游戏/电影）替换对应站点并注入心里话；姓名+人设做确定性微调，早起/夜猫还会偏移时间。每位成员地图坐标随场景变化，群·全员视图的头像图钉不再重叠。AI 提示词同步要求「结合职业/爱好/作息，不要套用统一模板」。
  - 兼容性：日程数据加 `gen=2` 标记，旧版统一模板生成的离线日程会自动重推；AI 生成的结果保留。
  - 验证：无头 Chrome 端到端 14/14（真实头像 URL 读取、私聊倒序、群 4 成员头像/倒序/4 条互不相同的日程/人设关键词命中/图钉坐标分散、详情索引），零 JS 错误；截图确认头像可见、时间线倒序、每人地点不同。
  - 资源：`life-schedule.js?v=20261217f`、`index.html`、`sw.js`（SW 升 v2.9.46）。
- **2026-12-17（群聊全员跨城市区域地图 + 成员距离，v2.9.47）**：
  - **接入成员所在区域**：`life-schedule.js` 新增区域解析：读取 `localStorage['ephone-life-map-v1'][roleId]` 的 `homeCity`（虚构地区）/ `realCity`（现实城市参照）/ `region`，按虚构城→现实城映射表（辉城/惠城→大连、流城→深圳、星城→长沙…）+ 内置 50 座城市经纬度表换算成地图坐标；没填城市时从人设文本兜底关键词，再没有就按姓名稳定散列撒在国土范围，避免图钉全挤一点。
  - **大范围区域地图**：群·全员视图从单城小地图改为更高（320px）的区域图——示意陆地/水系/网格（不描绘真实国界），一座城市一个锚点标签，同城成员围绕锚点做小偏移，异地成员按经纬度投影拉开真实地理距离；缩放/平移/双指手势沿用。
  - **成员间距离**：两两成员用虚线相连，中点标注 Haversine 直线距离（km，如大连↔深圳 1956 km），人数>6 改为只连当前所选成员避免杂乱；成员行加城市标签 chip，详情弹窗显示「距 XX 约 N km」。
  - **Daon 双端美化**：手机端区域陆地白卡/水系浅灰/距离标签奶油白/城市标签丁香底，桌面端白纸发丝描边 + hover 反馈，深色模式兼容三种挂载位置。
  - 验证：无头 Chrome 端到端 12/12（区域图/2 城锚点/1956km 标注/图钉分散/城市标签/详情距离）+ Daon 取色 14/14，零 JS 错误；截图确认手机/桌面/Daon 三态。
  - 资源：`life-schedule.js?v=20261217g`、`life-schedule.css`、`index.html`、`sw.js`（SW 升 v2.9.47）、`daon-mobile.css` / `daon-desktop.css`。
- **2026-12-17（地图固定 + 状态栏跟随全局开关，v2.9.48）**：
  - **地图固定不动**：日程面板原把「头像行 + 地图 + 时间线」全放进同一个 `.ls-scroll`，滚时间线时地图跟着跑。现拆成 `.ls-fixed-top`（头像行 + 地图，固定）与 `.ls-scroll`（仅时间线，独立滚动），`flex:1;min-height:0` 保证只滚时间线；缩放/平移/双指手势、切换头像、重新推演的滚动位置恢复均不受影响。
  - **状态栏遵守全局开关**：日程面板的模拟状态栏（时间/信号/WiFi/电池）此前无视设置里的「顶部状态栏」开关，用户关掉后仍显示。现以真实 `#status-bar` 的 computed `display` 为单一真源——为 `none` 时不渲染模拟状态栏，顶栏加 `.no-status` 补回顶部安全区避免标题贴顶；其它全屏界面（美团/晋江/QQ邮箱/QQ频道/小红书）本就共用全局状态栏，无需改动，本次已逐一 review。
  - 验证：无头 Chrome 端到端 11/11（无状态栏/有状态栏两态切换、地图固定区与滚动区结构、滚时间线地图 top 不变、时间线确实滚动）+ Daon 取色 13/13，零 JS 错误；截图 `_shots/ls_v2.9.48_nostatus_fixed.png`。
  - 资源：`life-schedule.js?v=20261217h`、`life-schedule.css`、`index.html`、`sw.js`（SW 升 v2.9.48）。
- **2026-12-17（同城小地图 + 未来站点隐藏 + 历史归档，v2.9.49）**：
  - **全员同城改回小地图**：群·全员视图此前一律用大范围区域地图，成员同地区时头像会挤成一点。现按 `realCity`/地区标签去重判断，若全员同地区则回到 262px 单城 CITY 图，头像按黄金角螺旋分散排布，距离连线/城市锚点不渲染；跨城仍用区域图 + km 标注。
  - **未来站点不显示**：私聊与群聊单成员时间线改为 `time <= 当前时间` 过滤后再倒序，未到时间的站点不再出现；「此刻」标签指向最近已过站点；群·全员「此刻」列表在无已过站点时不再回退显示未来站点；标题改为「已过日程」，顶部提示未到站数，空态给出说明。
  - **昨日日程归档**：profile 新增 `day` 日期标记（`ovo330_ls_history_v1`），每天首次打开自动把前一天（或更早未归档）的日程总结存历史——含姓名/头像/时段/站数/地点清单/摘要，按日期倒序展示于顶栏「⋯ → 历史日程」，同角色同日只归档一次，最多保留 120 天；重新推演会刷新日期标记。
  - **Daon 双端美化**：历史弹窗/条目 chip/空状态在手机雾灰与桌面白纸两套主题下取色，深色模式兼容。
  - 验证：无头 Chrome 端到端 15/15（同城小地图/头像分散、跨城区域图+距离、私聊与群成员未来站点过滤、历史归档+弹窗、历史入口）+ Daon 17/17，零 JS 错误；截图 `_shots/ls_v2.9.49_samecity.png`（手机/桌面）。
  - 资源：`life-schedule.js?v=20261217i`、`life-schedule.css`、`index.html`、`sw.js`（SW 升 v2.9.49）、`daon-mobile.css` / `daon-desktop.css`。

- **2026-12-21（桌面聊天左列回归 + 群聊生活地图时间线错开，v2.9.50）**：
  - **桌面聊天「不适配」根因修复**：打开任意会话（含群聊 / 旁观群聊）时脚本会把 `#chat-list-screen` 的 `.active` 摘给聊天屏，命中基础样式 `.screen:not(.active){display:none}`，左列（rail + 会话列表）整块消失，而聊天列仍从 `left:var(--dao-shell)` 起步，左侧只剩一大片页面灰底、内容整体右偏。`daon-desktop.css` 第 2 节补 `body:has(#chat-interface-screen.active) #chat-list-screen{display:flex !important}` 把左列拉回；宽屏模式（`body.desk-chat-wide`）仍有更高特异性的 `display:none` 正常收起左列。
  - **返回按键恢复**：桌面端原规则 `#chat-interface-screen #back-to-list-btn{display:none!important}` 把返回键永久隐藏，左列一旦不可用就完全出不去。现恢复显示（32px 圆角按钮 + hover 反馈，标题仍绝对居中）；宽屏模式下同样可见，点按回到会话列表。
  - **宽屏模式铺满整屏**：原宽屏模式隐藏 `#chat-list-screen`（rail 也在其中）却仍让聊天列从 `left:var(--dao-rail)` 起步，左侧白留 76px 灰边。改为 `left:0;width:100%` 真正铺满，内容仍限宽 860 居中。
  - **群聊生活地图不同角色时间线雷同**：三处根因一起修——① 成员人设只读 `m.persona`，真实数据常放在 `m.settings.aiPersona / description` 等字段，`recPersona()` 也只认 `settings.aiPersona`；现抽出 `memberPersona()` 统一兜底，并在 `resolveContext` 用原名 / 别名多路匹配角色记录；② 所有人共用同一组 `TIMES`（08:00 / 08:45 / 09:30…），即使地点不同时间也一字不差；新增 `jitterTimes()` 按身份种子在基准时刻上做 ±20 分钟（首末站 ±10、5 分钟粒度）浮动并保证严格递增，每人独立时间表；③ 无人设 / 同原型成员只在 3 套备用模板里选、地点顺序容易撞；`DEFAULT_ALT` 扩到 8 套，新增 `SCENE_ALTS` 弹性站点替换（咖啡店↔书店、健身房↔公园等，避开人设主线与相邻重复），爱好场景已出现则不再硬塞造成同一地点连刷。`SCHEMA` 升 3，旧版离线日程自动重推，AI 生成结果保留。
  - 验证：无头 Chrome 1440×810 桌面 Daon + 390×844 手机 Daon 双端——左列 437/rail 76/聊天列 1004、返回键 32×32 可见且点击回到全宽列表、宽屏模式聊天列 0→1440 且返回键仍在；群聊 5 名成员（含仅 `settings.aiPersona` 与完全无人设各 1 人）生活地图「群成员此刻」5 条互不相同、每人 10 站时间地点序列 5/5 唯一、gen=3，零 JS 错误；截图确认桌面双栏/宽屏/群生活地图与手机聊天正常。
  - 资源：`life-schedule.js?v=20261217j`、`daon-desktop.css?v=20261217f`、`theme-switcher.js?v=20261217f`、`index.html`、`sw.js`（SW 升 v2.9.50）。

- **2026-12-22（角色自我日程感应 + 顶栏状态实时刷新 + 生活地图天气特效，v2.9.51）**：
  - **① 角色清楚自己的时间线**：`life-schedule.js` 新增 `senseBlock(chat)` / `profilesForChat()`，把当前角色（单聊）或群成员（群聊）今天完整的 10 站时间线（HH:MM 地点：在做什么 + 心里想法）拼成「生活日程自我感应」提示块；首次对话还未推演过时按人设即时离线生成并落盘。`role-time-sense.js` 的 fetch 钩子在 OpenAI/Gemini 的 system 提示词最前面注入该块（与「实际日期感应」开关解耦，所有角色默认生效），并明确要求按时间线回答「现在在做什么 / 几点做了什么」，不允许说不知道或编造；群成员只按自己的时间线作答、不串台。
  - **② 顶栏状态栏实时刷新**：新增 `chat-status-sense.js`，从档案读取当前会话此刻站点 + 下一站，生成「此刻 公司 · 正在整理需求 → 12:20 茶水间」文案写入 `#chat-header-status .status-text`；打开会话 / 标题变化 / 每 30 秒刷新；首次打开无档案时借 `senseBlock` 即时生成，保证 AI 与顶栏用的是同一份时间线。文案做了截断避免移动端溢出。
  - **③ 生活地图天气特效**：`life-schedule.js` 用 Open-Meteo 免密钥接口按角色所在城市经纬度请求当前天气 + 当日最高/低温，30 分钟本地缓存（`ovo330_ls_weather_v1`），失败静默降级。地图左上角出现天气芯片（如「🌧 上海 12° · 8~15°」），并叠加 6 类特效：晴（暖光晕）/ 多云 / 雾（双层白纱）/ 雨（46 条确定性斜雨）/ 雪（34 片飘雪）/ 雷雨（雨 + 偶发闪电）；特效层 `pointer-events:none` 不挡图钉交互，遵循 prefers-reduced-motion。群·全员视图按选中成员城市显示。
  - 验证：无头 Chrome 1440×810 + 390×844 双端——单聊 senseBlock 10 站、群聊 3 成员 30 站且各不相同；顶栏状态文案随日程刷新（「此刻 公司 · … → 12:20 公司」）；天气芯片与雨特效 46 粒子正常渲染；零 JS 错误。
  - 资源：`life-schedule.js?v=20261222a`、`chat-status-sense.js?v=20261222a`（新增）、`role-time-sense.js?v=20261222a`、`life-schedule.css?v=20261222a`、`index.html`、`sw.js`（SW 升 v2.9.51）。

- **2026-12-22（性能梳理：首屏减负 + 运行时节流，v2.9.52）**：
  - **首屏传输量 -98%**：`index.html` 的 67 张静态图片加 `loading="lazy" decoding="async"`，其中 4 张动态填充头像（notification-avatar / island-album-art / music-player-cover / product-image-preview）保留 `auto` 避免首屏头像缺失。首屏图片请求 52→22、传输量 5888KB→95KB，加载耗时 1850ms→约 1100ms（DCL 1515→850ms）。线上 SW 有缓存，老用户几乎无感，首次访问收益最大。
  - **天气特效粒子 -60%**：`life-schedule.js` 的 `wxFx()` 雨 46→18、雪 34→14，配合略提不透明度维持观感；地图动画 DOM 从 80 降到 32，降低低端机持续重绘压力。
  - **顶栏状态栏缓存 + 节流**：`chat-status-sense.js` 加会话缓存（4s TTL，避免每次 click/标题变化都 `db.chats.toArray()` 全表读）、档案 JSON.parse 缓存（4s TTL）、refresh 节流（700ms 合并多重触发）、心跳 30s→60s；移除生成日程后的额外 `setTimeout(refresh,120)` 重叠刷新。
  - 验证：无头 Chrome 1440×810 首屏 DCL 850ms / 传输 95KB / 101 资源；生活地图雨特效 18 粒子、天气芯片正常；角色自我感应、顶栏状态、群聊 5 成员时间线三功能零回归、零 JS 错误；首屏可见头像加载正常。
  - 资源：`index.html`、`life-schedule.js?v=20261222b`、`chat-status-sense.js?v=20261222b`、`sw.js`（v2.9.52）。

- **2026-12-22（聊天卡死修复 + 顶栏状态精简防误触 + 图片失败占位，v2.9.53）**：
  - **聊天界面完全卡死修复**：根因是 `interaction-guard.js` 的 `neutralizeOverlays()` 把全屏、透明背景、铺满屏幕的 `#chat-messages` 滚动容器误判成「遮罩层」，每 2 秒巡检时给它写 `pointer-events:none`，导致聊天区滑不动、点不动、退不出。修复为白名单豁免（消息区/输入区/激活屏幕/可滚动容器一律放行），并加 `healChatScroll()` 每次巡检自愈清除残留的 `pointer-events:none`。
  - **顶栏状态太长易误触**：`chat-status-sense.js` 精简文案——单聊只留「此刻 地点 → 时间 下一站」（去掉整句 doing，如「此刻 宠物店 → 17:30 健身房」），群聊最多列 2 人。`daon-mobile.css` / `daon-desktop.css` 给状态栏加 `pointer-events:none !important` + 单行省略，`chat-status-sense.js` 再加行内样式双保险，点击穿透到下层按钮，不再遮挡返回键/功能键。
  - **图片消息失败占位**：`img-fallback.js` 对 `#chat-messages` 内加载失败的图片改用内联 SVG「图片加载失败」占位（带图片图标 + 文字），不再显示容易误解成邮件附件的信封图标。
  - 验证：CDP 无头 Chrome 390×844 复现——连续 3 次 `ephoneRepair()` 后 `#chat-messages` 仍 `pointer-events:auto`、可滚动；状态栏文案 19 字单行、点击命中下层 `header`；坏图显示「图片加载失败」；零 JS 错误。
  - 资源：`interaction-guard.js?v=20261222c`、`chat-status-sense.js?v=20261222c`、`img-fallback.js?v=20261222c`、`theme-switcher.js?v=20261222c`、`index.html`、`daon-mobile.css?v=20261222c`、`daon-desktop.css?v=20261222c`、`sw.js`（v2.9.53）。
- **2026-12-22（破限模式：解除应用层数值上限，v2.9.54）**：
  - 新增 `no-limit.js`：集中管理两套 AI 链路的所有数值上限，`window.NoLimit.get(key, original)` 统一入口，默认开启、localStorage(`ephone-no-limit-cfg`) 持久化、父页面与 fanqie iframe 同源共享。只解除应用层上限，不碰安全/格式铁律。
  - 覆盖上限：会话记忆窗口 4→40 / 字符 700→12000 / 回忆概率 0.55→1、RAG 片段 2→12 / 字符 420→8000 / 跳过概率 0.35→0、网关并发 3→16 / 重试 1→4、聊天记忆 20→500、总结 token 1万→20万、群游戏记忆 20→500、情书字数 100→4096、朋友圈注入 3~5→30、单片段截断 40→400。
  - 接入点：`ephone-memory.js`、`ephone-rag.js`、`ephone-gateway.js`（父页面，加载时读 CFG）、`fanqie/js/02-chat-ai.js`、`17-games.js`、`14-lovers-letter.js`（iframe，运行时读 get）。关闭模式时全部回退原默认值，行为不变。
  - UI：API 设置页「参数设置」区加「破限模式」开关（`no-limit-ui.js` 接线），切换后写状态并重载页面使 CFG 类改动生效。
  - 资源：新增 `no-limit.js?v=20261222d`、`no-limit-ui.js?v=20261222d`；`ephone-memory/rag/gateway.js?v=20261222d`、`fanqie/js/02-chat-ai/14-lovers-letter/17-games.js?v=20261222d`、`index.html`、`fanqie/index.html`、`sw.js`（v2.9.54）。
- **2026-12-24（彻底移除番茄小说模块，v2.9.55）**：
  - 删除 `fanqie/` 整目录（43 个文件）及 `fanqie-bridge.css` / `fanqie-bridge.js`；移除主屏「番茄小说」入口、`fanqie_open` 工具注册、桥接预缓存及 `clarity-fix.css` 中相关样式。
  - 浏览器端历史数据一次性清理：主页面启动时删除 IndexedDB `OVOII_DB_V2` 与 6 个专属 localStorage 键；`sw.js` 激活与清缓存时删除 `fanqie-` 前缀 CacheStorage（仅清理已下线模块，不影响主应用数据与晋江等模块）。
  - `no-limit.js` 收敛为仅管理主链路上限；更新 README 顶部说明与目录结构。
- **2026-12-24（番茄小说原生板块重建，v2.9.56）**：
  - 从 `ujezuqu611-ux/jrsy-web` 的「同人论坛」板块移植功能结构，作为 **330 主应用内的原生 `#fanqie-screen`**（非 iframe 子应用），改名为「番茄小说」，配色参考真实番茄小说 App（番茄橙红 `#ff5a36` / 暖白 / 浅橙标签）。
  - 完整板块：分类信息流（10 类 + 自定义标签管理）、作品/帖子详情与评论、书架与批量管理、书籍目录与章节阅读、发布作品（标题/正文/作者有话说/标签/分类/字数）、热度/新作/收藏三榜、我的资料与 CP 管理、同人梗筛选弹窗；移除源项目的 R18 越狱内容。
  - 新增 `fanqie-native.css` / `fanqie-native.js`（全部选择器与 ID 以 `#fanqie-screen` / `fq-` 隔离，数据存 `ovo330_fanqie_v1`）；主屏左下新增橙红番茄图标入口，`ephone-tools.js` 恢复 `fanqie_open` 工具，`sw.js` 升 v2.9.56 并预缓存两文件。
  - 验证：390×844 与 1440×900 双视口贴合手机框、零横向溢出；分类筛选/点赞/评论/书架/阅读/发布/排行/资料/CP/返回主屏全链路通过，零 JS 错误。
- **2026-12-24（番茄小说移动端安全区适配，v2.9.57）**：
  - 真机移动端 `viewport-fit=cover` + 系统状态栏/手势条覆盖番茄顶栏与底栏，导致返回键、搜索/刷新不可见以及底部五个功能按钮无法点击。
  - `fanqie-native.css`：`.fq-topbar` 高度与 padding-top 加 `env(safe-area-inset-top, 0px)`；`.fq-bottom-nav` 高度与 padding-bottom 加 `env(safe-area-inset-bottom, 0px)`；`.fq-toast` 底部位置同步避开手势区。
  - `index.html`（`fanqie-native.css/js?v=20261224b`）、`sw.js`（v2.9.57）；模拟 iPhone 安全区（上 47px / 下 34px）下顶栏与底栏按钮命中及点击全部通过。
- **2026-12-24（结构化事实卡记忆，v2.9.58）**：
  - 新增 `st-facts.js` / `st-facts-ui.js` / `st-facts.css`：把原来全量平铺的 `chat.longTermMemory` 升级为结构化事实卡（主体/关系/客体/类型/作用域/置信度/来源/有效期），不动混淆 `script.js` 与 `GeminiChatDB` 表结构。
  - 冲突消解：相同主体 + 关系出现不同客体时，自动把旧卡标 `superseded` 并指向新卡；置顶卡不自动覆盖，新卡带冲突提示交用户裁决；支持恢复、置顶、待确认采纳。
  - 分层作用域：`chat`（当前会话）/ `role`（跨会话跟随角色）/ `world`（全局共享）/ `user`（用户本人）；按置顶、与提问相关性、置信度、时间衰减打分，裁剪到条数与字数预算后以「事实线索」措辞注入 system（延续防死板原则）。
  - 兼容与运维：旧 `longTermMemory` 保留原样，提供一次性「迁移旧记忆」；事实存 `localStorage['ephone-st-facts-v1']`，以 `ephone-` 前缀自动纳入 `cloud-backup.js` 的 GitHub 备份/恢复；支持离线规则抽取、可选 AI 抽取、JSON 导入导出与「查看注入」调试面板。
  - 入口：API 设置页「参数设置 → 结构化记忆 → 管理事实卡」；资源 `?v=20261224a`，SW 升 v2.9.58。
- **2026-12-24（结构化记忆入口可见性增强，v2.9.59）**：
  - `st-facts-ui.js` / `st-facts.css` 在「长期记忆」页顶部动态插入入口横幅「结构化记忆 · 事实卡」，实时显示生效条数，点击直达事实卡管理页；原 API 设置页「参数设置 → 结构化记忆 → 管理事实卡」入口保留。
  - 资源 `st-facts-ui.js?v=20261224b`、`st-facts.css?v=20261224b`，SW 升 v2.9.59；390/1440 双视口零横向溢出、零 JS 错误。
- **2026-12-24（结构化记忆可视化套件与角色维度，v2.9.60）**：
  - 澄清并补实角色维度：统一事实卡库 + `chat/role/world/user` 四层作用域；管理页新增「角色筛选」与「归属角色」字段，新建/抽取默认按当前角色 `role` 作用域落库，`list({roleName})` 支持按角色过滤。
  - 新增 `st-facts-viz.js` / `st-facts-viz.css`：
    - 图谱与时间线（入口在结构化记忆页「图谱与时间线」）：SVG 主体—关系—客体节点图（点节点筛相关事实并跳会话）、event/promise 事件时间线（对接 `ovo330_ls_history_v1` 日程归档，「回到那一天」跳回会话并高亮消息）、记忆体检（重复/低置信/过期/僵尸卡/作用域冲突）。
    - 角色状态面板：手机桌面小组件 `#stf-state-widget` + 聊天页顶部状态条 `#stf-chat-state-bar`，展示 `state` 类事实卡，点击可改值，支持 `[[状态:键=值]]` 剧情指令与 `StFacts.setVar()` 联动。
    - 消息级溯源：AI 回复下方「引用 N 条记忆」折叠区，记录本轮注入事实与命中统计（随 `ephone-st-facts-v1` 纳入云备份）。
  - 资源版本 `st-facts.js?v=20261224d`、`st-facts-ui.js?v=20261224c`、`st-facts-viz.js?v=20261224b`、`st-facts-viz.css?v=20261224b`；SW 升 v2.9.60。
- **2026-12-24（心声记录承载结构化记忆、顶栏可滑、API 自检，v2.9.61）**：
  - 每个角色的「心声记录」改由结构化事实卡承载：打开角色档案的书本图标即显示该角色的事实卡（按角色作用域隔离，含本会话与角色跨会话），支持编辑、置顶、采纳、恢复、删除；原始心声流水保留在「原始心声」切换入口，数据不丢。
  - 事实由聊天记录 + 心声自动整理（`StFacts.autoCollectForRole`，首次打开自动离线整理、5 分钟节流，支持「重新整理」与「AI 精细整理」，API 不可用时静默降级）；管理页取消手动新增「+」，改为「整理」/「AI 精细整理」。
  - `st-facts.js` 冲突消解增加作用域与角色隔离（`sameScope`），避免跨角色互相覆盖；`lastAuto` 记录整理时间随 `ephone-st-facts-v1` 云备份。
  - 新增 `header-scroll-fix.css`：聊天顶栏按钮过多时支持横向滑动，标题带柔和背景置顶不重叠，顶栏骨架高度不变。
  - 新增 `api-doctor.js`：只读监听 4xx 失败并在 API 设置页提供「API 连通性自检」，检测主/副 API、显示实际 URL 与模型名、定位 404 原因并支持一键修正失效的 DeepSeek 模型名（deepseek-chat / deepseek-reasoner / deepseek-flash → deepseek-v4-flash）。
  - 资源版本 st-facts.js?v=20261224h、st-facts-ui.js?v=20261224d、st-facts-voice.js/css?v=20261224a、header-scroll-fix.css?v=20261224a、api-doctor.js?v=20261224c；SW v2.9.61。
- **2026-12-24（顶栏统一功能浮窗 + 长期记忆表格可视化，v2.9.62）**：
  - 新增 `chat-quick-menu.js` / `chat-quick-menu.css`：聊天顶栏的「一起听（音乐）」与「长期记忆」合并为统一「更多功能」按钮（四点网格图标），点击弹出功能浮窗选择；原按钮保留在 DOM 并沿用全部事件绑定，浮窗选择时转发点击，顶栏骨架高度 93/62px 不变。
  - 新增 `memory-table.js` / `memory-table.css`：长期记忆页由卡片流改为「记忆表格」（角色 / 时间 / 记忆内容 / 操作四列，表头吸顶、斑马纹、搜索、角色筛选、时间排序）；直接转换原 `.favorite-item-card` 为表格行，完整保留 `.edit-memory-btn` / `.delete-memory-btn` 及 `data-author-id`、`data-memory-timestamp`，原有编辑/删除/精炼/总结/滚动懒加载全部生效。
  - 资源版本 chat-quick-menu.js/css?v=20261224a、memory-table.js?v=20261224b、memory-table.css?v=20261224d；SW 升 v2.9.62。
- **2026-12-24（群聊 404 自愈与诊断，v2.9.63）**：
  - 新增 `group-chat-404-fix.js`：针对「私聊正常、群聊 404」的纯前端旁路修复，只作用于群聊请求，私聊零改动。
  - 三层处理：① 前置瘦身（群聊 system 超过 16000 字时保留头尾与记忆/状态要点、裁剪历史、移除 tools/response_format 等非必需字段）；② URL 规范化（修正重复 `/v1`、倒序 `/chat/completions/v1`、末尾停在 `/v1`）；③ 404 最小上下文降级重试一次（≤5000 字 system + 最近 6 条消息），成功则静默恢复群聊，失败保留原 404。
  - 诊断写入 `localStorage['ephone-group404-diag']`（不含密钥，纳入云备份），并在「API 连通性自检」弹窗展示群聊/私聊请求体积与恢复状态；`api-doctor.js` 修正 404 提示，区分「File not found 反代路径问题」与「模型名失效」。
  - 资源版本 group-chat-404-fix.js?v=20261224a、api-doctor.js?v=20261224d；SW 升 v2.9.63。
- **2026-12-24（数据同步 / 离线信息层 / 物理视图栈 / 隐私软件 / 应用商店，v2.9.67）**：
  - **云备份 v2（`cloud-backup.js`，v2.0）**：修复更新已有分片时把 contents API 响应当正文解析、丢掉顶层 `sha` 导致 GitHub 422 "sha wasn't supplied"（新增 `getMetaSha` 直接取元数据，409/422 自动重取 sha 再试）；修复前先干净的「一键同步」：内容指纹 `bundleHash` 比对本地/云端，自动决定上传/下载，两边都改时弹窗三选一；自动同步开关迁移到 `ovo330_auto_sync` 并压掉主脚本旧的 `github-auto-backup` 定时器；localStorage 同步扩大到 `ephone-` / `ovo330_` / `ovoii_` / `mt_` / `xhs_` 前缀；原「上传/恢复」按钮被捕获接管，避免旧上传器再跑。
  - **离线信息层（新增 `offline-info-layer.js`）**：从聊天动态 / 备忘录 / 日记 / 足迹 / 模拟对话 / App 使用记录提取真实碎片，再按角色人设与日期确定性生成 3 天背景生活细节（路遇、没发出去的话、小消费、天气身体等），按角色缓存（`ovo330_offline_info_v1`）。仅当 AI 请求的 system 命中角色时，在末尾追加「# 【离线信息层·背景生活细节】」块：日常索引 8 条 + 命中用户话题时联想到的细节 ≤3 条，总长 ≤1400 字，不挤占主模型预算；API 设置新增开关与「重建」。
  - **Z-index 物理视图栈（新增 `view-stack.css` / `view-stack.js`）**：接管 `window.showScreen` / `switchToCharScreen`（MutationObserver 兜底主脚本内部直调），栈内页面不再 `display:none` 而是按 z-index 叠放（最近 4 层保留渲染），新页从右滑入、返回时上层右滑出、下层始终可见不白屏；压栈同步 history 记录，浏览器/系统返回手势与自实现左缘 26px 跟手右滑（根视图栈 + 角色手机子页栈）都会弹栈；透明背景屏用 `:where()` 零优先级兜底底色，避免下层透出。
  - **查手机隐私软件「手记」「♥视频」（新增 `char-privacy-apps.js/css`）**：API 设置 → 参数设置 注入「R18 模式」总开关 + 「手记」「♥视频」子开关（关闭 R18 时子开关禁用、角色手机不显示）；开启后角色手机底部出现两个只读图标，点开为独立隐私页（手记：时间/心情/标题/正文/没发出去的话；♥视频：仅标题、分类、时长、观看时间、含蓄收藏备注）。AI 可用时按人设+最近聊天生成（12s 超时静默降级），不可用时离线灵感引擎生成 5 条，按角色缓存 24h（`ovo330_char_privacy_v1`），支持「换一批」。
  - **应用商店（新增 `app-store.js/css` + `apps/xhs-app.html` / `apps/fanqie-screen.html`）**：小红书、番茄小说、美团外卖、晋江文学城、X 不再随首屏加载、也不再直接摆在桌面；Dock 改为「应用商店」入口（带可安装数量角标），首次进入为未安装状态（`ovo330_appstore_v1`）。安装 = 按需加载该应用 CSS / 界面片段 / 脚本并缓存（CacheStorage 命中即显示「已缓存 · 离线可开」），随后把图标注入主屏第二页原功能板块网格（桌面宽屏 3 列、移动端可滚动）；打开已装但本次会话未加载的应用才加载（带遮罩）；移除只清桌面图标与安装标记，数据保留。`index.html` 内联的 `#xhs-app` / `#fanqie-screen`、对应 CSS/JS 引用与桌面图标全部移出，splash `appReady()` 不再依赖 `window.XHS`；`ephone-tools.js` 的 `fanqie_open` / `jinjiang_open` / `xhs_*` 工具在应用未加载时改走 `appStoreLaunch` 触发按需加载。
  - 验证：`node --check` 全部通过；CDP 移动端+桌面端实测应用商店安装/打开/返回/移除/刷新后懒加载、边缘右滑手势与返回键不白屏（含角色手机子页栈）、R18 开关与手记/♥视频离线生成、离线信息层注入（`sysLen 2189`，含索引+命中细节，关闭后不注入）、云备份 mock GitHub 上传→已是最新→修改后再上传（PUT 带 sha，无 422）→冲突识别；回归 `_v266test.cjs`、`_v266e2e2.cjs` 全通过。
  - 资源版本：cloud-backup.js?v=20261224a、view-stack.css/js?v=20261224a、offline-info-layer.js?v=20261224a、char-privacy-apps.css/js?v=20261224a、app-store.css/js?v=20261224a；SW 升 v2.9.67，预缓存新增上述模块、移除 5 个亚应用资源（改为运行时按需缓存）。
- **2026-12-24（实时状态同步 / 轻量通知条，v2.9.68）**：
  - **顶栏状态与日程跟随聊天实时位置（新增 `chat-live-sync.js`）**：修复「角色聊天里说在超市、顶栏状态与日程却显示在小馆子」的三处打架。监听 `db.chats.put/bulkPut/add` 并每 3.5s 轮询当前会话，从最近 10 分钟的 assistant 消息里提取「在 + 地点 + 在做什么」「刚到家」「到超市了」等实时位置（内置地点词表 + 泛化店名后缀；过滤问句、明天/打算/要不要等未来语气、不在/放在/丢在等非本人位置）；写入 `ovo330_chat_live_state_v1`（55 分钟内有效）。`chat-status-sense.js` 的 `statusInfo()` 优先读它 → 顶栏立刻变成「在超市，补个冰箱」（≤15 字）；同时把 `ovo330_life_schedule_v1` 中该角色最新已过站点替换为「超市·生鲜区 / 补个冰箱」（`__live` 标记，带新坐标，旧站点进历史保留；重复更新只替换 live 不再吃历史站点），并广播 `life-schedule:live` 让已打开的日程面板实时重载；日程 `senseBlock` 随之更新，AI 自己也不会再答「在小馆子」。日程档案尚未生成时记录 `applied=false`，等首次打开日程生成档案后自动补上；用户点击「重新推演」后的新日程（`updatedAt > live.at`）不强行覆盖。
  - **顶部轻量通知条 + 未读角标（新增 `notify-bar.js/css`）**：每 1.2s 轮询 `db.chats` 比对未读，角色发来消息（`unreadCount` 增加且当前未停留在该会话）时在 `#phone-screen` 顶部弹出 iOS 风格横幅（头像 + 名字 + 消息摘要 + 未读条数；群聊带发言人；4.8s 自动收起，同一会话原地更新，多会话排队；`#phone-screen.dark-mode` 深色适配）。点击横幅收起并跳进对应聊天（走 `showScreen('chat-list-screen')` → 点 `.chat-list-item .info`，与真实点击路径一致，并保留视图栈历史）；进入后若主脚本因内存未同步没清零未读，1s 内按 db 兜底清零。桌面「消息」图标（`#desktop-chat-icon`）右上角显示总未读红点角标（>99 → 99+，数值变化有弹跳），同时在列表页兜底对齐 `.chat-list-item .unread-count`。
  - `index.html`：新增通知条 CSS/JS 与 `chat-live-sync.js`（紧随 `chat-status-sense.js`），`chat-status-sense.js?v=20261224c`、`life-schedule.js?v=20261224g`；消息图标加 `#desktop-chat-icon`。`sw.js`：`CACHE_VERSION=v2.9.68`，预缓存新增 3 个新文件并更新上述版本号。
  - 验证：`node --check` 全过；`_v268e2e.cjs`（聊天打开时日程面板正显示「小馆子·角落桌 此刻」→ 保存三条 assistant 消息（地点在第一条）→ live=「在超市，补个冰箱」/站点=「超市·生鲜区 补个冰箱」且面板实时刷新、`senseBlock` 显示此刻在超市；顶部栏显示「在超市，补个冰箱」；另会话 2 条未读 → 顶部通知条「小棠 / 2」+ 桌面 QQ 图标角标；点击 → 进入小棠会话、未读清零、角标消失、顶部栏「在家」；再发消息 live 覆盖为「在家，刚躺下」且历史站点不再被吃；通知 4.8s 自动收起；零报错）；`_v268late.cjs`（无日程档案时先记 live，首次打开日程自动补上「超市·生鲜区 此刻」）；回归 `_v267e2e.cjs`（应用商店/视图栈）、`_v267misc.cjs`（离线信息层/云备份）、`_v266e2e2.cjs`、`_v266test.cjs`、`_v267char.cjs` 通过。
- **2026-12-24（修复拉取模型报错，v2.9.69）**：修复 API 设置里点「拉取」报 `拉取模型失败: undefined is not an object (evaluating '_0x4dd41b[_0x35c0bf(0x9bb)]')`（主脚本 `_0xaf3c9e` 只认 OpenAI `{data:[...]}`，且非 2xx 不展示接口错误、副 API 占位符「留空使用主API」并未真正回退、地址固定拼 `/v1/models`）。
  - 新增 `api-model-fetch.js`（`?v=20261224a`）：在捕获阶段接管 `#fetch-models-btn` / `#fetch-secondary-models-btn`（拦掉主脚本旧监听），自己实现拉取：
    - 副 API 反代地址/Key 留空时回退主 API 值；Key 支持逗号分隔随机取一个；
    - URL 规范化：`.../v1`、`.../v1/chat/completions`、`.../models`、Gemini `generativelanguage.googleapis.com`（走 `/v1beta/models?key=` 或 `/openai/models`）都不会再拼出 `/v1/v1/models`；
    - 响应兼容：根数组、`{data:[...]}`、`{models:[...]}`、`{list/items/result/results/model_list/available_models}`、`{data:{models/list/items}}`、`models` 对象 map，条目支持 `id/model/name/model_name/value`（Gemini `models/` 前缀自动去掉）；
    - 失败提示：HTTP 状态 + 接口 `error.message`（401 key 无效、200 带 error 的额度不足等会直接显示原因）；非 JSON 或找不到模型数组时显示 URL 和返回片段；请求 20s 超时、网络/CORS 失败有中文说明；拉取期间按钮禁用防连点；
    - 成功仍 `alert('模型列表已更新（共 N 个）')` 并重填下拉、保留原来选中的模型。
  - `index.html`：在 `api-doctor.js` 后引入 `api-model-fetch.js?v=20261224a`；`sw.js`：`CACHE_VERSION=v2.9.69`，预缓存新增该文件。
  - 验证：`_v269e2e.cjs`（模块加载；array/OpenAI/Gemini/嵌套 data.models 四种返回正确回填；401 显示「HTTP 401 · Incorrect API key provided」；200 error 显示「没有找到模型列表｜返回片段…」且不清空原选项；500 HTML 显示片段；副 API 留空回退主 API Key 且 `/v1` 地址不重复；`/v1/chat/completions` 地址正确转 `/models`；副 API 自己的地址/Key 生效；每次点击仅 1 次 fetch/1 条 alert，主脚本旧逻辑未执行；errors []）。回归 `_v268e2e.cjs`、`_v267e2e.cjs` 全通过。
- **2026-12-25（API 自检/拉取模型/云备份 409 修复，v2.9.70）**：
  - `ephone-gateway.js`：统一 AI 网关此前用域名正则把 `GET /v1/models` 也识别成对话请求，网络失败时返回「离线模式」聊天 JSON（`choices[0].message.content`），导致「拉取模型」误报 `接口返回中没有找到模型列表｜返回片段 {"choices":[...]}`。现排除 `/models` 路径并仅对 POST/PUT 对话请求启用兜底。
  - `api-model-fetch.js`：识别到 `choices`/`candidates` 对话响应时给出明确提示（离线兜底或反代未转发 `/models`），并优先展示接口 `error.message`。
  - `api-doctor.js`：模型为空时不再发出注定失败的请求并误报 401/400，直接提示先「拉取模型」并保存；401/403 与模型名不匹配提示更具体（含“改完密钥点保存”、按端点拉取真实模型列表）。
  - `cloud-backup.js`：`putFile` 的 409/422 从「只重取一次 SHA」升级为最多 4 次指数退避重取 SHA 重试，解决多设备/自动与手动同步并发导致的 `上传中断：冲突：文件 SHA 已变化（HTTP 409）`。
  - `group-chat-404-fix.js`：排除 `/models` 请求，不介入模型列表拉取。
  - `index.html` / `sw.js`：上述 5 个脚本升 `?v=20261225a`，`CACHE_VERSION=v2.9.70`。
  - 验证：`_verify_api_fixes.cjs`（模拟 `/v1/models` 网络失败 → 显示真实网络错误而非离线聊天内容；空模型自检 → `未选择模型` + 拉取模型提示；模拟连续两次 409 → 自动重取 SHA 后 `✅ 同步完成`；零 JS 错误）。
- **2026-12-25（大城市生活地图 / 记忆「事情」准确化 / 番茄小说长篇生成与续章，v2.9.71）**：
  - `life-schedule.js` + `life-schedule.css`：CITY 底图由 4 块白楼 + 十字路升级为大城市底图——40 栋不同体量与类型的楼群（含塔楼屋顶细节）、13 条主干/次干/支路与虚线车道、2 处公园 + 1 处水系 + 市民广场、地铁线与站点、6 个路标（中山大道/建国路/滨江路/解放街/人民路/环城高架）、10 个地标（CBD/中央公园/大学城/中心医院/体育馆/火车站等）；装饰层低对比且在头像图钉下方，深浅色主题均适配，单人/同城群聊视图共用。
  - `memory-table.js` + `memory-table.css`：修复 AI 精修把「事情」过度压缩成「熬夜后互相催睡」这类残缺短语的问题。提示词改为要求 10~24 字完整事件句；新增 `validWhat()` 校验（长度、不得等于心情/收获、不得纯情绪词、汉字与原文匹配度 ≥75%），失真时回退本地规则；`cleanMood()` 只保留情绪词并识别「被嫌/被骂」等被动情绪；`briefWhat()` 放宽到 24 字；缓存键升 `ovo330_mem_struct_v3` 丢弃旧错误缓存；详情浮窗新增「↻ 重新解析这条记忆」。
  - `fanqie-native.js` + `fanqie-native.css` + `apps/fanqie-screen.html`：去掉首页横幅「去创作」与底部「＋ 发布」的重复入口，横幅改为「↻ 生成同人文」——按当前分类（推荐则随机题材）+ 同人梗 + 已设 CP 调用主 API 生成 ≥1500 字长篇开篇并自动加入书架；接入书架/收藏后，在作品详情、章节阅读器与帖子详情提供「✍ 生成下一章 / 催更」，带前情提要连续续写并保存多章；离线或 API 不可用时由 `composeLongChapter()` 生成约 1200 字长篇兜底；内置示例章节也扩充到 1200 字以上。
  - `index.html` / `app-store.js` / `sw.js`：相关资源升 `?v=20261225a`、`app-store.js VERSION=20261225a`、`CACHE_VERSION=v2.9.71`。
  - 验证：`_verify_v2971.cjs`（大城市 40 栋楼/13 条路/6 路标/10 地标；模拟 AI 返回旧压缩短语时自动回退为「熬夜后互相催促睡觉」且详情浮窗可重解析；番茄横幅按当前「都市」板块生成 2475 字开篇并自动收藏，详情/阅读器连续生成第 2、3 章各 2475 字；零 JS 错误）。
- **2026-12-25（番茄小说顶栏对齐 / 书架列数 / 手动收藏 / 同人梗刷新，v2.9.72）**：
  - `apps/fanqie-screen.html` + `fanqie-native.css`：顶栏与主应用 `polish.css` 骨架对齐——移动端 93px（45px 状态区 + 48px 内容区，左右 20px，真机以 `max(45px, env(safe-area-inset-top))` 避让状态栏），桌面端 62px / 28px；返回图标 24px、标题 18px、搜索/刷新键 36×36 配 20px 线性 SVG 图标；子页头部同步到 48px。
  - 书架新增「三本 / 四本」每行切换（保存于 `state.shelfCols`），列数不再被宽屏媒体查询强制覆盖；网格改为 `minmax(0,1fr)` 并显式 `overflow-x:hidden`，多本时纯纵向滚动。
  - `fanqie-native.js`：横幅「↻ 生成同人文」与手动发布作品不再自动加入书架，首页卡片新增「＋ 加入书架」操作，由用户手动收藏；加入书架后仍可催更「生成下一章」。
  - 顶部搜索按钮改为「选择同人文梗」（支持「不限（随机）」、已有梗与自定义梗，选中后角标提示并持久化 `state.activeTrope`）；顶部刷新按钮改为「按所选同人梗在当前板块刷新创作同人文」，与横幅共用长篇生成链，横幅副标题实时显示当前板块与同人梗。
  - `index.html` / `app-store.js` / `sw.js`：资源升 `?v=20261225b`、`VERSION=20261225b`、`CACHE_VERSION=v2.9.72`。
  - 验证：`_verify_v2972.cjs`（390×844 顶栏 93px、返回 x=20、两键 36×36 命中通过；真机安全区 47/34 模拟顶栏 95px 命中通过；桌面 62px；书架 3/4 列切换、42 本时 scrollHeight 1818 > 697 且无横向溢出；横幅生成与顶栏刷新均不自动入书架、手动加入生效；顶栏刷新按「都市 + 破镜重圆」生成；零 JS 错误）。
- **2026-12-25（独立表情包管理 + 自定义应用 SDK / 角色自然语言现搓 App，v2.9.73）**：
  - `sticker-studio.js` + `sticker-studio.css`：新增独立 `#sticker-studio-screen` 表情包页（应用商店「表情包」入口，或聊天表情面板「管理表情包」直达）。图片二进制以 Blob 存 `OVO330_StickerDB.blobs`、元数据存 `meta`，非 GIF 大图自动压到 320px/WebP 省配额；聊天消息用 `ovo-sticker://<id>` 协议，渲染时自动换成当次会话 Blob URL，刷新不失效。支持批量导入、分组（新建/改名/删除/移动）、搜索、编辑名称与同义含义、按角色绑定（不勾=仅自己、勾「全部角色」=通用）、删除；内置 8 张纯本地 SVG 示例表情。
  - 聊天输入框：保留原笑脸按钮，接管 `#sticker-panel` 内容为分组标签 + 表情网格 +「管理表情包」，点表情即发；同步 `GeminiChatDB.userStickers` 并包装全局 `findBestStickerMatch`，新表情无需刷新即可被模型识别。
  - 模型表情指令：fetch 钩子在 system 提示注入 `【表情包指令】`，按当前聊天角色筛选可用表情名并声明 `[表情:名称]`；模型输出 `[表情:xxx]` 自动改写为主脚本可识别的 `{"type":"sticker","meaning":"xxx"}` 指令数组。
  - `app-sdk.js` + `app-sdk.css`：新增 `window.OVOApp` 自定义应用 SDK（ui / data / ai / chat / router，CSS 自动作用域限定、JS 在受控函数体执行）；应用商店新增「我的应用」标签与「＋ 新建应用」HTML/CSS/JS 编辑器，保存即安装到桌面；聊天输入框新增 ✦「让 TA 现搓一个应用」按钮与 4 个预设，也支持输入「帮我做个 XX 小应用」自动识别，调用主 API 生成应用定义并自动安装、打开、在聊天里回一句；AI 回复含 `{"ovoApp":{...}}` 时亦会自动安装。
  - `app-store.js`：支持外部自定义应用动态注册（`CATALOG + external`）、自制图标与「编辑」按钮、桌面图标同步。
  - `index.html` / `sw.js`：新增样式与脚本 `?v=20261225c`、内联 `VER=20261225c`、`CACHE_VERSION=v2.9.73`。
  - 验证：`_verify_v2973.cjs`（8 张内置 Blob 表情 + 导入 PNG、分组与角色绑定筛选、`findBestStickerMatch` 桥接、聊天面板发图写库与气泡渲染、提示词注入与 `[表情:好耶]` → 表情指令改写、应用商店 6 个应用与「我的应用」编辑器、SDK 计数器读写持久化、角色自然语言生成「喝水打卡」并自动安装打开、聊天意图自动识别；零 JS 错误）。
- **2026-12-25（生活地图拖动 / 表情包网格 / 主页状态 / Token 占比面板，v2.9.74）**：
  - `life-schedule.js` + `life-schedule.css`：地图 `.ls-map` / `.ls-map-stage` 改 `touch-action:none` 并加 `cursor:grab/grabbing`；重写 `bindMapGestures()`，触摸支持双指缩放 + 单指拖动、鼠标/触控笔支持按住拖动，缩放 100% 时也可小幅平移，拖动超过 5px 时抑制误触站点详情；解决了「能放大缩小但拖不动」。
  - `sticker-studio.css`：表情包管理页由 3 列 10px 间距改为 5 列（行距 5px / 列距 6px、紧凑卡片与字号），聊天表情面板单元降到 52px / 46px 图片，一屏可见更多表情。
  - `st-facts-viz.js` + `st-facts-viz.css`：主页 `#desktop-widget-column` 不再插入「角色状态」小组件并清理旧节点；聊天页状态条保留不变。
  - `token-meter.js` + `token-meter.css`：聊天顶栏「统一管理」浮窗新增当前会话 Token 占比条与「Token 占比」入口，打开全量面板按角色/会话列出估算 token 与上下文占比（历史消息 / 人设与系统 / 记忆注入三段拆分）；支持 8K–200K 上下文预算切换并持久化，数据从 `GeminiChatDB.chats` 读取，零额外请求。
  - `index.html` / `sw.js`：新增资源 `?v=20261225d`、`CACHE_VERSION=v2.9.74`。
  - 验证：`_verify_v2974.cjs`（主页无角色状态组件；表情 5 列 / 行距 5px；浮窗占比条 8.9%、面板 2 个会话；地图触摸拖动 `translate(60px,40px)` 与鼠标拖动 `translate(50px,34px)` 均生效；零 JS 错误）。
