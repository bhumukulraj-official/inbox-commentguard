import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findMatches } from "@/domain/matcher";
import { moderatorActor } from "@/server/auth/actor";
import { classifyComments } from "@/server/classify";
import { getDb } from "@/server/db";
import { setLogSink } from "@/server/log";
import { createBusiness, createComment, createWordList, resetDatabase } from "../helpers";

let logLines: string[] = [];
let restoreSink: ReturnType<typeof setLogSink> | null = null;

beforeEach(async () => {
  await resetDatabase();
  logLines = [];
  restoreSink = setLogSink((line) => logLines.push(line));
});

afterEach(() => {
  if (restoreSink) setLogSink(restoreSink);
});

describe("classification failure log line (§S1 logging, request ID on every line)", () => {
  it("carries the request ID and comment ID and no comment text (CG-F3-F)", async () => {
    const business = await createBusiness();
    const actor = moderatorActor(randomUUID(), business.id);
    await createWordList(business.id, ["scam"]);
    const broken = await createComment(business.id, { text: "trigger failure scam secret words" });
    const failingMatcher: typeof findMatches = (text, entries) => {
      if (text.startsWith("trigger failure")) throw new Error("synthetic matcher failure");
      return findMatches(text, entries);
    };

    const result = await classifyComments(
      getDb(),
      actor,
      { rerun: false, requestId: "req-classify-60" },
      { matcher: failingMatcher },
    );

    expect(result.failedCommentIds).toEqual([broken.id]);
    const lines = logLines.map((line) => JSON.parse(line) as Record<string, unknown>);
    const failure = lines.find((line) => line.message === "classification failed for one comment");
    expect(failure).toMatchObject({ requestId: "req-classify-60", commentId: broken.id });
    expect(logLines.join("\n")).not.toContain("secret words");
  });
});
