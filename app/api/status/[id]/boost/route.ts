import { authed, readJson } from "@/lib/api";
import { boostStatus } from "@/lib/engage";

export const POST = authed(async (userId, req, ctx) => {
  const b = await readJson(req);
  return boostStatus(userId, ctx.params.id, Number(b.perClaimAmount), Number(b.targetCount));
});
