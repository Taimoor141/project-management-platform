import { NextResponse } from "next/server";
import { getApiSession } from "@/server/api-session";
import { updateProjectTimeline } from "@/server/project-workflow";

type RouteContext = { params: Promise<{ projectId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getApiSession();
  if (!session?.user?.id) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  try {
    const { projectId } = await context.params;
    const project = await updateProjectTimeline(session.user.id, projectId, await request.json());
    return NextResponse.json({ project });
  } catch (error) {
    if (error instanceof Error && error.message === "PROJECT_NOT_FOUND") {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }
    if (error instanceof Error && ["PROJECT_ACCESS_DENIED", "PROJECT_MEMBER_REQUIRED", "PROJECT_ADMIN_REQUIRED"].includes(error.message)) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "PROJECT_NOT_APPROVED") {
      return NextResponse.json({ error: "PROJECT_NOT_APPROVED" }, { status: 409 });
    }

    return NextResponse.json({ error: "INVALID_TIMELINE" }, { status: 400 });
  }
}
