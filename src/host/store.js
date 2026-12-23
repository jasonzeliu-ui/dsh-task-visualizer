import { DEFAULT_LIMITS } from './limits.js';
import { publicLimits } from './limits.js';
import { normalizeId, isSafeId, shortId, safeText, clampInt, redactSecrets, finiteNumber } from './util.js';
import { LruCache, scanHistoryIndex, loadHistorySession } from './history.js';
import { createRunState, registerSession, applyEvent, finalizeRun, buildRunSummary, SCHEMA_VERSION } from './reducer.js';

export const PLUGIN_NAME = 'dsh-task-visualizer';
export const PLUGIN_VERSION = '0.1.0';

export function httpError(status, code, message) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

function addExtraGap(state, code, message, sessionId) {
  const key = code + '|' + (sessionId || '');
  if (state.gapKeys.has(key)) return;
  state.gapKeys.add(key);
  const gap = { code, message, severity: 'warn' };
  if (sessionId) gap.sessionId = sessionId;
  state.gaps.push(gap);
}

function sanitizeDiff(diff, limits) {
  const path = safeText(typeof diff.path === 'string' ? diff.path : '', 400).text;
  const display = safeText(typeof diff.display === 'string' && diff.display ? diff.display : path, 400).text;
  if (diff.kind === 'text') {
    let used = 0;
    let truncated = false;
    const hunksOut = [];
    const hunks = Array.isArray(diff.hunks) ? diff.hunks : [];
    for (const hunk of hunks) {
      if (!hunk || typeof hunk !== 'object') continue;
      const lines = [];
      for (const line of Array.isArray(hunk.lines) ? hunk.lines : []) {
        const safe = redactSecrets(typeof line === 'string' ? line : String(line));
        if (used + safe.length > limits.diffMaxChars) { truncated = true; break; }
        used += safe.length;
        lines.push(safe);
      }
      if (lines.length) {
        hunksOut.push({
          oldStart: finiteNumber(hunk.oldStart, 0),
          oldLines: finiteNumber(hunk.oldLines, 0),
          newStart: finiteNumber(hunk.newStart, 0),
          newLines: finiteNumber(hunk.newLines, 0),
          lines,
        });
      }
      if (truncated) break;
    }
    return {
      kind: 'text',
      path,
      display,
      before: Boolean(diff.before),
      after: Boolean(diff.after),
      coarse: Boolean(diff.coarse),
      hunks: hunksOut,
      truncated,
    };
  }
  return { kind: diff.kind === 'binary' ? 'binary' : 'oversized', path, display };
}

export class RunStore {
  constructor(options = {}) {
    this.sessionsRoot = typeof options.sessionsRoot === 'string' ? options.sessionsRoot : '';
    this.limits = options.limits || DEFAULT_LIMITS;
    this.preview = Boolean(options.preview);
    this.packageVersion = options.version || PLUGIN_VERSION;
    this.logger = options.logger || null;
    this.getWorkspaceChanges = typeof options.getWorkspaceChanges === 'function' ? options.getWorkspaceChanges : () => null;
    this.historyCache = new LruCache(this.limits.historyCacheEntries);
    this.snapshotCache = new LruCache(this.limits.snapshotCacheEntries);
    this.summaryCache = new LruCache(this.limits.listSummaryCacheEntries);
    this.live = new Map();
    this.runVersions = new Map();
    this.sses = new Set();
    this.dirtyRuns = new Set();
    this.runsChanged = false;
    this.flushTimer = null;
    this.sessions = null;
    this.disposed = false;
    this.initDone = false;
    this.indexedAt = null;
    this.index = {
      entries: new Map(),
      rootGroups: new Map(),
      totalFiles: 0,
      indexedFiles: 0,
      skippedFiles: 0,
      truncatedIndex: false,
      truncatedCount: 0,
    };
  }

  init() {
    if (this.initDone) return;
    this.initDone = true;
    const started = Date.now();
    try {
      this.index = scanHistoryIndex(this.sessionsRoot, this.limits, this.logger);
    } catch (error) {
      this.logger?.warn?.('task-visualizer: history scan failed', error?.message);
    }
    this.indexedAt = Date.now();
    this.logger?.info?.(
      'task-visualizer: indexed ' + this.index.indexedFiles + '/' + this.index.totalFiles + ' session logs in ' + (this.indexedAt - started) + 'ms'
    );
  }

