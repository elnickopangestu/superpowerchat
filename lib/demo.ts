// Mode demo: 6 profil contoh yang bisa dipakai login sekali klik (tanpa password).
// Aktif HANYA bila env DEMO_MODE=1. Hanya email di daftar ini yang bisa masuk lewat jalur demo,
// jadi akun asli tidak pernah bisa dimasuki tanpa password.
export const DEMO_DOMAIN = "@demo.superpowerchat.local";

export const DEMO_PROFILES = [
  { username: "sari_gamer", name: "Sari Putri", tag: "Creator Gaming" },
  { username: "chef_budi", name: "Budi Santoso", tag: "Creator Masak" },
  { username: "maya_musik", name: "Maya Lestari", tag: "Creator Musik" },
  { username: "dimas_bisnis", name: "Dimas Pratama", tag: "Supporter (saldo besar)" },
  { username: "rina_edu", name: "Rina Wulandari", tag: "Creator Edukasi" },
  { username: "andi_fans", name: "Andi Wijaya", tag: "Supporter / penonton" },
] as const;

export const DEMO_EMAILS: string[] = DEMO_PROFILES.map((p) => `${p.username}${DEMO_DOMAIN}`);

export function demoEnabled(): boolean {
  return process.env.DEMO_MODE === "1";
}
