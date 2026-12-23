import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBoard, buildBrief, buildFlow, buildAgentsSummary, buildEvents, buildDeliverables, FLOW_GEOM, blockerLabel, cleanText, humanDuration } from '../src/client/boss.js';

const T0 = Date.UTC(2026, 11, 22, 6, 0, 0);

function team(id, taskId, subject, status, extra = {}) {
  return { id: 'team:t:' + taskId, kind: 'team', taskId, teamId: 't', subject, description: '', status, ownerAgentId: 'lead', ownerName: '主代理', blockedBy: [], blockedByKeys: [], unresolvedBlockers: [], ...extra };
}

function baseRun(over = {}) {
  const run = {
    id: 'session-demo', live: true, preview: true, title: '演示会话', status: 'running',
    createdAt: T0, updatedAt: T0 + 60000,
    progress: { known: true, basis: 'team-tasks', completed: 2, total: 5, fraction: 0.4 },
    agents: [{ id: 'lead', displayName: '主代理' }, { id: 'builder', displayName: '核心实现' }],
    tasks: [
      team('team:t:T1', 'T1', '梳理方案', 'completed'),
      team('team:t:T2', 'T2', '调研接口', 'completed', { ownerAgentId: 'research', ownerName: '资料调研' }),
      team('team:t:T3', 'T3', '实现观测端', 'in_progress', { description: '历史索引与事件规约', ownerAgentId: 'builder', ownerName: '核心实现' }),
      team('team:t:T4', 'T4', '实现界面', 'in_progress', { ownerAgentId: 'style', ownerName: '界面设计' }),
      team('team:t:T5', 'T5', '集成验证', 'pending', { ownerAgentId: 'verify', ownerName: '验证测试', blockedBy: ['T3', 'T4'], blockedByKeys: ['team:t:T3', 'team:t:T4'] }),
      team('team:t:T6', 'T6', '已删任务', 'deleted'),
      { id: 'todo:builder:0', kind: 'todo', subject: '调研接口', description: '', status: 'completed', ownerAgentId: 'builder', ownerName: '核心实现' },
      { id: 'todo:builder:1', kind: 'todo', subject: '写规约', description: '', status: 'completed', ownerAgentId: 'builder', ownerName: '核心实现' },
      { id: 'todo:builder:2', kind: 'todo', subject: '写 HTTP', description: '', status: 'completed', ownerAgentId: 'builder', ownerName: '核心实现' },
      { id: 'todo:builder:3', kind: 'todo', subject: '写测试', description: '', status: 'in_progress', ownerAgentId: 'builder', ownerName: '核心实现' },
    ],
    tools: [], approvals: [], errors: [], gaps: [],
    messages: [{ role: 'user', at: T0, text: '请调研 DeepSeek Harness 的插件与会话观测接口，实现任务可视化插件并验证。' }],
  };
  return { ...run, ...over };
}

const approval = { id: 'ap-1', agentId: 'lead', toolName: 'win_bash', callId: 'c1', outcome: null, askedAt: T0 + 1000, reasonPreview: '安装本地插件到桌面端 profile（写入配置前已备份）', toolKey: 'lead:c1' };
const approvalTool = { id: 'lead:c1', agentId: 'lead', callId: 'c1', name: 'win_bash', status: 'waiting_approval', summary: 'node scripts/install-profile.mjs', startedAt: T0 + 500 };

