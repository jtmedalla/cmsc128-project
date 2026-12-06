import {
  formatAgeRange,
  type ReportCorrectionInput,
  type ReportDetail,
  type SeverityLevel,
  type VictimCorrection,
} from '@repo/shared';
import { format } from 'date-fns';
import { Pencil } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { SeveritySlider } from '@/components/severity-slider';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from '@/components/ui/field';
import { Switch } from '@/components/ui/switch';
import { type LocationValue, LocationPicker } from '@/features/geo';
import {
  DateTimeField,
  IncidentTypeSelect,
  toVictimInputs,
  VictimsField,
  type VictimsValue,
  victimsValid,
} from '@/features/intake';
import { ApiError } from '@/lib/api';
import { useCorrectReportMutation } from '../mutations';

interface Values {
  incidentTypeId: string | null;
  severity: SeverityLevel | null;
  location: LocationValue;
  /** `yyyy-MM-dd`; blank is unknown. */
  incidentDate: string;
  /** `HH:mm`; blank is midnight when a date is set. */
  incidentTime: string;
  /** Null until someone says; the switch shows it as off. */
  isProxy: boolean | null;
  victims: VictimsValue;
}

/** The form filled with the report as it is now; each victim's key is its ID. */
function toValues(report: ReportDetail): Values {
  return {
    incidentTypeId: report.incidentType?.id ?? null,
    severity: report.severity,
    location: {
      text: report.locationText ?? '',
      point: report.location,
      barangayId: report.barangay?.id ?? null,
    },
    incidentDate: report.incidentAt
      ? format(report.incidentAt, 'yyyy-MM-dd')
      : '',
    incidentTime: report.incidentAt ? format(report.incidentAt, 'HH:mm') : '',
    isProxy: report.isProxy,
    victims: {
      anyoneHurt: report.anyoneHurt,
      victims: report.victims.map((v) => ({
        key: v.id,
        sex: v.sex,
        age: formatAgeRange(v.ageMin, v.ageMax) ?? '',
        medicalCondition: v.medicalCondition ?? '',
      })),
    },
  };
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * Only what the responder changed since `opened`, so an untouched field is
 * never sent and can't be logged as an edit. Leaving "Anyone hurt?" as
 * anything but Yes sends no victims, which removes them.
 */
function toChanges(
  opened: ReportDetail,
  values: Values,
): Omit<ReportCorrectionInput, 'updatedAt'> {
  const initial = toValues(opened);
  const changes: Omit<ReportCorrectionInput, 'updatedAt'> = {};
  if (values.incidentTypeId !== initial.incidentTypeId) {
    changes.incidentTypeId = values.incidentTypeId;
  }
  if (values.severity !== initial.severity) changes.severity = values.severity;
  if (values.isProxy !== initial.isProxy)
    changes.isProxy = values.isProxy ?? false;
  if (values.location.text.trim() !== initial.location.text.trim()) {
    changes.locationText = values.location.text.trim() || null;
  }
  if (!same(values.location.point, initial.location.point)) {
    changes.location = values.location.point;
  }
  if (values.location.barangayId !== initial.location.barangayId) {
    changes.barangayId = values.location.barangayId;
  }
  if (
    values.incidentDate !== initial.incidentDate ||
    values.incidentTime !== initial.incidentTime
  ) {
    changes.incidentAt = values.incidentDate
      ? new Date(
          `${values.incidentDate}T${values.incidentTime || '00:00'}`,
        ).toISOString()
      : null;
  }
  if (values.victims.anyoneHurt !== initial.victims.anyoneHurt) {
    changes.anyoneHurt = values.victims.anyoneHurt;
  }
  if (!same(values.victims, initial.victims)) {
    // Drafts keep their order, so each input lines up with its draft; existing ones keep their ID.
    const drafts = values.victims.victims;
    const stored = new Map(opened.victims.map((v) => [v.id, v]));
    changes.victims = toVictimInputs(values.victims).map(
      (input, i): VictimCorrection => {
        const before = stored.get(drafts[i]!.key);
        if (!before) return input;
        // An untouched age keeps its stored range, since the text doesn't always parse back to it.
        const ageUntouched =
          drafts[i]!.age ===
          (formatAgeRange(before.ageMin, before.ageMax) ?? '');
        return ageUntouched
          ? {
              ...input,
              ageMin: before.ageMin,
              ageMax: before.ageMax,
              id: before.id,
            }
          : { ...input, id: before.id };
      },
    );
  }
  return changes;
}

/** The server's reason for a 409: the report changed since it opened, or intake still has it. */
function conflictMessage(error: Error) {
  if (!(error instanceof ApiError) || error.status !== 409) return null;
  const body = error.body as { message?: unknown } | undefined;
  return typeof body?.message === 'string' ? `${body.message}.` : null;
}

/**
 * The Details card's pencil: corrects the parsed fields and victims (FR25).
 * Disabled while the resident is still answering, since intake could overwrite the edit.
 */
export function EditReportDialog({ report }: { report: ReportDetail }) {
  const [open, setOpen] = useState(false);
  // The report as it was when the dialog opened; live refetches don't change what the form compares against.
  const [opened, setOpened] = useState(report);
  const [values, setValues] = useState(() => toValues(report));
  const { mutate, isPending } = useCorrectReportMutation(report.id);

  // Each opening starts from the report as it is now, which may have changed live.
  const openWith = (next: boolean) => {
    if (next) {
      setOpened(report);
      setValues(toValues(report));
    }
    setOpen(next);
  };

  const save = () => {
    const changes = toChanges(opened, values);
    if (!Object.keys(changes).length) {
      setOpen(false);
      return;
    }
    // The report as the form loaded it, so the server refuses if someone changed it since.
    mutate(
      { ...changes, updatedAt: opened.updatedAt.toISOString() },
      {
        onSuccess: () => {
          setOpen(false);
          toast.success('Report updated.');
        },
        onError: (error) =>
          toast.error(
            conflictMessage(error) ?? "Couldn't save the changes. Try again.",
          ),
      },
    );
  };

  const blocked = report.intakeOpen;
  const hint = blocked
    ? 'The resident is still answering; edit once they finish'
    : 'Edit details';

  return (
    <Dialog open={open} onOpenChange={openWith}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={hint}
            title={hint}
            disabled={blocked}
          />
        }
      >
        <Pencil />
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100svh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-md lg:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Edit details</DialogTitle>
          <DialogDescription>
            Correct what was parsed wrong. Every change is saved to the edit
            history.
          </DialogDescription>
        </DialogHeader>
        {/* Same two-column layout as New report: what happened and who's hurt, then where. */}
        <form
          id="edit-report"
          className="-mx-4 flex min-h-0 flex-col gap-7 overflow-y-auto px-4 lg:grid lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] lg:gap-0 lg:overflow-hidden lg:px-0"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <FieldGroup className="lg:overflow-y-auto lg:px-4">
            <Field>
              <FieldLabel htmlFor="edit-incidentTypeId">
                Incident type
              </FieldLabel>
              <IncidentTypeSelect
                id="edit-incidentTypeId"
                value={values.incidentTypeId}
                onValueChange={(incidentTypeId) =>
                  setValues((prev) => ({ ...prev, incidentTypeId }))
                }
              />
            </Field>
            <Field>
              <FieldLabel id="edit-severity-label">Severity</FieldLabel>
              <SeveritySlider
                labelId="edit-severity-label"
                value={values.severity}
                onValueChange={(severity) =>
                  setValues((prev) => ({ ...prev, severity }))
                }
              />
            </Field>
            <DateTimeField
              date={values.incidentDate}
              time={values.incidentTime}
              onDateChange={(incidentDate) =>
                setValues((prev) => ({ ...prev, incidentDate }))
              }
              onTimeChange={(incidentTime) =>
                setValues((prev) => ({ ...prev, incidentTime }))
              }
            />
            <Field orientation="horizontal">
              <Switch
                id="edit-isProxy"
                checked={values.isProxy ?? false}
                onCheckedChange={(isProxy) =>
                  setValues((prev) => ({ ...prev, isProxy }))
                }
              />
              <FieldLabel htmlFor="edit-isProxy">
                Reported for someone else
              </FieldLabel>
            </Field>
            <FieldSeparator />
            <VictimsField
              value={values.victims}
              onChange={(victims) =>
                setValues((prev) => ({ ...prev, victims }))
              }
            />
          </FieldGroup>
          <FieldGroup className="lg:overflow-y-auto lg:px-4">
            <LocationPicker
              withBarangay
              value={values.location}
              onChange={(location) =>
                setValues((prev) => ({ ...prev, location }))
              }
            />
          </FieldGroup>
        </form>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            Cancel
          </DialogClose>
          <Button
            type="submit"
            form="edit-report"
            disabled={isPending || !victimsValid(values.victims)}
          >
            {isPending ? 'Saving…' : 'Save changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
