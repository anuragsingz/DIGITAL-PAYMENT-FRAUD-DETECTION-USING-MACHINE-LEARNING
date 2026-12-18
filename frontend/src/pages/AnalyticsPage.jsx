import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import DashboardLayout from '../components/DashboardLayout';
import StatCard from '../components/StatCard';
import { api } from '../services/api';

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getFraudAnalytics()
      .then(setData)
      .catch((err) => setError(err.message || 'Failed to load fraud analytics'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <DashboardLayout title="Fraud & Model Analytics">
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
        </div>
      </DashboardLayout>
    );
  }

  if (error || !data) {
    return (
      <DashboardLayout title="Fraud & Model Analytics">
        <div className="fg-card border-rose-500/40 p-6 text-rose-300">{error}</div>
      </DashboardLayout>
    );
  }

  const { live_summary, model_evaluation } = data;
  const selected = model_evaluation.selected_metrics;
  const cm = selected?.confusion_matrix;

  const comparisonData = (model_evaluation.model_comparison || []).map((m) => ({
    name: m.model_name,
    Precision: Number((m.precision * 100).toFixed(1)),
    Recall: Number((m.recall * 100).toFixed(1)),
    F1: Number((m.f1_score * 100).toFixed(1)),
    ROC_AUC: Number((m.roc_auc * 100).toFixed(1)),
  }));

  return (
    <DashboardLayout
      title="Advanced Fraud & Model Analytics"
      subtitle="Live transaction patterns combined with held-out PaySim test evaluation metrics"
    >
      {/* Selected Model Evaluation Metrics */}
      {selected && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Precision (Test Set)"
            value={`${(selected.precision * 100).toFixed(2)}%`}
            subtitle={model_evaluation.selected_model}
            accent="cyan"
          />
          <StatCard
            title="Recall (Test Set)"
            value={`${(selected.recall * 100).toFixed(2)}%`}
            subtitle="True fraud capture rate"
            accent="emerald"
          />
          <StatCard
            title="F1-Score"
            value={`${(selected.f1_score * 100).toFixed(2)}%`}
            subtitle="Precision-recall balance"
            accent="blue"
          />
          <StatCard
            title="ROC-AUC / PR-AUC"
            value={`${(selected.roc_auc * 100).toFixed(2)}%`}
            subtitle={`PR-AUC: ${(selected.pr_auc * 100).toFixed(2)}%`}
            accent="indigo"
          />
        </div>
      )}

      {/* Row 1: Fraud by Type & Fraud by Amount */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="fg-card p-5">
          <h2 className="text-sm font-semibold text-white">Fraud Distribution by Transaction Type</h2>
          <p className="text-xs text-slate-400">Stored transactions across channel types</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={live_summary.fraud_by_type}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="type" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1530', borderColor: '#1e336e', borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="legitimate" name="Legitimate" stackId="a" fill="#10b981" />
                <Bar dataKey="suspicious" name="Suspicious" stackId="a" fill="#f59e0b" />
                <Bar dataKey="fraudulent" name="Fraudulent" stackId="a" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="fg-card p-5">
          <h2 className="text-sm font-semibold text-white">Fraud by Transaction Amount Bucket</h2>
          <p className="text-xs text-slate-400">Cleared vs Flagged (Suspicious + Fraudulent)</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={live_summary.fraud_by_amount}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="bucket" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1530', borderColor: '#1e336e', borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="legit" name="Legitimate" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="flagged" name="Flagged" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: Fraud Trends & Risk Score Distribution */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="fg-card p-5">
          <h2 className="text-sm font-semibold text-white">Fraud Trends Over Time</h2>
          <p className="text-xs text-slate-400">Hourly flagged vs legitimate volume</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={live_summary.fraud_trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="period" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1530', borderColor: '#1e336e', borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="legitimate" name="Legitimate" stroke="#10b981" fill="#10b981" fillOpacity={0.2} />
                <Area type="monotone" dataKey="suspicious" name="Suspicious" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.25} />
                <Area type="monotone" dataKey="fraudulent" name="Fraudulent" stroke="#f43f5e" fill="#f43f5e" fillOpacity={0.35} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="fg-card p-5">
          <h2 className="text-sm font-semibold text-white">Risk Score Distribution</h2>
          <p className="text-xs text-slate-400">Frequency across 0-100 risk bands</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={live_summary.risk_distribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="range" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1530', borderColor: '#1e336e', borderRadius: 8 }} />
                <Bar dataKey="count" name="Transactions" fill="#06b6d4" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Confusion Matrix & Multi-Model Comparison */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {cm && (
          <div className="fg-card p-5">
            <h2 className="text-sm font-semibold text-white">
              Confusion Matrix ({model_evaluation.selected_model})
            </h2>
            <p className="text-xs text-slate-400">Evaluated on 20% stratified PaySim test fold</p>
            <div className="mt-5 grid grid-cols-2 gap-3 text-center">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                <p className="text-[11px] uppercase text-emerald-300">True Negative (TN)</p>
                <p className="mt-1 font-mono text-2xl font-bold text-white">{cm.tn.toLocaleString()}</p>
                <p className="text-[10px] text-slate-400">Legit predicted Legit</p>
              </div>
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
                <p className="text-[11px] uppercase text-amber-300">False Positive (FP)</p>
                <p className="mt-1 font-mono text-2xl font-bold text-white">{cm.fp.toLocaleString()}</p>
                <p className="text-[10px] text-slate-400">Legit flagged Fraud</p>
              </div>
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4">
                <p className="text-[11px] uppercase text-rose-300">False Negative (FN)</p>
                <p className="mt-1 font-mono text-2xl font-bold text-white">{cm.fn.toLocaleString()}</p>
                <p className="text-[10px] text-slate-400">Missed Fraud</p>
              </div>
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-4">
                <p className="text-[11px] uppercase text-cyan-300">True Positive (TP)</p>
                <p className="mt-1 font-mono text-2xl font-bold text-white">{cm.tp.toLocaleString()}</p>
                <p className="text-[10px] text-slate-400">Fraud caught accurately</p>
              </div>
            </div>
          </div>
        )}

        <div className="fg-card p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-white">Model Performance Comparison (%)</h2>
          <p className="text-xs text-slate-400">Held-out test evaluation across all 5 algorithms</p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1530', borderColor: '#1e336e', borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Precision" fill="#06b6d4" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Recall" fill="#10b981" radius={[3, 3, 0, 0]} />
                <Bar dataKey="F1" fill="#3b82f6" radius={[3, 3, 0, 0]} />
                <Bar dataKey="ROC_AUC" name="ROC-AUC" fill="#8b5cf6" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
