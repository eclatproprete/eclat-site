// Reçoit le formulaire sur notre propre domaine et le transmet à FormSubmit côté serveur.
// Ainsi le téléphone du client n'a jamais besoin de joindre formsubmit.co.
const EMAIL = "contact.eclaproprete@gmail.com";

export async function onRequestPost({ request }) {
  try {
    const data = await request.formData();
    // On reconstruit les données : champs texte + photo seulement si elle existe vraiment
    const fields = {}, files = [];
    for (const [k, v] of data.entries()) {
      if (typeof v === "string") { if (v.trim() !== "") fields[k] = v; }
      else if (v && v.size > 0) files.push([k, v]);
    }
    if (!fields["Nom"] && !fields["Téléphone"]) {
      return new Response(JSON.stringify({ success: false, detail: "vide" }), { status: 400, headers: { "Content-Type": "application/json" } });
    }
    let body, ctype = {};
    if (files.length) {
      body = new FormData();
      for (const k in fields) body.append(k, fields[k]);
      for (const [k, f] of files) body.append(k, f, f.name || "photo.jpg");
    } else {
      body = JSON.stringify(fields);
      ctype = { "Content-Type": "application/json" };
    }
    const r = await fetch("https://formsubmit.co/ajax/" + EMAIL, {
      method: "POST",
      body,
      headers: {
        ...ctype,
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

export async function onRequestGet({ request }) {
  const u = new URL(request.url);
  if (u.searchParams.get("test") === "eclat7") {
    const r = await fetch("https://formsubmit.co/ajax/" + EMAIL, {
      method: "POST",
      body: JSON.stringify({ Service: "TEST technique (ignorer)", Nom: "Test du site", "Téléphone": "000" }),
      headers: { "Content-Type": "application/json", Accept: "application/json", Origin: "https://eclatpropretegatineau.ca", Referer: "https://eclatpropretegatineau.ca/reserver.html" },
    });
    return new Response(JSON.stringify({ status: r.status, body: (await r.text()).slice(0, 500) }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  return new Response(JSON.stringify({ ok: true, service: "reserver", v: 8 }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
