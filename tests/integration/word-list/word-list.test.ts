import { beforeEach, describe, expect, it } from "vitest";
import { GET as wordListGet, POST as wordListPost } from "@/app/api/word-list/route";
import { moderatorActor, workerActor } from "@/server/auth/actor";
import { getDb } from "@/server/db";
import { ForbiddenError, StaleVersionError, ValidationError } from "@/server/errors";
import {
  getActiveWordList,
  getWordListVersion,
  listWordListVersions,
  saveWordList,
} from "@/server/word-list";
import { createBusiness, createComment, resetDatabase } from "../helpers";
import { apiRequest, createModerator, errorCode, readJson, signedIn } from "../auth-helpers";

const db = getDb();

beforeEach(resetDatabase);

let keyCounter = 0;
function key() {
  keyCounter += 1;
  return `test-key-${keyCounter.toString().padStart(4, "0")}`;
}

async function setup() {
  const business = await createBusiness();
  return { business, actor: moderatorActor("m1", business.id) };
}

describe("saveWordList service", () => {
  it("adds, edits and deactivates entries as new versions while old versions stay readable (CG-F2-P)", async () => {
    const { actor } = await setup();
    const v1 = await saveWordList(db, actor, {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [
        { value: "scam", active: true },
        { value: "spam", active: true },
      ],
    });
    expect(v1.version).toBe(1);

    const v2 = await saveWordList(db, actor, {
      baseVersion: 1,
      idempotencyKey: key(),
      entries: [
        { value: "scams", active: true },
        { value: "spam", active: false },
        { value: "free followers", active: true },
      ],
    });
    expect(v2.version).toBe(2);

    const active = await getActiveWordList(db, actor);
    expect(active?.version).toBe(2);
    expect(active?.entries.map(({ value, active: on }) => ({ value, active: on }))).toEqual([
      { value: "free followers", active: true },
      { value: "scams", active: true },
      { value: "spam", active: false },
    ]);

    const old = await getWordListVersion(db, actor, 1);
    expect(old?.status).toBe("superseded");
    expect(old?.entries.map((entry) => entry.value)).toEqual(["scam", "spam"]);

    const history = await listWordListVersions(db, actor, new URLSearchParams());
    expect(
      history.items.map((item) => [item.version, item.status, item.entryCount, item.activeCount]),
    ).toEqual([
      [2, "active", 3, 2],
      [1, "superseded", 2, 2],
    ]);
  });

  it("leaves the active version unchanged when a save is invalid (CG-F2-F)", async () => {
    const { actor } = await setup();
    await saveWordList(db, actor, {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [{ value: "scam", active: true }],
    });
    for (const entries of [
      [{ value: "   ", active: true }],
      [{ value: "x".repeat(101), active: true }],
      [
        { value: "scam", active: true },
        { value: " SCAM", active: true },
      ],
      Array.from({ length: 201 }, (_, index) => ({ value: `w${index}`, active: true })),
    ]) {
      await expect(
        saveWordList(db, actor, { baseVersion: 1, idempotencyKey: key(), entries }),
      ).rejects.toThrow(ValidationError);
    }
    expect(await db.wordList.count()).toBe(1);
    expect((await getActiveWordList(db, actor))?.entries.map((entry) => entry.value)).toEqual([
      "scam",
    ]);
  });

  it("returns 409 for a stale base version and changes nothing (CG-F2-F)", async () => {
    const { actor } = await setup();
    await saveWordList(db, actor, {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [{ value: "scam", active: true }],
    });
    await saveWordList(db, actor, {
      baseVersion: 1,
      idempotencyKey: key(),
      entries: [{ value: "spam", active: true }],
    });
    await expect(
      saveWordList(db, actor, {
        baseVersion: 1,
        idempotencyKey: key(),
        entries: [{ value: "late", active: true }],
      }),
    ).rejects.toThrow(StaleVersionError);
    await expect(
      saveWordList(db, actor, {
        baseVersion: null,
        idempotencyKey: key(),
        entries: [{ value: "late", active: true }],
      }),
    ).rejects.toThrow(StaleVersionError);
    expect(await db.wordList.count()).toBe(2);
    expect((await getActiveWordList(db, actor))?.version).toBe(2);
  });

  it("lets only one of two concurrent saves from the same base succeed", async () => {
    const { actor } = await setup();
    await saveWordList(db, actor, {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [{ value: "scam", active: true }],
    });
    const results = await Promise.allSettled([
      saveWordList(db, actor, {
        baseVersion: 1,
        idempotencyKey: key(),
        entries: [{ value: "a", active: true }],
      }),
      saveWordList(db, actor, {
        baseVersion: 1,
        idempotencyKey: key(),
        entries: [{ value: "b", active: true }],
      }),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((result) => result.status === "rejected");
    expect(rejected && rejected.status === "rejected" && rejected.reason).toBeInstanceOf(
      StaleVersionError,
    );
    expect(await db.wordList.count({ where: { status: "active" } })).toBe(1);
  });

  it("creates one version when the same idempotency key is sent twice (CG-F2-P)", async () => {
    const { actor } = await setup();
    const input = {
      baseVersion: null,
      idempotencyKey: "double-submit-1",
      entries: [{ value: "scam", active: true }],
    };
    const first = await saveWordList(db, actor, input);
    const second = await saveWordList(db, actor, input);
    expect(second).toEqual(first);
    expect(await db.wordList.count()).toBe(1);
    expect(await db.auditEntry.count({ where: { action: "wordlist.save" } })).toBe(1);
  });

  it("denies the worker (CG-F2-F)", async () => {
    const { business } = await setup();
    await expect(
      saveWordList(db, workerActor(business.id), {
        baseVersion: null,
        idempotencyKey: key(),
        entries: [],
      }),
    ).rejects.toThrow(ForbiddenError);
    expect(await db.wordList.count()).toBe(0);
  });

  it("writes an audit entry with version and counts only", async () => {
    const { business, actor } = await setup();
    await saveWordList(db, actor, {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [
        { value: "synthetic-entry-one", active: true },
        { value: "synthetic-entry-two", active: false },
      ],
    });
    const entries = await db.auditEntry.findMany({ where: { action: "wordlist.save" } });
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      businessId: business.id,
      actor: "moderator:m1",
      outcome: "success",
      resource: "wordlist:v1",
      detail: { version: 1, previousVersion: null, entryCount: 2, activeCount: 1 },
    });
    expect(JSON.stringify(entries)).not.toContain("synthetic-entry");
  });

  it("does not create or change any classification when saved (CG-X-VR1)", async () => {
    const { business, actor } = await setup();
    const comment = await createComment(business.id, { text: "a scam comment" });
    await saveWordList(db, actor, {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [{ value: "scam", active: true }],
    });
    await saveWordList(db, actor, {
      baseVersion: 1,
      idempotencyKey: key(),
      entries: [{ value: "spam", active: true }],
    });
    expect(await db.classification.count()).toBe(0);
    expect((await db.comment.findUniqueOrThrow({ where: { id: comment.id } })).status).toBe(
      "received",
    );
  });

  it("keeps each business's lists separate", async () => {
    const brandA = await createBusiness("Brand A");
    const brandB = await createBusiness("Brand B");
    await saveWordList(db, moderatorActor("m1", brandA.id), {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [{ value: "scam", active: true }],
    });
    expect(await getActiveWordList(db, moderatorActor("m2", brandB.id))).toBeNull();
    const result = await saveWordList(db, moderatorActor("m2", brandB.id), {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [{ value: "spam", active: true }],
    });
    expect(result.version).toBe(1);
  });
});

