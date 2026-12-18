export default function StatCard({ title, value, subtitle, icon: Icon, accent = 'cyan' }) {
  const accents = {
    cyan: 'border-cyan-500/25 text-cyan-400 bg-cyan-500/10',
    emerald: 'border-emerald-500/25 text-emerald-400 bg-emerald-500/10',
    rose: 'border-rose-500/25 text-rose-400 bg-rose-500/10',
    amber: 'border-amber-500/25 text-amber-400 bg-amber-500/10',
    blue: 'border-blue-500/25 text-blue-400 bg-blue-500/10',
    indigo: 'border-indigo-500/25 text-indigo-400 bg-indigo-500/10',
  };

  const badgeStyle = accents[accent] || accents.cyan;

  return (
    <div className="fg-card-hover p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{title}</p>
          <p className="mt-2 truncate font-mono text-2xl font-bold text-white">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-400">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${badgeStyle}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}
