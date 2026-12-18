import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  ScanSearch,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import RiskGauge from '../components/RiskGauge';
import { PredictionBadge } from '../components/StatusBadge';
import { api } from '../services/api';

const PRESETS = [
  {
    label: 'Legitimate Retail Payment',
    data: {
      type: 'PAYMENT',
      amount: 2450,
      step: 14,
      oldbalanceOrg: 48200,
      newbalanceOrig: 45750,
      oldbalanceDest: 0,
      newbalanceDest: 0,
    },
  },
  {
    label: 'Suspicious Partial Transfer',
    data: {
      type: 'TRANSFER',
      amount: 54000,
      step: 313,
      oldbalanceOrg: 58000,
      newbalanceOrig: 4000,
      oldbalanceDest: 11000,
      newbalanceDest: 11000,
    },
  },
  {
    label: 'High-Risk Account Drain',
    data: {
      type: 'TRANSFER',
      amount: 485000,
      step: 218,
      oldbalanceOrg: 485000,
      newbalanceOrig: 0,
      oldbalanceDest: 0,
      newbalanceDest: 0,
    },
  },
];

export default function DetectTransactionPage() {
  const [form, setForm] = useState({
    type: 'TRANSFER',
    amount: '485000',
    step: '218',
    oldbalanceOrg: '485000',
    newbalanceOrig: '0',
    oldbalanceDest: '0',
    newbalanceDest: '0',
  });
  const [showThresholds, setShowThresholds] = useState(false);
  const [suspiciousThreshold, setSuspiciousThreshold] = useState(0.35);
  const [highRiskThreshold, setHighRiskThreshold] = useState(0.70);

  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (presetData) => {
    setForm({
      type: presetData.type,
      amount: String(presetData.amount),
      step: String(presetData.step),
      oldbalanceOrg: String(presetData.oldbalanceOrg),
      newbalanceOrig: String(presetData.newbalanceOrig),
      oldbalanceDest: String(presetData.oldbalanceDest),
      newbalanceDest: String(presetData.newbalanceDest),
    });
    setError('');
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    setError('');

    const payload = {
      type: form.type,
      amount: Number(form.amount),
      step: parseInt(form.step, 10),
      oldbalanceOrg: Number(form.oldbalanceOrg),
      newbalanceOrig: Number(form.newbalanceOrig),
      oldbalanceDest: Number(form.oldbalanceDest),
      newbalanceDest: Number(form.newbalanceDest),
      suspicious_threshold: Number(suspiciousThreshold),
      high_risk_threshold: Number(highRiskThreshold),
    };

    if (!(payload.amount > 0)) {
      setError('Transaction amount must be greater than 0.');
      return;
    }
    if (suspiciousThreshold >= highRiskThreshold) {
      setError('Suspicious threshold must be lower than High Risk threshold.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await api.predictTransaction(payload);
      setResult(response);
    } catch (err) {
      setError(err.message || 'Prediction request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="Real-Time Transaction Fraud Detection"
      subtitle="Submit digital payment parameters for live ML preprocessing, scoring, and SHAP explanation"
    >
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left: Input Form */}
        <div className="fg-card p-6 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-semibold text-white">Transaction Telemetry Input</h2>
              <p className="text-xs text-slate-400">
                Enter PaySim-compatible ledger balances and channel details
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowThresholds((v) => !v)}
              className="fg-btn-secondary px-3 py-1.5 text-xs"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Thresholds
            </button>
          </div>

          {/* Quick Scenario Presets */}
          <div className="mt-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Quick Test Scenarios
            </p>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p.data)}
                  className="rounded-lg border border-slate-700/80 bg-[#070f24] px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-cyan-400 hover:text-cyan-300"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {showThresholds && (
            <div className="mt-4 grid gap-4 rounded-xl border border-slate-800 bg-[#070f24] p-4 sm:grid-cols-2">
              <div>
                <div className="flex justify-between text-xs">
                  <span className="text-amber-300">Suspicious Threshold</span>
                  <span className="font-mono text-white">{(suspiciousThreshold * 100).toFixed(0)}%</span>
                </div>
                <input
                  type="range"
                  min="0.10"
                  max="0.65"
                  step="0.05"
                  value={suspiciousThreshold}
                  onChange={(e) => setSuspiciousThreshold(parseFloat(e.target.value))}
                  className="mt-2 w-full accent-amber-400"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs">
                  <span className="text-rose-300">High Risk Threshold</span>
                  <span className="font-mono text-white">{(highRiskThreshold * 100).toFixed(0)}%</span>
                </div>
                <input
                  type="range"
                  min="0.40"
                  max="0.95"
                  step="0.05"
                  value={highRiskThreshold}
                  onChange={(e) => setHighRiskThreshold(parseFloat(e.target.value))}
                  className="mt-2 w-full accent-rose-400"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleAnalyze} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Transaction Type
                </label>
                <select
                  value={form.type}
                  onChange={(e) => updateField('type', e.target.value)}
                  className="fg-input"
                >
                  <option value="PAYMENT">PAYMENT</option>
                  <option value="TRANSFER">TRANSFER</option>
                  <option value="CASH_IN">CASH_IN</option>
                  <option value="CASH_OUT">CASH_OUT</option>
                  <option value="DEBIT">DEBIT</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Amount ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={form.amount}
                  onChange={(e) => updateField('amount', e.target.value)}
                  className="fg-input font-mono"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Time Step (Hour 1-744)
                </label>
                <input
                  type="number"
                  min="1"
                  max="10000"
                  required
                  value={form.step}
                  onChange={(e) => updateField('step', e.target.value)}
                  className="fg-input font-mono"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-800 bg-[#070f24] p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  Sender Account Balances
                </p>
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Sender Previous Balance
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={form.oldbalanceOrg}
                      onChange={(e) => updateField('oldbalanceOrg', e.target.value)}
                      className="fg-input font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Sender New Balance
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={form.newbalanceOrig}
                      onChange={(e) => updateField('newbalanceOrig', e.target.value)}
                      className="fg-input font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#070f24] p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-blue-300">
                  Receiver Account Balances
                </p>
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Receiver Previous Balance
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={form.oldbalanceDest}
                      onChange={(e) => updateField('oldbalanceDest', e.target.value)}
                      className="fg-input font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Receiver New Balance
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={form.newbalanceDest}
                      onChange={(e) => updateField('newbalanceDest', e.target.value)}
                      className="fg-input font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="fg-btn-primary w-full py-3.5 text-sm font-bold tracking-wide"
            >
              <ScanSearch className="h-4 w-4" />
              {submitting ? 'RUNNING ML PIPELINE...' : 'ANALYZE TRANSACTION'}
            </button>
          </form>
        </div>

        {/* Right: Prediction Result Panel */}
        <div className="fg-card p-6 xl:col-span-5">
          {!result ? (
            <div className="flex h-full min-h-[380px] flex-col items-center justify-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
                <Cpu className="h-8 w-8" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-white">Awaiting Transaction Telemetry</h3>
              <p className="mt-2 max-w-sm text-sm text-slate-400">
                Submit a transaction on the left or pick a quick scenario to obtain calibrated ML fraud
                probability, risk score, and SHAP contributing factors.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Transaction ID
                  </p>
                  <p className="font-mono text-sm font-bold text-cyan-300">
                    {result.transaction_code}
                  </p>
                </div>
                <PredictionBadge prediction={result.risk_category} />
              </div>

              <div className="grid items-center gap-4 rounded-xl border border-slate-800 bg-[#070f24] p-4 sm:grid-cols-2">
                <RiskGauge score={result.risk_score} category={result.risk_category} />

                <div className="space-y-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-400">Prediction</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-base font-bold text-white">
                      {result.prediction === 'Fraudulent' && <ShieldAlert className="h-4 w-4 text-rose-400" />}
                      {result.prediction === 'Suspicious' && <AlertTriangle className="h-4 w-4 text-amber-400" />}
                      {result.prediction === 'Legitimate' && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                      {result.prediction === 'Fraudulent'
                        ? 'Potentially Fraudulent'
                        : result.prediction}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Fraud Probability</p>
                    <p className="font-mono text-lg font-bold text-cyan-300">
                      {result.fraud_probability_pct}%
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Active ML Model</p>
                    <p className="font-medium text-slate-200">{result.model_name}</p>
                  </div>
                </div>
              </div>

              {/* Contributing Factors (SHAP) */}
              <div>
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Possible Contributing Factors (SHAP Attribution)
                </h3>
                <ul className="mt-2.5 space-y-2">
                  {result.contributing_factors.map((f) => (
                    <li
                      key={f.feature}
                      className="rounded-lg border border-slate-800 bg-[#070f24] px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white">{f.display_name}</span>
                        <span
                          className={`font-mono text-[11px] font-semibold ${
                            f.impact >= 0 ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          {f.impact >= 0 ? '+' : ''}
                          {f.impact.toFixed(3)}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-400">{f.description}</p>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Engineered Balance Metrics */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg border border-slate-800 bg-[#070f24] p-3">
                  <p className="text-slate-400">Sender Balance Delta</p>
                  <p className="mt-1 font-mono font-semibold text-white">
                    ${result.engineered_summary.sender_balance_diff?.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070f24] p-3">
                  <p className="text-slate-400">Sender Ledger Error</p>
                  <p className="mt-1 font-mono font-semibold text-white">
                    ${result.engineered_summary.error_balance_orig?.toLocaleString()}
                  </p>
                </div>
              </div>

              {result.alert_created && (
                <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                  Security alert automatically generated and persisted for review.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
