import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Zap } from "lucide-react";
import { useEffect } from "react";

import { orpc } from "@/utils/orpc";

import StepAllSet from "./step-all-set";
import StepBusinessDetails from "./step-business-details";
import StepConnectChannels from "./step-connect-channels";
import StepDealValues from "./step-deal-values";
import StepResponseTime from "./step-response-time";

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
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="flex items-center gap-2 px-6 py-4 border-b border-border">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg gradient-brand flex-shrink-0">
          <Zap className="h-3.5 w-3.5 text-white" />
        </div>
        <span className="text-sm font-bold text-foreground">Exia AI</span>
      </header>

      <div className="flex-1 flex flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-xl space-y-8">
          {/* Progress */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-muted-foreground font-medium">
              <span>Step {currentStep} of 5</span>
              <span>{STEP_LABELS[currentStep - 1]}</span>
            </div>
            <div className="flex gap-1.5">
              {STEP_LABELS.map((_, i) => (
                <div
                  key={i}
                  className="h-1.5 flex-1 rounded-full transition-colors"
                  style={{
                    backgroundColor: i < currentStep
                      ? "hsl(143, 15%, 39%)"
                      : "hsl(var(--border))",
                  }}
                />
              ))}
            </div>
          </div>

          {/* Step content */}
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              {currentStep === 1 && <StepConnectChannels />}
              {currentStep === 2 && <StepBusinessDetails />}
              {currentStep === 3 && <StepDealValues />}
              {currentStep === 4 && <StepResponseTime />}
              {currentStep === 5 && <StepAllSet />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
