# MVP Main Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build signup/login with organization, 5-step onboarding wizard with WhatsApp + Instagram OAuth connection, historical message ingestion, and a placeholder dashboard proving end-to-end connectivity.

**Architecture:** TanStack Start fullstack app on Cloudflare Workers. Better-Auth handles user auth + organization. Custom Meta OAuth flow connects WhatsApp/Instagram channels. oRPC routers handle all API calls. Drizzle ORM on Neon Postgres for persistence. Env vars are Cloudflare Worker bindings (accessed via `cloudflare:workers` module, not `process.env`).

**Tech Stack:** TanStack Start, Better-Auth (organization plugin), oRPC, Drizzle ORM, Neon Postgres, Cloudflare Workers, Meta Graph API v21.0

**Spec:** `docs/superpowers/specs/2026-04-06-mvp-main-flow-design.md`

---

## File Structure

### New files

```
packages/db/src/schema/columns.helpers.ts     — shared timestamps helper
packages/db/src/schema/organization.ts         — organization_setting, service_category tables
packages/db/src/schema/channel.ts              — channel table
packages/db/src/schema/onboarding.ts           — onboarding_state table
packages/db/src/schema/conversation.ts         — conversation, message tables
packages/api/src/routers/onboarding.ts         — onboarding oRPC router
packages/api/src/routers/channels.ts           — channels oRPC router
packages/api/src/routers/dashboard.ts          — dashboard oRPC router
packages/api/src/lib/meta-oauth.ts             — Meta OAuth URL builder + token exchange
packages/api/src/lib/meta-import.ts            — Historical message import logic
apps/web/src/routes/onboarding.tsx             — Onboarding wizard route
apps/web/src/routes/api/meta/callback.ts       — Meta OAuth callback handler
apps/web/src/routes/api/meta/webhook.ts        — Meta webhook endpoint
apps/web/src/components/onboarding/step-connect-channels.tsx
apps/web/src/components/onboarding/step-business-details.tsx
apps/web/src/components/onboarding/step-deal-values.tsx
apps/web/src/components/onboarding/step-response-time.tsx
apps/web/src/components/onboarding/step-all-set.tsx
apps/web/src/components/onboarding/onboarding-wizard.tsx
```

### Modified files

```
packages/db/src/schema/index.ts                — re-export new schema modules
packages/auth/src/index.ts                     — add organization plugin + Facebook social provider
packages/api/src/routers/index.ts              — register new routers
packages/api/src/context.ts                    — pass db to context
packages/infra/alchemy.run.ts                  — add META_APP_ID, META_APP_SECRET, META_WEBHOOK_VERIFY_TOKEN bindings
apps/web/src/lib/auth-client.ts                — add organization client plugin
apps/web/src/components/sign-up-form.tsx        — add Business Name field, create org on signup
apps/web/src/routes/login.tsx                  — add redirect logic for authenticated users
apps/web/src/routes/dashboard.tsx              — replace with placeholder dashboard
apps/web/src/routes/__root.tsx                 — adjust layout for onboarding route
```

---

## Task 1: Shared Timestamps Helper

**Files:**
- Create: `packages/db/src/schema/columns.helpers.ts`

- [ ] **Step 1: Create the timestamps helper**

```typescript
// packages/db/src/schema/columns.helpers.ts
import { timestamp } from "drizzle-orm/pg-core";

export const timestamps = {
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
};
```

- [ ] **Step 2: Verify the file compiles**

Run: `cd /Users/vrabota/dev/exia && pnpm check-types`
Expected: No errors in `packages/db`

- [ ] **Step 3: Commit**

```bash
git add packages/db/src/schema/columns.helpers.ts
git commit -m "feat(db): add shared timestamps column helper"
```

---

## Task 2: Organization & Onboarding Schema

**Files:**
- Create: `packages/db/src/schema/organization.ts`
- Create: `packages/db/src/schema/onboarding.ts`
- Modify: `packages/db/src/schema/index.ts`

- [ ] **Step 1: Create organization schema**

```typescript
// packages/db/src/schema/organization.ts
import { integer, pgTable, text, uuid, index } from "drizzle-orm/pg-core";
import { timestamps } from "./columns.helpers";

export const organizationSetting = pgTable(
  "organization_setting",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: text("org_id").notNull().unique(),
    industry: text("industry"),
    teamSize: text("team_size"),
    avgTransactionValue: integer("avg_transaction_value"),
    slaOnTimeMinutes: integer("sla_on_time_minutes").default(5).notNull(),
    slaTooSlowMinutes: integer("sla_too_slow_minutes").default(30).notNull(),
    ...timestamps,
  },
  (table) => [
    index("organization_setting_org_id_idx").on(table.orgId),
  ],
);

export const serviceCategory = pgTable(
  "service_category",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: text("org_id").notNull(),
    name: text("name").notNull(),
    value: integer("value").notNull(),
    ...timestamps,
  },
  (table) => [
    index("service_category_org_id_idx").on(table.orgId),
  ],
);
```

Note: `orgId` is `text` (not `uuid`) because Better-Auth organization tables use text IDs by default. We reference the Better-Auth org by its text ID.

- [ ] **Step 2: Create onboarding schema**

```typescript
// packages/db/src/schema/onboarding.ts
import { boolean, integer, pgTable, text, uuid, index } from "drizzle-orm/pg-core";
import { timestamps } from "./columns.helpers";

export const onboardingState = pgTable(
  "onboarding_state",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: text("org_id").notNull().unique(),
    currentStep: integer("current_step").default(1).notNull(),
    completed: boolean("completed").default(false).notNull(),
    importStatus: text("import_status").default("pending").notNull(),
    messagesImported: integer("messages_imported").default(0).notNull(),
    ...timestamps,
  },
  (table) => [
    index("onboarding_state_org_id_idx").on(table.orgId),
  ],
);
```

- [ ] **Step 3: Update schema index to re-export new modules**

Modify `packages/db/src/schema/index.ts`:

```typescript
// packages/db/src/schema/index.ts
export * from "./auth";
export * from "./organization";
export * from "./onboarding";
```

- [ ] **Step 4: Verify types compile**

Run: `cd /Users/vrabota/dev/exia && pnpm check-types`
Expected: No errors

- [ ] **Step 5: Push schema to database**

Run: `cd /Users/vrabota/dev/exia && pnpm db:push`
Expected: Tables `organization_setting`, `service_category`, `onboarding_state` created

- [ ] **Step 6: Commit**

```bash
git add packages/db/src/schema/organization.ts packages/db/src/schema/onboarding.ts packages/db/src/schema/index.ts
git commit -m "feat(db): add organization_setting, service_category, onboarding_state tables"
```

---

## Task 3: Channel & Conversation Schema

**Files:**
- Create: `packages/db/src/schema/channel.ts`
- Create: `packages/db/src/schema/conversation.ts`
- Modify: `packages/db/src/schema/index.ts`

- [ ] **Step 1: Create channel schema**

```typescript
// packages/db/src/schema/channel.ts
import { pgTable, text, timestamp, uuid, index } from "drizzle-orm/pg-core";
import { timestamps } from "./columns.helpers";

export const channel = pgTable(
  "channel",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: text("org_id").notNull(),
    type: text("type").notNull(), // 'whatsapp' | 'instagram'
    metaAccessToken: text("meta_access_token").notNull(),
    metaPageId: text("meta_page_id"),
    metaPhoneNumberId: text("meta_phone_number_id"),
    whatsappBusinessAccountId: text("whatsapp_business_account_id"),
    instagramUserId: text("instagram_user_id"),
    status: text("status").default("connected").notNull(), // 'connected' | 'disconnected'
    connectedAt: timestamp("connected_at").defaultNow().notNull(),
    ...timestamps,
  },
  (table) => [
    index("channel_org_id_idx").on(table.orgId),
    index("channel_status_idx").on(table.status),
  ],
);
```

- [ ] **Step 2: Create conversation and message schema**

