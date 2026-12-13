// src/pages/superadmin/AdminRequests.jsx
// Service Requests: every request, filterable by status group and
// searchable by person, category or request id. With heldOnly it becomes the
// Held Fees queue: requests that ended (cancelled, declined, expired) with a
// user or artisan fee still held — open one to release or charge it.
// GET /admin/service-requests.

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import axiosClient from '../../api/axiosClient';
import { PageHeader, Spinner, EmptyState, Pagination, StatusBadge, Tabs, Avatar } from '../../components/shared';
import useDetailModals from '../../components/admin/useDetailModals';
import { formatNaira, formatDateTime, personName } from '../../utils/format';

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'active', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'expired', label: 'Expired' },
];

function FeeCell({ amount, status }) {
  return (
    <div>
      <div className="money">{formatNaira(amount)}</div>
      <StatusBadge status={status} label={status === 'PENDING' ? 'Not charged' : undefined} />
    </div>
  );
}

function PersonCell({ person }) {
  if (!person) return <span className="muted">—</span>;
  return (
    <div className="person-chip">
      <Avatar person={person} size={30} />
      <div>{personName(person)}{person.isActive === false && <small style={{ color: '#c62828' }}>Suspended</small>}</div>
    </div>
  );
}

export default function AdminRequests({ heldOnly = false }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const { openRequest, modals } = useDetailModals();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-requests', heldOnly, page, status, search],
    queryFn: async () => (await axiosClient.get('/admin/service-requests', {
      params: {
        page, limit: 20,
        status: heldOnly ? undefined : status || undefined,
        heldFees: heldOnly ? 1 : undefined,
        search: search || undefined,
      },
    })).data,
    placeholderData: (prev) => prev,
    refetchInterval: 30000,
  });
  const rows = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div>
      <PageHeader
        title={heldOnly ? 'Held Fees' : 'Service Requests'}
        subtitle={heldOnly
          ? 'Requests that ended with a fee still held. Open one to release (refund) or charge it.'
          : 'Every request on the platform. Click a row for the full timeline, fees and chat.'}
      />

      <div className="card">
        <div className="card-body">
          {!heldOnly && <Tabs tabs={STATUS_TABS} value={status} onChange={v => { setStatus(v); setPage(1); }} />}
          <form className="filter-bar" onSubmit={e => { e.preventDefault(); setPage(1); setSearch(searchInput.trim()); }}>
            <input className="form-control" type="text" placeholder="Search by user, artisan, category or request ID…"
              value={searchInput} onChange={e => setSearchInput(e.target.value)} />
            <button type="submit" className="btn btn-outline">Search</button>
            {search && <button type="button" className="btn btn-ghost" onClick={() => { setSearch(''); setSearchInput(''); setPage(1); }}>Clear</button>}
          </form>

          {isLoading ? <Spinner /> : isError ? (
            <EmptyState icon="error_outline" message="Could not load requests." />
          ) : rows.length === 0 ? (
            <EmptyState icon={heldOnly ? 'task_alt' : 'receipt_long'} message={heldOnly ? 'No held fees waiting for review.' : 'No requests found.'} />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Requested</th><th>User</th><th>Artisan</th><th>Category</th><th>Status</th>
                    <th>User fee</th><th>Artisan fee</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(r => (
                    <tr key={r.id} className="clickable-row" onClick={() => openRequest(r.id)}>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(r.createdAt)}</td>
                      <td><PersonCell person={r.user} /></td>
                      <td><PersonCell person={r.artisan} /></td>
                      <td>{r.category?.name}</td>
                      <td><StatusBadge status={r.status} /></td>
                      <td><FeeCell amount={r.platformFeeUser} status={r.feeStatus} /></td>
                      <td><FeeCell amount={r.platformFeeArtisan} status={r.artisanFeeStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {meta && <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={setPage} />}
        </div>
      </div>
      {modals}
    </div>
  );
}
