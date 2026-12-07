// Small reusable building blocks used across the app.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Laptop, AppWindow, Wifi, KeyRound, Mail, Presentation, Printer, CircleHelp,
  LoaderCircle, TriangleAlert, X, ChevronLeft, ChevronRight, CircleCheck, Flame, ArrowLeft,
} from 'lucide-react';
import { api } from '../api';
import { initials, slug } from '../utils/format';

// ---------- data loading hook ----------
export function useAsync(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const counter = useRef(0);
  const run = useCallback(() => {
    const id = ++counter.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    return fn()
      .then((data) => { if (id === counter.current) setState({ data, error: null, loading: false }); return data; })
      .catch((error) => { if (id === counter.current) setState((s) => ({ ...s, error, loading: false })); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { run(); }, [run]);
  return { ...state, reload: run, setData: (data) => setState((s) => ({ ...s, data })) };
}

// ---------- badges ----------
export function StatusBadge({ status }) {
  return <span className={`badge status-${slug(status)}`}><span className="dot" />{status}</span>;
}

export function PriorityBadge({ priority }) {
  return (
    <span className={`badge priority-${slug(priority)}`}>
      {priority === 'Urgent' && <Flame size={12} strokeWidth={2.5} />}
      {priority}
    </span>
  );
}

export function RoleBadge({ role }) {
  const label = { student: 'Student', technician: 'Technician', admin: 'Admin' }[role] || role;
  return <span className={`badge role-${role}`}>{label}</span>;
}

const CATEGORY_ICONS = {
  'Computer Hardware': Laptop,
  Software: AppWindow,
  'Wi-Fi/Internet': Wifi,
  'Password/Account': KeyRound,
  Email: Mail,
  'Classroom Technology': Presentation,
  Printer,
  Other: CircleHelp,
};
export function CategoryIcon({ name, size = 18 }) {
  const Icon = CATEGORY_ICONS[name] || CircleHelp;
  return <Icon size={size} aria-hidden="true" />;
}

export function Avatar({ name, size = 36, tone = 'navy' }) {
  return (
    <span className={`avatar avatar-${tone}`} style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

// ---------- layout pieces ----------
export function PageHeader({ title, subtitle, actions, back }) {
  return (
    <div className="page-header">
      <div className="page-header-text">
        {back && (
          <Link to={back.to} className="back-link"><ArrowLeft size={16} /> {back.label}</Link>
        )}
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </div>
  );
}

export function Loading({ label = 'Loading…' }) {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spin" size={28} />
      <span>{label}</span>
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="alert alert-error" role="alert">
      <TriangleAlert size={18} />
      <span>{error.message || String(error)}</span>
      {onRetry && <button className="btn btn-sm btn-ghost" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function EmptyState({ icon: Icon = CircleCheck, title, text, action }) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon size={28} /></div>
      <h3>{title}</h3>
      {text && <p className="muted">{text}</p>}
      {action}
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, tone = 'navy', to, hint }) {
  const body = (
    <>
      <div className={`stat-icon tone-${tone}`}>{Icon && <Icon size={20} />}</div>
      <div className="stat-text">
        <div className="stat-value">{value ?? '–'}</div>
        <div className="stat-label">{label}</div>
        {hint && <div className="stat-hint">{hint}</div>}
      </div>
    </>
  );
  return to ? <Link to={to} className="card stat-card stat-link">{body}</Link> : <div className="card stat-card">{body}</div>;
}

export function Pagination({ page, total, limit, onChange }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  return (
    <nav className="pagination" aria-label="Pages">
      <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft size={16} /> Previous
      </button>
      <span className="muted">Page {page} of {pages}</span>
      <button className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next <ChevronRight size={16} />
      </button>
    </nav>
  );
}

// ---------- modal & confirm ----------
export function Modal({ title, children, onClose, footer }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('no-scroll'); };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

const ConfirmContext = createContext(null);
const ToastContext = createContext(null);

export function UIProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);

  const toast = useCallback((message, type = 'success') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  const confirm = useCallback((opts) => new Promise((resolve) => setConfirmState({ ...opts, resolve })), []);
  const close = (answer) => { confirmState?.resolve(answer); setConfirmState(null); };

  return (
    <ToastContext.Provider value={toast}>
      <ConfirmContext.Provider value={confirm}>
        {children}
        <div className="toasts" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast toast-${t.type}`}>
              {t.type === 'error' ? <TriangleAlert size={18} /> : <CircleCheck size={18} />}
              <span>{t.message}</span>
            </div>
          ))}
        </div>
        {confirmState && (
          <Modal
            title={confirmState.title}
            onClose={() => close(false)}
            footer={
              <>
                <button className="btn btn-ghost" onClick={() => close(false)}>Cancel</button>
                <button className={`btn ${confirmState.danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => close(true)}>
                  {confirmState.confirmText || 'Confirm'}
                </button>
              </>
            }
          >
            <p>{confirmState.message}</p>
          </Modal>
        )}
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
export const useConfirm = () => useContext(ConfirmContext);

// ---------- protected image (screenshots need the login token) ----------
export function AuthImage({ id, alt, className, onOpen }) {
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let url;
    let cancelled = false;
    api.attachmentBlob(id)
      .then((blob) => { if (!cancelled) { url = URL.createObjectURL(blob); setSrc(url); } })
      .catch(() => !cancelled && setFailed(true));
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [id]);
  if (failed) return <div className={`img-fallback ${className || ''}`}>Preview unavailable</div>;
  if (!src) return <div className={`img-loading ${className || ''}`}><LoaderCircle className="spin" size={20} /></div>;
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onClick={onOpen ? () => onOpen(src) : undefined}
      onError={() => setFailed(true)}
    />
  );
}

// ---------- simple article formatting ----------
// Supports "## Heading", "- bullet", "1. step", **bold** and blank-line paragraphs.
function inline(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part
  );
}
export function Markdown({ text }) {
  const blocks = [];
  let list = null;
  const flush = () => { if (list) { blocks.push(list); list = null; } };
  String(text || '').split('\n').forEach((raw) => {
    const line = raw.trimEnd();
    if (/^#{2,3}\s/.test(line)) { flush(); blocks.push({ type: 'h', text: line.replace(/^#+\s/, '') }); }
    else if (/^[-*]\s/.test(line)) {
      if (!list || list.type !== 'ul') { flush(); list = { type: 'ul', items: [] }; }
      list.items.push(line.slice(2));
    } else if (/^\d+\.\s/.test(line)) {
      if (!list || list.type !== 'ol') { flush(); list = { type: 'ol', items: [] }; }
      list.items.push(line.replace(/^\d+\.\s/, ''));
    } else if (line.trim() === '') { flush(); }
    else { flush(); blocks.push({ type: 'p', text: line }); }
  });
  flush();
  return (
    <div className="prose">
      {blocks.map((b, i) => {
        if (b.type === 'h') return <h3 key={i}>{inline(b.text)}</h3>;
        if (b.type === 'p') return <p key={i}>{inline(b.text)}</p>;
        const Tag = b.type;
        return <Tag key={i}>{b.items.map((it, j) => <li key={j}>{inline(it)}</li>)}</Tag>;
      })}
    </div>
  );
}
