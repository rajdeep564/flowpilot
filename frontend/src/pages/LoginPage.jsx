import { Link, useLocation } from 'react-router-dom';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { FormField } from '@/components/shared/FormField';
import { Message } from '@/components/shared/Message';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { useForm } from '@/hooks/useForm';

export default function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();
  const { field, error, isSubmitting, handleSubmit } = useForm({ email: '', password: '' }, login);

  return (
    <AuthLayout
      title="Log in"
      description="Welcome back to FlowPilot"
      footer={<>New here? <Link to="/signup" className="text-primary underline">Create an account</Link></>}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Message>{location.state?.message}</Message>
        <Message isError>{error}</Message>
        <FormField label="Email" type="email" autoComplete="email" required {...field('email')} />
        <FormField label="Password" type="password" autoComplete="current-password" required {...field('password')} />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Logging in…' : 'Log in'}
        </Button>
        <Link to="/forgot-password" className="block text-center text-sm text-muted-foreground underline">
          Forgot your password?
        </Link>
      </form>
    </AuthLayout>
  );
}
