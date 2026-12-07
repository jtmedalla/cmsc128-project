import { createFileRoute } from '@tanstack/react-router';
import { AdvisoriesPage } from '@/features/broadcasts';
import { pageHead } from '@/lib/seo';

export const Route = createFileRoute('/_resident/advisories/')({
  head: () => pageHead('/advisories'),
  component: AdvisoriesPage,
});
