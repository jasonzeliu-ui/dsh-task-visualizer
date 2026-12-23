import test from 'node:test';
import assert from 'node:assert/strict';
import { hasZstd, makeHistoryFixture, FIXTURE_TITLE, ROOT_ID, CHILD_ID } from './helpers.mjs';
import { startPreviewServer } from '../scripts/preview.mjs';

const API = '/dsh-task-visualizer/api';
const api = (ctx, route) => ctx.url + API + route;

async function withServer(options, fn) {
  const ctx = await startPreviewServer({ port: 0, host: '127.0.0.1', autoStory: false, includeRealHistory: false, ...options });
  try {
    return await fn(ctx);
  } finally {
    await ctx.close();
  }
}

async function getJson(url, init) {
  const res = await fetch(url, init);
  return { status: res.status, headers: res.headers, body: await res.json() };
}

test('capabilities advertise read-only observation', async () => {
  await withServer({}, async (ctx) => {
    const res = await getJson(api(ctx, '/capabilities'));
    assert.equal(res.status, 200);
    assert.equal(res.body.mode, 'observe-only');
    assert.equal(res.body.features.commands, false);
    assert.equal(res.body.features.sse, true);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  });
});

test('demo run appears in /runs with a complete snapshot', async () => {
  await withServer({}, async (ctx) => {
    const runs = await getJson(api(ctx, '/runs?limit=20'));
    assert.equal(runs.status, 200);
    assert.equal(runs.body.runs[0].id, 'preview-0001');
    const demoRun = runs.body.runs.find((r) => r.id === 'preview-0001');
    assert.equal(demoRun.preview, true);
    assert.equal(demoRun.live, true);

    const { status, body: s } = await getJson(api(ctx, '/run?id=preview-0001'));
    assert.equal(status, 200);
    assert.equal(s.preview, true);
    assert.equal(s.title, '任务可视化插件 · 集成演示');
    const team = s.tasks.filter((t) => t.kind === 'team');
    assert.equal(team.length, 6);
    assert.equal(team.filter((t) => t.status === 'deleted').length, 1);
    assert.equal(team.filter((t) => t.status === 'completed').length, 2);
    assert.equal(s.taskEdges.length, 4);
    assert.ok(s.agents.length >= 6);
    assert.ok(s.tools.length >= 10);
    assert.ok(s.spans.length >= 20);
    assert.ok(s.files.length >= 5);
    assert.ok(s.fileHints.length >= 1);
    assert.ok(s.stats.teamTaskEvents >= 6);
    assert.deepEqual(s.gaps, []);
  });
});

test('demo diff endpoint returns hunks for an authoritative workspace change', async () => {
  await withServer({}, async (ctx) => {
    const lead = ctx.demo.sessions.lead;
    const event = lead.events.find((e) => e.type === 'workspace/changes' && ctx.demo.workspace.service.summary(lead.id, e.seq));
    assert.ok(event, 'demo lead should have a workspace/changes event with a summary');
    const res = await getJson(api(ctx, `/diff?run=preview-0001&agent=${lead.id}&seq=${event.seq}&index=0`));
    assert.equal(res.status, 200);
    assert.equal(res.body.kind, 'text');
    assert.ok(Array.isArray(res.body.hunks) && res.body.hunks.length > 0);
    assert.ok(res.body.hunks[0].lines.length > 0);

    const missing = await getJson(api(ctx, `/diff?run=preview-0001&agent=${lead.id}&seq=${event.seq}&index=999`));
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.code, 'DIFF_UNAVAILABLE');
  });
});

test('SSE pushes run.updated and runs.changed after live events, and snapshots reflect them', async () => {
  await withServer({}, async (ctx) => {
    const before = (await getJson(api(ctx, '/run?id=preview-0001'))).body;
    const beforeToolIds = new Set(before.tools.map((t) => t.id));
    const verify = ctx.demo.sessions.verify;

    const ac = new AbortController();
    const res = await fetch(api(ctx, '/stream?run=preview-0001'), { signal: ac.signal });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/event-stream/);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const pump = (async () => {
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
        }
      } catch (error) {
        if (error?.name !== 'AbortError') throw error;
      }
    })();
    const waitFor = async (pattern, timeoutMs = 4000) => {
      const started = Date.now();
      while (Date.now() - started < timeoutMs) {
        if (pattern.test(buffer)) return;
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      throw new Error('SSE timeout waiting for ' + pattern + '; got: ' + buffer.slice(0, 500));
    };
    try {
      await waitFor(/event: hello\ndata: \{/);
      assert.match(buffer, /"preview":true/);

      ctx.demo.pushToolCall(verify, 1, 3, 'v-api-1', 'read', { file_path: 'src/host/http.js' });
      await waitFor(/event: run\.updated\n/);
      await waitFor(/event: runs\.changed\n/);
      assert.match(buffer, /"runId":"preview-0001"/);

      const during = (await getJson(api(ctx, '/run?id=preview-0001'))).body;
      assert.equal(during.tools.length, before.tools.length + 1);
      assert.ok(during.version > before.version);
      assert.ok(during.timeline.length > before.timeline.length);
      const added = during.tools.find((t) => !beforeToolIds.has(t.id));
      assert.ok(added, 'new tool call should be present');
      assert.equal(added.name, 'read');
      assert.equal(added.status, 'running');

      ctx.demo.pushToolResult(verify, 1, 3, 'v-api-1', 'ok');
      const after = (await getJson(api(ctx, '/run?id=preview-0001'))).body;
      const settled = after.tools.find((t) => t.id === added.id);
      assert.ok(settled);
      assert.equal(settled.status, 'completed');

      ctx.demo.emit(ctx.demo.sessions.lead, 'session/title', { title: 'E2E 重命名标题', source: 'user' });
      const renamed = (await getJson(api(ctx, '/run?id=preview-0001'))).body;
      assert.equal(renamed.title, 'E2E 重命名标题');
    } finally {
      ac.abort();
      await pump;
    }
  });
});

