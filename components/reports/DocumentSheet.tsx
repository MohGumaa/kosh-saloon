import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Watermark, watermarkHostClass } from "@/components/layout/Watermark";
import { cn } from "@/lib/utils";

export interface DocumentSalon {
  name: string;
  address: string;
  phone: string;
  email: string;
  taxId: string;
}

interface DocumentSheetProps {
  /** The id of the document's title, which names the article. */
  labelledBy: string;
  salon: DocumentSalon;
  /** One italic line above the footer saying what the document is based on. */
  note: string;
  children: ReactNode;
}

/**
 * A printable document: the brand watermark behind a double Kosh-blue frame, with a note and
 * the salon's contact line at the foot. In print the frame is drawn whole on every page.
 */
export async function DocumentSheet({ labelledBy, salon, note, children }: DocumentSheetProps) {
  const t = await getTranslations("document");
  const contact = [
    salon.name && <span dir="auto">{salon.name}</span>,
    salon.address && <span dir="auto">{salon.address}</span>,
    salon.phone && (
      <>
        {t("phone")} <span dir="ltr">{salon.phone}</span>
      </>
    ),
    salon.email && (
      <>
        {t("email")} <span dir="ltr">{salon.email}</span>
      </>
    ),
    salon.taxId && (
      <>
        {t("taxId")} <span dir="ltr">{salon.taxId}</span>
      </>
    ),
  ].filter(Boolean);

  return (
    <article
      aria-labelledby={labelledBy}
      className={cn(
        watermarkHostClass,
        "min-w-0 rounded-2xl border bg-card p-2 text-card-foreground shadow-card sm:p-3 print:rounded-none print:border-0 print:p-0 print:shadow-none",
      )}
    >
      <Watermark />
      <div className="rounded-xl border border-primary/40 p-1 box-decoration-clone print:rounded-none">
        <div className="flex flex-col rounded-lg border-2 border-primary/80 px-5 py-6 box-decoration-clone sm:px-9 sm:py-9 print:rounded-none print:px-8 print:py-7">
          {children}

          <footer className="mt-12 break-inside-avoid">
            <p className="text-sm text-muted-foreground italic">{note}</p>
            <p className="mt-4 border-t border-foreground/40 pt-3 text-center text-xs leading-relaxed text-muted-foreground">
              {contact.map((part, index) => (
                <span key={index}>
                  {index > 0 && (
                    <span aria-hidden className="mx-2">
                      •
                    </span>
                  )}
                  {part}
                </span>
              ))}
            </p>
          </footer>
        </div>
      </div>
    </article>
  );
}
