import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LoaderCircle, ShieldCheck, Clock, MessageSquare } from 'lucide-react';
import { useAuth } from '../auth';
import { Logo } from '../components/Layout';
import { ErrorBox } from '../components/ui';

function AuthShell({ children }) {
  return (
    <div className="auth-page">
      <section className="auth-hero">
        <Logo light />
        <div className="auth-hero-text">
          <h1>Tech trouble? <span>We've got you.</span></h1>
          <p>Report a problem in a minute and follow it until it's fixed. No more lost emails or waiting in line.</p>
          <ul className="auth-points">
            <li><ShieldCheck size={20} /> Every request is saved and tracked</li>
            <li><Clock size={20} /> See the status of your ticket any time</li>
            <li><MessageSquare size={20} /> Talk directly with the IT technician</li>
          </ul>
        </div>
      </section>
      <section className="auth-panel">
        <div className="auth-mobile-logo"><Logo /></div>
        <div className="auth-card">{children}</div>
      </section>
    </div>
  );
}

function PasswordInput({ id, value, onChange, autoComplete, placeholder }) {
  const [show, setShow] = useState(false);
  return (
    <div className="input-with-btn">
      <input
        id={id} type={show ? 'text' : 'password'} value={value} onChange={onChange}
        autoComplete={autoComplete} placeholder={placeholder} required
      />
      <button type="button" className="input-btn" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(form.email.trim(), form.password);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <h2>Welcome back</h2>
      <p className="muted">Log in to submit or check on a support ticket.</p>
      <form onSubmit={submit} className="form">
        <ErrorBox error={error} />
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" inputMode="email" autoComplete="email" required
            value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@university.edu" />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <PasswordInput id="password" value={form.password} autoComplete="current-password"
            onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </div>
        <button className="btn btn-primary btn-block btn-lg" disabled={busy}>
          {busy && <LoaderCircle className="spin" size={18} />} Log in
        </button>
      </form>
      <p className="auth-switch">New here? <Link to="/register">Create a student account</Link></p>
      <p className="auth-foot muted">IT staff use this same page. You'll be taken to the staff dashboard automatically.</p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const pwOk = form.password.length >= 8 && /[A-Za-z]/.test(form.password) && /\d/.test(form.password);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!pwOk) return setError(new Error('Password must be at least 8 characters with a letter and a number.'));
    if (form.password !== form.confirm) return setError(new Error('The two passwords do not match.'));
    setBusy(true);
    try {
      await register({ name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), password: form.password });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <h2>Create your account</h2>
      <p className="muted">For students. It takes less than a minute.</p>
      <form onSubmit={submit} className="form">
        <ErrorBox error={error} />
        <div className="field">
          <label htmlFor="name">Full name</label>
          <input id="name" autoComplete="name" required minLength={2} maxLength={100} value={form.name} onChange={set('name')} />
        </div>
        <div className="field">
          <label htmlFor="email">School email</label>
          <input id="email" type="email" inputMode="email" autoComplete="email" required value={form.email} onChange={set('email')} placeholder="you@university.edu" />
        </div>
        <div className="field">
          <label htmlFor="phone">Phone <span className="optional">(optional)</span></label>
          <input id="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={30} value={form.phone} onChange={set('phone')} />
          <small className="hint">Helpful if a technician needs to reach you quickly.</small>
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <PasswordInput id="password" value={form.password} onChange={set('password')} autoComplete="new-password" />
          <small className={`hint ${form.password && !pwOk ? 'hint-warn' : ''}`}>At least 8 characters, with a letter and a number.</small>
        </div>
        <div className="field">
          <label htmlFor="confirm">Confirm password</label>
          <PasswordInput id="confirm" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" />
        </div>
        <button className="btn btn-primary btn-block btn-lg" disabled={busy}>
          {busy && <LoaderCircle className="spin" size={18} />} Create account
        </button>
      </form>
      <p className="auth-switch">Already have an account? <Link to="/login">Log in</Link></p>
    </AuthShell>
  );
}
