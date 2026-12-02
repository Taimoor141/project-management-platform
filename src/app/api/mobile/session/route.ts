import { NextResponse } from "next/server";
import { getApiSession } from "@/server/api-session";
import { getUserWorkspaceRole } from "@/server/organizations";

export async function GET() {
  const session = await getApiSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  return NextResponse.json({
    user: session.user,
    role: await getUserWorkspaceRole(session.user.id),
  });
}
