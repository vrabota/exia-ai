# WhatsApp Test-Mode Connect + Webhook E2E

**Date:** 2026-04-09
**Status:** Draft
**Branch:** `feat/mvp-main-flow`

## Problem

The current WhatsApp connect flow in `apps/web/src/routes/api/meta/callback.ts` exchanges an OAuth code for an access token, then tries to discover the WABA via `/debug_token → granular_scopes.whatsapp_business_management.target_ids[0]`. In practice `target_ids` comes back empty, so:

- `whatsappBusinessAccountId` is inserted as `null`
- `metaPhoneNumberId` is inserted as `null`
- The `subscribed_apps` POST to Meta is skipped
- The channel row is still marked `status: "connected"`

Result: the row is visible in the UI as "Connected" but the webhook handler at `apps/web/src/routes/api/meta/webhook.ts:51` cannot match inbound events to it (it filters on `whatsappBusinessAccountId`), and Meta isn't even delivering events because `subscribed_apps` was never called.

**Root cause:** a plain `facebook.com/dialog/oauth` flow with WhatsApp scopes does not bind the user's token to a specific WABA. Meta's supported production flow for this is **Embedded Signup**, which requires an App Review, a verified Business, and Tech Provider status — all of which the team wants to defer.

## Goals

1. Enable an end-to-end WhatsApp message flow **today**, without App Review or Business verification, using Meta's built-in test phone number.
2. Fix the webhook so it reliably ingests real messages: signature verification + correct channel lookup.
3. Keep the existing OAuth path untouched so the future switch to Embedded Signup is additive, not a rewrite.

## Non-Goals

- Implementing Embedded Signup (future work).
- Encrypting `meta_access_token` at rest (known debt, separate effort).
- Adding a unique constraint on `(org_id, type)` in the `channel` table (known debt).
- Deduplicating rows created by the existing broken OAuth path.
- Production deployment of the webhook — this spec covers local dev via tunnel.

## Approach

