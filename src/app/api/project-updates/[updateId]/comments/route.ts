import { NextResponse } from "next/server";
import { getApiSession } from "@/server/api-session";
import { createProjectUpdateComment } from "@/server/project-workflow";

type RouteContext = { params: Promise<{ updateId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const session = await getApiSession();
  if (!session?.user?.id) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  try {
    const { updateId } = await context.params;
    const comment = await createProjectUpdateComment(session.user.id, updateId, await request.json());
    return NextResponse.json({ comment }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && ["PROJECT_UPDATE_NOT_FOUND", "PROJECT_NOT_FOUND"].includes(error.message)) {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }
    if (error instanceof Error && ["PROJECT_ACCESS_DENIED", "PROJECT_MEMBER_REQUIRED"].includes(error.message)) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "PROJECT_NOT_APPROVED") {
      return NextResponse.json({ error: "PROJECT_NOT_APPROVED" }, { status: 409 });
    }
    return NextResponse.json({ error: "INVALID_PROJECT_COMMENT" }, { status: 400 });
  }
}
