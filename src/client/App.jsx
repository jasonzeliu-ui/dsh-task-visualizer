import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createApi, streamSse, isPreviewMode } from './api.js';
import { injectStyle } from './theme.js';
import { Icon, BrandMark } from './icons.jsx';
import { StatusBadge, Pill, LiveDot, EmptyState, ProgressBar } from './components/common.jsx';
import { RunsSidebar } from './components/RunsSidebar.jsx';
import { TopologyView } from './components/TopologyView.jsx';
import { TasksView } from './components/TasksView.jsx';
import { TimelineView } from './components/TimelineView.jsx';
import { ToolsView } from './components/ToolsView.jsx';
import { FilesView } from './components/FilesView.jsx';
import { MessagesView } from './components/MessagesView.jsx';
import { Inspector } from './components/Inspector.jsx';
import { BossView } from './components/BossView.jsx';
import { relativeTime, formatCompact, formatNumber, percentText, basisLabel, shortId } from './format.js';

const TABS = [
  { id: 'topology', label: '拓扑', icon: 'topology' },
  { id: 'tasks', label: '任务', icon: 'tasks' },
  { id: 'timeline', label: '时间线', icon: 'timeline' },
  { id: 'tools', label: '工具', icon: 'tools' },
  { id: 'files', label: '文件', icon: 'files' },
  { id: 'messages', label: '消息与缺口', icon: 'messages' },
];

const TRUNC_LABELS = {
  sessionsDropped: '丢弃会话',
  eventsDropped: '丢弃事件',
  timelineDropped: '丢弃时间线',
  messagesDropped: '丢弃消息',
  errorsDropped: '丢弃错误',
  spansDropped: '丢弃时间跨度',
  toolsDropped: '丢弃工具调用',
  hintsDropped: '丢弃文件线索',
  filesDropped: '丢弃文件',
  workspaceEventsDropped: '丢弃变更事件',
};

const EMPTY_SELECTION = { kind: 'overview' };

function truncationText(truncation) {
  const parts = Object.entries(truncation || {})
    .filter(([, value]) => typeof value === 'number' && value > 0)
    .map(([key, value]) => (TRUNC_LABELS[key] || key) + ' ' + value);
  return parts.join('、');
}

const STREAM_LABELS = {
  connecting: '连接中',
  open: '实时连接',
  reconnecting: '重连中',
  closed: '未连接',
};

