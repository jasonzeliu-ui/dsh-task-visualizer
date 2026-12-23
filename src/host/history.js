import fs from 'node:fs';
import path from 'node:path';
import { normalizeId } from './util.js';
import { readSessionFileHeader, parseSessionLogBuffer } from './zstd.js';

export class LruCache {
  constructor(limit = 24) {
    this.limit = Math.max(1, limit);
    this.map = new Map();
  }
  get(key) {
    if (!this.map.has(key)) return undefined;
    const value = this.map.get(key);
    this.map.delete(key);
    this.map.set(key, value);
    return value;
  }
  set(key, value) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    while (this.map.size > this.limit) {
      const oldest = this.map.keys().next().value;
      this.map.delete(oldest);
    }
  }
  clear() { this.map.clear(); }
}

export function defaultSessionsRoot() {
  const home = process.env.DSH_HOME || path.join(process.env.USERPROFILE || process.env.HOME || '.', '.dsh');
  return process.env.DSH_TASK_VISUALIZER_SESSIONS_ROOT || path.join(home, 'sessions');
}

export function listSessionLogFiles(sessionsRoot) {
  const out = [];
  let buckets;
  try {
    buckets = fs.readdirSync(sessionsRoot, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const bucket of buckets) {
    if (!bucket.isDirectory()) continue;
    const bucketPath = path.join(sessionsRoot, bucket.name);
    let entries;
    try {
      entries = fs.readdirSync(bucketPath, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const candidate = path.join(bucketPath, entry.name, 'session.v4.jsonl.zstd');
      try {
        const stat = fs.statSync(candidate);
        if (stat.isFile()) out.push({ filePath: candidate, mtimeMs: stat.mtimeMs, size: stat.size });
      } catch {
        // no v4 log in this bucket
      }
    }
  }
  out.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return out;
}

export function scanHistoryIndex(sessionsRoot, limits, logger) {
  const files = listSessionLogFiles(sessionsRoot);
  const totalFiles = files.length;
  const limited = files.slice(0, limits.maxIndexedFiles);
  const entries = new Map();
  let skippedFiles = 0;
  for (const file of limited) {
    let header = null;
    try {
      header = readSessionFileHeader(file.filePath, limits.headerReadBytes);
    } catch (error) {
      skippedFiles += 1;
      logger?.warn?.('task-visualizer: cannot read session header', file.filePath, error?.message);
      continue;
    }
    if (!header || typeof header.id !== 'string' || !header.id) { skippedFiles += 1; continue; }
    const key = normalizeId(header.id);
    if (!key) { skippedFiles += 1; continue; }
    if (entries.has(key)) continue;
    entries.set(key, {
      key,
      sessionId: header.id,
      header,
      filePath: file.filePath,
      mtimeMs: file.mtimeMs,
      size: file.size,
      rootKey: key,
    });
  }
  for (const entry of entries.values()) {
    let current = entry;
    const seen = new Set([entry.key]);
    while (current.header && typeof current.header.parentSession === 'string' && current.header.parentSession) {
      const parentKey = normalizeId(current.header.parentSession);
      const parent = entries.get(parentKey);
      if (!parent || seen.has(parentKey)) break;
      seen.add(parentKey);
      current = parent;
    }
    entry.rootKey = current.key;
  }
  const rootGroups = new Map();
  for (const entry of entries.values()) {
    let group = rootGroups.get(entry.rootKey);
    if (!group) { group = []; rootGroups.set(entry.rootKey, group); }
    group.push(entry);
  }
  for (const group of rootGroups.values()) {
    group.sort((a, b) => (a.header.createdAt || 0) - (b.header.createdAt || 0) || a.key.localeCompare(b.key));
  }
  return {
    entries,
    rootGroups,
    totalFiles,
    indexedFiles: entries.size,
    skippedFiles,
    truncatedIndex: totalFiles > limited.length,
    truncatedCount: Math.max(0, totalFiles - limited.length),
  };
}

const MAX_LOG_BYTES = 128 * 1024 * 1024;

export function loadHistorySession(entry, limits, cache) {
  const cacheKey = entry.key + ':' + entry.mtimeMs + ':' + entry.size;
  const cached = cache?.get(cacheKey);
  if (cached) return cached;
  let result;
  if (entry.size > MAX_LOG_BYTES) {
    result = { header: entry.header, events: [], tooLarge: true, failedFrames: 0, parseErrors: 0, droppedEvents: 0, frames: 0 };
  } else {
    try {
      const buffer = fs.readFileSync(entry.filePath);
      const parsed = parseSessionLogBuffer(buffer, { maxEvents: limits.maxSessionEvents });
      result = {
        header: parsed.header || entry.header,
        events: parsed.events,
        tooLarge: false,
        failedFrames: parsed.failedFrames,
        parseErrors: parsed.parseErrors,
        droppedEvents: parsed.droppedEvents,
        frames: parsed.frames,
      };
    } catch (error) {
      result = { header: entry.header, events: [], readError: error?.message || 'read failed', failedFrames: 0, parseErrors: 0, droppedEvents: 0, frames: 0 };
    }
  }
  cache?.set(cacheKey, result);
  return result;
}
