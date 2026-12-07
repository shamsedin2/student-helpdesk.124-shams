import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ImagePlus, LoaderCircle, Lightbulb, X, Send, ChevronRight } from 'lucide-react';
import { api } from '../api';
import { CategoryIcon, ErrorBox, Loading, PageHeader, useAsync, useToast } from '../components/ui';
import { PRIORITIES, PRIORITY_HELP, formatBytes } from '../utils/format';

const MAX_FILES = 3;
const MAX_MB = 5;

// Shows a few matching help articles while the student describes the problem.
function Suggestions({ text, categoryId }) {
  const [articles, setArticles] = useState([]);
  useEffect(() => {
    if (text.trim().length < 4 && !categoryId) { setArticles([]); return; }
    const timer = setTimeout(() => {
      const params = text.trim().length >= 4 ? { search: text, limit: 3 } : { category: categoryId, limit: 3 };
      api.articles(params).then((d) => setArticles(d.articles)).catch(() => {});
    }, 400);
    return () => clearTimeout(timer);
  }, [text, categoryId]);
  if (!articles.length) return null;
  return (
    <aside className="suggest">
      <div className="suggest-head"><Lightbulb size={18} /> <strong>These articles might fix it right now</strong></div>
      <ul>
        {articles.map((a) => (
          <li key={a.article_id}>
            <Link to={`/help/${a.article_id}`} target="_blank" rel="noopener">
              <span><strong>{a.title}</strong><small>{a.summary}</small></span>
              <ChevronRight size={16} />
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}

export default function CreateTicket() {
  const navigate = useNavigate();
  const toast = useToast();
  const fileInput = useRef(null);
  const cats = useAsync(() => api.categories(), []);
  const [form, setForm] = useState({ title: '', category_id: '', priority: 'Medium', location: '', description: '' });
  const [files, setFiles] = useState([]);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  // Image previews
  const [previews, setPreviews] = useState([]);
  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  const addFiles = (list) => {
    setError(null);
    const incoming = Array.from(list || []);
    const bad = incoming.find((f) => !f.type.startsWith('image/') && !/\.(heic|heif)$/i.test(f.name));
    if (bad) return setError(new Error(`"${bad.name}" is not an image.`));
    const big = incoming.find((f) => f.size > MAX_MB * 1024 * 1024);
    if (big) return setError(new Error(`"${big.name}" is larger than ${MAX_MB} MB.`));
    const next = [...files, ...incoming].slice(0, MAX_FILES);
    if (files.length + incoming.length > MAX_FILES) toast(`You can attach up to ${MAX_FILES} screenshots.`, 'error');
    setFiles(next);
  };

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!form.category_id) return setError(new Error('Please choose what kind of problem this is.'));
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      files.forEach((f) => fd.append('screenshots', f));
      const { ticket } = await api.createTicket(fd);
      toast(`Ticket #${ticket.ticket_id} submitted. We'll be in touch soon!`);
      navigate(`/tickets/${ticket.ticket_id}`, { replace: true });
    } catch (err) {
      setError(err);
      setBusy(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (cats.loading) return <Loading />;

  return (
    <>
      <PageHeader title="Submit a ticket" subtitle="Tell us what's wrong. The more detail you give, the faster we can help." />
      <form className="create-grid" onSubmit={submit}>
        <div className="card form">
          <ErrorBox error={error || cats.error} />

          <fieldset className="field">
            <legend>What kind of problem is it? <span className="req">*</span></legend>
            <div className="cat-grid">
              {cats.data?.categories.map((c) => (
                <label key={c.category_id} className={`cat-tile ${String(form.category_id) === String(c.category_id) ? 'selected' : ''}`}>
                  <input type="radio" name="category" value={c.category_id}
                    checked={String(form.category_id) === String(c.category_id)} onChange={set('category_id')} />
                  <CategoryIcon name={c.category_name} size={24} />
                  <span>{c.category_name}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="title">Short summary <span className="req">*</span></label>
            <input id="title" required minLength={5} maxLength={150} value={form.title} onChange={set('title')}
              placeholder="e.g. Laptop won't connect to campus Wi-Fi" />
          </div>

          <div className="field">
            <label htmlFor="description">Describe the problem <span className="req">*</span></label>
            <textarea id="description" required minLength={10} maxLength={5000} rows={6} value={form.description} onChange={set('description')}
              placeholder="What happened? What were you trying to do? Did you see an error message? What have you already tried?" />
            <small className="hint">{form.description.length}/5000</small>
          </div>

          <div className="field">
            <label htmlFor="location">Where are you? <span className="optional">(optional)</span></label>
            <input id="location" maxLength={120} value={form.location} onChange={set('location')} placeholder="Building and room, e.g. Library, 2nd floor" />
          </div>

          <fieldset className="field">
            <legend>How much is this affecting you?</legend>
            <div className="priority-grid">
              {PRIORITIES.map((p) => (
                <label key={p} className={`priority-opt p-${p.toLowerCase()} ${form.priority === p ? 'selected' : ''}`}>
                  <input type="radio" name="priority" value={p} checked={form.priority === p} onChange={set('priority')} />
                  <strong>{p}</strong>
                  <small>{PRIORITY_HELP[p]}</small>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <span className="label">Screenshots or photos <span className="optional">(optional, up to {MAX_FILES})</span></span>
            <div
              className="dropzone"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}
            >
              {files.length > 0 && (
                <div className="thumbs">
                  {files.map((f, i) => (
                    <figure key={i} className="thumb">
                      <img src={previews[i]} alt={f.name} />
                      <figcaption>{formatBytes(f.size)}</figcaption>
                      <button type="button" className="thumb-remove" aria-label={`Remove ${f.name}`}
                        onClick={() => setFiles(files.filter((_, j) => j !== i))}><X size={14} /></button>
                    </figure>
                  ))}
                </div>
              )}
              {files.length < MAX_FILES && (
                <button type="button" className="btn btn-ghost" onClick={() => fileInput.current.click()}>
                  <ImagePlus size={18} /> Add a screenshot or photo
                </button>
              )}
              <small className="hint">PNG, JPG, GIF, WEBP or HEIC, up to {MAX_MB} MB each. A photo of an error message helps a lot.</small>
              <input ref={fileInput} type="file" accept="image/*" multiple hidden
                onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
            </div>
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)}>Cancel</button>
            <button className="btn btn-primary btn-lg" disabled={busy}>
              {busy ? <LoaderCircle className="spin" size={18} /> : <Send size={18} />} Submit ticket
            </button>
          </div>
        </div>

        <div className="create-side">
          <Suggestions text={form.title} categoryId={form.category_id} />
          <div className="card tips">
            <h3>Tips for a faster fix</h3>
            <ul>
              <li>Include the exact error message.</li>
              <li>Say what device you're using (Windows, Mac, iPhone, Android).</li>
              <li>Tell us what you already tried.</li>
              <li>Choose <strong>Urgent</strong> only if a class or many people are affected.</li>
            </ul>
          </div>
        </div>
      </form>
    </>
  );
}
