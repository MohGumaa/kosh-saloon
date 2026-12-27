import Image from "next/image";
import { cn } from "@/lib/utils";

/** Classes the parent needs so the watermark sits behind its content but above its background. */
export const watermarkHostClass = "relative isolate";

/**
 * The Kosh mascot as a faint, monochrome brand mark behind a document's text. Decorative
 * only. In print it is fixed, so the browser repeats it, centred, on every printed page.
 */
export function Watermark({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 -z-10 flex items-center justify-center overflow-hidden select-none print:fixed",
        className,
      )}
    >
      <Image
        src="/logo-full.png"
        alt=""
        width={279}
        height={800}
        className="h-[85%] max-h-136 w-auto opacity-[0.04] grayscale dark:opacity-[0.05] print:max-h-[80vh] print:opacity-[0.05]"
      />
    </div>
  );
}
