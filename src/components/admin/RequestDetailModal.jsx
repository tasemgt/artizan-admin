// src/components/admin/RequestDetailModal.jsx
// Everything about one service request: people, timeline, both fees (with
// Release / Charge for a hold stuck after a cancellation), the settlement
// history, rating, chat transcript and wallet entries.
// GET /admin/service-requests/:id, POST /admin/service-requests/:id/settle-fee.

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../../api/axiosClient';
import { Modal, Spinner, StatusBadge, Avatar, DetailRow, SectionTitle } from '../shared';
import { formatNaira, formatDateTime, personName, apiError, TX_TYPE_LABEL } from '../../utils/format';

const CANCELLED = ['USER_CANCELLED', 'ARTISAN_CANCELLED', 'ARTISAN_REJECTED'];

function Timeline({ r }) {
  const steps = [
    { label: 'Requested', at: r.createdAt },
    r.acceptedAt && { label: 'Artisan accepted', at: r.acceptedAt },
    r.arrivedAt && { label: 'Artisan arrived', at: r.arrivedAt },
    r.completedAt && { label: 'Completed', at: r.completedAt },
    CANCELLED.includes(r.status) && {
      label: r.status === 'ARTISAN_REJECTED' ? 'Declined by artisan' : `Cancelled by ${r.cancelledBy === 'ARTISAN' ? 'artisan' : 'user'}`,
      at: r.updatedAt, bad: true,
      extra: r.cancellationReason ? `“${r.cancellationReason}”` : null,
    },
    r.status === 'EXPIRED' && { label: 'Expired — artisan never responded', at: r.updatedAt, bad: true },
  ].filter(Boolean);
  return (
    <ul className="timeline">
      {steps.map(s => (
        <li key={s.label} className={s.bad ? 'timeline-bad' : undefined}>
          {s.label}
          {s.extra && <div style={{ color: '#3c4858' }}>{s.extra}</div>}
          <time>{formatDateTime(s.at)}</time>
        </li>
      ))}
    </ul>
  );
}

