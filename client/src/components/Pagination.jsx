import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ page, pages, onPageChange }) {
  if (!pages || pages <= 1) return null;
  return (
    <nav className="flex items-center justify-between border-t border-line px-1 pt-4" aria-label="Pagination">
      <button type="button" onClick={() => onPageChange(page - 1)} disabled={page <= 1} className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-sm font-semibold disabled:opacity-40">
        <ChevronLeft className="h-4 w-4" /> Previous
      </button>
      <span className="text-sm font-medium text-steel">Page {page} of {pages}</span>
      <button type="button" onClick={() => onPageChange(page + 1)} disabled={page >= pages} className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-sm font-semibold disabled:opacity-40">
        Next <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}
