import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getApiSession } from "@/server/api-session";
import { provisionOrganizationAccount } from "@/server/auth";
import { getOrganizationMemberRole } from "@/server/organizations";

export async function GET(request: Request) {
  const session = await getApiSession();
  if (!session?.user?.id) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const organizationId = new URL(request.url).searchParams.get("organizationId");
  if (!organizationId) return NextResponse.json({ error: "ORGANIZATION_REQUIRED" }, { status: 400 });

  const role = await getOrganizationMemberRole(session.user.id, organizationId);
  if (role !== "OWNER" && role !== "ADMIN") {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const members = await prisma.organizationMember.findMany({
    where: { organizationId, status: "ACTIVE" },
    orderBy: { joinedAt: "asc" },
    select: {
      id: true,
      role: true,
      joinedAt: true,
      user: { select: { id: true, name: true, email: true } },
    },
  });
  return NextResponse.json({ members });
}

export async function POST(request: Request) {
  const session = await getApiSession();
  if (!session?.user?.id) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  try {
    const account = await provisionOrganizationAccount(session.user.id, await request.json());
    return NextResponse.json({ account }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "ORGANIZATION_ADMIN_REQUIRED") {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }
    if (error instanceof Error && error.message === "EMAIL_ALREADY_REGISTERED") {
      return NextResponse.json({ error: "EMAIL_ALREADY_REGISTERED" }, { status: 409 });
    }
    return NextResponse.json({ error: "INVALID_ACCOUNT" }, { status: 400 });
  }
}