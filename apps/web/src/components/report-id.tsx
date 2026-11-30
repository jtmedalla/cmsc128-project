import { CopyCode } from '@/components/copy-code';

/** A report's short ID ("#f36dbb4d"); clicking copies the full ID. */
export function ReportId({
  id,
  className,
}: {
  id: string;
  className?: string;
}) {
  const short = `#${id.slice(0, 8)}`;
  return (
    <CopyCode
      value={id}
      what="report ID"
      label={`Copy report ID ${short}`}
      className={className}
    >
      {short}
    </CopyCode>
  );
}
