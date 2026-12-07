import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, TicketPlus, Inbox, BookOpen, UserRound, LogOut, Menu, X,
  ChartColumn, Users, Briefcase, Ticket,
} from 'lucide-react';
import { useAuth } from '../auth';
import { Avatar } from './ui';
import { ROLE_LABEL } from '../utils/format';

export function Logo({ light = false }) {
  return (
    <span className={`logo ${light ? 'logo-light' : ''}`}>
      <img src="/icon.svg" alt="" width="34" height="34" />
      <span className="logo-text">
        <strong>Campus IT</strong>
        <small>Help Desk</small>
      </span>
    </span>
  );
}

function navFor(user) {
  if (user.role === 'student') {
    return [
      { to: '/dashboard', label: 'Dashboard', short: 'Home', icon: LayoutDashboard },
      { to: '/tickets/new', label: 'New Ticket', short: 'New', icon: TicketPlus },
      { to: '/tickets', label: 'My Tickets', short: 'Tickets', icon: Inbox, end: true },
      { to: '/help', label: 'Help Center', short: 'Help', icon: BookOpen },
      { to: '/profile', label: 'Profile', short: 'Profile', icon: UserRound },
    ];
  }
  const items = [
    { to: '/staff', label: 'IT Dashboard', short: 'Home', icon: LayoutDashboard, end: true },
    { to: '/staff/my-work', label: 'My Work', short: 'My Work', icon: Briefcase },
    { to: '/tickets', label: 'All Tickets', short: 'Tickets', icon: Ticket, end: true },
    { to: '/staff/reports', label: 'Reports', short: 'Reports', icon: ChartColumn },
    { to: '/help', label: 'Help Center', short: 'Help', icon: BookOpen },
  ];
  if (user.role === 'admin') items.push({ to: '/staff/users', label: 'Manage Users', short: 'Users', icon: Users });
  items.push({ to: '/profile', label: 'Profile', short: 'Profile', icon: UserRound });
  return items;
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawer, setDrawer] = useState(false);
  const items = navFor(user);
  const tabs = items.slice(0, 4);

  useEffect(() => { setDrawer(false); window.scrollTo(0, 0); }, [location.pathname]);
  useEffect(() => {
    document.body.classList.toggle('no-scroll', drawer);
    return () => document.body.classList.remove('no-scroll');
  }, [drawer]);

  const doLogout = () => { logout(); navigate('/login'); };

  const navList = (
    <nav className="side-nav" aria-label="Main">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className="side-link">
          <Icon size={19} /> <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );

  const userBox = (
    <div className="side-user">
      <Avatar name={user.name} size={38} tone="gold" />
      <div className="side-user-text">
        <strong>{user.name}</strong>
        <small>{ROLE_LABEL[user.role]}</small>
      </div>
      <button className="icon-btn icon-btn-light" onClick={doLogout} aria-label="Log out" title="Log out">
        <LogOut size={18} />
      </button>
    </div>
  );

  return (
    <div className="shell">
      <a href="#main" className="skip-link">Skip to content</a>

      {/* Desktop / tablet sidebar */}
      <aside className="sidebar">
        <Link to="/" className="sidebar-brand"><Logo light /></Link>
        {navList}
        {userBox}
      </aside>

      {/* Phone top bar */}
      <header className="topbar">
        <Link to="/" aria-label="Home"><Logo light /></Link>
        <button className="icon-btn icon-btn-light" onClick={() => setDrawer(true)} aria-label="Open menu">
          <Menu size={24} />
        </button>
      </header>

      {/* Phone slide-out menu */}
      {drawer && (
        <div className="drawer-backdrop" onClick={() => setDrawer(false)}>
          <aside className="drawer" onClick={(e) => e.stopPropagation()} aria-label="Menu">
            <div className="drawer-head">
              <Logo light />
              <button className="icon-btn icon-btn-light" onClick={() => setDrawer(false)} aria-label="Close menu">
                <X size={24} />
              </button>
            </div>
            {navList}
            {userBox}
          </aside>
        </div>
      )}

      <main id="main" className="main">
        <div className="container">
          <Outlet />
        </div>
      </main>

      {/* Phone bottom tabs */}
      <nav className="tabbar" aria-label="Quick navigation">
        {tabs.map(({ to, short, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className="tab">
            <Icon size={22} />
            <span>{short}</span>
          </NavLink>
        ))}
        <button className="tab" onClick={() => setDrawer(true)}>
          <Menu size={22} />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
