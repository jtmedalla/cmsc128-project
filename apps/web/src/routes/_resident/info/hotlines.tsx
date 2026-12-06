import { createFileRoute } from '@tanstack/react-router';
import { HotlinesPage } from '@/features/info';
import { pageHead } from '@/lib/seo';

export const Route = createFileRoute('/_resident/info/hotlines')({
  head: () => pageHead('/info/hotlines'),
  component: HotlinesPage,
});
