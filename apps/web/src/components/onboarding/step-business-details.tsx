import { Button } from "@exia/ui/components/button";
import { Input } from "@exia/ui/components/input";
import { Label } from "@exia/ui/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@exia/ui/components/select";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { client, orpc } from "@/utils/orpc";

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
      queryClient.invalidateQueries(orpc.onboarding.getState.queryOptions());
    },
  });

  const canSubmit = businessName && industry && teamSize;

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-foreground">Tell Us About Your Business</h2>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="businessName">Business Name *</Label>
          <Input
            id="businessName"
            placeholder="Your business name"
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label>Industry *</Label>
          <Select value={industry} onValueChange={setIndustry}>
            <SelectTrigger>
              <SelectValue placeholder="Select your industry" />
            </SelectTrigger>
            <SelectContent>
              {INDUSTRIES.map((ind) => (
                <SelectItem key={ind} value={ind}>{ind}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>Team members handling messages *</Label>
          <Select value={teamSize} onValueChange={setTeamSize}>
            <SelectTrigger>
              <SelectValue placeholder="Select team size" />
            </SelectTrigger>
            <SelectContent>
              {TEAM_SIZES.map((size) => (
                <SelectItem key={size} value={size}>{size}</SelectItem>
              ))}
            </SelectContent>
          </Select>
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
