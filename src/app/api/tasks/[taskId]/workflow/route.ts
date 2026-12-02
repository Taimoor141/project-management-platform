import { NextResponse } from "next/server";
import { getApiSession } from "@/server/api-session";
import { updateTaskWorkflow } from "@/server/project-workflow";

type RouteContext = { params: Promise<{ taskId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getApiSession();
  if (!session?.user?.id) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  try {
    const { taskId } = await context.params;
    const task = await updateTaskWorkflow(session.user.id, taskId, await request.json());
    return NextResponse.json({ task });
  } catch (error) {
    if (error instanceof Error && error.message === "TASK_NOT_FOUND") {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }
    if (error instanceof Error && [
      "PROJECT_ACCESS_DENIED",
      "PROJECT_MEMBER_REQUIRED",
      "PROJECT_ADMIN_REQUIRED",
      "TASK_UPDATE_DENIED",
    ].includes(error.message)) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "TASK_NOT_APPROVED") {
      return NextResponse.json({ error: "TASK_NOT_APPROVED" }, { status: 409 });
    }
    if (error instanceof Error && error.message === "TASK_DATE_RANGE_INVALID") {
      return NextResponse.json({ error: "INVALID_TASK_DATE_RANGE" }, { status: 400 });
    }

    return NextResponse.json({ error: "INVALID_WORKFLOW_UPDATE" }, { status: 400 });
  }
}
