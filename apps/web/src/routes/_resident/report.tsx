import { createFileRoute } from '@tanstack/react-router';
import { ReportPage } from '@/features/intake';
import { pageHead } from '@/lib/seo';

export const Route = createFileRoute('/_resident/report')({
  head: () => pageHead('/report'),
  component: ReportPage,
});
