/* ALTITUDE1000 — site.js — v0.10.0 — mobile menu and contact form */
(function () {
  var btn = document.querySelector(".menu-toggle"), nav = document.getElementById("site-nav");
  if (btn && nav) btn.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  });

  // Enlarge a schematic on the page itself (a dialog over the page) instead of leaving the site.
  // Without JavaScript the link still opens the large image.
  document.querySelectorAll("a.zoom").forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (typeof HTMLDialogElement !== "function") return;          // very old browser: follow the link
      e.preventDefault();
      var dlg = document.createElement("dialog"), img = new Image(), close = document.createElement("button");
      dlg.className = "zoom-dialog";
      img.src = a.getAttribute("href"); img.alt = (a.querySelector("img") || {}).alt || "";
      close.type = "button"; close.className = "zoom-close"; close.textContent = "×";
      close.setAttribute("aria-label", a.dataset.close || "Close");
      dlg.appendChild(close); dlg.appendChild(img); document.body.appendChild(dlg);
      function shut() { dlg.close(); }
      close.addEventListener("click", shut);
      dlg.addEventListener("click", function (ev) { if (ev.target === dlg) shut(); });   // click on the backdrop
      dlg.addEventListener("close", function () { dlg.remove(); a.focus(); });
      dlg.showModal();
    });
  });

  // PDFs: "View" opens the document in a window over the page on large screens. Phones and tablets cannot show a PDF
  // inside a page reliably, so there (and without JavaScript) the link simply opens the PDF in the device's own viewer.
  var bigScreen = window.matchMedia("(min-width: 900px) and (pointer: fine)");
  document.querySelectorAll("a.pdf-view").forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (!bigScreen.matches || typeof HTMLDialogElement !== "function") return;
      e.preventDefault();
      var dlg = document.createElement("dialog"), bar = document.createElement("div"), h = document.createElement("strong"),
          dl = document.createElement("a"), close = document.createElement("button"), frame = document.createElement("iframe");
      dlg.className = "pdf-dialog"; bar.className = "pdf-bar";
      h.textContent = a.dataset.title || "";
      dl.href = a.getAttribute("href"); dl.setAttribute("download", ""); dl.className = "btn btn-ghost-dark btn-sm";
      dl.textContent = "↓ " + (a.dataset.dl || "Download");
      close.type = "button"; close.className = "zoom-close"; close.textContent = "×";
      close.setAttribute("aria-label", a.dataset.close || "Close");
      frame.src = a.getAttribute("href"); frame.title = a.dataset.title || "PDF";
      bar.appendChild(h); bar.appendChild(dl); bar.appendChild(close);
      dlg.appendChild(bar); dlg.appendChild(frame); document.body.appendChild(dlg);
      close.addEventListener("click", function () { dlg.close(); });
      dlg.addEventListener("click", function (ev) { if (ev.target === dlg) dlg.close(); });
      dlg.addEventListener("close", function () { dlg.remove(); a.focus(); });
      dlg.showModal();
    });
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
