import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LoaderCircle, LogOut } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Avatar, ErrorBox, PageHeader, RoleBadge, useToast } from '../components/ui';
import { formatDate } from '../utils/format';

export default function Profile() {
  const { user, setUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [err1, setErr1] = useState(null);
  const [err2, setErr2] = useState(null);
  const [busy, setBusy] = useState('');

  const saveProfile = async (e) => {
    e.preventDefault();
    setBusy('profile'); setErr1(null);
    try {
      const d = await api.updateProfile({ name: form.name.trim(), phone: form.phone.trim() });
      setUser(d.user);
      toast('Profile saved.');
    } catch (err) { setErr1(err); }
    setBusy('');
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setErr2(null);
    if (pw.newPassword !== pw.confirm) return setErr2(new Error('The new passwords do not match.'));
    setBusy('pw');
    try {
      await api.changePassword({ currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      toast('Password changed.');
    } catch (err) { setErr2(err); }
    setBusy('');
  };

  return (
    <>
      <PageHeader title="Profile" subtitle="Your account details." />
      <div className="card profile-head">
        <Avatar name={user.name} size={64} tone="gold" />
        <div>
          <h2>{user.name}</h2>
          <div className="muted break">{user.email}</div>
          <div className="user-meta small muted"><RoleBadge role={user.role} /> <span>Member since {formatDate(user.created_at)}</span></div>
        </div>
      </div>

      <div className="two-col">
        <form className="card form" onSubmit={saveProfile}>
          <h2>Contact information</h2>
          <ErrorBox error={err1} />
          <div className="field">
            <label htmlFor="p-name">Full name</label>
            <input id="p-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} maxLength={100} autoComplete="name" />
          </div>
          <div className="field">
            <label htmlFor="p-email">Email</label>
            <input id="p-email" value={user.email} disabled />
            <small className="hint">Contact IT if your email address needs to change.</small>
          </div>
          <div className="field">
            <label htmlFor="p-phone">Phone <span className="optional">(optional)</span></label>
            <input id="p-phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} maxLength={30} autoComplete="tel" />
          </div>
          <button className="btn btn-primary" disabled={busy === 'profile'}>{busy === 'profile' && <LoaderCircle className="spin" size={16} />} Save</button>
        </form>

        <form className="card form" onSubmit={savePassword}>
          <h2>Change password</h2>
          <ErrorBox error={err2} />
          <div className="field">
            <label htmlFor="p-cur">Current password</label>
            <input id="p-cur" type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required autoComplete="current-password" />
          </div>
          <div className="field">
            <label htmlFor="p-new">New password</label>
            <input id="p-new" type="password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required minLength={8} autoComplete="new-password" />
            <small className="hint">At least 8 characters, with a letter and a number.</small>
          </div>
          <div className="field">
            <label htmlFor="p-conf">Confirm new password</label>
            <input id="p-conf" type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required autoComplete="new-password" />
          </div>
          <button className="btn btn-primary" disabled={busy === 'pw'}>{busy === 'pw' && <LoaderCircle className="spin" size={16} />} Change password</button>
        </form>
      </div>

      <button className="btn btn-ghost btn-block logout-mobile" onClick={() => { logout(); navigate('/login'); }}>
        <LogOut size={18} /> Log out
      </button>
    </>
  );
}
