import { createStubCountySource } from "./stub-county";

export const unionNjSource = createStubCountySource({
  id: "union_nj",
  name: "Union NJ",
  county: "Union County",
  state: "NJ",
  description:
    "Coming soon — NJ DCA feed has no street addresses for mapping.",
});
