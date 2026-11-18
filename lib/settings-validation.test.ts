import { describe, expect, it } from "vitest";
import {
  LOGO_MAX_BYTES,
  detectImageType,
  corporateTaxSchema,
  financialSettingsSchema,
  salonInformationSchema,
  taxPeriodEndMonth,
} from "@/lib/settings-validation";

const information = {
  name: "Kosh Salon",
  licenseNumber: "",
  address: "",
  phone: "",
  email: "",
  taxId: "",
  licenseIssueDate: "",
  licenseExpiryDate: "",
  mainLicenseNumber: "",
  dcciNumber: "",
};
const corporateTax = {
  corporateTaxRegistrationDate: "",
  corporateTaxPeriodStartMonth: "",
  firstTaxPeriodStart: "",
  firstTaxPeriodEnd: "",
  firstTaxReturnDueDate: "",
};
const day = (value: string) => new Date(`${value}T00:00:00.000Z`);

/** The fields a failed parse reports, in order. */
function failedFields(result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) {
  return result.success ? [] : (result.error?.issues ?? []).map((issue) => issue.path[0]);
}
const financial = { currency: "AED", taxRate: "0", employeeSharePercentage: "50" };

describe("salonInformationSchema", () => {
  it("trims the name and requires it", () => {
    expect(salonInformationSchema.parse({ ...information, name: "  Kosh  " }).name).toBe("Kosh");
    expect(salonInformationSchema.safeParse({ ...information, name: "   " }).success).toBe(false);
    expect(salonInformationSchema.safeParse({ ...information, name: "a".repeat(101) }).success).toBe(false);
  });

  it("rejects a name with a line break or control character", () => {
    expect(salonInformationSchema.safeParse({ ...information, name: "Kosh\nSalon" }).success).toBe(false);
    expect(salonInformationSchema.safeParse({ ...information, name: "Kosh\u0000" }).success).toBe(false);
  });

  it("accepts an Arabic name", () => {
    expect(salonInformationSchema.parse({ ...information, name: "صالون كوش" }).name).toBe("صالون كوش");
  });

  it("stores empty optional text as empty strings and empty dates as null", () => {
    expect(
      salonInformationSchema.parse({
        ...information,
        licenseNumber: "  ",
        address: " ",
        phone: " ",
        email: " ",
        taxId: "",
        licenseIssueDate: " ",
        mainLicenseNumber: " ",
      }),
    ).toEqual({ ...information, licenseIssueDate: null, licenseExpiryDate: null });
  });

  it("parses license dates and numbers", () => {
    expect(
      salonInformationSchema.parse({
        ...information,
        licenseIssueDate: "2024-07-02",
        licenseExpiryDate: "٢٠٢٧-٠٧-٠١",
        mainLicenseNumber: " 1382573 ",
        dcciNumber: "543950",
      }),
    ).toMatchObject({
      licenseIssueDate: day("2024-07-02"),
      licenseExpiryDate: day("2027-07-01"),
      mainLicenseNumber: "1382573",
      dcciNumber: "543950",
    });
    expect(salonInformationSchema.safeParse({ ...information, dcciNumber: "x".repeat(51) }).success).toBe(false);
  });

  it("rejects an impossible or badly formatted license date", () => {
    for (const value of ["2025-02-30", "2025-13-01", "01/07/2027", "2027-7-1", "soon"]) {
      expect(failedFields(salonInformationSchema.safeParse({ ...information, licenseExpiryDate: value })), value).toEqual(
        ["licenseExpiryDate"],
      );
    }
  });

  it("requires the expiry date to fall after the issue date when both are set", () => {
    const check = (licenseIssueDate: string, licenseExpiryDate: string) =>
      failedFields(salonInformationSchema.safeParse({ ...information, licenseIssueDate, licenseExpiryDate }));
    expect(check("2024-07-02", "2024-07-01")).toEqual(["licenseExpiryDate"]);
    expect(check("2024-07-02", "2024-07-02")).toEqual(["licenseExpiryDate"]);
    expect(check("2024-07-02", "2027-07-01")).toEqual([]);
    expect(check("2024-07-02", "")).toEqual([]);
    expect(check("", "2027-07-01")).toEqual([]);
  });

  it("trims optional text and enforces its length", () => {
    const parsed = salonInformationSchema.parse({
      ...information,
      licenseNumber: " CN-123 ",
      address: " Al Wasl Road, Dubai ",
      taxId: " 100200300400003 ",
    });
    expect(parsed).toMatchObject({ licenseNumber: "CN-123", address: "Al Wasl Road, Dubai", taxId: "100200300400003" });
    expect(salonInformationSchema.safeParse({ ...information, licenseNumber: "x".repeat(51) }).success).toBe(false);
    expect(salonInformationSchema.safeParse({ ...information, address: "x".repeat(201) }).success).toBe(false);
    expect(salonInformationSchema.safeParse({ ...information, taxId: "x".repeat(51) }).success).toBe(false);
  });

  it("lowercases the email and rejects an invalid one", () => {
    expect(salonInformationSchema.parse({ ...information, email: "  Info@Kosh.AE " }).email).toBe("info@kosh.ae");
    expect(salonInformationSchema.safeParse({ ...information, email: "not-an-email" }).success).toBe(false);
  });

  it("normalizes Arabic-Indic digits in the phone and rejects letters", () => {
    expect(salonInformationSchema.parse({ ...information, phone: "+٩٧١ ٥٠ ١٢٣ ٤٥٦٧" }).phone).toBe("+971 50 123 4567");
    expect(salonInformationSchema.safeParse({ ...information, phone: "call us" }).success).toBe(false);
  });
});

