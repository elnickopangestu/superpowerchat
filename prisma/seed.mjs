// Seed data demo Superpowerchat (MVP).
// Jalankan: npm run db:seed  (setelah npm run db:push)
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();
const PASSWORD = "password123";

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Mutasi Kredit WAJIB disertai baris Ledger (aturan PRD section 3).
async function topUpSeed(userId, amount, daysAgo) {
  const u = await db.user.findUnique({ where: { id: userId } });
  const newBalance = u.kreditTersedia + amount;
  await db.user.update({ where: { id: userId }, data: { kreditTersedia: { increment: amount } } });
  await db.ledger.create({
    data: {
      userId,
      type: "TOPUP",
      amount,
      balanceAfter: newBalance,
      description: `Beli Kredit via DOKU (MOCK-${now}-${rand(1000, 9999)})`,
      createdAt: new Date(now - daysAgo * DAY),
    },
  });
}

// Support REPLIED: sender terkunci turun, receiver +80%, platform +20% (FEE).
async function repliedSupport({ sender, receiver, amount, message, daysAgo, type = "PERSONAL_CHAT", globalSupportId = null, replyMinutes = null }) {
  const fee = Math.floor((amount * 20) / 100);
  const creatorAmount = amount - fee;
  const createdAt = new Date(now - daysAgo * DAY - rand(1, 10) * 60 * 60 * 1000);
  const minutes = replyMinutes ?? rand(5, 180);
  const repliedAt = new Date(createdAt.getTime() + minutes * 60 * 1000);

  const s = await db.support.create({
    data: {
      senderId: sender.id,
      receiverId: receiver.id,
      type,
      message,
      amount,
      feeAmount: fee,
      creatorAmount,
      status: "REPLIED",
      replyMessage:
        "Terima kasih Supportnya! Senang banget kamu suka kontennya — sampai jumpa di konten berikutnya 🔥",
      repliedAt,
      createdAt,
      expiresAt: new Date(createdAt.getTime() + 24 * 60 * 60 * 1000),
      globalSupportId,
    },
  });

  const senderAfter = await db.user.update({
    where: { id: sender.id },
    data: { kreditTersedia: { decrement: amount }, totalSupported: { increment: amount } },
  });
  const receiverAfter = await db.user.update({
    where: { id: receiver.id },
    data: { kreditTersedia: { increment: creatorAmount }, totalEarned: { increment: creatorAmount }, ratingCount: { increment: 1 } },
  });
  const platform = await db.user.findUnique({ where: { email: "platform@superpowerchat.local" } });
  const platformAfter = await db.user.update({
    where: { id: platform.id },
    data: { kreditTersedia: { increment: fee } },
  });

  await db.ledger.create({
    data: { userId: sender.id, type: "SUPPORT_SENT", amount: -amount, balanceAfter: senderAfter.kreditTersedia, description: `Kamu kirim Support ke @${receiver.username}`, referenceId: s.id, createdAt },
  });
  await db.ledger.create({
    data: { userId: receiver.id, type: "SUPPORT_RECEIVED", amount: creatorAmount, balanceAfter: receiverAfter.kreditTersedia, description: `Kamu membalas Support dari @${sender.username}`, referenceId: s.id, createdAt: repliedAt },
  });
  await db.ledger.create({
    data: { userId: platform.id, type: "FEE", amount: fee, balanceAfter: platformAfter.kreditTersedia, description: `Fee 20% dari Support @${sender.username} → @${receiver.username}`, referenceId: s.id, createdAt: repliedAt },
  });
  return s;
}

// Support EXPIRED: refund 100% ke sender.
async function expiredSupport({ sender, receiver, amount, message, daysAgo, type = "PERSONAL_CHAT", globalSupportId = null }) {
  const createdAt = new Date(now - daysAgo * DAY - 20 * 60 * 60 * 1000);
  const s = await db.support.create({
    data: {
      senderId: sender.id,
      receiverId: receiver.id,
      type,
      message,
      amount,
      feeAmount: Math.floor((amount * 20) / 100),
      creatorAmount: amount - Math.floor((amount * 20) / 100),
      status: "EXPIRED",
      createdAt,
      expiresAt: new Date(createdAt.getTime() + 24 * 60 * 60 * 1000),
      globalSupportId,
    },
  });
  const mid = await db.user.update({
    where: { id: sender.id },
    data: { kreditTersedia: { decrement: amount }, totalSupported: { increment: amount } },
  });
  const back = await db.user.update({
    where: { id: sender.id },
    data: { kreditTersedia: { increment: amount } },
  });
  await db.ledger.create({
    data: { userId: sender.id, type: "SUPPORT_SENT", amount: -amount, balanceAfter: mid.kreditTersedia, description: `Kamu kirim Support ke @${receiver.username}`, referenceId: s.id, createdAt },
  });
  await db.ledger.create({
    data: { userId: sender.id, type: "REFUND", amount: amount, balanceAfter: back.kreditTersedia, description: `Refund: Support ke @${receiver.username} tidak dibalas dalam 24 jam`, referenceId: s.id, createdAt: new Date(createdAt.getTime() + 24 * 60 * 60 * 1000) },
  });
  return s;
}