test('working run: current task, goal, progress board and next-step order', () => {
  const brief = buildBrief(baseRun());
  assert.equal(brief.state, 'working');
  assert.equal(brief.current.prefix, '我正在做');
  assert.equal(brief.current.title, '实现观测端');
  assert.equal(brief.current.description, '历史索引与事件规约');
  assert.equal(brief.current.parallelCount, 2);
  assert.equal(brief.current.pendingApprovals, 0);
  assert.match(brief.goal.text, /任务可视化插件/);
  assert.equal(brief.goal.source, '来自你最近的指令');
  assert.equal(brief.progress.known, true);
  assert.equal(brief.progress.completed, 2);
  assert.equal(brief.progress.total, 5);
  assert.equal(brief.progress.fraction, 0.4);
  assert.equal(brief.eta.kind, 'rough');
  assert.equal(brief.eta.elapsedMs, 60000);
  assert.equal(brief.eta.remainingMs, 90000);
  assert.equal(brief.eta.etaAt, T0 + 60000 + 90000);
  assert.deepEqual(brief.risks, []);
  assert.deepEqual(brief.asks, []);
  assert.deepEqual(brief.next.map((n) => n.taskId), ['T3', 'T4', 'T5']);
  assert.deepEqual(brief.next.map((n) => n.stateLabel), ['进行中', '进行中', '等待 T3、T4']);
  assert.equal(brief.board.total, 5);
  assert.equal(brief.board.deletedCount, 1);
  assert.equal(brief.board.useTeam, true);
  assert.equal(brief.board.cards.some((c) => c.taskId === 'T6'), false);
  assert.deepEqual(brief.board.doing.map((c) => c.taskId), ['T3', 'T4']);
  assert.deepEqual(brief.board.todo.map((c) => c.taskId), ['T5']);
  assert.deepEqual(brief.board.done.map((c) => c.taskId), ['T1', 'T2']);
  const t3 = brief.board.byId.get('team:t:T3');
  assert.deepEqual(t3.agentProgress, { done: 3, total: 4 });
  const t5 = brief.board.byId.get('team:t:T5');
  assert.equal(t5.blocked, true);
  assert.equal(blockerLabel(t5), 'T3、T4');
  assert.equal(t5.agentProgress, null);
  assert.equal(t3.subject, '实现观测端');
  assert.equal(t3.owner, '核心实现');
});

test('approval stage: pending approval drives asks, risk and paused eta', () => {
  const brief = buildBrief(baseRun({ status: 'waiting_approval', approvals: [approval], tools: [approvalTool] }));
  assert.equal(brief.state, 'approval');
  assert.equal(brief.current.prefix, '我正在做');
  assert.equal(brief.current.title, '实现观测端');
  assert.equal(brief.current.pendingApprovals, 1);
  assert.equal(brief.eta.kind, 'paused');
  assert.equal(brief.risks.length, 1);
  assert.equal(brief.risks[0].title, '等待审批：win_bash');
  assert.equal(brief.risks[0].severity, 'warn');
  assert.match(brief.risks[0].detail, /安装本地插件/);
  assert.equal(brief.risks[0].response, '等待授权；决定后继续执行');
  assert.equal(brief.asks.length, 1);
  const ask = brief.asks[0];
  assert.equal(ask.title, '请审批：win_bash');
  assert.match(ask.detail, /安装本地插件/);
  assert.equal(ask.hint, '操作：node scripts/install-profile.mjs');
  assert.match(ask.meta, /^主代理 · 发起于 /);
  assert.match(ask.actionHint, /只读/);
});

test('decided approval is neither pending risk nor ask', () => {
  const decided = { ...approval, outcome: 'allowed-once', decidedAt: T0 + 2000 };
  const brief = buildBrief(baseRun({ approvals: [decided], tools: [{ ...approvalTool, status: 'completed' }] }));
  assert.equal(brief.state, 'working');
  assert.equal(brief.asks.length, 0);
  assert.equal(brief.risks.some((r) => r.kind === 'approval'), false);
});

test('approval without an in-progress task shows waiting status with tool summary', () => {
  const brief = buildBrief(baseRun({ status: 'waiting_approval', tasks: [], progress: { known: false, basis: 'none' }, approvals: [{ ...approval, reasonPreview: '' }], tools: [approvalTool] }));
  assert.equal(brief.state, 'approval');
  assert.equal(brief.current.prefix, '当前状态');
  assert.equal(brief.current.title, '等待审批：win_bash');
  assert.equal(brief.current.description, 'node scripts/install-profile.mjs');
  assert.equal(brief.asks[0].detail, 'node scripts/install-profile.mjs');
  assert.equal(brief.asks[0].hint, '');
});

test('completed run: done state, 100%, no residual error risks, no next steps', () => {
  const tasks = baseRun().tasks.map((t) => (t.kind === 'team' && t.status !== 'deleted' ? { ...t, status: 'completed', blockedByKeys: [] } : t));
  const brief = buildBrief(baseRun({
    status: 'completed', title: '演示会话（全部完成）', tasks,
    progress: { known: true, basis: 'team-tasks', completed: 5, total: 5, fraction: 1 },
    errors: [{ at: T0 + 10000, kind: 'tool', title: '工具失败：win_bash', message: '断言失败', agentId: 'builder' }],
  }));
  assert.equal(brief.state, 'done');
  assert.equal(brief.current.prefix, '已完成');
  assert.equal(brief.current.title, '演示会话（全部完成）');
  assert.equal(brief.progress.fraction, 1);
  assert.equal(brief.eta.kind, 'done');
  assert.deepEqual(brief.risks, []);
  assert.deepEqual(brief.asks, []);
  assert.deepEqual(brief.next, []);
  assert.equal(brief.board.done.length, 5);
});