describe("corporateTaxSchema", () => {
  it("stores every empty field as null", () => {
    expect(corporateTaxSchema.parse(corporateTax)).toEqual({
      corporateTaxRegistrationDate: null,
      corporateTaxPeriodStartMonth: null,
      firstTaxPeriodStart: null,
      firstTaxPeriodEnd: null,
      firstTaxReturnDueDate: null,
    });
  });

  it("parses the certificate's values", () => {
    expect(
      corporateTaxSchema.parse({
        corporateTaxRegistrationDate: "2024-07-01",
        corporateTaxPeriodStartMonth: "1",
        firstTaxPeriodStart: "2024-07-01",
        firstTaxPeriodEnd: "2025-12-31",
        firstTaxReturnDueDate: "2026-09-30",
      }),
    ).toEqual({
      corporateTaxRegistrationDate: day("2024-07-01"),
      corporateTaxPeriodStartMonth: 1,
      firstTaxPeriodStart: day("2024-07-01"),
      firstTaxPeriodEnd: day("2025-12-31"),
      firstTaxReturnDueDate: day("2026-09-30"),
    });
  });

  it("accepts months 1 to 12 only", () => {
    expect(corporateTaxSchema.parse({ ...corporateTax, corporateTaxPeriodStartMonth: "12" }).corporateTaxPeriodStartMonth).toBe(
      12,
    );
    expect(corporateTaxSchema.parse({ ...corporateTax, corporateTaxPeriodStartMonth: "٧" }).corporateTaxPeriodStartMonth).toBe(7);
    for (const month of ["0", "13", "01", "1.5", "-1", "January"]) {
      expect(failedFields(corporateTaxSchema.safeParse({ ...corporateTax, corporateTaxPeriodStartMonth: month })), month).toEqual([
        "corporateTaxPeriodStartMonth",
      ]);
    }
  });

  it("rejects an impossible date", () => {
    expect(failedFields(corporateTaxSchema.safeParse({ ...corporateTax, corporateTaxRegistrationDate: "2025-02-30" }))).toEqual([
      "corporateTaxRegistrationDate",
    ]);
  });

  it("requires the first period to end after it starts", () => {
    const check = (firstTaxPeriodStart: string, firstTaxPeriodEnd: string) =>
      failedFields(corporateTaxSchema.safeParse({ ...corporateTax, firstTaxPeriodStart, firstTaxPeriodEnd }));
    expect(check("2024-07-01", "2024-06-30")).toEqual(["firstTaxPeriodEnd"]);
    expect(check("2024-07-01", "2024-07-01")).toEqual(["firstTaxPeriodEnd"]);
    expect(check("2024-07-01", "2025-12-31")).toEqual([]);
    expect(check("", "2025-12-31")).toEqual([]);
  });

  it("requires the return due date to fall after the first period ends", () => {
    const check = (firstTaxPeriodEnd: string, firstTaxReturnDueDate: string) =>
      failedFields(corporateTaxSchema.safeParse({ ...corporateTax, firstTaxPeriodEnd, firstTaxReturnDueDate }));
    expect(check("2025-12-31", "2025-12-31")).toEqual(["firstTaxReturnDueDate"]);
    expect(check("2025-12-31", "2026-09-30")).toEqual([]);
    expect(check("2025-12-31", "")).toEqual([]);
  });
});

