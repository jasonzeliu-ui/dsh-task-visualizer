<div align="center">
  <img src="https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/assets/icon-512.png" width="150" alt="dsh-task-visualizer icon" />
</div>

<h1 align="center">dsh-task-visualizer</h1>

<p align="center">
  <a href="https://www.npmjs.com/package/dsh-task-visualizer"><img src="https://img.shields.io/npm/v/dsh-task-visualizer?color=2563eb&logo=npm&logoColor=white" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/dsh-task-visualizer"><img src="https://img.shields.io/npm/dm/dsh-task-visualizer?color=22c55e&logo=npm&logoColor=white" alt="npm downloads" /></a>
  <a href="https://github.com/jasonzeliu-ui/dsh-task-visualizer/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-16a34a?logo=opensourceinitiative&logoColor=white" alt="License: MIT" /></a>
  <a href="https://github.com/jasonzeliu-ui/dsh-task-visualizer/stargazers"><img src="https://img.shields.io/github/stars/jasonzeliu-ui/dsh-task-visualizer?color=f59e0b&logo=github" alt="GitHub stars" /></a>
</p>
<p align="center">
  <img src="https://img.shields.io/badge/DeepSeek-Harness-4d6bfe" alt="DeepSeek Harness" />
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A524-339933?logo=nodedotjs&logoColor=white" alt="Node.js 24+" />
  <img src="https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/mode-observe--only-0ea5e9" alt="observe-only" />
</p>

<p align="center">
  <strong>🔭 Read-only execution visualizer for DeepSeek Harness</strong><br/>
  See what is running, how far along it is, what is blocked, and what has been delivered — at a glance.
</p>

<p align="center">
  🌐 <a href="https://jasonzeliu-ui.github.io/dsh-task-visualizer/">Live Demo</a>
  · ⬇️ <a href="https://github.com/jasonzeliu-ui/dsh-task-visualizer/blob/main/artifacts/demo/task-visualizer-demo.html">Offline Demo HTML</a>
  · 📦 <a href="https://www.npmjs.com/package/dsh-task-visualizer">npm</a>
  · <b>English</b> | <a href="https://github.com/jasonzeliu-ui/dsh-task-visualizer/blob/main/README.zh-CN.md">简体中文</a>
</p>

> ⚠️ **Important notice**
>
> - 🔒 **Read-only by design** — the plugin only observes. There is no pause, retry, approve, edit, or workspace-write endpoint; every API is a `GET`.
> - 🧭 **Honest by default** — anything without event evidence is shown as *unknown* and no progress is fabricated. History logs carry no workspace snapshots, so historical file diffs are unavailable.
> - 🛡️ **Privacy first** — only real user/assistant message text is shown (redacted and truncated); model reasoning is never collected. The preview server binds to `127.0.0.1` only.
> - 💡 **Try before you install** — the demo is one self-contained HTML file with synthetic data; just open it in a browser.

## 🧭 What is it?

**dsh-task-visualizer** is a DeepSeek Harness plugin. It opens on a minimal, manager-friendly **task dashboard** (当前任务 / 当前进度 / 任务流程图 / 关键风险 / 需要支持 / 下一步, plus a right column with active agents, live events and deliverables) — one screen tells you whether the work is on track. Click **查看技术详情 → View technical details** at the bottom to enter the full technical view: multi-agent topology, team-task DAG, Gantt timeline, tool calls, workspace files & diffs, messages and observation gaps. Real historical sessions (`session.v4.jsonl.zstd`) can be replayed read-only.

