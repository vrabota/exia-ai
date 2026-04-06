import { Button } from "@exia/ui/components/button";
import { useMutation, useQuery } from "@tanstack/react-query";

import { orpc, client } from "@/utils/orpc";

export default function StepConnectChannels() {
  const channels = useQuery(orpc.channels.list.queryOptions());

  const connectMutation = useMutation({
    mutationFn: async (type: "whatsapp" | "instagram") => {
      const result = await client.channels.getConnectUrl({ type });
      window.location.href = result.url;
    },
  });

  const hasWhatsApp = channels.data?.some((ch) => ch.type === "whatsapp");
  const hasInstagram = channels.data?.some((ch) => ch.type === "instagram");
  const hasAnyChannel = hasWhatsApp || hasInstagram;

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold">Connect Your Messaging Accounts</h2>
        <p className="text-muted-foreground mt-2">
          Link your WhatsApp and Instagram so we can start analysing your conversations. You can connect one or both.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-lg border p-6 text-center space-y-4">
          <p className="font-semibold">WhatsApp</p>
          {hasWhatsApp ? (
            <p className="text-green-600 text-sm">Connected</p>
          ) : (
            <Button
              onClick={() => connectMutation.mutate("whatsapp")}
              disabled={connectMutation.isPending}
            >
              Connect WhatsApp
            </Button>
          )}
        </div>
        <div className="rounded-lg border p-6 text-center space-y-4">
          <p className="font-semibold">Instagram</p>
          {hasInstagram ? (
            <p className="text-green-600 text-sm">Connected</p>
          ) : (
            <Button
              onClick={() => connectMutation.mutate("instagram")}
              disabled={connectMutation.isPending}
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
        <Button disabled={!hasAnyChannel}>Continue</Button>
      </div>
    </div>
  );
}
