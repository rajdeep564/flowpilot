import { useNavigate } from 'react-router-dom';
import { LoadingText } from '@/components/shared/LoadingText';
import { Message } from '@/components/shared/Message';
import { PageHeader } from '@/components/shared/PageHeader';
import { AddWebsiteForm } from '@/components/websites/AddWebsiteForm';
import { WebsiteStats } from '@/components/websites/WebsiteStats';
import { WebsiteTable } from '@/components/websites/WebsiteTable';
import { useFetch } from '@/hooks/useFetch';
import { usePolling } from '@/hooks/usePolling';
import { getWebsites } from '@/services/website.service';
import { isRunActive } from '@/utils/format';

export default function WebsitesPage() {
  const navigate = useNavigate();
  const { data: websites, error, isLoading, reload } = useFetch(getWebsites);
  usePolling(reload, Boolean(websites?.some((website) => isRunActive(website.latestRun))));

  return (
    <>
      <PageHeader title="Websites" description="Add a website and FlowPilot audits it for you." />
      <AddWebsiteForm onAdded={(website) => navigate(`/websites/${website.id}`)} />
      <Message isError>{error}</Message>
      {isLoading && <LoadingText />}
      {websites?.length === 0 && (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          No websites yet. Add one above to run your first audit.
        </p>
      )}
      {websites?.length > 0 && (
        <>
          <WebsiteStats websites={websites} />
          <WebsiteTable websites={websites} />
        </>
      )}
    </>
  );
}
