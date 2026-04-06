import alchemy from "alchemy";
import { TanStackStart } from "alchemy/cloudflare";
import { config } from "dotenv";

config({ path: "./.env" });
config({ path: "../../apps/web/.env" });

const app = await alchemy("exia");

export const web = await TanStackStart("web", {
  cwd: "../../apps/web",
  bindings: {
    DATABASE_URL: alchemy.secret.env.DATABASE_URL!,
    CORS_ORIGIN: alchemy.env.CORS_ORIGIN!,
    BETTER_AUTH_SECRET: alchemy.secret.env.BETTER_AUTH_SECRET!,
    BETTER_AUTH_URL: alchemy.env.BETTER_AUTH_URL!,
    META_APP_ID: alchemy.env.META_APP_ID!,
    META_APP_SECRET: alchemy.secret.env.META_APP_SECRET!,
    META_WEBHOOK_VERIFY_TOKEN: alchemy.secret.env.META_WEBHOOK_VERIFY_TOKEN!,
  },
});

console.log(`Web    -> ${web.url}`);

await app.finalize();
