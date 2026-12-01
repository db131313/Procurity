import { redirect } from "next/navigation";

/** App-shell alias → canonical internal admin coverage report. */
export default function AppAdminCoverageRedirect() {
  redirect("/admin/coverage");
}
