import type { ReactNode } from 'react';

/** Shared layout for the privacy policy and terms of use. */
export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  /** When the text last changed, as shown to readers. */
  updated: string;
  children: ReactNode;
}) {
  return (
    <article className="flex max-w-prose flex-col gap-6 text-pretty">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-sm text-muted-foreground">Last updated {updated}</p>
      </header>
      {children}
    </article>
  );
}

export function LegalSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2 [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}
