// Reçoit le formulaire sur notre propre domaine et l'envoie par courriel.
// 1) Resend (clé RESEND_KEY dans Cloudflare), sinon 2) FormSubmit.
const EMAIL = "contact.eclaproprete@gmail.com";
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

async function viaResend(key, fields, files) {
  const rows = Object.entries(fields).filter(([k]) => !k.startsWith("_"))
    .map(([k, v]) => `<tr><td style="padding:8px;border:1px solid #ddd;background:#f4f7fa"><b>${esc(k)}</b></td><td style="padding:8px;border:1px solid #ddd">${esc(v).replace(/\n/g, "<br>")}</td></tr>`).join("");
  const attachments = [];
  for (const [, f] of files) {
    const buf = new Uint8Array(await f.arrayBuffer());
    let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    attachments.push({ filename: f.name || "photo.jpg", content: btoa(bin) });
  }
  const body = {
    from: "Site Éclat Propreté <onboarding@resend.dev>",
    to: [EMAIL],
    subject: `Nouvelle demande : ${fields["Service"] || "réservation"} – ${fields["Nom"] || ""}`,
    html: `<h2 style="font-family:Arial">Nouvelle demande de réservation</h2><table style="border-collapse:collapse;font-family:Arial;font-size:15px">${rows}</table>`,
  };
  if (fields["email"]) body.reply_to = fields["email"];
  if (attachments.length) body.attachments = attachments;
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { ok: r.ok, status: r.status, txt: (await r.text()).slice(0, 300) };
}

async function viaFormSubmit(fields, files) {
  let body, ctype = {};
  if (files.length) { body = new FormData(); for (const k in fields) body.append(k, fields[k]); for (const [k, f] of files) body.append(k, f, f.name || "photo.jpg"); }
  else { body = JSON.stringify(fields); ctype = { "Content-Type": "application/json" }; }
  const r = await fetch("https://formsubmit.co/ajax/" + EMAIL, { method: "POST", body, headers: { ...ctype, Accept: "application/json", Origin: "https://eclatpropretegatineau.ca", Referer: "https://eclatpropretegatineau.ca/reserver.html" } });
  const txt = await r.text(); let ok = false;
  try { const j = JSON.parse(txt); ok = j.success === true || j.success === "true"; } catch (e) {}
  return { ok, status: r.status, txt: txt.slice(0, 300) };
}

// Alerte sur le téléphone (application ntfy). Le canal est secret : variable NTFY_TOPIC dans Cloudflare,
// jamais dans ce dépôt public. Pas de nom, téléphone ni adresse dans l'alerte : les détails sont dans le courriel.
async function alerte(env, title, message) {
  if (!env || !env.NTFY_TOPIC) return { ok: false, status: 0 };
  const headers = { "Content-Type": "application/json" };
  if (env.NTFY_TOKEN) headers.Authorization = "Bearer " + env.NTFY_TOKEN;
  const body = JSON.stringify({ topic: env.NTFY_TOPIC.trim(), title, message, priority: 5, tags: ["rotating_light"], click: "https://mail.google.com/mail/" });
  let status = 0;
  for (const wait of [0, 1500, 3000, 5000, 7000]) {
    if (wait) await new Promise(r => setTimeout(r, wait));
    try { const r = await fetch("https://ntfy.sh/", { method: "POST", headers, body, signal: AbortSignal.timeout(2500) }); status = r.status; if (r.ok) return { ok: true, status }; } catch (e) {}
  }
  console.log("alerte non envoyée", status);
  return { ok: false, status };
}

export async function onRequestPost({ request, env, waitUntil }) {
  try {
    const data = await request.formData();
    const fields = {}, files = [];
    for (const [k, v] of data.entries()) {
      if (typeof v === "string") { if (v.trim() !== "") fields[k] = v; }
      else if (v && v.size > 0) files.push([k, v]);
    }
    if (fields["_honey"]) return J({ success: true });
    if (!fields["Nom"] && !fields["Téléphone"]) return J({ success: false, detail: "vide" }, 400);
    // En arrière-plan : ne ralentit ni ne bloque jamais la demande du client.
    waitUntil(alerte(env, "Nouvelle réservation !", [fields["Service"], fields["Ville"], fields["Date souhaitée"], fields["Moment"]].filter(Boolean).join(" · ").slice(0, 300) || "Voir le courriel"));
    let res = null;
    if (env && env.RESEND_KEY) res = await viaResend(env.RESEND_KEY, fields, files);
    if (!res || !res.ok) res = await viaFormSubmit(fields, files);
    return J({ success: res.ok, status: res.status, detail: res.ok ? "" : res.txt }, res.ok ? 200 : 502);
  } catch (e) { return J({ success: false, detail: String(e) }, 500); }
}

export async function onRequestGet({ request, env }) {
  const t = new URL(request.url).searchParams.get("alerte");
  if (t && env && env.NTFY_TOPIC && t === env.NTFY_TOPIC.trim()) {
    const a = await alerte(env, "Test : l'alerte fonctionne", "Les nouvelles réservations du site sonneront comme ceci.");
    return J({ alerte: a.ok, status: a.status });
  }
  return J({ ok: true, service: "reserver", v: 12, resend: !!(env && env.RESEND_KEY), alerte: !!(env && env.NTFY_TOPIC) });
}
