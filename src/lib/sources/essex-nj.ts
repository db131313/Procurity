import { createStubCountySource } from "./stub-county";

export const essexNjSource = createStubCountySource({
  id: "essex_nj",
  name: "Essex NJ",
  county: "Essex County",
  state: "NJ",
  description:
    "Coming soon — NJ DCA feed has no street addresses for mapping.",
});