// Support WAITING: kredit sender masuk Terkunci.
async function waitingSupport({ sender, receiver, amount, message, minutesAgo, type = "PERSONAL_CHAT" }) {
  const createdAt = new Date(now - minutesAgo * 60 * 1000);
  const fee = Math.floor((amount * 20) / 100);
  const s = await db.support.create({
    data: {
      senderId: sender.id,
      receiverId: receiver.id,
      type,
      message,
      amount,
      feeAmount: fee,
      creatorAmount: amount - fee,
      status: "WAITING",
      createdAt,
      expiresAt: new Date(createdAt.getTime() + 24 * 60 * 60 * 1000),
    },
  });
  const after = await db.user.update({
    where: { id: sender.id },
    data: { kreditTersedia: { decrement: amount }, kreditTerkunci: { increment: amount }, totalSupported: { increment: amount } },
  });
  await db.ledger.create({
    data: { userId: sender.id, type: "SUPPORT_SENT", amount: -amount, balanceAfter: after.kreditTersedia, description: `Kamu kirim Support ke @${receiver.username}`, referenceId: s.id, createdAt },
  });
  return s;
}

async function main() {
  console.log("Menghapus data lama...");
  await db.proSubscription.deleteMany();
  await db.ledger.deleteMany();
  await db.support.deleteMany();
  await db.globalSupport.deleteMany();
  await db.user.deleteMany();

  const hash = bcrypt.hashSync(PASSWORD, 10);

  console.log("Membuat akun platform & creator...");
  const platform = await db.user.create({
    data: {
      email: "platform@superpowerchat.local",
      username: "platform",
      name: "Platform Superpowerchat",
      role: "ADMIN",
      passwordHash: hash,
    },
  });

  const creatorsData = [
    { username: "budi", name: "Budi Santoso", email: "budi@demo.id", category: "GAMING", chatPrice: 25000, supportPagePrice: 10000, bio: "Streamer gaming malam hari. Main MOBA & horror game, kokas santai!", verified: true, pro: true, rating: 4.9, ratingCount: 42, responseRate: 98.4, avgMinutes: 23 },
    { username: "sari", name: "Sari Rahmawati", email: "sari@demo.id", category: "MASAK", chatPrice: 15000, supportPagePrice: 5000, bio: "Resep rumahan ala resto. Ask me anything soal masakan!", verified: true, pro: false, rating: 4.8, ratingCount: 31, responseRate: 96.2, avgMinutes: 41 },
    { username: "dewi", name: "Dewi Lestari", email: "dewi@demo.id", category: "EDUKASI", chatPrice: 50000, supportPagePrice: 25000, bio: "Guru matematika & alumni PTN. Konsultasi belajar, UTBK, beasiswa.", verified: false, pro: false, rating: 5.0, ratingCount: 18, responseRate: 100, avgMinutes: 55 },
    { username: "raka", name: "Raka Pratama", email: "raka@demo.id", category: "MUSIK", chatPrice: 10000, supportPagePrice: 5000, bio: "Musisi indie, bikin lagu dari cerita kamu.", verified: false, pro: false, rating: 4.7, ratingCount: 12, responseRate: 92.1, avgMinutes: 88 },
    { username: "tono", name: "Tono Wijaya", email: "tono@demo.id", category: "BISNIS", chatPrice: 100000, supportPagePrice: 50000, bio: "Founder 3 brand lokal. Mentor bisnis UMKM & marketplace.", verified: false, pro: false, rating: 4.9, ratingCount: 9, responseRate: 88.9, avgMinutes: 120 },
    { username: "lina", name: "Lina Marlina", email: "lina@demo.id", category: "GAMING", chatPrice: 5000, supportPagePrice: 5000, bio: "Cosplayer & gamer mobile. Share build & tips!", verified: false, pro: false, rating: 4.6, ratingCount: 25, responseRate: 94.5, avgMinutes: 67 },
    { username: "maya", name: "Maya Kartika", email: "maya@demo.id", category: "MASAK", chatPrice: 25000, supportPagePrice: 10000, bio: "Food vlogger. Review kuliner & reep jajan viral.", verified: false, pro: false, rating: 4.8, ratingCount: 14, responseRate: 97.3, avgMinutes: 34 },
    { username: "rizky", name: "Rizky Hidayat", email: "rizky@demo.id", category: "EDUKASI", chatPrice: 250000, supportPagePrice: 100000, bio: "Software engineer. Mentoring coding & karir IT.", verified: false, pro: true, rating: 4.9, ratingCount: 21, responseRate: 99.1, avgMinutes: 45 },
    { username: "putri", name: "Putri Amelia", email: "putri@demo.id", category: "MUSIK", chatPrice: 100000, supportPagePrice: 50000, bio: "Penyanyi & vocal coach. Latihan vokal, cover request.", verified: false, pro: false, rating: 4.5, ratingCount: 8, responseRate: 85.7, avgMinutes: 150 },
    { username: "agus", name: "Agus Setiawan", email: "agus@demo.id", category: "BISNIS", chatPrice: 25000, supportPagePrice: 10000, bio: "Praktisi pemasaran digital. Audit iklan & strategi konten.", verified: false, pro: false, rating: 4.7, ratingCount: 16, responseRate: 93.8, avgMinutes: 71 },
    { username: "sinta", name: "Sinta Bella", email: "sinta@demo.id", category: "GAMING", chatPrice: 500000, supportPagePrice: 100000, bio: "Pro player esports. Coaching rank & review gameplay.", verified: true, pro: false, rating: 4.8, ratingCount: 33, responseRate: 97.9, avgMinutes: 29 },
    { username: "bima", name: "Bima Nugraha", email: "bima@demo.id", category: "LAINNYA", chatPrice: 10000, supportPagePrice: 5000, bio: "Konten keseharian, motivasi, dan curhat santai.", verified: false, pro: false, rating: 4.6, ratingCount: 11, responseRate: 90.4, avgMinutes: 95 },
  ];

  const creators = {};
  for (const c of creatorsData) {
    creators[c.username] = await db.user.create({
      data: {
        email: c.email,
        username: c.username,
        name: c.name,
        passwordHash: hash,
        category: c.category,
        chatPrice: c.chatPrice,
        supportPagePrice: c.supportPagePrice,
        bio: c.bio,
        kycStatus: c.verified ? "VERIFIED" : "NONE",
        isVerified: c.verified,
        isPro: c.pro,
        proUntil: c.pro ? new Date(now + 20 * DAY) : null,
        rating: c.rating,
        ratingCount: c.ratingCount,
        responseRate: c.responseRate,
        avgResponseMinutes: c.avgMinutes,
        bankName: c.verified ? "BCA" : null,
        bankAccount: c.verified ? "1234567890" : null,
        bankHolder: c.verified ? c.name : null,
        supportPageColor: "#1E90FF",
      },
    });
  }

  console.log("Membuat supporter...");
  const supporters = {};
  for (const s of [
    { username: "andi", name: "Andi Kurnia", email: "andi@demo.id" },
    { username: "rina", name: "Rina Wulandari", email: "rina@demo.id" },
    { username: "joko", name: "Joko Susilo", email: "joko@demo.id" },
    { username: "tari", name: "Tari Anjani", email: "tari@demo.id" },
  ]) {
    supporters[s.username] = await db.user.create({
      data: { email: s.email, username: s.username, name: s.name, passwordHash: hash, category: "LAINNYA" },
    });
  }

  console.log("Top up kredit demo...");
  for (const u of Object.values(supporters)) await topUpSeed(u.id, 5000000, 35);
  await topUpSeed(creators.bima.id, 300000, 30);

  console.log("Membuat Support REPLIED...");
  const MSG = [
    "Kontennya keren banget, semangat terus ya!",
    "Aku suka banget cara kamu jelasinnya. Sukses selalu!",
    "Mau tanya soal strategi push rank, bisa dibalas ya kak 🙏",
    "Resep rendangnya jadi! Anak-anak suka banget, makasih kak",
    "Mintalah tips belajar buat UTBK dong kak, aku bingung mulai dari mana",
    "Cover lagu kamu kemarin bagus banget! Kapan rilis lagu sendiri?",
    "Mentoring bisnisnya ngebantu banget, omzet naik 40%!",
    "Halo kak, boleh minta review build karakterku?",
    "Semangat bikin kontennya! Salam dari supporter setia",
    "Mau konsultasi soal karir dari tester ke developer, kak",
  ];
  const pairs = [
    ["andi", "budi"], ["andi", "sari"], ["rina", "dewi"], ["rina", "budi"], ["joko", "raka"],
    ["joko", "tono"], ["tari", "lina"], ["tari", "maya"], ["andi", "rizky"], ["rina", "putri"],
    ["joko", "agus"], ["tari", "sinta"], ["andi", "lina"], ["rina", "sinta"], ["joko", "bima"],
    ["tari", "dewi"], ["andi", "tono"], ["rina", "maya"], ["joko", "sari"], ["tari", "budi"],
    ["andi", "dewi"], ["rina", "raka"], ["joko", "budi"], ["tari", "rizky"], ["andi", "maya"],
    ["rina", "tono"], ["joko", "dewi"], ["tari", "sari"], ["andi", "agus"], ["rina", "bima"],
  ];
  let i = 0;
  for (const [sup, cre] of pairs) {
    await repliedSupport({
      sender: supporters[sup],
      receiver: creators[cre],
      amount: [5000, 10000, 25000, 50000, 100000][i % 5],
      message: MSG[i % MSG.length],
      daysAgo: [0.2, 0.4, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 20, 25, 28][i % 16],
      type: i % 3 === 0 ? "SUPPORT_PAGE" : "PERSONAL_CHAT",
    });
    i++;
  }

  console.log("Membuat Support EXPIRED (refund 100%)...");
  await expiredSupport({ sender: supporters.joko, receiver: creators.sinta, amount: 25000, message: "Kak sinta boleh review replay aku?", daysAgo: 5 });
  await expiredSupport({ sender: supporters.tari, receiver: creators.tono, amount: 50000, message: "Mau tanya soal Supplier, kak.", daysAgo: 9 });
  await expiredSupport({ sender: supporters.rina, receiver: creators.rizky, amount: 100000, message: "Mentoring coding kak, nanti dijawab ya 🙏", daysAgo: 14 });

  console.log("Membuat Support WAITING (terkunci)...");
  await waitingSupport({ sender: supporters.andi, receiver: creators.budi, amount: 10000, message: "Kak, stream malam ini main apa?", minutesAgo: 30 });
  await waitingSupport({ sender: supporters.rina, receiver: creators.sari, amount: 10000, message: "Resep martabak mini dong kak 😍", minutesAgo: 95 });
  await waitingSupport({ sender: supporters.joko, receiver: creators.dewi, amount: 50000, message: "Kak, minta roadmap belajar data science ya.", minutesAgo: 180 });
  await waitingSupport({ sender: supporters.tari, receiver: creators.raka, amount: 5000, message: "Lagu kamu udah aku dengar 100x, keren!", minutesAgo: 500 });

  console.log("Membuat Global Support demo...");
  const gs = await db.globalSupport.create({
    data: {
      creatorId: supporters.andi.id,
      totalBudget: 20000,
      perCreatorAmount: 2000,
      targetCount: 10,
      targetCategory: "ALL",
      message: "Halo para creator! Teruskan karya kalian, ini Support dari aku untuk semangat hari ini 🔥",
      totalReplied: 7,
      totalExpired: 3,
      totalRefunded: 6000,
      createdAt: new Date(now - 12 * DAY),
    },
  });
  const gsTargets = ["budi", "sari", "dewi", "raka", "tono", "lina", "maya", "rizky", "putri", "agus"];
  for (let k = 0; k < gsTargets.length; k++) {
    const cre = creators[gsTargets[k]];
    if (k < 7) {
      await repliedSupport({
        sender: supporters.andi,
        receiver: cre,
        amount: 2000,
        message: gs.message,
        daysAgo: 12,
        type: "GLOBAL_SUPPORT",
        globalSupportId: gs.id,
        replyMinutes: rand(10, 300),
      });
    } else {
      await expiredSupport({
        sender: supporters.andi,
        receiver: cre,
        amount: 2000,
        message: gs.message,
        daysAgo: 11,
        type: "GLOBAL_SUPPORT",
        globalSupportId: gs.id,
      });
    }
  }

  console.log("Membuat langganan PRO...");
  for (const u of [creators.budi, creators.rizky]) {
    await db.proSubscription.create({
      data: {
        userId: u.id,
        amount: 50000,
        status: "ACTIVE",
        startAt: new Date(now - 10 * DAY),
        endAt: new Date(now + 20 * DAY),
        dokuRecurringId: `MOCK-RECUR-${now}-${u.username}`,
      },
    });
  }

  const totalUsers = await db.user.count();
  const totalSupports = await db.support.count();
  console.log(`\n✅ Seed selesai: ${totalUsers} user (termasuk platform), ${totalSupports} Support.`);
  console.log(`   Login demo: budi@demo.id / ${PASSWORD} (Creator PRO)`);
  console.log(`               andi@demo.id / ${PASSWORD} (Supporter)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
