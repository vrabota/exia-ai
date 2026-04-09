import { Button } from "@exia/ui/components/button";
import { Label } from "@exia/ui/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@exia/ui/components/select";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { client, orpc } from "@/utils/orpc";

const ON_TIME_OPTIONS = [
  { label: "2 minutes", value: "2" },
  { label: "5 minutes", value: "5" },
  { label: "10 minutes", value: "10" },
  { label: "15 minutes", value: "15" },
  { label: "30 minutes", value: "30" },
];

const TOO_SLOW_OPTIONS = [
  { label: "30 minutes", value: "30" },
  { label: "1 hour", value: "60" },
  { label: "2 hours", value: "120" },
  { label: "4 hours", value: "240" },
];

export default function StepResponseTime() {
  const queryClient = useQueryClient();
  const [onTime, setOnTime] = useState(5);
  const [tooSlow, setTooSlow] = useState(30);

  const mutation = useMutation({
    mutationFn: () =>
      client.onboarding.updateResponseTime({
        slaOnTimeMinutes: onTime,
        slaTooSlowMinutes: tooSlow,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries(orpc.onboarding.getState.queryOptions());
    },
  });

  const total = tooSlow + 20;
  const greenPct = Math.min((onTime / total) * 100, 40);
  const amberPct = Math.min(((tooSlow - onTime) / total) * 100, 40);
  const redPct = 100 - greenPct - amberPct;

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-foreground">Set Your Response Time Expectations</h2>
        <p className="text-muted-foreground mt-2">
          We'll flag conversations where your team is too slow to respond.
        </p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label>On time — Under</Label>
          <Select value={String(onTime)} onValueChange={(v) => setOnTime(Number(v))}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ON_TIME_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>Slow — {onTime} to {tooSlow} minutes</Label>
          <div className="text-xs text-muted-foreground">Auto-calculated between On Time and Too Slow thresholds</div>
        </div>

        <div className="space-y-2">
          <Label>Too slow — Over</Label>
          <Select value={String(tooSlow)} onValueChange={(v) => setTooSlow(Number(v))}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TOO_SLOW_OPTIONS.filter((o) => Number(o.value) > onTime).map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Visual SLA bar */}
      <div className="space-y-2">
        <Label className="text-xs">Response Time Zones</Label>
        <div className="flex h-6 rounded-lg overflow-hidden border border-border">
          <div
            className="flex items-center justify-center text-[10px] font-semibold text-white transition-all"
            style={{ width: `${greenPct}%`, backgroundColor: "hsl(152, 35%, 52%)" }}
          >
            On time
          </div>
          <div
            className="flex items-center justify-center text-[10px] font-semibold text-white transition-all"
            style={{ width: `${amberPct}%`, backgroundColor: "hsl(38, 55%, 58%)" }}
          >
            Slow
          </div>
          <div
            className="flex items-center justify-center text-[10px] font-semibold text-white transition-all"
            style={{ width: `${redPct}%`, backgroundColor: "hsl(0, 50%, 62%)" }}
          >
            Too slow
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
          {mutation.isPending ? "Saving..." : "Continue"}
        </Button>
      </div>
    </div>
  );
}
