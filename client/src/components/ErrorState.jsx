import { AlertTriangle } from 'lucide-react';
import Button from './Button';

export default function ErrorState({ message = 'Unable to load this information.', onRetry }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-red-100 bg-red-50 px-6 py-10 text-center">
      <AlertTriangle className="h-7 w-7 text-red-600" />
      <p className="mt-3 max-w-md text-sm font-semibold text-red-800">{message}</p>
      {onRetry && <Button variant="secondary" className="mt-4" onClick={onRetry}>Try again</Button>}
    </div>
  );
}
