/* ALTITUDE1000 — demo.js — v0.16.3 — animated reservoir demo on the home page.
   Everything is simulated here, in the visitor's browser: the public site never connects to a unit.
   A day of 24 h runs in 120 s. The reservoir (30 000 L, 600 cm, like the RX-CONTROL demo) stays between 66 % (evening
   low) and 95 % (end of the night), always above the 60 % alarm line (BKB: never show a low reservoir). Pauses off-screen; a still picture for visitors who turned off animations. */
(function () {
  "use strict";
  var el = document.getElementById("demo");
  if (!el) return;
  var lang = el.dataset.lang || "fr";
  var nf0 = new Intl.NumberFormat(lang, { maximumFractionDigits: 0 });
  var nf1 = new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  var $ = function (id) { return document.getElementById(id); };
  var CAP = 30000, H = 600, DAY_MS = 120000, N = 1440;          // minutes in a day

  // consumption profile in L/min: quiet night, morning and evening peaks
  function use(m) {
    var h = m / 60, g = function (c, w, a) { return a * Math.exp(-Math.pow((h - c) / w, 2)); };
    return 0.8 + g(7.5, 1.1, 13) + g(12.5, 1.4, 5) + g(19.5, 1.5, 11) + 0.6 * Math.sin(m / 23);
  }
  var U = [], sum = 0;
  for (var m = 0; m < N; m++) { U[m] = use(m); sum += U[m]; }
  var SRC = sum / N;                                            // the source keeps up over a day
  function src(m) { return SRC + 0.35 * Math.sin(m / 41) + 0.2 * Math.sin(m / 7); }
  var L = [], acc = 0, lo = 1e9, hi = -1e9;
  for (m = 0; m < N; m++) { acc += src(m) - U[m]; L[m] = acc; lo = Math.min(lo, acc); hi = Math.max(hi, acc); }
  for (m = 0; m < N; m++) L[m] = 0.66 + 0.29 * (L[m] - lo) / (hi - lo);   // fraction full, 66–95 %

  var VIN = [], VOUT = [], ai = 0, ao = 0, DAYUSE = sum;            // litres since midnight
  for (m = 0; m < N; m++) { ai += src(m); ao += U[m]; VIN[m] = ai; VOUT[m] = ao; }
  var T = {}; try { T = JSON.parse($("dm-i18n").textContent); } catch (e) {}

  // 24 h chart (scale 40–100 %), with the 60 % alarm line and the 50 % restriction line
  var y = function (f) { return 62 - (f - 0.4) / 0.6 * 58; };
  $("dm-alarm").setAttribute("y1", y(0.6).toFixed(1)); $("dm-alarm").setAttribute("y2", y(0.6).toFixed(1));
  $("dm-restr").setAttribute("y1", y(0.5).toFixed(1)); $("dm-restr").setAttribute("y2", y(0.5).toFixed(1));
  // the chart shows HIST: the planned day, overwritten by what was actually shown during an alarm demo, so the dip
  // below 60 % / 50 % appears in the chart too; it returns to the plain day when the simulated day comes round again
  var HIST = L.slice(), histDirty = false, segT = -1, lastMi = -1;
  function drawChart() {
    var d = "";
    for (var c = 0; c < N; c += 5) {
      var v = HIST[c]; for (var e = c + 1; e < c + 5 && e < N; e++) v = Math.min(v, HIST[e]);   // keep the dip visible
      d += (c ? " L" : "M") + (c / N * 300).toFixed(1) + " " + y(v).toFixed(1);
    }
    $("dm-line").setAttribute("d", d);
    $("dm-area").setAttribute("d", d + " L300 62 L0 62 Z");
  }
  drawChart();

  var water = $("dm-water"), wave = $("dm-wave"), TOP = 23.5, BOT = 172.5;
  var state = "ok", demo = null, DEMO_S = 16, btn = $("dm-alarm-btn");
  function fill(tpl, f, litres, net) {
    return (tpl || "").replace("{pct}", nf0.format(f * 100) + " %").replace("{litres}", nf0.format(Math.round(litres / 50) * 50) + " L")
      .replace("{net}", nf1.format(Math.abs(net)) + " L/min").replace("{aut}", nf1.format(litres / DAYUSE) + " " + (T.days || "days"));
  }
  function setState(st, f, litres, net) {
    var prev = state; state = st;
    el.classList.toggle("st-warn", st === "warn"); el.classList.toggle("st-restr", st === "restr");
    $("dm-status").textContent = "● " + (T[st] || "");
    if (!demo) return;
    if (prev === "ok" && st !== "ok") { $("dm-msg1-t").textContent = fill(T.msg1, f, litres, net); $("dm-msg1").hidden = false; }
    if (st === "restr") $("dm-msg2").hidden = false;
  }
  function endDemo(f) {
    demo = null; btn.disabled = false;
    $("dm-msg2-t").textContent = fill(T.msg3, f, f * CAP, 0); $("dm-msg2").hidden = false;
  }
  if (btn) btn.addEventListener("click", function (e) {
    e.stopPropagation();
    if (demo) return;
    $("dm-msg1").hidden = true; $("dm-msg2").hidden = true;
    $("dm-msg2-t").textContent = T.msg2 || "";
    demo = { t0: performance.now() }; btn.disabled = true;
  });
  function draw(t) {
    var mf = (t % DAY_MS) / DAY_MS * N, mi = Math.floor(mf) % N, f = L[mi];
    var net = src(mi) - U[mi];
    if (demo) {                                                   // alarm demo: a temporary drop below 60 % and 50 %
      var s = (performance.now() - demo.t0) / 1000;
      if (s > DEMO_S) { endDemo(f); } else {
        var k = s < 8 ? 0.5 - 0.5 * Math.cos(Math.PI * s / 8) : s < 11 ? 1 : 0.5 + 0.5 * Math.cos(Math.PI * (s - 11) / (DEMO_S - 11));
        f = f + (0.46 - f) * k;                                    // down to 46 %, then back
        net = s < 11 ? -(18 + 4 * Math.sin(s)) : 9;
      }
    }
    if (demo) {                                                   // record the demo in the chart
      if (segT < 0) segT = t;
      var a0 = lastMi < 0 || lastMi > mi ? mi : lastMi;
      for (var q0 = a0; q0 <= mi; q0++) HIST[q0] = f;
      histDirty = true;
    } else if (segT >= 0 && t - segT >= DAY_MS * 0.97) {         // a day later: back to the plain day
      HIST = L.slice(); segT = -1; histDirty = true;
    }
    lastMi = demo ? mi : -1;
    if (histDirty) { drawChart(); histDirty = false; }
    var cm = f * H, litres = f * CAP;
    var wy = BOT - f * (BOT - TOP);
    water.setAttribute("y", wy.toFixed(1)); water.setAttribute("height", (BOT - wy + 2).toFixed(1));
    var ph = t / 400, w = "M80 " + wy.toFixed(1);
    for (var x = 80; x <= 156; x += 4) w += " L" + x + " " + (wy + 1.6 * Math.sin(x / 6 + ph)).toFixed(1);
    wave.setAttribute("d", w + " L156 " + (wy + 6) + " L80 " + (wy + 6) + " Z");
    var hh = Math.floor(mi / 60), mm = mi % 60;
    $("dm-clock").textContent = (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm;
    $("dm-pct").textContent = nf0.format(f * 100) + "%";
    $("dm-cm").textContent = nf0.format(cm) + " cm";
    $("dm-vol").textContent = nf0.format(Math.round(litres / 50) * 50) + " L · " + nf0.format(cm) + " cm / 600 cm";
    $("dm-src").textContent = nf1.format(src(mi)) + " L/min";
    $("dm-use").textContent = nf1.format(src(mi) - net) + " L/min";       // = consumption (higher during the alarm demo)
    $("dm-net").textContent = (net >= 0 ? "+" : "−") + nf1.format(Math.abs(net)) + " L/min " + (net >= 0 ? "↗" : "↘");
    $("dm-net").className = net >= 0 ? "up" : "down";
    // states: normal / alert below 60 % / restriction below 50 %
    var st = f < 0.5 ? "restr" : f < 0.6 ? "warn" : "ok";
    if (st !== state) setState(st, f, litres, net);
    // figures (enlarged view)
    $("dm-in").textContent = nf0.format(Math.round(VIN[mi] / 10) * 10) + " L";
    $("dm-out").textContent = nf0.format(Math.round(VOUT[mi] / 10) * 10) + " L";
    $("dm-aut").textContent = nf1.format(litres / DAYUSE) + " " + (T.days || "days");
    var lo2 = 1, hi2 = 0; for (var q = 0; q <= mi; q += 5) { lo2 = Math.min(lo2, HIST[q]); hi2 = Math.max(hi2, HIST[q]); }
    $("dm-mm").textContent = nf0.format(lo2 * 100) + " % / " + nf0.format(hi2 * 100) + " %";
    var nx = (mi / N * 300).toFixed(1);
    $("dm-now").setAttribute("x1", nx); $("dm-now").setAttribute("x2", nx);
  }

  // Click (or Enter/Space) enlarges the panel in a window over the page; the same panel is moved into the window,
  // so it keeps running, and moved back when the window closes. Not on small screens, where it is already full width.
  var home = el.parentNode, next = el.nextSibling, dlg = null;
  function enlarge() {
    if (dlg || typeof HTMLDialogElement !== "function" || window.innerWidth < 700) return;
    dlg = document.createElement("dialog"); dlg.className = "demo-dialog";
    var close = document.createElement("button");
    close.type = "button"; close.className = "zoom-close"; close.textContent = "×";
    close.setAttribute("aria-label", el.dataset.close || "Close");
    dlg.appendChild(close); dlg.appendChild(el); document.body.appendChild(dlg);
    el.classList.add("big"); el.removeAttribute("role"); el.tabIndex = -1;
    close.addEventListener("click", function (e) { e.stopPropagation(); dlg.close(); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("close", function () {
      if (demo) { demo = null; btn.disabled = false; } $("dm-msg1").hidden = true; $("dm-msg2").hidden = true;
      el.classList.remove("big"); el.setAttribute("role", "button"); el.tabIndex = 0;
      home.insertBefore(el, next); dlg.remove(); dlg = null; el.focus();
    });
    dlg.showModal();
  }
  el.addEventListener("click", function () { if (!el.classList.contains("big")) enlarge(); });
  if ($("dm-enlarge")) $("dm-enlarge").addEventListener("click", enlarge);
  el.addEventListener("keydown", function (e) {
    if ((e.key === "Enter" || e.key === " ") && !el.classList.contains("big")) { e.preventDefault(); enlarge(); }
  });

  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var start = performance.now() - DAY_MS * 7 / 24;               // start at 07:00
  if (still) { draw(DAY_MS * 7 / 24); el.classList.add("still"); return; }
  var visible = true, raf = 0, pausedAt = 0;
  function loop(now) { draw(now - start); raf = requestAnimationFrame(loop); }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      var v = es[0].isIntersecting;
      if (v && !visible) { start += performance.now() - pausedAt; raf = requestAnimationFrame(loop); }
      if (!v && visible) { pausedAt = performance.now(); cancelAnimationFrame(raf); }
      visible = v;
    }).observe(el);
  }
  raf = requestAnimationFrame(loop);
})();
