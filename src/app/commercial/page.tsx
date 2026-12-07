import { redirect } from "next/navigation";

/** Legacy /commercial → permanent home (also configured in next.config). */
export default function CommercialLegacyRedirect() {
  redirect("/");
}
