import { createAuth } from "@exia/auth";
import { createDb } from "@exia/db";

export async function createContext({ req }: { req: Request }) {
  const db = createDb();
  const session = await createAuth().api.getSession({
    headers: req.headers,
  });
  return {
    db,
    session,
  };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
