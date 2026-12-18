export function PredictionBadge({ prediction }) {
  const norm = (prediction || '').toLowerCase();
  let classes = 'border-slate-600/50 bg-slate-800/70 text-slate-300';
  let dot = 'bg-slate-400';

  if (norm === 'legitimate' || norm === 'low risk' || norm === 'cleared') {
    classes = 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300';
    dot = 'bg-emerald-400';
  } else if (norm === 'suspicious' || norm === 'review' || norm === 'medium') {
    classes = 'border-amber-500/35 bg-amber-500/15 text-amber-300';
    dot = 'bg-amber-400';
  } else if (norm === 'fraudulent' || norm === 'high risk' || norm === 'flagged' || norm === 'high') {
    classes = 'border-rose-500/40 bg-rose-500/15 text-rose-300';
    dot = 'bg-rose-400';
  }

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${classes}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {prediction}
    </span>
  );
}

export function DemoBadge({ isDemo }) {
  if (!isDemo) {
    return (
      <span className="inline-flex items-center rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
        Live
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded border border-slate-600/50 bg-slate-700/40 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
      Demo
    </span>
  );
}
