import { useQuery } from '@tanstack/react-query';
import { getRouteApi, Link } from '@tanstack/react-router';
import { ArrowLeft, FileQuestionMark } from 'lucide-react';
import { LoadError } from '@/components/load-error';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { formatTime } from '@/lib/format';
import { targetLabel } from '../lib/target-label';
import { broadcastQueries } from '../queries';

const route = getRouteApi('/_resident/advisories/$advisoryId');

/** `/advisories/:id`: one published advisory, shared with its own head tags. */
export function AdvisoryPage() {
  const { advisoryId } = route.useParams();
  return <AdvisoryContent advisoryId={advisoryId} />;
}

export function AdvisoryContent({ advisoryId }: { advisoryId: string }) {
  const { data, isPending, isError, refetch } = useQuery(
    broadcastQueries.publicDetail(advisoryId),
  );

  if (isPending) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading advisory"
        className="flex flex-col gap-4"
      >
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (isError) {
    return <LoadError what="this advisory" onRetry={() => void refetch()} />;
  }

  if (!data) return <AdvisoryNotFound />;

  return (
    <article className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link
          to="/advisories"
          className="flex w-fit items-center gap-1 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          <ArrowLeft aria-hidden className="size-4" />
          All advisories
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">
          {data.title ?? 'MDRRMO Miagao advisory'}
        </h1>
        <p className="text-sm text-muted-foreground">
          {formatTime(data.sentAt)} · {targetLabel(data)}
        </p>
      </div>
      <p className="text-base whitespace-pre-wrap leading-relaxed">
        {data.messageBody}
      </p>
    </article>
  );
}

function AdvisoryNotFound() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FileQuestionMark />
        </EmptyMedia>
        <EmptyTitle>This advisory isn't available.</EmptyTitle>
      </EmptyHeader>
      <EmptyContent>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link to="/advisories" />}
        >
          <ArrowLeft data-icon="inline-start" />
          Back to advisories
        </Button>
      </EmptyContent>
    </Empty>
  );
}