  attachSessions(sessions) {
    this.sessions = sessions;
    let list = [];
    try {
      list = typeof sessions?.list === 'function' ? sessions.list() : [];
    } catch (error) {
      this.logger?.warn?.('task-visualizer: sessions.list failed', error?.message);
    }
    if (Array.isArray(list)) {
      for (const session of list) this.trackSession(session);
    }
  }

  trackSession(session) {
    if (!session || typeof session.id !== 'string' || !session.id) return;
    const key = normalizeId(session.id);
    if (!key) return;
    const header = session.header && typeof session.header === 'object' ? { ...session.header, id: session.id } : { id: session.id };
    let entry = this.live.get(key);
    if (!entry) {
      entry = {
        key,
        sessionId: session.id,
        session,
        header,
        events: new Map(),
        pending: [],
        bootstrapped: false,
        bootstrapping: false,
        disposed: false,
        dropped: 0,
        readError: null,
        lastEventAt: typeof header.createdAt === 'number' ? header.createdAt : null,
      };
      this.live.set(key, entry);
    } else {
      entry.session = session;
      entry.sessionId = session.id;
      entry.header = header;
      entry.disposed = false;
    }
    const rootKey = this.resolveRootKeyForLive(key);
    this.bumpVersion(rootKey);
    this.markDirty(rootKey);
    this.runsChanged = true;
    this.scheduleFlush();
    if (!entry.bootstrapped && !entry.bootstrapping) this.bootstrap(entry, session);
  }

  async bootstrap(entry, session) {
    entry.bootstrapping = true;
    let events = [];
    let readError = null;
    try {
      if (typeof session.readEvents === 'function') {
        const result = await session.readEvents(0);
        if (Array.isArray(result)) events = result;
      }
    } catch (firstError) {
      try {
        const result = await session.readEvents();
        if (Array.isArray(result)) events = result;
      } catch (secondError) {
        readError = secondError || firstError;
      }
    }
    if (this.disposed) { entry.bootstrapping = false; return; }
    const boot = new Map();
    for (const event of events) {
      if (event && typeof event.type === 'string' && typeof event.seq === 'number') boot.set(event.seq, event);
    }
    for (const event of entry.pending) {
      if (event && typeof event.type === 'string' && typeof event.seq === 'number') boot.set(event.seq, event);
    }
    entry.pending = [];
    let list = Array.from(boot.values()).sort((a, b) => a.seq - b.seq);
    if (list.length > this.limits.maxSessionEvents) {
      const dropped = list.length - this.limits.maxSessionEvents;
      list = list.slice(list.length - this.limits.maxSessionEvents);
      entry.dropped += dropped;
    }
    entry.events = new Map(list.map((event) => [event.seq, event]));
    for (const event of list) {
      if (typeof event.time === 'number' && (entry.lastEventAt == null || event.time > entry.lastEventAt)) entry.lastEventAt = event.time;
    }
    entry.bootstrapped = true;
    entry.bootstrapping = false;
    if (readError) {
      entry.readError = String(readError?.message || readError);
      this.logger?.warn?.('task-visualizer: session.readEvents failed', entry.readError);
    }
    const rootKey = this.resolveRootKeyForLive(entry.key);
    this.bumpVersion(rootKey);
    this.markDirty(rootKey);
    this.runsChanged = true;
    this.scheduleFlush();
  }

  onSessionCreated(session) {
    if (this.disposed) return;
    this.trackSession(session);
  }

