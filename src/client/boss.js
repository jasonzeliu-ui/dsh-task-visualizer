import { formatClock, statusMeta } from './format.js';

const DONE_STATUSES = new Set(['completed', 'succeeded']);
const DOING_STATUSES = new Set(['in_progress', 'running']);
const SEVERITY_RANK = { danger: 0, warn: 1, info: 2 };
const STALE_MS = 10 * 60 * 1000;
const MAX_REMAINING_MS = 12 * 60 * 60 * 1000;
const MIN_ELAPSED_MS = 15000;

export function cleanText(text, max = 160) {
  if (typeof text !== 'string') return '';
  const flat = text.replace(/\s+/g, ' ').trim();
  if (!max || flat.length <= max) return flat;
  return flat.slice(0, Math.max(0, max - 1)) + '…';
}

export function humanDuration(ms) {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return '—';
  if (ms < 60000) return Math.max(1, Math.round(ms / 1000)) + ' 秒';
  if (ms < 3600000) return Math.max(1, Math.round(ms / 60000)) + ' 分钟';
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.round((ms % 3600000) / 60000);
  if (minutes === 60) return (hours + 1) + ' 小时';
  return hours + ' 小时' + (minutes > 0 ? ' ' + minutes + ' 分钟' : '');
}

function naturalCompare(a, b) {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return String(a).localeCompare(String(b), 'zh-CN', { numeric: true, sensitivity: 'base' });
}

export function blockerList(card) {
  if (!card) return [];
  const list = [];
  for (const item of card.waitingOn || []) if (item && !list.includes(item)) list.push(item);
  for (const item of card.missingBlockers || []) if (item && !list.includes(item)) list.push(item);
  return list;
}

export function blockerLabel(card) {
  return blockerList(card).join('、');
}

export function buildBoard(run) {
  const all = Array.isArray(run && run.tasks) ? run.tasks.filter(Boolean) : [];
  const teamAll = all.filter((t) => t.kind === 'team');
  const activeTeam = teamAll.filter((t) => t.status !== 'deleted');
  const useTeam = activeTeam.length > 0;
  const raw = useTeam ? activeTeam : all.filter((t) => t.kind === 'todo');
  const deletedCount = teamAll.filter((t) => t.status === 'deleted').length;
  const agents = Array.isArray(run && run.agents) ? run.agents : [];
  const agentById = new Map(agents.map((a) => [a.id, a]));
  const todoByAgent = new Map();
  if (useTeam) {
    for (const t of all) {
      if (t.kind !== 'todo' || !t.ownerAgentId) continue;
      const bucket = todoByAgent.get(t.ownerAgentId) || { done: 0, total: 0 };
      bucket.total += 1;
      if (DONE_STATUSES.has(t.status)) bucket.done += 1;
      todoByAgent.set(t.ownerAgentId, bucket);
    }
  }
  const rawById = new Map(raw.map((t) => [t.id, t]));
  const cards = raw.map((t, index) => {
    const waitingOn = [];
    for (const key of t.blockedByKeys || []) {
      const target = rawById.get(key);
      if (!target) continue;
      const targetFinished = DONE_STATUSES.has(target.status) || target.status === 'deleted';
      if (!targetFinished) {
        const label = String(target.taskId || target.id);
        if (!waitingOn.includes(label)) waitingOn.push(label);
      }
    }
    const missingBlockers = Array.isArray(t.unresolvedBlockers) ? t.unresolvedBlockers.map(String) : [];
    const ownerAgent = t.ownerAgentId ? agentById.get(t.ownerAgentId) : null;
    const owner = cleanText(t.ownerName || (ownerAgent && (ownerAgent.displayName || ownerAgent.label || ownerAgent.name)) || '未指派', 40);
    let agentProgress = null;
    if (useTeam && t.ownerAgentId) {
      const bucket = todoByAgent.get(t.ownerAgentId);
      if (bucket && bucket.total > 0) agentProgress = { done: bucket.done, total: bucket.total };
    }
    return {
      key: t.id,
      index,
      taskId: t.taskId || null,
      subject: cleanText(t.subject, 140) || '未命名任务',
      description: cleanText(t.description, 200),
      status: t.status,
      statusLabel: statusMeta(t.status).label,
      owner,
      ownerAgentId: t.ownerAgentId || null,
      waitingOn,
      missingBlockers,
      blocked: waitingOn.length > 0 || missingBlockers.length > 0,
      blockedBy: Array.isArray(t.blockedByKeys) ? t.blockedByKeys.map(String) : [],
      agentProgress,
    };
  });
  if (useTeam) cards.sort((a, b) => naturalCompare(a.taskId, b.taskId) || a.index - b.index);
  const doingSet = new Set();
  const doneSet = new Set();
  for (const c of cards) {
    if (DOING_STATUSES.has(c.status) || c.status === 'blocked') doingSet.add(c.key);
    else if (DONE_STATUSES.has(c.status)) doneSet.add(c.key);
  }
  const doing = cards.filter((c) => doingSet.has(c.key));
  const done = cards.filter((c) => doneSet.has(c.key));
  const todo = cards.filter((c) => !doingSet.has(c.key) && !doneSet.has(c.key));
  const byId = new Map(cards.map((c) => [c.key, c]));
  return { useTeam, deletedCount, total: cards.length, cards, doing, todo, done, byId };
}

