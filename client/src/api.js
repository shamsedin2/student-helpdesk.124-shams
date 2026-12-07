// One place for all calls to the backend REST API.
// Sends the login token with every request and turns errors into readable messages.
const TOKEN_KEY = 'helpdesk_token';

export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* private browsing: token lives only for this page */ }
}

let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) { onUnauthorized = fn; }

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

async function request(method, path, { body, form, raw } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      body: form || (body !== undefined ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your internet connection and try again.', 0);
  }

  if (raw && res.ok) return res;
  const data = (res.headers.get('content-type') || '').includes('application/json') ? await res.json() : null;
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    throw new ApiError(data?.error || `Request failed (${res.status}).`, res.status);
  }
  return data;
}

const qs = (params = {}) => {
  const clean = Object.entries(params).filter(([, v]) => v !== '' && v != null);
  return clean.length ? '?' + new URLSearchParams(clean).toString() : '';
};

export const api = {
  // auth
  login: (email, password) => request('POST', '/auth/login', { body: { email, password } }),
  register: (data) => request('POST', '/auth/register', { body: data }),
  me: () => request('GET', '/auth/me'),
  updateProfile: (data) => request('PUT', '/auth/me', { body: data }),
  changePassword: (data) => request('PUT', '/auth/password', { body: data }),

  // tickets
  categories: () => request('GET', '/categories'),
  tickets: (params) => request('GET', `/tickets${qs(params)}`),
  ticket: (id) => request('GET', `/tickets/${id}`),
  createTicket: (form) => request('POST', '/tickets', { form }),
  updateTicket: (id, data) => request('PUT', `/tickets/${id}`, { body: data }),
  setStatus: (id, status, note) => request('PUT', `/tickets/${id}/status`, { body: { status, note } }),
  assign: (id, technician_id) => request('PUT', `/tickets/${id}/assign`, { body: { technician_id } }),
  deleteTicket: (id) => request('DELETE', `/tickets/${id}`),
  addComment: (id, comment_text, is_internal) => request('POST', `/tickets/${id}/comments`, { body: { comment_text, is_internal } }),
  addAttachments: (id, form) => request('POST', `/tickets/${id}/attachments`, { form }),
  attachmentBlob: async (id) => (await request('GET', `/attachments/${id}`, { raw: true })).blob(),
  deleteAttachment: (id) => request('DELETE', `/attachments/${id}`),

  // users
  technicians: () => request('GET', '/users/technicians'),
  users: (params) => request('GET', `/users${qs(params)}`),
  updateUser: (id, data) => request('PUT', `/users/${id}`, { body: data }),

  // reports
  mySummary: () => request('GET', '/reports/my-summary'),
  summary: () => request('GET', '/reports/summary'),
  detailedReport: (days) => request('GET', `/reports/detailed${qs({ days })}`),

  // knowledge base
  articles: (params) => request('GET', `/kb${qs(params)}`),
  article: (id) => request('GET', `/kb/${id}`),
  createArticle: (data) => request('POST', '/kb', { body: data }),
  updateArticle: (id, data) => request('PUT', `/kb/${id}`, { body: data }),
  deleteArticle: (id) => request('DELETE', `/kb/${id}`),
};