describe("word-list route", () => {
  async function session(name = "Brand A") {
    const business = await createBusiness(name);
    const moderator = await createModerator(
      business.id,
      `${name.replace(/\W/g, "").toLowerCase()}@example.test`,
    );
    return { business, ...(await signedIn(moderator.id)) };
  }

  function save(token: string | undefined, csrf: string | undefined, body: unknown) {
    return wordListPost(apiRequest("/api/word-list", { method: "POST", token, csrf, body }));
  }

  it("saves and reads the active list through the API (CG-F2-P)", async () => {
    const { token, csrf } = await session();
    const response = await save(token, csrf, {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [{ value: "scam", active: true }],
    });
    expect(response.status).toBe(200);
    expect(await readJson(response)).toMatchObject({ version: 1, entryCount: 1, activeCount: 1 });
    const read = await wordListGet(apiRequest("/api/word-list", { token }));
    expect(await readJson(read)).toMatchObject({
      version: 1,
      entries: [{ value: "scam", active: true }],
    });
    const old = await wordListGet(apiRequest("/api/word-list?version=1", { token }));
    expect(old.status).toBe(200);
    expect((await wordListGet(apiRequest("/api/word-list?version=9", { token }))).status).toBe(404);
  });

  it("returns field errors with 422 for an invalid save (CG-F2-F)", async () => {
    const { token, csrf } = await session();
    const response = await save(token, csrf, {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [{ value: "", active: true }],
    });
    expect(response.status).toBe(422);
    const body = await readJson(response);
    expect((body.error as { details: Array<{ field: string }> }).details[0]?.field).toBe(
      "entries.0.value",
    );
  });

  it("returns 409 stale_version for an old base version (CG-F2-F)", async () => {
    const { token, csrf } = await session();
    await save(token, csrf, { baseVersion: null, idempotencyKey: key(), entries: [] });
    const response = await save(token, csrf, {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [],
    });
    expect(response.status).toBe(409);
    expect(errorCode(await readJson(response))).toBe("stale_version");
  });

  it("requires a well-formed idempotency key", async () => {
    const { token, csrf } = await session();
    const response = await save(token, csrf, {
      baseVersion: null,
      idempotencyKey: "x",
      entries: [],
    });
    expect(response.status).toBe(422);
  });

  it("denies anonymous reads and edits with 401 (CG-F2-F)", async () => {
    expect((await wordListGet(apiRequest("/api/word-list"))).status).toBe(401);
    expect(
      (await save(undefined, undefined, { baseVersion: null, idempotencyKey: key(), entries: [] }))
        .status,
    ).toBe(401);
  });

  it("denies another business's list with 403 (CG-F2-F)", async () => {
    const { token, csrf } = await session("Brand A");
    const other = await createBusiness("Brand B");
    expect(
      (await wordListGet(apiRequest(`/api/word-list?businessId=${other.id}`, { token }))).status,
    ).toBe(403);
    const response = await save(token, csrf, {
      businessId: other.id,
      baseVersion: null,
      idempotencyKey: key(),
      entries: [],
    });
    expect(response.status).toBe(403);
    expect(await db.wordList.count()).toBe(0);
  });
});
