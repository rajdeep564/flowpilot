import { useState } from 'react';
import { Message } from '@/components/shared/Message';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { deleteWebsite } from '@/services/website.service';
import { getErrorMessage } from '@/utils/errors';
import { formatUrl } from '@/utils/format';

export function DeleteWebsiteDialog({ website, onDeleted }) {
  const [error, setError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    setError('');
    setIsDeleting(true);
    try {
      await deleteWebsite(website.id);
      onDeleted();
    } catch (err) {
      setError(getErrorMessage(err));
      setIsDeleting(false);
    }
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="ghost" className="text-muted-foreground" />}>Delete</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {formatUrl(website.url)}?</AlertDialogTitle>
          <AlertDialogDescription>
            The website and all its reports are deleted. You cannot undo this.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Message isError>{error}</Message>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
          <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
            {isDeleting ? 'Deleting…' : 'Delete website'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
