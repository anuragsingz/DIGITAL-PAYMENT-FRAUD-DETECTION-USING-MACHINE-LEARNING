import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  UploadCloud,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import DashboardLayout from '../components/DashboardLayout';
import StatCard from '../components/StatCard';
import { PredictionBadge } from '../components/StatusBadge';
import { api } from '../services/api';

const REQUIRED_COLS = [
  'step',
  'type',
  'amount',
  'oldbalanceOrg',
  'newbalanceOrig',
  'oldbalanceDest',
  'newbalanceDest',
];

const SAMPLE_CSV = [
  'step,type,amount,oldbalanceOrg,newbalanceOrig,oldbalanceDest,newbalanceDest',
  '14,PAYMENT,2450.00,48200.00,45750.00,0.00,0.00',
  '38,CASH_IN,38500.00,22000.00,60500.00,195000.00,156500.00',
  '218,TRANSFER,485000.00,485000.00,0.00,0.00,0.00',
  '241,CASH_OUT,320000.00,320000.00,0.00,12000.00,12000.00',
  '313,TRANSFER,54000.00,58000.00,4000.00,11000.00,11000.00',
  '134,DEBIT,4900.00,31000.00,26100.00,52000.00,56900.00',
].join('\n');

export default function BatchAnalysisPage() {
  const [file, setFile] = useState(null);
  const [previewHeaders, setPreviewHeaders] = useState([]);
  const [previewRows, setPreviewRows] = useState([]);
  const [colStatus, setColStatus] = useState({ valid: false, missing: [] });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [batchResult, setBatchResult] = useState(null);

  const parsePreview = async (selectedFile) => {
    setError('');
    setBatchResult(null);
    if (!selectedFile) return;

    if (!selectedFile.name.toLowerCase().endsWith('.csv')) {
      setError('Please upload a valid .csv file.');
      setFile(null);
      return;
    }

    const text = await selectedFile.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      setError('CSV file must include a header row and at least one transaction.');
      setFile(null);
      return;
    }

    const headers = lines[0].split(',').map((h) => h.trim());
    const missing = REQUIRED_COLS.filter((c) => !headers.includes(c));
    setPreviewHeaders(headers);
    setColStatus({ valid: missing.length === 0, missing });
    setPreviewRows(lines.slice(1, 6).map((line) => line.split(',').map((v) => v.trim())));
    setFile(selectedFile);
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fraudguard_sample_batch.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadResults = () => {
    if (!batchResult?.csv_content) return;
    const blob = new Blob([batchResult.csv_content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fraudguard_batch_predictions.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleRunBatch = async () => {
    if (!file || !colStatus.valid) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.predictBatch(file);
      setBatchResult(res);
    } catch (err) {
      setError(err.message || 'Batch prediction failed.');
    } finally {
      setLoading(false);
    }
  };

  const summaryChart = batchResult
    ? [
        { name: 'Legitimate', count: batchResult.legitimate_count, color: '#10b981' },
        { name: 'Suspicious', count: batchResult.suspicious_count, color: '#f59e0b' },
        { name: 'Fraudulent', count: batchResult.fraudulent_count, color: '#f43f5e' },
      ]
    : [];

  return (
    <DashboardLayout
      title="Batch CSV Transaction Analysis"
      subtitle="Upload CSV ledgers for vectorized ML fraud scoring and downloadable audit reports"
    >
      {/* Upload Card */}
      <div className="fg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-white">Upload Transaction Ledger (.csv)</h2>
            <p className="mt-1 text-xs text-slate-400">
              Required columns:{' '}
              <span className="font-mono text-cyan-300">{REQUIRED_COLS.join(', ')}</span>
            </p>
          </div>
          <button type="button" onClick={handleDownloadTemplate} className="fg-btn-secondary text-xs">
            <Download className="h-3.5 w-3.5" />
            Download Sample CSV
          </button>
        </div>

        <label className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700 bg-[#070f24] px-6 py-10 text-center transition hover:border-cyan-400">
          <UploadCloud className="h-10 w-10 text-cyan-400" />
          <p className="mt-3 text-sm font-medium text-white">
            {file ? file.name : 'Click to select a CSV transaction file'}
          </p>
          <p className="mt-1 text-xs text-slate-400">Max 10 MB · Up to 5,000 rows per batch</p>
          <input
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => parsePreview(e.target.files?.[0])}
          />
        </label>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {file && (
          <div className="mt-5 space-y-4">
            <div
              className={`flex items-center justify-between rounded-lg border px-4 py-2.5 text-xs ${
                colStatus.valid
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
              }`}
            >
              <span className="flex items-center gap-2 font-medium">
                {colStatus.valid ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Schema validated: all 7 required PaySim columns detected.
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-4 w-4" />
                    Missing required columns: {colStatus.missing.join(', ')}
                  </>
                )}
              </span>

              <button
                type="button"
                onClick={handleRunBatch}
                disabled={!colStatus.valid || loading}
                className="fg-btn-primary py-2 text-xs"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                {loading ? 'Scoring Batch...' : 'Run Batch Prediction'}
              </button>
            </div>

            {/* Preview Table */}
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                CSV Preview (First {previewRows.length} rows)
              </p>
              <div className="overflow-x-auto rounded-lg border border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#070f24] text-slate-400">
                    <tr>
                      {previewHeaders.map((h) => (
                        <th key={h} className="px-3 py-2 font-mono">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {previewRows.map((row, idx) => (
                      <tr key={idx}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-3 py-2 font-mono text-slate-200">{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Batch Output Results */}
      {batchResult && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-white">
              Batch Prediction Summary ({batchResult.model_name})
            </h2>
            <button type="button" onClick={handleDownloadResults} className="fg-btn-primary">
              <Download className="h-4 w-4" />
              Download Results CSV
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Rows Scored" value={batchResult.total_rows} accent="cyan" />
            <StatCard title="Fraudulent" value={batchResult.fraudulent_count} accent="rose" />
            <StatCard title="Suspicious / High-Risk" value={batchResult.suspicious_count} accent="amber" />
            <StatCard title="Legitimate" value={batchResult.legitimate_count} accent="emerald" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="fg-card p-5">
              <h3 className="text-sm font-semibold text-white">Batch Risk Breakdown</h3>
              <div className="mt-4 h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={summaryChart} dataKey="count" nameKey="name" innerRadius={50} outerRadius={80}>
                      {summaryChart.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#0b1530', borderColor: '#1e336e', borderRadius: 8 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="fg-card p-5">
              <h3 className="text-sm font-semibold text-white">Classification Counts</h3>
              <div className="mt-4 h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summaryChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                    <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} allowDecimals={false} />
                    <Tooltip contentStyle={{ backgroundColor: '#0b1530', borderColor: '#1e336e', borderRadius: 8 }} />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {summaryChart.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="fg-card overflow-hidden p-5">
            <h3 className="mb-4 text-sm font-semibold text-white">Scored Transactions</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="pb-3 pr-3">#</th>
                    <th className="pb-3 pr-3">Transaction ID</th>
                    <th className="pb-3 pr-3">Type</th>
                    <th className="pb-3 pr-3">Amount</th>
                    <th className="pb-3 pr-3">Probability</th>
                    <th className="pb-3 pr-3">Risk Score</th>
                    <th className="pb-3 pr-3">Prediction</th>
                    <th className="pb-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {batchResult.results.map((r) => (
                    <tr key={r.transaction_code} className="hover:bg-slate-800/30">
                      <td className="py-2.5 pr-3 text-slate-400">{r.row_index}</td>
                      <td className="py-2.5 pr-3 font-mono text-cyan-300">{r.transaction_code}</td>
                      <td className="py-2.5 pr-3">{r.type}</td>
                      <td className="py-2.5 pr-3 font-mono text-white">${r.amount.toLocaleString()}</td>
                      <td className="py-2.5 pr-3 font-mono">{r.fraud_probability_pct}%</td>
                      <td className="py-2.5 pr-3 font-mono font-semibold">{r.risk_score}/100</td>
                      <td className="py-2.5 pr-3"><PredictionBadge prediction={r.prediction} /></td>
                      <td className="py-2.5"><PredictionBadge prediction={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
