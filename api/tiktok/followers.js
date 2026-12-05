export default async function handler(req, res) {
  const handle = (req.query.handle || "").replace(/^@/, "");
  if (!handle) return res.status(400).json({ error: "Missing handle" });

  const key = process.env.SCRAPECREATORS_KEY;
  if (!key) return res.status(500).json({ error: "API key not configured" });

  try {
    const upstream = await fetch(
      `https://api.scrapecreators.com/v1/tiktok/user/followers?handle=${encodeURIComponent(handle)}`,
      { headers: { "x-api-key": key } }
    );
    const data = await upstream.json();
    return res.status(upstream.status).json(data);
  } catch (err) {
    return res.status(502).json({ error: err.message });
  }
}
