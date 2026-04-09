import { Button } from "@exia/ui/components/button";
import { Progress } from "@exia/ui/components/progress";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Check, Instagram, MessageCircle } from "lucide-react";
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
      queryClient.invalidateQueries(orpc.onboarding.getImportProgress.queryOptions());
    },
  });

  useEffect(() => {
    if (progress.data?.importStatus === "pending") {
      startImport.mutate();
    }
  }, [progress.data?.importStatus]);

  const isComplete = progress.data?.importStatus === "completed";
  const isImporting = progress.data?.importStatus === "in_progress";
  const isFailed = progress.data?.importStatus === "failed";

  const hasWhatsApp = channels.data?.some((ch) => ch.type === "whatsapp");
  const hasInstagram = channels.data?.some((ch) => ch.type === "instagram");

  return (
    <div className="space-y-6 text-center">
      <div className="flex justify-center">
        <div
          className="h-20 w-20 rounded-full flex items-center justify-center"
          style={{ backgroundColor: "hsl(152 35% 52% / 0.15)" }}
        >
          <Check className="h-10 w-10 text-success" />
        </div>
      </div>

      <h2 className="text-2xl font-bold text-foreground">You're All Set!</h2>

      {/* Summary card */}
      <div className="rounded-xl border border-border bg-card p-5 text-left space-y-3">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground font-medium w-40">Connected channels</span>
          <div className="flex gap-2">
            {hasWhatsApp && (
              <span className="inline-flex items-center gap-1 bg-whatsapp-soft text-whatsapp text-xs rounded-full px-2 py-0.5 font-medium">
                <MessageCircle className="h-3 w-3" /> WhatsApp
              </span>
            )}
            {hasInstagram && (
              <span className="inline-flex items-center gap-1 bg-instagram-soft text-instagram text-xs rounded-full px-2 py-0.5 font-medium">
                <Instagram className="h-3 w-3" /> Instagram
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground font-medium w-40">Messages imported</span>
          <span className="text-foreground font-medium">{progress.data?.messagesImported ?? 0}</span>
        </div>
      </div>

      {/* Import progress */}
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          {isImporting && "Importing your conversations… this usually takes a few minutes."}
          {isComplete && "Import complete!"}
          {isFailed && "Import failed. You can proceed anyway."}
        </p>
        <Progress value={isComplete ? 100 : isFailed ? 100 : isImporting ? 60 : 0} className="h-2" />
      </div>

      <Button
        size="lg"
        className="w-full gradient-brand text-white hover:opacity-90"
        onClick={() => navigate({ to: "/dashboard" })}
      >
        Go to Dashboard
      </Button>
    </div>
  );
}
