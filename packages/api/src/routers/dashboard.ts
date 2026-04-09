import { count, desc, eq, max } from "drizzle-orm";

import { channel } from "@exia/db/schema/channel";
import { conversation, message } from "@exia/db/schema/conversation";

import { protectedProcedure } from "../index";

export const dashboardRouter = {
  getStats: protectedProcedure.handler(async ({ context }) => {
    const orgId = context.session.session.activeOrganizationId;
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
    const orgId = context.session.session.activeOrganizationId;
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
