/* ALTITUDE1000 — site.js — v0.5.0 — mobile menu and contact form */
(function () {
  var btn = document.querySelector(".menu-toggle"), nav = document.getElementById("site-nav");
  if (btn && nav) btn.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  });

  var form = document.getElementById("contact-form");
  if (!form) return;
  var started = Date.now(), status = form.querySelector(".form-status"), send = form.querySelector("button[type=submit]");
  function say(text, ok) { status.textContent = text; status.className = "form-status " + (ok ? "ok" : "err"); }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var d = form.dataset, v = function (n) { return (form.elements[n].value || "").trim(); };
    if (!v("name") || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v("email")) || v("message").length < 5) { say(d.missing, false); return; }
    if (d.mode !== "server") { say(d.error, false); return; }
    var body = { name: v("name"), organisation: v("organisation"), kind: v("kind"), email: v("email"), phone: v("phone"),
                 message: v("message"), website: v("website"), elapsed: Date.now() - started, page_lang: d.lang, page: location.pathname };
    send.disabled = true; say(d.sending, true);
    fetch(form.getAttribute("action"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { return r.ok && j.ok; }); })
      .then(function (ok) { if (ok) { form.reset(); say(d.ok, true); } else { say(d.error, false); } })
      .catch(function () { say(d.error, false); })
      .then(function () { send.disabled = false; });
  });
})();
