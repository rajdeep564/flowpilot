import { Loader2 } from 'lucide-react';

export function PageLoader() {
  return (
    <div role="status" className="flex min-h-svh items-center justify-center">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
