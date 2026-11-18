"use client";

import { useTranslations } from "next-intl";
import type { AuthErrorCode } from "@/actions/auth";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";

interface SettingsDateFieldProps {
  name: string;
  label: string;
  /** A `YYYY-MM-DD` day, or `""` for none. */
  defaultValue: string;
  error?: AuthErrorCode;
  readOnly: boolean;
}

/** An optional settings day: a labelled, clearable picker whose error is linked with aria-describedby. */
export function SettingsDateField({ name, label, defaultValue, error, readOnly }: SettingsDateFieldProps) {
  const tAuth = useTranslations("auth");
  const id = `field-${name}`;
  const errorId = `${id}-error`;

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <DatePicker
        id={id}
        name={name}
        defaultValue={defaultValue}
        clearable
        yearNavigation
        readOnly={readOnly}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="h-12 px-4 md:text-base"
      />
      {error && (
        <p id={errorId} className="text-sm text-destructive">
          {tAuth(`errors.${error}`)}
        </p>
      )}
    </div>
  );
}
