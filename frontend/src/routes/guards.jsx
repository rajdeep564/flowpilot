import { Navigate, Outlet } from 'react-router-dom';
import { PageLoader } from '@/components/shared/PageLoader';
import { useAuth } from '@/hooks/useAuth';

export function PrivateRoute() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <PageLoader />;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

export function PublicRoute() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <PageLoader />;
  return user ? <Navigate to="/websites" replace /> : <Outlet />;
}

// Used inside PrivateRoute. The server checks the role as well.
export function AdminRoute() {
  const { user } = useAuth();
  return user.role === 'admin' ? <Outlet /> : <Navigate to="/websites" replace />;
}
