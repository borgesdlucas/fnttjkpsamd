import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 4180);
const FAN_API = "https://www.fanbasis.com/public-api";
const PRODUCT_ID = "yEPY6";
const PRODUCT_KEY = "main_usw";
const SCRAPECREATORS_KEY = process.env.SCRAPECREATORS_KEY || "";
const SCRAPECREATORS_BASE = "https://api.scrapecreators.com";

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
}

const envRoot = path.resolve(root, "../exit-en-cms");
loadEnvFile(path.join(envRoot, ".env.local"));
loadEnvFile(path.join(envRoot, ".env"));

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".json": "application/json; charset=utf-8"
};

function sendJson(res, status, body) {
  const raw = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(raw);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function originOf(req) {
  const host = req.headers.host || "127.0.0.1:" + port;
  return "http://" + host;
}

async function createEmbedded(req, res) {
  const body = req.method === "POST" ? await readBody(req) : {};
  const creatorId = process.env.FANBASIS_CREATOR_ID || "";
  const apiKey = process.env.FANBASIS_API_KEY || "";
  if (!creatorId) return sendJson(res, 400, { error: "Missing FANBASIS_CREATOR_ID" });
  if (!apiKey) return sendJson(res, 400, { error: "Missing FANBASIS_API_KEY" });

  const productId = PRODUCT_ID;
  const metadata = {
    local_project: "ttkpay-eua",
    surface: "checkout-front",
    lang: "en",
    product_key: PRODUCT_KEY
  };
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
      product_id: productId,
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
    product_id: productId,
    checkout_session_secret: secret,
    environment: process.env.FANBASIS_ENVIRONMENT || "production"
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  const pathname = decodeURIComponent(url.pathname);

  if (pathname === "/api/config" && req.method === "GET") {
    const base = originOf(req);
    return sendJson(res, 200, {
      creatorId: process.env.FANBASIS_CREATOR_ID || "",
      environment: process.env.FANBASIS_ENVIRONMENT || "production",
      products: {
        main_usw: {
          id: PRODUCT_ID,
          title: "Identity confirmation",
          amount_cents: 3700,
          successRedirectUrl: base + "/up1/"
        }
      }
    });
  }

  if (pathname === "/api/tiktok/profile" && req.method === "GET") {
    const handle = (url.searchParams.get("handle") || "").replace(/^@/, "");
    if (!handle) return sendJson(res, 400, { error: "Missing handle" });
    try {
      const up = await fetch(`${SCRAPECREATORS_BASE}/v1/tiktok/profile?handle=${encodeURIComponent(handle)}`, {
        headers: { "x-api-key": SCRAPECREATORS_KEY }
      });
      const json = await up.json();
      return sendJson(res, up.status, json);
    } catch (err) {
      return sendJson(res, 502, { error: err.message });
    }
  }

  if (pathname === "/api/tiktok/followers" && req.method === "GET") {
    const handle = (url.searchParams.get("handle") || "").replace(/^@/, "");
    if (!handle) return sendJson(res, 400, { error: "Missing handle" });
    try {
      const up = await fetch(`${SCRAPECREATORS_BASE}/v1/tiktok/user/followers?handle=${encodeURIComponent(handle)}`, {
        headers: { "x-api-key": SCRAPECREATORS_KEY }
      });
      const json = await up.json();
      return sendJson(res, up.status, json);
    } catch (err) {
      return sendJson(res, 502, { error: err.message });
    }
  }

  if (pathname === "/api/checkout-sessions/embedded") {
    if (req.method !== "POST" && req.method !== "GET") {
      res.writeHead(405, { Allow: "GET, POST" });
      res.end();
      return;
    }
    try {
      await createEmbedded(req, res);
    } catch (err) {
      sendJson(res, 500, { error: err.message || "Embedded session error" });
    }
    return;
  }

  let rel = pathname === "/" ? "/index.html" : pathname;
  if (rel.endsWith("/")) rel += "index.html";
  const file = path.normalize(path.join(root, rel));
  if (!file.startsWith(root)) {
    res.writeHead(403);
    res.end();
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, {
      "Content-Type": types[path.extname(file)] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    res.end(data);
  });
});

server.listen(port, "127.0.0.1", () => {
  const ready = Boolean(process.env.FANBASIS_API_KEY && process.env.FANBASIS_CREATOR_ID);
  console.log("Funil EUA em http://127.0.0.1:" + port + (ready ? " (checkout embed pronto)" : " (checkout embed sem credencial)"));
});
