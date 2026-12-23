import {
  normalizeId,
  shortId,
  safeText,
  truncate,
  redactSecrets,
  parseToolArguments,
  listArguments,
  extractText,
  extractFileHints,
  summarizeToolArguments,
  emptyTokens,
  addUsage,
  nonNegativeNumber,
  oneLine,
  finiteNumber,
} from './util.js';
import { publicLimits } from './limits.js';

export const SCHEMA_VERSION = 1;

const VALID_TODO_STATUS = new Set(['pending', 'in_progress', 'completed']);
const VALID_TASK_STATUS = new Set(['pending', 'in_progress', 'completed', 'deleted']);

export function statusForTurnEnd(kind) {
  switch (kind) {
    case 'completed': return 'completed';
    case 'aborted': return 'aborted';
    case 'blocked': return 'blocked';
    case 'error': return 'failed';
    case 'max-tokens': return 'failed';
    default: return 'unknown';
  }
}

export function normalizeJobStatus(raw) {
  const s = String(raw == null ? '' : typeof raw === 'object' ? (raw.kind || raw.status || '') : raw).toLowerCase();
  if (!s) return 'unknown';
  if (/fail|error|reject/.test(s)) return 'failed';
  if (/cancel|abort|kill|stop/.test(s)) return 'cancelled';
  if (/complete|success|done|settle|finish|ok/.test(s)) return 'completed';
  if (/run|pending|queue|progress|start/.test(s)) return 'running';
  return 'unknown';
}

function mapApprovalOutcome(outcome) {
  switch (outcome) {
    case 'allowed-once':
    case 'allowed': return 'completed';
    case 'rejected': return 'rejected';
    case 'cancelled': return 'cancelled';
    case 'unavailable': return 'unavailable';
    default: return 'unknown';
  }
}

export function createRunState(options = {}) {
  const limits = options.limits;
  const rootKey = normalizeId(options.rootKey || options.runId || '');
  return {
    runId: options.runId || rootKey,
    rootKey,
    live: Boolean(options.live),
    preview: Boolean(options.preview),
    limits,
    title: null,
    titleSource: null,
    titleAt: null,
    cwd: null,
    createdAt: options.createdAt ?? null,
    updatedAt: 0,
    firstUserText: null,
    agents: new Map(),
    tasks: new Map(),
    tools: new Map(),
    toolOrder: [],
    toolCallIndex: new Map(),
    jobs: new Map(),
    approvals: new Map(),
    spans: [],
    spanByKey: new Map(),
    timeline: [],
    timelineSeq: 0,
    messages: [],
    messageSeq: 0,
    errors: [],
    files: new Map(),
    fileHints: new Map(),
    workspaceEvents: [],
    gaps: [],
    gapKeys: new Set(),
    usage: emptyTokens(),
    activeTurnKeyByAgent: new Map(),
    turnKeyByNumber: new Map(),
    rootTurn: { active: false, turn: null, lastKind: null, lastAt: null },
    truncation: {
      eventsDropped: 0,
      timelineDropped: 0,
      messagesDropped: 0,
      errorsDropped: 0,
      toolsDropped: 0,
      spansDropped: 0,
      filesDropped: 0,
      hintsDropped: 0,
      workspaceEventsDropped: 0,
      tasksDropped: 0,
    },
    rawStats: {
      eventsApplied: 0,
      eventsIgnored: 0,
      userMessages: 0,
      assistantMessages: 0,
      toolCalls: 0,
      toolResults: 0,
      approvalsAsked: 0,
      approvalsDecided: 0,
      jobsRegistered: 0,
      jobsSettled: 0,
      teamTaskEvents: 0,
      todoWrites: 0,
      workspaceChangeEvents: 0,
    },
  };
}

export function ensureAgent(state, id, info = {}) {
  const key = normalizeId(id);
  let agent = state.agents.get(key);
  if (agent) {
    if (info.sessionId && (!agent.sessionId || agent.sessionId === key)) agent.sessionId = info.sessionId;
    return agent;
  }
  const isRoot = key === state.rootKey || Boolean(info.root);
  agent = {
    id: key,
    sessionId: info.sessionId || key,
    parentId: info.parentId ? normalizeId(info.parentId) : null,
    root: isRoot,
    role: isRoot ? 'lead' : 'subagent',
    name: null,
    label: null,
    displayName: '',
    mode: null,
    origin: null,
    agentPreset: null,
    provider: null,
    model: null,
    createdAt: info.createdAt ?? null,
    spawnedAt: null,
    live: false,
    liveSeen: false,
    disposed: false,
    catalogSeen: false,
    descriptorSeen: false,
    source: info.source || 'session',
    sessionTurns: {
      active: false,
      turn: null,
      startedAt: null,
      count: 0,
      lastEndKind: null,
      lastEndAt: null,
      lastEndReason: null,
    },
    tokens: emptyTokens(),
    firstEventAt: null,
    lastEventAt: null,
    lastEventType: null,
    eventCount: 0,
  };
  state.agents.set(key, agent);
  return agent;
}

export function registerSession(state, info) {
  const key = normalizeId(info.key || info.sessionId);
  const header = info.header && typeof info.header === 'object' ? info.header : {};
  const agent = ensureAgent(state, key, {
    sessionId: info.sessionId || header.id || key,
    parentId: typeof header.parentSession === 'string' ? header.parentSession : null,
    root: key === state.rootKey,
    source: 'session',
    createdAt: typeof header.createdAt === 'number' ? header.createdAt : null,
  });
  if (key === state.rootKey) {
    agent.root = true;
    agent.role = 'lead';
    if (!Object.prototype.hasOwnProperty.call(state, 'rootSessionId') && (info.sessionId || header.id)) state.rootSessionId = info.sessionId || header.id;
    if (typeof header.cwd === 'string' && !state.cwd) state.cwd = header.cwd;
    if (typeof header.createdAt === 'number' && state.createdAt == null) state.createdAt = header.createdAt;
  } else if (typeof header.parentSession === 'string' && header.parentSession) {
    agent.parentId = normalizeId(header.parentSession);
  }
  if (typeof header.origin === 'string') agent.origin = header.origin;
  if (typeof header.agentPreset === 'string') agent.agentPreset = safeText(header.agentPreset, 120).text;
  if (typeof header.delegationDepth === 'number' && !agent.delegationDepth) agent.delegationDepth = header.delegationDepth;
  if (info.live) { agent.live = true; agent.liveSeen = true; }
  return agent;
}

function addGap(state, code, message, options = {}) {
  const key = code + '|' + (options.sessionId || '');
  if (state.gapKeys.has(key)) return;
  state.gapKeys.add(key);
  const gap = { code, message, severity: options.severity || 'warn' };
  if (options.sessionId) gap.sessionId = options.sessionId;
  state.gaps.push(gap);
}

function addTimeline(state, entry) {
  state.timeline.push({ id: 't' + (state.timelineSeq++), ...entry });
  while (state.timeline.length > state.limits.maxTimeline) {
    state.timeline.shift();
    state.truncation.timelineDropped += 1;
  }
}

function addMessage(state, message) {
  state.messages.push({ id: 'm' + (state.messageSeq++), ...message });
  while (state.messages.length > state.limits.maxMessages) {
    state.messages.shift();
    state.truncation.messagesDropped += 1;
  }
}

