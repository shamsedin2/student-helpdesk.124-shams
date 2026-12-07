import { Link } from 'react-router-dom';
import { Inbox, Flame, UserX, LoaderCircle, CircleCheck, MessageSquare, Briefcase, ChevronRight } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { CategoryIcon, EmptyState, ErrorBox, Loading, PageHeader, PriorityBadge, StatCard, StatusBadge, useAsync } from '../components/ui';
import { greeting, timeAgo } from '../utils/format';

export default function StaffDashboard() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useAsync(() => api.summary(), []);

  if (loading && !data) return <Loading />;
  const c = data?.counts;
  const maxCat = Math.max(1, ...(data?.byCategory || []).map((x) => x.total));

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${user.name.split(' ')[0]}`}
        subtitle="Here's what's happening at the help desk right now."
        actions={<Link to="/staff/my-work" className="btn btn-gold"><Briefcase size={18} /> My work ({c?.mine ?? 0})</Link>}
      />
      <ErrorBox error={error} onRetry={reload} />
      {c && (
        <>
          <div className="stats-grid stats-grid-6">
            <StatCard label="Open tickets" value={c.open_total} icon={Inbox} tone="blue" to="/tickets?status=active" />
            <StatCard label="High & urgent" value={c.high_priority} icon={Flame} tone="red" to="/tickets?status=active&priority=high%2B"
              hint={c.urgent ? `${c.urgent} urgent` : 'None urgent'} />
            <StatCard label="Need assignment" value={c.unassigned} icon={UserX} tone="gold" to="/tickets?status=active&assigned=unassigned" />
            <StatCard label="In progress" value={c.in_progress} icon={LoaderCircle} tone="purple" to="/tickets?status=In%20Progress" />
            <StatCard label="Waiting on student" value={c.waiting} icon={MessageSquare} tone="amber" to="/tickets?status=Waiting%20for%20Student" />
            <StatCard label="Resolved" value={c.resolved} icon={CircleCheck} tone="green" to="/tickets?status=Resolved" hint={`${c.resolved_week} fixed this week`} />
          </div>

          <div className="two-col two-col-wide">
            <section className="card">
              <div className="card-head">
                <h2>Needs attention</h2>
                <Link to="/tickets?status=active&sort=priority" className="link">View queue</Link>
              </div>
              <p className="muted small">Urgent and high-priority tickets, plus anything nobody has picked up yet.</p>
              {data.needsAttention.length ? (
                <ul className="attention-list">
                  {data.needsAttention.map((t) => (
                    <li key={t.ticket_id}>
                      <Link to={`/tickets/${t.ticket_id}`} className={t.priority === 'Urgent' ? 'is-urgent' : ''}>
                        <span className="ticket-cat"><CategoryIcon name={t.category_name} /></span>
                        <span className="attention-main">
                          <strong>#{t.ticket_id} {t.title}</strong>
                          <small className="muted">{t.student_name} · {timeAgo(t.created_at)} · {t.technician_name || 'Unassigned'}</small>
                        </span>
                        <span className="attention-badges">
                          <PriorityBadge priority={t.priority} />
                          <StatusBadge status={t.status} />
                        </span>
                        <ChevronRight size={16} className="muted" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon={CircleCheck} title="All clear!" text="No urgent or unassigned tickets right now." />
              )}
            </section>

            <section className="card">
              <div className="card-head">
                <h2>Tickets by category</h2>
                <Link to="/staff/reports" className="link">Reports</Link>
              </div>
              <ul className="cat-bars">
                {data.byCategory.map((cat) => (
                  <li key={cat.name}>
                    <div className="cat-bars-label">
                      <span><CategoryIcon name={cat.name} size={16} /> {cat.name}</span>
                      <span className="muted small"><strong className="text">{cat.total}</strong> total · {cat.active} active</span>
                    </div>
                    <div className="bar-track" aria-hidden="true">
                      <div className="bar-fill" style={{ width: `${(cat.total / maxCat) * 100}%` }} />
                      <div className="bar-fill bar-active" style={{ width: `${(cat.active / maxCat) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
              <div className="legend small">
                <span><i className="sw sw-total" /> All tickets</span>
                <span><i className="sw sw-active" /> Still active</span>
              </div>
            </section>
          </div>
        </>
      )}
    </>
  );
}
