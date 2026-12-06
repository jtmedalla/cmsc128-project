import {
  Field,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { type Theme, useTheme } from '@/hooks/use-theme';

const options: { value: Theme; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

/** Picks the theme; it's saved on this device, like the header toggle. */
export function ThemeField() {
  const { theme, setTheme } = useTheme();

  return (
    <FieldSet>
      <FieldLegend variant="label">Theme</FieldLegend>
      <FieldDescription>
        System follows your device. Saved on this device only.
      </FieldDescription>
      <RadioGroup
        value={theme}
        onValueChange={(value) => setTheme(value as Theme)}
      >
        {options.map(({ value, label }) => (
          <Field key={value} orientation="horizontal">
            <RadioGroupItem id={`theme-${value}`} value={value} />
            <FieldLabel htmlFor={`theme-${value}`} className="font-normal">
              {label}
            </FieldLabel>
          </Field>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}