  onSessionEvent(session, event) {
    if (this.disposed) return;
    if (!event || typeof event.type !== 'string' || typeof event.seq !== 'number' || !Number.isFinite(event.seq)) return;
    const key = normalizeId(session?.id);
    if (!key) return;
    let entry = this.live.get(key);
    if (!entry) {
      this.trackSession(session);
      entry = this.live.get(key);
    }
    if (!entry) return;
    entry.session = session;
    if (session.header && typeof session.header === 'object') entry.header = { ...session.header, id: session.id || entry.sessionId };
    if (typeof event.time === 'number' && (entry.lastEventAt == null || event.time > entry.lastEventAt)) entry.lastEventAt = event.time;
    if (!entry.bootstrapped) {
      entry.pending.push(event);
      const cap = Math.max(this.limits.maxSessionEvents * 2, 1000);
      if (entry.pending.length > cap) entry.pending.splice(0, entry.pending.length - cap);
    } else {
      entry.events.set(event.seq, event);
      if (entry.events.size > this.limits.maxSessionEvents) {
        const seqs = Array.from(entry.events.keys()).sort((a, b) => a - b);
        const dropCount = entry.events.size - this.limits.maxSessionEvents;
        for (let i = 0; i < dropCount; i++) entry.events.delete(seqs[i]);
        entry.dropped += dropCount;
      }
    }
    const rootKey = this.resolveRootKeyForLive(key);
    this.bumpVersion(rootKey);
    this.markDirty(rootKey);
    this.runsChanged = true;
    this.scheduleFlush();
  }

  onSessionDisposed(session) {
    if (this.disposed) return;
    const key = normalizeId(session?.id);
    if (!key) return;
    const entry = this.live.get(key);
    if (!entry) return;
    entry.disposed = true;
    if (session.header && typeof session.header === 'object') entry.header = { ...session.header, id: session.id || entry.sessionId };
    const rootKey = this.resolveRootKeyForLive(key);
    this.bumpVersion(rootKey);
    this.markDirty(rootKey);
    this.runsChanged = true;
    this.scheduleFlush();
  }

  resolveRootKeyForLive(keyRaw) {
    let cursor = normalizeId(keyRaw);
    if (!cursor) return cursor;
    const seen = new Set();
    while (cursor && !seen.has(cursor)) {
      seen.add(cursor);
      const liveEntry = this.live.get(cursor);
      const hist = this.index.entries.get(cursor);
      const header = liveEntry?.header || hist?.header;
      const parentRaw = header && typeof header.parentSession === 'string' ? header.parentSession : '';
      if (!parentRaw) return cursor;
      const parent = normalizeId(parentRaw);
      if (!parent || (!this.live.has(parent) && !this.index.entries.has(parent))) return cursor;
      cursor = parent;
    }
    return cursor;
  }

  bumpVersion(rootKey) {
    if (!rootKey) return;
    this.runVersions.set(rootKey, (this.runVersions.get(rootKey) || 0) + 1);
  }

  markDirty(rootKey) {
    if (rootKey) this.dirtyRuns.add(rootKey);
  }

