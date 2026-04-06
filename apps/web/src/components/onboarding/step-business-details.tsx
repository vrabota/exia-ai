import { Button } from "@exia/ui/components/button";
import { Input } from "@exia/ui/components/input";
import { Label } from "@exia/ui/components/label";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { client } from "@/utils/orpc";

const INDUSTRIES = [
  "Medical Aesthetics & Clinics",
  "Real Estate",
  "Wedding Vendors",
  "Fitness & Personal Training",
  "Home Services",
  "Education & Coaching",
  "E-commerce",
  "Automotive",
  "Hospitality",
  "Other",
];

const TEAM_SIZES = ["1", "2-5", "6-10", "10+"];

export default function StepBusinessDetails() {
  const queryClient = useQueryClient();
  const [businessName, setBusinessName] = useState("");
  const [industry, setIndustry] = useState("");
  const [teamSize, setTeamSize] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      client.onboarding.updateBusinessDetails({ businessName, industry, teamSize }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["onboarding"] });
    },
  });

  const canSubmit = businessName && industry && teamSize;

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold">Tell Us About Your Business</h2>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label>Business Name *</Label>
          <Input
            placeholder="Your business name"
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label>Industry *</Label>
          <select
            className="w-full rounded-md border px-3 py-2"
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
          >
            <option value="">Select your industry</option>
            {INDUSTRIES.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <Label>Team members handling messages *</Label>
          <select
            className="w-full rounded-md border px-3 py-2"
            value={teamSize}
            onChange={(e) => setTeamSize(e.target.value)}
          >
            <option value="">Select team size</option>
            {TEAM_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex justify-end">
        <Button onClick={() => mutation.mutate()} disabled={!canSubmit || mutation.isPending}>
          {mutation.isPending ? "Saving..." : "Continue"}
        </Button>
      </div>
    </div>
  );
}
