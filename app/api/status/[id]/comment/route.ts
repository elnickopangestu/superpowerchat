import { authed, readJson } from "@/lib/api";
import { addComment } from "@/lib/engage";

export const POST = authed(async (userId, req, ctx) => {
  const b = await readJson(req);
  return addComment(userId, ctx.params.id, String(b.body ?? ""), b.parentId ? String(b.parentId) : null);
});
