import React from 'react';
import { Icon } from '../icons.jsx';
import { Pill } from './common.jsx';

function normalizeLine(line) {
  if (typeof line !== 'string') return { prefix: ' ', text: String(line == null ? '' : line) };
  const c = line[0];
  if (c === '+' || c === '-' || c === ' ') return { prefix: c, text: line.slice(1) };
  return { prefix: ' ', text: line };
}

export function DiffView({ diff, loading, error }) {
  if (loading) {
    return (
      <div className="tv-muted" style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
        <Icon name="spinner" size={14} className="tv-spin" />正在读取差异…
      </div>
    );
  }
  if (error) {
    return (
      <div className="tv-banner tv-banner-warn">
        <Icon name="alert" size={14} />
        <span>{error}</span>
      </div>
    );
  }
  if (!diff) return null;
  if (diff.kind !== 'text') {
    return (
      <div className="tv-banner tv-banner-info">
        <Icon name="info" size={14} />
        <span>{diff.kind === 'binary' ? '二进制文件，不展示文本差异。' : diff.kind === 'oversized' ? '文件过大，不展示差异。' : '该文件暂不支持展示文本差异。'}</span>
      </div>
    );
  }
  const hunks = Array.isArray(diff.hunks) ? diff.hunks : [];
  return (
    <div className="tv-diff">
      <div className="tv-diff-head">
        <span className="tv-mono" title={diff.path}>{diff.display || diff.path}</span>
        {diff.coarse ? <Pill tone="warn">粗粒度差异</Pill> : null}
        {diff.truncated ? <Pill tone="warn">已截断</Pill> : null}
      </div>
      <div className="tv-diff-wrap">
        {hunks.length === 0 ? (
          <div className="tv-diff-note">没有文本差异。</div>
        ) : (
          hunks.map((hunk, hi) => (
            <div key={hi}>
              <div className="tv-diff-hunk-head">
                {'@@ -' + hunk.oldStart + ',' + hunk.oldLines + ' +' + hunk.newStart + ',' + hunk.newLines + ' @@'}
              </div>
              {(hunk.lines || []).map((line, li) => {
                const { prefix, text } = normalizeLine(line);
                const cls = prefix === '+' ? ' tv-diff-add' : prefix === '-' ? ' tv-diff-del' : '';
                return (
                  <div key={li} className={'tv-diff-line' + cls}>
                    <span className="tv-diff-line-prefix">{prefix}</span>
                    <span className="tv-diff-line-text">{text || ' '}</span>
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>
      {diff.truncated ? <div className="tv-diff-note">差异内容超出服务端长度上限，已截断。</div> : null}
      {diff.coarse && !diff.truncated ? <div className="tv-diff-note">服务端返回的是粗粒度差异，可能不包含逐行上下文。</div> : null}
    </div>
  );
}
