// src/pages/superadmin/AdminFees.jsx
// Fee Transactions: every wallet transaction (top-ups, platform fees —
// held, charged, released — refunds), filterable by type, status, owner type,
// date range and owner. Click a row to open its request or its owner.
// GET /admin/transactions.

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import axiosClient from '../../api/axiosClient';
import { PageHeader, Spinner, EmptyState, Pagination, StatusBadge } from '../../components/shared';
import MoneySummary from '../../components/admin/MoneySummary';
import useDetailModals from '../../components/admin/useDetailModals';
import { formatNaira, formatDateTime, personName, TX_TYPE_LABEL } from '../../utils/format';

const EMPTY = { type: '', status: '', ownerType: '', from: '', to: '' };

export default function AdminFees() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(EMPTY);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const { openRequest, openPerson, modals } = useDetailModals();
  const setFilter = (k, v) => { setFilters(f => ({ ...f, [k]: v })); setPage(1); };

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-transactions', page, filters, search],
    queryFn: async () => (await axiosClient.get('/admin/transactions', {
      params: {
        page, limit: 25, search: search || undefined,
        ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)),
      },
    })).data,
    placeholderData: (prev) => prev,
  });
  const rows = data?.data ?? [];
  const meta = data?.meta;

  const statusLabel = (t) => (t.type === 'PLATFORM_FEE' && t.status === 'PENDING' ? 'Held' : t.type === 'PLATFORM_FEE' && t.status === 'SUCCESS' ? 'Charged' : undefined);

  return (
    <div>
      <PageHeader title="Fee Transactions" subtitle="Every movement of money: top-ups, fees held, charged or released." />
      <MoneySummary />
      <div className="card">
        <div className="card-body">
          <form className="filter-bar" onSubmit={e => { e.preventDefault(); setPage(1); setSearch(searchInput.trim()); }}>
            <input className="form-control" type="text" placeholder="Owner name or email…" value={searchInput} onChange={e => setSearchInput(e.target.value)} />
            <select className="form-control" value={filters.type} onChange={e => setFilter('type', e.target.value)}>
              <option value="">All types</option>
              {Object.entries(TX_TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <select className="form-control" value={filters.status} onChange={e => setFilter('status', e.target.value)}>
              <option value="">All statuses</option>
              <option value="PENDING">Pending / held</option>
              <option value="SUCCESS">Successful / charged</option>
              <option value="RELEASED">Released</option>
              <option value="FAILED">Failed</option>
            </select>
            <select className="form-control" value={filters.ownerType} onChange={e => setFilter('ownerType', e.target.value)}>
              <option value="">Users &amp; artisans</option>
              <option value="USER">Users</option>
              <option value="ARTISAN">Artisans</option>
            </select>
            <input className="form-control" type="date" style={{ minWidth: 0 }} value={filters.from} onChange={e => setFilter('from', e.target.value)} title="From" />
            <input className="form-control" type="date" style={{ minWidth: 0 }} value={filters.to} onChange={e => setFilter('to', e.target.value)} title="To" />
            <button type="submit" className="btn btn-outline">Search</button>
            {(search || Object.values(filters).some(Boolean)) && (
              <button type="button" className="btn btn-ghost" onClick={() => { setFilters(EMPTY); setSearch(''); setSearchInput(''); setPage(1); }}>Clear</button>
            )}
          </form>

          {isLoading ? <Spinner /> : isError ? (
            <EmptyState icon="error_outline" message="Could not load transactions." />
          ) : rows.length === 0 ? (
            <EmptyState icon="receipt" message="No transactions match." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>When</th><th>Owner</th><th>Type</th><th>Amount</th><th>Status</th><th>For</th><th>Reference</th></tr></thead>
                <tbody>
                  {rows.map(t => (
                    <tr key={t.id}>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(t.createdAt)}</td>
                      <td>
                        {t.owner ? (
                          <a href="#" onClick={e => { e.preventDefault(); openPerson(t.ownerType === 'USER' ? 'user' : 'artisan', t.owner.id); }}>{personName(t.owner)}</a>
                        ) : '—'}
                        <div className="muted" style={{ fontSize: 12 }}>{t.ownerType === 'USER' ? 'User' : 'Artisan'}</div>
                      </td>
                      <td>{TX_TYPE_LABEL[t.type] ?? t.type}</td>
                      <td className={`money ${t.type === 'FUND' ? 'money-pos' : t.type === 'PLATFORM_FEE' ? 'money-neg' : ''}`}>
                        {t.type === 'FUND' ? '+' : t.type === 'PLATFORM_FEE' ? '−' : ''}{formatNaira(t.amount)}
                      </td>
                      <td>
                        <StatusBadge status={t.status} label={statusLabel(t)} />
                        {t.metadata?.settledBy && <div className="muted" style={{ fontSize: 11, marginTop: 2 }} title={t.metadata.note}>by {t.metadata.settledBy}</div>}
                      </td>
                      <td>
                        {t.serviceRequestId ? (
                          <a href="#" onClick={e => { e.preventDefault(); openRequest(t.serviceRequestId); }}>{t.category ?? 'Request'}</a>
                        ) : <span className="muted">—</span>}
                      </td>
                      <td className="muted" style={{ fontSize: 12, fontFamily: 'monospace' }}>{t.referenceId ?? ''}</td>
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
