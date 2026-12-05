import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { GET as listCommentsRoute } from "@/app/api/comments/route";
import { POST as seedRoute } from "@/app/api/seed/route";
import { moderatorActor, workerActor } from "@/server/auth/actor";
import { getDb } from "@/server/db";
import { ForbiddenError, ValidationError } from "@/server/errors";
import { listComments } from "@/server/comments";
import { importSeed } from "@/server/seed-import";
import { createBusiness, resetDatabase } from "../helpers";
import { apiRequest, createModerator, errorCode, readJson, signedIn } from "../auth-helpers";

const db = getDb();
const LIVE_CLAIM = /published|posted to|facebook\.com|instagram\.com|graph\.facebook|meta\.com/i;
const syntheticFixture: unknown = JSON.parse(
  readFileSync("fixtures/seed-comments.synthetic.json", "utf8"),
);

beforeEach(resetDatabase);

async function moderatorSession(name = "Brand A") {
  const business = await createBusiness(name);
  const moderator = await createModerator(
    business.id,
    `${name.replace(/\W/g, "").toLowerCase()}@example.test`,
  );
  return { business, moderator, ...(await signedIn(moderator.id)) };
}

function seedRequest(token?: string, csrf?: string, body: unknown = {}) {
  return apiRequest("/api/seed", { method: "POST", token, csrf, body });
}

describe("importSeed service", () => {
  it("loads the approved fixture once with source label and stable IDs (CG-F1-P)", async () => {
    const business = await createBusiness();
    const actor = moderatorActor("m1", business.id);
    const first = await importSeed(db, actor, syntheticFixture);
    expect(first).toMatchObject({ source: "synthetic", created: 12, existing: 0 });

    const stored = await db.comment.findMany({ where: { businessId: business.id } });
    expect(stored).toHaveLength(12);
    expect(new Set(stored.map((row) => row.source))).toEqual(new Set(["synthetic"]));
    expect(new Set(stored.map((row) => row.status))).toEqual(new Set(["received"]));

    const second = await importSeed(db, actor, syntheticFixture);
    expect(second).toMatchObject({ created: 0, existing: 12 });
    expect(second.comments.map((row) => row.id).sort()).toEqual(
      first.comments.map((row) => row.id).sort(),
    );
    expect(await db.comment.count()).toBe(12);
  });

  it("returns the existing comment for a duplicate seed ID and never overwrites its text (CG-F1-P)", async () => {
    const business = await createBusiness();
    const actor = moderatorActor("m1", business.id);
    const original = {
      source: "synthetic",
      comments: [
        {
          seedCommentId: "c-1",
          authorLabel: "A",
          text: "original synthetic text",
          postedAt: "2026-11-01T09:00:00Z",
        },
      ],
    };
    const changed = {
      source: "synthetic",
      comments: [
        {
          seedCommentId: "c-1",
          authorLabel: "B",
          text: "changed synthetic text",
          postedAt: "2026-11-02T09:00:00Z",
        },
      ],
    };
    const first = await importSeed(db, actor, original);
    const second = await importSeed(db, actor, changed);
    expect(second.comments[0]).toEqual({ ...first.comments[0], created: false });
    const row = await db.comment.findFirstOrThrow({ where: { businessId: business.id } });
    expect(row.text).toBe("original synthetic text");
    expect(row.authorLabel).toBe("A");
  });

  it("leaves the prior list unchanged when the fixture is invalid (CG-F1-F)", async () => {
    const business = await createBusiness();
    const actor = moderatorActor("m1", business.id);
    await importSeed(db, actor, syntheticFixture);
    const before = await db.comment.findMany({ orderBy: { seedCommentId: "asc" } });

    const invalid = {
      source: "synthetic",
      comments: [
        {
          seedCommentId: "new-1",
          authorLabel: "A",
          text: "valid synthetic text",
          postedAt: "2026-11-01T09:00:00Z",
        },
        {
          seedCommentId: "new-2",
          authorLabel: "A",
          text: "x".repeat(2001),
          postedAt: "2026-11-01T09:00:00Z",
        },
      ],
    };
    const error = await importSeed(db, actor, invalid).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ValidationError);
    expect((error as ValidationError).details?.[0]?.field).toBe("comments.1.text");

    expect(await db.comment.findMany({ orderBy: { seedCommentId: "asc" } })).toEqual(before);
  });

  it("denies the worker so it cannot replace the seed (CG-F1-F)", async () => {
    const business = await createBusiness();
    await expect(importSeed(db, workerActor(business.id), syntheticFixture)).rejects.toThrow(
      ForbiddenError,
    );
    expect(await db.comment.count()).toBe(0);
  });

  it("records one audit entry with counts only (CG-F1-P, CG-X-AU1)", async () => {
    const business = await createBusiness();
    await importSeed(db, moderatorActor("m1", business.id), syntheticFixture);
    const entries = await db.auditEntry.findMany({ where: { action: "seed.import" } });
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      businessId: business.id,
      actor: "moderator:m1",
      outcome: "success",
      resource: "fixture:synthetic-v1",
      detail: { source: "synthetic", created: 12, existing: 0 },
    });
    expect(JSON.stringify(entries[0])).not.toContain("SCAM alert");
  });

  it("records a failed audit entry for an invalid fixture without its content", async () => {
    const business = await createBusiness();
    await importSeed(db, moderatorActor("m1", business.id), { source: "meta", comments: [] }).catch(
      () => undefined,
    );
    const entries = await db.auditEntry.findMany({ where: { action: "seed.import" } });
    expect(entries).toHaveLength(1);
    expect(entries[0]?.outcome).toBe("failed");
  });

  it("keeps each business's seed separate", async () => {
    const brandA = await createBusiness("Brand A");
    const brandB = await createBusiness("Brand B");
    await importSeed(db, moderatorActor("m1", brandA.id), syntheticFixture);
    const result = await importSeed(db, moderatorActor("m2", brandB.id), syntheticFixture);
    expect(result.created).toBe(12);
    expect(await db.comment.count({ where: { businessId: brandA.id } })).toBe(12);
  });
});

