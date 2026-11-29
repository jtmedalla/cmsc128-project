import { Link, Outlet } from '@tanstack/react-router';
import { cn } from 'cn';
import { Phone } from 'lucide-react';
import type { ReactNode } from 'react';
import { ThemeToggle } from '@/components/theme-toggle';
import { buttonVariants } from '@/components/ui/button';
import { Wordmark } from '@/components/wordmark';
import { toTelHref } from '@/lib/format';

/** Wraps `children`, or the matched child route when none are given. */
export function ResidentLayout({ children }: { children?: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Link to="/">
            <Wordmark className="text-xl" />
          </Link>
          <div className="flex items-center gap-1">
            {/* On every resident page, so help is one tap away wherever they are. */}
            <a
              href={toTelHref('911')}
              className={cn(
                buttonVariants({ variant: 'destructive' }),
                'h-9 px-3',
              )}
            >
              <Phone data-icon="inline-start" />
              Call 911
            </a>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        {children ?? <Outlet />}
      </main>
      <footer className="border-t text-sm text-muted-foreground">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2">
          <span>MDRRMO Miagao</span>
          <Link
            to="/dashboard"
            className="py-2 underline-offset-4 hover:text-foreground hover:underline"
          >
            Responder dashboard
          </Link>
        </div>
      </footer>
    </div>
  );
}
