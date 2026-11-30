/**
 * Single source of truth for public legal / contact facts.
 * Used by trust pages, footer, pricing copy, and check:company.
 */

export type Company = {
  legalName: string;
  entityType: string;
  stateOfFormation: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  phoneTel: string;
  email: string;
  hours: string;
  trialDays: number;
  cardRequiredForTrial: boolean;
  subscriptionRefundDays: number;
  commercialDepositPercent: number;
  commercialBalanceDueDays: number;
  warrantyMonths: number;
  /** Empty string omits the service-area sentence. */
  serviceArea: string;
  governingLawState: string;
  annualPricing: boolean;
  dataSourcesLine: string;
};

export const company: Company = {
  legalName: "Procurity Pro LLC",
  entityType: "LLC",
  stateOfFormation: "Wyoming",
  addressLine1: "97 Diamond Street",
  addressLine2: "",
  city: "Brooklyn",
  state: "NY",
  zip: "11222",
  phone: "(212) 671-0293",
  phoneTel: "+12126710293",
  email: "info@procurity.pro",
  hours: "Monday to Friday, 9am to 5pm Eastern",
  trialDays: 14,
  cardRequiredForTrial: false,
  subscriptionRefundDays: 7,
  commercialDepositPercent: 50,
  commercialBalanceDueDays: 15,
  warrantyMonths: 12,
  serviceArea: "",
  governingLawState: "Wyoming",
  annualPricing: false,
  dataSourcesLine: "public records and other business data sources",
};

/** Multi-line mailing address (omits empty addressLine2). */
export function companyAddressLines(): string[] {
  const lines = [company.addressLine1];
  if (company.addressLine2.trim()) lines.push(company.addressLine2.trim());
  lines.push(`${company.city}, ${company.state} ${company.zip}`);
  return lines;
}

/** Single-line address for prose. */
export function companyAddressInline(): string {
  return companyAddressLines().join(", ");
}

/** Trial sentence shared by /refunds, pricing, and signup. */
export function trialSentence(): string {
  const start = `New accounts get a ${company.trialDays}-day free trial.`;
  const card = company.cardRequiredForTrial
    ? "A card is required to start the trial and is charged when it ends unless you cancel first."
    : "No card is required to start the trial. You choose a plan when you are ready.";
  return `${start} ${card}`;
}

export const SITE_URL = "https://www.procurity.pro";
