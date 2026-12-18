export default function RiskGauge({ score = 0, category = 'LOW RISK' }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  let strokeColor = '#10b981'; // green
  let glowClass = 'text-emerald-400';
  if (clamped >= 70) {
    strokeColor = '#f43f5e'; // red
    glowClass = 'text-rose-400';
  } else if (clamped >= 35) {
    strokeColor = '#f59e0b'; // orange
    glowClass = 'text-amber-400';
  }

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative h-40 w-40">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 140 140">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#1e293b"
            strokeWidth="12"
          />
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`font-mono text-3xl font-bold ${glowClass}`}>
            {clamped.toFixed(1)}
          </span>
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            / 100 Risk
          </span>
        </div>
      </div>
      <span className={`mt-1 text-xs font-bold uppercase tracking-widest ${glowClass}`}>
        {category}
      </span>
    </div>
  );
}