test('failed run: danger risk and decision ask', () => {
  const brief = buildBrief(baseRun({ status: 'failed', errors: [{ at: T0 + 5000, kind: 'turn', title: '回合失败', message: '内部错误：上下文超限' }] }));
  assert.equal(brief.state, 'failed');
  assert.equal(brief.current.prefix, '执行失败');
  assert.equal(brief.risks[0].severity, 'danger');
  assert.equal(brief.risks[0].kind, 'failed');
  assert.equal(brief.asks.length, 1);
  assert.equal(brief.asks[0].kind, 'failed');
  assert.match(brief.asks[0].detail, /上下文超限/);
  assert.equal(brief.eta.kind, 'none');
});

test('live tool errors become risks once, and recovery hint reflects later completed tools', () => {
  const error = { at: T0 + 20000, kind: 'tool', title: '工具失败：win_bash', message: '1 个断言失败', agentId: 'builder', toolKey: 'builder:c1' };
  const noTool = buildBrief(baseRun({ errors: [error, { ...error }] }));
  const errRisks = noTool.risks.filter((r) => r.kind === 'error');
  assert.equal(errRisks.length, 1);
  assert.equal(errRisks[0].severity, 'warn');
  assert.equal(errRisks[0].response, '已记录失败；观察代理是否重试或改道，持续失败需人工介入');
  const withTool = buildBrief(baseRun({ errors: [error], tools: [{ id: 'builder:c2', agentId: 'builder', startedAt: T0 + 25000, status: 'completed' }] }));
  assert.equal(withTool.risks.find((r) => r.kind === 'error').response, '代理已继续后续步骤，关注是否复发');
  const otherAgent = buildBrief(baseRun({ errors: [error], tools: [{ id: 'style:c2', agentId: 'style', startedAt: T0 + 25000, status: 'completed' }] }));
  assert.equal(otherAgent.risks.find((r) => r.kind === 'error').response, '已记录失败；观察代理是否重试或改道，持续失败需人工介入');
  const turnError = buildBrief(baseRun({ errors: [{ at: T0 + 20000, kind: 'turn', title: '回合失败', message: 'x' }] }));
  assert.equal(turnError.risks.find((r) => r.kind === 'error').severity, 'danger');
});

test('stale live run and observation gaps are flagged; history never flags stale', () => {
  const stale = buildBrief(baseRun({ preview: false }), T0 + 60000 + 11 * 60000);
  const staleRisk = stale.risks.find((r) => r.kind === 'stale');
  assert.ok(staleRisk);
  assert.equal(staleRisk.title, '已 11 分钟没有新进展');
  assert.equal(staleRisk.severity, 'warn');
  const fresh = buildBrief(baseRun({ preview: false }), T0 + 60000 + 60000);
  assert.equal(fresh.risks.some((r) => r.kind === 'stale'), false);
  const gap = buildBrief(baseRun({ gaps: [{ id: 'g1' }] }));
  assert.equal(gap.risks.find((r) => r.kind === 'gap').severity, 'info');
  assert.equal(gap.risks.at(-1).kind, 'gap');
});

test('history run without task list: idle state, goal from latest instruction, honest empty sections', () => {
  const brief = buildBrief({
    id: 'hist-1', live: false, preview: false, title: '任务可视化插件实现规划', status: 'unknown',
    createdAt: T0, updatedAt: T0 + 60000,
    progress: { known: false, basis: 'none' },
    tasks: [], agents: [], tools: [], approvals: [], gaps: [{ id: 'g' }],
    errors: [{ at: T0 + 1000, kind: 'tool', title: '工具失败', message: '历史错误' }],
    messages: [{ role: 'user', text: '你先看一下仓库' }, { role: 'assistant', text: '好' }, { role: 'user', text: '你给我画个 html 看看 demo 效果，越快越好' }],
  });
  assert.equal(brief.state, 'idle');
  assert.equal(brief.current.prefix, '历史会话');
  assert.equal(brief.current.title, '任务可视化插件实现规划');
  assert.equal(brief.goal.text, '你给我画个 html 看看 demo 效果，越快越好');
  assert.equal(brief.goal.source, '来自你最近的指令');
  assert.equal(brief.progress.known, false);
  assert.equal(brief.progress.basis, 'none');
  assert.equal(brief.eta.kind, 'history');
  assert.deepEqual(brief.risks, []);
  assert.deepEqual(brief.asks, []);
  assert.deepEqual(brief.next, []);
  assert.equal(brief.board.total, 0);
});

