"use server";

import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/prisma";
import { audit, requireAdmin } from "@/lib/admin";
import { adminAdjustBalance, adminRefundSupport } from "@/lib/ledger";
import { createStatus } from "@/lib/social";
import { completePayout, failPayout, syncPayout } from "@/lib/payouts";
import { getSettings, parseSettings, saveSettings, SETTING_META, type SettingKey } from "@/lib/settings";
import { CRED_FIELDS, clearCred, setCred, type Provider } from "@/lib/credentials";
import { ping as pingXendit } from "@/lib/xendit";
import { ping as pingMidtrans } from "@/lib/midtrans";
import { ping as pingIris } from "@/lib/iris";

function back(path: string, kind: "ok" | "err", msg: string): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}${kind}=${encodeURIComponent(msg)}`);
}

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

// ---------- Pengaturan uang ----------
export async function updateSettingsAction(formData: FormData) {
  const admin = await requireAdmin();
  const input: Record<string, unknown> = {};
  for (const k of Object.keys(SETTING_META)) input[k] = str(formData, k);
  const parsed = parseSettings(input);
  if (!parsed.ok) back("/admin/uang", "err", parsed.error);

  const before = await getSettings();
  await saveSettings(parsed.values);
  const changes = (Object.keys(SETTING_META) as SettingKey[])
    .filter((k) => before[k] !== parsed.values[k])
    .map((k) => `${k}: ${before[k]} → ${parsed.values[k]}`);
  await audit(admin.id, "SETTINGS_UPDATE", changes.join("; ") || "tanpa perubahan");
  revalidatePath("/admin/uang");
  back("/admin/uang", "ok", changes.length ? "Pengaturan disimpan. Berlaku untuk transaksi baru." : "Tidak ada perubahan.");
}

export async function refundSupportAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = str(formData, "supportId");
  const reason = str(formData, "reason");
  try {
    const r = await adminRefundSupport(id, reason);
    await audit(admin.id, "SUPPORT_REFUND", `Refund Rp ${r.refunded} — ${reason}`, id);
  } catch (e) {
    back("/admin/uang", "err", e instanceof Error ? e.message : "Gagal refund.");
  }
  revalidatePath("/admin/uang");
  back("/admin/uang", "ok", "Support direfund 100%.");
}

export async function adjustBalanceAction(formData: FormData) {
  const admin = await requireAdmin();
  const ident = str(formData, "userId").replace(/^@/, "");
  const found = ident
    ? await db.user.findFirst({ where: { OR: [{ id: ident }, { username: ident }, { email: ident.toLowerCase() }] }, select: { id: true } })
    : null;
  if (!found) back(str(formData, "returnTo") || "/admin/uang", "err", "User tidak ditemukan (isi username, email, atau ID).");
  const userId = found.id;
  const sign = str(formData, "direction") === "debit" ? -1 : 1;
  const amount = Number(str(formData, "amount")) * sign;
  const reason = str(formData, "reason");
  const path = str(formData, "returnTo") || "/admin/uang";
  try {
    const r = await adminAdjustBalance(userId, amount, reason);
    await audit(admin.id, "BALANCE_ADJUST", `${amount > 0 ? "+" : ""}${amount} → saldo ${r.balanceAfter} — ${reason}`, userId);
  } catch (e) {
    back(path, "err", e instanceof Error ? e.message : "Gagal koreksi saldo.");
  }
  revalidatePath(path);
  back(path, "ok", "Saldo dikoreksi dan tercatat di Ledger.");
}

// ---------- Akun ----------
async function loadTarget(admin: { id: string }, formData: FormData) {
  const id = str(formData, "userId");
  const user = await db.user.findUnique({ where: { id } });
  if (!user) back("/admin/akun", "err", "User tidak ditemukan.");
  return { id, user, path: `/admin/akun/${id}` };
}

export async function toggleBanAction(formData: FormData) {
  const admin = await requireAdmin();
  const { id, user, path } = await loadTarget(admin, formData);
  if (id === admin.id) back(path, "err", "Tidak bisa memblokir akun sendiri.");
  if (user.role === "ADMIN") back(path, "err", "Turunkan role admin dulu sebelum memblokir.");
  await db.user.update({ where: { id }, data: { isBanned: !user.isBanned } });
  await audit(admin.id, user.isBanned ? "USER_UNBAN" : "USER_BAN", `@${user.username}`, id);
  revalidatePath(path);
  back(path, "ok", user.isBanned ? "Blokir dibuka." : "Akun diblokir (tidak bisa login atau kirim Support).");
}

export async function toggleVerifiedAction(formData: FormData) {
  const admin = await requireAdmin();
  const { id, user, path } = await loadTarget(admin, formData);
  if (user.blueForever) back(path, "err", "Akun ini biru permanen. Cabut biru permanen dulu.");
  await db.user.update({ where: { id }, data: { isVerified: !user.isVerified } });
  await audit(admin.id, "USER_VERIFIED", `@${user.username} → ${!user.isVerified}`, id);
  revalidatePath(path);
  back(path, "ok", "Centang biru diperbarui.");
}

/** Centang biru permanen: tidak tergantung PRO atau masa berlaku. Ikut mengaktifkan centang verified. */
export async function toggleBlueForeverAction(formData: FormData) {
  const admin = await requireAdmin();
  const { id, user, path } = await loadTarget(admin, formData);
  const on = !user.blueForever;
  await db.user.update({ where: { id }, data: { blueForever: on, ...(on ? { isVerified: true } : {}) } });
  await audit(admin.id, "USER_BLUE_FOREVER", `@${user.username} → ${on ? "biru permanen" : "dicabut"}`, id);
  revalidatePath(path);
  back(path, "ok", on ? "Centang biru permanen diberikan." : "Centang biru permanen dicabut (centang mengikuti KYC/PRO).");
}

export async function setKycAction(formData: FormData) {
  const admin = await requireAdmin();
  const { id, user, path } = await loadTarget(admin, formData);
  const status = str(formData, "status");
  if (!["VERIFIED", "REJECTED", "NONE"].includes(status)) back(path, "err", "Status KYC tidak valid.");
  await db.user.update({
    where: { id },
    data: { kycStatus: status, ...(status === "VERIFIED" ? { isVerified: true } : {}) },
  });
  await audit(admin.id, "KYC_SET", `@${user.username}: ${user.kycStatus} → ${status}`, id);
  revalidatePath(path);
  back(path, "ok", `KYC diubah ke ${status}.`);
}

export async function setProAction(formData: FormData) {
  const admin = await requireAdmin();
  const { id, user, path } = await loadTarget(admin, formData);
  const on = !user.isPro;
  await db.user.update({
    where: { id },
    data: { isPro: on, proUntil: on ? new Date(Date.now() + 30 * 24 * 3600 * 1000) : null },
  });
  await audit(admin.id, "USER_PRO", `@${user.username} → ${on ? "PRO 30 hari (gratis)" : "non-PRO"}`, id);
  revalidatePath(path);
  back(path, "ok", on ? "PRO aktif 30 hari (tanpa pembayaran, tidak ada baris Ledger)." : "PRO dicabut.");
}

export async function setRoleAction(formData: FormData) {
  const admin = await requireAdmin();
  const { id, user, path } = await loadTarget(admin, formData);
  const role = str(formData, "role");
  if (!["USER", "ADMIN"].includes(role)) back(path, "err", "Role tidak valid.");
  if (id === admin.id) back(path, "err", "Tidak bisa mengubah role akun sendiri.");
  if (role === "ADMIN" && user.isBanned) back(path, "err", "Buka blokir dulu.");
  if (role === "ADMIN" && !user.passwordHash) back(path, "err", "Akun tanpa password tidak bisa jadi admin.");
  await db.user.update({ where: { id }, data: { role } });
  await audit(admin.id, "ROLE_SET", `@${user.username}: ${user.role} → ${role}`, id);
  revalidatePath(path);
  back(path, "ok", `Role diubah ke ${role}.`);
}

export async function resetPasswordAction(formData: FormData) {
  const admin = await requireAdmin();
  const { id, user, path } = await loadTarget(admin, formData);
  const temp = randomBytes(9).toString("base64url"); // 12 karakter
  await db.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(temp, 10) } });
  await audit(admin.id, "PASSWORD_RESET", `@${user.username}`, id);
  revalidatePath(path);
  // Password sementara ditampilkan SEKALI lewat query, tidak disimpan di mana pun.
  back(path, "ok", `Password sementara untuk @${user.username}: ${temp} (catat sekarang, tidak ditampilkan lagi)`);
}

export async function editProfileAction(formData: FormData) {
  const admin = await requireAdmin();
  const { id, user, path } = await loadTarget(admin, formData);
  const name = str(formData, "name");
  const bio = str(formData, "bio");
  const chatPrice = Number(str(formData, "chatPrice"));
  const cfg = await getSettings();
  if (name.length < 1 || name.length > 60) back(path, "err", "Nama 1–60 karakter.");
  if (bio.length > 300) back(path, "err", "Bio maksimal 300 karakter.");
  if (!Number.isInteger(chatPrice) || chatPrice < cfg.minSupport) {
    back(path, "err", `Harga minimal Rp ${cfg.minSupport}.`);
  }
  await db.user.update({ where: { id }, data: { name, bio: bio || null, chatPrice } });
  await audit(admin.id, "PROFILE_EDIT", `@${user.username}: nama/bio/harga`, id);
  revalidatePath(path);
  back(path, "ok", "Profil diperbarui.");
}

// ---------- Growth ----------
/** Posting pengumuman dari akun resmi @superpowerchat (status biasa, tanpa uang, tidak masuk Global). */
export async function postOfficialAction(formData: FormData) {
  const admin = await requireAdmin();
  const body = str(formData, "body");
  const official = await db.user.findUnique({ where: { username: "superpowerchat" }, select: { id: true, isVerified: true } });
  if (!official) back("/admin/growth", "err", "Akun @superpowerchat belum dibuat.");
  if (body.length < 5 || body.length > 500) back("/admin/growth", "err", "Isi posting 5–500 karakter.");
  try {
    const st = await createStatus(official.id, body, null);
    await audit(admin.id, "OFFICIAL_POST", body.slice(0, 120), st.id);
  } catch (e) {
    back("/admin/growth", "err", e instanceof Error ? e.message : "Gagal memposting.");
  }
  revalidatePath("/admin/growth");
  back("/admin/growth", "ok", "Terposting dari @superpowerchat.");
}

// ---------- Payout ----------
export async function syncPayoutAction(formData: FormData) {
  await requireAdmin();
  try {
    await syncPayout(str(formData, "payoutId"));
  } catch (e) {
    back("/admin/uang", "err", e instanceof Error ? e.message : "Gagal cek status payout.");
  }
  revalidatePath("/admin/uang");
  back("/admin/uang", "ok", "Status payout dicek ke Iris.");
}

/** Putuskan payout yang hasilnya tidak pasti, SETELAH memeriksa dashboard Iris (cari catatan SPC-WD-<id>). */
export async function resolvePayoutAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = str(formData, "payoutId");
  const outcome = str(formData, "outcome");
  const reason = str(formData, "reason");
  if (reason.length < 5) back("/admin/uang", "err", "Alasan wajib diisi (min. 5 karakter).");
  if (outcome !== "failed" && outcome !== "completed") back("/admin/uang", "err", "Hasil tidak valid.");
  let changed = false;
  try {
    changed = outcome === "failed" ? await failPayout(id, `Admin: ${reason}`) : await completePayout(id);
  } catch (e) {
    back("/admin/uang", "err", e instanceof Error ? e.message : "Gagal memproses payout.");
  }
  if (!changed) back("/admin/uang", "err", "Payout sudah final atau tidak ditemukan.");
  await audit(admin.id, outcome === "failed" ? "PAYOUT_FAIL_REFUND" : "PAYOUT_MARK_COMPLETED", `${reason}`, id);
  revalidatePath("/admin/uang");
  back("/admin/uang", "ok", outcome === "failed" ? "Payout digagalkan dan Kredit dikembalikan." : "Payout ditandai selesai.");
}

// ---------- Pengaturan API gateway ----------
const PROVIDERS: Provider[] = ["xendit", "midtrans", "iris"];
const providerOf = (f: FormData): Provider => {
  const p = str(f, "provider") as Provider;
  if (!PROVIDERS.includes(p)) back("/admin/api", "err", "Penyedia tidak dikenal.");
  return p;
};

/**
 * Simpan kunci satu penyedia. Wajib konfirmasi password admin: mengganti kunci payout bisa mengalihkan uang,
 * jadi sesi yang tercuri saja tidak cukup. Nilai TIDAK dicatat di audit (hanya nama field) dan tidak dikirim balik.
 */
export async function saveApiSettingsAction(formData: FormData) {
  const admin = await requireAdmin();
  const provider = providerOf(formData);
  const password = String(formData.get("adminPassword") ?? "");
  if (!admin.passwordHash || !password || !(await bcrypt.compare(password, admin.passwordHash))) {
    back("/admin/api", "err", "Password admin salah. Tidak ada yang disimpan.");
  }
  const changes: string[] = [];
  try {
    for (const f of CRED_FIELDS.filter((x) => x.provider === provider)) {
      if (formData.get(`clear:${f.id}`) === "on") {
        await clearCred(f.id);
        changes.push(`${f.id} dihapus`);
        continue;
      }
      const v = str(formData, f.id);
      if (v) {
        await setCred(f.id, v);
        changes.push(`${f.id} diisi`);
      }
    }
  } catch (e) {
    back("/admin/api", "err", e instanceof Error ? e.message : "Gagal menyimpan.");
  }
  await audit(admin.id, "API_KEYS_UPDATE", `${provider}: ${changes.join(", ") || "tanpa perubahan"}`);
  revalidatePath("/admin/api");
  back("/admin/api", "ok", changes.length ? `Tersimpan (${changes.length} perubahan). Berlaku dalam ±15 detik.` : "Tidak ada perubahan.");
}

export async function testApiAction(formData: FormData) {
  await requireAdmin();
  const provider = providerOf(formData);
  const r = await { xendit: pingXendit, midtrans: pingMidtrans, iris: pingIris }[provider]();
  back("/admin/api", r.ok ? "ok" : "err", `${provider[0].toUpperCase() + provider.slice(1)}: ${r.message}`);
}
