import { type NextRequest, NextResponse } from "next/server";
import { attachSessionCookie } from "@/lib/auth";
import { loginUserWithStore, type UserStore } from "@/lib/auth-service";
import { prismaUserStore } from "@/lib/prisma-user-store";

export async function handleLogin(
  request: NextRequest,
  store: UserStore = prismaUserStore
): Promise<NextResponse> {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const result = await loginUserWithStore(body, store);

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    const response = NextResponse.json({ user: result.user }, { status: 200 });
    await attachSessionCookie(response, {
      userId: result.user.id,
      username: result.user.username,
      email: result.user.email,
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return handleLogin(request);
}