test('completed history run without task list: closed eta', () => {
  const brief = buildBrief({ id: 'hist-2', live: false, preview: false, title: '简单问候', status: 'completed', createdAt: T0, updatedAt: T0 + 5000, progress: { known: false, basis: 'none' }, tasks: [], agents: [], tools: [], approvals: [], gaps: [], errors: [], messages: [] });
  assert.equal(brief.state, 'done');
  assert.equal(brief.current.prefix, '已完成');
  assert.equal(brief.eta.kind, 'closed');
  assert.equal(brief.goal.source, '会话标题');
  assert.equal(brief.goal.text, '简单问候');
});

test('goal fallbacks: doing description, then title', () => {
  const withDesc = buildBrief(baseRun({ messages: [] }));
  assert.equal(withDesc.goal.source, '当前任务说明');
  assert.equal(withDesc.goal.text, '历史索引与事件规约');
  const noDesc = buildBrief(baseRun({ messages: [], tasks: baseRun().tasks.map((t) => (t.kind === 'team' ? { ...t, description: '' } : t)) }));
  assert.equal(noDesc.goal.source, '会话标题');
  assert.equal(noDesc.goal.text, '演示会话');
  const shortUser = buildBrief(baseRun({ messages: [{ role: 'user', text: '继续' }] }));
  assert.equal(shortUser.goal.source, '来自你最早的指令');
  assert.equal(shortUser.goal.text, '继续');
  const twoUsers = buildBrief(baseRun({ messages: [{ role: 'user', text: '第一条比较长的指令' }, { role: 'user', text: '第' }] }));
  assert.equal(twoUsers.goal.source, '来自你最早的指令');
  assert.equal(twoUsers.goal.text, '第一条比较长的指令');
});

test('todo fallback when no active team tasks; deleted tasks are counted and hidden', () => {
  const run = baseRun({
    messages: [],
    progress: { known: true, basis: 'root-todos', completed: 1, total: 2, fraction: 0.5 },
    tasks: [
      team('team:t:T6', 'T6', '已删任务', 'deleted'),
      { id: 'todo:a:0', kind: 'todo', subject: '已完成待办', description: '', status: 'completed', ownerAgentId: 'builder', ownerName: '核心实现' },
      { id: 'todo:a:1', kind: 'todo', subject: '进行中待办', description: '写测试', status: 'in_progress', ownerAgentId: 'builder', ownerName: '核心实现' },
    ],
  });
  const brief = buildBrief(run);
  assert.equal(brief.board.useTeam, false);
  assert.equal(brief.board.total, 2);
  assert.equal(brief.board.deletedCount, 1);
  assert.equal(brief.board.doing.length, 1);
  assert.equal(brief.board.done.length, 1);
  assert.equal(brief.board.doing[0].taskId, null);
  assert.equal(brief.board.doing[0].agentProgress, null);
  assert.equal(brief.current.title, '进行中待办');
  assert.equal(brief.goal.source, '当前任务说明');
  assert.equal(brief.goal.text, '写测试');
  assert.equal(brief.next[0].subject, '进行中待办');
  assert.equal(brief.next[0].stateLabel, '进行中');
});

