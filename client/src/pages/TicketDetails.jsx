// One ticket: details, conversation, screenshots, history, and the actions each role is allowed to take.
import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Send, LoaderCircle, Lock, MessageSquare, History, ImagePlus, Trash2, Pencil, MapPin,
  CircleCheck, RotateCcw, UserCheck, Mail, Phone, X, CircleX, StickyNote,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import {
  Avatar, AuthImage, CategoryIcon, ErrorBox, Loading, Modal, PageHeader, PriorityBadge, RoleBadge,
  StatusBadge, useAsync, useConfirm, useToast,
} from '../components/ui';
import { PRIORITIES, STATUSES, STATUS_HELP, formatDateTime, timeAgo } from '../utils/format';

const STEPS = ['Open', 'In Progress', 'Resolved', 'Closed'];

function Progress({ status }) {
  const idx = status === 'Waiting for Student' ? 1 : STEPS.indexOf(status);
  return (
    <ol className="progress" aria-label={`Status: ${status}`}>
      {STEPS.map((s, i) => (
        <li key={s} className={i < idx ? 'done' : i === idx ? 'current' : ''}>
          <span className="progress-dot">{i < idx ? <CircleCheck size={16} /> : i + 1}</span>
          <span className="progress-label">{i === 1 && status === 'Waiting for Student' ? 'Waiting for you' : s}</span>
        </li>
      ))}
    </ol>
  );
}

function historyText(h) {
  switch (h.field_changed) {
    case 'created': return 'submitted the ticket';
    case 'status': return <>changed status from <b>{h.old_value}</b> to <b>{h.new_value}</b></>;
    case 'priority': return <>changed priority from <b>{h.old_value}</b> to <b>{h.new_value}</b></>;
    case 'category': return <>changed category from <b>{h.old_value}</b> to <b>{h.new_value}</b></>;
    case 'assigned':
      if (h.new_value && h.new_value === h.changed_by_name) return 'took the ticket';
      return h.new_value ? <>assigned the ticket to <b>{h.new_value}</b></> : <>unassigned <b>{h.old_value}</b></>;
    case 'attachment': return <>added {h.new_value}</>;
    case 'details': return 'edited the ticket details';
    default: return <>changed {h.field_changed}</>;
  }
}

function EditModal({ ticket, categories, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: ticket.title, description: ticket.description, location: ticket.location || '', category_id: ticket.category_id,
  });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const d = await api.updateTicket(ticket.ticket_id, { ...form, category_id: Number(form.category_id) });
      onSaved(d.ticket);
    } catch (err) { setError(err); setBusy(false); }
  };
  return (
    <Modal title="Edit ticket" onClose={onClose}>
      <form className="form" onSubmit={save}>
        <ErrorBox error={error} />
        <div className="field">
          <label htmlFor="e-title">Summary</label>
          <input id="e-title" value={form.title} onChange={set('title')} required minLength={5} maxLength={150} />
        </div>
        <div className="field">
          <label htmlFor="e-cat">Category</label>
          <select id="e-cat" value={form.category_id} onChange={set('category_id')}>
            {categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="e-loc">Location</label>
          <input id="e-loc" value={form.location} onChange={set('location')} maxLength={120} />
        </div>
        <div className="field">
          <label htmlFor="e-desc">Description</label>
          <textarea id="e-desc" rows={6} value={form.description} onChange={set('description')} required minLength={10} maxLength={5000} />
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy && <LoaderCircle className="spin" size={16} />} Save changes</button>
        </div>
      </form>
    </Modal>
  );
}

