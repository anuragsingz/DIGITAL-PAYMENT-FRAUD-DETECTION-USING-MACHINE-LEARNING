import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ShieldAlert, Users } from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import { DemoBadge, PredictionBadge } from '../components/StatusBadge';
import { api } from '../services/api';

export default function AdminPanelPage() {
  const [tab, setTab] = useState('alerts');
  const [users, setUsers] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [uRes, aRes, lRes] = await Promise.all([
        api.getAdminUsers(),
        api.getAdminAlerts(),
        api.getAdminLogs(60),
      ]);
      setUsers(uRes.users || []);
      setAlerts(aRes.alerts || []);
      setLogs(lRes.logs || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAlertStatus = async (alertId, alertStatus) => {
    setFeedback('');
    try {
      await api.updateAdminAlert(alertId, alertStatus);
      setAlerts((prev) =>
        prev.map((a) => (a.id === alertId ? { ...a, alert_status: alertStatus } : a))
      );
      setFeedback(`Alert #${alertId} updated to ${alertStatus}.`);
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleToggleUserActive = async (user) => {
    setFeedback('');
    try {
      const updated = await api.updateAdminUser(user.id, { is_active: !user.is_active });
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, ...updated } : u)));
      setFeedback(`Updated status for ${user.email}.`);
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleToggleRole = async (user) => {
    setFeedback('');
    const nextRole = user.role === 'admin' ? 'user' : 'admin';
    try {
      const updated = await api.updateAdminUser(user.id, { role: nextRole });
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, ...updated } : u)));
      setFeedback(`Changed ${user.email} role to ${nextRole}.`);
    } catch (err) {
      setFeedback(err.message);
    }
  };

  return (
    <DashboardLayout
      title="Administrator Command Center"
      subtitle="Manage user permissions, triage fraud alerts, and audit system logs"
    >
      {/* Tab Controls */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'alerts', label: `Fraud Alerts (${alerts.length})`, icon: ShieldAlert },
            { id: 'users', label: `Users (${users.length})`, icon: Users },
            { id: 'logs', label: `Activity Logs (${logs.length})`, icon: Activity },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  tab === item.id
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'bg-slate-900/70 text-slate-400 border border-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2">
          <Link to="/history" className="fg-btn-secondary px-3 py-1.5 text-xs">
            All Transactions
          </Link>
          <Link to="/model-info" className="fg-btn-secondary px-3 py-1.5 text-xs">
            Model &amp; Dataset Info
          </Link>
        </div>
      </div>

      {feedback && (
        <div className="mb-4 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-4 py-2.5 text-xs text-cyan-200">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="flex h-52 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
        </div>
      ) : tab === 'alerts' ? (
        <div className="fg-card overflow-hidden p-5">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pr-3">Alert</th>
                  <th className="pb-3 pr-3">Transaction</th>
                  <th className="pb-3 pr-3">Severity</th>
                  <th className="pb-3 pr-3">Risk</th>
                  <th className="pb-3 pr-3">Status</th>
                  <th className="pb-3 text-right">Update Triage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {alerts.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-800/30">
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-white">{a.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{a.description}</p>
                    </td>
                    <td className="py-3 pr-3 font-mono text-cyan-300">
                      <Link to={`/history/${a.transaction_id}`} className="hover:underline">
                        {a.transaction_code}
                      </Link>
                      <span className="ml-2"><DemoBadge isDemo={a.is_demo_data} /></span>
                    </td>
                    <td className="py-3 pr-3"><PredictionBadge prediction={a.severity} /></td>
                    <td className="py-3 pr-3 font-mono font-bold text-white">{a.risk_score}/100</td>
                    <td className="py-3 pr-3">
                      <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
                        {a.alert_status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <select
                        value={a.alert_status}
                        onChange={(e) => handleAlertStatus(a.id, e.target.value)}
                        className="rounded border border-slate-700 bg-[#070f24] px-2 py-1 text-xs text-slate-200"
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="INVESTIGATING">INVESTIGATING</option>
                        <option value="RESOLVED">RESOLVED</option>
                        <option value="DISMISSED">DISMISSED</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'users' ? (
        <div className="fg-card overflow-hidden p-5">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pr-3">Name</th>
                  <th className="pb-3 pr-3">Email</th>
                  <th className="pb-3 pr-3">Role</th>
                  <th className="pb-3 pr-3">Transactions</th>
                  <th className="pb-3 pr-3">Account State</th>
                  <th className="pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-3 font-semibold text-white">{u.full_name}</td>
                    <td className="py-3 pr-3 font-mono text-slate-300">{u.email}</td>
                    <td className="py-3 pr-3">
                      <span className="rounded bg-slate-800 px-2 py-0.5 font-mono uppercase text-cyan-300">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 pr-3 font-mono">{u.transaction_count}</td>
                    <td className="py-3 pr-3">
                      <PredictionBadge prediction={u.is_active ? 'CLEARED' : 'FLAGGED'} />
                    </td>
                    <td className="py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => handleToggleRole(u)}
                        className="fg-btn-secondary px-2.5 py-1 text-[11px]"
                      >
                        Switch Role
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleUserActive(u)}
                        className="fg-btn-secondary px-2.5 py-1 text-[11px]"
                      >
                        {u.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="fg-card overflow-hidden p-5">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="pb-3 pr-3">Timestamp</th>
                  <th className="pb-3 pr-3">Actor</th>
                  <th className="pb-3 pr-3">Action</th>
                  <th className="pb-3 pr-3">Resource</th>
                  <th className="pb-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 pr-3 text-slate-400">
                      {new Date(l.created_at).toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-cyan-300">{l.user_email}</td>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-white">{l.action}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-300">{l.resource}</td>
                    <td className="py-2.5 text-slate-400">{l.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
