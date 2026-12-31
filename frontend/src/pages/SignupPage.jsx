import { Link } from 'react-router-dom';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { FormField } from '@/components/shared/FormField';
import { Message } from '@/components/shared/Message';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { useForm } from '@/hooks/useForm';

export default function SignupPage() {
  const { signup } = useAuth();
  const { field, error, isSubmitting, handleSubmit } = useForm(
    { name: '', email: '', password: '' },
    signup,
  );

  return (
    <AuthLayout
      title="Create your account"
      description="Start with one website for free"
      footer={<>Already have an account? <Link to="/login" className="text-primary underline">Log in</Link></>}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Message isError>{error}</Message>
        <FormField label="Name" autoComplete="name" required {...field('name')} />
        <FormField label="Email" type="email" autoComplete="email" required {...field('email')} />
        <FormField label="Password (at least 8 characters)" type="password" autoComplete="new-password" minLength={8} required {...field('password')} />
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthLayout>
  );
}
