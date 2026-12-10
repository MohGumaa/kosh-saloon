import { createTranslator } from "next-intl";
import { appUrl, type EmailMessage } from "@/lib/email";
import en from "@/locales/en.json";
import ar from "@/locales/ar.json";

type Language = "EN" | "AR";
type Content = Omit<EmailMessage, "to">;

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// Emails go out in the recipient's stored language, not the requester's cookie.
function translatorFor(language: Language) {
  const locale = language === "AR" ? "ar" : "en";
  return {
    locale,
    dir: locale === "ar" ? "rtl" : "ltr",
    t: createTranslator({ locale, messages: locale === "ar" ? ar : en, namespace: "emails" }),
  };
}

type Translator = ReturnType<typeof translatorFor>["t"];

/** Salon branding for the email header; logo is the public Blob URL, or null when none was uploaded. */
export interface EmailSalon {
  name: string;
  logo: string | null;
}

// The bundled app logo stands in when the salon has not uploaded one. PNG, not WebP:
// Outlook desktop and some other clients cannot show WebP.
const DEFAULT_LOGO_PATH = "/logo.png";

// Kosh light-theme tokens (app/globals.css), inlined because mail clients ignore stylesheets.
const color = {
  page: "#eef2f8",
  card: "#ffffff",
  text: "#0f1a2e",
  muted: "#56627a",
  subtle: "#8a94a8",
  border: "#e3e8f1",
  panel: "#f6f8fc",
  primary: "#2563eb",
  primaryDark: "#1d4fd8",
  primarySoft: "#dbe6fd",
  warnBg: "#fff7e6",
  warnBorder: "#f5c76b",
  warnText: "#7a4b00",
};
const font = `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,Tahoma,sans-serif`;
const table = `role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"`;

// Mail clients often block remote images, so the alt text (the salon name) is the visible fallback.
function header(salon: EmailSalon): string {
  const name = escapeHtml(salon.name);
  const logo = escapeHtml(salon.logo ?? appUrl(DEFAULT_LOGO_PATH));
  return (
    `<td align="center" bgcolor="${color.primary}" style="padding:36px 32px 32px;background-color:${color.primary};background-image:linear-gradient(135deg,${color.primaryDark} 0%,#3b82f6 100%)">` +
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr>` +
    `<td bgcolor="#ffffff" style="padding:8px;background:#ffffff;border-radius:18px;box-shadow:0 6px 18px rgba(15,26,46,0.18)">` +
    `<img src="${logo}" alt="${name}" height="72" style="display:block;height:72px;max-height:72px;width:auto;max-width:200px;border:0;outline:none;border-radius:12px;font-family:${font};font-size:16px;font-weight:700;color:${color.text}">` +
    `</td></tr></table>` +
    `<p style="margin:16px 0 0;font-family:${font};font-size:20px;font-weight:700;letter-spacing:0.2px;color:#ffffff">${name}</p>` +
    `</td>`
  );
}

function paragraph(text: string, style = ""): string {
  return `<p style="margin:0 0 16px;font-family:${font};font-size:15px;line-height:1.65;color:${color.text};${style}">${escapeHtml(text)}</p>`;
}

// Label/value rows; the value side wraps long user agents instead of widening the card.
function detailsPanel(rows: EmailDetail[]): string {
  const cells = rows
    .map(
      (row, i) =>
        `<tr><td style="padding:12px 18px;${i ? `border-top:1px solid ${color.border};` : ""}font-family:${font}">` +
        `<p style="margin:0 0 2px;font-size:11px;font-weight:600;letter-spacing:0.6px;text-transform:uppercase;color:${color.subtle}">${escapeHtml(row.label)}</p>` +
        `<p style="margin:0;font-size:14px;line-height:1.5;color:${color.text};word-break:break-word">${escapeHtml(row.value)}</p>` +
        `</td></tr>`,
    )
    .join("");
  return `<table ${table} style="margin:4px 0 20px;background:${color.panel};border:1px solid ${color.border};border-radius:10px;border-collapse:separate">${cells}</table>`;
}

function notice(text: string): string {
  return (
    `<table ${table} style="margin:0 0 24px"><tr>` +
    `<td bgcolor="${color.warnBg}" style="padding:14px 18px;background:${color.warnBg};border:1px solid ${color.warnBorder};border-radius:10px;font-family:${font};font-size:14px;line-height:1.55;color:${color.warnText}">` +
    `${escapeHtml(text)}</td></tr></table>`
  );
}

// Table-based button: the only layout Outlook renders reliably.
function button(link: EmailLink): string {
  return (
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:8px auto 28px"><tr>` +
    `<td align="center" bgcolor="${color.primary}" style="border-radius:10px;background:${color.primary}">` +
    `<a href="${escapeHtml(link.href)}" style="display:inline-block;padding:14px 32px;font-family:${font};font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px">${escapeHtml(link.label)}</a>` +
    `</td></tr></table>`
  );
}

