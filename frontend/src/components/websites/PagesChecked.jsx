import { TableCard } from '@/components/shared/TableCard';
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatSize, formatUrl } from '@/utils/format';

export function PagesChecked({ pages }) {
  return (
    <TableCard title={`Pages checked (${pages.length})`}>
      <TableHeader>
        <TableRow>
          <TableHead>Page</TableHead>
          <TableHead className="hidden text-right sm:table-cell">Status</TableHead>
          <TableHead className="text-right">Response</TableHead>
          <TableHead className="hidden text-right sm:table-cell">Size</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {pages.map((page) => (
          <TableRow key={page.url}>
            <TableCell className="w-full max-w-0 truncate" title={page.url}>{formatUrl(page.url)}</TableCell>
            <TableCell className="hidden text-right tabular-nums sm:table-cell">{page.status}</TableCell>
            <TableCell className="text-right tabular-nums">{page.responseTimeMs} ms</TableCell>
            <TableCell className="hidden text-right tabular-nums sm:table-cell">{formatSize(page.sizeBytes)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </TableCard>
  );
}
