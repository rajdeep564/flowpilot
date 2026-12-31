import { useState } from 'react';
import { CreditCard, Globe, Users } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Message } from '@/components/shared/Message';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { getErrorMessage } from '@/utils/errors';

const LINKS = [
  { to: '/websites', label: 'Websites', icon: Globe },
  { to: '/billing', label: 'Billing', icon: CreditCard },
  { to: '/admin', label: 'Admin', icon: Users, isAdminOnly: true },
];

const getLinkClass = ({ isActive }) =>
  `flex items-center gap-2 rounded-lg p-2 text-sm font-medium ${
    isActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
  }`;

// A top bar on small screens and a sidebar on large ones.
export function AppLayout() {
  const { user, logout } = useAuth();
  const [error, setError] = useState('');
  const links = LINKS.filter(({ isAdminOnly }) => !isAdminOnly || user.role === 'admin');

  const handleLogout = () => logout().catch((err) => setError(getErrorMessage(err)));

  return (
    <div className="min-h-svh lg:pl-60">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b bg-card px-4 py-2 lg:fixed lg:inset-y-0 lg:left-0 lg:w-60 lg:flex-col lg:flex-nowrap lg:items-stretch lg:justify-start lg:gap-6 lg:border-r lg:border-b-0 lg:p-4">
        <Link to="/websites" className="text-base font-semibold lg:p-2">FlowPilot</Link>
        <nav className="order-last flex w-full gap-1 lg:order-none lg:flex-col">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={getLinkClass}>
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="flex min-w-0 items-center gap-4 lg:mt-auto lg:flex-col lg:items-stretch lg:gap-2 lg:border-t lg:pt-4">
          <span className="hidden truncate px-2 text-xs text-muted-foreground sm:block">{user.email}</span>
          <Button variant="outline" onClick={handleLogout}>Log out</Button>
        </div>
      </header>
      {/* The 12-column page grid. Children are full width unless they set lg:col-span-*. */}
      <main className="mx-auto grid max-w-6xl grid-cols-12 items-start gap-6 p-4 *:col-span-12 *:min-w-0 sm:p-6 lg:p-8">
        <Message isError>{error}</Message>
        <Outlet />
      </main>
    </div>
  );
}
