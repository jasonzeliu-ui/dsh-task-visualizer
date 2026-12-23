<div align="center">
  <img src="https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/assets/icon-512.png" width="150" alt="dsh-task-visualizer 图标" />
</div>

<h1 align="center">dsh-task-visualizer</h1>

<p align="center">
  <a href="https://www.npmjs.com/package/dsh-task-visualizer"><img src="https://img.shields.io/npm/v/dsh-task-visualizer?color=2563eb&logo=npm&logoColor=white" alt="npm 版本" /></a>
  <a href="https://www.npmjs.com/package/dsh-task-visualizer"><img src="https://img.shields.io/npm/dm/dsh-task-visualizer?color=22c55e&logo=npm&logoColor=white" alt="npm 下载量" /></a>
  <a href="https://github.com/jasonzeliu-ui/dsh-task-visualizer/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-16a34a?logo=opensourceinitiative&logoColor=white" alt="许可证：MIT" /></a>
  <a href="https://github.com/jasonzeliu-ui/dsh-task-visualizer/stargazers"><img src="https://img.shields.io/github/stars/jasonzeliu-ui/dsh-task-visualizer?color=f59e0b&logo=github" alt="GitHub Stars" /></a>
</p>
<p align="center">
  <img src="https://img.shields.io/badge/DeepSeek-Harness-4d6bfe" alt="DeepSeek Harness" />
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A524-339933?logo=nodedotjs&logoColor=white" alt="Node.js 24+" />
  <img src="https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/mode-observe--only-0ea5e9" alt="observe-only" />
</p>

<p align="center">
  <strong>🔭 DeepSeek Harness 的只读执行可视化插件</strong><br/>
  一屏看清：正在跑什么、进度如何、卡在哪里、交付了什么。
</p>

<p align="center">
  🌐 <a href="https://jasonzeliu-ui.github.io/dsh-task-visualizer/">在线演示</a>
  · ⬇️ <a href="https://github.com/jasonzeliu-ui/dsh-task-visualizer/blob/main/artifacts/demo/task-visualizer-demo.html">离线演示 HTML</a>
  · 📦 <a href="https://www.npmjs.com/package/dsh-task-visualizer">npm</a>
  · <a href="https://github.com/jasonzeliu-ui/dsh-task-visualizer/blob/main/README.md">English</a> | <b>简体中文</b>
</p>

> ⚠️ **重要提示**
>
> - 🔒 **只读设计** —— 插件只观察、不控制。没有暂停、重试、审批、修改会话或写入工作区的接口，所有后端 API 均为 `GET`。
> - 🧭 **数据诚实** —— 没有事件依据的字段一律显示「未知」，不编造进度；历史日志不含工作区快照，因此历史运行的文件 Diff 不可用。
> - 🛡️ **隐私优先** —— 只展示真实用户/助手文本消息（已脱敏、截断），绝不采集模型推理内容；预览服务仅监听 `127.0.0.1`。
> - 💡 **先看再装** —— 演示是一个自包含的 HTML 文件，纯合成数据，用浏览器双击打开即可。

## 🧭 这是什么？

**dsh-task-visualizer** 是 DeepSeek Harness 的**只读**执行可视化插件：默认打开面向管理者的极简**任务看板**（当前任务 / 当前进度 / 任务流程图 / 关键风险 / 需要支持 / 下一步，以及右栏的活跃 Agent、实时执行事件与交付结果），一屏看完是否在正轨上；底部「查看技术详情」可进入完整技术视图（多代理拓扑、团队任务 DAG、时间线、工具调用、工作区文件与差异、消息与观测缺口），并支持真实历史会话（`session.v4.jsonl.zstd`）只读回放。