function addError(state, entry) {
  state.errors.push(entry);
  while (state.errors.length > state.limits.maxErrors) {
    state.errors.shift();
    state.truncation.errorsDropped += 1;
  }
}

function addSpan(state, span) {
  state.spans.push(span);
  state.spanByKey.set(span.key, span);
  while (state.spans.length > state.limits.maxSpans) {
    const dropped = state.spans.shift();
    state.spanByKey.delete(dropped.key);
    state.truncation.spansDropped += 1;
  }
}

function setLimitedMap(state, map, key, value, cap, counterName) {
  if (map.has(key)) map.delete(key);
  map.set(key, value);
  while (map.size > cap) {
    const oldest = map.keys().next().value;
    map.delete(oldest);
    if (counterName) state.truncation[counterName] += 1;
  }
}

function putTool(state, tool) {
  if (!state.tools.has(tool.id)) {
    while (state.toolOrder.length >= state.limits.maxTools) {
      const oldId = state.toolOrder.shift();
      const old = state.tools.get(oldId);
      if (old && old.callId) state.toolCallIndex.delete(old.agentId + ':' + old.callId);
      state.tools.delete(oldId);
      state.truncation.toolsDropped += 1;
    }
    state.toolOrder.push(tool.id);
  }
  state.tools.set(tool.id, tool);
  if (tool.callId && !tool.orphan) state.toolCallIndex.set(tool.agentId + ':' + tool.callId, tool.id);
}

function addFileHint(state, agentId, hint, toolKey, toolName, at) {
  const key = agentId + ':' + hint.path;
  setLimitedMap(state, state.fileHints, key, {
    id: key,
    path: hint.path,
    action: hint.action,
    agentId,
    toolKey,
    toolName: typeof toolName === 'string' ? safeText(toolName, 80).text : '',
    at: at || null,
    source: 'tool-argument',
  }, state.limits.maxFileHints, 'hintsDropped');
}

function applyToolResult(state, agent, agentId, data, event, time) {
  const message = data.message && typeof data.message === 'object' ? data.message : {};
  const callId = typeof message.toolCallId === 'string' ? message.toolCallId : typeof data.callId === 'string' ? data.callId : null;
  const resultText = extractText(message.content);
  const errorInfo = data.error && typeof data.error === 'object' ? data.error : null;
  const isError = Boolean(message.isError) || Boolean(errorInfo) || data.isError === true;
  const errorText = errorInfo ? safeText(errorInfo.reason || errorInfo.message || errorInfo.name || errorInfo.code || '工具返回错误', 300) : null;
  const resultPreview = safeText(resultText, state.limits.previewChars);
  let tool = null;
  if (callId) {
    const toolId = state.toolCallIndex.get(agentId + ':' + callId);
    if (toolId) tool = state.tools.get(toolId) || null;
  }
  if (tool) {
    tool.endedAt = time || null;
    tool.durationMs = tool.startedAt != null && tool.endedAt != null && tool.endedAt >= tool.startedAt ? tool.endedAt - tool.startedAt : null;
    tool.status = isError ? 'failed' : 'completed';
    tool.isError = isError;
    tool.resultPreview = resultPreview.text;
    tool.resultPreviewTruncated = resultPreview.truncated || resultText.length > state.limits.previewChars;
    tool.error = errorText ? { text: errorText.text, truncated: errorText.truncated } : null;
    tool.hasResult = true;
  } else {
    const key = 'orphan:' + agentId + ':' + (callId || event.seq);
    tool = {
      id: key,
      agentId,
      callId,
      name: typeof message.toolName === 'string' && message.toolName ? safeText(message.toolName, 80).text : '(未观测到调用记录)',
      status: isError ? 'failed' : 'completed',
      startedAt: null,
      endedAt: time || null,
      durationMs: null,
      summary: '',
      argsPreview: '',
      argsPreviewTruncated: false,
      argKeys: [],
      resultPreview: resultPreview.text,
      resultPreviewTruncated: resultPreview.truncated || resultText.length > state.limits.previewChars,
      isError,
      error: errorText ? { text: errorText.text, truncated: errorText.truncated } : null,
      jobIds: [],
      approvalId: null,
      approvalStatus: null,
      orphan: true,
      hasResult: true,
    };
    putTool(state, tool);
    addGap(state, 'tool-call-missing', '部分工具结果缺少对应的调用记录（可能因日志截断或观测起点较晚），这些记录的开始时间与耗时未知。');
  }
  state.rawStats.toolResults += 1;
  const title = '工具返回：' + tool.name;
  addTimeline(state, { at: time || null, type: 'tool/result', agentId, title, detail: isError ? '失败' : '成功', toolKey: tool.id });
  if (isError) {
    addError(state, {
      at: time || null,
      agentId,
      kind: 'tool',
      title: '工具失败：' + tool.name,
      message: errorText?.text || resultPreview.text || '工具返回错误',
      toolKey: tool.id,
    });
  }
}

