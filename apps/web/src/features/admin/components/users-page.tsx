import { useQuery } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { LoadError } from '@/components/load-error';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { authQueries } from '@/features/auth';
import { adminQueries } from '../queries';
import { InviteDialog } from './invite-dialog';
import { InvitesTable } from './invites-table';
import { UsersTable } from './users-data-table';

export function UsersPage() {
  const { data, isPending, isError, refetch } = useQuery(adminQueries.users());
  const invites = useQuery(adminQueries.invites());
  const { data: session } = useQuery(authQueries.session());
  const [inviting, setInviting] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Users</h1>
          <p className="text-sm text-muted-foreground">
            Who can use the dashboard, and what they can do.
          </p>
        </div>
        <Button onClick={() => setInviting(true)}>
          <UserPlus data-icon="inline-start" />
          Invite
        </Button>
        <InviteDialog open={inviting} onOpenChange={setInviting} />
      </div>
      {isPending ? (
        <Skeleton className="h-64" />
      ) : isError ? (
        <LoadError what="users" onRetry={() => void refetch()} />
      ) : (
        <UsersTable data={data} selfId={session?.user.id} />
      )}
      {invites.isError ? (
        <LoadError what="invites" onRetry={() => void invites.refetch()} />
      ) : invites.data?.length ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Pending invites</h2>
          <InvitesTable data={invites.data} />
        </section>
      ) : null}
    </div>
  );
}
