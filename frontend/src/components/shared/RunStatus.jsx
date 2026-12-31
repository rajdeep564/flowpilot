import { Badge } from '@/components/ui/badge';
import { isRunRetrying } from '@/utils/format';

const STATUS = {
  queued: { label: 'Queued', variant: 'secondary' },
  running: { label: 'Auditing…', variant: 'secondary' },
  retrying: { label: 'Retrying', variant: 'secondary' },
  completed: { label: 'Completed', variant: 'outline' },
  failed: { label: 'Failed', variant: 'destructive' },
};

export function RunStatus({ run }) {
  const status = isRunRetrying(run) ? 'retrying' : run?.status;
  const { label, variant } = STATUS[status] ?? { label: 'Not audited', variant: 'outline' };
  return <Badge variant={variant}>{label}</Badge>;
}