test('read-only HTTP guards reject bad method, ids, params and unknown routes', async () => {
  await withServer({}, async (ctx) => {
    const post = await getJson(api(ctx, '/capabilities'), { method: 'POST' });
    assert.equal(post.status, 405);
    assert.equal(post.body.error.code, 'METHOD_NOT_ALLOWED');
    assert.equal(post.headers.get('allow'), 'GET');

    const noId = await getJson(api(ctx, '/run'));
    assert.equal(noId.status, 400);
    assert.equal(noId.body.error.code, 'INVALID_ID');

    const missing = await getJson(api(ctx, '/run?id=doesnotexist'));
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.code, 'RUN_NOT_FOUND');

    const badDiff = await getJson(api(ctx, '/diff?run=preview-0001&agent=lead'));
    assert.equal(badDiff.status, 400);
    assert.equal(badDiff.body.error.code, 'INVALID_PARAM');

    const badStream = await getJson(api(ctx, '/stream?run=bad%20id!'));
    assert.equal(badStream.status, 400);
    assert.equal(badStream.body.error.code, 'INVALID_ID');

    const missingStream = await getJson(api(ctx, '/stream?run=doesnotexist'));
    assert.equal(missingStream.status, 404);
    assert.equal(missingStream.body.error.code, 'RUN_NOT_FOUND');

    const unknown = await getJson(api(ctx, '/nope'));
    assert.equal(unknown.status, 404);
    assert.equal(unknown.body.error.code, 'NOT_FOUND');
  });
});

test('history fixture replays into a complete read-only snapshot', { skip: !hasZstd }, async () => {
  const fx = makeHistoryFixture();
  try {
    await withServer({ includeRealHistory: true, sessionsRoot: fx.root }, async (ctx) => {
      const runs = await getJson(api(ctx, '/runs?limit=50'));
      assert.equal(runs.status, 200);
      const summary = runs.body.runs.find((r) => r.id === ROOT_ID);
      assert.ok(summary, 'fixture root run should be indexed');
      assert.equal(summary.title, FIXTURE_TITLE);
      assert.equal(summary.live, false);
      assert.equal(runs.body.index.indexedFiles, 2);
      assert.equal(summary.agentCount, 2, 'history summary must count child sessions');
      assert.equal(summary.taskCount, 2);

      const { status, body: s } = await getJson(api(ctx, `/run?id=${ROOT_ID}`));
      assert.equal(status, 200);
      assert.equal(s.live, false);
      assert.equal(s.title, FIXTURE_TITLE);
      assert.equal(s.agents.length, 2);
      const rootAgent = s.agents.find((a) => a.id === ROOT_ID);
      const childAgent = s.agents.find((a) => a.id === CHILD_ID);
      assert.ok(rootAgent && childAgent);
      assert.equal(childAgent.parentId, ROOT_ID);

      const team = s.tasks.filter((t) => t.kind === 'team');
      assert.deepEqual(team.map((t) => t.taskId).sort(), ['A', 'B']);
      assert.ok(team.every((t) => t.status === 'completed'));
      assert.equal(s.taskGraph.hasCycle, false);
      assert.ok(s.taskEdges.some((e) => e.from === 'team:fx:A' && e.to === 'team:fx:B'));
      assert.equal(s.progress.known, true);
      assert.equal(s.progress.completed, 2);
      assert.equal(s.progress.total, 2);

      assert.equal(s.tools.length, 1);
      assert.equal(s.tools[0].name, 'read');
      assert.equal(s.tools[0].status, 'completed');
      assert.equal(s.tokens.inputTokens, 13);
      assert.equal(s.tokens.outputTokens, 7);
      assert.equal(s.tokens.totalTokens, 20);
      assert.equal(s.tokens.calls, 2);
      assert.equal(s.stats.workspaceEvents, 1);
      assert.ok(s.gaps.some((g) => g.code === 'file-summary-unavailable'), 'historical workspace changes should be flagged as an observation gap');
      assert.ok(s.messages.some((m) => m.role === 'assistant' && String(m.text).includes('子代理完成')));

      const history = await getJson(api(ctx, `/diff?run=${ROOT_ID}&agent=${ROOT_ID}&seq=9&index=0`));
      assert.equal(history.status, 404);
      assert.equal(history.body.error.code, 'DIFF_UNAVAILABLE');
      assert.match(history.body.error.message, /历史/);
    });
  } finally {
    fx.cleanup();
  }
});
