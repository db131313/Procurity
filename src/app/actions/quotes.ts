"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdminEmail } from "@/lib/auth/admin";
import { getSession } from "@/lib/auth/session";
import {
  updateQuoteStatus,
  type QuoteRequestStatus,
} from "@/lib/commercial/quote-store";

const ALLOWED: QuoteRequestStatus[] = [
  "new",
  "contacted",
  "quoted",
  "won",
  "lost",
];

export async function updateQuoteStatusAction(formData: FormData) {
  const session = await getSession();
  if (!session || session.demo || !isAdminEmail(session.email)) {
    redirect("/login");
  }
  const id = String(formData.get("id") || "");
  const status = String(formData.get("status") || "") as QuoteRequestStatus;
  if (!id || !ALLOWED.includes(status)) {
    redirect("/admin/quotes");
  }
  await updateQuoteStatus(id, status);
  revalidatePath("/admin/quotes");
  revalidatePath(`/admin/quotes/${id}`);
  redirect(`/admin/quotes/${id}`);
}