export const FLOW_GEOM = {
  NODE_W: 224, NODE_H: 122, GAP_X: 52, GAP_Y: 16, PAD: 18, LABEL: 22,
  ROOT_W: 180, ROOT_H: 122, STAR_LIMIT: 12,
};

function flowTone(card) {
  if (DONE_STATUSES.has(card.status)) return 'done';
  if (DOING_STATUSES.has(card.status) || card.status === 'blocked') return 'doing';
  return 'todo';
}

function flowLayers(cards) {
  const byId = new Map(cards.map((c) => [c.key, c]));
  const depth = new Map();
  const visiting = new Set();
  let hasCycle = false;
  const depthOf = (key) => {
    if (depth.has(key)) return depth.get(key);
    if (visiting.has(key)) { hasCycle = true; return 0; }
    visiting.add(key);
    const card = byId.get(key);
    let d = 0;
    for (const dep of (card && card.blockedBy) || []) {
      if (!byId.has(dep) || dep === key) continue;
      d = Math.max(d, depthOf(dep) + 1);
    }
    visiting.delete(key);
    depth.set(key, d);
    return d;
  };
  for (const c of cards) depthOf(c.key);
  return { depth, hasCycle };
}

export function buildFlow(board) {
  const G = FLOW_GEOM;
  if (!board || !Array.isArray(board.cards) || board.cards.length === 0) return null;
  const dag = board.useTeam === true;
  const cards = board.cards;
  const depth = new Map(cards.map((c) => [c.key, 0]));
  let hasCycle = false;
  let hiddenCount = 0;
  let shown = cards;
  if (dag) {
    const r = flowLayers(cards);
    for (const [k, v] of r.depth) depth.set(k, v);
    hasCycle = r.hasCycle;
  } else if (cards.length > G.STAR_LIMIT) {
    shown = cards.slice(0, G.STAR_LIMIT);
    hiddenCount = cards.length - shown.length;
  }
  const nodeX = G.PAD + G.ROOT_W + G.GAP_X;
  const perLayer = new Map();
  let maxLayer = 0;
  for (const c of shown) {
    const d = dag ? (depth.get(c.key) || 0) : 0;
    maxLayer = Math.max(maxLayer, d);
    const list = perLayer.get(d) || [];
    list.push(c);
    perLayer.set(d, list);
  }
  let maxRows = 1;
  for (const list of perLayer.values()) maxRows = Math.max(maxRows, list.length);
  const top = G.PAD + G.LABEL;
  const rowsH = maxRows * G.NODE_H + (maxRows - 1) * G.GAP_Y;
  const root = {
    key: '__root__', isRoot: true,
    x: G.PAD, y: top + Math.max(0, Math.round((rowsH - G.ROOT_H) / 2)),
    width: G.ROOT_W, height: G.ROOT_H,
  };
  const nodes = [];
  const pos = new Map();
  const columns = [];
  for (let d = 0; d <= maxLayer; d++) {
    const list = perLayer.get(d) || [];
    const x = nodeX + d * (G.NODE_W + G.GAP_X);
    columns.push({ layer: d, x, label: dag ? (d === 0 ? '无前置依赖' : '第 ' + (d + 1) + ' 层') : '任务' });
    list.forEach((card, i) => {
      const tone = flowTone(card);
      const node = {
        key: card.key, taskId: card.taskId, subject: card.subject, owner: card.owner,
        tone, status: card.status, statusLabel: card.statusLabel,
        blocked: card.blocked, waitingOn: card.waitingOn, missingBlockers: card.missingBlockers,
        agentProgress: card.agentProgress, layer: d,
        x, y: top + i * (G.NODE_H + G.GAP_Y), width: G.NODE_W, height: G.NODE_H,
      };
      nodes.push(node);
      pos.set(card.key, { x: node.x, y: node.y, w: G.NODE_W, h: G.NODE_H, tone });
    });
  }
  const edges = [];
  for (const card of shown) {
    let deps = 0;
    if (dag) {
      for (const dep of card.blockedBy || []) {
        const from = pos.get(dep);
        if (!from || dep === card.key) continue;
        edges.push({ from: dep, to: card.key, tone: from.tone });
        deps += 1;
      }
    }
    if (deps === 0) edges.push({ from: '__root__', to: card.key, tone: 'root' });
  }
  const width = G.PAD * 2 + G.ROOT_W + G.GAP_X + (maxLayer + 1) * G.NODE_W + maxLayer * G.GAP_X;
  const height = G.PAD * 2 + G.LABEL + rowsH;
  return { mode: dag ? 'dag' : 'star', root, nodes, edges, columns, width, height, hiddenCount, hasCycle };
}

