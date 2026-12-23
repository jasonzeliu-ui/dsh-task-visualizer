import React, { useEffect, useState } from 'react';
import { Icon } from '../icons.jsx';
import { buildAgentsSummary, buildDeliverables, buildEvents } from '../boss.js';
import { formatClock } from '../format.js';

const EVENT_WINDOW = 6;
const EVENT_INTERVAL = 2800;
const FILE_LIMIT = 4;

function AgentsCard({ summary }) {
  const c = summary.counts;
  const parts = [];
  if (c.completed) parts.push('已完成 ' + c.completed);
  if (c.idle) parts.push('空闲 ' + c.idle);
  if (c.unknown) parts.push('未知 ' + c.unknown);
  if (c.failed) parts.push('失败 ' + c.failed);
  if (c.other) parts.push('其他 ' + c.other);
  const sub = summary.total === 0 ? '未记录代理' : (parts.join(' · ') || '全部正在执行');
  return (
    <section className="tv-boss-card tv-aside-card tv-agents-card">
      <div className="tv-boss-eyebrow"><Icon name="cpu" size={12} />活跃 Agent</div>
      {summary.total === 0 ? (
        <div className="tv-aside-empty">该会话未记录代理信息。</div>
      ) : (
        <>
          <div className="tv-agents-num"><b>{summary.active}</b><span>/ {summary.total}</span></div>
          <div className="tv-agents-sub">{sub}</div>
          <ul className="tv-agents-list">
            {summary.items.map((a) => (
              <li key={a.id} className="tv-agents-item" title={a.name + ' · ' + a.statusLabel}>
                <span className={'tv-agents-dot is-' + a.tone} />
                <span className="tv-agents-name">{a.name}</span>
                <span className={'tv-agents-state is-' + a.tone}>{a.statusLabel}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function EventsCard({ events, runId, live }) {
  const items = events.items;
  const [offset, setOffset] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const canRotate = items.length > EVENT_WINDOW;
  const positions = Math.max(1, items.length - EVENT_WINDOW + 1);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(Boolean(mq.matches));
    update();
    if (mq.addEventListener) mq.addEventListener('change', update);
    else if (mq.addListener) mq.addListener(update);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', update);
      else if (mq.removeListener) mq.removeListener(update);
    };
  }, []);

  useEffect(() => { setOffset(0); }, [runId, items.length]);

  useEffect(() => {
    if (!canRotate || paused || reduced) return undefined;
    const timer = setInterval(() => setOffset((o) => (o + 1) % positions), EVENT_INTERVAL);
    return () => clearInterval(timer);
  }, [canRotate, paused, reduced, positions, runId]);

  const shown = items.slice(offset, offset + EVENT_WINDOW);
  return (
    <section className="tv-boss-card tv-aside-card tv-events-card">
      <div className="tv-aside-head">
        <div className="tv-boss-eyebrow"><Icon name="timeline" size={12} />实时执行事件</div>
        <div className="tv-aside-tools">
          <span className={'tv-aside-live' + (live ? ' is-live' : '')}>{live ? '实时' : '回放'}</span>
          {canRotate ? (
            <button
              type="button"
              className="tv-aside-iconbtn"
              onClick={() => setPaused((p) => !p)}
              title={paused ? '继续滚动播放' : '暂停滚动播放'}
              aria-label={paused ? '继续滚动播放' : '暂停滚动播放'}
              aria-pressed={paused}
            >
              <Icon name={paused ? 'play' : 'pause'} size={11} />
            </button>
          ) : null}
        </div>
      </div>
      {items.length === 0 ? (
        <div className="tv-aside-empty">该会话暂无执行事件记录。</div>
      ) : (
        <div
          className="tv-events-viewport"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <ul className="tv-events-list" key={offset + ':' + items[0].key}>
            {shown.map((ev, i) => (
              <li key={ev.key + ':' + i} className="tv-ev-row" title={ev.time + ' ' + ev.agent + ' · ' + ev.text}>
                <span className="tv-ev-time">{ev.time}</span>
                <span className={'tv-ev-agent is-' + ev.agentTone}>{ev.agent}</span>
                <span className={'tv-ev-text is-' + ev.tone}>{ev.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="tv-events-foot">
        <span>最近 {events.total} 条事件</span>
        {canRotate ? <span>每 {Math.round(EVENT_INTERVAL / 100) / 10} 秒轮播 · 悬停暂停</span> : null}
      </div>
    </section>
  );
}

function DeliverablesCard({ d, live }) {
  const files = d.files.slice(0, FILE_LIMIT);
  const more = d.fileCount - files.length;
  const empty = d.fileCount === 0 && !d.summary && d.totalTasks === 0;
  return (
    <section className="tv-boss-card tv-aside-card tv-deliver-card">
      <div className="tv-aside-head">
        <div className="tv-boss-eyebrow"><Icon name="box" size={12} />交付结果</div>
        {!empty ? <span className={'tv-deliver-state ' + (d.completed ? 'is-done' : 'is-doing')}>{d.completed ? '已交付' : '产出中'}</span> : null}
      </div>
      {empty ? (
        <div className="tv-aside-empty">{live ? '尚未产生文件或交付说明。' : '历史日志不含文件快照与交付说明。'}</div>
      ) : (
        <>
          <div className="tv-deliver-stats">
            {d.fileCount > 0 ? <span className="tv-deliver-stat"><b>{d.fileCount}</b> 个文件</span> : null}
            {d.fileCount > 0 ? <span className="tv-deliver-diff"><i className="is-add">+{d.added}</i><i className="is-del">-{d.deleted}</i></span> : null}
            {d.totalTasks > 0 ? <span className="tv-deliver-stat">任务 <b>{d.doneTasks}</b> / {d.totalTasks}</span> : null}
          </div>
          {files.length > 0 ? (
            <ul className="tv-deliver-files">
              {files.map((f) => (
                <li key={f.key} className="tv-deliver-file" title={f.display + ' · ' + f.agent}>
                  <Icon name="files" size={12} />
                  <span className="tv-deliver-file-name">{f.base}</span>
                  <span className="tv-deliver-file-agent">{f.agent}</span>
                  <span className="tv-deliver-file-num is-add">+{f.added}</span>
                  <span className="tv-deliver-file-num is-del">-{f.deleted}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {more > 0 ? <div className="tv-deliver-more">另有 {more} 个文件，可在技术详情 → 文件中查看</div> : null}
          {d.summary ? (
            <div className="tv-deliver-summary">
              <div className="tv-deliver-summary-head">
                <span>交付说明</span>
                <span>{d.summaryBy}{d.summaryAt ? ' · ' + formatClock(d.summaryAt) : ''}</span>
              </div>
              <div className="tv-deliver-summary-text" title={d.summary}>{d.summary}</div>
            </div>
          ) : null}
          {d.fileCount === 0 && !d.summary && d.totalTasks > 0 ? (
            <div className="tv-aside-empty">已记录任务，但暂无文件快照或交付说明。</div>
          ) : null}
        </>
      )}
    </section>
  );
}

export function BossAside({ run, board }) {
  const agents = buildAgentsSummary(run);
  const events = buildEvents(run);
  const deliverables = buildDeliverables(run, board);
  return (
    <aside className="tv-boss-aside" aria-label="实时概览">
      <AgentsCard summary={agents} />
      <EventsCard events={events} runId={run.id} live={Boolean(run.live)} />
      <DeliverablesCard d={deliverables} live={Boolean(run.live)} />
    </aside>
  );
}
