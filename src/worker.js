// Handles the contact form (POST /contact) and emails it to John.
// Everything else is served from the static site in ./public.

const TO = "john@localwebsiteauditor.com";
const FROM = { email: "noreply@forms.localwebsiteauditor.com", name: "Local Website Auditor Form" };

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const clean = (v, max) => String(v ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, max);

const back = (request, status) => {
  const url = new URL("/", request.url);
  url.searchParams.set("form", status);
  url.hash = "contact";
  return Response.redirect(url.toString(), 303);
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/contact") {
      if (request.method !== "POST") return Response.redirect(new URL("/#contact", request.url).toString(), 303);

      let data;
      try {
        data = await request.formData();
      } catch {
        return back(request, "error");
      }

      // Honeypot: real visitors never see this field. Pretend success to bots.
      if (clean(data.get("_honey"), 100)) return back(request, "sent");

      const name = clean(data.get("name"), 120);
      const business = clean(data.get("business"), 160);
      const phone = clean(data.get("phone"), 40);
      const website = clean(data.get("website"), 200);
      const need = clean(data.get("need"), 120);

      if (!name || !business || !phone || !need) return back(request, "missing");

      const rows = [
        ["Name", name],
        ["Business", business],
        ["Phone", phone],
        ["Website", website || "(none given)"],
        ["Needs help with", need],
      ];

      const text = rows.map(([k, v]) => `${k}: ${v}`).join("\n");
      const html =
        "<table cellpadding='6' style='font-family:Arial,sans-serif;font-size:15px;border-collapse:collapse'>" +
        rows.map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`).join("") +
        "</table>";

      try {
        await env.EMAIL.send({
          to: TO,
          from: FROM,
          subject: `New audit request: ${business}`,
          text,
          html,
        });
      } catch (err) {
        console.error("send failed", err && err.code, err && err.message);
        return back(request, "error");
      }

      return back(request, "sent");
    }

    return env.ASSETS.fetch(request);
  },
};
