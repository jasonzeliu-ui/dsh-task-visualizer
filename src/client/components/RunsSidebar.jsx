import React from 'react';
import { Icon } from '../icons.jsx';
import { StatusBadge, LiveDot, EmptyState } from './common.jsx';
import { shortId, relativeTime, basename } from '../format.js';

export function RunsSidebar({ runs, total, candidateCount, loading, error, query, onQuery, activeRunId, onSelect, caps }) {
  return (
    <aside className="tv-left">
      <div className="tv-left-head">
        <div className="tv-left-title">
          <span>运行记录</span>
          <span className="tv-muted">{typeof total === 'number' ? total + ' 个' : ''}</span>
        </div>
        <div className="tv-search">
          <Icon name="search" size={14} />
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="搜索标题、ID、工作目录…"
            spellCheck={false}
            aria-label="搜索运行记录"
          />
          {query ? (
            <button type="button" className="tv-search-clear" onClick={() => onQuery('')} title="清空搜索">
              <Icon name="close" size={13} />
            </button>
          ) : null}
        </div>
      </div>
      <div className="tv-runs">
        {loading && runs.length === 0 ? (
          <div className="tv-empty" style={{ padding: '24px 8px' }}>
            <Icon name="spinner" size={18} className="tv-spin" />
            <span>正在加载运行记录…</span>
          </div>
        ) : null}
        {error ? (
          <div className="tv-banner tv-banner-error" style={{ margin: 4 }}>
            <Icon name="alert" size={14} />
            <span>{error}</span>
          </div>
        ) : null}
        {!loading && !error && runs.length === 0 ? (
          <EmptyState
            icon="search"
            title="没有匹配的运行"
            hint={query ? '尝试清空搜索关键词。' : '当前配置的会话目录下没有任何可读取的会话日志。'}
          />
        ) : null}
        {runs.map((run) => {
          const active = run.id === activeRunId;
          const title = run.title || '未命名会话';
          return (
            <button
              key={run.id}
              type="button"
              className={'tv-run-item' + (active ? ' is-active' : '') + (run.live ? ' is-live' : '')}
              onClick={() => onSelect(run.id)}
              title={title}
            >
              <div className="tv-run-title-row">
                <span className="tv-run-title">{title}</span>
                {run.live ? <LiveDot live /> : null}
              </div>
              <div className="tv-run-meta-row">
                <StatusBadge status={run.status} subtle />
                <span className="tv-nowrap">{run.agentCount} 代理</span>
                {run.taskCount ? <span className="tv-nowrap">{run.taskCompleted}/{run.taskCount} 任务</span> : null}
                {run.errorCount ? <span className="tv-nowrap tv-error-text">{run.errorCount} 错误</span> : null}
                <span className="tv-nowrap" style={{ marginLeft: 'auto' }}>{relativeTime(run.updatedAt)}</span>
              </div>
              <div className="tv-run-meta-row">
                <span className="tv-cwd-text" title={run.cwd || undefined}>{run.cwd ? (basename(run.cwd) || run.cwd) : '无工作目录信息'}</span>
                <span className="tv-nowrap" style={{ marginLeft: 'auto' }}>{shortId(run.id, 8)}</span>
              </div>
            </button>
          );
        })}
        {total > runs.length ? (
          <div className="tv-muted" style={{ fontSize: 11, padding: '6px 6px 0' }}>
            仅显示前 {runs.length} 条（共匹配 {total} 条）。可使用上方搜索缩小范围。
          </div>
        ) : null}
      </div>
      <div className="tv-left-foot">
        {caps ? (
          <div>
            模式：只读观测（不提供控制）<br />
            {caps.preview ? '预览模式 · ' : ''}
            {caps.features && caps.features.live ? '实时会话' : '仅历史'} ·{' '}
            {caps.features && caps.features.workspaceDiff ? '工作区 Diff 可用' : '无工作区 Diff'}
          </div>
        ) : (
          <div>正在读取能力信息…</div>
        )}
        {typeof candidateCount === 'number' ? <div>本地已索引 {candidateCount} 个根会话</div> : null}
      </div>
    </aside>
  );
}
