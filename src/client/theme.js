const STYLE_ID = 'dsh-task-visualizer-style';

const CSS = `
.tv-root{
  --tv-bg: #f2f5fa;
  --tv-panel: #ffffff;
  --tv-panel2: #f7f9fc;
  --tv-panel3: #e9eff7;
  --tv-border: #e1e8f2;
  --tv-border-soft: #ecf1f7;
  --tv-border-strong: #c3cfdf;
  --tv-text: #0f172a;
  --tv-text2: #41506b;
  --tv-text3: #64748b;
  --tv-brand: #2563eb;
  --tv-brand-2: #4f46e5;
  --tv-brand-soft: rgba(37,99,235,.10);
  --tv-success: #15803d;
  --tv-danger: #dc2626;
  --tv-warn: #b45309;
  --tv-amber: #d97706;
  --tv-running: #2563eb;
  --tv-violet: #6d28d9;
  --tv-teal: #0e7490;
  --tv-edge: #93a4bd;
  --tv-flow-root: #8fa3bf;
  --tv-flow-doing: #3b82f6;
  --tv-flow-todo: #f59e0b;
  --tv-flow-done: #22c55e;
  --tv-hover: rgba(15,23,42,.045);
  --tv-active: #eaf2ff;
  --tv-shadow-sm: 0 1px 2px rgba(15,23,42,.05), 0 1px 3px rgba(15,23,42,.04);
  --tv-shadow-md: 0 6px 18px -6px rgba(15,23,42,.12), 0 1px 3px rgba(15,23,42,.05);
  --tv-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace;
  --tv-radius: 10px;
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  box-sizing: border-box;
  background: var(--tv-bg);
  color: var(--tv-text);
  font-family: system-ui, -apple-system, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif;
  font-size: 13px;
  line-height: 1.5;
  text-align: left;
  -webkit-font-smoothing: antialiased;
}
.tv-root *, .tv-root *::before, .tv-root *::after{ box-sizing: border-box; }
.tv-root button, .tv-root input, .tv-root select{ font: inherit; color: inherit; }
.tv-root button{ cursor: pointer; }
.tv-root ::-webkit-scrollbar{ width: 10px; height: 10px; }
 .tv-root ::-webkit-scrollbar-thumb{ background: #cbd5e1; border-radius: 8px; border: 2px solid transparent; background-clip: padding-box; }
 .tv-root ::-webkit-scrollbar-thumb:hover{ background: #94a3b8; background-clip: padding-box; border: 2px solid transparent; }
.tv-root ::-webkit-scrollbar-track{ background: transparent; }
.tv-mono{ font-family: var(--tv-mono); font-size: 12px; }
.tv-muted{ color: var(--tv-text3); }
.tv-spin{ animation: tv-spin 1.1s linear infinite; }
.tv-icon{ flex: none; display: inline-block; vertical-align: -2px; }
@keyframes tv-spin{ to{ transform: rotate(360deg); } }
@keyframes tv-pulse{ 0%,100%{ opacity: 1; transform: scale(1); } 50%{ opacity: .35; transform: scale(.82); } }

/* header */
 .tv-header{ position: relative; z-index: 2; display: flex; align-items: center; gap: 12px; height: 52px; flex: none; padding: 0 14px; border-bottom: 1px solid var(--tv-border); background: var(--tv-panel); box-shadow: var(--tv-shadow-sm); }
.tv-header-left{ display: flex; align-items: center; gap: 10px; min-width: 0; }
.tv-header-title{ font-size: 14px; font-weight: 650; letter-spacing: .2px; white-space: nowrap; }
.tv-header-sub{ font-size: 11px; color: var(--tv-text3); white-space: nowrap; }
.tv-header-badges{ display: flex; align-items: center; gap: 6px; margin-left: 4px; flex-wrap: nowrap; }
.tv-header-right{ margin-left: auto; display: flex; align-items: center; gap: 8px; }
.tv-stream-state{ display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; color: var(--tv-text3); white-space: nowrap; padding: 0 4px; }
.tv-stream-dot{ width: 7px; height: 7px; border-radius: 50%; background: var(--tv-text3); }
.tv-stream-open .tv-stream-dot{ background: var(--tv-success); box-shadow: 0 0 0 3px color-mix(in srgb, var(--tv-success) 18%, transparent); }
.tv-stream-connecting .tv-stream-dot, .tv-stream-reconnecting .tv-stream-dot{ background: var(--tv-warn); animation: tv-pulse 1.4s ease-in-out infinite; }
.tv-stream-closed .tv-stream-dot{ background: var(--tv-text3); }
 .tv-btn{ display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 30px; padding: 0 10px; border-radius: 9px; border: 1px solid var(--tv-border); background: var(--tv-panel); color: var(--tv-text2); font-size: 12px; white-space: nowrap; box-shadow: 0 1px 2px rgba(15,23,42,.04); transition: background .12s, color .12s, border-color .12s; }
.tv-btn:hover{ background: var(--tv-hover); color: var(--tv-text); }
.tv-btn.is-active{ background: var(--tv-active); color: var(--tv-text); border-color: var(--tv-border-strong); }
.tv-btn.tv-btn-icon{ width: 30px; padding: 0; }
.tv-btn:disabled{ opacity: .45; cursor: default; }
 .tv-btn.tv-btn-primary{ background: linear-gradient(180deg, #3b82f6, #2563eb); border-color: #1d4ed8; color: #fff; box-shadow: 0 1px 2px rgba(37,99,235,.35); }
 .tv-btn.tv-btn-primary:hover{ background: linear-gradient(180deg, #2563eb, #1d4ed8); color: #fff; }
.tv-link{ display: inline-flex; align-items: center; gap: 4px; padding: 0; border: 0; background: transparent; color: var(--tv-brand); font-size: inherit; text-align: left; text-decoration: none; }
.tv-link:hover{ text-decoration: underline; }
.tv-copy{ display: inline-flex; align-items: center; gap: 4px; border: 1px solid transparent; border-radius: 6px; background: transparent; color: var(--tv-text3); font-size: 11px; padding: 1px 5px; }
.tv-copy:hover{ color: var(--tv-text); background: var(--tv-hover); }
.tv-copy.tv-copy-sm{ padding: 1px 4px; }
.tv-id{ display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }

/* badges */
.tv-badge{ display: inline-flex; align-items: center; gap: 4px; height: 20px; padding: 0 7px; border-radius: 999px; border: 1px solid transparent; font-size: 11.5px; line-height: 1; white-space: nowrap; vertical-align: middle; }
.tv-badge.tv-badge-subtle{ background: transparent; }
.tv-tone-success{ color: var(--tv-success); border-color: color-mix(in srgb, var(--tv-success) 38%, transparent); background: color-mix(in srgb, var(--tv-success) 12%, transparent); }
.tv-tone-danger{ color: var(--tv-danger); border-color: color-mix(in srgb, var(--tv-danger) 38%, transparent); background: color-mix(in srgb, var(--tv-danger) 12%, transparent); }
.tv-tone-warn{ color: var(--tv-warn); border-color: color-mix(in srgb, var(--tv-warn) 38%, transparent); background: color-mix(in srgb, var(--tv-warn) 12%, transparent); }
.tv-tone-running{ color: var(--tv-running); border-color: color-mix(in srgb, var(--tv-running) 40%, transparent); background: color-mix(in srgb, var(--tv-running) 12%, transparent); }
.tv-tone-muted{ color: var(--tv-text3); border-color: var(--tv-border); background: color-mix(in srgb, var(--tv-text3) 8%, transparent); }
.tv-tone-neutral{ color: var(--tv-text2); border-color: var(--tv-border); background: color-mix(in srgb, var(--tv-text2) 7%, transparent); }
.tv-tone-unknown{ color: var(--tv-text2); border-style: dashed; border-color: var(--tv-border-strong); background: transparent; }
.tv-badge.tv-badge-subtle{ background: transparent; }
.tv-live{ display: inline-flex; align-items: center; gap: 5px; color: var(--tv-success); font-size: 11.5px; white-space: nowrap; }
.tv-live-dot{ width: 6px; height: 6px; border-radius: 50%; background: var(--tv-success); animation: tv-pulse 1.6s ease-in-out infinite; }
.tv-history{ display: inline-flex; align-items: center; font-size: 11.5px; color: var(--tv-text3); white-space: nowrap; }

/* body layout */
.tv-body{ display: flex; flex: 1; min-height: 0; min-width: 0; }
.tv-left{ display: flex; flex-direction: column; width: 280px; flex: none; min-height: 0; border-right: 1px solid var(--tv-border); background: var(--tv-panel); }
.tv-left-head{ padding: 12px 12px 8px; }
.tv-left-title{ display: flex; align-items: center; justify-content: space-between; font-size: 12px; font-weight: 600; color: var(--tv-text2); margin-bottom: 8px; }
.tv-search{ position: relative; display: flex; align-items: center; }
.tv-search .tv-icon{ position: absolute; left: 9px; color: var(--tv-text3); pointer-events: none; }
.tv-search input{ width: 100%; height: 30px; padding: 0 28px 0 28px; border-radius: 8px; border: 1px solid var(--tv-border); background: var(--tv-bg); color: var(--tv-text); font-size: 12px; outline: none; }
.tv-search input:focus{ border-color: var(--tv-brand); }
.tv-search input::placeholder{ color: var(--tv-text3); }
.tv-search-clear{ position: absolute; right: 4px; width: 22px; height: 22px; border: 0; background: transparent; color: var(--tv-text3); display: inline-flex; align-items: center; justify-content: center; border-radius: 6px; }
.tv-search-clear:hover{ background: var(--tv-hover); color: var(--tv-text); }
.tv-runs{ flex: 1; overflow-y: auto; padding: 4px 8px 10px; display: flex; flex-direction: column; gap: 4px; }
.tv-run-item{ display: block; width: 100%; text-align: left; padding: 8px 9px; border-radius: 8px; border: 1px solid transparent; background: transparent; color: var(--tv-text); }
.tv-run-item:hover{ background: var(--tv-hover); }
 .tv-run-item.is-active{ background: var(--tv-active); border-color: #bfdbfe; }
.tv-run-item.is-live{ box-shadow: inset 2px 0 0 var(--tv-success); }
.tv-run-title-row{ display: flex; align-items: center; gap: 6px; min-width: 0; }
.tv-run-title{ flex: 1; min-width: 0; font-size: 12.5px; font-weight: 560; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tv-run-meta-row{ display: flex; align-items: center; gap: 6px; margin-top: 4px; font-size: 11px; color: var(--tv-text3); min-width: 0; }
.tv-run-meta-row .tv-cwd-text{ overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.tv-left-foot{ flex: none; padding: 8px 12px 10px; border-top: 1px solid var(--tv-border-soft); font-size: 11px; color: var(--tv-text3); line-height: 1.55; }
.tv-left-list{ flex: 1; overflow-y: auto; padding: 8px; display: flex; flex-direction: column; gap: 6px; }

.tv-main{ flex: 1; min-width: 0; min-height: 0; overflow-y: auto; padding: 16px 18px 36px; }
.tv-inspector{ width: 356px; flex: none; min-height: 0; border-left: 1px solid var(--tv-border); background: var(--tv-panel); display: flex; flex-direction: column; }
.tv-insp-head{ flex: none; display: flex; align-items: center; justify-content: space-between; height: 44px; padding: 0 12px 0 14px; border-bottom: 1px solid var(--tv-border-soft); font-size: 12px; font-weight: 600; color: var(--tv-text2); }
.tv-insp-body{ flex: 1; overflow-y: auto; padding: 12px 14px 24px; }
.tv-insp-title{ font-size: 15px; font-weight: 650; line-height: 1.35; word-break: break-word; margin: 0 0 6px; }
.tv-insp-sub{ font-size: 11.5px; color: var(--tv-text3); margin-bottom: 10px; word-break: break-all; }
.tv-insp-section{ padding: 12px 0; border-top: 1px solid var(--tv-border-soft); }
.tv-insp-section:first-of-type{ border-top: 0; padding-top: 4px; }
.tv-insp-section-title{ font-size: 11.5px; font-weight: 600; color: var(--tv-text3); letter-spacing: .4px; margin-bottom: 8px; display: flex; align-items: center; gap: 6px; }
.tv-kv{ display: grid; grid-template-columns: 88px minmax(0, 1fr); gap: 6px 10px; align-items: start; padding: 2px 0; }
.tv-kv-label{ font-size: 11.5px; color: var(--tv-text3); line-height: 1.6; }
.tv-kv-value{ font-size: 12px; color: var(--tv-text); word-break: break-word; min-width: 0; line-height: 1.6; }
.tv-chips{ display: flex; flex-wrap: wrap; gap: 5px; }
.tv-chip{ display: inline-flex; align-items: center; gap: 4px; padding: 2px 7px; border-radius: 6px; border: 1px solid var(--tv-border); background: var(--tv-panel2); font-size: 11.5px; color: var(--tv-text2); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
button.tv-chip:hover{ border-color: var(--tv-brand); color: var(--tv-text); }
.tv-pre{ margin: 0; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--tv-border-soft); background: var(--tv-bg); font-family: var(--tv-mono); font-size: 11.5px; line-height: 1.55; color: var(--tv-text2); white-space: pre-wrap; word-break: break-word; overflow-wrap: anywhere; max-height: 260px; overflow-y: auto; }
.tv-pre.tv-pre-tight{ max-height: 150px; }
.tv-warn-text{ color: var(--tv-warn); font-size: 11.5px; }
.tv-error-text{ color: var(--tv-danger); font-size: 12px; word-break: break-word; }

/* run header + stats */
.tv-run-head{ display: flex; flex-wrap: wrap; align-items: flex-start; gap: 10px 14px; margin-bottom: 12px; }
.tv-run-head-main{ flex: 1; min-width: 240px; }
.tv-run-h1{ font-size: 17px; font-weight: 650; line-height: 1.35; margin: 0 0 6px; word-break: break-word; }
.tv-run-meta-line{ display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; font-size: 11.5px; color: var(--tv-text3); }
.tv-cwd{ display: inline-flex; align-items: center; gap: 4px; min-width: 0; max-width: 100%; }
.tv-cwd .tv-mono{ overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 560px; }
.tv-run-actions{ display: flex; align-items: center; gap: 6px; flex: none; }
.tv-stats{ display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px; margin-bottom: 12px; }
.tv-stat{ padding: 9px 11px; border-radius: 10px; border: 1px solid var(--tv-border); background: var(--tv-panel); min-width: 0; }
.tv-stat-label{ font-size: 11px; color: var(--tv-text3); display: flex; align-items: center; gap: 4px; margin-bottom: 3px; white-space: nowrap; }
.tv-stat-value{ font-size: 18px; font-weight: 650; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tv-stat-value.tv-stat-small{ font-size: 14px; }
.tv-stat-hint{ font-size: 11px; color: var(--tv-text3); margin-top: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tv-stat .tv-progress{ margin-top: 5px; }
.tv-tabs{ display: flex; align-items: center; gap: 2px; border-bottom: 1px solid var(--tv-border); margin-bottom: 12px; overflow-x: auto; }
.tv-tab{ display: inline-flex; align-items: center; gap: 6px; padding: 8px 11px; border: 0; border-bottom: 2px solid transparent; background: transparent; color: var(--tv-text3); font-size: 12.5px; white-space: nowrap; margin-bottom: -1px; }
.tv-tab:hover{ color: var(--tv-text); }
 .tv-tab.is-active{ color: var(--tv-brand); border-bottom-color: var(--tv-brand); font-weight: 650; }
 .tv-tab-count{ display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 17px; padding: 0 5px; border-radius: 999px; background: #eef2f7; border: 1px solid transparent; font-size: 10.5px; color: var(--tv-text2); font-weight: 600; }
.tv-tab-count.tv-count-alert{ color: var(--tv-danger); border-color: color-mix(in srgb, var(--tv-danger) 35%, transparent); }
.tv-tab-body{ min-width: 0; }

.tv-banner{ display: flex; align-items: flex-start; gap: 8px; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--tv-border); background: var(--tv-panel); font-size: 12px; color: var(--tv-text2); margin-bottom: 10px; line-height: 1.55; }
.tv-banner .tv-icon{ margin-top: 2px; }
.tv-banner-warn{ border-color: color-mix(in srgb, var(--tv-warn) 38%, transparent); background: color-mix(in srgb, var(--tv-warn) 9%, transparent); color: var(--tv-text); }
.tv-banner-error{ border-color: color-mix(in srgb, var(--tv-danger) 38%, transparent); background: color-mix(in srgb, var(--tv-danger) 9%, transparent); color: var(--tv-text); }
.tv-banner-info{ border-color: color-mix(in srgb, var(--tv-brand) 32%, transparent); background: color-mix(in srgb, var(--tv-brand) 8%, transparent); }
.tv-banner-title{ font-weight: 600; }

 .tv-card{ border: 1px solid var(--tv-border); border-radius: 12px; background: var(--tv-panel); padding: 12px; min-width: 0; box-shadow: var(--tv-shadow-sm); }
.tv-section-title{ display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; font-weight: 600; color: var(--tv-text2); margin-bottom: 8px; }
.tv-section-title-text{ display: inline-flex; align-items: center; gap: 5px; }
.tv-section-title-right{ font-size: 11px; font-weight: 400; color: var(--tv-text3); }
.tv-empty{ display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 6px; padding: 36px 16px; color: var(--tv-text3); }
.tv-empty-icon{ width: 44px; height: 44px; border-radius: 12px; border: 1px solid var(--tv-border); background: var(--tv-panel); display: flex; align-items: center; justify-content: center; color: var(--tv-text3); margin-bottom: 2px; }
.tv-empty-title{ font-size: 13px; font-weight: 600; color: var(--tv-text2); }
.tv-empty-hint{ font-size: 12px; max-width: 420px; line-height: 1.65; }
.tv-progress{ width: 100%; border-radius: 999px; overflow: hidden; background: var(--tv-panel3); }
.tv-progress-fill{ height: 100%; border-radius: 999px; background: var(--tv-brand); transition: width .25s ease; }
.tv-progress.tv-progress-unknown{ background: transparent; border: 1px dashed var(--tv-border-strong); }

/* topology */
.tv-topo{ display: grid; grid-template-columns: 224px minmax(0, 1fr); gap: 12px; align-items: start; }
.tv-tree{ padding: 8px; }
.tv-tree-item{ display: flex; flex-direction: column; gap: 2px; width: 100%; text-align: left; border: 1px solid transparent; background: transparent; border-radius: 8px; padding: 6px 8px; margin-bottom: 2px; color: var(--tv-text); }
.tv-tree-item:hover{ background: var(--tv-hover); }
.tv-tree-item.is-active{ background: var(--tv-active); border-color: var(--tv-border-strong); }
.tv-tree-line{ display: flex; align-items: center; gap: 6px; min-width: 0; }
.tv-tree-name{ font-size: 12px; font-weight: 560; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; min-width: 0; }
.tv-tree-meta{ display: flex; align-items: center; gap: 5px; font-size: 11px; color: var(--tv-text3); padding-left: 20px; flex-wrap: wrap; }
 .tv-graph-scroll{ overflow: auto; border: 1px solid var(--tv-border-soft); border-radius: 12px; background: radial-gradient(circle at 1px 1px, rgba(100,116,139,.22) 1px, transparent 0) 0 0 / 18px 18px, #f8fafd; max-height: 520px; }
.tv-graph{ position: relative; }
.tv-graph-edges{ position: absolute; inset: 0; pointer-events: none; overflow: visible; }
 .tv-node{ position: absolute; width: 190px; padding: 8px 10px 9px; border-radius: 12px; border: 1px solid var(--tv-border); background: var(--tv-panel); color: var(--tv-text); text-align: left; box-shadow: var(--tv-shadow-sm); transition: border-color .12s, box-shadow .12s, transform .12s; }
 .tv-node:hover{ border-color: var(--tv-border-strong); box-shadow: var(--tv-shadow-md); transform: translateY(-1px); }
 .tv-node.is-active{ border-color: var(--tv-brand); box-shadow: 0 0 0 3px rgba(37,99,235,.16), var(--tv-shadow-md); }
.tv-node.is-unknown{ border-style: dashed; }
.tv-node-top{ display: flex; align-items: center; gap: 6px; min-width: 0; }
.tv-node-name{ font-size: 12.5px; font-weight: 620; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; min-width: 0; }
.tv-node-sub{ font-size: 11px; color: var(--tv-text3); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tv-node-foot{ display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: 6px; font-size: 11px; color: var(--tv-text3); }
.tv-node-badge{ display: inline-flex; align-items: center; gap: 3px; white-space: nowrap; }
.tv-graph-legend{ display: flex; flex-wrap: wrap; gap: 10px 14px; margin-top: 8px; font-size: 11px; color: var(--tv-text3); }
.tv-legend{ display: inline-flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; }
.tv-legend-item{ display: inline-flex; align-items: center; gap: 5px; font-size: 11px; color: var(--tv-text3); }
.tv-legend-dot{ width: 7px; height: 7px; border-radius: 50%; background: var(--tv-text3); }
.tv-dot-success{ background: var(--tv-success); }
.tv-dot-danger{ background: var(--tv-danger); }
.tv-dot-warn{ background: var(--tv-warn); }
.tv-dot-running{ background: var(--tv-running); }
.tv-dot-neutral{ background: var(--tv-text3); }
.tv-dot-unknown{ background: transparent; border: 1px dashed var(--tv-text3); }
.tv-activity-list{ display: flex; flex-direction: column; gap: 2px; }
.tv-activity-item{ display: flex; align-items: baseline; gap: 8px; padding: 4px 4px; border-radius: 6px; font-size: 12px; }
.tv-activity-item:hover{ background: var(--tv-hover); }
.tv-activity-time{ flex: none; font-family: var(--tv-mono); font-size: 11px; color: var(--tv-text3); width: 62px; }
.tv-activity-agent{ flex: none; font-size: 11px; color: var(--tv-text2); max-width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tv-activity-title{ flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tv-activity-detail{ color: var(--tv-text3); font-size: 11px; margin-left: 4px; }
.tv-activity-body{ display: flex; flex-direction: column; gap: 8px; }

/* tasks / DAG */
.tv-task-layout{ display: flex; flex-direction: column; gap: 12px; }
 .tv-dag-scroll{ overflow: auto; border: 1px solid var(--tv-border-soft); border-radius: 12px; background: #f8fafd; max-height: 560px; }
.tv-dag{ position: relative; }
.tv-dag-col-label{ position: absolute; top: 8px; font-size: 11px; color: var(--tv-text3); font-weight: 600; letter-spacing: .3px; white-space: nowrap; }
 .tv-dag-card{ position: absolute; width: 236px; height: 96px; padding: 8px 10px; border-radius: 12px; border: 1px solid var(--tv-border); background: var(--tv-panel); color: var(--tv-text); text-align: left; overflow: hidden; display: flex; flex-direction: column; gap: 4px; box-shadow: var(--tv-shadow-sm); }
 .tv-dag-card:hover{ border-color: var(--tv-border-strong); box-shadow: var(--tv-shadow-md); }
 .tv-dag-card.is-active{ border-color: var(--tv-brand); box-shadow: 0 0 0 3px rgba(37,99,235,.16), var(--tv-shadow-md); }
 .tv-dag-card.is-pending{ border-style: dashed; border-color: var(--tv-border-strong); background: var(--tv-panel2); }
 .tv-dag-card.is-in_progress{ border-color: #93c5fd; background: linear-gradient(180deg, #eff6ff, #fff 75%); }
 .tv-dag-card.is-completed{ border-color: #86efac; background: linear-gradient(180deg, #f0fdf4, #fff 75%); }
.tv-dag-card-top{ display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.tv-dag-id{ font-family: var(--tv-mono); font-size: 10.5px; color: var(--tv-text3); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tv-dag-subject{ font-size: 12.5px; font-weight: 600; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.tv-dag-foot{ display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--tv-text3); margin-top: auto; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
 .tv-todo-group{ padding: 10px 12px; border: 1px solid var(--tv-border); border-radius: 12px; background: var(--tv-panel); box-shadow: var(--tv-shadow-sm); }
.tv-todo-head{ display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: var(--tv-text2); margin-bottom: 6px; }
.tv-todo-item{ display: flex; align-items: flex-start; gap: 7px; padding: 3px 0; font-size: 12px; line-height: 1.55; }
.tv-todo-item .tv-icon{ margin-top: 2px; }
.tv-todo-item.is-completed{ color: var(--tv-text3); text-decoration: line-through; }
.tv-todo-item.is-in_progress{ color: var(--tv-text); font-weight: 560; }

/* timeline */
.tv-gantt-card{ padding: 10px 12px; }
.tv-toolbar{ display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 10px; }
.tv-toolbar-spacer{ flex: 1; }
.tv-input, .tv-select{ height: 28px; padding: 0 8px; border-radius: 7px; border: 1px solid var(--tv-border); background: var(--tv-bg); color: var(--tv-text); font-size: 12px; outline: none; }
.tv-input:focus, .tv-select:focus{ border-color: var(--tv-brand); }
.tv-input{ min-width: 180px; }
.tv-input.tv-input-sm{ min-width: 140px; width: 160px; }
.tv-select{ padding-right: 22px; max-width: 220px; }
 .tv-gantt-scroll{ overflow: auto; border: 1px solid var(--tv-border-soft); border-radius: 12px; background: var(--tv-panel); max-height: 440px; }
.tv-gantt-inner{ position: relative; min-width: 100%; }
 .tv-gantt-axis{ position: relative; height: 26px; border-bottom: 1px solid var(--tv-border-soft); background: var(--tv-panel2); }
.tv-gantt-tick{ position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--tv-border-soft); padding: 5px 0 0 4px; font-size: 10.5px; font-family: var(--tv-mono); color: var(--tv-text3); white-space: nowrap; }
.tv-gantt-row{ display: flex; align-items: stretch; height: 30px; }
 .tv-gantt-row:nth-child(even){ background: #f8fafd; }
.tv-gantt-lane{ position: sticky; left: 0; z-index: 2; width: 168px; flex: none; padding: 0 8px; display: flex; align-items: center; gap: 6px; font-size: 11.5px; border-right: 1px solid var(--tv-border-soft); background: var(--tv-panel); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.tv-gantt-lane-name{ overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.tv-gantt-track{ position: relative; flex: 1; min-width: 0; }
.tv-gantt-gridline{ position: absolute; top: 0; bottom: 0; width: 1px; background: var(--tv-border-soft); pointer-events: none; }
.tv-gantt-now{ position: absolute; top: 0; bottom: 0; width: 1px; background: var(--tv-danger); opacity: .8; pointer-events: none; z-index: 1; }
.tv-gantt-bar{ position: absolute; top: 5px; height: 20px; border-radius: 5px; border: 1px solid transparent; padding: 0 5px; display: flex; align-items: center; overflow: hidden; white-space: nowrap; font-size: 10.5px; line-height: 1; text-align: left; min-width: 3px; }
 .tv-gantt-bar:hover{ filter: brightness(.96); z-index: 3; }
 .tv-gantt-bar.is-open{ background-image: repeating-linear-gradient(135deg, rgba(15,23,42,.13) 0 4px, transparent 4px 8px); border-style: dashed; }
.tv-gantt-bar.is-active{ box-shadow: 0 0 0 2px color-mix(in srgb, var(--tv-brand) 45%, transparent); z-index: 3; }
 .tv-bar-success{ background: color-mix(in srgb, var(--tv-flow-done) 30%, #fff); color: #14532d; border-color: color-mix(in srgb, var(--tv-flow-done) 55%, transparent); }
 .tv-bar-danger{ background: color-mix(in srgb, #ef4444 24%, #fff); color: #7f1d1d; border-color: color-mix(in srgb, #ef4444 45%, transparent); }
 .tv-bar-warn{ background: color-mix(in srgb, var(--tv-amber) 24%, #fff); color: #78350f; border-color: color-mix(in srgb, var(--tv-amber) 50%, transparent); }
 .tv-bar-running{ background: color-mix(in srgb, var(--tv-flow-doing) 22%, #fff); color: #1e3a8a; border-color: color-mix(in srgb, var(--tv-flow-doing) 55%, transparent); }
 .tv-bar-muted{ background: #e8edf5; color: var(--tv-text2); border-color: var(--tv-border-strong); }
.tv-bar-unknown{ background: transparent; color: var(--tv-text2); border-color: var(--tv-border-strong); border-style: dashed; }
.tv-bar-neutral{ background: var(--tv-panel3); color: var(--tv-text); border-color: var(--tv-border-strong); }
.tv-event-list{ display: flex; flex-direction: column; gap: 1px; }
.tv-event-row{ display: flex; align-items: baseline; gap: 8px; padding: 5px 6px; border-radius: 6px; font-size: 12px; }
.tv-event-row:hover{ background: var(--tv-hover); }
.tv-event-time{ flex: none; width: 62px; font-family: var(--tv-mono); font-size: 11px; color: var(--tv-text3); }
.tv-event-type{ flex: none; width: 128px; font-size: 11px; color: var(--tv-text3); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tv-event-title{ flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tv-event-detail{ color: var(--tv-text3); }
.tv-load-more{ display: flex; justify-content: center; padding: 8px; }

/* tables */
 .tv-table-wrap{ overflow-x: auto; border: 1px solid var(--tv-border); border-radius: 12px; background: var(--tv-panel); box-shadow: var(--tv-shadow-sm); }
.tv-table{ width: 100%; border-collapse: collapse; font-size: 12px; }
 .tv-table th{ text-align: left; font-weight: 650; font-size: 11px; color: var(--tv-text2); padding: 8px 10px; border-bottom: 1px solid var(--tv-border); white-space: nowrap; background: #f6f8fc; position: sticky; top: 0; z-index: 1; }
.tv-table td{ padding: 7px 10px; border-bottom: 1px solid var(--tv-border-soft); vertical-align: top; }
.tv-table tr:last-child td{ border-bottom: 0; }
.tv-table tbody tr.tv-row-click{ cursor: pointer; }
.tv-table tbody tr.tv-row-click:hover{ background: var(--tv-hover); }
.tv-table tbody tr.is-active{ background: var(--tv-active); }
.tv-cell-main{ font-weight: 560; word-break: break-word; }
.tv-cell-sub{ font-size: 11px; color: var(--tv-text3); word-break: break-word; }
.tv-nowrap{ white-space: nowrap; }
.tv-num-add{ color: var(--tv-success); font-family: var(--tv-mono); font-size: 11.5px; }
.tv-num-del{ color: var(--tv-danger); font-family: var(--tv-mono); font-size: 11.5px; }

/* messages */
 .tv-msg{ padding: 9px 11px; border: 1px solid var(--tv-border); border-radius: 12px; background: var(--tv-panel); margin-bottom: 8px; box-shadow: var(--tv-shadow-sm); }
.tv-msg-head{ display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-bottom: 5px; font-size: 11px; color: var(--tv-text3); }
.tv-role{ display: inline-flex; align-items: center; padding: 1px 7px; border-radius: 999px; font-size: 11px; font-weight: 600; }
.tv-role-user{ background: color-mix(in srgb, var(--tv-brand) 16%, transparent); color: var(--tv-brand); }
.tv-role-assistant{ background: color-mix(in srgb, var(--tv-success) 14%, transparent); color: var(--tv-success); }
.tv-msg-text{ font-size: 12.5px; white-space: pre-wrap; word-break: break-word; line-height: 1.6; }
.tv-alert-item{ display: flex; align-items: flex-start; gap: 8px; padding: 7px 9px; border-radius: 8px; border: 1px solid var(--tv-border-soft); background: var(--tv-panel); margin-bottom: 6px; font-size: 12px; }
.tv-alert-item .tv-icon{ margin-top: 2px; }
.tv-alert-main{ flex: 1; min-width: 0; }
.tv-alert-title{ font-weight: 600; }
.tv-alert-msg{ color: var(--tv-text2); word-break: break-word; }
.tv-alert-meta{ font-size: 11px; color: var(--tv-text3); margin-top: 2px; }
.tv-stack{ display: flex; flex-direction: column; gap: 12px; }

/* diff */
 .tv-diff{ border: 1px solid var(--tv-border); border-radius: 8px; overflow: hidden; background: var(--tv-panel2); font-family: var(--tv-mono); font-size: 11.5px; line-height: 1.55; }
.tv-diff-head{ padding: 6px 9px; background: var(--tv-panel2); border-bottom: 1px solid var(--tv-border-soft); font-size: 11px; color: var(--tv-text2); display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.tv-diff-hunk-head{ padding: 3px 9px; background: color-mix(in srgb, var(--tv-brand) 10%, var(--tv-panel)); color: var(--tv-text2); border-top: 1px solid var(--tv-border-soft); font-size: 11px; }
.tv-diff-hunk-head:first-of-type{ border-top: 0; }
.tv-diff-line{ display: flex; white-space: pre-wrap; word-break: break-word; }
.tv-diff-line-prefix{ flex: none; width: 18px; text-align: center; color: var(--tv-text3); user-select: none; }
.tv-diff-line-text{ flex: 1; min-width: 0; overflow-wrap: anywhere; }
.tv-diff-add{ background: color-mix(in srgb, var(--tv-success) 13%, transparent); }
.tv-diff-del{ background: color-mix(in srgb, var(--tv-danger) 13%, transparent); }
.tv-diff-note{ padding: 6px 9px; font-size: 11px; color: var(--tv-text3); border-top: 1px solid var(--tv-border-soft); }
.tv-diff-wrap{ max-height: 420px; overflow: auto; }

@media (max-width: 1280px){
  .tv-stats{ grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .tv-inspector{ width: 320px; }
  .tv-left{ width: 250px; }
}
@media (max-width: 1020px){
  .tv-topo{ grid-template-columns: 1fr; }
  .tv-inspector{ width: 290px; }
}

/* boss dashboard */
.tv-boss-header{ flex: none; display: flex; align-items: center; gap: 16px; min-height: 52px; padding: 0 20px; border-bottom: 1px solid var(--tv-border-soft); background: var(--tv-panel); }
.tv-boss-header-left{ display: flex; align-items: center; gap: 9px; flex: none; }
.tv-boss-brand-title{ font-size: 15px; font-weight: 650; letter-spacing: .2px; color: var(--tv-text); }
.tv-boss-brand-sub{ font-size: 11px; color: var(--tv-text3); margin-left: 2px; }
.tv-boss-header-mid{ flex: 1; min-width: 0; display: flex; justify-content: center; }
.tv-boss-select-wrap{ display: flex; align-items: center; gap: 8px; width: 100%; max-width: 560px; min-width: 0; }
.tv-boss-select-label{ flex: none; font-size: 11px; color: var(--tv-text3); }
.tv-boss-select{ flex: 1; min-width: 0; height: 30px; padding: 0 8px 0 10px; border-radius: 8px; border: 1px solid var(--tv-border); background: var(--tv-panel2); color: var(--tv-text); font: inherit; font-size: 12.5px; cursor: pointer; text-overflow: ellipsis; }
.tv-boss-select:focus{ outline: 1px solid var(--tv-brand); outline-offset: 1px; }
.tv-boss-header-right{ display: flex; align-items: center; gap: 10px; flex: none; }
.tv-boss-scroll{ flex: 1; min-height: 0; overflow-y: auto; padding: 20px 24px 22px; }
.tv-boss-inner{ max-width: 1120px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; }
.tv-boss-card{ min-width: 0; padding: 16px 18px; border-radius: 12px; border: 1px solid var(--tv-border-soft); background: var(--tv-panel); }
.tv-boss-eyebrow{ display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: var(--tv-text3); letter-spacing: .3px; margin-bottom: 8px; }
.tv-boss-hero{ display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 12px; align-items: stretch; }
.tv-boss-now{ display: flex; flex-direction: column; }
.tv-boss-now-line{ display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 9px; }
.tv-boss-prefix{ flex: none; font-size: 15px; color: var(--tv-text2); }
.tv-boss-now-title{ font-size: 23px; font-weight: 650; line-height: 1.35; color: var(--tv-text); word-break: break-word; }
.tv-boss-now-desc{ margin-top: 6px; font-size: 12.5px; color: var(--tv-text2); line-height: 1.6; word-break: break-word; }
.tv-boss-goal{ display: flex; align-items: baseline; gap: 9px; margin-top: 11px; padding: 9px 11px; border-radius: 8px; background: var(--tv-panel2); border: 1px solid var(--tv-border-soft); }
.tv-boss-goal-label{ flex: none; font-size: 11.5px; font-weight: 650; color: var(--tv-brand); }
.tv-boss-goal-text{ flex: 1; min-width: 0; font-size: 12.5px; color: var(--tv-text); line-height: 1.55; word-break: break-word; }
.tv-boss-goal-src{ flex: none; font-size: 11px; color: var(--tv-text3); white-space: nowrap; }
.tv-boss-meta{ display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; margin-top: auto; padding-top: 12px; font-size: 11.5px; color: var(--tv-text3); }
.tv-boss-meta-item b{ color: var(--tv-text2); font-weight: 600; }
.tv-boss-progress{ display: flex; flex-direction: column; }
.tv-boss-pct-row{ display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.tv-boss-pct{ font-size: 40px; font-weight: 700; line-height: 1.1; letter-spacing: -.5px; color: var(--tv-text); font-variant-numeric: tabular-nums; }
.tv-boss-pct small{ font-size: 18px; font-weight: 600; color: var(--tv-text2); margin-left: 2px; }
.tv-boss-pct.tv-boss-pct-none{ font-size: 24px; letter-spacing: 0; }
.tv-boss-pct-frac{ font-size: 13px; color: var(--tv-text2); white-space: nowrap; }
.tv-boss-pct-frac b{ color: var(--tv-text); font-weight: 650; }
.tv-boss-bar{ height: 10px; border-radius: 999px; background: var(--tv-panel3); overflow: hidden; margin-top: 12px; }
.tv-boss-bar-fill{ display: block; height: 100%; border-radius: 999px; background: var(--tv-success); transition: width .25s ease; }
.tv-boss-eta{ margin-top: 12px; font-size: 13px; font-weight: 550; color: var(--tv-text); line-height: 1.5; }
.tv-boss-eta-sub{ margin-top: 3px; font-size: 11.5px; color: var(--tv-text3); line-height: 1.5; }
.tv-boss-legend{ display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; margin-top: auto; padding-top: 12px; font-size: 11.5px; color: var(--tv-text3); }
.tv-boss-legend b{ color: var(--tv-text2); font-weight: 650; margin-left: 2px; font-variant-numeric: tabular-nums; }
.tv-boss-legend-note{ margin-left: auto; color: var(--tv-text3); }
.tv-boss-section{ display: flex; flex-direction: column; }
.tv-boss-section-head{ display: flex; align-items: baseline; gap: 10px; margin-bottom: 8px; }
.tv-boss-section-title{ font-size: 13.5px; font-weight: 650; color: var(--tv-text); }
.tv-boss-section-note{ font-size: 12px; color: var(--tv-text3); }
.tv-boss-board{ display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; align-items: start; }
.tv-boss-col{ min-width: 0; min-height: 92px; display: flex; flex-direction: column; gap: 8px; padding: 11px 11px 12px; border-radius: 12px; border: 1px solid var(--tv-border-soft); background: var(--tv-panel); }
.tv-boss-col-head{ display: flex; align-items: center; gap: 7px; padding: 1px 2px 3px; font-size: 12.5px; font-weight: 600; color: var(--tv-text); }
.tv-boss-col-dot{ width: 8px; height: 8px; border-radius: 50%; flex: none; background: var(--tv-border-strong); }
.tv-boss-col.is-doing .tv-boss-col-dot{ background: var(--tv-running); }
.tv-boss-col.is-done .tv-boss-col-dot{ background: var(--tv-success); }
.tv-boss-col-count{ margin-left: auto; font-size: 11.5px; font-weight: 600; color: var(--tv-text3); font-variant-numeric: tabular-nums; }
.tv-boss-col-empty{ padding: 8px 4px; font-size: 12px; color: var(--tv-text3); }
.tv-boss-tcard{ display: flex; flex-direction: column; gap: 5px; padding: 9px 10px 9px 11px; border-radius: 8px; background: var(--tv-panel2); border: 1px solid var(--tv-border-soft); border-left: 3px solid var(--tv-border-strong); }
.tv-boss-tcard.is-doing{ border-left-color: var(--tv-running); }
.tv-boss-tcard.is-done{ border-left-color: var(--tv-success); }
.tv-boss-tcard-top{ display: flex; align-items: baseline; gap: 6px; min-width: 0; }
.tv-boss-tid{ flex: none; padding: 0 5px; border-radius: 4px; background: var(--tv-panel3); color: var(--tv-text2); font-family: var(--tv-mono); font-size: 11px; line-height: 1.55; }
.tv-boss-tsubject{ font-size: 13px; font-weight: 550; line-height: 1.45; color: var(--tv-text); word-break: break-word; }
.tv-boss-tmeta{ display: flex; flex-wrap: wrap; align-items: center; gap: 3px 10px; font-size: 11.5px; color: var(--tv-text3); }
.tv-boss-towner{ display: inline-flex; align-items: center; gap: 4px; }
.tv-boss-tblock{ display: inline-flex; align-items: center; gap: 4px; color: var(--tv-warn); }
.tv-boss-tprogress{ display: flex; align-items: center; gap: 8px; margin-top: 1px; font-size: 11px; color: var(--tv-text3); }
.tv-boss-tprogress-label{ flex: none; white-space: nowrap; font-variant-numeric: tabular-nums; }
.tv-boss-tprogress-bar{ flex: 1; min-width: 0; height: 4px; border-radius: 999px; background: var(--tv-panel3); overflow: hidden; }
.tv-boss-tprogress-fill{ display: block; height: 100%; border-radius: 999px; background: var(--tv-running); }
.tv-boss-empty{ padding: 18px 16px; border-radius: 12px; border: 1px dashed var(--tv-border); font-size: 12.5px; color: var(--tv-text3); text-align: center; }
.tv-boss-grid{ display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; align-items: stretch; }
.tv-boss-brief{ display: flex; flex-direction: column; padding: 14px 16px; }
.tv-boss-brief.is-ask{ border-color: color-mix(in srgb, var(--tv-warn) 45%, var(--tv-border-soft)); }
.tv-boss-brief-head{ display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
.tv-boss-brief-title{ display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 650; color: var(--tv-text); }
.tv-boss-brief.is-ask .tv-boss-brief-title{ color: var(--tv-warn); }
.tv-boss-brief-count{ font-size: 11px; color: var(--tv-text3); white-space: nowrap; }
.tv-boss-none{ padding: 2px 0; font-size: 12.5px; color: var(--tv-text3); }
.tv-boss-list{ list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.tv-boss-item{ display: flex; align-items: flex-start; gap: 8px; min-width: 0; }
.tv-boss-item-icon{ flex: none; margin-top: 2px; color: var(--tv-text2); display: inline-flex; }
.tv-boss-risk.is-danger .tv-boss-item-icon{ color: var(--tv-danger); }
.tv-boss-risk.is-warn .tv-boss-item-icon{ color: var(--tv-warn); }
.tv-boss-risk.is-info .tv-boss-item-icon{ color: var(--tv-brand); }
.tv-boss-ask .tv-boss-item-icon{ color: var(--tv-warn); }
.tv-boss-item-main{ flex: 1; min-width: 0; }
.tv-boss-item-title{ font-size: 13px; font-weight: 600; color: var(--tv-text); line-height: 1.45; word-break: break-word; }
.tv-boss-item-detail{ margin-top: 2px; font-size: 12px; color: var(--tv-text2); line-height: 1.55; word-break: break-word; }
.tv-boss-item-hint{ color: var(--tv-text3); }
.tv-boss-item-response{ margin-top: 4px; font-size: 12px; color: var(--tv-text2); line-height: 1.55; }
.tv-boss-item-response span{ color: var(--tv-text3); }
.tv-boss-item-meta{ margin-top: 4px; font-size: 11px; color: var(--tv-text3); }
.tv-boss-item-action{ margin-top: 5px; font-size: 11.5px; color: var(--tv-text3); line-height: 1.5; }
.tv-boss-next{ list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.tv-boss-next-item{ display: flex; align-items: flex-start; gap: 9px; min-width: 0; }
.tv-boss-next-num{ flex: none; width: 20px; height: 20px; margin-top: 1px; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; background: var(--tv-panel2); border: 1px solid var(--tv-border); color: var(--tv-text2); font-size: 11px; font-family: var(--tv-mono); }
.tv-boss-next-item.is-doing .tv-boss-next-num{ background: color-mix(in srgb, var(--tv-running) 22%, transparent); border-color: transparent; color: var(--tv-running); }
.tv-boss-next-main{ flex: 1; min-width: 0; }
.tv-boss-next-subject{ font-size: 12.5px; font-weight: 550; color: var(--tv-text); line-height: 1.45; word-break: break-word; }
.tv-boss-next-meta{ display: flex; flex-wrap: wrap; gap: 2px 9px; margin-top: 2px; font-size: 11.5px; color: var(--tv-text3); }
.tv-boss-next-state.is-doing{ color: var(--tv-running); }
.tv-boss-next-state.is-ready{ color: var(--tv-success); }
.tv-boss-next-state.is-blocked{ color: var(--tv-warn); }
.tv-boss-foot{ display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; padding-top: 12px; border-top: 1px solid var(--tv-border-soft); font-size: 11.5px; color: var(--tv-text3); }
.tv-boss-detail-link{ margin-left: auto; display: inline-flex; align-items: center; gap: 5px; padding: 4px 7px; border: 0; border-radius: 6px; background: transparent; color: var(--tv-text2); font: inherit; font-size: 12px; cursor: pointer; }
.tv-boss-detail-link:hover{ background: var(--tv-hover); color: var(--tv-text); }
@media (max-width: 980px){
  .tv-boss-hero{ grid-template-columns: 1fr; }
  .tv-boss-grid{ grid-template-columns: 1fr; }
  .tv-boss-header{ flex-wrap: wrap; padding: 9px 16px; row-gap: 8px; }
  .tv-boss-header-mid{ order: 3; flex-basis: 100%; }
}
@media (max-width: 760px){
  .tv-boss-board{ grid-template-columns: 1fr; }
  .tv-boss-scroll{ padding: 14px; }
}

/* day-light polish: page, tiles, buttons */
.tv-root{ background: linear-gradient(180deg, #f6f8fc 0%, var(--tv-bg) 240px); }
.tv-root-boss{
  background:
    radial-gradient(1100px 420px at 8% -12%, #dbeafe 0%, rgba(219,234,254,0) 62%),
    radial-gradient(900px 380px at 96% -8%, #e6e4ff 0%, rgba(230,228,255,0) 58%),
    var(--tv-bg);
}
.tv-stat{ border-radius: 12px; box-shadow: var(--tv-shadow-sm); }
.tv-banner{ border-radius: 10px; }
.tv-banner-info{ background: #eff6ff; }
.tv-empty-icon{ background: var(--tv-panel2); }
.tv-inspector{ background: var(--tv-panel); }
.tv-left{ background: var(--tv-panel); }

/* boss dashboard — light, color-coded */
.tv-boss-header{
  background: rgba(255,255,255,.84);
  -webkit-backdrop-filter: blur(14px) saturate(1.4);
  backdrop-filter: blur(14px) saturate(1.4);
  border-bottom: 1px solid rgba(203,213,225,.6);
  box-shadow: 0 1px 2px rgba(15,23,42,.04);
  position: relative;
  z-index: 5;
}
.tv-boss-brand-title{ font-weight: 700; letter-spacing: .1px; }
.tv-boss-select{ height: 32px; border-radius: 10px; background: #fff; border-color: #d7e0ec; box-shadow: var(--tv-shadow-sm); }
.tv-boss-select:hover{ border-color: #93c5fd; }
.tv-boss-select:focus{ outline: 2px solid rgba(37,99,235,.22); outline-offset: 0; border-color: var(--tv-brand); }
.tv-boss-scroll{ padding: 22px 26px 26px; }
.tv-boss-inner{ max-width: 1140px; gap: 16px; }
.tv-boss-card{ border-radius: 16px; border: 1px solid #e3e9f2; box-shadow: var(--tv-shadow-md); }
.tv-boss-now, .tv-boss-progress{ position: relative; overflow: hidden; padding-top: 18px; }
.tv-boss-now::before, .tv-boss-progress::before{ content: ''; position: absolute; left: 0; top: 0; right: 0; height: 3px; }
.tv-boss-now::before{ background: linear-gradient(90deg, #2563eb, #4f46e5 55%, #7c3aed); }
.tv-boss-progress::before{ background: linear-gradient(90deg, #34d399, #10b981 45%, #0ea5e9); }
.tv-boss-eyebrow{ font-size: 12px; font-weight: 650; color: var(--tv-text2); letter-spacing: .2px; }
.tv-boss-now .tv-boss-eyebrow .tv-icon{ color: var(--tv-brand); }
.tv-boss-progress .tv-boss-eyebrow .tv-icon{ color: #0d9488; }
.tv-boss-now-line{ align-items: center; gap: 6px 10px; }
.tv-boss-prefix{ display: inline-flex; align-items: center; padding: 2px 10px; border-radius: 999px; background: var(--tv-brand-soft); color: var(--tv-brand); font-size: 12px; font-weight: 650; line-height: 1.6; }
.tv-boss-now-title{ font-size: 24px; font-weight: 700; letter-spacing: -.2px; }
.tv-boss-now-desc{ margin-top: 8px; }
.tv-boss-goal{ margin-top: 12px; padding: 9px 12px; border-radius: 10px; background: linear-gradient(90deg, #eef4ff, #f7f9ff); border: 1px solid #d9e5fb; }
.tv-boss-goal-label{ display: inline-flex; align-items: center; padding: 1px 7px; border-radius: 6px; background: var(--tv-brand); color: #fff; font-size: 11px; font-weight: 600; line-height: 1.6; }
.tv-boss-goal-src{ padding: 0 8px; border-radius: 999px; background: #fff; border: 1px solid #d9e5fb; color: var(--tv-text2); font-size: 10.5px; line-height: 1.7; }
.tv-boss-pct{ font-size: 42px; font-weight: 800; letter-spacing: -1px; color: var(--tv-brand); background: linear-gradient(96deg, #2563eb 0%, #4f46e5 65%, #7c3aed 100%); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
.tv-boss-pct small{ font-size: 19px; font-weight: 700; margin-left: 1px; color: inherit; }
.tv-boss-pct.tv-boss-pct-none{ background: none; -webkit-text-fill-color: currentColor; color: var(--tv-text); font-size: 24px; letter-spacing: 0; }
.tv-boss-pct-frac{ font-size: 13px; color: var(--tv-text2); }
.tv-boss-pct-frac b{ color: var(--tv-text); font-weight: 700; }
.tv-boss-bar{ height: 12px; margin-top: 14px; background: #e8eef7; box-shadow: inset 0 1px 2px rgba(15,23,42,.06); }
.tv-boss-bar-fill{ background: linear-gradient(90deg, #34d399 0%, #22c55e 45%, #16a34a 100%); }
.tv-boss-eta{ font-weight: 600; }
.tv-boss-legend{ gap: 6px 8px; }
.tv-boss-legend-chip{ display: inline-flex; align-items: center; gap: 6px; padding: 2px 9px; border-radius: 999px; border: 1px solid #e3e9f2; background: #f8fafd; color: var(--tv-text2); font-size: 11.5px; white-space: nowrap; }
.tv-boss-legend-chip i{ width: 7px; height: 7px; border-radius: 50%; display: inline-block; flex: none; background: #94a3b8; }
.tv-boss-legend-chip.is-doing i{ background: var(--tv-flow-doing); }
.tv-boss-legend-chip.is-todo i{ background: var(--tv-flow-todo); }
.tv-boss-legend-chip.is-done i{ background: var(--tv-flow-done); }
.tv-boss-legend-chip b{ color: var(--tv-text); font-weight: 700; margin-left: 1px; font-variant-numeric: tabular-nums; }
.tv-boss-legend-note{ margin-left: auto; color: var(--tv-text3); font-size: 11px; }
.tv-boss-section-title{ display: inline-flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 700; }
.tv-boss-section-title::before{ content: ''; width: 4px; height: 15px; border-radius: 2px; background: linear-gradient(180deg, #2563eb, #7c3aed); }
.tv-boss-flowcard{ display: flex; flex-direction: column; gap: 12px; padding: 16px 18px 16px; }
.tv-boss-flowhead{ display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px 14px; }
.tv-boss-flowhead .tv-boss-section-head{ margin-bottom: 0; }
.tv-boss-flowlegend{ display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.tv-boss-warn-note{ display: flex; align-items: center; gap: 6px; font-size: 11.5px; color: var(--tv-warn); }

/* task flow graph */
.tv-flow-scroll{ overflow: auto; border: 1px solid #e1e8f2; border-radius: 12px; background: radial-gradient(circle at 1px 1px, rgba(100,116,139,.20) 1px, transparent 0) 0 0 / 20px 20px, #f8fafd; max-height: 560px; }
.tv-flow{ position: relative; }
.tv-flow-edges{ position: absolute; inset: 0; pointer-events: none; overflow: visible; }
.tv-flow-edge{ fill: none; stroke-width: 1.8; stroke-linecap: round; }
.tv-flow-edge.is-root{ stroke: var(--tv-flow-root); }
.tv-flow-edge.is-doing{ stroke: var(--tv-flow-doing); }
.tv-flow-edge.is-todo{ stroke: var(--tv-flow-todo); }
.tv-flow-edge.is-done{ stroke: var(--tv-flow-done); }
.tv-flow-col-label{ position: absolute; top: 8px; font-size: 11px; font-weight: 650; color: var(--tv-text3); letter-spacing: .2px; white-space: nowrap; }
.tv-froot{ position: absolute; display: flex; flex-direction: column; gap: 6px; padding: 13px 14px 12px; border-radius: 14px; background: linear-gradient(140deg, #2563eb 0%, #4f46e5 58%, #6d28d9 100%); color: #fff; box-shadow: 0 12px 24px -12px rgba(79,70,229,.6), inset 0 1px 0 rgba(255,255,255,.2); overflow: hidden; }
.tv-froot-eyebrow{ display: inline-flex; align-items: center; gap: 5px; font-size: 10.5px; font-weight: 700; letter-spacing: .6px; color: rgba(255,255,255,.86); }
.tv-froot-text{ font-size: 12.5px; font-weight: 600; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; word-break: break-word; }
.tv-froot-sub{ margin-top: auto; display: flex; align-items: center; gap: 5px; font-size: 11px; color: rgba(255,255,255,.8); white-space: nowrap; }
.tv-fnode{ position: absolute; display: flex; flex-direction: column; gap: 4px; padding: 9px 11px 9px 14px; border-radius: 12px; border: 1px solid #dbe3ee; background: #fff; color: var(--tv-text); text-align: left; overflow: hidden; box-shadow: var(--tv-shadow-sm); transition: border-color .12s, box-shadow .12s, transform .12s; }
.tv-fnode::before{ content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: #cbd5e1; }
.tv-fnode:hover{ transform: translateY(-2px); box-shadow: var(--tv-shadow-md); }
.tv-fnode.is-doing{ border-color: #bfdbfe; background: linear-gradient(180deg, #f3f8ff 0%, #fff 72%); }
.tv-fnode.is-doing::before{ background: var(--tv-flow-doing); }
.tv-fnode.is-todo{ border-color: #fde4a7; background: linear-gradient(180deg, #fffbf0 0%, #fff 72%); }
.tv-fnode.is-todo::before{ background: var(--tv-flow-todo); }
.tv-fnode.is-done{ border-color: #bbf7d0; background: linear-gradient(180deg, #f2fcf6 0%, #fff 72%); }
.tv-fnode.is-done::before{ background: var(--tv-flow-done); }
.tv-fnode-top{ display: flex; align-items: center; gap: 6px; min-width: 0; }
.tv-fnode-dot{ width: 8px; height: 8px; border-radius: 50%; flex: none; background: var(--tv-flow-todo); }
.tv-fnode.is-doing .tv-fnode-dot{ background: var(--tv-flow-doing); box-shadow: 0 0 0 3px rgba(59,130,246,.16); }
.tv-fnode.is-done .tv-fnode-dot{ background: var(--tv-flow-done); }
.tv-fnode-id{ flex: none; font-family: var(--tv-mono); font-size: 11px; font-weight: 700; color: var(--tv-text2); }
.tv-fnode-state{ margin-left: auto; flex: none; padding: 1px 7px; border-radius: 999px; background: #f1f5f9; color: var(--tv-text2); font-size: 10.5px; font-weight: 600; line-height: 1.6; white-space: nowrap; }
.tv-fnode.is-doing .tv-fnode-state{ background: rgba(37,99,235,.10); color: #1d4ed8; }
.tv-fnode.is-todo .tv-fnode-state{ background: rgba(217,119,6,.13); color: #b45309; }
.tv-fnode.is-done .tv-fnode-state{ background: rgba(22,163,74,.12); color: #15803d; }
.tv-fnode-subject{ font-size: 12.5px; font-weight: 650; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; word-break: break-word; }
.tv-fnode-meta{ display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 11px; color: var(--tv-text3); white-space: nowrap; }
.tv-fnode-owner{ display: inline-flex; align-items: center; gap: 4px; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.tv-fnode-foot{ margin-top: auto; display: flex; align-items: center; gap: 5px; min-width: 0; font-size: 11px; color: var(--tv-text3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tv-fnode-foot.is-blocked{ color: #b45309; }
.tv-fnode-foot.is-ready{ color: #0f766e; }
.tv-fnode-foot.is-done{ color: #15803d; }
.tv-fnode-progress{ margin-top: auto; display: flex; align-items: center; gap: 7px; font-size: 11px; color: var(--tv-text2); white-space: nowrap; }
.tv-fnode-progress-bar{ flex: 1; min-width: 0; height: 5px; border-radius: 999px; background: #e2e8f0; overflow: hidden; }
.tv-fnode-progress-fill{ display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #60a5fa, #2563eb); }
.tv-flow-more{ position: absolute; font-size: 11.5px; color: var(--tv-text3); }
.tv-boss-brief{ padding: 16px 18px; }
.tv-boss-brief-head{ align-items: center; padding-bottom: 9px; margin-bottom: 11px; border-bottom: 1px dashed #e3e9f2; }
.tv-boss-brief-title{ font-size: 13.5px; font-weight: 700; }
.tv-boss-brief-title .tv-icon{ box-sizing: content-box; width: 14px; height: 14px; padding: 5px; border-radius: 8px; background: #eef2f7; color: #475569; }
.tv-boss-brief.is-ask{ border-color: #fcd34d; background: linear-gradient(180deg, #fffdf4 0%, #fff 96px); box-shadow: 0 8px 20px -10px rgba(217,119,6,.35); }
.tv-boss-brief.is-ask .tv-boss-brief-title{ color: #b45309; }
.tv-boss-brief.is-ask .tv-boss-brief-title .tv-icon{ background: #fff7e6; color: #d97706; }
.tv-boss-brief.is-risk-danger .tv-boss-brief-title .tv-icon{ background: #fef2f2; color: #dc2626; }
.tv-boss-brief.is-risk-warn .tv-boss-brief-title .tv-icon{ background: #fffbeb; color: #d97706; }
.tv-boss-brief.is-risk-info .tv-boss-brief-title .tv-icon{ background: #eff6ff; color: #2563eb; }
.tv-boss-brief.is-risk-danger{ border-top: 3px solid #fca5a5; }
.tv-boss-brief.is-risk-warn{ border-top: 3px solid #fcd34d; }
.tv-boss-brief.is-risk-info{ border-top: 3px solid #93c5fd; }
.tv-boss-brief.is-nextcard .tv-boss-brief-title .tv-icon{ background: #eef2ff; color: #4f46e5; }
.tv-boss-brief.is-nextcard{ border-top: 3px solid #a5b4fc; }
.tv-boss-brief.is-ask{ border-top: 3px solid #fbbf24; }
.tv-boss-item-title{ font-weight: 650; }
.tv-boss-item-response span{ color: var(--tv-brand); font-weight: 600; }
.tv-boss-next-num{ background: #eef2f7; border-color: transparent; color: var(--tv-text2); font-weight: 700; }
.tv-boss-next-item.is-doing .tv-boss-next-num{ background: var(--tv-brand); color: #fff; box-shadow: 0 2px 6px rgba(37,99,235,.35); }
.tv-boss-next-item.is-ready .tv-boss-next-num{ background: #dcfce7; color: #15803d; }
.tv-boss-next-item.is-blocked .tv-boss-next-num{ background: #fef3c7; color: #b45309; }
.tv-boss-next-state{ display: inline-flex; padding: 0 7px; border-radius: 999px; font-size: 10.5px; line-height: 1.7; font-weight: 600; background: #eef2f7; }
.tv-boss-next-state.is-doing{ color: #1d4ed8; background: rgba(37,99,235,.10); }
.tv-boss-next-state.is-ready{ color: #15803d; background: rgba(22,163,74,.12); }
.tv-boss-next-state.is-blocked{ color: #b45309; background: rgba(217,119,6,.13); }
.tv-boss-foot{ padding-top: 14px; }
.tv-boss-detail-link{ padding: 5px 11px; border: 1px solid #d7e0ec; border-radius: 9px; background: #fff; color: var(--tv-text2); box-shadow: var(--tv-shadow-sm); transition: border-color .12s, color .12s, box-shadow .12s; }
.tv-boss-detail-link:hover{ background: #fff; border-color: #93c5fd; color: var(--tv-brand); box-shadow: var(--tv-shadow-md); }

/* boss right column — active agents / live events / deliverables */
.tv-boss-inner{ max-width: 1460px; }
.tv-boss-layout{ display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 16px; align-items: start; }
.tv-boss-main{ display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.tv-boss-aside{ display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.tv-aside-card{ position: relative; overflow: hidden; padding: 16px 16px 14px; display: flex; flex-direction: column; gap: 10px; }
.tv-aside-card::before{ content: ''; position: absolute; left: 0; top: 0; right: 0; height: 3px; }
.tv-agents-card::before{ background: linear-gradient(90deg, #2563eb, #0ea5e9); }
.tv-events-card::before{ background: linear-gradient(90deg, #10b981, #14b8a6); }
.tv-deliver-card::before{ background: linear-gradient(90deg, #f59e0b, #f97316); }
.tv-agents-card .tv-boss-eyebrow .tv-icon{ color: var(--tv-brand); }
.tv-events-card .tv-boss-eyebrow .tv-icon{ color: #0d9488; }
.tv-deliver-card .tv-boss-eyebrow .tv-icon{ color: #d97706; }
.tv-aside-head{ display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.tv-aside-tools{ display: inline-flex; align-items: center; gap: 6px; }
.tv-aside-live{ display: inline-flex; align-items: center; gap: 4px; padding: 1px 7px; border-radius: 999px; background: #f1f5f9; color: var(--tv-text3); font-size: 10.5px; font-weight: 600; line-height: 1.7; }
.tv-aside-live.is-live{ background: rgba(16,185,129,.12); color: #047857; }
.tv-aside-live.is-live::before{ content: ''; width: 6px; height: 6px; border-radius: 50%; background: #10b981; box-shadow: 0 0 0 3px rgba(16,185,129,.16); }
.tv-aside-iconbtn{ display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; padding: 0; border: 1px solid #d7e0ec; border-radius: 7px; background: #fff; color: var(--tv-text2); cursor: pointer; }
.tv-aside-iconbtn:hover{ border-color: #93c5fd; color: var(--tv-brand); }
.tv-aside-empty{ font-size: 12px; color: var(--tv-text3); line-height: 1.6; padding: 4px 0; }
.tv-agents-num{ display: flex; align-items: baseline; gap: 6px; line-height: 1; margin-top: 2px; }
.tv-agents-num b{ font-size: 36px; font-weight: 800; letter-spacing: -1px; color: var(--tv-brand); background: linear-gradient(96deg, #2563eb, #4f46e5); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; font-variant-numeric: tabular-nums; }
.tv-agents-num span{ font-size: 16px; font-weight: 600; color: var(--tv-text2); font-variant-numeric: tabular-nums; }
.tv-agents-sub{ font-size: 12px; color: var(--tv-text2); margin-top: -4px; }
.tv-agents-list{ list-style: none; margin: 2px 0 0; padding: 8px 0 0; border-top: 1px dashed #e3e9f2; display: flex; flex-direction: column; gap: 5px; }
.tv-agents-item{ display: flex; align-items: center; gap: 7px; min-width: 0; font-size: 12px; line-height: 1.5; }
.tv-agents-dot{ width: 7px; height: 7px; border-radius: 50%; flex: none; background: #94a3b8; }
.tv-agents-dot.is-running{ background: #3b82f6; box-shadow: 0 0 0 3px rgba(59,130,246,.16); }
.tv-agents-dot.is-warn{ background: #f59e0b; }
.tv-agents-dot.is-success{ background: #22c55e; }
.tv-agents-dot.is-danger{ background: #ef4444; }
.tv-agents-dot.is-unknown{ background: #cbd5e1; }
.tv-agents-name{ flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--tv-text); font-weight: 550; }
.tv-agents-state{ flex: none; font-size: 10.5px; font-weight: 600; padding: 0 7px; border-radius: 999px; line-height: 1.7; background: #f1f5f9; color: var(--tv-text2); }
.tv-agents-state.is-running{ background: rgba(37,99,235,.10); color: #1d4ed8; }
.tv-agents-state.is-warn{ background: rgba(217,119,6,.13); color: #b45309; }
.tv-agents-state.is-success{ background: rgba(22,163,74,.12); color: #15803d; }
.tv-agents-state.is-danger{ background: rgba(220,38,38,.10); color: #b91c1c; }
.tv-agents-state.is-unknown{ background: #f1f5f9; color: #64748b; }
.tv-events-viewport{ min-height: 0; }
.tv-events-list{ list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; animation: tvEvIn .32s ease; }
@keyframes tvEvIn{ from{ opacity: .35; transform: translateY(6px); } to{ opacity: 1; transform: none; } }
.tv-ev-row{ display: flex; align-items: center; gap: 6px; height: 30px; min-width: 0; font-size: 11.5px; }
.tv-ev-time{ flex: none; font-family: var(--tv-mono); font-size: 10.5px; color: var(--tv-text3); font-variant-numeric: tabular-nums; }
.tv-ev-agent{ flex: none; max-width: 74px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 6px; border-radius: 6px; font-size: 10.5px; font-weight: 650; line-height: 1.7; background: #eef2f7; color: #475569; }
.tv-ev-agent.is-lead{ background: #dbeafe; color: #1d4ed8; }
.tv-ev-agent.is-c1{ background: #dcfce7; color: #15803d; }
.tv-ev-agent.is-c2{ background: #fef3c7; color: #b45309; }
.tv-ev-agent.is-c3{ background: #ede9fe; color: #6d28d9; }
.tv-ev-agent.is-c4{ background: #cffafe; color: #0e7490; }
.tv-ev-agent.is-c5{ background: #fce7f3; color: #be185d; }
.tv-ev-text{ flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--tv-text2); }
.tv-ev-text.is-doing{ color: #1d4ed8; }
.tv-ev-text.is-done{ color: #15803d; }
.tv-ev-text.is-todo{ color: #b45309; }
.tv-ev-text.is-warn{ color: #b45309; }
.tv-ev-text.is-danger{ color: #b91c1c; }
.tv-ev-text.is-indigo{ color: #6d28d9; }
.tv-ev-text.is-teal{ color: #0f766e; }
.tv-ev-text.is-muted{ color: var(--tv-text3); }
.tv-events-foot{ display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-top: 8px; border-top: 1px dashed #e3e9f2; font-size: 10.5px; color: var(--tv-text3); }
.tv-deliver-state{ display: inline-flex; align-items: center; padding: 1px 8px; border-radius: 999px; font-size: 10.5px; font-weight: 650; line-height: 1.7; }
.tv-deliver-state.is-done{ background: rgba(22,163,74,.12); color: #15803d; }
.tv-deliver-state.is-doing{ background: rgba(37,99,235,.10); color: #1d4ed8; }
.tv-deliver-stats{ display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; font-size: 12px; color: var(--tv-text2); }
.tv-deliver-stat b{ color: var(--tv-text); font-weight: 700; font-variant-numeric: tabular-nums; }
.tv-deliver-diff{ display: inline-flex; align-items: center; gap: 6px; font-family: var(--tv-mono); font-size: 11px; font-weight: 600; }
.tv-deliver-diff i{ font-style: normal; }
.tv-deliver-diff .is-add{ color: #15803d; }
.tv-deliver-diff .is-del{ color: #dc2626; }
.tv-deliver-files{ list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
.tv-deliver-file{ display: flex; align-items: center; gap: 5px; min-width: 0; height: 25px; font-size: 11.5px; }
.tv-deliver-file .tv-icon{ flex: none; color: #64748b; }
.tv-deliver-file-name{ flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--tv-mono); font-size: 11px; color: var(--tv-text); }
.tv-deliver-file-agent{ flex: none; max-width: 56px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10.5px; color: var(--tv-text3); }
.tv-deliver-file-num{ flex: none; font-family: var(--tv-mono); font-size: 10.5px; font-weight: 600; font-variant-numeric: tabular-nums; }
.tv-deliver-file-num.is-add{ color: #15803d; }
.tv-deliver-file-num.is-del{ color: #dc2626; }
.tv-deliver-more{ font-size: 11px; color: var(--tv-text3); }
.tv-deliver-summary{ margin-top: 2px; padding: 9px 10px; border-radius: 10px; background: #f8fafd; border: 1px solid #e3e9f2; }
.tv-deliver-summary-head{ display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 10.5px; font-weight: 600; color: var(--tv-text3); margin-bottom: 4px; }
.tv-deliver-summary-text{ font-size: 12px; line-height: 1.55; color: var(--tv-text); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; word-break: break-word; }
@media (max-width: 1180px){
  .tv-boss-layout{ grid-template-columns: 1fr; }
  .tv-boss-aside{ display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); align-items: start; }
}
@media (prefers-reduced-motion: reduce){
  .tv-events-list{ animation: none; }
}
`;

export function injectStyle(doc) {
  const target = doc || (typeof document !== 'undefined' ? document : null);
  if (!target || !target.head) return;
  if (target.getElementById(STYLE_ID)) return;
  const style = target.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  target.head.appendChild(style);
}

export { STYLE_ID };
