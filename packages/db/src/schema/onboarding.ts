import { boolean, integer, pgTable, text, uuid, index } from "drizzle-orm/pg-core";
import { timestamps } from "./columns.helpers";

export const onboardingState = pgTable(
  "onboarding_state",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: text("org_id").notNull().unique(),
    currentStep: integer("current_step").default(1).notNull(),
    completed: boolean("completed").default(false).notNull(),
    importStatus: text("import_status").default("pending").notNull(),
    messagesImported: integer("messages_imported").default(0).notNull(),
    ...timestamps,
  },
  (table) => [
    index("onboarding_state_org_id_idx").on(table.orgId),
  ],
);
