import { Button } from "@exia/ui/components/button";
import { Dialog, DialogContent } from "@exia/ui/components/dialog";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Instagram, Loader2, MessageCircle } from "lucide-react";
import { useState } from "react";

import { orpc, client } from "@/utils/orpc";

export default function StepConnectChannels() {
  const queryClient = useQueryClient();
  const channels = useQuery(orpc.channels.list.queryOptions());
  const [connectingType, setConnectingType] = useState<"whatsapp" | "instagram" | null>(null);

  const connectMutation = useMutation({
    mutationFn: async (type: "whatsapp" | "instagram") => {
      setConnectingType(type);
      const result = await client.channels.getConnectUrl({ type });
      window.location.href = result.url;
    },
  });

  const connectTestMutation = useMutation({
    mutationFn: async () => {
      await client.channels.connectTestWhatsApp();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orpc.channels.list.queryKey() });
      queryClient.invalidateQueries(orpc.onboarding.getState.queryOptions());
    },
  });

  const hasWhatsApp = channels.data?.some((ch) => ch.type === "whatsapp");
  const hasInstagram = channels.data?.some((ch) => ch.type === "instagram");
  const hasAnyChannel = hasWhatsApp || hasInstagram;

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-foreground">Connect Your Messaging Accounts</h2>
        <p className="text-muted-foreground mt-2">
          Link your WhatsApp and Instagram so we can start analysing your conversations. You can connect one or both.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* WhatsApp Card */}
        <div className="rounded-xl border border-border bg-card p-6 flex flex-col items-center gap-4 text-center">
          <div className="h-14 w-14 rounded-full flex items-center justify-center bg-whatsapp-soft">
            <MessageCircle className="h-7 w-7 text-whatsapp" />
          </div>
          <h3 className="font-semibold text-foreground text-lg">WhatsApp</h3>
          {hasWhatsApp ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-whatsapp-soft px-3 py-1 text-sm font-medium text-whatsapp">
              <Check className="h-3.5 w-3.5" /> Connected
            </span>
          ) : (
            <div className="w-full space-y-2">
              <Button
                onClick={() => connectMutation.mutate("whatsapp")}
                disabled={connectMutation.isPending || connectTestMutation.isPending}
                className="w-full"
                style={{ backgroundColor: "hsl(142, 69%, 40%)", color: "#fff" }}
              >
                Connect WhatsApp
              </Button>
              <Button
                variant="outline"
                onClick={() => connectTestMutation.mutate()}
                disabled={connectMutation.isPending || connectTestMutation.isPending}
                className="w-full"
              >
                {connectTestMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Use Test Number"
                )}
              </Button>
            </div>
          )}
        </div>

        {/* Instagram Card */}
        <div className="rounded-xl border border-border bg-card p-6 flex flex-col items-center gap-4 text-center">
          <div className="h-14 w-14 rounded-full flex items-center justify-center bg-instagram-soft">
            <Instagram className="h-7 w-7 text-instagram" />
          </div>
          <h3 className="font-semibold text-foreground text-lg">Instagram</h3>
          {hasInstagram ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-instagram-soft px-3 py-1 text-sm font-medium text-instagram">
              <Check className="h-3.5 w-3.5" /> Connected
            </span>
          ) : (
            <Button
              onClick={() => connectMutation.mutate("instagram")}
              disabled={connectMutation.isPending}
              className="w-full"
              style={{ backgroundColor: "hsl(330, 81%, 55%)", color: "#fff" }}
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
        <Button
          disabled={!hasAnyChannel}
          onClick={() =>
            queryClient.invalidateQueries(orpc.onboarding.getState.queryOptions())
          }
        >
          Continue
        </Button>
      </div>

      {/* OAuth connecting dialog */}
      <Dialog open={connectMutation.isPending} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-sm text-center" showCloseButton={false}>
          <div className="flex flex-col items-center gap-3 py-6">
            <Loader2 className={`h-8 w-8 animate-spin ${connectingType === "instagram" ? "text-instagram" : "text-whatsapp"}`} />
            <p className="font-medium text-foreground">Redirecting to Facebook…</p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
