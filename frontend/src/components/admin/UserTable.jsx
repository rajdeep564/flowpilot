import { TableCard } from '@/components/shared/TableCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PLAN_LABELS } from '@/config/constants';
import { formatDay } from '@/utils/format';

export function UserTable({ users, savingId, onToggle, footer }) {
  return (
    <TableCard title="All users" footer={footer}>
      <TableHeader>
        <TableRow>
          <TableHead>User</TableHead>
          <TableHead className="hidden sm:table-cell">Plan</TableHead>
          <TableHead className="hidden md:table-cell">Websites</TableHead>
          <TableHead className="hidden md:table-cell">Joined</TableHead>
          <TableHead className="hidden sm:table-cell">Status</TableHead>
          <TableHead><span className="sr-only">Action</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {users.map((user) => (
          <TableRow key={user.id}>
            <TableCell className="w-full max-w-0">
              <p className="truncate font-medium">{user.name}</p>
              <p className="truncate text-muted-foreground">{user.email}</p>
            </TableCell>
            <TableCell className="hidden sm:table-cell">{PLAN_LABELS[user.plan]}</TableCell>
            <TableCell className="hidden md:table-cell">{user.websiteCount}</TableCell>
            <TableCell className="hidden md:table-cell">{formatDay(user.createdAt)}</TableCell>
            <TableCell className="hidden sm:table-cell">
              {user.isDisabled ? (
                <Badge variant="destructive">Disabled</Badge>
              ) : (
                <span className="text-muted-foreground">Active</span>
              )}
            </TableCell>
            <TableCell className="text-right">
              {user.role === 'admin' ? (
                <span className="text-muted-foreground">Admin</span>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => onToggle(user)}
                  disabled={savingId !== null}
                  aria-label={`${user.isDisabled ? 'Enable' : 'Disable'} ${user.email}`}
                >
                  {user.isDisabled ? 'Enable' : 'Disable'}
                </Button>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </TableCard>
  );
}
