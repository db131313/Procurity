import { NextResponse } from "next/server";
import { isAdminEmail } from "@/lib/auth/admin";
import { getSession } from "@/lib/auth/session";
import { readQuoteUpload } from "@/lib/commercial/quote-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || session.demo || !isAdminEmail(session.email)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const url = new URL(request.url);
  const key = url.searchParams.get("key") || "";
  if (!key || key.includes("..") || key.startsWith("/")) {
    return NextResponse.json({ error: "bad_key" }, { status: 400 });
  }
  const bytes = await readQuoteUpload(key);
  if (!bytes) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  const fileName = key.split("/").pop() || "file";
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${fileName.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
