# DeepSeek Harness Visualizer
## 多智能体执行可视化插件 · 工业级技术设计方案 v1.0

> 设计基线：本地优先、事件驱动、只读观测优先、可扩展至企业级。本文未取得具体 DeepSeek Harness 仓库、版本或事件接口，所有 Hook 名称均为本方案自定义契约，不代表原项目已有 API。实施第一步必须核实真实接口。

## 1. 产品目标与边界

将 Harness 中的主 Agent、动态子 Agent、任务依赖、工具调用、文件变更、模型调用、错误与审批转换为实时可交互的执行图。支持 VS Code 插件和独立浏览器两种入口，共享前端组件和后端。可视化不是第二套调度器，不改变原任务语义。

思考面板仅展示模型或运行时明确提供的可公开规划摘要、决策摘要、行动、证据和工具结果；不可访问的内部思维链不做还原，不将推测伪装为真实过程。模型输出的摘要也不是内部推理的完整记录。默认不存储原始提示词、密钥和完整工具输出。

## 2. 功能范围与优先级

|模块|P0 MVP|P1|P2|
|---|---|---|---|
|Agent 拓扑|父子关系、状态、动态生成|消息交互、筛选|跨会话分析|
|任务 DAG|依赖、并行、阻塞|关键路径、重试|瓶颈分析|
|执行过程|规划摘要、事件时间轴|证据关联|历史比较|
|工具调用|名称、耗时、状态|参数脱敏、MCP/Skills 分类|工具性能排行|
|进度|已完成任务、未知进度|加权进度、阶段统计|历史估时|
|文件变更|路径、操作|受限 Diff|资产关联|
|控制|只读|经授权取消/审批|原生暂停恢复（若支持）|
|回放|事件持久化|时间轴拖动、快照|跨运行对比|

## 3. 系统架构

```mermaid
flowchart TD
  H[Harness Runtime] --> A[Runtime Adapter]
  A --> Q[Local spool / Event ingress]
  Q --> S[(SQLite WAL Event Store)]
  S --> P[State Projector]
  P --> W[WebSocket Gateway]
  S --> R[Replay API]
  W --> UI[React Visualizer]
  R --> UI
  UI --> V[VS Code Webview]
  UI --> B[Browser]
  UI -. authorized command .-> C[Control Gateway]
  C -. native capability only .-> H
```

### 3.1 技术选型

React 19、TypeScript、Vite、XYFlow、ELK.js、Zustand、Monaco；FastAPI、Pydantic、SQLite WAL、WebSocket。企业版采用 PostgreSQL、Redis Streams、OIDC、OpenTelemetry。MVP 不引入 Kubernetes。SQLite 单写入者，读连接独立；Redis Streams 仅在分布式阶段使用，不替代持久化事实源。

### 3.2 运行方式

VS Code Extension Host 启动或连接本地 collector，Webview 通过 postMessage 与 Extension Host 通信，Host 转发订阅及 API；浏览器独立模式直接连接受保护的本地服务。默认监听 127.0.0.1，随机端口、每会话随机令牌，严格校验 Origin。Webview 不持有长期密钥，使用 CSP nonce、禁止任意脚本及未经批准的外链。

## 4. Harness 接入设计（最关键）

先检查目标仓库的 CLI 入口、主循环、子 Agent 创建入口、任务调度器、模型流式回调、工具分发器、MCP 客户端、会话存储和取消机制。形成实际函数到统一事件的映射表，并通过一个主 Agent 派生两个子 Agent 的真实运行验证。

|接入方式|可见性|推荐顺序|
|---|---|---|
|原生 Hooks / SDK 事件|高，能保留父子 ID 和任务状态|1|
|源代码插桩或包装调度/工具函数|高，需要维护版本兼容|2|
|结构化 JSONL / trace 日志|取决于日志字段，可能缺少依赖|3|
|终端文本解析|低，不能可靠恢复拓扑|4，仅降级|

