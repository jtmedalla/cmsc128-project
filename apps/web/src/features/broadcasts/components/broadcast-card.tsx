import { Link } from '@tanstack/react-router';
import type { BroadcastSummary } from '@repo/shared';
import { formatTime } from '@/lib/format';
import { formatDeliverySummary } from '../lib/delivery-summary';

type BroadcastCardProps = {
  id: string;
  sender: string;
  sentAt: Date;
  title: string | null;
  message: string;
  deliveries: BroadcastSummary['deliveries'];
};

/** One sent broadcast; the whole card opens its page. */
export function BroadcastCard({
  id,
  sender,
  sentAt,
  title,
  message,
  deliveries,
}: BroadcastCardProps) {
  return (
    <article className="relative flex flex-col gap-2 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/50">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-xs text-muted-foreground">
          {sender} · {formatTime(sentAt)}
        </p>
        <span className="shrink-0 text-xs text-muted-foreground">
          {formatDeliverySummary(deliveries)}
        </span>
      </div>
      {/* The link's ::after stretches over the card, so the button stays a sibling, not nested in it. */}
      <Link
        to="/dashboard/broadcasts/$broadcastId"
        params={{ broadcastId: id }}
        className="text-sm whitespace-pre-wrap after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
      >
        {title ? (
          <>
            <span className="block font-medium">{title}</span>
            <span className="block text-muted-foreground">{message}</span>
          </>
        ) : (
          message
        )}
      </Link>
    </article>
  );
}
