import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ShieldAlert, Sparkles } from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import RiskGauge from '../components/RiskGauge';
import { DemoBadge, PredictionBadge } from '../components/StatusBadge';
import { api } from '../services/api';

export default function TransactionDetailPage() {
  const { id } = useParams();
  const [tx, setTx] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getTransactionDetail(id)
      .then(setTx)
      .catch((err) => setError(err.message || 'Unable to load transaction record.'))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <DashboardLayout title="Transaction Forensic Inspection" subtitle="Full ledger telemetry and ML attribution">
      <Link to="/history" className="fg-btn-secondary mb-5 inline-flex text-xs">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Transaction History
      </Link>

      {loading ? (
        <div className="flex h-52 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
        </div>
      ) : error || !tx ? (
        <div className="fg-card border-rose-500/40 p-6 text-rose-300">{error}</div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="fg-card p-6">
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm font-bold text-cyan-300">{tx.transaction_code}</span>
              <DemoBadge isDemo={tx.is_demo_data} />
            </div>
            <div className="my-6">
              <RiskGauge score={tx.risk_score} category={tx.risk_category} />
            </div>
            <div className="space-y-2.5 border-t border-slate-800 pt-4 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Prediction</span>
                <PredictionBadge prediction={tx.prediction} />
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Fraud Probability</span>
                <span className="font-mono font-semibold text-white">{tx.fraud_probability_pct}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Model Used</span>
                <span className="text-slate-200">{tx.model_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Submitted By</span>
                <span className="text-slate-200">{tx.user_email || 'System'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Timestamp</span>
                <span className="text-slate-200">{new Date(tx.created_at).toLocaleString()}</span>
              </div>
            </div>
          </div>

          <div className="space-y-6 lg:col-span-2">
            <div className="fg-card p-6">
              <h2 className="text-base font-semibold text-white">Ledger & Balance Telemetry</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-800 bg-[#070f24] p-3.5">
                  <p className="text-xs text-slate-400">Channel Type</p>
                  <p className="mt-1 font-mono text-base font-bold text-white">{tx.type}</p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070f24] p-3.5">
                  <p className="text-xs text-slate-400">Amount</p>
                  <p className="mt-1 font-mono text-base font-bold text-cyan-300">
                    ${tx.amount.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070f24] p-3.5">
                  <p className="text-xs text-slate-400">Time Step</p>
                  <p className="mt-1 font-mono text-base font-bold text-white">{tx.step}</p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070f24] p-3.5">
                  <p className="text-xs text-slate-400">Sender Old &rarr; New</p>
                  <p className="mt-1 font-mono text-xs text-slate-200">
                    ${tx.oldbalanceOrg.toLocaleString()} &rarr; ${tx.newbalanceOrig.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070f24] p-3.5">
                  <p className="text-xs text-slate-400">Receiver Old &rarr; New</p>
                  <p className="mt-1 font-mono text-xs text-slate-200">
                    ${tx.oldbalanceDest.toLocaleString()} &rarr; ${tx.newbalanceDest.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070f24] p-3.5">
                  <p className="text-xs text-slate-400">Sender Error Delta</p>
                  <p className="mt-1 font-mono text-xs text-amber-300">
                    ${Number(tx.engineered_summary?.error_balance_orig || 0).toLocaleString()}
                  </p>
                </div>
              </div>
            </div>

            <div className="fg-card p-6">
              <h2 className="flex items-center gap-2 text-base font-semibold text-white">
                <Sparkles className="h-4 w-4 text-cyan-400" />
                Contributing Risk Factors
              </h2>
              {tx.contributing_factors?.length ? (
                <div className="mt-4 space-y-2.5">
                  {tx.contributing_factors.map((f) => (
                    <div key={f.feature} className="rounded-lg border border-slate-800 bg-[#070f24] p-3.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">{f.display_name}</span>
                        <span className={`font-mono font-semibold ${f.impact >= 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {f.impact >= 0 ? '+' : ''}{f.impact.toFixed(3)}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-400">{f.description}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-400">
                  Batch-scored records store probability and engineered balance summaries; use single-transaction
                  analysis for full SHAP factor breakdowns.
                </p>
              )}
            </div>

            {tx.alerts?.length > 0 && (
              <div className="fg-card p-6">
                <h2 className="flex items-center gap-2 text-base font-semibold text-white">
                  <ShieldAlert className="h-4 w-4 text-rose-400" />
                  Linked Fraud Alerts
                </h2>
                <div className="mt-3 space-y-2.5">
                  {tx.alerts.map((a) => (
                    <div key={a.id} className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-rose-200">{a.title}</span>
                        <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-200">
                          {a.alert_status}
                        </span>
                      </div>
                      <p className="mt-1 text-rose-100/80">{a.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
