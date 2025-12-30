import { type NextRequest, NextResponse } from "next/server";

import { defaultDB } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  ctx: RouteContext<"/api/sessions/[id]">,
) {
  const { id } = await ctx.params;

  const db = await defaultDB();
  const sess = await db.getSession(id);

  const metadata = await sess.getMetadata();

  return NextResponse.json(metadata);
}