describe("taxPeriodEndMonth", () => {
  it("ends a 12-month period the month before it starts", () => {
    expect(taxPeriodEndMonth(1)).toBe(12);
    expect(taxPeriodEndMonth(7)).toBe(6);
    expect(taxPeriodEndMonth(12)).toBe(11);
  });
});

describe("financialSettingsSchema", () => {
  it("uppercases the currency and rejects an unknown code", () => {
    expect(financialSettingsSchema.parse({ ...financial, currency: " usd " }).currency).toBe("USD");
    for (const currency of ["", "XYZ", "AE", "AEDX", "12$"]) {
      expect(financialSettingsSchema.safeParse({ ...financial, currency }).success, currency).toBe(false);
    }
  });

  it.each(["taxRate", "employeeSharePercentage"] as const)("accepts %s from 0 to 100 with two decimals", (field) => {
    const parse = (value: string) => financialSettingsSchema.parse({ ...financial, [field]: value })[field];

    expect(parse("0")).toBe("0");
    expect(parse("100")).toBe("100");
    expect(parse(" 12.5 ")).toBe("12.5");
    expect(parse("50.0")).toBe("50");
    expect(parse("5.25")).toBe("5.25");
    expect(parse("٦٠")).toBe("60");
    expect(parse("١٢٫٥")).toBe("12.5");
  });

  it.each(["taxRate", "employeeSharePercentage"] as const)("rejects an out-of-range or malformed %s", (field) => {
    for (const value of ["", "-1", "100.01", "101", "12.345", "abc", "1e2", "5,5", ".5", "5."]) {
      expect(financialSettingsSchema.safeParse({ ...financial, [field]: value }).success, value).toBe(false);
    }
  });
});

describe("detectImageType", () => {
  const bytes = (...values: number[]) => new Uint8Array(values);
  const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

  it("recognizes PNG, JPEG, and WebP from their leading bytes", () => {
    expect(detectImageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0))).toEqual({
      contentType: "image/png",
      extension: "png",
    });
    expect(detectImageType(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0))).toEqual({
      contentType: "image/jpeg",
      extension: "jpg",
    });
    expect(detectImageType(bytes(...ascii("RIFF"), 1, 2, 3, 4, ...ascii("WEBPVP8 ")))).toEqual({
      contentType: "image/webp",
      extension: "webp",
    });
  });

  it("returns null for SVG, other RIFF files, empty, and truncated input", () => {
    expect(detectImageType(bytes(...ascii('<svg xmlns="http://www.w3.org/2000/svg">')))).toBeNull();
    expect(detectImageType(bytes(...ascii("RIFF"), 1, 2, 3, 4, ...ascii("WAVE")))).toBeNull();
    expect(detectImageType(bytes())).toBeNull();
    expect(detectImageType(bytes(0x89, 0x50, 0x4e))).toBeNull();
    expect(detectImageType(bytes(0xff, 0xd8))).toBeNull();
    expect(detectImageType(bytes(...ascii("RIFF"), 1, 2, 3, 4, ...ascii("WEB")))).toBeNull();
  });
});

describe("LOGO_MAX_BYTES", () => {
  it("is 1 MB", () => {
    expect(LOGO_MAX_BYTES).toBe(1_048_576);
  });
});
