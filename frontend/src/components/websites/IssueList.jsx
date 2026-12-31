import { SeverityBadge } from '@/components/shared/SeverityBadge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCategory, formatUrl } from '@/utils/format';

function Issue({ issue }) {
  return (
    <li className="space-y-1 py-4 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-4">
        <span className="font-medium">{issue.title}</span>
        <SeverityBadge level={issue.severity} />
      </div>
      <p className="text-muted-foreground">
        {formatCategory(issue.category)}, −{issue.pointsLost} points
      </p>
      {issue.pages.length > 0 && (
        <ul className="break-all text-muted-foreground">
          {issue.pages.map((url) => <li key={url}>{formatUrl(url)}</li>)}
        </ul>
      )}
    </li>
  );
}

export function IssueList({ issues }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle><h2>Issues ({issues.length})</h2></CardTitle>
      </CardHeader>
      <CardContent>
        {issues.length === 0 ? (
          <p className="text-muted-foreground">No issues found.</p>
        ) : (
          <ul className="divide-y">
            {issues.map((issue) => <Issue key={issue.id} issue={issue} />)}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