export function buildProgress(run, board) {
  const p = (run && run.progress) || {};
  if (p.known && Number.isFinite(p.fraction) && Number.isFinite(p.total) && p.total > 0) {
    const completed = Number.isFinite(p.completed) ? p.completed : 0;
    return {
      known: true,
      completed,
      total: p.total,
      fraction: Math.max(0, Math.min(1, p.fraction)),
      basis: p.basis || (board.useTeam ? 'team-tasks' : 'root-todos'),
    };
  }
  if (board.total > 0) {
    const completed = board.done.length;
    return {
      known: true,
      completed,
      total: board.total,
      fraction: completed / board.total,
      basis: board.useTeam ? 'team-tasks' : 'root-todos',
    };
  }
  return { known: false, completed: null, total: null, fraction: null, basis: 'none' };
}

export function estimateEta(run, progress) {
  if (progress.known && progress.fraction >= 1) return { kind: 'done' };
  if (run.status === 'completed' || run.status === 'succeeded') return { kind: 'closed' };
  if (!run.live) return { kind: 'history' };
  if (!progress.known) return { kind: 'none', reason: '未记录任务清单，无法估算完成时间' };
  if (run.status === 'waiting_approval') return { kind: 'paused', reason: '等待审批中，暂不估算完成时间' };
  if (run.status !== 'running' && run.status !== 'in_progress') return { kind: 'none', reason: '会话当前未在运行，不估算完成时间' };
  if (!(progress.fraction > 0)) return { kind: 'none', reason: '尚无已完成任务，暂时无法估算' };
  const created = run.createdAt;
  const updated = run.updatedAt;
  if (!Number.isFinite(created) || !Number.isFinite(updated) || updated <= created) {
    return { kind: 'none', reason: '运行时长不足，暂时无法估算' };
  }
  const elapsedMs = updated - created;
  if (elapsedMs < MIN_ELAPSED_MS) return { kind: 'none', reason: '刚开始运行，样本不足，暂不估算' };
  const remainingMs = elapsedMs * (1 - progress.fraction) / progress.fraction;
  if (!Number.isFinite(remainingMs) || remainingMs > MAX_REMAINING_MS) {
    return { kind: 'none', reason: '已用时长过长，线性估算不可靠' };
  }
  return { kind: 'rough', remainingMs, elapsedMs, etaAt: updated + remainingMs };
}

