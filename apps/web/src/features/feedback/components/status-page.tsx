import type { ReportStatus, ReportStatusView } from '@repo/shared';
import { useQuery } from '@tanstack/react-query';
import { cn } from 'cn';
import { Check } from 'lucide-react';
import { CopyCode } from '@/components/copy-code';
import { DetailItem } from '@/components/detail-item';
import { HotlineButtons } from '@/components/hotline-buttons';
import { IncidentTypeLabel } from '@/components/incident-type-label';
import { LoadError } from '@/components/load-error';
import { LocationLabel } from '@/components/location-label';
import { RefreshButton } from '@/components/refresh-button';
import { StatusBadge } from '@/components/report-badges';
import { Skeleton } from '@/components/ui/skeleton';
import { useNow } from '@/hooks/use-now';
import { formatTime, formatTimeAgo } from '@/lib/format';
import { feedbackQueries } from '../queries';

/** The steps a report takes toward help, as the resident reads them. */
const STAGES = [
  { status: 'pending', label: 'Received by MDRRMO' },
  { status: 'validated', label: 'Checked by responders' },
  { status: 'dispatched', label: 'Responders on the way' },
  { status: 'resolved', label: 'Incident handled' },
] as const satisfies { status: ReportStatus; label: string }[];

/** What the current status means, in a line. */
const SUMMARY: Record<ReportStatus, string> = {
  pending: 'MDRRMO received your report and responders are reviewing it.',
  validated: 'Responders checked your report and are preparing a response.',
  dispatched: 'Responders are on their way.',
  resolved: 'Responders have handled the incident.',
  closed: 'This report is closed. No further action is planned.',
  invalid:
    'This report was closed without a response. If you still need help, call a hotline below.',
};

/** When the report last reached `status`; the submission for `pending`. */
function reachedAt(view: ReportStatusView, status: ReportStatus) {
  if (status === 'pending') return view.submittedAt;
  return view.history.findLast((step) => step.status === status)?.at ?? null;
}

function Stages({ view }: { view: ReportStatusView }) {
  // Closed comes after resolved; an invalid report only got as far as received.
  const current =
    view.status === 'closed'
      ? STAGES.length - 1
      : STAGES.findIndex((stage) => stage.status === view.status);
  return (
    <ol className="flex flex-col gap-3">
      {STAGES.map((stage, index) => {
        const done = index <= Math.max(current, 0);
        const at = done ? reachedAt(view, stage.status) : null;
        return (
          <li key={stage.status} className="flex items-start gap-3">
            <span
              aria-hidden
              className={cn(
                'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border',
                done && 'border-primary bg-primary text-primary-foreground',
              )}
            >
              {done && <Check className="size-3" />}
            </span>
            <div className="flex flex-col">
              <span className={cn(!done && 'text-muted-foreground')}>
                {stage.label}
                <span className="sr-only">
                  {done ? ' (done)' : ' (not yet)'}
                </span>
              </span>
              {at && (
                <time
                  dateTime={at.toISOString()}
                  className="text-sm text-muted-foreground"
                >
                  {formatTime(at)}
                </time>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function StatusDetails({
  view,
  token,
}: {
  view: ReportStatusView;
  token: string;
}) {
  const cancelled = view.status === 'invalid' && view.cancelledByResident;
  return (
    <section
      aria-labelledby="report-status"
      className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="report-status" className="text-lg font-semibold">
          <IncidentTypeLabel type={view.incidentType} />
        </h2>
        <StatusBadge
          status={view.status}
          cancelledByResident={view.cancelledByResident}
        />
      </div>
      <p className="text-pretty">
        {cancelled ? 'You cancelled this report.' : SUMMARY[view.status]}
      </p>
      {view.status !== 'invalid' && <Stages view={view} />}
      <dl className="grid gap-3 sm:grid-cols-2">
        <DetailItem
          label="Barangay"
          value={view.barangay && <LocationLabel text={view.barangay.name} />}
        />
        <DetailItem label="Submitted" value={formatTime(view.submittedAt)} />
        <DetailItem
          label="Last updated"
          value={formatTimeAgo(view.updatedAt)}
        />
        <DetailItem
          label="Tracking code"
          value={
            <CopyCode
              value={token}
              what="tracking code"
              className="break-all"
            />
          }
        />
      </dl>
    </section>
  );
}

/**
 * When the page last checked, with a button to check now, so a resident can
 * tell the status is current without reloading.
 */
function LastChecked({
  checkedAt,
  checking,
  onCheck,
}: {
  checkedAt: Date;
  checking: boolean;
  onCheck: () => void;
}) {
  const now = useNow(10_000);
  const fresh = now.getTime() - checkedAt.getTime() < 10_000;
  return (
    <div className="flex items-center gap-1 text-sm text-muted-foreground">
      <span aria-live="polite">
        {checking
          ? 'Checking…'
          : `Checked ${fresh ? 'just now' : formatTimeAgo(checkedAt)}`}
      </span>
      <RefreshButton refreshing={checking} onRefresh={onCheck} />
    </div>
  );
}

/** A report's progress for the resident who sent it, by its tracking token (FR13). */
export function StatusPage({ token }: { token: string }) {
  const { data, isPending, isError, isFetching, dataUpdatedAt, refetch } =
    useQuery(feedbackQueries.status(token));

  let content: React.ReactNode;
  if (isPending) content = <Skeleton className="h-72 w-full" />;
  else if (isError) {
    content = <LoadError what="your report" onRetry={() => void refetch()} />;
  } else if (!data) {
    content = (
      <section className="flex flex-col gap-2 rounded-xl border bg-card p-4 sm:p-5">
        <h2 className="text-lg font-semibold">Report not found</h2>
        <p className="text-pretty text-muted-foreground">
          Check that the link or tracking code is complete. If you need help
          now, call a hotline below.
        </p>
      </section>
    );
  } else content = <StatusDetails view={data} token={token} />;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-2xl font-semibold">Report status</h1>
        {data && (
          <LastChecked
            checkedAt={new Date(dataUpdatedAt)}
            checking={isFetching}
            onCheck={() => void refetch()}
          />
        )}
      </div>
      {content}
      <section
        aria-labelledby="status-hotlines"
        className="flex flex-col gap-3"
      >
        <h2 id="status-hotlines" className="text-lg font-semibold">
          In an emergency, call
        </h2>
        <HotlineButtons />
      </section>
    </div>
  );
}
