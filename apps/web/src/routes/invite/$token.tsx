import { createFileRoute } from '@tanstack/react-router';
import { RouteError } from '@/components/route-error';
import { AcceptInvitePage } from '@/features/admin';

export const Route = createFileRoute('/invite/$token')({
  component: function InviteRoute() {
    const { token } = Route.useParams();
    return <AcceptInvitePage token={token} />;
  },
  errorComponent: RouteError,
});