function findApprovalTool(run, approval) {
  const tools = Array.isArray(run.tools) ? run.tools : [];
  return tools.find((t) => t && (t.id === approval.toolKey || (approval.callId && t.callId === approval.callId && (!approval.agentId || t.agentId === approval.agentId)))) || null;
}

function agentDisplay(run, agentId) {
  const agents = Array.isArray(run.agents) ? run.agents : [];
  const agent = agents.find((a) => a.id === agentId);
  return agent ? (agent.displayName || agent.label || agent.name || '代理') : '代理';
}

function buildRisks(run, pendingApprovals, nowMs) {
  const risks = [];
  const status = run.status;
  const live = run.live === true;
  const ended = status === 'completed' || status === 'succeeded' || status === 'aborted' || status === 'cancelled';
  const active = live && !ended;
  const tools = Array.isArray(run.tools) ? run.tools : [];
  for (const a of pendingApprovals) {
    const tool = findApprovalTool(run, a);
    const toolName = a.toolName || (tool && tool.name) || '操作';
    const detail = cleanText(a.reasonPreview, 120) || (tool ? cleanText(tool.summary, 120) : '');
    risks.push({
      key: 'approval:' + (a.id || a.toolKey || risks.length),
      severity: 'warn',
      kind: 'approval',
      title: '等待审批：' + toolName,
      detail,
      response: '等待授权；决定后继续执行',
    });
  }
  if (status === 'failed' || status === 'error') {
    const lastError = (Array.isArray(run.errors) ? run.errors : []).slice().sort((x, y) => (y.at || 0) - (x.at || 0))[0];
    risks.push({
      key: 'run-failed',
      severity: 'danger',
      kind: 'failed',
      title: '会话执行失败',
      detail: lastError ? cleanText(lastError.message || lastError.title, 120) : '未记录具体错误信息',
      response: '需要人工检查错误并决定是否重新发起',
    });
  }
  if (active && status !== 'waiting_approval') {
    const errors = (Array.isArray(run.errors) ? run.errors : []).slice().sort((a, b) => (b.at || 0) - (a.at || 0));
    const seen = new Set();
    for (const e of errors) {
      const key = e.toolKey || (String(e.at) + ':' + String(e.title));
      if (seen.has(key)) continue;
      seen.add(key);
      if (seen.size > 3) break;
      const recovered = tools.some((t) => t && t.agentId === e.agentId && Number.isFinite(t.startedAt) && Number.isFinite(e.at) && t.startedAt > e.at && DONE_STATUSES.has(t.status));
      risks.push({
        key: 'error:' + key,
        severity: e.kind === 'turn' ? 'danger' : 'warn',
        kind: 'error',
        title: cleanText(e.title || '执行错误', 60),
        detail: cleanText(e.message || '', 120),
        response: recovered ? '代理已继续后续步骤，关注是否复发' : '已记录失败；观察代理是否重试或改道，持续失败需人工介入',
      });
    }
  }
  if (live && !run.preview && status === 'running' && Number.isFinite(run.updatedAt)) {
    const idle = nowMs - run.updatedAt;
    if (idle > STALE_MS) {
      risks.push({
        key: 'stale',
        severity: 'warn',
        kind: 'stale',
        title: '已 ' + humanDuration(idle) + '没有新进展',
        detail: '会话仍标记为运行中',
        response: '可能正在做长耗时操作，也可能已停滞；可到技术详情核实',
      });
    }
  }
  if (live && (Array.isArray(run.gaps) ? run.gaps.length : 0) > 0) {
    risks.push({
      key: 'gaps',
      severity: 'info',
      kind: 'gap',
      title: '有 ' + run.gaps.length + ' 处观测缺口',
      detail: '部分事件未被记录，结论可能不完整',
      response: '以现有证据为准，避免据此做精确判断',
    });
  }
  return risks.sort((a, b) => (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9));
}

