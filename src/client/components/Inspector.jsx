import React, { useEffect, useState } from 'react';
import { Icon } from '../icons.jsx';
import { StatusBadge, Pill, KV, IdText, AgentLink, EmptyState, ProgressBar } from './common.jsx';
import { DiffView } from './DiffView.jsx';
import {
  statusMeta, activityLabel, roleLabel, kindLabel, basisLabel, turnKindLabel,
  formatDuration, formatClock, formatFullTime, formatNumber, shortId, basename,
} from '../format.js';

const HEAD_TITLES = {
  overview: '运行概览',
  agent: '代理详情',
  tool: '工具调用',
  task: '任务详情',
  span: '时间跨度',
  job: '后台任务',
  approval: '审批请求',
  file: '文件变更',
  hint: '推断线索',
};
const ACTION_LABEL = { write: '写入', edit: '编辑', delete: '删除' };

function Section({ title, icon, children }) {
  return (
    <div className="tv-insp-section">
      <div className="tv-insp-section-title">
        {icon ? <Icon name={icon} size={12} /> : null}
        <span>{title}</span>
      </div>
      {children}
    </div>
  );
}

function Note({ children }) {
  return <div className="tv-muted" style={{ fontSize: 11.5, lineHeight: 1.6, marginTop: 6 }}>{children}</div>;
}

