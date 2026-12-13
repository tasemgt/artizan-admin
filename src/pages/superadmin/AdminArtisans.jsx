// src/pages/superadmin/AdminArtisans.jsx
// Artisan list - GET /artisans (admin-only, paginated, searchable, filter by
// verification status and ?status=active|suspended). Click a row for the
// full profile: verification documents + approve/reject, wallet, requests,
// rating, and suspend/reinstate (components/admin/PersonDetailModal).

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import axiosClient from '../../api/axiosClient';
import { PageHeader, Spinner, EmptyState, Pagination, StatusBadge, Avatar } from '../../components/shared';
import useDetailModals from '../../components/admin/useDetailModals';
import { formatDate, personName } from '../../utils/format';

export default function AdminArtisans() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [verification, setVerification] = useState('');
  const [status, setStatus] = useState('');
  const { openPerson, modals } = useDetailModals();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-artisans', page, search, verification, status],
    queryFn: async () => (await axiosClient.get('/artisans', {
      params: {
        page, limit: 20, search: search || undefined,
        verificationStatus: verification || undefined, status: status || undefined,
      },
    })).data,
    placeholderData: (prev) => prev,
  });
  const artisans = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div>
      <PageHeader title="Artisans" subtitle="All registered artisans. Click a row to review documents, wallet and requests." />
      <div className="card">
        <div className="card-body">
          <form className="filter-bar" onSubmit={e => { e.preventDefault(); setPage(1); setSearch(searchInput.trim()); }}>
            <input className="form-control" type="text" placeholder="Search by name, email, or username…"
              value={searchInput} onChange={e => setSearchInput(e.target.value)} />
            <select className="form-control" value={verification} onChange={e => { setVerification(e.target.value); setPage(1); }}>
              <option value="">All verification</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
            <select className="form-control" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
              <option value="">Active &amp; suspended</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
            <button type="submit" className="btn btn-outline">Search</button>
          </form>

          {isLoading ? <Spinner /> : isError ? (
            <EmptyState icon="error_outline" message="Could not load artisans." />
          ) : artisans.length === 0 ? (
            <EmptyState icon="construction" message="No artisans found." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Name</th><th>Category</th><th>Email</th><th>Verification</th><th>Account</th><th>Online</th><th>Joined</th></tr></thead>
                <tbody>
                  {artisans.map(a => (
                    <tr key={a.id} className="clickable-row" onClick={() => openPerson('artisan', a.id)}>
                      <td><div className="person-chip"><Avatar person={a} size={30} />{personName(a)}</div></td>
                      <td>{a.category?.name ?? '—'}</td>
                      <td>{a.email}</td>
                      <td><StatusBadge status={a.verificationStatus} /></td>
                      <td>{a.isActive === false ? <StatusBadge status="SUSPENDED" /> : <StatusBadge status="ACTIVE" />}</td>
                      <td>{a.isAvailable ? <span className="money-pos">● Online</span> : <span className="muted">Offline</span>}</td>
                      <td>{formatDate(a.createdAt)}</td>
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
