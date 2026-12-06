import { describe, expect, it } from "vitest";
import { describeActor, describeDetail, describeResource, shortId } from "@/app/format";

const VIEWER = "moderator:6b5c7865-0e32-4e29-8e26-e7e280989d89";
const OTHER = "moderator:11111111-2222-4333-8444-555555555555";

describe("shortId", () => {
  it("shortens a UUID to its first eight characters", () => {
    expect(shortId("753f0f3d-58f5-4ead-87f5-67075860ca37")).toBe("753f0f3d");
  });

  it("leaves anything that is not a UUID unchanged", () => {
    expect(shortId("v1")).toBe("v1");
    expect(shortId("seed-fixture")).toBe("seed-fixture");
  });
});

describe("describeActor", () => {
  it("names the signed-in moderator as you, keeping the moderator prefix", () => {
    expect(describeActor(VIEWER, VIEWER)).toBe("moderator: you");
  });

  it("shows another moderator by short ID", () => {
    expect(describeActor(OTHER, VIEWER)).toBe("moderator: 11111111");
  });

  it("names the in-app and script actors in words", () => {
    expect(describeActor("worker", VIEWER)).toBe("classification service");
    expect(describeActor("anonymous", VIEWER)).toBe("anonymous visitor");
    expect(describeActor("owner-script", VIEWER)).toBe("owner script");
  });

  it("falls back to the stored value for an unknown actor", () => {
    expect(describeActor("something-new", VIEWER)).toBe("something-new");
  });
});

describe("describeResource", () => {
  it("names comments, word-list versions and fixtures", () => {
    expect(describeResource("comment:753f0f3d-58f5-4ead-87f5-67075860ca37", VIEWER)).toBe(
      "Comment 753f0f3d",
    );
    expect(describeResource("wordlist:v3", VIEWER)).toBe("Word list version 3");
    expect(describeResource("wordlist", VIEWER)).toBe("Word list");
    expect(describeResource("fixture:seed-v1", VIEWER)).toBe("Fixture seed-v1");
  });

  it("describes a moderator resource the same way as an actor", () => {
    expect(describeResource(VIEWER, VIEWER)).toBe("moderator: you");
  });

  it("falls back to the stored value for an unknown kind", () => {
    expect(describeResource("route:/api/x", VIEWER)).toBe("route:/api/x");
  });
});

describe("describeDetail", () => {
  it("turns keys into words and shortens IDs, booleans and status codes", () => {
    expect(
      describeDetail({
        requestId: "c59b9db8-2b1b-4b67-b870-f33723a6731e",
        reasonGiven: true,
        status: "hidden_or_allowed",
        matchCount: 2,
      }),
    ).toEqual([
      { key: "request ID", value: "c59b9db8" },
      { key: "reason given", value: "yes" },
      { key: "status", value: "hidden or allowed" },
      { key: "match count", value: "2" },
    ]);
  });

  it("returns nothing for a missing detail", () => {
    expect(describeDetail(null)).toEqual([]);
  });
});
