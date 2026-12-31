import { useState } from 'react';
import { UserTable } from '@/components/admin/UserTable';
import { LoadingText } from '@/components/shared/LoadingText';
import { Message } from '@/components/shared/Message';
import { PageHeader } from '@/components/shared/PageHeader';
import { Pagination } from '@/components/shared/Pagination';
import { useFetch } from '@/hooks/useFetch';
import { getUsers, setUserDisabled } from '@/services/admin.service';
import { getErrorMessage } from '@/utils/errors';

export default function AdminPage() {
  const [page, setPage] = useState(1);
  const { data, error, isLoading, reload } = useFetch(() => getUsers(page), page);
  // The changed user shows at once, while it is being saved.
  const [pending, setPending] = useState(null);
  const [saveError, setSaveError] = useState('');

  const handleToggle = async ({ id, isDisabled }) => {
    setSaveError('');
    setPending({ id, isDisabled: !isDisabled });
    try {
      await setUserDisabled(id, !isDisabled);
      await reload();
    } catch (err) {
      setSaveError(getErrorMessage(err));
    } finally {
      setPending(null);
    }
  };

  const users = data?.users.map((user) => (user.id === pending?.id ? { ...user, ...pending } : user));

  return (
    <>
      <PageHeader
        title="Users"
        description="A disabled user is logged out and their scheduled audits stop. Their subscription is not cancelled."
      />
      <Message isError>{error || saveError}</Message>
      {isLoading && <LoadingText />}
      {users && (
        <UserTable
          users={users}
          savingId={pending?.id ?? null}
          onToggle={handleToggle}
          footer={<Pagination page={page} pageCount={data.pageCount} onChange={setPage} className="border-t px-6 py-4" />}
        />
      )}
    </>
  );
}
