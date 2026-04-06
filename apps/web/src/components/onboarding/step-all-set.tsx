import { Button } from "@exia/ui/components/button";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { orpc, client } from "@/utils/orpc";

export default function StepAllSet() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const channels = useQuery(orpc.channels.list.queryOptions());
  const progress = useQuery({
    ...orpc.onboarding.getImportProgress.queryOptions(),
    refetchInterval: (query) => {
      const data = query.state.data;
      return data?.importStatus === "in_progress" ? 3000 : false;
    },
  });

  const startImport = useMutation({
    mutationFn: () => client.onboarding.startImport(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["onboarding"] });
    },
  });

  // Auto-start import on mount
  useEffect(() => {
    if (progress.data?.importStatus === "pending") {
      startImport.mutate();
    }
  }, [progress.data?.importStatus]);

  const isComplete = progress.data?.importStatus === "completed";
  const isImporting = progress.data?.importStatus === "in_progress";
  const isFailed = progress.data?.importStatus === "failed";

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold">You're All Set!</h2>
      </div>

      {/* Summary card */}
      <div className="rounded-lg border p-4 space-y-2">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Connected channels</span>
          <div className="flex gap-1">
            {channels.data?.map((ch) => (
              <span
                key={ch.id}
                className="inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800"
              >
                {ch.type === "whatsapp" ? "WhatsApp" : "Instagram"}
              </span>
            ))}
          </div>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Messages imported</span>
          <span className="font-medium">{progress.data?.messagesImported ?? 0}</span>
        </div>
      </div>

      {/* Import progress */}
      <div className="space-y-2">
        <p className="text-center text-sm">
          {isImporting && "Importing messages..."}
          {isComplete && "Import complete!"}
          {isFailed && "Import failed. You can proceed anyway."}
        </p>
        <div className="h-2 rounded bg-gray-200 overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ${isComplete ? "bg-gray-800 w-full" : isFailed ? "bg-red-500 w-full" : "bg-gray-800 animate-pulse"}`}
            style={isImporting ? { width: "60%" } : undefined}
          />
        </div>
      </div>

      <Button
        className="w-full"
        disabled={isImporting}
        onClick={() => navigate({ to: "/dashboard" })}
      >
        Go to Dashboard
      </Button>
    </div>
  );
}