如果只有终端输出，界面必须标记“观测不完整”，不可凭日志文本编造子 Agent 或任务依赖。若 Harness 为远程服务，采用其受支持的订阅接口或部署侧采集器。MCP 仅负责工具调用的可观测性，不能单独获取整个 Harness 内部生命周期。

定义 Adapter 接口：

```ts
interface RuntimeAdapter {
  capabilities(): Promise<{ topology: boolean; tasks: boolean;
    summaries: boolean; cancel: boolean; pause: boolean; approval: boolean }>;
  subscribe(emit: (event: RuntimeEvent) => void): Promise<() => void>;
  command?(cmd: ControlCommand): Promise<CommandResult>;
}
```

以上为自定义接口。具体实现根据 Harness 实际语言选择 TypeScript 或 Python SDK。采集必须异步，不阻塞模型流和工具执行；采集失败不影响原任务，UI 明示缺口。敏感字段在进入 spool 前脱敏。

### 4.1 事件采集点

|真实运行位置（待映射）|统一事件|
|---|---|
|会话创建/结束|run.started / run.finished / run.failed|
|子 Agent 创建/结束|agent.spawned / agent.started / agent.finished / agent.failed|
|任务计划更新|task.created / task.dependencies.updated / task.updated|
|任务执行|task.started / task.progress / task.finished / task.failed / task.cancelled|
|重试|task.retry.scheduled|
|公开摘要|summary.updated|
|模型请求|model.started / model.finished / model.failed|
|工具调用|tool.started / tool.finished / tool.failed|
|消息交接|agent.message.sent / agent.message.received|
|文件操作|artifact.changed|
|人工审批|approval.requested / approval.resolved|
|心跳|runtime.heartbeat|

## 5. 统一事件协议

```json
{
  "schema_version": 1,
  "event_id": "01JEXAMPLE001",
  "run_id": "run_001",
  "source_id": "worker_01",
  "source_seq": 42,
  "type": "task.progress",
  "occurred_at": "2026-12-22T03:05:00Z",
  "agent_id": "agent_coder",
  "parent_agent_id": "agent_master",
  "task_id": "task_codegen",
  "attempt": 1,
  "trace_id": "trace_001",
  "span_id": "span_001",
  "payload": {"completed_units": 3, "total_units": 4, "unit": "files", "summary": "已完成三个模块"}
}
```

事件 ID 全局唯一；source_seq 在同一 source 内单调递增；服务端为每个 run 分配连续 ingest_seq，作为回放与订阅游标。occurred_at 用于展示，不能假设跨进程时钟一致。agent_id 与 task_id 不混用；任务可跨 Agent 转交。span_id / trace_id 与 OTel 映射时须满足其真实格式，上例仅示意本地关联字段。未知事件类型保留但不参与状态推导；不兼容 schema 拒收并告警。

## 6. 数据库设计

```sql
CREATE TABLE events (
 run_id TEXT NOT NULL, ingest_seq INTEGER NOT NULL,
 event_id TEXT NOT NULL UNIQUE, source_id TEXT NOT NULL,
 source_seq INTEGER NOT NULL, type TEXT NOT NULL,
 occurred_at TEXT NOT NULL, body TEXT NOT NULL,
 PRIMARY KEY(run_id, ingest_seq),
 UNIQUE(run_id, source_id, source_seq)
);
CREATE TABLE snapshots (
 run_id TEXT NOT NULL, ingest_seq INTEGER NOT NULL,
 state_json TEXT NOT NULL, projector_version INTEGER NOT NULL,
 PRIMARY KEY(run_id, ingest_seq)
);
```

