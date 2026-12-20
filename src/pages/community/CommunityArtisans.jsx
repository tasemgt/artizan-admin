// src/pages/community/CommunityArtisans.jsx
// The community admin's Artisan Network: artisans the estate trusts.
// Members get a "Trusted by <community>" badge in the app and are listed
// first for residents searching nearby; nobody is ever blocked.
// Artisans apply from the app (Applications tab) or the admin invites them
// (Find artisans tab: who has worked here before, or a search).
// API: /community-network (see artizan-api/src/routes/communityNetwork.ts).

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../../api/axiosClient';
import { PageHeader, Spinner, EmptyState, Tabs, Avatar } from '../../components/shared';
import { formatDate, personName, apiError } from '../../utils/format';

const TAB_STATUS = { members: 'ACTIVE', applications: 'PENDING_COMMUNITY_APPROVAL', invited: 'PENDING_ARTISAN_APPROVAL' };

function Stars({ rating, count }) {
  if (!count) return <span className="muted">No ratings yet</span>;
  return <span><span style={{ color: '#ff9800' }}>★</span> {Number(rating).toFixed(1)} <span className="muted">({count})</span></span>;
}

function ArtisanCell({ a }) {
  return (
    <div className="person-chip">
      <Avatar person={a} size={38} />
      <div>
        <div style={{ fontWeight: 500 }}>{personName(a)}</div>
        <div className="muted" style={{ fontSize: 12 }}>{a.category?.name ?? 'Artisan'} · @{a.username}</div>
      </div>
    </div>
  );
}

function useNetworkActions() {
  const queryClient = useQueryClient();
  const [error, setError] = useState(null);
  const mutation = useMutation({
    mutationFn: ({ method, url, body }) => axiosClient({ method, url, data: body }),
    onSuccess: () => {
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['community-network'] });
      queryClient.invalidateQueries({ queryKey: ['community-network-discover'] });
    },
    onError: (e) => setError(apiError(e)),
  });
  return { act: mutation.mutate, busy: mutation.isPending, busyId: mutation.variables?.id, error };
}

