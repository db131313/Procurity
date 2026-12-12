import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { updateUserLastMapView } from "@/lib/db/store";
import { isSavedMapView } from "@/lib/map/view-memory";

export const dynamic = "force-dynamic";

/** Persist last map view on the signed-in user (cross-device). */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  if (!isSavedMapView(body) || body.areas.length === 0) {
    return NextResponse.json({ ok: false, error: "invalid_view" }, { status: 400 });
  }
  await updateUserLastMapView(user.id, {
    areas: body.areas.slice(0, 40),
    center: body.center,
    zoom: body.zoom,
  });
  return NextResponse.json({ ok: true });
}
