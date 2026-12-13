// src/components/admin/MoneySummary.jsx
// Money totals shown above both Wallets & Fees pages. GET /admin/wallets/summary.

import { useQuery } from '@tanstack/react-query';
import axiosClient from '../../api/axiosClient';
import { StatCard } from '../shared';
import { formatNaira } from '../../utils/format';

export default function MoneySummary() {
  const { data: s, isLoading } = useQuery({
    queryKey: ['admin-wallets', 'summary'],
    queryFn: async () => (await axiosClient.get('/admin/wallets/summary')).data.data,
  });
  return (
    <div className="row" style={{ marginTop: 20 }}>
      <div className="col-3">
        <StatCard loading={isLoading} color="primary" icon="account_balance_wallet" category="In wallets"
          value={formatNaira(s?.balanceTotal)} footerIcon="info"
          footerText={s ? `Users ${formatNaira(s.balanceUsers)} · Artisans ${formatNaira(s.balanceArtisans)}` : '…'} />
      </div>
      <div className="col-3">
        <StatCard loading={isLoading} color="warning" icon="lock_clock" category="Held now"
          value={formatNaira(s?.heldNow)} footerIcon="arrow_forward" footerText="Review held fees" footerLink="/admin/requests/held" />
      </div>
      <div className="col-3">
        <StatCard loading={isLoading} color="success" icon="payments" category="Fees earned"
          value={formatNaira(s?.feesEarnedTotal)} footerIcon="date_range" footerText={s ? `${formatNaira(s.feesEarned30d)} in the last 30 days` : '…'} />
      </div>
      <div className="col-3">
        <StatCard loading={isLoading} color="info" icon="add_card" category="Top-ups"
          value={formatNaira(s?.topUpsTotal)} footerIcon="date_range"
          footerText={s ? `${s.topUpsCount} total · ${formatNaira(s.topUps30d)} in 30 days` : '…'} />
      </div>
    </div>
  );
}
