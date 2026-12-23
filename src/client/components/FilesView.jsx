import React from 'react';
import { Icon } from '../icons.jsx';
import { SectionTitle, EmptyState, Pill } from './common.jsx';
import { shortId, formatClock, basename } from '../format.js';

const ACTION_LABEL = { write: '写入', edit: '编辑', delete: '删除' };
const ACTION_TONE = { write: 'running', edit: 'warn', delete: 'danger' };

function splitPath(p) {
  if (!p) return { base: '', dir: '' };
  const normalized = p.replace(/\\/g, '/');
  const idx = normalized.lastIndexOf('/');
  if (idx < 0) return { base: p, dir: '' };
  return { base: normalized.slice(idx + 1), dir: normalized.slice(0, idx + 1) };
}

export function FilesView({ run, selectedFileId, onSelectFile, onSelectHint, onSelectTool }) {
  const files = run.files || [];
  const hints = run.fileHints || [];
  const agentById = new Map((run.agents || []).map((a) => [a.id, a]));
  const hasFileGap = (run.gaps || []).some((g) => g.code === 'file-summary-unavailable');

  return (
    <div className="tv-stack">
      <div className="tv-card">
        <SectionTitle icon="files" right={files.length + ' 个文件 · 来源：workspace/changes 快照'}>工作区文件（权威）</SectionTitle>
        {!run.live ? (
          <div className="tv-banner tv-banner-info">
            <Icon name="info" size={14} />
            <span>当前为历史回放：DSH 的历史日志只记录 <span className="tv-mono">workspace/changes</span> 事件（仅有回合号），不含文件快照，因此无法还原历史文件清单与 Diff。</span>
          </div>
        ) : null}
        {hasFileGap ? (
          <div className="tv-banner tv-banner-warn">
            <Icon name="alert" size={14} />
            <span>部分工作区变更事件无法读取权威文件汇总（对应会话已释放或服务不可用），文件列表可能不完整。</span>
          </div>
        ) : null}
        {files.length === 0 ? (
          <EmptyState
            icon="files"
            title="暂无权威文件变更"
            hint={run.live
              ? '当本会话产生 workspace/changes 事件且 DSH 的 workspaceChanges 服务可用时，这里会出现文件清单与增删行数。下方“推断线索”来自工具参数，仅供参考。'
              : '历史日志不包含文件快照。下方可能列出从工具参数推断出的写入线索，它们不代表实际落盘结果。'}
          />
        ) : (
          <div className="tv-table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}>
            <table className="tv-table">
              <thead>
                <tr>
                  <th>文件</th>
                  <th>代理</th>
                  <th>增删</th>
                  <th>标记</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {files.map((file) => {
                  const ag = agentById.get(file.agentId);
                  const active = selectedFileId === file.id;
                  const parts = splitPath(file.display || file.path);
                  return (
                    <tr key={file.id} className={'tv-row-click' + (active ? ' is-active' : '')} onClick={() => onSelectFile && onSelectFile(file.id)}>
                      <td>
                        <div className="tv-cell-main">{parts.base}</div>
                        <div className="tv-cell-sub tv-mono" title={file.path}>{parts.dir}{file.turn != null ? ' · 回合 ' + file.turn : ''}</div>
                      </td>
                      <td className="tv-nowrap">{ag ? (ag.displayName || ag.label || shortId(ag.id, 8)) : shortId(file.agentId, 8)}</td>
                      <td className="tv-nowrap">
                        <span className="tv-num-add">+{file.added}</span>{' '}
                        <span className="tv-num-del">-{file.deleted}</span>
                      </td>
                      <td className="tv-nowrap">
                        {file.binary ? <Pill tone="neutral">二进制</Pill> : null}
                        {file.oversized ? <Pill tone="warn">过大</Pill> : null}
                        {!file.binary && !file.oversized ? <span className="tv-muted">—</span> : null}
                      </td>
                      <td className="tv-nowrap">
                        {file.diffAvailable
                          ? <button type="button" className="tv-btn" onClick={(e) => { e.stopPropagation(); onSelectFile && onSelectFile(file.id); }}><Icon name="diff" size={13} />查看 Diff</button>
                          : <span className="tv-muted">不可用</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="tv-card">
        <SectionTitle icon="search" right={hints.length + ' 条 · 非权威'}>推断的文件线索（来自工具参数）</SectionTitle>
        <div className="tv-banner tv-banner-info">
          <Icon name="info" size={14} />
          <span>以下路径由工具调用参数（如 write / edit / apply_patch / shell 重定向）推断而来，<strong>不代表文件已实际落盘</strong>，也没有增删行数。请以“工作区文件（权威）”为准。</span>
        </div>
        {hints.length === 0 ? (
          <div className="tv-muted" style={{ fontSize: 12 }}>未从工具参数中识别到文件写入线索。</div>
        ) : (
          <div className="tv-table-wrap" style={{ maxHeight: 380, overflowY: 'auto' }}>
            <table className="tv-table">
              <thead>
                <tr>
                  <th>文件</th>
                  <th>动作</th>
                  <th>工具</th>
                  <th>代理</th>
                  <th>时间</th>
                </tr>
              </thead>
              <tbody>
                {hints.map((h) => {
                  const ag = agentById.get(h.agentId);
                  return (
                    <tr key={h.id} className="tv-row-click" onClick={() => onSelectHint && onSelectHint(h.id)}>
                      <td>
                        <div className="tv-cell-main tv-mono" style={{ fontSize: 12 }}>{h.path}</div>
                      </td>
                      <td><Pill tone={ACTION_TONE[h.action] || 'neutral'}>{ACTION_LABEL[h.action] || h.action || '未知'}</Pill></td>
                      <td>
                        <button
                          type="button"
                          className="tv-link tv-mono"
                          onClick={(e) => { e.stopPropagation(); if (h.toolKey) onSelectTool && onSelectTool(h.toolKey); }}
                        >
                          {h.toolName || '（未知）'}
                        </button>
                      </td>
                      <td className="tv-nowrap">{ag ? (ag.displayName || ag.label || shortId(ag.id, 8)) : shortId(h.agentId, 8)}</td>
                      <td className="tv-nowrap tv-mono" style={{ fontSize: 11.5 }}>{formatClock(h.at, true)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
