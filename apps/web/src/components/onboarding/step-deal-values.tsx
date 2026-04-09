import { Button } from "@exia/ui/components/button";
import { Input } from "@exia/ui/components/input";
import { Label } from "@exia/ui/components/label";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { useState } from "react";

import { client, orpc } from "@/utils/orpc";

export default function StepDealValues() {
  const queryClient = useQueryClient();
  const [avgValue, setAvgValue] = useState("");
  const [categories, setCategories] = useState<Array<{ name: string; value: string }>>([
    { name: "", value: "" },
  ]);

  const mutation = useMutation({
    mutationFn: () =>
      client.onboarding.updateDealValues({
        avgTransactionValue: Math.round(Number(avgValue) * 100),
        serviceCategories: categories
          .filter((c) => c.name && c.value)
          .map((c) => ({ name: c.name, value: Math.round(Number(c.value) * 100) })),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries(orpc.onboarding.getState.queryOptions());
    },
  });

  const addCategory = () => {
    if (categories.length < 10) {
      setCategories([...categories, { name: "", value: "" }]);
    }
  };

  const removeCategory = (index: number) => {
    setCategories(categories.filter((_, i) => i !== index));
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
        <h2 className="text-2xl font-bold text-foreground">What Are Your Services Worth?</h2>
        <p className="text-muted-foreground mt-2">
          We use this to estimate the revenue at risk when leads go cold.
        </p>
      </div>

      <div className="space-y-2">
        <Label>Average transaction value *</Label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">$</span>
          <Input
            type="number"
            placeholder="e.g. 500"
            value={avgValue}
            onChange={(e) => setAvgValue(e.target.value)}
            className="pl-7"
          />
        </div>
      </div>

      <div className="space-y-3">
        <Label>Service categories (optional)</Label>
        {categories.map((cat, i) => (
          <div key={i} className="flex gap-2 items-center">
            <Input
              value={cat.name}
              onChange={(e) => updateCategory(i, "name", e.target.value)}
              placeholder={i === 0 ? "e.g. Botox" : "Service name"}
              className="flex-1"
            />
            <div className="relative flex-1">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">$</span>
              <Input
                type="number"
                value={cat.value}
                onChange={(e) => updateCategory(i, "value", e.target.value)}
                placeholder={i === 0 ? "500" : "Value"}
                className="pl-7"
              />
            </div>
            {categories.length > 1 && (
              <Button variant="ghost" size="icon" onClick={() => removeCategory(i)} className="shrink-0 h-9 w-9">
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        ))}
        {categories.length < 10 && (
          <Button variant="outline" size="sm" onClick={addCategory} className="gap-1.5">
            <Plus className="h-3.5 w-3.5" /> Add another service
          </Button>
        )}
      </div>

      <div className="flex justify-end">
        <Button onClick={() => mutation.mutate()} disabled={!canSubmit || mutation.isPending}>
          {mutation.isPending ? "Saving..." : "Continue"}
        </Button>
      </div>
    </div>
  );
}
