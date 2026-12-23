import React, { useMemo, useState } from 'react';
import { Icon } from '../icons.jsx';
import { StatusBadge, EmptyState, Pill } from './common.jsx';
import { shortId, formatClock, formatDuration } from '../format.js';

function matchesFilter(tool, filter) {
  if (filter === 'all') return true;
  if (filter === 'active') return tool.status === 'running' || tool.status === 'waiting_approval';
  if (filter === 'completed') return tool.status === 'completed' && !tool.isError;
  if (filter === 'failed') return tool.status === 'failed' || tool.isError;
  return true;
}

export function ToolsView({ run, selectedToolId, onSelectTool }) {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(200);

  const agentById = useMemo(() => new Map((run.agents || []).map((a) => [a.id, a])), [run.agents]);

  const all = useMemo(() => {
    const indexed = (run.tools || []).map((tool, i) => ({ tool, i }));
    indexed.sort((a, b) => ((b.tool.startedAt ?? 0) - (a.tool.startedAt ?? 0)) || (b.i - a.i));
    return indexed.map((x) => x.tool);
  }, [run.tools]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter((tool) => {
      if (!matchesFilter(tool, filter)) return false;
      if (!needle) return true;
      const ag = agentById.get(tool.agentId);
      const hay = [
        tool.name, tool.summary, tool.argsPreview, tool.resultPreview, tool.callId,
        ag ? (ag.displayName || ag.label || ag.name) : '',
      ].filter(Boolean).join(' ').toLowerCase();
      return hay.includes(needle);
    });
  }, [all, filter, q, agentById]);

  const visible = filtered.slice(0, limit);
  const orphans = (run.tools || []).filter((t) => t.orphan).length;

  return (
    <div className="tv-stack">
      <div className="tv-toolbar">
        <div className="tv-search" style={{ width: 230 }}>
          <Icon name="search" size={14} />
          <input value={q} onChange={(e) => { setQ(e.target.value); setLimit(200); }} placeholder="搜索工具名、参数、摘要…" spellCheck={false} />
          {q ? <button type="button" className="tv-search-clear" onClick={() => setQ('')} title="清空"><Icon name="close" size={13} /></button> : null}
        </div>
        <select className="tv-select" value={filter} onChange={(e) => { setFilter(e.target.value); setLimit(200); }} aria-label="按状态筛选工具调用">
          <option value="all">全部状态</option>
          <option value="active">运行中 / 等待审批</option>
          <option value="completed">已完成</option>
          <option value="failed">失败 / 出错</option>
        </select>
        <span className="tv-muted" style={{ fontSize: 11.5 }}>共 {all.length} 次调用，筛选后 {filtered.length} 条</span>
        <span className="tv-toolbar-spacer" />
        {orphans > 0 ? <Pill tone="warn" title="存在只有结果没有调用记录的调用，开始时间与参数未知">孤立结果 {orphans}</Pill> : null}
      </div>

      {filtered.length === 0 ? (
        <div className="tv-card">
          <EmptyState
            icon="tools"
            title={all.length === 0 ? '暂无工具调用' : '没有匹配的工具调用'}
            hint={all.length === 0 ? '尚未观测到 tool/call 事件。' : '尝试调整关键词或状态筛选。'}
          />
        </div>
      ) : (
        <div className="tv-table-wrap" style={{ maxHeight: 640, overflowY: 'auto' }}>
          <table className="tv-table">
            <thead>
              <tr>
                <th>状态</th>
                <th>工具</th>
                <th>摘要</th>
                <th>代理</th>
                <th>开始</th>
                <th>耗时</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((tool) => {
                const ag = agentById.get(tool.agentId);
                const active = selectedToolId === tool.id;
                return (
                  <tr key={tool.id} className={'tv-row-click' + (active ? ' is-active' : '')} onClick={() => onSelectTool && onSelectTool(tool.id)}>
                    <td className="tv-nowrap">
                      <StatusBadge status={tool.status} subtle />
                      {tool.orphan ? <div style={{ marginTop: 3 }}><Pill tone="warn">孤立结果</Pill></div> : null}
                    </td>
                    <td>
                      <div className="tv-cell-main tv-mono">{tool.name || '（未知工具）'}</div>
                      {tool.callId ? <div className="tv-cell-sub tv-mono" title={tool.callId}>{shortId(tool.callId, 14)}</div> : null}
                    </td>
                    <td style={{ maxWidth: 320 }}>
                      <div className="tv-cell-main" style={{ fontWeight: 400 }}>{tool.summary || tool.resultPreview || '—'}</div>
                      {tool.error ? <div className="tv-error-text" style={{ marginTop: 2 }}>{tool.error.text}</div> : null}
                    </td>
                    <td className="tv-nowrap">{ag ? (ag.displayName || ag.label || shortId(ag.id, 8)) : shortId(tool.agentId, 8)}</td>
                    <td className="tv-nowrap tv-mono" style={{ fontSize: 11.5 }}>{formatClock(tool.startedAt, true)}</td>
                    <td className="tv-nowrap tv-mono" style={{ fontSize: 11.5 }}>{tool.status === 'running' || tool.status === 'waiting_approval' ? '进行中' : formatDuration(tool.durationMs)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {filtered.length > visible.length ? (
        <div className="tv-load-more">
          <button type="button" className="tv-btn" onClick={() => setLimit((n) => n + 200)}>显示更多（剩余 {filtered.length - visible.length} 条）</button>
        </div>
      ) : null}
    </div>
  );
}
