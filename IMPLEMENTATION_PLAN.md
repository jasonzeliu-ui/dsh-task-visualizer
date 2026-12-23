# 任务可视化插件 · 实现记录与交付计划

> 原始设计文档 `DeepSeek_Harness_Visualizer_Architecture.md` 是概念方案（自定义 hooks / SQLite WAL / WebSocket / React+Vite），并未对照真实 DSH 接口验证；实现改为直接对接真实 DSH 插件 API，概念文档保留仅作参考。

## 目标与边界

- 目标：在 DeepSeek Harness 中提供一个**只读**的多代理执行可视化面板，覆盖实时会话与真实历史会话回放。
- 输入：DSH 会话事件（`ctx.inject(['sessions'])` + `session/event`）、历史日志 `session.v4.jsonl.zstd`、workspace 快照与 `workspace/changes`。
- 非目标：不暂停/重试/审批/改写任何会话；不采集模型推理内容；不伪造无事件依据的拓扑或进度。
- Tier：L2，Lead-Core（宿主端 + 客户端 + 测试 + 预览服务高度耦合，单人连续实现，无子代理拆分价值）。

## 关键决策

| 决策 | 理由 |
| --- | --- |
| 宿主端为纯 ESM、零运行时依赖（仅 Node 内置模块） | 插件安装无需额外依赖；zstd 使用 Node 24 内置 `zlib.zstdDecompressSync`。 |
| 客户端 React 预打包为单文件 `lib/client.js` + 自包含 CSS 注入 | DSH 客户端没有可依赖的共享 React 运行时约定，自包含最稳；构建期用 devDeps（esbuild/react/react-dom），运行时零依赖。 |
| 槽位：`main` 注册页面 + `sidebar.panellist`（id `dsh-task-visualizer`，order 35，label「任务可视化」） | 对齐真实 DSH 客户端槽位 API。 |
| HTTP 前缀 `/dsh-task-visualizer/api` + 同源 SSE | 通过 `ctx.inject(['webServer'])` 的 prefix 路由注册；只暴露 GET，天然只读。 |
| 历史与实时统一投影：子会话按 `header.parentSession` 归并到根运行 | 一次运行对应一棵子代理树；快照格式一致。 |
| 多帧 zstd 逐帧容错解析 | DSH 日志为追加式多帧；损坏帧/坏行不得拖垮整份日志。 |
| 文件分「权威」与「推断」两张表 | 仅 `workspace/changes` + 快照是落盘事实；工具参数推断单独标注，避免误导。 |
| 历史运行不缓存仅根会话的中间快照，摘要使用完整快照 | 曾出现缓存污染：`/runs` 只读根会话后写入 `snapshotCache`，随后完整 `/run` 命中该不完整快照（见下）。 |

## 交付物

- 宿主端：`src/host/{index,store,reducer,history,zstd,http,limits,util}.js`
- 客户端：`src/client/**`（App、api、theme、图标、9 个视图/检查器组件）
- 预览：`scripts/preview.mjs`（合成演示运行 + 真实历史回放 + 可选自动剧情）、`src/preview/**`
- 构建：`scripts/build.mjs` → `lib/index.js`、`lib/client.js`、`preview-assets/preview.js`
- 测试：`tests/{zstd,history,api}.test.mjs` + `tests/helpers.mjs`（node:test，无第三方测试框架）
- 文档：`README.md`、本文件

## 验证证据

### 自动化测试

`npm test` → `node --test tests/*.test.mjs`：**21 项全部通过**，覆盖：
- zstd：帧偏移扫描、多帧顺序解码、后帧损坏保留前帧、垃圾输入全失败、多帧拼接行、重复 `seq` 后写胜出、`maxEvents` 保留最新尾、中间坏行恢复、头部读取；
- 历史：嵌套 `v4` 日志扫描、缺失根目录容错、根分组、截断标记、`loadHistorySession` 缓存、`LruCache` 淘汰；
- API+SSE：`/capabilities` 只读声明、演示快照完整计数、Diff 文本 hunk、SSE `hello`→`run.updated`/`runs.changed` 与快照一致性、标题改名、405/400/404/503 防护、历史 fixture 回放（2 代理、任务 A→B 依赖、`file-summary-unavailable` 缺口、历史 Diff 404 `DIFF_UNAVAILABLE`）。

