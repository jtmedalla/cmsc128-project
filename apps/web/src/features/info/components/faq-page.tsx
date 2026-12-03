import type { FaqEntry, Language } from '@repo/shared';
import { useQuery } from '@tanstack/react-query';
import { LoadError } from '@/components/load-error';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { LANGUAGE_LABELS } from '@/lib/format';
import { infoQueries } from '../queries';

/** The site's own copy is English, so its answers come first. */
const LANGUAGE_ORDER: Language[] = ['eng', 'tgl', 'hil', 'krj'];

/** Entries grouped by language, in reading order for this site. */
function byLanguage(entries: FaqEntry[]) {
  const groups = new Map<Language, FaqEntry[]>();
  for (const entry of entries) {
    const group = groups.get(entry.language) ?? [];
    group.push(entry);
    groups.set(entry.language, group);
  }
  const rank = (language: Language) => {
    const index = LANGUAGE_ORDER.indexOf(language);
    return index === -1 ? LANGUAGE_ORDER.length : index;
  };
  return [...groups].sort(([a], [b]) => rank(a) - rank(b));
}

/** Knowledge-base answers MDRRMO maintains, the same entries chat answers from. */
export function FaqPage() {
  const { data, isPending, isError, refetch } = useQuery(infoQueries.faq());

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Frequently asked questions</h1>

      {isPending &&
        [0, 1, 2].map((i) => <Skeleton key={i} className="h-12 rounded-xl" />)}

      {isError && <LoadError what="answers" onRetry={() => void refetch()} />}

      {data?.length === 0 && (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No answers yet</EmptyTitle>
            <EmptyDescription>
              MDRRMO hasn't published any answers yet. For emergencies, call
              911.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      {byLanguage(data ?? []).map(([language, answers]) => (
        <section
          key={language}
          aria-labelledby={`faq-${language}`}
          className="flex flex-col gap-2"
        >
          <h2 id={`faq-${language}`} className="text-lg font-semibold">
            {LANGUAGE_LABELS[language]}
          </h2>
          <Accordion multiple className="rounded-xl border bg-card px-4">
            {answers.map((entry) => (
              <AccordionItem key={entry.id} value={entry.id}>
                <AccordionTrigger>{entry.title}</AccordionTrigger>
                <AccordionContent>{entry.body}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      ))}
    </div>
  );
}
