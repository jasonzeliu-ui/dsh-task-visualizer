import React from 'react';
import { App } from './App.jsx';
import { BrandMark } from './icons.jsx';
import { injectStyle } from './theme.js';

export const PANEL_ID = 'dsh-task-visualizer';

class VisualizerBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    try { console.error('[dsh-task-visualizer] panel crashed', error, info); } catch {}
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="tv-root" style={{ padding: 24, gap: 12, alignItems: 'flex-start' }}>
        <strong>任务可视化面板遇到错误</strong>
        <pre className="tv-pre" style={{ maxWidth: 720, whiteSpace: 'pre-wrap' }}>{String(this.state.error && this.state.error.message || this.state.error)}</pre>
        <button type="button" className="tv-btn" onClick={() => this.setState({ error: null })}>重试</button>
      </div>
    );
  }
}

function VisualizerPage() {
  return (
    <VisualizerBoundary>
      <App />
    </VisualizerBoundary>
  );
}

function VisualizerIcon({ size = 18 } = {}) {
  return (
    <span className="tv-panel-icon" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: size, height: size }} aria-hidden="true">
      <BrandMark size={size} />
    </span>
  );
}

export const inject = ['slots'];

export function apply(ctx) {
  try { injectStyle(); } catch {}
  ctx.slots.inject('main', function* () {
    yield ctx.slots.register({ name: 'main', key: PANEL_ID }, VisualizerPage);
  });
  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist',
    id: PANEL_ID,
    order: 35,
    label: () => '任务可视化',
  }, VisualizerIcon));
}

export default { inject, apply, PANEL_ID };
