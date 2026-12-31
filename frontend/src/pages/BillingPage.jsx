import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PlanCard } from '@/components/billing/PlanCard';
import { LoadingText } from '@/components/shared/LoadingText';
import { Message } from '@/components/shared/Message';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { PLAN_LABELS } from '@/config/constants';
import { useFetch } from '@/hooks/useFetch';
import { changePlan, getBilling, openPortal, refreshBilling } from '@/services/billing.service';
import { getErrorMessage } from '@/utils/errors';
import { formatDay } from '@/utils/format';

function getStatusText({ subscription }) {
  if (subscription?.endsAt) return `Ends on ${formatDay(subscription.endsAt)}. After that you are on Free.`;
  if (subscription?.renewsAt) return `Renews on ${formatDay(subscription.renewsAt)}.`;
  return '';
}

export default function BillingPage() {
  // Stripe sends the user back here with ?updated=1.
  const [searchParams] = useSearchParams();
  const { data: billing, error, isLoading } = useFetch(
    searchParams.has('updated') ? refreshBilling : getBilling,
  );
  const [opening, setOpening] = useState(null);
  const [openError, setOpenError] = useState('');

  const goToStripe = async (name, getUrl) => {
    setOpenError('');
    setOpening(name);
    try {
      window.location.assign(await getUrl());
    } catch (err) {
      setOpenError(getErrorMessage(err));
      setOpening(null);
    }
  };

  const currentPrice = billing?.plans.find(({ id }) => id === billing.plan).price;
  // Only the next plan up gets the strong button.
  const nextPlan = billing?.plans.find(({ price }) => price > currentPrice);
  const hasFailedPayment = billing?.subscription && billing.subscription.status !== 'active';

  return (
    <>
      <PageHeader title="Billing" />
      <Message isError>{error || openError}</Message>
      {isLoading && <LoadingText />}
      {billing && (
        <>
          <Message isError>
            {hasFailedPayment && 'Your last payment failed. Update your card in Manage billing to keep your plan.'}
          </Message>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-card shadow-xs ring-1 ring-border p-6 text-sm">
            <div className="space-y-1">
              <h2 className="text-base font-semibold">{PLAN_LABELS[billing.plan]} plan</h2>
              <p className="text-muted-foreground">
                {getStatusText(billing)} Websites added: {billing.websiteCount}.
              </p>
            </div>
            {billing.subscription && (
              <Button
                variant="outline"
                onClick={() => goToStripe('portal', openPortal)}
                disabled={opening !== null}
              >
                {opening === 'portal' ? 'Opening Stripe…' : 'Manage billing'}
              </Button>
            )}
          </div>
          {billing.plans.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              isCurrent={plan.id === billing.plan}
              isNext={plan.id === nextPlan?.id}
              isBusy={opening === plan.id}
              isDisabled={opening !== null}
              onChoose={(id) => goToStripe(id, () => changePlan(id))}
            />
          ))}
          <p className="text-sm text-muted-foreground">
            If you move to a smaller plan, your oldest websites stay active and the rest are paused.
            Nothing is deleted.
          </p>
        </>
      )}
    </>
  );
}