投影表建议：runs(run_id,status,started_at,ended_at,owner_id)；agents(run_id,agent_id,parent_agent_id,role,status)；tasks(run_id,task_id,agent_id,status,attempt,weight,progress)；task_edges(run_id,from_task_id,to_task_id,edge_type)；tool_calls(run_id,call_id,agent_id,task_id,name,status,duration_ms)；artifacts(run_id,artifact_id,path,operation,diff_ref)；commands(command_id,run_id,actor,status,result)；所有子表使用 run_id 作为复合键的一部分。索引覆盖 run_id、状态和时间。事件与投影可在同一事务提交；快照每 500 事件或运行结束生成，保留 projector_version，允许重建。默认本地保留 30 天（可配置），删除运行时级联清理关联文件与快照。

## 7. 状态机与进度算法

```mermaid
stateDiagram-v2
 [*] --> queued
 queued --> blocked
 blocked --> queued
 queued --> running
 running --> waiting_approval
 waiting_approval --> running
 running --> succeeded
 running --> failed
 failed --> queued: new attempt
 running --> cancelled
 queued --> cancelled
 blocked --> cancelled
 waiting_approval --> cancelled
```

Agent 状态与任务状态独立。失去心跳标记 disconnected/unknown（观测状态），不自动判定任务失败。每次重试 attempt 增加，旧 attempt 的迟到事件不得覆盖新状态。任务完成不等于 Agent 完成。

任务进度优先使用运行时明确提供的 completed_units / total_units；未知显示不定进度。全局展示完成数/当前计划总数，若所有任务权重和进度已知，可计算 P = sum(w_i * p_i)/sum(w_i)。未知任务不能默认算作 50%。动态新增任务可能降低整体进度，界面标注计划变更；失败和取消单独计数，不冒充成功。没有真实 DAG 时，不显示虚构关键路径。

投影器伪代码：

```python
def apply(state, event):
    if event.ingest_seq <= state.cursor:
        return state
    # 单一 run 按 ingest_seq 顺序消费；依赖尚未到达的事件进入待处理集合
    # 校验 attempt 和合法状态转换；保留异常事件用于诊断
    reduce_event(state, event)
    state.cursor = event.ingest_seq
    return state
```

DAG 依赖更新进行环检测，若真实运行包含循环，按 attempt 展开或标记为循环工作流，不强行画成 DAG。Agent 父子树与任务依赖图分开，消息连线作为可切换覆盖层。

## 8. 前端交互与页面布局

```text
┌ DeepSeek Harness Visualizer ─ Run Selector ─ Live / Replay ┐
│ Agents 6 | Tasks 8/12 | Errors 0 | Tokens 32.8k | 04:32   │
├──────────────┬───────────────────────────┬───────────────┤
│ Agent Tree   │ Agent Graph / Task DAG    │ Inspector     │
│ Master       │       Master              │ 当前任务      │
│ ├ Research   │     /   |   \\             │ 公开规划摘要  │
│ ├ Coding     │ Research Coding Design    │ Tool calls    │
│ └ Testing    │         |                 │ Artifacts     │
│              │       Testing             │ Errors        │
├──────────────┴───────────────────────────┴───────────────┤
│ Timeline / Gantt / Logs / Messages / File Diff           │
└──────────────────────────────────────────────────────────┘
```

示例为模拟布局，不代表实际 Harness 数据。

- 左侧 Agent 树：搜索、状态过滤、折叠、定位节点。
- 中央：Agent 拓扑与任务 DAG 两种视图；节点包含名称、当前任务、状态、耗时、真实进度；ELK 自动布局，新增节点尽量不移动已有节点，支持缩放、小地图、聚焦。
- 右侧 Inspector：选中节点后显示摘要、任务依赖、工具调用、消息、错误、Token、文件 Diff。所有信息附事件 ID 与时间，缺失显示未知。
- 底部：按 Agent 分泳道的 Gantt 时间轴，支持暂停画面更新（不暂停执行）、跳转失败点、历史回放倍速。
- 状态配色：灰色等待、蓝色运行、绿色成功、红色失败、橙色审批/阻塞；同时提供文字与图标，避免仅靠颜色传达。
- 性能：图布局 Web Worker，事件批量合并 50–100ms，日志虚拟滚动，默认折叠大量已完成节点。

## 9. API 与实时通信

