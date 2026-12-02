import { getServerSession, type Session } from "next-auth";
import { decode } from "next-auth/jwt";
import { headers } from "next/headers";
import { authOptions } from "@/auth";

export async function getApiSession(): Promise<Session | null> {
  const session = await getServerSession(authOptions);
  if (session?.user?.id) return session;

  const authorization = (await headers()).get("authorization");
  if (!authorization?.startsWith("Bearer ")) return null;

  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET is required to validate mobile sessions.");

  let token;
  try {
    token = await decode({ token: authorization.slice("Bearer ".length), secret });
  } catch {
    return null;
  }
  if (!token || typeof token.id !== "string" || typeof token.exp !== "number" || token.exp * 1000 <= Date.now()) {
    return null;
  }

  return {
    user: {
      id: token.id,
      name: typeof token.name === "string" ? token.name : null,
      email: typeof token.email === "string" ? token.email : null,
      image: typeof token.picture === "string" ? token.picture : null,
      organizationId: typeof token.organizationId === "string" ? token.organizationId : undefined,
      organizationName: typeof token.organizationName === "string" ? token.organizationName : undefined,
      organizationCode: typeof token.organizationCode === "string" ? token.organizationCode : undefined,
    },
    expires: new Date(token.exp * 1000).toISOString(),
  };
}
