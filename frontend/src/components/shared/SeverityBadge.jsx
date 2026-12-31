import { Badge } from '@/components/ui/badge';

const VARIANT = { high: 'destructive', medium: 'secondary', low: 'outline' };

export function SeverityBadge({ level }) {
  return <Badge variant={VARIANT[level]} className="capitalize">{level}</Badge>;
}
