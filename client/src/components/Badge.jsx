export default function Badge({ children, tone = 'slate', className = '' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700 ring-slate-500/15',
    green: 'bg-emerald-50 text-emerald-800 ring-emerald-700/15',
    amber: 'bg-amber-50 text-amber-900 ring-amber-700/15',
    red: 'bg-red-50 text-red-800 ring-red-700/15',
    blue: 'bg-blue-50 text-brand ring-brand/15'
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
}
