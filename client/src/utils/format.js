export const STATUSES = ['Open', 'In Progress', 'Waiting for Student', 'Resolved', 'Closed'];
export const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

export const PRIORITY_HELP = {
  Low: 'A general question or a minor issue with an easy workaround.',
  Medium: 'Slows me down but does not stop my work.',
  High: 'Prevents me from completing coursework.',
  Urgent: 'Affects a class in session or many people at once.',
};

export const STATUS_HELP = {
  Open: 'Submitted. Waiting for a technician to start.',
  'In Progress': 'A technician is working on it.',
  'Waiting for Student': 'IT needs more information from you.',
  Resolved: 'IT believes the problem is fixed.',
  Closed: 'Finished.',
};

export const ROLE_LABEL = { student: 'Student', technician: 'Technician', admin: 'Administrator' };

export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-');

export function timeAgo(date) {
  const d = new Date(date);
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr${h === 1 ? '' : 's'} ago`;
  const days = Math.round(h / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return formatDate(d);
}

export function formatDate(date) {
  return new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(date) {
  return new Date(date).toLocaleString(undefined, {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

export function formatHours(hours) {
  if (hours == null) return '—';
  const h = Number(hours);
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`;
  if (h < 48) return `${h.toFixed(h < 10 ? 1 : 0)} hrs`;
  return `${(h / 24).toFixed(1)} days`;
}

export function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?';
}

export function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
