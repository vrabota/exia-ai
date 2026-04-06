import { useQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";

import { getUser } from "@/functions/get-user";
import { orpc } from "@/utils/orpc";

export const Route = createFileRoute("/dashboard")({
  component: DashboardPage,
  beforeLoad: async () => {
    const session = await getUser();
    if (!session) {
      throw redirect({ to: "/login" });
    }
    return { session };
  },
});

function DashboardPage() {
  const stats = useQuery(orpc.dashboard.getStats.queryOptions());
  const recentMessages = useQuery(orpc.dashboard.getRecentMessages.queryOptions());

  return (
    <div className="mx-auto max-w-4xl p-6 space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      {/* Stats Bar */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Conversations</p>
          <p className="text-2xl font-bold">{stats.data?.totalConversations ?? 0}</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Messages</p>
          <p className="text-2xl font-bold">{stats.data?.totalMessages ?? 0}</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">Last Sync</p>
          <p className="text-sm font-medium">
            {stats.data?.lastSyncAt
              ? new Date(stats.data.lastSyncAt).toLocaleString()
              : "Never"}
          </p>
        </div>
      </div>

      {/* Connected Channels */}
      <div className="rounded-lg border p-4">
        <h2 className="font-semibold mb-2">Connected Channels</h2>
        <div className="flex gap-2">
          {stats.data?.connectedChannels?.map((ch) => (
            <span
              key={ch.id}
              className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-sm text-green-800"
            >
              {ch.type === "whatsapp" ? "WhatsApp" : "Instagram"}
            </span>
          ))}
          {!stats.data?.connectedChannels?.length && (
            <span className="text-sm text-muted-foreground">No channels connected</span>
          )}
        </div>
      </div>

      {/* Recent Messages */}
      <div className="rounded-lg border p-4">
        <h2 className="font-semibold mb-2">Recent Messages</h2>
        {recentMessages.data?.messages?.length ? (
          <div className="space-y-2">
            {recentMessages.data.messages.map((msg) => (
              <div key={msg.id} className="flex items-start gap-3 border-b pb-2 last:border-0">
                <span className="shrink-0 text-xs mt-1">
                  {msg.channelType === "whatsapp" ? "WA" : "IG"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{msg.participantName ?? "Unknown"}</span>
                    <span className="text-xs text-muted-foreground">
                      {msg.senderType === "business" ? "Business" : "Lead"}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground truncate">{msg.content}</p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {new Date(msg.sentAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No messages yet</p>
        )}
      </div>
    </div>
  );
}
