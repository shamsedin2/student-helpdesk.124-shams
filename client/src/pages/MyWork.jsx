// Technician Dashboard: the tickets assigned to me.
import { Link } from 'react-router-dom';
import { Inbox } from 'lucide-react';
import { api } from '../api';
import { EmptyState, ErrorBox, Loading, PageHeader, useAsync } from '../components/ui';
import TicketList from '../components/TicketList';
import { TicketBrowser } from './TicketsPage';

export default function MyWork() {
  const queue = useAsync(() => api.tickets({ assigned: 'unassigned', status: 'active', sort: 'priority', limit: 5 }), []);

  return (
    <>
      <PageHeader title="My Work" subtitle="Tickets assigned to you. Most urgent first." />
      <TicketBrowser fixed={{ assigned: 'me' }} showAssigneeFilter={false} />

      <section className="card" style={{ marginTop: 24 }}>
        <div className="card-head">
          <h2>Unassigned queue</h2>
          <Link to="/tickets?status=active&assigned=unassigned" className="link">See all</Link>
        </div>
        <p className="muted small">Pick one up: open a ticket and press "Assign to me".</p>
        <ErrorBox error={queue.error} onRetry={queue.reload} />
        {queue.loading && !queue.data ? <Loading /> : queue.data && (
          queue.data.tickets.length
            ? <TicketList tickets={queue.data.tickets} showStudent compact />
            : <EmptyState icon={Inbox} title="Queue is empty" text="Every open ticket has a technician." />
        )}
      </section>
    </>
  );
}
