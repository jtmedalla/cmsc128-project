import { createFileRoute } from '@tanstack/react-router';
import { FaqPage } from '@/features/info';
import { pageHead } from '@/lib/seo';

export const Route = createFileRoute('/_resident/faq')({
  head: () => pageHead('/faq'),
  component: FaqPage,
});
