import { NavLink, Outlet } from 'react-router-dom';
import {
  ShieldCheck,
  LayoutDashboard,
  Boxes,
  ShoppingCart,
  ArrowLeftRight,
  ClipboardList,
  History,
  Users,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Layout() {
  const { user, logout } = useAuth();
  const isAdmin = user.role === 'admin';
  const roleLabel = isAdmin ? 'Admin' : 'Base Commander';

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/assets', label: 'Assets', icon: Boxes },
    { to: '/purchases', label: 'Purchases', icon: ShoppingCart },
    { to: '/transfers', label: 'Transfers', icon: ArrowLeftRight },
    { to: '/assignments', label: 'Assignments', icon: ClipboardList },
    { to: '/history', label: 'Stock History', icon: History },
  ];

  if (isAdmin) {
    navItems.push({ to: '/admin', label: 'Bases & Users', icon: Users });
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-icon small">
            <ShieldCheck size={20} />
          </div>
          <div>
            <span>MAMS</span>
            <small className="brand-sub">Asset Command</small>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            >
              <Icon size={17} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-user">
          <div className="user-meta">
            <strong>{user.name}</strong>
            <span className={`role-badge ${isAdmin ? 'admin' : 'commander'}`}>
              {roleLabel}
            </span>
          </div>
          <small className="muted">
            {user.base ? `${user.base.name} (${user.base.location})` : 'All Bases (Global)'}
          </small>
          <button type="button" className="btn-logout" onClick={logout}>
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