- 📍 **入口位置** —— DSH 侧边栏「任务可视化」（`sidebar.panellist`，id `dsh-task-visualizer`，order 35）；主区域页面注册在 `main` 槽位。
- 🎨 **界面主题** —— 固定白天浅色主题（浅灰底 + 白色卡片 + 蓝/绿/橙状态色，不依赖宿主深浅色设置）。
- 🈶 **界面语言** —— 当前界面文案为中文；文档提供 [English](https://github.com/jasonzeliu-ui/dsh-task-visualizer/blob/main/README.md) 与简体中文两个版本。

## 📸 界面截图

| 🧭 任务看板（默认视图） | ✋ 等待审批 |
| :---: | :---: |
| ![任务看板](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/boss-baseline.png) | ![等待审批](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/boss-approval.png) |
| 🧩 新增任务 —— 流程图与进度实时更新 | ✅ 全部完成 —— 100% 交付 |
| ![新增任务](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/boss-task-added.png) | ![全部完成](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/boss-done.png) |
| 🔬 技术详情 —— 代理拓扑 | 📱 窄屏（1280 px）自适应 |
| ![代理拓扑](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/detail-topology.png) | ![窄屏](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/boss-narrow.png) |

更多截图：[`detail-tasks`](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/detail-tasks.png) · [`detail-timeline`](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/detail-timeline.png) · [`detail-tools`](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/detail-tools.png) · [`detail-files`](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/detail-files.png) · [`detail-messages`](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/detail-messages.png)（全部位于 [`artifacts/screenshots/`](https://github.com/jasonzeliu-ui/dsh-task-visualizer/tree/main/artifacts/screenshots)）。

## 🧭 任务看板（默认视图）

顶部只有一个「会话」下拉框（合成演示与真实历史运行都在这里切换）、演示/实时状态标记和刷新按钮。主体按老板关心的五个问题组织：

| 🧩 区块 | ❓ 回答的问题 | 📊 数据来源与诚实边界 |
| --- | --- | --- |
| 🎯 **当前任务** | 我正在做 X，目标是 Y | X 优先取进行中任务的摘要+描述，其次取最近一条进行中待办，再其次取会话标题；Y 取最近一条真实用户指令（截断展示），并标注「来自你最近的指令」；无指令记录时回退到任务描述。 |
| 📈 **当前进度** | 已完成 A/B，预计何时完成 | 优先按团队任务（隐藏已删除项并注明数量），没有团队任务时按主代理待办清单统计；预计完成时间仅对运行中的会话按已用时间线性粗估，并标注「仅供参考」；等待审批/阻塞/历史回放/已完成时不估算。没有任务记录的会话显示「未记录任务」，不编造比例。 |
| 🌳 **任务流程图** | 实际在跑哪些任务、卡在哪、先后关系如何 | 树状/流程图：左侧「目标」根节点，右侧按 `blockedBy` 依赖深度分层的任务节点，箭头从根指向无前置依赖的任务、从阻塞者指向被阻塞者（按上游状态着为蓝/橙/绿/灰）。节点用颜色与左边框区分状态：已完成（绿）、进行中（蓝）、待办/等待前置（橙，虚线表示未开始）；进行中任务显示负责代理与「代理待办 done/total」小进度条，待办显示「等待 T3、T4」。没有团队任务时按主代理待办生成一列星型图，最多显示 12 项并注明隐藏数量；依赖成环时给出警告且不会死循环。 |
| ⚠️ **关键风险** | 目前有 Z 风险，应对方案是 | 审批等待、工具失败（同一调用不重复计数，恢复后不再展示）、失败回合、长时无新进展的进行中任务、观测缺口。每条配对建议的应对（如「代理已继续后续步骤，关注是否复发」）。只展示由事件推导的风险，不预测。 |
| 🙋 **需要支持** | 需要老板协调/拍板什么 | 待处理审批（工具名、原因、操作摘要、发起时间）。看板只读，不提供审批按钮，提示到 DeepSeek Harness 的审批入口处理。 |
| ⏭️ **下一步** | 接下来优先做什么 | 先列进行中的任务，再按 DAG 就绪顺序列待办任务；被依赖阻塞的任务标注「等待 …」。没有任务记录时明确说明无法给出。 |

### 🧱 右栏：活跃 Agent · 实时执行事件 · 交付结果

| 🧩 卡片 | 📋 内容 |
| --- | --- |
| 🤖 **活跃 Agent**（活跃 Agent） | `进行中 + 等待审批` 计为活跃，显示 活跃数/总数 与每个代理的状态（运行中/等待审批/已完成/空闲/失败/未知）；历史日志不记录运行态，未知不冒充完成。 |
| 📡 **实时执行事件**（实时执行事件） | 取时间线最近 6 条（最新在前），带时间、代理色标与事件色标，每 2.8 秒向上轮播一条，右上角按钮或鼠标悬停可暂停；底部注明事件总数与轮播节奏；`prefers-reduced-motion` 下不自动轮播。 |
| 📦 **交付结果**（交付结果） | 工作区文件数、+/− 行合计、已完成/总任务数、最近 4 个文件（超出提示到技术详情 → 文件查看）与最近一条助手交付说明（优先根代理）；运行中显示「产出中」，会话完成显示「已交付」；历史回放无文件快照时只展示交付说明，不伪造文件。 |

> 🕰️ **历史回放**只读取日志里已有的任务/待办/审批记录：日志通常不含任务清单，此时进度显示「未记录任务」、看板显示空态说明，不会伪造。

## 🔬 技术详情视图

从看板底部「查看技术详情」进入；详情页头部左上角「看板」按钮可随时返回。

| 🧩 标签页 / 模块 | 📋 内容 |
| --- | --- |
| 🏠 **运行概览** | 团队任务进度、令牌用量、代理/工具/后台任务/审批/时间线/错误计数、观测范围与限额；`#preview-…` 为合成演示运行。 |
| 🕸️ **拓扑** | 左侧代理树 + 右侧分层代理图（连线来自 `subagent/catalog` 与子会话 `header.parentSession`）；只在目录中出现的代理标记为 `未知（目录引用）`，不伪造完成状态。 |
| ✅ **任务** | 团队任务 DAG（按 `blockedBy` 分层，含状态/负责人/修订号/描述/写入范围）、待办与写入分组；已删除团队任务隐藏并显示数量。 |
| 📅 **时间线** | 甘特图（同一代理的并发跨度按子泳道堆叠，不再互相遮挡）+ 事件流表（最近在前）。未闭合跨度以斜纹标示并声明不代表真实耗时。 |
| 🛠️ **工具** | 工具调用表（状态、摘要、代理、开始时间、耗时、错误）；支持按状态/代理筛选与行内检查器。 |
| 📁 **文件** | **工作区文件（权威）**：来自 `workspace/changes` 事件 + workspace 服务快照（增/删行数、查看 Diff）；**推断的文件线索（非权威）**：由工具参数推导，明确声明不代表已落盘。 |
| 🧾 **文件差异** | 右侧检查器逐 hunk 展示文本差异；历史会话日志不含文件快照，因此历史运行的 Diff 不可用（返回 `DIFF_UNAVAILABLE`）。 |
| 💬 **消息与缺口** | 工具失败等错误、观测缺口（`tool-call-missing`、`turn-end-missing`、`agent-parent-missing` 等）、真实用户/助手消息文本（已脱敏、截断，不采集模型推理内容）。 |
| 🔍 **检查器** | 运行/代理/任务/工具/文件/消息详情，只读展示，无任何控制按钮。 |

![拓扑与实时状态](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/detail-topology.png)

## 🔒 只读边界与数据诚实性

- 🚫 **没有控制接口** —— 后端仅暴露 GET 接口；`/capabilities` 明确 `mode: observe-only`、`features.commands: false`。不提供暂停、重试、审批、修改会话或写入工作区的任何命令入口。
- 🧭 **不猜测** —— 所有状态来自 DSH 会话事件投影或历史日志回放：没有事件依据的字段显示「未知 / —」。
- 🧱 **逐帧容错** —— 历史日志为多帧 zstd 压缩（`session.v4.jsonl.zstd`），解析时逐帧容错：损坏帧跳过并计入 `failedFrames`，后续帧仍可解析；单行损坏不影响后续行。
- 🛡️ **安全加固** —— 仅监听 `127.0.0.1`（预览服务）；HTTP 响应带 `Cache-Control: no-store`、`X-Content-Type-Options: nosniff`、`Referrer-Policy: no-referrer`；请求 id 经 `isSafeId` 校验，错误统一为 `{error:{code,message}}`，无内部路径/堆栈泄漏。

## 🚀 快速开始

### 👀 先看不安装

- 🌐 **在线演示** —— <https://jasonzeliu-ui.github.io/dsh-task-visualizer/>（GitHub Pages，纯合成数据）。
- ⬇️ **离线演示 HTML** —— [`artifacts/demo/task-visualizer-demo.html`](artifacts/demo/task-visualizer-demo.html)：单文件、无网络请求，下载后双击用浏览器打开即可（无需安装插件或启动服务）。内含 1 个合成演示运行的 6 个阶段（基线 → 工具调用 → 等待审批 → 审批通过 → 新增任务 → 全部完成，顶部可暂停/重播/跳转），以及完整任务看板与流程图、技术详情视图和可用的文件 Diff。

### 📦 安装到 DeepSeek Harness

插件是一个标准 DSH bundle（`dsh.bundle.patch` 指向 `cordis.patch.yml`，`dsh.client.platform` 为 `web`），可安装到任意 DSH profile。

```bash
# 1) 从 npm 安装（推荐）
dsh plugin --profile <name> add dsh-task-visualizer

# 刚发布的版本暂时解析不到（pnpm 新鲜度窗口）？指定版本：
dsh plugin --profile <name> add dsh-task-visualizer@0.1.0

# 2) 直接从 GitHub 源码安装
dsh plugin --profile <name> add github:jasonzeliu-ui/dsh-task-visualizer

# 3) 从本地克隆安装
git clone https://github.com/jasonzeliu-ui/dsh-task-visualizer.git
dsh plugin --profile <name> add file:<仓库的绝对路径>
```

`dsh plugin` 会在安装后自动 reconcile profile 的 `package.json` 与 `dsh.profile.bundles`。重启对应 profile / 应用后，侧边栏会出现「任务可视化」入口。

> 🖥️ **桌面端（`desktop` profile）** —— 该 profile 由 Electron 应用独占管理，CLI 会拒绝操作（`profile "desktop" is managed exclusively by the Electron application`）。请先 `git clone https://github.com/jasonzeliu-ui/dsh-task-visualizer.git`（或下载 Release 后解压），在 DeepSeek Harness 桌面端的插件管理界面中安装本地文件夹（仓库根目录的绝对路径，例如 `<仓库路径>`），然后重启应用。

## 🧱 构建、测试与本地预览

要求：**Node.js ≥ 24**（使用内置 `zlib.zstdCompressSync` / `zstdDecompressSync`）。

```bash
git clone https://github.com/jasonzeliu-ui/dsh-task-visualizer.git
cd dsh-task-visualizer
npm install            # 仅 devDependencies：esbuild / react / react-dom
npm run build          # 产出 lib/index.js、lib/client.js、preview-assets/preview.js
npm test               # node --test tests/*.test.mjs（当前 45 项全部通过）
npm run check          # build + test
npm run preview        # http://127.0.0.1:4791，合成演示 + 真实历史回放
```

预览服务环境变量：`PREVIEW_PORT`、`PREVIEW_HOST`、`PREVIEW_NO_REAL_HISTORY=1`、`PREVIEW_NO_AUTO_STORY=1`、`DSH_TASK_VISUALIZER_SESSIONS_ROOT`。

### 🧪 离线演示 HTML

`npm run demo:html` 生成 `artifacts/demo/task-visualizer-demo.html`：单文件、无网络请求，双击即可在浏览器打开。它内嵌 1 个合成演示运行的 6 个阶段，产物只包含合成数据，不读取本机真实会话，可安全公开分发。仓库内的 `docs/index.html` 即该文件的副本，用作 GitHub Pages 在线演示的入口（`docs/.nojekyll` 关闭 Jekyll 处理）；重新生成演示后请一并复制：`cp artifacts/demo/task-visualizer-demo.html docs/index.html`。

如需在本地演示里附带自己的真实历史运行做只读回放，可设置 `TV_DEMO_REAL=N`（例如 `TV_DEMO_REAL=8 npm run demo:html`），会额外内嵌本机最近的 N 个历史会话快照。**真实快照包含本机会话的标题、工作目录与消息文本，只适合本地查看，请勿提交或公开分发。**

## 🧩 目录结构

```
src/host/           宿主端插件（Node，无 React）
  index.js          Cordis 插件入口：注入 webServer / sessions，注册 /dsh-task-visualizer/api
  store.js          RunStore：历史索引、实时会话挂载、SSE 订阅、快照缓存、Diff
  reducer.js        事件规约 → 拓扑/任务/工具/跨度/文件/消息/错误/缺口
  history.js        历史目录扫描、zstd 会话日志加载、LRU 缓存
  zstd.js           多帧 zstd 解码与逐行 JSON 解析、头部读取
  http.js           GET 路由、参数校验、统一错误
  limits.js         默认限额与合并
src/client/         面板 UI（React 19，自包含样式，无外部 CSS 依赖）
  index.jsx         槽位注册（main / sidebar.panellist）+ 错误边界
  App.jsx           布局、数据轮询/SSE 合并、选中态
  api.js            同源 API 封装与 SSE 解码
  boss.js           任务看板纯函数规约（当前任务/进度/ETA 粗估/风险/需要支持/下一步/看板分列/流程图布局 buildFlow/右栏 buildAgentsSummary·buildEvents·buildDeliverables）
  components/       BossView / BossFlow / BossAside / TopologyView / TasksView / TimelineView / ToolsView / FilesView / MessagesView / Inspector / RunsSidebar / DiffView
src/preview/        独立预览页面入口（esbuild 打包）；static-demo-shim.js 为离线 HTML 的 fetch/SSE 模拟层
scripts/build.mjs   构建 host + client + preview 三个产物到 lib/ 与 preview-assets/
scripts/preview.mjs 本地预览服务：合成演示运行 + 可选真实历史只读回放
scripts/build-demo-html.mjs 录制合成演示的 6 个阶段，内联为单文件离线 HTML（artifacts/demo/）
tests/              node:test 测试：zstd / 历史索引 / HTTP + SSE + 历史回放 / 任务看板规约（boss.test.mjs）
lib/                构建产物（package.json exports 指向）
```

## 🔌 宿主端接口

所有接口位于前缀 `/dsh-task-visualizer/api`（同源、只读 GET）：

| 🛣️ 路由 | 📋 说明 |
| --- | --- |
| `GET /capabilities` | 插件版本、模式（`observe-only`）、限额、特性开关。 |
| `GET /runs?limit=1..200&q=` | 运行列表摘要：历史根会话 + 根分组（子会话计数），以及当前进程内实时会话。 |
| `GET /run?id=` | 运行完整快照：agents / tasks / taskEdges / tools / spans / timeline / files / fileHints / messages / errors / gaps / stats / limits / title / live 等。 |
| `GET /diff?run=&agent=&seq=&index=` | 仅当前进程内实时会话可用的工作区文件差异（文本 hunk）；历史运行返回 `404 DIFF_UNAVAILABLE`。 |
| `GET /stream?run=` | SSE：`hello`、`run.updated`、`runs.changed` 与心跳注释。 |

错误码：`METHOD_NOT_ALLOWED`(405, `Allow: GET`)、`INVALID_ID`(400)、`INVALID_PARAM`(400)、`RUN_NOT_FOUND`(404)、`DIFF_UNAVAILABLE`(404)、`TOO_MANY_STREAMS`(503)、`NOT_FOUND`(404)。

### 📡 事件来源

- **实时** —— `ctx.inject(['sessions'])` 监听 `session/created`、`session/event`、`session/disposed`，整棵子代理树按根会话归组为一个「运行」。
- **历史** —— 扫描 `<sessionsRoot>/<bucket>/<sessionDir>/session.v4.jsonl.zstd`（`DSH_HOME` 或 `~/.dsh` 下的 `sessions`，可用配置/环境变量覆盖）；只读索引头部并做 LRU 缓存。
- **工作区文件** —— `workspace/changes` 事件 + workspace 快照（当前进程内）；工具参数推断的文件线索单独列出并标注非权威。

## ⚙️ 配置（可选）

`apply(ctx, config)` 支持 `sessionsRoot`、`preview`、`limits`（见 `src/host/limits.js` 的 `DEFAULT_LIMITS`，均可在合理范围内覆盖）。默认限额示例：`maxRunEvents=120000`、`maxRunSessions=80`、`maxTools=4000`、`maxMessages=500`、`maxFiles=600`、`maxSseClients=32`、`historyCacheEntries=24`、`snapshotCacheEntries=24`。

## ⚠️ 已知限制

- 🗂️ 历史日志不包含工作区文件快照与差异；历史运行的文件线索仅来自工具参数推断。
- 💬 仅展示真实用户/助手文本消息，不展示模型推理内容；文本在入库前脱敏并按 `messageChars` 截断。
- 👻 仅出现在 `subagent/catalog`、没有自身会话事件的子代理状态为「未知」，不推算其完成度。
- 🧾 运行摘要与完整快照一致：历史运行的摘要会聚合根分组内全部子会话（不缓存仅根会话的中间快照）。详情见 `IMPLEMENTATION_PLAN.md`。

## 📄 许可证

[MIT](LICENSE) © 2026 jasonzeliu-ui
