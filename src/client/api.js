export class ApiError extends Error {
  constructor(message, info = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = info.status ?? null;
    this.code = info.code ?? null;
  }
}

export function getApiBase() {
  const cfg = typeof window !== 'undefined' && window.__DSH_TASK_VISUALIZER_PREVIEW__ ? window.__DSH_TASK_VISUALIZER_PREVIEW__ : null;
  if (cfg && typeof cfg.apiBase === 'string' && cfg.apiBase) return cfg.apiBase.replace(/\/$/, '');
  return '/dsh-task-visualizer/api';
}

export function isPreviewMode() {
  const cfg = typeof window !== 'undefined' && window.__DSH_TASK_VISUALIZER_PREVIEW__ ? window.__DSH_TASK_VISUALIZER_PREVIEW__ : null;
  return Boolean(cfg && cfg.preview);
}

async function fetchJson(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      method: 'GET',
      signal: options.signal,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
  } catch (error) {
    if (error && error.name === 'AbortError') throw error;
    throw new ApiError('无法连接本地观测服务，请确认插件已正确加载。');
  }
  let text = '';
  try { text = await response.text(); } catch (error) {
    if (error && error.name === 'AbortError') throw error;
    throw new ApiError('读取响应失败。');
  }
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!response.ok) {
    const info = data && data.error && typeof data.error === 'object' ? data.error : {};
    throw new ApiError(info.message || ('请求失败（HTTP ' + response.status + '）'), {
      status: response.status,
      code: info.code || ('HTTP_' + response.status),
    });
  }
  if (data == null) throw new ApiError('观测服务返回了无法解析的响应。');
  return data;
}

export function createApi(base = getApiBase()) {
  function withQuery(path, params) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params || {})) {
      if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
    }
    const qs = search.toString();
    return base + path + (qs ? '?' + qs : '');
  }
  return {
    base,
    capabilities(options = {}) {
      return fetchJson(base + '/capabilities', options);
    },
    runs(params = {}, options = {}) {
      return fetchJson(withQuery('/runs', { limit: params.limit, q: params.q }), options);
    },
    run(id, options = {}) {
      return fetchJson(withQuery('/run', { id }), options);
    },
    diff(params = {}, options = {}) {
      return fetchJson(withQuery('/diff', { run: params.run, agent: params.agent, seq: params.seq, index: params.index }), options);
    },
    streamUrl(run) {
      return withQuery('/stream', run ? { run } : {});
    },
  };
}

export async function streamSse(url, options = {}) {
  const { signal, onEvent, onOpen } = options;
  let response;
  try {
    response = await fetch(url, {
      method: 'GET',
      signal,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'text/event-stream' },
    });
  } catch (error) {
    if (error && error.name === 'AbortError') throw error;
    throw new ApiError('无法连接实时通道。', { code: 'STREAM_NETWORK' });
  }
  if (!response.ok || !response.body) {
    let info = {};
    try {
      const text = await response.text();
      const data = text ? JSON.parse(text) : null;
      if (data && data.error) info = data.error;
    } catch { /* ignore body parse */ }
    throw new ApiError(info.message || ('实时通道不可用（HTTP ' + response.status + '）'), {
      status: response.status,
      code: info.code || ('STREAM_' + response.status),
    });
  }
  if (typeof onOpen === 'function') onOpen();
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
      let boundary;
      while ((boundary = buffer.indexOf('\n\n')) >= 0) {
        const raw = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        let eventName = 'message';
        let dataText = '';
        for (const line of raw.split('\n')) {
          if (!line || line.startsWith(':')) continue;
          const colon = line.indexOf(':');
          const field = colon >= 0 ? line.slice(0, colon) : line;
          let value = colon >= 0 ? line.slice(colon + 1) : '';
          if (value.startsWith(' ')) value = value.slice(1);
          if (field === 'event') eventName = value;
          else if (field === 'data') dataText += (dataText ? '\n' : '') + value;
        }
        if (!dataText) continue;
        let data;
        try { data = JSON.parse(dataText); } catch { continue; }
        if (typeof onEvent === 'function') {
          try { onEvent({ event: eventName, data }); } catch (error) { console.error('[task-visualizer] stream handler failed', error); }
        }
      }
    }
  } finally {
    try { reader.releaseLock(); } catch { /* ignore */ }
  }
}
