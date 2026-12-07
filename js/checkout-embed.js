/* Front-only Fanbasis embed for the $37 identity confirmation (yEPY6). */
(async function () {
  var statusEl = document.getElementById("status");
  var container = document.getElementById("checkout-container");
  if (!container) return;

  function setStatus(msg, kind) {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.className = kind || "";
  }

  function getOrCreateOid() {
    try {
      var fromUrl = new URLSearchParams(location.search).get("oid");
      if (fromUrl && String(fromUrl).trim()) {
        sessionStorage.setItem("commas_oid", String(fromUrl).trim());
        return String(fromUrl).trim();
      }
    } catch (_) {}
    try {
      var existing = sessionStorage.getItem("commas_oid");
      if (existing) return existing;
    } catch (_) {}
    var oid =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : "oid-" + Date.now().toString(36);
    try {
      sessionStorage.setItem("commas_oid", oid);
    } catch (_) {}
    return oid;
  }

  function successUrl() {
    var u = new URL("/up1/", location.origin);
    new URLSearchParams(location.search || "").forEach(function (v, k) {
      u.searchParams.set(k, v);
    });
    var oid = getOrCreateOid();
    if (oid) u.searchParams.set("oid", oid);
    return u.toString();
  }

  function embedHeight() {
    return window.matchMedia("(max-width: 480px)").matches ? "1020px" : "920px";
  }

  function sizeIframe() {
    var h = embedHeight();
    var iframe = container.querySelector("iframe");
    container.style.height = h;
    container.style.minHeight = h;
    if (!iframe) return;
    iframe.style.width = "100%";
    iframe.style.height = h;
    iframe.style.minHeight = h;
    iframe.style.border = "0";
    iframe.style.display = "block";
    if (!iframe.getAttribute("allow")) iframe.setAttribute("allow", "payment *");
  }

  function mountFallback(session) {
    var src =
      "https://embedded.fanbasis.io/session/" +
      encodeURIComponent(session.creatorId) +
      "/" +
      encodeURIComponent(session.productId) +
      "/" +
      encodeURIComponent(session.secret) +
      "?theme=light&show_product_info=false&show_submit_button=true&show_coupon_row=false";
    container.innerHTML = "";
    var iframe = document.createElement("iframe");
    iframe.src = src;
    iframe.title = "Secure checkout";
    iframe.setAttribute("allow", "payment *");
    container.appendChild(iframe);
    sizeIframe();
    setStatus("Enter your payment details below.", "ok");
  }

  async function waitForSdk() {
    var start = Date.now();
    while (typeof PaymentCheckout === "undefined" && Date.now() - start < 4000) {
      await new Promise(function (r) { setTimeout(r, 50); });
    }
    return typeof PaymentCheckout !== "undefined";
  }

  try {
    var q = new URLSearchParams(location.search || "");
    var oid = getOrCreateOid();
    // Repassa TODOS os params que chegaram na URL (ttclid, sku, utm_*, custom,
    // aff_sub, sck, sub1, etc.) pro metadata da sessao, pra casar a venda no
    // webhook. ttclid/ttp/oid tambem vao explicitos (campos canonicos).
    var allParams = {};
    q.forEach(function (v, k) { if (v) allParams[k] = v; });
    var res = await fetch("/api/checkout-sessions/embedded", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        product_key: "main_usw",
        product_id: "yEPY6",
        oid: oid,
        ttclid: q.get("ttclid") || "",
        ttp: q.get("ttp") || "",
        lang: "en",
        params: allParams
      })
    });
    var json = await res.json();
    if (!res.ok || !json.checkout_session_secret) {
      throw new Error(json.error || "Checkout session not ready");
    }
    var session = {
      creatorId: json.creator_id,
      productId: json.product_id || "yEPY6",
      secret: json.checkout_session_secret,
      environment: json.environment || "production"
    };
    var next = successUrl();
    var hasSdk = await waitForSdk();
    if (!hasSdk) {
      mountFallback(session);
      return;
    }
    container.innerHTML = "";
    var checkout = PaymentCheckout.create({
      creatorId: session.creatorId,
      productId: session.productId,
      checkoutSessionSecret: session.secret,
      environment: session.environment,
      containerOptions: { width: "100%", height: embedHeight() },
      showSubmitButton: true,
      theme: {
        theme: "light",
        accent_color: "#fe2c55",
        show_product_info: false,
        show_coupon_row: false,
        show_powered_by: true
      },
      redirectSettings: {
        success_redirect_url: next,
        failure_redirect_url: location.href,
        always_redirect: true
      }
    });
    checkout.on("checkout:loaded", function () {
      sizeIframe();
      setStatus("Enter your payment details below.", "ok");
    });
    checkout.on("form:ready", function () {
      sizeIframe();
      setStatus("Enter your payment details below.", "ok");
    });
    checkout.on("checkout:success", function (data) {
      var url = new URL(next);
      var id = data && (data.transactionId || data.transaction_id);
      if (id) url.searchParams.set("txn", id);
      location.href = url.toString();
    });
    checkout.on("checkout:error", function (err) {
      setStatus((err && err.message) || "Checkout error", "err");
    });
    checkout.attachToElement(container);
    await checkout.init();
    sizeIframe();
    setTimeout(sizeIframe, 400);
    setTimeout(sizeIframe, 1200);
  } catch (err) {
    setStatus((err && err.message) || "Failed to open checkout", "err");
  }
})();
