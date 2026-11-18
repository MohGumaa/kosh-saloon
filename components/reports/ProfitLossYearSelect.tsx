import { getLocale, getTranslations } from "next-intl/server";
import { FormSelect } from "@/components/ui/form-select";
import { PROFIT_LOSS_PATH, profitLossYearOptions } from "@/lib/reports";

/** A GET form for the statement year; the server validates the result. There is no client state. */
export async function ProfitLossYearSelect({
  year,
  currentYear,
  firstYear,
}: {
  year: number;
  currentYear: number;
  /** The year of the first paid invoice, if any. */
  firstYear: number | null;
}) {
  const [t, locale] = await Promise.all([getTranslations("profitLoss"), getLocale()]);
  const yearLabel = new Intl.NumberFormat(locale, { useGrouping: false });
  const years = profitLossYearOptions(firstYear, currentYear);
  // A valid year older than the offered list is still shown as chosen.
  if (!years.includes(year)) years.push(year);
  const options = years.map((value) => ({ value: String(value), label: yearLabel.format(value) }));

  return (
    <form method="get" action={PROFIT_LOSS_PATH} className="flex flex-wrap items-end gap-3 print:hidden">
      <div className="flex w-40 flex-col gap-2">
        <label htmlFor="profit-loss-year" className="text-sm font-medium">
          {t("year")}
        </label>
        <FormSelect key={year} id="profit-loss-year" name="year" options={options} defaultValue={String(year)} />
      </div>
      <button
        type="submit"
        className="h-11 rounded-xl border px-5 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring"
      >
        {t("show")}
      </button>
    </form>
  );
}
