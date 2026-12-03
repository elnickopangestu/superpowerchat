import { authed } from "@/lib/api";
import { db } from "@/lib/prisma";

export const POST = authed(async (userId) => {
  await db.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
  return {};
});
