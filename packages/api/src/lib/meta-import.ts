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

      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      const firstMsg = msgData.data[0]!;
      const participantId = firstMsg.from === ch.metaPhoneNumberId ? firstMsg.to : firstMsg.from;

      const [newConv] = await db
        .insert(conversation)
        .values({
          orgId,
          channelId: ch.id,
          platformConversationId: conv.id,
          participantPlatformId: participantId,
          lastMessageAt: new Date(Number(firstMsg.timestamp) * 1000),
          status: "active",
        })
        .returning();

      for (const msg of msgData.data) {
        const isBusiness = msg.from === ch.metaPhoneNumberId;
        await db.insert(message).values({
          // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
          conversationId: newConv!.id,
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

      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      const firstInstagramMsg = msgData.data[0]!;
      const participant = conv.participants?.data?.find((p) => p.id !== ch.instagramUserId);
      const participantId = participant?.id ?? firstInstagramMsg.from.id;
      const participantName = participant?.username ?? null;

      const [newConv] = await db
        .insert(conversation)
        .values({
          orgId,
          channelId: ch.id,
          platformConversationId: conv.id,
          participantPlatformId: participantId,
          participantName,
          lastMessageAt: new Date(firstInstagramMsg.created_time),
          status: "active",
        })
        .returning();

      for (const msg of msgData.data) {
        const isBusiness = msg.from.id === ch.instagramUserId;
        await db.insert(message).values({
          // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
          conversationId: newConv!.id,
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
