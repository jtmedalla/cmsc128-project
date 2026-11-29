import { useNavigate } from '@tanstack/react-router';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { parseTrackingCode } from '../lib/tracking-code';

/** Opens a report's status page from its tracking code or status link. */
export function TrackReportForm() {
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  const [invalid, setInvalid] = useState(false);
  const inputId = useId();
  const errorId = useId();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = parseTrackingCode(value);
    if (!token) {
      setInvalid(true);
      return;
    }
    void navigate({ to: '/status/$token', params: { token } });
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="sr-only">
        Tracking code or status link
      </label>
      <div className="flex gap-2">
        <Input
          id={inputId}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setInvalid(false);
          }}
          placeholder="Tracking code"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          className="h-11"
        />
        <Button type="submit" variant="secondary" className="h-11 px-4">
          Check
        </Button>
      </div>
      {invalid && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          Enter the tracking code or paste the status link we sent you.
        </p>
      )}
    </form>
  );
}
