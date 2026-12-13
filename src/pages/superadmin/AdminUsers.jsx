// src/pages/superadmin/AdminUsers.jsx
// User list - GET /users (admin-only, paginated, searchable, ?status=
// active|suspended). Click a row for the full profile: wallet, requests,
// and suspend/reinstate (components/admin/PersonDetailModal).

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import axiosClient from '../../api/axiosClient';
import { PageHeader, Spinner, EmptyState, Pagination, StatusBadge, Tabs, Avatar } from '../../components/shared';
import useDetailModals from '../../components/admin/useDetailModals';
import { formatDate, personName } from '../../utils/format';

const TABS = [
  { value: '', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
];

export default function AdminUsers() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const { openPerson, modals } = useDetailModals();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-users', page, search, status],
    queryFn: async () => (await axiosClient.get('/users', {
      params: { page, limit: 20, search: search || undefined, status: status || undefined },
    })).data,
    placeholderData: (prev) => prev,
  });
  const users = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div>
      <PageHeader title="Users" subtitle="Everyone registered on the platform. Click a row for their wallet, requests and account actions." />
      <div className="card">
        <div className="card-body">
          <Tabs tabs={TABS} value={status} onChange={v => { setStatus(v); setPage(1); }} />
          <form className="filter-bar" onSubmit={e => { e.preventDefault(); setPage(1); setSearch(searchInput.trim()); }}>
            <input className="form-control" type="text" placeholder="Search by name or email…"
              value={searchInput} onChange={e => setSearchInput(e.target.value)} />
            <button type="submit" className="btn btn-outline">Search</button>
          </form>

          {isLoading ? <Spinner /> : isError ? (
            <EmptyState icon="error_outline" message="Could not load users." />
          ) : users.length === 0 ? (
            <EmptyState icon="people" message="No users found." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Status</th><th>Joined</th></tr></thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.id} className="clickable-row" onClick={() => openPerson('user', u.id)}>
                      <td><div className="person-chip"><Avatar person={u} size={30} />{personName(u)}</div></td>
                      <td>{u.email}</td>
                      <td>{u.phoneNumber}</td>
                      <td>{u.isActive === false ? <StatusBadge status="SUSPENDED" /> : <StatusBadge status="ACTIVE" />}</td>
                      <td>{formatDate(u.createdAt)}</td>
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
