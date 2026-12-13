import { hashPassword, verifyPassword } from "@/lib/auth";

export interface AuthUserRecord {
  id: string;
  username: string;
  email: string | null;
  passwordHash: string;
}

export interface PublicUser {
  id: string;
  username: string;
  email: string | null;
}

export interface UserStore {
  findByUsername(username: string): Promise<AuthUserRecord | null>;
  findByEmail(email: string): Promise<AuthUserRecord | null>;
  findByIdentifier(identifier: string): Promise<AuthUserRecord | null>;
  findById(id: string): Promise<AuthUserRecord | null>;
  createUser(data: {
    username: string;
    email: string | null;
    passwordHash: string;
  }): Promise<AuthUserRecord>;
}

export type AuthServiceResult =
  | { ok: true; status: number; user: PublicUser }
  | { ok: false; status: number; error: string };

const USERNAME_REGEX = /^[a-z0-9_.-]{3,30}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function toPublicUser(record: AuthUserRecord): PublicUser {
  return {
    id: record.id,
    username: record.username,
    email: record.email,
  };
}

export async function registerUserWithStore(
  input: {
    username?: unknown;
    email?: unknown;
    password?: unknown;
  },
  store: UserStore
): Promise<AuthServiceResult> {
  const rawUsername =
    typeof input.username === "string" ? input.username.trim().toLowerCase() : "";
  const rawEmail =
    typeof input.email === "string" && input.email.trim().length > 0
      ? input.email.trim().toLowerCase()
      : null;
  const rawPassword = typeof input.password === "string" ? input.password : "";

  if (!USERNAME_REGEX.test(rawUsername)) {
    return {
      ok: false,
      status: 400,
      error:
        "Username must be 3–30 characters using letters, numbers, dots, hyphens, or underscores.",
    };
  }

  if (rawEmail !== null && !EMAIL_REGEX.test(rawEmail)) {
    return {
      ok: false,
      status: 400,
      error: "Please enter a valid email address or leave email blank.",
    };
  }

  if (rawPassword.length < 8) {
    return {
      ok: false,
      status: 400,
      error: "Password must be at least 8 characters long.",
    };
  }

  const existingUsername = await store.findByUsername(rawUsername);
  if (existingUsername) {
    return {
      ok: false,
      status: 409,
      error: "That username is already taken. Try another one.",
    };
  }

  if (rawEmail !== null) {
    const existingEmail = await store.findByEmail(rawEmail);
    if (existingEmail) {
      return {
        ok: false,
        status: 409,
        error: "An account with that email already exists.",
      };
    }
  }

  const passwordHash = await hashPassword(rawPassword);
  const created = await store.createUser({
    username: rawUsername,
    email: rawEmail,
    passwordHash,
  });

  return {
    ok: true,
    status: 201,
    user: toPublicUser(created),
  };
}

export async function loginUserWithStore(
  input: {
    identifier?: unknown;
    password?: unknown;
  },
  store: UserStore
): Promise<AuthServiceResult> {
  const identifier =
    typeof input.identifier === "string"
      ? input.identifier.trim().toLowerCase()
      : "";
  const password = typeof input.password === "string" ? input.password : "";

  if (!identifier || !password) {
    return {
      ok: false,
      status: 400,
      error: "Please enter your email or username and password.",
    };
  }

  const user = await store.findByIdentifier(identifier);
  if (!user) {
    return {
      ok: false,
      status: 401,
      error: "Invalid username/email or password.",
    };
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    return {
      ok: false,
      status: 401,
      error: "Invalid username/email or password.",
    };
  }

  return {
    ok: true,
    status: 200,
    user: toPublicUser(user),
  };
}