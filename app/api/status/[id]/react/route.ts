import { authed, readJson } from "@/lib/api";
import { toggleEngage } from "@/lib/engage";

// POST { kind: "like" | "save" | "repost" } -> toggle
export const POST = authed(async (userId, req, ctx) => {
  const b = await readJson(req);
  const kind = b.kind;
  if (kind !== "like" && kind !== "save" && kind !== "repost") throw new Error("Aksi tidak dikenal.");
  return toggleEngage(kind, ctx.params.id, userId);
});
