# MVP Main Flow — Design Spec

## Overview

Build the core flow for the AI Messaging Intelligence Platform: signup/login, organization creation, onboarding wizard with WhatsApp + Instagram Business channel connection, historical message ingestion, and a placeholder dashboard proving end-to-end connectivity.

**Out of scope for this MVP:** AI conversation analysis, revenue-at-risk scoring, action queue, daily reports, team performance, notifications. Dashboard is a proof-of-connection only.

## Tech Stack (existing)

- TanStack Start (fullstack React + SSR)
- Better-Auth (email/password + Facebook social login)
- oRPC (type-safe API)
- Drizzle ORM + Neon Postgres
- pnpm monorepo with Turborepo

---

## 1. Auth + Organization

### Changes to Better-Auth config (`packages/auth`)

- Add the `organization` plugin from Better-Auth
- Add Facebook as a social provider (client ID + secret from Meta App)
- On signup: collect Business Name alongside email/password

### Signup flow

1. User fills in Business Name, Email, Password (or clicks "Continue with Facebook")
2. Better-Auth creates the user account
3. After account creation, auto-create an organization named after the Business Name
4. User is auto-assigned as org owner
5. Redirect to `/onboarding`

### Facebook social login vs. Meta channel connection

These are **two separate flows** using the same Meta App but different purposes:

| | Facebook Login (Auth) | Meta Channel Connection |
|---|---|---|
| Purpose | Authenticate user identity | Authorize access to business messaging data |
| Scopes | `email`, `public_profile` | `whatsapp_business_management`, `whatsapp_business_messaging`, `instagram_manage_messages`, `pages_manage_metadata`, `instagram_basic` |
| Handled by | Better-Auth social provider | Custom OAuth flow |
| Token stored in | Better-Auth `account` table | `channels` table (encrypted) |
| Callback | Better-Auth callback URL | `/api/meta/callback` |

---

## 2. Database Schema

### Conventions

All tables follow the project's DB design rules:
- **UUID primary keys** with `defaultRandom()` — no text/serial IDs
- **Shared timestamps** via `...timestamps` from `packages/db/src/schema/columns.helpers.ts`
- **snake_case** DB column names, **camelCase** TS property names
- **Singular snake_case** table names
- **Indexes** on all foreign keys and frequently filtered columns
- **`onDelete`** behavior on all foreign keys (cascade where child is meaningless without parent)

> **Note:** Better-Auth's organization plugin generates its own tables (organization, member, invitation). Those tables use text IDs by default. We'll configure Better-Auth to use UUID IDs where possible, but the auth-generated tables may not fully match conventions — that's acceptable. Our custom tables below will follow conventions strictly.

### New tables (in `packages/db`)

Column names below are the **DB column names** (snake_case). Drizzle TS properties use camelCase automatically.

#### `organization_setting`
| Column | Type | Notes |
|---|---|---|
| id | uuid | PK, `defaultRandom()` |
| org_id | uuid | FK to organization, unique, `onDelete: cascade`, indexed |
| industry | text | nullable |
| team_size | text | nullable |
| avg_transaction_value | integer | nullable, cents |
| sla_on_time_minutes | integer | default 5 |
| sla_too_slow_minutes | integer | default 30 |
| created_at | timestamp | via `...timestamps` helper |
| updated_at | timestamp | via `...timestamps` helper |

#### `service_category`
| Column | Type | Notes |
|---|---|---|
| id | uuid | PK, `defaultRandom()` |
| org_id | uuid | FK to organization, `onDelete: cascade`, indexed |
| name | text | e.g. "Botox" |
| value | integer | cents |
| created_at | timestamp | via `...timestamps` helper |
| updated_at | timestamp | via `...timestamps` helper |

#### `channel`
| Column | Type | Notes |
|---|---|---|
| id | uuid | PK, `defaultRandom()` |
| org_id | uuid | FK to organization, `onDelete: cascade`, indexed |
| type | text | `whatsapp` or `instagram` |
| meta_access_token | text | encrypted |
| meta_page_id | text | nullable |
| meta_phone_number_id | text | nullable, WhatsApp only |
| whatsapp_business_account_id | text | nullable, WhatsApp only |
| instagram_user_id | text | nullable, Instagram only |
| status | text | `connected` or `disconnected`, indexed |
| connected_at | timestamp | |
| created_at | timestamp | via `...timestamps` helper |
| updated_at | timestamp | via `...timestamps` helper |

#### `onboarding_state`
| Column | Type | Notes |
|---|---|---|
| id | uuid | PK, `defaultRandom()` |
| org_id | uuid | FK to organization, unique, `onDelete: cascade`, indexed |
| current_step | integer | 1-5 |
| completed | boolean | default false |
| import_status | text | `pending`, `in_progress`, `completed`, `failed` |
| messages_imported | integer | default 0 |
| created_at | timestamp | via `...timestamps` helper |
| updated_at | timestamp | via `...timestamps` helper |

