import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCategory, formatDate } from '@/utils/format';

export function ScoreSummary({ report }) {
  return (
    <>
      <Card className="self-stretch lg:col-span-4">
        <CardHeader>
          <CardTitle><h2>Overall score</h2></CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-muted-foreground">
            <span className="text-5xl font-semibold tracking-tight text-foreground">{report.overallScore}</span> / 100
          </p>
          <p className="text-xs text-muted-foreground">Audited {formatDate(report.finishedAt)}</p>
        </CardContent>
      </Card>
      <Card className="self-stretch lg:col-span-8">
        <CardHeader>
          <CardTitle><h2>Score by category</h2></CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="space-y-2">
            {Object.entries(report.categoryScores).map(([category, score]) => (
              <div key={category} className="grid grid-cols-12 items-center gap-4">
                <dt className="col-span-4 text-muted-foreground sm:col-span-3">{formatCategory(category)}</dt>
                <dd className="col-span-8 flex items-center gap-4 sm:col-span-9">
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-primary/10" aria-hidden="true">
                    <span className="block h-full rounded-full bg-primary" style={{ width: `${score}%` }} />
                  </span>
                  <span className="w-8 text-right font-medium tabular-nums">{score}</span>
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </>
  );
}
