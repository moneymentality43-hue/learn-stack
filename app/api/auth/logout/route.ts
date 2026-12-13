import { NextResponse } from "next/server";
import { expireSessionCookie } from "@/lib/auth";

export async function handleLogout(): Promise<NextResponse> {
  const response = NextResponse.json({ ok: true }, { status: 200 });
  expireSessionCookie(response);
  return response;
}

export async function POST(): Promise<NextResponse> {
  return handleLogout();
}