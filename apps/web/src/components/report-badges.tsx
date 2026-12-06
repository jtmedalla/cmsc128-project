import type { ReportStatus, SeverityLevel } from '@repo/shared';
import { cn } from 'cn';
import { Signal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { label } from '@/lib/format';
import {
  severityStyles,
  type StateStyle,
  statusStyles,
} from '@/lib/report-states';

function StateBadge({
  style: { icon: Icon, badge },
  track = false,
  title,
  className,
  children,
}: {
  style: StateStyle;
  /** Shown on hover, for a label too short to say everything. */
  title?: string;
  /** Draws the full signal faintly behind the icon, so empty bars still show. */
  track?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Badge title={title} className={cn(badge, className)}>
      <span
        aria-hidden
        data-icon="inline-start"
        className="relative size-3 shrink-0 [&>svg]:absolute"
      >
        {track && <Signal className="size-3 opacity-25" />}
        <Icon className="size-3" />
      </span>
      {children}
    </Badge>
  );
}

export function SeverityBadge({
  severity,
  className,
}: {
  severity: SeverityLevel;
  className?: string;
}) {
  return (
    <StateBadge style={severityStyles[severity]} track className={className}>
      {label(severity)}
    </StateBadge>
  );
}

/**
 * A report's status. An `invalid` one the resident cancelled reads
 * "Cancelled", short enough for a feed card, and says who on hover.
 */
export function StatusBadge({
  status,
  cancelledByResident = false,
  className,
}: {
  status: ReportStatus;
  cancelledByResident?: boolean;
  className?: string;
}) {
  const cancelled = status === 'invalid' && cancelledByResident;
  return (
    <StateBadge
      style={statusStyles[status]}
      title={cancelled ? 'Cancelled by the resident from chat' : undefined}
      className={className}
    >
      {cancelled ? 'Cancelled' : label(status)}
    </StateBadge>
  );
}
