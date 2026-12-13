// src/components/admin/PersonDetailModal.jsx
// One user or artisan: profile, suspension, wallet, request stats, recent
// requests and wallet activity; for an artisan also verification (documents
// + approve/reject). GET /admin/{users|artisans}/:id,
// PATCH /admin/{users|artisans}/:id/suspension, PATCH /artisans/:id/verification.

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../../api/axiosClient';
import { Modal, Spinner, StatusBadge, Avatar, DetailRow, SectionTitle } from '../shared';
import { formatNaira, formatDate, formatDateTime, personName, apiError, TX_TYPE_LABEL } from '../../utils/format';

function invalidatePeople(queryClient) {
  ['admin-users', 'admin-artisans', 'admin-person', 'admin-dashboard', 'admin-requests'].forEach(k =>
    queryClient.invalidateQueries({ queryKey: [k] }));
}

function SuspensionPanel({ kind, person }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const suspended = person.isActive === false;
  const mutation = useMutation({
    mutationFn: (body) => axiosClient.patch(`/admin/${kind === 'user' ? 'users' : 'artisans'}/${person.id}/suspension`, body),
    onSuccess: () => { invalidatePeople(queryClient); setOpen(false); setReason(''); },
  });

  if (suspended) {
    return (
      <div className="alert alert-danger" style={{ marginTop: 16 }}>
        <strong>Suspended</strong>{person.suspendedAt ? ` since ${formatDateTime(person.suspendedAt)}` : ''}.
        {person.suspensionReason && <div style={{ marginTop: 4 }}>Reason: “{person.suspensionReason}”</div>}
        {mutation.isError && <div style={{ marginTop: 6 }}>{apiError(mutation.error)}</div>}
        <div style={{ marginTop: 10 }}>
          <button className="btn btn-sm btn-primary" disabled={mutation.isPending} onClick={() => mutation.mutate({ suspended: false })}>
            {mutation.isPending ? 'Saving…' : 'Reinstate account'}
          </button>
        </div>
      </div>
    );
  }
  if (!open) {
    return (
      <div style={{ marginTop: 16 }}>
        <button className="btn btn-sm btn-ghost" onClick={() => setOpen(true)} style={{ color: '#c62828', borderColor: '#ef9a9a' }}>
          <span className="material-icons" style={{ fontSize: 16 }}>block</span> Suspend account
        </button>
      </div>
    );
  }
  return (
    <div className="alert alert-warning" style={{ marginTop: 16 }}>
      Suspending signs {person.firstName} out of the app at once and stops them logging in
      {kind === 'artisan' ? ', takes them offline and hides them from matching' : ''}. Requests already in progress are left as they are.
      <textarea className="textarea" style={{ marginTop: 8, background: '#fff' }} placeholder="Reason (required, kept on the account)"
        value={reason} onChange={e => setReason(e.target.value)} maxLength={500} autoFocus />
      {mutation.isError && <div style={{ marginTop: 6, color: '#c62828' }}>{apiError(mutation.error)}</div>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
        <button className="btn btn-sm btn-ghost" onClick={() => setOpen(false)} disabled={mutation.isPending}>Cancel</button>
        <button className="btn btn-sm btn-danger" disabled={reason.trim().length < 3 || mutation.isPending}
          onClick={() => mutation.mutate({ suspended: true, reason: reason.trim() })}>
          {mutation.isPending ? 'Saving…' : 'Suspend'}
        </button>
      </div>
    </div>
  );
}

function VerificationPanel({ person }) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (status) => axiosClient.patch(`/artisans/${person.id}/verification`, { status }),
    onSuccess: () => invalidatePeople(queryClient),
  });
  return (
    <>
      <SectionTitle action={<StatusBadge status={person.verificationStatus} />}>Verification</SectionTitle>
      {!person.documents?.length ? (
        <p className="muted" style={{ fontSize: 13, margin: 0 }}>No documents were uploaded.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {person.documents.map(doc => (
            <a key={doc.id} href={doc.fileUrl} target="_blank" rel="noreferrer"
              style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--color-primary)', textDecoration: 'none' }}>
              <span className="material-icons" style={{ fontSize: 18 }}>{doc.fileType === 'application/pdf' ? 'picture_as_pdf' : 'image'}</span>
              {doc.fileName ?? 'Document'}
            </a>
          ))}
        </div>
      )}
      {mutation.isError && <div className="alert alert-danger" style={{ marginTop: 10 }}>{apiError(mutation.error, 'Could not update verification status.')}</div>}
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button className="btn btn-sm btn-danger" disabled={mutation.isPending || person.verificationStatus === 'REJECTED'} onClick={() => mutation.mutate('REJECTED')}>Reject</button>
        <button className="btn btn-sm btn-primary" disabled={mutation.isPending || person.verificationStatus === 'APPROVED'} onClick={() => mutation.mutate('APPROVED')}>Approve</button>
      </div>
    </>
  );
}

