const STATUS = {
  running: { label: '运行中', tone: 'running', icon: 'spinner' },
  in_progress: { label: '进行中', tone: 'running', icon: 'spinner' },
  waiting_approval: { label: '等待审批', tone: 'warn', icon: 'clock' },
  pending: { label: '待处理', tone: 'neutral', icon: 'circle' },
  queued: { label: '排队中', tone: 'neutral', icon: 'circle' },
  idle: { label: '空闲', tone: 'neutral', icon: 'pause' },
  completed: { label: '已完成', tone: 'success', icon: 'check' },
  succeeded: { label: '成功', tone: 'success', icon: 'check' },
  failed: { label: '失败', tone: 'danger', icon: 'x' },
  error: { label: '错误', tone: 'danger', icon: 'x' },
  aborted: { label: '已中止', tone: 'muted', icon: 'ban' },
  cancelled: { label: '已取消', tone: 'muted', icon: 'ban' },
  rejected: { label: '已拒绝', tone: 'danger', icon: 'ban' },
  blocked: { label: '阻塞', tone: 'warn', icon: 'ban' },
  deleted: { label: '已删除', tone: 'muted', icon: 'x' },
  'allowed-once': { label: '已允许（一次）', tone: 'success', icon: 'check' },
  unavailable: { label: '不可用', tone: 'muted', icon: 'question' },
  unknown: { label: '未知', tone: 'unknown', icon: 'question' },
};

export function statusMeta(status) {
  if (status && STATUS[status]) return STATUS[status];
  if (typeof status === 'string' && status) return { label: status, tone: 'neutral', icon: 'circle' };
  return STATUS.unknown;
}

export function activityLabel(activity) {
  switch (activity) {
    case 'running': return '执行中';
    case 'waiting_approval': return '等待审批';
    case 'idle': return '空闲';
    case 'finished': return '已结束';
    default: return '未知';
  }
}

export function roleLabel(role) {
  if (role === 'lead') return '主代理';
  if (role === 'subagent') return '子代理';
  return role || '代理';
}

export function turnKindLabel(kind) {
  switch (kind) {
    case 'completed': return '正常完成';
    case 'aborted': return '已中止';
    case 'blocked': return '被阻塞';
    case 'error': return '错误';
    case 'max-tokens': return '达到输出上限';
    default: return kind || '未知';
  }
}

export function kindLabel(kind) {
  switch (kind) {
    case 'turn': return '回合';
    case 'tool': return '工具';
    case 'approval': return '审批';
    case 'job': return '后台任务';
    default: return kind || '事件';
  }
}

export function basisLabel(basis) {
  switch (basis) {
    case 'team-tasks': return '依据团队任务快照';
    case 'root-todos': return '依据主代理待办清单';
    case 'none': return '暂无可靠统计来源';
    default: return basis || '未知来源';
  }
}

export function formatDuration(ms) {
  if (ms == null || !Number.isFinite(ms)) return '未知';
  if (ms < 0) return '未知';
  if (ms < 1000) return Math.round(ms) + ' ms';
  if (ms < 60000) return (ms / 1000).toFixed(ms < 10000 ? 1 : 0) + ' s';
  if (ms < 3600000) {
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    return m + ' 分 ' + s + ' 秒';
  }
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h + ' 小时 ' + m + ' 分';
}

function pad(n) { return n < 10 ? '0' + n : String(n); }

export function formatClock(ts, withDate = false) {
  if (ts == null || !Number.isFinite(ts)) return '未知';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '未知';
  const time = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  if (!withDate) return time;
  return pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + time;
}

export function formatFullTime(ts) {
  if (ts == null || !Number.isFinite(ts)) return '未知';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '未知';
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}

export function relativeTime(ts, now = Date.now()) {
  if (ts == null || !Number.isFinite(ts)) return '未知';
  const diff = now - ts;
  if (diff < 0) {
    const abs = -diff;
    if (abs < 60000) return '即将';
    if (abs < 3600000) return Math.round(abs / 60000) + ' 分钟后';
    return formatClock(ts, true);
  }
  if (diff < 5000) return '刚刚';
  if (diff < 60000) return Math.floor(diff / 1000) + ' 秒前';
  if (diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前';
  if (diff < 86400000) return Math.floor(diff / 3600000) + ' 小时前';
  if (diff < 7 * 86400000) return Math.floor(diff / 86400000) + ' 天前';
  return formatClock(ts, true);
}

export function formatNumber(n) {
  if (n == null || !Number.isFinite(n)) return '—';
  try { return new Intl.NumberFormat('zh-CN').format(n); } catch { return String(n); }
}

export function formatCompact(n) {
  if (n == null || !Number.isFinite(n)) return '—';
  if (Math.abs(n) < 1000) return String(n);
  if (Math.abs(n) < 1000000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  return (n / 1000000).toFixed(2).replace(/\.00$/, '') + 'M';
}

export function formatTokens(tokens) {
  if (!tokens || typeof tokens !== 'object') return '—';
  return formatCompact(tokens.totalTokens || 0);
}

export function shortId(id, length = 10) {
  if (typeof id !== 'string') return '';
  const clean = id.replace(/^session-/, '');
  if (clean.length <= length) return clean;
  const head = Math.ceil(length / 2);
  const tail = Math.max(2, length - head - 1);
  return clean.slice(0, head) + '…' + clean.slice(-tail);
}

export function basename(p) {
  if (typeof p !== 'string' || !p) return '';
  const parts = p.split(/[\\/]+/).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : p;
}

export function agentName(agent) {
  if (!agent) return '未知代理';
  return agent.displayName || agent.label || agent.name || ('agent-' + shortId(agent.id));
}

export function truncate(text, max = 120) {
  if (typeof text !== 'string') return '';
  if (text.length <= max) return text;
  return text.slice(0, Math.max(0, max - 1)) + '…';
}

export function percentText(fraction) {
  if (fraction == null || !Number.isFinite(fraction)) return '未知';
  return Math.round(fraction * 100) + '%';
}

export function placementTone(status) {
  return statusMeta(status).tone;
}