test('blocked task with missing blocker is reported; unresolvedBlockers do not hide real wait', () => {
  const run = baseRun({
    progress: { known: false, basis: 'none' },
    tasks: [
      team('team:t:T1', 'T1', '已完成', 'completed'),
      team('team:t:T9', 'T9', '等待一个不在看板里的任务', 'pending', { blockedByKeys: ['team:t:T8'], unresolvedBlockers: ['T8'] }),
      team('team:t:T10', 'T10', '等待 T1 和 T8', 'pending', { blockedByKeys: ['team:t:T1', 'team:t:T8'], unresolvedBlockers: ['T8'] }),
    ],
  });
  const board = buildBoard(run);
  const t9 = board.byId.get('team:t:T9');
  const t10 = board.byId.get('team:t:T10');
  assert.deepEqual(t9.waitingOn, []);
  assert.deepEqual(t9.missingBlockers, ['T8']);
  assert.equal(t9.blocked, true);
  assert.equal(blockerLabel(t9), 'T8');
  assert.deepEqual(t10.waitingOn, []);
  assert.equal(blockerLabel(t10), 'T8');
  const brief = buildBrief(run);
  assert.equal(brief.progress.known, true);
  assert.equal(brief.progress.basis, 'team-tasks');
  assert.equal(brief.progress.completed, 1);
  assert.equal(brief.progress.total, 3);
  assert.equal(brief.eta.kind, 'rough');
  assert.ok(Math.abs(brief.eta.remainingMs - 120000) < 1);
  assert.equal(brief.current.title, '等待一个不在看板里的任务');
  assert.equal(brief.next[0].taskId, 'T9');
  assert.equal(brief.next[0].stateLabel, '等待 T8');
});

test('eta boundaries: too early, no completed tasks, too long, paused', () => {
  const early = buildBrief(baseRun({ updatedAt: T0 + 10000 }));
  assert.equal(early.eta.kind, 'none');
  assert.match(early.eta.reason, /刚开始运行/);
  const zero = buildBrief(baseRun({ progress: { known: true, basis: 'team-tasks', completed: 0, total: 5, fraction: 0 } }));
  assert.equal(zero.eta.kind, 'none');
  assert.match(zero.eta.reason, /尚无已完成任务/);
  const long = buildBrief(baseRun({ updatedAt: T0 + 3600000, progress: { known: true, basis: 'team-tasks', completed: 1, total: 20, fraction: 0.05 } }));
  assert.equal(long.eta.kind, 'none');
  assert.match(long.eta.reason, /过长/);
  const unknown = buildBrief(baseRun({ progress: { known: false, basis: 'none' }, tasks: [] }));
  assert.equal(unknown.eta.kind, 'none');
  assert.match(unknown.eta.reason, /未记录任务清单/);
  const derived = buildBrief(baseRun({ progress: { known: false, basis: 'none' } }));
  assert.equal(derived.progress.known, true);
  assert.equal(derived.progress.fraction, 2 / 5);
  assert.equal(derived.eta.kind, 'rough');
  const notRunning = buildBrief(baseRun({ status: 'unknown' }));
  assert.equal(notRunning.eta.kind, 'none');
});

test('empty run and null run do not throw', () => {
  const brief = buildBrief(null, T0);
  assert.equal(brief.state, 'idle');
  assert.equal(brief.board.total, 0);
  assert.equal(brief.progress.known, false);
  assert.equal(brief.goal.source, '会话标题');
  assert.deepEqual(brief.next, []);
});

test('cleanText and humanDuration', () => {
  assert.equal(cleanText('  a \n\t b  '), 'a b');
  assert.equal(cleanText('abcdef', 4), 'abc…');
  assert.equal(cleanText('short', 10), 'short');
  assert.equal(cleanText(undefined), '');
  assert.equal(humanDuration(45000), '45 秒');
  assert.equal(humanDuration(60000), '1 分钟');
  assert.equal(humanDuration(90000), '2 分钟');
  assert.equal(humanDuration(3600000), '1 小时');
  assert.equal(humanDuration(5400000), '1 小时 30 分钟');
  assert.equal(humanDuration(-1), '—');
  assert.equal(humanDuration(NaN), '—');
});

