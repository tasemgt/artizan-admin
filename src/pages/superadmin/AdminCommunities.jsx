// src/pages/superadmin/AdminCommunities.jsx
// Communities users can request from (the app's "Select Your Community"
// list). GET/POST/PATCH /admin/communities. Never deleted: deactivating hides
// one from the app. "Suggested by users" lists names typed under "My
// community isn't listed", with a shortcut to add them.
// /admin/communities/new opens the add form straight away.

import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../../api/axiosClient';
import {
  PageHeader, Spinner, EmptyState, Pagination, StatusBadge, Tabs, Modal, DetailRow, SectionTitle, PasswordInput,
} from '../../components/shared';
import useDetailModals from '../../components/admin/useDetailModals';
import { apiError, formatDate, formatDateTime, personName } from '../../utils/format';

export const COMMUNITY_TYPES = [
  { value: 'RESIDENTIAL', label: 'Residential' },
  { value: 'OFFICE_PARK', label: 'Office Park' },
  { value: 'CORPORATE_CAMPUS', label: 'Corporate Campus' },
  { value: 'OTHER', label: 'Other' },
];
const TYPE_LABEL = Object.fromEntries(COMMUNITY_TYPES.map(t => [t.value, t.label]));

const TABS = [
  { value: '', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

const mapsUrl = (loc) => `https://www.google.com/maps/search/?api=1&query=${loc.latitude},${loc.longitude}`;

function LocationLink({ location }) {
  if (!location) return <span style={{ color: '#999' }}>No pin</span>;
  return (
    <a href={mapsUrl(location)} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}>
      {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
    </a>
  );
}

// ── Add / edit form ───────────────────────────────────────────────────
function CommunityFormModal({ initial, onClose, onSaved }) {
  const isEdit = !!initial?.id;
  const [form, setForm] = useState({
    name: initial?.name ?? '',
    type: initial?.type ?? 'RESIDENTIAL',
    address: initial?.address ?? '',
    latitude: initial?.location?.latitude?.toString() ?? '',
    longitude: initial?.location?.longitude?.toString() ?? '',
  });
  const [error, setError] = useState(null);
  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }));

  // Pasting "6.4500, 3.4430" (Google Maps' format) into either box fills both.
  const handleCoordsPaste = (e) => {
    const m = e.clipboardData.getData('text').match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (!m) return;
    e.preventDefault();
    setForm(f => ({ ...f, latitude: m[1], longitude: m[2] }));
  };

  const lat = form.latitude.trim();
  const lng = form.longitude.trim();
  const hasPin = lat !== '' && lng !== '' && !Number.isNaN(Number(lat)) && !Number.isNaN(Number(lng));

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: form.name.trim(),
        type: form.type,
        address: form.address.trim(),
        latitude: lat === '' ? null : Number(lat),
        longitude: lng === '' ? null : Number(lng),
      };
      return isEdit
        ? axiosClient.patch(`/admin/communities/${initial.id}`, payload)
        : axiosClient.post('/admin/communities', payload);
    },
    onSuccess: (res) => onSaved(res.data.data),
    onError: (err) => {
      const fields = err.response?.data?.error?.details;
      const first = fields && Object.values(fields).flat()[0];
      setError(first ?? apiError(err, 'Could not save the community.'));
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setError(null);
    if ((lat === '') !== (lng === '')) {
      setError('Enter both latitude and longitude, or leave both empty.');
      return;
    }
    if (lat !== '' && !hasPin) {
      setError('Latitude and longitude must be numbers.');
      return;
    }
    mutation.mutate();
  };

  return (
    <Modal title={isEdit ? 'Edit Community' : 'Add Community'} onClose={onClose}>
      <form onSubmit={handleSubmit}>
        {error && <div className="alert alert-danger">{error}</div>}
        <div className="form-group">
          <label className="form-label">Name</label>
          <input className="form-control" value={form.name} onChange={set('name')} placeholder="e.g. Green Valley Estate" required />
        </div>
        <div className="form-group">
          <label className="form-label">Type</label>
          <select className="form-control" value={form.type} onChange={set('type')}>
            {COMMUNITY_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">Address</label>
          <input className="form-control" value={form.address} onChange={set('address')} placeholder="e.g. Ajah, Lekki, Lagos" required />
        </div>
        <div className="form-group">
          <label className="form-label">Map location (optional)</label>
          <div style={{ display: 'flex', gap: 10 }}>
            <input className="form-control" value={form.latitude} onChange={set('latitude')} onPaste={handleCoordsPaste}
              placeholder="Latitude, e.g. 6.4500" inputMode="decimal" />
            <input className="form-control" value={form.longitude} onChange={set('longitude')} onPaste={handleCoordsPaste}
              placeholder="Longitude, e.g. 3.4430" inputMode="decimal" />
          </div>
          <div className="form-hint" style={{ fontSize: 12, color: '#999', marginTop: 6 }}>
            In Google Maps, right-click the place and click the coordinates to copy them, then paste here.
            With a location, users nearby see this community first.
            {hasPin && <> <a href={mapsUrl({ latitude: Number(lat), longitude: Number(lng) })} target="_blank" rel="noreferrer">Check on the map</a></>}
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 10 }}>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : isEdit ? 'Save' : 'Add Community'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ── Detail ────────────────────────────────────────────────────────────
// ── Dashboard accounts for one community ─────────────────────────────
// Community admins and gate security log in to this dashboard with these
// (they land on Gate Verify). Super admins add them, reset passwords,
// change roles and deactivate them here.
const ROLE_LABEL = { ADMIN: 'Community admin', SECURITY: 'Security' };
const EMPTY_ACCOUNT = { name: '', email: '', role: 'SECURITY', password: '' };