function MembershipTable({ status, memberships, actions }) {
  const { act, busy, busyId } = actions;
  if (!memberships.length) {
    const msg = {
      ACTIVE: 'No artisans in your network yet. Approve applications or invite artisans from "Find artisans".',
      PENDING_COMMUNITY_APPROVAL: 'No applications waiting. Artisans apply from the Artizan app.',
      PENDING_ARTISAN_APPROVAL: 'No open invites.',
    }[status];
    return <EmptyState icon="construction" message={msg} />;
  }
  const dateLabel = { ACTIVE: 'In network since', PENDING_COMMUNITY_APPROVAL: 'Applied', PENDING_ARTISAN_APPROVAL: 'Invited' }[status];
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Artisan</th><th>Rating</th><th>Jobs here</th><th>Phone</th><th>{dateLabel}</th><th></th></tr></thead>
        <tbody>
          {memberships.map(m => {
            const pending = busy && busyId === m.id;
            return (
              <tr key={m.id}>
                <td><ArtisanCell a={m.artisan} /></td>
                <td><Stars rating={m.artisan.rating} count={m.artisan.totalRatings} /></td>
                <td>{m.jobsHere}</td>
                <td>{m.artisan.phoneNumber}</td>
                <td>{formatDate(status === 'ACTIVE' ? (m.approvedAt ?? m.createdAt) : m.createdAt)}</td>
                <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                  {status === 'PENDING_COMMUNITY_APPROVAL' && (
                    <>
                      <button className="btn btn-sm btn-primary" disabled={busy}
                        onClick={() => act({ id: m.id, method: 'post', url: `/community-network/${m.id}/approve` })}>
                        {pending ? '…' : 'Approve'}
                      </button>{' '}
                      <button className="btn btn-sm btn-ghost" disabled={busy}
                        onClick={() => act({ id: m.id, method: 'post', url: `/community-network/${m.id}/reject` })}>
                        Reject
                      </button>
                    </>
                  )}
                  {status === 'ACTIVE' && (
                    <button className="btn btn-sm btn-ghost" disabled={busy} style={{ color: '#c62828' }}
                      onClick={() => window.confirm(`Remove ${personName(m.artisan)} from your network?`) &&
                        act({ id: m.id, method: 'delete', url: `/community-network/${m.id}` })}>
                      Remove
                    </button>
                  )}
                  {status === 'PENDING_ARTISAN_APPROVAL' && (
                    <button className="btn btn-sm btn-ghost" disabled={busy}
                      onClick={() => act({ id: m.id, method: 'delete', url: `/community-network/${m.id}` })}>
                      Cancel invite
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const STATUS_NOTE = {
  ACTIVE: 'In your network',
  PENDING_ARTISAN_APPROVAL: 'Invited',
  PENDING_COMMUNITY_APPROVAL: 'Has applied — see Applications',
  REJECTED: 'Application rejected',
};

function FindArtisans({ actions }) {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const { data, isLoading, isError } = useQuery({
    queryKey: ['community-network-discover', search],
    queryFn: async () => (await axiosClient.get('/community-network/discover', { params: { search: search || undefined } })).data.data,
  });
  const { act, busy, busyId } = actions;

  return (
    <>
      <form className="filter-bar" onSubmit={e => { e.preventDefault(); setSearch(searchInput.trim()); }}>
        <input className="form-control" type="text" placeholder="Search approved artisans by name, username or trade…"
          value={searchInput} onChange={e => setSearchInput(e.target.value)} />
        <button type="submit" className="btn btn-outline">Search</button>
        {search && <button type="button" className="btn btn-ghost" onClick={() => { setSearch(''); setSearchInput(''); }}>Clear</button>}
      </form>
      <p className="muted" style={{ fontSize: 13, margin: '-8px 0 12px' }}>
        {search ? `Results for “${search}”` : 'Artisans who have taken jobs in your community, most jobs first.'}
        {' '}Invited artisans join once they accept in the Artizan app.
      </p>
      {isLoading ? <Spinner /> : isError ? <EmptyState icon="error_outline" message="Could not load artisans." /> :
        data.artisans.length === 0 ? (
          <EmptyState icon="search_off" message={search ? 'No approved artisans match that search.' : 'No artisans have worked in your community yet. Try a search.'} />
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Artisan</th><th>Rating</th><th>Jobs here</th><th></th></tr></thead>
              <tbody>
                {data.artisans.map(({ artisan: a, jobsHere, membership }) => {
                  const canInvite = !membership || membership.status === 'REJECTED' || membership.status === 'PENDING_COMMUNITY_APPROVAL';
                  return (
                    <tr key={a.id}>
                      <td><ArtisanCell a={a} /></td>
                      <td><Stars rating={a.rating} count={a.totalRatings} /></td>
                      <td>{jobsHere}</td>
                      <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                        {membership && <span className="muted" style={{ fontSize: 12, marginRight: 10 }}>{STATUS_NOTE[membership.status]}</span>}
                        {canInvite && (
                          <button className="btn btn-sm btn-primary" disabled={busy}
                            onClick={() => act({ id: a.id, method: 'post', url: '/community-network/invite', body: { artisanId: a.id } })}>
                            {busy && busyId === a.id ? '…' : membership?.status === 'PENDING_COMMUNITY_APPROVAL' ? 'Approve' : 'Invite'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
    </>
  );
}

export default function CommunityArtisans() {
  const [tab, setTab] = useState('members');
  const actions = useNetworkActions();
  const status = TAB_STATUS[tab];
  const { data, isLoading, isError } = useQuery({
    queryKey: ['community-network', status],
    queryFn: async () => (await axiosClient.get('/community-network', { params: { status } })).data.data,
    enabled: !!status,
  });
  // Counts for the tab labels, kept from the last list loaded.
  const { data: all } = useQuery({
    queryKey: ['community-network', 'counts'],
    queryFn: async () => (await axiosClient.get('/community-network', { params: { status: 'ACTIVE' } })).data.data.counts,
  });

  return (
    <div>
      <PageHeader title="Artisan Network"
        subtitle="Artisans your community trusts. Residents see them as “Trusted by” your community and they're listed first nearby." />
      <div className="card">
        <div className="card-body">
          <Tabs value={tab} onChange={setTab} tabs={[
            { value: 'members', label: 'Members', count: all?.ACTIVE },
            { value: 'applications', label: 'Applications', count: all?.PENDING_COMMUNITY_APPROVAL },
            { value: 'invited', label: 'Invited', count: all?.PENDING_ARTISAN_APPROVAL },
            { value: 'find', label: 'Find artisans' },
          ]} />
          {actions.error && <div className="alert alert-danger" style={{ marginTop: 12 }}>{actions.error}</div>}
          <div style={{ marginTop: 16 }}>
            {tab === 'find' ? <FindArtisans actions={actions} /> :
              isLoading ? <Spinner /> : isError ? <EmptyState icon="error_outline" message="Could not load your network." /> :
                <MembershipTable status={status} memberships={data.memberships} actions={actions} />}
          </div>
        </div>
      </div>
    </div>
  );
}
