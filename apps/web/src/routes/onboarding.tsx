import { createFileRoute, redirect } from "@tanstack/react-router";

import { getUser } from "@/functions/get-user";
import OnboardingWizard from "@/components/onboarding/onboarding-wizard";

export const Route = createFileRoute("/onboarding")({
  component: OnboardingWizard,
  beforeLoad: async () => {
    const session = await getUser();
    if (!session) {
      throw redirect({ to: "/login" });
    }
    return { session };
  },
});
