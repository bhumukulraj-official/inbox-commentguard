import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { parseArgs } from "node:util";
import { z } from "zod";
import { createDb } from "@/server/db";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, hashPassword } from "@/server/auth/password";

// Owner-run provisioning (GAP-01). The password is read without echo and is never printed or logged.

function readSecret(prompt: string): Promise<string> {
  const muted = new Writable({ write: (_chunk, _encoding, done) => done() });
  process.stderr.write(prompt);
  const reader = createInterface({
    input: process.stdin,
    output: muted,
    terminal: process.stdin.isTTY,
  });
  return new Promise((resolve) => {
    reader.once("line", (line) => {
      reader.close();
      process.stderr.write("\n");
      resolve(line);
    });
  });
}

async function main() {
  const { values } = parseArgs({
    options: {
      email: { type: "string" },
      "business-id": { type: "string" },
      "create-business": { type: "string" },
    },
  });
  const email = z.email().max(254).parse(values.email?.trim().toLowerCase());

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  const db = createDb(url);

  let businessId = values["business-id"];
  if (!businessId && values["create-business"]) {
    const name = z.string().trim().min(1).max(200).parse(values["create-business"]);
    businessId = (await db.business.create({ data: { name } })).id;
  }
  if (!businessId) {
    const businesses = await db.business.findMany({ select: { id: true }, take: 2 });
    if (businesses.length !== 1) {
      throw new Error(
        "Pass --business-id <uuid> or --create-business <name>: exactly one business is required.",
      );
    }
    businessId = businesses[0]?.id;
  }
  if (!businessId) throw new Error("No business selected.");

  const password = await readSecret("New moderator password: ");
  if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    throw new Error(`Password must be ${PASSWORD_MIN_LENGTH}-${PASSWORD_MAX_LENGTH} characters.`);
  }
  const passwordHash = await hashPassword(password);
  const moderator = await db.moderator.upsert({
    where: { email },
    update: { passwordHash },
    create: { email, passwordHash, businessId },
  });
  await db.session.deleteMany({ where: { moderatorId: moderator.id } });
  await db.auditEntry.create({
    data: {
      businessId: moderator.businessId,
      actor: "owner-script",
      action: "moderator.provision",
      resource: `moderator:${moderator.id}`,
      outcome: "success",
    },
  });
  console.log(`moderator ready: id ${moderator.id}, business ${moderator.businessId}`);
  await db.$disconnect();
}

main().catch((error: unknown) => {
  console.error(
    "create-moderator failed:",
    error instanceof Error ? error.message : "unknown error",
  );
  process.exit(1);
});
