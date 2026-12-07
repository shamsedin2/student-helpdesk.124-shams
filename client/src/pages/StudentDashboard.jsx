import { Link } from 'react-router-dom';
import { TicketPlus, CircleDot, LoaderCircle, CircleCheck, MessageSquare, Inbox, BookOpen, ChevronRight } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { ErrorBox, EmptyState, Loading, StatCard, useAsync, CategoryIcon } from '../components/ui';
import TicketList from '../components/TicketList';
import { greeting } from '../utils/format';

export default function StudentDashboard() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useAsync(() => Promise.all([api.mySummary(), api.articles({ limit: 4 })]), []);
  const [summary, kb] = data || [];
  const c = summary?.counts;

  return (
    <>
      <section className="hero-banner">
        <div>
          <p className="hero-eyebrow">{greeting()},</p>
          <h1>{user.name.split(' ')[0]} 👋</h1>
          <p className="hero-sub">Having a tech problem? Tell us about it and we'll take it from there.</p>
        </div>
        <Link to="/tickets/new" className="btn btn-gold btn-lg"><TicketPlus size={20} /> Submit a ticket</Link>
      </section>

      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : c && (
        <>
          {c.waiting > 0 && (
            <Link to="/tickets?status=Waiting%20for%20Student" className="alert alert-warn alert-link">
              <MessageSquare size={18} />
              <span><strong>IT is waiting for your reply</strong> on {c.waiting} ticket{c.waiting > 1 ? 's' : ''}. Tap to respond.</span>
              <ChevronRight size={18} />
            </Link>
          )}
          {c.awaiting_confirmation > 0 && (
            <Link to="/tickets?status=Resolved" className="alert alert-success alert-link">
              <CircleCheck size={18} />
              <span><strong>{c.awaiting_confirmation} ticket{c.awaiting_confirmation > 1 ? 's were' : ' was'} marked fixed.</strong> Please confirm so we can close {c.awaiting_confirmation > 1 ? 'them' : 'it'}.</span>
              <ChevronRight size={18} />
            </Link>
          )}

          <div className="stats-grid">
            <StatCard label="Open tickets" value={c.open} icon={CircleDot} tone="blue" to="/tickets?status=Open" hint="Waiting for a technician" />
            <StatCard label="Being worked on" value={c.in_progress + c.waiting} icon={LoaderCircle} tone="purple" to="/tickets?status=active" hint="In progress or waiting on you" />
            <StatCard label="Recently resolved" value={c.recently_resolved} icon={CircleCheck} tone="green" to="/tickets?status=done" hint="In the last 30 days" />
          </div>

          <div className="two-col">
            <section className="card">
              <div className="card-head">
                <h2>Recent requests</h2>
                {summary.recent.length > 0 && <Link to="/tickets" className="link">View all</Link>}
              </div>
              {summary.recent.length ? (
                <TicketList tickets={summary.recent} compact />
              ) : (
                <EmptyState icon={Inbox} title="No tickets yet" text="When you submit a ticket, it will show up here so you can follow it."
                  action={<Link to="/tickets/new" className="btn btn-primary">Submit your first ticket</Link>} />
              )}
            </section>

            <section className="card">
              <div className="card-head">
                <h2>Quick fixes</h2>
                <Link to="/help" className="link">Help Center</Link>
              </div>
              <p className="muted small">Many problems can be solved in a few minutes. Try these first.</p>
              <ul className="kb-mini">
                {kb?.articles.map((a) => (
                  <li key={a.article_id}>
                    <Link to={`/help/${a.article_id}`}>
                      <span className="kb-mini-icon"><CategoryIcon name={a.category_name} size={18} /></span>
                      <span>{a.title}</span>
                      <ChevronRight size={16} className="muted" />
                    </Link>
                  </li>
                ))}
              </ul>
              <Link to="/help" className="btn btn-ghost btn-block"><BookOpen size={18} /> Browse all articles</Link>
            </section>
          </div>
        </>
      )}
    </>
  );
}