export function applyEvent(state, agentIdRaw, event) {
  if (!event || typeof event.type !== 'string') return;
  const agentId = normalizeId(agentIdRaw);
  const agent = ensureAgent(state, agentId, { sessionId: agentIdRaw });
  const time = typeof event.time === 'number' && Number.isFinite(event.time) && event.time > 0 ? event.time : null;
  const data = event.data && typeof event.data === 'object' ? event.data : {};
  const limits = state.limits;
  state.rawStats.eventsApplied += 1;
  agent.eventCount += 1;
  agent.lastEventType = event.type;
  if (time != null) {
    if (agent.firstEventAt == null) agent.firstEventAt = time;
    if (agent.lastEventAt == null || time > agent.lastEventAt) agent.lastEventAt = time;
    if (time > state.updatedAt) state.updatedAt = time;
  }

  switch (event.type) {
    case 'session/title': {
      if (typeof data.title === 'string' && data.title.trim()) {
        if (agentId === state.rootKey || !state.title) {
          state.title = safeText(data.title.trim(), limits.titleChars).text;
          state.titleSource = 'session/title';
          state.titleAt = time;
        }
      }
      break;
    }
    case 'user/message': {
      const source = data.source && typeof data.source === 'object' ? data.source : null;
      if (source && typeof source.kind === 'string' && source.kind !== 'user') break;
      const rawText = extractText(data.content ?? data.message?.content);
      if (!rawText) break;
      const safe = safeText(rawText, limits.messageChars);
      state.rawStats.userMessages += 1;
      if (!state.firstUserText) state.firstUserText = oneLine(safe.text, 100).text;
      addMessage(state, { agentId, role: 'user', at: time, text: safe.text, truncated: safe.truncated || rawText.length > limits.messageChars });
      addTimeline(state, { at: time, type: 'user/message', agentId, title: '用户消息', detail: oneLine(safe.text, 160).text });
      break;
    }
    case 'assistant/message': {
      if (data.usage && typeof data.usage === 'object') {
        if (addUsage(agent.tokens, data.usage)) addUsage(state.usage, data.usage);
      }
      const rawText = extractText(data.message?.content ?? data.content);
      state.rawStats.assistantMessages += 1;
      if (rawText) {
        const safe = safeText(rawText, limits.messageChars);
        addMessage(state, { agentId, role: 'assistant', at: time, text: safe.text, truncated: safe.truncated || rawText.length > limits.messageChars });
        addTimeline(state, { at: time, type: 'assistant/message', agentId, title: '助手回复', detail: oneLine(safe.text, 160).text });
      }
      break;
    }
    case 'tool/call': {
      const name = typeof data.name === 'string' && data.name ? safeText(data.name, 100).text : '(unknown)';
      const callId = typeof data.callId === 'string' && data.callId ? data.callId : null;
      const key = agentId + ':' + (callId || 'seq' + event.seq);
      if (state.tools.has(key)) break;
      const args = parseToolArguments(data.arguments);
      const summary = summarizeToolArguments(name, args);
      const rawArgsText = typeof data.arguments === 'string' ? data.arguments : (() => { try { return JSON.stringify(args); } catch { return ''; } })();
      const argsPreview = safeText(rawArgsText, limits.previewChars);
      const tool = {
        id: key,
        agentId,
        callId,
        name,
        status: 'running',
        startedAt: time,
        endedAt: null,
        durationMs: null,
        summary: oneLine(redactSecrets(summary), 160).text,
        argsPreview: argsPreview.text,
        argsPreviewTruncated: argsPreview.truncated || rawArgsText.length > limits.previewChars,
        argKeys: listArguments(args),
        resultPreview: '',
        resultPreviewTruncated: false,
        isError: false,
        error: null,
        jobIds: [],
        approvalId: null,
        approvalStatus: null,
        orphan: false,
        hasResult: false,
      };
      putTool(state, tool);
      for (const hint of extractFileHints(name, args)) addFileHint(state, agentId, hint, key, name, time);
      state.rawStats.toolCalls += 1;
      addTimeline(state, { at: time, type: 'tool/call', agentId, title: '调用 ' + name, detail: tool.summary || null, toolKey: key });
      break;
    }
    case 'tool/result': {
      applyToolResult(state, agent, agentId, data, event, time);
      break;
    }
    case 'turn/start': {
      const turn = typeof data.turn === 'number' ? data.turn : agent.sessionTurns.count + 1;
      let key = 'turn:' + agentId + ':' + turn;
      let suffix = 1;
      while (state.spanByKey.has(key)) { suffix += 1; key = 'turn:' + agentId + ':' + turn + ':' + suffix; }
      const previousKey = state.activeTurnKeyByAgent.get(agentId);
      if (previousKey && previousKey !== key) {
        const previous = state.spanByKey.get(previousKey);
        if (previous && previous.endedAt == null) {
          previous.endedAt = null;
          previous.status = 'unknown';
          previous.detail = '未观测到上一回合的结束事件';
          addGap(state, 'turn-end-missing', '存在未观测到结束事件的回合，其结束时间与结果未知。');
        }
      }
      state.activeTurnKeyByAgent.set(agentId, key);
      state.turnKeyByNumber.set(agentId + ':' + turn, key);
      addSpan(state, {
        key,
        kind: 'turn',
        agentId,
        title: '回合 ' + turn,
        turn,
        startedAt: time,
        endedAt: null,
        status: 'running',
        detail: null,
      });
      agent.sessionTurns.active = true;
      agent.sessionTurns.turn = turn;
      agent.sessionTurns.startedAt = time;
      agent.sessionTurns.count += 1;
      if (agentId === state.rootKey) {
        state.rootTurn.active = true;
        state.rootTurn.turn = turn;
      }
      addTimeline(state, { at: time, type: 'turn/start', agentId, title: '回合 ' + turn + ' 开始' });
      break;
    }
    case 'turn/end': {
      const turn = typeof data.turn === 'number' ? data.turn : agent.sessionTurns.turn;
      const reason = data.reason && typeof data.reason === 'object' ? data.reason : { kind: typeof data.reason === 'string' ? data.reason : 'unknown' };
      const kind = typeof reason.kind === 'string' ? reason.kind : 'unknown';
      const status = statusForTurnEnd(kind);
      let spanKey = turn != null ? state.turnKeyByNumber.get(agentId + ':' + turn) : null;
      if (!spanKey) spanKey = state.activeTurnKeyByAgent.get(agentId) || null;
      let span = spanKey ? state.spanByKey.get(spanKey) : null;
      if (!span) {
        spanKey = 'turn:' + agentId + ':' + (turn ?? 'x') + ':late' + event.seq;
        span = { key: spanKey, kind: 'turn', agentId, title: '回合 ' + (turn ?? '?'), turn: turn ?? null, startedAt: null, endedAt: time, status, detail: null };
        addSpan(state, span);
        addGap(state, 'turn-start-missing', '部分回合的结束事件缺少对应的开始记录，开始时间未知。');
      }
      const reasonDetail = reason.reason && typeof reason.reason === 'object' && typeof reason.reason.kind === 'string'
        ? '原因：' + reason.reason.kind
        : reason.message ? oneLine(redactSecrets(String(reason.message)), 140).text : null;
      span.endedAt = time;
      span.status = status;
      span.detail = reasonDetail || ('结果：' + kind);
      span.endReason = kind;
      span.durationMs = span.startedAt != null && span.endedAt != null && span.endedAt >= span.startedAt ? span.endedAt - span.startedAt : null;
      agent.sessionTurns.active = false;
      agent.sessionTurns.lastEndKind = kind;
      agent.sessionTurns.lastEndAt = time;
      agent.sessionTurns.lastEndReason = reasonDetail;
      const activeKey = state.activeTurnKeyByAgent.get(agentId);
      if (!activeKey || activeKey === spanKey) state.activeTurnKeyByAgent.delete(agentId);
      if (agentId === state.rootKey) {
        state.rootTurn.active = false;
        state.rootTurn.lastKind = kind;
        state.rootTurn.lastAt = time;
      }
      addTimeline(state, {
        at: time,
        type: 'turn/end',
        agentId,
        title: '回合 ' + (turn ?? '?') + ' 结束：' + kindLabel(kind),
        detail: reasonDetail,
        turnKind: kind,
        turnStatus: status,
      });
      if (kind === 'error' || kind === 'max-tokens') {
        addError(state, {
          at: time,
          agentId,
          kind: 'turn',
          title: kind === 'max-tokens' ? '回合达到最大输出长度' : '回合失败',
          message: reasonDetail || (kind === 'max-tokens' ? '模型输出达到最大 token 限制' : '回合以错误结束'),
        });
      }
      break;
    }
    case 'subagent/catalog': {
      if (typeof data.childId !== 'string' || !data.childId) break;
      const childKey = normalizeId(data.childId);
      const child = ensureAgent(state, childKey, { sessionId: data.childId, source: 'catalog' });
      child.root = false;
      child.role = 'subagent';
      child.parentId = agentId;
      child.catalogSeen = true;
      if (typeof data.label === 'string' && data.label.trim()) child.label = safeText(data.label.trim(), 80).text;
      if (typeof data.name === 'string' && data.name.trim()) child.name = safeText(data.name.trim(), 80).text;
      if (typeof data.mode === 'string') child.mode = safeText(data.mode, 60).text;
      if (child.spawnedAt == null || (time != null && time < child.spawnedAt)) child.spawnedAt = time;
      if (child.createdAt == null && typeof data.childCreatedAt === 'number') child.createdAt = data.childCreatedAt;
      if (child.liveSeen) child.source = 'session';
      const label = child.label || child.name || ('agent-' + shortId(childKey));
      addTimeline(state, { at: time, type: 'agent.spawn', agentId, title: '派生代理：' + label, detail: child.mode || null, targetAgentId: childKey });
      break;
    }
    case 'subagent/descriptor': {
      agent.descriptorSeen = true;
      if (typeof data.mode === 'string') agent.mode = safeText(data.mode, 60).text;
      if (typeof data.label === 'string' && data.label.trim()) agent.label = safeText(data.label.trim(), 80).text;
      const provider = data.agentProvider || data.provider;
      const model = data.agentModel || data.model;
      if (typeof provider === 'string' && provider) agent.provider = safeText(provider, 80).text;
      if (typeof model === 'string' && model) agent.model = safeText(model, 120).text;
      break;
    }
    case 'approval/asked': {
      const id = String(data.id != null ? data.id : 'seq' + event.seq);
      const toolName = typeof data.toolName === 'string' && data.toolName ? safeText(data.toolName, 100).text : '(unknown)';
      const callId = typeof data.callId === 'string' && data.callId ? data.callId : null;
      const reason = typeof data.reason === 'string' && data.reason ? safeText(data.reason, 240) : null;
      const approval = {
        id,
        agentId,
        toolName,
        callId,
        askedAt: time,
        outcome: null,
        decidedAt: null,
        reasonPreview: reason ? reason.text : null,
        reasonTruncated: reason ? reason.truncated || data.reason.length > 240 : false,
        toolKey: null,
        spanKey: null,
      };
      let tool = null;
      if (callId) {
        const toolId = state.toolCallIndex.get(agentId + ':' + callId);
        if (toolId) tool = state.tools.get(toolId) || null;
      }
      if (tool) {
        tool.approvalId = id;
        tool.approvalStatus = 'pending';
        if (tool.status === 'running' && tool.endedAt == null) tool.status = 'waiting_approval';
        approval.toolKey = tool.id;
      }
      const spanKey = 'approval:' + agentId + ':' + id;
      approval.spanKey = spanKey;
      addSpan(state, {
        key: spanKey,
        kind: 'approval',
        agentId,
        title: '审批：' + toolName,
        startedAt: time,
        endedAt: null,
        status: 'waiting_approval',
        detail: approval.reasonPreview,
        toolKey: approval.toolKey,
        approvalId: id,
      });
      setLimitedMap(state, state.approvals, id, approval, limits.maxApprovals);
      state.rawStats.approvalsAsked += 1;
      addTimeline(state, { at: time, type: 'approval/asked', agentId, title: '请求审批：' + toolName, detail: approval.reasonPreview, toolKey: approval.toolKey, approvalId: id });
      break;
    }
    case 'approval/decided': {
      const id = String(data.id != null ? data.id : '');
      const outcome = typeof data.outcome === 'string' ? data.outcome : 'unknown';
      state.rawStats.approvalsDecided += 1;
      const approval = state.approvals.get(id);
      if (!approval) break;
      approval.outcome = outcome;
      approval.decidedAt = time;
      const tool = approval.toolKey ? state.tools.get(approval.toolKey) : null;
      if (tool) {
        tool.approvalStatus = outcome;
        if (tool.status === 'waiting_approval' && tool.endedAt == null) tool.status = 'running';
      }
      const span = state.spanByKey.get(approval.spanKey);
      if (span) {
        span.endedAt = time;
        span.status = mapApprovalOutcome(outcome);
        span.outcome = outcome;
        span.detail = '结果：' + outcome;
        span.durationMs = span.startedAt != null && span.endedAt != null && span.endedAt >= span.startedAt ? span.endedAt - span.startedAt : null;
      } else {
        addSpan(state, {
          key: approval.spanKey + ':late' + event.seq,
          kind: 'approval',
          agentId,
          title: '审批：' + approval.toolName,
          startedAt: null,
          endedAt: time,
          status: mapApprovalOutcome(outcome),
          detail: '结果：' + outcome,
          toolKey: approval.toolKey,
          approvalId: id,
        });
      }
      addTimeline(state, { at: time, type: 'approval/decided', agentId, title: '审批结果：' + outcomeLabel(outcome) + '（' + approval.toolName + '）', toolKey: approval.toolKey, approvalId: id, outcome });
      if (outcome === 'rejected') {
        addError(state, {
          at: time,
          agentId,
          kind: 'approval',
          title: '审批被拒绝：' + approval.toolName,
          message: approval.reasonPreview || '审批被拒绝',
          toolKey: approval.toolKey,
        });
      }
      break;
    }
    case 'job/registered': {
      const jobId = typeof data.jobId === 'string' ? data.jobId : typeof data.id === 'string' ? data.id : null;
      if (!jobId) break;
      const rawLabel = typeof data.label === 'string' && data.label ? data.label : typeof data.kind === 'string' && data.kind ? data.kind : '后台任务';
      const startedAt = nonNegativeNumber(data.startedAt) ?? time;
      const finishedAt = nonNegativeNumber(data.finishedAt);
      const detail = typeof data.detail === 'string' && data.detail ? safeText(data.detail, limits.previewChars) : null;
      const existing = state.jobs.get(jobId);
      const job = existing || { id: jobId, agentId, toolKey: null, hasSettled: false };
      job.agentId = agentId;
      job.kind = typeof data.kind === 'string' ? safeText(data.kind, 60).text : job.kind || null;
      job.label = safeText(rawLabel, 120).text;
      job.startedAt = startedAt;
      job.endedAt = finishedAt;
      job.status = finishedAt != null ? normalizeJobStatus(data.status || data.cause) : 'running';
      job.detailPreview = detail ? detail.text : null;
      job.detailTruncated = detail ? detail.truncated || data.detail.length > limits.previewChars : false;
      job.toolCall = data.toolCall && typeof data.toolCall === 'object' ? { callId: data.toolCall.callId || null, rootCallId: data.toolCall.rootCallId || null } : null;
      job.owner = typeof data.owner === 'string' ? safeText(data.owner, 80).text : null;
      if (!job.toolKey && job.toolCall) {
        for (const candidate of [job.toolCall.callId, job.toolCall.rootCallId]) {
          if (!candidate) continue;
          const toolId = state.toolCallIndex.get(agentId + ':' + candidate);
          if (toolId) { job.toolKey = toolId; break; }
        }
      }
      if (job.toolKey) {
        const tool = state.tools.get(job.toolKey);
        if (tool && !tool.jobIds.includes(jobId)) tool.jobIds.push(jobId);
      }
      setLimitedMap(state, state.jobs, jobId, job, limits.maxJobs);
      const spanKey = 'job:' + jobId;
      const span = state.spanByKey.get(spanKey);
      if (span) {
        span.startedAt = job.startedAt ?? span.startedAt;
        span.endedAt = job.endedAt ?? span.endedAt;
        span.status = job.status;
        span.detail = job.detailPreview;
        span.toolKey = job.toolKey;
      } else {
        addSpan(state, {
          key: spanKey,
          kind: 'job',
          agentId,
          title: '后台任务：' + job.label,
          startedAt: job.startedAt,
          endedAt: job.endedAt,
          status: job.status,
          detail: job.detailPreview,
          toolKey: job.toolKey,
          jobId,
        });
      }
      state.rawStats.jobsRegistered += 1;
      addTimeline(state, { at: time, type: 'job/registered', agentId, title: '注册后台任务：' + job.label, detail: job.kind, toolKey: job.toolKey, jobId });
      break;
    }
    case 'job/settled': {
      const jobId = typeof data.jobId === 'string' ? data.jobId : typeof data.id === 'string' ? data.id : null;
      if (!jobId) break;
      let job = state.jobs.get(jobId);
      const endedAt = nonNegativeNumber(data.finishedAt) ?? time;
      const detail = typeof data.detail === 'string' && data.detail ? safeText(data.detail, limits.previewChars) : null;
      const rawLabel = typeof data.label === 'string' && data.label ? data.label : typeof data.kind === 'string' && data.kind ? data.kind : job?.label || jobId;
      const status = normalizeJobStatus(data.status ?? data.cause ?? (data.finishedAt != null ? 'completed' : ''));
      if (!job) {
        job = {
          id: jobId,
          agentId,
          kind: typeof data.kind === 'string' ? safeText(data.kind, 60).text : null,
          label: safeText(rawLabel, 120).text,
          startedAt: nonNegativeNumber(data.startedAt),
          endedAt,
          status: status === 'running' ? 'unknown' : status,
          detailPreview: detail ? detail.text : null,
          detailTruncated: detail ? detail.truncated : false,
          toolCall: data.toolCall && typeof data.toolCall === 'object' ? { callId: data.toolCall.callId || null, rootCallId: data.toolCall.rootCallId || null } : null,
          owner: typeof data.owner === 'string' ? safeText(data.owner, 80).text : null,
          toolKey: null,
          hasSettled: true,
          stub: true,
        };
        if (job.toolCall) {
          for (const candidate of [job.toolCall.callId, job.toolCall.rootCallId]) {
            if (!candidate) continue;
            const toolId = state.toolCallIndex.get(agentId + ':' + candidate);
            if (toolId) { job.toolKey = toolId; break; }
          }
        }
        setLimitedMap(state, state.jobs, jobId, job, limits.maxJobs);
        addGap(state, 'job-register-missing', '部分后台任务的结束事件缺少注册记录，开始时间或元数据可能不完整。');
      } else {
        if (typeof data.startedAt === 'number' && job.startedAt == null) job.startedAt = data.startedAt;
        job.endedAt = endedAt;
        job.status = status === 'running' ? 'unknown' : status;
        if (detail) { job.detailPreview = detail.text; job.detailTruncated = detail.truncated || (typeof data.detail === 'string' && data.detail.length > limits.previewChars); }
        job.hasSettled = true;
      }
      if (job.toolKey) {
        const tool = state.tools.get(job.toolKey);
        if (tool && !tool.jobIds.includes(jobId)) tool.jobIds.push(jobId);
      }
      const spanKey = 'job:' + jobId;
      const span = state.spanByKey.get(spanKey);
      if (span) {
        span.startedAt = job.startedAt ?? span.startedAt;
        span.endedAt = job.endedAt;
        span.status = job.status;
        span.detail = job.detailPreview;
        span.toolKey = job.toolKey;
        span.durationMs = span.startedAt != null && span.endedAt != null && span.endedAt >= span.startedAt ? span.endedAt - span.startedAt : null;
      } else {
        addSpan(state, {
          key: spanKey,
          kind: 'job',
          agentId,
          title: '后台任务：' + job.label,
          startedAt: job.startedAt,
          endedAt: job.endedAt,
          status: job.status,
          detail: job.detailPreview,
          toolKey: job.toolKey,
          jobId,
        });
      }
      state.rawStats.jobsSettled += 1;
      addTimeline(state, { at: time, type: 'job/settled', agentId, title: '后台任务结束：' + job.label + ' · ' + statusLabel(job.status), detail: job.detailPreview, toolKey: job.toolKey, jobId });
      if (job.status === 'failed') {
        addError(state, { at: time, agentId, kind: 'job', title: '后台任务失败：' + job.label, message: job.detailPreview || '后台任务以失败状态结束', jobId, toolKey: job.toolKey });
      }
      break;
    }
    case 'workspace/changes': {
      state.rawStats.workspaceChangeEvents += 1;
      state.workspaceEvents.push({ agentId, sessionId: agent.sessionId, seq: event.seq, turn: data.turn ?? null, at: time });
      while (state.workspaceEvents.length > limits.maxWorkspaceEvents) {
        state.workspaceEvents.shift();
        state.truncation.workspaceEventsDropped += 1;
      }
      addTimeline(state, { at: time, type: 'workspace/changes', agentId, title: '工作区文件变更', detail: data.turn != null ? '回合 ' + data.turn : null });
      break;
    }
    case 'team/task': {
      const payloadTask = data.task && typeof data.task === 'object' ? data.task : null;
      if (!payloadTask || payloadTask.id == null) break;
      const teamId = typeof data.teamId === 'string' && data.teamId ? data.teamId : 'default';
      const taskId = String(payloadTask.id);
      const key = 'team:' + teamId + ':' + taskId;
      const existing = state.tasks.get(key);
      const status = VALID_TASK_STATUS.has(payloadTask.status) ? payloadTask.status : 'pending';
      const subjectSafe = safeText(typeof payloadTask.subject === 'string' ? payloadTask.subject : '', 300);
      const descSafe = safeText(typeof payloadTask.description === 'string' ? payloadTask.description : '', 1200);
      const ownerNameSafe = typeof payloadTask.ownerName === 'string' && payloadTask.ownerName ? safeText(payloadTask.ownerName, 120).text : null;
      const blockedBy = Array.isArray(payloadTask.blockedBy) ? payloadTask.blockedBy.filter((v) => typeof v === 'string').slice(0, 60) : [];
      const writeScopes = Array.isArray(payloadTask.writeScopes) ? payloadTask.writeScopes.filter((v) => typeof v === 'string').map((v) => safeText(v, 200).text).slice(0, 40) : [];
      const revision = typeof payloadTask.revision === 'number' ? payloadTask.revision : existing?.revision ?? 0;
      const ownerId = typeof payloadTask.ownerId === 'string' && payloadTask.ownerId ? safeText(payloadTask.ownerId, 120).text : null;
      const changed = !existing || existing.status !== status || existing.subject !== subjectSafe.text || existing.ownerName !== ownerNameSafe || existing.revision !== revision;
      const task = existing || {
        id: key,
        kind: 'team',
        teamId,
        taskId,
        subject: subjectSafe.text,
        description: descSafe.text,
        status,
        ownerId,
        ownerName: ownerNameSafe,
        blockedBy: [],
        writeScopes: [],
        revision,
        createdAt: time,
        updatedAt: time,
        firstSeenAt: time,
      };
      task.subject = subjectSafe.text;
      task.description = descSafe.text;
      task.descriptionTruncated = descSafe.truncated || (typeof payloadTask.description === 'string' && payloadTask.description.length > 1200);
      task.status = status;
      task.ownerId = ownerId;
      task.ownerName = ownerNameSafe;
      task.blockedBy = blockedBy;
      task.writeScopes = writeScopes;
      task.revision = revision;
      task.updatedAt = time;
      if (existing) state.tasks.delete(key);
      state.tasks.set(key, task);
      state.rawStats.teamTaskEvents += 1;
      if (changed) {
        addTimeline(state, {
          at: time,
          type: 'team/task',
          agentId,
          title: (existing ? '任务更新：' : '新建任务：') + (task.subject || task.taskId),
          detail: '状态：' + statusLabel(status),
          taskId: key,
          taskStatus: status,
        });
      }
      break;
    }
    case 'todo/write': {
      const todos = Array.isArray(data.todos) ? data.todos.slice(0, 200) : [];
      const prefix = 'todo:' + agentId + ':';
      for (const key of Array.from(state.tasks.keys())) {
        if (key.startsWith(prefix)) state.tasks.delete(key);
      }
      let index = 0;
      for (const item of todos) {
        if (!item || typeof item !== 'object') { index += 1; continue; }
        const contentSafe = safeText(typeof item.content === 'string' ? item.content : '', 300);
        const status = VALID_TODO_STATUS.has(item.status) ? item.status : 'pending';
        const key = prefix + index;
        state.tasks.set(key, {
          id: key,
          kind: 'todo',
          teamId: null,
          taskId: null,
          subject: contentSafe.text,
          description: '',
          status,
          ownerId: null,
          ownerName: null,
          ownerAgentId: agentId,
          blockedBy: [],
          writeScopes: [],
          revision: state.rawStats.todoWrites + 1,
          createdAt: time,
          updatedAt: time,
          firstSeenAt: time,
          itemIndex: index,
        });
        index += 1;
      }
      state.rawStats.todoWrites += 1;
      break;
    }
    default: {
      state.rawStats.eventsIgnored += 1;
      break;
    }
  }
}

