// Wyatt Dunham portfolio: navigation, headshot fallback, Monte Carlo lab
(function () {
  "use strict";
  document.documentElement.classList.add("js");

  /* ---------- Dates ---------- */
  var now = new Date();
  var today = document.getElementById("today");
  if (today) {
    today.dateTime = now.toISOString().slice(0, 10);
    today.textContent = now.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  }
  var year = document.getElementById("year");
  if (year) year.textContent = now.getFullYear();

  /* ---------- Headshot fallback: show monogram if no photo yet ---------- */
  var img = document.getElementById("headshot");
  if (img) {
    var noPhoto = function () { img.parentElement.classList.add("no-photo"); };
    img.addEventListener("error", noPhoto);
    if (img.complete && img.naturalWidth === 0) noPhoto();
  }

  /* ---------- Mobile nav ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var links = document.getElementById("nav-links");
  if (toggle && links) {
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      links.classList.toggle("open", !open);
    });
    links.addEventListener("click", function (e) {
      if (e.target.tagName === "A") {
        toggle.setAttribute("aria-expanded", "false");
        links.classList.remove("open");
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && links.classList.contains("open")) {
        toggle.setAttribute("aria-expanded", "false");
        links.classList.remove("open");
        toggle.focus();
      }
    });
  }

  /* ---------- Highlight current section in nav ---------- */
  var navLinks = document.querySelectorAll('.nav-links a[href^="#"]');
  if ("IntersectionObserver" in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (a) {
          a.setAttribute("aria-current", a.getAttribute("href") === "#" + entry.target.id ? "true" : "false");
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    document.querySelectorAll("main section[id]").forEach(function (s) { observer.observe(s); });
  }

  /* ---------- Monte Carlo points simulator ---------- */
  var form = document.getElementById("sim-form");
  if (!form) return;

  var SIMS = 10000;
  var gamesEl = document.getElementById("sim-games");
  var lineEl = document.getElementById("sim-line");
  var errorEl = document.getElementById("sim-error");
  var output = document.getElementById("sim-output");
  var canvas = document.getElementById("sim-chart");

  // Standard normal draw (Box-Muller)
  function randNormal() {
    var u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  function percentile(sorted, p) {
    return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  }

  function run() {
    errorEl.textContent = "";
    var games = gamesEl.value.split(/[\s,]+/).filter(Boolean).map(Number);
    var line = parseFloat(lineEl.value);

    if (games.length < 3 || games.some(function (g) { return isNaN(g) || g < 0; })) {
      errorEl.textContent = "Enter at least 3 point totals as positive numbers separated by commas.";
      gamesEl.focus();
      return;
    }
    if (isNaN(line) || line < 0) {
      errorEl.textContent = "Enter a line of 0 or more points, for example 24.5.";
      lineEl.focus();
      return;
    }

    var n = games.length;
    var mean = games.reduce(function (a, b) { return a + b; }, 0) / n;
    var variance = games.reduce(function (a, g) { return a + Math.pow(g - mean, 2); }, 0) / (n - 1);
    var sd = Math.max(Math.sqrt(variance), 1);

    var results = new Array(SIMS);
    var over = 0;
    for (var i = 0; i < SIMS; i++) {
      var pts = Math.max(0, Math.round(mean + sd * randNormal()));
      results[i] = pts;
      if (pts > line) over++;
    }
    results.sort(function (a, b) { return a - b; });

    var pOver = over / SIMS;
    var median = percentile(results, 0.5);
    var p10 = percentile(results, 0.1);
    var p90 = percentile(results, 0.9);

    document.getElementById("out-over").textContent = (pOver * 100).toFixed(1) + "%";
    document.getElementById("out-median").textContent = median + " pts";
    document.getElementById("out-range").textContent = p10 + " to " + p90 + " pts";
    canvas.setAttribute("aria-label",
      "Histogram of 10,000 simulated games. The player goes over " + line + " points in " +
      (pOver * 100).toFixed(1) + " percent of them, with a median of " + median + " points.");

    output.hidden = false;
    draw(results, line);
  }

  function draw(results, line) {
    var ctx = canvas.getContext("2d");
    var dpr = window.devicePixelRatio || 1;
    var cssW = canvas.clientWidth || 720;
    var cssH = Math.round(cssW * 0.36);
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    var min = results[0], max = results[results.length - 1];
    var counts = {};
    var peak = 0;
    results.forEach(function (r) { counts[r] = (counts[r] || 0) + 1; if (counts[r] > peak) peak = counts[r]; });

    var padL = 8, padR = 8, padT = 10, padB = 28;
    var plotW = cssW - padL - padR, plotH = cssH - padT - padB;
    var span = max - min + 1;
    var barW = plotW / span;

    var styles = getComputedStyle(document.documentElement);
    var green = styles.getPropertyValue("--accent").trim() || "#154734";
    var muted = styles.getPropertyValue("--rule").trim() || "#c4d4bb";
    var ink = styles.getPropertyValue("--ink-soft").trim() || "#4b5a52";
    var gold = styles.getPropertyValue("--focus").trim() || "#e0a526";

    for (var v = min; v <= max; v++) {
      var c = counts[v] || 0;
      var h = (c / peak) * plotH;
      ctx.fillStyle = v > line ? green : muted;
      ctx.fillRect(padL + (v - min) * barW + 0.5, padT + plotH - h, Math.max(barW - 1, 1), h);
    }

    // baseline
    ctx.fillStyle = ink;
    ctx.fillRect(padL, padT + plotH, plotW, 1);

    // line marker
    var lx = padL + (line - min + 0.5) * barW;
    if (lx >= padL && lx <= padL + plotW) {
      ctx.fillStyle = gold;
      ctx.fillRect(lx - 1, padT, 2, plotH);
    }

    // axis labels
    ctx.fillStyle = ink;
    ctx.font = "12px 'Public Sans', sans-serif";
    ctx.textBaseline = "top";
    var step = Math.max(1, Math.ceil(span / 10));
    for (var t = min; t <= max; t += step) {
      var x = padL + (t - min + 0.5) * barW;
      ctx.textAlign = "center";
      ctx.fillText(String(t), x, padT + plotH + 8);
    }
  }

  form.addEventListener("submit", function (e) { e.preventDefault(); run(); });

  var resizeTimer;
  window.addEventListener("resize", function () {
    if (output.hidden) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(run, 200);
  });
})();
