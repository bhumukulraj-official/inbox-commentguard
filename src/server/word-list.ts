import { entryKey, validateEntrySet } from "@/domain/word-entry";
import type { Actor } from "@/server/auth/actor";
import { authorize } from "@/server/auth/authorize";
import { recordAudit } from "@/server/audit";
import type { Db } from "@/server/db";
import { getEnv } from "@/server/env";
import { StaleVersionError, ValidationError } from "@/server/errors";
import { isUniqueViolation, runIdempotent } from "@/server/idempotency";
import { parsePage } from "@/server/pagination";
import { assertCurrentVersion } from "@/server/version-guard";

export interface SaveWordListInput {
  baseVersion: number | null;
  idempotencyKey: string;
  entries: unknown;
}

export interface SavedWordList {
  id: string;
  version: number;
  entryCount: number;
  activeCount: number;
}

const STALE_MESSAGE =
  "The word list changed since you loaded it. Refresh to see the latest version.";

const LIST_FIELDS = {
  id: true,
  version: true,
  status: true,
  createdAt: true,
  createdBy: true,
  entries: { select: { id: true, value: true, active: true } },
} as const;

function sortEntries<T extends { value: string }>(entries: T[]): T[] {
  return [...entries].sort((a, b) => entryKey(a.value).localeCompare(entryKey(b.value)));
}

// CG-F2: every save writes a new version and supersedes the previous one. Saving never
// classifies (CG-04, RECLASSIFY_ON_LIST_CHANGE=false).
export async function saveWordList(
  db: Db,
  actor: Actor,
  input: SaveWordListInput,
): Promise<SavedWordList> {
  authorize(actor, "wordlist.edit", { businessId: actor.businessId });
  const validated = validateEntrySet(input.entries, {
    maxEntries: getEnv().WORD_LIST_MAX_ENTRIES,
  });
  if (!validated.ok) {
    await recordAudit(db, {
      businessId: actor.businessId,
      actor: actor.label,
      action: "wordlist.save",
      resource: "wordlist",
      outcome: "failed",
      detail: { errorCount: validated.errors.length },
    });
    throw new ValidationError(
      validated.errors,
      "The word list was not saved. Nothing was changed.",
    );
  }

  const businessId = actor.businessId;
  const entries = validated.entries;
  try {
    const { result } = await runIdempotent(
      db,
      { businessId, actor: actor.label, route: "wordlist.save" },
      input.idempotencyKey,
      { baseVersion: input.baseVersion, entries },
      async (tx) => {
        const current = await tx.wordList.findFirst({
          where: { businessId, status: "active" },
          select: { id: true, version: true },
        });
        assertCurrentVersion(input.baseVersion, current?.version ?? null, STALE_MESSAGE);
        if (current) {
          const superseded = await tx.wordList.updateMany({
            where: { id: current.id, status: "active" },
            data: { status: "superseded" },
          });
          if (superseded.count !== 1) throw new StaleVersionError(STALE_MESSAGE);
        }

        const latest = await tx.wordList.aggregate({
          where: { businessId },
          _max: { version: true },
        });
        const version = (latest._max.version ?? 0) + 1;
        const list = await tx.wordList.create({
          data: {
            businessId,
            version,
            status: "active",
            createdBy: actor.label,
            entries: { create: entries.map((entry) => ({ ...entry, businessId })) },
          },
          select: { id: true },
        });
        const saved: SavedWordList = {
          id: list.id,
          version,
          entryCount: entries.length,
          activeCount: entries.filter((entry) => entry.active).length,
        };

        await recordAudit(tx, {
          businessId,
          actor: actor.label,
          action: "wordlist.save",
          resource: `wordlist:v${version}`,
          outcome: "success",
          detail: {
            version,
            previousVersion: current?.version ?? null,
            entryCount: saved.entryCount,
            activeCount: saved.activeCount,
          },
        });
        return { ...saved };
      },
    );
    return result;
  } catch (error) {
    // A concurrent first save from the same base hits the one-active-list or version index.
    if (isUniqueViolation(error)) throw new StaleVersionError(STALE_MESSAGE);
    throw error;
  }
}

function toView<T extends { entries: Array<{ value: string }> }>(list: T): T {
  return { ...list, entries: sortEntries(list.entries) };
}

export async function getActiveWordList(db: Db, actor: Actor) {
  authorize(actor, "wordlist.read", { businessId: actor.businessId });
  const list = await db.wordList.findFirst({
    where: { businessId: actor.businessId, status: "active" },
    select: LIST_FIELDS,
  });
  return list ? toView(list) : null;
}

export async function getWordListVersion(db: Db, actor: Actor, version: number) {
  authorize(actor, "wordlist.read", { businessId: actor.businessId });
  const list = await db.wordList.findUnique({
    where: { businessId_version: { businessId: actor.businessId, version } },
    select: LIST_FIELDS,
  });
  return list ? toView(list) : null;
}

export async function listWordListVersions(db: Db, actor: Actor, params: URLSearchParams) {
  authorize(actor, "wordlist.read", { businessId: actor.businessId });
  const { page, pageSize, skip, take } = parsePage(params, 20);
  const where = { businessId: actor.businessId };
  const [lists, total] = await Promise.all([
    db.wordList.findMany({
      where,
      select: {
        id: true,
        version: true,
        status: true,
        createdAt: true,
        createdBy: true,
        _count: { select: { entries: true } },
      },
      orderBy: { version: "desc" },
      skip,
      take,
    }),
    db.wordList.count({ where }),
  ]);
  const activeCounts = await db.wordEntry.groupBy({
    by: ["wordListId"],
    where: { wordListId: { in: lists.map((list) => list.id) }, active: true },
    _count: { _all: true },
  });
  const activeById = new Map(activeCounts.map((row) => [row.wordListId, row._count._all]));
  const items = lists.map(({ _count, ...list }) => ({
    ...list,
    entryCount: _count.entries,
    activeCount: activeById.get(list.id) ?? 0,
  }));
  return { items, total, page, pageSize };
}
