import { NextResponse } from "next/server";
import { getApiSession } from "@/server/api-session";
import { createProject, listOrganizationProjects } from "@/server/organizations";

type RouteContext = {
  params: Promise<{ organizationId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const session = await getApiSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  try {
    const { organizationId } = await context.params;
    const projects = await listOrganizationProjects(session.user.id, organizationId);
    return NextResponse.json({ projects });
  } catch (error) {
    if (error instanceof Error && error.message === "USER_NOT_IN_ORGANIZATION") {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }

    return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
  }
}

export async function POST(request: Request, context: RouteContext) {
  const session = await getApiSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  try {
    const { organizationId } = await context.params;
    const body = await request.json();
    const project = await createProject({
      organizationId,
      name: body.name,
      key: body.key,
      description: body.description,
      employeeIds: body.employeeIds,
      createdByUserId: session.user.id,
    });

    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && [
      "USER_NOT_IN_ORGANIZATION",
      "PROJECT_MEMBER_MANAGEMENT_REQUIRED",
      "PROJECT_EMPLOYEE_NOT_IN_ORGANIZATION",
    ].includes(error.message)) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }

    return NextResponse.json({ error: "INVALID_PROJECT" }, { status: 400 });
  }
}
