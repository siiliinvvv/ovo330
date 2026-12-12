# EPhone

一个纯前端运行的「手机模拟器」网页应用：主屏小组件、聊天角色扮演、番茄小说、社交信息流（小红书）、邮件、记账、番茄钟等模块都装在这台「手机」里。所有数据存在浏览器本地，不需要后端。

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

fanqie/               番茄小说（独立界面，iframe 内嵌）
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

升级依赖时替换 `vendor/` 内文件即可，`index.html` / `fanqie/index.html` 只引用本地路径。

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
