const FAN_API = "https://www.fanbasis.com/public-api";
const PRODUCT_ID = "yEPY6";
const PRODUCT_KEY = "main_usw";

function sendJson(res, status, body) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.status(status).json(body);
}

function readBody(req) {
  const body = req.body;
  if (body && typeof body === "object") return body;
  if (typeof body === "string" && body.trim()) {
    try {
      return JSON.parse(body);
    } catch {
      throw new Error("Invalid JSON body");
    }
  }
  return {};
}

export default async function handler(req, res) {
  if (req.method !== "POST" && req.method !== "GET") {
    res.setHeader("Allow", "GET, POST");
    res.status(405).end();
    return;
  }

  try {
    const body = req.method === "POST" ? readBody(req) : {};
    const creatorId = process.env.FANBASIS_CREATOR_ID || "";
    const apiKey = process.env.FANBASIS_API_KEY || "";
    if (!creatorId) return sendJson(res, 400, { error: "Missing FANBASIS_CREATOR_ID" });
    if (!apiKey) return sendJson(res, 400, { error: "Missing FANBASIS_API_KEY" });

    const metadata = {
      local_project: "ttkpay-eua",
      surface: "checkout-front",
      lang: "en",
      product_key: PRODUCT_KEY
    };
    // Repassa todos os params que chegaram na URL (sku, utm_*, custom, aff_sub,
    // sck, sub1, etc.) pro metadata, pra casar a venda no webhook. Nao sobrescreve
    // os campos fixos acima; cap de 40 chaves e 300 chars por valor.
    if (body.params && typeof body.params === "object") {
      let count = 0;
      for (const k of Object.keys(body.params)) {
        if (count >= 40) break;
        const key = String(k).slice(0, 60);
        if (!key || key in metadata) continue;
        const val = body.params[k];
        if (val == null || val === "") continue;
        metadata[key] = String(val).slice(0, 300);
        count++;
      }
    }
    // Campos canonicos (vencem qualquer versao vinda em params).
    if (body.ttclid) metadata.ttclid = String(body.ttclid).slice(0, 200);
    if (body.ttp) metadata.ttp = String(body.ttp).slice(0, 200);
    if (body.oid) metadata.oid = String(body.oid).slice(0, 80);

    const upstream = await fetch(FAN_API + "/checkout-sessions/embedded", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        creator_id: creatorId,
        product_id: PRODUCT_ID,
        metadata
      })
    });

    const text = await upstream.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = {};
    }
    if (!upstream.ok) {
      return sendJson(res, 502, { error: "Embedded session failed", status: upstream.status });
    }
    const secret =
      json?.data?.checkout_session_secret ||
      json?.checkout_session_secret ||
      json?.data?.data?.checkout_session_secret;
    if (!secret) {
      return sendJson(res, 502, { error: "No checkout session in response" });
    }
    return sendJson(res, 200, {
      ok: true,
      creator_id: creatorId,
      product_id: PRODUCT_ID,
      checkout_session_secret: secret,
      environment: process.env.FANBASIS_ENVIRONMENT || "production"
    });
  } catch (err) {
    return sendJson(res, 500, { error: err.message || "Embedded session error" });
  }
}