test('flow: team tasks build a layered DAG with root and blocker arrows', () => {
  const board = buildBoard(baseRun());
  const flow = buildFlow(board);
  assert.equal(flow.mode, 'dag');
  assert.equal(flow.hasCycle, false);
  assert.equal(flow.hiddenCount, 0);
  assert.equal(flow.nodes.length, 5);
  const byTask = new Map(flow.nodes.map((n) => [n.taskId, n]));
  assert.deepEqual([...byTask.keys()].sort(), ['T1', 'T2', 'T3', 'T4', 'T5']);
  assert.equal(byTask.get('T1').layer, 0);
  assert.equal(byTask.get('T2').layer, 0);
  assert.equal(byTask.get('T3').layer, 0);
  assert.equal(byTask.get('T4').layer, 0);
  assert.equal(byTask.get('T5').layer, 1);
  assert.equal(byTask.get('T1').tone, 'done');
  assert.equal(byTask.get('T3').tone, 'doing');
  assert.equal(byTask.get('T4').tone, 'doing');
  assert.equal(byTask.get('T5').tone, 'todo');
  assert.equal(byTask.get('T5').blocked, true);
  assert.deepEqual(byTask.get('T5').waitingOn, ['T3', 'T4']);
  assert.equal(byTask.get('T3').x, FLOW_GEOM.PAD + FLOW_GEOM.ROOT_W + FLOW_GEOM.GAP_X);
  assert.equal(byTask.get('T5').x, byTask.get('T3').x + FLOW_GEOM.NODE_W + FLOW_GEOM.GAP_X);
  assert.equal(byTask.get('T4').y, byTask.get('T3').y + FLOW_GEOM.NODE_H + FLOW_GEOM.GAP_Y);
  assert.equal(byTask.get('T5').y, byTask.get('T1').y);
  assert.deepEqual(flow.columns.map((c) => c.label), ['无前置依赖', '第 2 层']);
  const edgeKeys = flow.edges.map((e) => e.from + '>' + e.to).sort();
  assert.deepEqual(edgeKeys, ['__root__>team:t:T1', '__root__>team:t:T2', '__root__>team:t:T3', '__root__>team:t:T4', 'team:t:T3>team:t:T5', 'team:t:T4>team:t:T5']);
  const fromT3 = flow.edges.find((e) => e.from === 'team:t:T3' && e.to === 'team:t:T5');
  assert.equal(fromT3.tone, 'doing');
  const rootEdge = flow.edges.find((e) => e.to === 'team:t:T1');
  assert.equal(rootEdge.tone, 'root');
  assert.equal(flow.width, FLOW_GEOM.PAD * 2 + FLOW_GEOM.ROOT_W + FLOW_GEOM.GAP_X + 2 * FLOW_GEOM.NODE_W + FLOW_GEOM.GAP_X);
  assert.equal(flow.height, FLOW_GEOM.PAD * 2 + FLOW_GEOM.LABEL + 4 * FLOW_GEOM.NODE_H + 3 * FLOW_GEOM.GAP_Y);
  const rowsH = 4 * FLOW_GEOM.NODE_H + 3 * FLOW_GEOM.GAP_Y;
  assert.equal(flow.root.y, FLOW_GEOM.PAD + FLOW_GEOM.LABEL + Math.round((rowsH - FLOW_GEOM.ROOT_H) / 2));
  assert.ok(flow.root.x + flow.root.width < byTask.get('T1').x);
  assert.ok(flow.root.y + flow.root.height <= flow.height);
  assert.ok(byTask.get('T5').x + byTask.get('T5').width <= flow.width);
  assert.ok(byTask.get('T4').y + byTask.get('T4').height <= flow.height);
});

test('flow: empty and null boards return null', () => {
  assert.equal(buildFlow(null), null);
  assert.equal(buildFlow({}), null);
  assert.equal(buildFlow(buildBoard({ tasks: [], agents: [] })), null);
});

test('flow: blocker keys outside the board fall back to a root arrow', () => {
  const run = baseRun({ tasks: [team('team:t:T9', 'T9', '等待缺失任务', 'pending', { blockedBy: ['T8'], blockedByKeys: ['team:t:T8'] })] });
  const flow = buildFlow(buildBoard(run));
  assert.equal(flow.nodes.length, 1);
  assert.equal(flow.nodes[0].layer, 0);
  assert.deepEqual(flow.edges, [{ from: '__root__', to: 'team:t:T9', tone: 'root' }]);
  assert.equal(flow.nodes[0].tone, 'todo');
});

test('flow: self and circular blockers terminate with hasCycle true', () => {
  const run = baseRun({ tasks: [
    team('team:t:A', 'A', '任务 A', 'pending', { blockedBy: ['B'], blockedByKeys: ['team:t:B'] }),
    team('team:t:B', 'B', '任务 B', 'pending', { blockedBy: ['A'], blockedByKeys: ['team:t:A'] }),
    team('team:t:C', 'C', '任务 C', 'in_progress', { blockedBy: ['C'], blockedByKeys: ['team:t:C'] }),
  ] });
  const flow = buildFlow(buildBoard(run));
  assert.equal(flow.mode, 'dag');
  assert.equal(flow.hasCycle, true);
  assert.equal(flow.nodes.length, 3);
  assert.equal(flow.nodes.some((n) => n.taskId === 'C' && n.layer === 0), true);
  assert.equal(flow.columns.length, 3);
});

