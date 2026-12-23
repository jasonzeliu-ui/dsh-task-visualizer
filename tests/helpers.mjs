import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

export const hasZstd = typeof zlib.zstdCompressSync === 'function' && typeof zlib.zstdDecompressSync === 'function';

export function encodeLines(lines) {
  const text = lines.map((line) => (typeof line === 'string' ? line : JSON.stringify(line))).join('\n') + '\n';
  return zlib.zstdCompressSync(Buffer.from(text, 'utf8'));
}

export function writeSessionLog(sessionsRoot, bucket, dirName, lines) {
  const dir = path.join(sessionsRoot, bucket, dirName);
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, 'session.v4.jsonl.zstd');
  fs.writeFileSync(filePath, encodeLines(lines));
  return filePath;
}

export const ROOT_ID = 'rootfx1';
export const CHILD_ID = 'childfx1';
export const FIXTURE_TITLE = 'Fixture Root';

export function fixtureRootLines() {
  const t = (seq) => 1_700_000_000_000 + seq * 100;
  return [
    { type: 'session', id: ROOT_ID, createdAt: t(0), cwd: 'D:/fixture/workspace', title: 'seed' },
    { type: 'session/title', seq: 1, time: t(1), data: { title: FIXTURE_TITLE, source: 'user' } },
    { type: 'turn/start', seq: 2, time: t(2), data: { turn: 1 } },
    { type: 'tool/call', seq: 3, time: t(3), data: { turn: 1, step: 1, callId: 'c1', name: 'read', arguments: JSON.stringify({ file_path: 'src/a.js' }) } },
    { type: 'tool/result', seq: 4, time: t(4), data: { turn: 1, step: 1, message: { role: 'tool', toolCallId: 'c1', content: [{ type: 'text', text: 'ok' }] } } },
    { type: 'assistant/message', seq: 5, time: t(5), data: { turn: 1, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: '完成' }] }, stream: false, usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15 } } },
    { type: 'turn/end', seq: 6, time: t(6), data: { turn: 1, reason: { kind: 'completed' } } },
    { type: 'team/task', seq: 7, time: t(7), data: { version: 2, teamId: 'fx', task: { id: 'A', subject: '任务A', status: 'completed', ownerId: ROOT_ID, ownerName: '主代理', revision: 2, blockedBy: [], writeScopes: [] } } },
    { type: 'team/task', seq: 8, time: t(8), data: { version: 2, teamId: 'fx', task: { id: 'B', subject: '任务B', status: 'completed', ownerId: ROOT_ID, ownerName: '主代理', revision: 2, blockedBy: ['A'], writeScopes: [] } } },
    { type: 'workspace/changes', seq: 9, time: t(9), data: { turn: 1 } },
  ];
}

export function fixtureChildLines() {
  const t = (seq) => 1_700_000_100_000 + seq * 100;
  return [
    { type: 'session', id: CHILD_ID, createdAt: t(0), cwd: 'D:/fixture/workspace', parentSession: ROOT_ID, origin: 'subagent', delegationDepth: 1 },
    { type: 'turn/start', seq: 1, time: t(1), data: { turn: 1 } },
    { type: 'assistant/message', seq: 2, time: t(2), data: { turn: 1, step: 1, message: { role: 'assistant', content: [{ type: 'text', text: '子代理完成' }] }, stream: false, usage: { inputTokens: 3, outputTokens: 2, totalTokens: 5 } } },
    { type: 'turn/end', seq: 3, time: t(3), data: { turn: 1, reason: { kind: 'completed' } } },
  ];
}

export function makeHistoryFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tv-history-'));
  const rootFile = writeSessionLog(root, 'bucket-a', 'sess-rootfx1', fixtureRootLines());
  const childFile = writeSessionLog(root, 'bucket-b', 'sess-childfx1', fixtureChildLines());
  const cleanup = () => fs.rmSync(root, { recursive: true, force: true });
  return { root, rootFile, childFile, cleanup };
}