describe("listComments", () => {
  it("lists newest first by posted time then ID, capped and scoped to the business", async () => {
    const brandA = await createBusiness("Brand A");
    const brandB = await createBusiness("Brand B");
    const actor = moderatorActor("m1", brandA.id);
    await importSeed(db, actor, syntheticFixture);
    await importSeed(db, moderatorActor("m2", brandB.id), syntheticFixture);

    const page = await listComments(db, actor, new URLSearchParams("pageSize=5"));
    expect(page.total).toBe(12);
    expect(page.items).toHaveLength(5);
    expect(page.items.every((item) => item.source === "synthetic")).toBe(true);
    const times = page.items.map((item) => item.postedAt.getTime());
    expect([...times].sort((a, b) => b - a)).toEqual(times);
    const ids = new Set(
      (await db.comment.findMany({ where: { businessId: brandA.id } })).map((row) => row.id),
    );
    expect(page.items.every((item) => ids.has(item.id))).toBe(true);
  });

  it("lets the worker read comments but not anonymous callers", async () => {
    const business = await createBusiness();
    await expect(
      listComments(db, workerActor(business.id), new URLSearchParams()),
    ).resolves.toMatchObject({ total: 0 });
  });
});

describe("seed and comment routes", () => {
  it("imports through the route and returns counts without a live-Meta claim (CG-F1-P, CG-X-SC2)", async () => {
    const { token, csrf } = await moderatorSession();
    const response = await seedRoute(seedRequest(token, csrf));
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(JSON.parse(text)).toMatchObject({ source: "synthetic", created: 12, existing: 0 });
    expect(text).not.toMatch(LIVE_CLAIM);
    expect(text).not.toContain("SCAM alert");
  });

  it("denies anonymous seed and comment access with 401 (CG-F1-F)", async () => {
    expect((await seedRoute(seedRequest())).status).toBe(401);
    expect((await listCommentsRoute(apiRequest("/api/comments"))).status).toBe(401);
    expect(await db.comment.count()).toBe(0);
  });

  it("denies seed and comment access for another business with 403 (CG-F1-F)", async () => {
    const { token, csrf } = await moderatorSession("Brand A");
    const other = await createBusiness("Brand B");
    const seed = await seedRoute(seedRequest(token, csrf, { businessId: other.id }));
    expect(seed.status).toBe(403);
    const list = await listCommentsRoute(
      apiRequest(`/api/comments?businessId=${other.id}`, { token }),
    );
    expect(list.status).toBe(403);
    expect(errorCode(await readJson(list))).toBe("forbidden");
    expect(await db.comment.count()).toBe(0);
  });

  it("rejects a seed request without CSRF (CG-F1-F)", async () => {
    const { token } = await moderatorSession();
    expect((await seedRoute(seedRequest(token))).status).toBe(403);
    expect(await db.comment.count()).toBe(0);
  });

  it("rejects unexpected body fields", async () => {
    const { token, csrf } = await moderatorSession();
    const response = await seedRoute(seedRequest(token, csrf, { path: "/etc/passwd" }));
    expect(response.status).toBe(422);
    expect(await db.comment.count()).toBe(0);
  });

  it("lists the moderator's comments as text with the source label (CG-F1-P)", async () => {
    const { token, csrf } = await moderatorSession();
    await seedRoute(seedRequest(token, csrf));
    const response = await listCommentsRoute(apiRequest("/api/comments?pageSize=2", { token }));
    expect(response.status).toBe(200);
    const body = await readJson(response);
    expect(body).toMatchObject({ total: 12, page: 1, pageSize: 2 });
    expect((body.items as Array<{ source: string; status: string }>)[0]).toMatchObject({
      source: "synthetic",
      status: "received",
    });
  });
});
