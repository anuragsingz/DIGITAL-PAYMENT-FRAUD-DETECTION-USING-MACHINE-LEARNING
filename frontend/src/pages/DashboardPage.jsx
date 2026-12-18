import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  Info,
  Percent,
  ShieldAlert,
  ShieldX,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import DashboardLayout from '../components/DashboardLayout';
import StatCard from '../components/StatCard';
import { DemoBadge, PredictionBadge } from '../components/StatusBadge';
import { api } from '../services/api';

const DIST_COLORS = {
  Legitimate: '#10b981',
  Suspicious: '#f59e0b',
  Fraudulent: '#f43f5e',
};

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getDashboardStats()
      .then(setData)
      .catch((err) => setError(err.message || 'Failed to load dashboard statistics'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <DashboardLayout title="Risk Monitoring Overview" subtitle="Live transaction analytics from database">
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
        </div>
      </DashboardLayout>
    );
  }

  if (error || !data) {
    return (
      <DashboardLayout title="Risk Monitoring Overview">
        <div className="fg-card border-rose-500/40 p-6 text-rose-300">{error}</div>
      </DashboardLayout>
    );
  }

  const { kpis, distribution, volume_over_time, type_distribution, fraudulent_amounts, recent_suspicious, recent_transactions } = data;

  return (
    <DashboardLayout
      title="Risk Monitoring Overview"
      subtitle="Real-time analytics aggregated from persisted ML predictions"
    >
      {/* Demo Data Disclosure */}
      {kpis.demo_data_count > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-3 text-xs text-cyan-200">
          <div className="flex items-center gap-2.5">
            <Info className="h-4 w-4 shrink-0 text-cyan-400" />
            <span>
              Showing <strong>{kpis.live_data_count}</strong> user-submitted transactions and{' '}
              <strong>{kpis.demo_data_count}</strong> model-scored demonstration records (labeled{' '}
              <span className="font-mono font-semibold">DEMO</span>) for college evaluation.
            </span>
          </div>
          <Link to="/detect" className="font-semibold text-cyan-300 underline hover:text-white">
            Score New Transaction &rarr;
          </Link>
        </div>
      )}

      {/* 6 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          title="Total Transactions Analyzed"
          value={kpis.total_transactions.toLocaleString()}
          subtitle={`${kpis.live_data_count} live · ${kpis.demo_data_count} demo`}
          icon={Activity}
          accent="cyan"
        />
        <StatCard
          title="Legitimate Transactions"
          value={kpis.legitimate_transactions.toLocaleString()}
          subtitle="Cleared (< 35% risk)"
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Fraudulent Transactions"
          value={kpis.fraudulent_transactions.toLocaleString()}
          subtitle="High Risk (>= 70% risk)"
          icon={ShieldX}
          accent="rose"
        />
        <StatCard
          title="Suspicious Transactions"
          value={kpis.suspicious_transactions.toLocaleString()}
          subtitle="Manual review (35% - 69%)"
          icon={AlertTriangle}
          accent="amber"
        />
        <StatCard
          title="Total Transaction Volume"
          value={`$${kpis.total_amount.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
          subtitle={`$${kpis.fraud_amount.toLocaleString(undefined, { maximumFractionDigits: 0 })} flagged high-risk`}
          icon={DollarSign}
          accent="blue"
        />
        <StatCard
          title="Fraud + Suspicious Rate"
          value={`${kpis.fraud_detection_rate_pct}%`}
          subtitle="Share of analyzed transactions flagged"
          icon={Percent}
          accent="indigo"
        />
      </div>

      {/* Charts Row 1 */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Fraud vs Legit Distribution */}
        <div className="fg-card p-5">
          <h2 className="text-sm font-semibold text-white">Prediction Distribution</h2>
          <p className="text-xs text-slate-400">Legitimate vs Suspicious vs Fraudulent</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={distribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={88}
                  paddingAngle={4}
                >
                  {distribution.map((entry) => (
                    <Cell key={entry.name} fill={DIST_COLORS[entry.name] || '#38bdf8'} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#0b1530', borderColor: '#1e336e', borderRadius: 8 }}
                  itemStyle={{ color: '#f1f5f9' }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Transaction Volume & Fraud Trends Over Time */}
        <div className="fg-card p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-white">Transaction & Fraud Trends Over Time</h2>
          <p className="text-xs text-slate-400">Hourly count of legitimate, suspicious, and fraudulent activity</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={volume_over_time}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="bucket" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1530', borderColor: '#1e336e', borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="legit" name="Legitimate" stroke="#10b981" fill="#10b981" fillOpacity={0.2} />
                <Area type="monotone" dataKey="suspicious" name="Suspicious" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.25} />
                <Area type="monotone" dataKey="fraud" name="Fraudulent" stroke="#f43f5e" fill="#f43f5e" fillOpacity={0.35} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Transaction Type Distribution */}
        <div className="fg-card p-5">
          <h2 className="text-sm font-semibold text-white">Transaction Type Distribution</h2>
          <p className="text-xs text-slate-400">Volume by channel & flagged counts</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={type_distribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="type" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1530', borderColor: '#1e336e', borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="count" name="Total" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                <Bar dataKey="fraud_count" name="Fraudulent" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="suspicious_count" name="Suspicious" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Fraudulent Transaction Amounts */}
        <div className="fg-card p-5">
          <h2 className="text-sm font-semibold text-white">Flagged Fraudulent Transaction Amounts</h2>
          <p className="text-xs text-slate-400">Monetary exposure across recent high-risk detections</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={fraudulent_amounts}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="transaction_code" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  formatter={(val) => `$${Number(val).toLocaleString()}`}
                  contentStyle={{ backgroundColor: '#0b1530', borderColor: '#1e336e', borderRadius: 8 }}
                />
                <Bar dataKey="amount" name="Amount ($)" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Suspicious Activity + Recent Transactions Table */}
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {/* Recent Suspicious Activities */}
        <div className="fg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldAlert className="h-4 w-4 text-rose-400" />
              Recent Flagged Activity
            </h2>
            <Link to="/history" className="text-xs font-medium text-cyan-400 hover:underline">
              View all
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {recent_suspicious.length === 0 ? (
              <p className="text-sm text-slate-400">No suspicious or fraudulent alerts recorded yet.</p>
            ) : (
              recent_suspicious.map((item) => (
                <Link
                  key={item.id}
                  to={`/history/${item.id}`}
                  className="block rounded-lg border border-slate-800 bg-[#070f24] p-3 transition hover:border-cyan-500/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-200">
                      {item.transaction_code}
                    </span>
                    <PredictionBadge prediction={item.prediction} />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
                    <span>
                      {item.type} · <strong className="text-white">${item.amount.toLocaleString()}</strong>
                    </span>
                    <span className="font-mono text-rose-300">Risk {item.risk_score}/100</span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Recent Transactions Table */}
        <div className="fg-card overflow-hidden p-5 xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Recent Transactions</h2>
              <p className="text-xs text-slate-400">Latest scored payment activity</p>
            </div>
            <Link to="/history" className="text-xs font-medium text-cyan-400 hover:underline">
              Full Ledger &rarr;
            </Link>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pr-3">Transaction ID</th>
                  <th className="pb-3 pr-3">Type</th>
                  <th className="pb-3 pr-3">Amount</th>
                  <th className="pb-3 pr-3">Date &amp; Time</th>
                  <th className="pb-3 pr-3">Prediction</th>
                  <th className="pb-3 pr-3">Risk Score</th>
                  <th className="pb-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {recent_transactions.map((tx) => (
                  <tr key={tx.id} className="transition hover:bg-slate-800/30">
                    <td className="py-3 pr-3 font-mono font-medium text-cyan-300">
                      <Link to={`/history/${tx.id}`} className="hover:underline">
                        {tx.transaction_code}
                      </Link>
                      <span className="ml-2">
                        <DemoBadge isDemo={tx.is_demo_data} />
                      </span>
                    </td>
                    <td className="py-3 pr-3 font-medium text-slate-200">{tx.type}</td>
                    <td className="py-3 pr-3 font-mono text-white">${tx.amount.toLocaleString()}</td>
                    <td className="py-3 pr-3 text-slate-400">
                      {new Date(tx.created_at).toLocaleString()}
                    </td>
                    <td className="py-3 pr-3">
                      <PredictionBadge prediction={tx.prediction} />
                    </td>
                    <td className="py-3 pr-3 font-mono font-semibold text-slate-200">
                      {tx.risk_score}/100
                    </td>
                    <td className="py-3">
                      <PredictionBadge prediction={tx.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
