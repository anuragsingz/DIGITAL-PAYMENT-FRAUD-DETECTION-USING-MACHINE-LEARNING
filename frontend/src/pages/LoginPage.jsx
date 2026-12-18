import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail, demoPass) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError('');
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#050a18] px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <Link to="/" className="mb-8 flex items-center justify-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 shadow-lg shadow-cyan-500/25">
            <ShieldCheck className="h-6 w-6 text-white" />
          </div>
          <div>
            <p className="text-xl font-bold text-white">FraudGuard AI</p>
            <p className="text-xs text-cyan-400">Security Operations Portal</p>
          </div>
        </Link>

        <div className="fg-card p-7">
          <h1 className="text-2xl font-bold text-white">Sign in to your account</h1>
          <p className="mt-1 text-sm text-slate-400">
            Access live transaction risk analysis, history, and fraud telemetry.
          </p>

          {error && (
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="analyst@fraudguard.demo"
                  className="fg-input pl-10"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="fg-input pl-10"
                />
              </div>
            </div>

            <button type="submit" disabled={submitting} className="fg-btn-primary w-full py-3">
              {submitting ? 'Authenticating...' : 'Sign In'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* Documented Demo Accounts */}
          <div className="mt-6 rounded-xl border border-cyan-500/25 bg-[#070f24] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <KeyRound className="h-3.5 w-3.5" />
              College Demo Accounts (Click to Autofill)
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => fillDemo('admin@fraudguard.demo', 'Admin@Demo2026')}
                className="rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-left transition hover:border-cyan-400"
              >
                <p className="text-xs font-semibold text-white">Administrator</p>
                <p className="truncate font-mono text-[10px] text-slate-400">admin@fraudguard.demo</p>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('analyst@fraudguard.demo', 'Analyst@Demo2026')}
                className="rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-left transition hover:border-cyan-400"
              >
                <p className="text-xs font-semibold text-white">Regular Analyst</p>
                <p className="truncate font-mono text-[10px] text-slate-400">analyst@fraudguard.demo</p>
              </button>
            </div>
          </div>

          <p className="mt-5 text-center text-sm text-slate-400">
            New analyst?{' '}
            <Link to="/register" className="font-semibold text-cyan-400 hover:text-cyan-300">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
