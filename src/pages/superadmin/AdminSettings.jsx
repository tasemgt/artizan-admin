// src/pages/superadmin/AdminSettings.jsx
// Platform Settings: values that used to need a Render env change and a
// redeploy. The API re-reads them within a minute on every instance.
// GET/PATCH /admin/settings.

import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../../api/axiosClient';
import { PageHeader, Spinner, EmptyState } from '../../components/shared';
import { formatDateTime, formatNaira, apiError } from '../../utils/format';

const META = {
  artisanRequestFeeNgn: {
    label: 'Artisan request fee',
    unit: '₦',
    help: 'Held from the artisan when they accept a request and charged when the user confirms completion. Artisans with less than this available are hidden from matching. Requests already made keep the fee they were made with.',
    step: 50,
  },
  farArtisanRadiusKm: {
    label: 'Artisan search radius',
    unit: 'km',
    help: 'How far from the user the app looks for online artisans.',
    step: 1,
  },
};

const SOURCE_LABEL = {
  dashboard: (s) => `Set here ${formatDateTime(s.updatedAt)}`,
  env: () => 'From the server environment (not changed here yet)',
  default: () => 'Built-in default (not changed here yet)',
};

export default function AdminSettings() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => (await axiosClient.get('/admin/settings')).data.data,
  });
  const [values, setValues] = useState({});
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (data) setValues(Object.fromEntries(data.map(s => [s.key, String(s.value)])));
  }, [data]);

  const mutation = useMutation({
    mutationFn: (body) => axiosClient.patch('/admin/settings', body),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['admin-settings'] }); setSaved(true); },
  });

  if (isLoading) return <Spinner />;
  if (isError || !data) return <EmptyState icon="error_outline" message="Could not load settings." />;

  const changed = data.filter(s => values[s.key] !== undefined && Number(values[s.key]) !== s.value);
  const invalid = data.find(s => {
    const v = values[s.key];
    return v === '' || Number.isNaN(Number(v)) || Number(v) < s.min || Number(v) > s.max;
  });

  const save = (e) => {
    e.preventDefault();
    setSaved(false);
    mutation.mutate(Object.fromEntries(changed.map(s => [s.key, Number(values[s.key])])));
  };

  return (
    <div>
      <PageHeader title="Platform Settings" subtitle="Changes take effect within a minute, no redeploy needed." />
      <div className="card" style={{ maxWidth: 680 }}>
        <form className="card-body" onSubmit={save}>
          {data.map(s => {
            const m = META[s.key] ?? { label: s.key, unit: '', help: '' };
            const v = values[s.key] ?? '';
            const bad = v === '' || Number.isNaN(Number(v)) || Number(v) < s.min || Number(v) > s.max;
            return (
              <div key={s.key} className="form-group" style={{ marginBottom: 28 }}>
                <label className="form-label" htmlFor={s.key}>{m.label}</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, maxWidth: 260 }}>
                  {m.unit === '₦' && <span style={{ color: '#555' }}>₦</span>}
                  <input id={s.key} className="form-control" type="number" step={m.step} min={s.min} max={s.max}
                    value={v} onChange={e => { setValues(x => ({ ...x, [s.key]: e.target.value })); setSaved(false); }} />
                  {m.unit !== '₦' && <span style={{ color: '#555' }}>{m.unit}</span>}
                </div>
                <p style={{ fontSize: 13, color: '#777', margin: '8px 0 2px' }}>{m.help}</p>
                <p style={{ fontSize: 12, color: bad ? '#c62828' : '#aaa', margin: 0 }}>
                  {bad
                    ? `Must be between ${m.unit === '₦' ? formatNaira(s.min) : s.min} and ${m.unit === '₦' ? formatNaira(s.max) : `${s.max} ${m.unit}`}.`
                    : `${SOURCE_LABEL[s.source](s)} · default ${m.unit === '₦' ? formatNaira(s.default) : `${s.default} ${m.unit}`}`}
                </p>
              </div>
            );
          })}
          {mutation.isError && <div className="alert alert-danger">{apiError(mutation.error, 'Could not save settings.')}</div>}
          {saved && !changed.length && <div className="alert alert-success">Saved. The app picks it up within a minute.</div>}
          <button type="submit" className="btn btn-primary" disabled={!changed.length || !!invalid || mutation.isPending}>
            {mutation.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </form>
      </div>
    </div>
  );
}
