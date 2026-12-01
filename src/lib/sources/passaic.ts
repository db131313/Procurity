import { createStubCountySource } from "./stub-county";

export const passaicSource = createStubCountySource({
  id: "passaic",
  name: "Passaic",
  county: "Passaic County",
  state: "NJ",
  description:
    "Coming soon — NJ DCA feed has no street addresses for mapping.",
});
