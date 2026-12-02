import { encode } from "next-auth/jwt";
import { NextResponse } from "next/server";
import { authorizeCredentials, credentialsSchema } from "@/server/auth";
import { getUserWorkspaceRole } from "@/server/organizations";

const mobileSessionMaxAge = 60 * 60 * 24 * 30;

export async function POST(request: Request) {
  const input = await request.json().catch(() => null);
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_CREDENTIALS" }, { status: 400 });
  }

  const user = await authorizeCredentials(parsed.data);
  if (!user) {
    return NextResponse.json({ error: "INVALID_CREDENTIALS" }, { status: 401 });
  }

  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET is required to create mobile sessions.");

  const token = await encode({
    secret,
    maxAge: mobileSessionMaxAge,
    token: {
      id: user.id,
      sub: user.id,
      email: user.email,
      name: user.name,
      organizationId: user.organizationId,
      organizationName: user.organizationName,
      organizationCode: user.organizationCode,
    },
  });

  return NextResponse.json({
    token,
    expiresAt: new Date(Date.now() + mobileSessionMaxAge * 1000).toISOString(),
    user: {
      ...user,
      role: await getUserWorkspaceRole(user.id),
    },
  });
}
