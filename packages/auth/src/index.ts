import { createDb } from "@exia/db";
import * as schema from "@exia/db/schema/auth";
import { env } from "@exia/env/server";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { organization } from "better-auth/plugins";
import { tanstackStartCookies } from "better-auth/tanstack-start";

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
        clientId: env.META_APP_ID,
        clientSecret: env.META_APP_SECRET,
        scopes: ["email", "public_profile"],
      },
    },
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    plugins: [
      tanstackStartCookies(),
      organization(),
    ],
  });
}
