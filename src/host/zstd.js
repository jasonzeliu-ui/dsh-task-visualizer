import fs from 'node:fs';
import zlib from 'node:zlib';

const ZSTD_MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd]);

export function findFrameOffsets(buffer) {
  const offsets = [];
  let from = 0;
  while (from <= buffer.length - 4) {
    const index = buffer.indexOf(ZSTD_MAGIC, from);
    if (index < 0) break;
    offsets.push(index);
    from = index + 4;
  }
  return offsets;
}

export function decodeZstdFrames(buffer, options = {}) {
  const maxMergeFrames = options.maxMergeFrames || 4;
  const offsets = findFrameOffsets(buffer);
  const chunks = [];
  let failedFrames = 0;
  let skippedBytes = 0;
  if (offsets.length === 0) {
    try {
      chunks.push(zlib.zstdDecompressSync(buffer).toString('utf8'));
      return { text: chunks.join('\n'), frames: 1, failedFrames: 0, skippedBytes: 0 };
    } catch {
      return { text: '', frames: 0, failedFrames: 1, skippedBytes: buffer.length };
    }
  }
  let i = 0;
  while (i < offsets.length) {
    let decoded = null;
    let lastTried = i;
    const maxJ = Math.min(offsets.length - 1, i + maxMergeFrames - 1);
    for (let j = i; j <= maxJ; j++) {
      lastTried = j;
      const end = j + 1 < offsets.length ? offsets[j + 1] : buffer.length;
      try {
        decoded = zlib.zstdDecompressSync(buffer.subarray(offsets[i], end));
        i = j + 1;
        break;
      } catch {
        // try merging with the next frame; a truncated or damaged tail lands here
      }
    }
    if (decoded !== null) {
      chunks.push(decoded.toString('utf8'));
    } else {
      failedFrames += 1;
      const end = lastTried + 1 < offsets.length ? offsets[lastTried + 1] : buffer.length;
      skippedBytes += end - offsets[i];
      i = lastTried + 1;
    }
  }
  return { text: chunks.join('\n'), frames: offsets.length, failedFrames, skippedBytes };
}

export function decodeFirstFrameJson(buffer) {
  const offsets = findFrameOffsets(buffer);
  if (offsets.length === 0) return null;
  const end = offsets.length > 1 ? offsets[1] : buffer.length;
  let text;
  try {
    text = zlib.zstdDecompressSync(buffer.subarray(offsets[0], end)).toString('utf8');
  } catch {
    return null;
  }
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      // keep scanning header lines
    }
  }
  return null;
}

export function readSessionFileHeader(filePath, readBytes = 65536) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buffer = Buffer.alloc(readBytes);
    const bytesRead = fs.readSync(fd, buffer, 0, readBytes, 0);
    return decodeFirstFrameJson(buffer.subarray(0, bytesRead));
  } finally {
    fs.closeSync(fd);
  }
}

export function parseSessionLogBuffer(buffer, options = {}) {
  const maxEvents = typeof options.maxEvents === 'number' && options.maxEvents > 0 ? options.maxEvents : Infinity;
  const decoded = decodeZstdFrames(buffer);
  let header = null;
  const eventBySeq = new Map();
  let parseErrors = 0;
  let pending = '';
  const lines = decoded.text.split(/\r?\n/);
  for (const line of lines) {
    const candidate = pending ? pending + '\n' + line : line;
    const trimmed = candidate.trim();
    if (!trimmed) { pending = ''; continue; }
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      if (pending) {
        try {
          parsed = JSON.parse(line.trim());
          parseErrors += 1;
        } catch {
          // still an incomplete fragment; keep accumulating
        }
      }
      if (parsed === undefined) {
        pending = candidate.length > 4 * 1024 * 1024 ? '' : candidate;
        if (!pending) parseErrors += 1;
        continue;
      }
    }
    pending = '';
    if (!parsed || typeof parsed !== 'object') continue;
    if (!header && parsed.type === 'session' && typeof parsed.id === 'string') {
      header = parsed;
      continue;
    }
    if (typeof parsed.type === 'string' && typeof parsed.seq === 'number' && Number.isFinite(parsed.seq)) {
      const seq = parsed.seq;
      const time = typeof parsed.time === 'number' && Number.isFinite(parsed.time) ? parsed.time : 0;
      eventBySeq.set(seq, { type: parsed.type, seq, time, data: parsed.data });
    }
  }
  if (pending) parseErrors += 1;
  let events = Array.from(eventBySeq.values()).sort((a, b) => a.seq - b.seq);
  let droppedEvents = 0;
  if (events.length > maxEvents) {
    droppedEvents = events.length - maxEvents;
    events = events.slice(events.length - maxEvents);
  }
  return {
    header,
    events,
    frames: decoded.frames,
    failedFrames: decoded.failedFrames,
    parseErrors,
    droppedEvents,
  };
}
