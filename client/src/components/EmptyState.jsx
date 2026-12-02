import { PackageOpen } from 'lucide-react';

export default function EmptyState({ title = 'No records found', description, action }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-line px-6 py-12 text-center">
      <div className="mb-4 rounded-full bg-slate-100 p-3 text-steel">
        <PackageOpen className="h-6 w-6" />
      </div>
      <h3 className="font-bold text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-steel">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
