// src/components/admin/RequestDetailModal.jsx
// Everything about one service request: people, timeline, both fees (an
// admin can release, charge or refund either fee at any stage), the settlement
// history, rating, chat transcript and wallet entries.
// GET /admin/service-requests/:id, POST /admin/service-requests/:id/settle-fee.

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../../api/axiosClient';
import { Modal, Spinner, StatusBadge, Avatar, DetailRow, SectionTitle } from '../shared';
import { formatNaira, formatDateTime, personName, apiError, TX_TYPE_LABEL } from '../../utils/format';

const SETTLED_LABEL = { RELEASE: 'Released', CAPTURE: 'Charged', REFUND: 'Refunded', CHARGE: 'Charged' };

const CANCELLED = ['USER_CANCELLED', 'ARTISAN_CANCELLED', 'ARTISAN_REJECTED'];

function Timeline({ r }) {
  const steps = [
    { label: 'Requested', at: r.createdAt },
    r.acceptedAt && { label: 'Artisan accepted', at: r.acceptedAt },
    r.arrivedAt && { label: 'Artisan arrived', at: r.arrivedAt },
    r.completedAt && { label: 'Completed', at: r.completedAt },
    CANCELLED.includes(r.status) && {
      label: r.cancelledBy === 'ADMIN'
        ? `${r.status === 'ARTISAN_REJECTED' ? 'Declined' : 'Cancelled'} by Artizan support`
        : r.status === 'ARTISAN_REJECTED' ? 'Declined by artisan' : `Cancelled by ${r.cancelledBy === 'ARTISAN' ? 'artisan' : 'user'}`,
      at: r.updatedAt, bad: true,
      extra: r.cancellationReason ? `“${r.cancellationReason}”` : null,
    },
    r.status === 'EXPIRED' && {
      label: r.cancelledBy === 'ADMIN' ? 'Expired (set by Artizan support)' : 'Expired — artisan never responded',
      at: r.updatedAt, bad: true,
    },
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

// One entry per admin fee action (see feeActionsFor in the API's admin.ts).
const FEE_ACTIONS = {
  RELEASE: {
    label: 'Release hold', icon: 'undo', btn: 'btn-outline', confirmBtn: 'btn-primary', alert: 'alert-info',
    explain: (amt, who) => `The ${amt} hold is lifted and goes back to ${who}'s available balance. Nothing is charged.`,
  },
  CAPTURE: {
    label: 'Charge hold', icon: 'payments', btn: 'btn-danger', confirmBtn: 'btn-danger', alert: 'alert-warning',
    explain: (amt, who) => `The ${amt} hold is deducted from ${who}'s wallet as platform revenue.`,
  },
  REFUND: {
    label: 'Refund', icon: 'currency_exchange', btn: 'btn-outline', confirmBtn: 'btn-primary', alert: 'alert-info',
    explain: (amt, who) => `${amt} is credited back to ${who}'s wallet, reversing the charge.`,
  },
  CHARGE: {
    label: 'Charge', icon: 'payments', btn: 'btn-danger', confirmBtn: 'btn-danger', alert: 'alert-warning',
    explain: (amt, who) => `${amt} is taken from ${who}'s available balance as platform revenue. It fails if they don't have that much available.`,
  },
};

const IN_PROGRESS = ['PENDING', 'ARTISAN_ACCEPTED', 'ARTISAN_ARRIVED', 'ARTISAN_COMPLETED', 'USER_COMPLETED'];

// Older API (before feeActions): only a HELD fee on an ended request.
function actionsFor(r, party, status) {
  if (r.feeActions) return r.feeActions[party] ?? [];
  return status === 'HELD' && r.canSettle ? ['RELEASE', 'CAPTURE'] : [];
}

function SettleForm({ requestId, party, amount, actions, inProgress, onDone }) {
  const queryClient = useQueryClient();
  const [action, setAction] = useState(null);
  const [note, setNote] = useState('');
  const mutation = useMutation({
    mutationFn: () => axiosClient.post(`/admin/service-requests/${requestId}/settle-fee`, { party, action, note: note.trim() }),
    onSuccess: () => {
      setAction(null);
      setNote('');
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
      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        {actions.map(a => (
          <button key={a} className={`btn btn-sm ${FEE_ACTIONS[a].btn}`} onClick={() => setAction(a)}>
            <span className="material-icons" style={{ fontSize: 16 }}>{FEE_ACTIONS[a].icon}</span> {FEE_ACTIONS[a].label}
          </button>
        ))}
      </div>
    );
  }
  const cfg = FEE_ACTIONS[action];
  const who = party === 'USER' ? 'the user' : 'the artisan';
  return (
    <div style={{ marginTop: 10 }}>
      <div className={`alert ${cfg.alert}`} style={{ marginBottom: 8, fontSize: 13 }}>
        {cfg.explain(formatNaira(amount), who)}
        {inProgress && ' The request is still in progress: this decision stands, and finishing or cancelling the request won\'t change this fee afterwards.'}
        {' '}They'll get a notification.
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
          className={`btn btn-sm ${cfg.confirmBtn}`}
          disabled={note.trim().length < 3 || mutation.isPending}
          onClick={() => mutation.mutate()}
        >
          {mutation.isPending ? 'Saving…' : `${cfg.label} ${formatNaira(amount)}`}
        </button>
      </div>
    </div>
  );
}

// Labels for the statuses an admin can set (the API sends settableStatuses).
const SETTABLE_LABEL = {
  PENDING:           'Waiting for the artisan',
  ARTISAN_ACCEPTED:  'Accepted — artisan on the way',
  ARTISAN_ARRIVED:   'Arrived — work in progress',
  ARTISAN_COMPLETED: 'Artisan finished — awaiting confirmation',
  COMPLETED:         'Completed',
  USER_CANCELLED:    'Cancelled (user side)',
  ARTISAN_CANCELLED: 'Cancelled (artisan side)',
  ARTISAN_REJECTED:  'Declined',
  EXPIRED:           'Expired',
};

function StatusChangeForm({ r }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [note, setNote] = useState('');
  const mutation = useMutation({
    mutationFn: () => axiosClient.patch(`/admin/service-requests/${r.id}/status`, { status, note: note.trim() }),
    onSuccess: () => {
      setOpen(false); setStatus(''); setNote('');
      queryClient.invalidateQueries({ queryKey: ['admin-request', r.id] });
      queryClient.invalidateQueries({ queryKey: ['admin-requests'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
  });
  const options = r.settableStatuses ?? [];
  if (!options.length) return null;

  if (!open) {
    return (
      <button className="btn btn-sm btn-outline" onClick={() => setOpen(true)}>
        <span className="material-icons" style={{ fontSize: 16 }}>edit</span> Change status
      </button>
    );
  }
  return (
    <div className="fee-card" style={{ marginTop: 12 }}>
      <div className="detail-label" style={{ marginTop: 0 }}>Set a new status</div>
      <select className="form-control" value={status} onChange={e => setStatus(e.target.value)} style={{ marginBottom: 10 }}>
        <option value="">Choose a status…</option>
        {options.map(st => <option key={st} value={st}>{SETTABLE_LABEL[st] ?? st}</option>)}
      </select>
      {status && (
        <div className="alert alert-warning" style={{ marginBottom: 8, fontSize: 13 }}>
          Both the user and the artisan are notified, and their apps follow the new status.
          {' '}No money moves: settle the fees below separately if needed.
        </div>
      )}
      <textarea
        className="textarea"
        placeholder="Note (required) — why you're changing it. Both people see this."
        value={note}
        onChange={e => setNote(e.target.value)}
        maxLength={500}
      />
      {mutation.isError && <div className="alert alert-danger" style={{ marginTop: 8 }}>{apiError(mutation.error)}</div>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
        <button className="btn btn-sm btn-ghost" onClick={() => { setOpen(false); mutation.reset(); }} disabled={mutation.isPending}>Cancel</button>
        <button
          className="btn btn-sm btn-primary"
          disabled={!status || note.trim().length < 3 || mutation.isPending}
          onClick={() => mutation.mutate()}
        >
          {mutation.isPending ? 'Saving…' : 'Set status'}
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
  const actions = actionsFor(r, party, status);
  const inProgress = IN_PROGRESS.includes(r.status);
  const stuck = status === 'HELD' && !inProgress && r.status !== 'COMPLETED';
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
        {!heldAt && !deductedAt && status === 'PENDING' && (isUser ? 'Held when the artisan arrives.' : 'Held when the artisan accepts.')}
      </div>
      {stuck && (
        <div style={{ fontSize: 12, color: '#e65100', marginTop: 8 }}>
          Still held after the request ended — decide what happens to it.
        </div>
      )}
      {actions.length > 0 && (
        <SettleForm requestId={r.id} party={party} amount={amount} actions={actions} inProgress={inProgress} />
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
          <div style={{ marginTop: 10 }}>
            <StatusChangeForm r={r} />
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

          {r.statusChanges?.length > 0 && (
            <>
              <SectionTitle>Status changed by admin</SectionTitle>
              {r.statusChanges.map(c => (
                <div key={c.id} className="alert alert-info" style={{ marginBottom: 8, fontSize: 13 }}>
                  <strong>{SETTABLE_LABEL[c.fromStatus] ?? c.fromStatus} → {SETTABLE_LABEL[c.toStatus] ?? c.toStatus}</strong>
                  {' '}by {c.adminName} · {formatDateTime(c.createdAt)}
                  <div style={{ marginTop: 4, color: '#3c4858' }}>“{c.note}”</div>
                </div>
              ))}
            </>
          )}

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
                  <strong>{SETTLED_LABEL[s.action] ?? s.action} {formatNaira(s.amount)}</strong>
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
