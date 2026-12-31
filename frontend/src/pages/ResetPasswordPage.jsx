import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { FormField } from '@/components/shared/FormField';
import { Message } from '@/components/shared/Message';
import { Button } from '@/components/ui/button';
import { useForm } from '@/hooks/useForm';
import { resetPassword } from '@/services/auth.service';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');
  const { field, error, isSubmitting, handleSubmit } = useForm({ password: '' }, async (values) => {
    const { message } = await resetPassword({ ...values, token });
    navigate('/login', { replace: true, state: { message } });
  });

  return (
    <AuthLayout
      title="Choose a new password"
      description="You will be logged out on your other devices"
      footer={<Link to="/forgot-password" className="text-primary underline">Request a new link</Link>}
    >
      {token ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Message isError>{error}</Message>
          <FormField label="New password (at least 8 characters)" type="password" autoComplete="new-password" minLength={8} required {...field('password')} />
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save password'}
          </Button>
        </form>
      ) : (
        <Message isError>This reset link is incomplete.</Message>
      )}
    </AuthLayout>
  );
}
