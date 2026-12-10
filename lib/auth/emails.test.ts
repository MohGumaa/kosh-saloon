import { describe, expect, it } from "vitest";
import { loginNotificationEmail, passwordResetEmail } from "@/lib/auth/emails";

const salon = { name: "Kosh Salon", logo: null };

const login = {
  name: `<b>Sara</b> & "Co"`,
  language: "EN" as const,
  at: new Date("2026-10-01T10:30:00Z"),
  ipAddress: "203.0.113.5",
  userAgent: `Mozilla/5.0 <script>alert('x')</script>`,
  forgotPasswordUrl: "http://app.test/forgot-password",
  salon,
};

describe("loginNotificationEmail", () => {
  it("escapes the name and user agent in HTML and keeps them raw in text", () => {
    const { html, text } = loginNotificationEmail(login);

    expect(html).toContain("&lt;b&gt;Sara&lt;/b&gt; &amp; &quot;Co&quot;");
    expect(html).toContain("&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;");
    expect(html).not.toContain("<b>");
    expect(html).not.toContain("<script>");
    expect(text).toContain(login.name);
    expect(text).toContain(login.userAgent);
  });

  it("reports the time in UTC with the IP and the reset link", () => {
    const { subject, html, text } = loginNotificationEmail(login);

    expect(subject).toBe("New sign-in to Kosh CRM");
    expect(html).toContain('<html lang="en" dir="ltr">');
    expect(text).toContain("10:30");
    expect(text).toContain("203.0.113.5");
    expect(html).toContain('<a href="http://app.test/forgot-password">');
  });

  it("writes right-to-left Arabic for an Arabic user", () => {
    const { subject, html } = loginNotificationEmail({ ...login, language: "AR" });

    expect(html).toContain('<html lang="ar" dir="rtl">');
    expect(subject).not.toBe("New sign-in to Kosh CRM");
    expect(subject).toMatch(/[؀-ۿ]/);
  });
});

describe("passwordResetEmail", () => {
  const resetUrl = "http://app.test/reset-password?token=abc&x=1";

  it("escapes the name and the link, and keeps the raw link in text", () => {
    const { subject, html, text } = passwordResetEmail({ name: "<i>Sara</i>", language: "EN", resetUrl, salon });

    expect(subject).toBe("Reset your Kosh CRM password");
    expect(html).toContain("&lt;i&gt;Sara&lt;/i&gt;");
    expect(html).toContain('<a href="http://app.test/reset-password?token=abc&amp;x=1">');
    expect(text).toContain(resetUrl);
  });

  it("writes right-to-left Arabic for an Arabic user", () => {
    expect(passwordResetEmail({ name: "سارة", language: "AR", resetUrl, salon }).html).toContain('<html lang="ar" dir="rtl">');
  });
});

describe("email header", () => {
  const logo = "https://abc.public.blob.vercel-storage.com/logo.png?v=1&x=\"2\"";
  const reset = { name: "Sara", language: "EN" as const, resetUrl: "http://app.test/reset" };

  it("shows the logo with the salon name as alt text when a logo is set", () => {
    for (const { html } of [
      loginNotificationEmail({ ...login, salon: { name: "Kosh Salon", logo } }),
      passwordResetEmail({ ...reset, salon: { name: "Kosh Salon", logo } }),
    ]) {
      expect(html).toContain(
        '<img src="https://abc.public.blob.vercel-storage.com/logo.png?v=1&amp;x=&quot;2&quot;" alt="Kosh Salon"',
      );
      expect(html.indexOf("Hello")).toBeGreaterThan(html.indexOf("<img"));
    }
  });

  it("shows the salon name and no image when no logo is set", () => {
    for (const { html } of [loginNotificationEmail({ ...login, salon }), passwordResetEmail({ ...reset, salon })]) {
      expect(html).not.toContain("<img");
      expect(html).toMatch(/<div style="margin-bottom:24px"><p [^>]*>Kosh Salon<\/p><\/div>/);
    }
  });

  it("escapes an HTML salon name in the heading and in the alt text", () => {
    const name = `<b>Kosh</b> & "Co"`;
    const escaped = "&lt;b&gt;Kosh&lt;/b&gt; &amp; &quot;Co&quot;";

    const plain = passwordResetEmail({ ...reset, salon: { name, logo: null } }).html;
    expect(plain).toContain(`>${escaped}</p>`);
    expect(plain).not.toContain("<b>");

    const withLogo = passwordResetEmail({ ...reset, salon: { name, logo } }).html;
    expect(withLogo).toContain(`alt="${escaped}"`);
    expect(withLogo).not.toContain("<b>");
  });

  it("leaves the plain-text part without a header", () => {
    const branded = { name: "Kosh Salon", logo };
    expect(passwordResetEmail({ ...reset, salon: branded }).text).toBe(passwordResetEmail({ ...reset, salon }).text);
    expect(loginNotificationEmail({ ...login, salon: branded }).text).not.toContain("Kosh Salon");
  });
});
