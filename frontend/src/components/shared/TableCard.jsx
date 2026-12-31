import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Table } from '@/components/ui/table';

// A card with a table that reaches its edges. `footer` is for pagination.
export function TableCard({ title, footer, children }) {
  return (
    <Card className="gap-4 pb-0">
      <CardHeader>
        <CardTitle><h2>{title}</h2></CardTitle>
      </CardHeader>
      <div className="border-t">
        <Table className="[&_td]:px-4 [&_td]:py-4 [&_td:first-child]:pl-6 [&_td:last-child]:pr-6 [&_th]:px-4 [&_th]:text-xs [&_th]:text-muted-foreground [&_th:first-child]:pl-6 [&_th:last-child]:pr-6">
          {children}
        </Table>
        {footer}
      </div>
    </Card>
  );
}