export function statusLabel(status) {
  switch (status) {
    case 'running': return '运行中';
    case 'waiting_approval': return '待审批';
    case 'idle': return '空闲';
    case 'completed': return '已完成';
    case 'failed': return '失败';
    case 'aborted': return '已中止';
    case 'blocked': return '阻塞';
    case 'cancelled': return '已取消';
    case 'rejected': return '已拒绝';
    case 'unavailable': return '不可用';
    case 'pending': return '待处理';
    case 'in_progress': return '进行中';
    case 'deleted': return '已删除';
    case 'unknown': return '未知';
    default: return status || '未知';
  }
}

export function kindLabel(kind) {
  switch (kind) {
    case 'completed': return '完成';
    case 'aborted': return '中止';
    case 'blocked': return '阻塞';
    case 'error': return '错误';
    case 'max-tokens': return '达到输出上限';
    default: return kind || '未知';
  }
}

function outcomeLabel(outcome) {
  switch (outcome) {
    case 'allowed-once': return '允许一次';
    case 'rejected': return '已拒绝';
    case 'cancelled': return '已取消';
    case 'unavailable': return '不可用';
    default: return outcome || '未知';
  }
}

function agentDisplayName(agent) {
  if (!agent) return '';
  if (agent.label) return agent.label;
  if (agent.name) return agent.name;
  return agent.root ? '主代理' : 'agent-' + shortId(agent.id);
}

