import { z } from "zod";
import { getDb } from "@/server/db";
import { parseBody, protectedRoute } from "@/server/http";
import { importSeedFromFile } from "@/server/seed-import";

const seedRequestSchema = z.strictObject({ businessId: z.string().optional() });

export const POST = protectedRoute(
  "seed.import",
  async ({ actor, body }) => {
    parseBody(seedRequestSchema, body);
    return importSeedFromFile(getDb(), actor);
  },
  { mutation: true },
);
