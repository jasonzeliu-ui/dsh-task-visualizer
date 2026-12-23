import React, { useMemo, useState } from 'react';
import { Icon } from '../icons.jsx';
import { StatusBadge, SectionTitle, EmptyState, Legend, TimeText } from './common.jsx';
import { statusMeta, kindLabel, shortId, formatClock, formatDuration, formatFullTime } from '../format.js';

function clamp01(n) { return Math.max(0, Math.min(1, n)); }

export function TimelineView({ run, selectedSpanKey, onSelectSpan, onSelectEvent }) {
  const [eventLimit, setEventLimit] = useState(200);

  const gantt = useMemo(() => {
    const spans = (run.spans || []).filter((s) => s.startedAt != null && Number.isFinite(s.startedAt));
    const byAgent = new Map();
    for (const s of spans) {
      if (!byAgent.has(s.agentId)) byAgent.set(s.agentId, []);
      byAgent.get(s.agentId).push(s);
    }
    const agentById = new Map((run.agents || []).map((a) => [a.id, a]));
    const order = [];
    for (const a of run.agents || []) if (byAgent.has(a.id)) order.push(a.id);
    for (const key of byAgent.keys()) if (!order.includes(key)) order.push(key);
    if (spans.length === 0) return { rows: [], lo: 0, hi: 1, ticks: [], openCount: 0, bars: 0 };

    let min = Infinity;
    let max = -Infinity;
    let openCount = 0;
    for (const s of spans) {
      min = Math.min(min, s.startedAt);
      const end = s.endedAt != null && Number.isFinite(s.endedAt) ? s.endedAt : null;
      if (end != null) {
        max = Math.max(max, end);
      } else {
        openCount += 1;
        max = Math.max(max, s.startedAt);
      }
    }
    if (openCount > 0) max = Math.max(max, Date.now());
    max = Math.max(max, min + 1000);
    const pad = Math.max(50, (max - min) * 0.01);
    const lo = min - pad;
    const hi = max + pad;
    const tickCount = 6;
    const ticks = [];
    for (let i = 0; i < tickCount; i++) {
      const t = lo + ((hi - lo) * i) / (tickCount - 1);
      ticks.push({ t, left: (i / (tickCount - 1)) * 100 });
    }
    // Overlapping spans (a running turn plus its nested tool calls) must not hide
    // each other: pack them greedily into sub-lanes, earliest start first.
    const rows = order.map((id) => {
      const sorted = byAgent.get(id).slice().sort((a, b) => a.startedAt - b.startedAt || ((a.endedAt ?? Infinity) - (b.endedAt ?? Infinity)));
      const laneEnds = [];
      const placed = sorted.map((s) => {
        const endTs = s.endedAt != null && Number.isFinite(s.endedAt) ? s.endedAt : Infinity;
        let lane = laneEnds.findIndex((laneEnd) => laneEnd <= s.startedAt);
        if (lane === -1) { lane = laneEnds.length; laneEnds.push(endTs); } else { laneEnds[lane] = endTs; }
        return { span: s, lane };
      });
      return { agentId: id, agent: agentById.get(id) || null, placed, laneCount: Math.max(1, laneEnds.length) };
    });
    return { rows, lo, hi, ticks, openCount, bars: spans.length };
  }, [run.spans, run.agents]);

  const events = useMemo(() => {
    const list = (run.timeline || []).slice().reverse();
    return { total: list.length, list: list.slice(0, eventLimit) };
  }, [run.timeline, eventLimit]);

  const agentById = useMemo(() => new Map((run.agents || []).map((a) => [a.id, a])), [run.agents]);

  function barTone(span) {
    return statusMeta(span.status).tone;
  }

  return (
    <div className="tv-stack">
      <div className="tv-card tv-gantt-card">
        <SectionTitle icon="timeline" right={gantt.bars + ' 个时间跨度' + (gantt.openCount ? ' · ' + gantt.openCount + ' 个尚未闭合' : '')}>
          时间线 / 甘特图
        </SectionTitle>
        {gantt.rows.length === 0 ? (
          <EmptyState icon="timeline" title="暂无带时间信息的事件" hint="只有带开始时间的回合、工具、审批与后台任务才会出现在时间线上。" />
        ) : (
          <>
            <div className="tv-gantt-scroll">
              <div className="tv-gantt-inner">
                <div className="tv-gantt-row" style={{ height: 26 }}>
                  <div className="tv-gantt-lane" style={{ alignItems: 'flex-end', fontSize: 11, color: 'var(--tv-text3)' }}>时间轴</div>
                  <div className="tv-gantt-axis" style={{ flex: 1 }}>
                    {gantt.ticks.map((tick, i) => (
                      <div
                        key={i}
                        className="tv-gantt-tick"
                        style={{
                          left: tick.left + '%',
                          transform: i === 0 ? 'none' : i === gantt.ticks.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)',
                          borderLeft: i === 0 ? 'none' : undefined,
                        }}
                        title={formatFullTime(tick.t)}
                      >
                        {formatClock(tick.t, true)}
                      </div>
                    ))}
                  </div>
                </div>
                {gantt.rows.map((row) => {
                  const name = row.agent ? (row.agent.displayName || row.agent.label || row.agent.name || shortId(row.agentId, 10)) : shortId(row.agentId, 10);
                  return (
                    <div key={row.agentId} className="tv-gantt-row" style={{ height: 8 + row.laneCount * 24 }}>
                      <div className="tv-gantt-lane" title={name + ' · ' + row.agentId}>
                        <Icon name="cpu" size={12} />
                        <span className="tv-gantt-lane-name">{name}</span>
                      </div>
                      <div className="tv-gantt-track">
                        {row.placed.map(({ span: s, lane }) => {
                          const start = clamp01((s.startedAt - gantt.lo) / (gantt.hi - gantt.lo));
                          const endTs = s.endedAt != null && Number.isFinite(s.endedAt) ? s.endedAt : gantt.hi;
                          const end = clamp01((endTs - gantt.lo) / (gantt.hi - gantt.lo));
                          const left = start * 100;
                          const width = Math.max(0.5, (end - start) * 100);
                          const label = (s.title || kindLabel(s.kind)) + ' · ' + statusMeta(s.status).label + ' · ' + formatDuration(s.durationMs);
                          return (
                            <button
                              key={s.key}
                              type="button"
                              className={
                                'tv-gantt-bar tv-bar-' + barTone(s) +
                                (s.open ? ' is-open' : '') +
                                (selectedSpanKey === s.key ? ' is-active' : '')
                              }
                              style={{ left: left + '%', width: Math.min(100 - left, width) + '%', top: 4 + lane * 24 + 'px' }}
                              onClick={() => onSelectSpan && onSelectSpan(s.key)}
                              title={label + '\n开始 ' + formatFullTime(s.startedAt) + '\n结束 ' + (s.endedAt != null ? formatFullTime(s.endedAt) : '未知（尚未观测到结束）')}
                            >
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.title || kindLabel(s.kind)}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="tv-graph-legend">
              <Legend items={[
                { tone: 'running', label: '运行中' },
                { tone: 'warn', label: '等待审批/阻塞' },
                { tone: 'success', label: '已完成' },
                { tone: 'danger', label: '失败' },
                { tone: 'unknown', label: '未闭合（斜纹/虚线）' },
              ]} />
              <span>未闭合的条仅按当前时间或时间窗右界截断绘制，不代表真实结束时间或耗时。</span>
            </div>
          </>
        )}
      </div>

      <div className="tv-card" style={{ padding: '10px 12px' }}>
        <SectionTitle icon="messages" right={events.total + ' 条事件 · 最新在前'}>事件流</SectionTitle>
        {events.total === 0 ? (
          <div className="tv-muted" style={{ fontSize: 12 }}>暂无事件。</div>
        ) : (
          <>
            <div className="tv-event-list">
              {events.list.map((ev) => {
                const ag = ev.agentId ? agentById.get(ev.agentId) : null;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    className="tv-event-row"
                    style={{ width: '100%', border: 0, background: 'transparent', color: 'inherit', textAlign: 'left', cursor: 'pointer' }}
                    onClick={() => onSelectEvent && onSelectEvent(ev)}
                    title={ev.title}
                  >
                    <span className="tv-event-time">{formatClock(ev.at)}</span>
                    <span className="tv-event-type">{ev.type}</span>
                    <span className="tv-event-title">
                      {ev.title}
                      {ev.detail ? <span className="tv-event-detail"> — {ev.detail}</span> : null}
                    </span>
                    <span className="tv-event-detail" style={{ flex: 'none', maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {ag ? (ag.displayName || ag.label || shortId(ag.id, 8)) : ''}
                    </span>
                  </button>
                );
              })}
            </div>
            {events.total > events.list.length ? (
              <div className="tv-load-more">
                <button type="button" className="tv-btn" onClick={() => setEventLimit((n) => n + 200)}>
                  显示更多（剩余 {events.total - events.list.length} 条）
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