- 📍 **Where to find it** — DSH sidebar → **任务可视化** (`sidebar.panellist`, id `dsh-task-visualizer`, order 35). The main-area page is registered in the `main` slot.
- 🎨 **Theme** — fixed light palette (soft gray background, white cards, blue/green/amber status colors), independent of the host light/dark setting.
- 🈶 **UI language** — the current UI copy is Chinese; documentation is available in English and [简体中文](https://github.com/jasonzeliu-ui/dsh-task-visualizer/blob/main/README.zh-CN.md).

## 📸 Screenshots

| 🧭 Task dashboard (default) | ✋ Waiting for approval |
| :---: | :---: |
| ![Task dashboard](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/boss-baseline.png) | ![Waiting for approval](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/boss-approval.png) |
| 🧩 A new task lands — flow chart and progress update in place | ✅ All done — 100% delivered |
| ![Task added](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/boss-task-added.png) | ![All done](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/boss-done.png) |
| 🔬 Technical details — agent topology | 📱 Narrow viewport (1280 px) |
| ![Agent topology](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/detail-topology.png) | ![Narrow viewport](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/boss-narrow.png) |

More screenshots: [`detail-tasks`](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/detail-tasks.png) · [`detail-timeline`](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/detail-timeline.png) · [`detail-tools`](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/detail-tools.png) · [`detail-files`](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/detail-files.png) · [`detail-messages`](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/detail-messages.png) (all in [`artifacts/screenshots/`](https://github.com/jasonzeliu-ui/dsh-task-visualizer/tree/main/artifacts/screenshots)).

## 🧭 Task dashboard (default view)

At the top there is a single **会话 (Session)** dropdown (synthetic demo and real historical runs are all switched here), a demo/live badge and a refresh button. The body answers the five questions a manager cares about:

| 🧩 Block | ❓ Question it answers | 📊 Source & honesty boundary |
| --- | --- | --- |
| 🎯 **Current task** (当前任务) | I am doing X, the goal is Y | X prefers the summary + description of in-progress tasks, then the latest in-progress todo, then the session title. Y takes the latest real user instruction (truncated, tagged “from your latest instruction”); falls back to the task description when no instruction was recorded. |
| 📈 **Progress** (当前进度) | A of B done — when will it finish? | Prefers team tasks (deleted ones are hidden with a count); falls back to the root agent todo list when there are no team tasks. The ETA is a rough linear projection from elapsed time only for running sessions, and is labelled “for reference only”; it is not estimated while waiting for approval, blocked, in historical replay, or completed. Sessions with no task records show “未记录任务” and never invent a ratio. |
| 🌳 **Task flow chart** (任务流程图) | Which tasks are actually running, where are they stuck, what is the ordering? | Left root node = goal, right nodes are layered by `blockedBy` depth. Arrows go from the root to tasks with no blockers, and from blockers to blocked tasks (tinted by the upstream state: blue / amber / green / gray). Nodes use color and a left border for status: done (green), in progress (blue), todo / waiting (amber, dashed = not started). In-progress nodes show the owning agent and an “agent todos done/total” mini bar; todo nodes show “等待 T3、T4”. Without team tasks it falls back to a single-column star chart of the root agent todos (max 12, hidden count noted); dependency cycles show a warning and never loop forever. |
| ⚠️ **Key risks** (关键风险) | There are Z risks — what should we do about them? | Waiting approvals, tool failures (deduplicated per call, cleared after recovery), failed turns, in-progress tasks with no progress for a long time, and observation gaps. Each risk is paired with a suggested response (e.g. “the agent has continued; watch for recurrence”). Only risks derived from events are shown — nothing is predicted. |
| 🙋 **Needs support** (需要支持) | What needs a decision or coordination? | Pending approvals: tool name, reason, action summary, start time. The dashboard is read-only and offers no approve button; it points you to the DeepSeek Harness approval entry. |
| ⏭️ **Next step** (下一步) | What should happen next, in priority order? | In-progress tasks first, then todo tasks in DAG-readiness order; tasks blocked by dependencies are marked “等待 …”. When there are no task records it says so explicitly. |

### 🧱 Right column: active agents · live events · deliverables

| 🧩 Card | 📋 Content |
| --- | --- |
| 🤖 **Active agents** (活跃 Agent) | `in progress + waiting for approval` count as active. Shows active / total and every agent status (running / waiting approval / completed / idle / failed / unknown). Historical logs do not record runtime state, so *unknown* is never passed off as completed. |
| 📡 **Live execution events** (实时执行事件) | The latest 6 timeline events (newest first), with time, agent color chip and event tone. The list rotates upward by one row every 2.8 s; pause with the top-right button or by hovering. The footer states the total event count and the cadence; auto-rotation is disabled under `prefers-reduced-motion`. |
| 📦 **Deliverables** (交付结果) | Workspace file count, total +/− lines, completed / total tasks, the latest 4 files (with a hint to open Technical details → Files for more) and the latest assistant delivery note (root agent preferred). Shows “产出中” while running and “已交付” once the session is complete. Historical replay without file snapshots shows the delivery note only — no files are fabricated. |

> 🕰️ **Historical replay** reads only the task / todo / approval records that exist in the log. Logs usually contain no task list, so progress honestly shows “未记录任务” and the dashboard shows an explanatory empty state instead of making things up.

## 🔬 Technical details view

Open it from **查看技术详情 → View technical details** at the bottom of the dashboard; the **看板 → Dashboard** button at the top-left of the detail header returns at any time.

| 🧩 Tab / Module | 📋 What it shows |
| --- | --- |
| 🏠 **Run overview** (运行概览) | Team-task progress, token usage, agent / tool / background-job / approval / timeline / error counters, observation scope and limits; `#preview-…` marks a synthetic demo run. |
| 🕸️ **Topology** (拓扑) | Agent tree on the left + layered agent graph on the right (links come from `subagent/catalog` and sub-session `header.parentSession`). Agents that only appear in the catalog are marked `未知（目录引用）` — completion is never invented. |
| ✅ **Tasks** (任务) | Team-task DAG (layered by `blockedBy`, with status / owner / revision / description / write scopes), plus todo and write groups; deleted team tasks are hidden with a count. |
| 📅 **Timeline** (时间线) | Gantt chart (concurrent spans of the same agent are stacked into sub-lanes so they no longer hide each other) + event stream table (newest first). Unclosed spans are hatched and explicitly declared not to represent real duration. |
| 🛠️ **Tools** (工具) | Tool-call table (status, summary, agent, start time, duration, error), filterable by status / agent, with an inline inspector. |
| 📁 **Files** (文件) | **Workspace files (authoritative)**: from `workspace/changes` events + workspace service snapshots (added / deleted line counts, View Diff). **Inferred file hints (non-authoritative)**: derived from tool arguments, explicitly declared not to mean written to disk. |
| 🧾 **File diff** (文件差异) | The right-hand inspector renders text diffs hunk by hunk. Historical session logs contain no file snapshots, so Diff is unavailable for historical runs (`DIFF_UNAVAILABLE`). |
| 💬 **Messages & gaps** (消息与缺口) | Errors such as tool failures, observation gaps (`tool-call-missing`, `turn-end-missing`, `agent-parent-missing`, …), and real user / assistant message text (redacted and truncated; model reasoning is never collected). |
| 🔍 **Inspector** (检查器) | Run / agent / task / tool / file / message details. Read-only — there are no control buttons anywhere. |

![Technical details — topology and live status](https://raw.githubusercontent.com/jasonzeliu-ui/dsh-task-visualizer/main/artifacts/screenshots/detail-topology.png)

## 🔒 Read-only boundary & data honesty

- 🚫 **No control endpoints** — the backend exposes only `GET` routes; `/capabilities` declares `mode: observe-only` and `features.commands: false`. There is no endpoint to pause, retry, approve, modify a session, or write to the workspace.
- 🧭 **No guesses** — every state is projected from DSH session events or historical log replay; fields without event evidence show “未知 / —”.
- 🧱 **Fault-tolerant decoding** — history logs are multi-frame zstd (`session.v4.jsonl.zstd`); decoding tolerates errors frame by frame: a corrupt frame is skipped and counted in `failedFrames`, later frames still decode, and one corrupt line does not affect the lines after it.
- 🛡️ **Hardening** — the preview server listens on `127.0.0.1` only; HTTP responses carry `Cache-Control: no-store`, `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`; request ids are validated by `isSafeId`; errors use a uniform `{error:{code,message}}` shape with no internal paths or stack traces leaked.

## 🚀 Quick start

### 👀 Look before you install

- 🌐 **Online demo** — <https://jasonzeliu-ui.github.io/dsh-task-visualizer/> (GitHub Pages, synthetic data only).
- ⬇️ **Offline demo** — [`artifacts/demo/task-visualizer-demo.html`](artifacts/demo/task-visualizer-demo.html): a single file with no network requests; download it and double-click to open in a browser (no plugin install or server needed). It contains a synthetic run with 6 stages (baseline → tool call → waiting for approval → approved → new task → all done; pause / restart / jump from the top bar), the full task dashboard and flow chart, the technical view, and working file diffs.

### 📦 Install into DeepSeek Harness

The plugin is a standard DSH bundle (`dsh.bundle.patch` points to `cordis.patch.yml`, `dsh.client.platform` is `web`) and can be installed into any DSH profile.

```bash
# 1) From npm (recommended)
dsh plugin --profile <name> add dsh-task-visualizer

# Just-published version not resolving yet (pnpm release-age window)? Pin the version:
dsh plugin --profile <name> add dsh-task-visualizer@0.1.0

# 2) Directly from GitHub source
dsh plugin --profile <name> add github:jasonzeliu-ui/dsh-task-visualizer

# 3) From a local clone
git clone https://github.com/jasonzeliu-ui/dsh-task-visualizer.git
dsh plugin --profile <name> add file:<absolute-path-to-repo>
```

`dsh plugin` reconciles the profile’s `package.json` and `dsh.profile.bundles` after installing. Restart the profile / app, and the **任务可视化** entry appears in the sidebar.

> 🖥️ **Desktop app (`desktop` profile)** — this profile is managed exclusively by the Electron application, and the CLI refuses to touch it (`profile "desktop" is managed exclusively by the Electron application`). Install the local repo folder (absolute path, e.g. `<path-to-repo>`) through the DeepSeek Harness desktop plugin manager, then restart the app.

## 🧱 Build, test & local preview

Requirements: **Node.js ≥ 24** (uses built-in `zlib.zstdCompressSync` / `zstdDecompressSync`).

```bash
git clone https://github.com/jasonzeliu-ui/dsh-task-visualizer.git
cd dsh-task-visualizer
npm install            # devDependencies only: esbuild / react / react-dom
npm run build          # emits lib/index.js, lib/client.js, preview-assets/preview.js
npm test               # node --test tests/*.test.mjs (45 tests, all passing)
npm run check          # build + test
npm run preview        # http://127.0.0.1:4791 — synthetic demo + real-history replay
```

Preview server environment variables: `PREVIEW_PORT`, `PREVIEW_HOST`, `PREVIEW_NO_REAL_HISTORY=1`, `PREVIEW_NO_AUTO_STORY=1`, `DSH_TASK_VISUALIZER_SESSIONS_ROOT`.

### 🧪 Offline demo HTML

`npm run demo:html` generates `artifacts/demo/task-visualizer-demo.html`: one file, zero network requests, double-click to open in a browser. It bakes in the 6 stages of one synthetic run and contains synthetic data only — it never reads local sessions, so it is safe to publish. `docs/index.html` in the repo is a copy of this file and serves as the GitHub Pages entry (`docs/.nojekyll` disables Jekyll). After regenerating the demo, copy it over: `cp artifacts/demo/task-visualizer-demo.html docs/index.html`.

To embed your own recent real sessions into a local demo, set `TV_DEMO_REAL=N` (e.g. `TV_DEMO_REAL=8 npm run demo:html`). **Real snapshots contain local session titles, working directories and message text — for local viewing only; do not commit or distribute them.**

## 🧩 Project structure

```
src/host/            Host-side plugin (Node, no React)
  index.js          Cordis plugin entry: injects webServer / sessions, registers /dsh-task-visualizer/api
  store.js          RunStore: history index, live-session attachment, SSE subscriptions, snapshot cache, Diff
  reducer.js        Event reducer → topology / tasks / tools / spans / files / messages / errors / gaps
  history.js        History directory scan, zstd session-log loading, LRU cache
  zstd.js           Multi-frame zstd decoding, line-by-line JSON parsing, header reading
  http.js           GET routes, parameter validation, uniform errors
  limits.js         Default limits and merging
src/client/          Panel UI (React 19, self-contained styles, no external CSS dependency)
  index.jsx         Slot registration (main / sidebar.panellist) + error boundary
  App.jsx           Layout, data polling / SSE merge, selection state
  api.js            Same-origin API wrapper and SSE decoding
  boss.js           Pure selectors for the dashboard (current task / progress / ETA estimate / risks / needs support / next step / board columns / buildFlow layout / right column buildAgentsSummary · buildEvents · buildDeliverables)
  components/       BossView / BossFlow / BossAside / TopologyView / TasksView / TimelineView / ToolsView / FilesView / MessagesView / Inspector / RunsSidebar / DiffView
src/preview/        Standalone preview entry (bundled by esbuild); static-demo-shim.js is the fetch/SSE mock for the offline HTML
scripts/build.mjs   Builds host + client + preview into lib/ and preview-assets/
scripts/preview.mjs Local preview server: synthetic demo run + optional read-only real-history replay
scripts/build-demo-html.mjs Records 6 stages of the synthetic demo and inlines them into one offline HTML (artifacts/demo/)
tests/              node:test suites: zstd / history index / HTTP + SSE + history replay / dashboard selectors (boss.test.mjs)
lib/                Build output (pointed to by package.json exports)
```

## 🔌 Host API

All routes live under the prefix `/dsh-task-visualizer/api` (same-origin, read-only `GET`):

| 🛣️ Route | 📋 Description |
| --- | --- |
| `GET /capabilities` | Plugin version, mode (`observe-only`), limits, feature flags. |
| `GET /runs?limit=1..200&q=` | Run-list summaries: historical root sessions + root groups (sub-session counts), plus live sessions in the current process. |
| `GET /run?id=` | Full snapshot of a run: agents / tasks / taskEdges / tools / spans / timeline / files / fileHints / messages / errors / gaps / stats / limits / title / live, etc. |
| `GET /diff?run=&agent=&seq=&index=` | Workspace file diff (text hunks) — only for live sessions in the current process; historical runs return `404 DIFF_UNAVAILABLE`. |
| `GET /stream?run=` | SSE: `hello`, `run.updated`, `runs.changed` and heartbeat comments. |

Error codes: `METHOD_NOT_ALLOWED` (405, `Allow: GET`), `INVALID_ID` (400), `INVALID_PARAM` (400), `RUN_NOT_FOUND` (404), `DIFF_UNAVAILABLE` (404), `TOO_MANY_STREAMS` (503), `NOT_FOUND` (404).

### 📡 Event sources

- **Live** — `ctx.inject(['sessions'])` listens to `session/created`, `session/event`, `session/disposed`; the whole sub-agent tree is grouped under its root session as one “run”.
- **History** — scans `<sessionsRoot>/<bucket>/<sessionDir>/session.v4.jsonl.zstd` (`sessions` under `DSH_HOME` or `~/.dsh`, overridable via config / environment variable); only headers are indexed, with an LRU cache.
- **Workspace files** — `workspace/changes` events + workspace snapshots (live process only); file hints inferred from tool arguments are listed separately and marked non-authoritative.

## ⚙️ Configuration (optional)

`apply(ctx, config)` accepts `sessionsRoot`, `preview` and `limits` (see `DEFAULT_LIMITS` in `src/host/limits.js`; all can be overridden within reasonable ranges). Default limits include: `maxRunEvents=120000`, `maxRunSessions=80`, `maxTools=4000`, `maxMessages=500`, `maxFiles=600`, `maxSseClients=32`, `historyCacheEntries=24`, `snapshotCacheEntries=24`.

## ⚠️ Known limitations

- 🗂️ Historical logs contain no workspace file snapshots or diffs; historical file hints come only from tool-argument inference.
- 💬 Only real user / assistant text messages are shown — never model reasoning; text is redacted before storage and truncated by `messageChars`.
- 👻 Sub-agents that only appear in `subagent/catalog` and have no session events of their own show status “未知” (unknown); their completion is never inferred.
- 🧾 Run summaries and full snapshots agree: summaries of historical runs aggregate every sub-session in the root group (intermediate snapshots containing only the root session are not cached). See `IMPLEMENTATION_PLAN.md` for details.

## 📄 License

[MIT](LICENSE) © 2026 jasonzeliu-ui
