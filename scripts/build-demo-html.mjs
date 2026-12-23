#!/usr/bin/env node
// 录制预览服务的演示数据，生成可离线双击打开的单文件 HTML 演示（不依赖服务器）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startPreviewServer } from './preview.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT_DIR = path.join(ROOT, 'artifacts', 'demo');
const OUT_FILE = path.join(OUT_DIR, 'task-visualizer-demo.html');
const API = '/dsh-task-visualizer/api';
const DEMO_ID = 'preview-0001';
const LEAD_KEY = 'preview-0001';
const DELAY = 140;

// 默认只录制合成演示，产物不含任何本机真实会话内容，可安全公开分发。
// 设置 TV_DEMO_REAL=N 可额外内嵌本机最近 N 个真实历史运行供本地查看；真实快照含本机会话内容，请勿提交到公开仓库。
const REAL_LIMIT = Math.max(0, Math.min(20, Number.parseInt(process.env.TV_DEMO_REAL || '0', 10) || 0));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const kb = (n) => (n / 1024).toFixed(1) + ' KB';

async function main() {
  const previewJs = fs.readFileSync(path.join(ROOT, 'preview-assets', 'preview.js'), 'utf8');
  const shimJs = fs.readFileSync(path.join(ROOT, 'src', 'preview', 'static-demo-shim.js'), 'utf8');
  if (shimJs.includes('</script')) throw new Error('static-demo-shim.js 不能包含 </script');

  const ctx = await startPreviewServer({ port: 0, includeRealHistory: REAL_LIMIT > 0, autoStory: false });
  const base = ctx.url + API;
  const getJson = async (apiPath) => {
    const res = await fetch(base + apiPath);
    const text = await res.text();
    if (!res.ok) throw new Error('GET ' + apiPath + ' -> HTTP ' + res.status + ' ' + text.slice(0, 200));
    return JSON.parse(text);
  };

  let baseline = null;
  for (let i = 0; i < 60 && !baseline; i += 1) {
    try { baseline = await getJson('/run?id=' + DEMO_ID); } catch { await sleep(100); }
  }
  if (!baseline) throw new Error('预览服务未返回合成演示的基线快照。');
  const caps = await getJson('/capabilities');
  const runsFirst = REAL_LIMIT > 0 ? await getJson('/runs?limit=100') : { runs: [] };

  const picked = REAL_LIMIT > 0 ? runsFirst.runs.filter((r) => r.id !== DEMO_ID).slice(0, REAL_LIMIT) : [];

  const realRuns = {};
  await Promise.all(picked.map(async (item) => {
    const snap = await getJson('/run?id=' + encodeURIComponent(item.id));
    // 预览服务会给所有运行打上 preview 标记；真实历史运行改回 false，只有合成运行显示“合成演示”。
    snap.preview = false;
    realRuns[item.id] = snap;
    console.log('  real  ' + item.id.slice(0, 8) + '  ' + kb(JSON.stringify(snap).length) + '  agents=' + (snap.agents || []).length + '  tools=' + (snap.tools || []).length + '  ' + String(item.title || '').slice(0, 28));
  }));

  const diffs = {};
  for (const file of baseline.files || []) {
    if (file.diffAvailable === false) continue;
    const qs = new URLSearchParams({ run: DEMO_ID, agent: String(file.agentId || ''), seq: String(file.seq), index: String(file.fileIndex) });
    const res = await fetch(base + '/diff?' + qs.toString());
    const body = await res.json().catch(() => null);
    const key = [file.agentId || '', file.seq == null ? '' : file.seq, file.fileIndex == null ? '' : file.fileIndex].join('|');
    diffs[key] = { status: res.status, body };
    if (!res.ok) console.warn('  diff 录制失败 ' + file.path + ' -> HTTP ' + res.status);
  }
  console.log('  diffs recorded: ' + Object.keys(diffs).length + ' / files ' + (baseline.files || []).length);

  const bakedIds = new Set([DEMO_ID, ...picked.map((r) => r.id)]);
  const stages = [];
  const recordStage = async (meta) => {
    await sleep(DELAY);
    const run = await getJson('/run?id=' + DEMO_ID);
    const runsRaw = await getJson('/runs?limit=100');
    const kept = runsRaw.runs.filter((r) => bakedIds.has(r.id)).map((r) => (r.id === DEMO_ID ? r : Object.assign({}, r, { preview: false })));
    if (!kept.some((r) => r.id === DEMO_ID)) throw new Error('阶段 ' + meta.key + ' 的运行列表缺少演示运行。');
    const runs = Object.assign({}, runsRaw, { runs: kept, total: kept.length, limit: 100 });
    stages.push(Object.assign({}, meta, { run, runs }));
    const team = (run.tasks || []).filter((t) => t.kind === 'team' && t.status !== 'deleted');
    const done = team.filter((t) => t.status === 'completed').length;
    console.log('  stage ' + stages.length + '/' + ' ' + meta.key.padEnd(12) + ' status=' + run.status + ' agents=' + (run.agents || []).map((a) => a.status).join(',') + ' team=' + done + '/' + team.length + ' tools=' + (run.tools || []).length + ' approvals=' + (run.approvals || []).length + ' gaps=' + (run.gaps || []).length + ' errors=' + (run.errors || []).length);
  };

  const demo = ctx.demo;
  const lead = demo.sessions.lead;
  const builder = demo.sessions.builder;
  const style = demo.sessions.style;

  await recordStage({
    key: 'baseline', short: '基线', label: '基线状态',
    note: '主代理、核心实现、界面设计运行中；团队任务 2/5 完成，T6 已删除并默认隐藏。',
  });

  demo.pushToolCall(lead, 1, 2, 'live-c1', 'win_bash', { command: 'node scripts/install-profile.mjs' });
  await recordStage({
    key: 'tool-running', short: '工具调用', label: '发起工具调用',
    note: '主代理调用 win_bash 执行安装脚本（工具运行中，时间线出现新的工具跨度）。',
  });

  demo.emit(lead, 'approval/asked', { id: 'live-ap-1', toolName: 'win_bash', callId: 'live-c1', reason: '安装本地插件到桌面端 profile（写入配置前已备份）' });
  await recordStage({
    key: 'approval', short: '等待审批', label: '等待审批',
    note: '出现待处理审批：等待对 win_bash 的一次性授权。',
  });

  demo.emit(lead, 'approval/decided', { id: 'live-ap-1', outcome: 'allowed-once' });
  demo.pushToolResult(lead, 1, 2, 'live-c1', '已写入 profile 配置；重启 DeepSeek Harness 后生效');
  await recordStage({
    key: 'approved', short: '审批通过', label: '审批通过 · 工具完成',
    note: '审批记为 allowed-once，工具返回结果，工具表与时间线同步更新。',
  });

  const t7Subject = '实时增量：新增并完成一条任务';
  const t7Description = '演示 SSE 推送后，任务 DAG、进度与清单自动刷新。';
  demo.emit(lead, 'team/task', demo.task('demo', { id: 'T7', subject: t7Subject, description: t7Description, status: 'in_progress', ownerId: LEAD_KEY, ownerName: '主代理', revision: 1 }));
  await recordStage({
    key: 'task-added', short: '新增任务', label: '新增团队任务 T7',
    note: '任务 DAG、清单与进度自动刷新：团队任务总数 5 → 6（完成 2/6）。',
  });

  const baseTasks = baseline.tasks || [];
  const teamById = new Map(baseTasks.filter((t) => t.kind === 'team' && t.teamId === 'demo').map((t) => [t.taskId, t]));
  const teamPayload = (task, status, revision) => demo.task('demo', {
    id: task.taskId,
    subject: task.subject,
    description: task.description || '',
    status,
    ownerId: task.ownerId || undefined,
    ownerName: task.ownerName || undefined,
    revision,
    blockedBy: task.blockedBy || [],
    writeScopes: task.writeScopes || [],
  });

  const todoGroups = new Map();
  for (const task of baseTasks) {
    if (task.kind !== 'todo' || !task.ownerAgentId) continue;
    if (!todoGroups.has(task.ownerAgentId)) todoGroups.set(task.ownerAgentId, []);
    todoGroups.get(task.ownerAgentId).push(task);
  }
  const sessionByAgent = new Map([[LEAD_KEY, lead], ['preview-b-builder', builder], ['preview-d-style', style]]);
  for (const [agentId, list] of todoGroups) {
    const session = sessionByAgent.get(agentId);
    if (!session || list.every((t) => t.status === 'completed')) continue;
    const ordered = list.slice().sort((a, b) => Number(a.id.split(':').pop()) - Number(b.id.split(':').pop()));
    demo.emit(session, 'todo/write', { todos: ordered.map((t) => ({ content: t.subject, status: 'completed' })) });
  }

  demo.pushAssistant(builder, 1, 3, '观测端与状态投影已完成，单元测试全部通过。', { inputTokens: 2200, outputTokens: 190, totalTokens: 2390 });
  demo.emit(builder, 'turn/end', { turn: 1, reason: { kind: 'completed' } });
  demo.pushAssistant(style, 1, 3, '拓扑、任务 DAG、时间线、检查器与文件 Diff 均已接通。', { inputTokens: 1900, outputTokens: 210, totalTokens: 2110 });
  demo.emit(style, 'turn/end', { turn: 1, reason: { kind: 'completed' } });
  for (const taskId of ['T3', 'T4', 'T5']) {
    const task = teamById.get(taskId);
    if (!task) throw new Error('基线快照缺少团队任务 ' + taskId);
    demo.emit(lead, 'team/task', teamPayload(task, 'completed', (task.revision || 1) + 1));
  }
  demo.emit(lead, 'team/task', demo.task('demo', { id: 'T7', subject: t7Subject, description: t7Description, status: 'completed', ownerId: LEAD_KEY, ownerName: '主代理', revision: 2 }));
  demo.pushAssistant(lead, 1, 2, '全部子任务完成：实现、测试、安装与文档已交付；重启桌面端后可在侧边栏打开“任务可视化”。', { inputTokens: 3100, outputTokens: 240, totalTokens: 3340 });
  demo.emit(lead, 'turn/end', { turn: 1, reason: { kind: 'completed' } });
  demo.emit(lead, 'session/title', { title: '任务可视化插件 · 集成演示（全部完成）', source: 'user' });
  await recordStage({
    key: 'done', short: '全部完成', label: '全部完成',
    note: '主代理与两个子代理回合结束，团队任务 6/6 完成，标题随 session/title 更新。',
  });

  const data = {
    format: 'dsh-task-visualizer-static-demo',
    formatVersion: 1,
    generatedAt: new Date().toISOString(),
    apiBase: API,
    preview: true,
    caps,
    stages,
    realRuns,
    diffs,
  };
  const dataJson = JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  const safePreviewJs = previewJs.replace(/<\/script/gi, '<\\/script');
  const realCount = picked.length;
  const brand = realCount > 0 ? '离线演示 · 1 合成 + ' + realCount + ' 真实快照' : '离线演示 · 合成数据';
  const brandTitle = realCount > 0
    ? '数据录制自本地预览服务：1 个合成演示运行 + ' + realCount + ' 个真实历史会话快照。选中“合成演示”运行后，可用上方阶段按钮跳转、暂停或重播实时变化。'
    : '合成演示数据：1 个合成演示运行的 6 个阶段。可用上方阶段按钮跳转、暂停或重播实时变化。';

  const css = [
    'html, body { margin: 0; padding: 0; height: 100%; background: #f2f5fa; color: #0f172a; }',
    '* { box-sizing: border-box; }',
    '#tv-demo-bar { height: 44px; display: flex; align-items: center; gap: 10px; padding: 0 14px; background: rgba(255,255,255,0.92); border-bottom: 1px solid #e1e8f2; box-shadow: 0 1px 2px rgba(15,23,42,0.05); font: 12px/1.2 "Segoe UI", "Microsoft YaHei", system-ui, sans-serif; white-space: nowrap; overflow: hidden; }',
    '#tv-demo-brand { font-weight: 700; color: #2563eb; flex: 0 0 auto; }',
    '#tv-demo-chips { display: flex; align-items: center; gap: 4px; flex: 0 1 auto; min-width: 0; overflow: hidden; }',
    '.tv-demo-chip { padding: 4px 10px; border-radius: 999px; border: 1px solid #d7e0ec; background: #ffffff; color: #41506b; cursor: pointer; font: inherit; }',
    '.tv-demo-chip:hover { color: #0f172a; border-color: #93c5fd; background: #f8fbff; }',
    '.tv-demo-chip[aria-current="true"] { background: linear-gradient(180deg, #3b82f6, #2563eb); border-color: #1d4ed8; color: #ffffff; font-weight: 600; }',
    '.tv-demo-btn { flex: 0 0 auto; padding: 4px 10px; border-radius: 8px; border: 1px solid #d7e0ec; background: #ffffff; color: #334155; cursor: pointer; font: inherit; }',
    '.tv-demo-btn:hover { background: #f1f5f9; color: #0f172a; }',
    '#tv-demo-note { flex: 1 1 auto; min-width: 0; margin-left: auto; color: #64748b; overflow: hidden; text-overflow: ellipsis; }',
    '#root { height: calc(100vh - 44px); min-height: 0; }',
    '@media (max-width: 1240px) { #tv-demo-note { display: none; } }',
  ].join('\n');

  const html = [
    '<!doctype html>',
    '<html lang="zh-CN">',
    '<head>',
    '  <meta charset="utf-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1" />',
    '  <title>任务可视化插件 · 离线演示</title>',
    '  <link rel="icon" href="data:," />',
    '  <style>',
    css,
    '  </style>',
    '</head>',
    '<body>',
    '  <div id="tv-demo-bar" role="region" aria-label="离线演示回放控制">',
    '    <span id="tv-demo-brand" title="' + brandTitle + '">' + brand + '</span>',
    '    <span id="tv-demo-chips" role="group" aria-label="回放阶段"></span>',
    '    <button type="button" id="tv-demo-play" class="tv-demo-btn">暂停</button>',
    '    <button type="button" id="tv-demo-restart" class="tv-demo-btn">重播</button>',
    '    <span id="tv-demo-note"></span>',
    '  </div>',
    '  <div id="root"></div>',
    '  <script type="application/json" id="tv-demo-data">' + dataJson + '</script>',
    '  <script>' + shimJs + '</script>',
    '  <script>' + safePreviewJs + '</script>',
    '</body>',
    '</html>',
    '',
  ].join('\n');

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, html, 'utf8');
  const sizeMb = (Buffer.byteLength(html, 'utf8') / 1024 / 1024).toFixed(2);
  console.log('');
  console.log('HTML  ' + OUT_FILE);
  console.log('size  ' + sizeMb + ' MB  (preview.js ' + kb(Buffer.byteLength(previewJs)) + ', shim ' + kb(Buffer.byteLength(shimJs)) + ', data ' + kb(Buffer.byteLength(dataJson)) + ', stages ' + stages.length + ', realRuns ' + realCount + ', diffs ' + Object.keys(diffs).length + ')');
  await ctx.close();
}

let code = 0;
try {
  await main();
} catch (err) {
  code = 1;
  console.error('生成离线演示 HTML 失败：', err && err.stack ? err.stack : err);
}
process.exit(code);
