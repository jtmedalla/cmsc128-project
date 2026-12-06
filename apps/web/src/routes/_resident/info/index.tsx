import { createFileRoute } from '@tanstack/react-router';
import { OfficeInfoPage } from '@/features/info';
import { pageHead } from '@/lib/seo';

export const Route = createFileRoute('/_resident/info/')({
  head: () => pageHead('/info'),
  component: OfficeInfoPage,
});