```typescript
// packages/db/src/schema/conversation.ts
import { pgTable, text, timestamp, uuid, index } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { timestamps } from "./columns.helpers";
import { channel } from "./channel";

export const conversation = pgTable(
  "conversation",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: text("org_id").notNull(),
    channelId: uuid("channel_id")
      .notNull()
      .references(() => channel.id, { onDelete: "cascade" }),
    platformConversationId: text("platform_conversation_id").notNull(),
    participantName: text("participant_name"),
    participantPlatformId: text("participant_platform_id").notNull(),
    lastMessageAt: timestamp("last_message_at"),
    status: text("status").default("active").notNull(), // 'active' | 'cold' | 'dead'
    ...timestamps,
  },
  (table) => [
    index("conversation_org_id_idx").on(table.orgId),
    index("conversation_channel_id_idx").on(table.channelId),
    index("conversation_status_idx").on(table.status),
  ],
);

export const message = pgTable(
  "message",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversation.id, { onDelete: "cascade" }),
    platformMessageId: text("platform_message_id").notNull(),
    senderType: text("sender_type").notNull(), // 'business' | 'lead'
    content: text("content").notNull(),
    sentAt: timestamp("sent_at").notNull(),
    mediaType: text("media_type"),
    mediaUrl: text("media_url"),
    ...timestamps,
  },
  (table) => [
    index("message_conversation_id_idx").on(table.conversationId),
  ],
);

export const conversationRelations = relations(conversation, ({ one, many }) => ({
  channel: one(channel, {
    fields: [conversation.channelId],
    references: [channel.id],
  }),
  messages: many(message),
}));

export const messageRelations = relations(message, ({ one }) => ({
  conversation: one(conversation, {
    fields: [message.conversationId],
    references: [conversation.id],
  }),
}));
```

- [ ] **Step 3: Update schema index**

Modify `packages/db/src/schema/index.ts`:

```typescript
export * from "./auth";
export * from "./organization";
export * from "./onboarding";
export * from "./channel";
export * from "./conversation";
```

- [ ] **Step 4: Verify types compile**

Run: `cd /Users/vrabota/dev/exia && pnpm check-types`
Expected: No errors

- [ ] **Step 5: Push schema to database**

Run: `cd /Users/vrabota/dev/exia && pnpm db:push`
Expected: Tables `channel`, `conversation`, `message` created

- [ ] **Step 6: Commit**

```bash
git add packages/db/src/schema/channel.ts packages/db/src/schema/conversation.ts packages/db/src/schema/index.ts
git commit -m "feat(db): add channel, conversation, message tables"
```

---

## Task 4: Environment Variable Bindings

**Files:**
- Modify: `packages/infra/alchemy.run.ts`

- [ ] **Step 1: Add Meta env var bindings**

Add three new bindings to the `TanStackStart` config in `packages/infra/alchemy.run.ts`. Add these inside the `bindings` object:

```typescript
META_APP_ID: alchemy.env.META_APP_ID!,
META_APP_SECRET: alchemy.secret.env.META_APP_SECRET!,
META_WEBHOOK_VERIFY_TOKEN: alchemy.secret.env.META_WEBHOOK_VERIFY_TOKEN!,
```

The full bindings block becomes:

```typescript
bindings: {
  DATABASE_URL: alchemy.secret.env.DATABASE_URL!,
  CORS_ORIGIN: alchemy.env.CORS_ORIGIN!,
  BETTER_AUTH_SECRET: alchemy.secret.env.BETTER_AUTH_SECRET!,
  BETTER_AUTH_URL: alchemy.env.BETTER_AUTH_URL!,
  META_APP_ID: alchemy.env.META_APP_ID!,
  META_APP_SECRET: alchemy.secret.env.META_APP_SECRET!,
  META_WEBHOOK_VERIFY_TOKEN: alchemy.secret.env.META_WEBHOOK_VERIFY_TOKEN!,
},
```

- [ ] **Step 2: Add env vars to local .env files**

Add to `apps/web/.env` (and root `.env` if used):

```
META_APP_ID=your_meta_app_id
META_APP_SECRET=your_meta_app_secret
META_WEBHOOK_VERIFY_TOKEN=any_random_string_here
```

- [ ] **Step 3: Verify types compile**

Run: `cd /Users/vrabota/dev/exia && pnpm check-types`
Expected: No errors (the env.d.ts auto-infers types from alchemy.run.ts bindings)

- [ ] **Step 4: Commit**

```bash
git add packages/infra/alchemy.run.ts
git commit -m "feat(infra): add Meta API env var bindings"
```

Do NOT commit .env files.

---

## Task 5: Better-Auth Organization Plugin

**Files:**
- Modify: `packages/auth/src/index.ts`
- Modify: `apps/web/src/lib/auth-client.ts`

- [ ] **Step 1: Add organization plugin to auth server**

Replace `packages/auth/src/index.ts` with:

```typescript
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
```

- [ ] **Step 2: Add organization client plugin**

Replace `apps/web/src/lib/auth-client.ts` with:

```typescript
import { createAuthClient } from "better-auth/react";
import { organizationClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [organizationClient()],
});
```

- [ ] **Step 3: Generate Better-Auth schema for organization tables**

Better-Auth's organization plugin adds tables (organization, member, invitation). These need to exist in the DB. Run:

```bash
cd /Users/vrabota/dev/exia && npx @better-auth/cli generate --config packages/auth/src/index.ts
```

Review the generated migration/schema and apply it with `pnpm db:push`.

- [ ] **Step 4: Verify types compile**

Run: `cd /Users/vrabota/dev/exia && pnpm check-types`
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add packages/auth/src/index.ts apps/web/src/lib/auth-client.ts packages/db/src/schema/auth.ts
git commit -m "feat(auth): add organization plugin and Facebook social provider"
```

---

## Task 6: Update Signup Flow to Create Organization

**Files:**
- Modify: `apps/web/src/components/sign-up-form.tsx`

- [ ] **Step 1: Add Business Name field and create org on signup**

Update `apps/web/src/components/sign-up-form.tsx`. Key changes:
1. Add `businessName` to the form's `defaultValues` and validation
2. After `authClient.signUp.email` succeeds, call `authClient.organization.create` to make an org
3. Navigate to `/onboarding` instead of `/dashboard`

Replace the `onSubmit` handler and `defaultValues`:

```typescript
const form = useForm({
  defaultValues: {
    email: "",
    password: "",
    name: "",
    businessName: "",
  },
  onSubmit: async ({ value }) => {
    await authClient.signUp.email(
      {
        email: value.email,
        password: value.password,
        name: value.name,
      },
      {
        onSuccess: async () => {
          // Create organization from business name
          await authClient.organization.create({
            name: value.businessName,
            slug: value.businessName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
          });
          navigate({ to: "/onboarding" });
          toast.success("Account created");
        },
        onError: (error) => {
          toast.error(error.error.message || error.error.statusText);
        },
      },
    );
  },
  validators: {
    onSubmit: z.object({
      businessName: z.string().min(2, "Business name must be at least 2 characters"),
      name: z.string().min(2, "Name must be at least 2 characters"),
      email: z.email("Invalid email address"),
      password: z.string().min(8, "Password must be at least 8 characters"),
    }),
  },
});
```

Add a Business Name field before the Name field in the JSX, using the same pattern as the existing fields:

```tsx
<form.Field name="businessName">
  {(field) => (
    <div className="space-y-2">
      <Label htmlFor={field.name}>Business Name</Label>
      <Input
        id={field.name}
        name={field.name}
        placeholder="Glow Aesthetics"
        value={field.state.value}
        onBlur={field.handleBlur}
        onChange={(e) => field.handleChange(e.target.value)}
      />
      {field.state.meta.errors.map((error) => (
        <p key={error?.message} className="text-red-500">
          {error?.message}
        </p>
      ))}
    </div>
  )}
</form.Field>
```

- [ ] **Step 2: Update sign-in to redirect to correct page**

In `apps/web/src/components/sign-in-form.tsx`, change the `onSuccess` navigate target from `/dashboard` to `/onboarding`. The onboarding route guard will redirect to `/dashboard` if already completed:

```typescript
onSuccess: () => {
  navigate({ to: "/onboarding" });
  toast.success("Sign in successful");
},
```

- [ ] **Step 3: Verify the app compiles**

Run: `cd /Users/vrabota/dev/exia && pnpm check-types`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/components/sign-up-form.tsx apps/web/src/components/sign-in-form.tsx
git commit -m "feat(auth): add business name to signup, create org, redirect to onboarding"
```

---

## Task 7: API Context with Database

**Files:**
- Modify: `packages/api/src/context.ts`

- [ ] **Step 1: Add db to the API context**

