import { type NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import type { SyncOutboxItem } from "@/lib/db";
import { prismaSyncStore, type SyncStore } from "@/lib/prisma-sync-store";

async function authenticateRequest(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function handleSyncPull(
  request: NextRequest,
  store: SyncStore = prismaSyncStore
): Promise<NextResponse> {
  const session = await authenticateRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const since = request.nextUrl.searchParams.get("since");
    const delta = await store.pullDelta(session.userId, since);
    return NextResponse.json(delta, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Failed to pull cloud sync delta." },
      { status: 500 }
    );
  }
}

export async function handleSyncPush(
  request: NextRequest,
  store: SyncStore = prismaSyncStore
): Promise<NextResponse> {
  const session = await authenticateRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      mutations?: unknown;
    };
    const mutations = Array.isArray(body.mutations)
      ? (body.mutations as SyncOutboxItem[])
      : [];

    if (mutations.length > 0) {
      await store.applyMutations(session.userId, mutations);
    }

    return NextResponse.json(
      { ok: true, applied: mutations.length, serverTime: new Date().toISOString() },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to push mutations to cloud." },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  return handleSyncPull(request);
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return handleSyncPush(request);
}