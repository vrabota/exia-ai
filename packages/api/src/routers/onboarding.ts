import { eq } from "drizzle-orm";
import { z } from "zod";

import { onboardingState } from "@exia/db/schema/onboarding";

import { importHistoricalMessages } from "../lib/meta-import";
import { organizationSetting, serviceCategory } from "@exia/db/schema/organization";

import { protectedProcedure } from "../index";

export const onboardingRouter = {
  getState: protectedProcedure.handler(async ({ context }) => {
    const orgId = context.session.session.activeOrganizationId;
    if (!orgId) return { currentStep: 1, completed: false, importStatus: "pending", messagesImported: 0 };

    const [state] = await context.db
      .select()
      .from(onboardingState)
      .where(eq(onboardingState.orgId, orgId))
      .limit(1);

    if (!state) return { currentStep: 1, completed: false, importStatus: "pending", messagesImported: 0 };

    return {
      currentStep: state.currentStep,
      completed: state.completed,
      importStatus: state.importStatus,
      messagesImported: state.messagesImported,
    };
  }),

  updateBusinessDetails: protectedProcedure
    .input(
      z.object({
        businessName: z.string().min(1),
        industry: z.string().min(1),
        teamSize: z.string().min(1),
      }),
    )
    .handler(async ({ context, input }) => {
      const orgId = context.session.session.activeOrganizationId;
      if (!orgId) throw new Error("No active organization");

      await context.db
        .insert(organizationSetting)
        .values({
          orgId,
          industry: input.industry,
          teamSize: input.teamSize,
        })
        .onConflictDoUpdate({
          target: organizationSetting.orgId,
          set: {
            industry: input.industry,
            teamSize: input.teamSize,
          },
        });

      await context.db
        .insert(onboardingState)
        .values({ orgId, currentStep: 3 })
        .onConflictDoUpdate({
          target: onboardingState.orgId,
          set: { currentStep: 3 },
        });
    }),

  updateDealValues: protectedProcedure
    .input(
      z.object({
        avgTransactionValue: z.number().int().positive(),
        serviceCategories: z
          .array(
            z.object({
              name: z.string().min(1),
              value: z.number().int().positive(),
            }),
          )
          .optional(),
      }),
    )
    .handler(async ({ context, input }) => {
      const orgId = context.session.session.activeOrganizationId;
      if (!orgId) throw new Error("No active organization");

      await context.db
        .update(organizationSetting)
        .set({ avgTransactionValue: input.avgTransactionValue })
        .where(eq(organizationSetting.orgId, orgId));

      // Replace service categories
      await context.db.delete(serviceCategory).where(eq(serviceCategory.orgId, orgId));
      if (input.serviceCategories?.length) {
        await context.db.insert(serviceCategory).values(
          input.serviceCategories.map((sc) => ({
            orgId,
            name: sc.name,
            value: sc.value,
          })),
        );
      }

      await context.db
        .update(onboardingState)
        .set({ currentStep: 4 })
        .where(eq(onboardingState.orgId, orgId));
    }),

  updateResponseTime: protectedProcedure
    .input(
      z.object({
        slaOnTimeMinutes: z.number().int().positive(),
        slaTooSlowMinutes: z.number().int().positive(),
      }),
    )
    .handler(async ({ context, input }) => {
      const orgId = context.session.session.activeOrganizationId;
      if (!orgId) throw new Error("No active organization");

      await context.db
        .update(organizationSetting)
        .set({
          slaOnTimeMinutes: input.slaOnTimeMinutes,
          slaTooSlowMinutes: input.slaTooSlowMinutes,
        })
        .where(eq(organizationSetting.orgId, orgId));

      await context.db
        .update(onboardingState)
        .set({ currentStep: 5 })
        .where(eq(onboardingState.orgId, orgId));
    }),

  startImport: protectedProcedure.handler(async ({ context }) => {
    const orgId = context.session.session.activeOrganizationId;
    if (!orgId) throw new Error("No active organization");

    await context.db
      .update(onboardingState)
      .set({ importStatus: "in_progress" })
      .where(eq(onboardingState.orgId, orgId));

    // Fire and forget — runs async in-process
    importHistoricalMessages(context.db, orgId).catch(async (err) => {
      console.error("Import failed:", err);
      await context.db
        .update(onboardingState)
        .set({ importStatus: "failed" })
        .where(eq(onboardingState.orgId, orgId));
    });
  }),

  getImportProgress: protectedProcedure.handler(async ({ context }) => {
    const orgId = context.session.session.activeOrganizationId;
    if (!orgId) return { importStatus: "pending", messagesImported: 0 };

    const [state] = await context.db
      .select({
        importStatus: onboardingState.importStatus,
        messagesImported: onboardingState.messagesImported,
      })
      .from(onboardingState)
      .where(eq(onboardingState.orgId, orgId))
      .limit(1);

    return state ?? { importStatus: "pending", messagesImported: 0 };
  }),
};
