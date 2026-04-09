import { createDb } from "@exia/db";
import * as schema from "@exia/db/schema/auth";
import { env } from "@exia/env/server";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { organization } from "better-auth/plugins";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { eq } from "drizzle-orm";

export function createAuth() {
  const db = createDb();

  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: schema,
    }),
    advanced: {
      database: {
        generateId: "uuid",
      },
    },
    trustedOrigins: [env.CORS_ORIGIN],
    emailAndPassword: {
      enabled: true,
    },
    socialProviders: {
      facebook: {
        clientId: env.FACEBOOK_CLIENT_ID,
        clientSecret: env.FACEBOOK_CLIENT_SECRET,
        scopes: ["email", "public_profile"],
      },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            const member = await db.query.member.findFirst({
              where: eq(schema.member.userId, session.userId),
            });
            return {
              data: {
                ...session,
                activeOrganizationId: member?.organizationId ?? null,
              },
            };
          },
        },
      },
      account: {
        create: {
          after: async (account) => {
            if (account.providerId !== "facebook") return;

            const existingMember = await db.query.member.findFirst({
              where: eq(schema.member.userId, account.userId),
            });
            if (existingMember) return;

            const userRecord = await db.query.user.findFirst({
              where: eq(schema.user.id, account.userId),
            });
            if (!userRecord) return;

            const slug = userRecord.name.toLowerCase().replace(/\s+/g, "-") + "-" + Date.now();

            const [org] = await db
              .insert(schema.organization)
              .values({ name: userRecord.name, slug })
              .returning();

            if (!org) return;

            await db.insert(schema.member).values({
              organizationId: org.id,
              userId: account.userId,
              role: "owner",
            });
          },
        },
      },
    },
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    plugins: [tanstackStartCookies(), organization()],
  });
}
