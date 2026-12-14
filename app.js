/* ====== Réglages : modifier ici seulement ====== */
const CONFIG = {
  phone: "+16132048353",
  phoneText: "613-204-8353",
  email: "contact.eclaproprete@gmail.com",     // courriel affiché sur le site
  formEmail: "contact.eclaproprete@gmail.com", // courriel qui reçoit les réservations
  messenger: "https://www.facebook.com/share/19mKWh1uMy/" // page Facebook
};
/* ============================================== */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

$$("[data-tel]").forEach(a => (a.href = "tel:" + CONFIG.phone));
$$("[data-tel-text]").forEach(a => (a.textContent = CONFIG.phoneText));
$$("[data-mail]").forEach(a => (a.href = "mailto:" + CONFIG.email));
$$("[data-mail-text]").forEach(a => (a.textContent = CONFIG.email));
$$("[data-fb]").forEach(a => { a.href = CONFIG.messenger; a.target = "_blank"; a.rel = "noopener"; });
$$("[data-year]").forEach(e => (e.textContent = new Date().getFullYear()));

const ICON = {
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  msg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2-5.3A8.5 8.5 0 1 1 21 11.5z"/></svg>'
};

/* Barre d'actions mobile */
if (!document.body.dataset.nodock) {
  const third = CONFIG.messenger
    ? `<a href="${CONFIG.messenger}" target="_blank" rel="noopener">${ICON.msg}Facebook</a>`
    : `<a href="mailto:${CONFIG.email}">${ICON.msg}Courriel</a>`;
  document.body.insertAdjacentHTML("beforeend",
    `<nav class="dock"><a href="tel:${CONFIG.phone}">${ICON.phone}Appeler</a><a class="main" href="/reserver.html">${ICON.cal}Réserver</a>${third}</nav>`);
}

/* Vidéos avant-après : chargées seulement quand on arrive dessus */
const loadMedia = fig => {
  const name = fig.dataset.media, ph = $(".ph", fig);
  if (!ph) return;
  const reveal = () => { const s = fig.closest("[data-ba]"); if (s) s.hidden = false; };
  const v = document.createElement("video");
  Object.assign(v, { muted: true, loop: true, playsInline: true, autoplay: true, preload: "auto" });
  v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
  v.onloadeddata = () => { ph.replaceWith(v); v.play().catch(() => {}); };
  v.onerror = () => {
    const i = new Image(); i.alt = "";
    i.onload = () => ph.replaceWith(i);
    i.onerror = () => fig.remove();
    i.src = `/img/${name}.jpg`;
  };
  v.src = `/img/${name}.mp4`;
  reveal();
};
const figs = $$("[data-media]");
figs.forEach(f => { const s = f.closest("[data-ba]"); if (s) s.hidden = false; });
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { io.unobserve(e.target); loadMedia(e.target); }
  }), { rootMargin: "300px" });
  figs.forEach(f => io.observe(f));
} else figs.forEach(loadMedia);

/* Application installable */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
const seen = () => { try { return localStorage.getItem("ep_install") } catch (e) { return 1 } };
const hide = () => { try { localStorage.setItem("ep_install", "1") } catch (e) {} };
function banner(text, onYes) {
  if (standalone || seen()) return;
  document.body.insertAdjacentHTML("beforeend",
    `<div class="install on"><img src="/icons/icon-192.png" alt=""><p><b>Installer l'application</b><br><small>${text}</small></p>${onYes ? '<button class="btn btn-primary btn-sm" id="instYes">Installer</button>' : ""}<button class="x" id="instX" aria-label="Fermer">×</button></div>`);
  $("#instX").onclick = () => { $(".install").remove(); hide(); };
  if (onYes) $("#instYes").onclick = onYes;
}
let deferred;
window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault(); deferred = e;
  setTimeout(() => banner("Réservez plus vite, en un clic.", async () => {
    $(".install").remove(); hide(); deferred.prompt();
  }), 6000);
});
const iOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
if (iOS && !standalone) setTimeout(() => banner("Touchez Partager, puis « Sur l'écran d'accueil »."), 8000);

/* ====== Réservation ====== */
const form = $("#bookForm");
if (form) {
  form.action = "https://formsubmit.co/" + CONFIG.formEmail;
  const panes = $$(".pane", form), bars = $$(".progress i");
  let step = 0;
  const pre = new URLSearchParams(location.search).get("service");
  if (pre) { const r = $(`input[name="Service"][data-k="${pre}"]`, form); if (r) { r.checked = true; setTimeout(() => show(1), 0); } }

  const show = n => {
    step = n;
    panes.forEach((p, i) => p.classList.toggle("on", i === n));
    bars.forEach((b, i) => b.classList.toggle("on", i <= n));
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (n === panes.length - 1) recap();
  };
  const err = (p, on) => $(".err", p) && $(".err", p).classList.toggle("on", on);
  const valid = p => {
    let ok = true;
    $$("[required]", p).forEach(f => {
      if (f.type === "radio") { if (!$(`input[name="${f.name}"]:checked`, p)) ok = false; }
      else if (!f.value.trim() || !f.checkValidity()) ok = false;
    });
    err(p, !ok); return ok;
  };
  $$("[data-next]", form).forEach(b => b.onclick = () => valid(panes[step]) && show(step + 1));
  $$("[data-back]", form).forEach(b => b.onclick = () => show(step - 1));
  $$("input,textarea,select", form).forEach(f => f.addEventListener("input", () => err(f.closest(".pane"), false)));
  $$('input[name="Service"]', form).forEach(r => r.addEventListener("change", () => setTimeout(() => show(1), 180)));

  function recap() {
    const v = n => { const f = form.elements[n]; return f ? f.value : ""; };
    const rows = [["Service", v("Service")], ["Ville", v("Ville")], ["Date souhaitée", v("Date souhaitée")], ["Moment", v("Moment")]]
      .filter(r => r[1]).map(r => `<div><span>${r[0]}</span><b>${r[1].replace(/</g, "&lt;")}</b></div>`).join("");
    $("#recap").innerHTML = rows;
  }
  form.addEventListener("submit", e => {
    if (!valid(panes[step])) { e.preventDefault(); return; }
    const b = $("button[type=submit]", form); b.disabled = true; b.textContent = "Envoi…";
    e.preventDefault();
    const fd = new FormData(form);
    $$('input[type="file"]', form).forEach(f => { if (!f.files.length) fd.delete(f.name); });
    const ok = j => j && (j.success === true || j.success === "true");
    const send = url => fetch(url, { method: "POST", body: fd, headers: { Accept: "application/json" } })
      .then(r => r.json()).then(j => { if (!ok(j)) throw 0; });
    // 1) via notre domaine (fiable)  2) directement FormSubmit ; on ne quitte jamais le site
    send("/api/reserver")
      .catch(() => send("https://formsubmit.co/ajax/" + CONFIG.formEmail))
      .then(() => { location.href = "merci.html"; })
      .catch(() => {
        b.disabled = false; b.textContent = "Réessayer l'envoi";
        let m = $("#sendErr");
        if (!m) { m = document.createElement("p"); m.id = "sendErr"; m.className = "err on"; b.closest(".nav-btns").before(m); }
        m.innerHTML = "La demande n'a pas pu être envoyée (connexion). Réessayez, ou appelez-nous au <a href=\"tel:" + CONFIG.phone + "\">" + CONFIG.phoneText + "</a>.";
      });
  });
  const d = $('input[type="date"]', form);
  if (d) d.min = new Date().toISOString().slice(0, 10);
  show(0);
}
