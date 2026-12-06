// Netlify Function: YouTube Data API proxy. The key lives in the Netlify env var YOUTUBE_API_KEY
// and never reaches the browser. GET /.netlify/functions/yt-search?q=song name  (empty q = trending)
const BASE = "https://www.googleapis.com/youtube/v3/";
const cache = new Map(); // tiny in-memory cache to save API quota
exports.handler = async (event) => {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return { statusCode: 501, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: "NOT_CONFIGURED" }) };
  const q = ((event.queryStringParameters || {}).q || "").trim().slice(0, 120);
  const hit = cache.get(q);
  if (hit && Date.now() - hit.t < 10 * 60 * 1000) return reply(hit.body);
  const url = q
    ? BASE + "search?part=snippet&type=video&videoCategoryId=10&videoEmbeddable=true&videoSyndicated=true&maxResults=20&q=" + encodeURIComponent(q) + "&key=" + key
    : BASE + "videos?part=snippet&chart=mostPopular&videoCategoryId=10&regionCode=IN&maxResults=20&key=" + key;
  try {
    const r = await fetch(url);
    const body = await r.text();
    if (!r.ok) {
      let msg = "YouTube HTTP " + r.status;
      try { msg = JSON.parse(body).error.message || msg; } catch (e) {}
      return { statusCode: 502, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: msg }) };
    }
    if (cache.size > 100) cache.clear();
    cache.set(q, { t: Date.now(), body });
    return reply(body);
  } catch (e) {
    return { statusCode: 502, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: "YouTube unreachable" }) };
  }
};
const reply = (body) => ({ statusCode: 200, headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=300" }, body });
