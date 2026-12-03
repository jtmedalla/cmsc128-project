import { REPORT_STATUS_TRANSITIONS, type ReportStatus } from '@repo/shared';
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
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api';
import { useChangeStatusMutation } from '../mutations';

/** The button for moving a report to each status. */
const ACTION_LABELS: Record<ReportStatus, string> = {
  pending: 'Mark pending',
  validated: 'Validate',
  dispatched: 'Mark dispatched',
  resolved: 'Mark resolved',
  closed: 'Close report',
  invalid: 'Mark invalid',
};

/** Moves that need real judgment ask first; the rest run on click. */
const CONFIRMS: Partial<
  Record<ReportStatus, { title: string; description: string }>
> = {
  validated: {
    title: 'Validate this report?',
    description:
      'Validate only after a callback or an ocular inspection confirms it. Help can be dispatched once it is validated.',
  },
  invalid: {
    title: 'Mark this report invalid?',
    description:
      "Use this for a false alarm or a duplicate. The report is kept for the record but retired, and this can't be undone.",
  },
};

/** The legal next statuses as buttons; none once the report is closed or invalid. */
export function ReportStatusActions({
  reportId,
  status,
}: {
  reportId: string;
  status: ReportStatus;
}) {
  const { mutate, isPending } = useChangeStatusMutation(reportId);
  const change = (to: ReportStatus) =>
    mutate(to, {
      onSuccess: () => toast.success(`Report marked ${to}.`),
      onError: (error) =>
        toast.error(
          // 409: someone else moved it first; the refetch shows where it is now.
          error instanceof ApiError && error.status === 409
            ? 'This report changed status already. Check its status and try again.'
            : "Couldn't change the status. Try again.",
        ),
    });

  return REPORT_STATUS_TRANSITIONS[status].map((to) => {
    // Invalid steps aside from the lifecycle, so it's the quieter button.
    const variant = to === 'invalid' ? 'outline' : 'default';
    const confirm = CONFIRMS[to];
    if (!confirm) {
      return (
        <Button
          key={to}
          size="sm"
          variant={variant}
          disabled={isPending}
          onClick={() => change(to)}
        >
          {ACTION_LABELS[to]}
        </Button>
      );
    }
    return (
      <ConfirmStatusButton
        key={to}
        label={ACTION_LABELS[to]}
        variant={variant}
        disabled={isPending}
        destructive={to === 'invalid'}
        {...confirm}
        onConfirm={() => change(to)}
      />
    );
  });
}

/** A status button that asks in an alert dialog before it runs. */
function ConfirmStatusButton({
  label,
  title,
  description,
  variant,
  destructive,
  disabled,
  onConfirm,
}: {
  label: string;
  title: string;
  description: string;
  variant: 'default' | 'outline';
  destructive: boolean;
  disabled: boolean;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={<Button size="sm" variant={variant} disabled={disabled} />}
      >
        {label}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? 'destructive' : 'default'}
            onClick={() => {
              setOpen(false);
              onConfirm();
            }}
          >
            {label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
