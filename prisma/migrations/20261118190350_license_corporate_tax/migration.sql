-- AlterTable
ALTER TABLE "SalonSettings" ADD COLUMN     "corporateTaxPeriodStartMonth" INTEGER,
ADD COLUMN     "corporateTaxRegistrationDate" DATE,
ADD COLUMN     "dcciNumber" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "firstTaxPeriodEnd" DATE,
ADD COLUMN     "firstTaxPeriodStart" DATE,
ADD COLUMN     "firstTaxReturnDueDate" DATE,
ADD COLUMN     "licenseExpiryDate" DATE,
ADD COLUMN     "licenseIssueDate" DATE,
ADD COLUMN     "mainLicenseNumber" TEXT NOT NULL DEFAULT '';
