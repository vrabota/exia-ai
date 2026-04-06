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