  scheduleFlush() {
    if (this.flushTimer || this.disposed) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      this.flushNotifications();
    }, Math.max(10, this.limits.debounceMs));
    if (typeof this.flushTimer.unref === 'function') this.flushTimer.unref();
  }

  flushNotifications() {
    const dirty = Array.from(this.dirtyRuns);
    this.dirtyRuns.clear();
    const runsChanged = this.runsChanged;
    this.runsChanged = false;
    if (this.sses.size === 0) return;
    const at = Date.now();
    for (const client of Array.from(this.sses)) {
      try {
        if (runsChanged) this.writeSse(client, 'runs.changed', { at });
        for (const runId of dirty) {
          if (!client.runFilter || client.runFilter === runId) {
            this.writeSse(client, 'run.updated', { runId, version: this.runVersions.get(runId) || 0, at });
          }
        }
      } catch {
        this.removeSse(client);
      }
    }
  }

  writeSse(client, eventName, payload) {
    client.res.write('event: ' + eventName + '\ndata: ' + JSON.stringify(payload) + '\n\n');
  }

  subscribe(req, res, runFilter) {
    if (this.sses.size >= this.limits.maxSseClients) return false;
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    });
    if (typeof res.flushHeaders === 'function') res.flushHeaders();
    const client = { res, runFilter: runFilter || null, heartbeat: null };
    this.sses.add(client);
    try {
      this.writeSse(client, 'hello', {
        at: Date.now(),
        run: client.runFilter,
        version: client.runFilter ? this.runVersions.get(client.runFilter) || 0 : 0,
        preview: this.preview,
      });
    } catch {
      this.removeSse(client);
      return true;
    }
    client.heartbeat = setInterval(() => {
      try { res.write(': ping\n\n'); } catch { this.removeSse(client); }
    }, Math.max(1000, this.limits.heartbeatMs));
    if (typeof client.heartbeat.unref === 'function') client.heartbeat.unref();
    const cleanup = () => this.removeSse(client);
    req.on?.('close', cleanup);
    res.on?.('close', cleanup);
    res.on?.('error', cleanup);
    return true;
  }

  removeSse(client) {
    if (!client) return;
    if (!this.sses.has(client)) return;
    this.sses.delete(client);
    if (client.heartbeat) clearInterval(client.heartbeat);
    try { if (!client.res.writableEnded) client.res.end(); } catch { /* ignore */ }
  }

  getWorkspaceService() {
    try {
      const service = this.getWorkspaceChanges();
      if (service && typeof service.summary === 'function') return service;
    } catch { /* service unavailable */ }
    return null;
  }

  capabilities() {
    const service = this.getWorkspaceService();
    return {
      name: PLUGIN_NAME,
      displayName: '任务可视化',
      version: this.packageVersion,
      schemaVersion: SCHEMA_VERSION,
      mode: 'observe-only',
      preview: this.preview,
      features: {
        live: true,
        history: true,
        workspaceDiff: Boolean(service && typeof service.diff === 'function'),
        workspaceSummary: Boolean(service && typeof service.summary === 'function'),
        sse: true,
        commands: false,
      },
      limits: publicLimits(this.limits),
      index: {
        totalFiles: this.index.totalFiles,
        indexedFiles: this.index.indexedFiles,
        skippedFiles: this.index.skippedFiles,
        truncatedIndex: Boolean(this.index.truncatedIndex),
        indexedAt: this.indexedAt,
      },
      serverAt: Date.now(),
    };
  }

  hasRun(id) {
    if (typeof id !== 'string' || !isSafeId(id)) return false;
    const key = normalizeId(id);
    if (this.index.rootGroups.has(key)) return true;
    for (const entry of this.live.values()) {
      if (this.resolveRootKeyForLive(entry.key) === key) return true;
    }
    return false;
  }

  collectMembers(rootKey) {
    const members = new Map();
    const histGroup = this.index.rootGroups.get(rootKey);
    if (histGroup) {
      for (const entry of histGroup) {
        members.set(entry.key, {
          key: entry.key,
          sessionId: entry.sessionId,
          header: entry.header,
          historyEntry: entry,
          liveEntry: null,
        });
      }
    }
    for (const liveEntry of this.live.values()) {
      if (this.resolveRootKeyForLive(liveEntry.key) !== rootKey) continue;
      const existing = members.get(liveEntry.key);
      const header = liveEntry.header || existing?.header || { id: liveEntry.sessionId };
      if (existing) {
        existing.liveEntry = liveEntry;
        existing.header = header;
        existing.sessionId = liveEntry.sessionId || header.id || existing.sessionId;
      } else {
        members.set(liveEntry.key, {
          key: liveEntry.key,
          sessionId: liveEntry.sessionId || header.id || liveEntry.key,
          header,
          historyEntry: null,
          liveEntry,
        });
      }
    }
    const list = Array.from(members.values());
    list.sort((a, b) => {
      if (a.key === rootKey) return -1;
      if (b.key === rootKey) return 1;
      return (a.header?.createdAt || 0) - (b.header?.createdAt || 0) || a.key.localeCompare(b.key);
    });
    return list;
  }

  buildSnapshot(rootKeyRaw, options = {}) {
    const rootKey = normalizeId(rootKeyRaw);
    const allMembers = this.collectMembers(rootKey);
    if (allMembers.length === 0) return null;
    const liveRun = allMembers.some((m) => m.liveEntry && !m.liveEntry.disposed);
    // history snapshot cache (immutable on disk)
    let historySig = null;
    if (!liveRun && !options.onlyRoot) {
      historySig = 'h:' + allMembers.map((m) => m.key + ':' + (m.historyEntry?.mtimeMs || 0) + ':' + (m.historyEntry?.size || 0)).join('|');
      const cached = this.snapshotCache.get(rootKey + '|' + historySig);
      if (cached) return cached;
    }
    const state = createRunState({ runId: rootKey, rootKey, live: liveRun, preview: this.preview, limits: this.limits });
    let members = allMembers;
    if (options.onlyRoot) members = allMembers.filter((m) => m.key === rootKey);
    if (members.length === 0) return null;
    if (members.length > this.limits.maxRunSessions) {
      const rootMember = members.find((m) => m.key === rootKey);
      const others = members.filter((m) => m.key !== rootKey).slice(0, Math.max(0, this.limits.maxRunSessions - 1));
      const keptCount = others.length + (rootMember ? 1 : 0);
      const droppedSessions = members.length - keptCount;
      members = rootMember ? [rootMember, ...others] : others;
      state.truncation.sessionsDropped = droppedSessions;
      addExtraGap(state, 'run-sessions-truncated', '该运行包含超过上限的会话，已省略 ' + droppedSessions + ' 个子会话及其事件。');
    }
    const memberByKey = new Map(members.map((m) => [m.key, m]));
    const orderIndex = new Map(members.map((m, index) => [m.key, index]));
    const merged = [];
    for (const member of members) {
      const header = member.header || {};
      const liveEntry = member.liveEntry;
      const histEntry = member.historyEntry;
      let events = [];
      let histMeta = null;
      let sessionId = member.sessionId || header.id || member.key;
      if (liveEntry) {
        sessionId = liveEntry.sessionId || liveEntry.session?.id || header.id || member.key;
        registerSession(state, { key: member.key, sessionId, header: liveEntry.header || header, live: !liveEntry.disposed });
        if (liveEntry.disposed) {
          const agent = state.agents.get(member.key);
          if (agent) agent.disposed = true;
        }
        if (histEntry) {
          histMeta = loadHistorySession(histEntry, this.limits, this.historyCache);
          if (histMeta.tooLarge) addExtraGap(state, 'session-log-too-large', '历史会话日志过大，已跳过磁盘读取：' + shortId(member.key), sessionId);
          if (histMeta.failedFrames > 0) addExtraGap(state, 'session-frames-damaged', '部分 zstd 帧无法解码（' + histMeta.failedFrames + ' 帧），相关事件可能缺失。', sessionId);
          if (histMeta.parseErrors > 0) addExtraGap(state, 'session-lines-damaged', '部分日志行无法解析（' + histMeta.parseErrors + ' 行），相关事件可能缺失。', sessionId);
          if (histMeta.readError) addExtraGap(state, 'session-read-failed', '读取历史会话日志失败：' + safeText(histMeta.readError, 160).text, sessionId);
        }
        const map = new Map(liveEntry.events);
        if (histMeta && (!liveEntry.bootstrapped || liveEntry.dropped > 0)) {
          for (const event of histMeta.events) {
            if (!map.has(event.seq)) map.set(event.seq, event);
          }
        }
        events = Array.from(map.values()).sort((a, b) => a.seq - b.seq);
        let available = events.length;
        if (histMeta) available = Math.max(available, histMeta.events.length + histMeta.droppedEvents);
        available = Math.max(available, liveEntry.events.size + liveEntry.dropped);
        if (events.length > this.limits.maxSessionEvents) {
          events = events.slice(events.length - this.limits.maxSessionEvents);
        }
        const dropped = Math.max(0, available - events.length);
        if (dropped > 0) {
          state.truncation.eventsDropped += dropped;
          addExtraGap(state, 'session-events-truncated', '会话 ' + shortId(member.key) + ' 的事件超过上限，仅保留最近 ' + events.length + ' 条（约 ' + dropped + ' 条较早事件未加载）。', sessionId);
        }
        if (liveEntry.readError) addExtraGap(state, 'session-read-failed', '读取实时会话历史失败，可能缺少早期事件：' + safeText(liveEntry.readError, 160).text, sessionId);
      } else if (histEntry) {
        registerSession(state, { key: member.key, sessionId, header, live: false });
        histMeta = loadHistorySession(histEntry, this.limits, this.historyCache);
        events = histMeta.events;
        if (histMeta.tooLarge) addExtraGap(state, 'session-log-too-large', '历史会话日志过大，已跳过：' + shortId(member.key), sessionId);
        if (histMeta.failedFrames > 0) addExtraGap(state, 'session-frames-damaged', '部分 zstd 帧无法解码（' + histMeta.failedFrames + ' 帧），相关事件可能缺失。', sessionId);
        if (histMeta.parseErrors > 0) addExtraGap(state, 'session-lines-damaged', '部分日志行无法解析（' + histMeta.parseErrors + ' 行），相关事件可能缺失。', sessionId);
        if (histMeta.readError) addExtraGap(state, 'session-read-failed', '读取历史会话日志失败：' + safeText(histMeta.readError, 160).text, sessionId);
        if (events.length > this.limits.maxSessionEvents) events = events.slice(events.length - this.limits.maxSessionEvents);
        const dropped = Math.max(0, (histMeta.events.length + histMeta.droppedEvents) - events.length);
        if (dropped > 0) {
          state.truncation.eventsDropped += dropped;
          addExtraGap(state, 'session-events-truncated', '会话 ' + shortId(member.key) + ' 的事件超过上限，仅保留最近 ' + events.length + ' 条（约 ' + dropped + ' 条较早事件未加载）。', sessionId);
        }
      } else {
        continue;
      }
      const order = orderIndex.get(member.key);
      for (const event of events) {
        merged.push({
          agentKey: member.key,
          order,
          seq: event.seq,
          time: typeof event.time === 'number' && Number.isFinite(event.time) ? event.time : 0,
          event,
        });
      }
    }
    merged.sort((a, b) => a.time - b.time || a.order - b.order || a.seq - b.seq);
    if (merged.length > this.limits.maxRunEvents) {
      const max = this.limits.maxRunEvents;
      const dropped = merged.length - max;
      if (max <= 0) {
        merged.length = 0;
      } else {
        const headCount = Math.min(max, Math.max(0, Math.floor(max * (this.limits.maxRunEventsHeadRatio ?? 0.4))));
        const tailCount = max - headCount;
        const head = merged.slice(0, headCount);
        const tail = tailCount > 0 ? merged.slice(merged.length - tailCount) : [];
        merged.length = 0;
        merged.push(...head, ...tail);
      }
      state.truncation.eventsDropped += dropped;
      addExtraGap(state, 'run-events-truncated', '运行事件总数超过上限（' + (dropped + merged.length) + '），已省略中间 ' + dropped + ' 条事件；早期与最新事件仍保留。');
    }
    for (const item of merged) {
      try {
        applyEvent(state, item.agentKey, item.event);
      } catch (error) {
        state.rawStats.eventsIgnored += 1;
        addExtraGap(state, 'event-apply-failed', '部分事件无法应用（' + String(item.event?.type || '?').slice(0, 60) + '），相关状态可能缺失。');
        this.logger?.warn?.('task-visualizer: applyEvent failed', item.event?.type, error?.message);
      }
    }
    if (state.truncation.workspaceEventsDropped > 0) {
      addExtraGap(state, 'workspace-events-truncated', '工作区变更事件超过上限，已省略部分较早的文件变更记录。');
    }
    // authoritative workspace file summaries (live only)
    let missingSummary = 0;
    if (!options.onlyRoot && state.workspaceEvents.length > 0) {
      const service = this.getWorkspaceService();
      for (const we of state.workspaceEvents) {
        const member = memberByKey.get(we.agentId);
        const liveEntry = member?.liveEntry;
        if (!liveEntry || liveEntry.disposed || !service || typeof service.summary !== 'function') { missingSummary += 1; continue; }
        let summary = null;
        try {
          summary = service.summary(liveEntry.sessionId || liveEntry.session?.id || we.sessionId, we.seq);
        } catch { summary = null; }
        if (!summary || !Array.isArray(summary.files)) { missingSummary += 1; continue; }
        const turn = summary.turn ?? we.turn;
        for (let i = 0; i < summary.files.length; i++) {
          const file = summary.files[i];
          if (!file || typeof file.path !== 'string') continue;
          const pathSafe = safeText(file.path, 400).text;
          const displaySafe = safeText(typeof file.display === 'string' && file.display ? file.display : file.path, 400).text;
          const key = we.agentId + ':' + pathSafe;
          if (state.files.has(key)) state.files.delete(key);
          state.files.set(key, {
            id: key,
            path: pathSafe,
            display: displaySafe,
            added: finiteNumber(file.added, 0),
            deleted: finiteNumber(file.deleted, 0),
            binary: Boolean(file.binary),
            oversized: Boolean(file.oversized),
            agentId: we.agentId,
            seq: we.seq,
            fileIndex: i,
            turn,
            at: we.at,
            diffAvailable: !file.binary && !file.oversized,
            source: 'workspace-summary',
          });
          while (state.files.size > this.limits.maxFiles) {
            const oldest = state.files.keys().next().value;
            state.files.delete(oldest);
            state.truncation.filesDropped += 1;
          }
        }
      }
      if (missingSummary > 0) {
        addExtraGap(state, 'file-summary-unavailable', '有 ' + missingSummary + ' 次工作区变更事件无法读取权威文件汇总（历史日志不含文件快照，或对应会话已释放/未提供 workspaceChanges 服务）。文件列表可能不完整；工具参数推断仅作线索。');
      }
    }
    const snapshot = finalizeRun(state, {
      live: liveRun,
      snapshotAt: liveRun ? Date.now() : null,
      version: this.runVersions.get(rootKey) || 0,
      rootSessionId: memberByKey.get(rootKey)?.sessionId,
    });
    if (!liveRun && historySig && !options.onlyRoot) this.snapshotCache.set(rootKey + '|' + historySig, snapshot);
    return snapshot;
  }

  resolveRootId(id) {
    if (typeof id !== 'string' || !isSafeId(id)) return null;
    const key = normalizeId(id);
    const hist = this.index.entries.get(key);
    if (hist) return hist.rootKey;
    const resolved = this.resolveRootKeyForLive(key);
    return resolved || key;
  }

  getRun(id) {
    const rootKey = this.resolveRootId(id);
    if (!rootKey) return null;
    if (!this.hasRun(rootKey)) return null;
    return this.buildSnapshot(rootKey);
  }

  getRunSummary(rootKey) {
    const norm = normalizeId(rootKey);
    let hasLive = false;
    for (const liveEntry of this.live.values()) {
      if (this.resolveRootKeyForLive(liveEntry.key) === norm) { hasLive = true; break; }
    }
    let signature;
    if (hasLive) {
      signature = 'live:' + (this.runVersions.get(norm) || 0);
    } else {
      const group = this.index.rootGroups.get(norm);
      const rootEntry = group?.find((e) => e.key === norm) || group?.[0];
      if (!rootEntry) return null;
      signature = 'hist:' + group.map((e) => e.key + ':' + e.mtimeMs + ':' + e.size).join('|');
    }
    const cached = this.summaryCache.get(norm);
    if (cached && cached.signature === signature) return cached.summary;
    const snapshot = this.buildSnapshot(norm);
    if (!snapshot) return null;
    const summary = buildRunSummary(snapshot);
    this.summaryCache.set(norm, { signature, summary });
    return summary;
  }

  rootHint(rootKey) {
    let hint = 0;
    let live = false;
    const group = this.index.rootGroups.get(rootKey);
    if (group) {
      for (const entry of group) if (entry.mtimeMs > hint) hint = entry.mtimeMs;
    }
    for (const liveEntry of this.live.values()) {
      if (this.resolveRootKeyForLive(liveEntry.key) !== rootKey) continue;
      if (!liveEntry.disposed) live = true;
      if (liveEntry.lastEventAt != null && liveEntry.lastEventAt > hint) hint = liveEntry.lastEventAt;
      const created = liveEntry.header?.createdAt;
      if (typeof created === 'number' && created > hint) hint = created;
    }
    return { hint, live };
  }

  listRuns(options = {}) {
    const limit = clampInt(options.limit, 1, 200, 50);
    const query = typeof options.q === 'string' ? options.q.trim().toLowerCase().slice(0, 120) : '';
    const rootKeys = new Set();
    for (const key of this.index.rootGroups.keys()) rootKeys.add(key);
    for (const liveEntry of this.live.values()) rootKeys.add(this.resolveRootKeyForLive(liveEntry.key));
    const candidates = [];
    for (const rootKey of rootKeys) {
      const entry = this.rootHint(rootKey);
      candidates.push({ rootKey, hint: entry.hint, live: entry.live });
    }
    candidates.sort((a, b) => (b.live ? 1 : 0) - (a.live ? 1 : 0) || b.hint - a.hint || a.rootKey.localeCompare(b.rootKey));
    const out = [];
    let total = 0;
    if (!query) {
      total = candidates.length;
      for (const candidate of candidates) {
        if (out.length >= limit) break;
        const summary = this.getRunSummary(candidate.rootKey);
        if (summary) out.push(summary);
      }
    } else {
      for (const candidate of candidates) {
        const summary = this.getRunSummary(candidate.rootKey);
        if (!summary) continue;
        if (!this.matchesQuery(summary, query)) continue;
        total += 1;
        if (out.length < limit) out.push(summary);
      }
    }
    return {
      runs: out,
      total,
      candidateCount: candidates.length,
      limit,
      q: query || null,
      index: {
        totalFiles: this.index.totalFiles,
        indexedFiles: this.index.indexedFiles,
        skippedFiles: this.index.skippedFiles,
        truncatedIndex: Boolean(this.index.truncatedIndex),
        indexedAt: this.indexedAt,
      },
      serverAt: Date.now(),
    };
  }

  matchesQuery(summary, query) {
    const haystack = [summary.title, summary.cwd, summary.id, summary.status].filter((v) => typeof v === 'string').join(' ').toLowerCase();
    return haystack.includes(query);
  }

  async getDiff(input) {
    const runId = input.runId;
    const agentIdRaw = input.agentId;
    const seq = input.seq;
    const index = input.index;
    if (!isSafeId(runId) || !isSafeId(agentIdRaw) || !Number.isInteger(seq) || seq < 0 || !Number.isInteger(index) || index < 0 || index > 100000) {
      throw httpError(400, 'INVALID_PARAM', '参数非法：需要 run、agent、seq（非负整数）、index（非负整数）。');
    }
    const rootKey = this.resolveRootId(runId);
    if (!rootKey || !this.hasRun(rootKey)) throw httpError(404, 'RUN_NOT_FOUND', '未找到该运行。');
    const agentKey = normalizeId(agentIdRaw);
    const members = this.collectMembers(rootKey);
    const member = members.find((m) => m.key === agentKey || normalizeId(m.sessionId) === agentKey);
    if (!member) throw httpError(404, 'SESSION_NOT_FOUND', '未找到该 Agent 对应的会话。');
    const liveEntry = member.liveEntry;
    const service = this.getWorkspaceService();
    if (!liveEntry || liveEntry.disposed || !service || typeof service.diff !== 'function') {
      throw httpError(404, 'DIFF_UNAVAILABLE', '文件差异仅对当前进程内的实时会话可用；历史日志不包含文件快照。');
    }
    let diff;
    try {
      diff = await service.diff(liveEntry.sessionId || liveEntry.session?.id || member.sessionId, seq, index, input.signal);
    } catch (error) {
      if (error && (error.name === 'AbortError' || input.signal?.aborted)) throw error;
      throw httpError(404, 'DIFF_UNAVAILABLE', '无法读取该变更的差异：' + safeText(error?.message || '未知错误', 160).text);
    }
    if (!diff || typeof diff !== 'object') throw httpError(404, 'DIFF_UNAVAILABLE', '差异不可用。');
    return sanitizeDiff(diff, this.limits);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.flushTimer) { clearTimeout(this.flushTimer); this.flushTimer = null; }
    for (const client of Array.from(this.sses)) this.removeSse(client);
    this.live.clear();
    this.historyCache.clear();
    this.snapshotCache.clear();
    this.summaryCache.clear();
    this.sessions = null;
  }
}