The oRPC context currently has `auth` and `session`. Add `db` so routers can query the database:

```typescript
// packages/api/src/context.ts
import { createAuth } from "@exia/auth";
import { createDb } from "@exia/db";

export async function createContext({ req }: { req: Request }) {
  const db = createDb();
  const session = await createAuth().api.getSession({
    headers: req.headers,
  });
  return {
    db,
    session,
  };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
```

- [ ] **Step 2: Verify types compile**

Run: `cd /Users/vrabota/dev/exia && pnpm check-types`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add packages/api/src/context.ts
git commit -m "feat(api): add db instance to oRPC context"
```

---

## Task 8: Onboarding oRPC Router

**Files:**
- Create: `packages/api/src/routers/onboarding.ts`
- Modify: `packages/api/src/routers/index.ts`

- [ ] **Step 1: Create the onboarding router**

```typescript
// packages/api/src/routers/onboarding.ts
import { eq } from "drizzle-orm";
import { z } from "zod";

import { onboardingState } from "@exia/db/schema/onboarding";
import { organizationSetting, serviceCategory } from "@exia/db/schema/organization";

import { protectedProcedure } from "../index";

export const onboardingRouter = {
  getState: protectedProcedure.handler(async ({ context }) => {
    const orgId = context.session.user.activeOrganizationId;
    if (!orgId) return { currentStep: 1, completed: false, importStatus: "pending", messagesImported: 0 };

    const [state] = await context.db
      .select()
      .from(onboardingState)
      .where(eq(onboardingState.orgId, orgId))
      .limit(1);

    if (!state) return { currentStep: 1, completed: false, importStatus: "pending", messagesImported: 0 };

    return {
      currentStep: state.currentStep,
      completed: state.completed,
      importStatus: state.importStatus,
      messagesImported: state.messagesImported,
    };
  }),

  updateBusinessDetails: protectedProcedure
    .input(
      z.object({
        businessName: z.string().min(1),
        industry: z.string().min(1),
        teamSize: z.string().min(1),
      }),
    )
    .handler(async ({ context, input }) => {
      const orgId = context.session.user.activeOrganizationId;
      if (!orgId) throw new Error("No active organization");

      await context.db
        .insert(organizationSetting)
        .values({
          orgId,
          industry: input.industry,
          teamSize: input.teamSize,
        })
        .onConflictDoUpdate({
          target: organizationSetting.orgId,
          set: {
            industry: input.industry,
            teamSize: input.teamSize,
          },
        });

      await context.db
        .insert(onboardingState)
        .values({ orgId, currentStep: 3 })
        .onConflictDoUpdate({
          target: onboardingState.orgId,
          set: { currentStep: 3 },
        });
    }),

  updateDealValues: protectedProcedure
    .input(
      z.object({
        avgTransactionValue: z.number().int().positive(),
        serviceCategories: z.array(
          z.object({
            name: z.string().min(1),
            value: z.number().int().positive(),
          }),
        ).optional(),
      }),
    )
    .handler(async ({ context, input }) => {
      const orgId = context.session.user.activeOrganizationId;
      if (!orgId) throw new Error("No active organization");

      await context.db
        .update(organizationSetting)
        .set({ avgTransactionValue: input.avgTransactionValue })
        .where(eq(organizationSetting.orgId, orgId));

      // Replace service categories
      await context.db.delete(serviceCategory).where(eq(serviceCategory.orgId, orgId));
      if (input.serviceCategories?.length) {
        await context.db.insert(serviceCategory).values(
          input.serviceCategories.map((sc) => ({
            orgId,
            name: sc.name,
            value: sc.value,
          })),
        );
      }

      await context.db
        .update(onboardingState)
        .set({ currentStep: 4 })
        .where(eq(onboardingState.orgId, orgId));
    }),

  updateResponseTime: protectedProcedure
    .input(
      z.object({
        slaOnTimeMinutes: z.number().int().positive(),
        slaTooSlowMinutes: z.number().int().positive(),
      }),
    )
    .handler(async ({ context, input }) => {
      const orgId = context.session.user.activeOrganizationId;
      if (!orgId) throw new Error("No active organization");

      await context.db
        .update(organizationSetting)
        .set({
          slaOnTimeMinutes: input.slaOnTimeMinutes,
          slaTooSlowMinutes: input.slaTooSlowMinutes,
        })
        .where(eq(organizationSetting.orgId, orgId));

      await context.db
        .update(onboardingState)
        .set({ currentStep: 5 })
        .where(eq(onboardingState.orgId, orgId));
    }),

  startImport: protectedProcedure.handler(async ({ context }) => {
    const orgId = context.session.user.activeOrganizationId;
    if (!orgId) throw new Error("No active organization");

    await context.db
      .update(onboardingState)
      .set({ importStatus: "in_progress" })
      .where(eq(onboardingState.orgId, orgId));

    // Import runs async — see Task 12 (meta-import)
    // For now, just mark as started. The actual import is triggered
    // by the startImport handler calling importHistoricalMessages().
  }),

  getImportProgress: protectedProcedure.handler(async ({ context }) => {
    const orgId = context.session.user.activeOrganizationId;
    if (!orgId) return { importStatus: "pending", messagesImported: 0 };

    const [state] = await context.db
      .select({
        importStatus: onboardingState.importStatus,
        messagesImported: onboardingState.messagesImported,
      })
      .from(onboardingState)
      .where(eq(onboardingState.orgId, orgId))
      .limit(1);

    return state ?? { importStatus: "pending", messagesImported: 0 };
  }),
};
```

- [ ] **Step 2: Create the channels router**

```typescript
// packages/api/src/routers/channels.ts
import { eq, and } from "drizzle-orm";
import { z } from "zod";

import { channel } from "@exia/db/schema/channel";
import { onboardingState } from "@exia/db/schema/onboarding";
import { env } from "@exia/env/server";

import { protectedProcedure } from "../index";

const META_GRAPH_URL = "https://www.facebook.com/v21.0/dialog/oauth";

export const channelsRouter = {
  list: protectedProcedure.handler(async ({ context }) => {
    const orgId = context.session.user.activeOrganizationId;
    if (!orgId) return [];

    return context.db
      .select({
        id: channel.id,
        type: channel.type,
        status: channel.status,
        connectedAt: channel.connectedAt,
        metaPageId: channel.metaPageId,
        metaPhoneNumberId: channel.metaPhoneNumberId,
        instagramUserId: channel.instagramUserId,
      })
      .from(channel)
      .where(eq(channel.orgId, orgId));
  }),

  getConnectUrl: protectedProcedure
    .input(
      z.object({
        type: z.enum(["whatsapp", "instagram"]),
      }),
    )
    .handler(async ({ context, input }) => {
      const orgId = context.session.user.activeOrganizationId;
      if (!orgId) throw new Error("No active organization");

      const scopes =
        input.type === "whatsapp"
          ? "whatsapp_business_management,whatsapp_business_messaging"
          : "instagram_manage_messages,pages_manage_metadata,instagram_basic";

      // Encode state as base64 JSON (contains org_id + channel type for callback)
      const state = btoa(JSON.stringify({ orgId, channelType: input.type }));

      const params = new URLSearchParams({
        client_id: env.META_APP_ID,
        redirect_uri: `${env.BETTER_AUTH_URL}/api/meta/callback`,
        scope: scopes,
        state,
        response_type: "code",
      });

      return { url: `${META_GRAPH_URL}?${params.toString()}` };
    }),

  disconnect: protectedProcedure
    .input(z.object({ channelId: z.string().uuid() }))
    .handler(async ({ context, input }) => {
      const orgId = context.session.user.activeOrganizationId;
      if (!orgId) throw new Error("No active organization");

      await context.db
        .delete(channel)
        .where(and(eq(channel.id, input.channelId), eq(channel.orgId, orgId)));
    }),
};
```

- [ ] **Step 3: Create the dashboard router**

```typescript
// packages/api/src/routers/dashboard.ts
import { eq, desc, count, max } from "drizzle-orm";

import { channel } from "@exia/db/schema/channel";
import { conversation } from "@exia/db/schema/conversation";
import { message } from "@exia/db/schema/conversation";

import { protectedProcedure } from "../index";

