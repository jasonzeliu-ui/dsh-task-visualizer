import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { apply } from '../src/host/index.js';
import { defaultSessionsRoot } from '../src/host/history.js';
import { normalizeId } from '../src/host/util.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(HERE, '..');
const API_PREFIX = '/dsh-task-visualizer/api';

class DemoSession {
  constructor(id, header) {
    this.id = id;
    this.header = { version: 4, id, createdAt: 0, isSeeded: false, cwd: 'D:/demo/workspace', ...header };
    this.events = [];
    this.seq = 0;
  }
  readEvents(fromSeq = 0, toExclusive) {
    const from = Number.isFinite(fromSeq) ? fromSeq : 0;
    const out = this.events.filter((e) => e.seq >= from && (toExclusive == null || e.seq < toExclusive));
    return Promise.resolve(out);
  }
  pushLocal(type, data, time) {
    const event = { type, seq: ++this.seq, time: Math.round(time == null ? Date.now() : time), data };
    this.events.push(event);
    return event;
  }
}

const wsKey = (sessionId, seq) => normalizeId(sessionId) + ':' + seq;

function createDemoWorkspace() {
  const summaries = new Map();
  const diffs = new Map();
  return {
    service: {
      summary(sessionId, seq) {
        return summaries.get(wsKey(sessionId, seq)) || null;
      },
      async diff(sessionId, seq, index) {
        const found = diffs.get(wsKey(sessionId, seq) + ':' + index);
        if (!found) throw new Error('diff unavailable in demo');
        return found;
      },
    },
    addSummary(sessionId, seq, files) {
      summaries.set(wsKey(sessionId, seq), {
        turn: 1,
        cwd: 'D:/demo/workspace',
        files,
        total: files.length,
        added: files.reduce((a, f) => a + (f.added || 0), 0),
        deleted: files.reduce((a, f) => a + (f.deleted || 0), 0),
      });
    },
    addDiff(sessionId, seq, index, value) {
      diffs.set(wsKey(sessionId, seq) + ':' + index, value);
    },
  };
}

function createHarness(sessionList, workspaceService) {
  const routes = [];
  const handlers = new Map();
  const sessions = {
    list: () => sessionList.slice(),
    get: (id) => sessionList.find((s) => s.id === id || normalizeId(s.id) === normalizeId(id)),
  };
  const logger = {
    info() {},
    debug() {},
    warn() {},
    error(...args) { console.error('[preview]', ...args); },
  };
  const rootCtx = {
    logger,
    effect(fn) {
      const disposer = fn();
      return () => { if (typeof disposer === 'function') disposer(); };
    },
    inject(names, cb) {
      const child = {
        effect(fn) { return fn(); },
        on(event, fn) {
          if (!handlers.has(event)) handlers.set(event, new Set());
          handlers.get(event).add(fn);
          return () => handlers.get(event)?.delete(fn);
        },
        webServer: {
          register(route) {
            routes.push(route);
            return () => { const i = routes.indexOf(route); if (i >= 0) routes.splice(i, 1); };
          },
        },
        sessions,
      };
      cb(child);
    },
    get(name) {
      return name === 'workspaceChanges' ? workspaceService : undefined;
    },
  };
  return { routes, handlers, rootCtx };
}

function emitTo(handlers, session, event) {
  const set = handlers.get('session/event');
  if (!set) return;
  for (const fn of Array.from(set)) {
    try { fn(session, event); } catch (err) { console.error('[preview] session/event handler failed', err); }
  }
}

const hunk = (oldStart, oldLines, newStart, newLines, lines) => ({ oldStart, oldLines, newStart, newLines, lines });
const diff = (filePath, hunks) => ({ kind: 'text', path: filePath, display: filePath, before: true, after: true, coarse: false, hunks });