function SettleForm({ requestId, party, amount, onDone }) {
  const queryClient = useQueryClient();
  const [action, setAction] = useState(null);
  const [note, setNote] = useState('');
  const mutation = useMutation({
    mutationFn: () => axiosClient.post(`/admin/service-requests/${requestId}/settle-fee`, { party, action, note: note.trim() }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-request', requestId] });
      queryClient.invalidateQueries({ queryKey: ['admin-requests'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin-wallets'] });
      queryClient.invalidateQueries({ queryKey: ['admin-transactions'] });
      onDone?.();
    },
  });

  if (!action) {
    return (
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button className="btn btn-sm btn-outline" onClick={() => setAction('RELEASE')}>
          <span className="material-icons" style={{ fontSize: 16 }}>undo</span> Release (refund)
        </button>
        <button className="btn btn-sm btn-danger" onClick={() => setAction('CAPTURE')}>
          <span className="material-icons" style={{ fontSize: 16 }}>payments</span> Charge
        </button>
      </div>
    );
  }
  const who = party === 'USER' ? 'the user' : 'the artisan';
  return (
    <div style={{ marginTop: 10 }}>
      <div className={`alert ${action === 'RELEASE' ? 'alert-info' : 'alert-warning'}`} style={{ marginBottom: 8, fontSize: 13 }}>
        {action === 'RELEASE'
          ? `${formatNaira(amount)} goes back to ${who}'s available balance.`
          : `${formatNaira(amount)} is deducted from ${who}'s wallet as platform revenue.`}
        {' '}They'll get a notification. This can't be undone.
      </div>
      <textarea
        className="textarea"
        placeholder="Note (required) — why you're settling it this way"
        value={note}
        onChange={e => setNote(e.target.value)}
        maxLength={500}
        autoFocus
      />
      {mutation.isError && <div className="alert alert-danger" style={{ marginTop: 8 }}>{apiError(mutation.error)}</div>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
        <button className="btn btn-sm btn-ghost" onClick={() => { setAction(null); mutation.reset(); }} disabled={mutation.isPending}>Back</button>
        <button
          className={`btn btn-sm ${action === 'RELEASE' ? 'btn-primary' : 'btn-danger'}`}
          disabled={note.trim().length < 3 || mutation.isPending}
          onClick={() => mutation.mutate()}
        >
          {mutation.isPending ? 'Saving…' : action === 'RELEASE' ? `Release ${formatNaira(amount)}` : `Charge ${formatNaira(amount)}`}
        </button>
      </div>
    </div>
  );
}

function FeeCard({ r, party }) {
  const isUser = party === 'USER';
  const amount = isUser ? r.platformFeeUser : r.platformFeeArtisan;
  const status = isUser ? r.feeStatus : r.artisanFeeStatus;
  const heldAt = isUser ? r.feeHeldAt : r.artisanFeeHeldAt;
  const deductedAt = isUser ? r.feeDeductedAt : r.artisanFeeDeductedAt;
  const stuck = status === 'HELD' && r.canSettle;
  return (
    <div className="fee-card" style={stuck ? { borderColor: '#ffb74d', background: '#fffaf2' } : undefined}>
      <div className="fee-card-head">
        <span className="detail-label" style={{ margin: 0 }}>{isUser ? "User's platform fee" : "Artisan's request fee"}</span>
        <StatusBadge status={status} label={status === 'PENDING' ? 'Not charged' : undefined} />
      </div>
      <div className="fee-card-amount money">{formatNaira(amount)}</div>
      <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
        {heldAt && <>Held {formatDateTime(heldAt)}<br /></>}
        {deductedAt && <>Charged {formatDateTime(deductedAt)}</>}
        {!heldAt && !deductedAt && (isUser ? 'Held when the artisan arrives.' : 'Held when the artisan accepts.')}
      </div>
      {stuck && (
        <>
          <div style={{ fontSize: 12, color: '#e65100', marginTop: 8 }}>
            Still held after the request ended — decide what happens to it.
          </div>
          <SettleForm requestId={r.id} party={party} amount={amount} />
        </>
      )}
    </div>
  );
}

function Person({ label, person, onOpen }) {
  return (
    <div>
      <div className="detail-label">{label}</div>
      {person ? (
        <div className="person-chip" style={{ marginTop: 4 }}>
          <Avatar person={person} size={38} />
          <div>
            {onOpen
              ? <a href="#" onClick={e => { e.preventDefault(); onOpen(); }} style={{ color: 'var(--color-primary)', fontWeight: 500 }}>{personName(person)}</a>
              : <span style={{ fontWeight: 500 }}>{personName(person)}</span>}
            {person.isActive === false && <> <StatusBadge status="SUSPENDED" /></>}
            <small>{person.email} · {person.phoneNumber}</small>
          </div>
        </div>
      ) : <div className="muted">—</div>}
    </div>
  );
}

export default function RequestDetailModal({ requestId, onClose, onOpenPerson }) {
  const { data: r, isLoading, isError } = useQuery({
    queryKey: ['admin-request', requestId],
    queryFn: async () => (await axiosClient.get(`/admin/service-requests/${requestId}`)).data.data,
  });

  return (
    <Modal title="Service Request" onClose={onClose} width={820}>
      {isLoading ? <Spinner /> : isError || !r ? (
        <div className="alert alert-danger">Could not load this request.</div>
      ) : (
        <>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div style={{ fontSize: 18, color: '#3c4858' }}>{r.category?.name ?? 'Service'}</div>
              <div className="muted" style={{ fontSize: 12, fontFamily: 'monospace' }}>{r.id}</div>
            </div>
            <StatusBadge status={r.status} />
          </div>

          <div className="detail-grid" style={{ marginTop: 16, rowGap: 14 }}>
            <Person label="User" person={r.user} onOpen={onOpenPerson && r.user ? () => onOpenPerson('user', r.user.id) : null} />
            <Person label="Artisan" person={r.artisan} onOpen={onOpenPerson && r.artisan ? () => onOpenPerson('artisan', r.artisan.id) : null} />
          </div>

          <div className="detail-grid" style={{ marginTop: 8 }}>
            <DetailRow label="Mode">{r.requestType === 'COMMUNITY'
              ? `Community${r.community ? ` — ${r.community.name}` : r.communityNameFreeText ? ` — ${r.communityNameFreeText} (not listed)` : ''}`
              : 'Independent'}</DetailRow>
            <DetailRow label="Address">{r.requestAddress}</DetailRow>
          </div>

          <div className="row" style={{ marginTop: 4 }}>
            <div className="col-6">
              <SectionTitle>Timeline</SectionTitle>
              <Timeline r={r} />
            </div>
            <div className="col-6">
              <SectionTitle>Rating</SectionTitle>
              {r.rating ? (
                <div>
                  <span style={{ color: '#ff9800', fontSize: 18, letterSpacing: 2 }}>
                    {'★'.repeat(r.rating.score)}<span style={{ color: '#ddd' }}>{'★'.repeat(5 - r.rating.score)}</span>
                  </span>
                  {r.rating.comment && <p style={{ margin: '6px 0 0', fontSize: 13 }}>“{r.rating.comment}”</p>}
                </div>
              ) : <div className="muted" style={{ fontSize: 13 }}>Not rated.</div>}
            </div>
          </div>

          <SectionTitle>Fees</SectionTitle>
          <div className="detail-grid" style={{ gap: 12 }}>
            <FeeCard r={r} party="USER" />
            <FeeCard r={r} party="ARTISAN" />
          </div>

          {r.settlements?.length > 0 && (
            <>
              <SectionTitle>Settled by admin</SectionTitle>
              {r.settlements.map(s => (
                <div key={s.id} className="alert alert-info" style={{ marginBottom: 8, fontSize: 13 }}>
                  <strong>{s.action === 'RELEASE' ? 'Released' : 'Charged'} {formatNaira(s.amount)}</strong>
                  {' '}({s.party === 'USER' ? "user's fee" : "artisan's fee"}) by {s.adminName} · {formatDateTime(s.createdAt)}
                  <div style={{ marginTop: 4, color: '#3c4858' }}>“{s.note}”</div>
                </div>
              ))}
            </>
          )}

          {r.transactions?.length > 0 && (
            <>
              <SectionTitle>Wallet entries</SectionTitle>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>When</th><th>Wallet</th><th>Type</th><th>Amount</th><th>Status</th></tr></thead>
                  <tbody>
                    {r.transactions.map(t => (
                      <tr key={t.id}>
                        <td>{formatDateTime(t.createdAt)}</td>
                        <td>{personName(t.owner)} <span className="muted">({t.ownerType === 'USER' ? 'user' : 'artisan'})</span></td>
                        <td>{TX_TYPE_LABEL[t.type] ?? t.type}</td>
                        <td className="money">{formatNaira(t.amount)}</td>
                        <td><StatusBadge status={t.status} label={t.status === 'PENDING' && t.type === 'PLATFORM_FEE' ? 'Held' : undefined} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <SectionTitle>Chat {r.conversation ? `(${r.conversation.messages.length})` : ''}</SectionTitle>
          {!r.conversation?.messages?.length ? (
            <div className="muted" style={{ fontSize: 13 }}>No messages.</div>
          ) : (
            <div className="chat-log">
              {r.conversation.messages.map(m => (
                <div key={m.id} className={`chat-bubble ${m.senderType === 'USER' ? 'user' : 'artisan'}`}>
                  {m.imageUrl && <a href={m.imageUrl} target="_blank" rel="noreferrer"><img src={m.imageUrl} alt="" /></a>}
                  {m.text}
                  <div className="chat-meta">
                    {m.senderType === 'USER' ? personName(r.user) : personName(r.artisan)} · {formatDateTime(m.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