export const dashboardRouter = {
  getStats: protectedProcedure.handler(async ({ context }) => {
    const orgId = context.session.user.activeOrganizationId;
    if (!orgId) return { totalConversations: 0, totalMessages: 0, lastSyncAt: null, connectedChannels: [] };

    const [convCount] = await context.db
      .select({ value: count() })
      .from(conversation)
      .where(eq(conversation.orgId, orgId));

    const [msgCount] = await context.db
      .select({ value: count() })
      .from(message)
      .innerJoin(conversation, eq(message.conversationId, conversation.id))
      .where(eq(conversation.orgId, orgId));

    const [lastSync] = await context.db
      .select({ value: max(message.createdAt) })
      .from(message)
      .innerJoin(conversation, eq(message.conversationId, conversation.id))
      .where(eq(conversation.orgId, orgId));

    const connectedChannels = await context.db
      .select({ id: channel.id, type: channel.type, status: channel.status })
      .from(channel)
      .where(eq(channel.orgId, orgId));

    return {
      totalConversations: convCount?.value ?? 0,
      totalMessages: msgCount?.value ?? 0,
      lastSyncAt: lastSync?.value ?? null,
      connectedChannels,
    };
  }),

  getRecentMessages: protectedProcedure.handler(async ({ context }) => {
    const orgId = context.session.user.activeOrganizationId;
    if (!orgId) return { messages: [] };

    const messages = await context.db
      .select({
        id: message.id,
        content: message.content,
        senderType: message.senderType,
        sentAt: message.sentAt,
        participantName: conversation.participantName,
        channelType: channel.type,
      })
      .from(message)
      .innerJoin(conversation, eq(message.conversationId, conversation.id))
      .innerJoin(channel, eq(conversation.channelId, channel.id))
      .where(eq(conversation.orgId, orgId))
      .orderBy(desc(message.sentAt))
      .limit(30);

    return { messages };
  }),
};
```

- [ ] **Step 4: Register all new routers in the app router**

Update `packages/api/src/routers/index.ts`:

```typescript
import type { RouterClient } from "@orpc/server";

import { protectedProcedure, publicProcedure } from "../index";
import { onboardingRouter } from "./onboarding";
import { channelsRouter } from "./channels";
import { dashboardRouter } from "./dashboard";

export const appRouter = {
  healthCheck: publicProcedure.handler(() => {
    return "OK";
  }),
  privateData: protectedProcedure.handler(({ context }) => {
    return {
      message: "This is private",
      user: context.session?.user,
    };
  }),
  onboarding: onboardingRouter,
  channels: channelsRouter,
  dashboard: dashboardRouter,
};
export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
```

- [ ] **Step 5: Verify types compile**

Run: `cd /Users/vrabota/dev/exia && pnpm check-types`
Expected: No errors

- [ ] **Step 6: Commit**

```bash
git add packages/api/src/routers/onboarding.ts packages/api/src/routers/channels.ts packages/api/src/routers/dashboard.ts packages/api/src/routers/index.ts
git commit -m "feat(api): add onboarding, channels, dashboard oRPC routers"
```

---

## Task 9: Meta OAuth Callback Endpoint

**Files:**
- Create: `apps/web/src/routes/api/meta/callback.ts`

- [ ] **Step 1: Create the OAuth callback handler**

This is a raw HTTP endpoint (TanStack Start server handler) that Meta redirects to after the user authorizes.

```typescript
// apps/web/src/routes/api/meta/callback.ts
import { createDb } from "@exia/db";
import { channel } from "@exia/db/schema/channel";
import { onboardingState } from "@exia/db/schema/onboarding";
import { env } from "@exia/env/server";
import { eq } from "drizzle-orm";
import { createFileRoute } from "@tanstack/react-router";

const GRAPH_API = "https://graph.facebook.com/v21.0";

async function handleCallback({ request }: { request: Request }) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const stateParam = url.searchParams.get("state");

  if (!code || !stateParam) {
    return new Response("Missing code or state", { status: 400 });
  }

  let state: { orgId: string; channelType: "whatsapp" | "instagram" };
  try {
    state = JSON.parse(atob(stateParam));
  } catch {
    return new Response("Invalid state", { status: 400 });
  }

  // Exchange code for short-lived token
  const tokenParams = new URLSearchParams({
    client_id: env.META_APP_ID,
    client_secret: env.META_APP_SECRET,
    redirect_uri: `${env.BETTER_AUTH_URL}/api/meta/callback`,
    code,
  });

  const tokenRes = await fetch(`${GRAPH_API}/oauth/access_token?${tokenParams}`);
  const tokenData = (await tokenRes.json()) as { access_token?: string; error?: unknown };
  if (!tokenData.access_token) {
    return new Response("Token exchange failed", { status: 400 });
  }

  // Exchange for long-lived token
  const longLivedParams = new URLSearchParams({
    grant_type: "fb_exchange_token",
    client_id: env.META_APP_ID,
    client_secret: env.META_APP_SECRET,
    fb_exchange_token: tokenData.access_token,
  });

  const longLivedRes = await fetch(`${GRAPH_API}/oauth/access_token?${longLivedParams}`);
  const longLivedData = (await longLivedRes.json()) as { access_token?: string };
  const accessToken = longLivedData.access_token ?? tokenData.access_token;

  const db = createDb();

  if (state.channelType === "whatsapp") {
    // Fetch WhatsApp Business Account
    const wabaRes = await fetch(
      `${GRAPH_API}/debug_token?input_token=${accessToken}&access_token=${env.META_APP_ID}|${env.META_APP_SECRET}`,
    );
    // Alternatively, get WABA via /me/businesses
    const businessRes = await fetch(`${GRAPH_API}/me/businesses?access_token=${accessToken}`);
    const businessData = (await businessRes.json()) as { data?: Array<{ id: string }> };
    const businessId = businessData.data?.[0]?.id;

    let wabaId: string | null = null;
    let phoneNumberId: string | null = null;

    if (businessId) {
      const wabaListRes = await fetch(
        `${GRAPH_API}/${businessId}/owned_whatsapp_business_accounts?access_token=${accessToken}`,
      );
      const wabaListData = (await wabaListRes.json()) as { data?: Array<{ id: string }> };
      wabaId = wabaListData.data?.[0]?.id ?? null;

      if (wabaId) {
        const phoneRes = await fetch(
          `${GRAPH_API}/${wabaId}/phone_numbers?access_token=${accessToken}`,
        );
        const phoneData = (await phoneRes.json()) as { data?: Array<{ id: string }> };
        phoneNumberId = phoneData.data?.[0]?.id ?? null;
      }
    }

    await db.insert(channel).values({
      orgId: state.orgId,
      type: "whatsapp",
      metaAccessToken: accessToken,
      whatsappBusinessAccountId: wabaId,
      metaPhoneNumberId: phoneNumberId,
      status: "connected",
    });
  } else {
    // Instagram: get page, then IG business account
    const pagesRes = await fetch(`${GRAPH_API}/me/accounts?access_token=${accessToken}`);
    const pagesData = (await pagesRes.json()) as { data?: Array<{ id: string }> };
    const pageId = pagesData.data?.[0]?.id ?? null;

    let igUserId: string | null = null;

    if (pageId) {
      const igRes = await fetch(
        `${GRAPH_API}/${pageId}?fields=instagram_business_account&access_token=${accessToken}`,
      );
      const igData = (await igRes.json()) as { instagram_business_account?: { id: string } };
      igUserId = igData.instagram_business_account?.id ?? null;
    }

    await db.insert(channel).values({
      orgId: state.orgId,
      type: "instagram",
      metaAccessToken: accessToken,
      metaPageId: pageId,
      instagramUserId: igUserId,
      status: "connected",
    });
  }

  // Ensure onboarding state exists (step 1 -> 2 transition)
  await db
    .insert(onboardingState)
    .values({ orgId: state.orgId, currentStep: 2 })
    .onConflictDoUpdate({
      target: onboardingState.orgId,
      set: { currentStep: 2 },
    });

  // Redirect back to onboarding
  return new Response(null, {
    status: 302,
    headers: { Location: "/onboarding?channel_connected=true" },
  });
}

export const Route = createFileRoute("/api/meta/callback")({
  server: {
    handlers: {
      GET: handleCallback,
    },
  },
});
```

- [ ] **Step 2: Verify types compile**

Run: `cd /Users/vrabota/dev/exia && pnpm check-types`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/routes/api/meta/callback.ts
git commit -m "feat: add Meta OAuth callback endpoint"
```

