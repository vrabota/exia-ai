import { Button } from "@exia/ui/components/button";
import { Input } from "@exia/ui/components/input";
import { Label } from "@exia/ui/components/label";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { client } from "@/utils/orpc";

export default function StepDealValues() {
  const queryClient = useQueryClient();
  const [avgValue, setAvgValue] = useState("");
  const [categories, setCategories] = useState<Array<{ name: string; value: string }>>([]);

  const mutation = useMutation({
    mutationFn: () =>
      client.onboarding.updateDealValues({
        avgTransactionValue: Math.round(Number(avgValue) * 100),
        serviceCategories: categories
          .filter((c) => c.name && c.value)
          .map((c) => ({ name: c.name, value: Math.round(Number(c.value) * 100) })),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["onboarding"] });
    },
  });

  const addCategory = () => {
    setCategories([...categories, { name: "", value: "" }]);
  };

  const updateCategory = (index: number, field: "name" | "value", val: string) => {
    const updated = [...categories];
    updated[index] = { ...updated[index], [field]: val };
    setCategories(updated);
  };

  const canSubmit = avgValue && Number(avgValue) > 0;

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold">What Are Your Services Worth?</h2>
        <p className="text-muted-foreground mt-2">
          We use this to estimate the revenue at risk when leads go cold.
        </p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label>Average transaction value *</Label>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">$</span>
            <Input
              type="number"
              placeholder="e.g. 500"
              value={avgValue}
              onChange={(e) => setAvgValue(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Service categories (optional)</Label>
          {categories.map((cat, i) => (
            <div key={i} className="flex gap-2">
              <Input
                placeholder="e.g. Botox"
                value={cat.name}
                onChange={(e) => updateCategory(i, "name", e.target.value)}
              />
              <div className="flex items-center gap-1">
                <span className="text-muted-foreground">$</span>
                <Input
                  type="number"
                  placeholder="500"
                  value={cat.value}
                  onChange={(e) => updateCategory(i, "value", e.target.value)}
                />
              </div>
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={addCategory}>
            + Add another service
          </Button>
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
