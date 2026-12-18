import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Database, Layers, ShieldCheck } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import DashboardLayout from '../components/DashboardLayout';
import { api } from '../services/api';

export default function ModelInfoPage() {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getModelMetrics()
      .then(setInfo)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <DashboardLayout title="Machine Learning Engine">
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
        </div>
      </DashboardLayout>
    );
  }

  if (!info) return null;

  const ds = info.dataset_info;
  const selected = info.selected_metrics;
  const topImportances = (info.feature_importances || []).slice(0, 10).map((f) => ({
    name: f.display_name,
    importance: Number((f.importance * 100).toFixed(2)),
  }));

  return (
    <DashboardLayout
      title="Machine Learning Pipeline & Model Architecture"
      subtitle="Transparent documentation of PaySim dataset processing, feature engineering, and model selection"
    >
      {/* Selected Model Spotlight */}
      <div className="fg-card border-cyan-500/35 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-300">
              <Award className="h-3.5 w-3.5" />
              Selected Production Model
            </div>
            <h2 className="mt-3 text-2xl font-bold text-white">{info.selected_model}</h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">
              {info.selection_reason}
            </p>
          </div>
          {selected && (
            <div className="grid grid-cols-2 gap-3 text-right font-mono sm:grid-cols-4">
              <div className="rounded-lg border border-slate-800 bg-[#070f24] px-4 py-2.5">
                <p className="text-[11px] text-slate-400">Precision</p>
                <p className="text-lg font-bold text-cyan-300">{(selected.precision * 100).toFixed(2)}%</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#070f24] px-4 py-2.5">
                <p className="text-[11px] text-slate-400">Recall</p>
                <p className="text-lg font-bold text-emerald-300">{(selected.recall * 100).toFixed(2)}%</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#070f24] px-4 py-2.5">
                <p className="text-[11px] text-slate-400">F1-Score</p>
                <p className="text-lg font-bold text-blue-300">{(selected.f1_score * 100).toFixed(2)}%</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#070f24] px-4 py-2.5">
                <p className="text-[11px] text-slate-400">ROC-AUC</p>
                <p className="text-lg font-bold text-indigo-300">{(selected.roc_auc * 100).toFixed(2)}%</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dataset & Preprocessing */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="fg-card p-6">
          <h3 className="flex items-center gap-2 text-base font-semibold text-white">
            <Database className="h-4 w-4 text-cyan-400" />
            Dataset Overview (PaySim Mobile Money)
          </h3>
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border border-slate-800 bg-[#070f24] p-3">
              <p className="text-slate-400">Dataset Rows</p>
              <p className="mt-1 font-mono text-base font-bold text-white">{ds.total_rows.toLocaleString()}</p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070f24] p-3">
              <p className="text-slate-400">Fraud Class Ratio</p>
              <p className="mt-1 font-mono text-base font-bold text-rose-400">
                {ds.fraud_rate_pct}% ({ds.fraud_count.toLocaleString()} cases)
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070f24] p-3">
              <p className="text-slate-400">Train / Test Split</p>
              <p className="mt-1 font-mono text-base font-bold text-white">
                {info.train_rows.toLocaleString()} / {info.test_rows.toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070f24] p-3">
              <p className="text-slate-400">Missing Values</p>
              <p className="mt-1 font-mono text-base font-bold text-emerald-400">{ds.total_missing}</p>
            </div>
          </div>
          {ds.source?.note && (
            <p className="mt-4 rounded-lg border border-slate-800 bg-[#070f24] p-3 text-xs text-slate-300">
              {ds.source.note}
            </p>
          )}
        </div>

        <div className="fg-card p-6">
          <h3 className="flex items-center gap-2 text-base font-semibold text-white">
            <Layers className="h-4 w-4 text-cyan-400" />
            Preprocessing &amp; Feature Engineering
          </h3>
          <div className="mt-4 space-y-3 text-xs text-slate-300">
            <div className="rounded-lg border border-slate-800 bg-[#070f24] p-3">
              <p className="font-semibold text-cyan-300">Leakage Prevention</p>
              <p className="mt-1 text-slate-400">{info.feature_engineering.leakage_prevention}</p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070f24] p-3">
              <p className="font-semibold text-cyan-300">Class Imbalance Handling</p>
              <p className="mt-1 text-slate-400">{info.feature_engineering.imbalance_handling}</p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070f24] p-3">
              <p className="font-semibold text-cyan-300">
                Engineered Model Features ({info.feature_engineering.total_model_features})
              </p>
              <p className="mt-1 text-slate-400">
                Includes balance diffs, ledger error terms (`error_balance_orig`, `error_balance_dest`),
                ratios, account-drain flags, log amount, cyclical hour, and one-hot transaction channels.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Feature Importance & ROC Curve */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="fg-card p-5">
          <h3 className="text-sm font-semibold text-white">Top 10 Learned Feature Importances (%)</h3>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topImportances} layout="vertical" margin={{ left: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={175} tick={{ fill: '#cbd5e1', fontSize: 10 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1530', borderColor: '#1e336e', borderRadius: 8 }} />
                <Bar dataKey="importance" name="Importance %" fill="#06b6d4" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="fg-card p-5">
          <h3 className="text-sm font-semibold text-white">
            ROC Curve ({info.selected_model})
          </h3>
          <p className="text-xs text-slate-400">True Positive Rate vs False Positive Rate on held-out test set</p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={selected?.roc_curve || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="x" name="FPR" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis domain={[0, 1]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1530', borderColor: '#1e336e', borderRadius: 8 }} />
                <Line type="monotone" dataKey="y" name="TPR" stroke="#22d3ee" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Algorithm Comparison Table */}
      <div className="fg-card mt-6 overflow-hidden p-5">
        <h3 className="mb-4 text-base font-semibold text-white">Benchmark Comparison Table</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="pb-3 pr-3">Algorithm</th>
                <th className="pb-3 pr-3">Accuracy</th>
                <th className="pb-3 pr-3">Precision</th>
                <th className="pb-3 pr-3">Recall</th>
                <th className="pb-3 pr-3">F1-Score</th>
                <th className="pb-3 pr-3">ROC-AUC</th>
                <th className="pb-3">PR-AUC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {info.model_comparison.map((m) => (
                <tr key={m.model_name} className={m.model_name === info.selected_model ? 'bg-cyan-500/10' : ''}>
                  <td className="py-3 pr-3 font-semibold text-white">
                    {m.model_name}
                    {m.model_name === info.selected_model && (
                      <span className="ml-2 inline-flex items-center gap-1 rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] text-cyan-300">
                        <CheckCircle2 className="h-3 w-3" /> Selected
                      </span>
                    )}
                  </td>
                  <td className="py-3 pr-3 font-mono">{(m.accuracy * 100).toFixed(2)}%</td>
                  <td className="py-3 pr-3 font-mono">{(m.precision * 100).toFixed(2)}%</td>
                  <td className="py-3 pr-3 font-mono">{(m.recall * 100).toFixed(2)}%</td>
                  <td className="py-3 pr-3 font-mono font-bold text-cyan-300">{(m.f1_score * 100).toFixed(2)}%</td>
                  <td className="py-3 pr-3 font-mono">{(m.roc_auc * 100).toFixed(2)}%</td>
                  <td className="py-3 font-mono">{(m.pr_auc * 100).toFixed(2)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Explanations of the 5 Algorithms */}
      <div className="mt-6">
        <h3 className="mb-4 flex items-center gap-2 text-base font-semibold text-white">
          <ShieldCheck className="h-5 w-5 text-cyan-400" />
          Algorithms Evaluated &amp; Technical Rationale
        </h3>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {info.algorithm_explanations.map((alg) => (
            <div key={alg.name} className="fg-card p-5">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold text-white">{alg.name}</h4>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-cyan-300">
                  {alg.role}
                </span>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{alg.summary}</p>
              <div className="mt-3 space-y-1.5 border-t border-slate-800 pt-3 text-[11px]">
                <p className="text-emerald-300">
                  <strong>Strength:</strong> {alg.pros}
                </p>
                <p className="text-slate-400">
                  <strong>Limitation:</strong> {alg.cons}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}
