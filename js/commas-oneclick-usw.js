/* Standard Commas one-click for the US white funnel.
   Yes charges the saved card. No skips to the next page. */
(function (w) {
  var ENDPOINT = "https://hrlmqwkgruexsxpqmxje.supabase.co/functions/v1/commas-upsell";
  var OID_KEY = "commas_oid";

  var css = document.createElement("style");
  css.textContent = [
    "#oneclick-accept{display:flex;align-items:center;justify-content:center;width:100%;min-height:52px;border-radius:12px;background:#fe2c55;color:#fff;font-weight:800;text-decoration:none;font-size:15px}",
    "#oneclick-decline{display:block;margin-top:12px;text-align:center;color:#8a8a8e;font-size:12px;text-decoration:underline}",
    "#cms-gate{position:fixed;inset:0;background:rgba(255,255,255,.92);display:flex;align-items:center;justify-content:center;z-index:50;font-weight:700}",
    "#cms-gate[hidden]{display:none}"
  ].join("");
  document.head.appendChild(css);

  function getOid() {
    try {
      var q = new URLSearchParams(location.search).get("oid");
      if (q) {
        sessionStorage.setItem(OID_KEY, q);
        return q;
      }
      return sessionStorage.getItem(OID_KEY) || "";
    } catch (e) {
      return "";
    }
  }

  function withOid(path) {
    var u = new URL(path, location.origin);
    var oid = getOid();
    if (oid) u.searchParams.set("oid", oid);
    new URLSearchParams(location.search || "").forEach(function (v, k) {
      if (!u.searchParams.has(k)) u.searchParams.set(k, v);
    });
    return u.pathname + u.search;
  }

  function gate(msg) {
    var el = document.getElementById("cms-gate");
    if (!el) {
      el = document.createElement("div");
      el.id = "cms-gate";
      document.body.appendChild(el);
    }
    el.hidden = false;
    el.textContent = msg || "Processing…";
  }

  w.CommasUsw = {
    bind: function (opts) {
      var accept = document.getElementById("oneclick-accept");
      var decline = document.getElementById("oneclick-decline");
      var next = opts.nextUrl || "/thankyou/";
      var busy = false;
      if (decline) decline.setAttribute("href", withOid(next));

      function goNext() {
        location.assign(withOid(next));
      }

      if (decline) {
        decline.addEventListener("click", function (e) {
          e.preventDefault();
          if (!busy) goNext();
        });
      }
      if (!accept) return;
      accept.addEventListener("click", function (e) {
        e.preventDefault();
        if (busy) return;
        busy = true;
        gate("Processing…");
        var oid = getOid();
        if (!oid) {
          gate("Could not complete add-on. Continuing…");
          setTimeout(goNext, 900);
          return;
        }
        fetch(ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            oid: oid,
            produto: opts.produto,
            product_id: opts.productId,
            amount_cents: opts.amountCents
          })
        })
          .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
          .then(function (j) {
            gate(j && j.ok ? "Done." : "Could not complete add-on. Continuing…");
            setTimeout(goNext, j && j.ok ? 350 : 900);
          })
          .catch(function () {
            gate("Could not complete add-on. Continuing…");
            setTimeout(goNext, 900);
          });
      });
    }
  };
})(window);