#### `conversation`
| Column | Type | Notes |
|---|---|---|
| id | uuid | PK, `defaultRandom()` |
| org_id | uuid | FK to organization, `onDelete: cascade`, indexed |
| channel_id | uuid | FK to channel, `onDelete: cascade`, indexed |
| platform_conversation_id | text | |
| participant_name | text | nullable |
| participant_platform_id | text | |
| last_message_at | timestamp | nullable |
| status | text | `active`, `cold`, `dead`, indexed |
| created_at | timestamp | via `...timestamps` helper |
| updated_at | timestamp | via `...timestamps` helper |

#### `message`
| Column | Type | Notes |
|---|---|---|
| id | uuid | PK, `defaultRandom()` |
| conversation_id | uuid | FK to conversation, `onDelete: cascade`, indexed |
| platform_message_id | text | |
| sender_type | text | `business` or `lead` |
| content | text | |
| sent_at | timestamp | message timestamp from platform |
| media_type | text | nullable |
| media_url | text | nullable |
| created_at | timestamp | via `...timestamps` helper |
| updated_at | timestamp | via `...timestamps` helper |

---

## 3. Meta App Setup Instructions

These steps must be completed before the OAuth flow works:

1. Go to [developers.facebook.com](https://developers.facebook.com) and create a new App (type: **Business**)
2. Add these products to the app:
   - **Facebook Login for Business**
   - **WhatsApp**
   - **Instagram**
3. In Facebook Login settings, add OAuth redirect URI: `{APP_URL}/api/meta/callback`
4. In App Settings > Basic, note down:
   - **App ID** -> env var `META_APP_ID`
   - **App Secret** -> env var `META_APP_SECRET`
5. For WhatsApp:
   - Link a Meta Business Account
   - Add a test phone number (provided by Meta in test mode)
   - Note the **WhatsApp Business Account ID** and **Phone Number ID** from the dashboard
6. For Instagram:
   - Ensure you have an Instagram Business or Creator account linked to a Facebook Page
   - The Facebook Page must be linked to the Meta App's Business Account
7. In test mode, add your Facebook account as a tester under App Roles
8. Set env vars:
   - `META_APP_ID`
   - `META_APP_SECRET`
   - `META_WEBHOOK_VERIFY_TOKEN` (any random string you choose)

**For production:** Submit the app for Meta App Review requesting `whatsapp_business_management`, `whatsapp_business_messaging`, `instagram_manage_messages`, `pages_manage_metadata`, and `instagram_basic` permissions.

---

## 4. Meta OAuth Connection Flow

Same pattern for both channels, different scopes.

### Flow

1. User clicks "Connect WhatsApp" or "Connect Instagram" in onboarding Step 1
2. Frontend calls `channels.getConnectUrl({ type: "whatsapp" | "instagram" })`
3. API builds the Facebook Login URL:
   ```
   https://www.facebook.com/v21.0/dialog/oauth?
     client_id={META_APP_ID}&
     redirect_uri={APP_URL}/api/meta/callback&
     scope={scopes}&
     state={encrypted: org_id, channel_type, csrf_token}
   ```
   - WhatsApp scopes: `whatsapp_business_management,whatsapp_business_messaging`
   - Instagram scopes: `instagram_manage_messages,pages_manage_metadata,instagram_basic`
4. User authorizes in Meta's popup
5. Meta redirects to `/api/meta/callback?code=...&state=...`
6. Callback handler:
   a. Verify state (CSRF check)
   b. Exchange code for short-lived token: `POST https://graph.facebook.com/v21.0/oauth/access_token`
   c. Exchange for long-lived token: `GET https://graph.facebook.com/v21.0/oauth/access_token?grant_type=fb_exchange_token&...`
   d. Fetch connected assets:
      - **WhatsApp:** `GET /me/businesses` -> get WABA ID -> get phone numbers
      - **Instagram:** `GET /me/accounts` -> get Page ID -> `GET /{page_id}?fields=instagram_business_account` -> get IG user ID
   e. Store token + IDs in `channels` table
   f. Redirect to onboarding with success status

### Token notes
- Long-lived user tokens last 60 days
- For MVP: store and use as-is. Token refresh before expiry is a post-MVP concern.

---

## 5. Message Ingestion

### Historical import (onboarding Step 5)

Triggered when user reaches Step 5. An async in-process task per connected channel (no separate job queue for MVP):

**WhatsApp:**
- `GET /{whatsapp_business_account_id}/conversations` (paginated)
- For each conversation: `GET /{conversation_id}/messages`
- Limitation: only messages from the last 30 days that went through the Cloud API (not phone-local messages)

**Instagram:**
- `GET /{ig_user_id}/conversations` (paginated)
- For each conversation: `GET /{conversation_id}/messages`
- Returns DM threads, up to ~60 days of history

**Progress tracking:**
- Job updates `onboarding_state.messages_imported` as it processes
- Frontend polls `onboarding.getImportProgress` every 3 seconds to update progress bar
- On completion: set `onboarding_state.import_status = 'completed'`, `onboarding_state.completed = true`
- "Go to Dashboard" button activates when import completes

### Real-time webhooks (post-onboarding)

**Webhook endpoint:** `GET/POST /api/meta/webhook`

- `GET` — webhook verification (Meta sends a challenge with the verify token)
- `POST` — receives message events, verifies signature against App Secret

**Setup:**
- In Meta App dashboard, subscribe to webhook events:
  - WhatsApp: `messages` field on the WhatsApp Business Account
  - Instagram: `messages` field on the Instagram page subscription
- Set webhook URL: `{APP_URL}/api/meta/webhook`
- Set verify token: value of `META_WEBHOOK_VERIFY_TOKEN` env var

**Processing:**
- Parse incoming event (WhatsApp and Instagram have different payload formats)
- Match to existing conversation or create new one
- Store message in `messages` table
- Update `conversations.last_message_at`

---

## 6. Onboarding Wizard

### Route: `/onboarding`

5-step wizard. State persisted in DB so user can resume.

**Step 1 — Connect Channels:**
- Shows WhatsApp and Instagram cards
- Each has a "Connect" button that triggers the OAuth flow
- Connected channels show a green checkmark
- At least one channel must be connected to proceed

**Step 2 — Business Details:**
- Business Name (pre-filled from signup)
- Industry (dropdown)
- Team members handling messages (dropdown: 1, 2-5, 6-10, 10+)

**Step 3 — Deal Values:**
- Average transaction value (required, number input with $ prefix)
- Service categories (optional, dynamic list: name + value pairs, "Add another service" button)

**Step 4 — Response Time:**
- On time threshold (dropdown: 1, 2, 5, 10, 15 minutes)
- Too slow threshold (dropdown: 15, 30, 60, 120 minutes)
- Visual bar showing the zones (on time / slow / too slow)

**Step 5 — All Set:**
- Summary card showing connected channels, business name, avg deal value, response time config
- Import progress bar + status text
- "Go to Dashboard" button (enabled when import completes)

### Navigation
- Back button on steps 2-5
- Cannot skip forward
- Step progression saved to DB on each "Continue"

---

## 7. Route Structure & Guards

### Routes
| Path | Access |
|---|---|
| `/` | Public landing page (existing) |
| `/login` | Public (redirect if authenticated) |
| `/onboarding` | Auth required, onboarding incomplete |
| `/dashboard` | Auth required, onboarding complete |

### Guards (implemented in route `beforeLoad`)
- Unauthenticated -> `/login`
- Authenticated + onboarding incomplete -> `/onboarding`
- Authenticated + onboarding complete + hits `/onboarding` -> `/dashboard`
- Authenticated + hits `/login` -> redirect based on onboarding status

---

## 8. API Layer (oRPC Routers)

### `onboarding` router (protected)
- `getState()` -> `{ currentStep, completed, importStatus, messagesImported }`
- `updateBusinessDetails({ businessName, industry, teamSize })` -> void
- `updateDealValues({ avgTransactionValue, serviceCategories })` -> void
- `updateResponseTime({ slaOnTimeMinutes, slaTooSlowMinutes })` -> void
- `startImport()` -> void (triggers background job)
- `getImportProgress()` -> `{ importStatus, messagesImported }`

### `channels` router (protected)
- `list()` -> `Channel[]`
- `getConnectUrl({ type: "whatsapp" | "instagram" })` -> `{ url: string }`
- `disconnect({ channelId })` -> void

### `dashboard` router (protected)
- `getStats()` -> `{ totalConversations, totalMessages, lastSyncAt, connectedChannels }`
- `getRecentMessages({ limit?, cursor? })` -> `{ messages: Message[], nextCursor? }`

### Raw HTTP endpoints (not oRPC)
- `GET /api/meta/webhook` — webhook verification
- `POST /api/meta/webhook` — incoming message events
- `GET /api/meta/callback` — OAuth callback

---

## 9. Environment Variables

New env vars required:

```
META_APP_ID=
META_APP_SECRET=
META_WEBHOOK_VERIFY_TOKEN=
```

Add to `packages/env` validation schema.

---

## 10. Background Jobs

For MVP, use a simple approach: trigger the import as an async function call within the API handler (no separate job queue). The import runs in-process on the server.

Post-MVP: move to a proper job queue (BullMQ or similar) for reliability and retry logic.

---

## 11. Placeholder Dashboard

Route: `/dashboard`

Three sections:

1. **Connected Channels** — cards showing each connected channel with status badge and channel icon
2. **Stats Bar** — total conversations, total messages, last sync time
3. **Recent Messages** — scrollable list showing: timestamp, sender name, channel icon (WA/IG), message preview (truncated to ~100 chars), sender type badge (business/lead)

No filtering, no search, no pagination beyond a simple "load more" — just proof the data is flowing.
