import { authed, readJson } from "@/lib/api";
import { sendToGlobal } from "@/lib/social";

export const POST = authed(async (userId, req, ctx) => {
  const b = await readJson(req);
  return sendToGlobal(ctx.params.id, userId, Number(b.perClaimAmount), Number(b.targetCount));
});
