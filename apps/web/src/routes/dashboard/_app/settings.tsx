import { createFileRoute } from '@tanstack/react-router';
import { SettingsPage } from '@/features/auth';

export const Route = createFileRoute('/dashboard/_app/settings')({
  component: SettingsPage,
});
