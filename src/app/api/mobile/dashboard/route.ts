import { NextResponse } from "next/server";
import { getApiSession } from "@/server/api-session";
import { listPendingApprovals } from "@/server/approvals";
import { getDashboardSummary } from "@/server/tasks";

export async function GET() {
  const session = await getApiSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const [summary, approvals] = await Promise.all([
    getDashboardSummary(session.user.id),
    listPendingApprovals(session.user.id),
  ]);
  return NextResponse.json({ summary, approvals });
}
