// src/pages/community/CommunityProfile.jsx
// Community admin's profile page: the community's details, its activity
// numbers, the dashboard team and the admin's own account (with password
// change). GET /communities/mine, PATCH /auth/community/change-password.
// Community details and the team are managed by Artizan (super admins on
// the Communities page), so they're read-only here.

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import axiosClient from '../../api/axiosClient';
import {
  PageHeader, Spinner, EmptyState, StatCard, StatusBadge, DetailRow, SectionTitle, PasswordInput,
} from '../../components/shared';
import { formatDate } from '../../utils/format';

const TYPE_LABEL = {
  RESIDENTIAL: 'Residential', OFFICE_PARK: 'Office Park', CORPORATE_CAMPUS: 'Corporate Campus', OTHER: 'Other',
};
const ROLE_LABEL = { ADMIN: 'Community admin', SECURITY: 'Security' };
const mapsUrl = (loc) => `https://www.google.com/maps/search/?api=1&query=${loc.latitude},${loc.longitude}`;

function ChangePassword() {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [status, setStatus] = useState({ type: null, message: null });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setStatus({ type: null, message: null });
    if (form.newPassword.length < 8) return setStatus({ type: 'danger', message: 'New password must be at least 8 characters.' });
    if (form.newPassword !== form.confirm) return setStatus({ type: 'danger', message: 'New password and confirmation do not match.' });
    setSaving(true);
    try {
      await axiosClient.patch('/auth/community/change-password', { currentPassword: form.currentPassword, newPassword: form.newPassword });
      setStatus({ type: 'success', message: 'Password changed.' });
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      setStatus({ type: 'danger', message: err.response?.data?.error?.message ?? 'Could not change password.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit}>
      {status.type && <div className={`alert alert-${status.type}`}>{status.message}</div>}
      <div className="form-group">
        <label className="form-label">Current password</label>
        <PasswordInput value={form.currentPassword} onChange={set('currentPassword')} required autoComplete="current-password" />
      </div>
      <div className="form-group">
        <label className="form-label">New password</label>
        <PasswordInput value={form.newPassword} onChange={set('newPassword')} required minLength={8} autoComplete="new-password" />
      </div>
      <div className="form-group" style={{ marginBottom: 24 }}>
        <label className="form-label">Confirm new password</label>
        <PasswordInput value={form.confirm} onChange={set('confirm')} required minLength={8} autoComplete="new-password" />
      </div>
      <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Change password'}</button>
    </form>
  );
}

export default function CommunityProfile() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['community-mine'],
    queryFn: async () => (await axiosClient.get('/communities/mine')).data.data,
  });

  if (isLoading) return <Spinner />;
  if (isError || !data) return <EmptyState icon="error_outline" message="Could not load your community." />;
  const { community: c, me, stats, team } = data;

  return (
    <div>
      <PageHeader title={c.name} subtitle={`${TYPE_LABEL[c.type] ?? c.type} community on Artizan`} />

      <div className="row" style={{ marginTop: 20 }}>
        <div className="col-3">
          <StatCard color="primary" icon="receipt_long" category="Requests this month" value={stats.thisMonth}
            footerIcon="history" footerText={`${stats.totalRequests} in total`} />
        </div>
        <div className="col-3">
          <StatCard color="info" icon="pending_actions" category="In progress now" value={stats.inProgress}
            footerIcon="schedule" footerText="Waiting, on the way or on site" />
        </div>
        <div className="col-3">
          <StatCard color="success" icon="task_alt" category="Completed jobs" value={stats.completed}
            footerIcon="cancel" footerText={`${stats.cancelled} cancelled or expired`} />
        </div>
        <div className="col-3">
          <StatCard color="warning" icon="verified_user" category="Gate checks" value={stats.gateChecks}
            footerIcon="construction" footerText={`${stats.artisansServed} artisans have worked here`} />
        </div>
      </div>

      <div className="row">
        <div className="col-6">
          <div className="card">
            <div className="card-body">
              <SectionTitle>Community details</SectionTitle>
              <DetailRow label="Name">{c.name}</DetailRow>
              <DetailRow label="Type">{TYPE_LABEL[c.type] ?? c.type}</DetailRow>
              <DetailRow label="Address">{c.address}</DetailRow>
              <DetailRow label="Map location">
                {c.location
                  ? <a href={mapsUrl(c.location)} target="_blank" rel="noreferrer">Open in Google Maps</a>
                  : <span style={{ color: '#999' }}>Not set</span>}
              </DetailRow>
              <DetailRow label="On Artizan since">{formatDate(c.createdAt)}</DetailRow>
              <p className="muted" style={{ fontSize: 12, marginTop: 12 }}>
                To change these details, contact Artizan support.
              </p>
            </div>
          </div>

          {team && (
            <div className="card">
              <div className="card-body">
                <SectionTitle>Dashboard team</SectionTitle>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th></tr></thead>
                    <tbody>
                      {team.map(t => (
                        <tr key={t.id}>
                          <td>{t.name}{t.id === me.id && <span className="muted"> (you)</span>}</td>
                          <td>{t.email}</td>
                          <td>{ROLE_LABEL[t.role] ?? t.role}</td>
                          <td><StatusBadge status={t.isActive ? 'ACTIVE' : 'INACTIVE'} label={t.isActive ? 'Active' : 'Inactive'} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="muted" style={{ fontSize: 12, marginTop: 12 }}>
                  To add or remove security staff, contact Artizan support.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="col-6">
          <div className="card">
            <div className="card-body">
              <SectionTitle>My account</SectionTitle>
              <DetailRow label="Name">{me.name}</DetailRow>
              <DetailRow label="Email">{me.email}</DetailRow>
              <DetailRow label="Role">{ROLE_LABEL[me.role] ?? me.role}</DetailRow>
              <DetailRow label="Account created">{formatDate(me.createdAt)}</DetailRow>
              <SectionTitle>Change password</SectionTitle>
              <ChangePassword />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