function demoDiffs() {
  return {
    plan: diff('docs/IMPLEMENTATION_PLAN.md', [
      hunk(1, 3, 1, 6, [
        ' # 任务可视化插件 · 实施计划',
        '+ ',
        '+ ## 范围',
        '+ - 只读观测：不提供执行控制接口',
        '+ - MVP：拓扑 / 任务 DAG / 时间线 / 工具 / 文件 / 检查器',
        '+ - 所有未知状态显式标记为“未知”',
      ]),
    ]),
    findings: diff('docs/interface-findings.md', [
      hunk(1, 2, 1, 7, [
        ' # 接口核对结论',
        '+ ',
        '+ - 宿主端：ctx.inject(["sessions"]) 与 ctx.inject(["webServer"])',
        '+ - 事件：session/event（提交后触发）；历史通过 session.readEvents 或 v4 zstd 日志',
        '+ - 子代理：subagent/catalog（父会话）+ subagent/descriptor（子会话）',
        '+ - 任务：team/task 为整任务快照；todo/write 为整清单快照',
        '+ - 缺口：历史日志无工作区文件摘要，仅实时会话可读取 diff',
      ]),
    ]),
    store: diff('src/host/store.js', [
      hunk(1, 4, 1, 8, [
        ' import { mergeLimits } from "./limits.js";',
        '+ import { handleHttpRequest } from "./http.js";',
        ' ',
        '+ export class RunStore {',
        '+   // 历史索引 + 实时会话合并，按序重放后投影为只读快照',
        '+   buildSnapshot(rootKey, options) { /* ... */ }',
        '+ }',
      ]),
    ]),
    http: diff('src/host/http.js', [
      hunk(1, 3, 1, 7, [
        ' const BASE_PATH = "/dsh-task-visualizer/api";',
        '+ ',
        '+ function sendJson(res, status, body) {',
        '+   res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });',
        '+   res.end(JSON.stringify(body));',
        '+ }',
      ]),
    ]),
    reducer: diff('src/host/reducer.js', [
      hunk(1088, 5, 1088, 9, [
        '   const task = state.tasks.get(key);',
        '-  if (!task || task.status === "deleted") continue;',
        '+  if (!task || task.status === "deleted") continue;',
        '+  task.blockedByKeys = [];',
        '+  for (const raw of task.blockedBy) {',
        '+    const blockerKey = "team:" + task.teamId + ":" + raw;',
        '+    if (state.tasks.has(blockerKey)) task.blockedByKeys.push(blockerKey);',
        '+  }',
      ]),
      hunk(1130, 2, 1138, 2, [
        '   // 仅使用真实 blockedBy 关系建边，不推断依赖',
        '-  ownerAgentId: null,',
        '+  ownerAgentId: resolveOwner(task, state.agents),',
      ]),
    ]),
    theme: diff('src/client/theme.js', [
      hunk(1, 3, 1, 6, [
        ':root {',
        '-  --tv-bg: #ffffff;',
        '+  --tv-bg: var(--dsw-alias-bg-base, #111318);',
        '+  --tv-panel: var(--dsw-alias-bg-layer-1, #171a21);',
        '+  --tv-border: var(--dsw-alias-border-l2, rgba(255,255,255,0.12));',
        '+  --tv-text: var(--dsw-alias-label-primary, #e6e8ee);',
        ' }',
      ]),
    ]),
    app: diff('src/client/App.jsx', [
      hunk(40, 4, 40, 9, [
        '   const [streamState, setStreamState] = useState("connecting");',
        '-  useEffect(() => { openStream(); }, []);',
        '+  useEffect(() => {',
        '+    const controller = new AbortController();',
        '+    streamSse(api.streamUrl(), { signal: controller.signal, onEvent });',
        '+    return () => controller.abort();',
        '+  }, [api]);',
      ]),
    ]),
    inspector: diff('src/client/Inspector.jsx', [
      hunk(18, 3, 18, 6, [
        '   const [diff, setDiff] = useState(null);',
        '+  const [loading, setLoading] = useState(false);',
        '+  const [error, setError] = useState(null);',
        '+  // 仅在实时运行且文件摘要可用时请求 diff',
      ]),
    ]),
    tests: diff('tests/integration.test.mjs', [
      hunk(1, 2, 1, 8, [
        ' import test from "node:test";',
        '+ import assert from "node:assert/strict";',
        '+ ',
        '+ test("capabilities 声明只读模式", async () => {',
        '+   const caps = await getJson("/dsh-task-visualizer/api/capabilities");',
        '+   assert.equal(caps.mode, "observe-only");',
        '+   assert.equal(caps.features.commands, false);',
        '+ });',
      ]),
    ]),
  };
}

