import { createFileRoute } from '@tanstack/react-router';
import { TermsPage } from '@/features/info';

export const Route = createFileRoute('/_resident/terms')({
  component: TermsPage,
});
