import "fake-indexeddb/auto";
import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import type { AuthUserRecord, UserStore } from "@/lib/auth-service";
import { SESSION_COOKIE_NAME } from "@/lib/auth";
import { handleSignup } from "@/app/api/auth/signup/route";
import { handleLogin } from "@/app/api/auth/login/route";
import { handleLogout } from "@/app/api/auth/logout/route";
import { handleMe } from "@/app/api/auth/me/route";
import { computeNextNavVisibility } from "@/lib/preferences";

function createMemoryUserStore(): UserStore {
  const users: AuthUserRecord[] = [];
  let seq = 1;

  return {
    async findByUsername(username) {
      return users.find((u) => u.username === username) ?? null;
    },
    async findByEmail(email) {
      return users.find((u) => u.email === email) ?? null;
    },
    async findByIdentifier(identifier) {
      return (
        users.find(
          (u) => u.username === identifier || u.email === identifier
        ) ?? null
      );
    },
    async findById(id) {
      return users.find((u) => u.id === id) ?? null;
    },
    async createUser(data) {
      const created: AuthUserRecord = {
        id: `00000000-0000-4000-8000-00000000000${seq++}`,
        username: data.username,
        email: data.email,
        passwordHash: data.passwordHash,
      };
      users.push(created);
      return created;
    },
  };
}

function extractSessionCookieValue(setCookieHeader: string | null): string {
  if (!setCookieHeader) return "";
  const match = setCookieHeader.match(
    new RegExp(`${SESSION_COOKIE_NAME}=([^;]+)`)
  );
  return match ? match : "";
}

describe("Milestone 2 — Auth API Routes & Validation (Plan 02 TEST-1)", () => {
  it("UC-1 & EC-1: normalizes username/email to lowercase, sets httpOnly cookie, and rejects duplicates with 409", async () => {
    const store = createMemoryUserStore();

    const signupReq = new NextRequest("http://localhost:3000/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({
        username: "  Jaideep_Dev  ",
        email: "  Jaideep@Example.COM ",
        password: "super-secret-password",
      }),
    });

    const signupRes = await handleSignup(signupReq, store);
    expect(signupRes.status).toBe(201);
    const body = (await signupRes.json()) as {
      user: { username: string; email: string };
    };
    expect(body.user.username).toBe("jaideep_dev");
    expect(body.user.email).toBe("jaideep@example.com");

    const cookieHeader = signupRes.headers.get("set-cookie");
    expect(cookieHeader).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(cookieHeader?.toLowerCase()).toContain("httponly");

    // EC-1: Duplicate case-insensitive username -> 409
    const dupUserReq = new NextRequest("http://localhost:3000/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({
        username: "JAIDEEP_DEV",
        password: "another-password-123",
      }),
    });
    const dupUserRes = await handleSignup(dupUserReq, store);
    expect(dupUserRes.status).toBe(409);

    // EC-1: Duplicate case-insensitive email -> 409
    const dupEmailReq = new NextRequest(
      "http://localhost:3000/api/auth/signup",
      {
        method: "POST",
        body: JSON.stringify({
          username: "second_user",
          email: "jaideep@example.com",
          password: "another-password-123",
        }),
      }
    );
    const dupEmailRes = await handleSignup(dupEmailReq, store);
    expect(dupEmailRes.status).toBe(409);
  });

  it("UC-1, UC-2 & EC-2: allows login via username OR email, rejects bad password, verifies /me, and clears cookie on logout", async () => {
    const store = createMemoryUserStore();

    await handleSignup(
      new NextRequest("http://localhost:3000/api/auth/signup", {
        method: "POST",
        body: JSON.stringify({
          username: "novel_reader",
          email: "reader@scroll.app",
          password: "valid-password-99",
        }),
      }),
      store
    );

    // Login via USERNAME
    const loginByUser = await handleLogin(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: "NOVEL_READER",
          password: "valid-password-99",
        }),
      }),
      store
    );
    expect(loginByUser.status).toBe(200);

    // Login via EMAIL
    const loginByEmail = await handleLogin(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: "Reader@Scroll.App",
          password: "valid-password-99",
        }),
      }),
      store
    );
    expect(loginByEmail.status).toBe(200);
    const token = extractSessionCookieValue(
      loginByEmail.headers.get("set-cookie")
    );
    expect(token.length).toBeGreaterThan(20);

    // Reject wrong password -> 401
    const badLogin = await handleLogin(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: "novel_reader",
          password: "wrong-password-00",
        }),
      }),
      store
    );
    expect(badLogin.status).toBe(401);

    // Verify /api/auth/me with valid cookie
    const meOk = await handleMe(
      new NextRequest("http://localhost:3000/api/auth/me", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
      }),
      store
    );
    expect(meOk.status).toBe(200);
    const meData = (await meOk.json()) as {
      authenticated: boolean;
      user: { username: string };
    };
    expect(meData.authenticated).toBe(true);
    expect(meData.user.username).toBe("novel_reader");

    // EC-2: Expired/invalid cookie on /api/auth/me -> 401
    const meInvalid = await handleMe(
      new NextRequest("http://localhost:3000/api/auth/me", {
        headers: { cookie: `${SESSION_COOKIE_NAME}=corrupted.jwt.token` },
      }),
      store
    );
    expect(meInvalid.status).toBe(401);

    // Logout clears session cookie (Max-Age=0)
    const logoutRes = await handleLogout();
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get("set-cookie")).toContain("Max-Age=0");
  });
});

describe("Milestone 2 — Bottom Navigation Scroll Auto-Hide (UC-3)", () => {
  it("hides bottom bar on downward scroll >12px past top zone and reveals on upward scroll", () => {
    // Near top (<=24px) always visible
    expect(
      computeNextNavVisibility({
        previousScrollY: 0,
        currentScrollY: 18,
        currentlyVisible: false,
      })
    ).toBe(true);

    // Scrolling down from 100 -> 130 hides bar
    expect(
      computeNextNavVisibility({
        previousScrollY: 100,
        currentScrollY: 130,
        currentlyVisible: true,
      })
    ).toBe(false);

    // Scrolling up slightly from 130 -> 118 reveals bar
    expect(
      computeNextNavVisibility({
        previousScrollY: 130,
        currentScrollY: 118,
        currentlyVisible: false,
      })
    ).toBe(true);
  });
});