import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { channel } from "@exia/db/schema/channel";
import { env } from "@exia/env/server";

import { protectedProcedure } from "../index";

const META_GRAPH_URL = "https://www.facebook.com/v21.0/dialog/oauth";

export const channelsRouter = {
  list: protectedProcedure.handler(async ({ context }) => {
    const orgId = context.session.session.activeOrganizationId;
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
      const orgId = context.session.session.activeOrganizationId;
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
      const orgId = context.session.session.activeOrganizationId;
      if (!orgId) throw new Error("No active organization");

      await context.db
        .delete(channel)
        .where(and(eq(channel.id, input.channelId), eq(channel.orgId, orgId)));
    }),
};
