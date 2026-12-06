import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { PhoneCall } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { toTelHref } from '@/lib/format';

/** Tall enough for a thumb tap (44px+), even in a hurry. */
const touchTarget = 'h-11 px-4 text-base';

/** Where a resident calls while waiting on a report, or if something fails. */
export function HotlineButtons() {
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <a
        href={toTelHref('911')}
        className={cn(
          buttonVariants({ variant: 'destructive' }),
          touchTarget,
          'sm:flex-1',
        )}
      >
        <PhoneCall data-icon="inline-start" />
        Call 911
      </a>
      <Link
        to="/info/hotlines"
        className={cn(
          buttonVariants({ variant: 'outline' }),
          touchTarget,
          'sm:flex-1',
        )}
      >
        All emergency hotlines
      </Link>
    </div>
  );
}
