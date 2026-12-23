import React from 'react';
import { Icon } from '../icons.jsx';
import { buildFlow, blockerLabel } from '../boss.js';

const ARROW_TONES = ['root', 'doing', 'todo', 'done'];

function stateText(node) {
  if (node.tone === 'done') return '已完成';
  if (node.tone === 'doing') return node.statusLabel || '进行中';
  return node.blocked ? '等待前置' : '可开始';
}

function NodeFoot({ node }) {
  const ap = node.tone === 'doing' && node.agentProgress && node.agentProgress.total > 0 ? node.agentProgress : null;
  if (ap) {
    const pct = Math.round((ap.done / ap.total) * 100);
    return (
      <div className="tv-fnode-progress" title="该任务负责人待办清单的完成情况（来自 todo/write 事件）">
        <span>代理待办 {ap.done}/{ap.total}</span>
        <span className="tv-fnode-progress-bar"><span className="tv-fnode-progress-fill" style={{ width: Math.max(pct > 0 ? 3 : 0, pct) + '%' }} /></span>
      </div>
    );
  }
  if (node.tone === 'done') return <div className="tv-fnode-foot is-done"><Icon name="check" size={11} /><span>已完成</span></div>;
  if (node.tone === 'doing') return <div className="tv-fnode-foot"><Icon name="clock" size={11} /><span>{node.statusLabel || '进行中'}</span></div>;
  const blocked = blockerLabel(node);
  if (node.blocked) return <div className="tv-fnode-foot is-blocked"><Icon name="clock" size={11} /><span>等待 {blocked || '前置任务'}</span></div>;
  return <div className="tv-fnode-foot is-ready"><Icon name="play" size={11} /><span>可开始</span></div>;
}

function FlowNode({ node }) {
  const title = (node.taskId ? node.taskId + ' · ' : '') + node.subject + ' · 负责人：' + node.owner;
  return (
    <div
      className={'tv-fnode is-' + node.tone}
      data-task={node.taskId || undefined}
      data-tone={node.tone}
      title={title}
      style={{ left: node.x, top: node.y, width: node.width, height: node.height }}
    >
      <div className="tv-fnode-top">
        <span className="tv-fnode-dot" />
        {node.taskId ? <span className="tv-fnode-id">{node.taskId}</span> : null}
        <span className="tv-fnode-state">{stateText(node)}</span>
      </div>
      <div className="tv-fnode-subject">{node.subject}</div>
      <div className="tv-fnode-meta">
        <span className="tv-fnode-owner"><Icon name="cpu" size={11} />{node.owner}</span>
      </div>
      <NodeFoot node={node} />
    </div>
  );
}

function edgeD(from, to) {
  const x2 = to.x - 5;
  const y2 = to.y + to.h / 2;
  const x1 = from.x;
  const y1 = from.y;
  const dx = Math.max(18, Math.abs(x2 - x1) * 0.55);
  return 'M ' + x1 + ' ' + y1 + ' C ' + (x1 + dx) + ' ' + y1 + ', ' + (x2 - dx) + ' ' + y2 + ', ' + x2 + ' ' + y2;
}

export function BossFlow({ board, goal }) {
  const flow = React.useMemo(() => buildFlow(board), [board]);
  if (!flow) return null;
  const { root, nodes, edges, columns, width, height, hiddenCount, hasCycle, mode } = flow;
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  const rootPoint = { x: root.x + root.width + 2, y: root.y + root.height / 2 };
  const goalText = goal && goal.text ? goal.text : '当前会话目标';
  const total = board.total;
  return (
    <>
      {hasCycle ? (
        <div className="tv-boss-warn-note"><Icon name="alert" size={12} /><span>检测到任务依赖成环，流程图按已记录到的依赖层级展示。</span></div>
      ) : null}
      <div className="tv-flow-scroll">
        <div className="tv-flow" data-flow-mode={mode} data-node-count={nodes.length} style={{ width, height }}>
          <svg className="tv-flow-edges" width={width} height={height} viewBox={'0 0 ' + width + ' ' + height} aria-hidden="true">
            <defs>
              {ARROW_TONES.map((t) => (
                <marker key={t} id={'tv-flow-arrow-' + t} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
                  <path d="M0 0 L10 5 L0 10 z" fill={'var(--tv-flow-' + t + ', #93a4bd)'} />
                </marker>
              ))}
            </defs>
            {edges.map((e, i) => {
              const target = byKey.get(e.to);
              if (!target) return null;
              let src;
              if (e.from === '__root__') src = rootPoint;
              else {
                const n = byKey.get(e.from);
                if (!n) return null;
                src = { x: n.x + n.width, y: n.y + n.height / 2 };
              }
              const d = edgeD(src, { x: target.x, y: target.y, w: target.width, h: target.height });
              return <path key={i} className={'tv-flow-edge is-' + e.tone} d={d} markerEnd={'url(#tv-flow-arrow-' + e.tone + ')'} />;
            })}
          </svg>
          {columns.map((c) => (
            <div key={c.layer} className="tv-flow-col-label" style={{ left: c.x }}>{c.label}</div>
          ))}
          <div
            className="tv-froot"
            title={goalText}
            style={{ left: root.x, top: root.y, width: root.width, height: root.height }}
          >
            <div className="tv-froot-eyebrow"><Icon name="flag" size={11} /><span>目标 GOAL</span></div>
            <div className="tv-froot-text">{goalText}</div>
            <div className="tv-froot-sub">
              <Icon name="layers" size={11} />
              <span>{mode === 'dag' ? '团队任务' : '主代理待办'} {total} 项</span>
            </div>
          </div>
          {nodes.map((n) => <FlowNode key={n.key} node={n} />)}
          {hiddenCount > 0 ? (
            <div className="tv-flow-more" style={{ left: nodes[0].x, top: nodes[nodes.length - 1].y + nodes[nodes.length - 1].height + 8 }}>
              另有 {hiddenCount} 项未展示，可切换到技术详情查看完整清单
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
