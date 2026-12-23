export const DEFAULT_LIMITS = Object.freeze({
  maxIndexedFiles: 5000,
  headerReadBytes: 65536,
  maxSessionEvents: 30000,
  maxRunEvents: 120000,
  maxRunSessions: 80,
  maxRunEventsHeadRatio: 0.4,
  maxTimeline: 4000,
  maxSpans: 8000,
  maxMessages: 500,
  maxTools: 4000,
  maxFiles: 600,
  maxFileHints: 300,
  maxErrors: 300,
  maxJobs: 3000,
  maxApprovals: 3000,
  maxWorkspaceEvents: 300,
  maxSseClients: 32,
  debounceMs: 120,
  heartbeatMs: 15000,
  previewChars: 600,
  messageChars: 2000,
  diffMaxChars: 300000,
  historyCacheEntries: 24,
  snapshotCacheEntries: 24,
  listSummaryCacheEntries: 600,
  titleChars: 160,
});

export function mergeLimits(overrides) {
  const result = { ...DEFAULT_LIMITS };
  if (overrides && typeof overrides === 'object') {
    for (const key of Object.keys(DEFAULT_LIMITS)) {
      const value = overrides[key];
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0) result[key] = value;
    }
  }
  return Object.freeze(result);
}

export function publicLimits(limits) {
  const keys = ['maxSessionEvents', 'maxRunEvents', 'maxRunSessions', 'maxTimeline', 'maxSpans', 'maxMessages', 'maxTools', 'maxFiles', 'maxFileHints', 'maxSseClients', 'previewChars', 'messageChars'];
  const out = {};
  for (const key of keys) out[key] = limits[key];
  return out;
}
