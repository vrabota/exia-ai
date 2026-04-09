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

async function handleEvent({ request }: { request: Request }) {
  const body = await request.text();
  const signature = request.headers.get("x-hub-signature-256");
  if (!(await verifySignature(body, signature))) {
    console.error("[meta webhook] invalid signature");
    return new Response("Invalid signature", { status: 401 });
  }
  const payload = JSON.parse(body) as Record<string, unknown>;
  const db = createDb();
  const object = payload.object as string;
  console.log("[meta webhook]", { object });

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
        const existing = await db
          .select()
          .from(conversation)
          .where(
            and(
              eq(conversation.channelId, ch.id),
              eq(conversation.participantPlatformId, from),
            ),
          )
          .limit(1);

        let conv = existing[0];

        if (!conv) {
          const inserted = await db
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
          conv = inserted[0];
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

    // Find the channel by IG user ID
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

      const participantId = isBusiness
        ? (event.recipient as Record<string, string>)?.id
        : senderId;

      const existing = await db
        .select()
        .from(conversation)
        .where(
          and(
            eq(conversation.channelId, ch.id),
            eq(conversation.participantPlatformId, participantId),
          ),
        )
        .limit(1);

      let conv = existing[0];

      if (!conv) {
        const inserted = await db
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
        conv = inserted[0];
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