test('flow: root todos (no team tasks) become a capped star with one node per todo', () => {
  const todos = [];
  for (let i = 0; i < 15; i++) todos.push({ id: 'todo:lead:' + i, kind: 'todo', subject: '待办 ' + i, description: '', status: i < 3 ? 'completed' : i < 6 ? 'in_progress' : 'pending', ownerAgentId: 'lead', ownerName: '主代理' });
  const flow = buildFlow(buildBoard(baseRun({ tasks: todos })));
  assert.equal(flow.mode, 'star');
  assert.equal(flow.hiddenCount, 3);
  assert.equal(flow.nodes.length, FLOW_GEOM.STAR_LIMIT);
  assert.equal(flow.nodes[0].key, 'todo:lead:0');
  assert.equal(flow.nodes[0].taskId, null);
  assert.equal(flow.nodes[0].tone, 'done');
  assert.equal(flow.nodes[1].tone, 'done');
  assert.equal(flow.nodes[3].tone, 'doing');
  assert.equal(flow.nodes[6].tone, 'todo');
  assert.equal(flow.columns.length, 1);
  assert.equal(flow.columns[0].label, '任务');
  assert.equal(new Set(flow.nodes.map((n) => n.x)).size, 1);
  assert.equal(flow.edges.length, FLOW_GEOM.STAR_LIMIT);
  assert.equal(flow.edges.every((e) => e.from === '__root__' && e.tone === 'root'), true);
  assert.equal(flow.height, FLOW_GEOM.PAD * 2 + FLOW_GEOM.LABEL + FLOW_GEOM.STAR_LIMIT * FLOW_GEOM.NODE_H + (FLOW_GEOM.STAR_LIMIT - 1) * FLOW_GEOM.GAP_Y);
  assert.equal(flow.width, FLOW_GEOM.PAD * 2 + FLOW_GEOM.ROOT_W + FLOW_GEOM.GAP_X + FLOW_GEOM.NODE_W);
});

test('right column: active agent summary counts statuses', () => {
  const run = baseRun({
    agents: [
      { id: 'lead', displayName: '主代理', role: 'lead', root: true, status: 'running' },
      { id: 'builder', displayName: '核心实现', role: 'subagent', status: 'completed' },
      { id: 'style', displayName: '界面设计', role: 'subagent', status: 'waiting_approval' },
      { id: 'research', displayName: '资料调研', role: 'subagent', status: 'idle' },
      { id: 'docs', displayName: '文档', role: 'subagent', status: 'unknown' },
      { id: 'verify', displayName: '验证测试', role: 'subagent', status: 'failed' },
    ],
  });
  const summary = buildAgentsSummary(run);
  assert.equal(summary.total, 6);
  assert.equal(summary.active, 2);
  assert.equal(summary.counts.running, 1);
  assert.equal(summary.counts.waiting_approval, 1);
  assert.equal(summary.counts.completed, 1);
  assert.equal(summary.counts.idle, 1);
  assert.equal(summary.counts.unknown, 1);
  assert.equal(summary.counts.failed, 1);
  assert.equal(summary.items[0].active, true);
  assert.equal(summary.items[1].active, false);
  assert.equal(summary.items[2].statusLabel, '等待审批');
  assert.equal(summary.items[4].statusLabel, '未知');
  assert.equal(summary.items[5].tone, 'danger');
  assert.deepEqual(buildAgentsSummary({}), { total: 0, active: 0, counts: { running: 0, waiting_approval: 0, completed: 0, idle: 0, failed: 0, unknown: 0, other: 0 }, items: [] });
});

