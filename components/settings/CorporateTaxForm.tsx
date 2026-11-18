"use client";

import { useActionState, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { updateCorporateTax, type CorporateTaxField, type SettingsFormState } from "@/actions/settings";
import { FormMessage } from "@/components/auth/FormMessage";
import { useFocusOnError } from "@/components/auth/useFocusOnError";
import { useSuccessToast } from "@/components/auth/useSuccessToast";
import { SettingsDateField } from "@/components/settings/SettingsDateField";
import { Button } from "@/components/ui/button";
import { FormSelect, fieldSelectClass } from "@/components/ui/form-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { taxPeriodEndMonth } from "@/lib/settings-validation";

/** The first tax period's days, shown after the registration date and the period. */
const FIRST_PERIOD_FIELDS: CorporateTaxField[] = [
  "firstTaxPeriodStart",
  "firstTaxPeriodEnd",
  "firstTaxReturnDueDate",
];

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

interface CorporateTaxFormProps {
  /** Days as `YYYY-MM-DD` and the start month as `"1"`-`"12"`, or `""` when not set. */
  values: Record<CorporateTaxField, string>;
  /** The viewer may not edit; the server enforces the same rule. */
  readOnly: boolean;
}

export function CorporateTaxForm({ values: stored, readOnly }: CorporateTaxFormProps) {
  const t = useTranslations("settings");
  const tAuth = useTranslations("auth");
  const locale = useLocale();
  const [state, action, pending] = useActionState<SettingsFormState<CorporateTaxField>, FormData>(
    updateCorporateTax,
    null,
  );
  const { formRef, messageRef } = useFocusOnError(state);
  useSuccessToast(state, t("corporateTax.success"));
  const failure = state && !state.success ? state : null;
  const values = failure?.values ?? stored;

  const monthName = (month: number) =>
    new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2000, month - 1)));
  const [startMonth, setStartMonth] = useState(values.corporateTaxPeriodStartMonth);
  const start = Number(startMonth);
  const monthError = failure?.fieldErrors?.corporateTaxPeriodStartMonth;
  const monthId = "field-corporateTaxPeriodStartMonth";
  const describedBy = [monthError ? `${monthId}-error` : null, `${monthId}-hint`].filter(Boolean).join(" ");

  return (
    <form ref={formRef} action={action} noValidate className="flex flex-col gap-5">
      {failure && !failure.fieldErrors && (
        <FormMessage ref={messageRef} tone="error">
          {t(`errors.${failure.error}`)}
        </FormMessage>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <SettingsDateField
          key={`corporateTaxRegistrationDate:${values.corporateTaxRegistrationDate}`}
          name="corporateTaxRegistrationDate"
          label={t("corporateTax.corporateTaxRegistrationDate")}
          defaultValue={values.corporateTaxRegistrationDate}
          error={failure?.fieldErrors?.corporateTaxRegistrationDate}
          readOnly={readOnly}
        />
        <div className="flex flex-col gap-2">
          <Label htmlFor={monthId}>{t("corporateTax.corporateTaxPeriodStartMonth")}</Label>
          {readOnly ? (
            // A read-only select would still open; show the period in a read-only input that submits nothing.
            <Input
              id={monthId}
              readOnly
              value={start ? `${monthName(start)} – ${monthName(taxPeriodEndMonth(start))}` : t("corporateTax.notSet")}
              className="h-12 rounded-xl px-4 md:text-base"
            />
          ) : (
            <FormSelect
              key={`corporateTaxPeriodStartMonth:${values.corporateTaxPeriodStartMonth}`}
              id={monthId}
              name="corporateTaxPeriodStartMonth"
              defaultValue={values.corporateTaxPeriodStartMonth}
              // "Not set" is a real option, so a saved month can be cleared.
              options={[
                { value: "", label: t("corporateTax.notSet") },
                ...MONTHS.map((month) => ({ value: String(month), label: monthName(month) })),
              ]}
              onValueChange={setStartMonth}
              aria-invalid={monthError ? true : undefined}
              aria-describedby={describedBy}
              className={fieldSelectClass}
            />
          )}
          {!readOnly && (
            <p id={`${monthId}-hint`} className="text-xs text-muted-foreground" aria-live="polite">
              {start
                ? t("corporateTax.periodEnds", { month: monthName(taxPeriodEndMonth(start)) })
                : t("corporateTax.periodHint")}
            </p>
          )}
          {monthError && (
            <p id={`${monthId}-error`} className="text-sm text-destructive">
              {tAuth(`errors.${monthError}`)}
            </p>
          )}
        </div>
        {FIRST_PERIOD_FIELDS.map((name) => (
          <SettingsDateField
            key={`${name}:${values[name]}`}
            name={name}
            label={t(`corporateTax.${name}`)}
            defaultValue={values[name]}
            error={failure?.fieldErrors?.[name]}
            readOnly={readOnly}
          />
        ))}
      </div>
      {!readOnly && (
        <Button type="submit" size="lg" disabled={pending} className="h-11 self-start rounded-xl px-5">
          {pending ? t("submitting") : t("submit")}
        </Button>
      )}
    </form>
  );
}
