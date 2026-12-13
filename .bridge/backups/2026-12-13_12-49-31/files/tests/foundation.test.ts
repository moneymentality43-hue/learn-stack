import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { SignJWT } from "jose";
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  getJwtSecretKey,
} from "@/lib/auth";
import { db, recomputePathUnlocks, type LocalConceptNode } from "@/lib/db";
import { normalizeDatabaseUrlForPooler } from "@/lib/prisma";

describe("Milestone 1 — Custom JWT & Password Security (lib/auth.ts)", () => {
  it("UC-2: hashes passwords securely and verifies matching vs non-matching inputs", async () => {
    const hash = await hashPassword("correct-horse-battery");
    expect(hash).not.toBe("correct-horse-battery");
    expect(await verifyPassword("correct-horse-battery", hash)).toBe(true);
    expect(await verifyPassword("wrong-password", hash)).toBe(false);
  });

  it("UC-2: signs and verifies a valid 30-day session token with username and optional email", async () => {
    const token = await signSessionToken({
      userId: "550e8400-e29b-41d4-a716-446655440000",
      username: "jaideep",
      email: "jaideep@example.com",
    });

    const verified = await verifySessionToken(token);
    expect(verified).toEqual({
      userId: "550e8400-e29b-41d4-a716-446655440000",
      username: "jaideep",
      email: "jaideep@example.com",
    });
  });

  it("EC-2: returns null cleanly for malformed, tampered, or expired JWT tokens", async () => {
    expect(await verifySessionToken("")).toBeNull();
    expect(await verifySessionToken("not.a.valid.jwt")).toBeNull();

    const validToken = await signSessionToken({
      userId: "user-1",
      username: "reader1",
    });
    const tampered = validToken.slice(0, -4) + "xxxx";
    expect(await verifySessionToken(tampered)).toBeNull();

    const expiredToken = await new SignJWT({
      userId: "user-1",
      username: "reader1",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(getJwtSecretKey());

    expect(await verifySessionToken(expiredToken)).toBeNull();
  });

  it("Supabase Pooler Safety: appends pgbouncer=true&statement_cache_size=0 for pooler.supabase.com URLs", () => {
    const pooled = normalizeDatabaseUrlForPooler(
      "postgresql://postgres.ref:pass@aws-0-ap-south-1.pooler.supabase.com:5432/postgres"
    );
    expect(pooled).toContain("pgbouncer=true");
    expect(pooled).toContain("statement_cache_size=0");

    const local = normalizeDatabaseUrlForPooler(
      "postgresql://postgres:pass@localhost:5432/postgres"
    );
    expect(local).not.toContain("pgbouncer=true");
  });
});

describe("Milestone 1 & 7 — Dexie Store Indexes & DAG Unlocking (lib/db.ts)", () => {
  beforeEach(async () => {
    await db.paths.clear();
    await db.conceptNodes.clear();
    await db.episodes.clear();
    await db.questionResponses.clear();
    await db.likedItems.clear();
    await db.settings.clear();
  });

  it("UC-3: unlocks root nodes immediately and diamond child nodes only after ALL prerequisites finish", async () => {
    const now = new Date().toISOString();
    const nodes: LocalConceptNode[] = [
      {
        id: "uuid-1",
        nodeKey: "ep_01",
        userId: "u1",
        pathId: "path-ml",
        microTitle: "Vectors & Dot Products",
        coreConcept: "Geometric intuition of dot products",
        intrigueQuestion: "Why can two arrows multiply into a single number?",
        prerequisites: [],
        status: "locked",
        hasContent: false,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "uuid-2",
        nodeKey: "ep_02",
        userId: "u1",
        pathId: "path-ml",
        microTitle: "Softmax Probabilities",
        coreConcept: "Turning raw scores into probabilities",
        intrigueQuestion:
          "How do raw numbers compete so winners take nearly all?",
        prerequisites: [],
        status: "locked",
        hasContent: false,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "uuid-3",
        nodeKey: "ep_03",
        userId: "u1",
        pathId: "path-ml",
        microTitle: "Self-Attention Mechanism",
        coreConcept: "Scaled dot-product attention",
        intrigueQuestion:
          "How does a word know which earlier words matter most?",
        prerequisites: ["ep_01", "ep_02"],
        status: "locked",
        hasContent: false,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
    ];

    await db.conceptNodes.bulkAdd(nodes);

    const byUser = await db.conceptNodes.where("userId").equals("u1").toArray();
    expect(byUser).toHaveLength(3);

    const pass1 = await recomputePathUnlocks("path-ml");
    expect(pass1.map((n) => n.nodeKey).sort()).toEqual(["ep_01", "ep_02"]);
    expect((await db.conceptNodes.get("uuid-3"))?.status).toBe("locked");

    await db.conceptNodes.update("uuid-1", { status: "completed" });
    const pass2 = await recomputePathUnlocks("path-ml");
    expect(pass2).toHaveLength(0);
    expect((await db.conceptNodes.get("uuid-3"))?.status).toBe("locked");

    await db.conceptNodes.update("uuid-2", { status: "skipped" });
    const pass3 = await recomputePathUnlocks("path-ml");
    expect(pass3.map((n) => n.nodeKey)).toEqual(["ep_03"]);
    expect((await db.conceptNodes.get("uuid-3"))?.status).toBe("unlocked");
  });

  it("EC-1: allows identical nodeKey ('ep_01') across two different Paths without collision", async () => {
    const now = new Date().toISOString();
    await db.conceptNodes.bulkAdd([
      {
        id: "pathA-n1",
        nodeKey: "ep_01",
        userId: "u1",
        pathId: "path-A",
        microTitle: "Path A Intro",
        coreConcept: "Intro A",
        intrigueQuestion: "Hook A?",
        prerequisites: [],
        status: "completed",
        hasContent: true,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
      {
        id: "pathB-n1",
        nodeKey: "ep_01",
        userId: "u1",
        pathId: "path-B",
        microTitle: "Path B Intro",
        coreConcept: "Intro B",
        intrigueQuestion: "Hook B?",
        prerequisites: [],
        status: "locked",
        hasContent: false,
        lastParagraphIndex: 0,
        updatedAt: now,
      },
    ]);

    const allNodes = await db.conceptNodes.toArray();
    expect(allNodes).toHaveLength(2);

    const unlockedB = await recomputePathUnlocks("path-B");
    expect(unlockedB).toHaveLength(1);
    expect(unlockedB.at(0)?.id).toBe("pathB-n1");
  });
});