---

## Task 10: Meta Webhook Endpoint

**Files:**
- Create: `apps/web/src/routes/api/meta/webhook.ts`

- [ ] **Step 1: Create the webhook handler**

```typescript
// apps/web/src/routes/api/meta/webhook.ts
import { createDb } from "@exia/db";
import { channel } from "@exia/db/schema/channel";
import { conversation, message } from "@exia/db/schema/conversation";
import { env } from "@exia/env/server";
import { eq, and } from "drizzle-orm";
import { createFileRoute } from "@tanstack/react-router";

async function handleVerification({ request }: { request: Request }) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === env.META_WEBHOOK_VERIFY_TOKEN) {
    return new Response(challenge, { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

async function handleEvent({ request }: { request: Request }) {
  const body = await request.text();
  // TODO: verify signature with META_APP_SECRET for production
  const payload = JSON.parse(body) as Record<string, unknown>;
  const db = createDb();
  const object = payload.object as string;

  if (object === "whatsapp_business_account") {
    await processWhatsAppEvent(db, payload);
  } else if (object === "instagram") {
    await processInstagramEvent(db, payload);
  }

  return new Response("OK", { status: 200 });
}

async function processWhatsAppEvent(db: ReturnType<typeof createDb>, payload: Record<string, unknown>) {
  const entries = (payload.entry as Array<Record<string, unknown>>) ?? [];
  for (const entry of entries) {
    const changes = (entry.changes as Array<Record<string, unknown>>) ?? [];
    for (const change of changes) {
      const value = change.value as Record<string, unknown>;
      const messages = (value.messages as Array<Record<string, unknown>>) ?? [];
      const wabaId = entry.id as string;

      // Find the channel by WABA ID
      const [ch] = await db
        .select()
        .from(channel)
        .where(and(eq(channel.whatsappBusinessAccountId, wabaId), eq(channel.type, "whatsapp")))
        .limit(1);

      if (!ch) continue;

      for (const msg of messages) {
        const from = msg.from as string;
        const msgId = msg.id as string;
        const timestamp = msg.timestamp as string;
        const text = (msg.text as Record<string, string>)?.body ?? "";

        // Find or create conversation
        let [conv] = await db
          .select()
          .from(conversation)
          .where(
            and(
              eq(conversation.channelId, ch.id),
              eq(conversation.participantPlatformId, from),
            ),
          )
          .limit(1);

        if (!conv) {
          const [newConv] = await db
            .insert(conversation)
            .values({
              orgId: ch.orgId,
              channelId: ch.id,
              platformConversationId: `wa_${from}`,
              participantPlatformId: from,
              participantName: (value.contacts as Array<Record<string, unknown>>)?.[0]?.profile
                ? ((value.contacts as Array<Record<string, unknown>>)[0].profile as Record<string, string>).name
                : null,
              lastMessageAt: new Date(Number(timestamp) * 1000),
              status: "active",
            })
            .returning();
          conv = newConv;
        }

        await db.insert(message).values({
          conversationId: conv.id,
          platformMessageId: msgId,
          senderType: "lead",
          content: text,
          sentAt: new Date(Number(timestamp) * 1000),
        });

        await db
          .update(conversation)
          .set({ lastMessageAt: new Date(Number(timestamp) * 1000) })
          .where(eq(conversation.id, conv.id));
      }
    }
  }
}

async function processInstagramEvent(db: ReturnType<typeof createDb>, payload: Record<string, unknown>) {
  const entries = (payload.entry as Array<Record<string, unknown>>) ?? [];
  for (const entry of entries) {
    const messaging = (entry.messaging as Array<Record<string, unknown>>) ?? [];
    const igPageId = entry.id as string;

    // Find the channel by page ID or IG user ID
    const [ch] = await db
      .select()
      .from(channel)
      .where(and(eq(channel.instagramUserId, igPageId), eq(channel.type, "instagram")))
      .limit(1);

    if (!ch) continue;

    for (const event of messaging) {
      const msgData = event.message as Record<string, unknown> | undefined;
      if (!msgData) continue;

      const senderId = (event.sender as Record<string, string>)?.id;
      const msgId = msgData.mid as string;
      const text = (msgData.text as string) ?? "";
      const timestamp = event.timestamp as number;

      const isBusiness = senderId === igPageId;

      // Find or create conversation
      const participantId = isBusiness
        ? (event.recipient as Record<string, string>)?.id
        : senderId;

      let [conv] = await db
        .select()
        .from(conversation)
        .where(
          and(
            eq(conversation.channelId, ch.id),
            eq(conversation.participantPlatformId, participantId),
          ),
        )
        .limit(1);

      if (!conv) {
        const [newConv] = await db
          .insert(conversation)
          .values({
            orgId: ch.orgId,
            channelId: ch.id,
            platformConversationId: `ig_${participantId}`,
            participantPlatformId: participantId,
            lastMessageAt: new Date(timestamp),
            status: "active",
          })
          .returning();
        conv = newConv;
      }

      await db.insert(message).values({
        conversationId: conv.id,
        platformMessageId: msgId,
        senderType: isBusiness ? "business" : "lead",
        content: text,
        sentAt: new Date(timestamp),
      });

      await db
        .update(conversation)
        .set({ lastMessageAt: new Date(timestamp) })
        .where(eq(conversation.id, conv.id));
    }
  }
}

export const Route = createFileRoute("/api/meta/webhook")({
  server: {
    handlers: {
      GET: handleVerification,
      POST: handleEvent,
    },
  },
});
```

- [ ] **Step 2: Verify types compile**

Run: `cd /Users/vrabota/dev/exia && pnpm check-types`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/routes/api/meta/webhook.ts
git commit -m "feat: add Meta webhook endpoint for real-time messages"
```

---

## Task 11: Historical Message Import

**Files:**
- Create: `packages/api/src/lib/meta-import.ts`
- Modify: `packages/api/src/routers/onboarding.ts`

- [ ] **Step 1: Create the import module**

```typescript
// packages/api/src/lib/meta-import.ts
import { eq } from "drizzle-orm";

import type { createDb } from "@exia/db";
import { channel } from "@exia/db/schema/channel";
import { conversation, message } from "@exia/db/schema/conversation";
import { onboardingState } from "@exia/db/schema/onboarding";

type Db = ReturnType<typeof createDb>;
const GRAPH_API = "https://graph.facebook.com/v21.0";

export async function importHistoricalMessages(db: Db, orgId: string) {
  const channels = await db
    .select()
    .from(channel)
    .where(eq(channel.orgId, orgId));

  let totalImported = 0;

  for (const ch of channels) {
    if (ch.type === "whatsapp") {
      totalImported += await importWhatsApp(db, ch, orgId);
    } else if (ch.type === "instagram") {
      totalImported += await importInstagram(db, ch, orgId);
    }

    // Update progress
    await db
      .update(onboardingState)
      .set({ messagesImported: totalImported })
      .where(eq(onboardingState.orgId, orgId));
  }

  // Mark import as completed
  await db
    .update(onboardingState)
    .set({ importStatus: "completed", completed: true, messagesImported: totalImported })
    .where(eq(onboardingState.orgId, orgId));
}

async function importWhatsApp(
  db: Db,
  ch: typeof channel.$inferSelect,
  orgId: string,
): Promise<number> {
  let imported = 0;

  if (!ch.whatsappBusinessAccountId) return 0;

  // Fetch conversations from WhatsApp Business API
  let url: string | null =
    `${GRAPH_API}/${ch.whatsappBusinessAccountId}/conversations?access_token=${ch.metaAccessToken}`;

  while (url) {
    const res = await fetch(url);
    const data = (await res.json()) as {
      data?: Array<{ id: string }>;
      paging?: { next?: string };
    };

    if (!data.data?.length) break;

    for (const conv of data.data) {
      // Fetch messages for this conversation
      const msgRes = await fetch(
        `${GRAPH_API}/${conv.id}/messages?access_token=${ch.metaAccessToken}`,
      );
      const msgData = (await msgRes.json()) as {
        data?: Array<{
          id: string;
          from: string;
          to: string;
          timestamp: string;
          type: string;
          text?: { body: string };
        }>;
      };

      if (!msgData.data?.length) continue;

      // Determine participant (the non-business number)
      const firstMsg = msgData.data[0];
      const participantId = firstMsg.from === ch.metaPhoneNumberId ? firstMsg.to : firstMsg.from;

      const [newConv] = await db
        .insert(conversation)
        .values({
          orgId,
          channelId: ch.id,
          platformConversationId: conv.id,
          participantPlatformId: participantId,
          lastMessageAt: new Date(Number(msgData.data[0].timestamp) * 1000),
          status: "active",
        })
        .returning();

      for (const msg of msgData.data) {
        const isBusiness = msg.from === ch.metaPhoneNumberId;
        await db.insert(message).values({
          conversationId: newConv.id,
          platformMessageId: msg.id,
          senderType: isBusiness ? "business" : "lead",
          content: msg.text?.body ?? `[${msg.type}]`,
          sentAt: new Date(Number(msg.timestamp) * 1000),
        });
        imported++;
      }
    }

    url = data.paging?.next ?? null;
  }

  return imported;
}

