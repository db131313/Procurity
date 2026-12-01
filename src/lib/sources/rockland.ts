import { createStubCountySource } from "./stub-county";

export const rocklandSource = createStubCountySource({
  id: "rockland",
  name: "Rockland",
  county: "Rockland County",
  state: "NY",
  description: "Coming soon — no open permit feed with addresses found.",
});
