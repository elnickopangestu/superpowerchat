// Uji logika uang fitur sosial (claim, global, refund, pesan). Jalankan:
//   DATABASE_URL=file:./test.db npx prisma db push --skip-generate && DATABASE_URL=file:./test.db npx tsx scripts/test-social.ts
import { db } from "../lib/prisma";
import * as S from "../lib/social";

let fail = 0;
const ok = (c: unknown, n: string) => { console.log(c ? "  PASS" : "  FAIL", n); if (!c) fail++; };
const rejects = async (p: Promise<unknown>) => { try { await p; return false; } catch { return true; } };
async function mk(u: string, credit = 0) {
  return db.user.create({ data: { email: `${u}@t.local`, username: u, name: u, kreditTersedia: credit } });
}

(async () => {
  const run = Date.now().toString(36);
  const donor = await mk("donor" + run, 100000);
  const a = await mk("ca" + run), b = await mk("cb" + run);
  const total = async () => (await db.user.aggregate({ _sum: { kreditTersedia: true, kreditTerkunci: true } }))._sum;

  console.log("Global + claim");
  ok(await rejects(S.createStatus(donor.id, "halo dunia", { perClaimAmount: 50, targetCount: 100 })), "tolak < Rp100/orang");
  ok(await rejects(S.createStatus(donor.id, "halo dunia", { perClaimAmount: 100, targetCount: 50 })), "tolak < 100 orang");
  const st = await S.createStatus(donor.id, "ayo claim hadiah ini", { perClaimAmount: 100, targetCount: 100 });
  let d = await db.user.findUnique({ where: { id: donor.id } });
  ok(d!.kreditTersedia === 90000, "saldo donatur dipotong Rp10.000");
  ok(await rejects(S.claimStatus(st.id, a.id, "satu")), "tolak balasan 1 kata");
  ok(await rejects(S.claimStatus(st.id, donor.id, "balas sendiri ya")), "tolak claim status sendiri");
  const res = await Promise.allSettled([S.claimStatus(st.id, a.id, "makasih banyak"), S.claimStatus(st.id, a.id, "makasih banyak"), S.claimStatus(st.id, a.id, "makasih banyak")]);
  ok(res.filter((r) => r.status === "fulfilled").length === 1, "claim paralel oleh orang sama hanya sekali");
  const ua = await db.user.findUnique({ where: { id: a.id } });
  ok(ua!.kreditTersedia === 100 && ua!.totalEarned === 100, "claimer dapat Rp100");
  await S.claimStatus(st.id, b.id, "terima kasih ya");
  const s1 = await db.status.findUnique({ where: { id: st.id } });
  ok(s1!.claimedCount === 2, "claimedCount = 2");

  console.log("Kedaluwarsa + refund");
  await db.status.update({ where: { id: st.id }, data: { globalExpiresAt: new Date(Date.now() - 1000) } });
  ok(await rejects(S.claimStatus(st.id, (await mk("cc" + run)).id, "telat banget deh")), "tolak claim setelah 24 jam");
  await Promise.all([S.expireGlobals(), S.expireGlobals()]);
  d = await db.user.findUnique({ where: { id: donor.id } });
  ok(d!.kreditTersedia === 90000 + 9800, "sisa budget Rp9.800 kembali tepat sekali");
  const refunds = await db.ledger.count({ where: { userId: donor.id, type: "GLOBAL_REFUND" } });
  ok(refunds === 1, "satu ledger refund");

  console.log("Pesan");
  const rich = await mk("rich" + run, 50000);
  const star = await db.user.create({ data: { email: `star${run}@t.local`, username: "star" + run, name: "star", chatPrice: 10000 } });
  const before = await total();
  const m1 = await S.startOrSendMessage(rich.id, star.username, "halo kak apa kabar");
  let r = await db.user.findUnique({ where: { id: rich.id } });
  ok(r!.kreditTersedia === 40000 && r!.kreditTerkunci === 10000, "uang pengirim dikunci");
  ok(await rejects(S.startOrSendMessage(rich.id, star.username, "halo lagi kak")), "tidak bisa kirim lagi sebelum dibalas");
  ok(await rejects(S.replyMessage(m1.conversationId, star.id, "oke")), "balasan 1 kata ditolak");
  await Promise.allSettled([S.replyMessage(m1.conversationId, star.id, "kabar baik kok"), S.replyMessage(m1.conversationId, star.id, "kabar baik kok")]);
  const sr = await db.user.findUnique({ where: { id: star.id } });
  ok(sr!.kreditTersedia === 8000, "penerima dapat 80% sekali (Rp8.000)");
  await S.startOrSendMessage(rich.id, star.username, "lanjut ngobrol ya");
  r = await db.user.findUnique({ where: { id: rich.id } });
  ok(r!.kreditTersedia === 30000 && r!.kreditTerkunci === 0, "pesan VIP bayar rate card");
  // expired
  const rich2 = await mk("rich2" + run, 20000);
  const m2 = await S.startOrSendMessage(rich2.id, star.username, "permisi kak halo");
  await db.conversation.update({ where: { id: m2.conversationId }, data: { expiresAt: new Date(Date.now() - 1000) } });
  await Promise.all([S.expireConversations(), S.expireConversations()]);
  const r2 = await db.user.findUnique({ where: { id: rich2.id } });
  ok(r2!.kreditTersedia === 20000 && r2!.kreditTerkunci === 0, "tidak dibalas 24 jam -> uang kembali 100%");

  console.log("Follow/views");
  await S.toggleFollow(a.id, donor.username);
  ok((await S.profileStats(donor.id)).followers === 1, "follower bertambah");
  await S.recordViews([st.id, st.id], "v1"); await S.recordViews([st.id], "v1"); await S.recordViews([st.id], "v2");
  ok((await db.status.findUnique({ where: { id: st.id } }))!.viewCount === 2, "view unik per penonton");
    console.log("Support dari profil");
  {
    const sup = await mk("sup" + run, 5000), cr = await mk("cr" + run), other = await mk("ot" + run);
    ok(await rejects(S.supportFromProfile(sup.id, cr.username, 50, "halo kreator")), "tolak < Rp100");
    ok(await rejects(S.supportFromProfile(sup.id, sup.username, 500, "halo sendiri")), "tolak support diri sendiri");
    const r = await S.supportFromProfile(sup.id, cr.username, 500, "semangat terus ya");
    ok((await db.user.findUnique({ where: { id: sup.id } }))!.kreditTersedia === 4500, "saldo pengirim dipotong");
    const n = await db.notification.findFirst({ where: { userId: cr.id, type: "DONATION", statusId: r.statusId } });
    ok(!!n && n.amount === 500, "kreator menerima notifikasi");
    ok(await rejects(S.claimStatus(r.statusId, other.id, "bukan targetnya ya")), "orang lain tidak bisa claim");
    ok(await rejects(S.claimStatus(r.statusId, cr.id, "satu")), "tolak balasan 1 kata");
    await S.claimStatus(r.statusId, cr.id, "terima kasih banyak");
    const c = await db.user.findUnique({ where: { id: cr.id } });
    ok(c!.kreditTersedia === 500, "kreator terima Rp500 penuh tanpa fee");
    ok((await db.claim.count({ where: { claimerId: cr.id, statusId: r.statusId } })) === 1, "claim tercatat (masuk feeds kreator)");
    ok(await rejects(S.claimStatus(r.statusId, cr.id, "klaim lagi ya")), "tidak bisa claim dua kali");
    const r2 = await S.supportFromProfile(sup.id, cr.username, 700, "yang ini kedaluwarsa");
    await db.status.update({ where: { id: r2.statusId }, data: { globalExpiresAt: new Date(Date.now() - 1000) } });
    await S.expireGlobals();
    ok((await db.user.findUnique({ where: { id: sup.id } }))!.kreditTersedia === 4500, "sisa dikembalikan setelah 24 jam");
  }

  console.log(fail ? `\n${fail} GAGAL` : "\nSemua lulus");
process.exit(fail ? 1 : 0);
})();
