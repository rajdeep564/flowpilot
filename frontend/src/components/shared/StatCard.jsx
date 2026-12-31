import { cn } from 'cn';
import { Card, CardContent } from '@/components/ui/card';

export function StatCard({ label, value, note, className }) {
  return (
    <Card className={cn('self-stretch max-md:col-span-6 md:col-span-4', className)}>
      <CardContent className="space-y-1">
        <p className="text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold tracking-tight">{value}</p>
        <p className="text-xs text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
  );
}
