import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { hasZstd, encodeLines } from './helpers.mjs';
import { findFrameOffsets, decodeZstdFrames, decodeFirstFrameJson, readSessionFileHeader, parseSessionLogBuffer } from '../src/host/zstd.js';

const skip = !hasZstd;
const MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd]);

test('findFrameOffsets locates every zstd frame magic', { skip }, () => {
  const f1 = encodeLines(['a', 'b']);
  const f2 = encodeLines(['c']);
  const buf = Buffer.concat([f1, f2]);
  assert.deepEqual(findFrameOffsets(buf), [0, f1.length]);
  assert.equal(findFrameOffsets(Buffer.from('no frames here')).length, 0);
});

test('decodeZstdFrames decodes concatenated frames in order', { skip }, () => {
  const f1 = encodeLines(['line-1', 'line-2']);
  const f2 = encodeLines(['line-3']);
  const res = decodeZstdFrames(Buffer.concat([f1, f2]));
  assert.equal(res.frames, 2);
  assert.equal(res.failedFrames, 0);
  const lines = res.text.split(/\r?\n/).filter(Boolean);
  assert.deepEqual(lines, ['line-1', 'line-2', 'line-3']);
});

test('decodeZstdFrames keeps earlier frames when a later frame is corrupt', { skip }, () => {
  const f1 = encodeLines(['good-line']);
  const damaged = encodeLines(['payload '.repeat(20)]);
  damaged[5] ^= 0xff;
  const res = decodeZstdFrames(Buffer.concat([f1, damaged]));
  assert.equal(res.frames, 2);
  assert.equal(res.failedFrames, 1);
  assert.equal(res.text.trim(), 'good-line');
  assert.equal(res.skippedBytes, damaged.length);
});

test('decodeZstdFrames reports total failure for non-zstd garbage', () => {
  const res = decodeZstdFrames(Buffer.from('definitely not zstd data'));
  assert.equal(res.text, '');
  assert.equal(res.failedFrames, 1);
});

test('parseSessionLogBuffer merges multi-frame lines, dedupes seq and sorts', { skip }, () => {
  const header = JSON.stringify({ type: 'session', id: 'rootfx1', createdAt: 10 });
  const frame1 = zlib.zstdCompressSync(Buffer.from(header + '\n' + '{"type":"turn/start","seq":2,"time":20,"data":', 'utf8'));
  const frame2 = zlib.zstdCompressSync(Buffer.from(
    '{"turn":9}}\n' +
    JSON.stringify({ type: 'todo/write', seq: 1, time: 10, data: { todos: [] } }) + '\n' +
    JSON.stringify({ type: 'turn/start', seq: 2, time: 22, data: { turn: 7 } }) + '\n',
    'utf8'));
  const parsed = parseSessionLogBuffer(Buffer.concat([frame1, frame2]));
  assert.equal(parsed.header.id, 'rootfx1');
  assert.equal(parsed.frames, 2);
  assert.equal(parsed.parseErrors, 0);
  assert.deepEqual(parsed.events.map((e) => e.seq), [1, 2]);
  assert.equal(parsed.events[1].time, 22);
  assert.equal(parsed.events[1].data.turn, 7);
});

test('parseSessionLogBuffer keeps the latest event for duplicate seq', { skip }, () => {
  const lines = [
    { type: 'session', id: 'rootfx1' },
    { type: 'turn/start', seq: 2, time: 20, data: { turn: 1 } },
    { type: 'turn/end', seq: 1, time: 10, data: { turn: 1 } },
    { type: 'turn/start', seq: 2, time: 30, data: { turn: 2 } },
  ];
  const parsed = parseSessionLogBuffer(encodeLines(lines));
  assert.deepEqual(parsed.events.map((e) => e.seq), [1, 2]);
  assert.equal(parsed.events[1].time, 30);
  assert.equal(parsed.events[1].data.turn, 2);
});

test('parseSessionLogBuffer enforces maxEvents by keeping the newest tail', { skip }, () => {
  const lines = [{ type: 'session', id: 'rootfx1' }];
  for (let seq = 1; seq <= 5; seq++) lines.push({ type: 'todo/write', seq, time: seq, data: { todos: [] } });
  const parsed = parseSessionLogBuffer(encodeLines(lines), { maxEvents: 3 });
  assert.deepEqual(parsed.events.map((e) => e.seq), [3, 4, 5]);
  assert.equal(parsed.droppedEvents, 2);
});

test('parseSessionLogBuffer recovers after a corrupt middle line and counts trailing garbage', { skip }, () => {
  const text = [
    JSON.stringify({ type: 'session', id: 'rootfx1' }),
    JSON.stringify({ type: 'turn/start', seq: 1, time: 10, data: { turn: 1 } }),
    '{"type":"broken","seq":',
    JSON.stringify({ type: 'turn/end', seq: 2, time: 20, data: { turn: 1 } }),
    '{"trailing":',
  ].join('\n');
  const parsed = parseSessionLogBuffer(zlib.zstdCompressSync(Buffer.from(text, 'utf8')));
  assert.equal(parsed.header.id, 'rootfx1');
  assert.deepEqual(parsed.events.map((e) => e.seq), [1, 2]);
  assert.equal(parsed.parseErrors, 2);
});

test('decodeFirstFrameJson and readSessionFileHeader return the header line', { skip }, () => {
  const f1 = encodeLines([{ type: 'session', id: 'rootfx1', createdAt: 123 }]);
  const f2 = encodeLines([{ type: 'turn/start', seq: 1, time: 1, data: { turn: 1 } }]);
  assert.equal(decodeFirstFrameJson(Buffer.concat([f1, f2])).id, 'rootfx1');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tv-zstd-'));
  try {
    const file = path.join(dir, 'session.v4.jsonl.zstd');
    fs.writeFileSync(file, Buffer.concat([f1, f2]));
    assert.equal(readSessionFileHeader(file).createdAt, 123);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
