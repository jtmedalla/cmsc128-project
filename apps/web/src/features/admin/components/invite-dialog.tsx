import {
  INVITE_TTL_DAYS,
  type InviteCreated,
  type UserRole,
  inviteCreateSchema,
  userRoleSchema,
} from '@repo/shared';
import { Check, Copy, MailX } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ApiError } from '@/lib/api';
import { label } from '@/lib/format';
import { useCreateInviteMutation } from '../mutations';

/**
 * Invites someone by email and role, then shows the one-time link for the
 * admin to send them.
 */
export function InviteDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const create = useCreateInviteMutation();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('responder');
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<InviteCreated | null>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = inviteCreateSchema.safeParse({ email, role });
    if (!parsed.success) {
      setError(parsed.error.issues[0]!.message);
      return;
    }
    create.mutate(parsed.data, {
      onSuccess: setCreated,
      onError: (cause) =>
        setError(
          cause instanceof ApiError && cause.status === 409
            ? ((cause.body as { message?: string } | undefined)?.message ??
                'This email is already invited or has an account.')
            : "Couldn't create the invite. Try again.",
        ),
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setEmail('');
          setRole('responder');
          setError(null);
          setCreated(null);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent>
        {created ? (
          <div className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>Invite created</DialogTitle>
              <DialogDescription>
                {created.email === 'sent'
                  ? `We emailed this link to ${created.invite.email}. You can also send it yourself.`
                  : `Send this link to ${created.invite.email}.`}{' '}
                It works once, for {INVITE_TTL_DAYS} days, and won't be shown
                again.
              </DialogDescription>
            </DialogHeader>
            {created.email !== 'sent' && (
              <Alert>
                <MailX />
                <AlertDescription>
                  {created.email === 'disabled'
                    ? "The invite wasn't emailed: email isn't set up."
                    : "The invite wasn't emailed: sending failed."}
                </AlertDescription>
              </Alert>
            )}
            <InviteLink url={created.url} />
            <DialogFooter>
              <DialogClose render={<Button />}>Done</DialogClose>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            <DialogHeader>
              <DialogTitle>Invite a user</DialogTitle>
              <DialogDescription>
                You get a link to send them. They set their own name and
                password.
              </DialogDescription>
            </DialogHeader>
            <Field data-invalid={error ? true : undefined}>
              <FieldLabel htmlFor="invite-email">Email</FieldLabel>
              <Input
                id="invite-email"
                type="email"
                value={email}
                aria-invalid={error ? true : undefined}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setError(null);
                }}
              />
              {error && <FieldError>{error}</FieldError>}
            </Field>
            <Field>
              <FieldLabel htmlFor="invite-role">Role</FieldLabel>
              <Select
                value={role}
                onValueChange={(value) => {
                  const parsed = userRoleSchema.safeParse(value);
                  if (parsed.success) setRole(parsed.data);
                }}
              >
                <SelectTrigger id="invite-role" className="w-full">
                  <SelectValue>{label(role)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {userRoleSchema.options.map((option) => (
                      <SelectItem key={option} value={option}>
                        {label(option)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>
                Cancel
              </DialogClose>
              <Button type="submit" disabled={create.isPending}>
                {create.isPending ? 'Creating invite…' : 'Create invite'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function InviteLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success('Invite link copied');
    } catch {
      toast.error("Couldn't copy the link. Select it and copy it instead.");
    }
  };

  return (
    <div className="flex gap-2">
      <Input
        readOnly
        value={url}
        aria-label="Invite link"
        className="font-mono text-xs"
        onFocus={(event) => event.target.select()}
      />
      <Button type="button" variant="outline" onClick={() => void copy()}>
        {copied ? (
          <Check data-icon="inline-start" />
        ) : (
          <Copy data-icon="inline-start" />
        )}
        Copy
      </Button>
    </div>
  );
}
