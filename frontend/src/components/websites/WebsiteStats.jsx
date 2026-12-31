import { StatCard } from '@/components/shared/StatCard';
import { formatShortDate, formatUrl } from '@/utils/format';

export function WebsiteStats({ websites }) {
  const active = websites.filter(({ isPaused }) => !isPaused);
  const scored = websites.filter(({ latestRun }) => latestRun?.status === 'completed');
  const total = scored.reduce((sum, { latestRun }) => sum + latestRun.score, 0);
  const next = active.toSorted((a, b) => new Date(a.nextRunAt) - new Date(b.nextRunAt))[0];

  return (
    <>
      <StatCard label="Websites" value={websites.length} note={`${active.length} active`} />
      <StatCard
        label="Average score"
        value={scored.length ? Math.round(total / scored.length) : '–'}
        note={`From ${scored.length} ${scored.length === 1 ? 'website' : 'websites'}`}
      />
      <StatCard
        label="Next audit"
        className="max-md:col-span-12"
        value={next ? formatShortDate(next.nextRunAt) : '–'}
        note={next ? formatUrl(next.url) : 'No active websites'}
      />
    </>
  );
}
