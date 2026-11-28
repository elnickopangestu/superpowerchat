// Filter konten Superpowerchat (PRD V1.3 section 7).
// Kalau isSpam(message) === true, Support ditolak dengan pesan
// "Pesan mengandung kata terlarang."

const FORBIDDEN_WORDS: string[] = [
  // judi / gambling
  "judi", "slot", "gacor", "togel", "toto", "casino", "poker", "bandar", "sbobet",
  // pornografi
  "porn", "bokep", "porno", "sex", "seks", "telanjang", "nude", "nudes", "nsfw",
  // dilarang di seluruh codebase & UI (PRD section 6) — juga diblok di pesan
  "donasi", "donation", "donatur", "sumbangan", "galang dana", "kemanusiaan", "bencana", "bantuan",
  // link & kontak di luar platform
  "http", "www", "link", "wa.me", "whatsapp", "telegram", "t.me", "bit.ly", "tinyurl",
];

const LINK_RE = /(https?:\/\/|www\.|wa\.me|t\.me\/|bit\.ly|tinyurl|api\.whatsapp)/i;

// Nomor HP Indonesia: 08xxxxxxxxxx / +628xxxxxxxxxx
const PHONE_RE = /(\+62|62|0)8\d{7,12}\b/;

export function isSpam(message: string): boolean {
  const normalized = (message || "").toLowerCase().replace(/[\r\n]+/g, " ");
  if (LINK_RE.test(message || "")) return true;
  if (PHONE_RE.test(normalized)) return true;
  return FORBIDDEN_WORDS.some((w) => normalized.includes(w));
}

export function validateMessage(message: string): { valid: boolean; error?: string } {
  const trimmed = (message || "").trim();
  if (!trimmed) return { valid: false, error: "Pesan tidak boleh kosong." };
  if (trimmed.length > 500) return { valid: false, error: "Pesan maksimal 500 karakter." };
  if (isSpam(trimmed)) return { valid: false, error: "Pesan mengandung kata terlarang." };
  return { valid: true };
}
