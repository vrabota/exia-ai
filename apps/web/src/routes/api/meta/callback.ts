import { createDb } from "@exia/db";
import { channel } from "@exia/db/schema/channel";
import { onboardingState } from "@exia/db/schema/onboarding";
import { env } from "@exia/env/server";
import { createFileRoute } from "@tanstack/react-router";

const GRAPH_API = "https://graph.facebook.com/v21.0";

export const Route = createFileRoute("/api/meta/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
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
          // Discover the WABA id via debug_token → granular_scopes. This works with
          // just the whatsapp_business_management scope (no business_management), which
          // is what the OAuth flow requests. /me/businesses would return empty without
          // business_management granted.
          const appAccessToken = `${env.META_APP_ID}|${env.META_APP_SECRET}`;
          const debugRes = await fetch(
            `${GRAPH_API}/debug_token?input_token=${accessToken}&access_token=${appAccessToken}`,
          );
          const debugData = (await debugRes.json()) as {
            data?: {
              granular_scopes?: Array<{ scope: string; target_ids?: string[] }>;
            };
          };
          const wabaScope = debugData.data?.granular_scopes?.find(
            (s) => s.scope === "whatsapp_business_management",
          );
          const wabaId = wabaScope?.target_ids?.[0] ?? null;

          let phoneNumberId: string | null = null;

          if (wabaId) {
            const phoneRes = await fetch(
              `${GRAPH_API}/${wabaId}/phone_numbers?access_token=${accessToken}`,
            );
            const phoneData = (await phoneRes.json()) as { data?: Array<{ id: string }> };
            phoneNumberId = phoneData.data?.[0]?.id ?? null;

            // Subscribe our app to this WABA so Meta delivers webhook events for it.
            // Without this POST, the webhook URL configured in the Meta dashboard will
            // never receive messages for this business.
            const subRes = await fetch(`${GRAPH_API}/${wabaId}/subscribed_apps`, {
              method: "POST",
              headers: { Authorization: `Bearer ${accessToken}` },
            });
            if (!subRes.ok) {
              const errBody = await subRes.text();
              console.error("[meta callback] subscribed_apps failed", {
                wabaId,
                status: subRes.status,
                body: errBody,
              });
            }
          } else {
            console.error("[meta callback] no WABA found in granular_scopes", {
              granularScopes: debugData.data?.granular_scopes,
            });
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
            const igData = (await igRes.json()) as {
              instagram_business_account?: { id: string };
            };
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
      },
    },
  },
});