export function createDemoEnvironment() {
  const now = Date.now();
  const T0 = now - 14 * 60 * 1000;
  const at = (sec) => T0 + Math.round(sec * 1000);
  const workspace = createDemoWorkspace();
  const D = demoDiffs();
  const sessionList = [];
  const define = (id, header) => {
    const session = new DemoSession(id, header);
    sessionList.push(session);
    return session;
  };
  const leadId = 'session-preview-0001';
  const leadKey = 'preview-0001';
  const researchId = 'preview-a-research';
  const builderId = 'preview-b-builder';
  const styleId = 'preview-d-style';
  const verifyId = 'preview-c-verify';
  const demoCwd = 'D:/demo/workspace';
  const lead = define(leadId, { createdAt: at(0), cwd: demoCwd, agentPreset: 'lead' });
  const research = define(researchId, { createdAt: at(6), cwd: demoCwd, parentSession: leadId, origin: 'subagent', delegationDepth: 1, agentPreset: 'researcher' });
  const builder = define(builderId, { createdAt: at(8), cwd: demoCwd, parentSession: leadId, origin: 'subagent', delegationDepth: 1, agentPreset: 'builder' });
  const style = define(styleId, { createdAt: at(10), cwd: demoCwd, parentSession: leadId, origin: 'subagent', delegationDepth: 1, agentPreset: 'ui-designer' });
  const verify = define(verifyId, { createdAt: at(12), cwd: demoCwd, parentSession: leadId, origin: 'subagent', delegationDepth: 1, agentPreset: 'verifier' });
  const harness = createHarness(sessionList, workspace.service);

  const emit = (session, type, data, time) => {
    const event = session.pushLocal(type, data, time);
    emitTo(harness.handlers, session, event);
    return event;
  };
  const pushWorkspace = (session, turn, time, files, diffs) => {
    const event = session.pushLocal('workspace/changes', { turn }, time);
    workspace.addSummary(session.id, event.seq, files);
    for (const entry of diffs || []) workspace.addDiff(session.id, event.seq, entry.index, entry.diff);
    emitTo(harness.handlers, session, event);
    return event;
  };
  const pushToolCall = (session, turn, step, callId, name, args, time) => emit(session, 'tool/call', { turn, step, callId, name, arguments: JSON.stringify(args) }, time);
  const pushToolResult = (session, turn, step, callId, text, time, extra = {}) => {
    const data = { turn, step, message: { role: 'tool', toolCallId: callId, content: [{ type: 'text', text }] } };
    if (extra.isError) data.message.isError = true;
    if (extra.error) data.error = extra.error;
    return emit(session, 'tool/result', data, time);
  };
  const pushAssistant = (session, turn, step, text, usage, time) => emit(session, 'assistant/message', {
    turn,
    step,
    message: { role: 'assistant', content: [{ type: 'reasoning', text: '（合成演示事件：此处不含真实思维链，投影器不会保留 reasoning 内容）' }, { type: 'text', text }] },
    stream: false,
    usage,
  }, time);
  const task = (teamId, value) => ({
    version: 2,
    teamId,
    task: { revision: 1, status: 'pending', blockedBy: [], writeScopes: [], description: '', ...value },
  });

  // ---------- baseline (already on disk before the preview server starts) ----------
  emit(lead, 'session/title', { title: '任务可视化插件 · 集成演示', source: 'user' }, at(0));
  emit(lead, 'turn/start', { turn: 1 }, at(0.2));
  emit(lead, 'user/message', {
    role: 'user',
    id: 'msg-u1',
    content: [{ type: 'text', text: '请调研 DeepSeek Harness 的插件与会话观测接口，实现“任务可视化”插件，并给出验证证据。' }],
    source: { kind: 'user' },
  }, at(0.6));
  emit(lead, 'todo/write', {
    todos: [
      { content: '梳理方案与验收标准', status: 'completed' },
      { content: '冻结观测接口与事件投影规则', status: 'completed' },
      { content: '集成并验证插件（端到端）', status: 'in_progress' },
      { content: '安装到桌面端并回归', status: 'pending' },
    ],
  }, at(2));
  pushAssistant(lead, 1, 1, '我已把方案拆成调研、实现、界面、验证四条线；先核对真实接口，再并行派发子代理。', { inputTokens: 1840, outputTokens: 220, totalTokens: 2060 }, at(3));
  pushToolCall(lead, 1, 1, 'lead-c1', 'read', { file_path: 'DeepSeek_Harness_Visualizer_Architecture.md' }, at(4));
  pushToolResult(lead, 1, 1, 'lead-c1', '# DeepSeek Harness Visualizer\n\n- 只读观测、不伪造拓扑与进度\n- 先验证真实接口再实现', at(4.6));
  emit(lead, 'subagent/catalog', { version: 3, childId: researchId, childCreatedAt: at(6), mode: 'continuable', label: '资料调研', name: 'researcher' }, at(6));
  pushToolCall(lead, 1, 1, 'lead-c2', 'subagent', { description: '资料调研：DSH 插件与会话观测接口', name: researchId }, at(6.05));
  pushToolResult(lead, 1, 1, 'lead-c2', '已启动子代理 preview-a-research（资料调研）', at(6.4));
  emit(lead, 'subagent/catalog', { version: 3, childId: builderId, childCreatedAt: at(8), mode: 'continuable', label: '核心实现', name: 'builder' }, at(8));
  pushToolCall(lead, 1, 1, 'lead-c3', 'subagent', { description: '核心实现：观测端与状态投影', name: builderId }, at(8.05));
  pushToolResult(lead, 1, 1, 'lead-c3', '已启动子代理 preview-b-builder（核心实现）', at(8.4));
  emit(lead, 'subagent/catalog', { version: 3, childId: styleId, childCreatedAt: at(10), mode: 'continuable', label: '界面设计', name: 'ui-designer' }, at(10));
  pushToolCall(lead, 1, 1, 'lead-c4', 'subagent', { description: '界面设计：可视化面板', name: styleId }, at(10.05));
  pushToolResult(lead, 1, 1, 'lead-c4', '已启动子代理 preview-d-style（界面设计）', at(10.4));
  emit(lead, 'subagent/catalog', { version: 3, childId: verifyId, childCreatedAt: at(12), mode: 'continuable', label: '验证测试', name: 'verifier' }, at(12));
  pushToolCall(lead, 1, 1, 'lead-c5', 'subagent', { description: '验证测试：等待集成后执行验收', name: verifyId }, at(12.05));
  pushToolResult(lead, 1, 1, 'lead-c5', '已创建子代理 preview-c-verify（验证测试），待依赖完成', at(12.4));
  emit(lead, 'subagent/catalog', { version: 3, childId: 'preview-e-docs', childCreatedAt: at(13.5), mode: 'continuable', label: '文档助手', name: 'docs-helper' }, at(13.5));

  emit(lead, 'team/task', task('demo', { id: 'T1', subject: '梳理方案与验收标准', description: '确认只读观测范围、验收口径与降级策略。', status: 'completed', ownerId: leadKey, ownerName: '主代理', revision: 1 }), at(2.2));
  emit(lead, 'team/task', task('demo', { id: 'T2', subject: '调研 DSH 插件入口与真实会话观测接口', description: '核对 Cordis 插件、会话事件、子代理目录与 WebServer 路由。', status: 'pending', ownerId: researchId, ownerName: '资料调研', revision: 1, writeScopes: ['docs/interface-findings.md'] }), at(6.1));
  emit(lead, 'team/task', task('demo', { id: 'T3', subject: '实现观测端：历史索引、事件规约与状态投影', description: '解析会话日志、合并实时事件并生成只读快照。', status: 'pending', ownerId: builderId, ownerName: '核心实现', blockedBy: ['T2'], revision: 1, writeScopes: ['src/host/'] }), at(6.2));
  emit(lead, 'team/task', task('demo', { id: 'T4', subject: '实现可视化界面：拓扑、任务 DAG、时间线、检查器', description: '按真实槽位注册面板，自包含渲染。', status: 'pending', ownerId: styleId, ownerName: '界面设计', blockedBy: ['T2'], revision: 1, writeScopes: ['src/client/'] }), at(8.2));
  emit(lead, 'team/task', task('demo', { id: 'T5', subject: '集成验证：HTTP/SSE、真实日志回放与界面截图', description: '验证只读接口、重连一致性与降级表现。', status: 'pending', ownerId: verifyId, ownerName: '验证测试', blockedBy: ['T3', 'T4'], revision: 1, writeScopes: ['tests/'] }), at(12.2));
  emit(lead, 'team/task', task('demo', { id: 'T6', subject: '废弃：旧版导出方案', description: '已被快照 + 事件回放替代。', status: 'deleted', ownerId: leadKey, ownerName: '主代理', revision: 2 }), at(13));

  // research
  emit(research, 'subagent/descriptor', { version: 3, mode: 'continuable' }, at(6.3));
  emit(research, 'turn/start', { turn: 1 }, at(6.5));
  emit(research, 'todo/write', { todos: [
    { content: '阅读 Cordis 插件入口与宿主路由', status: 'completed' },
    { content: '核对会话事件与子代理目录结构', status: 'in_progress' },
    { content: '整理接口清单与观测缺口', status: 'pending' },
  ] }, at(7));
  pushToolCall(research, 1, 1, 'r-c1', 'grep', { pattern: 'session/event', path: 'D:/dsh/src' }, at(7.5));
  pushToolResult(research, 1, 1, 'r-c1', 'dsh-session/src/session.ts: 声明 session/event\n共 12 处匹配', at(9.2));
  pushToolCall(research, 1, 1, 'r-c2', 'read', { file_path: 'dsh-subagent/src/catalog.ts' }, at(10));
  pushToolResult(research, 1, 1, 'r-c2', 'subagent/catalog v3：{ childId, childCreatedAt, mode, label, name }', at(11.5));
  pushToolCall(research, 1, 1, 'r-c3', 'grep', { pattern: 'webServer.register', path: 'D:/dsh/src' }, at(12));
  pushToolResult(research, 1, 1, 'r-c3', 'dsh-host-webserver/src/index.ts: register({ kind, path, handler })\n共 3 处匹配', at(13));
  emit(research, 'todo/write', { todos: [
    { content: '阅读 Cordis 插件入口与宿主路由', status: 'completed' },
    { content: '核对会话事件与子代理目录结构', status: 'completed' },
    { content: '整理接口清单与观测缺口', status: 'completed' },
  ] }, at(15));
  pushWorkspace(research, 1, at(15.5), [{ path: 'docs/interface-findings.md', display: 'docs/interface-findings.md', added: 64, deleted: 0 }], [{ index: 0, diff: D.findings }]);
  emit(lead, 'team/task', task('demo', { id: 'T2', subject: '调研 DSH 插件入口与真实会话观测接口', description: '核对 Cordis 插件、会话事件、子代理目录与 WebServer 路由。', status: 'completed', ownerId: researchId, ownerName: '资料调研', revision: 2, writeScopes: ['docs/interface-findings.md'] }), at(16));
  pushAssistant(research, 1, 1, '已核对真实接口：插件宿主端通过 ctx.inject 获取 sessions 与 webServer；子代理通过 subagent/catalog 与会话 header.parentSession 关联；工作区文件摘要仅对实时会话可用，历史回放标记为观测缺口。', { inputTokens: 2600, outputTokens: 310, totalTokens: 2910 }, at(16.2));
  emit(research, 'turn/end', { turn: 1, reason: { kind: 'completed' } }, at(16.8));

  // builder
  emit(builder, 'subagent/descriptor', { version: 3, mode: 'continuable' }, at(17));
  emit(builder, 'turn/start', { turn: 1 }, at(17.2));
  const builderTodos = [
    { content: '对齐事件协议与资源上限', status: 'completed' },
    { content: '实现历史索引与实时会话跟踪', status: 'completed' },
    { content: '实现状态投影与快照', status: 'completed' },
    { content: '补齐单元测试', status: 'in_progress' },
  ];
  emit(builder, 'todo/write', { todos: builderTodos }, at(17.5));
  pushToolCall(builder, 1, 1, 'b-c1', 'read', { file_path: 'src/host/limits.js' }, at(18));
  pushToolResult(builder, 1, 1, 'b-c1', '已读取默认上限：maxSessionEvents=30000，maxRunEvents=120000', at(19));
  pushToolCall(builder, 1, 1, 'b-c2', 'write', { file_path: 'src/host/store.js', content: '/* 合成演示：观测端实现 */' }, at(20));
  pushToolResult(builder, 1, 1, 'b-c2', '已写入 src/host/store.js', at(21.5));
  pushToolCall(builder, 1, 1, 'b-c3', 'apply_patch', { input: '*** Begin Patch\n*** Add File: src/host/http.js\n+export function handleHttpRequest(store, req, res) { /* 只读路由 */ }\n*** End Patch' }, at(22));
  pushToolResult(builder, 1, 1, 'b-c3', '已新增 src/host/http.js', at(24));
  pushToolCall(builder, 1, 1, 'b-c4', 'win_bash', { command: 'node --test tests/reducer.test.mjs' }, at(25));
  pushToolResult(builder, 1, 1, 'b-c4', 'AssertionError [ERR_ASSERTION]: 任务 DAG 的边顺序不稳定\n+ actual - expected', at(26.5), { isError: true, error: { name: 'CommandError', code: 'EXIT_1', reason: '1 个断言失败：任务 DAG 边顺序不稳定' } });
  pushToolCall(builder, 1, 1, 'b-c5', 'edit', { file_path: 'src/host/reducer.js', old_string: 'blockedByKeys.push(...)', new_string: 'blockedByKeys.push(blockerKey)' }, at(27));
  pushToolResult(builder, 1, 1, 'b-c5', '已更新 src/host/reducer.js', at(27.8));
  pushToolCall(builder, 1, 2, 'b-c6', 'run_code', { description: '运行投影器单元测试', code: 'node --test tests/reducer.test.mjs' }, at(28));
  emit(builder, 'job/registered', { jobId: 'job-1', kind: 'test', label: '运行投影器单元测试', startedAt: at(28.1), status: 'running', toolCall: { callId: 'b-c6', rootCallId: 'b-c6' }, owner: builderId }, at(28.1));
  emit(builder, 'job/settled', { jobId: 'job-1', finishedAt: at(33), status: 'completed', detail: '12 项断言全部通过' }, at(33));
  pushToolResult(builder, 1, 2, 'b-c6', '12 项断言全部通过（耗时 4.7s）', at(33.1));
  emit(builder, 'todo/write', { todos: builderTodos }, at(34));
  pushWorkspace(builder, 1, at(34.5), [
    { path: 'src/host/store.js', display: 'src/host/store.js', added: 412, deleted: 0 },
    { path: 'src/host/http.js', display: 'src/host/http.js', added: 96, deleted: 0 },
    { path: 'src/host/reducer.js', display: 'src/host/reducer.js', added: 140, deleted: 18 },
  ], [{ index: 0, diff: D.store }, { index: 1, diff: D.http }, { index: 2, diff: D.reducer }]);
  emit(lead, 'team/task', task('demo', { id: 'T3', subject: '实现观测端：历史索引、事件规约与状态投影', description: '解析会话日志、合并实时事件并生成只读快照。', status: 'in_progress', ownerId: builderId, ownerName: '核心实现', blockedBy: ['T2'], revision: 2, writeScopes: ['src/host/'] }), at(28.5));

  // style
  emit(style, 'subagent/descriptor', { version: 3, mode: 'continuable' }, at(35));
  emit(style, 'turn/start', { turn: 1 }, at(35.2));
  const styleTodos = [
    { content: '核对真实槽位注册方式', status: 'completed' },
    { content: '实现拓扑与任务 DAG 视图', status: 'completed' },
    { content: '实现时间线与检查器', status: 'in_progress' },
  ];
  emit(style, 'todo/write', { todos: styleTodos }, at(35.5));
  pushToolCall(style, 1, 1, 's-c1', 'write', { file_path: 'src/client/theme.js', content: '/* 合成演示：主题样式 */' }, at(36.5));
  pushToolResult(style, 1, 1, 's-c1', '已写入 src/client/theme.js', at(38));
  pushToolCall(style, 1, 1, 's-c2', 'run_code', { description: '打包浏览器端插件', code: 'node scripts/build.mjs' }, at(38.5));
  pushToolResult(style, 1, 1, 's-c2', 'lib/client.js 207.6 KB（__ModuleLoader__ 包装成功）', at(40.5));
  pushWorkspace(style, 1, at(43.5), [
    { path: 'src/client/theme.js', display: 'src/client/theme.js', added: 520, deleted: 0 },
    { path: 'src/client/App.jsx', display: 'src/client/App.jsx', added: 312, deleted: 0 },
    { path: 'src/client/Inspector.jsx', display: 'src/client/Inspector.jsx', added: 268, deleted: 0 },
  ], [{ index: 0, diff: D.theme }, { index: 1, diff: D.app }, { index: 2, diff: D.inspector }]);
  emit(lead, 'team/task', task('demo', { id: 'T4', subject: '实现可视化界面：拓扑、任务 DAG、时间线、检查器', description: '按真实槽位注册面板，自包含渲染。', status: 'in_progress', ownerId: styleId, ownerName: '界面设计', blockedBy: ['T2'], revision: 2, writeScopes: ['src/client/'] }), at(36));

  // verify baseline: only descriptor -> idle
  emit(verify, 'subagent/descriptor', { version: 3, mode: 'continuable' }, at(12.2));

  // lead files baseline
  pushWorkspace(lead, 1, at(14), [{ path: 'docs/IMPLEMENTATION_PLAN.md', display: 'docs/IMPLEMENTATION_PLAN.md', added: 88, deleted: 0 }], [{ index: 0, diff: D.plan }]);

  // ---------- live story ----------
  const startStory = (timers) => {
    const after = (ms, fn) => {
      const timer = setTimeout(() => {
        try { fn(); } catch (err) { console.error('[preview] story step failed', err); }
      }, ms);
      timers.push(timer);
      return timer;
    };

    // style finishes inspector patch
    after(1500, () => pushToolCall(style, 1, 2, 's-c3', 'apply_patch', { input: '*** Begin Patch\n*** Update File: src/client/Inspector.jsx\n@@\n-  const [diff, setDiff] = useState(null);\n+  const [diff, setDiff] = useState(null);\n+  const [loading, setLoading] = useState(false);\n*** End Patch' }));
    after(2600, () => pushToolResult(style, 1, 2, 's-c3', 'Updated src/client/Inspector.jsx (+2 -1)'));

    // lead installs plugin -> approval
    after(4600, () => pushToolCall(lead, 1, 2, 'lead-c6', 'win_bash', { command: 'node scripts/install-profile.mjs' }));
    after(4650, () => emit(lead, 'approval/asked', { id: 'ap-1', toolName: 'win_bash', callId: 'lead-c6', reason: '安装本地插件到桌面端 profile（将写入配置，已先备份）' }));
    after(10000, () => emit(lead, 'approval/decided', { id: 'ap-1', outcome: 'allowed-once' }));
    after(10150, () => pushToolResult(lead, 1, 2, 'lead-c6', '已写入 profile 配置；重启 DeepSeek Harness 后生效'));

    // verify runs integration
    after(11000, () => emit(verify, 'turn/start', { turn: 1 }));
    after(11100, () => emit(lead, 'team/task', task('demo', { id: 'T5', subject: '集成验证：HTTP/SSE、真实日志回放与界面截图', description: '验证只读接口、重连一致性与降级表现。', status: 'in_progress', ownerId: verifyId, ownerName: '验证测试', blockedBy: ['T3', 'T4'], revision: 2, writeScopes: ['tests/'] })));
    after(11200, () => emit(verify, 'todo/write', { todos: [{ content: '校验 HTTP 接口与 SSE 重连', status: 'in_progress' }, { content: '真实日志回放与界面截图', status: 'pending' }] }));
    after(11400, () => pushToolCall(verify, 1, 1, 'v-c1', 'run_code', { description: '运行集成测试与预览冒烟', code: 'node --test tests/integration.test.mjs' }));
    after(11500, () => emit(verify, 'job/registered', { jobId: 'job-2', kind: 'test', label: '集成测试与预览冒烟', startedAt: Date.now(), status: 'running', toolCall: { callId: 'v-c1', rootCallId: 'v-c1' }, owner: verifyId }));
    after(14200, () => emit(verify, 'job/settled', { jobId: 'job-2', finishedAt: Date.now(), status: 'completed', detail: '42 项通过，0 失败；截图 3 张' }));
    after(14300, () => pushToolResult(verify, 1, 1, 'v-c1', '42 项通过，0 失败；已生成 3 张预览截图'));
    after(14500, () => pushWorkspace(verify, 1, undefined, [{ path: 'tests/integration.test.mjs', display: 'tests/integration.test.mjs', added: 142, deleted: 0 }], [{ index: 0, diff: D.tests }]));
    after(15000, () => emit(verify, 'todo/write', { todos: [{ content: '校验 HTTP 接口与 SSE 重连', status: 'completed' }, { content: '真实日志回放与界面截图', status: 'in_progress' }] }));
    after(15600, () => emit(verify, 'todo/write', { todos: [{ content: '校验 HTTP 接口与 SSE 重连', status: 'completed' }, { content: '真实日志回放与界面截图', status: 'completed' }] }));
    after(16000, () => pushAssistant(verify, 1, 2, '集成测试通过：真实历史日志索引 533 个会话文件；预览端拓扑、任务 DAG、时间线、文件与检查器均渲染正常。', { inputTokens: 3200, outputTokens: 260, cacheReadTokens: 1800, totalTokens: 5260 }, undefined));
    after(16400, () => emit(verify, 'turn/end', { turn: 1, reason: { kind: 'completed' } }));

    // builder closes
    after(17000, () => pushToolCall(builder, 1, 3, 'b-c7', 'run_code', { description: '构建并检查产物大小', code: 'node scripts/build.mjs' }));
    after(17900, () => pushToolResult(builder, 1, 3, 'b-c7', 'lib/index.js 116.7 KB · lib/client.js 207.6 KB · preview 350.9 KB'));
    after(18300, () => emit(builder, 'todo/write', { todos: builderTodos.map((item) => ({ content: item.content, status: 'completed' })) }));
    after(18600, () => pushAssistant(builder, 1, 3, '观测端与状态投影已完成，单元测试全部通过。', { inputTokens: 2200, outputTokens: 190, totalTokens: 2390 }));
    after(19000, () => emit(builder, 'turn/end', { turn: 1, reason: { kind: 'completed' } }));
    after(19300, () => emit(lead, 'team/task', task('demo', { id: 'T3', subject: '实现观测端：历史索引、事件规约与状态投影', description: '解析会话日志、合并实时事件并生成只读快照。', status: 'completed', ownerId: builderId, ownerName: '核心实现', blockedBy: ['T2'], revision: 3, writeScopes: ['src/host/'] })));

    // style closes
    after(19800, () => pushToolCall(style, 1, 3, 's-c5', 'run_code', { description: '重新构建浏览器端产物', code: 'node scripts/build.mjs' }));
    after(20600, () => pushToolResult(style, 1, 3, 's-c5', 'lib/client.js 207.6 KB（__ModuleLoader__ 包装成功）'));
    after(20800, () => pushWorkspace(style, 1, undefined, [
      { path: 'src/client/Inspector.jsx', display: 'src/client/Inspector.jsx', added: 276, deleted: 2 },
      { path: 'src/client/App.jsx', display: 'src/client/App.jsx', added: 312, deleted: 0 },
      { path: 'src/client/theme.js', display: 'src/client/theme.js', added: 520, deleted: 0 },
    ], [{ index: 0, diff: D.inspector }, { index: 1, diff: D.app }, { index: 2, diff: D.theme }]));
    after(20900, () => emit(style, 'todo/write', { todos: styleTodos.map((item) => ({ content: item.content, status: 'completed' })) }));
    after(21200, () => pushAssistant(style, 1, 3, '拓扑、任务 DAG、时间线、检查器与文件 Diff 均已接通。', { inputTokens: 1900, outputTokens: 210, totalTokens: 2110 }));
    after(21700, () => emit(style, 'turn/end', { turn: 1, reason: { kind: 'completed' } }));
    after(22000, () => emit(lead, 'team/task', task('demo', { id: 'T4', subject: '实现可视化界面：拓扑、任务 DAG、时间线、检查器', description: '按真实槽位注册面板，自包含渲染。', status: 'completed', ownerId: styleId, ownerName: '界面设计', blockedBy: ['T2'], revision: 3, writeScopes: ['src/client/'] })));

    // lead closes
    after(22600, () => emit(lead, 'team/task', task('demo', { id: 'T5', subject: '集成验证：HTTP/SSE、真实日志回放与界面截图', description: '验证只读接口、重连一致性与降级表现。', status: 'completed', ownerId: verifyId, ownerName: '验证测试', blockedBy: ['T3', 'T4'], revision: 3, writeScopes: ['tests/'] })));
    after(22800, () => emit(lead, 'todo/write', { todos: [
      { content: '梳理方案与验收标准', status: 'completed' },
      { content: '冻结观测接口与事件投影规则', status: 'completed' },
      { content: '集成并验证插件（端到端）', status: 'completed' },
      { content: '安装到桌面端并回归', status: 'completed' },
    ] }));
    after(23100, () => pushAssistant(lead, 1, 2, '全部子任务完成：实现、测试、安装与文档已交付；重启桌面端后可在侧边栏打开“任务可视化”。', { inputTokens: 3100, outputTokens: 240, totalTokens: 3340 }));
    after(23500, () => emit(lead, 'turn/end', { turn: 1, reason: { kind: 'completed' } }));
  };

  return { sessions: { lead, research, builder, style, verify }, harness, workspace, emit, pushToolCall, pushToolResult, pushAssistant, pushWorkspace, task, startStory };
}

