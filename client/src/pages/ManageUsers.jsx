// Administrators: manage user accounts and roles.
import { useEffect, useState } from 'react';
import { Search, X, UserCheck, UserX } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Avatar, EmptyState, ErrorBox, Loading, PageHeader, RoleBadge, useAsync, useConfirm, useToast } from '../components/ui';
import { ROLE_LABEL, formatDate } from '../utils/format';

export default function ManageUsers() {
  const { user: me } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [role, setRole] = useState('');
  useEffect(() => { const t = setTimeout(() => setDebounced(search.trim()), 300); return () => clearTimeout(t); }, [search]);

  const { data, error, loading, reload } = useAsync(() => api.users({ search: debounced, role }), [debounced, role]);
  const [saving, setSaving] = useState(null);

  const change = async (u, changes, message) => {
    setSaving(u.user_id);
    try {
      await api.updateUser(u.user_id, changes);
      toast(message);
      await reload();
    } catch (err) { toast(err.message, 'error'); }
    setSaving(null);
  };

  const changeRole = async (u, newRole) => {
    const ok = await confirm({
      title: `Make ${u.name} ${newRole === 'admin' ? 'an' : 'a'} ${ROLE_LABEL[newRole]}?`,
      message: newRole === 'student'
        ? 'They will lose access to the IT staff pages. Any open tickets assigned to them will go back to the unassigned queue.'
        : newRole === 'admin'
          ? 'Administrators can manage every user account and delete tickets.'
          : 'Technicians can see and manage all tickets.',
      confirmText: 'Change role',
    });
    if (ok) change(u, { role: newRole }, `${u.name} is now ${newRole === 'admin' ? 'an' : 'a'} ${ROLE_LABEL[newRole]}.`);
  };

  const toggleActive = async (u) => {
    if (u.is_active) {
      const ok = await confirm({
        title: `Deactivate ${u.name}?`,
        message: 'They will be logged out and will not be able to log in. Their tickets stay saved. You can reactivate them later.',
        confirmText: 'Deactivate', danger: true,
      });
      if (!ok) return;
    }
    change(u, { is_active: !u.is_active }, u.is_active ? `${u.name} was deactivated.` : `${u.name} was reactivated.`);
  };

  const counts = (data?.users || []).reduce((acc, u) => ({ ...acc, [u.role]: (acc[u.role] || 0) + 1 }), {});

  return (
    <>
      <PageHeader title="Manage Users" subtitle="Promote students to technicians, manage admins, and deactivate accounts." />

      <div className="toolbar card">
        <div className="search-box">
          <Search size={18} />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or email" aria-label="Search users" />
          {search && <button className="icon-btn" onClick={() => setSearch('')} aria-label="Clear"><X size={16} /></button>}
        </div>
        <div className="segmented segmented-sm" role="radiogroup" aria-label="Role">
          {[['', 'Everyone'], ['student', 'Students'], ['technician', 'Technicians'], ['admin', 'Admins']].map(([v, l]) => (
            <button key={v} role="radio" aria-checked={role === v} className={role === v ? 'active' : ''} onClick={() => setRole(v)}>
              {l}{!role && v && counts[v] ? ` (${counts[v]})` : ''}
            </button>
          ))}
        </div>
      </div>

      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : data && (
        data.users.length === 0 ? <div className="card"><EmptyState title="No users found" text="Try a different search." /></div> : (
          <ul className="user-list">
            {data.users.map((u) => (
              <li key={u.user_id} className={`card user-card ${u.is_active ? '' : 'inactive'}`}>
                <div className="user-id">
                  <Avatar name={u.name} size={42} tone={u.role === 'student' ? 'navy' : 'gold'} />
                  <div>
                    <strong>{u.name} {u.user_id === me.user_id && <span className="muted small">(you)</span>}</strong>
                    <div className="muted small break">{u.email}</div>
                    <div className="user-meta small muted">
                      <RoleBadge role={u.role} />
                      {!u.is_active && <span className="badge badge-off">Deactivated</span>}
                      <span>Joined {formatDate(u.created_at)}</span>
                      <span>{u.ticket_count} ticket{u.ticket_count === 1 ? '' : 's'}</span>
                    </div>
                  </div>
                </div>
                {u.user_id !== me.user_id && (
                  <div className="user-actions">
                    <label className="sr-only" htmlFor={`role-${u.user_id}`}>Role for {u.name}</label>
                    <select id={`role-${u.user_id}`} value={u.role} disabled={saving === u.user_id} onChange={(e) => changeRole(u, e.target.value)}>
                      <option value="student">Student</option>
                      <option value="technician">Technician</option>
                      <option value="admin">Administrator</option>
                    </select>
                    <button className={`btn btn-sm ${u.is_active ? 'btn-danger-ghost' : 'btn-ghost'}`} disabled={saving === u.user_id} onClick={() => toggleActive(u)}>
                      {u.is_active ? <><UserX size={16} /> Deactivate</> : <><UserCheck size={16} /> Reactivate</>}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )
      )}
    </>
  );
}