interface EmailLink {
  href: string;
  label: string;
}

interface EmailDetail {
  label: string;
  value: string;
}

interface EmailBody {
  title: string;
  /** Greeting and opening lines. */
  intro: string[];
  /** Key facts in a labelled panel (for example sign-in time and device). */
  details?: EmailDetail[];
  /** A highlighted warning shown just above the button. */
  notice?: string;
  link: EmailLink;
  /** Secondary lines in smaller, muted type below the button. */
  outro?: string[];
}

function layout(lang: string, dir: string, salon: EmailSalon, body: EmailBody, t: Translator): string {
  const align = dir === "rtl" ? "right" : "left";
  const small = `font-size:13px;line-height:1.6;color:${color.muted}`;

  const content =
    `<h1 style="margin:0 0 20px;font-family:${font};font-size:22px;line-height:1.3;font-weight:700;color:${color.text}">${escapeHtml(body.title)}</h1>` +
    body.intro.map((p) => paragraph(p)).join("") +
    (body.details?.length ? detailsPanel(body.details) : "") +
    (body.notice ? notice(body.notice) : "") +
    button(body.link) +
    (body.outro ?? []).map((p) => paragraph(p, small)).join("") +
    `<table ${table} style="margin:8px 0 0"><tr><td style="padding-top:20px;border-top:1px solid ${color.border}">` +
    paragraph(t("linkFallback"), `${small};margin:0 0 4px`) +
    `<p style="margin:0;font-family:${font};font-size:13px;line-height:1.5;word-break:break-all"><a href="${escapeHtml(body.link.href)}" style="color:${color.primary};text-decoration:underline">${escapeHtml(body.link.href)}</a></p>` +
    `</td></tr></table>`;

  // Hidden preheader: the preview line inbox lists show next to the subject.
  const preheader = body.intro[1] ?? body.intro[0] ?? "";

  return (
    `<!doctype html><html lang="${lang}" dir="${dir}">` +
    `<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head>` +
    `<body style="margin:0;padding:0;background:${color.page};font-family:${font}">` +
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preheader)}</div>` +
    `<table ${table} bgcolor="${color.page}" style="background:${color.page}"><tr><td align="center" style="padding:40px 16px">` +
    `<table ${table} dir="${dir}" style="max-width:560px;background:${color.card};border:1px solid ${color.border};border-radius:16px;overflow:hidden;box-shadow:0 8px 24px rgba(15,26,46,0.06)">` +
    `<tr>${header(salon)}</tr>` +
    `<tr><td style="padding:36px 36px 32px;text-align:${align};font-family:${font}">${content}</td></tr>` +
    `</table>` +
    `<table ${table} style="max-width:560px"><tr>` +
    `<td align="center" style="padding:24px 32px 0;font-family:${font};font-size:12px;line-height:1.6;color:${color.subtle}">` +
    `${escapeHtml(t("footer", { salon: salon.name }))}</td></tr></table>` +
    `</td></tr></table></body></html>`
  );
}

export interface LoginNotificationDetails {
  name: string;
  language: Language;
  at: Date;
  ipAddress: string;
  userAgent: string;
  forgotPasswordUrl: string;
  salon: EmailSalon;
}

export function loginNotificationEmail(details: LoginNotificationDetails): Content {
  const { locale, dir, t } = translatorFor(details.language);
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(details.at);

  const intro = [t("greeting", { name: details.name }), t("login.body")];
  const facts = [
    t("login.time", { time }),
    t("login.ip", { ip: details.ipAddress }),
    t("login.device", { device: details.userAgent }),
  ];
  const warning = t("login.notYou");
  const link = { href: details.forgotPasswordUrl, label: t("login.resetLink") };

  return {
    subject: t("login.subject"),
    text: [...intro, ...facts, warning, `${link.label}: ${link.href}`].join("\n\n"),
    html: layout(
      locale,
      dir,
      details.salon,
      {
        title: t("login.title"),
        intro,
        details: [
          { label: t("login.labels.time"), value: time },
          { label: t("login.labels.ip"), value: details.ipAddress },
          { label: t("login.labels.device"), value: details.userAgent },
        ],
        notice: warning,
        link,
      },
      t,
    ),
  };
}

export interface PasswordResetDetails {
  name: string;
  language: Language;
  resetUrl: string;
  salon: EmailSalon;
}

export function passwordResetEmail(details: PasswordResetDetails): Content {
  const { locale, dir, t } = translatorFor(details.language);
  const intro = [t("greeting", { name: details.name }), t("reset.body")];
  const outro = [t("reset.expiry"), t("reset.ignore")];
  const link = { href: details.resetUrl, label: t("reset.link") };

  return {
    subject: t("reset.subject"),
    text: [...intro, ...outro, `${link.label}: ${link.href}`].join("\n\n"),
    html: layout(locale, dir, details.salon, { title: t("reset.title"), intro, link, outro }, t),
  };
}
