import { Pagination } from '@/components/shared/Pagination';
import { RunStatus } from '@/components/shared/RunStatus';
import { TableCard } from '@/components/shared/TableCard';
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { usePagination } from '@/hooks/usePagination';
import { formatDate, formatShortDate, isRunRetrying } from '@/utils/format';

const PAGE_SIZE = 5;

function RunDetails({ run }) {
  if (isRunRetrying(run)) {
    return `${run.failureReason}. Trying again at ${formatDate(run.nextAttemptAt)}.`;
  }
  if (run.status === 'failed') {
    return `${run.failureReason}.${run.attempts > 1 ? ` Tried ${run.attempts} times.` : ''}`;
  }
  return null;
}

export function RunHistory({ runs }) {
  const { page, pageCount, setPage, pageItems } = usePagination(runs, PAGE_SIZE);

  return (
    <TableCard
      title="Run history"
      footer={<Pagination page={page} pageCount={pageCount} onChange={setPage} className="border-t px-6 py-4" />}
    >
      <TableHeader>
        <TableRow>
          <TableHead>Started</TableHead>
          <TableHead className="text-right">Score</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {pageItems.map((run) => (
          <TableRow key={run.id}>
            <TableCell className="align-top whitespace-normal">
              <p>{formatShortDate(run.createdAt)}</p>
              <p className="text-xs text-muted-foreground">
                {run.trigger === 'schedule' ? 'Scheduled' : 'Started by you'}
              </p>
              <p className="text-xs text-muted-foreground"><RunDetails run={run} /></p>
            </TableCell>
            <TableCell className="text-right align-top">
              {run.status === 'completed' ? (
                <span className="font-medium tabular-nums">{run.score}</span>
              ) : (
                <RunStatus run={run} />
              )}
            </TableCell>
          </TableRow>
        ))}
        {runs.length === 0 && (
          <TableRow>
            <TableCell colSpan={2} className="text-muted-foreground">No audits yet.</TableCell>
          </TableRow>
        )}
      </TableBody>
    </TableCard>
  );
}
