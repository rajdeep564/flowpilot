import { Link } from 'react-router-dom';
import { Pagination } from '@/components/shared/Pagination';
import { RunStatus } from '@/components/shared/RunStatus';
import { TableCard } from '@/components/shared/TableCard';
import { Badge } from '@/components/ui/badge';
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { SCHEDULE_LABELS } from '@/config/constants';
import { usePagination } from '@/hooks/usePagination';
import { formatShortDate, formatUrl } from '@/utils/format';

const PAGE_SIZE = 10;

export function WebsiteTable({ websites }) {
  const { page, pageCount, setPage, pageItems } = usePagination(websites, PAGE_SIZE);

  return (
    <TableCard
      title="Your websites"
      footer={<Pagination page={page} pageCount={pageCount} onChange={setPage} className="border-t px-6 py-4" />}
    >
      <TableHeader>
        <TableRow>
          <TableHead>Website</TableHead>
          <TableHead className="hidden md:table-cell">Schedule</TableHead>
          <TableHead className="hidden sm:table-cell">Last audit</TableHead>
          <TableHead className="text-right">Score</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {pageItems.map(({ id, url, schedule, isPaused, latestRun }) => (
          <TableRow key={id} className="relative">
            <TableCell className="w-full max-w-0">
              <span className="flex items-center gap-2">
                {/* The link covers the whole row. */}
                <Link to={`/websites/${id}`} className="truncate font-medium after:absolute after:inset-0">
                  {formatUrl(url)}
                </Link>
                {isPaused && <Badge variant="outline">Paused</Badge>}
              </span>
            </TableCell>
            <TableCell className="hidden text-muted-foreground md:table-cell">
              {isPaused ? '–' : SCHEDULE_LABELS[schedule]}
            </TableCell>
            <TableCell className="hidden text-muted-foreground sm:table-cell">
              {latestRun?.finishedAt ? formatShortDate(latestRun.finishedAt) : '–'}
            </TableCell>
            <TableCell className="text-right">
              {latestRun?.status === 'completed' ? (
                <span className="text-base font-semibold tabular-nums">{latestRun.score}</span>
              ) : (
                <RunStatus run={latestRun} />
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </TableCard>
  );
}