function buildAsks(run, pendingApprovals, state) {
  const asks = [];
  for (const a of pendingApprovals) {
    const tool = findApprovalTool(run, a);
    const toolName = a.toolName || (tool && tool.name) || '操作';
    const summary = tool ? cleanText(tool.summary, 100) : '';
    const reason = cleanText(a.reasonPreview, 140);
    const detail = reason || summary || '需要授权后才能继续执行。';
    const asked = Number.isFinite(a.askedAt) ? formatClock(a.askedAt, true) : '';
    const who = a.agentId ? agentDisplay(run, a.agentId) : '代理';
    asks.push({
      key: 'approval:' + (a.id || a.toolKey || asks.length),
      kind: 'approval',
      title: '请审批：' + toolName,
      detail,
      hint: summary && summary !== detail ? '操作：' + summary : '',
      meta: who + (asked ? ' · 发起于 ' + asked : ''),
      actionHint: '请到 DeepSeek Harness 的审批入口处理；本看板只读。',
    });
  }
  if (state === 'failed') {
    const lastError = (Array.isArray(run.errors) ? run.errors : []).slice().sort((x, y) => (y.at || 0) - (x.at || 0))[0];
    asks.push({
      key: 'failed',
      kind: 'failed',
      title: '会话执行失败，需要你决定下一步',
      detail: lastError ? cleanText(lastError.message || lastError.title, 140) : '未记录具体错误信息。',
      hint: '',
      meta: '',
      actionHint: '请在 DeepSeek Harness 中查看错误并决定是否重新发起。',
    });
  }
  return asks;
}

function buildNext(board) {
  const items = [];
  const push = (card, state, stateLabel) => items.push({
    key: card.key,
    taskId: card.taskId,
    subject: card.subject,
    owner: card.owner,
    state,
    stateLabel,
  });
  for (const c of board.doing) push(c, 'doing', '进行中');
  for (const c of board.todo) if (!c.blocked) push(c, 'ready', '可开始');
  for (const c of board.todo) if (c.blocked) push(c, 'blocked', '等待 ' + blockerLabel(c));
  return items;
}

export function buildBrief(run, nowMs) {
  const now = Number.isFinite(nowMs) ? nowMs : Date.now();
  const safeRun = run || {};
  const board = buildBoard(safeRun);
  const progress = buildProgress(safeRun, board);
  const eta = estimateEta(safeRun, progress);
  const approvals = Array.isArray(safeRun.approvals) ? safeRun.approvals : [];
  const pendingApprovals = approvals.filter((a) => a && a.outcome == null);
  const status = safeRun.status;
  const completedStatus = status === 'completed' || status === 'succeeded';
  const failedStatus = status === 'failed' || status === 'error';
  const waiting = status === 'waiting_approval' || pendingApprovals.length > 0;
  const allTasksDone = progress.known && progress.fraction >= 1 && board.doing.length === 0;
  let state;
  if (failedStatus) state = 'failed';
  else if (waiting) state = 'approval';
  else if (completedStatus || (allTasksDone && status !== 'running' && status !== 'in_progress')) state = 'done';
  else if (status === 'running' || status === 'in_progress' || board.doing.length > 0) state = 'working';
  else state = 'idle';

  const primaryDoing = board.doing[0] || null;
  const primaryTodo = board.todo[0] || null;
  const pendingApproval = pendingApprovals[0] || null;
  const approvalTool = pendingApproval ? findApprovalTool(safeRun, pendingApproval) : null;
  const approvalName = pendingApproval ? (pendingApproval.toolName || (approvalTool && approvalTool.name) || '操作') : '';
  let prefix = '';
  let title = '';
  let description = '';
  if (state === 'failed') {
    prefix = '执行失败';
    title = safeRun.title || '会话执行失败';
  } else if (state === 'approval') {
    if (primaryDoing) { prefix = '我正在做'; title = primaryDoing.subject; description = primaryDoing.description; }
    else { prefix = '当前状态'; title = '等待审批：' + approvalName; description = approvalTool ? cleanText(approvalTool.summary, 140) : ''; }
  } else if (state === 'done') {
    prefix = '已完成';
    title = safeRun.title || '会话已完成';
  } else if (state === 'working') {
    if (primaryDoing) { prefix = '我正在做'; title = primaryDoing.subject; description = primaryDoing.description; }
    else if (primaryTodo) { prefix = '准备开始'; title = primaryTodo.subject; description = primaryTodo.description; }
    else { prefix = '正在处理'; title = safeRun.title || '未命名会话'; }
  } else {
    prefix = safeRun.live ? '当前' : '历史会话';
    title = safeRun.title || '未命名会话';
  }

  const messages = Array.isArray(safeRun.messages) ? safeRun.messages : [];
  const userTexts = messages.filter((m) => m && m.role === 'user').map((m) => cleanText(m.text, 0)).filter(Boolean);
  const latestUser = userTexts[userTexts.length - 1] || '';
  const firstUser = userTexts[0] || '';
  let goalText = '';
  let goalSource = '';
  if (latestUser && latestUser.length >= 6) { goalText = latestUser; goalSource = '来自你最近的指令'; }
  else if (firstUser) { goalText = firstUser; goalSource = '来自你最早的指令'; }
  else if (primaryDoing && primaryDoing.description) { goalText = primaryDoing.description; goalSource = '当前任务说明'; }
  else if (primaryTodo && primaryTodo.description) { goalText = primaryTodo.description; goalSource = '待办任务说明'; }
  else { goalText = safeRun.title || '—'; goalSource = '会话标题'; }
  goalText = cleanText(goalText, 150);

  const risks = buildRisks(safeRun, pendingApprovals, now);
  const asks = buildAsks(safeRun, pendingApprovals, state);
  const next = buildNext(board);

  return {
    state,
    current: {
      prefix,
      title,
      description,
      parallelCount: board.doing.length,
      pendingApprovals: pendingApprovals.length,
    },
    goal: { text: goalText, source: goalSource },
    progress,
    eta,
    risks,
    asks,
    next,
    board,
  };
}
// ---- right column projections: active agents, live events, deliverables ----

