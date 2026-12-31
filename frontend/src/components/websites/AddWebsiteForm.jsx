import { FormField } from '@/components/shared/FormField';
import { Message } from '@/components/shared/Message';
import { Button } from '@/components/ui/button';
import { useForm } from '@/hooks/useForm';
import { addWebsite } from '@/services/website.service';

export function AddWebsiteForm({ onAdded }) {
  const { field, error, isSubmitting, handleSubmit } = useForm({ url: '' }, async (values) => {
    onAdded(await addWebsite(values));
  });

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl bg-card shadow-xs ring-1 ring-border p-6">
      <Message isError>{error}</Message>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <div className="flex-1">
          <FormField label="Website URL" placeholder="example.com" autoCapitalize="none" required {...field('url')} />
        </div>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Checking website…' : 'Add website'}
        </Button>
      </div>
    </form>
  );
}