function CommunityAccounts({ communityId }) {
  const queryClient = useQueryClient();
  const key = ['admin-community-accounts', communityId];
  const { data: accounts, isLoading, isError } = useQuery({
    queryKey: key,
    queryFn: async () => (await axiosClient.get(`/admin/communities/${communityId}/accounts`)).data.data,
  });
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY_ACCOUNT);
  const [resetFor, setResetFor] = useState(null); // account id
  const [newPassword, setNewPassword] = useState('');
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));
  const refresh = () => queryClient.invalidateQueries({ queryKey: key });

  const create = useMutation({
    mutationFn: () => axiosClient.post(`/admin/communities/${communityId}/accounts`, { ...form, email: form.email.trim(), name: form.name.trim() }),
    onSuccess: () => { setAdding(false); setForm(EMPTY_ACCOUNT); refresh(); },
  });
  const update = useMutation({
    mutationFn: ({ id, body }) => axiosClient.patch(`/admin/communities/accounts/${id}`, body),
    onSuccess: () => { setResetFor(null); setNewPassword(''); refresh(); },
  });

  return (
    <>
      <SectionTitle>Dashboard accounts</SectionTitle>
      <p className="muted" style={{ fontSize: 12, margin: '-4px 0 10px' }}>
        People who log in to this dashboard for this community. Security staff use Gate Verify to check artisans' access codes.
      </p>
      {isLoading ? <Spinner /> : isError ? <EmptyState icon="error_outline" message="Could not load accounts." /> : (
        accounts.length === 0 && !adding ? (
          <EmptyState icon="badge" message="No accounts yet." />
        ) : accounts.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {accounts.map(a => (
                  <tr key={a.id}>
                    <td>{a.name}</td>
                    <td>{a.email}</td>
                    <td>
                      <select className="form-control" style={{ padding: '2px 0', fontSize: 13 }} value={a.role}
                        disabled={update.isPending}
                        onChange={e => update.mutate({ id: a.id, body: { role: e.target.value } })}>
                        <option value="SECURITY">Security</option>
                        <option value="ADMIN">Community admin</option>
                      </select>
                    </td>
                    <td><StatusBadge status={a.isActive ? 'ACTIVE' : 'INACTIVE'} label={a.isActive ? 'Active' : 'Inactive'} /></td>
                    <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                      <button className="btn btn-sm btn-ghost" title="Reset password" onClick={() => { setResetFor(a.id); setNewPassword(''); update.reset(); }}>
                        <span className="material-icons" style={{ fontSize: 16 }}>key</span>
                      </button>
                      <button className="btn btn-sm btn-ghost" title={a.isActive ? 'Deactivate' : 'Reactivate'} disabled={update.isPending}
                        onClick={() => update.mutate({ id: a.id, body: { isActive: !a.isActive } })}>
                        <span className="material-icons" style={{ fontSize: 16, color: a.isActive ? '#c62828' : '#2e7d32' }}>
                          {a.isActive ? 'block' : 'check_circle'}
                        </span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {resetFor && (
        <div className="fee-card" style={{ marginTop: 10 }}>
          <div className="detail-label" style={{ marginTop: 0 }}>
            New password for {accounts?.find(a => a.id === resetFor)?.name}
          </div>
          <PasswordInput value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="At least 8 characters" autoFocus />
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
            <button className="btn btn-sm btn-ghost" onClick={() => setResetFor(null)}>Cancel</button>
            <button className="btn btn-sm btn-primary" disabled={newPassword.length < 8 || update.isPending}
              onClick={() => update.mutate({ id: resetFor, body: { password: newPassword } })}>
              {update.isPending ? 'Saving…' : 'Set password'}
            </button>
          </div>
        </div>
      )}
      {update.isError && <div className="alert alert-danger" style={{ marginTop: 8 }}>{apiError(update.error)}</div>}

      {adding ? (
        <div className="fee-card" style={{ marginTop: 10 }}>
          <div className="detail-label" style={{ marginTop: 0 }}>New account</div>
          <div className="form-group"><input className="form-control" placeholder="Full name" value={form.name} onChange={set('name')} autoFocus /></div>
          <div className="form-group"><input className="form-control" type="email" placeholder="Email (they log in with this)" value={form.email} onChange={set('email')} /></div>
          <div className="form-group">
            <select className="form-control" value={form.role} onChange={set('role')}>
              <option value="SECURITY">Security (Gate Verify only)</option>
              <option value="ADMIN">Community admin</option>
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 8 }}>
            <PasswordInput value={form.password} onChange={set('password')} placeholder="Password (at least 8 characters)" />
          </div>
          <p className="muted" style={{ fontSize: 12, margin: '0 0 8px' }}>Share the email and password with them yourself; no email is sent.</p>
          {create.isError && <div className="alert alert-danger" style={{ marginBottom: 8 }}>{apiError(create.error)}</div>}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button className="btn btn-sm btn-ghost" onClick={() => { setAdding(false); create.reset(); }}>Cancel</button>
            <button className="btn btn-sm btn-primary"
              disabled={!form.name.trim() || !form.email.trim() || form.password.length < 8 || create.isPending}
              onClick={() => create.mutate()}>
              {create.isPending ? 'Adding…' : 'Add account'}
            </button>
          </div>
        </div>
      ) : (
        <button className="btn btn-sm btn-outline" style={{ marginTop: 10 }} onClick={() => setAdding(true)}>
          <span className="material-icons" style={{ fontSize: 16 }}>person_add</span> Add account
        </button>
      )}
    </>
  );
}

function CommunityDetailModal({ id, onClose, onEdit, onOpenRequest, onOpenPerson }) {
  const { data: c, isLoading, isError } = useQuery({
    queryKey: ['admin-community', id],
    queryFn: async () => (await axiosClient.get(`/admin/communities/${id}`)).data.data,
  });

  return (
    <Modal title={c?.name ?? 'Community'} onClose={onClose} width={640}
      footer={c && <button className="btn btn-primary" onClick={() => onEdit(c)}>Edit</button>}>
      {isLoading ? <Spinner /> : isError ? <EmptyState icon="error_outline" message="Could not load this community." /> : (
        <>
          <DetailRow label="Status"><StatusBadge status={c.isActive ? 'ACTIVE' : 'INACTIVE'} label={c.isActive ? 'Active' : 'Inactive'} /></DetailRow>
          <DetailRow label="Type">{TYPE_LABEL[c.type]}</DetailRow>
          <DetailRow label="Address">{c.address}</DetailRow>
          <DetailRow label="Map location"><LocationLink location={c.location} /></DetailRow>
          <DetailRow label="Added">{formatDate(c.createdAt)}</DetailRow>
          <DetailRow label="Requests">
            {c.stats.requests} total · {c.stats.inProgress} in progress · {c.stats.completed} completed
          </DetailRow>

          <CommunityAccounts communityId={c.id} />

          <SectionTitle>Recent requests</SectionTitle>
          {c.recentRequests.length === 0 ? (
            <EmptyState icon="receipt_long" message="No requests from this community yet." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>When</th><th>User</th><th>Artisan</th><th>Category</th><th>Status</th></tr></thead>
                <tbody>
                  {c.recentRequests.map(r => (
                    <tr key={r.id} className="clickable-row" onClick={() => onOpenRequest(r.id)}>
                      <td>{formatDateTime(r.createdAt)}</td>
                      <td><a onClick={e => { e.stopPropagation(); onOpenPerson('user', r.user.id); }}>{personName(r.user)}</a></td>
                      <td>{r.artisan ? <a onClick={e => { e.stopPropagation(); onOpenPerson('artisan', r.artisan.id); }}>{personName(r.artisan)}</a> : '—'}</td>
                      <td>{r.category?.name}</td>
                      <td><StatusBadge status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

// ── Page ──────────────────────────────────────────────────────────────
export default function AdminCommunities() {
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [editing, setEditing] = useState(null);      // null | {} (add) | community
  const [viewingId, setViewingId] = useState(null);
  const { openRequest, openPerson, modals } = useDetailModals();

  const isNewRoute = location.pathname === '/admin/communities/new';
  useEffect(() => {
    if (isNewRoute) setEditing({});
  }, [isNewRoute]);

  const closeForm = () => {
    setEditing(null);
    if (isNewRoute) navigate('/admin/communities', { replace: true });
  };

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-communities', page, search, status, type],
    queryFn: async () => (await axiosClient.get('/admin/communities', {
      params: { page, limit: 20, search: search || undefined, status: status || undefined, type: type || undefined },
    })).data,
    placeholderData: (prev) => prev,
  });
  const communities = data?.data ?? [];
  const meta = data?.meta;

  const { data: suggestions } = useQuery({
    queryKey: ['admin-community-suggestions'],
    queryFn: async () => (await axiosClient.get('/admin/communities/suggestions')).data.data,
  });

  const toggleActive = useMutation({
    mutationFn: ({ id, isActive }) => axiosClient.patch(`/admin/communities/${id}`, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-communities'] });
      queryClient.invalidateQueries({ queryKey: ['admin-community'] });
    },
  });

  const handleSaved = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-communities'] });
    queryClient.invalidateQueries({ queryKey: ['admin-community'] });
    queryClient.invalidateQueries({ queryKey: ['admin-community-suggestions'] });
    closeForm();
  };

  return (
    <div>
      <PageHeader
        title="Communities"
        subtitle="Estates, office parks and campuses users can request from. Click a row for its details and requests."
        action={<button className="btn btn-primary" onClick={() => setEditing({})}>+ Add Community</button>}
      />

      <div className="card">
        <div className="card-body">
          <Tabs tabs={TABS} value={status} onChange={v => { setStatus(v); setPage(1); }} />
          <form className="filter-bar" onSubmit={e => { e.preventDefault(); setPage(1); setSearch(searchInput.trim()); }}>
            <input className="form-control" type="text" placeholder="Search by name or address…"
              value={searchInput} onChange={e => setSearchInput(e.target.value)} />
            <select className="form-control" value={type} onChange={e => { setType(e.target.value); setPage(1); }}>
              <option value="">All types</option>
              {COMMUNITY_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            <button type="submit" className="btn btn-outline">Search</button>
          </form>

          {isLoading ? <Spinner /> : isError ? (
            <EmptyState icon="error_outline" message="Could not load communities." />
          ) : communities.length === 0 ? (
            <EmptyState icon="apartment" message="No communities found." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Name</th><th>Type</th><th>Map location</th><th>Requests</th><th>Status</th><th></th></tr>
                </thead>
                <tbody>
                  {communities.map(c => (
                    <tr key={c.id} className="clickable-row" style={{ opacity: c.isActive ? 1 : 0.55 }} onClick={() => setViewingId(c.id)}>
                      <td>
                        <div style={{ fontWeight: 500 }}>{c.name}</div>
                        <div style={{ fontSize: 12, color: '#999' }}>{c.address}</div>
                      </td>
                      <td>{TYPE_LABEL[c.type]}</td>
                      <td><LocationLink location={c.location} /></td>
                      <td>
                        {c.stats.requests}
                        {c.stats.inProgress > 0 && <span style={{ fontSize: 12, color: '#999' }}> · {c.stats.inProgress} in progress</span>}
                      </td>
                      <td><StatusBadge status={c.isActive ? 'ACTIVE' : 'INACTIVE'} label={c.isActive ? 'Active' : 'Inactive'} /></td>
                      <td onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button className="btn btn-sm btn-outline" onClick={() => setEditing(c)}>Edit</button>
                          <button
                            className={`btn btn-sm ${c.isActive ? 'btn-danger' : 'btn-success'}`}
                            disabled={toggleActive.isPending}
                            onClick={() => toggleActive.mutate({ id: c.id, isActive: !c.isActive })}
                          >
                            {c.isActive ? 'Deactivate' : 'Reactivate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {meta && <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={setPage} />}
        </div>
      </div>

      {suggestions?.length > 0 && (
        <div className="card" style={{ marginTop: 24 }}>
          <div className="card-body">
            <SectionTitle>Suggested by users</SectionTitle>
            <p style={{ margin: '0 0 12px', color: '#999', fontSize: 13 }}>
              Names users typed under "My community isn't listed". Adding one lets future users pick it from the list.
            </p>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Name</th><th>Requests</th><th>Last requested</th><th></th></tr></thead>
                <tbody>
                  {suggestions.map(sg => (
                    <tr key={sg.name}>
                      <td>{sg.name}</td>
                      <td>{sg.requests}</td>
                      <td>{formatDateTime(sg.lastRequestedAt)}</td>
                      <td>
                        <button className="btn btn-sm btn-outline" onClick={() => setEditing({ name: sg.name })}>Add</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {viewingId && (
        <CommunityDetailModal
          id={viewingId}
          onClose={() => setViewingId(null)}
          onEdit={(c) => { setViewingId(null); setEditing(c); }}
          onOpenRequest={openRequest}
          onOpenPerson={openPerson}
        />
      )}
      {editing && <CommunityFormModal initial={editing} onClose={closeForm} onSaved={handleSaved} />}
      {modals}
    </div>
  );
}
