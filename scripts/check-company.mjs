#!/usr/bin/env node
/**
 * Fails if company.ts still has FILL_ME_IN or empty required fields.
 * Run: npm run check:company
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(join(root, "src/lib/company.ts"), "utf8");

const OPTIONAL = new Set(["addressLine2", "serviceArea"]);

const REQUIRED_KEYS = [
  "legalName",
  "entityType",
  "stateOfFormation",
  "addressLine1",
  "city",
  "state",
  "zip",
  "phone",
  "phoneTel",
  "email",
  "hours",
  "trialDays",
  "cardRequiredForTrial",
  "subscriptionRefundDays",
  "commercialDepositPercent",
  "commercialBalanceDueDays",
  "warrantyMonths",
  "governingLawState",
  "annualPricing",
  "dataSourcesLine",
];

const errors = [];

if (src.includes("FILL_ME_IN")) {
  errors.push('Found "FILL_ME_IN" placeholder in company.ts');
}

for (const key of REQUIRED_KEYS) {
  const re = new RegExp(`${key}:\\s*([^,\\n]+)`, "m");
  const m = src.match(re);
  if (!m) {
    errors.push(`Missing field: ${key}`);
    continue;
  }
  const raw = m[1].trim().replace(/,$/, "").trim();
  if (raw === '""' || raw === "''") {
    errors.push(`Empty required field: ${key}`);
  }
}

for (const key of OPTIONAL) {
  if (!new RegExp(`${key}:`).test(src)) {
    errors.push(`Missing optional field declaration: ${key}`);
  }
}

if (errors.length) {
  console.error("check:company failed:");
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log("check:company ok — all required company fields are set.");
