import { createFileRoute } from '@tanstack/react-router';
import { Home } from '@/features/info';
import { pageHead } from '@/lib/seo';

export const Route = createFileRoute('/_resident/')({
  head: () => pageHead('/'),
  component: Home,
});