function contentTypeFor(filePath) {
  if (filePath.endsWith('.js')) return 'application/javascript; charset=utf-8';
  if (filePath.endsWith('.css')) return 'text/css; charset=utf-8';
  if (filePath.endsWith('.html')) return 'text/html; charset=utf-8';
  return 'application/octet-stream';
}

export async function startPreviewServer(options = {}) {
  const port = options.port == null ? (Number(process.env.PORT) || 4791) : options.port;
  const host = options.host || '127.0.0.1';
  const includeRealHistory = options.includeRealHistory != null ? options.includeRealHistory : process.env.PREVIEW_NO_REAL_HISTORY !== '1';
  const realRoot = options.sessionsRoot || process.env.PREVIEW_SESSIONS_ROOT || defaultSessionsRoot();
  const demo = createDemoEnvironment();
  const historyRoot = includeRealHistory ? realRoot : realRoot + '__tv_preview_disabled__';
  const store = apply(demo.harness.rootCtx, { sessionsRoot: historyRoot, preview: true, limits: { debounceMs: 40, heartbeatMs: 5000 } });
  const apiRoute = demo.harness.routes.find((route) => route.path === API_PREFIX);
  const timers = [];

  const serveStatic = (pathname, res) => {
    let filePath = null;
    if (pathname === '/' || pathname === '/index.html') filePath = path.join(PROJECT_ROOT, 'src', 'preview', 'index.html');
    else if (pathname === '/preview-assets/preview.js') filePath = path.join(PROJECT_ROOT, 'preview-assets', 'preview.js');
    if (!filePath) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found'); return; }
    try {
      const body = fs.readFileSync(filePath);
      res.writeHead(200, { 'Content-Type': contentTypeFor(filePath), 'Cache-Control': 'no-store', 'Content-Length': String(body.length) });
      res.end(body);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Missing asset: ' + path.basename(filePath) + '. Run "npm run build" first.');
    }
  };

  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      if (url.pathname === API_PREFIX || url.pathname.startsWith(API_PREFIX + '/')) {
        if (!apiRoute) {
          res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: { code: 'NOT_READY', message: '接口尚未注册' } }));
          return;
        }
        Promise.resolve(apiRoute.handler(req, res)).catch((err) => {
          if (!res.writableEnded) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: String(err && err.message || err) } }));
          }
        });
        return;
      }
      if (url.pathname === '/favicon.ico') { res.writeHead(204); res.end(); return; }
      serveStatic(url.pathname, res);
    } catch (err) {
      if (!res.writableEnded) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(String(err && err.message || err));
      }
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve());
  });
  const address = server.address();
  const url = 'http://' + host + ':' + address.port;
  if (options.autoStory !== false) demo.startStory(timers);

  const close = () => new Promise((resolve) => {
    for (const timer of timers) clearTimeout(timer);
    timers.length = 0;
    try { store.dispose(); } catch { /* ignore */ }
    try { server.closeAllConnections?.(); } catch { /* ignore */ }
    server.close(() => resolve());
  });

  return { server, url, port: address.port, store, demo, timers, includeRealHistory, historyRoot, close };
}

const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  startPreviewServer().then((ctx) => {
    console.log('[task-visualizer] 预览服务已启动（合成演示 + 真实历史只读回放）');
    console.log('[task-visualizer] ' + (ctx.includeRealHistory ? '已索引真实历史目录：' + ctx.historyRoot : '未加载真实历史（PREVIEW_NO_REAL_HISTORY=1）'));
    console.log('[task-visualizer] 打开 ' + ctx.url);
    const shutdown = () => { ctx.close().then(() => process.exit(0)); };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  }).catch((err) => { console.error(err); process.exit(1); });
}
