import React, { useMemo } from 'react';
import { Icon } from '../icons.jsx';
import { StatusBadge, SectionTitle, EmptyState, TimeText, Legend } from './common.jsx';
import { statusMeta, roleLabel, shortId, formatClock, formatDuration } from '../format.js';

const NODE_W = 190;
const NODE_H = 80;
const GAP_X = 58;
const GAP_Y = 18;
const PAD = 20;

function buildTreeOrder(agents) {
  const byId = new Map(agents.map((a) => [a.id, a]));
  const children = new Map();
  const roots = [];
  for (const a of agents) {
    if (a.parentId && byId.has(a.parentId) && a.parentId !== a.id) {
      if (!children.has(a.parentId)) children.set(a.parentId, []);
      children.get(a.parentId).push(a);
    } else {
      roots.push(a);
    }
  }
  const cmp = (a, b) => (a.createdAt || 0) - (b.createdAt || 0) || a.id.localeCompare(b.id);
  roots.sort(cmp);
  for (const list of children.values()) list.sort(cmp);
  const ordered = [];
  const seen = new Set();
  function visit(a, depth) {
    if (seen.has(a.id)) return;
    seen.add(a.id);
    ordered.push({ agent: a, depth });
    for (const c of children.get(a.id) || []) visit(c, depth + 1);
  }
  for (const r of roots) visit(r, 0);
  for (const a of agents) if (!seen.has(a.id)) visit(a, 0);
  return ordered;
}

