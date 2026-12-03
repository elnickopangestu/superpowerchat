import { authed, readJson } from "@/lib/api";
import { toggleFollow } from "@/lib/social";

export const POST = authed(async (userId, req) => {
  const b = await readJson(req);
  return toggleFollow(userId, String(b.username ?? ""));
});
