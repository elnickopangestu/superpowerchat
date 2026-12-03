import { authed, readJson } from "@/lib/api";
import { replyMessage } from "@/lib/social";

export const POST = authed(async (userId, req, ctx) => {
  const b = await readJson(req);
  return replyMessage(ctx.params.id, userId, String(b.body ?? ""));
});
