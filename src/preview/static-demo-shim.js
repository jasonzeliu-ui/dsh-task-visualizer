(function () {
  'use strict';
  var dataEl = document.getElementById('tv-demo-data');
  if (!dataEl) return;
  var DATA = JSON.parse(dataEl.textContent);
  var API_BASE = DATA.apiBase || '/dsh-task-visualizer/api';
  window.__DSH_TASK_VISUALIZER_PREVIEW__ = { apiBase: API_BASE, preview: true };

  var realFetch = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;
  var encoder = new TextEncoder();
  var state = { stage: 0, playing: true };
  var stageTimer = null;
  var barRefs = null;
  var sseClients = [];
  var INITIAL_DELAY = 2800;
  var STEP_DELAY = 4800;
  var END_HOLD = 7000;

  function stageCount() { return DATA.stages.length; }
  function currentStage() { return DATA.stages[state.stage]; }

  function jsonResponse(body, status) {
    return new Response(JSON.stringify(body), {
      status: status || 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  function errorResponse(status, code, message) {
    return jsonResponse({ error: { code: code, message: message } }, status);
  }
  function apiPath(input) {
    var raw = typeof input === 'string' ? input : (input && typeof input.url === 'string' ? input.url : '');
    var idx = raw.indexOf(API_BASE);
    if (idx < 0) return null;
    var rest = raw.slice(idx + API_BASE.length);
    var hash = rest.indexOf('#');
    if (hash >= 0) rest = rest.slice(0, hash);
    if (rest === '') return '/';
    if (rest.charAt(0) !== '/') return null;
    return rest;
  }
  function filterRuns(payload, q, limit) {
    var runs = Array.isArray(payload.runs) ? payload.runs.slice() : [];
    var needle = typeof q === 'string' ? q.trim().toLowerCase() : '';
    if (needle) {
      runs = runs.filter(function (run) {
        var fields = [run.title, run.id, run.cwd, run.status];
        for (var i = 0; i < fields.length; i += 1) {
          if (typeof fields[i] === 'string' && fields[i].toLowerCase().indexOf(needle) >= 0) return true;
        }
        return false;
      });
    }
    var total = runs.length;
    var lim = Number(limit);
    if (!(lim > 0)) lim = total;
    return Object.assign({}, payload, { runs: runs.slice(0, lim), total: total, limit: lim, q: needle });
  }

  function writeSse(client, event, data) {
    if (client.closed) return;
    try {
      client.controller.enqueue(encoder.encode('event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n'));
    } catch (err) {
      client.closed = true;
    }
  }
  function broadcast(event, data) {
    sseClients.slice().forEach(function (client) { writeSse(client, event, data); });
  }
  function streamResponse() {
    var client = { closed: false, controller: null };
    var stream = new ReadableStream({
      start: function (controller) {
        client.controller = controller;
        sseClients.push(client);
        writeSse(client, 'hello', { preview: true, stage: state.stage, stages: stageCount() });
      },
      cancel: function () {
        client.closed = true;
        var i = sseClients.indexOf(client);
        if (i >= 0) sseClients.splice(i, 1);
      },
    });
    return new Response(stream, {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  function setStage(index) {
    var n = stageCount();
    state.stage = ((index % n) + n) % n;
    if (barRefs) updateBar();
    broadcast('run.updated', { runId: currentStage().run.id, stage: state.stage, preview: true });
    broadcast('runs.changed', { stage: state.stage, preview: true });
  }
  function scheduleNext(delay) {
    if (stageTimer) { clearTimeout(stageTimer); stageTimer = null; }
    if (!state.playing) return;
    stageTimer = setTimeout(function () {
      stageTimer = null;
      if (!state.playing) return;
      if (state.stage >= stageCount() - 1) {
        setStage(0);
        scheduleNext(STEP_DELAY);
      } else {
        setStage(state.stage + 1);
        scheduleNext(state.stage >= stageCount() - 1 ? END_HOLD : STEP_DELAY);
      }
    }, delay == null ? STEP_DELAY : delay);
  }
  function updateBar() {
    if (!barRefs) return;
    var stage = currentStage();
    barRefs.chips.forEach(function (btn, index) {
      if (index === state.stage) btn.setAttribute('aria-current', 'true');
      else btn.removeAttribute('aria-current');
    });
    barRefs.playEl.textContent = state.playing ? '暂停' : '继续';
    barRefs.playEl.title = state.playing ? '暂停自动回放' : '继续自动回放';
    var note = (state.stage + 1) + '/' + DATA.stages.length + ' · ' + stage.label + ' — ' + stage.note;
    barRefs.noteEl.textContent = note;
    barRefs.noteEl.title = note;
  }
  function buildBar() {
    var chipsEl = document.getElementById('tv-demo-chips');
    var playEl = document.getElementById('tv-demo-play');
    var restartEl = document.getElementById('tv-demo-restart');
    var noteEl = document.getElementById('tv-demo-note');
    if (!chipsEl || !playEl || !restartEl || !noteEl) return;
    var chips = [];
    DATA.stages.forEach(function (stage, index) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tv-demo-chip';
      btn.textContent = stage.short || String(index + 1);
      btn.title = (index + 1) + '/' + DATA.stages.length + ' ' + stage.label + ' — ' + stage.note;
      btn.addEventListener('click', function () {
        setStage(index);
        if (state.playing) scheduleNext(state.stage >= stageCount() - 1 ? END_HOLD : STEP_DELAY);
      });
      chipsEl.appendChild(btn);
      chips.push(btn);
    });
    playEl.addEventListener('click', function () {
      state.playing = !state.playing;
      if (state.playing) {
        scheduleNext(state.stage >= stageCount() - 1 ? END_HOLD : STEP_DELAY);
      } else if (stageTimer) {
        clearTimeout(stageTimer);
        stageTimer = null;
      }
      updateBar();
    });
    restartEl.addEventListener('click', function () {
      state.playing = true;
      setStage(0);
      scheduleNext(INITIAL_DELAY);
      updateBar();
    });
    barRefs = { chips: chips, playEl: playEl, noteEl: noteEl };
    updateBar();
    scheduleNext(INITIAL_DELAY);
  }

  window.fetch = function (input, init) {
    var path = apiPath(input);
    if (path === null) {
      if (realFetch) return realFetch(input, init);
      return Promise.reject(new TypeError('离线演示只提供内嵌的演示数据。'));
    }
    var method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    if (method !== 'GET') return Promise.resolve(errorResponse(405, 'METHOD_NOT_ALLOWED', '任务可视化插件为只读模式。'));
    var qIndex = path.indexOf('?');
    var route = qIndex >= 0 ? path.slice(0, qIndex) : path;
    var params = new URLSearchParams(qIndex >= 0 ? path.slice(qIndex + 1) : '');
    try {
      if (route === '/capabilities') return Promise.resolve(jsonResponse(DATA.caps));
      if (route === '/runs') {
        return Promise.resolve(jsonResponse(filterRuns(currentStage().runs, params.get('q'), params.get('limit'))));
      }
      if (route === '/run') {
        var id = params.get('id') || '';
        if (id === currentStage().run.id) return Promise.resolve(jsonResponse(currentStage().run));
        if (DATA.realRuns && Object.prototype.hasOwnProperty.call(DATA.realRuns, id)) return Promise.resolve(jsonResponse(DATA.realRuns[id]));
        return Promise.resolve(errorResponse(404, 'RUN_NOT_FOUND', '离线演示未内嵌该运行快照：' + id));
      }
      if (route === '/diff') {
        var key = [params.get('agent') || '', params.get('seq') || '', params.get('index') || ''].join('|');
        var entry = DATA.diffs && Object.prototype.hasOwnProperty.call(DATA.diffs, key) ? DATA.diffs[key] : null;
        if (entry) return Promise.resolve(jsonResponse(entry.body, entry.status || 200));
        return Promise.resolve(errorResponse(404, 'DIFF_UNAVAILABLE', '离线演示仅内嵌了合成演示运行的工作区 Diff；真实历史快照不包含 Diff。'));
      }
      if (route === '/stream') return Promise.resolve(streamResponse());
      return Promise.resolve(errorResponse(404, 'NOT_FOUND', '离线演示没有该接口：' + route));
    } catch (err) {
      return Promise.reject(err);
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildBar);
  else buildBar();
})();
