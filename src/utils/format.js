// src/utils/format.js
// Display helpers shared by the dashboard pages.

const naira = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 2 });

export function formatNaira(value) {
  if (value == null || Number.isNaN(Number(value))) return '—';
  return naira.format(Number(value)).replace('NGN', '₦');
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-NG', {
    day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

export function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-NG', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function personName(p) {
  if (!p) return '—';
  return `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim() || p.email || '—';
}

export function apiError(err, fallback = 'Something went wrong. Try again.') {
  return err?.response?.data?.error?.message ?? fallback;
}

// Human labels for wallet transaction types.
export const TX_TYPE_LABEL = {
  FUND: 'Top-up',
  PLATFORM_FEE: 'Platform fee',
  REFUND: 'Refund',
  ADJUSTMENT: 'Adjustment',
  XP_CREDIT: 'XP credit',
};
