import React from 'react';
import { Icon, BrandMark } from '../icons.jsx';
import { StatusBadge, Pill, EmptyState } from './common.jsx';
import { relativeTime, formatClock, statusMeta, shortId } from '../format.js';
import { buildBrief, humanDuration } from '../boss.js';
import { BossFlow } from './BossFlow.jsx';
import { BossAside } from './BossAside.jsx';

const STREAM_LABELS = { connecting: '连接中', open: '实时连接', reconnecting: '重连中', closed: '未连接' };
const RISK_LIMIT = 3;
const ASK_LIMIT = 3;
const NEXT_LIMIT = 4;
const RISK_ICONS = { danger: 'alert', warn: 'alert', info: 'info' };

function runOptionText(r) {
  const title = r.title || '未命名会话';
  const status = statusMeta(r.status).label;
  return (r.live ? '● ' : '') + title + ' · ' + status + (r.preview ? '（合成演示）' : '');
}

function etaCopy(eta) {
  switch (eta.kind) {
    case 'done': return { main: '全部任务已完成', sub: '' };
    case 'closed': return { main: '会话已结束', sub: '' };
    case 'rough': return {
      main: '预计还需约 ' + humanDuration(eta.remainingMs) + '，约 ' + formatClock(eta.etaAt, true) + ' 完成',
      sub: '按已用 ' + humanDuration(eta.elapsedMs) + ' 线性粗估，仅供参考',
    };
    case 'paused': return { main: eta.reason || '暂不估算', sub: '' };
    case 'history': return { main: '历史回放，不估算完成时间', sub: '' };
    default: return { main: eta.reason || '暂无法估算完成时间', sub: '' };
  }
}

function boardNote(board) {
  if (board.total === 0) {
    return '无可展示任务' + (board.deletedCount > 0 ? ' · 已隐藏 ' + board.deletedCount + ' 个已删除任务' : '');
  }
  const src = board.useTeam ? '团队任务 ' + board.total + ' 项' : '代理待办清单 ' + board.total + ' 项';
  return '来源：' + src + (board.deletedCount > 0 ? ' · 已隐藏 ' + board.deletedCount + ' 个已删除任务' : '');
}

