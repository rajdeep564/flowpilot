import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function PageSpeed({ pageSpeed }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle><h2>PageSpeed</h2></CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {pageSpeed ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <p className="text-muted-foreground">
                <span className="text-2xl font-semibold tracking-tight text-foreground">{pageSpeed.score}</span> / 100
              </p>
              {pageSpeed.isSample && <Badge variant="outline">Sample data</Badge>}
            </div>
            <dl className="space-y-2">
              {pageSpeed.metrics.map(({ name, value }) => (
                <div key={name} className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{name}</dt>
                  <dd className="font-medium whitespace-nowrap tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-muted-foreground">
              {pageSpeed.isSample
                ? 'These are not real results. Add a Google PageSpeed API key to measure this website.'
                : 'Homepage on a mobile phone, measured by Google. Not part of the overall score.'}
            </p>
          </>
        ) : (
          <p className="text-muted-foreground">No PageSpeed result for this audit.</p>
        )}
      </CardContent>
    </Card>
  );
}