async function importInstagram(
  db: Db,
  ch: typeof channel.$inferSelect,
  orgId: string,
): Promise<number> {
  let imported = 0;

  if (!ch.instagramUserId) return 0;

  // Fetch conversations from Instagram
  let url: string | null =
    `${GRAPH_API}/${ch.instagramUserId}/conversations?platform=instagram&access_token=${ch.metaAccessToken}`;

  while (url) {
    const res = await fetch(url);
    const data = (await res.json()) as {
      data?: Array<{ id: string; participants?: { data: Array<{ id: string; username?: string }> } }>;
      paging?: { next?: string };
    };

    if (!data.data?.length) break;

    for (const conv of data.data) {
      // Fetch messages
      const msgRes = await fetch(
        `${GRAPH_API}/${conv.id}/messages?fields=id,message,from,created_time&access_token=${ch.metaAccessToken}`,
      );
      const msgData = (await msgRes.json()) as {
        data?: Array<{
          id: string;
          message?: string;
          from: { id: string; username?: string };
          created_time: string;
        }>;
      };

      if (!msgData.data?.length) continue;

      // Find the non-business participant
      const participant = conv.participants?.data?.find((p) => p.id !== ch.instagramUserId);
      const participantId = participant?.id ?? msgData.data[0].from.id;
      const participantName = participant?.username ?? null;

      const [newConv] = await db
        .insert(conversation)
        .values({
          orgId,
          channelId: ch.id,
          platformConversationId: conv.id,
          participantPlatformId: participantId,
          participantName,
          lastMessageAt: new Date(msgData.data[0].created_time),
          status: "active",
        })
        .returning();

      for (const msg of msgData.data) {
        const isBusiness = msg.from.id === ch.instagramUserId;
        await db.insert(message).values({
          conversationId: newConv.id,
          platformMessageId: msg.id,
          senderType: isBusiness ? "business" : "lead",
          content: msg.message ?? "",
          sentAt: new Date(msg.created_time),
        });
        imported++;
      }
    }

    url = data.paging?.next ?? null;
  }

  return imported;
}
```

- [ ] **Step 2: Wire import into the onboarding startImport handler**

In `packages/api/src/routers/onboarding.ts`, update the `startImport` handler to call the import function. Replace the existing `startImport` handler:

```typescript
startImport: protectedProcedure.handler(async ({ context }) => {
  const orgId = context.session.user.activeOrganizationId;
  if (!orgId) throw new Error("No active organization");

  await context.db
    .update(onboardingState)
    .set({ importStatus: "in_progress" })
    .where(eq(onboardingState.orgId, orgId));

  // Fire and forget — runs async in-process
  importHistoricalMessages(context.db, orgId).catch(async (err) => {
    console.error("Import failed:", err);
    await context.db
      .update(onboardingState)
      .set({ importStatus: "failed" })
      .where(eq(onboardingState.orgId, orgId));
  });
}),
```

Add this import at the top of the file:

```typescript
import { importHistoricalMessages } from "../lib/meta-import";
```

- [ ] **Step 3: Verify types compile**

Run: `cd /Users/vrabota/dev/exia && pnpm check-types`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add packages/api/src/lib/meta-import.ts packages/api/src/routers/onboarding.ts
git commit -m "feat: add historical message import for WhatsApp and Instagram"
```

---

## Task 12: Route Guards & Onboarding Route

**Files:**
- Create: `apps/web/src/routes/onboarding.tsx`
- Modify: `apps/web/src/routes/dashboard.tsx`
- Modify: `apps/web/src/routes/login.tsx`
- Modify: `apps/web/src/routes/__root.tsx`

- [ ] **Step 1: Create onboarding route with guards**

```typescript
// apps/web/src/routes/onboarding.tsx
import { createFileRoute, redirect } from "@tanstack/react-router";

import { getUser } from "@/functions/get-user";
import OnboardingWizard from "@/components/onboarding/onboarding-wizard";

export const Route = createFileRoute("/onboarding")({
  component: OnboardingWizard,
  beforeLoad: async () => {
    const session = await getUser();
    if (!session) {
      throw redirect({ to: "/login" });
    }
    return { session };
  },
});
```

- [ ] **Step 2: Update dashboard route with onboarding guard**

Replace `apps/web/src/routes/dashboard.tsx`:

```typescript
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";

import { getUser } from "@/functions/get-user";
import { orpc } from "@/utils/orpc";

export const Route = createFileRoute("/dashboard")({
  component: DashboardPage,
  beforeLoad: async () => {
    const session = await getUser();
    if (!session) {
      throw redirect({ to: "/login" });
    }
    return { session };
  },
});

function DashboardPage() {
  const stats = useQuery(orpc.dashboard.getStats.queryOptions());
  const recentMessages = useQuery(orpc.dashboard.getRecentMessages.queryOptions());

  return (
    <div className="mx-auto max-w-4xl p-6 space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      {/* Connected Channels */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Conversations</p>
          <p className="text-2xl font-bold">{stats.data?.totalConversations ?? 0}</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Messages</p>
          <p className="text-2xl font-bold">{stats.data?.totalMessages ?? 0}</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Last Sync</p>
          <p className="text-sm font-medium">
            {stats.data?.lastSyncAt
              ? new Date(stats.data.lastSyncAt).toLocaleString()
              : "Never"}
          </p>
        </div>
      </div>

      {/* Connected Channels */}
      <div className="rounded-lg border p-4">
        <h2 className="font-semibold mb-2">Connected Channels</h2>
        <div className="flex gap-2">
          {stats.data?.connectedChannels?.map((ch) => (
            <span
              key={ch.id}
              className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-sm text-green-800"
            >
              {ch.type === "whatsapp" ? "WhatsApp" : "Instagram"}
            </span>
          ))}
          {!stats.data?.connectedChannels?.length && (
            <span className="text-sm text-muted-foreground">No channels connected</span>
          )}
        </div>
      </div>

      {/* Recent Messages */}
      <div className="rounded-lg border p-4">
        <h2 className="font-semibold mb-2">Recent Messages</h2>
        {recentMessages.data?.messages?.length ? (
          <div className="space-y-2">
            {recentMessages.data.messages.map((msg) => (
              <div key={msg.id} className="flex items-start gap-3 border-b pb-2 last:border-0">
                <span className="shrink-0 text-xs mt-1">
                  {msg.channelType === "whatsapp" ? "WA" : "IG"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{msg.participantName ?? "Unknown"}</span>
                    <span className="text-xs text-muted-foreground">
                      {msg.senderType === "business" ? "Business" : "Lead"}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground truncate">{msg.content}</p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {new Date(msg.sentAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No messages yet</p>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Update login route with auth redirect**

Replace `apps/web/src/routes/login.tsx`:

```typescript
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";

import { getUser } from "@/functions/get-user";
import SignInForm from "@/components/sign-in-form";
import SignUpForm from "@/components/sign-up-form";

export const Route = createFileRoute("/login")({
  component: RouteComponent,
  beforeLoad: async () => {
    const session = await getUser();
    if (session) {
      // Already logged in — redirect based on onboarding status
      throw redirect({ to: "/onboarding" });
    }
  },
});

