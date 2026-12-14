// Reçoit le formulaire sur notre propre domaine et le transmet à FormSubmit côté serveur.
// Ainsi le téléphone du client n'a jamais besoin de joindre formsubmit.co.
const EMAIL = "contact.eclaproprete@gmail.com";

export async function onRequestPost({ request }) {
  try {
    const data = await request.formData();
    const r = await fetch("https://formsubmit.co/ajax/" + EMAIL, {
      method: "POST",
      body: data,
      headers: {
        Accept: "application/json",
        Origin: "https://eclatpropretegatineau.ca",
        Referer: "https://eclatpropretegatineau.ca/reserver.html",
      },
    });
    const txt = await r.text();
    let ok = false;
    try { const j = JSON.parse(txt); ok = j.success === true || j.success === "true"; } catch (e) {}
    return new Response(JSON.stringify({ success: ok, status: r.status, detail: ok ? "" : txt.slice(0, 300) }), {
      status: ok ? 200 : 502,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ success: false, detail: String(e) }), {
      status: 500, headers: { "Content-Type": "application/json" },
    });
  }
}
