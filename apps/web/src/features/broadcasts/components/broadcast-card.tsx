import { Link } from '@tanstack/react-router';
import type { BroadcastListItem } from '@repo/shared';
import { Badge } from '@/components/ui/badge';
import { formatTime, label } from '@/lib/format';
import { formatDeliverySummary } from '../lib/delivery-summary';

/** One sent broadcast; the whole card opens its page. */
export function BroadcastCard({ broadcast }: { broadcast: BroadcastListItem }) {
  const target = [
    broadcast.target.barangays.length
      ? broadcast.target.barangays
          .map((barangay) => barangay.name ?? 'Unlisted barangay')
          .join(', ')
      : 'All barangays',
    ...broadcast.target.hazards.map(label),
    ...broadcast.target.landTypes.map(label),
  ].join(' · ');

  return (
    <article className="relative flex flex-col gap-2 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/50">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Badge variant="secondary">{label(broadcast.kind)}</Badge>
          {!broadcast.isPublished && (
            <Badge variant="outline">Unpublished</Badge>
          )}
          <p className="truncate text-xs text-muted-foreground">
            {broadcast.createdBy.name} · {formatTime(broadcast.sentAt)}
          </p>
        </div>
        <span className="shrink-0 text-xs text-muted-foreground">
          {formatDeliverySummary(broadcast.deliveries)}
        </span>
      </div>
      <p className="truncate text-xs text-muted-foreground">Target: {target}</p>
      {/* The link's ::after stretches over the card, so the button stays a sibling, not nested in it. */}
      <Link
        to="/dashboard/broadcasts/$broadcastId"
        params={{ broadcastId: broadcast.id }}
        className="text-sm whitespace-pre-wrap after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
      >
        {broadcast.title ? (
          <>
            <span className="block font-medium">{broadcast.title}</span>
            <span className="block text-muted-foreground">
              {broadcast.messageBody}
            </span>
          </>
        ) : (
          broadcast.messageBody
        )}
      </Link>
    </article>
  );
}