### 构建

`npm run build`：host `lib/index.js` 116.9 KB、client `lib/client.js` 208.2 KB、preview `preview-assets/preview.js` 351.2 KB。

### 预览 + 真实历史 + Playwright 截图验收（1600×1000，无控制台/页面错误，无 body 滚动）

- 真实历史目录索引：能列出本地真实历史运行（数量随本机会话而异），打开任意真实运行均能正常渲染。
- 9 张基础视图截图（`artifacts/screenshots/00…09`）：拓扑、任务 DAG、任务检查器、时间线、工具、文件、文件 Diff、消息、代理检查器。
- 发现并修复 **甘特图重叠遮挡**：同一代理并发的「回合」长条与子工具条叠在同一行，`回合 1` 被裁成 `合 1`。改为贪心子泳道打包（按 `startedAt`、`endedAt` 排序，放入首个 `laneEnds[l] <= startedAt` 的泳道，否则新泳道；行高 `8 + laneCount*24`），`10-gantt-fixed.png` 验证：长条在泳道 0、工具条在泳道 1，互不遮挡。
- 实时 SSE 联调（`autoStory:false` 手工发事件，不刷新页面）：`pushToolCall` → 工具计数 21→22 且出现「等待审批」徽标与待决计数 1（`11-live-approval.png`）；审批决定+工具返回+新增团队任务 T7 → 任务数 5→6、进度 2/6、有效任务 6、侧边栏/顶部/检查器同步（`12-live-task.png`）；T7 完成 + `session/title` → 进度 3/6、标题改名同步（`13-live-completed.png`）。

### 测试/验收阶段发现并修复的缺陷

1. **历史摘要缓存污染（真实缺陷）**：`RunStore.getRunSummary` 以 `{onlyRoot: !hasLive}` 构建快照，而 `buildSnapshot` 在 `!liveRun` 时会把这个仅含根会话的快照写入完整的 `snapshotCache`；`/runs` 先于 `/run` 调用后，完整快照被永久命中为子代理缺失版本。修复：`onlyRoot` 时不参与 `snapshotCache` 的读写；`getRunSummary` 改用完整快照（摘要正确聚合子会话），回归断言 `summary.agentCount===2`、`summary.taskCount===2`。
2. **zstd 中间坏行吞掉后续行**：`parseSessionLogBuffer` 的 `pending` 累积在坏行后把后续合法行一起拼接导致全部丢弃。修复：catch 内若 `pending` 非空，尝试单独解析当前行并计入 `parseErrors`；测试覆盖中间坏行与尾部垃圾。
3. **甘特图重叠遮挡**（见上）。

## 安装与剩余验收步骤

1. 在 DeepSeek Harness 桌面端的插件管理界面中安装本地文件夹 `<仓库路径>`（或发布为 npm 包后从市场安装）。
   - 已尝试 `dsh plugin --profile desktop add file:<仓库路径>`，被 CLI 拒绝：`error: profile "desktop" is managed exclusively by the Electron application`（`@deepseek-ai/dsh/lib/bin.js:36` 的硬性保护，未绕过；该步骤在 profile 目录留有 `*.bak-tv-20261222-124233` 备份文件，未修改任何 profile 配置）。
   - 未向其他 profile 安装（避免改动用户的非桌面环境）；插件包本身是标准可安装 bundle。
2. **重启/重载 DeepSeek Harness 桌面端**（当前会话宿主在桌面端进程内，不能由代理重启）。
3. 重启后验收：侧边栏出现「任务可视化」→ 打开面板 → 运行列表出现真实历史与当前实时会话 → 确认实时运行自动刷新。此步为重启后的人工/宿主 UI 验收，尚未在桌面端应用内截图验证（预览服务已验证同一份 client bundle 与 API 契约）。
