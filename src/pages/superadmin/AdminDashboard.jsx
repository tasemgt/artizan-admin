// src/pages/superadmin/AdminDashboard.jsx
// Platform overview, all real data: GET /admin/analytics/overview (refreshed
// every 30s). Tiles link to the page that acts on them; the recent-requests
// table opens a request's full detail.

import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import { StatCard, StatusBadge, Spinner, EmptyState, Avatar } from '../../components/shared';
import useDetailModals from '../../components/admin/useDetailModals';
import { formatNaira, formatDateTime, personName } from '../../utils/format';

export default function AdminDashboard() {
  const { openRequest, modals } = useDetailModals();
  const { data: s, isLoading, isError } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: async () => (await axiosClient.get('/admin/analytics/overview')).data.data,
    refetchInterval: 30000,
  });

  return (
    <div>
      {isError && <div className="alert alert-danger">Could not load the dashboard numbers.</div>}
      <div className="row" style={{ marginTop: 20 }}>
        <div className="col-3">
          <StatCard loading={isLoading} color="info" icon="pending_actions" category="Requests in progress" value={s?.activeRequests}
            footerIcon="arrow_forward" footerText="View requests" footerLink="/admin/requests" />
        </div>
        <div className="col-3">
          <StatCard loading={isLoading} color="success" icon="task_alt" category="Completed today" value={s?.completedToday}
            footerIcon="date_range" footerText={s ? `${s.completedThisWeek} in the last 7 days` : '…'} />
        </div>
        <div className="col-3">
          <StatCard loading={isLoading} color="primary" icon="payments" category="Fees earned (7 days)" value={formatNaira(s?.feesEarnedThisWeek)}
            footerIcon="savings" footerText={s ? `${formatNaira(s.feesEarnedTotal)} all time` : '…'} footerLink="/admin/fees" />
        </div>
        <div className="col-3">
          <StatCard loading={isLoading} color="warning" icon="lock_clock" category="Money held now" value={formatNaira(s?.heldNow)}
            footerIcon="arrow_forward" footerText="View wallets" footerLink="/admin/wallets" />
        </div>
      </div>
      <div className="row" style={{ marginTop: 20 }}>
        <div className="col-3">
          <StatCard loading={isLoading} color={s?.openDisputes ? 'danger' : 'success'} icon="gavel" category="Held fees to review" value={s?.openDisputes}
            footerIcon="arrow_forward" footerText="Review queue" footerLink="/admin/requests/held" />
        </div>
        <div className="col-3">
          <StatCard loading={isLoading} color="warning" icon="fact_check" category="Pending verifications" value={s?.pendingVerifications}
            footerIcon="arrow_forward" footerText="Review artisans" footerLink="/admin/artisans" />
        </div>
        <div className="col-3">
          <StatCard loading={isLoading} color="primary" icon="people" category="Users" value={s?.totalUsers}
            footerIcon="arrow_forward" footerText="View users" footerLink="/admin/users" />
        </div>
        <div className="col-3">
          <StatCard loading={isLoading} color="info" icon="construction" category="Artisans" value={s?.totalArtisans}
            footerIcon="wifi_tethering" footerText={s ? `${s.onlineArtisans} online now` : '…'} footerLink="/admin/artisans" />
        </div>
      </div>

      <div className="card" style={{ marginTop: 8 }}>
        <div className="card-header-primary" style={{ margin: 0, borderRadius: '6px 6px 0 0', padding: '14px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h4 className="card-title-white" style={{ fontSize: 15, margin: 0 }}>Recent service requests</h4>
          <Link to="/admin/requests" style={{ color: '#fff', fontSize: 13 }}>View all</Link>
        </div>
        <div className="card-body">
          {isLoading ? <Spinner /> : !s?.recentRequests?.length ? (
            <EmptyState icon="receipt_long" message="No requests yet." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Requested</th><th>User</th><th>Artisan</th><th>Category</th><th>Status</th></tr></thead>
                <tbody>
                  {s.recentRequests.map(r => (
                    <tr key={r.id} className="clickable-row" onClick={() => openRequest(r.id)}>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(r.createdAt)}</td>
                      <td><div className="person-chip"><Avatar person={r.user} size={28} />{personName(r.user)}</div></td>
                      <td><div className="person-chip"><Avatar person={r.artisan} size={28} />{personName(r.artisan)}</div></td>
                      <td>{r.category?.name}</td>
                      <td><StatusBadge status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      {modals}
    </div>
  );
}
