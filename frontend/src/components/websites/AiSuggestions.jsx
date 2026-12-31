import { Link } from 'react-router-dom';
import { Message } from '@/components/shared/Message';
import { SeverityBadge } from '@/components/shared/SeverityBadge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCategory, formatDate, isAiRetrying } from '@/utils/format';

function Content({ ai, hasAiSuggestions }) {
  if (!ai) {
    return (
      <p className="text-muted-foreground">
        {hasAiSuggestions ? (
          'Suggestions will appear after the next audit.'
        ) : (
          <>
            AI suggestions are included in the Pro and Business plans.{' '}
            <Link to="/billing" className="text-primary underline">See plans</Link>
          </>
        )}
      </p>
    );
  }
  if (ai.status === 'failed') {
    return <Message isError>Could not get suggestions. {ai.failureReason}.</Message>;
  }
  if (isAiRetrying(ai)) {
    return (
      <p className="text-muted-foreground">
        {ai.failureReason}. Trying again at {formatDate(ai.nextAttemptAt)}.
      </p>
    );
  }
  if (ai.status !== 'completed') {
    return <p role="status" className="text-muted-foreground">Reading the report…</p>;
  }
  return (
    <div className="space-y-4">
      <p>{ai.summary}</p>
      <ol className="divide-y border-t pt-4">
        {ai.suggestions.map((suggestion) => (
          <li key={suggestion.title + suggestion.action} className="space-y-1 py-4 first:pt-0 last:pb-0">
            <div className="flex items-start justify-between gap-4">
              <span className="font-medium">{suggestion.title}</span>
              <SeverityBadge level={suggestion.priority} />
            </div>
            <p className="break-words">{suggestion.action}</p>
            <p className="text-muted-foreground">{formatCategory(suggestion.category)}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function AiSuggestions(props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle><h2>What to update</h2></CardTitle>
      </CardHeader>
      <CardContent><Content {...props} /></CardContent>
    </Card>
  );
}
