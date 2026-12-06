import { createFileRoute } from '@tanstack/react-router';
import { RouteError } from '@/components/route-error';
import { StatusPage } from '@/features/feedback';
import { noindexHead } from '@/lib/seo';

export const Route = createFileRoute('/_resident/status/$token')({
  head: () => noindexHead('Report status · MIGO'),
  component: function StatusRoute() {
    const { token } = Route.useParams();
    return <StatusPage token={token} />;
  },
  errorComponent: RouteError,
});
