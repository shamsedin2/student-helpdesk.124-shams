// Reports / Statistics page (stretch goal: charts).
import { useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, AreaChart, Area, Legend, LabelList,
} from 'recharts';
import { Inbox, CircleCheck, Timer, Activity, Table } from 'lucide-react';
import { api } from '../api';
import { ErrorBox, Loading, PageHeader, StatCard, useAsync, RoleBadge } from '../components/ui';
import { formatHours } from '../utils/format';

// Colors checked for color-blind safety and contrast on white.
const C1 = '#3d63c0';
const C2 = '#b8800f';
const AXIS = { fontSize: 12, fill: '#5b6478' };

const PERIODS = [
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
  { value: 90, label: '90 days' },
  { value: 365, label: '1 year' },
  { value: '', label: 'All time' },
];

function TipBox({ active, payload, label, unit = 'tickets' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tip">
      <strong>{label}</strong>
      {payload.map((p) => (
        <div key={p.dataKey}><i style={{ background: p.color }} /> {p.name}: <b>{p.value}</b> {unit}</div>
      ))}
    </div>
  );
}

function ChartCard({ title, subtitle, children, table }) {
  const [showTable, setShowTable] = useState(false);
  return (
    <section className="card chart-card">
      <div className="card-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="muted small">{subtitle}</p>}
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => setShowTable(!showTable)} aria-pressed={showTable}>
          <Table size={15} /> {showTable ? 'Chart' : 'Table'}
        </button>
      </div>
      {showTable ? <div className="table-wrap">{table}</div> : children}
    </section>
  );
}