Add a **parallel test-mode connect path** alongside the existing OAuth flow. In test mode, the app uses a Meta **System User token** plus the WABA ID and phone number ID of the Meta-provisioned test phone number, all sourced from env vars. No OAuth round-trip, no `subscribed_apps` call (the developer's own App is already subscribed in the dashboard).

The webhook handler already looks up channels by `whatsapp_business_account_id` and the rest of the ingest logic is correct — the fix is entirely on the *connect* side populating that column correctly, plus adding HMAC signature verification to the webhook.

## Detailed Design

### 1. Env vars (packages/infra/alchemy.run.ts)

Already added:

```ts
META_TEST_WABA_ID: alchemy.env.META_TEST_WABA_ID!,
META_TEST_PHONE_NUMBER_ID: alchemy.env.META_TEST_PHONE_NUMBER_ID!,
META_SYSTEM_USER_TOKEN: alchemy.secret.env.META_SYSTEM_USER_TOKEN!,
```

Types in `packages/env/env.d.ts` auto-infer from the Alchemy Worker binding — no manual type changes.

**Source of values (manual, one-time):**
- `META_TEST_WABA_ID` and `META_TEST_PHONE_NUMBER_ID`: Meta App dashboard → *WhatsApp → API Setup*.
- `META_SYSTEM_USER_TOKEN`: *Business Settings → Users → System Users → Add* → assign the App with Full control → generate a token with `whatsapp_business_management, whatsapp_business_messaging` scopes → expiry "Never".

### 2. oRPC procedure: `channels.connectTestWhatsApp`

Added to `packages/api/src/routers/channels.ts`:

```ts
connectTestWhatsApp: protectedProcedure.handler(async ({ context }) => {
  const orgId = context.session.session.activeOrganizationId;
  if (!orgId) throw new Error("No active organization");

  // Idempotent: if a whatsapp channel already exists for this org, return it.
  const existing = await context.db
    .select()
    .from(channel)
    .where(and(eq(channel.orgId, orgId), eq(channel.type, "whatsapp")))
    .limit(1);
  if (existing[0]) return { channelId: existing[0].id };

  const [row] = await context.db
    .insert(channel)
    .values({
      orgId,
      type: "whatsapp",
      metaAccessToken: env.META_SYSTEM_USER_TOKEN,
      whatsappBusinessAccountId: env.META_TEST_WABA_ID,
      metaPhoneNumberId: env.META_TEST_PHONE_NUMBER_ID,
      status: "connected",
    })
    .returning();

  // Advance onboarding like the OAuth callback does.
  await context.db
    .insert(onboardingState)
    .values({ orgId, currentStep: 2 })
    .onConflictDoUpdate({
      target: onboardingState.orgId,
      set: { currentStep: 2 },
    });

  return { channelId: row.id };
}),
```

Notes:
- Requires importing `onboardingState` from `@exia/db/schema/onboarding`.
- Idempotent on `(orgId, type: "whatsapp")` — a second click is a no-op. This is local to the test procedure; it does not fix the duplicate-row issue on the live OAuth path.
- No call to `subscribed_apps` — the developer's App is subscribed at the App level in the Meta dashboard once, covering the test WABA.

### 3. Frontend: dual connect buttons

In `apps/web/src/components/onboarding/step-connect-channels.tsx`, the WhatsApp card shows two buttons (both always visible, no environment gating):

1. **"Connect WhatsApp"** — existing behavior, redirects to OAuth via `getConnectUrl`. Unchanged.
2. **"Use Test Number"** — new secondary button, calls `channels.connectTestWhatsApp` mutation, then invalidates `channels.list` query so the card flips to the "Connected" badge.

Both buttons disappear once the card is in the Connected state (`hasWhatsApp === true`). The Instagram card is unchanged.

Styling: the test button is visually secondary (e.g. `variant="outline"` or smaller) to clearly mark it as a dev affordance.

### 4. Webhook signature verification

In `apps/web/src/routes/api/meta/webhook.ts`, replace the `TODO: verify signature` comment with real HMAC-SHA256 verification using Web Crypto (Workers runtime doesn't have Node's `crypto`):

```ts
async function verifySignature(rawBody: string, signatureHeader: string | null) {
  if (!signatureHeader?.startsWith("sha256=")) return false;
  const expected = signatureHeader.slice("sha256=".length);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.META_APP_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(rawBody),
  );
  const actual = [...new Uint8Array(sigBuf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) {
    diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}
```

In `handleEvent`:

```ts
const body = await request.text();
const signature = request.headers.get("x-hub-signature-256");
if (!(await verifySignature(body, signature))) {
  return new Response("Invalid signature", { status: 401 });
}
const payload = JSON.parse(body) as Record<string, unknown>;
// ... rest unchanged
```

The existing `handleVerification` (GET handler) is already correct and unchanged.

### 5. Manual setup — tunnel + Meta dashboard

One-time steps the developer runs to make the webhook reachable:

1. Start the local dev server (`pnpm dev`).
2. Start a Cloudflare tunnel: `cloudflared tunnel --url http://localhost:3001` — copy the public `https://<random>.trycloudflare.com` URL.
3. Meta App dashboard → *WhatsApp → Configuration → Webhook*:
   - **Callback URL**: `https://<tunnel>/api/meta/webhook`
   - **Verify token**: the exact value of `META_WEBHOOK_VERIFY_TOKEN` in `.env`
   - Click **Verify and save** — Meta hits the GET handler, `handleVerification` responds with `hub.challenge`.
   - Subscribe to the **`messages`** field.
4. Meta App dashboard → *WhatsApp → API Setup* → add personal phone number as a **test recipient** (required to receive replies from the test number).

When the cloudflared URL rotates, steps 2–3 must be re-run. For stable URLs, use a named cloudflared tunnel (out of scope).

## Data Flow (Test Mode)

```
User clicks "Use Test Number"
  → channels.connectTestWhatsApp (oRPC, protected)
    → insert channel { type: "whatsapp", waba_id: $META_TEST_WABA_ID, phone_number_id: $META_TEST_PHONE_NUMBER_ID, access_token: $META_SYSTEM_USER_TOKEN }
    → upsert onboarding_state { current_step: 2 }
  → UI invalidates channels.list → card shows "Connected"

User sends WhatsApp message to the Meta test number
  → Meta delivers POST to https://<tunnel>/api/meta/webhook
  → verifySignature(body, X-Hub-Signature-256) with META_APP_SECRET
  → processWhatsAppEvent: lookup channel by whatsapp_business_account_id = entry.id
  → upsert conversation (participant = sender phone)
  → insert message { sender_type: "lead", content, sent_at }
```

## Error Handling

- **`connectTestWhatsApp` with missing env vars**: env is validated at Worker startup via Alchemy bindings — if a var is missing, the Worker fails to boot, which is the desired fail-fast behavior. No per-request validation needed.
- **Invalid signature on webhook**: 401 response. Meta will retry per its own policy.
- **Channel lookup miss** (`ch` undefined in `processWhatsAppEvent`): existing code already `continue`s silently. Kept as-is — acceptable for test mode.

## Testing (E2E Procedure)

1. `pnpm dev` + `cloudflared tunnel --url http://localhost:3001`.
2. Configure Meta dashboard webhook with tunnel URL + verify token (see §5).
3. Sign up / log in → onboarding → WhatsApp card → click **Use Test Number**.
4. Verify DB: `select * from channel where type='whatsapp'` — row has non-null `whatsapp_business_account_id`, `meta_phone_number_id`, `meta_access_token`.
5. From personal WhatsApp (allow-listed as test recipient), send a message to the Meta test number.
6. In the web dev server logs, observe `[meta webhook]` line and absence of `Invalid signature`.
7. Verify DB: `select * from conversation`, `select * from message` — expect one row each.
8. Send a second message from the same number → expect one additional `message` row on the existing `conversation`.

## Known Debt (Out of Scope)

- Encrypt `meta_access_token` at rest.
- Add unique index on `channel(org_id, type)`.
- Existing OAuth path still silently inserts broken rows; needs cleanup before enabling Embedded Signup.
- Named/stable cloudflared tunnel for dev.

## Files Touched

- `packages/infra/alchemy.run.ts` (already done)
- `packages/api/src/routers/channels.ts` — add `connectTestWhatsApp` procedure
- `apps/web/src/components/onboarding/step-connect-channels.tsx` — add "Use Test Number" button
- `apps/web/src/routes/api/meta/webhook.ts` — add `verifySignature`, call it in `handleEvent`
