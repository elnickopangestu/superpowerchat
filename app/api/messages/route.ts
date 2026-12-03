import { authed, readJson } from "@/lib/api";
import { startOrSendMessage } from "@/lib/social";

export const POST = authed(async (userId, req) => {
  const b = await readJson(req);
  return startOrSendMessage(userId, String(b.to ?? ""), String(b.body ?? ""));
});
