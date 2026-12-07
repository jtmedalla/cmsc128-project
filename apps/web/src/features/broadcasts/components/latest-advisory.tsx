import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowRight, Megaphone } from 'lucide-react';
import { LoadError } from '@/components/load-error';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { formatTime } from '@/lib/format';
import { targetLabel } from '../lib/target-label';
import { broadcastQueries } from '../queries';

/** The newest published advisory, for the homepage; links to the full list. */
export function LatestAdvisory({ className }: { className?: string }) {
  const { data, isPending, isError, refetch } = useQuery(
    broadcastQueries.publicPage(1),
  );
  const latest = data?.items[0];

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Latest advisory</CardTitle>
        <CardDescription>
          Warnings and updates from MDRRMO Miagao.
        </CardDescription>
        <CardAction>
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<Link to="/advisories" />}
          >
            All advisories
            <ArrowRight data-icon="inline-end" />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : isError ? (
          <LoadError what="advisories" onRetry={() => void refetch()} />
        ) : !latest ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Megaphone />
              </EmptyMedia>
              <EmptyTitle>No advisories yet</EmptyTitle>
              <EmptyDescription>
                MDRRMO Miagao advisories appear here when they are published.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Link
            to="/advisories/$advisoryId"
            params={{ advisoryId: latest.id }}
            className="flex flex-col gap-1 rounded-lg border p-4 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="text-xs text-muted-foreground">
              {formatTime(latest.sentAt)} · {targetLabel(latest)}
            </span>
            <span className="font-semibold">
              {latest.title ?? 'MDRRMO Miagao advisory'}
            </span>
            <span className="line-clamp-3 text-sm whitespace-pre-wrap text-muted-foreground">
              {latest.messageBody}
            </span>
          </Link>
        )}
      </CardContent>
    </Card>
  );
}
