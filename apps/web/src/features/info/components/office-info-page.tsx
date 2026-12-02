import { officeInfo } from '@repo/shared';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { buttonVariants } from '@/components/ui/button';
import { toTelHref } from '@/lib/format';

/** Office contact details, location and staff roles (FR18). */
export function OfficeInfoPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">{officeInfo.name}</h1>

      <section
        aria-labelledby="office-details"
        className="flex flex-col gap-4 rounded-xl border bg-card p-4"
      >
        <h2 id="office-details" className="text-lg font-semibold">
          Office
        </h2>
        <dl className="flex flex-col gap-3">
          <div>
            <dt className="text-sm text-muted-foreground">Address</dt>
            <dd>{officeInfo.address}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Hours</dt>
            <dd>{officeInfo.hours}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Phone</dt>
            <dd>
              <a
                href={toTelHref(officeInfo.phone)}
                className="underline-offset-4 hover:underline"
              >
                {officeInfo.phone}
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Facebook</dt>
            <dd>{officeInfo.facebook}</dd>
          </div>
        </dl>
      </section>

      {/* Placeholder until the office location gets a map embed. */}
      <div className="flex h-32 items-center justify-center rounded-xl bg-muted text-sm text-muted-foreground">
        Office location map
      </div>

      <section
        aria-labelledby="office-staff"
        className="flex flex-col gap-1 rounded-xl border bg-card p-4"
      >
        <h2 id="office-staff" className="text-lg font-semibold">
          Staff
        </h2>
        <p className="text-muted-foreground">{officeInfo.staff}</p>
      </section>

      <Link
        to="/info/hotlines"
        className={cn(
          buttonVariants({ variant: 'outline' }),
          'h-11 w-full text-base',
        )}
      >
        Emergency hotlines
      </Link>
    </div>
  );
}
