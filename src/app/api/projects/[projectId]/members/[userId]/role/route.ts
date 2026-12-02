import { NextResponse } from "next/server";
import { getApiSession } from "@/server/api-session";
import { assignProjectRole } from "@/server/project-workflow";

type RouteContext = { params: Promise<{ projectId: string; userId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getApiSession();
  if (!session?.user?.id) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  try {
    const { projectId, userId } = await context.params;
    const member = await assignProjectRole(session.user.id, projectId, userId, await request.json());
    return NextResponse.json({ member });
  } catch (error) {
    if (error instanceof Error && ["PROJECT_NOT_FOUND", "PROJECT_MEMBER_NOT_FOUND"].includes(error.message)) {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }
    if (error instanceof Error && ["PROJECT_ACCESS_DENIED", "PROJECT_MEMBER_REQUIRED", "PROJECT_MEMBER_MANAGEMENT_REQUIRED"].includes(error.message)) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "PROJECT_NOT_APPROVED") {
      return NextResponse.json({ error: "PROJECT_NOT_APPROVED" }, { status: 409 });
    }

    return NextResponse.json({ error: "INVALID_PROJECT_ROLE" }, { status: 400 });
  }
}
