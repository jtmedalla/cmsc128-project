import { createFileRoute } from '@tanstack/react-router';
import { PrivacyPage } from '@/features/info';

export const Route = createFileRoute('/_resident/privacy')({
  component: PrivacyPage,
});
