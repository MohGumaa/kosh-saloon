import { getTranslations } from "next-intl/server";

const panelClass = "rounded-2xl border bg-card shadow-card";

/** Shown while a year change loads. */
export default async function ProfitLossLoading() {
  const t = await getTranslations("profitLoss");
  return (
    <div role="status" className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden className="h-14 w-64 animate-pulse rounded-xl bg-muted" />
      <div aria-hidden className="h-11 w-56 animate-pulse rounded-xl bg-muted" />
      <div aria-hidden className={`${panelClass} h-[32rem] animate-pulse`} />
    </div>
  );
}