function resolveOwner(task, agents) {
  const candidates = [task.ownerId, task.ownerName].filter((v) => typeof v === 'string' && v);
  for (const candidate of candidates) {
    const norm = normalizeId(candidate);
    if (agents.has(norm)) return norm;
    for (const agent of agents.values()) {
      if (agent.name === candidate || agent.label === candidate || agent.displayName === candidate) return agent.id;
    }
  }
  return null;
}

function deriveAgentStatus(agent, pendingApproval, liveRun) {
  const liveAgent = Boolean(agent.live && !agent.disposed);
  if (liveAgent) {
    if (pendingApproval) return { status: 'waiting_approval', statusReason: 'pending-approval' };
    if (agent.sessionTurns.active) return { status: 'running', statusReason: 'turn-active' };
    if (agent.sessionTurns.lastEndKind) return { status: statusForTurnEnd(agent.sessionTurns.lastEndKind), statusReason: 'last-turn' };
    return { status: 'idle', statusReason: 'no-active-turn' };
  }
  if (agent.source === 'catalog' && !agent.descriptorSeen && !agent.liveSeen) return { status: 'unknown', statusReason: 'catalog-only' };
  if (agent.sessionTurns.active) return { status: 'unknown', statusReason: 'turn-open-history' };
  if (agent.sessionTurns.lastEndKind) return { status: statusForTurnEnd(agent.sessionTurns.lastEndKind), statusReason: 'last-turn' };
  if (agent.disposed) return { status: 'unknown', statusReason: 'session-disposed' };
  return { status: 'unknown', statusReason: 'no-turn-observed' };
}

