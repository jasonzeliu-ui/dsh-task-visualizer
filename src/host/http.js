import { isSafeId, normalizeId, clampInt } from './util.js';

const BASE_PATH = '/dsh-task-visualizer/api';

function baseHeaders(extra = {}) {
  return {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    ...extra,
  };
}

function sendJson(res, status, body, extraHeaders = {}) {
  if (res.writableEnded) return;
  const text = JSON.stringify(body);
  const headers = baseHeaders({
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(Buffer.byteLength(text)),
    ...extraHeaders,
  });
  res.writeHead(status, headers);
  res.end(text);
}

function sendError(res, status, code, message, extraHeaders = {}) {
  sendJson(res, status, { error: { code, message } }, extraHeaders);
}

function handleStoreError(store, res, error) {
  if (res.writableEnded) return;
  if (error && typeof error.status === 'number' && typeof error.code === 'string') {
    sendError(res, error.status, error.code, error.message || '请求失败');
    return;
  }
  try { store?.logger?.warn?.('task-visualizer: http handler failed', error?.message); } catch { /* ignore */ }
  sendError(res, 500, 'INTERNAL_ERROR', '服务内部错误，详情见宿主日志。');
}

export function handleHttpRequest(store, req, res) {
  try {
    const method = String(req.method || 'GET').toUpperCase();
    const url = new URL(req.url || '/', 'http://localhost');
    const pathname = url.pathname;
    if (pathname !== BASE_PATH && !pathname.startsWith(BASE_PATH + '/')) {
      sendError(res, 404, 'NOT_FOUND', '未找到接口。');
      return;
    }
    if (method !== 'GET') {
      sendError(res, 405, 'METHOD_NOT_ALLOWED', '仅支持只读 GET 请求；本插件不提供执行控制接口。', { Allow: 'GET' });
      return;
    }
    const route = pathname.slice(BASE_PATH.length) || '/';
    if (route === '/capabilities') {
      sendJson(res, 200, store.capabilities());
      return;
    }
    if (route === '/runs') {
      const limit = clampInt(url.searchParams.get('limit'), 1, 200, 50);
      const q = typeof url.searchParams.get('q') === 'string' ? url.searchParams.get('q') : '';
      sendJson(res, 200, store.listRuns({ limit, q }));
      return;
    }
    if (route === '/run') {
      const id = url.searchParams.get('id') || '';
      if (!isSafeId(id)) { sendError(res, 400, 'INVALID_ID', '缺少或非法的运行 ID。'); return; }
      const snapshot = store.getRun(id);
      if (!snapshot) { sendError(res, 404, 'RUN_NOT_FOUND', '未找到该运行。'); return; }
      sendJson(res, 200, snapshot);
      return;
    }
    if (route === '/diff') {
      const runId = url.searchParams.get('run') || '';
      const agentId = url.searchParams.get('agent') || '';
      const seqRaw = url.searchParams.get('seq');
      const indexRaw = url.searchParams.get('index');
      const seq = Number(seqRaw);
      const index = Number(indexRaw);
      if (!isSafeId(runId) || !isSafeId(agentId) || seqRaw === null || indexRaw === null || !Number.isInteger(seq) || seq < 0 || !Number.isInteger(index) || index < 0) {
        sendError(res, 400, 'INVALID_PARAM', '参数非法：需要 run、agent、seq（非负整数）、index（非负整数）。');
        return;
      }
      const controller = new AbortController();
      const onClose = () => {
        if (!res.writableEnded) controller.abort();
      };
      res.on('close', onClose);
      Promise.resolve()
        .then(() => store.getDiff({ runId, agentId, seq, index, signal: controller.signal }))
        .then((diff) => {
          res.off('close', onClose);
          if (!res.writableEnded) sendJson(res, 200, diff);
        })
        .catch((error) => {
          res.off('close', onClose);
          if (res.writableEnded) return;
          if (error && (error.name === 'AbortError' || (controller.signal && controller.signal.aborted))) return;
          handleStoreError(store, res, error);
        });
      return;
    }
    if (route === '/stream') {
      const runParam = url.searchParams.get('run');
      let runFilter = null;
      if (runParam != null && runParam !== '') {
        if (!isSafeId(runParam)) { sendError(res, 400, 'INVALID_ID', '非法的运行 ID。'); return; }
        runFilter = normalizeId(runParam);
        if (!store.hasRun(runFilter)) { sendError(res, 404, 'RUN_NOT_FOUND', '未找到该运行。'); return; }
      }
      const accepted = store.subscribe(req, res, runFilter);
      if (!accepted) {
        sendError(res, 503, 'TOO_MANY_STREAMS', '实时订阅数已达上限，请稍后重试。');
      }
      return;
    }
    sendError(res, 404, 'NOT_FOUND', '未知接口。');
  } catch (error) {
    handleStoreError(store, res, error);
  }
}
