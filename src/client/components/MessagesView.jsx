import React, { useMemo } from 'react';
import { Icon } from '../icons.jsx';
import { SectionTitle, EmptyState, AgentLink, Pill } from './common.jsx';
import { shortId, formatClock } from '../format.js';

export function MessagesView({ run, onSelectTool, onSelectAgent }) {
  const agents = useMemo(() => new Map((run.agents || []).map((a) => [a.id, a])), [run.agents]);
  const tools = useMemo(() => new Map((run.tools || []).map((t) => [t.id, t])), [run.tools]);
  const errors = run.errors || [];
  const gaps = run.gaps || [];
  const messages = run.messages || [];

  return (
    <div className="tv-stack">
      <div className="tv-card">
        <SectionTitle icon="alert" right={errors.length + ' 条'}>错误</SectionTitle>
        {errors.length === 0 ? (
          <div className="tv-muted" style={{ fontSize: 12 }}>未观测到错误。</div>
        ) : (
          errors.map((err, i) => {
            const ag = err.agentId ? agents.get(err.agentId) : null;
            const tool = err.toolKey ? tools.get(err.toolKey) : null;
            return (
              <div key={i} className="tv-alert-item">
                <Icon name="alert" size={14} style={{ color: 'var(--tv-danger)' }} />
                <div className="tv-alert-main">
                  <div className="tv-alert-title">{err.title || '错误'}</div>
                  {err.message ? <div className="tv-alert-msg">{err.message}</div> : null}
                  <div className="tv-alert-meta">
                    {formatClock(err.at, true)}
                    {err.kind ? ' · ' + err.kind : ''}
                    {err.agentId ? ' · ' : ''}{err.agentId ? <AgentLink agent={ag} onSelect={(id) => onSelectAgent && onSelectAgent(id)} fallbackId={err.agentId} /> : null}
                    {tool ? <> · <button type="button" className="tv-link" onClick={() => onSelectTool && onSelectTool(tool.id)}>查看工具 {tool.name}</button></> : null}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="tv-card">
        <SectionTitle icon="info" right={gaps.length + ' 条'}>观测缺口与说明</SectionTitle>
        {gaps.length === 0 ? (
          <div className="tv-muted" style={{ fontSize: 12 }}>没有记录到观测缺口。</div>
        ) : (
          gaps.map((gap, i) => {
            const tone = gap.severity === 'error' ? 'danger' : gap.severity === 'warn' ? 'warn' : 'neutral';
            return (
              <div key={i} className="tv-alert-item">
                <Icon name="info" size={14} />
                <div className="tv-alert-main">
                  <div className="tv-alert-title"><Pill tone={tone}>{gap.code || 'gap'}</Pill></div>
                  <div className="tv-alert-msg">{gap.message}</div>
                  {gap.sessionId ? <div className="tv-alert-meta tv-mono">会话 {shortId(gap.sessionId, 18)}</div> : null}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="tv-card">
        <SectionTitle icon="messages" right={messages.length + ' 条'}>消息文本</SectionTitle>
        <div className="tv-banner tv-banner-info">
          <Icon name="shield" size={14} />
          <span>仅展示真实的用户消息与助手面向用户的文本输出。不采集、不展示模型推理内容；每条文本在入库前已脱敏并按长度截断。</span>
        </div>
        {messages.length === 0 ? (
          <div className="tv-muted" style={{ fontSize: 12 }}>暂无消息文本。</div>
        ) : (
          messages.map((msg) => {
            const ag = msg.agentId ? agents.get(msg.agentId) : null;
            return (
              <div key={msg.id} className="tv-msg">
                <div className="tv-msg-head">
                  <span className={'tv-role tv-role-' + (msg.role === 'user' ? 'user' : 'assistant')}>
                    {msg.role === 'user' ? '用户' : '助手'}
                  </span>
                  {msg.agentId ? <AgentLink agent={ag} onSelect={(id) => onSelectAgent && onSelectAgent(id)} fallbackId={msg.agentId} /> : null}
                  <span>{formatClock(msg.at, true)}</span>
                  {msg.truncated ? <Pill tone="warn">已截断</Pill> : null}
                </div>
                <div className="tv-msg-text">{msg.text}</div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
