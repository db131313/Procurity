import { createStubCountySource } from "./stub-county";

export const hudsonSource = createStubCountySource({
  id: "hudson",
  name: "Hudson",
  county: "Hudson County",
  state: "NJ",
  description:
    "Coming soon — NJ DCA feed has no street addresses for mapping.",
});
