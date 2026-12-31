import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PLAN_LABELS, SCHEDULE_LABELS } from '@/config/constants';

const formatWebsites = (count) => {
  if (count === null) return 'Unlimited websites';
  return count === 1 ? '1 website' : `${count} websites`;
};

export function PlanCard({ plan, isCurrent, isNext, isBusy, isDisabled, onChoose }) {
  const name = PLAN_LABELS[plan.id];
  return (
    <Card className={`self-stretch md:col-span-4 ${isCurrent ? 'ring-2 ring-primary' : ''}`}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2">
          <h2>{name}</h2>
          {isCurrent && <Badge>Current plan</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <p>
          <span className="text-2xl font-semibold tracking-tight">${plan.price}</span>
          <span className="text-muted-foreground"> / month</span>
        </p>
        <ul className="flex-1 space-y-1">
          <li>{formatWebsites(plan.websites)}</li>
          <li>Audits: {SCHEDULE_LABELS[plan.schedule].toLowerCase()}</li>
          <li>{plan.aiSuggestions ? 'AI suggestions' : 'Audit report only'}</li>
        </ul>
        {!isCurrent && (
          <Button variant={isNext ? 'default' : 'outline'} onClick={() => onChoose(plan.id)} disabled={isDisabled}>
            {isBusy ? 'Opening Stripe…' : `Switch to ${name}`}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