export function TopologyView({ run, selectedAgentId, onSelectAgent, onSelectEvent }) {
  const layout = useMemo(() => {
    const agents = run.agents || [];
    const columns = new Map();
    for (const a of agents) {
      const d = Number.isFinite(a.depth) ? Math.max(0, a.depth) : 0;
      if (!columns.has(d)) columns.set(d, []);
      columns.get(d).push(a);
    }
    const pos = new Map();
    let maxDepth = 0;
    let maxRows = 0;
    for (const [d, list] of columns) {
      list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0) || a.id.localeCompare(b.id));
      maxDepth = Math.max(maxDepth, d);
      maxRows = Math.max(maxRows, list.length);
      list.forEach((a, i) => {
        pos.set(a.id, { x: PAD + d * (NODE_W + GAP_X), y: PAD + i * (NODE_H + GAP_Y), depth: d });
      });
    }
    const width = PAD * 2 + (maxDepth + 1) * NODE_W + maxDepth * GAP_X;
    const height = PAD * 2 + Math.max(1, maxRows) * NODE_H + Math.max(0, maxRows - 1) * GAP_Y;
    return { pos, width, height };
  }, [run.agents]);

  const ordered = useMemo(() => buildTreeOrder(run.agents || []), [run.agents]);
  const agentById = useMemo(() => new Map((run.agents || []).map((a) => [a.id, a])), [run.agents]);
  const recent = useMemo(() => (run.timeline || []).slice(-10).reverse(), [run.timeline]);

  return (
    <div className="tv-activity-body">
      <div className="tv-topo">
        <div className="tv-card tv-tree">
          <SectionTitle icon="tree" right={run.agents.length + ' 个代理'}>代理树</SectionTitle>
          {ordered.length === 0 ? (
            <EmptyState icon="tree" title="暂无代理信息" hint="未观测到会话事件，无法还原代理结构。" />
          ) : (
            ordered.map(({ agent: a, depth }) => {
              const meta = statusMeta(a.status);
              return (
                <button
                  key={a.id}
                  type="button"
                  className={'tv-tree-item' + (selectedAgentId === a.id ? ' is-active' : '')}
                  style={{ paddingLeft: 8 + Math.min(depth, 8) * 14 }}
                  onClick={() => onSelectAgent && onSelectAgent(a.id)}
                  title={a.id}
                >
                  <div className="tv-tree-line">
                    <Icon name={meta.icon} size={13} className={meta.icon === 'spinner' ? 'tv-spin' : ''} />
                    <span className="tv-tree-name">{a.displayName || a.label || a.name || shortId(a.id, 12)}</span>
                  </div>
                  <div className="tv-tree-meta">
                    <span>{roleLabel(a.role)}</span>
                    <span>· {meta.label}</span>
                    {a.toolCount ? <span>· {a.toolCount} 工具</span> : null}
                    {a.model ? <span>· {a.model}</span> : null}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="tv-card">
          <SectionTitle icon="topology" right="连线来自 subagent/catalog 与会话 parentSession">
            代理拓扑
          </SectionTitle>
          {run.agents.length === 0 ? (
            <EmptyState icon="topology" title="暂无拓扑可展示" hint="代理节点只来源于真实会话目录事件，不构造任何未观测到的节点。" />
          ) : (
            <>
              <div className="tv-graph-scroll">
                <div className="tv-graph" style={{ width: layout.width, height: layout.height }}>
                  <svg className="tv-graph-edges" width={layout.width} height={layout.height} aria-hidden="true">
                    <defs>
                      <marker id="tv-topo-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                        <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--tv-edge, #93a4bd)" />
                      </marker>
                    </defs>
                    {run.agents.map((a) => {
                      if (!a.parentId) return null;
                      const p = layout.pos.get(a.parentId);
                      const c = layout.pos.get(a.id);
                      if (!p || !c) return null;
                      const x1 = p.x + NODE_W;
                      const y1 = p.y + NODE_H / 2;
                      const x2 = c.x - 2;
                      const y2 = c.y + NODE_H / 2;
                      const mid = Math.max(24, (x2 - x1) / 2);
                      const d = 'M ' + x1 + ' ' + y1 + ' C ' + (x1 + mid) + ' ' + y1 + ', ' + (x2 - mid) + ' ' + y2 + ', ' + x2 + ' ' + y2;
                      return <path key={a.id} d={d} fill="none" stroke="var(--tv-edge, #93a4bd)" strokeWidth="1.6" markerEnd="url(#tv-topo-arrow)" />;
                    })}
                  </svg>
                  {run.agents.map((a) => {
                    const p = layout.pos.get(a.id);
                    if (!p) return null;
                    const active = selectedAgentId === a.id;
                    const unpublished = a.status === 'unknown';
                    return (
                      <button
                        key={a.id}
                        type="button"
                        className={'tv-node' + (active ? ' is-active' : '') + (unpublished ? ' is-unknown' : '')}
                        style={{ left: p.x, top: p.y }}
                        onClick={() => onSelectAgent && onSelectAgent(a.id)}
                        title={a.id}
                      >
                        <div className="tv-node-top">
                          <span className="tv-node-name">{a.displayName || a.label || a.name || shortId(a.id, 12)}</span>
                        </div>
                        <div className="tv-node-sub">
                          {roleLabel(a.role)}{a.catalogOnly ? ' · 仅目录引用' : ''}{a.model ? ' · ' + a.model : ''}
                        </div>
                        <div className="tv-node-foot">
                          <StatusBadge status={a.status} subtle />
                          <span className="tv-node-badge"><Icon name="tools" size={11} />{a.toolCount || 0}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="tv-graph-legend">
                <Legend
                  items={[
                    { tone: 'running', label: '运行中' },
                    { tone: 'warn', label: '等待审批' },
                    { tone: 'neutral', label: '空闲/待定' },
                    { tone: 'success', label: '完成' },
                    { tone: 'danger', label: '失败' },
                    { tone: 'unknown', label: '未知（虚线）' },
                  ]}
                />
              </div>
            </>
          )}
        </div>
      </div>

      <div className="tv-card">
        <SectionTitle icon="timeline" right="仅展示最近 10 条">最近动态</SectionTitle>
        {recent.length === 0 ? (
          <div className="tv-muted" style={{ fontSize: 12 }}>暂无事件。</div>
        ) : (
          <div className="tv-activity-list">
            {recent.map((ev) => {
              const ag = ev.agentId ? agentById.get(ev.agentId) : null;
              return (
                <button
                  key={ev.id}
                  type="button"
                  className="tv-activity-item"
                  style={{ width: '100%', border: 0, background: 'transparent', color: 'inherit', cursor: 'pointer' }}
                  onClick={() => onSelectEvent && onSelectEvent(ev)}
                  title={ev.title}
                >
                  <span className="tv-activity-time">{formatClock(ev.at)}</span>
                  <span className="tv-activity-agent">{ag ? (ag.displayName || ag.label || shortId(ag.id, 8)) : '—'}</span>
                  <span className="tv-activity-title">
                    {ev.title}
                    {ev.detail ? <span className="tv-activity-detail">{ev.detail}</span> : null}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
