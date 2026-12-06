import { createFileRoute } from '@tanstack/react-router';
import { StatusPage } from '@/features/feedback';
import { noindexHead } from '@/lib/seo';

export const Route = createFileRoute('/_resident/status/$token')({
  head: () => noindexHead('Report status · MIGO'),
  component: StatusPage,
});
