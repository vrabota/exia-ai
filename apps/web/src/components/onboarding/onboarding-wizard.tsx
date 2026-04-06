import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { orpc } from "@/utils/orpc";

import StepConnectChannels from "./step-connect-channels";
import StepBusinessDetails from "./step-business-details";
import StepDealValues from "./step-deal-values";
import StepResponseTime from "./step-response-time";
import StepAllSet from "./step-all-set";

const STEP_LABELS = ["Connect Channels", "Business Details", "Deal Values", "Response Time", "All Set"];

export default function OnboardingWizard() {
  const navigate = useNavigate();
  const onboardingState = useQuery(orpc.onboarding.getState.queryOptions());
  const currentStep = onboardingState.data?.currentStep ?? 1;

  useEffect(() => {
    if (onboardingState.data?.completed) {
      navigate({ to: "/dashboard" });
    }
  }, [onboardingState.data?.completed, navigate]);

  return (
    <div className="mx-auto max-w-2xl p-6">
      {/* Progress bar */}
      <div className="mb-8">
        <div className="flex justify-between text-sm mb-2">
          <span>Step {currentStep} of 5</span>
          <span>{STEP_LABELS[currentStep - 1]}</span>
        </div>
        <div className="flex gap-1">
          {STEP_LABELS.map((_, i) => (
            <div
              key={i}
              className={`h-2 flex-1 rounded ${i < currentStep ? "bg-gray-800" : "bg-gray-200"}`}
            />
          ))}
        </div>
      </div>

      {/* Step content */}
      {currentStep === 1 && <StepConnectChannels />}
      {currentStep === 2 && <StepBusinessDetails />}
      {currentStep === 3 && <StepDealValues />}
      {currentStep === 4 && <StepResponseTime />}
      {currentStep === 5 && <StepAllSet />}
    </div>
  );
}