export function Inspector({ run, selection, onClose, api, onSelect }) {
  const sel = selection || { kind: 'overview' };
  const [diffState, setDiffState] = useState({ status: 'idle', diff: null, error: null });

  const agent = sel.kind === 'agent' ? (run.agents || []).find((a) => a.id === sel.id) || null : null;
  const tool = sel.kind === 'tool' ? (run.tools || []).find((t) => t.id === sel.id) || null : null;
  const task = sel.kind === 'task' ? (run.tasks || []).find((t) => t.id === sel.id) || null : null;
  const span = sel.kind === 'span' ? (run.spans || []).find((s) => s.key === sel.id) || null : null;
  const job = sel.kind === 'job' ? (run.jobs || []).find((j) => j.id === sel.id) || null : null;
  const approval = sel.kind === 'approval' ? (run.approvals || []).find((a) => a.id === sel.id) || null : null;
  const file = sel.kind === 'file' ? (run.files || []).find((f) => f.id === sel.id) || null : null;
  const hint = sel.kind === 'hint' ? (run.fileHints || []).find((h) => h.id === sel.id) || null : null;

  const fileId = file ? file.id : null;
  const fileSeq = file ? file.seq : null;
  const fileIndex = file ? file.fileIndex : null;
  const fileAgent = file ? file.agentId : null;
  const fileDiffAvailable = file ? file.diffAvailable : false;
  const fileBinary = file ? Boolean(file.binary) : false;
  const fileOversized = file ? Boolean(file.oversized) : false;

  useEffect(() => {
    if (sel.kind !== 'file' || !fileId) {
      setDiffState({ status: 'idle', diff: null, error: null });
      return undefined;
    }
    if (!fileDiffAvailable) {
      setDiffState({
        status: 'unavailable',
        diff: null,
        error: fileBinary ? '二进制文件，不提供文本差异。' : fileOversized ? '文件过大，不提供差异。' : '该文件暂不提供差异。',
      });
      return undefined;
    }
    if (!run.live) {
      setDiffState({ status: 'unavailable', diff: null, error: '文件差异仅对当前进程内的实时会话可用；历史日志不包含文件快照。' });
      return undefined;
    }
    const controller = new AbortController();
    setDiffState({ status: 'loading', diff: null, error: null });
    api.diff({ run: run.id, agent: fileAgent, seq: fileSeq, index: fileIndex }, { signal: controller.signal })
      .then((diff) => {
        if (!controller.signal.aborted) setDiffState({ status: 'ready', diff, error: null });
      })
      .catch((error) => {
        if (error && error.name === 'AbortError') return;
        if (controller.signal.aborted) return;
        setDiffState({ status: 'error', diff: null, error: (error && error.message) || '读取差异失败。' });
      });
    return () => controller.abort();
  }, [sel.kind, fileId, fileSeq, fileIndex, fileAgent, fileDiffAvailable, fileBinary, fileOversized, run.id, run.live, api]);

  const selectAgent = (id) => onSelect && onSelect({ kind: 'agent', id });
  const selectTool = (id) => onSelect && onSelect({ kind: 'tool', id });
  const selectTask = (id) => onSelect && onSelect({ kind: 'task', id });
  const selectJob = (id) => onSelect && onSelect({ kind: 'job', id });
  const selectApproval = (id) => onSelect && onSelect({ kind: 'approval', id });
  const selectSpan = (id) => onSelect && onSelect({ kind: 'span', id });
  const agentById = new Map((run.agents || []).map((a) => [a.id, a]));

  let body = null;

  if (sel.kind === 'overview') {
    const p = run.progress || {};
    const known = Boolean(p.known);
    const stats = run.stats || {};
    const gaps = run.gaps || [];
    const trEntries = Object.entries(run.truncation || {}).filter(([, v]) => typeof v === 'number' && v > 0);
    body = (
      <div className="tv-insp-body">
        <h3 className="tv-insp-title">{run.title || '未命名会话'}</h3>
        <div className="tv-insp-sub">{run.id}</div>
        <div className="tv-chips">
          <StatusBadge status={run.status} />
          <Pill tone={run.live ? 'success' : 'muted'}>{run.live ? '实时会话' : '历史回放'}</Pill>
          <Pill tone="neutral">{activityLabel(run.activity)}</Pill>
          {run.preview ? <Pill tone="warn">合成演示</Pill> : null}
          <Pill tone="neutral">只读观测</Pill>
        </div>
        <Section title="基本信息">
          <KV label="运行 ID"><IdText id={run.id} length={20} /></KV>
          <KV label="标题来源">{run.titleSource || '未知'}</KV>
          <KV label="工作目录" mono>{run.cwd || '未知'}</KV>
          <KV label="创建时间">{formatFullTime(run.createdAt)}</KV>
          <KV label="最近更新">{formatFullTime(run.updatedAt)}</KV>
          <KV label="快照时间">{formatFullTime(run.at)}</KV>
        </Section>
        <Section title="任务进度" icon="check">
          <ProgressBar fraction={p.fraction} known={known} height={8} />
          <div style={{ margin: '6px 0' }}>
            {known
              ? <span><strong>{formatNumber(p.completed)}</strong> / {formatNumber(p.total)} 已完成</span>
              : <span className="tv-muted">未知（不估算百分比）</span>}
          </div>
          <KV label="统计依据">{basisLabel(p.basis)}</KV>
          {!known ? <Note>未观测到团队任务或主代理待办清单时，进度显示为未知，不会用 50% 或估算值填充。</Note> : null}
        </Section>
        <Section title="令牌用量" icon="cpu">
          <KV label="总计">{formatNumber(run.tokens && run.tokens.totalTokens)}</KV>
          <KV label="输入">{formatNumber(run.tokens && run.tokens.inputTokens)}</KV>
          <KV label="输出">{formatNumber(run.tokens && run.tokens.outputTokens)}</KV>
          <KV label="缓存读">{formatNumber(run.tokens && run.tokens.cacheReadTokens)}</KV>
          <KV label="缓存写">{formatNumber(run.tokens && run.tokens.cacheWriteTokens)}</KV>
          <KV label="统计调用数">{formatNumber(run.tokens && run.tokens.calls)}</KV>
        </Section>
        <Section title="观测范围" icon="eye">
          <KV label="代理">{formatNumber(stats.agentCount)}</KV>
          <KV label="团队任务">{formatNumber(stats.taskCount)}（有效 {formatNumber(stats.activeTaskCount)}）</KV>
          <KV label="待办项">{formatNumber(stats.todoCount)}</KV>
          <KV label="工具调用">{formatNumber(stats.toolCount)}</KV>
          <KV label="后台任务">{formatNumber(stats.jobCount)}</KV>
          <KV label="审批">{formatNumber(stats.approvalCount)}（待决 {formatNumber(stats.pendingApprovals)}）</KV>
          <KV label="时间跨度">{formatNumber(stats.spanCount)}</KV>
          <KV label="事件时间线">{formatNumber((run.timeline || []).length)}</KV>
          <KV label="消息文本">{formatNumber((run.messages || []).length)}</KV>
          <KV label="错误">{formatNumber((run.errors || []).length)}</KV>
          <KV label="权威文件">{formatNumber((run.files || []).length)}</KV>
          <KV label="推断线索">{formatNumber((run.fileHints || []).length)}</KV>
          <KV label="任务依赖边">{formatNumber((run.taskEdges || []).length)}</KV>
        </Section>
        <Section title="截断与观测缺口" icon="alert">
          {run.truncated ? (
            <div className="tv-banner tv-banner-warn" style={{ marginBottom: 6 }}>
              <Icon name="alert" size={14} />
              <span>数据已按上限截断，当前展示不是全量。</span>
            </div>
          ) : null}
          {trEntries.length === 0
            ? <div className="tv-muted" style={{ fontSize: 12 }}>没有发生截断。</div>
            : trEntries.map(([key, value]) => <KV key={key} label={key}>{formatNumber(value)}</KV>)}
          <div style={{ marginTop: 8 }}><KV label="缺口数量">{formatNumber(gaps.length)}</KV></div>
          {gaps.slice(0, 4).map((g, i) => <Note key={i}>· {g.message}</Note>)}
          {gaps.length > 4 ? <Note>… 其余 {gaps.length - 4} 条见“消息与缺口”标签页。</Note> : null}
        </Section>
        <Section title="服务端上限" icon="layers">
          <KV label="运行事件">{run.limits ? formatNumber(run.limits.maxRunEvents) : '未知'}</KV>
          <KV label="单会话事件">{run.limits ? formatNumber(run.limits.maxSessionEvents) : '未知'}</KV>
          <KV label="工具调用">{run.limits ? formatNumber(run.limits.maxTools) : '未知'}</KV>
          <KV label="时间线">{run.limits ? formatNumber(run.limits.maxTimeline) : '未知'}</KV>
        </Section>
        <Note>本插件只读观测：不提供暂停、重试、审批或修改会话状态的任何控制接口。</Note>
      </div>
    );
  } else if (sel.kind === 'agent' && agent) {
    const agTools = (run.tools || []).filter((t) => t.agentId === agent.id);
    const ownedTasks = (run.tasks || []).filter((t) => t.kind === 'team' && t.status !== 'deleted' && t.ownerAgentId === agent.id).length;
    body = (
      <div className="tv-insp-body">
        <h3 className="tv-insp-title">{agent.displayName || agent.label || agent.name || shortId(agent.id)}</h3>
        <div className="tv-insp-sub">{roleLabel(agent.role)} · {agent.sessionId || agent.id}</div>
        <div className="tv-chips">
          <StatusBadge status={agent.status} />
          <Pill tone={agent.live ? 'success' : 'muted'}>{agent.live ? '实时' : '历史'}</Pill>
          {agent.catalogOnly ? <Pill tone="warn">仅目录引用</Pill> : null}
          {agent.disposed ? <Pill tone="muted">已释放</Pill> : null}
        </div>
        {(agent.observations || []).map((text, i) => (
          <div key={i} className="tv-banner tv-banner-info" style={{ marginTop: 8, marginBottom: 0 }}>
            <Icon name="info" size={14} />
            <span>{text}</span>
          </div>
        ))}
        <Section title="身份与归属" icon="cpu">
          <KV label="代理 ID"><IdText id={agent.id} length={20} /></KV>
          <KV label="会话 ID" mono>{agent.sessionId || '未知'}</KV>
          <KV label="角色">{roleLabel(agent.role)}</KV>
          <KV label="父代理">{agent.parentId ? <AgentLink agent={agentById.get(agent.parentId)} onSelect={selectAgent} fallbackId={agent.parentId} /> : '—（根代理）'}</KV>
          <KV label="深度">{agent.depth != null ? agent.depth : '未知'}</KV>
          <KV label="模式">{agent.mode || '未知'}</KV>
          <KV label="来源">{agent.origin || '未知'}</KV>
          <KV label="预设">{agent.agentPreset || '未知'}</KV>
          <KV label="提供方">{agent.provider || '未知'}</KV>
          <KV label="模型">{agent.model || '未知'}</KV>
        </Section>
        <Section title="状态与回合" icon="clock">
          <KV label="状态">{statusMeta(agent.status).label}</KV>
          <KV label="状态依据">{agent.statusReason || '—'}</KV>
          <KV label="回合数">{formatNumber(agent.turnCount)}</KV>
          <KV label="当前回合">{agent.currentTurn != null ? agent.currentTurn : '—'}</KV>
          <KV label="最近回合结束">
            {agent.lastTurnEnd
              ? turnKindLabel(agent.lastTurnEnd.kind) + (agent.lastTurnEnd.at ? ' · ' + formatClock(agent.lastTurnEnd.at, true) : '')
              : '未知'}
          </KV>
          <KV label="创建时间">{formatFullTime(agent.createdAt)}</KV>
          <KV label="派生时间">{formatFullTime(agent.spawnedAt)}</KV>
          <KV label="首次事件">{formatFullTime(agent.firstEventAt)}</KV>
          <KV label="最近事件">{formatFullTime(agent.lastEventAt)}{agent.lastEventType ? ' · ' + agent.lastEventType : ''}</KV>
          <KV label="事件计数">{formatNumber(agent.eventCount)}</KV>
        </Section>
        <Section title="工具与令牌" icon="tools">
          <KV label="工具调用">{formatNumber(agent.toolCount)} 次</KV>
          <KV label="待决审批">{formatNumber(agent.pendingApprovals)}</KV>
          <KV label="负责团队任务">{formatNumber(ownedTasks)} 个</KV>
          <KV label="令牌总计">{formatNumber(agent.tokens && agent.tokens.totalTokens)}</KV>
          <KV label="输入 / 输出">{formatNumber(agent.tokens && agent.tokens.inputTokens)} / {formatNumber(agent.tokens && agent.tokens.outputTokens)}</KV>
        </Section>
        {agTools.length > 0 ? (
          <Section title="最近工具调用" icon="terminal">
            <div className="tv-chips">
              {agTools.slice(-8).reverse().map((t) => (
                <button key={t.id} type="button" className="tv-chip tv-mono" onClick={() => selectTool(t.id)} title={t.summary || t.name}>{t.name}</button>
              ))}
            </div>
          </Section>
        ) : null}
      </div>
    );
  } else if (sel.kind === 'tool' && tool) {
    const ag = agentById.get(tool.agentId);
    const relatedJobs = (run.jobs || []).filter((j) => j.toolKey === tool.id || (tool.jobIds || []).includes(j.id));
    const relatedApprovals = (run.approvals || []).filter((a) => a.id === tool.approvalId || (!tool.approvalId && a.agentId === tool.agentId && tool.callId && a.callId === tool.callId));
    const running = tool.status === 'running' || tool.status === 'waiting_approval';
    body = (
      <div className="tv-insp-body">
        <h3 className="tv-insp-title tv-mono" style={{ fontSize: 14 }}>{tool.name || '（未知工具）'}</h3>
        <div className="tv-insp-sub">{tool.id}</div>
        <div className="tv-chips">
          <StatusBadge status={tool.status} />
          {tool.orphan ? <Pill tone="warn">孤立结果（缺少调用记录）</Pill> : null}
          {tool.hasResult ? <Pill tone="neutral">已收到结果</Pill> : null}
          {tool.isError ? <Pill tone="danger">出错</Pill> : null}
        </div>
        <Section title="基本信息" icon="terminal">
          <KV label="调用 ID" mono>{tool.callId || '未知'}</KV>
          <KV label="代理"><AgentLink agent={ag} onSelect={selectAgent} fallbackId={tool.agentId} /></KV>
          <KV label="开始时间">{formatFullTime(tool.startedAt)}</KV>
          <KV label="结束时间">{tool.endedAt != null ? formatFullTime(tool.endedAt) : '未知（尚未观测到结束）'}</KV>
          <KV label="耗时">{running ? '进行中 / 未知' : formatDuration(tool.durationMs)}</KV>
          <KV label="摘要">{tool.summary || '—'}</KV>
        </Section>
        <Section title="参数摘要" icon="terminal">
          {tool.argsPreview
            ? <pre className="tv-pre">{tool.argsPreview}</pre>
            : <div className="tv-muted" style={{ fontSize: 12 }}>{tool.orphan ? '未观测到调用事件，参数未知。' : '没有可展示的参数记录。'}</div>}
          {tool.argsPreviewTruncated ? <Note>参数已截断展示。</Note> : null}
          {(tool.argKeys || []).length > 0 ? (
            <div className="tv-chips" style={{ marginTop: 8 }}>
              {(tool.argKeys || []).map((k) => <span key={k} className="tv-chip tv-mono">{k}</span>)}
            </div>
          ) : null}
        </Section>
        <Section title="结果摘要" icon="check">
          {tool.resultPreview
            ? <pre className="tv-pre">{tool.resultPreview}</pre>
            : <div className="tv-muted" style={{ fontSize: 12 }}>{tool.orphan ? '未观测到结果内容。' : '尚未观测到结果。'}</div>}
          {tool.resultPreviewTruncated ? <Note>结果已截断展示。</Note> : null}
        </Section>
        {tool.error ? (
          <Section title="错误" icon="alert">
            <pre className="tv-pre" style={{ color: 'var(--tv-danger)' }}>{tool.error.text}</pre>
            {tool.error.truncated ? <Note>错误信息已截断。</Note> : null}
          </Section>
        ) : null}
        <Section title="关联对象" icon="link">
          {relatedApprovals.length === 0 && relatedJobs.length === 0 && !tool.approvalStatus ? (
            <div className="tv-muted" style={{ fontSize: 12 }}>没有关联的审批或后台任务。</div>
          ) : null}
          {tool.approvalStatus ? <KV label="审批状态">{tool.approvalStatus}</KV> : null}
          {relatedApprovals.length > 0 ? (
            <KV label="审批请求">
              <div className="tv-chips">
                {relatedApprovals.map((a) => (
                  <button key={a.id} type="button" className="tv-chip" onClick={() => selectApproval(a.id)}>
                    {a.outcome == null ? '等待审批' : statusMeta(a.outcome).label}
                  </button>
                ))}
              </div>
            </KV>
          ) : null}
          {relatedJobs.length > 0 ? (
            <KV label="后台任务">
              <div className="tv-chips">
                {relatedJobs.map((j) => (
                  <button key={j.id} type="button" className="tv-chip" onClick={() => selectJob(j.id)} title={j.id}>
                    {j.label || j.id} · {statusMeta(j.status).label}
                  </button>
                ))}
              </div>
            </KV>
          ) : null}
        </Section>
      </div>
    );
  } else if (sel.kind === 'task' && task) {
    const blockers = (task.blockedByKeys || []).map((key) => ({ key, task: (run.tasks || []).find((t) => t.id === key) || null }));
    const unresolved = task.unresolvedBlockers || [];
    const dependents = (run.tasks || []).filter((t) => t.kind === 'team' && t.status !== 'deleted' && (t.blockedByKeys || []).includes(task.id));
    const ag = task.ownerAgentId ? agentById.get(task.ownerAgentId) : null;
    body = (
      <div className="tv-insp-body">
        <h3 className="tv-insp-title">{task.subject || '（无标题）'}</h3>
        <div className="tv-insp-sub">{task.kind === 'team' ? '团队任务' : '待办项'}{task.taskId ? ' · ' + task.taskId : ''}</div>
        <div className="tv-chips">
          <StatusBadge status={task.status} />
          <Pill tone="neutral">{task.kind === 'team' ? 'team/task 快照' : 'todo/write 快照'}</Pill>
        </div>
        <Section title="基本信息" icon="tasks">
          <KV label="任务 ID" mono>{task.taskId || task.id}</KV>
          {task.kind === 'team' ? <KV label="团队 ID" mono>{task.teamId || '未知'}</KV> : null}
          <KV label="状态">{statusMeta(task.status).label}</KV>
          <KV label="负责代理">
            {task.ownerAgentId
              ? <span><AgentLink agent={ag} onSelect={selectAgent} fallbackId={task.ownerAgentId} />{task.ownerName ? ' · ' + task.ownerName : ''}</span>
              : (task.ownerName || '未分配')}
          </KV>
          <KV label="修订号">{task.revision != null ? task.revision : '未知'}</KV>
          <KV label="创建时间">{formatFullTime(task.createdAt)}</KV>
          <KV label="更新时间">{formatFullTime(task.updatedAt)}</KV>
        </Section>
        <Section title="描述" icon="messages">
          {task.description
            ? <pre className="tv-pre">{task.description}</pre>
            : <div className="tv-muted" style={{ fontSize: 12 }}>没有描述。</div>}
          {task.descriptionTruncated ? <Note>描述已截断展示。</Note> : null}
        </Section>
        {task.kind === 'team' ? (
          <>
            <Section title="写入范围" icon="files">
              {(task.writeScopes || []).length === 0
                ? <div className="tv-muted" style={{ fontSize: 12 }}>未声明写入范围。</div>
                : <div className="tv-chips">{task.writeScopes.map((s) => <span key={s} className="tv-chip tv-mono">{s}</span>)}</div>}
            </Section>
            <Section title="前置依赖（blockedBy）" icon="link">
              {blockers.length === 0 && unresolved.length === 0
                ? <div className="tv-muted" style={{ fontSize: 12 }}>无前置依赖。</div>
                : (
                  <div className="tv-chips">
                    {blockers.map(({ key, task: dep }) => dep ? (
                      <button key={key} type="button" className="tv-chip" onClick={() => selectTask(dep.id)} title={dep.subject}>
                        {dep.taskId || shortId(dep.id, 12)} · {statusMeta(dep.status).label}
                      </button>
                    ) : (
                      <span key={key} className="tv-chip" style={{ borderStyle: 'dashed', color: 'var(--tv-warn)' }} title="在当前任务快照中找不到该前置任务">
                        {shortId(key, 18)} · 未闭合
                      </span>
                    ))}
                  </div>
                )}
              {unresolved.length > 0 ? <Note>有 {unresolved.length} 个前置任务未出现在已观测的任务快照中，无法判断其状态。</Note> : null}
            </Section>
            <Section title="后继任务" icon="link">
              {dependents.length === 0
                ? <div className="tv-muted" style={{ fontSize: 12 }}>没有依赖此任务的后续任务。</div>
                : (
                  <div className="tv-chips">
                    {dependents.map((dep) => (
                      <button key={dep.id} type="button" className="tv-chip" onClick={() => selectTask(dep.id)} title={dep.subject}>
                        {dep.taskId || shortId(dep.id, 12)} · {statusMeta(dep.status).label}
                      </button>
                    ))}
                  </div>
                )}
            </Section>
          </>
        ) : (
          <Note>待办项来自 todo/write 的整表快照，不包含依赖关系，因此不参与任务依赖图，也不构成团队任务进度。</Note>
        )}
      </div>
    );
  } else if (sel.kind === 'span' && span) {
    const ag = agentById.get(span.agentId);
    body = (
      <div className="tv-insp-body">
        <h3 className="tv-insp-title">{span.title || kindLabel(span.kind)}</h3>
        <div className="tv-insp-sub">{span.key}</div>
        <div className="tv-chips">
          <StatusBadge status={span.status} />
          <Pill tone="neutral">{kindLabel(span.kind)}</Pill>
          {span.open ? <Pill tone="warn">尚未观测到结束</Pill> : null}
        </div>
        <Section title="时间跨度" icon="clock">
          <KV label="类型">{kindLabel(span.kind)}</KV>
          <KV label="代理"><AgentLink agent={ag} onSelect={selectAgent} fallbackId={span.agentId} /></KV>
          <KV label="开始时间">{formatFullTime(span.startedAt)}</KV>
          <KV label="结束时间">{span.endedAt != null ? formatFullTime(span.endedAt) : '未知（尚未观测到结束）'}</KV>
          <KV label="耗时">{span.open || span.endedAt == null ? '未知' : formatDuration(span.durationMs)}</KV>
          <KV label="状态">{statusMeta(span.status).label}</KV>
          {span.detail ? <KV label="详情">{span.detail}</KV> : null}
        </Section>
        <Section title="关联对象" icon="link">
          {span.toolKey ? <div style={{ marginBottom: 4 }}><button type="button" className="tv-link" onClick={() => selectTool(span.toolKey)}><Icon name="tools" size={12} />查看工具调用</button></div> : null}
          {span.jobId ? <div style={{ marginBottom: 4 }}><button type="button" className="tv-link" onClick={() => selectJob(span.jobId)}><Icon name="terminal" size={12} />查看后台任务</button></div> : null}
          {span.approvalId ? <div style={{ marginBottom: 4 }}><button type="button" className="tv-link" onClick={() => selectApproval(span.approvalId)}><Icon name="shield" size={12} />查看审批请求</button></div> : null}
          {!span.toolKey && !span.jobId && !span.approvalId ? <div className="tv-muted" style={{ fontSize: 12 }}>没有关联对象。</div> : null}
        </Section>
      </div>
    );
  } else if (sel.kind === 'job' && job) {
    const ag = agentById.get(job.agentId);
    const settled = job.endedAt != null || job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled';
    body = (
      <div className="tv-insp-body">
        <h3 className="tv-insp-title">{job.label || '后台任务'}</h3>
        <div className="tv-insp-sub">{job.id}</div>
        <div className="tv-chips">
          <StatusBadge status={job.status} />
          {job.stub ? <Pill tone="warn">仅有结束事件</Pill> : null}
          {!settled ? <Pill tone="warn">尚未观测到结束</Pill> : null}
        </div>
        <Section title="基本信息" icon="terminal">
          <KV label="任务 ID" mono>{job.id}</KV>
          <KV label="代理"><AgentLink agent={ag} onSelect={selectAgent} fallbackId={job.agentId} /></KV>
          <KV label="类型">{job.kind || '未知'}</KV>
          <KV label="开始时间">{formatFullTime(job.startedAt)}</KV>
          <KV label="结束时间">{job.endedAt != null ? formatFullTime(job.endedAt) : '未知（尚未观测到结束）'}</KV>
          <KV label="耗时">{job.endedAt == null ? '未知' : formatDuration(job.durationMs)}</KV>
          <KV label="所有者">{job.owner || '未知'}</KV>
          {job.toolKey ? <KV label="关联工具"><button type="button" className="tv-link" onClick={() => selectTool(job.toolKey)}><Icon name="tools" size={12} />查看工具调用</button></KV> : null}
        </Section>
        <Section title="任务详情" icon="messages">
          {job.detailPreview
            ? <pre className="tv-pre">{job.detailPreview}</pre>
            : <div className="tv-muted" style={{ fontSize: 12 }}>没有详情记录。</div>}
          {job.detailTruncated ? <Note>详情已截断展示。</Note> : null}
        </Section>
        <Note>后台任务来自 DSH 的 job/registered 与 job/settled 事件；结束状态只取自真实 settle 事件。</Note>
      </div>
    );
  } else if (sel.kind === 'approval' && approval) {
    const ag = agentById.get(approval.agentId);
    body = (
      <div className="tv-insp-body">
        <h3 className="tv-insp-title">审批：{approval.toolName || '未知工具'}</h3>
        <div className="tv-insp-sub">{approval.id}</div>
        <div className="tv-chips">
          {approval.outcome == null
            ? <StatusBadge status="waiting_approval" label="未观测到决定" />
            : <StatusBadge status={approval.outcome} />}
          <Pill tone="neutral">只读记录</Pill>
        </div>
        <Section title="审批信息" icon="shield">
          <KV label="请求 ID" mono>{approval.id}</KV>
          <KV label="工具名" mono>{approval.toolName || '未知'}</KV>
          <KV label="调用 ID" mono>{approval.callId || '未知'}</KV>
          <KV label="代理"><AgentLink agent={ag} onSelect={selectAgent} fallbackId={approval.agentId} /></KV>
          <KV label="请求时间">{formatFullTime(approval.askedAt)}</KV>
          <KV label="决定时间">{approval.decidedAt != null ? formatFullTime(approval.decidedAt) : '未观测到决定'}</KV>
          {approval.toolKey ? <KV label="关联工具"><button type="button" className="tv-link" onClick={() => selectTool(approval.toolKey)}><Icon name="tools" size={12} />查看工具调用</button></KV> : null}
        </Section>
        <Section title="请求原因" icon="messages">
          {approval.reasonPreview
            ? <pre className="tv-pre">{approval.reasonPreview}</pre>
            : <div className="tv-muted" style={{ fontSize: 12 }}>未记录原因。</div>}
          {approval.reasonTruncated ? <Note>原因已截断展示。</Note> : null}
        </Section>
        <Note>审批结果仅记录自 approval/decided 事件。未决审批在实时运行中显示为“等待审批”；历史日志中未观测到决定时，最终结果未知。</Note>
      </div>
    );
  } else if (sel.kind === 'file' && file) {
    const ag = agentById.get(file.agentId);
    body = (
      <div className="tv-insp-body">
        <h3 className="tv-insp-title" style={{ wordBreak: 'break-all' }}>{basename(file.display || file.path) || '文件变更'}</h3>
        <div className="tv-insp-sub">{file.path}</div>
        <div className="tv-chips">
          <Pill tone="success">权威 · workspace/changes</Pill>
          {file.binary ? <Pill tone="neutral">二进制</Pill> : null}
          {file.oversized ? <Pill tone="warn">过大</Pill> : null}
        </div>
        <Section title="文件信息" icon="files">
          <KV label="路径" mono>{file.path}</KV>
          <KV label="代理"><AgentLink agent={ag} onSelect={selectAgent} fallbackId={file.agentId} /></KV>
          <KV label="回合">{file.turn != null ? file.turn : '未知'}</KV>
          <KV label="变更事件序号">{file.seq}</KV>
          <KV label="文件序号">{file.fileIndex}</KV>
          <KV label="增删"><span className="tv-num-add">+{file.added}</span> <span className="tv-num-del">-{file.deleted}</span></KV>
          <KV label="记录时间">{formatFullTime(file.at)}</KV>
        </Section>
        <Section title="文件差异" icon="diff">
          <DiffView
            diff={diffState.diff}
            loading={diffState.status === 'loading'}
            error={diffState.status === 'error' || diffState.status === 'unavailable' ? diffState.error : null}
          />
        </Section>
        <Note>文件汇总与差异读取自 DSH 的 workspaceChanges 服务，只对当前进程内的实时会话可用；历史日志不包含文件快照。</Note>
      </div>
    );
  } else if (sel.kind === 'hint' && hint) {
    const ag = agentById.get(hint.agentId);
    const toolExists = hint.toolKey && (run.tools || []).some((t) => t.id === hint.toolKey);
    body = (
      <div className="tv-insp-body">
        <h3 className="tv-insp-title" style={{ wordBreak: 'break-all' }}>{basename(hint.path) || '推断线索'}</h3>
        <div className="tv-insp-sub">{hint.path}</div>
        <div className="tv-chips">
          <Pill tone="warn">推断线索 · 非权威</Pill>
        </div>
        <div className="tv-banner tv-banner-info" style={{ marginTop: 8 }}>
          <Icon name="info" size={14} />
          <span>该路径由工具调用参数推断而来，不代表文件已实际落盘，也不包含增删行数。</span>
        </div>
        <Section title="线索信息" icon="search">
          <KV label="路径" mono>{hint.path}</KV>
          <KV label="动作">{ACTION_LABEL[hint.action] || hint.action || '未知'}</KV>
          <KV label="来源工具">
            {toolExists
              ? <button type="button" className="tv-link tv-mono" onClick={() => selectTool(hint.toolKey)}>{hint.toolName || shortId(hint.toolKey)}</button>
              : <span className="tv-mono">{hint.toolName || '未知'}</span>}
          </KV>
          <KV label="代理"><AgentLink agent={ag} onSelect={selectAgent} fallbackId={hint.agentId} /></KV>
          <KV label="记录时间">{formatFullTime(hint.at)}</KV>
        </Section>
      </div>
    );
  } else {
    body = (
      <div className="tv-insp-body">
        <EmptyState icon="question" title="未找到所选对象" hint="该对象可能因数据更新或截断已不在当前快照中。">
          <button type="button" className="tv-btn" onClick={onClose}>返回运行概览</button>
        </EmptyState>
      </div>
    );
  }

  const headTitle = HEAD_TITLES[sel.kind] || '详情';
  return (
    <aside className="tv-inspector">
      <div className="tv-insp-head">
        <span>{headTitle}</span>
        {sel.kind !== 'overview' ? (
          <button type="button" className="tv-btn tv-btn-icon" onClick={onClose} title="返回运行概览">
            <Icon name="close" size={14} />
          </button>
        ) : null}
      </div>
      {body}
    </aside>
  );
}