|方法|路径|说明|
|---|---|---|
|GET|/v1/capabilities|运行时能力探测|
|POST|/v1/events/batch|Adapter 批量提交事件，幂等|
|GET|/v1/runs|分页运行列表|
|GET|/v1/runs/{id}/snapshot|状态及 cursor|
|GET|/v1/runs/{id}/events?after=0&limit=500|事件补拉|
|GET|/v1/runs/{id}/artifacts/{artifact_id}|授权文件变更|
|WS|/v1/stream|订阅实时事件|
|POST|/v1/runs/{id}/commands|能力允许时提交控制命令|

WebSocket 客户端先获取快照 cursor，再发送 subscribe(run_id, after_seq=cursor)。服务端从持久化事件补齐并接续实时流，避免快照与订阅之间的竞态。每条消息包含 ingest_seq；发现缺口立即补拉；断线指数退避重连；客户端按 event_id 去重。队列溢出时发 resync_required 并断开或重同步，不静默丢弃生命周期事件。高频摘要增量可在采集端合并并标记合并范围。

控制命令使用 command_id 幂等，服务端检查身份、run 权限、当前状态、capabilities，记录审计。UI 收到 accepted 仅表示已受理，收到运行时确认才显示成功。取消不等于回滚文件；暂停能力不存在时禁用按钮。审批不得绕过 Harness 原有安全策略。

## 10. 工程目录

```text
deepseek-harness-visualizer/
  apps/
    vscode-extension/   # activate, commands, webview bridge
    web/                # React UI
  packages/
    protocol/           # JSON Schema, TS types
    graph-ui/           # XYFlow nodes, edges, ELK layout
    runtime-adapter/    # Harness integration, capability detection
    sdk/                # event emitter and local spool
  services/collector/
    api/                # REST, WS
    ingest/             # validation, deduplication
    projector/          # reducer, snapshot
    storage/            # SQLite migrations
    security/           # redaction, auth
  fixtures/             # deterministic synthetic traces
  tests/                # unit, contract, e2e, load
  docs/
```

## 11. 最小实现参考

采集器伪代码（自定义 Hook，必须替换成实际 Harness 接口）：

```ts
async function observedTool<T>(ctx: Context, invoke: () => Promise<T>): Promise<T> {
  const callId = crypto.randomUUID();
  const start = performance.now();
  safeEmit('tool.started', ctx, {call_id: callId});
  try {
    const result = await invoke();
    safeEmit('tool.finished', ctx, {call_id: callId, duration_ms: performance.now()-start});
    return result;
  } catch (err) {
    safeEmit('tool.failed', ctx, {call_id: callId, error: redactError(err)});
    throw err;
  }
}
```

safeEmit 必须保证不抛异常到原工具调用，并使用有界队列与持久化 spool；无法记录时产生观测缺口指标。不要改变原始返回值或吞掉工具异常。子 Agent 创建时传播 run_id、parent_agent_id 和 trace context；跨进程通过受支持的上下文参数或环境变量传播非秘密 ID。

前端 reducer 以 run_id 隔离，nodes/edges 从规范化 state 派生；WebSocket 不直接修改图节点。回放时从最近快照重放到目标 cursor，Live 状态与 Replay 状态独立。

## 12. 安全、隐私与可靠性

- 采集前对 API Key、Authorization、密码、环境变量、敏感路径及源码片段做脱敏；默认仅保留工具元数据，详细内容按需开启。
- 文件 Diff 必须限定在用户授权的 workspace 根目录，解析真实路径，拒绝路径穿越与越界符号链接。优先记录真实工具变更；文件监听只能作为未归因变更，不自动归因给某 Agent。
- 禁止将模型生成的 HTML、Markdown、工具输出当作可执行脚本；渲染前清洗，命令参数严格校验。
- 本地服务使用短期令牌，企业版按租户、项目、run 授权，控制操作单独授权；审计与内容保留策略独立。
- 采集器崩溃后从 spool 恢复；至少一次传递 + 幂等入库；磁盘不足时优先保障原任务并报告缺口。不能承诺任意故障下零丢失。
- Token 与费用仅在提供方返回可靠 usage 和适用费率时显示；估算必须标识，不重复计算流式累计 usage。

