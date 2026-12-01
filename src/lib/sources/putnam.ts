import { createStubCountySource } from "./stub-county";

export const putnamSource = createStubCountySource({
  id: "putnam",
  name: "Putnam",
  county: "Putnam County",
  state: "NY",
  description: "Coming soon — no open permit feed with addresses found.",
});
