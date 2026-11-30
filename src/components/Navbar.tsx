import React from 'react';
import {
  LogOut,
  User as UserIcon,
  Calendar as CalendarIcon,
  Target,
  Settings,
  type LucideIcon
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface NavLinkItemProps {
  to: string;
  icon: LucideIcon;
  label: string;
  isActive: boolean;
}

function NavLinkItem({ to, icon: Icon, label, isActive }: NavLinkItemProps) {
  return (
    <Link
      to={to}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.45rem',
        padding: '0.5rem 0.85rem',
        borderRadius: '8px',
        background: isActive ? 'rgba(59, 89, 152, 0.1)' : 'transparent',
        color: isActive ? 'var(--accent-primary)' : 'var(--text-muted)',
        fontWeight: isActive ? '600' : '500',
        transition: 'all 0.2s ease',
        textDecoration: 'none',
        whiteSpace: 'nowrap'
      }}
    >
      <Icon size={17} />
      {label}
    </Link>
  );
}

interface NavbarProps {
  onLogout: () => void;
}

export default function Navbar({ onLogout }: NavbarProps) {
  const location = useLocation();
  const { user } = useAuth();

  return (
    <nav className="glass navbar">
      <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', textDecoration: 'none' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent-primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
          </svg>
        </div>
        <h1 style={{ fontSize: '1.25rem', fontWeight: '800', margin: 0, color: '#333', letterSpacing: '-0.5px' }}>
          Algo<span style={{ color: 'var(--accent-primary)' }}>Track</span>
        </h1>
      </Link>

      <div className="navbar-links">
        <NavLinkItem to="/calendar" icon={CalendarIcon} label="Calendar" isActive={location.pathname === '/calendar'} />
        <NavLinkItem to="/platform/codeforces" icon={Target} label="Codeforces" isActive={location.pathname === '/platform/codeforces'} />
        <NavLinkItem to="/platform/leetcode" icon={Target} label="LeetCode" isActive={location.pathname === '/platform/leetcode'} />
        <NavLinkItem to="/platform/atcoder" icon={Target} label="AtCoder" isActive={location.pathname === '/platform/atcoder'} />
      </div>

      <div className="navbar-actions">
        <div className="navbar-user" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: 'var(--text-muted)' }}>
          <UserIcon size={17} />
          <span style={{ fontSize: '0.88rem', fontWeight: '500' }}>
            {user?.displayName || user?.email || 'User'}
          </span>
        </div>

        <Link
          to="/profile"
          className="hover-scale"
          title="Edit linked handles"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.4rem 0.75rem',
            background: '#f8f9fa',
            border: '1px solid #dee2e6',
            color: 'var(--text-main)',
            borderRadius: '4px',
            fontWeight: '600',
            fontSize: '0.85rem',
            textDecoration: 'none',
            whiteSpace: 'nowrap'
          }}
        >
          <Settings size={15} />
          Handles
        </Link>

        <button
          onClick={onLogout}
          className="hover-scale"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.4rem 0.8rem',
            background: '#f8f9fa',
            border: '1px solid #dee2e6',
            color: '#dc3545',
            borderRadius: '4px',
            fontWeight: '600',
            fontSize: '0.85rem',
            whiteSpace: 'nowrap'
          }}
        >
          <LogOut size={16} />
          {user?.isDemo ? 'Exit Demo' : 'Sign Out'}
        </button>
      </div>
    </nav>
  );
}
