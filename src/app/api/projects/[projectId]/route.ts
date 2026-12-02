import { NextResponse } from "next/server";
import { getApiSession } from "@/server/api-session";
import { prisma } from "@/lib/prisma";
import { getOrganizationMemberRole, canAccessOrganization } from "@/server/organizations";
import { updateProjectSubmission } from "@/server/approvals";

type RouteContext = {
  params: Promise<{ projectId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const session = await getApiSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const { projectId } = await context.params;
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      organizationId: true,
      name: true,
      key: true,
      description: true,
      status: true,
      approvalStatus: true,
      rejectionReason: true,
      rejectionPermanent: true,
      archivedAt: true,
      organization: {
        select: {
          name: true,
          members: {
            where: { status: "ACTIVE", role: "MEMBER" },
            select: { user: { select: { id: true, name: true, email: true } } },
          },
        },
      },
      members: { select: { userId: true } },
    },
  });
  if (!project || project.archivedAt) {
    return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  }
  if (!(await canAccessOrganization(session.user.id, project.organizationId))) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const role = await getOrganizationMemberRole(session.user.id, project.organizationId);
  const assignedIds = new Set(project.members.map((member) => member.userId));
  const employees = project.organization.members.map((member) => member.user);
  const assignedEmployees = employees.filter((employee) => assignedIds.has(employee.id));
  const availableEmployees = role === "OWNER" || role === "ADMIN"
    ? employees.filter((employee) => !assignedIds.has(employee.id))
    : [];
  const { organization, members: _members, ...projectDetails } = project;

  return NextResponse.json({
    project: { ...projectDetails, organization: { name: organization.name }, members: assignedEmployees },
    availableEmployees,
    canManage: role === "OWNER" || role === "ADMIN",
  });
}

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getApiSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  try {
    const { projectId } = await context.params;
    const project = await updateProjectSubmission(session.user.id, projectId, await request.json());
    return NextResponse.json({ project });
  } catch (error) {
    if (error instanceof Error && ["SUBMISSION_EDIT_DENIED", "SUBMISSION_NOT_EDITABLE"].includes(error.message)) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "SUBMISSION_PERMANENTLY_REJECTED") {
      return NextResponse.json({ error: "PERMANENTLY_REJECTED" }, { status: 409 });
    }
    if (error instanceof Error && error.message === "PROJECT_NOT_FOUND") {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }

    return NextResponse.json({ error: "INVALID_PROJECT" }, { status: 400 });
  }
}
