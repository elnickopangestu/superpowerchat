import { authed } from "@/lib/api";
import { deleteComment } from "@/lib/engage";

export const DELETE = authed(async (userId, _req, ctx) => deleteComment(userId, ctx.params.id));
