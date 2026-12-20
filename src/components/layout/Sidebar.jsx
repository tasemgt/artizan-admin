// src/components/layout/Sidebar.jsx
// Port of FLC Sidebar — role-based nav trees for Artizan admin roles.
// Roles: super_admin (full platform) | community_admin (community mgmt) | community_security (gate only)

import { Children, useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import axiosClient from '../../api/axiosClient';
import useAuthStore from '../../store/authStore';
import logoUrl from '../../assets/artizan-logo.png';

function Logo() {
  return (
    <NavLink to="/" className="sidebar-logo">
      <img src={logoUrl} alt="Artizan" className="sidebar-logo-img" />
      <span className="sidebar-logo-text">Artizan</span>
    </NavLink>
  );
}

function NavCollapse({ icon, label, children }) {
  // Start open when the current page is one of this group's links.
  const { pathname } = useLocation();
  const [open, setOpen] = useState(() =>
    Children.toArray(children).some(c => c.props?.to && pathname.startsWith(c.props.to)));
  return (
    <li>
      <button className="nav-item-link" onClick={() => setOpen(o => !o)}>
        <span className="material-icons">{icon}</span>
        <span style={{ flex: 1 }}>{label}</span>
        <span className={`material-icons nav-collapse-icon${open ? ' open' : ''}`}>
          keyboard_arrow_down
        </span>
      </button>
      {open && <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>{children}</ul>}
    </li>
  );
}

function SubLink({ to, label }) {
  return (
    <li>
      <NavLink to={to} end className={({ isActive }) => `nav-sub-item${isActive ? ' active' : ''}`}>
        {label}
      </NavLink>
    </li>
  );
}

function NavItem({ to, icon, label }) {
  return (
    <li>
      <NavLink to={to} className={({ isActive }) => `nav-item-link${isActive ? ' active' : ''}`}>
        <span className="material-icons">{icon}</span>
        <span>{label}</span>
      </NavLink>
    </li>
  );
}

// ── Role-based nav trees ──────────────────────────────────────────────

function SuperAdminNav() {
  return (
    <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
      <NavItem to="/admin/dashboard"       icon="dashboard"      label="Dashboard" />
      <NavCollapse icon="people"           label="Users">
        <SubLink to="/admin/users"         label="All Users" />
      </NavCollapse>
      <NavCollapse icon="construction"     label="Artisans">
        <SubLink to="/admin/artisans"      label="All Artisans" />
      </NavCollapse>
      <NavCollapse icon="apartment"        label="Communities">
        <SubLink to="/admin/communities"   label="All Communities" />
        <SubLink to="/admin/communities/new" label="Add Community" />
      </NavCollapse>
      <NavCollapse icon="receipt_long"     label="Service Requests">
        <SubLink to="/admin/requests"      label="All Requests" />
        <SubLink to="/admin/requests/held" label="Held Fees" />
      </NavCollapse>
      <NavCollapse icon="account_balance_wallet" label="Wallets & Fees">
        <SubLink to="/admin/wallets"       label="All Wallets" />
        <SubLink to="/admin/fees"          label="Fee Transactions" />
      </NavCollapse>
      <NavItem to="/admin/xp"              icon="star"           label="XP Management" />
      <NavItem to="/admin/strikes"         icon="warning"        label="Cancellation Strikes" />
      <NavItem to="/admin/categories"      icon="grid_view"      label="Categories" />
      <NavItem to="/admin/notifications"   icon="notifications"  label="Notifications" />
      <NavItem to="/admin/settings"        icon="settings"       label="Platform Settings" />
    </ul>
  );
}

function CommunityAdminNav() {
  return (
    <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
      <NavItem to="/community/gate-verify"  icon="verified_user"   label="Gate Verify" />
      <NavItem to="/community/artisans"     icon="construction"    label="Artisan Network" />
      <NavItem to="/community/jobs"         icon="receipt_long"    label="Job Activity" />
      <NavItem to="/community/points"       icon="star"            label="Points Ledger" />
      <NavItem to="/community/profile"      icon="apartment"       label="Community Profile" />
    </ul>
  );
}

function CommunitySecurityNav() {
  return (
    <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
      <NavItem to="/community/gate-verify" icon="verified_user" label="Gate Verify" />
    </ul>
  );
}

// ── Sidebar component ─────────────────────────────────────────────────
export default function Sidebar() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  // Community staff: the estate's name under theirs. Login stores it; older
  // sessions (from before it did) look it up.
  const staff = user?.role === 'community_admin' || user?.role === 'community_security';
  const { data: mine } = useQuery({
    queryKey: ['community-mine'],
    queryFn: async () => (await axiosClient.get('/communities/mine')).data.data,
    enabled: staff && !user?.community?.name,
    staleTime: 5 * 60 * 1000,
  });
  const communityName = user?.community?.name ?? mine?.community?.name;

  if (!user) return null;

  const initials = `${user.name?.[0] ?? user.email?.[0] ?? 'A'}`.toUpperCase();

  const handleLogout = () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setTimeout(() => {
      logout();
      navigate('/login');
    }, 1000);
  };

  return (
    <div className="sidebar">
      <Logo />

      <div className="sidebar-user">
        <div className="sidebar-user-avatar">{initials}</div>
        <div>
          <div className="sidebar-user-name">{user.name ?? user.email}</div>
          {staff && communityName && (
            <div className="sidebar-user-community" title={communityName}>{communityName}</div>
          )}
          <div className="sidebar-user-role">{user.role?.replace('_', ' ')}</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        {user.role === 'super_admin'          && <SuperAdminNav />}
        {user.role === 'community_admin'      && <CommunityAdminNav />}
        {user.role === 'community_security'   && <CommunitySecurityNav />}
      </nav>

      <div style={{ padding: '12px 20px', borderTop: '1px solid rgba(255,255,255,.08)' }}>
        <button
          className="nav-item-link"
          onClick={handleLogout}
          disabled={loggingOut}
          style={{ width: '100%', opacity: loggingOut ? 0.6 : 1, cursor: loggingOut ? 'default' : 'pointer' }}
        >
          <span className="material-icons">logout</span>
          <span>{loggingOut ? 'Logging out…' : 'Logout'}</span>
        </button>
      </div>
    </div>
  );
}