function RouteComponent() {
  const [showSignIn, setShowSignIn] = useState(false);

  return showSignIn ? (
    <SignInForm onSwitchToSignUp={() => setShowSignIn(false)} />
  ) : (
    <SignUpForm onSwitchToSignIn={() => setShowSignIn(true)} />
  );
}
```

- [ ] **Step 4: Update root route to handle onboarding layout**

In `apps/web/src/routes/__root.tsx`, add `/onboarding` to the paths that render without the header (like the landing page). Modify the `RootDocument` component body:

```tsx
function RootDocument() {
  const { location } = useRouterState();
  const isFullscreen = location.pathname === "/" || location.pathname === "/login" || location.pathname.startsWith("/onboarding");

  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {isFullscreen ? (
          <Outlet />
        ) : (
          <div className="grid h-svh grid-rows-[auto_1fr]">
            <Header />
            <Outlet />
          </div>
        )}
        <Toaster richColors />
        <TanStackRouterDevtools position="bottom-left" />
        <ReactQueryDevtools position="bottom" buttonPosition="bottom-right" />
        <Scripts />
      </body>
    </html>
  );
}
```

- [ ] **Step 5: Verify types compile**

Run: `cd /Users/vrabota/dev/exia && pnpm check-types`
Expected: No errors

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/routes/onboarding.tsx apps/web/src/routes/dashboard.tsx apps/web/src/routes/login.tsx apps/web/src/routes/__root.tsx
git commit -m "feat: add route guards and onboarding/dashboard route structure"
```

---

## Task 13: Onboarding Wizard Components

**Files:**
- Create: `apps/web/src/components/onboarding/onboarding-wizard.tsx`
- Create: `apps/web/src/components/onboarding/step-connect-channels.tsx`
- Create: `apps/web/src/components/onboarding/step-business-details.tsx`
- Create: `apps/web/src/components/onboarding/step-deal-values.tsx`
- Create: `apps/web/src/components/onboarding/step-response-time.tsx`
- Create: `apps/web/src/components/onboarding/step-all-set.tsx`

This is the largest task — all onboarding UI components. The visual design will be refined later with detailed HTML from the user. For now, build functional components that match the wireframe structure.

- [ ] **Step 1: Create the wizard container**

```typescript
// apps/web/src/components/onboarding/onboarding-wizard.tsx
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { orpc } from "@/utils/orpc";

import StepConnectChannels from "./step-connect-channels";
import StepBusinessDetails from "./step-business-details";
import StepDealValues from "./step-deal-values";
import StepResponseTime from "./step-response-time";
import StepAllSet from "./step-all-set";

const STEP_LABELS = ["Connect Channels", "Business Details", "Deal Values", "Response Time", "All Set"];

export default function OnboardingWizard() {
  const navigate = useNavigate();
  const onboardingState = useQuery(orpc.onboarding.getState.queryOptions());
  const currentStep = onboardingState.data?.currentStep ?? 1;

  useEffect(() => {
    if (onboardingState.data?.completed) {
      navigate({ to: "/dashboard" });
    }
  }, [onboardingState.data?.completed, navigate]);

  return (
    <div className="mx-auto max-w-2xl p-6">
      {/* Progress bar */}
      <div className="mb-8">
        <div className="flex justify-between text-sm mb-2">
          <span>Step {currentStep} of 5</span>
          <span>{STEP_LABELS[currentStep - 1]}</span>
        </div>
        <div className="flex gap-1">
          {STEP_LABELS.map((_, i) => (
            <div
              key={i}
              className={`h-2 flex-1 rounded ${i < currentStep ? "bg-gray-800" : "bg-gray-200"}`}
            />
          ))}
        </div>
      </div>

      {/* Step content */}
      {currentStep === 1 && <StepConnectChannels />}
      {currentStep === 2 && <StepBusinessDetails />}
      {currentStep === 3 && <StepDealValues />}
      {currentStep === 4 && <StepResponseTime />}
      {currentStep === 5 && <StepAllSet />}
    </div>
  );
}
```

- [ ] **Step 2: Create Step 1 — Connect Channels**

```typescript
// apps/web/src/components/onboarding/step-connect-channels.tsx
import { Button } from "@exia/ui/components/button";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { orpc, client } from "@/utils/orpc";

export default function StepConnectChannels() {
  const queryClient = useQueryClient();
  const channels = useQuery(orpc.channels.list.queryOptions());

  const connectMutation = useMutation({
    mutationFn: async (type: "whatsapp" | "instagram") => {
      const result = await client.channels.getConnectUrl({ type });
      window.location.href = result.url;
    },
  });

  const hasWhatsApp = channels.data?.some((ch) => ch.type === "whatsapp");
  const hasInstagram = channels.data?.some((ch) => ch.type === "instagram");
  const hasAnyChannel = hasWhatsApp || hasInstagram;

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold">Connect Your Messaging Accounts</h2>
        <p className="text-muted-foreground mt-2">
          Link your WhatsApp and Instagram so we can start analysing your conversations. You can connect one or both.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-lg border p-6 text-center space-y-4">
          <p className="font-semibold">WhatsApp</p>
          {hasWhatsApp ? (
            <p className="text-green-600 text-sm">Connected</p>
          ) : (
            <Button
              onClick={() => connectMutation.mutate("whatsapp")}
              disabled={connectMutation.isPending}
            >
              Connect WhatsApp
            </Button>
          )}
        </div>
        <div className="rounded-lg border p-6 text-center space-y-4">
          <p className="font-semibold">Instagram</p>
          {hasInstagram ? (
            <p className="text-green-600 text-sm">Connected</p>
          ) : (
            <Button
              onClick={() => connectMutation.mutate("instagram")}
              disabled={connectMutation.isPending}
            >
              Connect Instagram
            </Button>
          )}
        </div>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Read-only access — we never send, edit, or delete your messages.
      </p>

      <div className="flex justify-end">
        <Button disabled={!hasAnyChannel}>Continue</Button>
      </div>
    </div>
  );
}
```

Note: The "Continue" button on Step 1 doesn't need an explicit handler because the OAuth callback already advances `onboarding_state.currentStep` to 2. When the user returns from OAuth, the query refetches and the wizard moves to Step 2 automatically. But we should refetch on return — the `channel_connected` query param from the callback can trigger this. For simplicity, the wizard's `useQuery` for `getState` will re-run on mount after the redirect.

- [ ] **Step 3: Create Step 2 — Business Details**

```typescript
// apps/web/src/components/onboarding/step-business-details.tsx
import { Button } from "@exia/ui/components/button";
import { Input } from "@exia/ui/components/input";
import { Label } from "@exia/ui/components/label";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { client } from "@/utils/orpc";

const INDUSTRIES = [
  "Medical Aesthetics & Clinics",
  "Real Estate",
  "Wedding Vendors",
  "Fitness & Personal Training",
  "Home Services",
  "Education & Coaching",
  "E-commerce",
  "Automotive",
  "Hospitality",
  "Other",
];

const TEAM_SIZES = ["1", "2-5", "6-10", "10+"];

export default function StepBusinessDetails() {
  const queryClient = useQueryClient();
  const [businessName, setBusinessName] = useState("");
  const [industry, setIndustry] = useState("");
  const [teamSize, setTeamSize] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      client.onboarding.updateBusinessDetails({ businessName, industry, teamSize }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["onboarding"] });
    },
  });

  const canSubmit = businessName && industry && teamSize;

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold">Tell Us About Your Business</h2>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label>Business Name *</Label>
          <Input
            placeholder="Your business name"
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label>Industry *</Label>
          <select
            className="w-full rounded-md border px-3 py-2"
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
          >
            <option value="">Select your industry</option>
            {INDUSTRIES.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <Label>Team members handling messages *</Label>
          <select
            className="w-full rounded-md border px-3 py-2"
            value={teamSize}
            onChange={(e) => setTeamSize(e.target.value)}
          >
            <option value="">Select team size</option>
            {TEAM_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex justify-end">
        <Button onClick={() => mutation.mutate()} disabled={!canSubmit || mutation.isPending}>
          {mutation.isPending ? "Saving..." : "Continue"}
        </Button>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Create Step 3 — Deal Values**

```typescript
// apps/web/src/components/onboarding/step-deal-values.tsx
import { Button } from "@exia/ui/components/button";
import { Input } from "@exia/ui/components/input";
import { Label } from "@exia/ui/components/label";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { client } from "@/utils/orpc";