export default function TicketDetails() {
  const { id } = useParams();
  const { user, isStaff, isAdmin } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const fileInput = useRef(null);

  const { data, error, loading, reload, setData } = useAsync(
    () => Promise.all([
      api.ticket(id),
      isStaff ? api.technicians() : Promise.resolve({ technicians: [] }),
      api.categories(),
    ]).then(([t, techs, cats]) => ({ ...t, technicians: techs.technicians, categories: cats.categories })),
    [id, isStaff]
  );

  const [tab, setTab] = useState('conversation');
  const [comment, setComment] = useState('');
  const [internal, setInternal] = useState(false);
  const [busy, setBusy] = useState('');
  const [editing, setEditing] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenNote, setReopenNote] = useState('');

  if (loading && !data) return <Loading />;
  if (error && !data) {
    return (
      <>
        <PageHeader title="Ticket" back={{ to: '/tickets', label: 'Back to tickets' }} />
        <ErrorBox error={error} onRetry={error.status === 404 ? undefined : reload} />
      </>
    );
  }

  const { ticket, comments, history, attachments, technicians, categories } = data;
  const isOwner = ticket.user_id === user.user_id;
  const isDone = ticket.status === 'Closed';
  const canEdit = isStaff || (isOwner && !['Resolved', 'Closed'].includes(ticket.status));
  const canComment = isStaff || !isDone;

  // Run an action, show a message, and refresh the page data.
  const act = async (key, fn, message) => {
    setBusy(key);
    try {
      await fn();
      if (message) toast(message);
      await reload();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy('');
    }
  };

  const changeStatus = (status, note) => act('status', () => api.setStatus(ticket.ticket_id, status, note), `Status changed to "${status}".`);

  const sendComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    await act('comment', () => api.addComment(ticket.ticket_id, comment.trim(), internal), internal ? 'Internal note added.' : 'Reply sent.');
    setComment('');
    setInternal(false);
  };

  const uploadFiles = async (list) => {
    const files = Array.from(list || []).slice(0, 3);
    if (!files.length) return;
    const fd = new FormData();
    files.forEach((f) => fd.append('screenshots', f));
    await act('upload', () => api.addAttachments(ticket.ticket_id, fd), 'Screenshot added.');
  };

  const closeTicket = async () => {
    const ok = await confirm({
      title: 'Close this ticket?',
      message: ticket.status === 'Resolved'
        ? 'Great! Closing the ticket confirms your problem is fixed.'
        : "Close this ticket if you no longer need help. You can always submit a new one later.",
      confirmText: 'Close ticket',
    });
    if (ok) changeStatus('Closed');
  };

  const deleteTicket = async () => {
    const ok = await confirm({
      title: `Delete ticket #${ticket.ticket_id}?`,
      message: 'This permanently removes the ticket, its comments, screenshots and history. This cannot be undone.',
      confirmText: 'Delete permanently',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.deleteTicket(ticket.ticket_id);
      toast('Ticket deleted.');
      navigate('/tickets', { replace: true });
    } catch (err) { toast(err.message, 'error'); }
  };

  const removeAttachment = async (a) => {
    const ok = await confirm({ title: 'Remove screenshot?', message: `Remove "${a.filename}" from this ticket?`, confirmText: 'Remove', danger: true });
    if (ok) act('upload', () => api.deleteAttachment(a.attachment_id), 'Screenshot removed.');
  };

  return (
    <>
      <PageHeader
        back={{ to: isStaff ? '/tickets' : '/tickets', label: isStaff ? 'All tickets' : 'My tickets' }}
        title={<><span className="title-id">#{ticket.ticket_id}</span> {ticket.title}</>}
        subtitle={<span className="header-badges"><StatusBadge status={ticket.status} /><PriorityBadge priority={ticket.priority} /><span className="muted">Opened {timeAgo(ticket.created_at)}</span></span>}
        actions={canEdit && <button className="btn btn-ghost" onClick={() => setEditing(true)}><Pencil size={16} /> Edit</button>}
      />

      <div className="card progress-card">
        <Progress status={ticket.status} />
        <p className="muted small center">{STATUS_HELP[ticket.status]}</p>
      </div>

      {/* Student call-to-action banners */}
      {isOwner && !isStaff && ticket.status === 'Resolved' && (
        <div className="cta-banner cta-success">
          <div>
            <strong>IT marked this as fixed. Is your problem solved?</strong>
            <p>Please confirm so we can close the ticket.</p>
          </div>
          <div className="cta-actions">
            <button className="btn btn-success" onClick={closeTicket} disabled={!!busy}><CircleCheck size={18} /> Yes, it's fixed</button>
            <button className="btn btn-ghost" onClick={() => setReopenOpen(true)} disabled={!!busy}><RotateCcw size={18} /> No, still broken</button>
          </div>
        </div>
      )}
      {isOwner && !isStaff && ticket.status === 'Waiting for Student' && (
        <div className="cta-banner cta-warn">
          <div>
            <strong>The technician needs more information from you.</strong>
            <p>Read their latest message below and send a reply.</p>
          </div>
        </div>
      )}

      <div className="detail-grid">
        <div className="detail-main">
          <section className="card">
            <div className="ticket-author">
              <Avatar name={ticket.student_name} />
              <div>
                <strong>{ticket.student_name}</strong>
                <div className="muted small">{formatDateTime(ticket.created_at)}</div>
              </div>
            </div>
            <p className="description">{ticket.description}</p>
            {ticket.location && <p className="muted small"><MapPin size={14} /> {ticket.location}</p>}

            {(attachments.length > 0 || canComment) && (
              <div className="attachments">
                {attachments.length > 0 && <h3>Screenshots</h3>}
                <div className="gallery">
                  {attachments.map((a) => (
                    <figure key={a.attachment_id} className="gallery-item">
                      <AuthImage id={a.attachment_id} alt={a.filename} onOpen={setLightbox} />
                      {(isStaff || a.user_id === user.user_id) && !isDone && (
                        <button className="thumb-remove" onClick={() => removeAttachment(a)} aria-label={`Remove ${a.filename}`}><X size={14} /></button>
                      )}
                    </figure>
                  ))}
                </div>
                {canComment && attachments.length < 10 && (
                  <>
                    <button className="btn btn-ghost btn-sm" onClick={() => fileInput.current.click()} disabled={busy === 'upload'}>
                      {busy === 'upload' ? <LoaderCircle className="spin" size={16} /> : <ImagePlus size={16} />} Add screenshot
                    </button>
                    <input ref={fileInput} type="file" accept="image/*" multiple hidden
                      onChange={(e) => { uploadFiles(e.target.files); e.target.value = ''; }} />
                  </>
                )}
              </div>
            )}
          </section>

          <section className="card">
            <div className="tabs" role="tablist">
              <button role="tab" aria-selected={tab === 'conversation'} className={tab === 'conversation' ? 'active' : ''} onClick={() => setTab('conversation')}>
                <MessageSquare size={16} /> Conversation <span className="count-pill">{comments.length}</span>
              </button>
              <button role="tab" aria-selected={tab === 'history'} className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>
                <History size={16} /> History <span className="count-pill">{history.length}</span>
              </button>
            </div>

            {tab === 'conversation' ? (
              <>
                <ul className="thread">
                  {comments.length === 0 && <li className="muted center small thread-empty">No messages yet.</li>}
                  {comments.map((c) => {
                    const staffMsg = c.author_role && c.author_role !== 'student';
                    return (
                      <li key={c.comment_id} className={`msg ${c.user_id === user.user_id ? 'mine' : ''} ${staffMsg ? 'staff' : ''} ${c.is_internal ? 'internal' : ''}`}>
                        <Avatar name={c.author_name || 'Deleted user'} size={32} tone={staffMsg ? 'gold' : 'navy'} />
                        <div className="msg-body">
                          <div className="msg-head">
                            <strong>{c.author_name || 'Deleted user'}</strong>
                            {staffMsg && <RoleBadge role={c.author_role} />}
                            {c.is_internal && <span className="badge internal-badge"><Lock size={11} /> Internal</span>}
                            <time className="muted" title={formatDateTime(c.created_at)}>{timeAgo(c.created_at)}</time>
                          </div>
                          <p>{c.comment_text}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {canComment ? (
                  <form className={`composer ${internal ? 'is-internal' : ''}`} onSubmit={sendComment}>
                    <label htmlFor="comment" className="sr-only">Write a message</label>
                    <textarea
                      id="comment" rows={3} maxLength={5000} value={comment} onChange={(e) => setComment(e.target.value)}
                      placeholder={internal ? 'Internal note (only IT staff can see this)…' : isStaff ? 'Reply to the student…' : 'Write a message to IT…'}
                    />
                    <div className="composer-actions">
                      {isStaff ? (
                        <label className="switch">
                          <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} />
                          <span className="switch-ui" />
                          <StickyNote size={15} /> Internal note
                        </label>
                      ) : <span />}
                      <button className="btn btn-primary" disabled={!comment.trim() || busy === 'comment'}>
                        {busy === 'comment' ? <LoaderCircle className="spin" size={16} /> : <Send size={16} />} {internal ? 'Add note' : 'Send'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="muted small center">This ticket is closed. Submit a new ticket if you need more help.</p>
                )}
              </>
            ) : (
              <ol className="timeline">
                {history.map((h) => (
                  <li key={h.history_id}>
                    <span className="timeline-dot" />
                    <div>
                      <strong>{h.changed_by_name || 'System'}</strong> {historyText(h)}
                      {!h.changed_by_name && h.field_changed === 'status' && ' (no response after the ticket was resolved)'}
                      <div className="muted small">{formatDateTime(h.changed_at)}</div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="detail-side">
          {isStaff && (
            <section className="card side-card">
              <h2>Manage ticket</h2>
              <div className="field">
                <label htmlFor="m-status">Status</label>
                <select id="m-status" value={ticket.status} disabled={!!busy} onChange={(e) => changeStatus(e.target.value)}>
                  {STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="m-priority">Priority</label>
                <select id="m-priority" value={ticket.priority} disabled={!!busy}
                  onChange={(e) => act('priority', () => api.updateTicket(ticket.ticket_id, { priority: e.target.value }), `Priority set to ${e.target.value}.`)}>
                  {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="m-assign">Assigned technician</label>
                <select id="m-assign" value={ticket.assigned_technician_id || ''} disabled={!!busy}
                  onChange={(e) => act('assign', () => api.assign(ticket.ticket_id, e.target.value || null), e.target.value ? 'Technician assigned.' : 'Ticket unassigned.')}>
                  <option value="">— Unassigned —</option>
                  {technicians.map((t) => <option key={t.user_id} value={t.user_id}>{t.name} ({t.open_assigned} open)</option>)}
                </select>
              </div>
              {ticket.assigned_technician_id !== user.user_id && (
                <button className="btn btn-gold btn-block" disabled={!!busy} onClick={() => act('assign', () => api.assign(ticket.ticket_id, user.user_id), 'Assigned to you.')}>
                  <UserCheck size={18} /> Assign to me
                </button>
              )}
              {!['Resolved', 'Closed'].includes(ticket.status) && (
                <button className="btn btn-success btn-block" disabled={!!busy} onClick={() => changeStatus('Resolved')}>
                  <CircleCheck size={18} /> Mark as resolved
                </button>
              )}
              {busy && <p className="muted small center"><LoaderCircle className="spin" size={14} /> Saving…</p>}
            </section>
          )}

          <section className="card side-card">
            <h2>Details</h2>
            <dl className="details">
              <dt>Category</dt><dd><CategoryIcon name={ticket.category_name} size={16} /> {ticket.category_name}</dd>
              <dt>Status</dt><dd><StatusBadge status={ticket.status} /></dd>
              <dt>Priority</dt><dd><PriorityBadge priority={ticket.priority} /></dd>
              <dt>Technician</dt><dd>{ticket.technician_name || <span className="muted">Not assigned yet</span>}</dd>
              <dt>Submitted</dt><dd>{formatDateTime(ticket.created_at)}</dd>
              <dt>Last update</dt><dd>{timeAgo(ticket.updated_at)}</dd>
              {ticket.resolved_at && <><dt>Resolved</dt><dd>{formatDateTime(ticket.resolved_at)}</dd></>}
            </dl>
          </section>

          {isStaff && (
            <section className="card side-card">
              <h2>Student contact</h2>
              <div className="contact">
                <Avatar name={ticket.student_name} />
                <strong>{ticket.student_name}</strong>
              </div>
              <a className="contact-line" href={`mailto:${ticket.student_email}?subject=${encodeURIComponent(`Ticket #${ticket.ticket_id}: ${ticket.title}`)}`}>
                <Mail size={16} /> {ticket.student_email}
              </a>
              {ticket.student_phone && <a className="contact-line" href={`tel:${ticket.student_phone}`}><Phone size={16} /> {ticket.student_phone}</a>}
            </section>
          )}

          {isOwner && !isStaff && !['Resolved', 'Closed'].includes(ticket.status) && (
            <button className="btn btn-ghost btn-block" onClick={closeTicket} disabled={!!busy}>
              <CircleX size={18} /> I don't need help anymore
            </button>
          )}
          {isAdmin && (
            <button className="btn btn-danger-ghost btn-block" onClick={deleteTicket}><Trash2 size={18} /> Delete ticket</button>
          )}
        </aside>
      </div>

      {editing && (
        <EditModal ticket={ticket} categories={categories} onClose={() => setEditing(false)}
          onSaved={(t) => { setEditing(false); setData({ ...data, ticket: t }); toast('Ticket updated.'); reload(); }} />
      )}

      {reopenOpen && (
        <Modal title="Still having problems?" onClose={() => setReopenOpen(false)}
          footer={<>
            <button className="btn btn-ghost" onClick={() => setReopenOpen(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={() => { setReopenOpen(false); changeStatus('Open', reopenNote.trim() || undefined); setReopenNote(''); }}>
              <RotateCcw size={16} /> Reopen ticket
            </button>
          </>}>
          <div className="field">
            <label htmlFor="reopen-note">Tell the technician what is still wrong (optional)</label>
            <textarea id="reopen-note" rows={4} value={reopenNote} onChange={(e) => setReopenNote(e.target.value)} maxLength={2000} />
          </div>
        </Modal>
      )}

      {lightbox && (
        <div className="lightbox" onClick={() => setLightbox(null)} role="dialog" aria-label="Screenshot">
          <button className="icon-btn icon-btn-light lightbox-close" aria-label="Close"><X size={28} /></button>
          <img src={lightbox} alt="Screenshot full size" />
        </div>
      )}
    </>
  );
}
