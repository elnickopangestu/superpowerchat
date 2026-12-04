import { ImageResponse } from "next/og";
import { db } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Kartu status untuk Instagram Story (1080x1920, kartu putih di tengah ala Threads).
// Publik: isi status memang tampil di halaman /status/[id]. Avatar memakai inisial (tanpa fetch gambar luar).
const W = 1080;
const H = 1920;

function ago(d: Date) {
  const s = Math.max(1, Math.floor((Date.now() - d.getTime()) / 1000));
  if (s < 60) return `${s}d`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}j`;
  return `${Math.floor(s / 86400)}h`;
}
const nf = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(".", ",")}rb` : String(n));

function Stat({ n, children }: { n: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", marginRight: 44 }}>
      <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#444" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
      {n && <span style={{ marginLeft: 12 }}>{n}</span>}
    </div>
  );
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const s = await db.status.findUnique({
    where: { id: params.id },
    select: {
      body: true, createdAt: true,
      author: { select: { username: true, isVerified: true, isPro: true, blueForever: true } },
    },
  });
  if (!s) return new Response("Tidak ditemukan", { status: 404 });
  const [likes, comments, reposts] = await Promise.all([
    db.statusLike.count({ where: { statusId: params.id } }),
    db.comment.count({ where: { statusId: params.id } }),
    db.statusRepost.count({ where: { statusId: params.id } }),
  ]);
  const body = s.body.length > 360 ? s.body.slice(0, 357).trimEnd() + "…" : s.body;
  const blue = s.author.isPro || s.author.blueForever;
  const initial = s.author.username.slice(0, 1).toUpperCase();
  const size = body.length > 220 ? 38 : body.length > 120 ? 44 : 52;

  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", alignItems: "center", justifyContent: "center", background: "#F2F2F5" }}>
        <div style={{ width: 920, display: "flex", flexDirection: "column", background: "#fff", borderRadius: 56, padding: 64, boxShadow: "0 8px 40px rgba(0,0,0,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <div style={{ width: 96, height: 96, borderRadius: 48, background: "#FD5D01", color: "#fff", fontSize: 48, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>
              {initial}
            </div>
            <div style={{ display: "flex", alignItems: "center", marginLeft: 28, fontSize: 44, fontWeight: 800, color: "#111" }}>
              {s.author.username}
              {s.author.isVerified && (
                <svg width="44" height="44" viewBox="0 0 24 24" style={{ marginLeft: 12 }}>
                  <circle cx="12" cy="12" r="11" fill={blue ? "#0095F6" : "#8E959E"} />
                  <path d="M7.4 12.4l3.1 3.1 6.1-6.6" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
              <span style={{ marginLeft: 16, fontSize: 38, fontWeight: 500, color: "#8A8A8E" }}>{ago(s.createdAt)}</span>
            </div>
          </div>
          <div style={{ display: "flex", marginTop: 44, fontSize: size, lineHeight: 1.35, color: "#111", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{body}</div>
          <div style={{ display: "flex", alignItems: "center", marginTop: 52, fontSize: 34, color: "#444", fontWeight: 600 }}>
            <Stat n={nf(likes)}><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /></Stat>
            <Stat n={nf(comments)}><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" /></Stat>
            <Stat n={nf(reposts)}><path d="m2 9 3-3 3 3" /><path d="M13 18H7a2 2 0 0 1-2-2V6" /><path d="m22 15-3 3-3-3" /><path d="M11 6h6a2 2 0 0 1 2 2v10" /></Stat>
            <Stat n=""><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></Stat>
          </div>
          <div style={{ display: "flex", marginTop: 56, paddingTop: 36, borderTop: "2px solid #ECECEF", fontSize: 34, fontWeight: 800, color: "#FD5D01" }}>
            superpowerchat.com
          </div>
        </div>
      </div>
    ),
    { width: W, height: H, headers: { "Cache-Control": "public, max-age=300, s-maxage=300" } },
  );
}
