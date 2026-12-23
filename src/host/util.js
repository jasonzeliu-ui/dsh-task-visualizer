const SECRET_KEY_NAMES = 'password|passwd|pwd|secret|client[_-]?secret|token|access[_-]?token|refresh[_-]?token|api[_-]?key|apikey|access[_-]?key|secret[_-]?key|authorization|auth[_-]?token|private[_-]?key|session[_-]?token';

const REDACTION_RULES = [
  [/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|$)/g, '[REDACTED PRIVATE KEY]'],
  [/\b(?:sk|rk|pk)-(?:live-|test-)?[A-Za-z0-9_-]{10,}\b/g, '[REDACTED]'],
  [/\bsk_(?:live|test)_[A-Za-z0-9]{12,}\b/g, '[REDACTED]'],
  [/\bgh[pousr]_[A-Za-z0-9]{16,}\b/g, '[REDACTED]'],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, '[REDACTED]'],
  [/\b(?:AKIA|ASIA|AIDA)[0-9A-Z]{16}\b/g, '[REDACTED]'],
  [/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED]'],
  [/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g, '[REDACTED]'],
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, '[REDACTED JWT]'],
  [/(\b[a-z][a-z0-9+.-]*:\/\/)([^\/\s:@]+):([^\/\s@]+)@/gi, '$1[REDACTED]@'],
  [/([?&](?:token|access_token|refresh_token|api_key|apikey|key|secret|sig|signature|password|auth)=)[^&#\s]+/gi, '$1[REDACTED]'],
  [new RegExp('\\b(' + SECRET_KEY_NAMES + ')(\\s*[:=]\\s*)(["\']?)([^\\s"\',;]{4,})\\3', 'gi'), '$1$2$3[REDACTED]$3'],
  [/\b(Bearer|Basic)\s+[A-Za-z0-9._~+\/-]{8,}=*/gi, '$1 [REDACTED]'],
];

export function redactSecrets(input) {
  let text = typeof input === 'string' ? input : input == null ? '' : String(input);
  for (const [pattern, replacement] of REDACTION_RULES) text = text.replace(pattern, replacement);
  return text;
}

export function truncate(text, max) {
  const value = typeof text === 'string' ? text : text == null ? '' : String(text);
  if (!Number.isFinite(max) || max < 0 || value.length <= max) return { text: value, truncated: false };
  return { text: value.slice(0, max) + '…', truncated: true };
}

export function safeText(value, max) {
  const raw = typeof value === 'string' ? value : value == null ? '' : String(value);
  return truncate(redactSecrets(raw), max);
}

export function normalizeId(id) {
  const value = typeof id === 'string' ? id : '';
  return value.startsWith('session-') ? value.slice(8) : value;
}

export function isSafeId(id) {
  return typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(id);
}

export function shortId(id, length = 8) {
  const value = normalizeId(typeof id === 'string' ? id : '');
  return value.length > length ? value.slice(0, length) : value;
}

export function finiteNumber(value, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function nonNegativeNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

export function oneLine(text, max = 120) {
  const flat = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  return truncate(flat, max);
}

export function parseToolArguments(raw) {
  if (raw && typeof raw === 'object') return raw;
  if (typeof raw !== 'string' || raw.trim() === '') return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : { _value: parsed };
  } catch {
    return { _raw: raw };
  }
}

export function extractText(content) {
  if (typeof content === 'string') return content;
  if (!content) return '';
  if (Array.isArray(content)) {
    const parts = [];
    for (const part of content) {
      if (typeof part === 'string') { parts.push(part); continue; }
      if (!part || typeof part !== 'object') continue;
      if (part.type === 'text' && typeof part.text === 'string') parts.push(part.text);
    }
    return parts.join('\n').trim();
  }
  if (typeof content === 'object' && content.type === 'text' && typeof content.text === 'string') return content.text.trim();
  return '';
}

const WRITE_TOOLS = new Set(['write', 'edit', 'apply_patch', 'str_replace_editor', 'multi_edit']);
const SHELL_TOOLS = new Set(['win_bash', 'pwsh', 'bash', 'shell', 'run_command', 'terminal_send']);

export function listArguments(args) {
  if (!args || typeof args !== 'object') return [];
  return Object.keys(args).slice(0, 24);
}

function pushUniquePath(list, path, action) {
  if (typeof path !== 'string') return;
  const clean = path.trim().replace(/^["']|["']$/g, '');
  if (!clean || clean.length > 400) return;
  if (list.some((item) => item.path === clean && item.action === action)) return;
  list.push({ path: clean, action });
}

export function extractFileHints(name, args) {
  const hints = [];
  if (!args || typeof args !== 'object' || typeof name !== 'string') return hints;
  const tool = name.toLowerCase();
  if (tool === 'write') {
    pushUniquePath(hints, args.file_path || args.path || args.filePath, 'write');
  } else if (tool === 'edit' || tool === 'multi_edit') {
    pushUniquePath(hints, args.file_path || args.path || args.filePath, 'edit');
  } else if (tool === 'str_replace_editor') {
    const command = typeof args.command === 'string' ? args.command : '';
    const action = command === 'create' ? 'write' : command === 'view' ? 'read' : 'edit';
    if (action !== 'read') pushUniquePath(hints, args.path || args.file_path, action);
  } else if (tool === 'apply_patch') {
    const patch = typeof args.input === 'string' ? args.input : typeof args.patch === 'string' ? args.patch : '';
    const lines = patch.split(/\r?\n/);
    for (const line of lines) {
      const match = /^\*\*\* (Add|Update|Delete) File:\s*(.+?)\s*$/.exec(line);
      if (match) {
        const action = match[1] === 'Add' ? 'write' : match[1] === 'Update' ? 'edit' : 'delete';
        pushUniquePath(hints, match[2], action);
        continue;
      }
      const move = /^\*\*\* Move to:\s*(.+?)\s*$/.exec(line);
      if (move) pushUniquePath(hints, move[1], 'write');
      if (hints.length >= 12) break;
    }
  } else if (SHELL_TOOLS.has(tool)) {
    const command = typeof args.command === 'string' ? args.command : typeof args.script === 'string' ? args.script : '';
    if (command) {
      const redirect = /(?:^|[;&|]\s*)(?:cat|printf|echo|type)\b[^>\n]*?>>?\s*['"]?([^\s'"]+)/g;
      let match;
      let guard = 0;
      while ((match = redirect.exec(command)) && guard < 6) {
        if (!match[1].startsWith('&')) pushUniquePath(hints, match[1], 'write');
        guard++;
      }
      const tee = /(?:^|[;&|]\s*)tee\s+(?:-a\s+)?['"]?([^\s'"]+)/g;
      guard = 0;
      while ((match = tee.exec(command)) && guard < 6) {
        pushUniquePath(hints, match[1], 'write');
        guard++;
      }
    }
  }
  return hints.slice(0, 12);
}

export function summarizeToolArguments(name, args) {
  if (!args || typeof args !== 'object') return '';
  const tool = typeof name === 'string' ? name.toLowerCase() : '';
  if (typeof args.file_path === 'string' && args.file_path) return args.file_path;
  if (typeof args.path === 'string' && args.path) return args.path;
  if (typeof args.command === 'string' && args.command) return oneLine(args.command, 160).text;
  if (typeof args.script === 'string' && args.script) return oneLine(args.script, 160).text;
  if (typeof args.query === 'string' && args.query) return oneLine(args.query, 160).text;
  if (typeof args.queries === 'string' && args.queries) return oneLine(args.queries, 160).text;
  if (Array.isArray(args.queries) && args.queries.length) return oneLine(args.queries.join(' | '), 160).text;
  if (typeof args.url === 'string' && args.url) return oneLine(args.url, 160).text;
  if (typeof args.description === 'string' && args.description) return oneLine(args.description, 160).text;
  if (typeof args.prompt === 'string' && args.prompt) return oneLine(args.prompt, 160).text;
  if (typeof args.code === 'string' && args.code) return oneLine(args.code, 160).text;
  if (typeof args.input === 'string' && args.input) return oneLine(args.input, 160).text;
  if (typeof args._raw === 'string') return oneLine(args._raw, 160).text;
  if (typeof args._value === 'string') return oneLine(args._value, 160).text;
  if (tool === 'job_output' || tool === 'job_kill') {
    return [args.job_id, args.jobId].filter((v) => typeof v === 'string').join('') || '';
  }
  const keys = Object.keys(args).slice(0, 3);
  if (!keys.length) return '';
  return oneLine(keys.map((key) => key + '=' + (typeof args[key] === 'object' ? '{…}' : String(args[key]))).join(' '), 160).text;
}

export function emptyTokens() {
  return { inputTokens: 0, outputTokens: 0, totalTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, calls: 0 };
}

export function addUsage(target, usage) {
  if (!usage || typeof usage !== 'object') return false;
  const fields = ['inputTokens', 'outputTokens', 'totalTokens', 'cacheReadTokens', 'cacheWriteTokens'];
  let found = false;
  for (const field of fields) {
    const value = nonNegativeNumber(usage[field]);
    if (value !== null) { target[field] += value; found = true; }
  }
  if (found) target.calls += 1;
  return found;
}

export function clampInt(value, min, max, fallback) {
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(parsed)));
}