## 13. 测试与验收

|测试|验收目标（拟定，需实测）|
|---|---|
|事件契约|所有已支持事件通过 schema 验证|
|拓扑正确性|真实父子 ID、任务依赖与运行记录一致|
|并发|50 个 Agent、500 个任务的模拟运行|
|吞吐|持续 200 events/s，突发 1000 events/s 10 秒|
|延迟|本地采集到 UI P95 小于 500ms，指定测试负载下|
|去重|重复投递不增加任务或工具调用计数|
|重连|断线后补齐已持久化事件，最终投影一致|
|回放|同一事件集重复投影结果一致|
|安全|无跨 run 越权、无密钥明文、无路径穿越|
|性能影响|固定 mock 工具负载下插桩额外 P95 延迟目标小于 5ms|
|降级|缺少进度/摘要/拓扑时显示未知，不伪造|

测试工具：Vitest、Playwright、pytest、Locust 或 k6；另测乱序、重试、进程崩溃、磁盘满、WebSocket 慢消费者、动态计划变更和审批竞争。所有指标是目标而非已验证结果。

## 14. 实施路线

|阶段|周期（估算）|交付|
|---|---|---|
|P0 接口验证|2–3 天|真实 Harness 版本锁定、采集点映射、能力矩阵|
|P1 数据链路|1 周|Adapter、事件协议、SQLite、REST/WS、模拟 trace|
|P2 可视化 MVP|1–2 周|Agent 图、DAG、进度、Inspector、VS Code 插件|
|P3 工程化|1–2 周|回放、重连、脱敏、Diff、测试、安装包|
|P4 扩展|按需|控制能力、其他 Agent 框架、企业多租户|

建议两名工程师并行（前端/插件、后端/Adapter），MVP 约 3–4 周，工程化约 4–6 周；取决于真实 Harness 可扩展性，不是交付承诺。

## 15. 首个可运行 MVP 的开发顺序

1. 固定 Harness 仓库 URL、commit、运行语言与启动命令；执行一个会派生子 Agent 的任务。
2. 验证事件采集点；若没有 Hooks，决定源代码插桩或结构化日志接入。
3. 定义 protocol JSON Schema，制作带并行、失败重试、动态任务的模拟 trace。
4. 实现 collector、持久化、reducer 和断线补拉；先用模拟 trace 跑通。
5. 实现 React Flow 图和 Inspector，连接真实 Adapter；禁止将模拟数据混入真实运行。
6. 封装 VS Code 扩展，提供 Open Visualizer、Select Run、Replay Run 命令；独立 Web 入口共享同一组件。
7. 用真实任务核对拓扑、任务状态、耗时和工具调用，完成验收后再增加控制功能。

## 16. 交付物与后续扩展

交付源代码、VSIX 安装包、独立 Web 构建产物、Collector 启动脚本、Harness 版本适配说明、事件协议、测试报告、模拟数据和安全配置指南。后续可通过统一 Adapter 接入 Codex、Claude Code、LangGraph 等具备相应观测接口的运行时，形成公司级 Agent Observability 平台；各运行时能力不同，不能承诺统一支持所有控制与内部数据。

## 17. 当前待确认项

- DeepSeek Harness 的准确仓库地址、版本、语言及运行方式。
- 是否允许修改 Harness 源代码，是否已有结构化事件或子 Agent 生命周期接口。
- 是否需要浏览器、VS Code 或两者；本方案默认两者共享 UI，优先本地只读。
- 真实进度、摘要、消息和控制能力是否存在。没有真实接口时相应功能降级。

本文为可实施设计与参考伪代码，不是已经运行验证的插件；未对目标 Harness 进行源码审计或性能测试。
