import { getStore } from "@netlify/blobs";
import { scryptSync, randomBytes, timingSafeEqual, createHmac } from "node:crypto";

const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });

/* ---------- token helpers ---------- */
const secret = () => { if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is not set"); return process.env.JWT_SECRET; };
const sign = u => {
  const body = Buffer.from(JSON.stringify({ u, exp: Date.now() + 30 * 864e5 })).toString("base64url");
  return body + "." + createHmac("sha256", secret()).update(body).digest("base64url");
};
function userFrom(req) {
  const [body, sig] = (req.headers.get("authorization") || "").replace(/^Bearer /, "").split(".");
  if (!body || !sig) return null;
  const good = createHmac("sha256", secret()).update(body).digest("base64url");
  if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try { const p = JSON.parse(Buffer.from(body, "base64url").toString()); return p.exp > Date.now() ? p.u : null; } catch { return null; }
}
const hash = (pw, salt) => scryptSync(pw, salt, 64).toString("hex");

/* ---------- /api/auth ---------- */
async function auth(req) {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  let b; try { b = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
  const name = String(b.username || "").trim(), pw = String(b.password || ""), key = name.toLowerCase();
  const users = getStore("users");
  if (b.action === "register") {
    if (!/^[A-Za-z0-9_.]{3,20}$/.test(name)) return json({ error: 'Username: 3–20 letters, numbers, "_" or "."' }, 400);
    if (pw.length < 6 || pw.length > 100) return json({ error: "Password must be 6–100 characters" }, 400);
    const salt = randomBytes(16).toString("hex");
    const r = await users.setJSON(key, { name, salt, hash: hash(pw, salt), created: Date.now() }, { onlyIfNew: true });
    if (r && r.modified === false) return json({ error: "That username is taken" }, 409);
    return json({ token: sign(key), username: name });
  }
  if (b.action === "login") {
    const u = /^[a-z0-9_.]{3,20}$/.test(key) ? await users.get(key, { type: "json" }) : null;
    if (!u || !timingSafeEqual(Buffer.from(hash(pw, u.salt)), Buffer.from(u.hash))) return json({ error: "Wrong username or password" }, 401);
    return json({ token: sign(key), username: u.name });
  }
  return json({ error: "Unknown action" }, 400);
}

/* ---------- /api/library ---------- */
async function library(req) {
  const user = userFrom(req);
  if (!user) return json({ error: "Not logged in" }, 401);
  const store = getStore("libraries");
  if (req.method === "GET") return json((await store.get(user, { type: "json" })) || { liked: [], playlists: [] });
  if (req.method === "PUT") {
    const text = await req.text();
    if (text.length > 900000) return json({ error: "Library too large" }, 413);
    let d; try { d = JSON.parse(text); } catch { return json({ error: "Bad JSON" }, 400); }
    if (!Array.isArray(d.liked) || !Array.isArray(d.playlists)) return json({ error: "Bad shape" }, 400);
    await store.setJSON(user, { liked: d.liked, playlists: d.playlists });
    return json({ ok: true });
  }
  return json({ error: "Method not allowed" }, 405);
}

/* ---------- /api/music (Jamendo proxy) ---------- */
async function music(req) {
  if (!userFrom(req)) return json({ error: "Not logged in" }, 401);
  const id = process.env.JAMENDO_CLIENT_ID;
  if (!id) return json({ error: "JAMENDO_CLIENT_ID is not set" }, 500);
  const p = new URL(req.url).searchParams;
  const q = new URLSearchParams({
    client_id: id, format: "json", limit: "40", audioformat: "mp32", imagesize: "300",
    offset: String(Math.max(0, parseInt(p.get("offset")) || 0)),
    order: p.get("q") ? "relevance" : "popularity_month"
  });
  if (p.get("q")) q.set("search", p.get("q").slice(0, 80));
  if (p.get("tag")) q.set("tags", p.get("tag").slice(0, 40));
  try {
    const d = await (await fetch("https://api.jamendo.com/v3.0/tracks/?" + q)).json();
    return json({ tracks: (d.results || []).filter(t => t.audio).map(t => ({
      id: "j" + t.id, title: t.name, artist: t.artist_name, album: t.album_name,
      src: t.audio, img: t.image || t.album_image || "", dur: t.duration })) });
  } catch { return json({ error: "Music service unavailable" }, 502); }
}

export default async (req) => {
  const path = new URL(req.url).pathname;
  try {
    if (path.endsWith("/auth")) return await auth(req);
    if (path.endsWith("/library")) return await library(req);
    if (path.endsWith("/music")) return await music(req);
    return json({ error: "Not found" }, 404);
  } catch (e) { return json({ error: "Server error: " + e.message }, 500); }
};

export const config = { path: ["/api/auth", "/api/library", "/api/music"] };
