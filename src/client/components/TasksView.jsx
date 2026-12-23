import React, { useMemo } from 'react';
import { Icon } from '../icons.jsx';
import { StatusBadge, SectionTitle, EmptyState, AgentLink } from './common.jsx';
import { statusMeta, shortId } from '../format.js';

const CARD_W = 236;
const CARD_H = 96;
const GAP_X = 56;
const GAP_Y = 16;
const PAD_X = 20;
const TOP = 34;
const PAD_BOTTOM = 18;

export function TasksView({ run, selectedTaskId, onSelectTask, onSelectAgent }) {
  const team = useMemo(() => {
    const tasks = (run.tasks || []).filter((t) => t.kind === 'team' && t.status !== 'deleted');
    const byId = new Map(tasks.map((t) => [t.id, t]));
    const memo = new Map();
    const visiting = new Set();
    function depthOf(t) {
      if (memo.has(t.id)) return memo.get(t.id);
      if (visiting.has(t.id)) return 0;
      visiting.add(t.id);
      let d = 0;
      for (const dep of t.blockedByKeys || []) {
        const p = byId.get(dep);
        if (p) d = Math.max(d, depthOf(p) + 1);
      }
      visiting.delete(t.id);
      memo.set(t.id, d);
      return d;
    }
    for (const t of tasks) depthOf(t);
    const columns = new Map();
    let maxLayer = 0;
    let maxRows = 0;
    for (const t of tasks) {
      const d = memo.get(t.id) || 0;
      if (!columns.has(d)) columns.set(d, []);
      columns.get(d).push(t);
    }
    const pos = new Map();
    const layers = Array.from(columns.keys()).sort((a, b) => a - b);
    for (const d of layers) {
      const list = columns.get(d).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0) || String(a.taskId || a.id).localeCompare(String(b.taskId || b.id)));
      maxLayer = Math.max(maxLayer, d);
      maxRows = Math.max(maxRows, list.length);
      list.forEach((t, i) => {
        pos.set(t.id, { x: PAD_X + d * (CARD_W + GAP_X), y: TOP + i * (CARD_H + GAP_Y), layer: d });
      });
    }
    const width = PAD_X * 2 + (maxLayer + 1) * CARD_W + maxLayer * GAP_X;
    const height = TOP + Math.max(1, maxRows) * CARD_H + Math.max(0, maxRows - 1) * GAP_Y + PAD_BOTTOM;
    const deletedCount = (run.tasks || []).filter((t) => t.kind === 'team' && t.status === 'deleted').length;
    return { tasks, byId, pos, layers, width, height, deletedCount, maxLayer };
  }, [run.tasks]);

  const agentById = useMemo(() => new Map((run.agents || []).map((a) => [a.id, a])), [run.agents]);
  const todoGroups = useMemo(() => {
    const map = new Map();
    for (const t of run.tasks || []) {
      if (t.kind !== 'todo') continue;
      const key = t.ownerAgentId || 'unknown';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(t);
    }
    return Array.from(map.entries());
  }, [run.tasks]);

  const teamCount = team.tasks.length;
  const hasTeam = teamCount > 0;

  return (
    <div className="tv-task-layout">
      <div className="tv-card">
        <SectionTitle icon="tasks" right={hasTeam ? teamCount + ' 个团队任务 · 依赖仅来自 blockedBy' : '无团队任务'}>
          团队任务依赖图
        </SectionTitle>
        {!hasTeam ? (
          <EmptyState
            icon="tasks"
            title="没有观测到团队任务"
            hint="DSH 的团队任务来自 agent-team 的 team/task 快照事件。未使用团队任务时，这里保持为空，不会从待办清单推断依赖关系。"
          />
        ) : (
          <>
            {run.taskGraph && run.taskGraph.hasCycle ? (
              <div className="tv-banner tv-banner-warn">
                <Icon name="alert" size={14} />
                <span>任务依赖中检测到循环引用，分层展示可能与真实拓扑不一致；请以右侧任务详情里的 blockedBy 为准。</span>
              </div>
            ) : null}
            {team.deletedCount > 0 ? (
              <div className="tv-muted" style={{ fontSize: 11, marginBottom: 6 }}>已隐藏 {team.deletedCount} 个已删除任务。</div>
            ) : null}
            <div className="tv-dag-scroll">
              <div className="tv-dag" style={{ width: team.width, height: team.height }}>
                <svg className="tv-graph-edges" width={team.width} height={team.height} aria-hidden="true">
                  <defs>
                    <marker id="tv-dag-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                      <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--tv-edge, #93a4bd)" />
                    </marker>
                  </defs>
                  {team.tasks.map((t) => {
                    const to = team.pos.get(t.id);
                    if (!to) return null;
                    const paths = [];
                    for (const dep of t.blockedByKeys || []) {
                      const from = team.pos.get(dep);
                      if (!from) continue;
                      const x1 = from.x + CARD_W;
                      const y1 = from.y + CARD_H / 2;
                      const x2 = to.x - 2;
                      const y2 = to.y + CARD_H / 2;
                      const mid = Math.max(22, (x2 - x1) / 2);
                      const d = 'M ' + x1 + ' ' + y1 + ' C ' + (x1 + mid) + ' ' + y1 + ', ' + (x2 - mid) + ' ' + y2 + ', ' + x2 + ' ' + y2;
              paths.push(<path key={t.id + '<-' + dep} d={d} fill="none" stroke="var(--tv-edge, #93a4bd)" strokeWidth="1.6" markerEnd="url(#tv-dag-arrow)" />);
                    }
                    return paths;
                  })}
                </svg>
                {team.layers.map((d) => (
                  <div key={d} className="tv-dag-col-label" style={{ left: PAD_X + d * (CARD_W + GAP_X) }}>
                    {d === 0 ? '无前置依赖' : '第 ' + (d + 1) + ' 层'}
                  </div>
                ))}
                {team.tasks.map((t) => {
                  const p = team.pos.get(t.id);
                  if (!p) return null;
                  const owner = t.ownerAgentId ? agentById.get(t.ownerAgentId) : null;
                  const active = selectedTaskId === t.id;
                  const unresolved = (t.unresolvedBlockers || []).length;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className={'tv-dag-card is-' + t.status + (active ? ' is-active' : '')}
                      style={{ left: p.x, top: p.y }}
                      onClick={() => onSelectTask && onSelectTask(t.id)}
                      title={t.subject}
                    >
                      <div className="tv-dag-card-top">
                        <span className="tv-dag-id">{t.taskId || shortId(t.id, 14)}</span>
                        <StatusBadge status={t.status} subtle />
                      </div>
                      <div className="tv-dag-subject">{t.subject || '（无标题）'}</div>
                      <div className="tv-dag-foot">
                        <Icon name="cpu" size={11} />
                        <span>{owner ? (owner.displayName || owner.label || owner.name || shortId(owner.id)) : (t.ownerName || '未分配')}</span>
                        {unresolved > 0 ? <span className="tv-warn-text">· {unresolved} 个未闭合前置</span> : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {todoGroups.length > 0 ? (
        <div className="tv-card">
          <SectionTitle icon="check" right="快照行为“最后一次写入生效”，与团队任务无依赖关系">待办清单（todo/write）</SectionTitle>
          <div className="tv-stack">
            {todoGroups.map(([agentId, todos]) => {
              const ag = agentById.get(agentId);
              const done = todos.filter((t) => t.status === 'completed').length;
              return (
                <div key={agentId} className="tv-todo-group">
                  <div className="tv-todo-head">
                    <Icon name="cpu" size={13} />
                    <AgentLink agent={ag} onSelect={onSelectAgent} fallbackId={agentId} />
                    <span className="tv-muted" style={{ fontWeight: 400 }}>· {done}/{todos.length} 已完成</span>
                  </div>
                  {todos.map((t) => {
                    const meta = statusMeta(t.status);
                    return (
                      <div key={t.id} className={'tv-todo-item is-' + t.status}>
                        <Icon name={meta.icon} size={13} className={meta.icon === 'spinner' ? 'tv-spin' : ''} />
                        <span>{t.subject}</span>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
