import { useState } from 'react';
import { Message } from '@/components/shared/Message';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { SCHEDULE_LABELS } from '@/config/constants';
import { updateSchedule } from '@/services/website.service';
import { getErrorMessage } from '@/utils/errors';
import { formatDate } from '@/utils/format';

export function SchedulePicker({ website, onChanged }) {
  // The new choice shows at once, while it is being saved.
  const [pending, setPending] = useState(null);
  const [error, setError] = useState('');

  const handleChange = async ({ target }) => {
    setError('');
    setPending(target.value);
    try {
      await updateSchedule(website.id, target.value);
      await onChanged();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPending(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle><h2><label htmlFor="schedule">Audit schedule</label></h2></CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <Message isError>{error}</Message>
        <NativeSelect
          id="schedule"
          className="w-full"
          value={pending ?? website.schedule}
          onChange={handleChange}
          disabled={pending !== null}
        >
          {Object.entries(SCHEDULE_LABELS).map(([value, label]) => {
            const isAllowed = website.allowedSchedules.includes(value);
            return (
              <NativeSelectOption key={value} value={value} disabled={!isAllowed}>
                {isAllowed ? label : `${label} (upgrade needed)`}
              </NativeSelectOption>
            );
          })}
        </NativeSelect>
        <p className="text-xs text-muted-foreground">Next audit: {formatDate(website.nextRunAt)}</p>
      </CardContent>
    </Card>
  );
}