export function App() {
  const api = useMemo(() => createApi(), []);
  const previewMode = useMemo(() => isPreviewMode(), []);

  const [caps, setCaps] = useState(null);
  const [capsError, setCapsError] = useState(null);
  const capsRef = useRef(null);
  capsRef.current = caps;

  const [runs, setRuns] = useState([]);
  const [runsMeta, setRunsMeta] = useState({ total: 0, candidateCount: 0, loading: true, error: null });
  const [queryInput, setQueryInput] = useState('');
  const [query, setQuery] = useState('');
  const [activeRunId, setActiveRunId] = useState(null);
  const activeRunIdRef = useRef(null);
  const listSeqRef = useRef(0);
  const latestQueryRef = useRef('');
  latestQueryRef.current = query;

  const [run, setRun] = useState(null);
  const runRef = useRef(null);
  runRef.current = run;
  const [runState, setRunState] = useState({ loading: false, error: null });
  const runSeqRef = useRef(0);

  const [streamState, setStreamState] = useState('connecting');
  const [streamError, setStreamError] = useState(null);

  const [mode, setMode] = useState('boss');
  const [tab, setTab] = useState('topology');
  const [selection, setSelection] = useState(EMPTY_SELECTION);
  const [showLeft, setShowLeft] = useState(true);
  const [showInspector, setShowInspector] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => { injectStyle(); }, []);

  const loadCaps = useCallback(async () => {
    try {
      const data = await api.capabilities();
      setCaps(data);
      setCapsError(null);
    } catch (error) {
      setCapsError((error && error.message) || '无法读取插件能力信息。');
    }
  }, [api]);

  const loadRuns = useCallback(async (q) => {
    const seq = ++listSeqRef.current;
    setRunsMeta((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const data = await api.runs({ q: q || undefined, limit: 100 });
      if (seq !== listSeqRef.current) return;
      const items = Array.isArray(data.runs) ? data.runs : [];
      setRuns(items);
      setRunsMeta({
        total: typeof data.total === 'number' ? data.total : items.length,
        candidateCount: typeof data.candidateCount === 'number' ? data.candidateCount : 0,
        loading: false,
        error: null,
      });
      if (!activeRunIdRef.current && items.length > 0) {
        activeRunIdRef.current = items[0].id;
        setActiveRunId(items[0].id);
      }
    } catch (error) {
      if (seq !== listSeqRef.current) return;
      setRunsMeta((prev) => ({ ...prev, loading: false, error: (error && error.message) || '加载运行列表失败。' }));
    }
  }, [api]);

  const reloadActiveRun = useCallback(async () => {
    const id = activeRunIdRef.current;
    if (!id) return;
    const seq = ++runSeqRef.current;
    setRunState((prev) => ({ ...prev, error: null }));
    try {
      const data = await api.run(id);
      if (seq !== runSeqRef.current || activeRunIdRef.current !== id) return;
      setRun(data);
      setRunState({ loading: false, error: null });
    } catch (error) {
      if (seq !== runSeqRef.current || activeRunIdRef.current !== id) return;
      setRunState({ loading: false, error: (error && error.message) || '加载运行快照失败。' });
    }
  }, [api]);

  const refreshRunSilent = useCallback(async () => {
    const id = activeRunIdRef.current;
    if (!id) return;
    const seq = ++runSeqRef.current;
    try {
      const data = await api.run(id);
      if (seq === runSeqRef.current && activeRunIdRef.current === id) setRun(data);
    } catch {
      /* keep the last good snapshot; the stream reconnect or manual refresh will recover */
    }
  }, [api]);

  useEffect(() => { loadCaps(); }, [loadCaps]);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(queryInput.trim()), 220);
    return () => clearTimeout(timer);
  }, [queryInput]);

  useEffect(() => { loadRuns(query); }, [query, loadRuns]);

  useEffect(() => {
    if (!activeRunId) {
      setRun(null);
      setRunState({ loading: false, error: null });
      return;
    }
    setRun(null);
    setRunState({ loading: true, error: null });
    setSelection(EMPTY_SELECTION);
    reloadActiveRun();
  }, [activeRunId, reloadActiveRun]);

  useEffect(() => {
    let disposed = false;
    let controller = null;
    let attempt = 0;
    let retryTimer = null;
    let runsTimer = null;
    let runTimer = null;

    function refreshRunsSoon(delay) {
      if (runsTimer) clearTimeout(runsTimer);
      runsTimer = setTimeout(() => {
        runsTimer = null;
        if (!disposed) loadRuns(latestQueryRef.current);
      }, delay || 320);
    }

    function refreshRunSoon() {
      if (runTimer) clearTimeout(runTimer);
      runTimer = setTimeout(() => {
        runTimer = null;
        if (!disposed) refreshRunSilent();
      }, 90);
    }

    async function connect() {
      if (disposed) return;
      const currentCaps = capsRef.current;
      if (currentCaps && currentCaps.features && currentCaps.features.sse === false) {
        setStreamState('closed');
        return;
      }
      controller = new AbortController();
      setStreamState(attempt === 0 ? 'connecting' : 'reconnecting');
      try {
        await streamSse(api.streamUrl(), {
          signal: controller.signal,
          onOpen: () => {
            if (disposed) return;
            attempt = 0;
            setStreamState('open');
            setStreamError(null);
            refreshRunSilent();
            refreshRunsSoon(50);
          },
          onEvent: (evt) => {
            if (disposed || !evt) return;
            const data = evt.data || {};
            if (evt.event === 'runs.changed') {
              refreshRunsSoon(200);
            } else if (evt.event === 'run.updated') {
              const current = activeRunIdRef.current;
              if (!current || data.runId === current) refreshRunSoon();
              refreshRunsSoon(400);
            }
          },
        });
      } catch (error) {
        if (disposed || (error && error.name === 'AbortError')) return;
        if (error && error.status === 401) {
          setStreamError('实时通道未授权，会话可能需要重新连接。');
          setStreamState('closed');
          return;
        }
        setStreamError((error && error.message) || '实时通道中断。');
      }
      if (disposed) return;
      attempt += 1;
      const delay = Math.min(15000, 800 * Math.pow(2, Math.min(attempt - 1, 4)));
      setStreamState('reconnecting');
      retryTimer = setTimeout(connect, delay);
    }

    connect();
    return () => {
      disposed = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (runsTimer) clearTimeout(runsTimer);
      if (runTimer) clearTimeout(runTimer);
      if (controller) controller.abort();
    };
  }, [api, loadRuns, refreshRunSilent]);

  const selectRun = useCallback((id) => {
    if (!id) return;
    if (id === activeRunIdRef.current) {
      setSelection(EMPTY_SELECTION);
      reloadActiveRun();
      return;
    }
    activeRunIdRef.current = id;
    setActiveRunId(id);
  }, [reloadActiveRun]);

  const select = useCallback((next) => {
    setSelection(next || EMPTY_SELECTION);
  }, []);

  const handleSelectEvent = useCallback((ev) => {
    if (!ev) return;
    const snapshot = runRef.current;
    if (!snapshot) return;
    const tools = snapshot.tools || [];
    const approvals = snapshot.approvals || [];
    const jobs = snapshot.jobs || [];
    const agents = snapshot.agents || [];
    if (ev.toolKey && tools.some((t) => t.id === ev.toolKey)) {
      setSelection({ kind: 'tool', id: ev.toolKey });
      return;
    }
    if (ev.approvalId && approvals.some((a) => a.id === ev.approvalId)) {
      setSelection({ kind: 'approval', id: ev.approvalId });
      return;
    }
    if (ev.jobId && jobs.some((j) => j.id === ev.jobId)) {
      setSelection({ kind: 'job', id: ev.jobId });
      return;
    }
    if (ev.targetAgentId && agents.some((a) => a.id === ev.targetAgentId)) {
      setSelection({ kind: 'agent', id: ev.targetAgentId });
      return;
    }
    if (ev.agentId && agents.some((a) => a.id === ev.agentId)) {
      setSelection({ kind: 'agent', id: ev.agentId });
    }
  }, []);

  const handleRefresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await Promise.all([
        loadRuns(latestQueryRef.current),
        loadCaps(),
        activeRunIdRef.current ? reloadActiveRun() : Promise.resolve(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [refreshing, loadRuns, loadCaps, reloadActiveRun]);

  const selectAgent = useCallback((id) => select({ kind: 'agent', id }), [select]);
  const selectTool = useCallback((id) => select({ kind: 'tool', id }), [select]);
  const selectTask = useCallback((id) => select({ kind: 'task', id }), [select]);
  const selectSpan = useCallback((key) => select({ kind: 'span', id: key }), [select]);
  const selectFile = useCallback((id) => select({ kind: 'file', id }), [select]);
  const selectHint = useCallback((id) => select({ kind: 'hint', id }), [select]);
  const closeInspector = useCallback(() => select(EMPTY_SELECTION), [select]);

  const agents = run ? run.agents || [] : [];
  const tools = run ? run.tools || [] : [];
  const teamTasks = run ? (run.tasks || []).filter((t) => t.kind === 'team' && t.status !== 'deleted') : [];
  const timeline = run ? run.timeline || [] : [];
  const files = run ? run.files || [] : [];
  const hints = run ? run.fileHints || [] : [];
  const errors = run ? run.errors || [] : [];
  const gaps = run ? run.gaps || [] : [];
  const jobs = run ? run.jobs || [] : [];
  const approvals = run ? run.approvals || [] : [];

  const activeAgents = agents.filter((a) => a.status === 'running' || a.status === 'waiting_approval').length;
  const runningTools = tools.filter((t) => t.status === 'running').length;
  const failedTools = tools.filter((t) => t.status === 'failed' || t.isError).length;
  const pendingJobs = jobs.filter((j) => j.endedAt == null).length;
  const pendingApprovals = approvals.filter((a) => a.outcome == null).length;
  const alertCount = errors.length + gaps.length;

  const tabCounts = {
    topology: agents.length,
    tasks: teamTasks.length,
    timeline: timeline.length,
    tools: tools.length,
    files: files.length + hints.length,
    messages: alertCount,
  };

  const selectedAgentId = selection.kind === 'agent' ? selection.id : null;
  const selectedTaskId = selection.kind === 'task' ? selection.id : null;
  const selectedSpanKey = selection.kind === 'span' ? selection.id : null;
  const selectedToolId = selection.kind === 'tool' ? selection.id : null;
  const selectedFileId = selection.kind === 'file' ? selection.id : null;

  function renderTab() {
    if (!run) return null;
    if (tab === 'tasks') {
      return <TasksView run={run} selectedTaskId={selectedTaskId} onSelectTask={selectTask} onSelectAgent={selectAgent} />;
    }
    if (tab === 'timeline') {
      return <TimelineView run={run} selectedSpanKey={selectedSpanKey} onSelectSpan={selectSpan} onSelectEvent={handleSelectEvent} />;
    }
    if (tab === 'tools') {
      return <ToolsView run={run} selectedToolId={selectedToolId} onSelectTool={selectTool} />;
    }
    if (tab === 'files') {
      return <FilesView run={run} selectedFileId={selectedFileId} onSelectFile={selectFile} onSelectHint={selectHint} onSelectTool={selectTool} />;
    }
    if (tab === 'messages') {
      return <MessagesView run={run} onSelectTool={selectTool} onSelectAgent={selectAgent} />;
    }
    return <TopologyView run={run} selectedAgentId={selectedAgentId} onSelectAgent={selectAgent} onSelectEvent={handleSelectEvent} />;
  }

  const progress = run ? run.progress || {} : {};
  const progressKnown = Boolean(progress.known);
  const tokens = run ? run.tokens || {} : {};
  const truncSummary = run ? truncationText(run.truncation) : '';
  const streamLabel = STREAM_LABELS[streamState] || streamState;
  const streamTitle = streamError ? ('实时通道：' + streamError) : '通过同源 SSE 接收服务端的运行更新通知';

  let mainBody = null;
  if (runState.error && !run) {
    mainBody = (
      <EmptyState icon="alert" title="无法加载运行快照" hint={runState.error + '（ID：' + (activeRunId || '未知') + '）'}>
        <button type="button" className="tv-btn" onClick={handleRefresh}>重试</button>
      </EmptyState>
    );
  } else if (activeRunId && !run) {
    mainBody = (
      <div className="tv-empty" style={{ padding: '64px 16px' }}>
        <div className="tv-empty-icon"><Icon name="spinner" size={22} className="tv-spin" /></div>
        <div className="tv-empty-title">正在加载运行快照…</div>
      </div>
    );
  } else if (!run) {
    mainBody = (
      <EmptyState
        icon="topology"
        title={runsMeta.loading ? '正在读取运行记录…' : '还没有可展示的运行'}
        hint={runsMeta.loading
          ? '正在扫描本机会话日志与实时会话。'
          : '在 DeepSeek Harness 中开始任意会话后，这里会自动出现对应的执行拓扑、任务与工具调用。本插件只读观测，不修改任何会话。'}
      />
    );
  } else {
    mainBody = (
      <>
        <div className="tv-run-head">
          <div className="tv-run-head-main">
            <h1 className="tv-run-h1">{run.title || '未命名会话'}</h1>
            <div className="tv-run-meta-row">
              <StatusBadge status={run.status} />
              {run.live ? <LiveDot live label="实时会话" /> : <Pill tone="muted"><Icon name="clock" size={12} /> 历史回放</Pill>}
              {run.preview ? <Pill tone="warn">合成演示</Pill> : null}
              <span className="tv-muted tv-nowrap">更新于 {relativeTime(run.updatedAt)}</span>
              <span className="tv-muted tv-mono tv-nowrap" title={run.id}>#{shortId(run.id, 10)}</span>
            </div>
            <div className="tv-run-meta-row">
              <Icon name="folder" size={12} />
              <span className="tv-cwd-text" title={run.cwd || undefined}>{run.cwd || '无工作目录信息'}</span>
            </div>
          </div>
        </div>

        {run.preview ? (
          <div className="tv-banner tv-banner-warn">
            <Icon name="info" size={14} />
            <span>当前运行是预览服务器注入的<b>合成演示数据</b>，仅用于验证界面与实时刷新，并非真实会话。</span>
          </div>
        ) : null}
        {!run.live ? (
          <div className="tv-banner tv-banner-info">
            <Icon name="info" size={14} />
            <span>历史回放来自本机会话日志：不包含实时进程事件与文件快照，未闭合的回合、工具或任务以“未知 / 未观测到结束”展示。</span>
          </div>
        ) : null}
        {run.truncated ? (
          <div className="tv-banner tv-banner-warn">
            <Icon name="alert" size={14} />
            <span>数据已按上限截断{truncSummary ? '（' + truncSummary + '）' : ''}，当前展示不是全量，详见“消息与缺口”。</span>
          </div>
        ) : null}
        {runState.error ? (
          <div className="tv-banner tv-banner-error">
            <Icon name="alert" size={14} />
            <span>刷新最新快照失败：{runState.error}。当前展示的是上一次成功获取的数据。</span>
          </div>
        ) : null}

        <div className="tv-stats">
          <div className="tv-stat" title={progressKnown ? basisLabel(progress.basis) : '未观测到团队任务或主代理待办清单，因此不估算进度'}>
            <div className="tv-stat-label"><Icon name="check" size={12} />任务进度</div>
            {progressKnown
              ? <div className="tv-stat-value">{percentText(progress.fraction)}</div>
              : <div className="tv-stat-value tv-stat-small">未知</div>}
            {progressKnown ? <ProgressBar fraction={progress.fraction} known height={4} /> : null}
            <div className="tv-stat-hint">
              {progressKnown
                ? formatNumber(progress.completed) + ' / ' + formatNumber(progress.total) + ' 已完成'
                : basisLabel(progress.basis)}
            </div>
          </div>
          <div className="tv-stat">
            <div className="tv-stat-label"><Icon name="cpu" size={12} />代理</div>
            <div className="tv-stat-value">{formatNumber(agents.length)}</div>
            <div className="tv-stat-hint">{activeAgents} 活跃 · {Math.max(0, agents.length - activeAgents)} 其他</div>
          </div>
          <div className="tv-stat">
            <div className="tv-stat-label"><Icon name="tools" size={12} />工具调用</div>
            <div className="tv-stat-value">{formatNumber(tools.length)}</div>
            <div className="tv-stat-hint">{runningTools} 运行中 · {failedTools} 失败</div>
          </div>
          <div className="tv-stat">
            <div className="tv-stat-label"><Icon name="terminal" size={12} />后台任务</div>
            <div className="tv-stat-value">{formatNumber(jobs.length)}</div>
            <div className="tv-stat-hint">{pendingJobs > 0 ? pendingJobs + ' 个结果未知' : (jobs.length > 0 ? '均已观测到结束' : '无后台任务')}</div>
          </div>
          <div className="tv-stat">
            <div className="tv-stat-label"><Icon name="shield" size={12} />审批</div>
            <div className="tv-stat-value">{formatNumber(approvals.length)}</div>
            <div className="tv-stat-hint">{pendingApprovals > 0 ? pendingApprovals + ' 个等待审批' : (approvals.length > 0 ? '均已观测到决定' : '无审批请求')}</div>
          </div>
          <div className="tv-stat" title={'输入 ' + formatNumber(tokens.inputTokens) + ' · 输出 ' + formatNumber(tokens.outputTokens) + ' · 缓存读 ' + formatNumber(tokens.cacheReadTokens)}>
            <div className="tv-stat-label"><Icon name="layers" size={12} />令牌</div>
            <div className="tv-stat-value">{tokens.calls ? formatCompact(tokens.totalTokens) : '—'}</div>
            <div className="tv-stat-hint">{tokens.calls ? ('输入 ' + formatCompact(tokens.inputTokens) + ' · 输出 ' + formatCompact(tokens.outputTokens)) : '暂无用量记录'}</div>
          </div>
        </div>

        <div className="tv-tabs" role="tablist" aria-label="运行视图">
          {TABS.map((item) => {
            const count = tabCounts[item.id];
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                className={'tv-tab' + (tab === item.id ? ' is-active' : '')}
                onClick={() => setTab(item.id)}
              >
                <Icon name={item.icon} size={13} />
                <span>{item.label}</span>
                {typeof count === 'number' ? (
                  <span className={'tv-tab-count' + (item.id === 'messages' && alertCount > 0 ? ' tv-count-alert' : '')}>{count}</span>
                ) : null}
              </button>
            );
          })}
        </div>
        <div className="tv-tab-body">{renderTab()}</div>
      </>
    );
  }

  if (mode === 'boss') {
    return (
      <BossView
        run={run}
        runState={runState}
        runs={runs}
        runsMeta={runsMeta}
        activeRunId={activeRunId}
        onSelectRun={selectRun}
        streamState={streamState}
        streamError={streamError}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        onOpenDetails={() => setMode('detail')}
        capsError={capsError}
        previewMode={previewMode}
        caps={caps}
      />
    );
  }

  return (
    <div className="tv-root">
      <header className="tv-header">
        <div className="tv-header-left">
          <BrandMark size={24} />
          <div>
            <div className="tv-header-title">任务可视化</div>
            <div className="tv-header-sub">DeepSeek Harness · 多代理执行观测</div>
          </div>
        </div>
        <div className="tv-header-badges">
          <Pill tone="neutral" title="只读观测：不提供暂停、重试、审批或修改会话状态的接口"><Icon name="shield" size={12} /> 只读观测</Pill>
          {previewMode || (caps && caps.preview) ? <Pill tone="warn">演示模式</Pill> : null}
          {caps && caps.version ? <Pill tone="neutral">v{caps.version}</Pill> : null}
        </div>
        <div className="tv-header-right">
          <button type="button" className="tv-btn" onClick={() => setMode('boss')} title="返回任务看板">
            <Icon name="arrowLeft" size={14} /><span>看板</span>
          </button>
          <span className={'tv-stream-state tv-stream-' + streamState} title={streamTitle}>
            <span className="tv-stream-dot" />
            <span>{streamLabel}</span>
          </span>
          <button type="button" className={'tv-btn' + (showLeft ? ' is-active' : '')} onClick={() => setShowLeft((v) => !v)} title="显示或隐藏左侧运行记录">
            <Icon name="panelLeft" size={14} /><span>运行</span>
          </button>
          <button type="button" className={'tv-btn' + (showInspector ? ' is-active' : '')} onClick={() => setShowInspector((v) => !v)} title="显示或隐藏右侧检查器">
            <Icon name="panelRight" size={14} /><span>检查器</span>
          </button>
          <button type="button" className="tv-btn" onClick={handleRefresh} disabled={refreshing} title="刷新运行列表与当前快照">
            <Icon name="refresh" size={14} className={refreshing ? 'tv-spin' : ''} /><span>刷新</span>
          </button>
        </div>
      </header>

      <div className="tv-body">
        {showLeft ? (
          <RunsSidebar
            runs={runs}
            total={runsMeta.total}
            candidateCount={runsMeta.candidateCount}
            loading={runsMeta.loading}
            error={runsMeta.error}
            query={queryInput}
            onQuery={setQueryInput}
            activeRunId={activeRunId}
            onSelect={selectRun}
            caps={caps}
          />
        ) : null}

        <main className="tv-main">
          {capsError ? (
            <div className="tv-banner tv-banner-error">
              <Icon name="alert" size={14} />
              <span>无法读取插件能力信息：{capsError} 部分功能状态未知。</span>
            </div>
          ) : null}
          {mainBody}
        </main>

        {showInspector && run ? (
          <Inspector run={run} selection={selection} onClose={closeInspector} api={api} onSelect={select} />
        ) : null}
      </div>
    </div>
  );
}
