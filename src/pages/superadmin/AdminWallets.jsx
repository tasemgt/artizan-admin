// src/pages/superadmin/AdminWallets.jsx
// All Wallets: every user and artisan wallet with balance, held and
// available amounts. Click a row for the owner's full profile.
// GET /admin/wallets.

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import axiosClient from '../../api/axiosClient';
import { PageHeader, Spinner, EmptyState, Pagination, Tabs } from '../../components/shared';
import MoneySummary from '../../components/admin/MoneySummary';
import useDetailModals from '../../components/admin/useDetailModals';
import { formatNaira, formatDateTime, personName } from '../../utils/format';

const TABS = [
  { value: '', label: 'All' },
  { value: 'USER', label: 'Users' },
  { value: 'ARTISAN', label: 'Artisans' },
  { value: 'held', label: 'With money held' },
];

export default function AdminWallets() {
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState('');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const { openPerson, modals } = useDetailModals();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-wallets', 'list', page, tab, search],
    queryFn: async () => (await axiosClient.get('/admin/wallets', {
      params: {
        page, limit: 20,
        ownerType: tab === 'USER' || tab === 'ARTISAN' ? tab : undefined,
        held: tab === 'held' ? 1 : undefined,
        search: search || undefined,
      },
    })).data,
    placeholderData: (prev) => prev,
  });
  const rows = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div>
      <PageHeader title="Wallets" subtitle="Balances across the platform. Held money is escrowed for a request and can't be spent." />
      <MoneySummary />
      <div className="card">
        <div className="card-body">
          <Tabs tabs={TABS} value={tab} onChange={v => { setTab(v); setPage(1); }} />
          <form className="filter-bar" onSubmit={e => { e.preventDefault(); setPage(1); setSearch(searchInput.trim()); }}>
            <input className="form-control" type="text" placeholder="Search by owner name or email…"
              value={searchInput} onChange={e => setSearchInput(e.target.value)} />
            <button type="submit" className="btn btn-outline">Search</button>
          </form>

          {isLoading ? <Spinner /> : isError ? (
            <EmptyState icon="error_outline" message="Could not load wallets." />
          ) : rows.length === 0 ? (
            <EmptyState icon="account_balance_wallet" message="No wallets found." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Owner</th><th>Type</th><th>Balance</th><th>Held</th><th>Available</th><th>Last change</th></tr></thead>
                <tbody>
                  {rows.map(w => (
                    <tr key={w.id} className={w.owner ? 'clickable-row' : undefined}
                      onClick={() => w.owner && openPerson(w.ownerType === 'USER' ? 'user' : 'artisan', w.owner.id)}>
                      <td>{personName(w.owner)}<div className="muted" style={{ fontSize: 12 }}>{w.owner?.email}</div></td>
                      <td>{w.ownerType === 'USER' ? 'User' : 'Artisan'}</td>
                      <td className="money">{formatNaira(w.balance)}</td>
                      <td className="money" style={w.lockedAmount > 0 ? { color: '#e65100' } : undefined}>{formatNaira(w.lockedAmount)}</td>
                      <td className="money">{formatNaira(w.availableBalance)}</td>
                      <td>{formatDateTime(w.updatedAt)}</td>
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
