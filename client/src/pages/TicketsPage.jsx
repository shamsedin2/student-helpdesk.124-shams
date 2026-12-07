// "My Tickets" for students and "All Tickets" for IT staff: search, filter, sort and page through tickets.
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, TicketPlus, Inbox, X, SlidersHorizontal } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { EmptyState, ErrorBox, Loading, PageHeader, Pagination, useAsync } from '../components/ui';
import TicketList from '../components/TicketList';
import { PRIORITIES, STATUSES } from '../utils/format';

const LIMIT = 15;

export function TicketBrowser({ fixed = {}, showAssigneeFilter = true }) {
  const { isStaff } = useAuth();
  const [params, setParams] = useSearchParams();
  const [searchText, setSearchText] = useState(params.get('search') || '');
  const [showFilters, setShowFilters] = useState(false);

  const filters = {
    search: params.get('search') || '',
    status: params.get('status') || '',
    priority: params.get('priority') || '',
    category: params.get('category') || '',
    assigned: params.get('assigned') || '',
    sort: params.get('sort') || (isStaff ? 'priority' : 'updated'),
    page: Number(params.get('page')) || 1,
  };

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries({ ...changes, page: changes.page || '' }).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  // Search as you type (after a short pause).
  useEffect(() => {
    const t = setTimeout(() => { if (searchText !== filters.search) update({ search: searchText.trim() }); }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  const cats = useAsync(() => api.categories(), []);
  const techs = useAsync(() => (isStaff ? api.technicians() : Promise.resolve(null)), [isStaff]);
  const query = { ...filters, ...fixed, limit: LIMIT };
  const { data, error, loading, reload } = useAsync(() => api.tickets(query), [JSON.stringify(query)]);

  const activeCount = ['status', 'priority', 'category', 'assigned'].filter((k) => filters[k]).length;

  return (
    <>
      <div className="toolbar card">
        <div className="search-box">
          <Search size={18} />
          <input
            type="search" value={searchText} onChange={(e) => setSearchText(e.target.value)}
            placeholder={isStaff ? 'Search title, student, or #ticket' : 'Search your tickets'}
            aria-label="Search tickets"
          />
          {searchText && <button className="icon-btn" onClick={() => setSearchText('')} aria-label="Clear search"><X size={16} /></button>}
        </div>
        <button className="btn btn-ghost filter-toggle" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters}>
          <SlidersHorizontal size={18} /> Filters {activeCount > 0 && <span className="count-pill">{activeCount}</span>}
        </button>
        <div className={`filters ${showFilters ? 'open' : ''}`}>
          <select value={filters.status} onChange={(e) => update({ status: e.target.value })} aria-label="Status">
            <option value="">All statuses</option>
            <option value="active">Active (not resolved)</option>
            <option value="done">Resolved or closed</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={filters.priority} onChange={(e) => update({ priority: e.target.value })} aria-label="Priority">
            <option value="">All priorities</option>
            <option value="high+">High + Urgent</option>
            {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select value={filters.category} onChange={(e) => update({ category: e.target.value })} aria-label="Category">
            <option value="">All categories</option>
            {cats.data?.categories.map((c) => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
          </select>
          {isStaff && showAssigneeFilter && (
            <select value={filters.assigned} onChange={(e) => update({ assigned: e.target.value })} aria-label="Assigned to">
              <option value="">Anyone assigned</option>
              <option value="unassigned">Unassigned</option>
              <option value="me">Assigned to me</option>
              {techs.data?.technicians.map((t) => <option key={t.user_id} value={t.user_id}>{t.name}</option>)}
            </select>
          )}
          <select value={filters.sort} onChange={(e) => update({ sort: e.target.value })} aria-label="Sort by">
            <option value="priority">Sort: Most urgent first</option>
            <option value="updated">Sort: Recently updated</option>
            <option value="newest">Sort: Newest</option>
            <option value="oldest">Sort: Oldest</option>
          </select>
          {activeCount > 0 && (
            <button className="btn btn-ghost btn-sm" onClick={() => update({ status: '', priority: '', category: '', assigned: '' })}>
              Clear filters
            </button>
          )}
        </div>
      </div>

      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : data && (
        <section className="card card-flush">
          <div className="list-count muted">{data.total} ticket{data.total === 1 ? '' : 's'}{loading ? ' · updating…' : ''}</div>
          {data.tickets.length ? (
            <TicketList tickets={data.tickets} showStudent={isStaff} showTech={isStaff} />
          ) : (
            <EmptyState
              icon={Inbox}
              title={filters.search || activeCount ? 'No tickets match' : 'No tickets yet'}
              text={filters.search || activeCount ? 'Try a different search or clear the filters.' : isStaff ? 'New tickets will appear here.' : 'Submit a ticket when you need help.'}
              action={!isStaff && !filters.search && !activeCount && <Link to="/tickets/new" className="btn btn-primary">Submit a ticket</Link>}
            />
          )}
          <Pagination page={data.page} total={data.total} limit={LIMIT} onChange={(page) => update({ page: String(page) })} />
        </section>
      )}
    </>
  );
}

export default function TicketsPage() {
  const { isStaff } = useAuth();
  return (
    <>
      <PageHeader
        title={isStaff ? 'All Tickets' : 'My Tickets'}
        subtitle={isStaff ? 'Search, filter, and open any ticket.' : 'Everything you have asked IT for help with.'}
        actions={!isStaff && <Link to="/tickets/new" className="btn btn-primary"><TicketPlus size={18} /> New ticket</Link>}
      />
      <TicketBrowser />
    </>
  );
}
