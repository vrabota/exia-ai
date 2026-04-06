import { integer, pgTable, text, uuid, index } from "drizzle-orm/pg-core";
import { timestamps } from "./columns.helpers";

export const organizationSetting = pgTable(
  "organization_setting",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: text("org_id").notNull().unique(),
    industry: text("industry"),
    teamSize: text("team_size"),
    avgTransactionValue: integer("avg_transaction_value"),
    slaOnTimeMinutes: integer("sla_on_time_minutes").default(5).notNull(),
    slaTooSlowMinutes: integer("sla_too_slow_minutes").default(30).notNull(),
    ...timestamps,
  },
  (table) => [
    index("organization_setting_org_id_idx").on(table.orgId),
  ],
);

export const serviceCategory = pgTable(
  "service_category",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: text("org_id").notNull(),
    name: text("name").notNull(),
    value: integer("value").notNull(),
    ...timestamps,
  },
  (table) => [
    index("service_category_org_id_idx").on(table.orgId),
  ],
);
