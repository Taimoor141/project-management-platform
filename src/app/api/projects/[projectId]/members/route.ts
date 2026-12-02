import { NextResponse } from "next/server";
import { getApiSession } from "@/server/api-session";
import { addProjectEmployees } from "@/server/organizations";

type RouteContext = {
  params: Promise<{ projectId: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const session = await getApiSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  try {
    const { projectId } = await context.params;
    const result = await addProjectEmployees(session.user.id, projectId, await request.json());
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof Error && [
      "PROJECT_MEMBER_MANAGEMENT_REQUIRED",
      "PROJECT_EMPLOYEE_NOT_IN_ORGANIZATION",
      "PROJECT_NOT_APPROVED",
    ].includes(error.message)) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "PROJECT_NOT_FOUND") {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }

    return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
  }
}
