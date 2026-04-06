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
