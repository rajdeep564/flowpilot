import { Button } from '@/components/ui/button';

export function Pagination({ page, pageCount, onChange, className = '' }) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Pages" className={`flex items-center justify-between gap-4 text-sm ${className}`}>
      <Button variant="outline" onClick={() => onChange(page - 1)} disabled={page === 1}>Previous</Button>
      <span className="text-muted-foreground tabular-nums">Page {page} of {pageCount}</span>
      <Button variant="outline" onClick={() => onChange(page + 1)} disabled={page >= pageCount}>Next</Button>
    </nav>
  );
}
