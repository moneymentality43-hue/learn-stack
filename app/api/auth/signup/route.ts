import { type NextRequest, NextResponse } from "next/server";
import { attachSessionCookie } from "@/lib/auth";
import { registerUserWithStore, type UserStore } from "@/lib/auth-service";
import { prismaUserStore } from "@/lib/prisma-user-store";

export async function handleSignup(
  request: NextRequest,
  store: UserStore = prismaUserStore
): Promise<NextResponse> {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const result = await registerUserWithStore(body, store);

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status }
      );
    }

    const response = NextResponse.json({ user: result.user }, { status: 201 });
    await attachSessionCookie(response, {
      userId: result.user.id,
      username: result.user.username,
      email: result.user.email,
    });
    return response;
  } catch (err: unknown) {
    // Handle race-condition unique constraint violations safely without leaking stack traces
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: string }).code === "P2002"
    ) {
      return NextResponse.json(
        { error: "That username or email is already registered." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Unable to create account right now. Please try again." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return handleSignup(request);
}