const EVENT_WINDOW = 24;
const EVENT_TONES = {
  'tool/call': 'doing', 'tool/result': 'done', 'turn/start': 'doing', 'turn/end': 'done',
  'approval/asked': 'warn', 'approval/decided': 'done', 'agent.spawn': 'indigo',
  'workspace/changes': 'teal', 'team/task': 'doing', 'job/registered': 'doing', 'job/settled': 'done',
};

export function buildAgentsSummary(run) {
  const list = Array.isArray(run && run.agents) ? run.agents.filter(Boolean) : [];
  const counts = { running: 0, waiting_approval: 0, completed: 0, idle: 0, failed: 0, unknown: 0, other: 0 };
  const items = list.map((a, i) => {
    const status = a.status || 'unknown';
    const meta = statusMeta(status);
    if (status === 'running') counts.running += 1;
    else if (status === 'waiting_approval') counts.waiting_approval += 1;
    else if (DONE_STATUSES.has(status)) counts.completed += 1;
    else if (status === 'idle') counts.idle += 1;
    else if (status === 'failed' || status === 'error') counts.failed += 1;
    else if (!a.status || status === 'unknown') counts.unknown += 1;
    else counts.other += 1;
    return {
      id: a.id || '',
      name: a.displayName || a.label || a.name || '代理',
      role: a.role || (a.root || i === 0 ? 'lead' : 'subagent'),
      status,
      statusLabel: meta.label,
      tone: meta.tone,
      active: status === 'running' || status === 'waiting_approval',
    };
  });
  return { total: items.length, active: counts.running + counts.waiting_approval, counts, items };
}

function eventTone(e) {
  const t = e.type || '';
  if (t === 'tool/result') return e.detail === '失败' ? 'danger' : 'done';
  if (t === 'turn/end') {
    if (e.turnKind === 'completed') return 'done';
    if (e.turnKind === 'error' || e.turnKind === 'max-tokens') return 'danger';
    return 'muted';
  }
  if (t === 'approval/decided') return e.outcome === 'rejected' ? 'danger' : 'done';
  if (t === 'team/task') {
    if (e.taskStatus === 'completed') return 'done';
    if (e.taskStatus === 'in_progress') return 'doing';
    if (e.taskStatus === 'pending') return 'todo';
    return 'muted';
  }
  return EVENT_TONES[t] || 'neutral';
}

