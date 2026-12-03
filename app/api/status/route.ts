import { authed, readJson } from "@/lib/api";
import { createStatus } from "@/lib/social";

export const POST = authed(async (userId, req) => {
  const b = await readJson(req);
  const g = b.global
    ? { perClaimAmount: Number(b.global.perClaimAmount), targetCount: Number(b.global.targetCount) }
    : null;
  const s = await createStatus(userId, String(b.body ?? ""), g);
  return { id: s.id };
});