export function finalizeRun(state, options = {}) {
  const limits = state.limits;
  const snapshotAt = options.snapshotAt !== undefined ? options.snapshotAt : state.live ? Date.now() : null;
  const liveRun = Boolean(options.live !== undefined ? options.live : state.live);
  const rootKey = state.rootKey;
  const rootAgent = ensureAgent(state, rootKey, { sessionId: options.rootSessionId || state.rootSessionId || rootKey, root: true, source: 'session' });
  rootAgent.root = true;
  rootAgent.role = 'lead';
  rootAgent.parentId = null;
  for (const agent of state.agents.values()) {
    if (agent.id === rootKey) continue;
    if (agent.parentId === agent.id) { agent.parentId = null; addGap(state, 'agent-parent-cycle', '代理父子关系存在环，已断开异常的父子链接。'); continue; }
    if (agent.parentId && !state.agents.has(agent.parentId)) {
      agent.parentId = null;
      if (agent.root) agent.role = 'lead';
      addGap(state, 'agent-parent-missing', '部分代理的父会话不在观测范围内，这些代理已作为独立根节点展示。');
      continue;
    }
    let cursor = agent;
    const seen = new Set([agent.id]);
    while (cursor.parentId) {
      if (seen.has(cursor.parentId)) { agent.parentId = null; addGap(state, 'agent-parent-cycle', '代理父子关系存在环，已断开异常的父子链接。'); break; }
      seen.add(cursor.parentId);
      cursor = state.agents.get(cursor.parentId);
      if (!cursor) break;
    }
  }
  // depth + ordering
  const depthCache = new Map();
  const depthOf = (agent, guard = 0) => {
    if (!agent || guard > 256) return 0;
    if (depthCache.has(agent.id)) return depthCache.get(agent.id);
    const d = agent.parentId && state.agents.has(agent.parentId) ? depthOf(state.agents.get(agent.parentId), guard + 1) + 1 : 0;
    depthCache.set(agent.id, d);
    return d;
  };
  const agentListRaw = Array.from(state.agents.values());
  agentListRaw.sort((a, b) => {
    if (a.id === rootKey) return -1;
    if (b.id === rootKey) return 1;
    const at = a.createdAt ?? a.spawnedAt ?? a.firstEventAt ?? 0;
    const bt = b.createdAt ?? b.spawnedAt ?? b.firstEventAt ?? 0;
    if (at !== bt) return at - bt;
    if (a.root !== b.root) return a.root ? -1 : 1;
    return a.id.localeCompare(b.id);
  });
  // pending approvals and counts
  const pendingApprovalByAgent = new Map();
  for (const approval of state.approvals.values()) {
    if (approval.outcome == null) pendingApprovalByAgent.set(approval.agentId, (pendingApprovalByAgent.get(approval.agentId) || 0) + 1);
  }
  const toolCountByAgent = new Map();
  for (const tool of state.tools.values()) toolCountByAgent.set(tool.agentId, (toolCountByAgent.get(tool.agentId) || 0) + 1);
  const agentsOut = [];
  const agentById = new Map();
  for (const agent of agentListRaw) {
    agent.displayName = agentDisplayName(agent);
    const derived = deriveAgentStatus(agent, (pendingApprovalByAgent.get(agent.id) || 0) > 0, liveRun);
    agent.status = derived.status;
    agent.statusReason = derived.statusReason;
    const observations = [];
    if (derived.statusReason === 'catalog-only') observations.push('仅观测到启动记录（subagent/catalog），尚未观测到该代理的会话事件，状态未知。');
    if (derived.statusReason === 'turn-open-history') observations.push('历史日志中的回合尚未结束，结束状态未知。');
    if (derived.statusReason === 'no-turn-observed') observations.push('未观测到回合事件，状态未知。');
    if (derived.statusReason === 'session-disposed') observations.push('会话已释放且未观测到正常结束的回合，状态未知。');
    if (!agent.live && (pendingApprovalByAgent.get(agent.id) || 0) > 0) observations.push('存在未记录决定的审批请求，最终结果未知。');
    if (agent.disposed && agent.live) observations.push('会话已释放，之后不再有更新。');
    const out = {
      id: agent.id,
      sessionId: agent.sessionId,
      parentId: agent.parentId,
      root: agent.id === rootKey || Boolean(agent.root && !agent.parentId),
      role: agent.parentId ? 'subagent' : agent.root ? 'lead' : agent.role,
      name: agent.name,
      label: agent.label,
      displayName: agent.displayName,
      mode: agent.mode,
      origin: agent.origin,
      agentPreset: agent.agentPreset,
      provider: agent.provider,
      model: agent.model,
      depth: depthOf(agent),
      status: agent.status,
      statusReason: agent.statusReason,
      live: Boolean(agent.live && !agent.disposed),
      disposed: Boolean(agent.disposed),
      source: agent.source,
      catalogOnly: derived.statusReason === 'catalog-only',
      createdAt: agent.createdAt,
      spawnedAt: agent.spawnedAt,
      firstEventAt: agent.firstEventAt,
      lastEventAt: agent.lastEventAt,
      lastEventType: agent.lastEventType,
      eventCount: agent.eventCount,
      turnCount: agent.sessionTurns.count,
      currentTurn: agent.sessionTurns.active ? agent.sessionTurns.turn : null,
      lastTurnEnd: agent.sessionTurns.lastEndKind ? {
        kind: agent.sessionTurns.lastEndKind,
        at: agent.sessionTurns.lastEndAt,
        reason: agent.sessionTurns.lastEndReason,
      } : null,
      tokens: { ...agent.tokens },
      toolCount: toolCountByAgent.get(agent.id) || 0,
      pendingApprovals: pendingApprovalByAgent.get(agent.id) || 0,
      observations,
    };
    agentsOut.push(out);
    agentById.set(out.id, out);
  }
  // tasks
  const teamTasks = [];
  const todoTasks = [];
  for (const task of state.tasks.values()) {
    if (task.kind === 'team') teamTasks.push(task); else todoTasks.push(task);
  }
  const activeTeam = new Map(teamTasks.filter((t) => t.status !== 'deleted').map((t) => [t.id, t]));
  const taskEdges = [];
  for (const task of teamTasks) {
    task.blockedByKeys = [];
    task.unresolvedBlockers = [];
    for (const rawBlocker of task.blockedBy || []) {
      const blockerKey = 'team:' + task.teamId + ':' + rawBlocker;
      if (activeTeam.has(blockerKey) && blockerKey !== task.id) {
        task.blockedByKeys.push(blockerKey);
        taskEdges.push({ from: blockerKey, to: task.id });
      } else {
        task.unresolvedBlockers.push(rawBlocker);
      }
    }
  }
  const depthMemo = new Map();
  const visiting = new Set();
  let hasCycle = false;
  const computeDepth = (id) => {
    if (depthMemo.has(id)) return depthMemo.get(id);
    if (visiting.has(id)) { hasCycle = true; return 0; }
    visiting.add(id);
    const task = activeTeam.get(id);
    let depth = 0;
    if (task) {
      for (const blocker of task.blockedByKeys) depth = Math.max(depth, computeDepth(blocker) + 1);
    }
    visiting.delete(id);
    depth = Math.min(depth, 64);
    depthMemo.set(id, depth);
    return depth;
  };
  for (const id of activeTeam.keys()) computeDepth(id);
  if (hasCycle) addGap(state, 'task-dependency-cycle', '任务依赖存在环，拓扑分层已降级显示；请检查 blockedBy 数据。');
  const tasksOut = [];
  for (const task of [...teamTasks, ...todoTasks]) {
    if (task.kind === 'team') {
      const ownerAgentId = resolveOwner(task, state.agents);
      tasksOut.push({
        id: task.id,
        kind: 'team',
        teamId: task.teamId,
        taskId: task.taskId,
        subject: task.subject,
        description: task.description || '',
        descriptionTruncated: Boolean(task.descriptionTruncated),
        status: task.status,
        ownerId: task.ownerId,
        ownerName: task.ownerName,
        ownerAgentId,
        blockedBy: task.blockedBy || [],
        blockedByKeys: task.blockedByKeys || [],
        unresolvedBlockers: task.unresolvedBlockers || [],
        writeScopes: task.writeScopes || [],
        revision: task.revision,
        depth: depthMemo.get(task.id) || 0,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
      });
    } else {
      const ownerAgentId = task.ownerAgentId || null;
      tasksOut.push({
        id: task.id,
        kind: 'todo',
        teamId: null,
        taskId: null,
        subject: task.subject,
        description: '',
        descriptionTruncated: false,
        status: task.status,
        ownerId: null,
        ownerName: ownerAgentId ? agentById.get(ownerAgentId)?.displayName || null : null,
        ownerAgentId,
        blockedBy: [],
        blockedByKeys: [],
        unresolvedBlockers: [],
        writeScopes: [],
        revision: task.revision,
        depth: 0,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
      });
    }
  }
  // progress (real counts only)
  const activeTeamTasks = teamTasks.filter((t) => t.status !== 'deleted');
  const rootTodos = todoTasks.filter((t) => t.ownerAgentId === rootKey || (!t.ownerAgentId && rootKey === t.ownerAgentId));
  let progress;
  if (activeTeamTasks.length > 0) {
    const completed = activeTeamTasks.filter((t) => t.status === 'completed').length;
    progress = { known: true, basis: 'team-tasks', completed, total: activeTeamTasks.length, fraction: completed / activeTeamTasks.length };
  } else if (rootTodos.length > 0) {
    const completed = rootTodos.filter((t) => t.status === 'completed').length;
    progress = { known: true, basis: 'root-todos', completed, total: rootTodos.length, fraction: completed / rootTodos.length };
  } else {
    progress = { known: false, basis: 'none', completed: null, total: null, fraction: null };
  }
  // run status
  const statuses = agentsOut.map((a) => a.status);
  const rootOut = agentById.get(rootKey) || null;
  let runStatus;
  if (statuses.includes('waiting_approval')) runStatus = 'waiting_approval';
  else if (statuses.includes('running')) runStatus = 'running';
  else if (rootOut && ['failed', 'aborted', 'blocked', 'completed', 'idle'].includes(rootOut.status)) runStatus = rootOut.status;
  else if (statuses.includes('failed')) runStatus = 'failed';
  else if (statuses.length && statuses.every((s) => s === 'completed' || s === 'idle')) runStatus = statuses.includes('completed') ? 'completed' : 'idle';
  else runStatus = 'unknown';
  let runActivity;
  if (runStatus === 'running' || runStatus === 'waiting_approval') runActivity = runStatus;
  else if (liveRun) runActivity = 'idle';
  else runActivity = 'finished';
  // jobs & approvals (serialize)
  const jobsOut = Array.from(state.jobs.values()).map((job) => ({
    id: job.id,
    agentId: job.agentId,
    kind: job.kind,
    label: job.label,
    status: job.status,
    startedAt: job.startedAt ?? null,
    endedAt: job.endedAt ?? null,
    durationMs: job.startedAt != null && job.endedAt != null && job.endedAt >= job.startedAt ? job.endedAt - job.startedAt : null,
    detailPreview: job.detailPreview || null,
    detailTruncated: Boolean(job.detailTruncated),
    owner: job.owner || null,
    toolKey: job.toolKey || null,
    stub: Boolean(job.stub),
  }));
  const approvalsOut = Array.from(state.approvals.values()).map((approval) => ({
    id: approval.id,
    agentId: approval.agentId,
    toolName: approval.toolName,
    callId: approval.callId || null,
    outcome: approval.outcome || null,
    askedAt: approval.askedAt ?? null,
    decidedAt: approval.decidedAt ?? null,
    reasonPreview: approval.reasonPreview || null,
    reasonTruncated: Boolean(approval.reasonTruncated),
    toolKey: approval.toolKey || null,
  }));
  // tools + unified spans
  const toolsOut = [];
  const toolSpans = [];
  for (const toolId of state.toolOrder) {
    const tool = state.tools.get(toolId);
    if (!tool) continue;
    toolsOut.push({ ...tool, jobIds: [...tool.jobIds] });
    if (tool.startedAt != null) {
      toolSpans.push({
        key: 'tool:' + tool.id,
        kind: 'tool',
        agentId: tool.agentId,
        title: tool.name + (tool.summary ? ' · ' + tool.summary : ''),
        startedAt: tool.startedAt,
        endedAt: tool.endedAt,
        status: tool.status,
        detail: tool.summary || null,
        toolKey: tool.id,
      });
    }
  }
  const allSpans = [...state.spans, ...toolSpans];
  for (const span of allSpans) {
    const owner = agentById.get(span.agentId);
    const ownerLive = Boolean(owner && owner.live);
    span.open = span.endedAt == null;
    if (span.open && !ownerLive && (span.status === 'running' || span.status === 'waiting_approval')) span.status = 'unknown';
    if (span.durationMs == null) {
      span.durationMs = span.startedAt != null && span.endedAt != null && span.endedAt >= span.startedAt ? span.endedAt - span.startedAt : null;
    }
  }
  allSpans.sort((a, b) => {
    const at = a.startedAt ?? Infinity;
    const bt = b.startedAt ?? Infinity;
    if (at !== bt) return at - bt;
    const ae = a.endedAt ?? Infinity;
    const be = b.endedAt ?? Infinity;
    if (ae !== be) return ae - be;
    return a.key.localeCompare(b.key);
  });
  let spansOut = allSpans;
  if (spansOut.length > limits.maxSpans) {
    const dropped = spansOut.length - limits.maxSpans;
    state.truncation.spansDropped += dropped;
    spansOut = spansOut.slice(spansOut.length - limits.maxSpans);
  }
  // files & hints
  const filesOut = Array.from(state.files.values()).sort((a, b) => (b.at ?? 0) - (a.at ?? 0) || a.path.localeCompare(b.path));
  const fileHintsOut = Array.from(state.fileHints.values()).sort((a, b) => (b.at ?? 0) - (a.at ?? 0) || a.path.localeCompare(b.path));
  // title fallback
  let title = state.title;
  let titleSource = state.titleSource;
  if (!title) {
    if (state.firstUserText) { title = state.firstUserText; titleSource = 'derived-user-message'; }
    else { title = '会话 ' + shortId(rootKey); titleSource = 'fallback-id'; }
  }
  const updatedAt = state.updatedAt || state.createdAt || null;
  const truncation = { ...state.truncation };
  const truncated = Object.values(truncation).some((v) => v > 0) || Boolean(state.truncatedFlags && state.truncatedFlags.length);
  const snapshot = {
    schemaVersion: SCHEMA_VERSION,
    id: rootKey,
    live: liveRun,
    preview: Boolean(state.preview),
    title,
    titleSource,
    cwd: state.cwd || null,
    createdAt: state.createdAt ?? null,
    updatedAt,
    at: snapshotAt,
    status: runStatus,
    activity: runActivity,
    version: options.version ?? 0,
    progress,
    tokens: { ...state.usage },
    agents: agentsOut,
    tasks: tasksOut,
    taskEdges,
    taskGraph: { hasCycle },
    tools: toolsOut,
    jobs: jobsOut,
    approvals: approvalsOut,
    spans: spansOut,
    timeline: state.timeline,
    messages: state.messages,
    errors: state.errors,
    files: filesOut,
    fileHints: fileHintsOut,
    gaps: state.gaps,
    truncated,
    truncation,
    stats: {
      ...state.rawStats,
      agentCount: agentsOut.length,
      taskCount: tasksOut.filter((t) => t.kind === 'team').length,
      activeTaskCount: activeTeamTasks.length,
      todoCount: todoTasks.length,
      toolCount: toolsOut.length,
      jobCount: jobsOut.length,
      approvalCount: approvalsOut.length,
      spanCount: spansOut.length,
      messageCount: state.messages.length,
      errorCount: state.errors.length,
      fileCount: filesOut.length,
      fileHintCount: fileHintsOut.length,
      pendingApprovals: approvalsOut.filter((a) => a.outcome == null).length,
      workspaceEvents: state.workspaceEvents.length,
    },
    limits: publicLimits(limits),
  };
  return snapshot;
}

export function buildRunSummary(snapshot) {
  return {
    id: snapshot.id,
    live: snapshot.live,
    preview: snapshot.preview,
    title: snapshot.title,
    titleSource: snapshot.titleSource,
    cwd: snapshot.cwd,
    createdAt: snapshot.createdAt,
    updatedAt: snapshot.updatedAt,
    status: snapshot.status,
    activity: snapshot.activity,
    version: snapshot.version,
    agentCount: snapshot.agents.length,
    activeAgentCount: snapshot.agents.filter((a) => a.status === 'running' || a.status === 'waiting_approval').length,
    taskCount: snapshot.stats.activeTaskCount,
    taskCompleted: snapshot.tasks.filter((t) => t.kind === 'team' && t.status === 'completed').length,
    todoCount: snapshot.stats.todoCount,
    errorCount: snapshot.errors.length,
    progressKnown: snapshot.progress.known,
    progressCompleted: snapshot.progress.completed,
    progressTotal: snapshot.progress.total,
    tokenTotal: snapshot.tokens.totalTokens,
    truncated: snapshot.truncated,
    gapCount: snapshot.gaps.length,
  };
}
