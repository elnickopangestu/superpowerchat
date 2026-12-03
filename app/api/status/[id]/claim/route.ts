import { authed, readJson } from "@/lib/api";
import { claimStatus } from "@/lib/social";

export const POST = authed(async (userId, req, ctx) => {
  const b = await readJson(req);
  return claimStatus(ctx.params.id, userId, String(b.reply ?? ""));
});
