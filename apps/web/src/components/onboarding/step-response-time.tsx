import { Button } from "@exia/ui/components/button";
import { Label } from "@exia/ui/components/label";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { client } from "@/utils/orpc";

const ON_TIME_OPTIONS = [1, 2, 5, 10, 15];
const TOO_SLOW_OPTIONS = [15, 30, 60, 120];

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
      queryClient.invalidateQueries({ queryKey: ["onboarding"] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold">Set Your Response Time Expectations</h2>
        <p className="text-muted-foreground mt-2">
          We'll flag conversations where your team is too slow to respond.
        </p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label>On time — Under</Label>
          <select
            className="w-full rounded-md border px-3 py-2"
            value={onTime}
            onChange={(e) => setOnTime(Number(e.target.value))}
          >
            {ON_TIME_OPTIONS.map((min) => (
              <option key={min} value={min}>
                {min} minutes
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <Label>Slow — {onTime} to {tooSlow} minutes</Label>
          <p className="text-xs text-muted-foreground">
            Auto-calculated between On Time and Too Slow thresholds
          </p>
        </div>

        <div className="space-y-2">
          <Label>Too slow — Over</Label>
          <select
            className="w-full rounded-md border px-3 py-2"
            value={tooSlow}
            onChange={(e) => setTooSlow(Number(e.target.value))}
          >
            {TOO_SLOW_OPTIONS.filter((min) => min > onTime).map((min) => (
              <option key={min} value={min}>
                {min} minutes
              </option>
            ))}
          </select>
        </div>

        {/* Visual zone bar */}
        <div className="space-y-1">
          <p className="text-sm font-medium">Response Time Zones</p>
          <div className="flex h-6 rounded overflow-hidden text-xs text-white">
            <div className="bg-green-500 flex items-center justify-center" style={{ flex: onTime }}>
              On time
            </div>
            <div className="bg-yellow-500 flex items-center justify-center" style={{ flex: tooSlow - onTime }}>
              Slow
            </div>
            <div className="bg-red-500 flex items-center justify-center" style={{ flex: tooSlow }}>
              Too slow
            </div>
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
