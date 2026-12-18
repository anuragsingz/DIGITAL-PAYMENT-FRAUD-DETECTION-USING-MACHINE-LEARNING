import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BrainCircuit,
  Cpu,
  Database,
  FileSpreadsheet,
  Lock,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [modelMeta, setModelMeta] = useState(null);

  useEffect(() => {
    api
      .getModelMetrics()
      .then((data) => setModelMeta(data))
      .catch(() => {});
  }, []);

  const selectedMetrics = modelMeta?.selected_metrics;

  return (
    <div className="min-h-screen bg-[#050a18] text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-800/70 bg-[#050a18]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 shadow-lg shadow-cyan-500/25">
              <ShieldCheck className="h-6 w-6 text-white" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-white">FraudGuard AI</span>
              <span className="ml-2 hidden rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-cyan-300 sm:inline-block">
                ML Risk Engine
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-300 md:flex">
            <a href="#features" className="transition hover:text-cyan-300">Features</a>
            <a href="#how-it-works" className="transition hover:text-cyan-300">How It Works</a>
            <a href="#ml-engine" className="transition hover:text-cyan-300">Machine Learning</a>
            <a href="#tech-stack" className="transition hover:text-cyan-300">Tech Stack</a>
          </nav>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link to="/dashboard" className="fg-btn-primary">
                Explore Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="fg-btn-secondary hidden sm:inline-flex">
                  Sign In
                </Link>
                <Link to="/register" className="fg-btn-primary">
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-800/70">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(6,182,212,0.16),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(37,99,235,0.16),transparent_55%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-24">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-1.5 text-xs font-semibold text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Digital Payment Risk Intelligence
            </div>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
              Secure Every Transaction with{' '}
              <span className="bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
                Intelligent Fraud Detection.
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              FraudGuard AI analyzes digital payment telemetry, balance inconsistencies, and
              velocity patterns in real time using calibrated machine learning pipelines and SHAP
              explainability to classify transactions as Legitimate, Suspicious, or Fraudulent.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link to={isAuthenticated ? '/detect' : '/register'} className="fg-btn-primary px-6 py-3 text-base">
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to={isAuthenticated ? '/dashboard' : '/login'} className="fg-btn-secondary px-6 py-3 text-base">
                Explore Dashboard
              </Link>
            </div>

            {selectedMetrics && (
              <div className="mt-10 grid grid-cols-3 gap-4 border-t border-slate-800/80 pt-6">
                <div>
                  <p className="font-mono text-2xl font-bold text-cyan-400">
                    {(selectedMetrics.roc_auc * 100).toFixed(2)}%
                  </p>
                  <p className="text-xs text-slate-400">Test ROC-AUC</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-emerald-400">
                    {(selectedMetrics.precision * 100).toFixed(1)}%
                  </p>
                  <p className="text-xs text-slate-400">Fraud Precision</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-blue-400">
                    {modelMeta?.selected_model}
                  </p>
                  <p className="text-xs text-slate-400">Active Classifier</p>
                </div>
              </div>
            )}
          </div>

          {/* Abstract Fintech Security Network Graphic */}
          <div className="relative">
            <div className="fg-card relative overflow-hidden p-6 sm:p-8">
              <div className="mb-4 flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
                  <Activity className="h-4 w-4" /> Real-Time Telemetry Graph
                </span>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  Simulation Engine Online
                </span>
              </div>

              <svg viewBox="0 0 460 280" className="w-full">
                <defs>
                  <linearGradient id="fgLineCyan" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.2" />
                    <stop offset="50%" stopColor="#22d3ee" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.3" />
                  </linearGradient>
                  <linearGradient id="fgLineRed" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="#fb7185" stopOpacity="0.9" />
                  </linearGradient>
                </defs>

                {/* Subtle grid */}
                <g stroke="#1e293b" strokeWidth="1" strokeDasharray="3 4">
                  <line x1="20" y1="60" x2="440" y2="60" />
                  <line x1="20" y1="140" x2="440" y2="140" />
                  <line x1="20" y1="220" x2="440" y2="220" />
                </g>

                {/* Network Edges */}
                <path d="M 65 75 Q 150 40 230 140" fill="none" stroke="url(#fgLineCyan)" strokeWidth="2.5" />
                <path d="M 65 205 Q 150 220 230 140" fill="none" stroke="url(#fgLineCyan)" strokeWidth="2.5" />
                <path d="M 230 140 Q 320 65 395 75" fill="none" stroke="url(#fgLineCyan)" strokeWidth="2.5" />
                <path d="M 230 140 Q 320 215 395 205" fill="none" stroke="url(#fgLineRed)" strokeWidth="2.5" strokeDasharray="6 4" />

                {/* Left Nodes */}
                <circle cx="65" cy="75" r="22" fill="#0b1530" stroke="#22d3ee" strokeWidth="2" />
                <text x="65" y="79" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="600">PAYMENT</text>

                <circle cx="65" cy="205" r="22" fill="#0b1530" stroke="#3b82f6" strokeWidth="2" />
                <text x="65" y="209" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="600">TRANSFER</text>

                {/* Center AI Shield Hub */}
                <circle cx="230" cy="140" r="46" fill="#0f1b3d" stroke="#06b6d4" strokeWidth="2.5" />
                <circle cx="230" cy="140" r="56" fill="none" stroke="#06b6d4" strokeOpacity="0.25" strokeWidth="1.5" />
                <text x="230" y="136" textAnchor="middle" fill="#22d3ee" fontSize="12" fontWeight="700">ML CORE</text>
                <text x="230" y="152" textAnchor="middle" fill="#94a3b8" fontSize="9">SHAP + RISK</text>

                {/* Right Output Nodes */}
                <rect x="348" y="52" width="94" height="44" rx="10" fill="#064e3b" fillOpacity="0.45" stroke="#10b981" strokeWidth="1.5" />
                <text x="395" y="71" textAnchor="middle" fill="#6ee7b7" fontSize="10" fontWeight="700">CLEARED</text>
                <text x="395" y="86" textAnchor="middle" fill="#a7f3d0" fontSize="9">Risk &lt; 35%</text>

                <rect x="348" y="182" width="94" height="44" rx="10" fill="#881337" fillOpacity="0.45" stroke="#f43f5e" strokeWidth="1.5" />
                <text x="395" y="201" textAnchor="middle" fill="#fda4af" fontSize="10" fontWeight="700">HIGH RISK</text>
                <text x="395" y="216" textAnchor="middle" fill="#fecdd3" fontSize="9">Alert Triggered</text>
              </svg>

              <div className="mt-4 grid grid-cols-3 gap-3 text-center text-xs">
                <div className="rounded-lg border border-slate-800 bg-[#070f24] p-2.5">
                  <p className="font-semibold text-emerald-400">Legitimate</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">0 - 34 Score</p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070f24] p-2.5">
                  <p className="font-semibold text-amber-400">Suspicious</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">35 - 69 Score</p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070f24] p-2.5">
                  <p className="font-semibold text-rose-400">Fraudulent</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">70 - 100 Score</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Key Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-cyan-400">Core Capabilities</p>
          <h2 className="mt-2 text-3xl font-bold text-white">Enterprise-Grade Risk Monitoring</h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-400">
            Designed to simulate end-to-end digital payment monitoring from feature engineering to
            automated security alerts.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: ScanSearch,
              title: 'Real-Time Transaction Scoring',
              desc: 'Evaluates amount, channel type, time step, and sender/receiver balance deltas in milliseconds via FastAPI.',
            },
            {
              icon: BrainCircuit,
              title: 'SHAP Model Explainability',
              desc: 'Reveals exact contributing risk factors behind each flagged transaction rather than black-box scores.',
            },
            {
              icon: FileSpreadsheet,
              title: 'Batch CSV Screening',
              desc: 'Upload multi-transaction CSV ledgers, validate schemas, run vectorized scoring, and export audit reports.',
            },
            {
              icon: ShieldAlert,
              title: 'Automated Alert Queue',
              desc: 'Suspicious and High-Risk predictions automatically trigger triage alerts for administrator review.',
            },
            {
              icon: Lock,
              title: 'Role-Based Access Control',
              desc: 'Bcrypt password hashing, JWT authentication, and separated Analyst vs Administrator permissions.',
            },
            {
              icon: Database,
              title: 'Persistent Audit Ledger',
              desc: 'Every prediction, engineered balance metric, alert status, and user action is logged to SQL storage.',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div key={feat.title} className="fg-card-hover p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-white">{feat.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-slate-800/70 bg-[#081024]/70 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-cyan-400">Architecture Flow</p>
            <h2 className="mt-2 text-3xl font-bold text-white">How FraudGuard AI Works</h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-4">
            {[
              {
                step: '01',
                title: 'Transaction Ingestion',
                desc: 'Submit single transaction parameters or upload a batch CSV ledger through the validated React interface.',
              },
              {
                step: '02',
                title: 'Feature Engineering',
                desc: 'Identical Joblib preprocessing calculates balance errors, drain indicators, ratios, and temporal windows.',
              },
              {
                step: '03',
                title: 'ML Risk Scoring',
                desc: 'Calibrated ensemble classifiers output fraud probability, 0–100 risk score, and SHAP factor attributions.',
              },
              {
                step: '04',
                title: 'Alert & Audit Persistence',
                desc: 'Results store in SQL tables and surface on live analytics dashboards and the Admin alert queue.',
              },
            ].map((item) => (
              <div key={item.step} className="fg-card p-6">
                <span className="font-mono text-2xl font-extrabold text-cyan-400">{item.step}</span>
                <h3 className="mt-3 text-base font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-400">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ML Engine Section */}
      <section id="ml-engine" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="fg-card p-8">
          <div className="grid items-center gap-8 lg:grid-cols-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-cyan-400">
                PaySim Benchmark Pipeline
              </p>
              <h2 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
                Multi-Model Evaluation & Leakage-Free Training
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                We benchmark five distinct algorithms — Logistic Regression, Decision Tree, Random
                Forest, XGBoost, and Isolation Forest — using stratified 80/20 splitting, balanced
                class weighting, and sigmoid probability calibration.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to={isAuthenticated ? '/model-info' : '/login'} className="fg-btn-primary">
                  Inspect Model Metrics
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="space-y-3">
              {(modelMeta?.model_comparison || []).map((m) => (
                <div
                  key={m.model_name}
                  className={`flex items-center justify-between rounded-lg border px-4 py-3 ${
                    m.model_name === modelMeta?.selected_model
                      ? 'border-cyan-500/40 bg-cyan-500/10'
                      : 'border-slate-800 bg-[#070f24]'
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {m.model_name}
                      {m.model_name === modelMeta?.selected_model && (
                        <span className="ml-2 rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                          SELECTED
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-400">
                      Precision {(m.precision * 100).toFixed(1)}% · Recall {(m.recall * 100).toFixed(1)}%
                    </p>
                  </div>
                  <div className="text-right font-mono">
                    <p className="text-sm font-bold text-cyan-300">F1 {(m.f1_score * 100).toFixed(1)}%</p>
                    <p className="text-[11px] text-slate-400">ROC {(m.roc_auc * 100).toFixed(2)}%</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Tech Stack */}
      <section id="tech-stack" className="border-t border-slate-800/70 bg-[#081024]/50 py-14">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <p className="text-xs font-bold uppercase tracking-widest text-cyan-400">Technology Stack</p>
          <h2 className="mt-2 text-2xl font-bold text-white">Built with Industry-Standard Tools</h2>
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { name: 'React + Vite', role: 'SPA Frontend' },
              { name: 'Tailwind + Recharts', role: 'UI & Telemetry' },
              { name: 'FastAPI + Pydantic', role: 'REST Backend' },
              { name: 'Scikit-Learn + XGBoost', role: 'ML Pipeline' },
              { name: 'SHAP + Joblib', role: 'Explainability' },
              { name: 'PostgreSQL / SQLite', role: 'Persistence' },
            ].map((tech) => (
              <div key={tech.name} className="fg-card p-4">
                <Cpu className="mx-auto h-5 w-5 text-cyan-400" />
                <p className="mt-2 text-sm font-semibold text-white">{tech.name}</p>
                <p className="text-xs text-slate-400">{tech.role}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-[#040814] py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-center text-xs text-slate-400 sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <div>
            <p className="font-semibold text-slate-200">
              FraudGuard AI — Intelligent Digital Payment Fraud Detection & Risk Analysis System
            </p>
            <p className="mt-1">
              B.Tech CSE (AI & ML) 7th Semester Major Project · Technocrats Institute of Technology,
              Bhopal (RGPV University)
            </p>
          </div>
          <p className="max-w-md text-[11px] text-slate-500">
            Simulation Notice: This platform simulates digital payment fraud monitoring using PaySim
            transaction schemas and does not connect to live banking, UPI, or payment gateways.
          </p>
        </div>
      </footer>
    </div>
  );
}
