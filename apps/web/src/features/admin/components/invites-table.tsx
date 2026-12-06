import type { Invite } from '@repo/shared';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatTime, formatTimeAgo, label } from '@/lib/format';
import { useRevokeInviteMutation } from '../mutations';

/** Open invites; an expired one stays until revoked, holding its email. */
export function InvitesTable({
  data,
  now = new Date(),
}: {
  data: Invite[];
  now?: Date;
}) {
  return (
    <div className="overflow-hidden rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Sent</TableHead>
            <TableHead>Expires</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((invite) => (
            <TableRow key={invite.id}>
              <TableCell className="font-medium">{invite.email}</TableCell>
              <TableCell>{label(invite.role)}</TableCell>
              <TableCell title={formatTime(invite.createdAt)}>
                {formatTimeAgo(invite.createdAt)}
              </TableCell>
              <TableCell title={formatTime(invite.expiresAt)}>
                {invite.expiresAt <= now ? (
                  <Badge variant="outline">Expired</Badge>
                ) : (
                  formatTimeAgo(invite.expiresAt)
                )}
              </TableCell>
              <TableCell className="text-right">
                <RevokeInviteButton invite={invite} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function RevokeInviteButton({ invite }: { invite: Invite }) {
  const { mutate, isPending } = useRevokeInviteMutation(invite.id);
  const [open, setOpen] = useState(false);
  const revoke = () => {
    setOpen(false);
    mutate(undefined, {
      onSuccess: () => toast.success(`Revoked the invite for ${invite.email}.`),
      onError: () =>
        toast.error(
          `Couldn't revoke the invite for ${invite.email}. Try again.`,
        ),
    });
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Revoke the invite for ${invite.email}`}
            disabled={isPending}
          />
        }
      >
        Revoke
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Revoke the invite for {invite.email}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            The link stops working. You can invite this email again afterwards.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={revoke}>
            Revoke
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
