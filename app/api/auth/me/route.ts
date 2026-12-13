import { type NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  expireSessionCookie,
  verifySessionToken,
} from "@/lib/auth";
import { toPublicUser, type UserStore } from "@/lib/auth-service";
import { prismaUserStore } from "@/lib/prisma-user-store";

export async function handleMe(
  request: NextRequest,
  store: UserStore = prismaUserStore
): Promise<NextResponse> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  const session = await verifySessionToken(token);
  if (!session) {
    const res = NextResponse.json({ authenticated: false }, { status: 401 });
    expireSessionCookie(res);
    return res;
  }

  try {
    const dbUser = await store.findById(session.userId);
    if (!dbUser) {
      const res = NextResponse.json({ authenticated: false }, { status: 401 });
      expireSessionCookie(res);
      return res;
    }

    return NextResponse.json(
      { authenticated: true, user: toPublicUser(dbUser) },
      { status: 200 }
    );
  } catch {
    // Fallback to verified JWT claims if transient DB hiccup occurs
    return NextResponse.json(
      {
        authenticated: true,
        user: {
          id: session.userId,
          username: session.username,
          email: session.email ?? null,
        },
      },
      { status: 200 }
    );
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  return handleMe(request);
}