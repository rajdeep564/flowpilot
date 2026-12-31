import { FormField } from '@/components/shared/FormField';
import { Message } from '@/components/shared/Message';
import { Button } from '@/components/ui/button';
import { useForm } from '@/hooks/useForm';
import { changeWebsiteUrl } from '@/services/website.service';

export function EditWebsiteForm({ website, onSaved, onCancel }) {
  const { field, error, isSubmitting, handleSubmit } = useForm({ url: website.url }, async (values) => {
    await changeWebsiteUrl(website.id, values);
    await onSaved();
  });

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl bg-card shadow-xs ring-1 ring-border p-6">
      <Message isError>{error}</Message>
      <FormField label="Website URL" autoCapitalize="none" autoFocus required {...field('url')} />
      <p className="text-sm text-muted-foreground">
        A new address starts fresh: the old reports are deleted and a new audit runs.
      </p>
      <div className="flex gap-2">
        <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Checking website…' : 'Save'}</Button>
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
      </div>
    </form>
  );
}
