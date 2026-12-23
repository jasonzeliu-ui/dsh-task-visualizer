import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { hasZstd, makeHistoryFixture, ROOT_ID, CHILD_ID, FIXTURE_TITLE } from './helpers.mjs';
import { listSessionLogFiles, scanHistoryIndex, loadHistorySession, LruCache } from '../src/host/history.js';

const skip = !hasZstd;
const limits = { maxIndexedFiles: 100, headerReadBytes: 65536, maxSessionEvents: 1000 };

test('listSessionLogFiles finds nested v4 logs and tolerates a missing root', { skip }, () => {
  const fx = makeHistoryFixture();
  try {
    const files = listSessionLogFiles(fx.root);
    assert.equal(files.length, 2);
    const names = files.map((f) => path.basename(path.dirname(f.filePath))).sort();
    assert.deepEqual(names, ['sess-childfx1', 'sess-rootfx1']);
    assert.deepEqual(listSessionLogFiles(path.join(fx.root, 'does-not-exist')), []);
  } finally {
    fx.cleanup();
  }
});

test('scanHistoryIndex groups child sessions under their root', { skip }, () => {
  const fx = makeHistoryFixture();
  try {
    const index = scanHistoryIndex(fx.root, limits);
    assert.equal(index.totalFiles, 2);
    assert.equal(index.indexedFiles, 2);
    assert.equal(index.skippedFiles, 0);
    assert.equal(index.truncatedIndex, false);
    assert.equal(index.entries.size, 2);
    assert.equal(index.rootGroups.size, 1);
    const group = index.rootGroups.get('rootfx1');
    assert.deepEqual(group.map((e) => e.sessionId), [ROOT_ID, CHILD_ID]);
    assert.equal(index.entries.get('childfx1').rootKey, 'rootfx1');
    assert.equal(index.entries.get('rootfx1').header.id, ROOT_ID);
  } finally {
    fx.cleanup();
  }
});

test('scanHistoryIndex reports truncation when the index cap is hit', { skip }, () => {
  const fx = makeHistoryFixture();
  try {
    const index = scanHistoryIndex(fx.root, { ...limits, maxIndexedFiles: 1 });
    assert.equal(index.totalFiles, 2);
    assert.equal(index.indexedFiles, 1);
    assert.equal(index.truncatedIndex, true);
    assert.equal(index.truncatedCount, 1);
  } finally {
    fx.cleanup();
  }
});

test('scanHistoryIndex handles an empty or missing sessions root', () => {
  const index = scanHistoryIndex(path.join(process.cwd(), '__no_such_sessions_root__'), limits);
  assert.equal(index.totalFiles, 0);
  assert.equal(index.indexedFiles, 0);
  assert.equal(index.truncatedIndex, false);
  assert.equal(index.rootGroups.size, 0);
});

test('loadHistorySession parses events and caches the result', { skip }, () => {
  const fx = makeHistoryFixture();
  try {
    const index = scanHistoryIndex(fx.root, limits);
    const entry = index.entries.get('rootfx1');
    const cache = new LruCache(4);
    const loaded = loadHistorySession(entry, limits, cache);
    assert.equal(loaded.header.id, ROOT_ID);
    assert.equal(loaded.tooLarge, false);
    assert.equal(loaded.parseErrors, 0);
    assert.equal(loaded.failedFrames, 0);
    assert.deepEqual(loaded.events.map((e) => e.seq), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    assert.equal(loaded.events[0].type, 'session/title');
    assert.equal(loaded.events[0].data.title, FIXTURE_TITLE);
    const again = loadHistorySession(entry, limits, cache);
    assert.equal(again, loaded);
    assert.equal(cache.map.size, 1);
  } finally {
    fx.cleanup();
  }
});

test('LruCache evicts the least recently used entry', () => {
  const cache = new LruCache(2);
  cache.set('a', 1);
  cache.set('b', 2);
  assert.equal(cache.get('a'), 1);
  cache.set('c', 3);
  assert.equal(cache.get('b'), undefined);
  assert.equal(cache.get('a'), 1);
  assert.equal(cache.get('c'), 3);
  assert.equal(cache.map.size, 2);
});