export default function StepDealValues() {
  const queryClient = useQueryClient();
  const [avgValue, setAvgValue] = useState("");
  const [categories, setCategories] = useState<Array<{ name: string; value: string }>>([]);

  const mutation = useMutation({
    mutationFn: () =>
      client.onboarding.updateDealValues({
        avgTransactionValue: Math.round(Number(avgValue) * 100), // convert to cents
        serviceCategories: categories
          .filter((c) => c.name && c.value)
          .map((c) => ({ name: c.name, value: Math.round(Number(c.value) * 100) })),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["onboarding"] });
    },
  });

  const addCategory = () => {
    setCategories([...categories, { name: "", value: "" }]);
  };

  const updateCategory = (index: number, field: "name" | "value", val: string) => {
    const updated = [...categories];
    updated[index] = { ...updated[index], [field]: val };
    setCategories(updated);
  };

  const canSubmit = avgValue && Number(avgValue) > 0;

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold">What Are Your Services Worth?</h2>
        <p className="text-muted-foreground mt-2">
          We use this to estimate the revenue at risk when leads go cold.
        </p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label>Average transaction value *</Label>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">$</span>
            <Input
              type="number"
              placeholder="e.g. 500"
              value={avgValue}
              onChange={(e) => setAvgValue(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Service categories (optional)</Label>
          {categories.map((cat, i) => (
            <div key={i} className="flex gap-2">
              <Input
                placeholder="e.g. Botox"
                value={cat.name}
                onChange={(e) => updateCategory(i, "name", e.target.value)}
              />
              <div className="flex items-center gap-1">
                <span className="text-muted-foreground">$</span>
                <Input
                  type="number"
                  placeholder="500"
                  value={cat.value}
                  onChange={(e) => updateCategory(i, "value", e.target.value)}
                />
              </div>
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={addCategory}>
            + Add another service
          </Button>
        </div>
      </div>

      <div className="flex justify-end">
        <Button onClick={() => mutation.mutate()} disabled={!canSubmit || mutation.isPending}>
          {mutation.isPending ? "Saving..." : "Continue"}
        </Button>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Create Step 4 — Response Time**

```typescript
// apps/web/src/components/onboarding/step-response-time.tsx
import { Button } from "@exia/ui/components/button";
import { Label } from "@exia/ui/components/label";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { client } from "@/utils/orpc";

const ON_TIME_OPTIONS = [1, 2, 5, 10, 15];
const TOO_SLOW_OPTIONS = [15, 30, 60, 120];

export default function StepResponseTime() {
  const queryClient = useQueryClient();
  const [onTime, setOnTime] = useState(5);
  const [tooSlow, setTooSlow] = useState(30);

  const mutation = useMutation({
    mutationFn: () =>
      client.onboarding.updateResponseTime({
        slaOnTimeMinutes: onTime,
        slaTooSlowMinutes: tooSlow,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["onboarding"] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold">Set Your Response Time Expectations</h2>
        <p className="text-muted-foreground mt-2">
          We'll flag conversations where your team is too slow to respond.
        </p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label>On time — Under</Label>
          <select
            className="w-full rounded-md border px-3 py-2"
            value={onTime}
            onChange={(e) => setOnTime(Number(e.target.value))}
          >
            {ON_TIME_OPTIONS.map((min) => (
              <option key={min} value={min}>
                {min} minutes
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <Label>Slow — {onTime} to {tooSlow} minutes</Label>
          <p className="text-xs text-muted-foreground">
            Auto-calculated between On Time and Too Slow thresholds
          </p>
        </div>

        <div className="space-y-2">
          <Label>Too slow — Over</Label>
          <select
            className="w-full rounded-md border px-3 py-2"
            value={tooSlow}
            onChange={(e) => setTooSlow(Number(e.target.value))}
          >
            {TOO_SLOW_OPTIONS.filter((min) => min > onTime).map((min) => (
              <option key={min} value={min}>
                {min} minutes
              </option>
            ))}
          </select>
        </div>

        {/* Visual zone bar */}
        <div className="space-y-1">
          <p className="text-sm font-medium">Response Time Zones</p>
          <div className="flex h-6 rounded overflow-hidden text-xs text-white">
            <div className="bg-green-500 flex items-center justify-center" style={{ flex: onTime }}>
              On time
            </div>
            <div className="bg-yellow-500 flex items-center justify-center" style={{ flex: tooSlow - onTime }}>
              Slow
            </div>
            <div className="bg-red-500 flex items-center justify-center" style={{ flex: tooSlow }}>
              Too slow
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
          {mutation.isPending ? "Saving..." : "Continue"}
        </Button>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Create Step 5 — All Set**

```typescript
// apps/web/src/components/onboarding/step-all-set.tsx
import { Button } from "@exia/ui/components/button";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { orpc, client } from "@/utils/orpc";

export default function StepAllSet() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const channels = useQuery(orpc.channels.list.queryOptions());
  const progress = useQuery({
    ...orpc.onboarding.getImportProgress.queryOptions(),
    refetchInterval: (query) => {
      const data = query.state.data;
      return data?.importStatus === "in_progress" ? 3000 : false;
    },
  });

  const startImport = useMutation({
    mutationFn: () => client.onboarding.startImport(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["onboarding"] });
    },
  });

  // Auto-start import on mount
  useEffect(() => {
    if (progress.data?.importStatus === "pending") {
      startImport.mutate();
    }
  }, [progress.data?.importStatus]);

  const isComplete = progress.data?.importStatus === "completed";
  const isImporting = progress.data?.importStatus === "in_progress";
  const isFailed = progress.data?.importStatus === "failed";

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold">You're All Set!</h2>
      </div>

      {/* Summary card */}
      <div className="rounded-lg border p-4 space-y-2">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Connected channels</span>
          <div className="flex gap-1">
            {channels.data?.map((ch) => (
              <span
                key={ch.id}
                className="inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800"
              >
                {ch.type === "whatsapp" ? "WhatsApp" : "Instagram"}
              </span>
            ))}
          </div>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Messages imported</span>
          <span className="font-medium">{progress.data?.messagesImported ?? 0}</span>
        </div>
      </div>

      {/* Import progress */}
      <div className="space-y-2">
        <p className="text-center text-sm">
          {isImporting && "Importing messages..."}
          {isComplete && "Import complete!"}
          {isFailed && "Import failed. You can proceed anyway."}
        </p>
        <div className="h-2 rounded bg-gray-200 overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ${isComplete ? "bg-gray-800 w-full" : isFailed ? "bg-red-500 w-full" : "bg-gray-800 animate-pulse"}`}
            style={isImporting ? { width: "60%" } : undefined}
          />
        </div>
      </div>

      <Button
        className="w-full"
        disabled={isImporting}
        onClick={() => navigate({ to: "/dashboard" })}
      >
        Go to Dashboard
      </Button>
    </div>
  );
}
```

- [ ] **Step 7: Verify types compile**

Run: `cd /Users/vrabota/dev/exia && pnpm check-types`
Expected: No errors

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/components/onboarding/
git commit -m "feat: add onboarding wizard UI components (5 steps)"
```

---

## Task 14: Manual E2E Smoke Test

This is not automated — it verifies the full flow works end-to-end.

- [ ] **Step 1: Start the dev server**

Run: `cd /Users/vrabota/dev/exia && pnpm dev:web`

- [ ] **Step 2: Test signup flow**

1. Go to `/login`
2. Fill in Business Name, Name, Email, Password
3. Click "Create Account"
4. Verify redirect to `/onboarding`
5. Verify onboarding Step 1 loads with WhatsApp/Instagram cards

- [ ] **Step 3: Test OAuth connection (requires Meta App setup)**

1. Click "Connect WhatsApp" or "Connect Instagram"
2. Verify redirect to Facebook Login
3. After authorization, verify redirect back to `/onboarding` with channel shown as connected
4. Verify step advances to Step 2

- [ ] **Step 4: Complete onboarding steps 2-5**

1. Fill in business details, click Continue
2. Fill in deal values, click Continue
3. Set response time, click Continue
4. Verify Step 5 shows summary and starts import
5. After import completes, click "Go to Dashboard"

- [ ] **Step 5: Verify dashboard**

1. Verify dashboard shows connected channels
2. Verify message counts appear
3. Verify recent messages list is populated (if import found messages)

- [ ] **Step 6: Verify route guards**

1. Log out, try to access `/dashboard` — should redirect to `/login`
2. Log in, try to access `/onboarding` after completing it — should redirect to `/dashboard`