test('right column: events map timeline entries, newest first, with tones and agent names', () => {
  const run = baseRun({
    timeline: [
      { id: 't1', at: T0, type: 'tool/call', agentId: 'lead', title: '调用 win_bash', detail: 'node scripts/install-profile.mjs' },
      { id: 't2', at: T0 + 1000, type: 'tool/result', agentId: 'builder', title: '工具返回：win_bash', detail: '失败' },
      { id: 't3', at: T0 + 2000, type: 'approval/asked', agentId: 'style', title: '请求审批：win_bash', detail: '安装插件' },
      { id: 't4', at: T0 + 3000, type: 'team/task', agentId: 'builder', title: '任务更新：T3', detail: '状态：已完成', taskStatus: 'completed' },
      { id: 't5', at: T0 + 4000, type: 'turn/end', agentId: 'verify', title: '回合 1 结束：错误', detail: 'boom', turnKind: 'error' },
      { id: 't6', at: T0 + 5000, type: 'agent.spawn', agentId: 'ghost', title: '派生代理：Research' },
    ],
  });
  const events = buildEvents(run);
  assert.equal(events.total, 6);
  assert.deepEqual(events.items.map((e) => e.key), ['t6', 't5', 't4', 't3', 't2', 't1']);
  const byKey = new Map(events.items.map((e) => [e.key, e]));
  assert.equal(byKey.get('t1').agent, '主代理');
  assert.equal(byKey.get('t1').agentTone, 'lead');
  assert.equal(byKey.get('t1').tone, 'doing');
  assert.match(byKey.get('t1').text, /调用 win_bash · node scripts/);
  assert.equal(byKey.get('t1').time, formatClockForTest(T0));
  assert.equal(byKey.get('t2').tone, 'danger');
  assert.equal(byKey.get('t2').agentTone, 'c2');
  assert.equal(byKey.get('t3').tone, 'warn');
  assert.equal(byKey.get('t4').tone, 'done');
  assert.equal(byKey.get('t5').tone, 'danger');
  assert.equal(byKey.get('t6').agent, '代理');
  assert.equal(byKey.get('t6').agentTone, 'c1');
  assert.equal(byKey.get('t6').tone, 'indigo');
  const capped = buildEvents(run, 2);
  assert.equal(capped.total, 6);
  assert.deepEqual(capped.items.map((e) => e.key), ['t6', 't5']);
  assert.deepEqual(buildEvents(null), { total: 0, items: [] });
});

function formatClockForTest(ts) {
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, '0');
  return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}

test('right column: deliverables summarize files, diff totals and root summary', () => {
  const board = buildBoard(baseRun());
  const run = baseRun({
    status: 'completed',
    files: [
      { id: 'lead:src/a.js', path: 'src\\a.js', display: 'src/a.js', added: 12, deleted: 3, agentId: 'lead', at: T0 + 3000, diffAvailable: true },
      { id: 'builder:README.md', path: 'README.md', added: 5, deleted: 0, agentId: 'builder', at: T0 + 5000 },
      { id: 'builder:docs/b.md', path: 'docs/b.md', added: 8, deleted: 2, agentId: 'builder', at: T0 + 4000 },
    ],
    messages: [
      { role: 'user', at: T0, agentId: 'lead', text: '实现插件' },
      { role: 'assistant', at: T0 + 1000, agentId: 'builder', text: '子代理完成实现' },
      { role: 'assistant', at: T0 + 2000, agentId: 'lead', text: '全部完成，已交付插件。' },
    ],
  });
  const d = buildDeliverables(run, board);
  assert.equal(d.completed, true);
  assert.equal(d.fileCount, 3);
  assert.equal(d.added, 25);
  assert.equal(d.deleted, 5);
  assert.deepEqual(d.files.map((f) => f.base), ['README.md', 'b.md', 'a.js']);
  assert.equal(d.files[0].agent, '核心实现');
  assert.equal(d.files[2].agent, '主代理');
  assert.equal(d.files[1].agent, '核心实现');
  assert.equal(d.files[2].display, 'src/a.js');
  assert.equal(d.summary, '全部完成，已交付插件。');
  assert.equal(d.summaryBy, '主代理');
  assert.equal(d.summaryAt, T0 + 2000);
  assert.equal(d.doneTasks, 2);
  assert.equal(d.totalTasks, 5);
  const onlySub = buildDeliverables(baseRun({ messages: [{ role: 'assistant', at: T0, agentId: 'builder', text: '子代理说明' }] }), board);
  assert.equal(onlySub.summary, '子代理说明');
  assert.equal(onlySub.summaryBy, '核心实现');
  const empty = buildDeliverables(null, buildBoard(null));
  assert.equal(empty.fileCount, 0);
  assert.equal(empty.summary, '');
  assert.equal(empty.completed, false);
  assert.equal(empty.totalTasks, 0);
});