function BossBody({ run, brief, onOpenDetails }) {
  const { current, goal, progress, eta, risks, asks, next, board } = brief;
  const pct = progress.known ? Math.round(progress.fraction * 100) : null;
  const etaText = etaCopy(eta);
  const risksShown = risks.slice(0, RISK_LIMIT);
  const asksShown = asks.slice(0, ASK_LIMIT);
  const nextShown = next.slice(0, NEXT_LIMIT);
  const progressCaption = progress.basis === 'team-tasks' ? '按团队任务统计' : progress.basis === 'root-todos' ? '按主代理待办清单统计' : '';
  const nextEmpty = board.total === 0
    ? (run.status === 'completed' || run.status === 'succeeded' ? '无，会话已结束' : '该会话没有记录任务清单，无法给出下一步')
    : '没有待推进的任务';

  return (
    <>
      <div className="tv-boss-layout">
        <div className="tv-boss-main">
      <section className="tv-boss-hero">
        <div className="tv-boss-card tv-boss-now">
          <div className="tv-boss-eyebrow"><Icon name="play" size={12} />当前任务</div>
          <div className="tv-boss-now-line">
            <span className="tv-boss-prefix">{current.prefix}</span>
            <span className="tv-boss-now-title">{current.title}</span>
          </div>
          {current.description && current.description !== current.title ? <div className="tv-boss-now-desc">{current.description}</div> : null}
          <div className="tv-boss-goal">
            <span className="tv-boss-goal-label">目标</span>
            <span className="tv-boss-goal-text">{goal.text}</span>
            <span className="tv-boss-goal-src">{goal.source}</span>
          </div>
          <div className="tv-boss-meta">
            <StatusBadge status={run.status} />
            {run.live
              ? <span className="tv-live"><span className="tv-live-dot" /><span>实时会话</span></span>
              : <Pill tone="muted"><Icon name="clock" size={11} /> 历史回放</Pill>}
            {run.preview ? <Pill tone="warn">合成演示</Pill> : null}
            {current.parallelCount > 0 ? <span className="tv-boss-meta-item">并行 <b>{current.parallelCount}</b> 项</span> : null}
            <span className="tv-boss-meta-item">更新于 {relativeTime(run.updatedAt)}</span>
            <span className="tv-boss-meta-item tv-mono" title={run.id}>#{shortId(run.id, 10)}</span>
          </div>
        </div>

        <div className="tv-boss-card tv-boss-progress">
          <div className="tv-boss-eyebrow"><Icon name="chart" size={12} />当前进度</div>
          {progress.known ? (
            <>
              <div className="tv-boss-pct-row">
                <div className="tv-boss-pct">{pct}<small>%</small></div>
                <div className="tv-boss-pct-frac">已完成 <b>{progress.completed}</b> / {progress.total}</div>
              </div>
              <div className="tv-boss-bar" role="progressbar" aria-label="任务完成进度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                <div className="tv-boss-bar-fill" style={{ width: Math.max(pct > 0 ? 2 : 0, pct) + '%' }} />
              </div>
            </>
          ) : (
            <div className="tv-boss-pct-row">
              <div className="tv-boss-pct tv-boss-pct-none">{run.status === 'completed' || run.status === 'succeeded' ? '已完成' : '未记录任务'}</div>
            </div>
          )}
          <div className="tv-boss-eta">{etaText.main}</div>
          {etaText.sub ? <div className="tv-boss-eta-sub">{etaText.sub}</div> : null}
          {progress.known ? (
            <div className="tv-boss-legend">
              <span className="tv-boss-legend-chip is-doing"><i />进行中 <b>{board.doing.length}</b></span>
              <span className="tv-boss-legend-chip is-todo"><i />待办 <b>{board.todo.length}</b></span>
              <span className="tv-boss-legend-chip is-done"><i />已完成 <b>{board.done.length}</b></span>
              {board.deletedCount > 0 ? <span className="tv-boss-legend-chip is-muted"><i />已删 <b>{board.deletedCount}</b></span> : null}
              {progressCaption ? <span className="tv-boss-legend-note">{progressCaption}</span> : null}
            </div>
          ) : (
            <div className="tv-boss-eta-sub">该会话没有团队任务或待办清单记录，无法计算完成比例。</div>
          )}
        </div>
      </section>

      <section className="tv-boss-card tv-boss-flowcard">
        <div className="tv-boss-flowhead">
          <div className="tv-boss-section-head">
            <span className="tv-boss-section-title">任务流程图</span>
            <span className="tv-boss-section-note">{boardNote(board)}</span>
          </div>
          {board.total > 0 ? (
            <div className="tv-boss-flowlegend" aria-label="任务状态图例">
              <span className="tv-boss-legend-chip is-doing"><i />进行中 <b>{board.doing.length}</b></span>
              <span className="tv-boss-legend-chip is-todo"><i />待办 <b>{board.todo.length}</b></span>
              <span className="tv-boss-legend-chip is-done"><i />已完成 <b>{board.done.length}</b></span>
            </div>
          ) : null}
        </div>
        {board.total === 0 ? (
          <div className="tv-boss-empty">
            该会话没有记录团队任务或待办清单。{run.live ? '' : '历史日志通常只记录会话与工具事件，不包含任务快照。'}
          </div>
        ) : (
          <BossFlow board={board} goal={goal} />
        )}
      </section>

      <section className="tv-boss-grid">
        <div className={'tv-boss-card tv-boss-brief' + (risks.length > 0 ? ' is-risk-' + risks[0].severity : '')}>
          <div className="tv-boss-brief-head"><span className="tv-boss-brief-title"><Icon name="flag" size={13} />关键风险</span>{risks.length > RISK_LIMIT ? <span className="tv-boss-brief-count">共 {risks.length} 项，展示最重要的 {RISK_LIMIT} 项</span> : null}</div>
          {risksShown.length === 0 ? <div className="tv-boss-none">目前没有需要关注的风险。</div> : (
            <ul className="tv-boss-list">
              {risksShown.map((r) => (
                <li key={r.key} className={'tv-boss-item tv-boss-risk is-' + r.severity}>
                  <span className="tv-boss-item-icon"><Icon name={RISK_ICONS[r.severity] || 'info'} size={13} /></span>
                  <div className="tv-boss-item-main">
                    <div className="tv-boss-item-title">{r.title}</div>
                    {r.detail ? <div className="tv-boss-item-detail">{r.detail}</div> : null}
                    <div className="tv-boss-item-response"><span>应对：</span>{r.response}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={'tv-boss-card tv-boss-brief tv-boss-asks' + (asksShown.length > 0 ? ' is-ask' : '')}>
          <div className="tv-boss-brief-head"><span className="tv-boss-brief-title"><Icon name="hand" size={13} />需要支持</span></div>
          {asksShown.length === 0 ? <div className="tv-boss-none">暂无需要您协调或拍板的事项。</div> : (
            <ul className="tv-boss-list">
              {asksShown.map((a) => (
                <li key={a.key} className="tv-boss-item tv-boss-ask">
                  <span className="tv-boss-item-icon"><Icon name="hand" size={13} /></span>
                  <div className="tv-boss-item-main">
                    <div className="tv-boss-item-title">{a.title}</div>
                    <div className="tv-boss-item-detail">{a.detail}</div>
                    {a.hint ? <div className="tv-boss-item-detail tv-boss-item-hint">{a.hint}</div> : null}
                    {a.meta ? <div className="tv-boss-item-meta">{a.meta}</div> : null}
                    <div className="tv-boss-item-action">{a.actionHint}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="tv-boss-card tv-boss-brief is-nextcard">
          <div className="tv-boss-brief-head"><span className="tv-boss-brief-title"><Icon name="arrowRight" size={13} />下一步</span>{next.length > NEXT_LIMIT ? <span className="tv-boss-brief-count">优先展示前 {NEXT_LIMIT} 项</span> : null}</div>
          {nextShown.length === 0 ? <div className="tv-boss-none">{nextEmpty}</div> : (
            <ol className="tv-boss-next">
              {nextShown.map((n, i) => (
                <li key={n.key} className={'tv-boss-next-item is-' + n.state}>
                  <span className="tv-boss-next-num">{i + 1}</span>
                  <div className="tv-boss-next-main">
                    <div className="tv-boss-next-subject">{n.subject}</div>
                    <div className="tv-boss-next-meta">
                      <span className={'tv-boss-next-state is-' + n.state}>{n.stateLabel}</span>
                      <span className="tv-boss-next-owner">{n.owner}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
        </div>
        <BossAside run={run} board={board} />
      </div>

      <footer className="tv-boss-foot">
        <span className="tv-boss-foot-note">只读观测 · 数据来自 DeepSeek Harness 会话事件</span>
        {run.preview ? <span className="tv-boss-foot-note">合成演示数据，仅用于展示界面</span> : null}
        {!run.live && !run.preview ? <span className="tv-boss-foot-note">历史回放：不含实时事件与文件快照</span> : null}
        {run.truncated ? <span className="tv-boss-foot-note">数据已按上限截断</span> : null}
        <button type="button" className="tv-boss-detail-link" onClick={onOpenDetails} title="查看拓扑图、时间线、工具调用、文件与消息等技术细节">
          <Icon name="layers" size={12} /><span>查看技术详情</span><Icon name="arrowRight" size={12} />
        </button>
      </footer>
    </>
  );
}

export function BossView(props) {
  const { run, runState, runs, runsMeta, activeRunId, onSelectRun, streamState, streamError, refreshing, onRefresh, onOpenDetails, capsError, previewMode, caps } = props;
  const now = Date.now();
  const brief = run ? buildBrief(run, now) : null;
  const streamLabel = STREAM_LABELS[streamState] || streamState;
  const streamTitle = streamError ? ('实时通道：' + streamError) : '通过同源 SSE 接收服务端的运行更新通知';
  const runList = Array.isArray(runs) ? runs : [];
  const hasActive = runList.some((r) => r.id === activeRunId);

  let body = null;
  if (runState && runState.error && !run) {
    body = (
      <EmptyState icon="alert" title="无法加载运行快照" hint={runState.error + '（ID：' + (activeRunId || '未知') + '）'}>
        <button type="button" className="tv-btn" onClick={onRefresh}>重试</button>
      </EmptyState>
    );
  } else if (activeRunId && !run) {
    body = (
      <div className="tv-empty" style={{ padding: '72px 16px' }}>
        <div className="tv-empty-icon"><Icon name="spinner" size={22} className="tv-spin" /></div>
        <div className="tv-empty-title">正在加载运行快照…</div>
      </div>
    );
  } else if (!run) {
    body = (
      <EmptyState
        icon="topology"
        title={runsMeta && runsMeta.loading ? '正在读取运行记录…' : '还没有可展示的运行'}
        hint={runsMeta && runsMeta.loading
          ? '正在扫描本机会话日志与实时会话。'
          : '在 DeepSeek Harness 中开始任意会话后，这里会自动出现对应的任务看板：当前任务、进度、风险、需要支持和下一步。本插件只读观测，不修改任何会话。'}
      />
    );
  } else {
    body = <BossBody run={run} brief={brief} now={now} onOpenDetails={onOpenDetails} />;
  }

  return (
    <div className="tv-root tv-root-boss">
      <header className="tv-boss-header">
        <div className="tv-boss-header-left">
          <BrandMark size={24} />
          <span className="tv-boss-brand-title">任务看板</span>
          <span className="tv-boss-brand-sub">DeepSeek Harness</span>
        </div>
        <div className="tv-boss-header-mid">
          <label className="tv-boss-select-wrap" title="切换要查看的会话（只读）">
            <span className="tv-boss-select-label">会话</span>
            <select className="tv-boss-select" value={activeRunId || ''} onChange={(e) => onSelectRun && onSelectRun(e.target.value)} aria-label="选择要查看的会话">
              {!hasActive && activeRunId ? <option value={activeRunId}>{run && run.id === activeRunId ? (run.title || '当前会话') : '当前会话'}</option> : null}
              {runList.length === 0 && !activeRunId ? <option value="">暂无会话</option> : null}
              {runList.map((r) => <option key={r.id} value={r.id}>{runOptionText(r)}</option>)}
            </select>
          </label>
        </div>
        <div className="tv-boss-header-right">
          {previewMode || (caps && caps.preview) ? <Pill tone="warn">演示模式</Pill> : null}
          <span className={'tv-stream-state tv-stream-' + streamState} title={streamTitle}>
            <span className="tv-stream-dot" />
            <span>{streamLabel}</span>
          </span>
          <button type="button" className="tv-btn" onClick={onRefresh} disabled={refreshing} title="刷新会话列表与当前快照">
            <Icon name="refresh" size={14} className={refreshing ? 'tv-spin' : ''} /><span>刷新</span>
          </button>
        </div>
      </header>
      <div className="tv-boss-scroll">
        <div className="tv-boss-inner">
          {capsError ? (
            <div className="tv-banner tv-banner-error">
              <Icon name="alert" size={14} />
              <span>无法读取插件能力信息：{capsError} 部分功能状态未知。</span>
            </div>
          ) : null}
          {body}
        </div>
      </div>
    </div>
  );
}
