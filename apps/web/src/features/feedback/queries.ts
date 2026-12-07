import { reportStatusViewSchema } from '@repo/shared';
import { queryOptions } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** Public report status by tracking token (docs/architecture.md). */
export const feedbackQueries = {
  all: () => ['feedback'] as const,
  /** Null for an unknown token. Refreshes every minute while the page is open. */
  status: (token: string) =>
    queryOptions({
      queryKey: [...feedbackQueries.all(), 'status', token],
      queryFn: ({ signal }) =>
        api.getOrNull(
          `/feedback/status/${encodeURIComponent(token)}`,
          reportStatusViewSchema,
          { signal, missing: [400, 404] },
        ),
      refetchInterval: 60_000,
    }),
};
