import { Alert, AlertDescription } from '@/components/ui/alert';

export function Message({ children, isError = false }) {
  if (!children) return null;
  return (
    <Alert variant={isError ? 'destructive' : 'default'}>
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}
