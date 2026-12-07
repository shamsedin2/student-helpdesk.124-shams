// Knowledge base (stretch goal): searchable articles with common fixes.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Search, X, BookPlus, Pencil, Trash2, Eye, TicketPlus, LoaderCircle, BookOpen, ChevronRight } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { CategoryIcon, EmptyState, ErrorBox, Loading, Markdown, PageHeader, useAsync, useConfirm, useToast } from '../components/ui';
import { formatDate } from '../utils/format';

export function HelpCenter() {
  const { isStaff } = useAuth();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [category, setCategory] = useState('');
  useEffect(() => { const t = setTimeout(() => setDebounced(search.trim()), 300); return () => clearTimeout(t); }, [search]);

  const cats = useAsync(() => api.categories(), []);
  const { data, error, loading, reload } = useAsync(() => api.articles({ search: debounced, category }), [debounced, category]);

  return (
    <>
      <section className="kb-hero">
        <h1>How can we help?</h1>
        <p>Search our guides for quick fixes to common problems.</p>
        <div className="search-box search-lg">
          <Search size={20} />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="e.g. wifi, password, printer" aria-label="Search help articles" />
          {search && <button className="icon-btn" onClick={() => setSearch('')} aria-label="Clear"><X size={18} /></button>}
        </div>
      </section>

      <div className="chips" role="radiogroup" aria-label="Category">
        <button role="radio" aria-checked={!category} className={`chip ${!category ? 'active' : ''}`} onClick={() => setCategory('')}>All</button>
        {cats.data?.categories.map((c) => (
          <button key={c.category_id} role="radio" aria-checked={String(category) === String(c.category_id)}
            className={`chip ${String(category) === String(c.category_id) ? 'active' : ''}`} onClick={() => setCategory(c.category_id)}>
            <CategoryIcon name={c.category_name} size={15} /> {c.category_name}
          </button>
        ))}
      </div>

      {isStaff && (
        <div className="right-actions"><Link to="/help/new" className="btn btn-primary"><BookPlus size={18} /> New article</Link></div>
      )}

      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : data && (
        data.articles.length ? (
          <div className="kb-grid">
            {data.articles.map((a) => (
              <Link key={a.article_id} to={`/help/${a.article_id}`} className="card kb-card">
                <span className="kb-cat"><CategoryIcon name={a.category_name} size={16} /> {a.category_name || 'General'}</span>
                <h3>{a.title}</h3>
                <p className="muted">{a.summary}</p>
                <span className="kb-foot muted small"><Eye size={14} /> {a.views} views <ChevronRight size={16} className="push-right" /></span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="card">
            <EmptyState icon={BookOpen} title="No articles found" text="Try another word, or submit a ticket and a technician will help you."
              action={<Link to="/tickets/new" className="btn btn-primary"><TicketPlus size={18} /> Submit a ticket</Link>} />
          </div>
        )
      )}
    </>
  );
}

export function ArticlePage() {
  const { id } = useParams();
  const { isStaff } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { data, error, loading } = useAsync(() => api.article(id), [id]);

  if (loading) return <Loading />;
  if (error) return <><PageHeader title="Article" back={{ to: '/help', label: 'Help Center' }} /><ErrorBox error={error} /></>;
  const a = data.article;

  const remove = async () => {
    const ok = await confirm({ title: 'Delete this article?', message: `"${a.title}" will be removed for everyone.`, confirmText: 'Delete', danger: true });
    if (!ok) return;
    try { await api.deleteArticle(a.article_id); toast('Article deleted.'); navigate('/help', { replace: true }); }
    catch (err) { toast(err.message, 'error'); }
  };

  return (
    <>
      <PageHeader
        back={{ to: '/help', label: 'Help Center' }}
        title={a.title}
        subtitle={<span className="header-badges"><span className="kb-cat"><CategoryIcon name={a.category_name} size={15} /> {a.category_name || 'General'}</span> <span className="muted">Updated {formatDate(a.updated_at)}</span></span>}
        actions={isStaff && <>
          <Link to={`/help/${a.article_id}/edit`} className="btn btn-ghost"><Pencil size={16} /> Edit</Link>
          <button className="btn btn-danger-ghost" onClick={remove}><Trash2 size={16} /> Delete</button>
        </>}
      />
      <article className="card article">
        <p className="lead">{a.summary}</p>
        <Markdown text={a.body} />
      </article>
      <div className="card still-need">
        <div>
          <strong>Still need help?</strong>
          <p className="muted">Submit a ticket and a technician will get back to you.</p>
        </div>
        <Link to="/tickets/new" className="btn btn-primary"><TicketPlus size={18} /> Submit a ticket</Link>
      </div>
    </>
  );
}

export function ArticleEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const cats = useAsync(() => api.categories(), []);
  const existing = useAsync(() => (id ? api.article(id) : Promise.resolve(null)), [id]);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    if (existing.loading) return;
    const a = existing.data?.article;
    setForm(a ? { title: a.title, summary: a.summary, body: a.body, category_id: a.category_id || '' } : { title: '', summary: '', body: '', category_id: '' });
  }, [existing.loading, existing.data]);

  if (!form) return <Loading />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const payload = { ...form, category_id: form.category_id ? Number(form.category_id) : null };
      const d = id ? await api.updateArticle(id, payload) : await api.createArticle(payload);
      toast(id ? 'Article updated.' : 'Article published.');
      navigate(`/help/${d.article_id}`, { replace: true });
    } catch (err) { setError(err); setBusy(false); }
  };

  return (
    <>
      <PageHeader title={id ? 'Edit article' : 'New article'} back={{ to: id ? `/help/${id}` : '/help', label: 'Back' }} />
      <form className="card form" onSubmit={save}>
        <ErrorBox error={error || existing.error} />
        <div className="field">
          <label htmlFor="a-title">Title</label>
          <input id="a-title" value={form.title} onChange={set('title')} required minLength={5} maxLength={150} />
        </div>
        <div className="field">
          <label htmlFor="a-cat">Category</label>
          <select id="a-cat" value={form.category_id} onChange={set('category_id')}>
            <option value="">General</option>
            {cats.data?.categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="a-sum">Short summary</label>
          <input id="a-sum" value={form.summary} onChange={set('summary')} required minLength={10} maxLength={300} />
        </div>
        <div className="field">
          <div className="label-row">
            <label htmlFor="a-body">Article</label>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPreview(!preview)}>{preview ? 'Edit' : 'Preview'}</button>
          </div>
          {preview ? <div className="preview-box"><Markdown text={form.body} /></div> : (
            <textarea id="a-body" rows={16} value={form.body} onChange={set('body')} required minLength={20} maxLength={20000} className="mono" />
          )}
          <small className="hint">Formatting: start a line with <code>## </code> for a heading, <code>- </code> for bullets, <code>1. </code> for steps, and wrap words in <code>**bold**</code>.</small>
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy && <LoaderCircle className="spin" size={16} />} {id ? 'Save changes' : 'Publish'}</button>
        </div>
      </form>
    </>
  );
}
