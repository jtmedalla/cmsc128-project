import {
  broadcastDetailSchema,
  broadcastSummarySchema,
  type AdvisoryCreate,
  type BroadcastSummary,
} from '@repo/shared';
import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { api } from '@/lib/api';

export const broadcastQueries = {
  all: () => ['broadcasts'] as const,

  /** The five most recently sent advisories, newest first. */
  recentAdvisories: () =>
    queryOptions({
      queryKey: [...broadcastQueries.all(), 'advisories', 'recent'],
      queryFn: ({ signal }) =>
        api.get(
          '/broadcasts/advisories/recent',
          broadcastSummarySchema.array(),
          {
            signal,
          },
        ),
    }),

  /** One sent advisory, or null when no advisory has that ID. */
  detail: (id: string) =>
    queryOptions({
      queryKey: [...broadcastQueries.all(), 'detail', id],
      queryFn: ({ signal }) =>
        api.getOrNull(`/broadcasts/${id}`, broadcastDetailSchema, {
          signal,
          missing: [400, 404],
        }),
    }),
};

/** Sends an advisory and adds its persisted result to the recent list. */
export function useCreateAdvisoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AdvisoryCreate) =>
      api.post('/broadcasts/advisories', input, broadcastSummarySchema),
    onSuccess: (created) => {
      queryClient.setQueryData<BroadcastSummary[]>(
        broadcastQueries.recentAdvisories().queryKey,
        (current = []) =>
          [created, ...current.filter((item) => item.id !== created.id)].slice(
            0,
            5,
          ),
      );
    },
  });
}
