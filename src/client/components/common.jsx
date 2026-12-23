import React, { useState } from 'react';
import { Icon } from '../icons.jsx';
import { statusMeta, formatClock, formatFullTime, relativeTime, shortId } from '../format.js';

export function StatusBadge({ status, label, subtle = false, className = '', title }) {
  const meta = statusMeta(status);
  return (
    <span className={'tv-badge tv-tone-' + meta.tone + (subtle ? ' tv-badge-subtle' : '') + (className ? ' ' + className : '')} title={title || meta.label}>
      <Icon name={meta.icon} size={12} className={meta.icon === 'spinner' ? 'tv-spin' : ''} />
      <span>{label || meta.label}</span>
    </span>
  );
}

export function Pill({ tone = 'neutral', children, title, className = '' }) {
  return <span className={'tv-badge tv-badge-subtle tv-tone-' + tone + (className ? ' ' + className : '')} title={title || undefined}>{children}</span>;
}

export function LiveDot({ live, label }) {
  if (live) {
    return (
      <span className="tv-live" title="实时会话（Host 当前已加载）">
        <span className="tv-live-dot" />
        <span>{label || '实时'}</span>
      </span>
    );
  }
  return <span className="tv-history" title="来自本机会话日志的历史回放">历史</span>;
}

export function EmptyState({ icon = 'info', title, hint, children }) {
  return (
    <div className="tv-empty">
      <div className="tv-empty-icon"><Icon name={icon} size={22} /></div>
      <div className="tv-empty-title">{title}</div>
      {hint ? <div className="tv-empty-hint">{hint}</div> : null}
      {children}
    </div>
  );
}

export function SectionTitle({ icon, children, right }) {
  return (
    <div className="tv-section-title">
      <span className="tv-section-title-text">{icon ? <Icon name={icon} size={14} /> : null}{children}</span>
      {right ? <span className="tv-section-title-right">{right}</span> : null}
    </div>
  );
}

export function KV({ label, children, mono = false, title }) {
  return (
    <div className="tv-kv" title={title || undefined}>
      <div className="tv-kv-label">{label}</div>
      <div className={'tv-kv-value' + (mono ? ' tv-mono' : '')}>{children}</div>
    </div>
  );
}

export function ProgressBar({ fraction, known = true, height = 6 }) {
  const pct = known && fraction != null && Number.isFinite(fraction) ? Math.max(0, Math.min(100, Math.round(fraction * 100))) : null;
  return (
    <div className={'tv-progress' + (pct == null ? ' tv-progress-unknown' : '')} style={{ height }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct == null ? undefined : pct} aria-valuetext={pct == null ? '未知' : pct + '%'}>
      {pct != null ? <div className="tv-progress-fill" style={{ width: Math.max(pct > 0 ? 2 : 0, pct) + '%' }} /> : null}
    </div>
  );
}

export function TimeText({ ts, mode = 'clock', className = '' }) {
  if (ts == null || !Number.isFinite(ts)) return <span className="tv-muted">未知</span>;
  const text = mode === 'relative' ? relativeTime(ts) : mode === 'full' ? formatFullTime(ts) : formatClock(ts, true);
  return <span className={className} title={formatFullTime(ts)}>{text}</span>;
}

export function CopyButton({ text, label = '复制', small = true }) {
  const [state, setState] = useState('idle');
  async function copy(event) {
    event.stopPropagation();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(String(text));
      } else {
        throw new Error('clipboard unavailable');
      }
      setState('done');
      setTimeout(() => setState('idle'), 1500);
    } catch {
      setState('failed');
      setTimeout(() => setState('idle'), 1500);
    }
  }
  return (
    <button type="button" className={'tv-copy' + (small ? ' tv-copy-sm' : '')} onClick={copy} title={state === 'done' ? '已复制' : state === 'failed' ? '复制失败' : label}>
      <Icon name={state === 'done' ? 'check' : state === 'failed' ? 'x' : 'copy'} size={12} />
      <span>{state === 'done' ? '已复制' : state === 'failed' ? '复制失败' : label}</span>
    </button>
  );
}

export function IdText({ id, length = 12, copy = true }) {
  if (!id) return <span className="tv-muted">未知</span>;
  return (
    <span className="tv-id" title={id}>
      <span className="tv-mono">{shortId(id, length)}</span>
      {copy ? <CopyButton text={id} label="复制 ID" /> : null}
    </span>
  );
}

export function LinkButton({ onClick, children, title }) {
  return <button type="button" className="tv-link" onClick={onClick} title={title || undefined}>{children}</button>;
}

export function AgentLink({ agent, onSelect, fallbackId }) {
  if (!agent && !fallbackId) return <span className="tv-muted">未知</span>;
  if (!agent) return <span className="tv-mono" title={fallbackId}>{shortId(fallbackId, 12)}</span>;
  return (
    <button type="button" className="tv-link tv-agent-link" onClick={() => onSelect && onSelect(agent.id)} title={'查看代理：' + (agent.displayName || agent.id)}>
      <Icon name="cpu" size={12} />
      <span>{agent.displayName || agent.label || agent.name || shortId(agent.id)}</span>
    </button>
  );
}

export function Legend({ items }) {
  return (
    <div className="tv-legend">
      {items.map((item) => (
        <span key={item.label} className="tv-legend-item">
          <span className={'tv-legend-dot tv-dot-' + item.tone} />
          <span>{item.label}</span>
        </span>
      ))}
    </div>
  );
}
