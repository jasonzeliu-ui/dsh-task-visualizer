import { RunStore, PLUGIN_NAME, PLUGIN_VERSION } from './store.js';
import { mergeLimits } from './limits.js';
import { defaultSessionsRoot } from './history.js';
import { handleHttpRequest } from './http.js';

export const name = PLUGIN_NAME;

export function apply(ctx, config = {}) {
  const logger = ctx.logger || console;
  const safeConfig = config && typeof config === 'object' ? config : {};
  const limits = mergeLimits(safeConfig.limits);
  const sessionsRoot = typeof safeConfig.sessionsRoot === 'string' && safeConfig.sessionsRoot ? safeConfig.sessionsRoot : defaultSessionsRoot();
  const store = new RunStore({
    sessionsRoot,
    limits,
    preview: safeConfig.preview === true,
    version: PLUGIN_VERSION,
    logger,
    getWorkspaceChanges: () => {
      try {
        return typeof ctx.get === 'function' ? ctx.get('workspaceChanges') : null;
      } catch {
        return null;
      }
    },
  });
  store.init();
  if (typeof ctx.effect === 'function') {
    ctx.effect(() => () => store.dispose(), 'task-visualizer: store');
  }
  ctx.inject(['webServer'], (webCtx) => {
    webCtx.effect(
      () => webCtx.webServer.register({
        kind: 'prefix',
        path: '/dsh-task-visualizer/api',
        handler: (req, res) => handleHttpRequest(store, req, res),
      }),
      'task-visualizer: http routes'
    );
  });
  ctx.inject(['sessions'], (sCtx) => {
    const sessions = sCtx.sessions;
    store.attachSessions(sessions);
    sCtx.on('session/created', (session) => store.onSessionCreated(session));
    sCtx.on('session/event', (session, event) => store.onSessionEvent(session, event));
    sCtx.on('session/disposed', (session) => store.onSessionDisposed(session));
  });
  return store;
}

export { RunStore, PLUGIN_NAME, PLUGIN_VERSION };

export default { name, apply };
