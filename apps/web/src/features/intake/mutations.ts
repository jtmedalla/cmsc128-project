import { webReportCreatedSchema, type WebReportInput } from '@repo/shared';
import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** Sends the public `/report` form; resolves to the report's tracking token. */
export function useWebReportMutation() {
  return useMutation({
    mutationFn: (input: WebReportInput) =>
      api.post('/intake/web-reports', input, webReportCreatedSchema),
  });
}
