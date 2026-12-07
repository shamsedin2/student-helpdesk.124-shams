// A list of tickets: a table-like layout on wide screens, stacked cards on phones.
import { Link } from 'react-router-dom';
import { MessageSquare, ChevronRight, UserRound, MapPin } from 'lucide-react';
import { CategoryIcon, PriorityBadge, StatusBadge } from './ui';
import { timeAgo } from '../utils/format';

export default function TicketList({ tickets, showStudent = false, showTech = false, compact = false }) {
  return (
    <ul className={`ticket-list ${compact ? 'compact' : ''}`}>
      {tickets.map((t) => (
        <li key={t.ticket_id}>
          <Link to={`/tickets/${t.ticket_id}`} className={`ticket-row ${t.priority === 'Urgent' && !['Resolved', 'Closed'].includes(t.status) ? 'is-urgent' : ''}`}>
            <span className="ticket-cat" title={t.category_name}>
              <CategoryIcon name={t.category_name} size={20} />
            </span>
            <span className="ticket-main">
              <span className="ticket-title">
                <span className="ticket-id">#{t.ticket_id}</span> {t.title}
              </span>
              <span className="ticket-meta">
                <span>{t.category_name}</span>
                {showStudent && t.student_name && <span><UserRound size={13} /> {t.student_name}</span>}
                {t.location && !compact && <span className="hide-sm"><MapPin size={13} /> {t.location}</span>}
                <span>Updated {timeAgo(t.updated_at)}</span>
                {t.comment_count > 0 && <span><MessageSquare size={13} /> {t.comment_count}</span>}
              </span>
            </span>
            <span className="ticket-badges">
              <StatusBadge status={t.status} />
              <PriorityBadge priority={t.priority} />
              {showTech && (
                <span className={`assignee ${t.technician_name ? '' : 'unassigned'}`}>
                  {t.technician_name || 'Unassigned'}
                </span>
              )}
            </span>
            <ChevronRight className="ticket-chevron" size={18} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
