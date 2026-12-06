// VIBEX Radio: server-side lookup of public internet-radio stations in the community Radio Browser directory (https://www.radio-browser.info).
// No API key needed. GET /.netlify/functions/radio?k=bollywood  -> { stations: [{id,name,url,art,meta,codec,bitrate}] }
// Only https, non-HLS streams are returned. VIBEX only plays the station's own public stream URL — nothing is proxied or re-hosted.
const TAGS = {
  bollywood: "bollywood", hindi: "hindi", punjabi: "punjabi", tamil: "tamil", telugu: "telugu", pop: "pop", rock: "rock", hiphop: "hip hop",
  electronic: "electronic", jazz: "jazz", classical: "classical", lofi: "lofi", devotional: "devotional",
  chill: "chillout", party: "dance", focus: "ambient", workout: "edm", romantic: "romantic", relax: "lounge"
};
const MIRRORS = ["de1", "fr1", "nl1", "at1"].map(h => "https://" + h + ".api.radio-browser.info");
const cache = new Map();
const J = (code, obj, extra) => ({ statusCode: code, headers: Object.assign({ "Content-Type": "application/json" }, extra || {}), body: JSON.stringify(obj) });
const clip = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001F]/g, " ").trim().slice(0, n);
const https = u => typeof u === "string" && /^https:\/\/[^\s"'<>]{4,400}$/.test(u);

function shape(raw) {
  const seen = new Set(), out = [];
  for (const r of Array.isArray(raw) ? raw : []) {
    const url = r.url_resolved || r.url;
    if (!r || !https(url) || r.hls === 1 || r.lastcheckok === 0) continue;
    const codec = String(r.codec || "").toLowerCase();
    if (codec && !/mp3|aac|ogg|opus|mpeg/.test(codec)) continue;
    const name = clip(r.name, 80), nk = name.toLowerCase().replace(/[^a-z0-9]+/g, "");
    if (!name || seen.has(nk)) continue;
    seen.add(nk);
    out.push({
      id: clip(r.stationuuid, 60).replace(/[^\w-]/g, ""), name, url,
      art: https(r.favicon) ? r.favicon : "",
      meta: [clip(r.country, 30), clip(r.tags, 60).split(",").slice(0, 2).join(", ")].filter(Boolean).join(" · "),
      codec: codec || "", bitrate: Number(r.bitrate) || 0
    });
    if (out.length >= 25) break;
  }
  return out;
}

exports.handler = async (event) => {
  if (event.httpMethod !== "GET") return J(405, { error: "GET only" });
  const key = String((event.queryStringParameters || {}).k || "").toLowerCase();
  const tag = TAGS[key];
  if (!tag) return J(400, { error: "Unknown station group" });
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < 15 * 60 * 1000) return J(200, { stations: hit.s }, { "Cache-Control": "public, max-age=300" });

  let lastErr = "Radio directory unreachable";
  for (const base of MIRRORS.slice(0, 3)) {
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 3200);
    try {
      const url = base + "/json/stations/search?tag=" + encodeURIComponent(tag) + "&tagExact=true&hidebroken=true&is_https=true&order=votes&reverse=true&limit=60";
      const r = await fetch(url, { signal: ac.signal, headers: { "User-Agent": "VIBEX/3.0" } });
      clearTimeout(tm);
      if (!r.ok) { lastErr = "Radio directory error " + r.status; continue; }
      const stations = shape(await r.json());
      if (cache.size > 40) cache.clear();
      cache.set(key, { t: Date.now(), s: stations });
      return J(200, { stations }, { "Cache-Control": "public, max-age=300" });
    } catch (e) { clearTimeout(tm); lastErr = e && e.name === "AbortError" ? "Radio directory took too long" : "Radio directory unreachable"; }
  }
  return J(502, { error: lastErr });
};
