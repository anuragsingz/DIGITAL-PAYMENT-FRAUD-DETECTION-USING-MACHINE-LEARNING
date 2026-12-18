import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpDown, ChevronLeft, ChevronRight, Eye, Search } from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import { DemoBadge, PredictionBadge } from '../components/StatusBadge';
import { api } from '../services/api';

export default function TransactionHistoryPage() {
  const [search, setSearch] = useState('');
  const [txType, setTxType] = useState('ALL');
  const [prediction, setPrediction] = useState('ALL');
  const [riskCategory, setRiskCategory] = useState('ALL');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [data, setData] = useState({ items: [], total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getTransactions({
        search,
        tx_type: txType,
        prediction,
        risk_category: riskCategory,
        sort_by: sortBy,
        sort_order: sortOrder,
        page,
        page_size: 12,
      })
      .then(setData)
      .finally(() => setLoading(false));
  }, [search, txType, prediction, riskCategory, sortBy, sortOrder, page]);

  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
    setPage(1);
  };

  return (
    <DashboardLayout
      title="Transaction History Ledger"
      subtitle="Search, filter, sort, and inspect analyzed digital payment records"
    >
      {/* Filters Bar */}
      <div className="fg-card p-5">
        <div className="grid gap-3 md:grid-cols-5">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by Transaction ID or type..."
              className="fg-input pl-10"
            />
          </div>

          <select
            value={txType}
            onChange={(e) => {
              setTxType(e.target.value);
              setPage(1);
            }}
            className="fg-input"
          >
            <option value="ALL">All Types</option>
            <option value="PAYMENT">PAYMENT</option>
            <option value="TRANSFER">TRANSFER</option>
            <option value="CASH_IN">CASH_IN</option>
            <option value="CASH_OUT">CASH_OUT</option>
            <option value="DEBIT">DEBIT</option>
          </select>

          <select
            value={prediction}
            onChange={(e) => {
              setPrediction(e.target.value);
              setPage(1);
            }}
            className="fg-input"
          >
            <option value="ALL">All Predictions</option>
            <option value="Legitimate">Legitimate</option>
            <option value="Suspicious">Suspicious</option>
            <option value="Fraudulent">Fraudulent</option>
          </select>

          <select
            value={riskCategory}
            onChange={(e) => {
              setRiskCategory(e.target.value);
              setPage(1);
            }}
            className="fg-input"
          >
            <option value="ALL">All Risk Categories</option>
            <option value="LOW RISK">LOW RISK</option>
            <option value="SUSPICIOUS">SUSPICIOUS</option>
            <option value="HIGH RISK">HIGH RISK</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="fg-card mt-6 overflow-hidden p-5">
        <div className="mb-4 flex items-center justify-between text-xs text-slate-400">
          <span>Showing {data.items.length} of {data.total} records</span>
          <span>Page {page} of {data.total_pages}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="pb-3 pr-3">Transaction ID</th>
                <th className="pb-3 pr-3">Type</th>
                <th className="pb-3 pr-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('amount')}
                    className="inline-flex items-center gap-1 hover:text-cyan-300"
                  >
                    Amount <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="pb-3 pr-3">Prediction</th>
                <th className="pb-3 pr-3">Fraud Prob</th>
                <th className="pb-3 pr-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('risk_score')}
                    className="inline-flex items-center gap-1 hover:text-cyan-300"
                  >
                    Risk Category <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="pb-3 pr-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('created_at')}
                    className="inline-flex items-center gap-1 hover:text-cyan-300"
                  >
                    Timestamp <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="pb-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-10 text-center text-slate-400">
                    Loading transaction records...
                  </td>
                </tr>
              ) : data.items.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-10 text-center text-slate-400">
                    No matching transactions found.
                  </td>
                </tr>
              ) : (
                data.items.map((tx) => (
                  <tr key={tx.id} className="transition hover:bg-slate-800/30">
                    <td className="py-3 pr-3 font-mono font-medium text-cyan-300">
                      {tx.transaction_code}
                      <span className="ml-2">
                        <DemoBadge isDemo={tx.is_demo_data} />
                      </span>
                    </td>
                    <td className="py-3 pr-3 font-medium text-slate-200">{tx.type}</td>
                    <td className="py-3 pr-3 font-mono text-white">${tx.amount.toLocaleString()}</td>
                    <td className="py-3 pr-3"><PredictionBadge prediction={tx.prediction} /></td>
                    <td className="py-3 pr-3 font-mono">{tx.fraud_probability_pct}%</td>
                    <td className="py-3 pr-3">
                      <PredictionBadge prediction={tx.risk_category} />
                    </td>
                    <td className="py-3 pr-3 text-slate-400">
                      {new Date(tx.created_at).toLocaleString()}
                    </td>
                    <td className="py-3 text-right">
                      <Link
                        to={`/history/${tx.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:border-cyan-400"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Details
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="fg-btn-secondary px-3 py-1.5 text-xs disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>
          <button
            type="button"
            disabled={page >= data.total_pages}
            onClick={() => setPage((p) => Math.min(data.total_pages, p + 1))}
            className="fg-btn-secondary px-3 py-1.5 text-xs disabled:opacity-40"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </DashboardLayout>
  );
}