export default function PersonDetailModal({ kind, id, onClose, onOpenRequest }) {
  const { data: p, isLoading, isError } = useQuery({
    queryKey: ['admin-person', kind, id],
    queryFn: async () => (await axiosClient.get(`/admin/${kind === 'user' ? 'users' : 'artisans'}/${id}`)).data.data,
  });

  return (
    <Modal title={kind === 'user' ? 'User' : 'Artisan'} onClose={onClose} width={760}>
      {isLoading ? <Spinner /> : isError || !p ? (
        <div className="alert alert-danger">Could not load this account.</div>
      ) : (
        <>
          <div className="person-chip">
            <Avatar person={p} size={56} />
            <div>
              <div style={{ fontSize: 17, color: '#3c4858', fontWeight: 500 }}>
                {personName(p)} {p.isActive === false && <StatusBadge status="SUSPENDED" />}
              </div>
              <small>{p.email} · {p.phoneNumber}</small>
              {kind === 'artisan' && (
                <small>
                  {p.category?.name ?? 'No category'} · @{p.username} · {p.isAvailable ? 'Online' : 'Offline'}
                  {p.stats?.ratingCount ? ` · ★ ${Number(p.stats.averageRating).toFixed(1)} (${p.stats.ratingCount})` : ''}
                </small>
              )}
            </div>
          </div>

          <SuspensionPanel kind={kind} person={p} />

          <div className="detail-grid" style={{ marginTop: 8 }}>
            <DetailRow label="Joined">{formatDate(p.createdAt)}</DetailRow>
            <DetailRow label="Email verified">{p.emailVerifiedAt ? formatDate(p.emailVerifiedAt) : 'No'}</DetailRow>
            <DetailRow label="Address">{p.address}</DetailRow>
            <DetailRow label="Gender">{p.gender}</DetailRow>
            {kind === 'artisan' && <DetailRow label="Portfolio">{p.portfolioLink ? <a href={p.portfolioLink} target="_blank" rel="noreferrer">{p.portfolioLink}</a> : null}</DetailRow>}
          </div>

          <SectionTitle>Wallet</SectionTitle>
          <div className="stat-strip">
            <div className="stat-mini"><div className="stat-mini-label">Balance</div><div className="stat-mini-value money">{formatNaira(p.wallet?.balance)}</div></div>
            <div className="stat-mini"><div className="stat-mini-label">Held</div><div className="stat-mini-value money">{formatNaira(p.wallet?.lockedAmount)}</div></div>
            <div className="stat-mini"><div className="stat-mini-label">Available</div><div className="stat-mini-value money">{formatNaira(p.wallet?.availableBalance)}</div></div>
          </div>

          <SectionTitle>Requests</SectionTitle>
          <div className="stat-strip">
            {[['Total', p.stats.total], ['In progress', p.stats.active], ['Completed', p.stats.completed], ['Cancelled', p.stats.cancelled], ['Expired', p.stats.expired]].map(([l, v]) => (
              <div key={l} className="stat-mini"><div className="stat-mini-label">{l}</div><div className="stat-mini-value">{v}</div></div>
            ))}
          </div>
          {p.recentRequests.length > 0 && (
            <div className="table-wrap" style={{ marginTop: 10 }}>
              <table>
                <thead><tr><th>Date</th><th>{kind === 'user' ? 'Artisan' : 'User'}</th><th>Category</th><th>Status</th></tr></thead>
                <tbody>
                  {p.recentRequests.map(r => (
                    <tr key={r.id} className="clickable-row" onClick={() => onOpenRequest?.(r.id)}>
                      <td>{formatDateTime(r.createdAt)}</td>
                      <td>{personName(kind === 'user' ? r.artisan : r.user)}</td>
                      <td>{r.category?.name}</td>
                      <td><StatusBadge status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {p.transactions.length > 0 && (
            <>
              <SectionTitle>Recent wallet activity</SectionTitle>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>When</th><th>Type</th><th>Amount</th><th>Status</th></tr></thead>
                  <tbody>
                    {p.transactions.map(t => (
                      <tr key={t.id}>
                        <td>{formatDateTime(t.createdAt)}</td>
                        <td>{TX_TYPE_LABEL[t.type] ?? t.type}{t.category ? ` · ${t.category}` : ''}</td>
                        <td className={`money ${t.type === 'FUND' ? 'money-pos' : t.type === 'PLATFORM_FEE' ? 'money-neg' : ''}`}>
                          {t.type === 'FUND' ? '+' : t.type === 'PLATFORM_FEE' ? '−' : ''}{formatNaira(t.amount)}
                        </td>
                        <td><StatusBadge status={t.status} label={t.status === 'PENDING' && t.type === 'PLATFORM_FEE' ? 'Held' : undefined} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {kind === 'artisan' && <VerificationPanel person={p} />}
        </>
      )}
    </Modal>
  );
}
