import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { LoadingText } from '@/components/shared/LoadingText';
import { Message } from '@/components/shared/Message';
import { PageHeader } from '@/components/shared/PageHeader';
import { RunStatus } from '@/components/shared/RunStatus';
import { Button } from '@/components/ui/button';
import { AiSuggestions } from '@/components/websites/AiSuggestions';
import { DeleteWebsiteDialog } from '@/components/websites/DeleteWebsiteDialog';
import { EditWebsiteForm } from '@/components/websites/EditWebsiteForm';
import { IssueList } from '@/components/websites/IssueList';
import { PageSpeed } from '@/components/websites/PageSpeed';
import { PagesChecked } from '@/components/websites/PagesChecked';
import { RunHistory } from '@/components/websites/RunHistory';
import { SchedulePicker } from '@/components/websites/SchedulePicker';
import { ScoreSummary } from '@/components/websites/ScoreSummary';
import { useFetch } from '@/hooks/useFetch';
import { usePolling } from '@/hooks/usePolling';
import { getWebsite, startAudit } from '@/services/website.service';
import { getErrorMessage } from '@/utils/errors';
import { formatUrl, isAiActive, isRunActive } from '@/utils/format';

export default function WebsiteDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const { data: website, error, isLoading, reload } = useFetch(() => getWebsite(id), id);
  const [auditError, setAuditError] = useState('');
  const [isStarting, setIsStarting] = useState(false);
  const latestRun = website?.runs[0];
  const report = website?.latestReport;
  const isAuditing = isRunActive(latestRun);
  usePolling(reload, isAuditing || isAiActive(report?.ai));

  const handleAudit = async () => {
    setAuditError('');
    setIsStarting(true);
    try {
      await startAudit(id);
      await reload();
    } catch (err) {
      setAuditError(getErrorMessage(err));
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <>
      <Message isError>{error || auditError}</Message>
      {isLoading && <LoadingText />}
      {website && (
        <>
          <div className="space-y-2">
            <Link to="/websites" className="text-sm text-muted-foreground hover:text-foreground">← All websites</Link>
            <PageHeader title={formatUrl(website.url)}>
              <div className="flex flex-wrap items-center gap-2">
                {latestRun?.status !== 'completed' && <RunStatus run={latestRun} />}
                <DeleteWebsiteDialog website={website} onDeleted={() => navigate('/websites')} />
                <Button variant="outline" onClick={() => setIsEditing(true)} disabled={isEditing || website.isPaused}>
                  Edit
                </Button>
                <Button onClick={handleAudit} disabled={isStarting || isAuditing || website.isPaused}>
                  {isStarting || isAuditing ? 'Auditing…' : 'Run audit'}
                </Button>
              </div>
            </PageHeader>
          </div>
          {isEditing && (
            <EditWebsiteForm
              website={website}
              onSaved={async () => {
                await reload();
                setIsEditing(false);
              }}
              onCancel={() => setIsEditing(false)}
            />
          )}
          {website.isPaused && (
            <Message>
              This website is paused because your plan includes fewer websites.{' '}
              <Link to="/billing" className="text-primary underline">Upgrade</Link> to audit it again.
            </Message>
          )}
          {latestRun?.status === 'failed' && (
            <Message isError>The last audit failed. {latestRun.failureReason}.</Message>
          )}
          {report && <ScoreSummary report={report} />}
          <div className="space-y-6 lg:col-span-8">
            {report ? (
              <>
                <AiSuggestions ai={report.ai} hasAiSuggestions={website.hasAiSuggestions} />
                <IssueList issues={report.issues} />
              </>
            ) : (
              <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                {isAuditing ? 'Checking the website. This usually takes less than a minute.' : 'No report yet.'}
              </p>
            )}
          </div>
          <div className="space-y-6 lg:col-span-4">
            {!website.isPaused && <SchedulePicker website={website} onChanged={reload} />}
            {report && <PageSpeed pageSpeed={report.pageSpeed} />}
            <RunHistory runs={website.runs} />
          </div>
          {report && <PagesChecked pages={report.pages} />}
        </>
      )}
    </>
  );
}
