import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { FormField } from '@/components/shared/FormField';
import { Message } from '@/components/shared/Message';
import { Button } from '@/components/ui/button';
import { useForm } from '@/hooks/useForm';
import { forgotPassword } from '@/services/auth.service';

export default function ForgotPasswordPage() {
  const [message, setMessage] = useState('');
  const { field, error, isSubmitting, handleSubmit } = useForm({ email: '' }, async (values) => {
    const data = await forgotPassword(values);
    setMessage(data.message);
  });

  return (
    <AuthLayout
      title="Reset your password"
      description="We'll send you a link that works for 30 minutes"
      footer={<Link to="/login" className="text-primary underline">Back to log in</Link>}
    >
      {message ? (
        <Message>{message}</Message>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Message isError>{error}</Message>
          <FormField label="Email" type="email" autoComplete="email" required {...field('email')} />
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Sending…' : 'Send reset link'}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