export function buildEvents(run, max = EVENT_WINDOW) {
  const list = Array.isArray(run && run.timeline) ? run.timeline : [];
  const agents = Array.isArray(run && run.agents) ? run.agents : [];
  const byId = new Map();
  agents.forEach((a, i) => {
    if (a && a.id) byId.set(a.id, {
      name: a.displayName || a.label || a.name || '代理',
      role: a.role || (a.root || i === 0 ? 'lead' : 'subagent'),
      index: i,
    });
  });
  const out = [];
  list.forEach((e, i) => {
    if (!e || typeof e !== 'object') return;
    const who = byId.get(e.agentId) || { name: '代理', role: 'subagent', index: -1 };
    const title = cleanText(e.title || e.type || '事件', 90);
    const detail = cleanText(e.detail || '', 100);
    const at = Number.isFinite(e.at) ? e.at : null;
    out.push({
      key: e.id || ('ev' + i),
      at,
      time: at != null ? formatClock(at, false) : '—',
      type: e.type || '',
      tone: eventTone(e),
      agentId: e.agentId || '',
      agent: who.name,
      agentRole: who.role,
      agentTone: who.role === 'lead' ? 'lead' : 'c' + (((who.index < 0 ? 0 : who.index) % 5) + 1),
      title,
      detail,
      text: detail ? cleanText(title + ' · ' + detail, 160) : title,
    });
  });
  out.sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
  const cap = Number.isFinite(max) && max > 0 ? Math.floor(max) : EVENT_WINDOW;
  const items = out.slice(Math.max(0, out.length - cap)).reverse();
  return { total: out.length, items };
}

function baseName(path) {
  const parts = String(path || '').replace(/\\/g, '/').split('/');
  return parts[parts.length - 1] || String(path || '');
}

export function buildDeliverables(run, board) {
  const agents = Array.isArray(run && run.agents) ? run.agents : [];
  const byId = new Map();
  agents.forEach((a) => { if (a && a.id) byId.set(a.id, a.displayName || a.label || a.name || '代理'); });
  const filesRaw = Array.isArray(run && run.files) ? run.files.filter((f) => f && typeof f.path === 'string') : [];
  const files = filesRaw.map((f, i) => ({
    key: f.id || (f.path + ':' + i),
    path: f.path,
    display: f.display || f.path,
    base: baseName(f.path),
    added: Number.isFinite(f.added) ? f.added : 0,
    deleted: Number.isFinite(f.deleted) ? f.deleted : 0,
    binary: Boolean(f.binary),
    agentId: f.agentId || '',
    agent: byId.get(f.agentId) || '代理',
    diffAvailable: f.diffAvailable !== false,
    at: Number.isFinite(f.at) ? f.at : null,
  }));
  files.sort((a, b) => (b.at ?? 0) - (a.at ?? 0) || a.path.localeCompare(b.path));
  const added = files.reduce((s, f) => s + f.added, 0);
  const deleted = files.reduce((s, f) => s + f.deleted, 0);
  const messages = Array.isArray(run && run.messages) ? run.messages : [];
  const root = agents.find((a) => a && a.root) || agents[0] || null;
  const assistant = messages.filter((m) => m && m.role === 'assistant' && typeof m.text === 'string' && m.text.trim());
  let summaryMsg = null;
  for (let i = assistant.length - 1; i >= 0; i--) {
    if (!root || assistant[i].agentId === root.id) { summaryMsg = assistant[i]; break; }
  }
  if (!summaryMsg && assistant.length) summaryMsg = assistant[assistant.length - 1];
  return {
    completed: DONE_STATUSES.has(run && run.status),
    files,
    fileCount: files.length,
    added,
    deleted,
    summary: summaryMsg ? cleanText(summaryMsg.text, 240) : '',
    summaryBy: summaryMsg ? (byId.get(summaryMsg.agentId) || '代理') : '',
    summaryAt: summaryMsg && Number.isFinite(summaryMsg.at) ? summaryMsg.at : null,
    doneTasks: board ? board.done.length : 0,
    totalTasks: board ? board.total : 0,
  };
}