function SimpleTable({ head, rows }) {
  return (
    <table className="table">
      <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}

function HBar({ data, height }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ left: 0, right: 36, top: 4, bottom: 4 }} barCategoryGap={6}>
        <CartesianGrid horizontal={false} stroke="#eef1f6" />
        <XAxis type="number" allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="name" width={140} tick={AXIS} axisLine={false} tickLine={false} />
        <Tooltip content={<TipBox />} cursor={{ fill: 'rgba(15,35,71,0.05)' }} />
        <Bar dataKey="value" name="Tickets" fill={C1} radius={[0, 4, 4, 0]} maxBarSize={22}>
          <LabelList dataKey="value" position="right" style={{ fontSize: 12, fill: '#1c2333', fontWeight: 600 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export default function Reports() {
  const [days, setDays] = useState(30);
  const { data, error, loading, reload } = useAsync(() => api.detailedReport(days), [days]);

  const fmtPeriod = (p) => {
    const d = new Date(p);
    return data?.bucket === 'month'
      ? d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' })
      : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  const t = data?.totals;
  const overTime = (data?.overTime || []).map((r) => ({ ...r, label: fmtPeriod(r.period) }));

  return (
    <>
      <PageHeader title="Reports" subtitle="How many tickets come in, what they're about, and how fast they get fixed." />

      <div className="segmented" role="radiogroup" aria-label="Time period">
        {PERIODS.map((p) => (
          <button key={p.label} role="radio" aria-checked={days === p.value} className={days === p.value ? 'active' : ''} onClick={() => setDays(p.value)}>
            {p.label}
          </button>
        ))}
      </div>

      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : data && (
        <div className={loading ? 'is-refreshing' : ''}>
          <div className="stats-grid stats-grid-4">
            <StatCard label="Tickets submitted" value={t.total} icon={Inbox} tone="blue" />
            <StatCard label="Resolved or closed" value={t.resolved} icon={CircleCheck} tone="green"
              hint={t.total ? `${Math.round((t.resolved / t.total) * 100)}% of all tickets` : null} />
            <StatCard label="Still active" value={t.active} icon={Activity} tone="purple" />
            <StatCard label="Avg. time to resolve" value={formatHours(t.avg_resolution_hours)} icon={Timer} tone="gold"
              hint={t.median_resolution_hours != null ? `Median ${formatHours(t.median_resolution_hours)}` : null} />
          </div>

          <ChartCard
            title="Tickets over time"
            subtitle={`Tickets submitted per ${data.bucket}, and how many of those are now resolved.`}
            table={<SimpleTable head={['Period', 'Submitted', 'Resolved']} rows={overTime.map((r) => [r.label, r.created, r.resolved])} />}
          >
            {overTime.length ? (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={overTime} margin={{ left: -16, right: 12, top: 8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={C1} stopOpacity={0.22} />
                      <stop offset="100%" stopColor={C1} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#eef1f6" />
                  <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} minTickGap={16} />
                  <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
                  <Tooltip content={<TipBox />} cursor={{ stroke: '#c5ccda', strokeDasharray: '3 3' }} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} />
                  <Area type="linear" dataKey="created" name="Submitted" stroke={C1} strokeWidth={2} fill="url(#g1)" dot={overTime.length <= 31 ? { r: 3 } : false} activeDot={{ r: 5 }} />
                  <Area type="linear" dataKey="resolved" name="Resolved" stroke={C2} strokeWidth={2} fill="none" dot={overTime.length <= 31 ? { r: 3 } : false} activeDot={{ r: 5 }} />
                </AreaChart>
              </ResponsiveContainer>
            ) : <p className="muted center">No tickets in this period.</p>}
          </ChartCard>

          <div className="two-col">
            <ChartCard
              title="By category"
              subtitle="Which problems happen most often."
              table={<SimpleTable head={['Category', 'Tickets', 'Avg. resolve']} rows={data.byCategory.map((r) => [r.name, r.value, formatHours(r.avg_hours)])} />}
            >
              <HBar data={data.byCategory} height={300} />
            </ChartCard>

            <ChartCard
              title="By status"
              subtitle="Where tickets are in the workflow."
              table={<SimpleTable head={['Status', 'Tickets']} rows={data.byStatus.map((r) => [r.name, r.value])} />}
            >
              <HBar data={data.byStatus} height={200} />
              <h3 className="sub-h">By priority</h3>
              <HBar data={data.byPriority} height={170} />
            </ChartCard>
          </div>

          <ChartCard
            title="Average time to resolve, by category"
            subtitle="Lower is better. Categories with no resolved tickets are not shown."
            table={<SimpleTable head={['Category', 'Avg. hours']} rows={data.byCategory.filter((r) => r.avg_hours != null).map((r) => [r.name, r.avg_hours])} />}
          >
            {data.byCategory.some((r) => r.avg_hours != null) ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={data.byCategory.filter((r) => r.avg_hours != null).map((r) => ({ ...r, hours: Number(r.avg_hours) }))}
                  margin={{ left: -10, right: 8, top: 28, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#eef1f6" />
                  <XAxis dataKey="name" tick={{ ...AXIS, fontSize: 11 }} axisLine={false} tickLine={false} interval={0} height={50}
                    tickFormatter={(v) => (v.length > 12 ? v.split(/[ /]/)[0] : v)} />
                  <YAxis tick={AXIS} axisLine={false} tickLine={false} unit="h" />
                  <Tooltip content={<TipBox unit="hours" />} cursor={{ fill: 'rgba(15,35,71,0.05)' }} />
                  <Bar dataKey="hours" name="Average" fill={C2} radius={[4, 4, 0, 0]} maxBarSize={44}>
                    <LabelList dataKey="hours" position="top" formatter={(v) => (v < 10 ? `${v.toFixed(1)}h` : `${Math.round(v)}h`)} style={{ fontSize: 11, fill: '#1c2333', fontWeight: 600 }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : <p className="muted center">No resolved tickets in this period.</p>}
          </ChartCard>

          <section className="card">
            <div className="card-head"><h2>Technician workload</h2></div>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Technician</th><th>Active</th><th>Resolved</th><th>Avg. resolve time</th></tr></thead>
                <tbody>
                  {data.technicians.map((tech) => (
                    <tr key={tech.user_id}>
                      <td><strong>{tech.name}</strong> <RoleBadge role={tech.role} /></td>
                      <td>{tech.active}</td>
                      <td>{tech.resolved}</td>
                      <td>{formatHours(tech.avg_hours)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
